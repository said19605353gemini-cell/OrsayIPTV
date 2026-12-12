# Orsay IPTV — Samsung UE48H5203AWXTK (2014 H-Serisi) Canlı IPTV Uygulaması

**Samsung UE48H5203AWXTK** (2014 H-Serisi) başta olmak üzere Tizen öncesi **Samsung Orsay OS** (2013–2014 Smart Hub) televizyonlar için sıfırdan geliştirilmiş, saf **ES5 JavaScript** ve donanım hızlandırmalı **SEF Player** tabanlı canlı IPTV uygulamasıdır.

> **Önemli Bilgi:** Samsung 2014 H-serisi televizyonlar Tizen OS değil **Orsay OS** kullanır. Bu proje modern Tizen `.wgt` / `avplay` API'leri yerine doğrudan Orsay `$MANAGER_WIDGET` ve `SAMSUNG-INFOLINK-SEF` arayüzleri hedeflenerek yazılmıştır.

---

## Öne Çıkan Özellikler

- **Kutudan Çıktığı Gibi 113 Ücretsiz Türk TV Kanalı:** İlk açılışta hiçbir ayar gerektirmeden `http://` + HLS v3 (MPEG-TS) uyumlu şifresiz kanallar hazır gelir.
- **Açılışta Büyük Kare Kutucuklar Ekranı:** Uygulama açıldığında doğrudan USB içindeki her `.m3u` dosyası (`Tum_Kanallar_113.m3u`, `Ulusal_TV.m3u`, `Haber_TV.m3u`, `Spor_TV.m3u`, `Belgesel_Cocuk.m3u`, `Muzik_Eglence.m3u`, `Yerel_Genel.m3u`) ve GitHub [`lists/crclist.txt`](lists/crclist.txt) içindeki listeler büyük **kare kutucuklar** olarak ekrana gelir; bir kutucuğa tıkladığınızda o listenin kanalları açılır (`RETURN` ile tekrar kutucuklara dönülür). Yeni `.m3u` eklediğinizde [`usb_listeleri_tara.bat`](usb_listeleri_tara.bat) dosyasına çift tıklamanız yeterlidir.
- **M3U / M3U8 URL Desteği:** Büyük kanallı listelerde TV'yi dondurmayan parçalı (chunked) M3U ayrıştırıcı (`group-title`, `#EXTGRP`, `tvg-name`, `tvg-logo`, yönlendirmeli M3U desteği).
- **Xtream Codes API Desteği:** Sunucu adresi + Kullanıcı adı + Şifre ile otomatik kategori ve canlı kanal çekme (`HLS .m3u8` ve `MPEG-TS .ts` seçimi).
- **Sanal Liste (Virtual Scroll) Mimarisi:** 10.000+ kanallı listelerde bile yalnızca görünen satırları (10 kategori + 9 kanal DOM yuvası) güncelleyerek 2014 TV RAM sınırına takılmadan akıcı çalışır.
- **Canlı Ön İzleme + Tam Ekran OSD:** İlk `OK` basışında sağ üst pencerede ön izleme başlatır, ikinci `OK` basışında tam ekrana geçer (`16:9` / `4:3` oran değiştirme ve otomatik gizlenen OSD).
- **Favoriler, Arama ve Numara ile Geçiş:** `Sarı` tuşla favori ekleme/çıkarma, `Kırmızı` tuşla Türkçe ekran klavyesi (OSK) üzerinden kanal arama, `0-9` tuşlarıyla doğrudan kanal numarasına atlama.
- **Kalıcı Hafıza:** Ayarlarınız ve favori kanallarınız TV'nin dahili `FileSystem` alanına (`localStorage` yedekli) kaydedilir.

---

## Dahili Ücretsiz Kanallar (113 Kanal)

Uygulama varsayılan `Ucretsiz TV (TR)` modunda 2014 Samsung Orsay (`http://` + HLS v3) uyumlu **113 adet** Türk ve uluslararası şifresiz kanalla açılır (`ByteFixRepairs2026`, `Free-TV/IPTV` ve `Zek` listelerinden ayıklanmış; ayri ses izi/HLS v7 fMP4 nedeniyle ses codec hatası veren kanallar temizlenmiştir).

