/**
 * OrsayIPTV.Remote (Saf ES5)
 * TV ile PC/Telefon Web Kumanda Sunucusu arasindaki HTTP koprusu.
 * - Her 1.5 saniyede TV durumunu (ekran, aktif liste, calan kanal, ses) gonderir.
 * - Sunucudan bekleyen kumanda / kanal / ses / URL komutlarini alip uygular.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.Remote = (function () {
    var serverUrl = '';
    var defaultUrl = '';
    var pollTimer = null;
    var inFlight = false;
    var scanning = false;
    var failCount = 0;
    var lastScanMs = 0;
    var getSnapshotFn = null;
    var execCommandFn = null;
    var onDiscoveredFn = null;
    var POLL_MS = 1500;

    function trimStr(s) {
        return s ? String(s).replace(/^\s+|\s+$/g, '') : '';
    }

    function normalizeUrl(u) {
        var s = trimStr(u);
        if (!s) {
            return '';
        }
        if (s.toLowerCase().indexOf('http://') !== 0 && s.toLowerCase().indexOf('https://') !== 0) {
            s = 'http://' + s;
        }
        while (s.length > 1 && s.charAt(s.length - 1) === '/') {
            s = s.substring(0, s.length - 1);
        }
        return s;
    }

    function clearTimer() {
        if (pollTimer) {
            clearTimeout(pollTimer);
            pollTimer = null;
        }
    }

    function scheduleNext(delayMs) {
        clearTimer();
        if (!serverUrl) {
            return;
        }
        pollTimer = setTimeout(function () {
            syncOnce();
        }, delayMs || POLL_MS);
    }

    function getSubnetPrefix() {
        var m = /^https?:\/\/(\d+\.\d+\.\d+\.)\d+/i.exec(serverUrl || defaultUrl || '');
        if (m) {
            return m[1];
        }
        return '192.168.1.';
    }

    function probeHost(urlBase, cb) {
        var xhr = new XMLHttpRequest();
        var done = false;
        var timer = setTimeout(function () {
            if (!done) {
                done = true;
                try { xhr.abort(); } catch (e) {}
                cb(false);
            }
        }, 650);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) {
                return;
            }
            done = true;
            clearTimeout(timer);
            if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText && xhr.responseText.indexOf('orsay-remote') !== -1) {
                cb(true);
            } else {
                cb(false);
            }
        };

        try {
            xhr.open('GET', urlBase + '/api/ping?_t=' + (new Date().getTime()), true);
            xhr.send(null);
        } catch (err) {
            done = true;
            clearTimeout(timer);
            cb(false);
        }
    }

    function discoverRemoteOnLan() {
        if (scanning) {
            return;
        }
        var now = new Date().getTime();
        if (now - lastScanMs < 15000) {
            return;
        }
        lastScanMs = now;
        scanning = true;

        var prefix = getSubnetPrefix();
        var candidates = [];
        var h;
        for (h = 2; h <= 254; h++) {
            candidates.push('http://' + prefix + h + ':8787');
        }

        var idx = 0;
        var foundUrl = '';
        var BATCH = 20;

        function nextBatch() {
            if (foundUrl || !defaultUrl) {
                scanning = false;
                if (foundUrl) {
                    serverUrl = foundUrl;
                    failCount = 0;
                    if (typeof onDiscoveredFn === 'function') {
                        try { onDiscoveredFn(foundUrl); } catch (e) {}
                    }
                    syncOnce();
                }
                return;
            }
            if (idx >= candidates.length) {
                scanning = false;
                return;
            }
            var end = Math.min(idx + BATCH, candidates.length);
            var remaining = end - idx;
            var i;
            for (i = idx; i < end; i++) {
                (function (cand) {
                    probeHost(cand, function (ok) {
                        if (ok && !foundUrl) {
                            foundUrl = cand;
                        }
                        remaining--;
                        if (remaining <= 0) {
                            idx = end;
                            setTimeout(nextBatch, 20);
                        }
                    });
                })(candidates[i]);
            }
        }

        nextBatch();
    }

    function syncOnce() {
        if (!serverUrl || inFlight) {
            return;
        }
        inFlight = true;

        var payload = {};
        if (typeof getSnapshotFn === 'function') {
            try {
                payload = getSnapshotFn();
            } catch (e) {
                payload = {};
            }
        }

        var xhr = new XMLHttpRequest();
        var done = false;
        var timer = setTimeout(function () {
            if (!done) {
                done = true;
                inFlight = false;
                failCount++;
                try { xhr.abort(); } catch (err) {}
                if (failCount >= 2) {
                    discoverRemoteOnLan();
                }
                scheduleNext(2500);
            }
        }, 3000);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) {
                return;
            }
            done = true;
            inFlight = false;
            clearTimeout(timer);

            if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
                failCount = 0;
                try {
                    var res = JSON.parse(xhr.responseText);
                    if (res && res.commands && res.commands.length && typeof execCommandFn === 'function') {
                        var i;
                        for (i = 0; i < res.commands.length; i++) {
                            try {
                                execCommandFn(res.commands[i]);
                            } catch (cmdErr) {}
                        }
                    }
                } catch (parseErr) {}
                scheduleNext(POLL_MS);
            } else {
                failCount++;
                if (failCount >= 2) {
                    discoverRemoteOnLan();
                }
                scheduleNext(3000);
            }
        };

        try {
            xhr.open('POST', serverUrl + '/api/tv/heartbeat', true);
            xhr.setRequestHeader('Content-Type', 'text/plain;charset=UTF-8');
            xhr.send(JSON.stringify(payload));
        } catch (sendErr) {
            done = true;
            inFlight = false;
            failCount++;
            clearTimeout(timer);
            if (failCount >= 2) {
                discoverRemoteOnLan();
            }
            scheduleNext(3000);
        }
    }

    function init(snapshotProvider, commandExecutor, discoveredHandler) {
        getSnapshotFn = snapshotProvider;
        execCommandFn = commandExecutor;
        onDiscoveredFn = discoveredHandler;
    }

    function setServerUrl(url) {
        var norm = normalizeUrl(url);
        serverUrl = norm;
        if (norm) {
            defaultUrl = norm;
        }
        failCount = 0;
        clearTimer();
        if (serverUrl) {
            syncOnce();
        }
    }

    function triggerSync() {
        if (!serverUrl) {
            return;
        }
        clearTimer();
        pollTimer = setTimeout(function () {
            syncOnce();
        }, 80);
    }

    function destroy() {
        serverUrl = '';
        defaultUrl = '';
        clearTimer();
    }

    return {
        init: init,
        setServerUrl: setServerUrl,
        getServerUrl: function () { return serverUrl; },
        discoverRemoteOnLan: discoverRemoteOnLan,
        triggerSync: triggerSync,
        destroy: destroy
    };
})();
