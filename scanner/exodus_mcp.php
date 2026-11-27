<?php
/**
 * EXODUS MCP server — exposes the web privacy scanner as an MCP tool so any
 * MCP-capable agent can audit a site. Part of SATAN-CYBR-HCK. Authorized use only.
 *
 * Transport: JSON-RPC 2.0 over stdio (one JSON object per line).
 * Implements: initialize, tools/list, tools/call, ping.
 *
 * Run:
 *   php scanner/exodus_mcp.php
 *
 * Register it in an MCP client (e.g. a mcp.json) as:
 *   { "command": "php", "args": ["/abs/path/scanner/exodus_mcp.php"] }
 *
 * Exposed tool:
 *   scan_privacy(url) -> EXODUS JSON report (trackers, third-party hosts,
 *                        cookies, beacons, privacy score).
 */

const PROTOCOL_VERSION = '2024-11-05';

$in = fopen('php://stdin', 'r');
while (($line = fgets($in)) !== false) {
    $line = trim($line);
    if ($line === '') { continue; }

    $req = json_decode($line, true);
    if (!is_array($req)) { continue; }

    $id     = $req['id']     ?? null;
    $method = $req['method'] ?? '';
    $params = $req['params'] ?? [];

    switch ($method) {
        case 'initialize':
            respond($id, [
                'protocolVersion' => PROTOCOL_VERSION,
                'capabilities'    => ['tools' => new stdClass()],
                'serverInfo'      => ['name' => 'exodus-privacy-scanner', 'version' => '1.0'],
            ]);
            break;

        case 'notifications/initialized':
            // notification, no response
            break;

        case 'ping':
            respond($id, new stdClass());
            break;

        case 'tools/list':
            respond($id, [
                'tools' => [[
                    'name'        => 'scan_privacy',
                    'description' => 'Audit a web page for trackers, third-party scripts, cookies and tracking pixels/beacons. Returns a privacy score and a structured report. Authorized use only: scan sites you own or may test.',
                    'inputSchema' => [
                        'type'       => 'object',
                        'properties' => [
                            'url' => [
                                'type'        => 'string',
                                'description' => 'The URL to scan, e.g. https://techandstream.com',
                            ],
                        ],
                        'required' => ['url'],
                    ],
                ]],
            ]);
            break;

        case 'tools/call':
            $name = $params['name'] ?? '';
            $args = $params['arguments'] ?? [];
            if ($name !== 'scan_privacy') {
                error($id, -32602, "Unknown tool: $name");
                break;
            }
            $url = (string)($args['url'] ?? '');
            if ($url === '') { $url = 'https://techandstream.com'; }
            if (!preg_match('#^https?://#i', $url)) { $url = 'https://' . $url; }
            if (!filter_var($url, FILTER_VALIDATE_URL)) {
                error($id, -32602, "Invalid url: $url");
                break;
            }
            $bin = __DIR__ . '/exodus.php';
            $cmd = escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($bin) . ' '
                 . escapeshellarg($url) . ' --json 2>/dev/null';
            $result = shell_exec($cmd);
            $parsed = json_decode((string)$result, true);
            if (!is_array($parsed)) {
                respond($id, [
                    'content' => [['type' => 'text', 'text' => "Scan failed for $url"]],
                    'isError' => true,
                ]);
                break;
            }
            respond($id, [
                'content' => [[
                    'type' => 'text',
                    'text' => json_encode($parsed, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES),
                ]],
            ]);
            break;

        default:
            if ($id !== null) { error($id, -32601, "Method not found: $method"); }
    }
}

function respond($id, $result): void {
    echo json_encode(['jsonrpc' => '2.0', 'id' => $id, 'result' => $result], JSON_UNESCAPED_SLASHES), "\n";
    @ob_flush(); @flush();
}
function error($id, int $code, string $msg): void {
    echo json_encode(['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $msg]], JSON_UNESCAPED_SLASHES), "\n";
    @ob_flush(); @flush();
}
