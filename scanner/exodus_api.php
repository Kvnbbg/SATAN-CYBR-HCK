<?php
/**
 * EXODUS HTTP API — thin JSON wrapper around exodus.php.
 * Part of the SATAN-CYBR-HCK toolkit. Authorized use only.
 *
 * Start it with PHP's built-in server:
 *   php -S 127.0.0.1:8787 scanner/exodus_api.php
 *
 * Endpoints:
 *   GET /health
 *       -> {"status":"ok","service":"exodus-api","version":"1.0"}
 *   GET /scan?url=<url>[&token=...]
 *   POST /scan   body: {"url":"https://techandstream.com"}
 *       -> the EXODUS --json report for that URL.
 *
 * Optional auth: set EXODUS_API_TOKEN in the environment. When set, every
 * /scan request must send it as ?token=... or header `X-Exodus-Token`.
 * A default target can be set with EXODUS_DEFAULT_URL (used when no url given).
 */

header('Content-Type: application/json');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path   = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

function out(int $code, array $body): void {
    http_response_code($code);
    echo json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), "\n";
    exit;
}

if ($path === '/health' || $path === '/') {
    out(200, ['status' => 'ok', 'service' => 'exodus-api', 'version' => '1.0']);
}

if ($path !== '/scan') {
    out(404, ['error' => 'not found', 'endpoints' => ['/health', '/scan']]);
}

// Optional token auth.
$required = getenv('EXODUS_API_TOKEN') ?: '';
if ($required !== '') {
    $given = $_GET['token']
        ?? ($_SERVER['HTTP_X_EXODUS_TOKEN'] ?? '');
    if (!hash_equals($required, (string)$given)) {
        out(401, ['error' => 'unauthorized']);
    }
}

// Resolve target URL.
$url = '';
if ($method === 'POST') {
    $raw  = file_get_contents('php://input');
    $json = json_decode($raw, true);
    $url  = is_array($json) ? (string)($json['url'] ?? '') : '';
    if ($url === '') { $url = (string)($_POST['url'] ?? ''); }
} else {
    $url = (string)($_GET['url'] ?? '');
}
if ($url === '') { $url = getenv('EXODUS_DEFAULT_URL') ?: 'https://techandstream.com'; }

// Basic validation.
if (!preg_match('#^https?://#i', $url)) { $url = 'https://' . $url; }
if (!filter_var($url, FILTER_VALIDATE_URL)) {
    out(400, ['error' => 'invalid url', 'url' => $url]);
}

// Run the scanner and return its JSON.
$bin = __DIR__ . '/exodus.php';
$cmd = escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($bin) . ' '
     . escapeshellarg($url) . ' --json 2>/dev/null';
$result = shell_exec($cmd);
$parsed = json_decode((string)$result, true);

if (!is_array($parsed)) {
    out(502, ['error' => 'scan failed', 'url' => $url]);
}
out(200, $parsed);
