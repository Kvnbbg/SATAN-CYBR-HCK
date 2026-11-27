<?php
/**
 * EXODUS — Web Privacy Scanner (anti-mouchard)
 * Part of the SATAN-CYBR-HCK toolkit.
 *
 * Audits a web page for third-party resources, known trackers,
 * cookies and tracking pixels/beacons, then prints a privacy report.
 *
 * It ONLY sends normal HTTP(S) GET requests and parses the returned
 * page. No exploitation, no authentication bypass, no attack traffic.
 *
 * AUTHORIZED USE ONLY: run this against sites you own or are explicitly
 * authorized to audit (e.g. techandstream.com).
 *
 * Usage:
 *   php exodus.php <url>
 *   php exodus.php https://techandstream.com
 *   php exodus.php https://techandstream.com --json
 *   php exodus.php https://example.com --timeout 20 --no-color
 */

error_reporting(E_ALL & ~E_DEPRECATED);

// ---------------------------------------------------------------------------
// Known tracker / analytics / ad / fingerprinting host fragments.
// A third-party host is flagged when it contains one of these fragments.
// Not exhaustive; covers the common ad-tech and analytics ecosystem.
// ---------------------------------------------------------------------------
const TRACKERS = [
    'google-analytics.com'        => 'Google Analytics',
    'googletagmanager.com'        => 'Google Tag Manager',
    'googlesyndication.com'       => 'Google AdSense',
    'googleadservices.com'        => 'Google Ads',
    'doubleclick.net'             => 'Google DoubleClick',
    'google.com/ads'              => 'Google Ads',
    'gstatic.com/recaptcha'       => 'Google reCAPTCHA',
    'connect.facebook.net'        => 'Meta Pixel (Facebook)',
    'facebook.com/tr'             => 'Meta Pixel (Facebook)',
    'facebook.net'                => 'Facebook SDK',
    'analytics.tiktok.com'        => 'TikTok Pixel',
    'tiktok.com/i18n/pixel'       => 'TikTok Pixel',
    'snap.licdn.com'              => 'LinkedIn Insight',
    'px.ads.linkedin.com'         => 'LinkedIn Ads',
    'bat.bing.com'                => 'Microsoft/Bing UET',
    'clarity.ms'                  => 'Microsoft Clarity',
    'hotjar.com'                  => 'Hotjar',
    'hotjar.io'                   => 'Hotjar',
    'fullstory.com'               => 'FullStory',
    'mouseflow.com'               => 'Mouseflow',
    'crazyegg.com'                => 'Crazy Egg',
    'segment.com'                 => 'Segment',
    'segment.io'                  => 'Segment',
    'cdn.segment.com'             => 'Segment',
    'mixpanel.com'                => 'Mixpanel',
    'amplitude.com'               => 'Amplitude',
    'heap.io'                     => 'Heap',
    'heapanalytics.com'           => 'Heap',
    'matomo'                      => 'Matomo',
    'piwik'                       => 'Matomo/Piwik',
    'plausible.io'                => 'Plausible',
    'posthog.com'                 => 'PostHog',
    'intercom.io'                 => 'Intercom',
    'intercomcdn.com'             => 'Intercom',
    'drift.com'                   => 'Drift',
    'hubspot.com'                 => 'HubSpot',
    'hs-scripts.com'              => 'HubSpot',
    'hs-analytics.net'            => 'HubSpot Analytics',
    'criteo.com'                  => 'Criteo',
    'criteo.net'                  => 'Criteo',
    'taboola.com'                 => 'Taboola',
    'outbrain.com'                => 'Outbrain',
    'adroll.com'                  => 'AdRoll',
    'adnxs.com'                   => 'AppNexus/Xandr',
    'rubiconproject.com'          => 'Magnite/Rubicon',
    'pubmatic.com'                => 'PubMatic',
    'openx.net'                   => 'OpenX',
    'scorecardresearch.com'       => 'Comscore',
    'quantserve.com'              => 'Quantcast',
    'quantcount.com'              => 'Quantcast',
    'chartbeat.com'               => 'Chartbeat',
    'newrelic.com'                => 'New Relic',
    'nr-data.net'                 => 'New Relic',
    'sentry.io'                   => 'Sentry',
    'bugsnag.com'                 => 'Bugsnag',
    'cloudflareinsights.com'      => 'Cloudflare Web Analytics',
    'yandex.ru/metrika'           => 'Yandex Metrica',
    'mc.yandex.ru'                => 'Yandex Metrica',
    'vk.com/rtrg'                 => 'VK Retargeting',
    'twitter.com/i/adsct'         => 'X/Twitter Ads',
    'ads-twitter.com'             => 'X/Twitter Ads',
    'pinterest.com/ct'            => 'Pinterest Tag',
    'pinimg.com'                  => 'Pinterest',
    'snapchat.com'                => 'Snapchat Pixel',
    'sc-static.net'               => 'Snapchat',
    'optimizely.com'              => 'Optimizely',
    'vwo.com'                     => 'VWO',
    'onetrust.com'                => 'OneTrust (consent)',
    'cookiebot.com'               => 'Cookiebot (consent)',
    'cookielaw.org'               => 'OneTrust CookiePro',
    'usercentrics.eu'             => 'Usercentrics (consent)',
    'fingerprintjs.com'           => 'FingerprintJS',
    'fpjs.io'                     => 'FingerprintJS',
    'addthis.com'                 => 'AddThis',
    'sharethis.com'               => 'ShareThis',
    'zdassets.com'                => 'Zendesk',
    'zopim.com'                   => 'Zendesk Chat',
    'tawk.to'                     => 'Tawk.to',
    'livechatinc.com'             => 'LiveChat',
    'klaviyo.com'                 => 'Klaviyo',
    'mailchimp.com'               => 'Mailchimp',
    'list-manage.com'             => 'Mailchimp',
    'mautic'                      => 'Mautic',
    'branch.io'                   => 'Branch',
    'appsflyer.com'               => 'AppsFlyer',
    'adjust.com'                  => 'Adjust',
    'kochava.com'                 => 'Kochava',
];

