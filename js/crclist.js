/**
 * OrsayIPTV.CrcList (Saf ES5)
 * GitHub veya yerel lists/crclist.txt dosyasini okuyup her M3U satiri icin
 * dinamik kare buton listesi olusturur.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.CrcList = (function () {
    function trimStr(s) {
        return s ? String(s).replace(/^\s+|\s+$/g, '') : '';
    }

    function normalizeGitHubUrl(url) {
        var u = trimStr(url);
        /* Kullanici yanlislikla github.com/.../blob/... linki yazarsa raw.githubusercontent.com'a cevir */
        var m = /^https?:\/\/github\.com\/([^\/]+)\/([^\/]+)\/blob\/(.+)$/i.exec(u);
        if (m) {
            return 'https://raw.githubusercontent.com/' + m[1] + '/' + m[2] + '/' + m[3];
        }
        return u;
    }

    function getBaseDir(url) {
        var u = String(url || '');
        var q = u.indexOf('?');
        if (q !== -1) {
            u = u.substring(0, q);
        }
        var slash = u.lastIndexOf('/');
        if (slash !== -1) {
            return u.substring(0, slash + 1);
        }
        return 'lists/';
    }

    function deriveLabelFromUrl(url) {
        var u = String(url || '');
        var q = u.indexOf('?');
        if (q !== -1) {
            u = u.substring(0, q);
        }
        var slash = u.lastIndexOf('/');
        var fname = (slash !== -1) ? u.substring(slash + 1) : u;
        fname = fname.replace(/\.(m3u8|m3u|txt)$/i, '');
        fname = fname.replace(/[_-]+/g, ' ');
        fname = trimStr(fname);
        if (!fname) {
            return 'M3U Liste';
        }
        if (fname.length > 20) {
            fname = fname.substring(0, 19) + '.';
        }
        return fname;
    }

    function detectBadge(label, url) {
        var combined = (label + ' ' + url).toLowerCase();
        if (combined.indexOf('kick') !== -1 || combined.indexOf('twitch') !== -1) {
            return 'KICK';
        }
        if (combined.indexOf('release') !== -1) {
            return 'REL';
        }
        if (combined.indexOf('.m3u8') !== -1) {
            return 'HLS';
        }
        return 'M3U';
    }

    function isAbsoluteUrl(u) {
        var lower = u.toLowerCase();
        return (lower.indexOf('http://') === 0 || lower.indexOf('https://') === 0);
    }

    function parse(text, sourceUrl) {
        if (!text) {
            return [];
        }
        if (text.charCodeAt(0) === 0xFEFF) {
            text = text.substring(1);
        }
        var baseDir = getBaseDir(sourceUrl);
        var lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        var entries = [];
        var i;
        var line;
        var sepIdx;
        var label;
        var rawUrl;
        var fullUrl;

        for (i = 0; i < lines.length; i++) {
            line = trimStr(lines[i]);
            if (!line || line.charAt(0) === '#' || line.charAt(0) === ';') {
                continue;
            }
            /* "Buton Adi|URL" veya "Buton Adi;URL" formati */
            sepIdx = line.indexOf('|');
            if (sepIdx === -1) {
                sepIdx = line.indexOf(';');
            }
            if (sepIdx !== -1) {
                label = trimStr(line.substring(0, sepIdx));
                rawUrl = trimStr(line.substring(sepIdx + 1));
            } else {
                label = '';
                rawUrl = line;
            }

            if (!rawUrl) {
                continue;
            }
            rawUrl = normalizeGitHubUrl(rawUrl);
            if (isAbsoluteUrl(rawUrl)) {
                fullUrl = rawUrl;
            } else {
                /* Goreceli dosya adi (orn: ByteFixRepairs2026_Orsay.m3u) */
                while (rawUrl.charAt(0) === '/') {
                    rawUrl = rawUrl.substring(1);
                }
                fullUrl = baseDir + rawUrl;
            }

            if (!label) {
                label = deriveLabelFromUrl(fullUrl);
            }

            entries.push({
                id: 'crc_' + (entries.length + 1),
                label: label,
                badge: detectBadge(label, fullUrl),
                url: fullUrl
            });
        }

        return entries;
    }

    function fetchText(url, onSuccess, onError) {
        var xhr = new XMLHttpRequest();
        var done = false;
        var timer = setTimeout(function () {
            if (!done) {
                done = true;
                try { xhr.abort(); } catch (e) {}
                onError('Zaman asimi');
            }
        }, 8000);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) {
                return;
            }
            done = true;
            clearTimeout(timer);
            if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.responseText && xhr.responseText.length > 0 && url.indexOf('http') !== 0)) {
                onSuccess(xhr.responseText);
            } else {
                onError('HTTP ' + xhr.status);
            }
        };

        try {
            var reqUrl = url;
            if (reqUrl.indexOf('http') === 0) {
                reqUrl += (reqUrl.indexOf('?') === -1 ? '?' : '&') + '_t=' + (new Date().getTime());
            }
            xhr.open('GET', reqUrl, true);
            xhr.send(null);
        } catch (err) {
            done = true;
            clearTimeout(timer);
            onError('Istek hatasi');
        }
    }

    function load(remoteUrl, localFallbackUrl, onDone) {
        var localPath = localFallbackUrl || 'lists/crclist.txt';

        function tryLocal() {
            fetchText(localPath, function (txt) {
                onDone(parse(txt, localPath), 'local');
            }, function () {
                onDone([], 'none');
            });
        }

        if (remoteUrl && isAbsoluteUrl(remoteUrl)) {
            fetchText(remoteUrl, function (txt) {
                var list = parse(txt, remoteUrl);
                if (list.length > 0) {
                    onDone(list, 'github');
                } else {
                    tryLocal();
                }
            }, function () {
                tryLocal();
            });
        } else {
            tryLocal();
        }
    }

    return {
        parse: parse,
        normalizeGitHubUrl: normalizeGitHubUrl,
        deriveLabelFromUrl: deriveLabelFromUrl,
        load: load
    };
})();
