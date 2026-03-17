<?php
// php/config.php
// ============================================================
// DATABASE CONFIGURATION — edit these values for your server
// ============================================================
define('DB_HOST', 'localhost');
define('DB_USER', 'root');       // your MySQL username
define('DB_PASS', '');           // your MySQL password
define('DB_NAME', 'chatapp');

// Session lifetime (seconds)
define('SESSION_LIFETIME', 86400); // 24 hours

// Polling interval hint (ms) - used by client
define('POLL_INTERVAL', 1500);

// ============================================================
// DB Connection (singleton)
// ============================================================
function getDB(): mysqli {
    static $conn = null;
    if ($conn === null) {
        $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
        if ($conn->connect_error) {
            http_response_code(500);
            die(json_encode(['error' => 'Database connection failed: ' . $conn->connect_error]));
        }
        $conn->set_charset('utf8mb4');
    }
    return $conn;
}

// ============================================================
// Session helpers
// ============================================================
function startSession(): void {
    if (session_status() === PHP_SESSION_NONE) {
        session_set_cookie_params(SESSION_LIFETIME);
        session_start();
    }
}

function requireAuth(): array {
    startSession();
    if (empty($_SESSION['user'])) {
        http_response_code(401);
        die(json_encode(['error' => 'Not authenticated']));
    }
    return $_SESSION['user'];
}

function jsonResponse(mixed $data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

function jsonError(string $msg, int $code = 400): never {
    jsonResponse(['error' => $msg], $code);
}

// CORS headers for same-origin AJAX
header('Content-Type: application/json');
