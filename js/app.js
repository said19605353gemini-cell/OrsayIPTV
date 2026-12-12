/**
 * OrsayIPTV.App (Saf ES5)
 * Ana uygulama kontrolcusu: Sanal liste, Favoriler, Arama, Ayarlar, Tam Ekran OSD.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.App = (function () {
    var HOME_COLS = 5;
    var HOME_ROWS = 3;
    var HOME_VISIBLE = 15;
    var TILE_VISIBLE = 7;
    var CAT_VISIBLE = 10;
    var CHAN_VISIBLE = 9;

    var state = {
        screen: 'home', /* 'home' | 'player' */
        homeIndex: 0,
        homeRowScroll: 0,
        focusArea: 'channels', /* 'sourcebar' | 'categories' | 'channels' */
        sourceBarIndex: 0,
        sourceBarScroll: 0,
        crcEntries: [],
        sourceTiles: [],
        activeTileId: 'builtin_tr',
        fullscreen: false,
        osdVisible: false,
        modal: 'none', /* 'none' | 'settings' | 'confirm' */

        channels: [],
        categories: [],
        filteredChannels: [],

        catIndex: 1,       /* 0: Favoriler, 1: Tum Kanallar */
        catScroll: 0,
        activeCatId: '__ALL__',

        chanIndex: 0,
        chanScroll: 0,

        playingChannel: null,
        playerState: 'idle',
        playerMessage: 'Bir kanal secip OK tusuna basin',
        searchQuery: '',

        favorites: {},
        customChannels: [],
        customBoxes: [],
        settings: {
            mode: 'demo',
            qualityMode: 'balanced',
            remoteUrl: '',
            m3uUrl: '',
            xtHost: '',
            xtUser: '',
            xtPass: '',
            xtFormat: 'm3u8',
            activeTileId: 'builtin_tr',
            activeTileUrl: '',
            activeTileLabel: '',
            activeTileContent: ''
        },

        /* Ayarlar modal gezinme durumu */
        settingsEdit: null,
        settingsFocusRow: 0,
        settingsTabCol: 0,
        settingsBtnCol: 0,
        manualDraft: {
            name: '',
            group: 'Manuel Kanallar',
            url: 'http://'
        },

        /* Cikis onay secimi (0: Hayir, 1: Evet) */
        confirmCol: 0,

        /* Numara ile kanal gecisi */
        numBuffer: ''
    };

    var osdTimer = null;
    var numTimer = null;
    var toastTimer = null;
    var clockTimer = null;
    var lastAnchorEventStamp = 0;

    function trimStr(s) {
        return s ? String(s).replace(/^\s+|\s+$/g, '') : '';
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function padNum(num, size) {
        var s = String(num);
        while (s.length < size) {
            s = '0' + s;
        }
        return s;
    }

    function showToast(msg, duration) {
        var el = document.getElementById('toastBox');
        if (!el) {
            return;
        }
        el.innerHTML = escapeHtml(msg);
        el.style.display = 'block';
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastTimer = setTimeout(function () {
            el.style.display = 'none';
        }, duration || 3000);
    }

    function updateClock() {
        var now = new Date();
        var hh = padNum(now.getHours(), 2);
        var mm = padNum(now.getMinutes(), 2);
        var txt = hh + ':' + mm;
        var el1 = document.getElementById('clockText');
        var el2 = document.getElementById('fsClock');
        var el3 = document.getElementById('homeClockText');
        if (el1) { el1.innerHTML = txt; }
        if (el2) { el2.innerHTML = txt; }
        if (el3) { el3.innerHTML = txt; }
    }

    function persistState() {
        window.OrsayIPTV.Platform.saveData({
            settings: state.settings,
            favorites: state.favorites,
            customChannels: state.customChannels,
            customBoxes: state.customBoxes
        });
    }

    function loadInitialConfig() {
        var pre = window.ORSAY_IPTV_CONFIG || {};
        var saved = window.OrsayIPTV.Platform.loadData();

        if (saved && saved.favorites) {
            state.favorites = saved.favorites;
        }
        if (saved && saved.customChannels && saved.customChannels.length) {
            state.customChannels = saved.customChannels;
        }
        if (saved && saved.customBoxes && saved.customBoxes.length) {
            state.customBoxes = saved.customBoxes;
        }
        if (saved && saved.settings) {
            state.settings = {
                mode: saved.settings.mode || 'demo',
                qualityMode: saved.settings.qualityMode || pre.qualityMode || 'balanced',
                remoteUrl: (typeof saved.settings.remoteUrl === 'string') ? saved.settings.remoteUrl : (pre.remoteServerUrl || ''),
                m3uUrl: saved.settings.m3uUrl || '',
                xtHost: saved.settings.xtHost || '',
                xtUser: saved.settings.xtUser || '',
                xtPass: saved.settings.xtPass || '',
                xtFormat: saved.settings.xtFormat || 'm3u8',
                activeTileId: saved.settings.activeTileId || 'builtin_tr',
                activeTileUrl: saved.settings.activeTileUrl || '',
                activeTileLabel: saved.settings.activeTileLabel || '',
                activeTileContent: saved.settings.activeTileContent || ''
            };
        } else {
            var xt = pre.xtream || {};
            state.settings = {
                mode: pre.defaultMode || 'demo',
                qualityMode: pre.qualityMode || 'balanced',
                remoteUrl: pre.remoteServerUrl || '',
                m3uUrl: pre.m3uUrl || '',
                xtHost: xt.host || '',
                xtUser: xt.username || '',
                xtPass: xt.password || '',
                xtFormat: xt.format || 'm3u8',
                activeTileId: 'builtin_tr',
                activeTileUrl: '',
                activeTileLabel: '',
                activeTileContent: ''
            };
        }
        state.activeTileId = state.settings.activeTileId || 'builtin_tr';
        window.OrsayIPTV.Player.setQualityMode(state.settings.qualityMode);
    }

    function mergeCustomChannels(baseList) {
        var out = (baseList || []).slice(0);
        var i;
        for (i = 0; i < state.customChannels.length; i++) {
            out.push(state.customChannels[i]);
        }
        return out;
    }

    function getFavKey(ch) {
        return ch ? (ch.name + '|' + ch.url) : '';
    }

    function isFavorite(ch) {
        if (!ch) {
            return false;
        }
        return !!state.favorites[getFavKey(ch)];
    }

    function buildVirtualDomSlots() {
        var homeContainer = document.getElementById('homeGrid');
        var tileContainer = document.getElementById('tileList');
        var catContainer = document.getElementById('catList');
        var chanContainer = document.getElementById('chanList');
        var i;
        var homeHtml = '';
        var tileHtml = '';
        var catHtml = '';
        var chanHtml = '';

        for (i = 0; i < HOME_VISIBLE; i++) {
            homeHtml += '<div id="homeTile' + i + '" class="home-tile' + ((i % HOME_COLS === HOME_COLS - 1) ? ' is-row-end' : '') + '" onclick="OrsayIPTV.App.onHomeTileClick(' + i + ');" style="display:none;">' +
                        '<div id="homeBadge' + i + '" class="home-tile-badge"></div>' +
                        '<div id="homeTitle' + i + '" class="home-tile-title"></div>' +
                        '<div id="homeSub' + i + '" class="home-tile-sub"></div>' +
                        '</div>';
        }
        if (homeContainer) {
            homeContainer.innerHTML = homeHtml;
        }

        for (i = 0; i < TILE_VISIBLE; i++) {
            tileHtml += '<div id="srcTile' + i + '" class="src-tile' + (i === TILE_VISIBLE - 1 ? ' is-last-visible' : '') + '" onclick="OrsayIPTV.App.onSourceTileClick(' + i + ');" style="display:none;">' +
                        '<div id="tileBadge' + i + '" class="tile-badge"></div>' +
                        '<div id="tileLabel' + i + '" class="tile-label"></div>' +
                        '</div>';
        }
        if (tileContainer) {
            tileContainer.innerHTML = tileHtml;
        }

        for (i = 0; i < CAT_VISIBLE; i++) {
            catHtml += '<div id="catSlot' + i + '" class="cat-row" style="display:none;">' +
                       '<span id="catName' + i + '" class="cat-row-name"></span>' +
                       '<span id="catCount' + i + '" class="cat-row-count"></span>' +
                       '</div>';
        }
        if (catContainer) {
            catContainer.innerHTML = catHtml;
        }

        for (i = 0; i < CHAN_VISIBLE; i++) {
            chanHtml += '<div id="chanSlot' + i + '" class="chan-row" style="display:none;">' +
                        '<span id="chanNum' + i + '" class="chan-num"></span>' +
                        '<span id="chanName' + i + '" class="chan-name"></span>' +
                        '<span id="chanFav' + i + '" class="chan-fav" style="display:none;">&#9733;</span>' +
                        '<span id="chanDot' + i + '" class="chan-play-dot" style="display:none;"></span>' +
                        '</div>';
        }
        chanHtml += '<div id="chanEmptyMsg" class="list-empty-msg" style="display:none;"></div>';
        if (chanContainer) {
            chanContainer.innerHTML = chanHtml;
        }
    }

    function rebuildCategories() {
        var groupCounts = {};
        var groupOrder = [];
        var favCount = 0;
        var i;
        var ch;
        var grp;

        for (i = 0; i < state.channels.length; i++) {
            ch = state.channels[i];
            if (isFavorite(ch)) {
                favCount += 1;
            }
            grp = ch.group || 'Genel';
            if (!groupCounts.hasOwnProperty(grp)) {
                groupCounts[grp] = 0;
                groupOrder.push(grp);
            }
            groupCounts[grp] += 1;
        }

        var cats = [
            { id: '__FAV__', name: '\u2605 Favoriler', count: favCount },
            { id: '__ALL__', name: 'Tum Kanallar', count: state.channels.length }
        ];

        for (i = 0; i < groupOrder.length; i++) {
            grp = groupOrder[i];
            cats.push({
                id: grp,
                name: grp,
                count: groupCounts[grp]
            });
        }

        state.categories = cats;

        /* Mevcut secili kategoriyi koru veya Tum Kanallar'a don */
        var foundIdx = -1;
        for (i = 0; i < cats.length; i++) {
            if (cats[i].id === state.activeCatId) {
                foundIdx = i;
                break;
            }
        }
        if (foundIdx === -1) {
            state.activeCatId = '__ALL__';
            state.catIndex = 1;
        } else {
            state.catIndex = foundIdx;
        }
        ensureCatScroll();
    }

    function applyFilter(resetCursor) {
        var q = trimStr(state.searchQuery).toLowerCase();
        var list = [];
        var i;
        var ch;
        var catId = state.activeCatId;

        for (i = 0; i < state.channels.length; i++) {
            ch = state.channels[i];
            if (catId === '__FAV__') {
                if (!isFavorite(ch)) {
                    continue;
                }
            } else if (catId !== '__ALL__') {
                if ((ch.group || 'Genel') !== catId) {
                    continue;
                }
            }
            if (q) {
                if (ch.name.toLowerCase().indexOf(q) === -1) {
                    continue;
                }
            }
            list.push(ch);
        }

        state.filteredChannels = list;
        if (resetCursor) {
            state.chanIndex = 0;
            state.chanScroll = 0;
        } else {
            if (state.chanIndex >= list.length) {
                state.chanIndex = list.length > 0 ? list.length - 1 : 0;
            }
            ensureChanScroll();
        }

        renderHeader();
        renderCategories();
        renderChannels();
        renderInfoPanel();
    }

    function ensureCatScroll() {
        var total = state.categories.length;
        if (state.catIndex < state.catScroll) {
            state.catScroll = state.catIndex;
        } else if (state.catIndex >= state.catScroll + CAT_VISIBLE) {
            state.catScroll = state.catIndex - CAT_VISIBLE + 1;
        }
        var maxScroll = total - CAT_VISIBLE;
        if (maxScroll < 0) { maxScroll = 0; }
        if (state.catScroll > maxScroll) { state.catScroll = maxScroll; }
        if (state.catScroll < 0) { state.catScroll = 0; }
    }

    function ensureChanScroll() {
        var total = state.filteredChannels.length;
        if (state.chanIndex < state.chanScroll) {
            state.chanScroll = state.chanIndex;
        } else if (state.chanIndex >= state.chanScroll + CHAN_VISIBLE) {
            state.chanScroll = state.chanIndex - CHAN_VISIBLE + 1;
        }
        var maxScroll = total - CHAN_VISIBLE;
        if (maxScroll < 0) { maxScroll = 0; }
        if (state.chanScroll > maxScroll) { state.chanScroll = maxScroll; }
        if (state.chanScroll < 0) { state.chanScroll = 0; }
    }

    function updateScrollbar(thumbId, total, visible, scrollPos) {
        var thumb = document.getElementById(thumbId);
        if (!thumb) {
            return;
        }
        var trackH = 456;
        if (total <= visible || total === 0) {
            thumb.style.height = trackH + 'px';
            thumb.style.top = '0px';
            return;
        }
        var thumbH = Math.round((visible / total) * trackH);
        if (thumbH < 32) { thumbH = 32; }
        var maxScroll = total - visible;
        var topPos = Math.round((scrollPos / maxScroll) * (trackH - thumbH));
        thumb.style.height = thumbH + 'px';
        thumb.style.top = topPos + 'px';
    }

    function ensureTileScroll() {
        var total = state.sourceTiles.length;
        if (state.sourceBarIndex < state.sourceBarScroll) {
            state.sourceBarScroll = state.sourceBarIndex;
        } else if (state.sourceBarIndex >= state.sourceBarScroll + TILE_VISIBLE) {
            state.sourceBarScroll = state.sourceBarIndex - TILE_VISIBLE + 1;
        }
        var maxScroll = total - TILE_VISIBLE;
        if (maxScroll < 0) { maxScroll = 0; }
        if (state.sourceBarScroll > maxScroll) { state.sourceBarScroll = maxScroll; }
        if (state.sourceBarScroll < 0) { state.sourceBarScroll = 0; }
    }

    function rebuildSourceTiles() {
        var pre = window.ORSAY_IPTV_CONFIG || {};
        var demoCount = (pre.demoChannels && pre.demoChannels.length) ? pre.demoChannels.length : 0;
        var tiles = [
            {
                id: 'builtin_tr',
                kind: 'demo',
                badge: 'TR',
                label: 'TR TV (' + demoCount + ')',
                url: ''
            }
        ];

        var i;
        var e;
        var seenLabels = {};
        var lKey;
        for (i = 0; i < state.crcEntries.length; i++) {
            e = state.crcEntries[i];
            lKey = trimStr(e.label).toLowerCase();
            if (lKey) { seenLabels[lKey] = true; }
            tiles.push({
                id: e.id,
                kind: 'crclist',
                badge: e.badge || 'M3U',
                label: e.label,
                url: e.url,
                content: e.content || ''
            });
        }

        for (i = 0; i < state.customBoxes.length; i++) {
            e = state.customBoxes[i];
            if (!e || !e.label) { continue; }
            lKey = trimStr(e.label).toLowerCase();
            if (seenLabels[lKey]) { continue; }
            seenLabels[lKey] = true;
            tiles.push({
                id: e.id || ('cbox_' + (i + 1)),
                kind: 'crclist',
                badge: e.badge || 'USB',
                label: e.label,
                url: e.localUsbPath || e.url || '',
                content: e.content || ''
            });
        }

        tiles.push({
            id: 'util_settings',
            kind: 'settings',
            badge: 'AYAR',
            label: 'M3U / Xtream',
            url: ''
        });
        tiles.push({
            id: 'util_manual',
            kind: 'manual',
            badge: 'EKLE',
            label: '+ Manuel Kanal',
            url: ''
        });

        state.sourceTiles = tiles;
        if (state.sourceBarIndex >= tiles.length) {
            state.sourceBarIndex = tiles.length > 0 ? tiles.length - 1 : 0;
        }
        if (state.homeIndex >= tiles.length) {
            state.homeIndex = tiles.length > 0 ? tiles.length - 1 : 0;
        }
        ensureTileScroll();
        ensureHomeScroll();
        renderSourceBar();
        renderHomeGrid();
    }

    function ensureHomeScroll() {
        var totalRows = Math.ceil(state.sourceTiles.length / HOME_COLS);
        var curRow = Math.floor(state.homeIndex / HOME_COLS);
        if (curRow < state.homeRowScroll) {
            state.homeRowScroll = curRow;
        } else if (curRow >= state.homeRowScroll + HOME_ROWS) {
            state.homeRowScroll = curRow - HOME_ROWS + 1;
        }
        var maxRowScroll = totalRows - HOME_ROWS;
        if (maxRowScroll < 0) { maxRowScroll = 0; }
        if (state.homeRowScroll > maxRowScroll) { state.homeRowScroll = maxRowScroll; }
        if (state.homeRowScroll < 0) { state.homeRowScroll = 0; }
    }

    function getTileSubtitle(tile) {
        if (!tile) { return ''; }
        if (tile.kind === 'demo') { return 'Dahili http:// Liste'; }
        if (tile.kind === 'crclist') {
            return (tile.badge === 'USB') ? 'USB / Yerel M3U' : 'Ag M3U Listesi';
        }
        if (tile.kind === 'settings') { return 'Kendi M3U / Xtream'; }
        if (tile.kind === 'manual') { return 'Tek Tek Kanal Ekle'; }
        return '';
    }

    function renderHomeGrid() {
        var total = state.sourceTiles.length;
        var countEl = document.getElementById('homeCountBadge');
        if (countEl) {
            countEl.innerHTML = total + ' Kutucuk';
        }

        var startIdx = state.homeRowScroll * HOME_COLS;
        var i;
        var idx;
        var el;
        var tile;
        var cls;

        for (i = 0; i < HOME_VISIBLE; i++) {
            idx = startIdx + i;
            el = document.getElementById('homeTile' + i);
            if (!el) { continue; }
            if (idx >= total) {
                el.style.display = 'none';
                continue;
            }
            tile = state.sourceTiles[idx];
            el.style.display = 'inline-block';
            document.getElementById('homeBadge' + i).innerHTML = escapeHtml(tile.badge);
            document.getElementById('homeTitle' + i).innerHTML = escapeHtml(tile.label);
            document.getElementById('homeSub' + i).innerHTML = escapeHtml(getTileSubtitle(tile));

            cls = 'home-tile';
            if (i % HOME_COLS === HOME_COLS - 1) { cls += ' is-row-end'; }
            if (isTileActive(tile)) { cls += ' is-active'; }
            if (idx === state.homeIndex) { cls += ' is-focused'; }
            el.className = cls;
        }
    }

    function openHomeGrid() {
        if (state.fullscreen) {
            exitFullscreen();
        }
        window.OrsayIPTV.Player.stop();
        state.playingChannel = null;
        state.playerState = 'idle';
        state.playerMessage = 'Bir kanal secip OK tusuna basin';
        state.screen = 'home';

        var homeEl = document.getElementById('homeGridScreen');
        var mainEl = document.getElementById('mainUi');
        if (mainEl) { mainEl.style.display = 'none'; }
        if (homeEl) { homeEl.style.display = 'block'; }
        renderHomeGrid();
        window.OrsayIPTV.Platform.focusAnchor();
    }

    function openPlayerScreen() {
        state.screen = 'player';
        var homeEl = document.getElementById('homeGridScreen');
        var mainEl = document.getElementById('mainUi');
        if (homeEl) { homeEl.style.display = 'none'; }
        if (mainEl) { mainEl.style.display = 'block'; }
    }

    function isTileActive(tile) {
        if (!tile) { return false; }
        var m = state.settings.mode;
        if (m === 'demo' && tile.kind === 'demo') { return true; }
        if (m === 'crclist' && tile.kind === 'crclist' && tile.id === state.activeTileId) { return true; }
        if ((m === 'm3u' || m === 'xtream') && tile.kind === 'settings') { return true; }
        return false;
    }

    function renderSourceBar() {
        var total = state.sourceTiles.length;
        var i;
        var idx;
        var el;
        var tile;
        var cls;

        for (i = 0; i < TILE_VISIBLE; i++) {
            idx = state.sourceBarScroll + i;
            el = document.getElementById('srcTile' + i);
            if (!el) { continue; }
            if (idx >= total) {
                el.style.display = 'none';
                continue;
            }
            tile = state.sourceTiles[idx];
            el.style.display = 'inline-block';
            document.getElementById('tileBadge' + i).innerHTML = escapeHtml(tile.badge);
            document.getElementById('tileLabel' + i).innerHTML = escapeHtml(tile.label);

            cls = 'src-tile';
            if (i === TILE_VISIBLE - 1 || idx === total - 1) { cls += ' is-last-visible'; }
            if (isTileActive(tile)) { cls += ' is-active'; }
            if (state.focusArea === 'sourcebar' && idx === state.sourceBarIndex) { cls += ' is-focused'; }
            el.className = cls;
        }

        var leftArr = document.getElementById('tileArrowLeft');
        var rightArr = document.getElementById('tileArrowRight');
        if (leftArr) { leftArr.style.display = (state.sourceBarScroll > 0) ? 'block' : 'none'; }
        if (rightArr) { rightArr.style.display = (state.sourceBarScroll + TILE_VISIBLE < total) ? 'block' : 'none'; }
    }

    function renderHeader() {
        var srcBadge = document.getElementById('sourceBadge');
        var statsEl = document.getElementById('headerStats');
        if (srcBadge) {
            var lbl = 'UCRETSIZ';
            if (state.settings.mode === 'crclist') { lbl = state.settings.activeTileLabel || 'CRCLIST'; }
            else if (state.settings.mode === 'm3u') { lbl = 'M3U'; }
            else if (state.settings.mode === 'xtream') { lbl = 'XTREAM'; }
            srcBadge.innerHTML = escapeHtml(lbl);
        }
        if (statsEl) {
            statsEl.innerHTML = state.channels.length + ' Kanal';
        }
        renderSourceBar();
    }

    function renderCategories() {
        var countBadge = document.getElementById('catCountBadge');
        if (countBadge) {
            countBadge.innerHTML = String(state.categories.length);
        }

        var i;
        var idx;
        var slot;
        var cat;
        var cls;
        for (i = 0; i < CAT_VISIBLE; i++) {
            idx = state.catScroll + i;
            slot = document.getElementById('catSlot' + i);
            if (!slot) { continue; }
            if (idx >= state.categories.length) {
                slot.style.display = 'none';
                continue;
            }
            cat = state.categories[idx];
            slot.style.display = 'block';
            document.getElementById('catName' + i).innerHTML = escapeHtml(cat.name);
            document.getElementById('catCount' + i).innerHTML = String(cat.count);

            cls = 'cat-row';
            if (cat.id === state.activeCatId) {
                cls += ' is-selected';
            }
            if (state.focusArea === 'categories' && idx === state.catIndex) {
                cls += ' is-focused';
            }
            slot.className = cls;
        }

        updateScrollbar('catScrollThumb', state.categories.length, CAT_VISIBLE, state.catScroll);
    }

    function renderChannels() {
        var titleEl = document.getElementById('chanPanelTitle');
        var pillEl = document.getElementById('searchPill');
        var emptyEl = document.getElementById('chanEmptyMsg');

        if (titleEl) {
            var activeCatName = 'KANALLAR';
            var k;
            for (k = 0; k < state.categories.length; k++) {
                if (state.categories[k].id === state.activeCatId) {
                    activeCatName = state.categories[k].name;
                    break;
                }
            }
            titleEl.innerHTML = escapeHtml(activeCatName + ' (' + state.filteredChannels.length + ')');
        }

        if (pillEl) {
            if (state.searchQuery) {
                pillEl.innerHTML = 'Ara: ' + escapeHtml(state.searchQuery);
                pillEl.style.display = 'block';
            } else {
                pillEl.style.display = 'none';
            }
        }

        var total = state.filteredChannels.length;
        var i;
        var idx;
        var slot;
        var ch;
        var cls;
        var isPlaying;

        for (i = 0; i < CHAN_VISIBLE; i++) {
            idx = state.chanScroll + i;
            slot = document.getElementById('chanSlot' + i);
            if (!slot) { continue; }
            if (idx >= total) {
                slot.style.display = 'none';
                continue;
            }
            ch = state.filteredChannels[idx];
            slot.style.display = 'block';
            document.getElementById('chanNum' + i).innerHTML = padNum(idx + 1, 3);
            document.getElementById('chanName' + i).innerHTML = escapeHtml(ch.name);
            document.getElementById('chanFav' + i).style.display = isFavorite(ch) ? 'block' : 'none';

            isPlaying = (state.playingChannel && state.playingChannel.id === ch.id && state.playingChannel.url === ch.url);
            document.getElementById('chanDot' + i).style.display = isPlaying ? 'block' : 'none';

            cls = 'chan-row';
            if (isPlaying) {
                cls += ' is-playing';
            }
            if (state.focusArea === 'channels' && idx === state.chanIndex) {
                cls += ' is-focused';
            }
            slot.className = cls;
        }

        if (emptyEl) {
            if (total === 0) {
                emptyEl.style.display = 'block';
                if (state.searchQuery) {
                    emptyEl.innerHTML = 'Arama ile eslesen kanal bulunamadi.<br/>Temizlemek icin RETURN tusuna basin.';
                } else if (state.activeCatId === '__FAV__') {
                    emptyEl.innerHTML = 'Henuz favori kanal eklemediniz.<br/>Bir kanalin uzerinde SARI tusa basin.';
                } else {
                    emptyEl.innerHTML = 'Listede kanal yok.<br/>Kaynak secmek icin MAVI tusa basin.';
                }
            } else {
                emptyEl.style.display = 'none';
            }
        }

        updateScrollbar('chanScrollThumb', total, CHAN_VISIBLE, state.chanScroll);
    }

    function renderInfoPanel() {
        var ch = state.filteredChannels[state.chanIndex] || state.playingChannel;
        var numEl = document.getElementById('infoChNum');
        var favEl = document.getElementById('infoChFav');
        var aspEl = document.getElementById('infoAspect');
        var nameEl = document.getElementById('infoChName');
        var grpEl = document.getElementById('infoChGroup');
        var metaEl = document.getElementById('infoStreamMeta');

        if (aspEl) {
            aspEl.innerHTML = window.OrsayIPTV.Player.getAspect();
        }

        if (!ch) {
            if (numEl) { numEl.innerHTML = '---'; }
            if (favEl) { favEl.style.display = 'none'; }
            if (nameEl) { nameEl.innerHTML = 'Kanal secilmedi'; }
            if (grpEl) { grpEl.innerHTML = 'Kategori: -'; }
            if (metaEl) { metaEl.innerHTML = 'Yayin durumu: ' + escapeHtml(state.playerMessage); }
            return;
        }

        var numStr = (state.filteredChannels[state.chanIndex] === ch) ? padNum(state.chanIndex + 1, 3) : 'CANLI';
        if (numEl) { numEl.innerHTML = numStr; }
        if (favEl) { favEl.style.display = isFavorite(ch) ? 'inline-block' : 'none'; }
        if (nameEl) { nameEl.innerHTML = escapeHtml(ch.name); }
        if (grpEl) { grpEl.innerHTML = 'Kategori: ' + escapeHtml(ch.group || 'Genel'); }

        var streamType = (ch.url && ch.url.toLowerCase().indexOf('.m3u8') !== -1) ? 'HLS (.m3u8)' : 'HTTP Stream';
        if (ch.isCustom) {
            streamType = '[MANUEL] ' + streamType;
        }
        if (metaEl) {
            metaEl.innerHTML = streamType + '  |  Durum: ' + escapeHtml(state.playerMessage);
        }
    }

    function renderPlayerOverlays() {
        var prevOverlay = document.getElementById('previewOverlay');
        var prevBadge = document.getElementById('previewStatusBadge');
        var prevMsg = document.getElementById('previewMessage');
        var prevSub = document.getElementById('previewSubMessage');

        var fsOverlay = document.getElementById('fsOverlay');
        var fsTitle = document.getElementById('fsOverlayTitle');
        var fsSub = document.getElementById('fsOverlaySub');

        var st = state.playerState;

        if (st === 'playing') {
            if (prevOverlay) { prevOverlay.style.display = 'none'; }
            if (fsOverlay) { fsOverlay.style.display = 'none'; }
        } else {
            if (prevOverlay) { prevOverlay.style.display = 'block'; }
            if (prevBadge) {
                if (st === 'error') {
                    prevBadge.className = 'preview-badge is-error';
                    prevBadge.innerHTML = 'HATA';
                } else if (st === 'buffering') {
                    prevBadge.className = 'preview-badge';
                    prevBadge.innerHTML = 'YUKLENIYOR';
                } else {
                    prevBadge.className = 'preview-badge';
                    prevBadge.innerHTML = 'HAZIR';
                }
            }
            if (prevMsg) {
                prevMsg.innerHTML = escapeHtml(state.playingChannel ? state.playingChannel.name : 'Orsay Canli IPTV');
            }
            if (prevSub) {
                prevSub.innerHTML = escapeHtml(state.playerMessage);
            }

            if (state.fullscreen && fsOverlay) {
                fsOverlay.style.display = 'block';
                if (fsTitle) {
                    fsTitle.innerHTML = escapeHtml(state.playingChannel ? state.playingChannel.name : 'Yayin');
                }
                if (fsSub) {
                    fsSub.innerHTML = escapeHtml(state.playerMessage);
                }
            } else if (fsOverlay) {
                fsOverlay.style.display = 'none';
            }
        }

        /* Tam ekran OSD bilgilerini de guncelle */
        updateFsOsdContent();
    }

    function updateFsOsdContent() {
        var ch = state.playingChannel;
        if (!ch) {
            return;
        }
        var idxInList = -1;
        var i;
        for (i = 0; i < state.filteredChannels.length; i++) {
            if (state.filteredChannels[i].id === ch.id && state.filteredChannels[i].url === ch.url) {
                idxInList = i;
                break;
            }
        }
        document.getElementById('fsChNum').innerHTML = idxInList !== -1 ? padNum(idxInList + 1, 3) : '---';
        document.getElementById('fsChName').innerHTML = escapeHtml(ch.name);
        document.getElementById('fsChGroup').innerHTML = escapeHtml(ch.group || 'Genel');
        document.getElementById('fsFavBadge').style.display = isFavorite(ch) ? 'inline-block' : 'none';
        document.getElementById('fsPlayState').innerHTML = escapeHtml(state.playerMessage);
        document.getElementById('fsAspectBadge').innerHTML = window.OrsayIPTV.Player.getAspect();
    }

    function showFsOsd(autoHideMs) {
        var el = document.getElementById('fsOsd');
        if (!el || !state.fullscreen) {
            return;
        }
        updateFsOsdContent();
        el.style.display = 'block';
        state.osdVisible = true;
        if (osdTimer) {
            clearTimeout(osdTimer);
            osdTimer = null;
        }
        if (autoHideMs !== 0) {
            osdTimer = setTimeout(function () {
                hideFsOsd();
            }, autoHideMs || 5000);
        }
    }

    function hideFsOsd() {
        var el = document.getElementById('fsOsd');
        if (el) {
            el.style.display = 'none';
        }
        state.osdVisible = false;
        if (osdTimer) {
            clearTimeout(osdTimer);
            osdTimer = null;
        }
    }

    function enterFullscreen() {
        if (!state.playingChannel) {
            return;
        }
        state.fullscreen = true;
        document.getElementById('mainUi').style.display = 'none';
        window.OrsayIPTV.Player.setFullscreen(true);
        renderPlayerOverlays();
        showFsOsd(5000);
    }

    function exitFullscreen() {
        state.fullscreen = false;
        hideFsOsd();
        var fsOv = document.getElementById('fsOverlay');
        if (fsOv) { fsOv.style.display = 'none'; }
        document.getElementById('mainUi').style.display = 'block';
        window.OrsayIPTV.Player.setFullscreen(false);
        renderChannels();
        renderInfoPanel();
        renderPlayerOverlays();
    }

    function playChannel(ch) {
        if (!ch || !ch.url) {
            return;
        }
        state.playingChannel = ch;
        state.playerState = 'buffering';
        state.playerMessage = 'Baglaniyor...';
        renderChannels();
        renderInfoPanel();
        renderPlayerOverlays();
        window.OrsayIPTV.Player.play(ch.url);
        if (state.fullscreen) {
            showFsOsd(5000);
        }
    }

    function onPlayerStatus(st, msg) {
        state.playerState = st;
        state.playerMessage = msg || '';
        renderInfoPanel();
        renderPlayerOverlays();
    }

    function toggleFavoriteOnChannel(ch) {
        if (!ch) {
            return;
        }
        var key = getFavKey(ch);
        if (state.favorites[key]) {
            delete state.favorites[key];
            showToast('Favorilerden cikarildi: ' + ch.name, 2000);
        } else {
            state.favorites[key] = true;
            showToast('Favorilere eklendi: ' + ch.name, 2000);
        }
        persistState();
        rebuildCategories();
        if (state.activeCatId === '__FAV__') {
            applyFilter(false);
        } else {
            renderCategories();
            renderChannels();
            renderInfoPanel();
        }
        if (state.fullscreen) {
            updateFsOsdContent();
        }
    }

    function loadActiveSource() {
        var s = state.settings;
        var pre = window.ORSAY_IPTV_CONFIG || {};

        if (s.mode === 'demo') {
            var demos = pre.demoChannels || [];
            state.channels = mergeCustomChannels(demos);
            state.searchQuery = '';
            rebuildCategories();
            applyFilter(true);
            showToast('Ucretsiz TR kanallari yuklendi (' + state.channels.length + ' kanal)', 2500);
            return;
        }

        if (s.mode === 'crclist') {
            var targetUrl = s.activeTileUrl;
            var targetLabel = s.activeTileLabel || 'M3U Liste';
            var inlineTxt = s.activeTileContent || '';
            if (!trimStr(targetUrl) && !trimStr(inlineTxt)) {
                s.mode = 'demo';
                state.activeTileId = 'builtin_tr';
            } else if (!trimStr(targetUrl) && trimStr(inlineTxt)) {
                showToast(targetLabel + ' yukleniyor...', 8000);
                window.OrsayIPTV.M3U.parseAsync(
                    inlineTxt,
                    function (prog) { showToast(prog, 8000); },
                    function (list) {
                        state.channels = mergeCustomChannels(list);
                        state.searchQuery = '';
                        rebuildCategories();
                        applyFilter(true);
                        showToast(targetLabel + ': ' + state.channels.length + ' kanal', 3000);
                    }
                );
                return;
            } else {
                showToast(targetLabel + ' yukleniyor...', 15000);
                window.OrsayIPTV.M3U.fetchAndParse(
                    targetUrl,
                    function (prog) {
                        showToast(prog, 15000);
                    },
                    function (list) {
                        state.channels = mergeCustomChannels(list);
                        state.searchQuery = '';
                        rebuildCategories();
                        applyFilter(true);
                        showToast(targetLabel + ': ' + state.channels.length + ' kanal', 3000);
                    },
                    function (errMsg) {
                        if (trimStr(inlineTxt)) {
                            window.OrsayIPTV.M3U.parseAsync(inlineTxt, function () {}, function (list2) {
                                state.channels = mergeCustomChannels(list2);
                                state.searchQuery = '';
                                rebuildCategories();
                                applyFilter(true);
                                showToast(targetLabel + ': ' + state.channels.length + ' kanal (Kayitli)', 3000);
                            });
                            return;
                        }
                        state.channels = mergeCustomChannels([]);
                        rebuildCategories();
                        applyFilter(true);
                        showToast('Hata (' + targetLabel + '): ' + errMsg, 5000);
                    }
                );
                return;
            }
        }

        if (s.mode === 'm3u') {
            if (!trimStr(s.m3uUrl)) {
                state.channels = mergeCustomChannels([]);
                rebuildCategories();
                applyFilter(true);
                showToast('M3U adresi bos. MAVI tus ile ayarlayin.', 3500);
                return;
            }
            showToast('M3U listesi yukleniyor...', 15000);
            window.OrsayIPTV.M3U.fetchAndParse(
                s.m3uUrl,
                function (prog) {
                    showToast(prog, 15000);
                },
                function (list) {
                    state.channels = mergeCustomChannels(list);
                    state.searchQuery = '';
                    rebuildCategories();
                    applyFilter(true);
                    showToast('M3U yuklendi: ' + state.channels.length + ' canli kanal', 3000);
                },
                function (errMsg) {
                    state.channels = mergeCustomChannels([]);
                    rebuildCategories();
                    applyFilter(true);
                    showToast('Hata: ' + errMsg, 5000);
                }
            );
            return;
        }

        if (s.mode === 'xtream') {
            showToast('Xtream Codes baglaniyor...', 15000);
            window.OrsayIPTV.Xtream.loadLive(
                {
                    host: s.xtHost,
                    username: s.xtUser,
                    password: s.xtPass,
                    format: s.xtFormat
                },
                function (prog) {
                    showToast(prog, 15000);
                },
                function (list) {
                    state.channels = mergeCustomChannels(list);
                    state.searchQuery = '';
                    rebuildCategories();
                    applyFilter(true);
                    showToast('Xtream yuklendi: ' + state.channels.length + ' canli kanal', 3000);
                },
                function (errMsg) {
                    state.channels = mergeCustomChannels([]);
                    rebuildCategories();
                    applyFilter(true);
                    showToast('Hata: ' + errMsg, 5000);
                }
            );
        }
    }

    /* ---------------- NUMARA ILE KANAL GECISI ---------------- */
    function handleNumberKey(digitStr) {
        if (state.filteredChannels.length === 0) {
            return;
        }
        if (state.numBuffer.length >= 4) {
            state.numBuffer = '';
        }
        state.numBuffer += digitStr;

        var badge = document.getElementById('numInputBadge');
        if (badge) {
            badge.innerHTML = escapeHtml(state.numBuffer);
            badge.style.display = 'block';
        }

        if (numTimer) {
            clearTimeout(numTimer);
        }
        numTimer = setTimeout(function () {
            commitNumberJump();
        }, 1600);
    }

    function commitNumberJump() {
        var badge = document.getElementById('numInputBadge');
        if (badge) {
            badge.style.display = 'none';
        }
        var num = parseInt(state.numBuffer, 10);
        state.numBuffer = '';
        if (isNaN(num) || num < 1 || num > state.filteredChannels.length) {
            showToast('Kanal numarasi bulunamadi (' + num + ')', 2000);
            return;
        }
        state.chanIndex = num - 1;
        ensureChanScroll();
        if (state.fullscreen) {
            playChannel(state.filteredChannels[state.chanIndex]);
        } else {
            state.focusArea = 'channels';
            renderCategories();
            renderChannels();
            playChannel(state.filteredChannels[state.chanIndex]);
        }
    }

    /* ---------------- AYARLAR MODALI ---------------- */
    var SETTINGS_TABS = ['m3u', 'xtream', 'demo', 'manual'];

    function nextQualityMode(q) {
        if (q === 'balanced') { return 'low'; }
        if (q === 'low') { return 'auto'; }
        return 'balanced';
    }

    function qualityLabel(q) {
        if (q === 'low') { return 'Dusuk Ag (480p - En Az Donma)'; }
        if (q === 'auto') { return 'Orijinal (Bit Hizi Sinirsiz)'; }
        return 'Dengeli 720p (Onerilen)';
    }

    function openOskField(title, initialValue, onSave) {
        window.OrsayIPTV.OSK.open({
            title: title,
            value: initialValue,
            onConfirm: function (val) {
                onSave(trimStr(val));
                renderSettingsModal();
                window.OrsayIPTV.Platform.focusAnchor();
            },
            onCancel: function () {
                window.OrsayIPTV.Platform.focusAnchor();
            }
        });
    }

    function openSettingsModal(initialTab) {
        var curMode = (state.settings.mode === 'crclist') ? 'demo' : state.settings.mode;
        var targetTab = initialTab || curMode;
        state.modal = 'settings';
        state.settingsEdit = {
            tab: targetTab,
            mode: curMode,
            qualityMode: state.settings.qualityMode || 'balanced',
            remoteUrl: state.settings.remoteUrl || '',
            m3uUrl: state.settings.m3uUrl,
            xtHost: state.settings.xtHost,
            xtUser: state.settings.xtUser,
            xtPass: state.settings.xtPass,
            xtFormat: state.settings.xtFormat
        };
        state.settingsFocusRow = 0;
        var tabIdx = 2;
        if (targetTab === 'm3u') { tabIdx = 0; }
        else if (targetTab === 'xtream') { tabIdx = 1; }
        else if (targetTab === 'manual') { tabIdx = 3; }
        state.settingsTabCol = tabIdx;
        state.settingsBtnCol = (targetTab === 'manual') ? 1 : 0;
        renderSettingsModal();
        document.getElementById('settingsModal').style.display = 'block';
    }

    function activateSourceTile(idx) {
        var tile = state.sourceTiles[idx];
        if (!tile) {
            return;
        }
        state.sourceBarIndex = idx;
        state.homeIndex = idx;
        ensureTileScroll();
        ensureHomeScroll();

        if (tile.kind === 'demo') {
            state.settings.mode = 'demo';
            state.settings.activeTileId = tile.id;
            state.activeTileId = tile.id;
            persistState();
            state.focusArea = 'channels';
            openPlayerScreen();
            renderSourceBar();
            loadActiveSource();
        } else if (tile.kind === 'crclist') {
            state.settings.mode = 'crclist';
            state.settings.activeTileId = tile.id;
            state.settings.activeTileUrl = tile.url;
            state.settings.activeTileLabel = tile.label;
            state.settings.activeTileContent = tile.content || '';
            state.activeTileId = tile.id;
            persistState();
            state.focusArea = 'channels';
            openPlayerScreen();
            renderSourceBar();
            loadActiveSource();
        } else if (tile.kind === 'settings') {
            var tabToOpen = (state.settings.mode === 'xtream') ? 'xtream' : 'm3u';
            openSettingsModal(tabToOpen);
        } else if (tile.kind === 'manual') {
            openSettingsModal('manual');
        }
    }

    function onSourceTileClick(slotIdx) {
        activateSourceTile(state.sourceBarScroll + slotIdx);
        window.OrsayIPTV.Platform.focusAnchor();
    }

    function onHomeTileClick(slotIdx) {
        activateSourceTile((state.homeRowScroll * HOME_COLS) + slotIdx);
        window.OrsayIPTV.Platform.focusAnchor();
    }

    function fetchRemoteListsAndMerge() {
        var rUrl = trimStr(state.settings.remoteUrl);
        if (!rUrl) {
            return;
        }
        while (rUrl.length > 1 && rUrl.charAt(rUrl.length - 1) === '/') {
            rUrl = rUrl.substring(0, rUrl.length - 1);
        }
        var xhr = new XMLHttpRequest();
        var done = false;
        var t = setTimeout(function () {
            if (!done) { done = true; try { xhr.abort(); } catch (e) {} }
        }, 4000);
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) { return; }
            done = true;
            clearTimeout(t);
            if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
                try {
                    var res = JSON.parse(xhr.responseText);
                    if (res && res.ok && res.lists && res.lists.length && window.OrsayIPTV.CrcList) {
                        var merged = window.OrsayIPTV.CrcList.mergeEntryLists(res.lists, state.crcEntries, []);
                        state.crcEntries = merged;
                        rebuildSourceTiles();
                    }
                } catch (e2) {}
            }
        };
        try {
            xhr.open('GET', rUrl + '/api/lists?_t=' + (new Date().getTime()), true);
            xhr.send(null);
        } catch (err) {
            done = true;
            clearTimeout(t);
        }
    }

    function upsertCustomBox(opts) {
        if (!opts || !opts.label) {
            return -1;
        }
        var label = trimStr(opts.label);
        var usbPath = '';
        if (opts.content && window.OrsayIPTV.Platform && typeof window.OrsayIPTV.Platform.writeUsbM3u === 'function') {
            usbPath = window.OrsayIPTV.Platform.writeUsbM3u(opts.filename || label, opts.content);
        }
        var existingIdx = -1;
        var i;
        var lLower = label.toLowerCase();
        for (i = 0; i < state.customBoxes.length; i++) {
            if (trimStr(state.customBoxes[i].label).toLowerCase() === lLower) {
                existingIdx = i;
                break;
            }
        }
        var boxObj = {
            id: 'cbox_' + (new Date().getTime()),
            label: label,
            badge: usbPath ? 'USB' : (opts.badge || 'TEL'),
            url: opts.url || '',
            localUsbPath: usbPath,
            content: (opts.content && opts.content.length <= 262144) ? opts.content : ''
        };
        if (existingIdx !== -1) {
            boxObj.id = state.customBoxes[existingIdx].id;
            state.customBoxes[existingIdx] = boxObj;
        } else {
            state.customBoxes.unshift(boxObj);
        }
        persistState();
        rebuildSourceTiles();

        for (i = 0; i < state.sourceTiles.length; i++) {
            if (trimStr(state.sourceTiles[i].label).toLowerCase() === lLower) {
                return i;
            }
        }
        return -1;
    }

    function loadCrcList(notifyUser) {
        var pre = window.ORSAY_IPTV_CONFIG || {};
        if (!window.OrsayIPTV.CrcList) {
            rebuildSourceTiles();
            return;
        }
        window.OrsayIPTV.CrcList.load(
            pre.crclistUrl || '',
            pre.localCrclistUrl || 'lists/crclist.txt',
            function (entries, sourceType) {
                state.crcEntries = entries || [];
                rebuildSourceTiles();
                fetchRemoteListsAndMerge();
                if (notifyUser && entries.length > 0) {
                    showToast(entries.length + ' hazir liste butonu yuklendi (' + sourceType + ')', 2500);
                }
            }
        );
    }

    function closeSettingsModal() {
        state.modal = 'none';
        state.settingsEdit = null;
        document.getElementById('settingsModal').style.display = 'none';
        window.OrsayIPTV.Platform.focusAnchor();
    }

    function getSettingsMaxRow() {
        var t = state.settingsEdit.tab;
        if (t === 'm3u') { return 3; }     /* 0: Tabs, 1: m3uUrl, 2: quality, 3: Actions */
        if (t === 'xtream') { return 5; }  /* 0: Tabs, 1: host, 2: user, 3: pass, 4: format, 5: Actions */
        if (t === 'manual') { return 4; }  /* 0: Tabs, 1: name, 2: group, 3: url, 4: Actions */
        return 3;                          /* 0: Tabs, 1: quality, 2: remoteUrl, 3: Actions */
    }

    function selectSettingsTab(tabIdx) {
        var tabName = SETTINGS_TABS[tabIdx];
        state.settingsTabCol = tabIdx;
        state.settingsEdit.tab = tabName;
        if (tabName !== 'manual') {
            state.settingsEdit.mode = tabName;
            state.settingsBtnCol = 0;
        } else {
            state.settingsBtnCol = 1; /* Kanali Ekle varsayilan odak */
        }
        renderSettingsModal();
    }

    function renderSettingsModal() {
        var ed = state.settingsEdit;
        if (!ed) { return; }
        var row = state.settingsFocusRow;
        var maxRow = getSettingsMaxRow();
        var t = ed.tab;

        var tabs = [
            { id: 'tabModeM3u', key: 'm3u' },
            { id: 'tabModeXtream', key: 'xtream' },
            { id: 'tabModeDemo', key: 'demo' },
            { id: 'tabModeManual', key: 'manual' }
        ];
        var i;
        var cls;
        for (i = 0; i < tabs.length; i++) {
            cls = 'mode-tab';
            if (t === tabs[i].key) { cls += ' is-active'; }
            if (row === 0 && state.settingsTabCol === i) { cls += ' is-focused'; }
            document.getElementById(tabs[i].id).className = cls;
        }

        document.getElementById('m3uFields').style.display = (t === 'm3u') ? 'block' : 'none';
        document.getElementById('xtreamFields').style.display = (t === 'xtream') ? 'block' : 'none';
        document.getElementById('demoFields').style.display = (t === 'demo') ? 'block' : 'none';
        document.getElementById('manualFields').style.display = (t === 'manual') ? 'block' : 'none';

        if (t === 'm3u') {
            document.getElementById('fieldM3uUrl').className = 'settings-field' + (row === 1 ? ' is-focused' : '');
            document.getElementById('valM3uUrl').innerHTML = ed.m3uUrl ? escapeHtml(ed.m3uUrl) : '(Girmek icin OK tusuna basin)';
            document.getElementById('fieldM3uQuality').className = 'settings-field' + (row === 2 ? ' is-focused' : '');
            document.getElementById('valM3uQuality').innerHTML = qualityLabel(ed.qualityMode);
        } else if (t === 'xtream') {
            document.getElementById('fieldXtHost').className = 'settings-field' + (row === 1 ? ' is-focused' : '');
            document.getElementById('fieldXtUser').className = 'settings-field' + (row === 2 ? ' is-focused' : '');
            document.getElementById('fieldXtPass').className = 'settings-field' + (row === 3 ? ' is-focused' : '');
            document.getElementById('fieldXtFormat').className = 'settings-field' + (row === 4 ? ' is-focused' : '');

            document.getElementById('valXtHost').innerHTML = ed.xtHost ? escapeHtml(ed.xtHost) : '(Ornek: http://sunucu:8080)';
            document.getElementById('valXtUser').innerHTML = ed.xtUser ? escapeHtml(ed.xtUser) : '(Kullanici adi girin)';
            document.getElementById('valXtPass').innerHTML = ed.xtPass ? escapeHtml(ed.xtPass.replace(/./g, '*')) : '(Sifre girin)';
            document.getElementById('valXtFormat').innerHTML = (ed.xtFormat === 'ts') ? 'MPEG-TS (.ts)' : 'HLS (.m3u8) - Onerilen';
        } else if (t === 'demo') {
            document.getElementById('fieldDemoQuality').className = 'settings-field' + (row === 1 ? ' is-focused' : '');
            document.getElementById('valDemoQuality').innerHTML = qualityLabel(ed.qualityMode);
            document.getElementById('fieldDemoRemote').className = 'settings-field' + (row === 2 ? ' is-focused' : '');
            document.getElementById('valDemoRemote').innerHTML = ed.remoteUrl ? escapeHtml(ed.remoteUrl) : '(Kapali - Ornek: http://192.168.1.35:8787)';
        } else if (t === 'manual') {
            var md = state.manualDraft;
            document.getElementById('fieldManName').className = 'settings-field' + (row === 1 ? ' is-focused' : '');
            document.getElementById('fieldManGroup').className = 'settings-field' + (row === 2 ? ' is-focused' : '');
            document.getElementById('fieldManUrl').className = 'settings-field' + (row === 3 ? ' is-focused' : '');
            document.getElementById('valManName').innerHTML = md.name ? escapeHtml(md.name) : '(Kanal adini girmek icin OK tusuna basin)';
            document.getElementById('valManGroup').innerHTML = md.group ? escapeHtml(md.group) : 'Manuel Kanallar';
            document.getElementById('valManUrl').innerHTML = md.url ? escapeHtml(md.url) : 'http://';
            document.getElementById('manualCountHint').innerHTML = 'Ekli manuel kanal: <strong>' + state.customChannels.length + '</strong> (Tum listelerde kalici olarak saklanir.)';
        }

        var extraBtn = document.getElementById('btnSettingsExtra');
        var saveBtn = document.getElementById('btnSettingsSave');
        var cancelBtn = document.getElementById('btnSettingsCancel');

        if (t === 'manual') {
            extraBtn.style.display = 'inline-block';
            saveBtn.innerHTML = 'Kanali Ekle';
            cancelBtn.innerHTML = 'Kapat (Return)';
            extraBtn.className = 'action-btn action-danger' + ((row === maxRow && state.settingsBtnCol === 0) ? ' is-focused' : '');
            saveBtn.className = 'action-btn action-primary' + ((row === maxRow && state.settingsBtnCol === 1) ? ' is-focused' : '');
            cancelBtn.className = 'action-btn action-secondary' + ((row === maxRow && state.settingsBtnCol === 2) ? ' is-focused' : '');
        } else {
            extraBtn.style.display = 'none';
            saveBtn.innerHTML = 'Kaydet ve Listeyi Yukle';
            cancelBtn.innerHTML = 'Iptal (Return)';
            saveBtn.className = 'action-btn action-primary' + ((row === maxRow && state.settingsBtnCol === 0) ? ' is-focused' : '');
            cancelBtn.className = 'action-btn action-secondary' + ((row === maxRow && state.settingsBtnCol === 1) ? ' is-focused' : '');
        }
    }

    function addManualChannelFromDraft() {
        var md = state.manualDraft;
        var name = trimStr(md.name);
        var group = trimStr(md.group) || 'Manuel Kanallar';
        var url = trimStr(md.url);

        if (!name) {
            showToast('Kanal adi bos olamaz.', 2500);
            return;
        }
        var lower = url.toLowerCase();
        if (lower.indexOf('http://') !== 0 && lower.indexOf('https://') !== 0 && lower.indexOf('rtmp://') !== 0 && lower.indexOf('rtsp://') !== 0) {
            showToast('Gecerli bir yayin adresi girin (http://...)', 3000);
            return;
        }

        var newCh = {
            id: 'custom_' + (new Date().getTime()),
            name: name,
            group: group,
            url: url,
            logo: '',
            isCustom: true
        };
        state.customChannels.push(newCh);
        state.channels.push(newCh);
        persistState();

        /* Formu sonraki ekleme icin sifirla */
        state.manualDraft.name = '';
        state.manualDraft.url = 'http://';

        state.activeCatId = group;
        state.searchQuery = '';
        rebuildCategories();
        applyFilter(true);
        if (state.filteredChannels.length > 0) {
            state.chanIndex = state.filteredChannels.length - 1;
            ensureChanScroll();
            state.focusArea = 'channels';
            renderCategories();
            renderChannels();
            renderInfoPanel();
        }
        closeSettingsModal();
        openPlayerScreen();
        showToast('Manuel kanal eklendi: ' + name, 2800);
    }

    function deleteLastManualChannel() {
        if (state.customChannels.length === 0) {
            showToast('Silinecek manuel kanal yok.', 2000);
            return;
        }
        var removed = state.customChannels.pop();
        persistState();
        var i;
        for (i = state.channels.length - 1; i >= 0; i--) {
            if (state.channels[i].id === removed.id && state.channels[i].url === removed.url) {
                state.channels.splice(i, 1);
                break;
            }
        }
        rebuildCategories();
        applyFilter(true);
        renderSettingsModal();
        showToast('Silindi: ' + removed.name, 2500);
    }

    function handleSettingsAction(action) {
        var ed = state.settingsEdit;
        var maxRow = getSettingsMaxRow();
        var btnCount = (ed.tab === 'manual') ? 3 : 2;

        switch (action) {
            case 'UP':
                state.settingsFocusRow -= 1;
                if (state.settingsFocusRow < 0) { state.settingsFocusRow = maxRow; }
                renderSettingsModal();
                return true;
            case 'DOWN':
                state.settingsFocusRow += 1;
                if (state.settingsFocusRow > maxRow) { state.settingsFocusRow = 0; }
                renderSettingsModal();
                return true;
            case 'LEFT':
                if (state.settingsFocusRow === 0) {
                    selectSettingsTab((state.settingsTabCol + SETTINGS_TABS.length - 1) % SETTINGS_TABS.length);
                } else if (state.settingsFocusRow === maxRow) {
                    state.settingsBtnCol = (state.settingsBtnCol + btnCount - 1) % btnCount;
                    renderSettingsModal();
                }
                return true;
            case 'RIGHT':
                if (state.settingsFocusRow === 0) {
                    selectSettingsTab((state.settingsTabCol + 1) % SETTINGS_TABS.length);
                } else if (state.settingsFocusRow === maxRow) {
                    state.settingsBtnCol = (state.settingsBtnCol + 1) % btnCount;
                    renderSettingsModal();
                }
                return true;
            case 'ENTER':
                if (state.settingsFocusRow === 0) {
                    selectSettingsTab(state.settingsTabCol);
                    state.settingsFocusRow = 1;
                    renderSettingsModal();
                    return true;
                }

                if (state.settingsFocusRow === maxRow) {
                    if (ed.tab === 'manual') {
                        if (state.settingsBtnCol === 0) {
                            deleteLastManualChannel();
                        } else if (state.settingsBtnCol === 1) {
                            addManualChannelFromDraft();
                        } else {
                            closeSettingsModal();
                        }
                    } else {
                        if (state.settingsBtnCol === 0) {
                            var newTileId = (ed.mode === 'demo') ? 'builtin_tr' : 'util_settings';
                            state.activeTileId = newTileId;
                            state.settings = {
                                mode: ed.mode,
                                qualityMode: ed.qualityMode,
                                remoteUrl: ed.remoteUrl,
                                m3uUrl: ed.m3uUrl,
                                xtHost: ed.xtHost,
                                xtUser: ed.xtUser,
                                xtPass: ed.xtPass,
                                xtFormat: ed.xtFormat,
                                activeTileId: newTileId,
                                activeTileUrl: '',
                                activeTileLabel: ''
                            };
                            window.OrsayIPTV.Player.setQualityMode(state.settings.qualityMode);
                            if (window.OrsayIPTV.Remote) {
                                window.OrsayIPTV.Remote.setServerUrl(state.settings.remoteUrl);
                            }
                            persistState();
                            closeSettingsModal();
                            openPlayerScreen();
                            renderSourceBar();
                            loadActiveSource();
                        } else {
                            closeSettingsModal();
                        }
                    }
                    return true;
                }

                if (ed.tab === 'm3u') {
                    if (state.settingsFocusRow === 1) {
                        openOskField('M3U / M3U8 Adresi', ed.m3uUrl || 'http://', function (v) { ed.m3uUrl = v; });
                    } else if (state.settingsFocusRow === 2) {
                        ed.qualityMode = nextQualityMode(ed.qualityMode);
                        renderSettingsModal();
                    }
                } else if (ed.tab === 'xtream') {
                    if (state.settingsFocusRow === 1) {
                        openOskField('Xtream Sunucu (http://sunucu:port)', ed.xtHost || 'http://', function (v) { ed.xtHost = v; });
                    } else if (state.settingsFocusRow === 2) {
                        openOskField('Xtream Kullanici Adi', ed.xtUser, function (v) { ed.xtUser = v; });
                    } else if (state.settingsFocusRow === 3) {
                        openOskField('Xtream Sifre', ed.xtPass, function (v) { ed.xtPass = v; });
                    } else if (state.settingsFocusRow === 4) {
                        ed.xtFormat = (ed.xtFormat === 'm3u8') ? 'ts' : 'm3u8';
                        renderSettingsModal();
                    }
                } else if (ed.tab === 'demo') {
                    if (state.settingsFocusRow === 1) {
                        ed.qualityMode = nextQualityMode(ed.qualityMode);
                        renderSettingsModal();
                    } else if (state.settingsFocusRow === 2) {
                        openOskField('Uzaktan Kumanda Sunucusu (http://PC_IP:8787)', ed.remoteUrl || 'http://', function (v) { ed.remoteUrl = v; });
                    }
                } else if (ed.tab === 'manual') {
                    if (state.settingsFocusRow === 1) {
                        openOskField('Manuel Kanal Adi', state.manualDraft.name, function (v) { state.manualDraft.name = v; });
                    } else if (state.settingsFocusRow === 2) {
                        openOskField('Kanal Kategorisi', state.manualDraft.group || 'Manuel Kanallar', function (v) {
                            state.manualDraft.group = v || 'Manuel Kanallar';
                        });
                    } else if (state.settingsFocusRow === 3) {
                        openOskField('Yayin Adresi (URL)', state.manualDraft.url || 'http://', function (v) { state.manualDraft.url = v; });
                    }
                }
                return true;
            case 'RETURN':
                closeSettingsModal();
                return true;
            default:
                return true;
        }
    }

    /* ---------------- CIKIS ONAY MODALI ---------------- */
    function openConfirmModal() {
        state.modal = 'confirm';
        state.confirmCol = 0;
        renderConfirmModal();
        document.getElementById('confirmModal').style.display = 'block';
    }

    function closeConfirmModal() {
        state.modal = 'none';
        document.getElementById('confirmModal').style.display = 'none';
        window.OrsayIPTV.Platform.focusAnchor();
    }

    function renderConfirmModal() {
        document.getElementById('btnConfirmNo').className = 'action-btn action-primary' + (state.confirmCol === 0 ? ' is-focused' : '');
        document.getElementById('btnConfirmYes').className = 'action-btn action-danger' + (state.confirmCol === 1 ? ' is-focused' : '');
    }

    function handleConfirmAction(action) {
        switch (action) {
            case 'LEFT':
            case 'RIGHT':
                state.confirmCol = (state.confirmCol === 0) ? 1 : 0;
                renderConfirmModal();
                return true;
            case 'ENTER':
                if (state.confirmCol === 1) {
                    window.OrsayIPTV.Player.destroy();
                    window.OrsayIPTV.Platform.sendReturnEvent();
                    closeConfirmModal();
                } else {
                    closeConfirmModal();
                }
                return true;
            case 'RETURN':
                closeConfirmModal();
                return true;
            default:
                return true;
        }
    }

    /* ---------------- ANA KUMANDA YONETIMI ---------------- */
    function handleFullscreenAction(action) {
        if (action.indexOf('NUM_') === 0) {
            handleNumberKey(action.substring(4));
            return;
        }

        switch (action) {
            case 'UP':
            case 'CH_UP':
                if (state.filteredChannels.length > 0) {
                    state.chanIndex = (state.chanIndex + 1) % state.filteredChannels.length;
                    ensureChanScroll();
                    playChannel(state.filteredChannels[state.chanIndex]);
                }
                break;
            case 'DOWN':
            case 'CH_DOWN':
                if (state.filteredChannels.length > 0) {
                    state.chanIndex = (state.chanIndex - 1 + state.filteredChannels.length) % state.filteredChannels.length;
                    ensureChanScroll();
                    playChannel(state.filteredChannels[state.chanIndex]);
                }
                break;
            case 'ENTER':
            case 'INFO':
                if (state.osdVisible) {
                    hideFsOsd();
                } else {
                    showFsOsd(5000);
                }
                break;
            case 'YELLOW':
                toggleFavoriteOnChannel(state.playingChannel);
                break;
            case 'GREEN':
                var newAsp = window.OrsayIPTV.Player.toggleAspect();
                showToast('Goruntu orani: ' + newAsp, 1800);
                showFsOsd(4000);
                break;
            case 'RED':
                if (state.playingChannel) {
                    playChannel(state.playingChannel);
                    showToast('Yayin yeniden baslatiliyor...', 2000);
                }
                break;
            case 'STOP':
                window.OrsayIPTV.Player.stop();
                state.playingChannel = null;
                exitFullscreen();
                break;
            case 'RETURN':
                exitFullscreen();
                break;
            case 'EXIT':
                exitFullscreen();
                openConfirmModal();
                break;
            default:
                break;
        }
    }

    function handleMenuAction(action) {
        if (action.indexOf('NUM_') === 0) {
            handleNumberKey(action.substring(4));
            return;
        }

        switch (action) {
            case 'UP':
                if (state.focusArea === 'sourcebar') {
                    break;
                } else if (state.focusArea === 'categories') {
                    if (state.categories.length > 0) {
                        state.catIndex = (state.catIndex - 1 + state.categories.length) % state.categories.length;
                        ensureCatScroll();
                        renderCategories();
                    }
                } else {
                    if (state.filteredChannels.length > 0) {
                        state.chanIndex = (state.chanIndex - 1 + state.filteredChannels.length) % state.filteredChannels.length;
                        ensureChanScroll();
                        renderChannels();
                        renderInfoPanel();
                    }
                }
                break;
            case 'DOWN':
                if (state.focusArea === 'sourcebar') {
                    var relCol = state.sourceBarIndex - state.sourceBarScroll;
                    state.focusArea = (relCol <= 2) ? 'categories' : 'channels';
                    renderSourceBar();
                    renderCategories();
                    renderChannels();
                } else if (state.focusArea === 'categories') {
                    if (state.categories.length > 0) {
                        state.catIndex = (state.catIndex + 1) % state.categories.length;
                        ensureCatScroll();
                        renderCategories();
                    }
                } else {
                    if (state.filteredChannels.length > 0) {
                        state.chanIndex = (state.chanIndex + 1) % state.filteredChannels.length;
                        ensureChanScroll();
                        renderChannels();
                        renderInfoPanel();
                    }
                }
                break;
            case 'CH_UP':
                if (state.focusArea === 'categories' && state.categories.length > 0) {
                    state.catIndex = Math.max(0, state.catIndex - CAT_VISIBLE);
                    ensureCatScroll();
                    renderCategories();
                } else if (state.filteredChannels.length > 0) {
                    state.chanIndex = Math.max(0, state.chanIndex - CHAN_VISIBLE);
                    ensureChanScroll();
                    renderChannels();
                    renderInfoPanel();
                }
                break;
            case 'CH_DOWN':
                if (state.focusArea === 'categories' && state.categories.length > 0) {
                    state.catIndex = Math.min(state.categories.length - 1, state.catIndex + CAT_VISIBLE);
                    ensureCatScroll();
                    renderCategories();
                } else if (state.filteredChannels.length > 0) {
                    state.chanIndex = Math.min(state.filteredChannels.length - 1, state.chanIndex + CHAN_VISIBLE);
                    ensureChanScroll();
                    renderChannels();
                    renderInfoPanel();
                }
                break;
            case 'LEFT':
                if (state.focusArea === 'sourcebar') {
                    if (state.sourceTiles.length > 0) {
                        state.sourceBarIndex = (state.sourceBarIndex + state.sourceTiles.length - 1) % state.sourceTiles.length;
                        ensureTileScroll();
                        renderSourceBar();
                    }
                } else if (state.focusArea === 'categories') {
                    state.focusArea = 'sourcebar';
                    renderSourceBar();
                    renderCategories();
                    renderChannels();
                } else {
                    state.focusArea = 'categories';
                    renderCategories();
                    renderChannels();
                }
                break;
            case 'RIGHT':
                if (state.focusArea === 'sourcebar') {
                    if (state.sourceTiles.length > 0) {
                        state.sourceBarIndex = (state.sourceBarIndex + 1) % state.sourceTiles.length;
                        ensureTileScroll();
                        renderSourceBar();
                    }
                } else if (state.focusArea === 'categories') {
                    state.focusArea = 'channels';
                    renderCategories();
                    renderChannels();
                }
                break;
            case 'INFO':
                if (state.focusArea === 'sourcebar') {
                    state.focusArea = 'channels';
                } else {
                    state.focusArea = 'sourcebar';
                }
                renderSourceBar();
                renderCategories();
                renderChannels();
                break;
            case 'ENTER':
                if (state.focusArea === 'sourcebar') {
                    activateSourceTile(state.sourceBarIndex);
                } else if (state.focusArea === 'categories') {
                    var picked = state.categories[state.catIndex];
                    if (picked) {
                        state.activeCatId = picked.id;
                        state.focusArea = 'channels';
                        applyFilter(true);
                    }
                } else {
                    var ch = state.filteredChannels[state.chanIndex];
                    if (!ch) {
                        return;
                    }
                    if (state.playingChannel && state.playingChannel.id === ch.id && state.playingChannel.url === ch.url && state.playerState !== 'error' && state.playerState !== 'idle') {
                        enterFullscreen();
                    } else {
                        playChannel(ch);
                    }
                }
                break;
            case 'PLAY':
                var targetCh = state.filteredChannels[state.chanIndex];
                if (targetCh) {
                    if (!state.playingChannel || state.playingChannel.id !== targetCh.id || state.playingChannel.url !== targetCh.url) {
                        playChannel(targetCh);
                    }
                    enterFullscreen();
                }
                break;
            case 'STOP':
                window.OrsayIPTV.Player.stop();
                state.playingChannel = null;
                state.playerState = 'idle';
                state.playerMessage = 'Bir kanal secip OK tusuna basin';
                renderChannels();
                renderInfoPanel();
                renderPlayerOverlays();
                break;
            case 'YELLOW':
                if (state.focusArea === 'channels' && state.filteredChannels[state.chanIndex]) {
                    toggleFavoriteOnChannel(state.filteredChannels[state.chanIndex]);
                }
                break;
            case 'RED':
                window.OrsayIPTV.OSK.open({
                    title: 'Kanal Ara (Bos birakirsaniz arama temizlenir)',
                    value: state.searchQuery,
                    onConfirm: function (val) {
                        state.searchQuery = trimStr(val);
                        state.focusArea = 'channels';
                        applyFilter(true);
                        window.OrsayIPTV.Platform.focusAnchor();
                    },
                    onCancel: function () {
                        window.OrsayIPTV.Platform.focusAnchor();
                    }
                });
                break;
            case 'GREEN':
                loadCrcList(false);
                loadActiveSource();
                break;
            case 'BLUE':
            case 'TOOLS':
                openSettingsModal();
                break;
            case 'RETURN':
                if (state.searchQuery) {
                    state.searchQuery = '';
                    applyFilter(true);
                    showToast('Arama filtresi temizlendi', 1800);
                } else {
                    openHomeGrid();
                }
                break;
            case 'EXIT':
                openConfirmModal();
                break;
            default:
                break;
        }
    }

    function handleHomeAction(action) {
        var total = state.sourceTiles.length;
        if (total === 0) {
            return;
        }
        switch (action) {
            case 'LEFT':
                state.homeIndex = (state.homeIndex + total - 1) % total;
                ensureHomeScroll();
                renderHomeGrid();
                break;
            case 'RIGHT':
                state.homeIndex = (state.homeIndex + 1) % total;
                ensureHomeScroll();
                renderHomeGrid();
                break;
            case 'UP':
                if (state.homeIndex - HOME_COLS >= 0) {
                    state.homeIndex -= HOME_COLS;
                    ensureHomeScroll();
                    renderHomeGrid();
                }
                break;
            case 'DOWN':
                if (state.homeIndex + HOME_COLS < total) {
                    state.homeIndex += HOME_COLS;
                    ensureHomeScroll();
                    renderHomeGrid();
                } else if (state.homeIndex !== total - 1) {
                    state.homeIndex = total - 1;
                    ensureHomeScroll();
                    renderHomeGrid();
                }
                break;
            case 'ENTER':
                activateSourceTile(state.homeIndex);
                break;
            case 'GREEN':
                loadCrcList(true);
                break;
            case 'BLUE':
            case 'TOOLS':
                openSettingsModal();
                break;
            case 'RETURN':
            case 'EXIT':
                openConfirmModal();
                break;
            default:
                break;
        }
    }

    function processKeyEvent(e) {
        var keyCode = e ? (e.keyCode || e.which) : 0;
        var platform = window.OrsayIPTV.Platform;

        /* Samsung SmartHub varsayilan RETURN/EXIT davranisini engelle */
        platform.blockNavigation(e);

        var action = platform.mapKey(keyCode);

        if (window.OrsayIPTV.OSK.isOpen()) {
            window.OrsayIPTV.OSK.handleAction(action, e);
            return false;
        }

        if (!action) {
            return false;
        }

        if (state.modal === 'settings') {
            handleSettingsAction(action);
            return false;
        }

        if (state.modal === 'confirm') {
            handleConfirmAction(action);
            return false;
        }

        if (state.fullscreen) {
            handleFullscreenAction(action);
        } else if (state.screen === 'home') {
            handleHomeAction(action);
        } else {
            handleMenuAction(action);
        }
        return false;
    }

    function onAnchorKeyDown(e) {
        lastAnchorEventStamp = new Date().getTime();
        return processKeyEvent(e);
    }

    function onDocumentKeyDown(e) {
        /* Anchor zaten yakaladiysa cift tetiklemeyi onle */
        var now = new Date().getTime();
        if (now - lastAnchorEventStamp < 40) {
            return false;
        }
        window.OrsayIPTV.Platform.focusAnchor();
        return processKeyEvent(e);
    }

    function dispatchAction(action) {
        if (window.OrsayIPTV.OSK.isOpen()) {
            window.OrsayIPTV.OSK.handleAction(action, null);
            return;
        }
        if (state.modal === 'settings') {
            handleSettingsAction(action);
            return;
        }
        if (state.modal === 'confirm') {
            handleConfirmAction(action);
            return;
        }
        if (state.fullscreen) {
            handleFullscreenAction(action);
        } else if (state.screen === 'home') {
            handleHomeAction(action);
        } else {
            handleMenuAction(action);
        }
    }

    function getRemoteSnapshot() {
        var tilesOut = [];
        var i;
        var t;
        for (i = 0; i < state.sourceTiles.length; i++) {
            t = state.sourceTiles[i];
            if (t.kind === 'demo' || t.kind === 'crclist') {
                tilesOut.push({
                    idx: i,
                    id: t.id,
                    badge: t.badge,
                    label: t.label
                });
            }
        }

        var chOut = [];
        var limit = Math.min(state.filteredChannels.length, 250);
        var ch;
        for (i = 0; i < limit; i++) {
            ch = state.filteredChannels[i];
            chOut.push({
                idx: i,
                name: ch.name,
                group: ch.group || 'Genel'
            });
        }

        var platform = window.OrsayIPTV.Platform;
        return {
            screen: state.screen,
            fullscreen: state.fullscreen,
            activeTileId: state.activeTileId,
            activeTileLabel: state.settings.activeTileLabel || (state.settings.mode === 'demo' ? 'TR TV' : state.settings.mode),
            activeCatId: state.activeCatId,
            totalChannels: state.filteredChannels.length,
            playingChannel: state.playingChannel ? {
                name: state.playingChannel.name,
                group: state.playingChannel.group || 'Genel',
                url: state.playingChannel.url
            } : null,
            playerState: state.playerState,
            playerMessage: state.playerMessage,
            aspect: window.OrsayIPTV.Player.getAspect(),
            volume: platform ? platform.getVolume() : -1,
            muted: platform ? platform.getMute() : false,
            tiles: tilesOut,
            channels: chOut
        };
    }

    function executeRemoteCommand(cmd) {
        if (!cmd || !cmd.type) {
            return;
        }
        var platform = window.OrsayIPTV.Platform;
        switch (cmd.type) {
            case 'KEY':
                if (cmd.action) {
                    dispatchAction(cmd.action);
                }
                break;
            case 'OPEN_TILE':
                if (typeof cmd.index === 'number') {
                    activateSourceTile(cmd.index);
                }
                break;
            case 'PLAY_CHANNEL':
                if (typeof cmd.index === 'number' && state.filteredChannels[cmd.index]) {
                    openPlayerScreen();
                    state.chanIndex = cmd.index;
                    ensureChanScroll();
                    state.focusArea = 'channels';
                    renderCategories();
                    renderChannels();
                    playChannel(state.filteredChannels[cmd.index]);
                    if (cmd.fullscreen) {
                        enterFullscreen();
                    }
                }
                break;
            case 'PLAY_URL':
                if (cmd.url) {
                    openPlayerScreen();
                    playChannel({
                        id: 'remote_' + (new Date().getTime()),
                        name: trimStr(cmd.name) || 'Uzaktan Yayin',
                        group: 'Uzaktan',
                        url: trimStr(cmd.url),
                        logo: ''
                    });
                    if (cmd.fullscreen) {
                        enterFullscreen();
                    }
                }
                break;
            case 'HOME':
                openHomeGrid();
                break;
            case 'FULLSCREEN':
                if (state.playingChannel) {
                    if (state.fullscreen) { exitFullscreen(); }
                    else { enterFullscreen(); }
                }
                break;
            case 'VOL_SET':
                if (platform && typeof cmd.value === 'number') {
                    platform.setVolume(cmd.value);
                    showToast('Ses: ' + cmd.value, 1400);
                }
                break;
            case 'VOL_DELTA':
                if (platform && typeof cmd.delta === 'number') {
                    var curV = platform.getVolume();
                    if (curV < 0) { curV = 20; }
                    var nextV = platform.setVolume(curV + cmd.delta);
                    if (nextV >= 0) {
                        showToast('Ses: ' + nextV, 1400);
                    }
                }
                break;
            case 'MUTE_TOGGLE':
                if (platform) {
                    var nextM = !platform.getMute();
                    platform.setMute(nextM);
                    showToast(nextM ? 'Sessiz acik' : 'Ses acildi', 1400);
                }
                break;
            case 'ADD_BOX':
                var newTileIdx = upsertCustomBox({
                    label: cmd.label || 'Telefon Listesi',
                    filename: cmd.filename || '',
                    badge: cmd.badge || 'TEL',
                    url: cmd.url || '',
                    content: cmd.content || ''
                });
                showToast('Yeni kutucuk eklendi: ' + (cmd.label || 'Liste'), 3500);
                if (cmd.openNow && newTileIdx >= 0) {
                    activateSourceTile(newTileIdx);
                } else {
                    renderHomeGrid();
                }
                break;
            case 'RELOAD_BOXES':
                loadCrcList(true);
                break;
            case 'EXIT_TV':
                destroy();
                if (platform) { platform.sendExitEvent(); }
                break;
            default:
                break;
        }
        if (window.OrsayIPTV.Remote) {
            window.OrsayIPTV.Remote.triggerSync();
        }
    }

    function init() {
        buildVirtualDomSlots();
        window.OrsayIPTV.Platform.init();
        window.OrsayIPTV.Player.init(onPlayerStatus);
        if (window.OrsayIPTV.Remote) {
            window.OrsayIPTV.Remote.init(getRemoteSnapshot, executeRemoteCommand, function (foundUrl) {
                if (foundUrl) {
                    state.settings.remoteUrl = foundUrl;
                    persistState();
                    fetchRemoteListsAndMerge();
                    showToast('Telefon/Kumanda baglandi: ' + foundUrl.replace(/^https?:\/\//i, ''), 2500);
                }
            });
        }

        loadInitialConfig();
        updateClock();
        clockTimer = setInterval(updateClock, 30000);

        document.onkeydown = onDocumentKeyDown;
        document.onclick = function () {
            window.OrsayIPTV.Platform.focusAnchor();
        };

        rebuildSourceTiles();
        renderHeader();
        renderInfoPanel();
        renderPlayerOverlays();
        openHomeGrid();
        loadCrcList(false);
        if (window.OrsayIPTV.Remote && state.settings.remoteUrl) {
            window.OrsayIPTV.Remote.setServerUrl(state.settings.remoteUrl);
        }
        window.OrsayIPTV.Platform.focusAnchor();
    }

    function destroy() {
        if (clockTimer) { clearInterval(clockTimer); }
        if (osdTimer) { clearTimeout(osdTimer); }
        if (numTimer) { clearTimeout(numTimer); }
        if (toastTimer) { clearTimeout(toastTimer); }
        if (window.OrsayIPTV.Remote) { window.OrsayIPTV.Remote.destroy(); }
        window.OrsayIPTV.Player.destroy();
    }

    return {
        init: init,
        destroy: destroy,
        onAnchorKeyDown: onAnchorKeyDown,
        onSourceTileClick: onSourceTileClick,
        onHomeTileClick: onHomeTileClick,
        openHomeGrid: openHomeGrid,
        executeRemoteCommand: executeRemoteCommand
    };
})();
