<?php
// public_html/api/lib/db.php
function pr_db() {
  static $pdo = null;
  if ($pdo) return $pdo;

  $cfg = include __DIR__ . '/../config.php';
  if (empty($cfg['db'])) {
    throw new RuntimeException('DB config missing (host/user/pass/name)');
  }
  $db = $cfg['db'];

  $host = $db['host'] ?? 'localhost';
  $name = $db['name'] ?? '';
  $user = $db['user'] ?? '';
  $pass = $db['pass'] ?? '';
  $port = (int)($db['port'] ?? 3306);
  $charset = $db['charset'] ?? 'utf8mb4';

  $dsn = "mysql:host={$host};port={$port};dbname={$name};charset={$charset}";
  $options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
  ];
  $pdo = new PDO($dsn, $user, $pass, $options);

  $pdo->exec("SET time_zone = '+00:00'");

  return $pdo;
}
