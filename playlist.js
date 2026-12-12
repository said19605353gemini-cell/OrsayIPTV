/**
 * Orsay IPTV - On Tanimli Kaynak ve Liste Ayarlari (Saf ES5)
 *
 * Varsayilan olarak 22 adet ucretsiz resmi Turk TV kanali (http:// HLS) yuklu gelir.
 * 2014 H-Serisi (UE48H5203) donaniminda donma ve 1440p codec hatalarini onlemek icin
 * destekleyen kanallarda dogrudan 720p (master_720.m3u8 / *_720p.m3u8) akislar secilidir.
 *
 * TV uzerinden Mavi (D) tusuna basarak:
 * - Kendi M3U veya Xtream Codes listenizi girebilir,
 * - "Manuel Ekle" sekmesinden tek tek kanal ekleyebilir,
 * - "HLS Kalite Limiti" ile Wi-Fi hiziniza gore tampon/bit hizi ayarlayabilirsiniz.
 */
window.ORSAY_IPTV_CONFIG = {
    /* Varsayilan baslangic modu: 'demo' (Ucretsiz TR TV) | 'm3u' | 'xtream' */
    defaultMode: 'demo',

    /* Varsayilan HLS kalite limiti: 'balanced' (720p) | 'low' (480p) | 'auto' (Sinirsiz) */
    qualityMode: 'balanced',

    /* M3U / M3U8 Liste Adresi (Acik kaynak Turkiye FTA listesi on tanimlidir) */
    m3uUrl: 'https://iptv-org.github.io/iptv/countries/tr.m3u',

    /* Xtream Codes API Bilgileri (defaultMode: 'xtream' secilirse otomatik yuklenir) */
    xtream: {
        host: '',       /* Ornek: 'http://sunucu.example.com:8080' */
        username: '',   /* Kullanici adiniz */
        password: '',   /* Sifreniz */
        format: 'm3u8'  /* 'm3u8' (HLS - Orsay'da onerilen) veya 'ts' (MPEG-TS) */
    },

    /* Dahili Ucretsiz Resmi Turk TV Kanallari (2014 Orsay http:// 720p uyumlu) */
    demoChannels: [
        /* --- Ulusal (8) --- */
        {
            id: 'tr_trt1',
            name: 'TRT 1',
            group: 'Ulusal',
            url: 'http://tv-trt1.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_atv',
            name: 'ATV',
            group: 'Ulusal',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/atv/atv_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_kanald',
            name: 'Kanal D',
            group: 'Ulusal',
            url: 'http://demiroren.daioncdn.net/kanald/kanald.m3u8?app=kanald_web&ce=3',
            logo: ''
        },
        {
            id: 'tr_startv',
            name: 'Star TV',
            group: 'Ulusal',
            url: 'http://dogus.daioncdn.net/startv/startv_720p.m3u8?app=a20ac41e-bdc3-4aa1-934d-26b484480ac9&ce=3&sid=8l4w3lst4co5',
            logo: ''
        },
        {
            id: 'tr_now',
            name: 'NOW',
            group: 'Ulusal',
            url: 'http://uycyyuuzyh.turknet.ercdn.net/nphindgytw/nowtv/nowtv_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_tv8',
            name: 'TV8',
            group: 'Ulusal',
            url: 'http://tv8.daioncdn.net/tv8/tv8.m3u8?app=7ddc255a-ef47-4e81-ab14-c0e5f2949788&ce=3',
            logo: ''
        },
        {
            id: 'tr_a2tv',
            name: 'A2 TV',
            group: 'Ulusal',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/a2tv/a2tv_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_beyaztv',
            name: 'Beyaz TV',
            group: 'Ulusal',
            url: 'http://beyaztv-live.daioncdn.net/beyaztv/beyaztv_720p.m3u8',
            logo: ''
        },

        /* --- Haber (5) --- */
        {
            id: 'tr_trthaber',
            name: 'TRT Haber',
            group: 'Haber',
            url: 'http://tv-trthaber.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_ntv',
            name: 'NTV',
            group: 'Haber',
            url: 'http://dogus.daioncdn.net/ntv/ntv.m3u8?app=ntv_web',
            logo: ''
        },
        {
            id: 'tr_ahaber',
            name: 'A Haber',
            group: 'Haber',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/ahaber/ahaber_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_halktv',
            name: 'Halk TV',
            group: 'Haber',
            url: 'http://halktv-live.daioncdn.net/halktv/halktv.m3u8',
            logo: ''
        },
        {
            id: 'tr_trtworld',
            name: 'TRT World',
            group: 'Haber',
            url: 'http://tv-trtworld.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },

        /* --- Spor (3) --- */
        {
            id: 'tr_trtspor',
            name: 'TRT Spor',
            group: 'Spor',
            url: 'http://tv-trtspor1.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_trtsporyildiz',
            name: 'TRT Spor Yildiz',
            group: 'Spor',
            url: 'http://trt.daioncdn.net/trtspor-yildiz/master.m3u8?app=web&platform=trtspor',
            logo: ''
        },
        {
            id: 'tr_aspor',
            name: 'A Spor',
            group: 'Spor',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/aspor/aspor_720p.m3u8',
            logo: ''
        },

        /* --- Belgesel & Kultur (2) --- */
        {
            id: 'tr_trtbelgesel',
            name: 'TRT Belgesel',
            group: 'Belgesel & Kultur',
            url: 'http://tv-trtbelgesel.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_trt2',
            name: 'TRT 2',
            group: 'Belgesel & Kultur',
            url: 'http://tv-trt2.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },

        /* --- Cocuk (3) --- */
        {
            id: 'tr_trtcocuk',
            name: 'TRT Cocuk',
            group: 'Cocuk',
            url: 'http://tv-trtcocuk.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_minikacocuk',
            name: 'Minika Cocuk',
            group: 'Cocuk',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/minikago_cocuk/minikago_cocuk_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_minikago',
            name: 'Minika Go',
            group: 'Cocuk',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/minikago/minikago_720p.m3u8',
            logo: ''
        },

        /* --- Muzik (1) --- */
        {
            id: 'tr_trtmuzik',
            name: 'TRT Muzik',
            group: 'Muzik',
            url: 'http://tv-trtmuzik.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        }
    ]
};
