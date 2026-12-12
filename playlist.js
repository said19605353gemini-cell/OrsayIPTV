/**
 * Orsay IPTV - On Tanimli Kaynak ve Liste Ayarlari (Saf ES5)
 *
 * ByteFixRepairs2026.m3u listesinden 2014 Samsung Orsay TV (http:// + 720p) uyumlu
 * olarak dogrulanmis 117 adet canli TV kanali dahili olarak yuklu gelir.
 *
 * TV uzerinden Mavi (D) tusuna basarak:
 * - Kendi M3U veya Xtream Codes listenizi girebilir,
 * - "Manuel Ekle" sekmesinden tek tek kanal ekleyebilir,
 * - "HLS Kalite Limiti" ile Wi-Fi hiziniza gore tampon/bit hizi ayarlayabilirsiniz.
 */
window.ORSAY_IPTV_CONFIG = {
    defaultMode: 'demo',
    qualityMode: 'balanced',
    presetKickUrl: 'http://tr-tv.merihfiliz.workers.dev/tr-tv.m3u',
    m3uUrl: 'https://gist.githubusercontent.com/ByteFixRepairs/194e9e3a08075befa1703f02d4af82ad/raw/ByteFixRepairsTurkIPTV.m3u',
    xtream: {
        host: '',
        username: '',
        password: '',
        format: 'm3u8'
    },
    demoChannels: [
        {
            id: 'tr_1',
            name: 'TRT 1',
            group: 'Ulusal',
            url: 'http://tv-trt1.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_2',
            name: 'ATV',
            group: 'Ulusal',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/atv/atv_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_3',
            name: 'Star TV',
            group: 'Ulusal',
            url: 'http://dygvideo.dygdigital.com/live/hls/startv4puhu?m3u8',
            logo: ''
        },
        {
            id: 'tr_4',
            name: 'Kanal D',
            group: 'Ulusal',
            url: 'http://live.duhnet.tv/S2/HLS_LIVE/kanalddainp/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_5',
            name: 'Kanal 7',
            group: 'Ulusal',
            url: 'http://kanal7-live.daioncdn.net/kanal7/kanal7.m3u8',
            logo: ''
        },
        {
            id: 'tr_6',
            name: 'FLASH HABER',
            group: 'Genel',
            url: 'http://flashhaber-live.ercdn.net/flashhaber/flashhaber.m3u8',
            logo: ''
        },
        {
            id: 'tr_7',
            name: 'A2',
            group: 'Eglence',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/a2tv/a2tv_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_8',
            name: 'TEVE2',
            group: 'Eglence',
            url: 'http://live.duhnet.tv/S2/HLS_LIVE/teve2np/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_9',
            name: 'TRT Haber',
            group: 'Haber',
            url: 'http://tv-trthaber.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_10',
            name: 'Beyaz TV',
            group: 'Haber',
            url: 'http://beyaztv-live.daioncdn.net/beyaztv/beyaztv_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_11',
            name: 'Halk TV',
            group: 'Haber',
            url: 'http://halktv-live.daioncdn.net/halktv/halktv.m3u8',
            logo: ''
        },
        {
            id: 'tr_12',
            name: 'CNBC-E',
            group: 'Haber',
            url: 'http://hnpsechtsc.turknet.ercdn.net/xpnvudnlsv/cnbc-e/cnbc-e.m3u8',
            logo: ''
        },
        {
            id: 'tr_13',
            name: 'Ekol Haber',
            group: 'Haber',
            url: 'http://ekoltv-live.ercdn.net/ekoltv/ekoltv.m3u8',
            logo: ''
        },
        {
            id: 'tr_14',
            name: 'TBMM TV',
            group: 'Haber',
            url: 'http://meclistv-live.ercdn.net/meclistv/meclistv.m3u8',
            logo: ''
        },
        {
            id: 'tr_15',
            name: 'Guneydogu TV',
            group: 'Haber',
            url: 'http://edge1.socialsmart.tv/gtv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_16',
            name: 'Bursa AS TV',
            group: 'Haber',
            url: 'http://live.artidijitalmedya.com/artidijital_astv/astv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_17',
            name: 'TürkHaber',
            group: 'Haber',
            url: 'http://edge1.socialsmart.tv/turkhaber/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_18',
            name: 'Life TV',
            group: 'Haber',
            url: 'http://live.artidijitalmedya.com/artidijital_lifetv/lifetv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_19',
            name: 'Haber61 TV',
            group: 'Haber',
            url: 'http://cdn-haber61tv.yayin.com.tr/haber61tv/smil:haber61tv.smil/index.m3u8',
            logo: ''
        },
        {
            id: 'tr_20',
            name: 'Kanal Plus',
            group: 'Haber',
            url: 'http://live.artidijitalmedya.com/artidijital_kanalplus/kanalplus/mpeg/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_21',
            name: 'TRT Belgesel',
            group: 'Belgesel',
            url: 'http://tv-trtbelgesel.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_22',
            name: 'TRT 2',
            group: 'Eglence',
            url: 'http://tv-trt2.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_23',
            name: 'Cine 1 TV',
            group: 'Eglence',
            url: 'http://canliyayin.cine1.com.tr/memfs/cbaef080-a742-4644-9e9e-2b9f6a5103c3.m3u8',
            logo: ''
        },
        {
            id: 'tr_24',
            name: 'Ciftci TV',
            group: 'Eglence',
            url: 'http://live.artidijitalmedya.com/artidijital_ciftcitv/ciftcitv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_25',
            name: 'Tivi 6',
            group: 'Eglence',
            url: 'http://live.artidijitalmedya.com/artidijital_tivi6/tivi6/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_26',
            name: 'Bric ve Satranc TV',
            group: 'Eglence',
            url: 'http://139.162.182.79/live/test/index.m3u8',
            logo: ''
        },
        {
            id: 'tr_27',
            name: 'Tempo TV',
            group: 'Eglence',
            url: 'http://live.artidijitalmedya.com/artidijital_tempotv/tempotv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_28',
            name: 'Vuslat TV',
            group: 'Eglence',
            url: 'http://live.artidijitalmedya.com/artidijital_vuslattv/vuslattv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_29',
            name: 'Tabii TV',
            group: 'Film',
            url: 'http://ceokzokgtd.erbvr.com/tabiitv/tabiitv_1080p.m3u8?sid=IUlyczhCBES7nvvwJSIycw&bvr_flags=10&bvr_ch=tabiitv&bvr_bw=2800000',
            logo: ''
        },
        {
            id: 'tr_30',
            name: 'Film Screen HD',
            group: 'Film',
            url: 'http://edge-e3.evrideo.tv/f2dcbecf-5af0-47db-a82e-032112050a23_1000027346_HLS/manifest.m3u8',
            logo: ''
        },
        {
            id: 'tr_31',
            name: 'Dizi TV',
            group: 'Film',
            url: 'http://playlist.fasttvcdn.com/pl/rfrk9821hdy9dayo8wfyha/dizi-tv/playlist/0.m3u8',
            logo: ''
        },
        {
            id: 'tr_32',
            name: 'Luys TV',
            group: 'Kultur',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtpayqrfkgirxelive/broadcast_5e91c5ac96898.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_33',
            name: 'Kanal Urfa',
            group: 'Kultur',
            url: 'http://edge1.socialsmart.tv/kanalurfa/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_34',
            name: 'Metropol TV',
            group: 'Kultur',
            url: 'http://edge1.socialsmart.tv/metropoltv/smil/metropoltv/bant1/chunks.m3u8?app=supersatforum',
            logo: ''
        },
        {
            id: 'tr_35',
            name: 'UrFanatik TV',
            group: 'Kultur',
            url: 'http://live.artidijitalmedya.com/artidijital_urfanatiktv/urfanatiktv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_36',
            name: 'Fortuna TV',
            group: 'Yasam Tarzi',
            url: 'http://edge1.socialsmart.tv/ftvturk/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_37',
            name: 'Aksu TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_aksutv/aksutv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_38',
            name: 'Er TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_ertv_new/ertv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_39',
            name: 'ES TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_estv/estv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_40',
            name: 'ETV Kayseri',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_etv/etv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_41',
            name: 'ETV Manisa',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/manisaetv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_42',
            name: 'Hunat TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_hunattv/hunattv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_43',
            name: 'Icel TV',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/iceltv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_44',
            name: 'Kanal 12',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanal12/kanal12/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_45',
            name: 'Kanal 15',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanal15/kanal15/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_46',
            name: 'Kanal 23',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanal23/kanal23/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_47',
            name: 'Kanal 26',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanal26/kanal26/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_48',
            name: 'Kanal 32',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/kanal32/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_49',
            name: 'Kanal 33',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/kanal33/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_50',
            name: 'KANAL 58',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanal58/kanal58/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_51',
            name: 'Kanal Firat',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanalfirat/kanalfirat/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_52',
            name: 'Kanal V',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kanalv/kanalv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_53',
            name: 'Kay TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kaytv/kaytv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_54',
            name: 'Kent Türk TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_kentturktv/kentturktv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_55',
            name: 'Kocaeli TV',
            group: 'Genel',
            url: 'http://edge.taksimbilisim.com/kocaelitv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_56',
            name: 'Konya Olay TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_konyaolaytv/konyaolaytv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_57',
            name: 'Line TV',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/linetv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_58',
            name: 'Mavi Karadeniz MK TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_mavikaradeniz/mavikaradeniz/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_59',
            name: 'Mercan TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_mercantv/mercantv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_60',
            name: 'MTurk TV',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/muglaturk/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_61',
            name: 'Ton TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_tontv/tontv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_62',
            name: 'TV 1',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/tv1/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_63',
            name: 'TV 41',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_tv41/tv41/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_64',
            name: 'TV 52',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/tv52/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_65',
            name: 'TV 264',
            group: 'Genel',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtdxkkitgbrckilive/broadcast_5ee244263fd6d.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_66',
            name: 'Urfa Natik TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_urfanatiktv/urfanatiktv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_67',
            name: 'Van 65 TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_van65/van65/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_68',
            name: 'ATV Alanya',
            group: 'Genel',
            url: 'http://cdn-alanyatv.yayin.com.tr/alanyatv/alanyatv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_69',
            name: 'Cay TV',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/caytv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_70',
            name: 'Sun RTV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_sunrtv/sunrtv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_71',
            name: 'Deniz Postası TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_denizpostasi/denizpostasi/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_72',
            name: 'Altas TV',
            group: 'Genel',
            url: 'http://edge1.socialsmart.tv/altastv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_73',
            name: 'Anadolu Net TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_anadolunet/anadolunet/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_74',
            name: 'ARAS TV',
            group: 'Genel',
            url: 'http://1.rtmp.org/tv217/yayin.stream/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_75',
            name: 'Afroturk TV',
            group: 'Genel',
            url: 'http://edge.socialsmart.tv/naturaltv/bant1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_76',
            name: 'Olay Turk TV',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_olayturk/olayturk/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_77',
            name: 'Sat 7 Turk',
            group: 'Genel',
            url: 'http://live.artidijitalmedya.com/artidijital_sat7turk/sat7turk/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_78',
            name: 'Mekke TV Canli',
            group: 'Dini',
            url: 'http://live.kwikmotion.com/sbrksaquranradiolive/srpksaquranradio/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_79',
            name: 'Medine TV',
            group: 'Dini',
            url: 'http://cdn-globecast.akamaized.net/live/eds/saudi_sunnah/hls_roku/saudi_sunnah-avc1_600000=2-mp4a_145600_ara=3.m3u8',
            logo: ''
        },
        {
            id: 'tr_80',
            name: 'Semarkand TV',
            group: 'Dini',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtisvwurbfcyslive/broadcast_58d915bd40efc.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_81',
            name: 'Vav TV',
            group: 'Dini',
            url: 'http://playlist.fasttvcdn.com/pl/rfrk9821hdy9dayo8wfyha/kltr-sanat-tv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_82',
            name: 'Ikra (Diyar) TV',
            group: 'Dini',
            url: 'http://live.artidijitalmedya.com/artidijital_diyartv/diyartv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_83',
            name: 'Rehber TV',
            group: 'Dini',
            url: 'http://cdn4.yayin.com.tr/rehbertv/tracks-v1a1/mono.m3u8',
            logo: ''
        },
        {
            id: 'tr_84',
            name: 'Mukabele TV',
            group: 'Dini',
            url: 'http://playlist.fasttvcdn.com/pl/rfrk9821hdy9dayo8wfyha/mukabele-tv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_85',
            name: 'A Spor',
            group: 'Spor',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/aspor/aspor_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_86',
            name: 'TRT Spor Yildiz',
            group: 'Spor',
            url: 'http://tv-trtspor2.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_87',
            name: 'HT Spor',
            group: 'Spor',
            url: 'http://ciner-live.ercdn.net/htspor/htspor.m3u8',
            logo: ''
        },
        {
            id: 'tr_88',
            name: 'Ekol Sports',
            group: 'Spor',
            url: 'http://ekoltv-live.ercdn.net/ekolsport/ekolsport.m3u8',
            logo: ''
        },
        {
            id: 'tr_89',
            name: 'TJK TV',
            group: 'Spor',
            url: 'http://tjktv-live.tjk.org/tjktv.m3u8',
            logo: ''
        },
        {
            id: 'tr_90',
            name: 'TRT Muzik',
            group: 'Muzik',
            url: 'http://tv-trtmuzik.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_91',
            name: 'Power TV',
            group: 'Muzik',
            url: 'http://live.artidijitalmedya.com/artidijital_powertv/powertv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_92',
            name: 'Powerturk TV',
            group: 'Muzik',
            url: 'http://live.artidijitalmedya.com/artidijital_powerturktv/powerturktv/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_93',
            name: 'Powerturk Taptaze',
            group: 'Muzik',
            url: 'http://livetv.powerapp.com.tr/pturktaptaze/taptaze.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_94',
            name: 'Powerturk Slow',
            group: 'Muzik',
            url: 'http://livetv.powerapp.com.tr/pturkslow/slow.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_95',
            name: 'Powerturk Akustik',
            group: 'Muzik',
            url: 'http://livetv.powerapp.com.tr/pturkakustik/akustik.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_96',
            name: 'Power Love',
            group: 'Muzik',
            url: 'http://livetv.powerapp.com.tr/plove/love.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_97',
            name: 'Power Dance',
            group: 'Muzik',
            url: 'http://livetv.powerapp.com.tr/dance/dance.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_98',
            name: 'Number 1 TV',
            group: 'Muzik',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtkgeuihrlfwlive/broadcast_5c9e17cd59e8b.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_99',
            name: 'Number 1 Turk',
            group: 'Muzik',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtkgeuihrlfwlive/broadcast_5c9e187770143.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_100',
            name: 'Number 1 Dance',
            group: 'Muzik',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtkgeuihrlfwlive/u_stream_5c9e2aa8acf44_1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_101',
            name: 'Number 1 Damar',
            group: 'Muzik',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtkgeuihrlfwlive/u_stream_5c9e198784bdc_1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_102',
            name: 'Number 1 Ask',
            group: 'Muzik',
            url: 'http://b01c02nl.mediatriple.net/videoonlylive/mtkgeuihrlfwlive/u_stream_5c9e18f9cea15_1/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_103',
            name: 'Dream Turk',
            group: 'Muzik',
            url: 'http://live.duhnet.tv/S2/HLS_LIVE/dreamturknp/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_104',
            name: 'Disney Jr.',
            group: 'Cocuk',
            url: 'http://saran-live.ercdn.net/disneyjunior/index.m3u8',
            logo: ''
        },
        {
            id: 'tr_105',
            name: 'Minika Cocuk',
            group: 'Cocuk',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/minikago_cocuk/minikago_cocuk_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_106',
            name: 'TRT Cocuk',
            group: 'Cocuk',
            url: 'http://tv-trtcocuk.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_107',
            name: 'TRT Diyanet Cocuk',
            group: 'Cocuk',
            url: 'http://tv-trtdiyanetcocuk.medya.trt.com.tr/master.m3u8',
            logo: ''
        },
        {
            id: 'tr_108',
            name: 'Baby TV',
            group: 'Cocuk - Yurt Disi',
            url: 'http://saran-live.ercdn.net/babytv/index.m3u8',
            logo: ''
        },
        {
            id: 'tr_109',
            name: 'Euro D',
            group: 'Ulusal - Yurt Disi',
            url: 'http://live.duhnet.tv/S2/HLS_LIVE/eurodnp/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_110',
            name: 'NDR TV',
            group: 'Yurt Disi',
            url: 'http://mcdn.ndr.de/ndr/hls/ndr_fs/ndr_nds/master.m3u8',
            logo: ''
        },
        {
            id: 'tr_111',
            name: 'Tagesschau TV',
            group: 'Yurt Disi',
            url: 'http://tagesschau-live.ard-mcdn.de/tagesschau/live/hls/de/master.m3u8',
            logo: ''
        },
        {
            id: 'tr_112',
            name: 'Mekameleen TV',
            group: 'Yurt Disi',
            url: 'http://mn-nl.mncdn.com/mekameleen/smil:mekameleentv.smil/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_113',
            name: 'Elsharq TV',
            group: 'Yurt Disi',
            url: 'http://mn-nl.mncdn.com/elsharq_live/live/playlist.m3u8',
            logo: ''
        },
        {
            id: 'tr_114',
            name: 'Syria TV',
            group: 'Yurt Disi',
            url: 'http://live.kwikmotion.com/syriatvlive/syriatv.smil/playlist_dvr.m3u8',
            logo: ''
        },
        {
            id: 'tr_115',
            name: 'TRT World',
            group: 'Yurt Disi',
            url: 'http://tv-trtworld.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        },
        {
            id: 'tr_116',
            name: 'A Haber',
            group: 'Haber',
            url: 'http://rnttwmjcin.turknet.ercdn.net/lcpmvefbyo/ahaber/ahaber_720p.m3u8',
            logo: ''
        },
        {
            id: 'tr_117',
            name: 'TRT Spor',
            group: 'Spor',
            url: 'http://tv-trtspor1.medya.trt.com.tr/master_720.m3u8',
            logo: ''
        }
    ]
};