// Cookie names that strongly indicate tracking.
const TRACKING_COOKIES = [
    '_ga', '_gid', '_gat', '_gcl', '__utm', '_fbp', '_fbc', 'fr',
    '_hjsession', '_hjid', 'amplitude', 'ajs_', 'mp_', 'intercom-',
    '__hstc', '__hssc', 'hubspotutk', 'mc_', '_pin_', 'personalization_id',
    'muc_ads', 'IDE', 'DSID', 'NID', 'ANID', '_clck', '_clsk', 'optimizely',
];

// ---------------------------------------------------------------------------
// CLI parsing
// ---------------------------------------------------------------------------
$args    = array_slice($argv, 1);
$url     = null;
$json    = false;
$color   = true;
$timeout = 15;
$ua      = 'EXODUS-PrivacyScanner/1.0 (+SATAN-CYBR-HCK; authorized audit)';

for ($i = 0; $i < count($args); $i++) {
    $a = $args[$i];
    switch ($a) {
        case '--json':     $json = true; break;
        case '--no-color': $color = false; break;
        case '--timeout':  $timeout = (int)($args[++$i] ?? 15); break;
        case '--ua':       $ua = (string)($args[++$i] ?? $ua); break;
        case '-h': case '--help':
            fwrite(STDOUT, "EXODUS web privacy scanner\n".
                "Usage: php exodus.php <url> [--json] [--no-color] [--timeout N] [--ua STRING]\n");
            exit(0);
        default:
            if ($url === null && $a[0] !== '-') { $url = $a; }
    }
}

if ($url === null) { $url = 'https://techandstream.com'; }
if (!preg_match('#^https?://#i', $url)) { $url = 'https://' . $url; }

$parts = parse_url($url);
if ($parts === false || empty($parts['host'])) {
    fwrite(STDERR, "Invalid URL: $url\n");
    exit(2);
}
$targetHost = strtolower($parts['host']);
$baseDomain = registrableDomain($targetHost);

