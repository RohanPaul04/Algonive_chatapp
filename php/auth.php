<?php
// php/auth.php
require_once __DIR__ . '/config.php';
startSession();

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

// ─── REGISTER ───────────────────────────────────────────────
if ($action === 'register' && $method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $username = trim($data['username'] ?? '');
    $email    = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';

    if (!$username || !$email || !$password) jsonError('All fields are required.');
    if (strlen($username) < 3 || strlen($username) > 50) jsonError('Username must be 3–50 chars.');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jsonError('Invalid email.');
    if (strlen($password) < 6) jsonError('Password must be at least 6 chars.');

    $db = getDB();

    // Check uniqueness
    $stmt = $db->prepare('SELECT id FROM users WHERE username=? OR email=?');
    $stmt->bind_param('ss', $username, $email);
    $stmt->execute();
    if ($stmt->get_result()->num_rows > 0) jsonError('Username or email already taken.');

    // Random avatar color
    $colors = ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e67e22','#e91e63'];
    $color  = $colors[array_rand($colors)];

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $db->prepare('INSERT INTO users (username,email,password,avatar_color) VALUES (?,?,?,?)');
    $stmt->bind_param('ssss', $username, $email, $hash, $color);
    if (!$stmt->execute()) jsonError('Registration failed. Try again.');

    $userId = $db->insert_id;

    // Auto-join all default rooms
    $rooms = $db->query('SELECT id FROM rooms');
    $joinStmt = $db->prepare('INSERT IGNORE INTO room_members (room_id,user_id) VALUES (?,?)');
    while ($row = $rooms->fetch_assoc()) {
        $joinStmt->bind_param('ii', $row['id'], $userId);
        $joinStmt->execute();
    }

    $_SESSION['user'] = ['id' => $userId, 'username' => $username, 'email' => $email, 'avatar_color' => $color];
    $db->query("UPDATE users SET is_online=1 WHERE id=$userId");

    jsonResponse(['success' => true, 'user' => $_SESSION['user']]);
}

// ─── LOGIN ───────────────────────────────────────────────────
if ($action === 'login' && $method === 'POST') {
    $data     = json_decode(file_get_contents('php://input'), true);
    $username = trim($data['username'] ?? '');
    $password = $data['password'] ?? '';

    if (!$username || !$password) jsonError('Username and password required.');

    $db   = getDB();
    $stmt = $db->prepare('SELECT id,username,email,password,avatar_color FROM users WHERE username=? OR email=?');
    $stmt->bind_param('ss', $username, $username);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();

    if (!$user || !password_verify($password, $user['password'])) jsonError('Invalid credentials.', 401);

    unset($user['password']);
    $_SESSION['user'] = $user;
    $db->query("UPDATE users SET is_online=1 WHERE id={$user['id']}");

    jsonResponse(['success' => true, 'user' => $user]);
}

// ─── LOGOUT ──────────────────────────────────────────────────
if ($action === 'logout' && $method === 'POST') {
    if (!empty($_SESSION['user'])) {
        $uid = (int)$_SESSION['user']['id'];
        getDB()->query("UPDATE users SET is_online=0 WHERE id=$uid");
        getDB()->query("DELETE FROM typing_status WHERE user_id=$uid");
    }
    session_destroy();
    jsonResponse(['success' => true]);
}

// ─── CHECK SESSION ───────────────────────────────────────────
if ($action === 'check') {
    if (!empty($_SESSION['user'])) {
        $uid  = (int)$_SESSION['user']['id'];
        getDB()->query("UPDATE users SET is_online=1, last_seen=NOW() WHERE id=$uid");
        jsonResponse(['authenticated' => true, 'user' => $_SESSION['user']]);
    }
    jsonResponse(['authenticated' => false]);
}

jsonError('Unknown action.', 404);