Öne çıkan kanallardan bazıları: `TRT 1`, `ATV`, `Star TV`, `Kanal D`, `Now TV`, `TV8`, `Kanal 7`, `A2`, `TEVE2`, `Beyaz TV`, `TRT Haber`, `NTV`, `Halk TV`, `A Haber`, `CNBC-E`, `TBMM TV`, `TRT Spor`, `TRT Spor Yıldız`, `A Spor`, `HT Spor`, `TRT Belgesel`, `TRT 2`, `TRT Çocuk`, `Minika Çocuk`, `Minika Go`, `TRT Müzik`, `KRAL Pop TV`, `Dream Türk`, `Power TV`, `TRT EBA İlkokul`, `TRT EBA Lise`.

> **Not:** Kanallar 2014 Samsung Orsay TV'nin eski TLS sınırlamalarına takılmaması için `http://` HLS akışlarıyla eklenmiştir. İleride bir yayıncı linki değişirse `playlist.js` dosyasından güncelleyebilir veya kendi M3U/Xtream listenizi girebilirsiniz.

---

## 1. GitHub'dan Dinamik Liste Ekleme (`lists/crclist.txt`) ve Kendi Listenizi Girme

### Yöntem 0 — USB İçindeki `.m3u` Dosyaları ve GitHub `lists/crclist.txt` ile Otomatik Kare Kutucuklar
`lists/` klasörünün içinde kategorilere ayrılmış **7 adet hazır `.m3u` dosyası** (`Tum_Kanallar_113.m3u`, `Ulusal_TV.m3u`, `Haber_TV.m3u`, `Spor_TV.m3u`, `Belgesel_Cocuk.m3u`, `Muzik_Eglence.m3u`, `Yerel_Genel.m3u`) bulunur. Uygulama TV'den açıldığında her biri üst kısımda ayrı bir **kare kutucuk** olarak görünür; kutucuğa tıkladığınızda o `.m3u` dosyası doğrudan açılır.

**USB'ye yeni `.m3u` dosyası eklemek için:**
1. Kendi `.m3u` / `.m3u8` dosyanızı USB'deki `OrsayIPTV/lists/` klasörüne (veya `OrsayIPTV/` içine) kopyalayın.
2. Bilgisayarda [`usb_listeleri_tara.bat`](usb_listeleri_tara.bat) dosyasına çift tıklayın — tüm `.m3u` dosyalarını otomatik bulup `lists/crclist.txt` içine ekler.
3. USB'yi TV'ye takıp uygulamayı açtığınızda her dosya kendi kare kutucuğuyla ekranda hazır olur.

Alternatif olarak GitHub üzerindeki [`lists/crclist.txt`](lists/crclist.txt) dosyasına yeni satır ekleyerek de TV'ye yeni kutucuk gönderebilirsiniz:
```text
# 1) Buton adı + URL
Spor Listem|https://github.com/kullanici/repo/releases/download/v1/spor.m3u

# 2) Doğrudan URL (buton adı dosya adından otomatik üretilir)
https://github.com/said19605353gemini-cell/OrsayIPTV/releases/download/asdaasdasd/ByteFixRepairs2026.m3u

# 3) Aynı lists/ klasörüne yüklediğiniz .m3u dosyasının adı
yeni_liste.m3u
```

### Yöntem A — Bilgisayardan (`playlist.js`)
Kumandayla uzun URL veya şifre yazmak istemiyorsanız TV'ye göndermeden önce [`playlist.js`](playlist.js) dosyasını düzenleyebilirsiniz:

```javascript
// M3U örneği:
window.ORSAY_IPTV_CONFIG = {
    defaultMode: 'm3u',
    m3uUrl: 'http://saglayiciniz.com/get.php?username=KULLANICI&password=SIFRE&type=m3u_plus&output=hls',
    xtream: { host: '', username: '', password: '', format: 'm3u8' },
    demoChannels: [ /* ... */ ]
};
```

```javascript
// Xtream Codes örneği:
window.ORSAY_IPTV_CONFIG = {
    defaultMode: 'xtream',
    m3uUrl: '',
    xtream: {
        host: 'http://sunucu.example.com:8080',
        username: 'kullanici_adiniz',
        password: 'sifreniz',
        format: 'm3u8' // 'm3u8' veya 'ts'
    },
    demoChannels: [ /* ... */ ]
};
```

