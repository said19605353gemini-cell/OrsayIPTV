/**
 * OrsayIPTV - PC / Telefon Web Kumanda, LAN TV Kesif, UPnP/DLNA & Yayin Aynasi Sunucusu
 * Saf Node.js (harici paket gerektirmez).
 *
 * Varsayilan ag ayarlari: PC 192.168.1.6 | TV 192.168.1.9 (UE48H5103 / H-Serisi)
 * Kullanim: node remote/tv_kumanda.js [port]
 */
'use strict';

var http = require('http');
var https = require('https');
var dgram = require('dgram');
var net = require('net');
var os = require('os');
var fs = require('fs');
var path = require('path');
var urlMod = require('url');
var execFileSync = require('child_process').execFileSync;

var ROOT_DIR = path.resolve(__dirname, '..');
var LISTS_DIR = path.join(ROOT_DIR, 'lists');
var PORT = parseInt(process.argv[2] || process.env.PORT || '8787', 10) || 8787;
var DEFAULT_TV_IP = process.env.TV_IP || '192.168.1.9';
var UI_PATH = path.join(__dirname, 'index.html');

var tvState = null;
var tvLastSeenMs = 0;
var tvRemoteIp = DEFAULT_TV_IP;
var commandQueue = [];
var lastLanScan = [];

function getLocalIps() {
    var ifaces = os.networkInterfaces();
    var ips = [];
    var names = Object.keys(ifaces);
    for (var i = 0; i < names.length; i++) {
        var list = ifaces[names[i]] || [];
        for (var j = 0; j < list.length; j++) {
            var info = list[j];
            if (info && info.family === 'IPv4' && !info.internal) {
                ips.push(info.address);
            }
        }
    }
    return ips;
}

function sendJson(res, statusCode, obj) {
    var body = JSON.stringify(obj);
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With',
        'Cache-Control': 'no-store'
    });
    res.end(body);
}

