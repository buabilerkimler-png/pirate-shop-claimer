# Pirate Shop Claimer

[English](README.md) | **Türkçe**

Fortnite'ın web Eşya Mağazası'nı (`fortnite.com/item-shop`) tarayan tarayıcı eklentisi. Zaten sahip olduğun, ücretli ve ücretsiz (`0 V-Papel`) eşyaları birbirinden ayırır; Pirate Shop erişimin etkinken henüz alınmamış tüm ücretsiz eşyaları paralel sekmelerde alır.

**Zen Browser / Firefox** (Manifest V2) ve **Chrome / Edge / Brave** (Manifest V3) ile çalışır.

## Özellikler

- **Tam mağaza taraması:** Ana mağaza sayfasını, yatay kaydırılan bölümleri, "Show More" (Daha Fazla Göster) bölümlerini ve Jam Tracks (`/item-shop/jam-tracks`) gibi alt sayfaları tarar.
- **Alım öncesi döküm:** Herhangi bir alım başlamadan önce eşyaları `Unclaimed` (Alınmamış), `Claimed` (Alınmış), `Owned` (Sahip Olunan), `Paid` (Ücretli) ve `Failed` (Başarısız) olarak sayar ve listeler. Bir kategorideki eşyaları görmek için paneldeki sayaca tıkla.
- **Önce paketler:** Paketleri tekil eşyalardan önce alır; böylece paketin içindeki eşyalar ikinci kez işlenmez.
- **Paralel sekme havuzu:** `1` görünür sekmeden `25`, `50` veya `100` paralel arka plan sekmesine kadar ayarlanabilir. Başarısız eşyaları otomatik olarak yeniden dener ve sekmeleri gruplar hâlinde kapatır.
- **0 V-Papel güvenlik koruması:** Yalnızca `0 V-Papel` / `Ücretsiz` olduğu doğrulanan satın alma ve onay düğmelerine tıklar, gerçek parayla satılan paketleri ve hediye düğmelerini atlar, V-Papel bakiyen düşerse hemen durur.
- **İki dilde mağaza algılama:** Eklentinin arayüzü İngilizcedir; Fortnite web mağazasının hem İngilizce hem Türkçe etiketlerini otomatik olarak algılar (`Owned` / `VAR`, `Free` / `ÜCRETSİZ`).

## Kurulum

Bu depoyu indir veya klonla, ardından tarayıcına uygun klasörü yükle:

### Zen Browser / Firefox

1. `about:debugging#/runtime/this-firefox` adresini aç.
2. **Load Temporary Add-on...** (Geçici Eklenti Yükle) düğmesine tıkla.
3. `extension/firefox/manifest.json` dosyasını seç.

### Chrome / Edge / Brave

1. `chrome://extensions` adresini aç (Edge için `edge://extensions`, Brave için `brave://extensions`).
2. Sağ üstteki **Developer mode** (Geliştirici modu) seçeneğini etkinleştir.
3. **Load unpacked** (Paketlenmemiş öğe yükle) düğmesine tıkla ve `extension/chromium` klasörünü seç.

## Kullanım

1. Önce oyun içinde Pirate Token'ını etkinleştir.
2. `https://www.fortnite.com/item-shop` adresini aç ve Epic Games hesabına giriş yap.
3. Paneli açmak için sağ alt köşedeki Pirate Token simgesine tıkla.
4. İstediğin paralel sekme sayısını seç ve **Scan Shop** (Mağazayı Tara) düğmesine tıkla.
5. Sayıları kontrol et, ardından **Start Claiming** (Almaya Başla) düğmesine tıkla. İstediğin an `Esc` tuşuna veya **Stop** (Durdur) düğmesine basarak işlemi iptal edebilir ve tüm çalışan sekmeleri kapatabilirsin.

## Performans Notu (50 / 100 Sekme)

- Çoğu bilgisayar için önerilen varsayılan değer **25 sekmedir**.
- **50 sekme** ve **100 sekme**, büyük mağazalarda işlemi belirgin biçimde hızlandırır; ancak yüksek miktarda RAM gerektirir ve Epic Games'in geçici istek sınırlamasına yol açabilir (yeniden deneme aşaması bunu otomatik olarak ele alır). Tarayıcın yavaşlarsa `10` veya `25` sekme kullan.

## Proje Yapısı

```text
pirate-shop-claimer/
├── extension/
│   ├── firefox/      # Manifest V2 (Zen Browser ve Firefox)
│   └── chromium/     # Manifest V3 (Chrome, Edge, Brave)
├── LICENSE
├── README.md
└── README.tr.md
```

## Sorumluluk Reddi

Bu, resmî olmayan, açık kaynaklı bir tarayıcı otomasyon aracıdır; Epic Games veya Fortnite ile bağlantılı değildir, onlar tarafından desteklenmez veya onaylanmaz. Tamamen yerel olarak tarayıcında çalışır; kimlik bilgilerini toplamaz ve harici sunuculara veri göndermez. Kullanım riski sana aittir.

## Lisans

MIT — ayrıntılar için [LICENSE](LICENSE) dosyasına bak.
