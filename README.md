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
- **Kişiye özel logo.** Sol üstteki “ebru” yazısının içi, aynı benzetimle çizilmiş taraklı bir ebruyla dolar.
  Desenin tohumu kullanıcının kimliğidir; her tuvalin logosu kendine özgüdür. Üstüne gelince desen suyun üstünde kayar.
- **Teknedeki ilk damla.** Boş tuvalde, iç içe damlaların iğneyle alttan yukarı çekilmesiyle açılan klasik bir ebru
  lalesi durur. O da kişiye göre değişir.
- **Kenar ebrusu.** Eski kitap ciltlerinin kenarlarına ebru basılırdı. Her kutunun üst kenarında, kimliğinden
  türetilmiş küçük bir ebru şeridi vardır.
- **Renkler ebru boyalarından.** Çivit, lahor, toprak yeşili, zerdeçal, kök boya, gül kurusu, lavanta, zeytin,
  kahve, is karası, mercan ve gök mavisi. Her biri açık ve koyu zeminde ayrı seçildi; hepsinin kâğıda karşıtlığı
  en az 4,5:1’dir.

## Gereksinimler nasıl karşılanıyor?

| | Gereksinim | Uygulama |
|---|---|---|
| Z1 | Giriş, herkes yalnızca kendi tuvalini görür | Ebru’ya ayrılmış `ebru-tuval` Firebase projesi: Authentication (Google ya da e-posta/şifre). Tuval `ebru_tuvaller/{uid}` belgesinde durur. Firestore kuralı belgeyi yalnızca sahibine açar ([firestore.rules](firestore.rules)). |
| Z2 | İlk girişte tuval boş | Yeni kullanıcıda belge yoktur. “Tuvalin boş.” ekranı ve dört başlangıç önerisi görünür. |
| Z3 | Niyetten kutu (sesli giriş artı puan) | Yazıyla ya da mikrofonla (Web Speech API, `tr-TR`). Ayrıntı: [Niyet motoru](#niyet-motoru-iki-katman). |
| Z4 | Önce önizleme, sonra “Saklayayım mı?” | Öneri tuvale eklenmeden önizlemede açılır, yan yana **üç tasarım seçeneğiyle**; istenirse 576 bileşimli **tasarım stüdyosuna** geçilir ([aşağıda](#tasarım-stüdyosu)). Biri seçilir; **Evet** saklar, **Hayır** atar. `Esc` de Hayır demektir. |
| Z5 | Sabitleme, sürükleme, boyutlandırma | gridstack.js ızgarası, serbest yerleşimle (kutu bırakıldığı yerde kalır); kutu başlığından sürüklenir, sağ alt köşeden büyütülür. Raptiye kutuyu kilitler; raptiye kaldırılınca kutu yeniden sürüklenir. Sürükleme 8 kutulu tuvalde sabit 60 fps ([ölçüm](#sürükleme-akıcılığı)). Klavyeyle de olur: kutuya odaklanıp `Alt + ok` taşır, `Alt + Shift + ok` boyutlandırır. |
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

1. **Hazır tür:** 59 türden biri uyuyorsa o kullanılır (kural katmanı ya da Gemini).
2. **Serbest kutu:** Hiçbir tür uymuyor ama istek bilgi, plan, liste ya da not olarak gösterilebiliyorsa, Gemini kutuyu güvenli yapı taşlarından kurar. Örnekler: “Satranç açılışları kopya kâğıdı”, “Haftalık yemek planı”.
   - Yapı taşları: başlık, paragraf, madde listesi, numaralı liste, yapılacaklar, etiketler, sayı, ilerleme çubuğu, alıntı, bağlantı, ayraç.
   - Model yine yalnızca JSON üretir; her parçayı uygulamanın kendi bileşenleri çizer, metin `textContent` ile basılır.
   - Her blok türünün zorunlu alanları doğrulayıcıda tanımlıdır ([js/katalog.js](js/katalog.js) `BLOK_KURALI`). Eksik alanlı blok, kutunun tamamını reddettirir.
3. **Yönlendirme:** İstek bir kutuyla karşılanamıyorsa ya da yapay zekâ bağlı değilse boş bir ret yerine bir panel açılır:
   - nedenini anlatan bir cümle;
   - tıklayınca doğrudan önizlemesi gelen, en yakın 2–3 öneri: modelin önerdikleri ve konuya göre yerel eşleşmeler;
   - “Yapabildiklerim” listesi: 60 tür altı grupta (Düzen, Takip, Hesaplayıcılar, Canlı veri, Odak, Eğlence), her biri örnek bir istekle.

   Yapay zekâ bağlı değilken yalnızca kural katmanının gerçekten çözebildiği öneriler gösterilir; her öneri gösterilmeden önce kural katmanından geçirilir.

## Tasarım stüdyosu

Kutunun verisi ile görünüşü ayrı tutulur. Görünüş üç eksende seçilir ve hiçbiri veriye dokunmaz:

- **12 stil:** Ebru (kenar ebrulu kâğıt), Mürekkep (renk zemine dolar), Sade, Çini (İznik bordürü), Defter (çizgili sayfa, kırmızı kenar çizgisi), Gece (her temada koyu, ışıyan renk), Kontur, Gazete (çift çizgi), Pastel, Tezhip (altın yaldızlı çerçeve), Blok (kalın çerçeve, keskin gölge), Degrade.
- **12 renk:** ebru boyaları; koyu temada ve Gece stilinde her biri ayrıca seçilmiş.
- **4 yazı:** Klasik (Alegreya), Modern (Commissioner), Daktilo (IBM Plex Mono), El yazısı (Caveat).

Toplam **576 bileşim**. Bunların üstünde birbirine yakışan **16 hazır tema** var: İznik, Gece mavisi, Okul defteri, Saray, Sabah gazetesi, Lokum, Zeytinlik, Afiş, Gün batımı, Lavanta, Terminal, Kahvehane, Lahor suyu, Çizgi roman, Yalın ve Klasik ebru ([js/tasarim.js](js/tasarim.js)).

Stüdyoya üç yoldan girilir:

- her kutunun araç çubuğundaki **palet** düğmesi;
- kutuyu seçip “tasarımını değiştir”, “daha şık olsun”, “rengini değiştir” ya da “yazı tipini değiştir” yazmak (sonuncular stüdyoyu ilgili grupta açar);
- yeni kutu önizlemesindeki **576 tasarımdan seç** bağlantısı.

Stüdyoda solda canlı önizleme, sağda stil, renk ve yazı seçicileri bulunur. **Karıştır** rastgele ama uyumlu bir bileşim getirir. Gruplar ok tuşlarıyla gezilir; **Evet, uygula** saklar, **Hayır** hiçbir şeyi değiştirmez. Belirli bir istek (“gece modu yap”, “çini olsun”, “el yazısıyla”, “mor yap”) stüdyo açılmadan doğrudan Önce / Sonra önizlemesiyle uygulanır.

Yeni kutunun üç seçeneği de bu sistemden gelir: birincisi isteğin kendisidir, diğer ikisi isteğe göre seçilen farklı hazır temalardır (aynı istek her seferinde aynı seçenekleri getirir). Kullanıcı rengi kendisi söylediyse (“kırmızı bir not”) seçenekler rengi korur. Seçenekler yapay zekâya yeniden sorulmadan türetilir ([js/secenekler.js](js/secenekler.js)), yani **üç seçenek bir sorgu maliyetindedir**.

Önizlemedeki tek satırlık karar izi (hangi katman, kaç ms, kaç token) her zaman görünür. Yapay zekânın ürettiği ham JSON tanımı ise varsayılan olarak gizlidir; **Ayarlar > Teknik ayrıntıları göster** ile açılır.

## Kutu kataloğu (59 hazır tür + serbest kutu)

Her türün alanları, sınırları ve örnek isteği tek bir yerde tanımlıdır ([js/katalog.js](js/katalog.js), [js/katalog-ek.js](js/katalog-ek.js)). Doğrulayıcı, istem ve çizim bu tanımdan beslenir. Altın setin dışında her türün örnek isteği, uçtan uca testte kural katmanından hatasız bir kutuya dönüşür.

| Grup | Türler ve örnek istekler | Veri |
|---|---|---|
| **Düzen** (8) | Not · Yapılacaklar (“Alışveriş listesi: süt, ekmek”) · Takvim · Geri sayım · Ders programı · Bağlantılar · Tarif (“Mercimek çorbası tarifi”, porsiyona göre ölçeklenir) · Serbest kutu | Tarifler: 6 klasik tarif yerelde, gerisi yapay zekâyla |
| **Takip** (13) | Alışkanlık zinciri · Su · Hedef · Grafik · Harcamalar · Sayaç · Ruh hâli (son 35 günün renkli takvimi) · Ölçüm günlüğü (“Kilo takibi, hedef 70 kg”; çizgi grafik) · İlaç takibi (“vitamin 09:00, demir 21:00”) · Abonelikler · Doğum günleri · Gün sayacı (“Sigarayı bırakalı kaç gün oldu: 1 ekim”) · Görev panosu (kanban) | Yerel |
| **Hesaplayıcılar** (11) | Hesap makinesi · Birim çevirici (uzunluk, ağırlık, hacim ve mutfak ölçüleri, alan, hız, veri, zaman, sıcaklık) · Vücut kitle indeksi · Kredi (BSMV ve KKDF dahil) · Yüzde (indirim, KDV, oran, artış) · Hesap bölme (bahşişli) · Not ortalaması (AKTS ağırlıklı, 4,00 sistemi) · Yaş · Şifre üretici · Kelime sayacı · Plaka kodları | Yerel; şifre `crypto.getRandomValues` ile üretilir, kaydedilmez |
| **Canlı veri** (13) | Hava · Döviz · Dünya saatleri · Namaz vakitleri · Son depremler · Kripto paralar · Altın (gram, çeyrek, yarım, tam, ons) · Hava kalitesi · Güneş ve Ay (ay evresi yerelde hesaplanır) · Vikipedi özeti (“Mimar Sinan kimdir”) · Resmî tatiller ve bayramlar · Harita (OpenStreetMap) · Video (YouTube, gizlilik modu) | Open-Meteo, Frankfurter, Aladhan (Diyanet), USGS, CoinGecko, Vikipedi, Nager.Date, OpenStreetMap; hepsi anahtarsız |
| **Odak** (7) | Pomodoro · Zamanlayıcı ve kronometre · Nefes egzersizi (4-7-8, kutu, derin) · Metronom · Odak sesi (beyaz, pembe, kahverengi gürültü, yağmur, dalga) · Alarm · Çizim tahtası | Sesler Web Audio ile tarayıcıda üretilir, hiçbir dosya indirilmez |
| **Eğlence** (8) | Günün atasözü · Kelime kartları · Karar ver (seçim, zar, yazı-tura) · XOX (minimax ile yenilmez mod) · Hafıza oyunu · Sayı tahmini · Günün İngilizce kelimesi (sesli okuma) · Günün bilgisi | Yerel |

Tuval en fazla 40 kutu alır. Sınır doluysa yeni istek açık bir uyarıyla durur; hiçbir kutu sessizce kaybolmaz.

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
- Veri kaynakları: Open-Meteo (hava, hava kalitesi, gün doğumu), Frankfurter, Aladhan, USGS, CoinGecko, Vikipedi, Nager.Date, OpenStreetMap ve YouTube (gömme).
- Tarayıcı API’leri: Web Speech API (sesli giriş ve okuma), Web Audio (zamanlayıcı, metronom, gürültü üretimi), Canvas 2D (ebru benzetimi, çizim tahtası), Pointer Events.
- Testler: `node:test` ve Playwright 1.63; GitHub Actions ile otomatik çalışır.
- Yazı tipleri: Alegreya (başlıklar), Commissioner (arayüz), Caveat ve IBM Plex Mono (kutu yazı seçenekleri).

## Dizin yapısı

```
index.html            tek sayfa
css/ebru.css          tasarım: 12 stil, 12 renk, 4 yazı; açık/koyu tema, azaltılmış hareket, dar ekran
js/app.js             akış: giriş, tuval, önizleme, tasarım stüdyosu, kayıt
js/niyet.js           katman 0 ve 1: denetim + Türkçe kural çözücü
js/niyet-ek.js        ek 36 türün tanıma ve doldurma kuralları
js/metin.js           Türkçe metin, sayı ve tarih okuma
js/sehirler.js        81 il, dünya şehirleri, para birimleri
js/katalog.js         türlerin alanları, sınırları, örnek istekleri ve grupları (tek kaynak)
js/katalog-ek.js      ek 36 tür ve birim çevirici ölçüleri
js/tasarim.js         hazır temalar, karıştır, belirlenimci tema seçimi
js/hesap.js           hesap makinesinin güvenli ifade çözücüsü
js/sema.js            doğrulayıcı
js/istem.js           Gemini istemi ve yanıt şeması
js/zeka.js            yapay zekâ çağrısı, zaman aşımı, hata eşleme
js/dom.js             güvenli DOM yardımcıları (yalnızca textContent)
js/kutular.js         kutu çizicileri
js/cizici-ek.js       ek 36 türün çizicileri ve hesap işlevleri (kredi, VKİ, ortalama, minimax…)
js/secenekler.js      üç tasarım seçeneği (ek sorgu yok)
js/desen.js           ebru benzetimi (damla + tarak)
js/kimlik.js          Firebase Auth / yerel mod
js/depo.js            Firestore + cihaz kopyası
js/veri.js            dış veri kaynakları (önbellekli, zaman aşımlı)
js/yerel-veri.js      plaka kodları, günün kelimesi ve bilgisi, tarifler, ay evresi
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
| Birim (`node:test`) | **176 / 176 geçti** (1 s; GitHub Actions’ta da) | Altın setin 64 niyeti ve uç durumlar; 57 kutu için tasarım seçeneklerinin veri koruması ve tema çeşitliliği; hesap makinesi çözücüsü; serbest kutu blok kuralları; 60 türün tamamı için katalog tutarlılığı; şema reddi; zaman aşımı, ağ hatası, HTTP 401/403/429/500/503 ve bozuk JSON taklitleri; aracının jeton, hız sınırı, enjeksiyon ve tür ipucu kontrolleri |
| Uçtan uca (Playwright) | **38 / 38 geçti** (3 dk) | Z1–Z9 akışları; sürükleme, boyutlandırma ve sabitlemenin yenilemeden sonra korunması; **sabitleme kaldırılınca ve kutu yeniden çizilince sürüklemenin sürmesi**; klavyeyle taşıma; XSS denemesi; Gemini taklidiyle geçerli, geçersiz, bozuk, 503 ve 8 saniyelik zaman aşımı senaryoları; kural ve yapay zekâ önerisinin birleşmesi; tasarım seçenekleri ve **tasarım stüdyosu** (palet düğmesi, “tasarımını değiştir”, hazır tema, renk, yazı, karıştır, klavye, Hayır); **36 ek türün her örneğinin hatasız kurulması**; hesaplayıcıların doğruluğu (kredi, VKİ, not ortalaması, birim) ve yazarken odağın korunması; kanban, ilaç ve ölçüm kayıtlarının yenilemeden sonra durması; kripto, altın, Vikipedi, tatil, hava kalitesi, video ve harita; XOX’un yenilmezliği, sayı tahmini, hafıza oyunu; 40 kutu sınırı; tür ipucunun daraltılmış şemayla gitmesi ve bozuk çıktıda tam şemayla yeniden denenmesi; serbest kutu; yönlendirme paneli |
| Ekran görüntüsü | **2 / 2 geçti** | `boş tuval` ve `dolu tuval (6 kutu)`; saat ve rastgelelik sabitlenmiş, piksel karşılaştırmalı (`e2e/ekran/`) |
| Yapay zekâ ölçümü (Gemini) | **Tür 55 / 57, tam eşleşme 38 / 57 (tür ipucuyla 48 / 57), belirsiz 5 / 5, belirlenimcilik 62 / 62** | Altın setin 62 niyeti kural katmanı atlanarak doğrudan Gemini’ye gönderildi, her biri iki kez; kutu örnekleri bir kez de tür ipucuyla. Ayrıntı aşağıda. |

[tests/golden.json](tests/golden.json), niyetleri ve beklenen kutu tanımlarını içerir: 57 kutu (yeni türlerden 22’si dahil),
5 “belirsiz” (yapay zekâya kalan; serbest kutu ya da ret beklenir) ve 2 “ret” örneği. Kural katmanı bu setin tamamını geçer.

### Sürükleme akıcılığı

Sürüklerken hafif bir kasma vardı. 8 kutulu bir tuvalde kutuyu 90 adımda sürükleyip her karenin süresini
`requestAnimationFrame` ile ölçtüm (Playwright, başsız Chromium). Eski durum, eski CSS kuralları geri eklenerek
yeniden kuruldu; her biri iki kez çalıştırıldı:

| | Ortalama kare | 95. yüzdelik | En uzun kare | 25 ms’yi aşan kare |
|---|---|---|---|---|
| Önce (1. / 2. çalıştırma) | 17,9 / 18,8 ms | 33,3 ms | 50 ms | 6 / 92 · 11 / 95 |
| Sonra (1. / 2. çalıştırma) | 16,7 / 16,7 ms | 16,8 ms | 16,8 ms | 0 / 91 · 0 / 93 |

Neden: Arka plandaki tam ekran ebru tuvalinde bir CSS `filter` vardı. Sayfada herhangi bir yer yeniden boyandığında
tarayıcı bu süzgeci bütün ekran boyunca yeniden hesaplıyordu. Süzgeç kaldırıldı, tuval kendi katmanına alındı
(`will-change: transform`) ve kutulara `contain: layout paint style` eklendi. Bir test süzgecin geri gelmesini engeller.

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

[scripts/llm-eval.mjs](scripts/llm-eval.mjs), GitHub Actions’ta elle çalıştırılır ([llm-eval.yml](.github/workflows/llm-eval.yml)). Anahtar depo sırrı olarak verilir. Her ölçümde görülen hatalara göre istemi düzelttim; sonuçların hepsi depoda duruyor. v4’te iki geçiş var: önce tam şemayla (model tek başına), sonra kutu örnekleri **tür ipucuyla** (aşağıda).

| | v1 ([sonuç](tests/llm-sonuc-istem-v1.json)) | v2 ([sonuç](tests/llm-sonuc-istem-v2.json)) | v3 ([sonuç](tests/llm-sonuc-istem-v3.json)) | v4, tam şema ([sonuç](tests/llm-sonuc.json)) | v4, tür ipuçlu |
|---|---|---|---|---|---|
| Altın set | 26 istek, 14 tür | 26 istek, 14 tür | 40 istek, 24 tür | **62 istek, 60 tür** | 57 kutu isteği |
| Doğru kutu türü | 24 / 24 | 24 / 24 | 35 / 35 | 55 / 57 | (tür verilir) |
| Beklenen alanların tamamı doğru | 12 / 24 | 16 / 24 | 24 / 35 | 38 / 57 (%67) | **48 / 57 (%84)** |
| Belirsiz istekte doğru davranış | 0 / 2 | 2 / 2 | 5 / 5 | **5 / 5** | – |
| Reddedilen çıktı (şema ya da bozuk JSON) | 0 | 0 | 0 | 1 | 2 |
| İki çalıştırmada birebir aynı çıktı | 26 / 26 | 26 / 26 | 40 / 40 | 62 / 62 | – |
| Gecikme (medyan) | 923 ms | 942 ms | 733 ms | 731 ms | 924 ms |
| Ortalama token (girdi / çıktı) | 1.142 / 134 | 1.437 / 145 | 2.502 / 120 | 4.782 / 115 | 4.835 / 136 |

- **v2:** Türkçe renk adlarının ebru boyalarına eşlenmesi, “zorunlu bilgi yoksa uydurma” kuralı, istemde bugünün gün adı.
- **v3:** serbest kutu, öneriyle ret ve tür sınırları (takvim tarihi biçimi, saatsiz planların serbest kutuya gitmesi).
- **v4:** 36 yeni tür, 12 stil ve 4 yazı alanı, yeni türlerin sınırları ve **tür ipucu**.

**Tür ipucu neden var?** Tam şema 60 türün alanlarını tek nesnede toplar. Canlı denemede “Lahmacun tarifi” tarif türüne gitti ama model malzeme ve adımlar yerine başka türlerin alanlarını (`zamanlar`, `yakinlik`) doldurdu; doğrulayıcı kutuyu reddetti. Kural katmanı türü tanıyıp alanları dolduramadığında (bilinmeyen tarif, tanımadığı bir yer adı) uygulama artık bu türü aracıya ipucu olarak gönderir. Aracı yalnızca katalogdaki tür adlarını kabul eder ve modele **yalnızca o türün alanlarını** içeren bir şema verir; zorunlu alanlar şemada da zorunludur, seçimler kendi listesiyle sınırlanır. Sonuç: tam eşleşme 38/57’den 48/57’ye çıktı. Canlıda “Lahmacun tarifi” ve “İskender nasıl yapılır” artık birimleriyle malzeme ve adım listesi üretiyor.

**Bilinen sınır:** Ölçümde birim çevirici ipuçlu şemada “5.0000…” diye bitmeyen bir sayı üretti ve çıktı sınırında kesildi (bozuk JSON, kutu oluşmaz). Bunun üzerine ipuçlu şemada sayılar en sona alındı, ondalıklı sayılar metin olarak istenir (“5”) ve bozuk çıktıda istek tam şemayla bir kez yeniden sorulur. Canlı denemede birim çevirici bu hâliyle de tekrara girdi; ancak birim çevirme isteklerinin hepsini kural katmanı çözdüğü için uygulamada bu yola düşülmüyor. Bu son değişikliklerden sonra tam ölçüm tekrarlanamadı: Gemini’nin ücretsiz katmanındaki günlük kota o gün dört tam ölçümle dolmuştu. Tablodaki v4 sütunları bu değişikliklerden hemen önceki ölçümdür.

Kalan farklar çoğunlukla biçimsel (başlıkta “sınavım” yerine “sınavı”, notun içine tarih eklenmesi). Gerçek eksikler de var: haftanın gününden tarih hesaplama, hedef birimi ve harcama kalemleri bazen boş kalıyor. Bu istekleri, altın setin tamamını doğru çözen **kural katmanı** karşılıyor; Gemini kuralların tanımadığı ya da dolduramadığı isteklere bakıyor. Hibrit tasarımın gerekçesi bu ölçüm.

## Sorgu başına maliyet

- **Kural katmanı:** Hiçbir ağ çağrısı yapmaz, maliyeti sıfırdır. Altın setteki isteklerin %89’unu (57/64) bu katman çözer; 60 türün her birinin örnek isteği de kural katmanında çözülür.
- **Yapay zekâ katmanı:** Ölçümde bir istek ortalama **4.782 girdi** ve **115 çıktı** tokeni kullandı (v4, `gemini-3.1-flash-lite`). İstem 60 türü, 12 stili ve serbest kutunun yapı taşlarını tanıttığı için v3’e göre neredeyse iki katına çıktı. Ücretli katman fiyatıyla ($0,25 girdi / $1,50 çıktı, 1M token başına):

  4.782 × 0,25 / 10⁶ + 115 × 1,50 / 10⁶ ≈ **$0,00137**. Bu, 1 dolara yaklaşık 730 sorgu demektir. Tür ipuçlu istek ≈ $0,00141.

  Gemini API’nin ücretsiz katmanında bu tutar ödenmez. Uygulama her yapay zekâ çağrısında gerçek token sayısını ve tahmini maliyeti karar izinde gösterir.

## Ekran görüntüleri

| Ek türlerden seçki: kanban, kripto, not ortalaması, kredi, güneş ve ay, XOX, altın | Tasarım stüdyosu: 12 stil, 12 renk, 4 yazı, 16 hazır tema |
|---|---|
| ![Ek türler](docs/cok-tur.png) | ![Tasarım stüdyosu](docs/tasarim-studyosu.png) |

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
