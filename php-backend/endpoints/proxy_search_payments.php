<?php
// public_html/api/endpoints/proxy_search_payments.php
header('Content-Type: application/json; charset=utf-8');

function out_json(int $code, $payload) {
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
  exit;
}
function in_json(): array {
  $raw = file_get_contents('php://input');
  $d = json_decode($raw, true);
  return is_array($d) ? $d : [];
}
function curl_json(string $method, string $url, array $headers=[], $body=null, int $cto=10, int $to=30) {
  $ch = curl_init($url);
  $hdrs = array_merge(['Accept: application/json'], $headers);
  $opts = [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,  // ← no seguir redirecciones
    CURLOPT_MAXREDIRS      => 0,
    CURLOPT_CONNECTTIMEOUT => $cto,
    CURLOPT_TIMEOUT        => $to,
    CURLOPT_HTTPHEADER     => $hdrs,
  ];
  $m = strtoupper($method);
  if ($m === 'GET') {
    $opts[CURLOPT_HTTPGET] = true;
  } else {
    $opts[CURLOPT_CUSTOMREQUEST] = $m;
    if (!is_null($body)) {
      $opts[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
      $opts[CURLOPT_POSTFIELDS]   = is_string($body) ? $body : json_encode($body);
    }
  }
  curl_setopt_array($ch, $opts);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err  = curl_error($ch);
  curl_close($ch);
  return [$code, $resp, $err];
}

// 1) Config
$cfgPath = dirname(__DIR__) . '/config.php';
if (!is_file($cfgPath)) out_json(500, ["stage"=>"config","error"=>"config.php no encontrado","path"=>$cfgPath]);
$cfg = require $cfgPath;
$api = $cfg['api'] ?? null;
if (!$api || !is_array($api)) out_json(500, ["stage"=>"config","error"=>"Sección 'api' inválida"]);

$BASE = rtrim($api['base'] ?? '', '/');
$USER = $api['username'] ?? '';
$PASS = $api['password'] ?? '';
$CTO  = (int)($api['connectTimeout'] ?? 10);
$TO   = (int)($api['timeout'] ?? 30);
if ($BASE === '' || $USER === '' || $PASS === '') out_json(500, ["stage"=>"config","error"=>"Faltan base/username/password"]);

// 2) Input y validación
$in = in_json();
$status   = $in['status']   ?? '';
$paginate = (int)($in['paginate'] ?? 10);
$page     = (int)($in['page']     ?? 0);
if ($status === '') out_json(400, ["stage"=>"validate","error"=>"status es requerido"]);
if (!in_array($paginate,[10,50,100],true)) $paginate = 10;

$params = ['status'=>$status,'paginate'=>$paginate,'page'=>$page];
foreach (['Creation','Payment'] as $k) {
  $s='start'.$k.'Date'; $e='end'.$k.'Date';
  $sv=$in[$s]??''; $ev=$in[$e]??'';
  if ($sv!=='' || $ev!=='') {
    if ($sv==='' || $ev==='') out_json(400, ["stage"=>"validate","error"=>"Debes enviar ambos: $s y $e"]);
    $params[$s]=$sv; $params[$e]=$ev;
  }
}

// 3) Auth (usa pr_bearer si existe)
$token = null;
$authPath = __DIR__ . '/../lib/auth.php';
if (is_file($authPath)) {
  require_once $authPath;
  if (function_exists('pr_bearer')) {
    $token = pr_bearer();
  }
}
if (!$token) {
  list($c1,$r1,$e1) = curl_json('POST', $BASE.'/authenticate', [], ['username'=>$USER,'password'=>$PASS], $CTO, $TO);
  if ($r1 === false || $c1 < 200 || $c1 >= 300) out_json($c1 ?: 502, ["stage"=>"auth","status"=>$c1,"curlError"=>$e1,"raw"=>$r1]);
  $j1 = json_decode($r1, true);
  $token = $j1['data']['token'] ?? null;
  if (!$token) out_json(500, ["stage"=>"auth_parse","raw"=>$j1 ?: $r1]);
}

// 4) Query y llamada
$query = http_build_query($params, '', '&', PHP_QUERY_RFC3986);
$url   = $BASE . '/payment/search?' . $query;

list($c2,$r2,$e2) = curl_json('GET', $url, ['Authorization: Bearer '.$token], null, $CTO, $TO);
if ($r2 === false) out_json(502, ["stage"=>"search_curl","error"=>$e2,"url"=>$url]);
if ($c2 < 200 || $c2 >= 300) {
  $decoded = json_decode($r2, true);
  out_json($c2, ["stage"=>"search_http","status"=>$c2,"url"=>$url,"raw"=>$decoded ?: $r2]);
}

// 5) OK
http_response_code($c2);
echo $r2;