### Yöntem B — TV Ekranından (Mavi Tuş)
1. Uygulama açıkken kumandadaki **Mavi (D)** (veya **Tools**) tuşuna basın.
2. Üst sekmeden:
   - **M3U URL** veya **Xtream Codes** seçip tüm listenizi yükleyebilir,
   - **+ Manuel Ekle** sekmesinden tek tek kanal ekleyebilirsiniz (`Kanal Adi`, `Kategori`, `Yayin Adresi`) — eklediğiniz kanallar TV hafızasında kalıcı olarak saklanır ve tüm listelere otomatik eklenir.
3. **M3U URL** veya **Ucretsiz TV** sekmesindeki **HLS Kalite Limiti** alanından bağlantınıza göre `Dengeli 720p (Onerilen)`, `Dusuk Ag (480p - En Az Donma)` veya `Orijinal` seçebilirsiniz.

---

## 2. Samsung UE48H5203AWXTK'ye Kurulum

### Yöntem 1: Develop Hesabı ile Ağ Üzerinden Kurulum (Önerilen ve Kalıcı)

Bu yöntem uygulamayı doğrudan TV'nin dahili hafızasına kurar; kurulumdan sonra bilgisayarı kapatabilirsiniz. *(PC ve TV aynı modemde olmalıdır.)*

#### Adım 1: `.zip` Paketi Oluşturun
1. Bu klasörün **içindeki** tüm dosya ve klasörleri (`index.html`, `config.xml`, `widget.info`, `playlist.js`, `css/`, `js/`, `images/`) seçip `OrsayIPTV.zip` olarak sıkıştırın.
   - **Dikkat:** Zip'i açtığınızda doğrudan `config.xml` görünmelidir; içinde fazladan üst klasör olmamalıdır.
