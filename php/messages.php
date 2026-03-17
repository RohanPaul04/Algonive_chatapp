<?php
// php/messages.php
require_once __DIR__ . '/config.php';
$user   = requireAuth();
$uid    = (int)$user['id'];
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'get';

// ─── GET MESSAGES ────────────────────────────────────────────
if ($action === 'get' && $method === 'GET') {
    $roomId  = (int)($_GET['room_id'] ?? 1);
    $after   = (int)($_GET['after'] ?? 0);   // last message id for polling
    $limit   = 60;

    $db = getDB();

    // Verify membership
    $stmt = $db->prepare('SELECT id FROM room_members WHERE room_id=? AND user_id=?');
    $stmt->bind_param('ii', $roomId, $uid);
    $stmt->execute();
    if ($stmt->get_result()->num_rows === 0) jsonError('Not a member of this room.', 403);

    if ($after > 0) {
        // Long-poll: only new messages
        $stmt = $db->prepare(
            'SELECT m.id, m.message, m.created_at,
                    u.id AS user_id, u.username, u.avatar_color
             FROM messages m JOIN users u ON m.user_id=u.id
             WHERE m.room_id=? AND m.id>?
             ORDER BY m.id ASC LIMIT 100'
        );
        $stmt->bind_param('ii', $roomId, $after);
    } else {
        // Initial load
        $stmt = $db->prepare(
            'SELECT m.id, m.message, m.created_at,
                    u.id AS user_id, u.username, u.avatar_color
             FROM messages m JOIN users u ON m.user_id=u.id
             WHERE m.room_id=?
             ORDER BY m.id DESC LIMIT ?'
        );
        $stmt->bind_param('ii', $roomId, $limit);
    }

    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

    if ($after === 0) $rows = array_reverse($rows); // oldest first for display

    // Typing users (active within last 4 seconds)
    $typingStmt = $db->prepare(
        'SELECT u.username FROM typing_status ts JOIN users u ON ts.user_id=u.id
         WHERE ts.room_id=? AND ts.user_id!=? AND ts.updated_at > NOW() - INTERVAL 4 SECOND'
    );
    $typingStmt->bind_param('ii', $roomId, $uid);
    $typingStmt->execute();
    $typing = array_column($typingStmt->get_result()->fetch_all(MYSQLI_ASSOC), 'username');

    jsonResponse(['messages' => $rows, 'typing' => $typing]);
}

// ─── SEND MESSAGE ────────────────────────────────────────────
if ($action === 'send' && $method === 'POST') {
    $data   = json_decode(file_get_contents('php://input'), true);
    $roomId = (int)($data['room_id'] ?? 0);
    $msg    = trim($data['message'] ?? '');

    if (!$roomId || !$msg) jsonError('room_id and message required.');
    if (strlen($msg) > 2000) jsonError('Message too long (max 2000 chars).');

    $db = getDB();

    // Verify membership
    $stmt = $db->prepare('SELECT id FROM room_members WHERE room_id=? AND user_id=?');
    $stmt->bind_param('ii', $roomId, $uid);
    $stmt->execute();
    if ($stmt->get_result()->num_rows === 0) jsonError('Not a member.', 403);

    $stmt = $db->prepare('INSERT INTO messages (room_id,user_id,message) VALUES (?,?,?)');
    $stmt->bind_param('iis', $roomId, $uid, $msg);
    if (!$stmt->execute()) jsonError('Failed to send message.');

    $newId = $db->insert_id;

    // Clear typing indicator
    $db->query("DELETE FROM typing_status WHERE room_id=$roomId AND user_id=$uid");

    // Return the saved message
    $stmt = $db->prepare(
        'SELECT m.id, m.message, m.created_at, u.id AS user_id, u.username, u.avatar_color
         FROM messages m JOIN users u ON m.user_id=u.id WHERE m.id=?'
    );
    $stmt->bind_param('i', $newId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();

    jsonResponse(['success' => true, 'message' => $row]);
}

jsonError('Unknown action.', 404);
