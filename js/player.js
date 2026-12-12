/**
 * OrsayIPTV.Player (Saf ES5)
 * Samsung Orsay SEF Player / pluginPlayer + PC Tarayici HTML5 Video soyutlamasi.
 *
 * Orsay Video Kurali:
 * - HTML kanvasi 1280x720 iken SEF SetDisplayArea 960x540 koordinat uzayini kullanir (x0.75).
 * - HLS (.m3u8) akislarina "|COMPONENT=HLS" parametresi eklenir.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.Player = (function () {
    var mode = 'none'; /* 'sef' | 'plugin' | 'html5' */
    var sefObj = null;
    var pluginObj = null;
    var html5El = null;

    var currentUrl = '';
    var currentRect = { x: 700, y: 64, w: 560, h: 316 };
    var aspectMode = '16:9'; /* '16:9' | '4:3' */
    var isFullscreen = false;
    var statusCallback = null;
    var reconnectTimer = null;
    var retryCount = 0;
    var MAX_RETRIES = 2;
    var manualStopped = true;

    function notify(state, message) {
        if (typeof statusCallback === 'function') {
            statusCallback(state, message || '');
        }
    }

    function clearReconnect() {
        if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
        }
    }

    function formatOrsayUrl(url) {
        if (!url) {
            return '';
        }
        var lower = url.toLowerCase();
        if (lower.indexOf('|component=') !== -1) {
            return url;
        }
        if (lower.indexOf('.m3u8') !== -1) {
            return url + '|COMPONENT=HLS';
        }
        return url;
    }

    function scaleRectForSef(x, y, w, h) {
        return {
            x: Math.round(x * 0.75),
            y: Math.round(y * 0.75),
            w: Math.round(w * 0.75),
            h: Math.round(h * 0.75)
        };
    }

    function getEffectiveRect() {
        if (!isFullscreen) {
            return {
                x: currentRect.x,
                y: currentRect.y,
                w: currentRect.w,
                h: currentRect.h
            };
        }
        if (aspectMode === '4:3') {
            return { x: 160, y: 0, w: 960, h: 720 };
        }
        return { x: 0, y: 0, w: 1280, h: 720 };
    }

    function applyDisplayArea() {
        var r = getEffectiveRect();
        if (mode === 'sef' && sefObj) {
            var sr = scaleRectForSef(r.x, r.y, r.w, r.h);
            try {
                sefObj.Execute('SetDisplayArea', sr.x, sr.y, sr.w, sr.h);
            } catch (e) {}
        } else if (mode === 'plugin' && pluginObj) {
            var pr = scaleRectForSef(r.x, r.y, r.w, r.h);
            try {
                pluginObj.SetDisplayArea(pr.x, pr.y, pr.w, pr.h);
            } catch (e2) {}
        } else if (mode === 'html5' && html5El) {
            html5El.style.left = r.x + 'px';
            html5El.style.top = r.y + 'px';
            html5El.style.width = r.w + 'px';
            html5El.style.height = r.h + 'px';
        }
    }

    function scheduleReconnect(reason) {
        if (manualStopped || !currentUrl) {
            return;
        }
        if (retryCount >= MAX_RETRIES) {
            notify('error', reason + ' (Tekrar deneme basarisiz)');
            return;
        }
        retryCount += 1;
        notify('buffering', reason + ' - Yeniden baglaniliyor (' + retryCount + '/' + MAX_RETRIES + ')');
        clearReconnect();
        reconnectTimer = setTimeout(function () {
            startPlaybackInternal(currentUrl);
        }, 3000);
    }

    function onSefEvent(eventCode, data1, data2) {
        if (manualStopped) {
            return;
        }
        switch (eventCode) {
            case 1:
                scheduleReconnect('Yayin sunucusuna baglanilamadi');
                break;
            case 2:
                notify('error', 'Yayin yetkilendirme hatasi');
                break;
            case 3:
                notify('error', 'Yayin akisi bulunamadi (404)');
                break;
            case 4:
                scheduleReconnect('Ag baglantisi kesildi');
                break;
            case 6:
                notify('error', 'Desteklenmeyen video/ses formati');
                break;
            case 7:
                retryCount = 0;
                notify('playing', 'Oynatiliyor');
                break;
            case 8:
                scheduleReconnect('Yayin durdu');
                break;
            case 9:
                notify('buffering', 'Yayin bilgisi alindi...');
                break;
            case 11:
                notify('buffering', 'Onbellege aliniyor...');
                break;
            case 12:
                retryCount = 0;
                notify('playing', 'Oynatiliyor');
                break;
            case 13:
                if (typeof data1 === 'number' || typeof data1 === 'string') {
                    notify('buffering', 'Yukleniyor... %' + data1);
                }
                break;
            case 14:
                /* CURRENT_PLAYBACK_TIME */
                break;
            default:
                break;
        }
    }

    function initSef() {
        var el = document.getElementById('pluginSef');
        if (!el || typeof el.Open !== 'function') {
            return false;
        }
        var versions = ['1.000', '1.112', '1.0'];
        var opened = false;
        var i;
        for (i = 0; i < versions.length; i++) {
            try {
                var res = el.Open('Player', versions[i], 'Player');
                if (res === 1 || res === true || typeof res === 'undefined') {
                    opened = true;
                    break;
                }
            } catch (e) {}
        }
        if (!opened) {
            return false;
        }
        sefObj = el;
        sefObj.OnEvent = onSefEvent;
        try {
            sefObj.Execute('SetInitialBufferSize', 1024 * 1024);
        } catch (e2) {}
        mode = 'sef';
        return true;
    }

    function initPluginPlayer() {
        var el = document.getElementById('pluginPlayer');
        if (!el || typeof el.Play !== 'function') {
            return false;
        }
        pluginObj = el;
        pluginObj.OnConnectionFailed = function () { scheduleReconnect('Baglanti hatasi'); };
        pluginObj.OnAuthenticationFailed = function () { notify('error', 'Yetkilendirme hatasi'); };
        pluginObj.OnStreamNotFound = function () { notify('error', 'Yayin bulunamadi'); };
        pluginObj.OnNetworkDisconnected = function () { scheduleReconnect('Ag kesildi'); };
        pluginObj.OnRenderError = function () { notify('error', 'Codec/Goruntu hatasi'); };
        pluginObj.OnBufferingStart = function () { notify('buffering', 'Onbellege aliniyor...'); };
        pluginObj.OnBufferingComplete = function () {
            retryCount = 0;
            notify('playing', 'Oynatiliyor');
        };
        pluginObj.OnRenderingComplete = function () { scheduleReconnect('Yayin sona erdi'); };
        mode = 'plugin';
        return true;
    }

    function initHtml5() {
        html5El = document.getElementById('html5Video');
        if (!html5El) {
            return false;
        }
        html5El.style.display = 'block';
        html5El.onwaiting = function () {
            if (!manualStopped) {
                notify('buffering', 'Onbellege aliniyor...');
            }
        };
        html5El.onplaying = function () {
            if (!manualStopped) {
                retryCount = 0;
                notify('playing', 'Oynatiliyor');
            }
        };
        html5El.onerror = function () {
            if (!manualStopped) {
                notify('error', 'PC tarayici bu yayin formatini acamadi (Orsay TV de SEF oynatir)');
            }
        };
        mode = 'html5';
        return true;
    }

    function init(onStatus) {
        statusCallback = onStatus;
        var platform = window.OrsayIPTV.Platform;
        if (platform && platform.isOrsayEnv()) {
            if (!initSef()) {
                if (!initPluginPlayer()) {
                    initHtml5();
                }
            }
        } else {
            initHtml5();
        }
        applyDisplayArea();
    }

    function stopHardwareOnly() {
        clearReconnect();
        if (mode === 'sef' && sefObj) {
            try { sefObj.Execute('Stop'); } catch (e1) {}
        } else if (mode === 'plugin' && pluginObj) {
            try { pluginObj.Stop(); } catch (e2) {}
        } else if (mode === 'html5' && html5El) {
            try {
                html5El.pause();
                html5El.removeAttribute('src');
                html5El.load();
            } catch (e3) {}
        }
    }

    function startPlaybackInternal(url) {
        stopHardwareOnly();
        applyDisplayArea();
        notify('buffering', 'Yayina baglaniliyor...');

        if (mode === 'sef' && sefObj) {
            var sefUrl = formatOrsayUrl(url);
            try {
                sefObj.Execute('InitPlayer', sefUrl);
                applyDisplayArea();
                sefObj.Execute('StartPlayback', 0);
            } catch (e1) {
                notify('error', 'SEF oynatma baslatilamadi');
            }
        } else if (mode === 'plugin' && pluginObj) {
            var plugUrl = formatOrsayUrl(url);
            try {
                applyDisplayArea();
                pluginObj.Play(plugUrl);
            } catch (e2) {
                notify('error', 'Oynatici baslatilamadi');
            }
        } else if (mode === 'html5' && html5El) {
            try {
                html5El.style.display = 'block';
                html5El.src = url;
                var p = html5El.play();
                if (p && typeof p.then === 'function') {
                    p.then(null, function () {
                        notify('error', 'Tarayici bu akisi dogrudan oynatamadi');
                    });
                }
            } catch (e3) {
                notify('error', 'HTML5 video hatasi');
            }
        }
    }

    function play(url) {
        if (!url) {
            notify('error', 'Gecersiz yayin adresi');
            return;
        }
        manualStopped = false;
        retryCount = 0;
        currentUrl = url;
        startPlaybackInternal(url);
    }

    function stop() {
        manualStopped = true;
        currentUrl = '';
        retryCount = 0;
        stopHardwareOnly();
        notify('idle', 'Durduruldu');
    }

    function setFullscreen(fs) {
        isFullscreen = !!fs;
        applyDisplayArea();
    }

    function setPreviewRect(x, y, w, h) {
        currentRect = { x: x, y: y, w: w, h: h };
        if (!isFullscreen) {
            applyDisplayArea();
        }
    }

    function toggleAspect() {
        aspectMode = (aspectMode === '16:9') ? '4:3' : '16:9';
        applyDisplayArea();
        return aspectMode;
    }

    function getAspect() {
        return aspectMode;
    }

    function destroy() {
        stop();
        if (mode === 'sef' && sefObj) {
            try { sefObj.Close(); } catch (e) {}
        }
    }

    return {
        init: init,
        play: play,
        stop: stop,
        setFullscreen: setFullscreen,
        setPreviewRect: setPreviewRect,
        toggleAspect: toggleAspect,
        getAspect: getAspect,
        getMode: function () { return mode; },
        destroy: destroy
    };
})();
