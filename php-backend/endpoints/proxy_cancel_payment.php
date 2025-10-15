<?php
// public_html/api/endpoints/proxy_cancel_payment.php
header('Content-Type: application/json; charset=utf-8');

/* ========= Carga config ========= */
$cfg  = require dirname(__DIR__) . '/config.php';
$api  = $cfg['api'] ?? [];
$BASE = rtrim($api['base'] ?? '', '/');
$USER = $api['username'] ?? '';
$PASS = $api['password'] ?? '';
$CTO  = (int)($api['connectTimeout'] ?? 10);
$TO   = (int)($api['timeout'] ?? 30);

/* ========= Utilidades ========= */
function out_json(int $code, $payload) {
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function read_input_any(): array {
  $ct  = strtolower($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '');
  $raw = file_get_contents('php://input') ?: '';

  // 1) application/json
  if (strpos($ct, 'application/json') !== false) {
    $j = json_decode($raw, true);
    if (is_array($j)) return $j;
  }
  // 2) application/x-www-form-urlencoded
  if ($raw && strpos($ct, 'application/x-www-form-urlencoded') !== false) {
    parse_str($raw, $arr);
    if (is_array($arr)) return $arr;
  }
  // 3) POST/GET poblados por el servidor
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
  curl_setopt_array($ch, $opt);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err  = curl_error($ch);
  curl_close($ch);
  return [$code, $resp, $err];
}

function get_token($base,$user,$pass,$cto,$to){
  [$c,$r,$e] = http_json('POST', $base.'/authenticate', ['Content-Type: application/json'], [
    'username' => $user,
    'password' => $pass,
  ], $cto, $to);

  if ($r === false || $c < 200 || $c >= 300) {
    out_json($c ?: 502, ["stage"=>"auth","status"=>$c,"curlError"=>$e,"raw"=>$r]);
  }
  $j = json_decode($r, true);
  $t = $j['data']['token'] ?? null;
  if (!$t) out_json(500, ["stage"=>"auth_parse","raw"=>$j ?: $r]);
  return $t;
}

/* ========= Input + validación ========= */
$in = read_input_any();
$reference         = trim((string)($in['reference'] ?? ''));
$updateDescription = trim((string)($in['updateDescription'] ?? ''));

if ($reference === '') {
  out_json(400, [
    "error"      => "reference es requerido",
    "diagnostic" => [
      "content_type" => $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? null,
      "get"          => $_GET,
      "post"         => $_POST,
      "parsed"       => $in,
    ]
  ]);
}

/* ========= Llamada al proveedor =========
   Endpoint: PUT /payment/cancel
   Body requerido: { reference, status:"03", updateDescription? }
*/
$token   = get_token($BASE, $USER, $PASS, $CTO, $TO);
$payload = ["reference" => $reference, "status" => "03"];
if ($updateDescription !== '') $payload["updateDescription"] = $updateDescription;

[$c2,$r2,$e2] = http_json('PUT', $BASE.'/payment/cancel', ['Authorization: Bearer '.$token], $payload, $CTO, $TO);
if ($r2 === false) out_json(502, ["stage"=>"cancel_curl","error"=>$e2]);

http_response_code($c2 ?: 500);
echo $r2;