function readBody(req, cb) {
    var chunks = [];
    var total = 0;
    req.on('data', function (c) {
        total += c.length;
        if (total <= 5 * 1024 * 1024) {
            chunks.push(c);
        }
    });
    req.on('end', function () {
        cb(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', function () {
        cb('');
    });
}

function probePort(host, port, timeoutMs, cb) {
    var sock = new net.Socket();
    var done = false;
    sock.setTimeout(timeoutMs);
    sock.on('connect', function () {
        if (!done) { done = true; sock.destroy(); cb(true); }
    });
    sock.on('timeout', function () {
        if (!done) { done = true; sock.destroy(); cb(false); }
    });
    sock.on('error', function () {
        if (!done) { done = true; sock.destroy(); cb(false); }
    });
    sock.connect(port, host);
}

function httpGetText(targetUrl, timeoutMs, cb) {
    var parsed = urlMod.parse(targetUrl);
    var req = http.get({
        hostname: parsed.hostname,
        port: parsed.port || 80,
        path: parsed.path,
        timeout: timeoutMs || 2500
    }, function (resp) {
        var chunks = [];
        resp.on('data', function (c) { chunks.push(c); });
        resp.on('end', function () {
            cb(null, resp.statusCode, Buffer.concat(chunks).toString('utf8'));
        });
    });
    req.on('timeout', function () { req.destroy(); });
    req.on('error', function (err) { cb(err, 0, ''); });
}

function scanLanSamsungTvs(cb) {
    var foundMap = {};
    var ipsToBind = getLocalIps();
    if (ipsToBind.length === 0) {
        ipsToBind = ['0.0.0.0'];
    }
    var sockets = [];
    var ssdpQuery = Buffer.from(
        'M-SEARCH * HTTP/1.1\r\n' +
        'HOST: 239.255.255.250:1900\r\n' +
        'MAN: "ssdp:discover"\r\n' +
        'MX: 2\r\n' +
        'ST: ssdp:all\r\n\r\n'
    );

    ipsToBind.forEach(function (bindIp) {
        try {
            var sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
            sockets.push(sock);
            sock.on('message', function (msg, rinfo) {
                var txt = msg.toString('utf8');
                var ip = rinfo.address;
                if (!foundMap[ip]) {
                    var isSamsung = /samsung/i.test(txt);
                    var locMatch = /LOCATION:\s*([^\r\n]+)/i.exec(txt);
                    if (isSamsung || /MediaRenderer|RemoteControlReceiver|dial/i.test(txt)) {
                        foundMap[ip] = {
                            ip: ip,
                            samsung: isSamsung,
                            location: locMatch ? locMatch[1].trim() : '',
                            ports: {}
                        };
                    }
                }
            });
            sock.on('error', function () {});
            sock.bind(0, bindIp, function () {
                try { sock.setBroadcast(true); } catch (e1) {}
                try { sock.send(ssdpQuery, 0, ssdpQuery.length, 1900, '239.255.255.250'); } catch (e2) {}
            });
        } catch (e) {}
    });

    setTimeout(function () {
        sockets.forEach(function (s) { try { s.close(); } catch (e3) {} });
        var targetIp = tvRemoteIp || DEFAULT_TV_IP;
        if (targetIp && !foundMap[targetIp]) {
            foundMap[targetIp] = { ip: targetIp, samsung: true, location: 'Varsayilan TV IP', ports: {} };
        }
        var ips = Object.keys(foundMap);
        if (ips.length === 0) {
            lastLanScan = [];
            cb([]);
            return;
        }
        var portsToCheck = [7676, 8080, 8443, 8000, 9197];
        var pending = ips.length * portsToCheck.length;
        ips.forEach(function (ip) {
            portsToCheck.forEach(function (p) {
                probePort(ip, p, 900, function (open) {
                    foundMap[ip].ports[p] = open;
                    pending -= 1;
                    if (pending === 0) {
                        lastLanScan = ips.map(function (k) { return foundMap[k]; });
                        cb(lastLanScan);
                    }
                });
            });
        });
    }, 1800);
}

function sendSoapRequest(tvIp, port, paths, serviceUrn, actionName, bodyInner, cb) {
    var soap =
        '<?xml version="1.0" encoding="utf-8"?>' +
        '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">' +
        '<s:Body>' +
        '<u:' + actionName + ' xmlns:u="' + serviceUrn + '">' +
        bodyInner +
        '</u:' + actionName + '>' +
        '</s:Body></s:Envelope>';

    var idx = 0;
    function tryNext() {
        if (idx >= paths.length) {
            cb({ ok: false, error: actionName + ' yanit vermedi' });
            return;
        }
        var p = paths[idx++];
        var req = http.request({
            hostname: tvIp,
            port: port,
            path: p,
            method: 'POST',
            timeout: 2500,
            headers: {
                'Content-Type': 'text/xml; charset="utf-8"',
                'SOAPACTION': '"' + serviceUrn + '#' + actionName + '"',
                'Content-Length': Buffer.byteLength(soap)
            }
        }, function (resp) {
            var chunks = [];
            resp.on('data', function (c) { chunks.push(c); });
            resp.on('end', function () {
                var bodyStr = Buffer.concat(chunks).toString('utf8');
                if (resp.statusCode >= 200 && resp.statusCode < 300) {
                    cb({ ok: true, path: p, body: bodyStr });
                } else {
                    tryNext();
                }
            });
        });
        req.on('timeout', function () { req.destroy(); });
        req.on('error', function () { tryNext(); });
        req.write(soap);
        req.end();
    }
    tryNext();
}

function escapeXml(s) {
    return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getTvInfoViaUpnp(tvIp, cb) {
    httpGetText('http://' + tvIp + ':7676/smp_3_', 2000, function (err, st, xml) {
        var nameMatch = /<friendlyName>([^<]+)<\/friendlyName>/i.exec(xml || '');
        var modelMatch = /<modelName>([^<]+)<\/modelName>/i.exec(xml || '');
        sendSoapRequest(
            tvIp, 7676,
            ['/smp_13_', '/upnp/control/RenderingControl1', '/smp_17_'],
            'urn:schemas-upnp-org:service:RenderingControl:1',
            'GetVolume',
            '<InstanceID>0</InstanceID><Channel>Master</Channel>',
            function (volRes) {
                var vol = -1;
                if (volRes.ok && volRes.body) {
                    var vm = /<CurrentVolume>(\d+)<\/CurrentVolume>/i.exec(volRes.body);
                    if (vm) { vol = parseInt(vm[1], 10); }
                }
                cb({
                    ok: !!(st === 200 || volRes.ok),
                    ip: tvIp,
                    friendlyName: nameMatch ? nameMatch[1].trim() : '',
                    modelName: modelMatch ? modelMatch[1].trim() : '',
                    upnpVolume: vol
                });
            }
        );
    });
}

function getPrimaryLanIp() {
    var ips = getLocalIps();
    var i;
    for (i = 0; i < ips.length; i++) {
        if (ips[i] === '192.168.1.6') { return ips[i]; }
    }
    for (i = 0; i < ips.length; i++) {
        if (ips[i].indexOf('192.168.1.') === 0) { return ips[i]; }
    }
    return ips[0] || '192.168.1.6';
}

function detectUsbDrives() {
    var drives = [];
    try {
        var out = execFileSync(
            'powershell.exe',
            ['-NoProfile', '-Command', "Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=2' | Select-Object -ExpandProperty DeviceID"],
            { encoding: 'utf8', timeout: 4000 }
        );
        String(out || '').split(/\r?\n/).forEach(function (line) {
            var d = line.trim();
            if (/^[A-Za-z]:$/.test(d) && fs.existsSync(d + '\\')) {
                drives.push(d + '\\');
            }
        });
    } catch (e) {}
    return drives;
}

function sanitizeSlug(rawName) {
    var map = {
        'ç': 'c', 'Ç': 'C', 'ğ': 'g', 'Ğ': 'G', 'ı': 'i', 'İ': 'I',
        'ö': 'o', 'Ö': 'O', 'ş': 's', 'Ş': 'S', 'ü': 'u', 'Ü': 'U'
    };
    var s = String(rawName || 'Liste').replace(/[çÇğĞıİöÖşŞüÜ]/g, function (ch) { return map[ch] || ch; });
    s = s.replace(/\.(m3u8|m3u|txt)$/i, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
    return s || ('Liste_' + Date.now());
}

function countM3uChannels(txt) {
    var lines = String(txt || '').split(/\r?\n/);
    var count = 0;
    for (var i = 0; i < lines.length; i++) {
        var l = lines[i].trim();
        if (!l || l.charAt(0) === '#') { continue; }
        if (/^(https?|rtmp|rtsp|udp|rtp):\/\//i.test(l) || /\.m3u8?(\?|$)|\.ts(\?|$)/i.test(l)) {
            count++;
        }
    }
    return count;
}

function upsertCrclistEntry(crcPath, label, targetRef) {
    var cleanLabel = String(label || 'Liste').replace(/[|\r\n]+/g, ' ').trim();
    var lines = [];
    if (fs.existsSync(crcPath)) {
        lines = fs.readFileSync(crcPath, 'utf8').replace(/\r\n/g, '\n').split('\n');
    } else {
        lines = ['# OrsayIPTV M3U Listeleri (crclist.txt)'];
    }
    var out = [];
    var replaced = false;
    for (var i = 0; i < lines.length; i++) {
        var t = lines[i].trim();
        if (!t) { continue; }
        if (t.charAt(0) === '#') { out.push(t); continue; }
        var parts = t.split('|');
        var existingRef = (parts.length > 1 ? parts[1] : parts[0]).trim();
        var existingLabel = (parts.length > 1 ? parts[0] : '').trim();
        if (existingRef.toLowerCase() === targetRef.toLowerCase() || existingLabel.toLowerCase() === cleanLabel.toLowerCase()) {
            out.push(cleanLabel + '|' + targetRef);
            replaced = true;
        } else {
            out.push(t);
        }
    }
    if (!replaced) {
        out.push(cleanLabel + '|' + targetRef);
    }
    fs.mkdirSync(path.dirname(crcPath), { recursive: true });
    fs.writeFileSync(crcPath, out.join('\n') + '\n', 'utf8');
}

function fetchRemoteText(targetUrl, hops, cb) {
    hops = hops || 0;
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl) || hops > 4) {
        cb(new Error('Gecersiz URL'));
        return;
    }
    var parsed = urlMod.parse(targetUrl);
    var client = (parsed.protocol === 'https:') ? https : http;
    var req = client.get(targetUrl, {
        headers: { 'User-Agent': 'OrsayIPTV-Bridge/1.0' },
        timeout: 12000
    }, function (resp) {
        if (resp.statusCode >= 300 && resp.statusCode < 400 && resp.headers.location) {
            var nextUrl = urlMod.resolve(targetUrl, resp.headers.location);
            resp.resume();
            fetchRemoteText(nextUrl, hops + 1, cb);
            return;
        }
        if (resp.statusCode < 200 || resp.statusCode >= 300) {
            resp.resume();
            cb(new Error('HTTP ' + resp.statusCode));
            return;
        }
        var chunks = [];
        resp.on('data', function (c) { chunks.push(c); });
        resp.on('end', function () { cb(null, Buffer.concat(chunks).toString('utf8')); });
    });
    req.on('timeout', function () { req.destroy(); cb(new Error('Zaman asimi')); });
    req.on('error', function (err) { cb(err); });
}

function buildListsSnapshot() {
    var pcIp = getPrimaryLanIp();
    var out = [];
    var seen = {};
    var crcPath = path.join(LISTS_DIR, 'crclist.txt');
    if (fs.existsSync(crcPath)) {
        var lines = fs.readFileSync(crcPath, 'utf8').split(/\r?\n/);
        lines.forEach(function (raw) {
            var l = raw.trim();
            if (!l || l.charAt(0) === '#') { return; }
            var idx = l.indexOf('|');
            var label = idx !== -1 ? l.substring(0, idx).trim() : l.replace(/\.(m3u8?|txt)$/i, '');
            var ref = idx !== -1 ? l.substring(idx + 1).trim() : l;
            var fullUrl = /^https?:\/\//i.test(ref)
                ? ref
                : ('http://' + pcIp + ':' + PORT + '/lists/' + encodeURIComponent(path.basename(ref)));
            seen[path.basename(ref).toLowerCase()] = true;
            out.push({
                id: 'srv_' + (out.length + 1),
                label: label,
                badge: /^https?:\/\//i.test(ref) ? 'AG' : 'USB',
                url: fullUrl
            });
        });
    }
    if (fs.existsSync(LISTS_DIR)) {
        fs.readdirSync(LISTS_DIR).forEach(function (fname) {
            if (!/\.(m3u|m3u8)$/i.test(fname) || seen[fname.toLowerCase()]) { return; }
            out.push({
                id: 'srv_' + (out.length + 1),
                label: fname.replace(/\.(m3u8?)$/i, '').replace(/[_-]+/g, ' '),
                badge: 'USB',
                url: 'http://' + pcIp + ':' + PORT + '/lists/' + encodeURIComponent(fname)
            });
        });
    }
    return out;
}

function handleStreamProxy(targetUrl, res, hops) {
    hops = hops || 0;
    if (!targetUrl || (!/^https?:\/\//i.test(targetUrl)) || hops > 4) {
        res.writeHead(400, { 'Access-Control-Allow-Origin': '*' });
        res.end('Gecersiz akis adresi');
        return;
    }

    var parsed = urlMod.parse(targetUrl);
    var client = (parsed.protocol === 'https:') ? https : http;
    var req = client.get(targetUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 10000
    }, function (upstream) {
        if (upstream.statusCode >= 300 && upstream.statusCode < 400 && upstream.headers.location) {
            var nextUrl = urlMod.resolve(targetUrl, upstream.headers.location);
            upstream.resume();
            handleStreamProxy(nextUrl, res, hops + 1);
            return;
        }

        var ctype = String(upstream.headers['content-type'] || '');
        var isM3u8 = /\.m3u8(\?|$)/i.test(targetUrl) || /\?m3u8/i.test(targetUrl) || /mpegurl/i.test(ctype);

        if (isM3u8) {
            var chunks = [];
            upstream.on('data', function (c) { chunks.push(c); });
            upstream.on('end', function () {
                var txt = Buffer.concat(chunks).toString('utf8');
                var lines = txt.split(/\r?\n/);
                var rewritten = lines.map(function (line) {
                    var t = line.trim();
                    if (!t || t.charAt(0) === '#') {
                        return line;
                    }
                    var abs = urlMod.resolve(targetUrl, t);
                    return '/api/stream-proxy?url=' + encodeURIComponent(abs);
                }).join('\n');

                res.writeHead(200, {
                    'Content-Type': 'application/vnd.apple.mpegurl; charset=utf-8',
                    'Access-Control-Allow-Origin': '*',
                    'Cache-Control': 'no-store'
                });
                res.end(rewritten);
            });
        } else {
            res.writeHead(upstream.statusCode || 200, {
                'Content-Type': ctype || 'application/octet-stream',
                'Access-Control-Allow-Origin': '*'
            });
            upstream.pipe(res);
        }
    });

    req.on('timeout', function () { req.destroy(); });
    req.on('error', function (err) {
        if (!res.headersSent) {
            res.writeHead(502, { 'Access-Control-Allow-Origin': '*' });
            res.end('Akis proxy hatasi: ' + err.message);
        }
    });
}

function createServer() {
    return http.createServer(function (req, res) {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With'
            });
            res.end();
            return;
        }

        var parsed = urlMod.parse(req.url, true);
        var pathname = parsed.pathname || '/';

        if (req.method === 'GET' && pathname === '/') {
            fs.readFile(UI_PATH, 'utf8', function (err, html) {
                if (err) {
                    res.writeHead(500);
                    res.end('remote/index.html okunamadi');
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(html);
            });
            return;
        }

        if (req.method === 'GET' && pathname === '/api/ping') {
            sendJson(res, 200, { ok: true, role: 'orsay-remote', mode: 'pc', port: PORT });
            return;
        }

        if (req.method === 'POST' && pathname === '/api/tv/heartbeat') {
            readBody(req, function (raw) {
                if (raw) {
                    try {
                        tvState = JSON.parse(raw);
                    } catch (e) {}
                }
                tvLastSeenMs = Date.now();
                tvRemoteIp = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
                var pending = commandQueue.slice(0);
                commandQueue = [];
                sendJson(res, 200, { ok: true, commands: pending });
            });
            return;
        }

        if (req.method === 'GET' && pathname === '/api/status') {
            var ago = tvLastSeenMs ? Math.round((Date.now() - tvLastSeenMs) / 1000) : null;
            var online = (ago !== null && ago <= 6);
            sendJson(res, 200, {
                tvOnline: online,
                lastSeenAgoSec: ago,
                tvIp: tvRemoteIp || DEFAULT_TV_IP,
                defaultTvIp: DEFAULT_TV_IP,
                tvState: tvState,
                localIps: getLocalIps(),
                port: PORT,
                lanTvs: lastLanScan
            });
            return;
        }

        if (req.method === 'POST' && pathname === '/api/command') {
            readBody(req, function (raw) {
                var cmd = null;
                try {
                    cmd = JSON.parse(raw);
                } catch (e) {
                    sendJson(res, 400, { ok: false, error: 'Gecersiz JSON' });
                    return;
                }
                if (!cmd || !cmd.type) {
                    sendJson(res, 400, { ok: false, error: 'Komut type eksik' });
                    return;
                }
                commandQueue.push(cmd);
                sendJson(res, 200, { ok: true, queueLength: commandQueue.length });
            });
            return;
        }

        if (req.method === 'GET' && pathname === '/api/lan/scan') {
            scanLanSamsungTvs(function (list) {
                sendJson(res, 200, { ok: true, tvs: list });
            });
            return;
        }

        if (req.method === 'GET' && pathname === '/api/lan/tvinfo') {
            var qIp = parsed.query.ip || DEFAULT_TV_IP;
            getTvInfoViaUpnp(qIp, function (info) {
                sendJson(res, 200, info);
            });
            return;
        }

        if (req.method === 'POST' && pathname === '/api/lan/upnp') {
            readBody(req, function (raw) {
                var body = {};
                try { body = JSON.parse(raw); } catch (e) {}
                var targetIp = body.ip || DEFAULT_TV_IP;
                var port = body.port || 7676;
                var paths = ['/smp_13_', '/upnp/control/RenderingControl1', '/smp_17_'];
                var urn = 'urn:schemas-upnp-org:service:RenderingControl:1';

                if (body.action === 'mute') {
                    var desired = body.muted ? '1' : '0';
                    sendSoapRequest(targetIp, port, paths, urn, 'SetMute',
                        '<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredMute>' + desired + '</DesiredMute>',
                        function (r) { sendJson(res, 200, r); });
                } else {
                    var vol = Math.max(0, Math.min(100, parseInt(body.volume || 15, 10)));
                    sendSoapRequest(targetIp, port, paths, urn, 'SetVolume',
                        '<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredVolume>' + vol + '</DesiredVolume>',
                        function (r) { sendJson(res, 200, r); });
                }
            });
            return;
        }

        if (req.method === 'POST' && pathname === '/api/lan/dlna-play') {
            readBody(req, function (raw) {
                var body = {};
                try { body = JSON.parse(raw); } catch (e) {}
                var targetIp = body.ip || DEFAULT_TV_IP;
                if (!body.url) {
                    sendJson(res, 400, { ok: false, error: 'URL eksik' });
                    return;
                }
                var paths = ['/smp_19_', '/upnp/control/AVTransport1'];
                var urn = 'urn:schemas-upnp-org:service:AVTransport:1';
                sendSoapRequest(targetIp, 7676, paths, urn, 'SetAVTransportURI',
                    '<InstanceID>0</InstanceID><CurrentURI>' + escapeXml(body.url) + '</CurrentURI><CurrentURIMetaData></CurrentURIMetaData>',
                    function (r1) {
                        if (!r1.ok) {
                            sendJson(res, 200, r1);
                            return;
                        }
                        sendSoapRequest(targetIp, 7676, paths, urn, 'Play',
                            '<InstanceID>0</InstanceID><Speed>1</Speed>',
                            function (r2) { sendJson(res, 200, r2); });
                    });
            });
            return;
        }

        if (req.method === 'POST' && pathname === '/api/lan/key') {
            readBody(req, function (raw) {
                var body = {};
                try { body = JSON.parse(raw); } catch (e) {}
                var targetIp = body.ip || DEFAULT_TV_IP;
                var keyCode = parseInt(body.keyCode || 0, 10);
                var keyDesc = body.keyDesc || '';
                sendSoapRequest(targetIp, 7676, ['/smp_5_', '/smp_23_'],
                    'urn:samsung.com:service:MultiScreenService:1', 'SendKeyCode',
                    '<KeyCode>' + keyCode + '</KeyCode><KeyDescription>' + escapeXml(keyDesc) + '</KeyDescription>',
                    function (r) { sendJson(res, 200, r); });
            });
            return;
        }

        if (req.method === 'GET' && pathname === '/api/stream-proxy') {
            handleStreamProxy(parsed.query.url || '', res, 0);
            return;
        }

        if (req.method === 'GET' && pathname === '/api/lists') {
            sendJson(res, 200, {
                ok: true,
                lists: buildListsSnapshot(),
                usbDrives: detectUsbDrives()
            });
            return;
        }

        if (req.method === 'GET' && pathname.indexOf('/lists/') === 0) {
            var fname = decodeURIComponent(pathname.substring('/lists/'.length));
            var safeFile = path.basename(fname);
            var fullFile = path.join(LISTS_DIR, safeFile);
            if (!safeFile || !fs.existsSync(fullFile)) {
                res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
                res.end('Liste bulunamadi');
                return;
            }
            res.writeHead(200, {
                'Content-Type': 'audio/x-mpegurl; charset=utf-8',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'no-store'
            });
            fs.createReadStream(fullFile).pipe(res);
            return;
        }

        if (req.method === 'POST' && pathname === '/api/list/upload') {
            readBody(req, function (raw) {
                var body = {};
                try { body = JSON.parse(raw); } catch (e) {
                    sendJson(res, 400, { ok: false, error: 'Gecersiz JSON verisi' });
                    return;
                }
                var label = String(body.name || body.label || '').trim();
                var rawContent = String(body.content || '').trim();
                var remoteUrl = String(body.url || '').trim();

                function finishSave(m3uText) {
                    var chCount = countM3uChannels(m3uText);
                    if (chCount <= 0) {
                        sendJson(res, 400, { ok: false, error: 'Gecerli yayin linki bulunamadi (http:// veya .m3u8 icermeli).' });
                        return;
                    }
                    if (!label) {
                        label = body.filename ? String(body.filename).replace(/\.(m3u8?|txt)$/i, '').replace(/[_-]+/g, ' ') : ('Telefon Liste ' + new Date().toLocaleTimeString());
                    }
                    var fileName = sanitizeSlug(body.filename || label) + '.m3u';
                    var savedPaths = [];

                    fs.mkdirSync(LISTS_DIR, { recursive: true });
                    var localListPath = path.join(LISTS_DIR, fileName);
                    fs.writeFileSync(localListPath, m3uText, 'utf8');
                    savedPaths.push(localListPath);
                    upsertCrclistEntry(path.join(LISTS_DIR, 'crclist.txt'), label, fileName);

                    var usbDrives = detectUsbDrives();
                    usbDrives.forEach(function (drv) {
                        try {
                            var usbRootFile = path.join(drv, fileName);
                            fs.writeFileSync(usbRootFile, m3uText, 'utf8');
                            savedPaths.push(usbRootFile);

                            var usbListsDir = path.join(drv, 'lists');
                            fs.mkdirSync(usbListsDir, { recursive: true });
                            fs.writeFileSync(path.join(usbListsDir, fileName), m3uText, 'utf8');
                            upsertCrclistEntry(path.join(usbListsDir, 'crclist.txt'), label, fileName);

                            var usbOrsayLists = path.join(drv, 'OrsayIPTV', 'lists');
                            if (fs.existsSync(path.join(drv, 'OrsayIPTV'))) {
                                fs.mkdirSync(usbOrsayLists, { recursive: true });
                                fs.writeFileSync(path.join(usbOrsayLists, fileName), m3uText, 'utf8');
                                upsertCrclistEntry(path.join(usbOrsayLists, 'crclist.txt'), label, fileName);
                            }
                        } catch (uErr) {}
                    });

                    var pcIp = getPrimaryLanIp();
                    var listUrl = 'http://' + pcIp + ':' + PORT + '/lists/' + encodeURIComponent(fileName);
                    commandQueue.push({
                        type: 'ADD_BOX',
                        label: label,
                        filename: fileName,
                        badge: usbDrives.length > 0 ? 'USB' : 'TEL',
                        url: listUrl,
                        content: m3uText,
                        openNow: !!body.openNow
                    });

                    console.log('[' + new Date().toLocaleTimeString() + '] M3U Yuklendi: ' + label + ' (' + chCount + ' kanal) -> USB: ' + (usbDrives.join(',') || 'yok'));
                    sendJson(res, 200, {
                        ok: true,
                        label: label,
                        filename: fileName,
                        channelCount: chCount,
                        usbSaved: usbDrives.length > 0,
                        usbDrives: usbDrives,
                        savedPaths: savedPaths,
                        listUrl: listUrl
                    });
                }

                if (rawContent) {
                    finishSave(rawContent);
                } else if (remoteUrl) {
                    fetchRemoteText(remoteUrl, 0, function (err, txt) {
                        if (err || !txt) {
                            sendJson(res, 400, { ok: false, error: 'URL indirilemedi: ' + (err ? err.message : 'Bos icerik') });
                            return;
                        }
                        finishSave(txt);
                    });
                } else {
                    sendJson(res, 400, { ok: false, error: 'Dosya icerigi veya M3U URL girin.' });
                }
            });
            return;
        }

        sendJson(res, 404, { ok: false, error: 'Bulunamadi' });
    });
}

if (require.main === module) {
    var srv = createServer();
    srv.listen(PORT, '0.0.0.0', function () {
        var ips = getLocalIps();
        console.log('====================================================');
        console.log(' OrsayIPTV Uzaktan Kumanda & Yayin Aynasi Hazir!');
        console.log('====================================================');
        console.log(' PC Tarayicidan acin : http://localhost:' + PORT);
        ips.forEach(function (ip) {
            console.log(' Telefon / TV Ayari  : http://' + ip + ':' + PORT);
        });
        console.log(' Varsayilan TV IP    : ' + DEFAULT_TV_IP);
        console.log('====================================================');
    });
}

module.exports = { createServer: createServer };
