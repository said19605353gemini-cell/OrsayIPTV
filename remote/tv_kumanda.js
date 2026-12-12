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