// ---------------------------------------------------------------------------
// Fetch
// ---------------------------------------------------------------------------
$rawHeaders = [];
$ch = curl_init();
curl_setopt_array($ch, [
    CURLOPT_URL            => $url,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_MAXREDIRS      => 5,
    CURLOPT_TIMEOUT        => $timeout,
    CURLOPT_CONNECTTIMEOUT => $timeout,
    CURLOPT_USERAGENT      => $ua,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2,
    CURLOPT_ENCODING       => '',
    CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$rawHeaders) {
        $rawHeaders[] = $line;
        return strlen($line);
    },
]);
$body     = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
$finalUrl = curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);
$errNo    = curl_errno($ch);
$errStr   = curl_error($ch);
curl_close($ch);

if ($errNo !== 0) {
    if ($json) {
        echo json_encode(['error' => $errStr, 'url' => $url], JSON_PRETTY_PRINT), "\n";
    } else {
        fwrite(STDERR, "Fetch failed for $url: $errStr\n");
    }
    exit(1);
}

// ---------------------------------------------------------------------------
// Parse cookies from Set-Cookie headers
// ---------------------------------------------------------------------------
$cookies = [];
foreach ($rawHeaders as $h) {
    if (stripos($h, 'set-cookie:') === 0) {
        $cookies[] = parseCookie(trim(substr($h, strlen('set-cookie:'))), $targetHost, $baseDomain);
    }
}

// ---------------------------------------------------------------------------
// Parse HTML for external resources
// ---------------------------------------------------------------------------
$resources = []; // each: ['url','host','type','thirdParty']
$beacons   = [];

if (is_string($body) && $body !== '') {
    $dom = new DOMDocument();
    libxml_use_internal_errors(true);
    $dom->loadHTML($body, LIBXML_NOWARNING | LIBXML_NOERROR);
    libxml_clear_errors();
    $xp = new DOMXPath($dom);

    $collect = function (string $query, string $attr, string $type) use ($xp, &$resources, $finalUrl, $baseDomain) {
        foreach ($xp->query($query) as $node) {
            $src = trim($node->getAttribute($attr));
            if ($src === '' || stripos($src, 'data:') === 0 || stripos($src, 'javascript:') === 0) continue;
            $abs  = absUrl($src, $finalUrl);
            $host = strtolower(parse_url($abs, PHP_URL_HOST) ?? '');
            if ($host === '') continue;
            $resources[] = [
                'url'        => $abs,
                'host'       => $host,
                'type'       => $type,
                'thirdParty' => registrableDomain($host) !== $baseDomain,
                'node'       => $node,
            ];
        }
    };

    $collect('//script[@src]',                      'src',  'script');
    $collect('//link[@href]',                        'href', 'link');
    $collect('//iframe[@src]',                       'src',  'iframe');
    $collect('//img[@src]',                          'src',  'img');

    // Tracking pixels / beacons: tiny images or third-party images.
    foreach ($resources as $r) {
        if ($r['type'] !== 'img') continue;
        $node = $r['node'];
        $w = (int)$node->getAttribute('width');
        $h = (int)$node->getAttribute('height');
        $tiny = ($w === 1 || $h === 1 || ($w > 0 && $w <= 2 && $h > 0 && $h <= 2));
        if ($tiny || $r['thirdParty']) {
            $beacons[] = ['url' => $r['url'], 'host' => $r['host'], 'tiny' => $tiny, 'thirdParty' => $r['thirdParty']];
        }
    }
    // strip DOM node refs before output
    foreach ($resources as &$r) { unset($r['node']); }
    unset($r);
}

// ---------------------------------------------------------------------------
// Classify
// ---------------------------------------------------------------------------
$thirdPartyHosts = [];
foreach ($resources as $r) {
    if ($r['thirdParty']) {
        $thirdPartyHosts[$r['host']] = ($thirdPartyHosts[$r['host']] ?? 0) + 1;
    }
}
ksort($thirdPartyHosts);

