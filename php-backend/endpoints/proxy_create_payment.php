<?php
// public_html/api/endpoints/proxy_create_payment.php
header('Content-Type: application/json; charset=utf-8');

$cfg = require dirname(__DIR__) . '/config.php';
$api = $cfg['api'] ?? [];
$BASE = rtrim($api['base'] ?? '', '/');
$USER = $api['username'] ?? '';
$PASS = $api['password'] ?? '';
$CTO  = (int)($api['connectTimeout'] ?? 10);
$TO   = (int)($api['timeout'] ?? 30);

$PR_BEARER = null;
$authPath = __DIR__ . '/../lib/auth.php';
if (is_file($authPath)) {
  require_once $authPath;
  if (function_exists('pr_bearer')) {
    $PR_BEARER = pr_bearer();
  }
}

function out_json(int $code, $payload) {
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function read_input_any(): array {
  $ct  = $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '';
  $raw = file_get_contents('php://input') ?: '';
  if (stripos($ct, 'application/json') !== false) {
    $j = json_decode($raw, true);
    if (is_array($j)) return $j;
  }
  if ($raw && stripos($ct, 'application/x-www-form-urlencoded') !== false) {
    parse_str($raw, $arr);
    if (is_array($arr)) return $arr;
  }
  if (!empty($_POST)) return $_POST;
  if (!empty($_GET))  return $_GET;
  return [];
}

function http_json($method,$url,$headers=[],$body=null,$cto=10,$to=30){
  $ch = curl_init($url);
  $h  = array_merge(['Accept: application/json'], $headers);
  $opt = [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => $cto,
    CURLOPT_TIMEOUT        => $to,
    CURLOPT_HTTPHEADER     => $h,
    CURLOPT_FOLLOWLOCATION => false, 
    CURLOPT_MAXREDIRS      => 0,
  ];
  $m = strtoupper($method);
  if ($m === 'GET') {
    $opt[CURLOPT_HTTPGET] = true;
  } else {
    $opt[CURLOPT_CUSTOMREQUEST] = $m;
    if (!is_null($body)) {
      $opt[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
      $opt[CURLOPT_POSTFIELDS]   = is_string($body) ? $body : json_encode($body, JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
    }
  }
  curl_setopt_array($ch,$opt);
  $resp = curl_exec($ch); $code = curl_getinfo($ch,CURLINFO_HTTP_CODE); $err = curl_error($ch);
  curl_close($ch);
  return [$code,$resp,$err];
}

function get_token($base,$user,$pass,$cto,$to){
  [$c,$r,$e] = http_json('POST', $base.'/authenticate', ['Content-Type: application/json'], ['username'=>$user,'password'=>$pass], $cto, $to);
  if ($r===false || $c<200 || $c>=300) out_json($c?:502,["stage"=>"auth","status"=>$c,"curlError"=>$e,"raw"=>$r]);
  $j = json_decode($r,true); $t = $j['data']['token'] ?? null;
  if (!$t) out_json(500,["stage"=>"auth_parse","raw"=>$j?:$r]);
  return $t;
}

// === INPUT + VALIDACIÓN ===
$in = read_input_any();

$externalId  = trim((string)($in['externalId']  ?? ''));   
$description = trim((string)($in['description'] ?? ''));
$dueDate     = trim((string)($in['dueDate']     ?? ''));

$callbackURL = trim((string)($api['callbackURL'] ?? ''));

// Requeridos
if ($amount==='' || !is_numeric($amount) || $amount<=0) out_json(400,["error"=>"amount > 0"]);
if ($description==='')  out_json(400,["error"=>"Falta description"]);
if ($dueDate==='')      out_json(400,["error"=>"Falta dueDate"]);

// Validar callbackURL de config
if ($callbackURL === '' || stripos($callbackURL,'https://')!==0) {
  out_json(500,["error"=>"callbackURL inválido (debe ser HTTPS y estar configurado en el servidor)"]);
}

// Generar externalId si no llegó (<=255 chars)
if ($externalId === '') {
  try {
    $externalId = 'ORD-'.date('YmdHis').'-'.bin2hex(random_bytes(3)); // p.ej. ORD-20251008-abcdef
  } catch (Throwable $e) {
    $externalId = 'ORD-'.date('YmdHis').'-'.mt_rand(100000,999999);
  }
}

// Longitudes
if (strlen($externalId) > 255) out_json(400,["error"=>"externalId no puede exceder 255 caracteres"]);
if (strlen($description) > 255) out_json(400,["error"=>"description no puede exceder 255 caracteres"]);

// dueDate formato y futuro ('yyyy-MM-dd HH:mm:ss')
$ts = DateTime::createFromFormat('Y-m-d H:i:s', $dueDate);
$fmtOk = $ts && $ts->format('Y-m-d H:i:s') === $dueDate;
if (!$fmtOk) out_json(400,["error"=>"dueDate debe ser 'yyyy-MM-dd HH:mm:ss'"]);
if ($ts < new DateTime('now')) out_json(400,["error"=>"dueDate debe ser futura"]);

// Token (prefiere caché si existe)
$token = $PR_BEARER ?: get_token($BASE,$USER,$PASS,$CTO,$TO);

// Payload al proveedor
$payload = [
  "externalId"  => (string)$externalId,
  "amount"      => (float)$amount,
  "description" => (string)$description,
  "dueDate"     => (string)$dueDate,     // yyyy-MM-dd HH:mm:ss
  "callbackURL" => (string)$callbackURL
];

// === LLAMADA AL PROVEEDOR ===
[$c2,$r2,$e2] = http_json('POST', $BASE.'/payment', ['Authorization: Bearer '.$token], $payload, $CTO, $TO);
if ($r2===false){ out_json(502,["stage"=>"create_curl","error"=>$e2]); }

// === SI FUE EXITOSO, GUARDAR EN BD ===
$ok = ($c2 >= 200 && $c2 < 300);
if ($ok) {
  $j2 = json_decode($r2, true);
  if (is_array($j2) && isset($j2['data'])) {
    $d = $j2['data'];
    $reference = $d['reference'] ?? null;
    $paymentId = $d['paymentId'] ?? null;
    $status    = $d['status']    ?? '01';
    $amountR   = $d['amount']    ?? $payload['amount'];
    $descR     = $d['description'] ?? $payload['description'];
    $dueR      = $d['dueDate']     ?? $payload['dueDate'];
    $cbURLR    = $d['callbackURL'] ?? $payload['callbackURL'];

    if ($reference && $paymentId) {
      try {
        require_once __DIR__ . '/../lib/db.php';
        if (function_exists('pr_db')) {
          $pdo = pr_db();
        } elseif (function_exists('db')) {
          $pdo = db(); // alias por compatibilidad
        } else {
          throw new RuntimeException('DB connector not found (pr_db/db)');
        }

        $sql = "
          INSERT INTO payments
            (externalId, reference, paymentId, amount, description, status, dueDate, callbackURL, createdAt, updatedAt)
          VALUES
            (:externalId, :reference, :paymentId, :amount, :description, :status, :dueDate, :callbackURL, NOW(), NOW())
          ON DUPLICATE KEY UPDATE
            amount=VALUES(amount),
            description=VALUES(description),
            status=VALUES(status),
            dueDate=VALUES(dueDate),
            callbackURL=VALUES(callbackURL),
            updatedAt=NOW()
        ";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([
          ':externalId'  => $externalId,
          ':reference'   => $reference,
          ':paymentId'   => $paymentId,
          ':amount'      => $amountR,
          ':description' => $descR,
          ':status'      => $status,
          ':dueDate'     => $dueR,
          ':callbackURL' => $cbURLR,
        ]);
      } catch (Throwable $e) {
        // No rompemos la respuesta al cliente si la DB falló, pero lo registramos
        error_log("payments INSERT failed: ".$e->getMessage());
      }
    }
  }
}

// Propaga tal cual la respuesta del proveedor
http_response_code($c2?:500);
echo $r2;
