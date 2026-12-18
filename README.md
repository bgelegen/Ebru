# ebru — söyle, tuval şekillensin

Ebru, boş bir tuvalle başlayan kişisel bir sayfa. Ne istediğini Türkçe yazarsın ya da söylersin
(“İzmir’de hava nasıl?”, “Final sınavıma geri sayım: 12 Ocak 09:00”). Ebru isteğine uygun bir kutu
önerir, önce önizlemesini gösterir ve sorar: **Saklayayım mı?** Evet dersen kutu tuvale eklenir,
Hayır dersen atılır. Kutuları sürükleyip boyutlandırabilir, yerine sabitleyebilir, yeni bir istekle
geliştirebilir ya da silebilirsin. Tuvalin hesabına bağlıdır ve yalnızca sen görürsün.

| | |
|---|---|
| **Canlı site** | https://ebru-tuval.vercel.app |
| **Tanıtım videosu** | _YouTube bağlantısı buraya_ |
| **Ders** | YZM301 · bonus ödev, 2. görev |

![Dolu tuval](docs/dolu-tuval.png)

## Adı neden ebru?

Ebru sanatında sanatçı suyla dolu bir teknenin yüzeyine boya damlatır. Her damla öncekileri iterek
yayılır ve ortaya her seferinde başka bir desen çıkar. Bu sayfadaki fikir de aynı:

- **Tuval tekne, her istek bir damla.** Sakladığın her kutu, sayfanın arka planındaki teknede kendi
  renginde bir damla olarak açılır. Desen kutularından hesaplandığı için iki kişinin tuvali aynı görünmez.
- **Gerçek bir ebru benzetimi.** Giriş ekranındaki desen çizilmiş bir resim değil. Jaffer ve Lu’nun
  *Mathematical Marbling* (2012) çalışmasındaki damla ve tarak dönüşümleriyle tarayıcıda hesaplanır.
  Tekneye tıklayınca sen de damla atarsın.
- **Kenar ebrusu.** Eski kitap ciltlerinin kenarlarına ebru basılırdı. Her kutunun üst kenarında, kimliğinden
  türetilmiş küçük bir ebru şeridi vardır.
- **Renkler ebru boyalarından.** Çivit, lahor, toprak yeşili, zerdeçal, kök boya ve gül kurusu.
  Koyu temada her biri karanlık zemine göre ayrıca seçilmiştir.

## Gereksinimler nasıl karşılanıyor?

