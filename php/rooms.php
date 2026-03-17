<?php
// php/rooms.php
require_once __DIR__ . '/config.php';
$user   = requireAuth();
$uid    = (int)$user['id'];
$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? 'list';

// ─── LIST ROOMS ──────────────────────────────────────────────
if ($action === 'list' && $method === 'GET') {
    $db = getDB();

    $stmt = $db->prepare(
        'SELECT r.id, r.name, r.description,
                (SELECT COUNT(*) FROM room_members rm2 WHERE rm2.room_id=r.id) AS member_count,
                (SELECT MAX(m.id) FROM messages m WHERE m.room_id=r.id) AS last_msg_id,
                (SELECT m2.message FROM messages m2 WHERE m2.room_id=r.id ORDER BY m2.id DESC LIMIT 1) AS last_message,
                (SELECT COUNT(*) FROM messages mx WHERE mx.room_id=r.id AND mx.id > COALESCE(
                    (SELECT MAX(m3.id) FROM messages m3 WHERE m3.room_id=r.id AND m3.user_id=?), 0
                ) AND mx.user_id != ?) AS unread
         FROM rooms r
         JOIN room_members rm ON rm.room_id=r.id AND rm.user_id=?
         ORDER BY last_msg_id DESC, r.id ASC'
    );
    $stmt->bind_param('iii', $uid, $uid, $uid);
    $stmt->execute();
    $rooms = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

    // Online users
    $online = $db->query(
        "SELECT u.id, u.username, u.avatar_color FROM users u
         WHERE u.is_online=1 AND u.last_seen > NOW() - INTERVAL 30 SECOND"
    )->fetch_all(MYSQLI_ASSOC);

    jsonResponse(['rooms' => $rooms, 'online_users' => $online]);
}

// ─── CREATE ROOM ─────────────────────────────────────────────
if ($action === 'create' && $method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $name = trim($data['name'] ?? '');
    $desc = trim($data['description'] ?? '');

    if (!$name || strlen($name) < 2) jsonError('Room name must be at least 2 chars.');
    if (strlen($name) > 50) jsonError('Room name too long.');

    $db = getDB();
    $stmt = $db->prepare('INSERT INTO rooms (name,description,created_by) VALUES (?,?,?)');
    $stmt->bind_param('ssi', $name, $desc, $uid);
    if (!$stmt->execute()) jsonError('Failed to create room.');

    $roomId = $db->insert_id;

    // Add creator as member
    $stmt = $db->prepare('INSERT INTO room_members (room_id,user_id) VALUES (?,?)');
    $stmt->bind_param('ii', $roomId, $uid);
    $stmt->execute();

    jsonResponse(['success' => true, 'room_id' => $roomId, 'name' => $name]);
}

// ─── JOIN ROOM ───────────────────────────────────────────────
if ($action === 'join' && $method === 'POST') {
    $data   = json_decode(file_get_contents('php://input'), true);
    $roomId = (int)($data['room_id'] ?? 0);
    if (!$roomId) jsonError('room_id required.');

    $db = getDB();
    $stmt = $db->prepare('INSERT IGNORE INTO room_members (room_id,user_id) VALUES (?,?)');
    $stmt->bind_param('ii', $roomId, $uid);
    $stmt->execute();

    jsonResponse(['success' => true]);
}

jsonError('Unknown action.', 404);
