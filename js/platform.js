/**
 * OrsayIPTV.Platform (Saf ES5)
 * Samsung Orsay TV (Common.API) ve PC tarayici test ortami soyutlamasi.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.Platform = (function () {
    var isOrsay = false;
    var widgetAPI = null;
    var tvKey = null;
    var pluginAPI = null;
    var keyMap = {};
    var STORAGE_FILE = 'orsay_iptv_data.json';
    var LS_KEY = 'orsay_iptv_data_v1';

    function buildKeyMap() {
        keyMap = {};
        if (isOrsay && tvKey) {
            keyMap[tvKey.KEY_UP]        = 'UP';
            keyMap[tvKey.KEY_DOWN]      = 'DOWN';
            keyMap[tvKey.KEY_LEFT]      = 'LEFT';
            keyMap[tvKey.KEY_RIGHT]     = 'RIGHT';
            keyMap[tvKey.KEY_ENTER]     = 'ENTER';
            keyMap[tvKey.KEY_RETURN]    = 'RETURN';
            keyMap[tvKey.KEY_PANEL_RETURN] = 'RETURN';
            keyMap[tvKey.KEY_EXIT]      = 'EXIT';
            keyMap[tvKey.KEY_RED]       = 'RED';
            keyMap[tvKey.KEY_GREEN]     = 'GREEN';
            keyMap[tvKey.KEY_YELLOW]    = 'YELLOW';
            keyMap[tvKey.KEY_BLUE]      = 'BLUE';
            keyMap[tvKey.KEY_CH_UP]     = 'CH_UP';
            keyMap[tvKey.KEY_CH_DOWN]   = 'CH_DOWN';
            keyMap[tvKey.KEY_PANEL_CH_UP]   = 'CH_UP';
            keyMap[tvKey.KEY_PANEL_CH_DOWN] = 'CH_DOWN';
            keyMap[tvKey.KEY_PLAY]      = 'PLAY';
            keyMap[tvKey.KEY_STOP]      = 'STOP';
            keyMap[tvKey.KEY_PAUSE]     = 'PAUSE';
            keyMap[tvKey.KEY_INFO]      = 'INFO';
            keyMap[tvKey.KEY_TOOLS]     = 'TOOLS';
            keyMap[tvKey.KEY_0]         = 'NUM_0';
            keyMap[tvKey.KEY_1]         = 'NUM_1';
            keyMap[tvKey.KEY_2]         = 'NUM_2';
            keyMap[tvKey.KEY_3]         = 'NUM_3';
            keyMap[tvKey.KEY_4]         = 'NUM_4';
            keyMap[tvKey.KEY_5]         = 'NUM_5';
            keyMap[tvKey.KEY_6]         = 'NUM_6';
            keyMap[tvKey.KEY_7]         = 'NUM_7';
            keyMap[tvKey.KEY_8]         = 'NUM_8';
            keyMap[tvKey.KEY_9]         = 'NUM_9';
        } else {
            /* PC Tarayici Test Klavye Haritasi */
            keyMap[38]  = 'UP';
            keyMap[40]  = 'DOWN';
            keyMap[37]  = 'LEFT';
            keyMap[39]  = 'RIGHT';
            keyMap[13]  = 'ENTER';
            keyMap[8]   = 'RETURN';
            keyMap[27]  = 'RETURN';
            keyMap[112] = 'RED';     /* F1 */
            keyMap[113] = 'GREEN';   /* F2 */
            keyMap[114] = 'YELLOW';  /* F3 */
            keyMap[115] = 'BLUE';    /* F4 */
            keyMap[82]  = 'RED';     /* R */
            keyMap[71]  = 'GREEN';   /* G */
            keyMap[89]  = 'YELLOW';  /* Y */
            keyMap[70]  = 'YELLOW';  /* F */
            keyMap[66]  = 'BLUE';    /* B */
            keyMap[77]  = 'BLUE';    /* M */
            keyMap[33]  = 'CH_UP';   /* PageUp */
            keyMap[34]  = 'CH_DOWN'; /* PageDown */
            keyMap[73]  = 'INFO';    /* I */
            keyMap[80]  = 'PLAY';    /* P */
            keyMap[83]  = 'STOP';    /* S */
            keyMap[48]  = 'NUM_0';
            keyMap[49]  = 'NUM_1';
            keyMap[50]  = 'NUM_2';
            keyMap[51]  = 'NUM_3';
            keyMap[52]  = 'NUM_4';
            keyMap[53]  = 'NUM_5';
            keyMap[54]  = 'NUM_6';
            keyMap[55]  = 'NUM_7';
            keyMap[56]  = 'NUM_8';
            keyMap[57]  = 'NUM_9';
        }
    }

    function init() {
        isOrsay = (typeof Common !== 'undefined' && Common && Common.API && Common.API.Widget);

        if (isOrsay) {
            try {
                widgetAPI = new Common.API.Widget();
                tvKey = new Common.API.TVKeyValue();
                pluginAPI = new Common.API.Plugin();
            } catch (e) {
                isOrsay = false;
            }
        }

        buildKeyMap();
        focusAnchor();

        if (isOrsay) {
            try {
                widgetAPI.sendReadyEvent();
            } catch (e1) {}

            try {
                if (pluginAPI && pluginAPI.setOffScreenSaver) {
                    pluginAPI.setOffScreenSaver();
                }
            } catch (e2) {}

            /* TV ses ve sessiz tuslarinin yerel TV ses cubugunu calistirmasi icin serbest birak */
            try {
                if (pluginAPI && pluginAPI.unregistKey && tvKey) {
                    pluginAPI.unregistKey(tvKey.KEY_VOL_UP);
                    pluginAPI.unregistKey(tvKey.KEY_VOL_DOWN);
                    pluginAPI.unregistKey(tvKey.KEY_MUTE);
                }
            } catch (e3) {}

            try {
                var nnavi = document.getElementById('pluginObjectNNavi');
                if (nnavi && nnavi.SetBannerState) {
                    nnavi.SetBannerState(1);
                }
            } catch (e4) {}
        }
    }

    function focusAnchor() {
        var anchor = document.getElementById('anchor');
        if (anchor && anchor.focus) {
            try {
                anchor.focus();
            } catch (e) {}
        }
    }

    function mapKey(keyCode) {
        if (keyMap.hasOwnProperty(keyCode)) {
            return keyMap[keyCode];
        }
        return null;
    }

    function blockNavigation(e) {
        if (isOrsay && widgetAPI && widgetAPI.blockNavigation) {
            try {
                widgetAPI.blockNavigation(e);
            } catch (err) {}
        }
        if (e && e.preventDefault) {
            e.preventDefault();
        }
    }

    function sendReturnEvent() {
        if (isOrsay && widgetAPI && widgetAPI.sendReturnEvent) {
            try {
                widgetAPI.sendReturnEvent();
            } catch (e) {}
        }
    }

    function sendExitEvent() {
        if (isOrsay && widgetAPI && widgetAPI.sendExitEvent) {
            try {
                widgetAPI.sendExitEvent();
            } catch (e) {}
        }
    }

    function getWidgetId() {
        if (typeof curWidget !== 'undefined' && curWidget && curWidget.id) {
            return curWidget.id;
        }
        return 'OrsayIPTV';
    }

    function saveData(dataObj) {
        var jsonStr = '';
        try {
            jsonStr = JSON.stringify(dataObj);
        } catch (e) {
            return false;
        }

        if (isOrsay && typeof FileSystem !== 'undefined') {
            try {
                var fs = new FileSystem();
                var wId = getWidgetId();
                try {
                    if (fs.isValidCommonPath && !fs.isValidCommonPath(wId)) {
                        if (fs.createCommonDir) {
                            fs.createCommonDir(wId);
                        }
                    }
                } catch (dirErr) {}

                var fp = fs.openCommonFile(wId + '/' + STORAGE_FILE, 'w');
                if (fp) {
                    fp.writeAll(jsonStr);
                    fs.closeCommonFile(fp);
                    return true;
                }
            } catch (fsErr) {}
        }

        try {
            if (window.localStorage) {
                window.localStorage.setItem(LS_KEY, jsonStr);
                return true;
            }
        } catch (lsErr) {}

        return false;
    }

    function loadData() {
        var raw = null;

        if (isOrsay && typeof FileSystem !== 'undefined') {
            try {
                var fs = new FileSystem();
                var wId = getWidgetId();
                var fp = fs.openCommonFile(wId + '/' + STORAGE_FILE, 'r');
                if (fp) {
                    raw = fp.readAll();
                    fs.closeCommonFile(fp);
                }
            } catch (fsErr) {
                raw = null;
            }
        }

        if (!raw) {
            try {
                if (window.localStorage) {
                    raw = window.localStorage.getItem(LS_KEY);
                }
            } catch (lsErr) {
                raw = null;
            }
        }

        if (!raw) {
            return null;
        }

        try {
            return JSON.parse(raw);
        } catch (parseErr) {
            return null;
        }
    }

    function getAudioObj() {
        return document.getElementById('pluginAudio');
    }

    function getVolume() {
        var el = getAudioObj();
        if (el && typeof el.GetVolume === 'function') {
            try {
                var v = parseInt(el.GetVolume(), 10);
                if (!isNaN(v)) { return v; }
            } catch (e) {}
        }
        return -1;
    }

    function setVolume(vol) {
        var v = parseInt(vol, 10);
        if (isNaN(v)) { return -1; }
        if (v < 0) { v = 0; }
        if (v > 100) { v = 100; }
        var el = getAudioObj();
        if (el && typeof el.SetVolume === 'function') {
            try {
                el.SetVolume(v);
                return v;
            } catch (e) {}
        }
        return -1;
    }

    function setMute(muted) {
        var el = getAudioObj();
        if (el && typeof el.SetSystemMute === 'function') {
            try {
                el.SetSystemMute(!!muted);
                return true;
            } catch (e) {}
        }
        return false;
    }

    function getMute() {
        var el = getAudioObj();
        if (el && typeof el.GetSystemMute === 'function') {
            try {
                return !!el.GetSystemMute();
            } catch (e) {}
        }
        return false;
    }

    function writeUsbM3u(filename, content) {
        if (!filename || !content || typeof FileSystem === 'undefined') {
            return '';
        }
        var safeName = String(filename).replace(/[^A-Za-z0-9._-]/g, '_');
        if (safeName.toLowerCase().indexOf('.m3u') === -1) {
            safeName += '.m3u';
        }
        var dirs = ['/dtv/usb/sda1', '/dtv/usb/sda', '/dtv/usb/sdb1', '/dtv/usb/sdc1'];
        var fs = null;
        try {
            fs = new FileSystem();
        } catch (e) {
            return '';
        }
        var i;
        for (i = 0; i < dirs.length; i++) {
            try {
                if (typeof fs.openFile === 'function') {
                    var fullPath = dirs[i] + '/' + safeName;
                    var fp = fs.openFile(fullPath, 'w');
                    if (fp) {
                        fp.writeAll(content);
                        if (typeof fs.closeFile === 'function') {
                            try { fs.closeFile(fp); } catch (ce) {}
                        } else if (typeof fs.closeCommonFile === 'function') {
                            try { fs.closeCommonFile(fp); } catch (ce2) {}
                        }
                        return fullPath;
                    }
                }
            } catch (err) {}
        }
        return '';
    }

    return {
        init: init,
        isOrsayEnv: function () { return isOrsay; },
        focusAnchor: focusAnchor,
        mapKey: mapKey,
        blockNavigation: blockNavigation,
        sendReturnEvent: sendReturnEvent,
        sendExitEvent: sendExitEvent,
        saveData: saveData,
        loadData: loadData,
        writeUsbM3u: writeUsbM3u,
        getVolume: getVolume,
        setVolume: setVolume,
        getMute: getMute,
        setMute: setMute
    };
})();
