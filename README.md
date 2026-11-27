# SATAN-CYBR-HCK

## Threat Intelligence

- [Hijacked Networks & Cryptocurrency Heists](docs/hijacked-networks-crypto-heists.md) — how attackers compromise off-chain infrastructure (routing, DNS, telecom, and servers) to steal cryptocurrency.
- [The Modern Cybercrime Economy: Old Weaknesses, New Attack Surfaces](docs/cybercrime-economy-defense.md) — how attackers combine new attack surfaces with old, unpatched weaknesses, then monetize access through theft, fraud, and extortion.

## Tools

- [Visual Tools for Reverse Engineering: Deobfuscators](docs/reverse-engineering-deobfuscation-tools.md) — browser-based tools that use AST transformations to restore variable names and generate visual control flow graphs for analysis.
- **[biochimera](biochimera/src/main.rs)** — a 403-bypass tester (Rust). Takes a URL that returns 403 and retries it with alternate path mutations, spoofed headers, and HTTP methods, then reports any variant whose status differs from the 403 baseline.
- **[reconstruction](biochimera/src/bin/reconstruction.rs)** — a Red Team recon helper (Rust). Runs five modules against a target:
  - **DNS recon** — A/AAAA, MX, TXT, NS records plus subdomain enumeration.
  - **Proxy / WAF** — CDN and firewall fingerprinting from HTTP headers.
  - **Origin-IP discovery** — tries to find the real server behind a CDN (via leak-prone subdomains and MX hosts).
  - **Port scan** — TCP connect scan of ~20 common service ports.
  - **Timing side-channel** — measures response-time mean/stddev to flag input-dependent timing.
  - **WAF coverage test** (`--waf-test`) — sends benign probe strings (SQLi/XSS/traversal/SSTI/Log4Shell markers) in a query parameter and reports which the WAF blocks vs. passes, to gauge rule coverage.
- **[EXODUS](scanner/exodus.php)** — a web privacy scanner / "anti-mouchard" (PHP). Fetches a page and audits its privacy footprint: third-party resources, known trackers (analytics/ads/fingerprinting), cookies (Secure/HttpOnly/SameSite + tracking heuristics), and 1×1 tracking pixels / beacons. Prints a readable report with a privacy score, or machine-readable JSON with `--json`.

> **Authorized testing only.** These tools send live DNS, TCP, and HTTP requests. Only run them against systems you own or have explicit written permission to test.

### Build & run (Rust tools)

```bash
cd biochimera
cargo build --release

# 403-bypass tester
cargo run --release --bin biochimera -- https://target.example/admin

# Red Team recon (DNS, proxy/WAF, origin-IP, ports, timing)
cargo run --release --bin reconstruction -- https://target.example
# useful flags: --no-ports  --no-subs  --timing-samples <n>  --waf-test  --param <name>
```

### Run EXODUS (web privacy scanner)

Requires PHP 8+ with the `curl` and `dom` extensions (no Composer dependencies).

```bash
php scanner/exodus.php https://techandstream.com

# JSON output (for pipelines / dashboards)
php scanner/exodus.php https://techandstream.com --json

# other flags
#   --timeout <seconds>   request timeout (default 15)
#   --no-color            plain output
#   --ua "<string>"       custom User-Agent
```

The scan reports a **privacy score (0–100, grade A–F)**, every detected tracker with its vendor name, all third-party hosts, cookies with their flags, and any tracking pixels/beacons. Run it against **techandstream.com** (or any site you own) to see its third-party and tracking footprint.

Or use the interactive installer:

```bash
./install.sh
```

### Auto-scan: HTTP API & MCP server

Two wrappers let other services and agents run the scan automatically (both require PHP 8+):

**HTTP API** — `scanner/exodus_api.php`

```bash
php -S 127.0.0.1:8787 scanner/exodus_api.php
curl "http://127.0.0.1:8787/scan?url=https://techandstream.com"
curl -X POST http://127.0.0.1:8787/scan -d '{"url":"https://techandstream.com"}'
```

Endpoints: `GET /health`, `GET /scan?url=...`, `POST /scan` (JSON body). Returns the EXODUS JSON report. Set `EXODUS_API_TOKEN` to require a token (`?token=` or `X-Exodus-Token` header) and `EXODUS_DEFAULT_URL` to set the default target.

**MCP server** — `scanner/exodus_mcp.php` (JSON-RPC 2.0 over stdio)

```bash
php scanner/exodus_mcp.php
```

Register it with any MCP client:

```json
{ "command": "php", "args": ["/abs/path/scanner/exodus_mcp.php"] }
```

It exposes one tool, `scan_privacy(url)`, so an agent can audit a site on demand and get the structured privacy report back.
