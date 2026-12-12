/**
 * OrsayIPTV.M3U (Saf ES5)
 * Parcali (chunked) M3U / M3U8 ayristirici - 2014 TV CPU/RAM dostu.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.M3U = (function () {
    function trimStr(s) {
        if (!s) {
            return '';
        }
        return String(s).replace(/^\s+|\s+$/g, '');
    }

    function extractAttr(line, attrName) {
        var re = new RegExp(attrName + '\\s*=\\s*"([^"]*)"', 'i');
        var m = re.exec(line);
        if (m && m[1]) {
            return trimStr(m[1]);
        }
        var reSingle = new RegExp(attrName + "\\s*=\\s*'([^']*)'", 'i');
        var m2 = reSingle.exec(line);
        if (m2 && m2[1]) {
            return trimStr(m2[1]);
        }
        /* Kapanmamis tirnak iceren hatali #EXTINF satirlarini kurtar (orn. group-title="Ulusal,TV8 5) */
        var reUnclosed = new RegExp(attrName + '\\s*=\\s*"([^",]+)', 'i');
        var m3 = reUnclosed.exec(line);
        if (m3 && m3[1]) {
            return trimStr(m3[1]);
        }
        return '';
    }

    function extractExtinfName(line) {
        /* Virgul karakterini tirnaklarin disinda arayarak kanal adini al */
        var inQuotes = false;
        var quoteChar = '';
        var commaIdx = -1;
        var i;
        var ch;
        for (i = 0; i < line.length; i++) {
            ch = line.charAt(i);
            if ((ch === '"' || ch === "'") && (!inQuotes || ch === quoteChar)) {
                inQuotes = !inQuotes;
                quoteChar = inQuotes ? ch : '';
            } else if (ch === ',' && !inQuotes) {
                commaIdx = i;
            }
        }
        if (commaIdx !== -1) {
            return trimStr(line.substring(commaIdx + 1));
        }
        /* Kapanmamis tirnak durumunda son virgulden sonrasini kullan */
        var lastComma = line.lastIndexOf(',');
        if (lastComma !== -1) {
            return trimStr(line.substring(lastComma + 1));
        }
        return '';
    }

    function isStreamUrl(line) {
        var lower = line.toLowerCase();
        return (
            lower.indexOf('http://') === 0 ||
            lower.indexOf('https://') === 0 ||
            lower.indexOf('rtmp://') === 0 ||
            lower.indexOf('rtsp://') === 0 ||
            lower.indexOf('mms://') === 0
        );
    }

    function parseAsync(text, onProgress, onDone) {
        if (!text) {
            onDone([]);
            return;
        }
        /* UTF-8 BOM temizle */
        if (text.charCodeAt(0) === 0xFEFF) {
            text = text.substring(1);
        }

        var lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        var totalLines = lines.length;
        var channels = [];
        var idx = 0;
        var currentMeta = null;
        var hasExtinf = false;
        var CHUNK_SIZE = 1500;

        function processChunk() {
            var end = idx + CHUNK_SIZE;
            if (end > totalLines) {
                end = totalLines;
            }
            var line;
            for (; idx < end; idx++) {
                line = trimStr(lines[idx]);
                if (!line) {
                    continue;
                }
                if (line.indexOf('#EXTM3U') === 0) {
                    continue;
                }
                if (line.indexOf('#EXTINF:') === 0) {
                    hasExtinf = true;
                    var tvgName = extractAttr(line, 'tvg-name');
                    var displayName = extractExtinfName(line);
                    var group = extractAttr(line, 'group-title');
                    var logo = extractAttr(line, 'tvg-logo');
                    currentMeta = {
                        name: displayName || tvgName || ('Kanal ' + (channels.length + 1)),
                        group: group || 'Genel',
                        logo: logo || ''
                    };
                } else if (line.indexOf('#EXTGRP:') === 0) {
                    if (currentMeta) {
                        var extGrp = trimStr(line.substring(8));
                        if (extGrp) {
                            currentMeta.group = extGrp;
                        }
                    }
                } else if (line.charAt(0) === '#') {
                    continue;
                } else if (isStreamUrl(line)) {
                    var chNum = channels.length + 1;
                    channels.push({
                        id: 'm3u_' + chNum,
                        name: currentMeta ? currentMeta.name : ('Kanal ' + chNum),
                        group: currentMeta ? currentMeta.group : 'Genel',
                        url: line,
                        logo: currentMeta ? currentMeta.logo : '',
                        _noExtinf: !hasExtinf
                    });
                    currentMeta = null;
                }
            }

            if (typeof onProgress === 'function') {
                var pct = totalLines > 0 ? Math.round((idx / totalLines) * 100) : 100;
                onProgress('Liste isleniyor... %' + pct + ' (' + channels.length + ' kanal)');
            }

            if (idx < totalLines) {
                setTimeout(processChunk, 10);
            } else {
                onDone(channels);
            }
        }

        processChunk();
    }

    function isPlaylistPointer(channels) {
        if (!channels || channels.length !== 1 || !channels[0]._noExtinf) {
            return false;
        }
        var u = channels[0].url.toLowerCase();
        return (u.indexOf('.m3u8') === -1 && u.indexOf('.ts') === -1 && u.indexOf('.mp4') === -1);
    }

    function tryReadOrsayFile(path) {
        if (typeof FileSystem === 'undefined') {
            return null;
        }
        try {
            var fs = new FileSystem();
            var fp = null;
            if (typeof fs.openFile === 'function') {
                fp = fs.openFile(path, 'r');
            }
            if (!fp && typeof fs.openCommonFile === 'function') {
                fp = fs.openCommonFile(path, 'r');
            }
            if (fp) {
                var content = fp.readAll();
                if (typeof fs.closeCommonFile === 'function') {
                    try { fs.closeCommonFile(fp); } catch (e1) {}
                } else if (typeof fs.closeFile === 'function') {
                    try { fs.closeFile(fp); } catch (e2) {}
                }
                return content;
            }
        } catch (e) {}
        return null;
    }

    function fetchAndParse(url, onProgress, onSuccess, onError, depth) {
        depth = depth || 0;
        if (!url) {
            onError('M3U adresi bos olamaz.');
            return;
        }
        var cleanUrl = trimStr(url);
        var lowerUrl = cleanUrl.toLowerCase();
        var isRemoteHttp = (lowerUrl.indexOf('http://') === 0 || lowerUrl.indexOf('https://') === 0);

        if (typeof onProgress === 'function') {
            onProgress(isRemoteHttp ? 'M3U listesi indiriliyor...' : 'Yerel M3U dosyasi okunuyor...');
        }

        /* Orsay USB/yerel dosya yolu (/dtv/usb/...) */
        if (!isRemoteHttp && cleanUrl.charAt(0) === '/') {
            var localText = tryReadOrsayFile(cleanUrl);
            if (localText && localText.length >= 10) {
                parseAsync(localText, onProgress, function (channels) {
                    if (!channels || channels.length === 0) {
                        onError('Dosyada gecerli kanal bulunamadi.');
                        return;
                    }
                    onSuccess(channels);
                });
                return;
            }
        }

        var xhr = new XMLHttpRequest();
        var done = false;
        var timer = setTimeout(function () {
            if (!done) {
                done = true;
                try { xhr.abort(); } catch (e) {}
                onError('Baglanti zaman asimina ugradi (30 sn).');
            }
        }, 30000);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) {
                return;
            }
            done = true;
            clearTimeout(timer);

            var okHttp = (xhr.status >= 200 && xhr.status < 300);
            var okLocal = (!isRemoteHttp && xhr.status === 0 && xhr.responseText && xhr.responseText.length >= 10);

            if (okHttp || okLocal) {
                if (!xhr.responseText || xhr.responseText.length < 10) {
                    onError('M3U dosyasi bos geldi.');
                    return;
                }
                parseAsync(xhr.responseText, onProgress, function (channels) {
                    if (!channels || channels.length === 0) {
                        onError('Liste indirildi ancak icinde gecerli kanal bulunamadi.');
                        return;
                    }
                    if (depth < 2 && isPlaylistPointer(channels)) {
                        fetchAndParse(channels[0].url, onProgress, onSuccess, onError, depth + 1);
                        return;
                    }
                    onSuccess(channels);
                });
            } else if (xhr.status === 0) {
                if (lowerUrl.indexOf('https://') === 0) {
                    onError('Baglanti engellendi. 2014 TV eski HTTPS/TLS sertifikalarini acamayabilir; "http://" link deneyin.');
                } else {
                    onError('Dosyaya veya sunucuya ulasilamadi.');
                }
            } else {
                onError('Sunucu HTTP hatasi verdi: ' + xhr.status);
            }
        };

        try {
            xhr.open('GET', cleanUrl, true);
            xhr.send(null);
        } catch (err) {
            done = true;
            clearTimeout(timer);
            onError('Istek gonderilemedi: ' + (err && err.message ? err.message : 'Bilinmeyen hata'));
        }
    }

    return {
        parseAsync: parseAsync,
        fetchAndParse: fetchAndParse
    };
})();
