/**
 * OrsayIPTV.Xtream (Saf ES5)
 * Xtream Codes API Canli TV istemcisi (Kategori + Canli Kanallar).
 */
window.OrsayIPTV = window.OrsayIPTV || {};

window.OrsayIPTV.Xtream = (function () {
    function trimStr(s) {
        if (!s) {
            return '';
        }
        return String(s).replace(/^\s+|\s+$/g, '');
    }

    function normalizeHost(host) {
        var h = trimStr(host);
        if (!h) {
            return '';
        }
        if (h.toLowerCase().indexOf('http://') !== 0 && h.toLowerCase().indexOf('https://') !== 0) {
            h = 'http://' + h;
        }
        while (h.length > 1 && h.charAt(h.length - 1) === '/') {
            h = h.substring(0, h.length - 1);
        }
        return h;
    }

    function httpGetJson(url, onSuccess, onError) {
        var xhr = new XMLHttpRequest();
        var done = false;
        var timer = setTimeout(function () {
            if (!done) {
                done = true;
                try { xhr.abort(); } catch (e) {}
                onError('Xtream sunucusu zaman asimina ugradi (25 sn).');
            }
        }, 25000);

        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4 || done) {
                return;
            }
            done = true;
            clearTimeout(timer);

            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    var parsed = JSON.parse(xhr.responseText);
                    onSuccess(parsed);
                } catch (e) {
                    onError('Sunucudan gecersiz JSON yaniti geldi.');
                }
            } else if (xhr.status === 0) {
                if (url.toLowerCase().indexOf('https://') === 0) {
                    onError('Baglanti kurulamadi. 2014 TV icin sunucu adresini "http://" olarak deneyin.');
                } else {
                    onError('Xtream sunucusuna baglanilamadi.');
                }
            } else {
                onError('Xtream HTTP Hatasi: ' + xhr.status);
            }
        };

        try {
            xhr.open('GET', url, true);
            xhr.send(null);
        } catch (err) {
            done = true;
            clearTimeout(timer);
            onError('Ag istegi hatasi.');
        }
    }

    function buildChannels(streams, catMap, host, user, pass, ext) {
        var list = [];
        var i;
        var item;
        var catName;
        var sId;
        var encUser = encodeURIComponent(user);
        var encPass = encodeURIComponent(pass);
        for (i = 0; i < streams.length; i++) {
            item = streams[i];
            if (!item || !item.stream_id) {
                continue;
            }
            sId = item.stream_id;
            catName = (item.category_id && catMap[item.category_id]) ? catMap[item.category_id] : 'Genel';
            list.push({
                id: 'xt_' + sId,
                name: item.name ? trimStr(item.name) : ('Kanal ' + (list.length + 1)),
                group: catName,
                url: host + '/live/' + encUser + '/' + encPass + '/' + sId + '.' + ext,
                logo: item.stream_icon || ''
            });
        }
        return list;
    }

    function loadLive(cfg, onProgress, onSuccess, onError) {
        var host = normalizeHost(cfg && cfg.host);
        var user = trimStr(cfg && cfg.username);
        var pass = trimStr(cfg && cfg.password);
        var ext = (cfg && cfg.format === 'ts') ? 'ts' : 'm3u8';

        if (!host || !user || !pass) {
            onError('Sunucu, kullanici adi ve sifre alanlari doldurulmalidir.');
            return;
        }

        var baseApi = host + '/player_api.php?username=' + encodeURIComponent(user) +
                      '&password=' + encodeURIComponent(pass);

        if (typeof onProgress === 'function') {
            onProgress('Xtream hesabina baglaniliyor...');
        }

        httpGetJson(baseApi, function (authData) {
            if (!authData || !authData.user_info || String(authData.user_info.auth) !== '1') {
                onError('Xtream kullanici adi veya sifre hatali.');
                return;
            }
            if (authData.user_info.status && authData.user_info.status !== 'Active') {
                onError('Hesap durumu aktif degil: ' + authData.user_info.status);
                return;
            }

            if (typeof onProgress === 'function') {
                onProgress('Canli TV kategorileri aliniyor...');
            }

            httpGetJson(baseApi + '&action=get_live_categories', function (cats) {
                var catMap = {};
                var i;
                if (cats && cats.length) {
                    for (i = 0; i < cats.length; i++) {
                        if (cats[i] && cats[i].category_id) {
                            catMap[cats[i].category_id] = cats[i].category_name || 'Genel';
                        }
                    }
                }

                if (typeof onProgress === 'function') {
                    onProgress('Canli TV kanallari indiriliyor...');
                }

                httpGetJson(baseApi + '&action=get_live_streams', function (streams) {
                    if (!streams || !streams.length) {
                        onError('Bu hesapta canli TV kanali bulunamadi.');
                        return;
                    }
                    var channels = buildChannels(streams, catMap, host, user, pass, ext);
                    onSuccess(channels, authData.user_info);
                }, onError);
            }, onError);
        }, onError);
    }

    return {
        normalizeHost: normalizeHost,
        buildChannels: buildChannels,
        loadLive: loadLive
    };
})();