2. `OrsayIPTV.zip` dosyasını boş bir klasöre (ör. `C:\tvkur\`) koyun ve sağ tık → **Özellikler** üzerinden tam **bayt** boyutunu not alın.

#### Adım 2: `widgetlist.xml` Oluşturun ve 80 Portundan Yayınlayın
Aynı klasöre (`C:\tvkur\widgetlist.xml`) aşağıdaki dosyayı kaydedin (`BURAYA_BAYT_BOYUTU` ve `BILGISAYAR_IP` alanlarını değiştirin):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<rsp stat="ok">
    <list>
        <widget id="OrsayIPTV">
            <title>Orsay IPTV</title>
            <compression type="zip" size="BURAYA_BAYT_BOYUTU"/>
            <description>Samsung H-Serisi Canli IPTV</description>
            <download>http://BILGISAYAR_IP/OrsayIPTV.zip</download>
        </widget>
    </list>
</rsp>
```

Yönetici olarak PowerShell/CMD açıp **80 portunda** yerel HTTP sunucusu başlatın:
```powershell
cd C:\tvkur
python -m http.server 80
```
*(Windows Güvenlik Duvarı sorarsa erişime izin verin. Tarayıcıdan `http://BILGISAYAR_IP/widgetlist.xml` açılıyorsa hazırdır.)*

#### Adım 3: TV'den Senkronize Edin
1. TV kumandasından **MENU → Smart Hub → Samsung Account → Oturum Aç** bölümüne girin.
2. Kullanıcı adı / e-posta kısmına **`develop`** yazın (şifre isterse boş bırakın veya `000000` yazın) ve oturum açın.
3. **Smart Hub → Uygulamalar (Samsung Apps)** ekranına gelin.
4. Herhangi bir uygulamanın üstüne gelip kumandanın **OK (Enter)** tuşuna **2-3 saniye basılı tutun**.
5. Açılan menüden **IP Setting** seçip bilgisayarınızın yerel IP adresini girin.
6. Tekrar herhangi bir uygulamanın üstünde **OK** tuşuna basılı tutup **Start User App Sync** seçin.
7. Kurulum bitince TV'yi kapatıp açın; **Orsay IPTV** uygulamalarınız arasında görünecektir.

---

### Yöntem 2: USB Bellek ile Deneme

> **Not:** 2014 H-Serisi perakende yazılımlarının birçoğunda güvenlik nedeniyle USB üzerinden otomatik uygulama çalıştırma kapalıdır; görünmezse **Yöntem 1**'i kullanın.

1. USB belleği **FAT32** olarak biçimlendirin.
2. `OrsayIPTV` klasörünü olduğu gibi USB belleğin ana dizinine kopyalayın (`E:\OrsayIPTV\index.html`).
3. TV açıkken USB'yi takın ve **Smart Hub → Uygulamalarım** ekranını kontrol edin.

---

## 3. Kumanda ve PC Test Tuşları

Uygulama bilgisayarda herhangi bir modern tarayıcıda da (yerel bir HTTP sunucusu üzerinden) arayüz ve klavye testine uygundur:

| İşlev | Samsung TV Kumandası | PC Tarayıcı Test Tuşu |
| :--- | :--- | :--- |
| Yukarı / Aşağı gezinme | `Yukarı` / `Aşağı` | `Yukarı` / `Aşağı` Ok |
| Kategori ↔ Kanal ↔ Üst Butonlar | `Sol` / `Sağ` / `INFO` | `Sol` / `Sağ` Ok / `I` |
| Ön izleme / Tam ekran / Seç | `OK (Enter)` | `Enter` |
| Doğrudan Tam Ekran | `Play` | `P` |
| Yayını Durdur | `Stop` | `S` |
| Kanal Arama (OSK) | `Kırmızı (A)` | `R` veya `F1` |
| Liste Yenile / Oran (`16:9` ↔ `4:3`) | `Yeşil (B)` | `G` veya `F2` |
| Favori Ekle / Çıkar | `Sarı (C)` | `Y` / `F` veya `F3` |
| Kaynak / Ayarlar Menüsü | `Mavi (D)` / `Tools` | `B` / `M` veya `F4` |
| Hızlı Sayfa / Kanal Değiştir | `CH+` / `CH-` | `PageUp` / `PageDown` |
| Liste / Tam Ekranda Üst Butonlar & OSD | `INFO` / `OK` | `I` / `Enter` |
| Numarayla Kanal Seçimi | `0` – `9` | `0` – `9` |
| Geri / Listeye Dön / Çıkış | `RETURN` / `EXIT` | `Backspace` / `Esc` |

---

## 4. Dosya Yapısı ve Teknik Mimari

```text
OrsayIPTV/
├── index.html          # Orsay Common.API scriptleri, SEF/NNavi nesneleri, HTML iskeleti
├── config.xml          # Samsung Orsay SDK widget manifesti (1280x720)
├── widget.info         # Alpha blending ve çözünürlük tanımı
├── playlist.js         # Ön tanımlı 113 TR kanal ve M3U/Xtream ayar şablonu
├── css/
│   └── main.css        # 1280x720 sabit arayüz; video bölgesi donanım için şeffaftır
├── lists/
│   ├── crclist.txt     # Otomatik kare kutucuk dizini (USB + GitHub)
│   ├── Tum_Kanallar_113.m3u
│   ├── Ulusal_TV.m3u
│   ├── Haber_TV.m3u
│   ├── Spor_TV.m3u
│   ├── Belgesel_Cocuk.m3u
│   ├── Muzik_Eglence.m3u
│   └── Yerel_Genel.m3u
├── usb_listeleri_tara.bat # USB/lists içindeki yeni .m3u dosyalarını tarar
├── kumandayi_baslat.bat   # PC/Telefon Web Kumanda & Yayın Aynasını başlatır
├── remote/
│   ├── tv_kumanda.js   # Node.js Web Kumanda + SSDP/UPnP + HLS Proxy sunucusu
│   └── index.html      # PC ve telefon uyumlu sanal kumanda + canlı yayın aynası
├── js/
│   ├── platform.js     # Orsay TVKeyValue / Audio / FileSystem soyutlaması
│   ├── player.js       # SEF Player (0.75 koordinat ölçekleme, |COMPONENT=HLS) & HTML5
│   ├── m3u.js          # Parçalı (chunked) M3U / M3U8 ayrıştırıcı
│   ├── crclist.js      # GitHub / yerel crclist.txt okuyucu
│   ├── xtream.js       # Xtream Codes player_api.php istemcisi
│   ├── osk.js          # Kumanda yön tuşlu Türkçe ekran klavyesi
│   ├── remote.js       # TV <-> Web Kumanda kalp atışı & komut köprüsü
│   └── app.js          # Kutucuklar, sanal liste, favoriler, arama, tam ekran OSD kontrolcüsü
└── images/             # Samsung Smart Hub ikonları (106x87, 115x95, 85x70, 95x78)
```

### Orsay H-Serisi İçin Kritik Teknik Detaylar
- **Şeffaf Video Katmanı:** Orsay'da donanım videosu web sayfasının arkasında oynatıldığı için `html`, `body`, `#app` ve `#previewBox` şeffaf (`transparent`) tutulmuştur.
- **Koordinat Ölçekleme:** HTML arayüz `1280×720` iken Orsay `SEF SetDisplayArea` `960×540` uzayında çalıştığı için video koordinatları otomatik olarak `0.75` katsayısıyla ölçeklenir.
- **Saf ES5 Uyumluluğu:** 2014 TV'nin eski WebKit tarayıcısı için `let`/`const`, arrow function, template literal, `Promise`, `fetch`, CSS Grid ve CSS değişkenleri (`var()`) kesinlikle kullanılmamıştır.

---

## 5. Sorun Giderme ve Donanım Notları

1. **`https://` Linkler Açılmıyorsa:** 2014 Orsay firmware'i modern TLS 1.2/1.3 şifrelerini desteklemez. Sağlayıcınızdan mutlaka `http://` link kullanın.
2. **Donma veya Ses/Video Codec Hatası Oluyorsa:**
   - 2014 H-Serisi donanımı 1080p/720p H.264 + AAC akışlar için tasarlanmıştır (1440p@50fps, H.265/HEVC veya bazı çoklu ses izli yayınlarda takılabilir).
   - Uygulama içinden **Mavi (D) → HLS Kalite Limiti** ayarını **`Dusuk Ag (480p - En Az Donma)`** yapın.
   - Xtream kullanıyorsanız Ayarlardan yayın formatını `.m3u8` ile `.ts` arasında değiştirerek deneyin.

---

## 6. PC / Telefondan Uzaktan Kontrol ve Canlı Yayın Aynası

TV açıkken ve `OrsayIPTV` uygulaması çalışırken bilgisayardan veya telefondan TV'yi kontrol edebilir, çalan kanalı görebilir ve aynı yayını tarayıcıdan izleyebilirsiniz:

1. Bilgisayarda [`kumandayi_baslat.bat`](kumandayi_baslat.bat) dosyasına çift tıklayın (veya terminalde `node remote/tv_kumanda.js` çalıştırın).
2. Konsolda görünen yerel adresinizi (ör. `http://192.168.1.35:8787`) TV'de **Mavi (D) → Ucretsiz TV → Uzaktan Kumanda Sunucusu** alanına girin (veya [`playlist.js`](playlist.js) içindeki `remoteServerUrl` satırına yazın).
3. PC veya telefon tarayıcısından `http://192.168.1.35:8787` adresini açın:
   - **Sanal Kumanda:** Yön tuşları, `OK`, `Geri`, `Tam Ekran`, `Kutucuklar`, kanal seçimi, kutucuk açma, özel URL gönderme ve TV ses (`0–100` / `Sessiz`) kontrolü.
   - **Tarayıcı Yayın Aynası:** TV'de çalan canlı `.m3u8` yayınını tarayıcı içinde dahili proxy üzerinden oynatır.
   - **LAN TV Keşfi:** Aynı ağdaki Samsung TV'yi SSDP/UPnP ile tarar.

> **2014 H-Serisi Donanım Sınırı (Önemli):**
> - Samsung 2014 Orsay yazılımları root (`SamyGO`) veya harici HDMI Capture kartı olmadan TV'nin ham HDMI/ekran görüntüsünü ağdan dışarı vermez; bu nedenle tarayıcıda görülen görüntü, TV'nin oynattığı canlı IPTV akışının aynalanmasıdır.
> - Ayrıca 2014 H-Serisi TV'ler kapalı (standby) konumdayken Wi-Fi ağ kartını uykuya aldığı için ağ üzerinden uzaktan güç açma (Wake-on-LAN) çoğu durumda desteklenmez; TV açıkken kontrol ve kapatma yapılabilir.

---

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında paylaşılmıştır.
