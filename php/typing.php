<?php
// php/typing.php
require_once __DIR__ . '/config.php';
$user   = requireAuth();
$uid    = (int)$user['id'];

if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonError('POST only.', 405);

$data   = json_decode(file_get_contents('php://input'), true);
$roomId = (int)($data['room_id'] ?? 0);
$typing = (bool)($data['typing'] ?? false);

if (!$roomId) jsonError('room_id required.');

$db = getDB();

if ($typing) {
    $stmt = $db->prepare('INSERT INTO typing_status (room_id,user_id) VALUES (?,?) ON DUPLICATE KEY UPDATE updated_at=NOW()');
    $stmt->bind_param('ii', $roomId, $uid);
    $stmt->execute();
} else {
    $stmt = $db->prepare('DELETE FROM typing_status WHERE room_id=? AND user_id=?');
    $stmt->bind_param('ii', $roomId, $uid);
    $stmt->execute();
}

// Cleanup old typing entries (>5s)
$db->query("DELETE FROM typing_status WHERE updated_at < NOW() - INTERVAL 5 SECOND");

jsonResponse(['success' => true]);
