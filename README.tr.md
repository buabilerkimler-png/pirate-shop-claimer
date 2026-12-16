# Pirate Shop Claimer

[English](README.md) | **Türkçe**

Fortnite'ın web sitesindeki Eşya Mağazası'nı (`fortnite.com/item-shop`) tarayan bir tarayıcı eklentisidir. Sahip olduğun, ücretli ve ücretsiz (`0 V-Papel`) eşyaları ayırır. Pirate Shop erişimin etkinse almadığın bütün ücretsiz eşyaları paralel sekmelerde alır.

**Zen Browser / Firefox** (Manifest V2) ve **Chrome / Edge / Brave** (Manifest V3) ile çalışır.

## Özellikler

- Mağazanın tamamını tarar. Ana sayfanın yanı sıra yatay kaydırılan bölümlere, "Show More" ile açılan kısımlara ve Jam Tracks (`/item-shop/jam-tracks`) gibi alt sayfalara da bakar.
- Satın almaya başlamadan önce eşyaları sayıp listeler: `Unclaimed` (alınmamış), `Claimed` (alınmış), `Owned` (sahip olunan), `Paid` (ücretli) ve `Failed` (başarısız). Paneldeki bir sayaca tıklayınca o gruptaki eşyaları görürsün.
- Tekil eşyalardan önce paketleri alır. Böylece paketin içindeki eşyalarla ikinci kez uğraşmaz.
- Sekme sayısı ayarlanabilir: `1` görünür sekmeden arka planda `25`, `50` veya `100` paralel sekmeye kadar çıkar. Alınamayan eşyaları kendiliğinden yeniden dener, sekmeleri gruplar hâlinde kapatır.
- V-Papel harcamanı önlemek için yalnızca `0 V-Papel` ya da `Ücretsiz` olduğunu doğruladığı satın alma ve onay düğmelerine tıklar. Gerçek parayla satılan paketleri ve hediye düğmelerini atlar. V-Papel bakiyen düşerse hemen durur.
- Arayüzü İngilizcedir ama mağazanın hem İngilizce hem Türkçe etiketlerini tanır (`Owned` / `VAR`, `Free` / `ÜCRETSİZ`).

## Kurulum

Depoyu indir veya klonla, sonra tarayıcına uygun klasörü yükle.

### Zen Browser / Firefox

1. `about:debugging#/runtime/this-firefox` adresini aç.
2. **Load Temporary Add-on...** (Geçici Eklenti Yükle) düğmesine tıkla.
3. `extension/firefox/manifest.json` dosyasını seç.

### Chrome / Edge / Brave

1. `chrome://extensions` adresini aç. Edge'de `edge://extensions`, Brave'de `brave://extensions` yaz.
2. Sağ üstten **Developer mode** (Geliştirici modu) seçeneğini aç.
3. **Load unpacked** (Paketlenmemiş öğe yükle) düğmesine tıklayıp `extension/chromium` klasörünü seç.

## Kullanım

1. Önce oyunda Pirate Token'ını etkinleştir.
2. `https://www.fortnite.com/item-shop` adresini açıp Epic Games hesabına giriş yap.
3. Sağ alt köşedeki Pirate Token simgesine tıklayarak paneli aç.
4. Kaç paralel sekme kullanılacağını seçip **Scan Shop** (Mağazayı Tara) düğmesine tıkla.
5. Sayılara göz at, ardından **Start Claiming** (Almaya Başla) düğmesine tıkla. `Esc` tuşu veya **Stop** (Durdur) düğmesi işlemi istediğin an iptal eder ve eklentinin açtığı bütün sekmeleri kapatır.

## Performans notu (50 / 100 sekme)

- Çoğu bilgisayar için önerilen varsayılan değer **25 sekmedir**.
- **50** ve **100 sekme** büyük mağazalarda işi belirgin biçimde hızlandırır ama çok RAM ister. Epic Games'in istekleri geçici olarak sınırlamasına da yol açabilir. Eklenti bu durumda alınamayan eşyaları kendiliğinden yeniden dener. Tarayıcın yavaşlarsa `10` veya `25` sekmeye in.

## Proje yapısı

```text
pirate-shop-claimer/
├── extension/
│   ├── firefox/      # Manifest V2 (Zen Browser ve Firefox)
│   └── chromium/     # Manifest V3 (Chrome, Edge, Brave)
├── LICENSE
├── README.md
└── README.tr.md
```

## Sorumluluk reddi

Bu eklenti resmî olmayan, açık kaynaklı bir tarayıcı otomasyon aracıdır. Epic Games veya Fortnite ile bağlantısı yoktur, bu markalar tarafından onaylanmaz ve desteklenmez. Tamamen tarayıcında, yerel olarak çalışır. Giriş bilgilerini toplamaz, dış sunuculara veri göndermez. Kullanım riski sana aittir.

## Lisans

MIT. Ayrıntılar için [LICENSE](LICENSE) dosyasına bak.
