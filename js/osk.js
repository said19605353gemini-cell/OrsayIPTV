/**
 * OrsayIPTV.OSK (Saf ES5)
 * TV Kumandasi ve USB/PC Klavye uyumlu Ekran Klavyesi Modali.
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.OSK = (function () {
    var active = false;
    var value = '';
    var shift = false;
    var cursorRow = 0;
    var cursorCol = 0;
    var onConfirmCb = null;
    var onCancelCb = null;

    var ROWS_LOWER = [
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '_', ':', '/'],
        ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'g\u0306', 'u\u0308', '.', '?'],
        ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 's\u0327', 'i\u0307', '@', '&', '='],
        ['SHIFT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'o\u0308', 'c\u0327', 'BOSLUK', 'SIL'],
        ['http://', 'https://', ':8080', '.m3u8', '/get.php', '.com'],
        ['TEMIZLE', 'IPTAL', 'TAMAM']
    ];

    /* Turkce karakterleri tek UTF-8 kodu olarak temiz tut */
    ROWS_LOWER[1][10] = '\u011f'; /* ğ */
    ROWS_LOWER[1][11] = '\u00fc'; /* ü */
    ROWS_LOWER[2][9]  = '\u015f'; /* ş */
    ROWS_LOWER[2][10] = 'i';
    ROWS_LOWER[3][8]  = '\u00f6'; /* ö */
    ROWS_LOWER[3][9]  = '\u00e7'; /* ç */

    var ROWS_UPPER = [
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '_', ':', '/'],
        ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '\u011e', '\u00dc', '.', '?'],
        ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '\u015e', '\u0130', '@', '&', '='],
        ['SHIFT', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '\u00d6', '\u00c7', 'BOSLUK', 'SIL'],
        ['http://', 'https://', ':8080', '.m3u8', '/get.php', '.com'],
        ['TEMIZLE', 'IPTAL', 'TAMAM']
    ];

    function getRows() {
        return shift ? ROWS_UPPER : ROWS_LOWER;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function renderInput() {
        var el = document.getElementById('oskInputDisplay');
        if (!el) {
            return;
        }
        var shown = value;
        if (shown.length > 68) {
            shown = '...' + shown.substring(shown.length - 65);
        }
        el.innerHTML = escapeHtml(shown) + '<span class="osk-cursor"></span>';
    }

    function renderGrid() {
        var grid = document.getElementById('oskGrid');
        if (!grid) {
            return;
        }
        var rows = getRows();
        var html = '';
        var r;
        var c;
        var rowArr;
        var label;
        var cls;

        for (r = 0; r < rows.length; r++) {
            rowArr = rows[r];
            html += '<div class="osk-row">';
            for (c = 0; c < rowArr.length; c++) {
                label = rowArr[c];
                cls = 'osk-key';
                if (label === 'SHIFT' || label === 'BOSLUK' || label === 'http://' || label === 'https://' || label === '/get.php' || label === ':8080' || label === '.m3u8' || label === '.com') {
                    cls += ' is-wide';
                } else if (label === 'TAMAM') {
                    cls += ' is-action';
                } else if (label === 'SIL' || label === 'TEMIZLE' || label === 'IPTAL') {
                    cls += ' is-danger';
                }
                if (r === cursorRow && c === cursorCol) {
                    cls += ' is-focused';
                }
                var displayLabel = label;
                if (label === 'SHIFT') {
                    displayLabel = shift ? 'BUYUK (ABC)' : 'kucuk (abc)';
                } else if (label === 'BOSLUK') {
                    displayLabel = 'BOSLUK';
                }
                html += '<span class="' + cls + '">' + escapeHtml(displayLabel) + '</span>';
            }
            html += '</div>';
        }
        grid.innerHTML = html;
    }

    function clampCursor() {
        var rows = getRows();
        if (cursorRow < 0) {
            cursorRow = rows.length - 1;
        } else if (cursorRow >= rows.length) {
            cursorRow = 0;
        }
        var rowLen = rows[cursorRow].length;
        if (cursorCol < 0) {
            cursorCol = rowLen - 1;
        } else if (cursorCol >= rowLen) {
            cursorCol = 0;
        }
    }

    function pressCurrentKey() {
        var rows = getRows();
        var key = rows[cursorRow][cursorCol];

        if (key === 'SHIFT') {
            shift = !shift;
            renderGrid();
            return;
        }
        if (key === 'BOSLUK') {
            value += ' ';
            renderInput();
            return;
        }
        if (key === 'SIL') {
            if (value.length > 0) {
                value = value.substring(0, value.length - 1);
                renderInput();
            }
            return;
        }
        if (key === 'TEMIZLE') {
            value = '';
            renderInput();
            return;
        }
        if (key === 'IPTAL') {
            cancel();
            return;
        }
        if (key === 'TAMAM') {
            confirm();
            return;
        }

        value += key;
        renderInput();
    }

    function confirm() {
        var cb = onConfirmCb;
        var val = value;
        close();
        if (typeof cb === 'function') {
            cb(val);
        }
    }

    function cancel() {
        var cb = onCancelCb;
        close();
        if (typeof cb === 'function') {
            cb();
        }
    }

    function open(opts) {
        opts = opts || {};
        active = true;
        value = opts.value ? String(opts.value) : '';
        shift = false;
        cursorRow = 1;
        cursorCol = 0;
        onConfirmCb = opts.onConfirm || null;
        onCancelCb = opts.onCancel || null;

        var titleEl = document.getElementById('oskTitle');
        if (titleEl) {
            titleEl.innerHTML = escapeHtml(opts.title || 'Metin Girisi');
        }

        renderInput();
        renderGrid();

        var modal = document.getElementById('oskModal');
        if (modal) {
            modal.style.display = 'block';
        }
    }

    function close() {
        active = false;
        onConfirmCb = null;
        onCancelCb = null;
        var modal = document.getElementById('oskModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    function handleAction(action, rawEvent) {
        if (!active) {
            return false;
        }

        /* Fiziksel klavyeden yazilan normal karakterleri destekle (PC test / USB klavye) */
        if (rawEvent && !window.OrsayIPTV.Platform.isOrsayEnv()) {
            var ch = rawEvent.key;
            if (ch && ch.length === 1 && !rawEvent.ctrlKey && !rawEvent.altKey && !rawEvent.metaKey) {
                value += ch;
                renderInput();
                return true;
            }
        }

        switch (action) {
            case 'UP':
                cursorRow -= 1;
                clampCursor();
                renderGrid();
                return true;
            case 'DOWN':
                cursorRow += 1;
                clampCursor();
                renderGrid();
                return true;
            case 'LEFT':
                cursorCol -= 1;
                clampCursor();
                renderGrid();
                return true;
            case 'RIGHT':
                cursorCol += 1;
                clampCursor();
                renderGrid();
                return true;
            case 'ENTER':
                pressCurrentKey();
                return true;
            case 'RED':
                if (value.length > 0) {
                    value = value.substring(0, value.length - 1);
                    renderInput();
                }
                return true;
            case 'BLUE':
                confirm();
                return true;
            case 'RETURN':
                cancel();
                return true;
            default:
                return true;
        }
    }

    return {
        isOpen: function () { return active; },
        open: open,
        close: close,
        handleAction: handleAction
    };
})();
