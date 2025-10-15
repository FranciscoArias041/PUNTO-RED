<?php
header('Content-Type: application/json');
require __DIR__ . '/../lib/db.php';
$input = json_decode(file_get_contents('php://input'), true);
$record = $input['record'] ?? null;
if (!$record) { http_response_code(400); echo json_encode(['error'=>'missing record']); exit; }
try {
  $pdo = db();
  $stmt = $pdo->prepare('INSERT INTO payments (paymentId, reference, amount, description, dueDate, status, authorizationNumber, paymentDate, createdAt, updatedAt)
    VALUES (:paymentId, :reference, :amount, :description, :dueDate, :status, :authorizationNumber, :paymentDate, NOW(), NOW())
    ON DUPLICATE KEY UPDATE amount=VALUES(amount), description=VALUES(description), dueDate=VALUES(dueDate), status=VALUES(status),
      authorizationNumber=VALUES(authorizationNumber), paymentDate=VALUES(paymentDate), updatedAt=NOW()');
  $stmt->execute([
    ':paymentId' => $record['paymentId'] ?? '',
    ':reference' => $record['reference'] ?? '',
    ':amount' => $record['amount'] ?? 0,
    ':description' => $record['description'] ?? '',
    ':dueDate' => $record['dueDate'] ?? null,
    ':status' => $record['status'] ?? null,
    ':authorizationNumber' => $record['authorizationNumber'] ?? null,
    ':paymentDate' => $record['paymentDate'] ?? null,
  ]);
  echo json_encode(['ok'=>true]);
} catch (Throwable $e) { http_response_code(500); echo json_encode(['error'=>$e->getMessage()]); }