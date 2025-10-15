<?php


function pr_config() {
  static $cfg = null;
  if ($cfg === null) {
    $cfg = include __DIR__ . '/../config.php';
  }
  return $cfg;
}

function pr_api_cfg() {
  $cfg = pr_config();
  if (!isset($cfg['api']) || !is_array($cfg['api'])) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Missing api config (base/username/password)']);
    exit;
  }
  return $cfg['api'];
}

function pr_cache_path() {
  return sys_get_temp_dir() . '/puntored_token_cache.json';
}

function pr_get_cached_token() {
  $f = pr_cache_path();
  if (!file_exists($f)) return null;
  $raw = @file_get_contents($f);
  if ($raw === false || $raw === '') return null;
  $d = json_decode($raw, true);
  if (!is_array($d) || empty($d['token'])) return null;

  // Validez aproximada: 23h (colchón bajo la exp. de 24h del proveedor)
  $createdAt = isset($d['createdAt']) ? strtotime($d['createdAt']) : filemtime($f);
  if (!$createdAt) return null;
  if (time() - $createdAt < 23 * 3600) return $d['token'];

  return null;
}

function pr_save_token($token, $createdAt = null) {
  @file_put_contents(
    pr_cache_path(),
    json_encode(['token' => $token, 'createdAt' => ($createdAt ?: date('c'))]),
    LOCK_EX
  );
}

function pr_authenticate() {
  $api  = pr_api_cfg();
  $base = rtrim($api['base'], '/');
  $url  = $base . '/authenticate';

  $payload = json_encode([
    'username' => (string)($api['username'] ?? ''),
    'password' => (string)($api['password'] ?? ''),
  ], JSON_UNESCAPED_SLASHES);

  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
    CURLOPT_POSTFIELDS     => $payload,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT        => 30,

    CURLOPT_HTTP_VERSION   => CURL_HTTP_VERSION_1_1,
    CURLOPT_SSLVERSION     => CURL_SSLVERSION_TLSv1_2,
    CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
  ]);

  $resp = curl_exec($ch);
  $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err  = curl_error($ch);
  curl_close($ch);

  if ($resp === false || $http >= 400) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
      'message'  => 'Auth failed',
      'httpCode' => $http,
      'error'    => $err,
    ], JSON_UNESCAPED_SLASHES);
    exit;
  }

  $json = json_decode($resp, true);
  $token     = $json['data']['token']     ?? null;
  $createdAt = $json['data']['createdAt'] ?? null;
  if (!$token) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => 'Auth token missing'], JSON_UNESCAPED_SLASHES);
    exit;
  }

  pr_save_token($token, $createdAt);
  return $token;
}

function pr_bearer() {
  $t = pr_get_cached_token();
  return $t ?: pr_authenticate();
}

if (!function_exists('api_authenticate')) {
  function api_authenticate() { return pr_authenticate(); }
}
if (!function_exists('api_bearer')) {
  function api_bearer() { return pr_bearer(); }
}
if (!function_exists('api_cfg')) {
  function api_cfg() { return pr_api_cfg(); }
}
if (!function_exists('api_base')) {
  function api_base() {
    $api = pr_api_cfg();             
    return rtrim($api['base'] ?? '', '/');
  }
}
if (!function_exists('api_headers')) {
  function api_headers($token = null, $extra = []) {
    $t = $token ?: pr_bearer();
    $h = ['Content-Type: application/json', 'Authorization: Bearer '.$t];
    return array_merge($h, $extra);
  }
}
if (!function_exists('api_url')) {
  function api_url($path) {           
    $b = api_base();
    return ($b ? $b.'/' : '') . ltrim($path, '/');
  }
}

