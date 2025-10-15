<?php
header('Content-Type: application/json');
require __DIR__ . '/../lib/db.php';
require __DIR__ . '/../lib/auth.php';

$input = json_decode(file_get_contents('php://input'), true);
$refs = $input['references'] ?? [];
$updateDescription = $input['updateDescription'] ?? 'Bulk cancel';
if (!is_array($refs) || !count($refs)) { http_response_code(400); echo json_encode(['error'=>'missing references']); exit; }

try {
  $token = api_authenticate();
  $base = api_base();
  $canceled = []; $failed = [];

  foreach ($refs as $ref) {
    $ch = curl_init($base . '/payment/cancel');
    curl_setopt_array($ch, [
      CURLOPT_RETURNTRANSFER => true,
      CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $token],
      CURLOPT_CUSTOMREQUEST => 'PUT',
      CURLOPT_POSTFIELDS => json_encode(['reference'=>$ref, 'status'=>'03', 'updateDescription'=>$updateDescription]),
    ]);
    $resp = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($resp !== false && $code < 400) {
      $canceled[] = $ref;
      try {
        $pdo = db();
        $stmt = $pdo->prepare('UPDATE payments SET status="03", updatedAt=NOW() WHERE reference=:reference');
        $stmt->execute([':reference' => $ref]);
      } catch (Throwable $e) {}
    } else {
      $failed[] = ['reference'=>$ref, 'status'=>$code, 'error'=>curl_error($ch)];
    }
  }
  echo json_encode(['ok'=>true, 'canceled'=>$canceled, 'failed'=>$failed]);
} catch (Throwable $e) { http_response_code(500); echo json_encode(['error'=>$e->getMessage()]); }