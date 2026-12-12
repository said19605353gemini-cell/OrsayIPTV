/**
 * OrsayIPTV - PC / Telefon Web Kumanda, LAN TV Kesif ve Yayin Aynasi Sunucusu
 * Saf Node.js (harici paket gerektirmez).
 *
 * Kullanim:
 *   node remote/tv_kumanda.js [port]
 * Varsayilan port: 8787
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

var PORT = parseInt(process.argv[2] || process.env.PORT || '8787', 10) || 8787;
var UI_PATH = path.join(__dirname, 'index.html');

var tvState = null;
var tvLastSeenMs = 0;
var tvRemoteIp = '';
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
        if (total <= 1024 * 1024) {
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

function scanLanSamsungTvs(cb) {
    var foundMap = {};
    var sock;
    try {
        sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    } catch (e) {
        cb([]);
        return;
    }

    var ssdpQuery = Buffer.from(
        'M-SEARCH * HTTP/1.1\r\n' +
        'HOST: 239.255.255.250:1900\r\n' +
        'MAN: "ssdp:discover"\r\n' +
        'MX: 2\r\n' +
        'ST: ssdp:all\r\n\r\n'
    );

    sock.on('message', function (msg, rinfo) {
        var txt = msg.toString('utf8');
        var ip = rinfo.address;
        if (!foundMap[ip]) {
            var isSamsung = /samsung/i.test(txt);
            var locMatch = /LOCATION:\s*([^\r\n]+)/i.exec(txt);
            if (isSamsung || /MediaRenderer|RemoteControlReceiver/i.test(txt)) {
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

    try {
        sock.bind(0, function () {
            try { sock.setBroadcast(true); } catch (e1) {}
            sock.send(ssdpQuery, 0, ssdpQuery.length, 1900, '239.255.255.250');
        });
    } catch (e2) {}

    setTimeout(function () {
        try { sock.close(); } catch (e3) {}
        var ips = Object.keys(foundMap);
        if (tvRemoteIp && !foundMap[tvRemoteIp]) {
            foundMap[tvRemoteIp] = { ip: tvRemoteIp, samsung: true, location: 'Heartbeat IP', ports: {} };
            ips.push(tvRemoteIp);
        }
        if (ips.length === 0) {
            lastLanScan = [];
            cb([]);
            return;
        }
        var portsToCheck = [8000, 7676, 9197];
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
    }, 2000);
}

function sendUpnpRenderingAction(tvIp, port, actionName, bodyInner, cb) {
    var soap =
        '<?xml version="1.0" encoding="utf-8"?>' +
        '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">' +
        '<s:Body>' +
        '<u:' + actionName + ' xmlns:u="urn:schemas-upnp-org:service:RenderingControl:1">' +
        bodyInner +
        '</u:' + actionName + '>' +
        '</s:Body></s:Envelope>';

    var paths = ['/upnp/control/RenderingControl1', '/smp_17_', '/RenderingControl/ctrl'];
    var idx = 0;

    function tryNext() {
        if (idx >= paths.length) {
            cb({ ok: false, error: 'UPnP RenderingControl yanit vermedi' });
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
                'SOAPACTION': '"urn:schemas-upnp-org:service:RenderingControl:1#' + actionName + '"',
                'Content-Length': Buffer.byteLength(soap)
            }
        }, function (resp) {
            var chunks = [];
            resp.on('data', function (c) { chunks.push(c); });
            resp.on('end', function () {
                if (resp.statusCode >= 200 && resp.statusCode < 300) {
                    cb({ ok: true, path: p, body: Buffer.concat(chunks).toString('utf8') });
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
                tvIp: tvRemoteIp,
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

        if (req.method === 'POST' && pathname === '/api/lan/upnp') {
            readBody(req, function (raw) {
                var body = {};
                try { body = JSON.parse(raw); } catch (e) {}
                if (!body.ip) {
                    sendJson(res, 400, { ok: false, error: 'TV IP eksik' });
                    return;
                }
                var port = body.port || 7676;
                if (body.action === 'mute') {
                    var desired = body.muted ? '1' : '0';
                    sendUpnpRenderingAction(body.ip, port, 'SetMute', '<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredMute>' + desired + '</DesiredMute>', function (r) {
                        sendJson(res, 200, r);
                    });
                } else {
                    var vol = Math.max(0, Math.min(100, parseInt(body.volume || 15, 10)));
                    sendUpnpRenderingAction(body.ip, port, 'SetVolume', '<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredVolume>' + vol + '</DesiredVolume>', function (r) {
                        sendJson(res, 200, r);
                    });
                }
            });
            return;
        }

        if (req.method === 'GET' && pathname === '/api/stream-proxy') {
            handleStreamProxy(parsed.query.url || '', res, 0);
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
        console.log('----------------------------------------------------');
        console.log(' TV Kurulumu: TV\'de Mavi (D) -> Ucretsiz TV ->');
        console.log(' "Uzaktan Kumanda Sunucusu" alanina yukaridaki');
        console.log(' http://IP:' + PORT + ' adresini girip Kaydedin.');
        console.log('====================================================');
    });
}

module.exports = { createServer: createServer };
