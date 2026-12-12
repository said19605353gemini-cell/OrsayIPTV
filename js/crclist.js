/**
 * OrsayIPTV.CrcList (Saf ES5)
 * USB (lists/crclist.txt + Orsay FileSystem USB tarama) ve GitHub crclist.txt
 * kaynaklarini birlestirip her M3U dosyasi icin kare buton listesi olusturur.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.CrcList = (function () {
    function trimStr(s) {
        return s ? String(s).replace(/^\s+|\s+$/g, '') : '';
    }

    function normalizeGitHubUrl(url) {
        var u = trimStr(url);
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
        if (combined.indexOf('/dtv/usb/') !== -1) {
            return 'USB';
        }
        if (combined.indexOf('kick') !== -1 || combined.indexOf('twitch') !== -1) {
            return 'KICK';
        }
        if (combined.indexOf('release') !== -1) {
            return 'REL';
        }
        if (combined.indexOf('http') !== 0) {
            return 'USB';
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
            if (isAbsoluteUrl(rawUrl) || rawUrl.charAt(0) === '/') {
                fullUrl = rawUrl;
            } else {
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

    function scanOrsayUsbM3u() {
        if (typeof FileSystem === 'undefined') {
            return [];
        }
        var fs = null;
        try {
            fs = new FileSystem();
        } catch (e) {
            return [];
        }
        if (!fs || typeof fs.readDir !== 'function') {
            return [];
        }

        var dirs = [
            'lists',
            '/dtv/usb/sda1',
            '/dtv/usb/sda1/lists',
            '/dtv/usb/sda1/OrsayIPTV/lists',
            '/dtv/usb/sda',
            '/dtv/usb/sda/lists',
            '/dtv/usb/sda2',
            '/dtv/usb/sdb1',
            '/dtv/usb/sdb1/lists',
            '/dtv/usb/sdb1/OrsayIPTV/lists',
            '/dtv/usb/sdb',
            '/dtv/usb/sdc1',
            '/dtv/usb/sdc1/lists',
            '/dtv/usb/sdc'
        ];
        var found = [];
        var d;
        var i;
        var items;
        var item;
        var name;
        var lower;
        var fullPath;

        for (d = 0; d < dirs.length; d++) {
            try {
                items = fs.readDir(dirs[d]);
                if (!items || !items.length) {
                    continue;
                }
                for (i = 0; i < items.length; i++) {
                    item = items[i];
                    if (item && item.isDir) {
                        continue;
                    }
                    name = (typeof item === 'string') ? item : (item && item.name ? item.name : '');
                    if (!name || name.charAt(0) === '.') {
                        continue;
                    }
                    lower = name.toLowerCase();
                    if (lower.slice(-4) === '.m3u' || lower.slice(-5) === '.m3u8') {
                        fullPath = dirs[d] + '/' + name;
                        found.push({
                            id: 'usb_' + (found.length + 1),
                            label: deriveLabelFromUrl(name),
                            badge: 'USB',
                            url: fullPath
                        });
                    }
                }
            } catch (err) {}
        }
        return found;
    }

    function mergeEntryLists(primary, extra1, extra2) {
        var out = [];
        var seenUrls = {};
        var seenLabels = {};

        function addArr(arr) {
            if (!arr || !arr.length) {
                return;
            }
            var i;
            var e;
            var uKey;
            var lKey;
            for (i = 0; i < arr.length; i++) {
                e = arr[i];
                if (!e || !e.url) {
                    continue;
                }
                uKey = String(e.url).toLowerCase();
                lKey = trimStr(e.label).toLowerCase();
                if (seenUrls[uKey] || (lKey && seenLabels[lKey])) {
                    continue;
                }
                seenUrls[uKey] = true;
                if (lKey) {
                    seenLabels[lKey] = true;
                }
                out.push({
                    id: 'crc_' + (out.length + 1),
                    label: e.label,
                    badge: e.badge || detectBadge(e.label, e.url),
                    url: e.url
                });
            }
        }

        addArr(primary);
        addArr(extra1);
        addArr(extra2);
        return out;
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
        var usbFound = scanOrsayUsbM3u();

        fetchText(localPath, function (localTxt) {
            var localEntries = parse(localTxt, localPath);
            if (remoteUrl && isAbsoluteUrl(remoteUrl)) {
                fetchText(remoteUrl, function (remoteTxt) {
                    var remoteEntries = parse(remoteTxt, remoteUrl);
                    var merged = mergeEntryLists(localEntries, usbFound, remoteEntries);
                    onDone(merged, 'local+github');
                }, function () {
                    var mergedLocal = mergeEntryLists(localEntries, usbFound, []);
                    onDone(mergedLocal, 'local');
                });
            } else {
                onDone(mergeEntryLists(localEntries, usbFound, []), 'local');
            }
        }, function () {
            if (remoteUrl && isAbsoluteUrl(remoteUrl)) {
                fetchText(remoteUrl, function (remoteTxt) {
                    var remoteEntries = parse(remoteTxt, remoteUrl);
                    onDone(mergeEntryLists(usbFound, remoteEntries, []), 'github');
                }, function () {
                    onDone(mergeEntryLists(usbFound, [], []), usbFound.length ? 'usb' : 'none');
                });
            } else {
                onDone(mergeEntryLists(usbFound, [], []), usbFound.length ? 'usb' : 'none');
            }
        });
    }

    return {
        parse: parse,
        mergeEntryLists: mergeEntryLists,
        normalizeGitHubUrl: normalizeGitHubUrl,
        deriveLabelFromUrl: deriveLabelFromUrl,
        load: load
    };
})();
