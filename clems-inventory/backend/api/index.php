<?php
declare(strict_types=1);

require __DIR__ . '/../config.php';
require __DIR__ . '/../helpers.php';

session_start();
header('X-Content-Type-Options: nosniff');

// Route = everything after "/api/" in the URL
$path   = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '';
$pos    = strpos($path, '/api/');
$route  = trim($pos !== false ? substr($path, $pos + 5) : '', '/');
$parts  = $route === '' ? [] : explode('/', $route);
$method = $_SERVER['REQUEST_METHOD'];
$res    = $parts[0] ?? '';
$id     = isset($parts[1]) && ctype_digit($parts[1]) ? (int)$parts[1] : null;

try {
    switch ($res) {
        case 'auth':         handle_auth($parts[1] ?? '', $method); break;
        case 'dashboard':    current_user(); handle_dashboard(); break;
        case 'users':        require_admin(current_user()); handle_users($method); break;
        case 'categories':
            $user = current_user();
            if ($method !== 'GET') require_admin($user);
            handle_lookup('categories', ['name', 'description'], 'name', $method, $id);
            break;
        case 'suppliers':
            $user = current_user();
            if ($method !== 'GET') require_admin($user);
            handle_lookup('suppliers', ['name', 'contact_person', 'phone', 'email', 'address'], 'name', $method, $id);
            break;
        case 'products':
            $user = current_user();
            if ($method !== 'GET') require_admin($user);
            handle_products($method, $id);
            break;
        case 'transactions': $user = current_user(); handle_transactions($method, $id, $user); break;
        default:             fail('Not found.', 404);
    }
} catch (PDOException $e) {
    fail(DEBUG ? $e->getMessage() : 'Database error. Check backend/config.php and that schema.sql is imported.', 500);
}

function require_admin(array $user): void {
    if (($user['role'] ?? '') !== 'admin') fail('Admin access required.', 403);
}

/* ---------- Auth ---------- */
function handle_auth(string $action, string $method): void {
    if ($action === 'login' && $method === 'POST') {
        seed_admin_if_empty();
        $b = body();
        $st = db()->prepare('SELECT * FROM users WHERE username = ?');
        $st->execute([trim((string)($b['username'] ?? ''))]);
        $u = $st->fetch();
        if (!$u || !password_verify((string)($b['password'] ?? ''), $u['password_hash'])) {
            fail('Wrong username or password.', 401);
        }
        session_regenerate_id(true);
        $_SESSION['user'] = ['id' => (int)$u['id'], 'full_name' => $u['full_name'], 'username' => $u['username'], 'role' => $u['role']];
        respond($_SESSION['user']);
    }
    if ($action === 'logout' && $method === 'POST') {
        $_SESSION = [];
        session_destroy();
        respond(['ok' => true]);
    }
    if ($action === 'me' && $method === 'GET') {
        respond(current_user());
    }
    fail('Not found.', 404);
}

/* ---------- Staff accounts ---------- */
function handle_users(string $method): void {
    if ($method === 'GET') {
        respond(db()->query(
            "SELECT id, full_name, username, role, created_at
             FROM users WHERE role = 'staff' ORDER BY full_name"
        )->fetchAll());
    }
    if ($method !== 'POST') fail('Method not allowed.', 405);

    $b = body();
    $fullName = clean($b['full_name'] ?? null);
    $username = clean($b['username'] ?? null);
    $password = (string)($b['password'] ?? '');
    if (!$fullName || !$username) fail('Name and username are required.', 422);
    if (strlen($password) < 8) fail('Password must be at least 8 characters.', 422);

    try {
        db()->prepare(
            'INSERT INTO users (full_name, username, password_hash, role) VALUES (?,?,?,?)'
        )->execute([$fullName, $username, password_hash($password, PASSWORD_DEFAULT), 'staff']);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') fail('That username is already in use.', 409);
        throw $e;
    }
    respond(['id' => (int)db()->lastInsertId()], 201);
}

/* ---------- Dashboard ---------- */
function handle_dashboard(): void {
    $pdo = db();
    $stats = $pdo->query(
        "SELECT COUNT(*) AS products,
                COALESCE(SUM(stock_qty * unit_cost), 0) AS stock_value,
                COALESCE(SUM(stock_qty <= reorder_level), 0) AS low_count
         FROM products WHERE is_active = 1"
    )->fetch();
    $stats['today_tx'] = (int)$pdo->query('SELECT COUNT(*) FROM stock_transactions WHERE DATE(created_at) = CURDATE()')->fetchColumn();

    $low = $pdo->query(
        "SELECT id, name, unit, stock_qty, reorder_level, max_stock
         FROM products WHERE is_active = 1
         ORDER BY (stock_qty / GREATEST(max_stock, 1)) ASC LIMIT 8"
    )->fetchAll();

    $recent = $pdo->query(
        "SELECT t.id, t.reference_no, t.type, t.created_at, u.full_name AS user_name,
                (SELECT COUNT(*) FROM transaction_items i WHERE i.transaction_id = t.id) AS line_count
         FROM stock_transactions t JOIN users u ON u.id = t.user_id
         ORDER BY t.id DESC LIMIT 6"
    )->fetchAll();

    $week = $pdo->query(
        "SELECT DATE(t.created_at) AS day, t.type, SUM(i.quantity) AS qty
         FROM stock_transactions t JOIN transaction_items i ON i.transaction_id = t.id
         WHERE t.type IN ('IN','OUT') AND t.created_at >= CURDATE() - INTERVAL 6 DAY
         GROUP BY DATE(t.created_at), t.type"
    )->fetchAll();

    respond(['stats' => $stats, 'low' => $low, 'recent' => $recent, 'week' => $week]);
}