| | Gereksinim | Uygulama |
|---|---|---|
| Z1 | Giriş, herkes yalnızca kendi tuvalini görür | Ebru’ya ayrılmış `ebru-tuval` Firebase projesi: Authentication (Google ya da e-posta/şifre). Tuval `ebru_tuvaller/{uid}` belgesinde durur. Firestore kuralı belgeyi yalnızca sahibine açar ([firestore.rules](firestore.rules)). |
| Z2 | İlk girişte tuval boş | Yeni kullanıcıda belge yoktur. “Tuvalin boş.” ekranı ve dört başlangıç önerisi görünür. |
| Z3 | Niyetten kutu (sesli giriş artı puan) | Yazıyla ya da mikrofonla (Web Speech API, `tr-TR`). Ayrıntı: [Niyet motoru](#niyet-motoru-iki-katman). |
| Z4 | Önce önizleme, sonra “Saklayayım mı?” | Öneri tuvale eklenmeden önizlemede açılır, yan yana **üç tasarım seçeneğiyle** ([aşağıda](#tasarım-seçenekleri)). Biri seçilir; **Evet** saklar, **Hayır** atar. `Esc` de Hayır demektir. |
| Z5 | Sabitleme, sürükleme, boyutlandırma | gridstack.js ızgarası, serbest yerleşimle (kutu bırakıldığı yerde kalır); kutu başlığından sürüklenir, sağ alt köşeden büyütülür. Raptiye kutuyu kilitler. Klavyeyle de olur: kutuya odaklanıp `Alt + ok` taşır, `Alt + Shift + ok` boyutlandırır. |
| Z6 | Var olan kutuyu geliştirme ve silme | Kalem simgesi kutuyu seçer, sonraki istek o kutuyu değiştirir. **Önce / Sonra** önizlemesiyle sorulur. Silme anında yapılır ve 7 saniye boyunca **Geri al** ile geri getirilebilir. |
| Z7 | Yenileme ve yeniden girişte kalıcılık | Her değişiklik önce bu cihaza, 0,5 saniye sonra Firestore’a yazılır. Yenilemede önce cihazdaki kopya çizilir, ardından bulut sürümü gelir. Başka bir sekmede ya da cihazda yapılan değişiklik canlı yansır. |
| Z8 | Canlı yayın | Vercel (site ve aracı aynı alan adında) ve GitHub Pages iş akışı ([pages.yml](.github/workflows/pages.yml)). |
| Z9 | Hata, zaman aşımı ve bozuk çıktı | 8 saniyelik zaman aşımı (`AbortController`). Ağ, kota, yetki ve sunucu hataları ayrı ayrı açıklanır. JSON olmayan ya da şemaya uymayan çıktı reddedilir; kutu oluşmaz. Hepsinin testi var. |

## Niyet motoru: iki katman

```mermaid
flowchart LR
  A[Kullanıcının isteği] --> B{Katman 0<br/>giriş denetimi}
  B -- boş, 400+ karakter,<br/>istem enjeksiyonu --> R[Anlaşılır ret mesajı]
  B --> C{Katman 1<br/>Türkçe kural çözücü}
  C -- emin --> V[Şema doğrulayıcı]
  C -- belirsiz ya da kısmi --> D[Katman 2<br/>Gemini, JSON şeması<br/>sıcaklık 0, sabit model]
  D --> V
  D -. kısmi kural sonucu .-> V
  D -- hazır tür yok --> F[Serbest kutu<br/>güvenli yapı taşları]
  F --> V
  D -- kutu olamaz --> Y[Yönlendirme:<br/>çalışan öneriler + tüm türler]
  C -- belirsiz, yapay zekâ yok --> Y
  V -- geçerli --> P[Önizleme:<br/>3 seçenek, Saklayayım mı?]
  V -- geçersiz --> R
  P -- Evet --> T[(Tuval<br/>Firestore + cihaz)]
  P -- Hayır --> X[Atılır]
```

**Katman 1, kural çözücü** ([js/niyet.js](js/niyet.js)) isteklerin çoğunu internete çıkmadan,
milisaniyeler içinde çözer:

- 81 il, halk arasındaki adları (Antep, Urfa, İzmit…) ve 90 dünya şehri, saat dilimleriyle birlikte tanınır.
  “İzmir’de”, “izmirin”, “Londra’nın” gibi ekli biçimler de anlaşılır.
- Tarihler: “12 Ocak 09:00”, “yarın”, “cuma 14:00”, “3 gün sonra”, “yılbaşı”, `15.01.2027`. Geçmiş bir gün yazılırsa sonraki yıl alınır.
- Sayılar yazıyla da okunur (“sekiz bardak”, “on beş dakika”) ve 17 para birimi tanınır.
- Türkçeye özgü tuzaklara önlem vardır. “şu” kelimesi “su takibi” sanılmaz, “karşı” Kars şehri olmaz, “cumartesi” içindeki “cuma” yanlış eşleşmez.
- Emin olamadığında karar vermez. İki tür arasında kalırsa ya da isteğin bir kısmını anlamazsa
  (“bunu Ege için haftalık ve daha ferah yap”) isteği yapay zekâya bırakır.

**Katman 2, Gemini** ([js/istem.js](js/istem.js), [js/zeka.js](js/zeka.js)):

- Model yalnızca şemaya uygun JSON döndürür. Bunun için `responseMimeType: application/json` ve `responseSchema` kullanılır.
- Sıcaklık 0’dır, `seed` sabittir ve model `gemini-3.1-flash-lite` olarak sabitlenmiştir.
- Model HTML ya da kod üretmez. Hava ve kur değerlerini de yazmaz; kutular bu verileri kendileri çeker.

**Karar izi.** Her önizlemenin üstünde kararı hangi katmanın verdiği, ne kadar sürdüğü ve yapay zekâ
kullanıldıysa token sayısı ile tahmini maliyet yazar. “Kutu tanımı (JSON)” açılınca tanımın kendisi görünür.

## Hiçbir türe uymayan istekler: serbest kutu ve yönlendirme

Bir istek sırayla üç basamaktan geçer; böylece “yapamam” cevabı nadir olur ve çıktığında da kullanıcıyı çıkmazda bırakmaz.

1. **Hazır tür:** 23 türden biri uyuyorsa o kullanılır (kural katmanı ya da Gemini).
2. **Serbest kutu:** Hiçbir tür uymuyor ama istek bilgi, plan, liste ya da not olarak gösterilebiliyorsa, Gemini kutuyu güvenli yapı taşlarından kurar. Örnekler: “Satranç açılışları kopya kâğıdı”, “Haftalık yemek planı”.
   - Yapı taşları: başlık, paragraf, madde listesi, numaralı liste, yapılacaklar, etiketler, sayı, ilerleme çubuğu, alıntı, bağlantı, ayraç.
   - Model yine yalnızca JSON üretir; her parçayı uygulamanın kendi bileşenleri çizer, metin `textContent` ile basılır.
   - Her blok türünün zorunlu alanları doğrulayıcıda tanımlıdır ([js/katalog.js](js/katalog.js) `BLOK_KURALI`). Eksik alanlı blok, kutunun tamamını reddettirir.
3. **Yönlendirme:** İstek bir kutuyla karşılanamıyorsa (oynanabilir oyun, canlı borsa verisi) ya da yapay zekâ bağlı değilse boş bir ret yerine bir panel açılır:
   - nedenini anlatan bir cümle;
   - tıklayınca doğrudan önizlemesi gelen, en yakın 2–3 öneri: modelin önerdikleri ve konuya göre yerel eşleşmeler (oyun → zar, yazı-tura, satranç kopya kâğıdı);
   - “Yapabildiklerim” listesi: 24 türün her biri, örnek bir istekle.

   Yapay zekâ bağlı değilken yalnızca kural katmanının gerçekten çözebildiği öneriler gösterilir; her öneri gösterilmeden önce kural katmanından geçirilir. Boş tuvaldeki **Tüm kutu türlerini gör** bağlantısı da aynı listeyi açar.

## Tasarım seçenekleri

Her yeni öneri yan yana üç seçenekle gelir; fareyle, ok tuşlarıyla ya da `1`, `2`, `3` ile seçilir. Seçenekler yapay zekâya yeniden sorulmadan, tek tanımdan kurallarla türetilir ([js/secenekler.js](js/secenekler.js)), yani **üç seçenek bir sorgu maliyetindedir**.

- **Birinci seçenek** isteğin kendisidir.
- **Diğer ikisi** görünümü ve türe göre içeriği değiştirir. Örneğin hava kutusunda “yalnızca şu an” ve “haftalık”, grafikte çubuk ya da çizgi, geri sayımda ilerleme çubuklu ya da çubuksuz.
- **Üç görünüm:**
  - **Ebru:** kenar ebrulu kâğıt.
  - **Mürekkep:** kutunun rengi zemine dolar. Yazı rengi her boya için karşıtlığı yeterli olacak şekilde ayrıca seçilmiştir; örneğin zerdeçalda koyu mürekkep kullanılır.
  - **Sade:** kenar ve gölge yok, suya yakın yarı saydam kâğıt.
- Kullanıcının verdiği bilgiler (şehir, tarih, maddeler, sayılar) hiçbir seçenekte değişmez. Bu, her altın set örneği için birim testiyle doğrulanır.
- Görünüm sonradan da değiştirilebilir: kutuyu seçip “mürekkep yap” ya da “sade olsun” yazmak yeterli.

Önizlemedeki tek satırlık karar izi (hangi katman, kaç ms, kaç token) her zaman görünür. Yapay zekânın ürettiği ham JSON tanımı ise varsayılan olarak gizlidir; **Ayarlar > Teknik ayrıntıları göster** ile açılır.

## Kutu kataloğu (23 hazır tür + serbest kutu)

| Tür | Örnek istek | Veri / davranış |
|---|---|---|
| Hava durumu | “Trabzon için haftalık hava” | Open-Meteo (anahtarsız) |
| Döviz | “100 euro kaç dolar” | Avrupa Merkez Bankası / Frankfurter; 30 günlük eğilim çizgisi |
| Dünya saatleri | “Tokyo ve New York saatleri” | Yerel `Intl`; gece/gündüz ve saat farkı |
| Namaz vakitleri | “İzmir namaz vakitleri” | Aladhan, Diyanet yöntemi; sıradaki vakte kalan süre |
| Son depremler | “4 ve üzeri dünyadaki depremler” | USGS deprem kataloğu; Türkiye ya da dünya |
| Takvim | “Takvim: 15 Ocak sınav, 20 Ocak doğum günü” | Ay görünümü, günlere not, yaklaşan not |
| Geri sayım | “Annemin doğum gününe geri sayım 4 mart” | İlerleme çubuğu |
| Yapılacaklar | “Alışveriş listesi: süt, ekmek, yumurta” | İşaretlenir, madde eklenir |
| Not | “not al: yarın 10’da toplantı” | Kutunun içine yazılır |
| Hesap makinesi | “Hesap makinesi” | Dört işlem, yüzde, parantez; klavyeyle de çalışır, `eval` kullanmaz |
| Zamanlayıcı / kronometre | “10 dakikalık zamanlayıcı”, “kronometre” | Süre dolunca ses |
| Odak zamanlayıcı | “50/10 pomodoro” | Biten oturumlar sayılır |
| Harcamalar | “Harcamalar: market 450, kira 9000, bütçe 20000” | Toplam, bütçe çubuğu, “kahve 85” yazarak ekleme |
| Hedef | “5000 TL biriktirme hedefi, 1200 TL biriktirdim” | Artırılıp azaltılır |
| Alışkanlık zinciri | “30 günlük kitap okuma alışkanlığı” | Günler işaretlenir, seri sayılır |
| Su takibi | “günde 8 bardak su takibi” | Her gün sıfırlanır |
| Sayaç | “Kaç kahve içtiğimi say” | Dokundukça artar, isteğe bağlı hedef |
| Kelime kartları | “Kelime kartları: apple = elma, book = kitap” | Çevrilen kartlar, karıştırma |
| Karar ver | “pizza mı makarna mı döner mi”, “zar at”, “yazı tura” | Rastgele seçim (`crypto.getRandomValues`) |
| Bağlantılar | “GitHub, YouTube ve Kaggle linklerim” | Yalnızca https adresler |
| Günün atasözü | “günün atasözü” | 58 atasözü, her gün biri |
| Ders programı | “Pazartesi 09:00 Matematik, Salı 13:30 Fizik” | Bugün ve sıradaki ders vurgulanır |
| Grafik | “Haftalık çalışma grafiği: Pazartesi 3, Salı 5…” | Çubuk ya da çizgi; tablo görünümü ve ipucu |
| Serbest kutu | “Satranç açılışları kopya kâğıdı” | Yalnızca yapay zekâyla; güvenli yapı taşları |

## Güvenlik

- **Model HTML üretmez.** Yapay zekâ yalnızca JSON tanım döndürür. Tanım [js/sema.js](js/sema.js) doğrulayıcısından geçer:
  - bilinmeyen tür ya da tip hatası olan tanım reddedilir;
  - tanınmayan alanlar atılır ve uzun metinler kırpılır;
  - yön değiştiren görünmez Unicode karakterleri temizlenir.
- **Çizim güvenlidir.** Kutuları kendi bileşenlerim çizer ve metin yalnızca `textContent` ile basılır.
  Test edildi: `<img src=x onerror=alert(1)>` içeren not, metin olarak görünür.
- **Bağlantılar süzülür.** Yalnızca `https` kabul edilir; `javascript:`, `http:` ve kullanıcı adı/şifre içeren adresler reddedilir.
- **Anahtar depoda değil.** Gemini anahtarı yalnızca Vercel ortam değişkenindedir. Aracı ([api/niyet.js](api/niyet.js)) şu adımları uygular:
  - Firebase oturum jetonunu Google’ın açık anahtarlarıyla (`jose`) doğrular;
  - kullanıcı başına hız sınırı uygular (dakikada 12, günde 150 istek);
  - isteği giriş denetiminden geçirir;
  - istemi sunucuda kendisi kurar, yani genel amaçlı bir Gemini geçidi olarak kullanılamaz.
- **Kendi anahtarın (isteğe bağlı).** Ayarlar penceresinden kendi Gemini anahtarını girebilirsin. Anahtar yalnızca bu tarayıcıda saklanır ve doğrudan Google’a gider.
- **İçerik güvenlik politikası (CSP)** yalnızca gereken alan adlarına izin verir. `.env` ve üretilen `js/yapilandirma.js` `.gitignore`’dadır; depoda hiçbir anahtar yoktur.

## Teknolojiler

- Derleme adımı olmayan, sade bir web uygulaması: HTML, CSS ve ES modülleri.
- [gridstack.js](https://gridstackjs.com) 14 (`vendor/` içinde, MIT lisanslı).
- Firebase Authentication ve Cloud Firestore (çevrimdışı önbellekle).
- Google Gemini API (`gemini-3.1-flash-lite`, yapılandırılmış çıktı).
- Vercel sunucusuz işlevi (Node 22, `jose`).
- Veri kaynakları: Open-Meteo ve Frankfurter.
- Tarayıcı API’leri: Web Speech API, Web Audio (zamanlayıcı sesi), Canvas 2D (ebru benzetimi).
- Testler: `node:test` ve Playwright 1.63; GitHub Actions ile otomatik çalışır.
- Yazı tipleri: Alegreya (başlıklar) ve Commissioner (arayüz).

## Dizin yapısı

```
index.html            tek sayfa
css/ebru.css          tasarım (açık/koyu tema, azaltılmış hareket, dar ekran)
js/app.js             akış: giriş, tuval, önizleme, kayıt
js/niyet.js           katman 0 ve 1: denetim + Türkçe kural çözücü
js/metin.js           Türkçe metin, sayı ve tarih okuma
js/sehirler.js        81 il, dünya şehirleri, para birimleri
js/katalog.js         24 kutu türünün alanları, sınırları ve örnek istekleri (tek kaynak)
js/hesap.js           hesap makinesinin güvenli ifade çözücüsü
js/sema.js            doğrulayıcı
js/istem.js           Gemini istemi ve yanıt şeması
js/zeka.js            yapay zekâ çağrısı, zaman aşımı, hata eşleme
js/kutular.js         kutu çizicileri
js/secenekler.js      üç tasarım seçeneği (ek sorgu yok)
js/desen.js           ebru benzetimi (damla + tarak)
js/kimlik.js          Firebase Auth / yerel mod
js/depo.js            Firestore + cihaz kopyası
js/veri.js            Open-Meteo, Frankfurter (önbellekli)
api/niyet.js          Vercel aracısı
tests/                birim testleri ve golden.json
e2e/                  Playwright uçtan uca ve ekran görüntüsü testleri
scripts/llm-eval.mjs  Gemini’yi altın set üzerinde ölçer
```

## Kurulum

### Yerelde çalıştırmak (anahtarsız)

```bash
npm install
cp js/yapilandirma.ornek.js js/yapilandirma.js
npm run serve                      # http://localhost:8080
```

Firebase yapılandırması olmadan site **yerel modda** açılır: bir ad yazıp bu tarayıcıda profil
oluşturursun. Her ad ayrı bir tuvaldir. Kural katmanı tamamen çalışır. Yapay zekâ için ayarlar
penceresinden kendi Gemini anahtarını girebilirsin.

### Bulutla yayınlamak

1. **Firebase**
   - Authentication’da Google ve E-posta/Şifre yöntemlerini aç.
   - Yayın alan adını “Authorized domains” listesine ekle.
   - [firestore.rules](firestore.rules) içeriğini Firestore kurallarına ekleyip yayımla.
2. **Gemini**: [Google AI Studio](https://aistudio.google.com/apikey)’dan bir API anahtarı al.
3. **Vercel**: depoyu içe aktar ve şu ortam değişkenlerini gir ([.env.example](.env.example)):
   - `GEMINI_API_KEY`
   - `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_APP_ID`
   - `EBRU_KOKENLER` (aracıya istek atabilecek alan adları)

   Derleme adımı (`node scripts/yapilandirma-yaz.mjs`), Firebase yapılandırmasını bu değişkenlerden üretir.
4. **GitHub Pages (isteğe bağlı)**
   - Depo ayarlarında Pages kaynağını “GitHub Actions” yap.
   - Aynı Firebase değerlerini depo değişkeni (Variables) olarak gir.
   - `EBRU_ARACI_URL` olarak Vercel’deki `/api/niyet` adresini ver.

## Testler

```bash
npm test                 # birim testleri
npx playwright test      # uçtan uca ve ekran görüntüsü testleri
GEMINI_API_KEY=... npm run eval   # yapay zekâ katmanı, altın set üzerinde
```

| Takım | Sonuç | Kapsam |
|---|---|---|
| Birim (`node:test`) | **129 / 129 geçti** (0,9 s; GitHub Actions’ta da) | Altın setin 42 niyeti ve uç durumlar; 35 kutu için tasarım seçeneklerinin veri koruması; hesap makinesi çözücüsü; serbest kutu blok kuralları; şema reddi; zaman aşımı, ağ hatası, HTTP 401/403/429/500/503 ve bozuk JSON taklitleri; aracının jeton, hız sınırı ve enjeksiyon kontrolleri |
| Uçtan uca (Playwright) | **26 / 26 geçti** (1,5 dk) | Z1–Z9 akışları; sürükleme, boyutlandırma ve sabitlemenin yenilemeden sonra korunması; klavyeyle taşıma; XSS denemesi; Gemini taklidiyle geçerli, geçersiz, bozuk, 503 ve 8 saniyelik zaman aşımı senaryoları; kural ve yapay zekâ önerisinin birleşmesi; tasarım seçeneğinin klavye ve tıklamayla seçilip kaydedilmesi; JSON görünürlüğü ayarı; yeni 10 türün çizimi ve etkileşimi; serbest kutu (güvenli çizim, eksik blok reddi); yönlendirme paneli ve model önerileri |
| Ekran görüntüsü | **2 / 2 geçti** | `boş tuval` ve `dolu tuval (6 kutu)`; saat ve rastgelelik sabitlenmiş, piksel karşılaştırmalı (`e2e/ekran/`) |
| Yapay zekâ ölçümü (Gemini) | **Tür 26 / 26, tam eşleşme 18 / 26, belirlenimcilik 26 / 26** | Altın setin 26 niyeti kural katmanı atlanarak doğrudan Gemini’ye gönderildi, her biri iki kez. Ayrıntı aşağıda. |

[tests/golden.json](tests/golden.json), niyetleri ve beklenen kutu tanımlarını içerir: 35 kutu, 5 “belirsiz”
(yapay zekâya kalan; serbest kutu ya da ret beklenir) ve 2 “ret” örneği. Kural katmanı bu setin tamamını geçer.

Uçtan uca testlerde hava, kur ve Gemini yanıtları [e2e/yardimci.mjs](e2e/yardimci.mjs) içindeki sabit
örneklerden gelir; ekran görüntülerindeki hava ve kur değerleri de bu yüzden örnek veridir. Canlı sitede
gerçek veriler görünür.

### Canlı sitede elle yapılan kontrol (18 Aralık 2026)

Gerçek bir Google hesabıyla https://ebru-tuval.vercel.app üzerinde denendi:

| Denenen | Sonuç |
|---|---|
| İlk girişte boş tuval | “Tuvalin boş.” ekranı geldi |
| Hava, döviz, geri sayım istekleri | Kural katmanı 1–23 ms’de karar verdi; Open-Meteo ve Avrupa Merkez Bankası verisi geldi |
| “Tokyo ve New York saatleri” önerisine **Hayır** | Tuvale eklenmedi |
| “Her akşam yirmi sayfa okumamı takip edecek bir şey” | Sunucu aracısı → Gemini, 1,5 s, 1.631 token, ≈ $0,00065; hedef kutusu önerildi |
| Hava kutusunu “bunu Ege için haftalık ve daha ferah yap” ile geliştirme | Önce / Sonra önizlemesi geldi, Evet ile uygulandı |
| Klavyeyle taşıma ve boyutlandırma, sabitleme | Konumlar kaydedildi |
| Cihazdaki kopya silinip sayfa yenilendi | Dört kutu aynı konum, boyut ve sabitlik durumuyla Firestore’dan geri geldi |
| Firestore kuralları, tarayıcı konsolundan | Başkasının tuvalini okuma ve yazma, kendi belgesine fazladan alan ekleme ve başka koleksiyonu okuma `permission-denied`; kendi tuvalini okuma izinli |
| “İzmir namaz vakitleri”, “Türkiye son depremler” | Kural katmanı 1–20 ms’de karar verdi; Aladhan (Diyanet yöntemi) ve USGS verisi geldi |
| “satranç oynamak istiyorum” | Gemini oyunun kutu olamayacağını söyledi; yönlendirme panelinde “Satranç açılışları kopya kâğıdı”, “Satranç çalışma programı” ve “Zar at” önerildi |
| “Satranç açılışları kopya kâğıdı” | Gemini serbest kutu kurdu (1,6 s, 2.407 token, ≈ $0,00085): İtalyan, Sicilya, Fransız, İspanyol açılışları ve Kraliçe Gambiti |

Bu denemede yapay zekâ “haftalık” sözünü atlayıp 3 günlük tahmin önerdi. Bunun üzerine iki katmanı birleştirdim: kural katmanı isteğin bir kısmını kesin olarak anladıysa, o alanlar modelin önerisinin üstüne yazılıyor ve önizlemede bu birleşim not olarak gösteriliyor (uçtan uca testi de var).

### Yapay zekâ katmanının ölçümü

[scripts/llm-eval.mjs](scripts/llm-eval.mjs), GitHub Actions’ta elle çalıştırılır ([llm-eval.yml](.github/workflows/llm-eval.yml)). Anahtar depo sırrı olarak verilir. Her ölçümde görülen hatalara göre istemi düzelttim; sonuçların hepsi depoda duruyor:

| | İstem v1 ([sonuç](tests/llm-sonuc-istem-v1.json)) | İstem v2 ([sonuç](tests/llm-sonuc-istem-v2.json)) | İstem v3 ([sonuç](tests/llm-sonuc.json)) |
|---|---|---|---|
| Altın set (yapay zekâya giden) | 26 istek, 14 tür | 26 istek, 14 tür | **40 istek, 24 tür** |
| Doğru kutu türü | 24 / 24 | 24 / 24 | **35 / 35** |
| Beklenen alanların tamamı doğru | 12 / 24 | 16 / 24 | 24 / 35 |
| Belirsiz istekte doğru davranış (serbest kutu ya da öneriyle ret) | 0 / 2 | 2 / 2 | **5 / 5** |
| Şemaya uymadığı için reddedilen çıktı | 0 | 0 | 0 |
| İki çalıştırmada birebir aynı çıktı | 26 / 26 | 26 / 26 | 40 / 40 |
| Gecikme (medyan / p90) | 923 / 1.082 ms | 942 / 1.141 ms | 733 / 975 ms |
| Ortalama token (girdi / çıktı) | 1.142 / 134 | 1.437 / 145 | 2.502 / 120 |

- **v2’de eklenenler:** Türkçe renk adlarının ebru boyalarına eşlenmesi, “zorunlu bilgi yoksa uydurma” kuralı, istemde bugünün gün adı ve alan ayrıntıları.
- **v3’te eklenenler:** 10 yeni tür, serbest kutu, öneriyle ret ve tür sınırları. Sınırların gerekçesi v3’ün ilk ölçümü: tür seçimi 35/35 doğruydu ama takvim tarihleri yanlış biçimdeydi (şema reddetti), saatsiz yemek planı ders programına, satranç kopya kâğıdı kelime kartına gitti. Sınırlar yazıldıktan sonra bu üç hata da kayboldu.

Kalan farklar çoğunlukla biçimsel (başlıkta “sınavım” yerine “sınavı”, notun sonuna nokta). Gerçek eksikler de var: haftanın gününden tarih hesaplama, döviz miktarı, hedef birimi ve harcama kalemleri bazen boş kalıyor. Bu istekleri, altın setin tamamını doğru çözen **kural katmanı** karşılıyor; Gemini kuralların tanımadığı ya da emin olamadığı isteklere bakıyor. Kural katmanı kısmi bir sonuç bulduysa (ör. şehir) bu, modelin cevabıyla birleştirilir. Hibrit tasarımın gerekçesi bu ölçüm.

## Sorgu başına maliyet

- **Kural katmanı:** Hiçbir ağ çağrısı yapmaz, maliyeti sıfırdır. Altın setteki isteklerin %83’ünü (35/42) bu katman çözer.
- **Yapay zekâ katmanı:** Ölçümde bir istek ortalama **2.502 girdi** ve **120 çıktı** tokeni kullandı (istem v3, `gemini-3.1-flash-lite`). İstem 24 türü ve serbest kutunun yapı taşlarını tanıttığı için v2’ye göre uzadı. Ücretli katman fiyatıyla ($0,25 girdi / $1,50 çıktı, 1M token başına) hesap şöyle:

  2.502 × 0,25 / 10⁶ + 120 × 1,50 / 10⁶ ≈ **$0,00081**. Bu, 1 dolara yaklaşık 1.240 sorgu demektir.

  Gemini API’nin ücretsiz katmanında bu tutar ödenmez. Uygulama her yapay zekâ çağrısında gerçek token sayısını ve tahmini maliyeti karar izinde gösterir.

## Ekran görüntüleri

| Yeni hazır türler | Yönlendirme: öneriler ve “Yapabildiklerim” |
|---|---|
| ![Yeni türler](docs/yeni-turler.png) | ![Yönlendirme](docs/yonlendirme.png) |

| Boş tuval | Önizleme: üç tasarım seçeneği ve “Saklayayım mı?” |
|---|---|
| ![Boş tuval](docs/bos-tuval.png) | ![Önizleme](docs/onizleme.png) |

| Geliştirme: önce / sonra | Koyu tema |
|---|---|
| ![Geliştirme](docs/gelistir.png) | ![Koyu tema](docs/koyu-tema.png) |

| Giriş (ebru teknesi) | Telefon |
|---|---|
| ![Giriş](docs/giris.png) | ![Mobil](docs/mobil.png) |

## Erişilebilirlik

- Bütün işlemler klavyeyle yapılabilir; `/` istek alanına götürür.
- Ekran okuyucu için durum alanları (`aria-live`) ve etiketler vardır.
- Grafikler için tablo görünümü vardır ve renk tek başına anlam taşımaz.
- Hareketi azaltma tercihi ile yüksek karşıtlık (`forced-colors`) modu desteklenir.
- Dar ekranda ızgara tek sütuna geçer.

## Sınırlar

- Hava ve kur verisi dış servislere bağlıdır. Servis yanıt vermezse kutu son kaydedilen veriyi “bağlantı yok” etiketiyle gösterir.
- Sesli giriş, Web Speech API’yi destekleyen tarayıcılarda (Chrome, Edge, Safari) görünür.
- Aracının hız sınırı sunucu örneği başına tutulur; çok örnekli bir yayında kesin sınır için paylaşılan bir depo gerekir.

---

Batuhan Gelegen · 241478052
