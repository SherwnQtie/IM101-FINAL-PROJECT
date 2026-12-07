<?php
declare(strict_types=1);

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_NAME),
            DB_USER, DB_PASS,
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
    }
    return $pdo;
}

function respond($data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    exit;
}

function fail(string $message, int $code = 400): never {
    respond(['error' => $message], $code);
}

function body(): array {
    $data = json_decode(file_get_contents('php://input') ?: '[]', true);
    return is_array($data) ? $data : [];
}

function current_user(): array {
    if (!isset($_SESSION['user']) || !is_array($_SESSION['user'])) {
        fail('Please sign in to continue.', 401);
    }

    $sessionUser = $_SESSION['user'];
    if (empty($sessionUser['id']) || empty($sessionUser['username'])) {
        unset($_SESSION['user']);
        fail('Please sign in to continue.', 401);
    }

    $st = db()->prepare('SELECT id, full_name, username, role FROM users WHERE id = ? AND username = ?');
    $st->execute([(int)$sessionUser['id'], (string)$sessionUser['username']]);
    $user = $st->fetch();
    if (!$user) {
        unset($_SESSION['user']);
        fail('Your account is no longer available. Please sign in again.', 401);
    }

    $_SESSION['user'] = [
        'id' => (int)$user['id'],
        'full_name' => $user['full_name'],
        'username' => $user['username'],
        'role' => $user['role'],
    ];
    return $_SESSION['user'];
}

function clean(mixed $v): ?string {
    $v = trim((string)($v ?? ''));
    return $v === '' ? null : $v;
}

function num(mixed $v, float $min = 0): float {
    if (!is_numeric($v) || (float)$v < $min) fail('A number field has an invalid value.', 422);
    return (float)$v;
}

function seed_admin_if_empty(): void {
    $count = (int)db()->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($count === 0) {
        db()->prepare('INSERT INTO users (full_name, username, password_hash, role) VALUES (?,?,?,?)')
            ->execute(['Clem (Admin)', 'admin', password_hash('admin123', PASSWORD_DEFAULT), 'admin']);
    }
}