/* ---------- Categories & suppliers (same shape, so one handler) ---------- */
function handle_lookup(string $table, array $fields, string $required, string $method, ?int $id): void {
    $pdo = db();
    if ($method === 'GET') {
        respond($pdo->query("SELECT * FROM `$table` ORDER BY name")->fetchAll());
    }
    if ($method === 'POST' || $method === 'PUT') {
        $b = body();
        $vals = [];
        foreach ($fields as $f) $vals[$f] = clean($b[$f] ?? null);
        if ($vals[$required] === null) fail('Name is required.', 422);
        if ($method === 'POST') {
            $cols = implode(',', array_map(fn($f) => "`$f`", $fields));
            $qs   = implode(',', array_fill(0, count($fields), '?'));
            try {
                $pdo->prepare("INSERT INTO `$table` ($cols) VALUES ($qs)")->execute(array_values($vals));
            } catch (PDOException $e) {
                if ($e->getCode() === '23000') fail('That name already exists.', 409);
                throw $e;
            }
            respond(['id' => (int)$pdo->lastInsertId()], 201);
        }
        if (!$id) fail('Missing id.', 422);
        $set = implode(',', array_map(fn($f) => "`$f` = ?", $fields));
        $pdo->prepare("UPDATE `$table` SET $set WHERE id = ?")->execute([...array_values($vals), $id]);
        respond(['ok' => true]);
    }
    if ($method === 'DELETE' && $id) {
        try {
            $pdo->prepare("DELETE FROM `$table` WHERE id = ?")->execute([$id]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail('This is still used by products, so it cannot be deleted.', 409);
            throw $e;
        }
        respond(['ok' => true]);
    }
    fail('Method not allowed.', 405);
}

/* ---------- Products ---------- */
function product_input(): array {
    $b = body();
    $sku  = clean($b['sku'] ?? null);
    $name = clean($b['name'] ?? null);
    if (!$sku || !$name)            fail('SKU and name are required.', 422);
    if (empty($b['category_id']))   fail('Pick a category.', 422);
    return [
        'sku' => $sku, 'name' => $name,
        'category_id'   => (int)$b['category_id'],
        'supplier_id'   => empty($b['supplier_id']) ? null : (int)$b['supplier_id'],
        'unit'          => clean($b['unit'] ?? null) ?? 'pc',
        'unit_cost'     => num($b['unit_cost'] ?? 0),
        'selling_price' => num($b['selling_price'] ?? 0),
        'reorder_level' => num($b['reorder_level'] ?? 0),
        'max_stock'     => num($b['max_stock'] ?? 1, 1),
        'stock_qty'     => num($b['stock_qty'] ?? 0),
    ];
}

function handle_products(string $method, ?int $id): void {
    $pdo = db();
    if ($method === 'GET') {
        respond($pdo->query(
            "SELECT p.*, c.name AS category_name, s.name AS supplier_name
             FROM products p
             JOIN categories c ON c.id = p.category_id
             LEFT JOIN suppliers s ON s.id = p.supplier_id
             WHERE p.is_active = 1 ORDER BY p.name"
        )->fetchAll());
    }
    if ($method === 'POST') {
        $p = product_input();
        try {
            $pdo->prepare(
                'INSERT INTO products (sku,name,category_id,supplier_id,unit,unit_cost,selling_price,reorder_level,max_stock,stock_qty)
                 VALUES (:sku,:name,:category_id,:supplier_id,:unit,:unit_cost,:selling_price,:reorder_level,:max_stock,:stock_qty)'
            )->execute($p);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail('That SKU is already in use.', 409);
            throw $e;
        }
        respond(['id' => (int)$pdo->lastInsertId()], 201);
    }
    if ($method === 'PUT' && $id) {
        $p = product_input();
        unset($p['stock_qty']); // stock only changes through transactions
        try {
            $pdo->prepare(
                'UPDATE products SET sku=:sku,name=:name,category_id=:category_id,supplier_id=:supplier_id,unit=:unit,
                 unit_cost=:unit_cost,selling_price=:selling_price,reorder_level=:reorder_level,max_stock=:max_stock WHERE id=:id'
            )->execute($p + ['id' => $id]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail('That SKU is already in use.', 409);
            throw $e;
        }
        respond(['ok' => true]);
    }
    if ($method === 'DELETE' && $id) {
        $used = $pdo->prepare('SELECT COUNT(*) FROM transaction_items WHERE product_id = ?');
        $used->execute([$id]);
        if ((int)$used->fetchColumn() > 0) {
            $pdo->prepare('UPDATE products SET is_active = 0 WHERE id = ?')->execute([$id]);
            respond(['ok' => true, 'archived' => true]);
        }
        $pdo->prepare('DELETE FROM products WHERE id = ?')->execute([$id]);
        respond(['ok' => true]);
    }
    fail('Method not allowed.', 405);
}

/* ---------- Stock transactions ---------- */
function handle_transactions(string $method, ?int $id, array $user): void {
    $pdo = db();

    if ($method === 'GET' && $id) {
        $st = $pdo->prepare(
            'SELECT t.*, u.full_name AS user_name, s.name AS supplier_name
             FROM stock_transactions t JOIN users u ON u.id = t.user_id
             LEFT JOIN suppliers s ON s.id = t.supplier_id WHERE t.id = ?'
        );
        $st->execute([$id]);
        $tx = $st->fetch() ?: fail('Transaction not found.', 404);
        $it = $pdo->prepare(
            'SELECT i.*, p.name AS product_name, p.sku, p.unit
             FROM transaction_items i JOIN products p ON p.id = i.product_id WHERE i.transaction_id = ?'
        );
        $it->execute([$id]);
        $tx['items'] = $it->fetchAll();
        respond($tx);
    }

    if ($method === 'GET') {
        $type = $_GET['type'] ?? '';
        $where = in_array($type, ['IN', 'OUT', 'ADJUST'], true) ? 'WHERE t.type = ' . $pdo->quote($type) : '';
        respond($pdo->query(
            "SELECT t.id, t.reference_no, t.type, t.notes, t.created_at,
                    u.full_name AS user_name, s.name AS supplier_name,
                    COUNT(i.id) AS line_count, COALESCE(SUM(i.quantity * i.unit_cost), 0) AS total_value
             FROM stock_transactions t
             JOIN users u ON u.id = t.user_id
             LEFT JOIN suppliers s ON s.id = t.supplier_id
             LEFT JOIN transaction_items i ON i.transaction_id = t.id
             $where GROUP BY t.id ORDER BY t.id DESC LIMIT 200"
        )->fetchAll());
    }

    if ($method === 'POST') {
        $b = body();
        $type  = $b['type'] ?? '';
        $lines = $b['items'] ?? [];
        if (!in_array($type, ['IN', 'OUT', 'ADJUST'], true)) fail('Pick a transaction type.', 422);
        if ($type === 'IN' && ($user['role'] ?? '') !== 'admin') fail('Only admins can receive new stock.', 403);
        if (($user['role'] ?? '') !== 'admin' && $type !== 'OUT') fail('Staff can only record stock usage.', 403);
        if (!is_array($lines) || count($lines) === 0)         fail('Add at least one product.', 422);

        $pdo->beginTransaction();
        try {
            $ref = 'TX-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));
            $pdo->prepare('INSERT INTO stock_transactions (reference_no,type,supplier_id,user_id,notes) VALUES (?,?,?,?,?)')
                ->execute([$ref, $type, $type === 'IN' && !empty($b['supplier_id']) ? (int)$b['supplier_id'] : null, $user['id'], clean($b['notes'] ?? null)]);
            $txId = (int)$pdo->lastInsertId();

            $seen = [];
            foreach ($lines as $l) {
                $pid = (int)($l['product_id'] ?? 0);
                if (!$pid || isset($seen[$pid])) throw new RuntimeException('Each product can only appear once per transaction.');
                $seen[$pid] = true;
                $qty = num($l['quantity'] ?? 0, $type === 'ADJUST' ? 0 : 0.01);

                $p = $pdo->prepare('SELECT name, stock_qty, unit_cost FROM products WHERE id = ? AND is_active = 1 FOR UPDATE');
                $p->execute([$pid]);
                $prod = $p->fetch();
                if (!$prod) throw new RuntimeException('A selected product no longer exists.');

                $cost = $type === 'IN' && isset($l['unit_cost']) && $l['unit_cost'] !== '' ? num($l['unit_cost']) : (float)$prod['unit_cost'];
                $new = match ($type) {
                    'IN'     => (float)$prod['stock_qty'] + $qty,
                    'OUT'    => (float)$prod['stock_qty'] - $qty,
                    'ADJUST' => $qty, // counted quantity
                };
                if ($new < 0) throw new RuntimeException("Not enough {$prod['name']} in stock (only {$prod['stock_qty']} left).");

                $pdo->prepare('UPDATE products SET stock_qty = ?, unit_cost = ? WHERE id = ?')->execute([$new, $cost, $pid]);
                $pdo->prepare('INSERT INTO transaction_items (transaction_id,product_id,quantity,unit_cost) VALUES (?,?,?,?)')
                    ->execute([$txId, $pid, $qty, $cost]);
            }
            $pdo->commit();
            respond(['id' => $txId, 'reference_no' => $ref], 201);
        } catch (RuntimeException $e) {
            $pdo->rollBack();
            fail($e->getMessage(), 422);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }
    fail('Method not allowed.', 405);
}
