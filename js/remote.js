/**
 * OrsayIPTV.Remote (Saf ES5)
 * TV ile PC/Telefon Web Kumanda Sunucusu arasindaki HTTP koprusu.
 * - Her 1.5 saniyede TV durumunu (ekran, aktif liste, calan kanal, ses) gonderir.
 * - Sunucudan bekleyen kumanda / kanal / ses / URL komutlarini alip uygular.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.Remote = (function () {
    var serverUrl = '';
    var pollTimer = null;
    var inFlight = false;
    var getSnapshotFn = null;
    var execCommandFn = null;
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
                try { xhr.abort(); } catch (err) {}
                scheduleNext(2500);
            }
        }, 4000);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) {
                return;
            }
            done = true;
            inFlight = false;
            clearTimeout(timer);

            if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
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
            clearTimeout(timer);
            scheduleNext(3000);
        }
    }

    function init(snapshotProvider, commandExecutor) {
        getSnapshotFn = snapshotProvider;
        execCommandFn = commandExecutor;
    }

    function setServerUrl(url) {
        serverUrl = normalizeUrl(url);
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
        clearTimer();
    }

    return {
        init: init,
        setServerUrl: setServerUrl,
        getServerUrl: function () { return serverUrl; },
        triggerSync: triggerSync,
        destroy: destroy
    };
})();
