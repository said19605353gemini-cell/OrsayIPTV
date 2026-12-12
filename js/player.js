/**
 * OrsayIPTV.Player (Saf ES5)
 * Samsung Orsay SEF Player / pluginPlayer + PC Tarayici HTML5 Video soyutlamasi.
 *
 * Orsay Video Kurallari:
 * - HTML kanvasi 1280x720 iken SEF SetDisplayArea 960x540 koordinat uzayini kullanir (x0.75).
 * - HLS (.m3u8) akislarina "|COMPONENT=HLS" ve kalite/bit-hizi parametreleri eklenir.
 * - SetTotalBufferSize / SetInitialBufferSize / SetPendingBufferSize cagrilari
 *   InitPlayer'dan SONRA, StartPlayback'tan ONCE yapilmalidir.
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
    var qualityMode = 'balanced'; /* 'balanced' | 'low' | 'auto' */
    var isFullscreen = false;
    var statusCallback = null;
    var reconnectTimer = null;
    var retryCount = 0;
    var MAX_RETRIES = 2;
    var manualStopped = true;
    var fallbackPlainHlsTried = false;
    var usedBitrateParams = false;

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

    function isHlsUrl(lowerUrl) {
        return (
            lowerUrl.indexOf('.m3u8') !== -1 ||
            lowerUrl.indexOf('?m3u8') !== -1 ||
            lowerUrl.indexOf('/hls/') !== -1
        );
    }

    function formatOrsayUrl(url, forcePlainHls) {
        if (!url) {
            return '';
        }
        usedBitrateParams = false;
        var lower = url.toLowerCase();
        if (lower.indexOf('|component=') !== -1) {
            return url;
        }
        if (isHlsUrl(lower)) {
            if (!forcePlainHls && qualityMode === 'balanced') {
                usedBitrateParams = true;
                return url + '|BITRATES=400000~4800000|STARTBITRATE=LOWEST|SKIPBITRATE=LOWEST|COMPONENT=HLS';
            }
            if (!forcePlainHls && qualityMode === 'low') {
                usedBitrateParams = true;
                return url + '|BITRATES=300000~1800000|STARTBITRATE=LOWEST|SKIPBITRATE=LOWEST|COMPONENT=HLS';
            }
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

    function applySefBuffers() {
        if (mode !== 'sef' || !sefObj) {
            return;
        }
        /* 2014 Orsay RAM sinirina uygun dengeli tampon (4 MB toplam, 512 KB baslangic) */
        var totalBuf = (qualityMode === 'low') ? (3 * 1024 * 1024) : (4 * 1024 * 1024);
        var initBuf = (qualityMode === 'low') ? (384 * 1024) : (512 * 1024);
        var pendBuf = 256 * 1024;
        try { sefObj.Execute('SetTotalBufferSize', totalBuf); } catch (e1) {}
        try { sefObj.Execute('SetInitialBufferSize', initBuf); } catch (e2) {}
        try { sefObj.Execute('SetPendingBufferSize', pendBuf); } catch (e3) {}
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
            startPlaybackInternal(currentUrl, fallbackPlainHlsTried);
        }, 2500);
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
                /* Bazi CDN'ler BITRATES etiketini reddederse sade COMPONENT=HLS ile bir kez dene */
                if (usedBitrateParams && !fallbackPlainHlsTried && currentUrl) {
                    fallbackPlainHlsTried = true;
                    notify('buffering', 'Alternatif akis deneniyor...');
                    clearReconnect();
                    reconnectTimer = setTimeout(function () {
                        startPlaybackInternal(currentUrl, true);
                    }, 400);
                } else {
                    notify('error', 'Ses/Video codec hatasi (2014 TV bu akisi cozemiyor)');
                }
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
        pluginObj.OnRenderError = function () { notify('error', 'Ses/Video codec hatasi'); };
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

    function startPlaybackInternal(url, forcePlainHls) {
        stopHardwareOnly();
        applyDisplayArea();
        notify('buffering', 'Yayina baglaniliyor...');

        if (mode === 'sef' && sefObj) {
            var sefUrl = formatOrsayUrl(url, forcePlainHls);
            try {
                sefObj.Execute('InitPlayer', sefUrl);
                applyDisplayArea();
                applySefBuffers();
                sefObj.Execute('StartPlayback', 0);
            } catch (e1) {
                notify('error', 'SEF oynatma baslatilamadi');
            }
        } else if (mode === 'plugin' && pluginObj) {
            var plugUrl = formatOrsayUrl(url, forcePlainHls);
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
        fallbackPlainHlsTried = false;
        currentUrl = url;
        startPlaybackInternal(url, false);
    }

    function stop() {
        manualStopped = true;
        currentUrl = '';
        retryCount = 0;
        fallbackPlainHlsTried = false;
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

    function setQualityMode(qMode) {
        if (qMode === 'low' || qMode === 'auto' || qMode === 'balanced') {
            qualityMode = qMode;
        } else {
            qualityMode = 'balanced';
        }
    }

    function getQualityMode() {
        return qualityMode;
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
        setQualityMode: setQualityMode,
        getQualityMode: getQualityMode,
        toggleAspect: toggleAspect,
        getAspect: getAspect,
        getMode: function () { return mode; },
        destroy: destroy
    };
})();
