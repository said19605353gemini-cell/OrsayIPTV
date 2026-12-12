/**
 * OrsayIPTV - Tek Tikla Samsung TV Develop Sync (Kurulum / Guncelleme) Sunucusu
 * 1. OrsayIPTV dosyalarini otomatik olarak OrsayIPTV.zip seklinde paketler.
 * 2. Exact byte boyutuyla widgetlist.xml olusturur (http://PC_IP/OrsayIPTV.zip).
 * 3. Port 80 uzerinden TV'nin senkronize etmesi icin yayin acar.
 */
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');
var execFileSync = require('child_process').execFileSync;

var ROOT_DIR = path.resolve(__dirname, '..');
var DIST_DIR = path.join(ROOT_DIR, 'dist_sync');
var ZIP_PATH = path.join(DIST_DIR, 'OrsayIPTV.zip');
var XML_PATH = path.join(DIST_DIR, 'widgetlist.xml');
var PORT = parseInt(process.argv[2] || '80', 10) || 80;

function detectLanIp() {
    var ifaces = os.networkInterfaces();
    var names = Object.keys(ifaces);
    var preferred = '';
    for (var i = 0; i < names.length; i++) {
        var list = ifaces[names[i]] || [];
        for (var j = 0; j < list.length; j++) {
            var info = list[j];
            if (info && info.family === 'IPv4' && !info.internal) {
                if (info.address === '192.168.1.6') { return info.address; }
                if (info.address.indexOf('192.168.1.') === 0) { preferred = info.address; }
                else if (!preferred) { preferred = info.address; }
            }
        }
    }
    return preferred || '192.168.1.6';
}

function buildPackage(pcIp) {
    if (fs.existsSync(DIST_DIR)) {
        fs.rmSync(DIST_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(DIST_DIR, { recursive: true });

    var stageDir = path.join(DIST_DIR, '_stage');
    fs.mkdirSync(stageDir, { recursive: true });

    var copyItems = ['index.html', 'config.xml', 'widget.info', 'playlist.js', 'css', 'js', 'images', 'lists'];
    copyItems.forEach(function (item) {
        var src = path.join(ROOT_DIR, item);
        var dst = path.join(stageDir, item);
        if (fs.existsSync(src)) {
            fs.cpSync(src, dst, { recursive: true });
        }
    });

    /* Windows .NET ZipFile ile POSIX (/) yol ayiricili temiz zip olustur (config.xml dogrudan zip kokunde!) */
    var psCmd =
        'Add-Type -AssemblyName System.IO.Compression; ' +
        'Add-Type -AssemblyName System.IO.Compression.FileSystem; ' +
        "$src = '" + stageDir.replace(/'/g, "''") + "'; " +
        "$dst = '" + ZIP_PATH.replace(/'/g, "''") + "'; " +
        '$zip = [System.IO.Compression.ZipFile]::Open($dst, [System.IO.Compression.ZipArchiveMode]::Create); ' +
        'Get-ChildItem -LiteralPath $src -Recurse -File | ForEach-Object { ' +
        '$rel = $_.FullName.Substring($src.Length + 1).Replace([char]92, [char]47); ' +
        '[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel) | Out-Null }; ' +
        '$zip.Dispose()';
    execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { stdio: 'inherit' });

    fs.rmSync(stageDir, { recursive: true, force: true });

    var zipSize = fs.statSync(ZIP_PATH).size;
    var xml =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<rsp stat="ok">\n' +
        '    <list>\n' +
        '        <widget id="OrsayIPTV">\n' +
        '            <title>Orsay IPTV</title>\n' +
        '            <compression type="zip" size="' + zipSize + '"/>\n' +
        '            <description>Samsung H-Serisi Canli IPTV</description>\n' +
        '            <download>http://' + pcIp + (PORT === 80 ? '' : ':' + PORT) + '/OrsayIPTV.zip</download>\n' +
        '        </widget>\n' +
        '    </list>\n' +
        '</rsp>\n';

    fs.writeFileSync(XML_PATH, xml, 'utf8');
    return { zipSize: zipSize, xml: xml, xmlSize: Buffer.byteLength(xml, 'utf8') };
}

if (require.main === module) {
    var pcIp = process.argv[3] || detectLanIp();
    var info = buildPackage(pcIp);

    var server = http.createServer(function (req, res) {
        var remote = String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
        var reqPath = String(req.url || '/').split('?')[0];
        var status = 200;

        if (reqPath === '/widgetlist.xml') {
            res.writeHead(200, {
                'Content-Type': 'text/xml; charset=utf-8',
                'Content-Length': info.xmlSize
            });
            fs.createReadStream(XML_PATH).pipe(res);
        } else if (reqPath === '/OrsayIPTV.zip') {
            res.writeHead(200, {
                'Content-Type': 'application/zip',
                'Content-Length': info.zipSize
            });
            fs.createReadStream(ZIP_PATH).pipe(res);
        } else {
            status = 404;
            res.writeHead(404);
            res.end('Not found');
        }
        console.log('[' + new Date().toLocaleTimeString() + '] ' + remote + ' -> ' + req.method + ' ' + req.url + ' [' + status + ']');
    });

    server.on('error', function (err) {
        console.error('\nHATA: Port ' + PORT + ' acilamadi -> ' + err.message);
        if (err.code === 'EACCES') {
            console.error('Cozum: tv_sync_baslat.bat dosyasina sag tiklayip "Yonetici olarak calistir" secin.');
        }
        process.exit(1);
    });

    server.listen(PORT, '0.0.0.0', function () {
        console.log('==============================================================');
        console.log(' OrsayIPTV TV Develop Sync Sunucusu Hazir! (Port ' + PORT + ')');
        console.log('==============================================================');
        console.log(' Paket Boyutu : ' + info.zipSize + ' byte');
        console.log(' XML Adresi   : http://' + pcIp + (PORT === 80 ? '' : ':' + PORT) + '/widgetlist.xml');
        console.log('--------------------------------------------------------------');
        console.log(' TV (192.168.1.9) Kurulum Adimlari:');
        console.log('  1. Smart Hub -> Samsung Account -> "develop" ile giris yapin');
        console.log('  2. Uygulamalar -> bir simgede OK tusuna 3 sn basili tutun');
        console.log('  3. IP Setting -> ' + pcIp + ' girin');
        console.log('  4. Tekrar OK 3 sn -> Start User App Sync secin');
        console.log('==============================================================');
    });
}

module.exports = { buildPackage: buildPackage };
