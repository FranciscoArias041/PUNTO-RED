<?php
// public_html/api/endpoints/proxy_get_payment.php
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

function in_json(): array {
  $raw = file_get_contents('php://input');
  $d = json_decode($raw, true);
  return is_array($d) ? $d : [];
}

function http_json($method,$url,$headers=[],$body=null,$cto=10,$to=30){
  $ch = curl_init($url);
  $h  = array_merge(['Accept: application/json'], $headers);
  $opt = [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => $cto,
    CURLOPT_TIMEOUT        => $to,
    CURLOPT_HTTPHEADER     => $h,
    CURLOPT_FOLLOWLOCATION => false,   // ← no seguir redirecciones
    CURLOPT_MAXREDIRS      => 0,
  ];
  $m = strtoupper($method);
  if ($m === 'GET') {
    $opt[CURLOPT_HTTPGET] = true;
  } else {
    $opt[CURLOPT_CUSTOMREQUEST] = $m;
    if (!is_null($body)) {
      $opt[CURLOPT_HTTPHEADER][] = 'Content-Type: application/json';
      $opt[CURLOPT_POSTFIELDS]   = is_string($body) ? $body : json_encode($body);
    }
  }
  curl_setopt_array($ch, $opt);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  if ($resp === false) {
    $e = curl_error($ch);
    curl_close($ch);
    http_response_code(502);
    echo json_encode(["error"=>"cURL","detail"=>$e,"url"=>$url]);
    exit;
  }
  curl_close($ch);
  http_response_code($code ?: 500);
  echo $resp;
  exit;
}

function get_token($base,$user,$pass,$cto,$to){
  $ch = curl_init($base.'/authenticate');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => $cto,
    CURLOPT_TIMEOUT        => $to,
    CURLOPT_HTTPHEADER     => ['Accept: application/json','Content-Type: application/json'],
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => json_encode(['username'=>$user,'password'=>$pass]),
  ]);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($code < 200 || $code >= 300) {
    http_response_code($code ?: 500);
    echo $resp;
    exit;
  }
  $j = json_decode($resp, true);
  if (!isset($j['data']['token'])) {
    http_response_code(500);
    echo $resp;
    exit;
  }
  return $j['data']['token'];
}

// === INPUT ===
$in = in_json();
$reference = $_GET['reference'] ?? $in['reference'] ?? '';
$paymentId = $_GET['paymentId'] ?? $in['paymentId'] ?? '';
if ($reference === '' || $paymentId === '') {
  http_response_code(400);
  echo json_encode(["error"=>"reference y paymentId son requeridos"]);
  exit;
}

// Bearer (preferir caché si existe)
$token = $PR_BEARER ?: get_token($BASE,$USER,$PASS,$CTO,$TO);

// Llamada
$url = $BASE.'/payment/'.rawurlencode($reference).'/'.rawurlencode($paymentId);
http_json('GET', $url, ['Authorization: Bearer '.$token], null, $CTO, $TO);