$trackersFound = []; // host => label
foreach ($resources as $r) {
    $hit = matchTracker($r['url']) ?? matchTracker($r['host']);
    if ($hit !== null) { $trackersFound[$r['host']] = $hit; }
}
// also scan inline scripts for obvious tracker endpoints
if (is_string($body)) {
    foreach (TRACKERS as $frag => $label) {
        if (stripos($body, $frag) !== false) {
            // only record if not already captured as a resource host
            $already = false;
            foreach ($trackersFound as $lbl) { if ($lbl === $label) { $already = true; break; } }
            if (!$already) { $trackersFound['(inline) ' . $frag] = $label; }
        }
    }
}
ksort($trackersFound);

$trackingCookies = array_values(array_filter($cookies, fn($c) => $c['tracking']));

// Privacy score: start at 100, subtract for findings (floored at 0).
$score = 100;
$score -= count($trackersFound) * 8;
$score -= count($thirdPartyHosts) * 2;
$score -= count($trackingCookies) * 5;
$score -= count($beacons) * 3;
$score  = max(0, min(100, $score));
$grade  = $score >= 90 ? 'A' : ($score >= 75 ? 'B' : ($score >= 60 ? 'C' : ($score >= 40 ? 'D' : 'F')));

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------
if ($json) {
    echo json_encode([
        'target'            => $url,
        'final_url'         => $finalUrl,
        'http_status'       => $httpCode,
        'base_domain'       => $baseDomain,
        'privacy_score'     => $score,
        'grade'             => $grade,
        'trackers'          => $trackersFound,
        'third_party_hosts' => $thirdPartyHosts,
        'cookies'           => $cookies,
        'tracking_cookies'  => array_map(fn($c) => $c['name'], $trackingCookies),
        'beacons'           => $beacons,
        'scanned_at'        => gmdate('c'),
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), "\n";
    exit(0);
}

$c = fn($code, $s) => $color ? "\033[{$code}m{$s}\033[0m" : $s;
$bold = fn($s) => $c('1', $s);

echo "\n", $bold("  EXODUS — Web Privacy Scan"), "\n";
echo "  ", str_repeat('=', 48), "\n";
echo "  Target      : $url\n";
echo "  Final URL   : $finalUrl\n";
echo "  HTTP status : $httpCode\n";
echo "  Base domain : $baseDomain\n";
$scoreColor = $score >= 75 ? '32' : ($score >= 50 ? '33' : '31');
echo "  Privacy score: ", $c($scoreColor, "$score/100  (grade $grade)"), "\n\n";

section("Trackers detected (" . count($trackersFound) . ")");
if ($trackersFound) {
    foreach ($trackersFound as $host => $label) {
        echo "    ", $c('31', '•'), " ", str_pad($label, 26), "  $host\n";
    }
} else { echo "    ", $c('32', 'None found.'), "\n"; }

echo "\n";
section("Third-party hosts (" . count($thirdPartyHosts) . ")");
if ($thirdPartyHosts) {
    foreach ($thirdPartyHosts as $host => $n) {
        echo "    ", str_pad($host, 40), "  $n resource(s)\n";
    }
} else { echo "    None.\n"; }

echo "\n";
section("Cookies (" . count($cookies) . ")");
if ($cookies) {
    foreach ($cookies as $ck) {
        $flags = [];
        if ($ck['secure'])   $flags[] = 'Secure';
        if ($ck['httponly']) $flags[] = 'HttpOnly';
        if ($ck['samesite']) $flags[] = 'SameSite=' . $ck['samesite'];
        $tag = $ck['tracking'] ? $c('31', '[tracking]') : '';
        $tp  = $ck['thirdParty'] ? $c('33', '[3rd-party]') : '';
        echo "    ", str_pad($ck['name'], 22), " ", str_pad($ck['domain'], 24),
             " ", implode(',', $flags), " $tag $tp\n";
    }
} else { echo "    None set on this response.\n"; }

echo "\n";
section("Beacons / pixels (" . count($beacons) . ")");
if ($beacons) {
    foreach ($beacons as $b) {
        $why = [];
        if ($b['tiny'])       $why[] = '1x1';
        if ($b['thirdParty']) $why[] = '3rd-party';
        echo "    ", $c('33', '•'), " ", $b['host'], "  (", implode(',', $why), ")\n";
    }
} else { echo "    None detected.\n"; }

echo "\n  ", str_repeat('-', 48), "\n";
echo "  Summary: ", count($trackersFound), " trackers, ",
     count($thirdPartyHosts), " third-party hosts, ",
     count($trackingCookies), " tracking cookies, ",
     count($beacons), " beacons.\n";
echo "  ", $c('90', 'Authorized use only. Scan sites you own or are permitted to audit.'), "\n\n";

exit(0);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function section(string $title): void {
    global $color;
    echo "  ", ($color ? "\033[1;36m" : ""), $title, ($color ? "\033[0m" : ""), "\n";
}

function matchTracker(string $s): ?string {
    $s = strtolower($s);
    foreach (TRACKERS as $frag => $label) {
        if (strpos($s, $frag) !== false) return $label;
    }
    return null;
}

function parseCookie(string $raw, string $host, string $baseDomain): array {
    $parts = array_map('trim', explode(';', $raw));
    $nv    = explode('=', $parts[0], 2);
    $name  = $nv[0] ?? '';
    $attrs = ['domain' => $host, 'secure' => false, 'httponly' => false, 'samesite' => ''];
    for ($i = 1; $i < count($parts); $i++) {
        $p  = $parts[$i];
        $kv = explode('=', $p, 2);
        $k  = strtolower(trim($kv[0]));
        $v  = isset($kv[1]) ? trim($kv[1]) : '';
        if ($k === 'domain')   $attrs['domain']   = ltrim(strtolower($v), '.');
        if ($k === 'secure')   $attrs['secure']   = true;
        if ($k === 'httponly') $attrs['httponly'] = true;
        if ($k === 'samesite') $attrs['samesite'] = $v;
    }
    $tracking = false;
    foreach (TRACKING_COOKIES as $frag) {
        if (stripos($name, $frag) === 0 || stripos($name, $frag) !== false) { $tracking = true; break; }
    }
    return [
        'name'       => $name,
        'domain'     => $attrs['domain'],
        'secure'     => $attrs['secure'],
        'httponly'   => $attrs['httponly'],
        'samesite'   => $attrs['samesite'],
        'thirdParty' => registrableDomain($attrs['domain']) !== $baseDomain,
        'tracking'   => $tracking,
    ];
}

function absUrl(string $rel, string $base): string {
    if (preg_match('#^https?://#i', $rel)) return $rel;
    if (strpos($rel, '//') === 0) {
        $scheme = parse_url($base, PHP_URL_SCHEME) ?: 'https';
        return $scheme . ':' . $rel;
    }
    $b = parse_url($base);
    $scheme = $b['scheme'] ?? 'https';
    $host   = $b['host'] ?? '';
    $port   = isset($b['port']) ? ':' . $b['port'] : '';
    if ($rel !== '' && $rel[0] === '/') return "$scheme://$host$port$rel";
    $path = $b['path'] ?? '/';
    $dir  = substr($path, 0, strrpos($path, '/') + 1);
    return "$scheme://$host$port$dir$rel";
}

/** Rough registrable-domain: last two labels (handles common cases). */
function registrableDomain(string $host): string {
    $host = strtolower(rtrim($host, '.'));
    $labels = explode('.', $host);
    $n = count($labels);
    if ($n <= 2) return $host;
    // common two-level public suffixes
    $twoLevel = ['co.uk','org.uk','gov.uk','ac.uk','com.au','co.nz','co.jp','com.br','co.in'];
    $lastTwo = $labels[$n-2] . '.' . $labels[$n-1];
    if (in_array($lastTwo, $twoLevel, true) && $n >= 3) {
        return $labels[$n-3] . '.' . $lastTwo;
    }
    return $lastTwo;
}
