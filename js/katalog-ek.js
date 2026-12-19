// Ek kutu türleri: hesaplayıcılar, takipçiler, canlı veriler, oyunlar ve odak araçları.
// katalog.js bu tanımları TURLER'e ekler; doğrulayıcı, istem ve çizim aynı kaynaktan beslenir.

const metin = (max, ek = {}) => ({ tip: 'metin', max, ...ek });
const sayi = (min, max, ek = {}) => ({ tip: 'sayi', min, max, ...ek });
const secim = (secenekler, varsayilan) => ({ tip: 'secim', secenekler, varsayilan });
const saat = { tip: 'desen', desen: /^([01]\d|2[0-3]):[0-5]\d$/ };
const gun = { tip: 'desen', desen: /^\d{4}-\d{2}-\d{2}$/ };
const yer = { sehir: metin(60, { zorunlu: true }), ara: metin(60), ulke: { tip: 'desen', desen: /^[A-Z]{2}$/ } };

export const OLCULER = {
  uzunluk: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inc: 0.0254, ayak: 0.3048, yarda: 0.9144, mil: 1609.344 },
  agirlik: { mg: 0.001, g: 1, kg: 1000, ton: 1e6, ons: 28.349523, libre: 453.59237 },
  hacim: { ml: 0.001, l: 1, 'su bardağı': 0.2, 'çay bardağı': 0.1, 'yemek kaşığı': 0.015, 'çay kaşığı': 0.005, galon: 3.785411, m3: 1000 },
  alan: { m2: 1, km2: 1e6, dekar: 1000, dönüm: 1000, hektar: 1e4, ft2: 0.092903 },
  hiz: { 'km/sa': 1, 'm/sn': 3.6, 'mil/sa': 1.609344, knot: 1.852 },
  veri: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 },
  zaman: { saniye: 1, dakika: 60, saat: 3600, gün: 86400, hafta: 604800, yıl: 31557600 },
  sicaklik: { '°C': 'c', '°F': 'f', K: 'k' }
};
export const OLCU_ADLARI = { uzunluk: 'Uzunluk', agirlik: 'Ağırlık', hacim: 'Hacim', alan: 'Alan', hiz: 'Hız', veri: 'Veri', zaman: 'Zaman', sicaklik: 'Sıcaklık' };
const TUM_BIRIMLER = [...new Set(Object.values(OLCULER).flatMap((o) => Object.keys(o)))];

export const EK_TURLER = {
  // ---------- hesaplayıcılar ----------
  birim_cevirici: {
    ad: 'Birim çevirici', renk: 'gok', boyut: [3, 5], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'Uzunluk, ağırlık, hacim, alan, hız, veri, zaman ve sıcaklık birimlerini çevirir (mutfak ölçüleri dahil).',
    alanlar: { kip: secim(Object.keys(OLCULER), 'uzunluk'), miktar: sayi(-1e12, 1e12, { varsayilan: 1 }), birim: secim(TUM_BIRIMLER), hedef_birim: secim(TUM_BIRIMLER) }
  },
  vki: {
    ad: 'Vücut kitle indeksi', renk: 'toprak', boyut: [3, 4], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'Boy ve kilodan VKİ ve sağlıklı kilo aralığı (DSÖ sınıflaması).',
    alanlar: { boy: sayi(50, 250, { varsayilan: 170 }), kilo: sayi(10, 400, { varsayilan: 70 }) }
  },
  kredi: {
    ad: 'Kredi hesaplama', renk: 'zeytin', boyut: [3, 5], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'Anapara, aylık faiz oranı ve vadeye göre aylık taksit, toplam geri ödeme ve faiz (BSMV/KKDF dahil edilebilir).',
    alanlar: { miktar: sayi(100, 1e10, { varsayilan: 100000 }), faiz: sayi(0, 20, { varsayilan: 3 }), vade: sayi(1, 360, { tam: true, varsayilan: 12 }), vergi: { tip: 'mantik', varsayilan: true } }
  },
  yuzde: {
    ad: 'Yüzde hesaplama', renk: 'mercan', boyut: [3, 4], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'İndirim, KDV ekleme/çıkarma, yüzde kaçı ve artış oranı hesapları.',
    alanlar: { kip: secim(['indirim', 'kdv', 'oran', 'artis'], 'indirim'), miktar: sayi(-1e12, 1e12, { varsayilan: 1000 }), oran: sayi(-1000, 1000, { varsayilan: 20 }) }
  },
  hesap_bolme: {
    ad: 'Hesap bölme', renk: 'kahve', boyut: [3, 4], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'Restoran hesabını kişilere böler, isteğe bağlı bahşiş ekler.',
    alanlar: { miktar: sayi(0, 1e9, { varsayilan: 1000 }), kisi: sayi(1, 100, { tam: true, varsayilan: 4 }), oran: sayi(0, 50, { varsayilan: 0 }) }
  },
  not_ortalamasi: {
    ad: 'Not ortalaması', renk: 'civit', boyut: [4, 4], enAz: [3, 4], grup: 'Hesaplayıcılar',
    tarif: 'Derslerin kredisi (AKTS) ve harf notuyla ağırlıklı not ortalaması (4,00 sistemi).',
    alanlar: { ders_notlari: { tip: 'dizi', enFazla: 30, varsayilan: [], oge: { ad: metin(40, { zorunlu: true }), kredi: sayi(0.5, 30, { zorunlu: true }), harf: secim(['AA', 'BA', 'BB', 'CB', 'CC', 'DC', 'DD', 'FD', 'FF']) } } }
  },
  yas: {
    ad: 'Yaş hesaplama', renk: 'gul', boyut: [3, 4], enAz: [3, 2], grup: 'Hesaplayıcılar',
    tarif: 'Doğum tarihinden yıl-ay-gün olarak yaş, yaşanan gün sayısı ve sonraki doğum gününe kalan süre.',
    alanlar: { tarih: gun, etiket: metin(40, { varsayilan: '' }) }
  },
  sifre: {
    ad: 'Şifre üretici', renk: 'is', boyut: [3, 4], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'Tarayıcıda güvenli rastgele şifre üretir; hiçbir yere gönderilmez ve kaydedilmez.',
    alanlar: { uzunluk: sayi(6, 64, { tam: true, varsayilan: 16 }) }
  },
  kelime_sayaci: {
    ad: 'Kelime sayacı', renk: 'lavanta', boyut: [4, 4], enAz: [3, 3], grup: 'Hesaplayıcılar',
    tarif: 'Yazılan metnin kelime, karakter, cümle sayısı ve okuma süresi; isteğe bağlı kelime hedefi.',
    alanlar: { metin: metin(5000, { varsayilan: '' }), hedef: sayi(0, 100000, { tam: true, varsayilan: 0 }) }
  },
  plaka: {
    ad: 'Plaka kodları', renk: 'kokboya', boyut: [3, 3], enAz: [2, 3], grup: 'Hesaplayıcılar',
    tarif: 'Plaka kodundan ili, il adından plaka kodunu bulur (81 il).',
    alanlar: { metin: metin(30, { varsayilan: '' }) }
  },

  // ---------- takip ----------
  ruh_hali: {
    ad: 'Ruh hâli', renk: 'lavanta', boyut: [4, 3], enAz: [3, 3], grup: 'Takip',
    tarif: 'Her gün bir ruh hâli seçilir; son 5 haftanın renkli takvimi ve en sık görülen hâl.',
    alanlar: {}
  },
  olcum: {
    ad: 'Ölçüm günlüğü', renk: 'toprak', boyut: [4, 4], enAz: [3, 3], grup: 'Takip',
    tarif: 'Kilo, tansiyon, şeker, adım gibi bir ölçümün günlük kaydı; çizgi grafik ve hedef.',
    alanlar: { ad: metin(30, { zorunlu: true }), birim: metin(12, { varsayilan: '' }), hedef_deger: sayi(-1e6, 1e6) }
  },
  ilac: {
    ad: 'İlaç takibi', renk: 'kokboya', boyut: [3, 3], enAz: [3, 2], grup: 'Takip',
    tarif: 'Günlük ilaçlar ve saatleri; içildi olarak işaretlenir, her gün sıfırlanır.',
    alanlar: { zamanlar: { tip: 'dizi', enAz: 1, enFazla: 12, zorunlu: true, oge: { ad: metin(40, { zorunlu: true }), saat: { ...saat, zorunlu: true } } } }
  },
  abonelik: {
    ad: 'Abonelikler', renk: 'gul', boyut: [3, 4], enAz: [3, 3], grup: 'Takip',
    tarif: 'Aylık abonelikler (Netflix, Spotify…), toplam tutar ve en yakın ödeme günü.',
    alanlar: {
      para: metin(6, { varsayilan: 'TL' }),
      kalemler: { tip: 'dizi', enFazla: 30, varsayilan: [], oge: { ad: metin(40, { zorunlu: true }), tutar: sayi(0, 1e7, { zorunlu: true }), gun: sayi(1, 31, { tam: true }) } }
    }
  },
  dogum_gunleri: {
    ad: 'Doğum günleri', renk: 'mercan', boyut: [3, 4], enAz: [3, 3], grup: 'Takip',
    tarif: 'Yakınların doğum günleri; en yakın olandan başlayarak kalan gün ve yaş.',
    alanlar: { notlar: { tip: 'dizi', enFazla: 60, varsayilan: [], oge: { tarih: { ...gun, zorunlu: true }, metin: metin(40, { zorunlu: true }) } } }
  },
  gun_sayaci: {
    ad: 'Gün sayacı', renk: 'toprak', boyut: [3, 3], enAz: [2, 2], grup: 'Takip',
    tarif: 'Bir tarihten bu yana geçen gün (sigarayı bırakalı, evli, iş başlangıcı).',
    alanlar: { tarih: { tip: 'tarih', zorunlu: true }, etiket: metin(60, { varsayilan: '' }) }
  },
  pano: {
    ad: 'Görev panosu', renk: 'civit', boyut: [6, 4], enAz: [5, 3], grup: 'Takip',
    tarif: 'Kanban: Yapılacak / Sürüyor / Bitti sütunları, kartlar sütunlar arasında taşınır.',
    alanlar: { maddeler: { tip: 'dizi', enFazla: 40, varsayilan: [], oge: { metin: metin(80, { zorunlu: true }), asama: secim(['yapilacak', 'suruyor', 'bitti'], 'yapilacak') } } }
  },

  // ---------- canlı veri ----------
  kripto: {
    ad: 'Kripto paralar', renk: 'zerdecal', boyut: [3, 3], enAz: [3, 2], grup: 'Canlı veri',
    tarif: 'Bitcoin, Ethereum vb. anlık fiyat ve 24 saatlik değişim (CoinGecko).',
    alanlar: {
      varliklar: { tip: 'dizi', enAz: 1, enFazla: 8, zorunlu: true, oge: { tip: 'secim', secenekler: ['bitcoin', 'ethereum', 'tether', 'binancecoin', 'solana', 'ripple', 'cardano', 'dogecoin', 'avalanche-2', 'tron'] } },
      karsi: secim(['TRY', 'USD'], 'TRY')
    }
  },
  altin: {
    ad: 'Altın', renk: 'zerdecal', boyut: [3, 4], enAz: [3, 2], grup: 'Canlı veri',
    tarif: 'Gram, çeyrek, yarım, tam altın ve ons fiyatı (uluslararası ons fiyatından hesaplanır, kuyumcu fiyatı değildir).',
    alanlar: { miktar: sayi(0, 1e6, { varsayilan: 0 }) }
  },
  hava_kalitesi: {
    ad: 'Hava kalitesi', renk: 'lahor', boyut: [3, 4], enAz: [3, 2], grup: 'Canlı veri',
    tarif: 'Bir şehrin hava kalitesi indeksi, PM2.5, PM10 ve UV (Open-Meteo).',
    alanlar: yer
  },
  gunes_ay: {
    ad: 'Güneş ve Ay', renk: 'zerdecal', boyut: [3, 4], enAz: [3, 2], grup: 'Canlı veri',
    tarif: 'Gün doğumu, gün batımı, gün uzunluğu ve ay evresi.',
    alanlar: yer
  },
  vikipedi: {
    ad: 'Vikipedi', renk: 'is', boyut: [4, 4], enAz: [3, 3], grup: 'Canlı veri',
    tarif: 'Bir konunun Türkçe Vikipedi özeti ve maddeye bağlantı.',
    alanlar: { konu: metin(80, { zorunlu: true }) }
  },
  tatil: {
    ad: 'Resmî tatiller', renk: 'kokboya', boyut: [4, 4], enAz: [3, 3], grup: 'Canlı veri',
    tarif: 'Yaklaşan resmî tatiller ve dini bayramlar, kalan gün (Nager.Date).',
    alanlar: { ulke: { tip: 'desen', desen: /^[A-Z]{2}$/, varsayilan: 'TR' }, adet: sayi(3, 15, { tam: true, varsayilan: 6 }) }
  },
  harita: {
    ad: 'Harita', renk: 'lahor', boyut: [5, 4], enAz: [3, 3], grup: 'Canlı veri',
    tarif: 'Bir yerin OpenStreetMap haritası.',
    alanlar: { ...yer, yakinlik: sayi(3, 18, { tam: true, varsayilan: 12 }) }
  },
  video: {
    ad: 'Video', renk: 'kokboya', boyut: [5, 4], enAz: [3, 3], grup: 'Canlı veri',
    tarif: 'Bir YouTube videosunu tuvale gömer (gizlilik modunda).',
    alanlar: { url: { tip: 'url', zorunlu: true } }
  },

  // ---------- eğlence ----------
  xox: {
    ad: 'XOX', renk: 'civit', boyut: [3, 5], enAz: [3, 4], grup: 'Eğlence',
    tarif: 'Bilgisayara karşı XOX (tic-tac-toe); kolay ya da yenilmez zorlukta.',
    alanlar: { kip: secim(['kolay', 'zor'], 'zor') }
  },
  hafiza: {
    ad: 'Hafıza oyunu', renk: 'gul', boyut: [4, 5], enAz: [3, 4], grup: 'Eğlence',
    tarif: 'Eş kartları bulma oyunu; hamle sayısı ve en iyi skor.',
    alanlar: { adet: sayi(4, 10, { tam: true, varsayilan: 8 }) }
  },
  sayi_tahmin: {
    ad: 'Sayı tahmini', renk: 'mercan', boyut: [3, 3], enAz: [3, 3], grup: 'Eğlence',
    tarif: 'Aklımdan tuttuğum sayıyı tahmin et; büyük/küçük ipucu.',
    alanlar: { hedef: sayi(10, 10000, { tam: true, varsayilan: 100 }) }
  },
  gunun_kelimesi: {
    ad: 'Günün kelimesi', renk: 'lahor', boyut: [3, 3], enAz: [3, 2], grup: 'Eğlence',
    tarif: 'Her gün bir İngilizce kelime: okunuş, anlam ve örnek cümle.',
    alanlar: {}
  },
  bilgi: {
    ad: 'Günün bilgisi', renk: 'zeytin', boyut: [3, 3], enAz: [3, 2], grup: 'Eğlence',
    tarif: 'Her gün ilginç ve doğrulanabilir bir bilgi.',
    alanlar: {}
  },
  tarif: {
    ad: 'Tarif', renk: 'mercan', boyut: [4, 5], enAz: [3, 4], grup: 'Düzen',
    tarif: 'Yemek tarifi: malzemeler (porsiyona göre ölçeklenir) ve adımlar.',
    alanlar: {
      porsiyon: sayi(1, 50, { tam: true, varsayilan: 4 }),
      malzemeler: { tip: 'dizi', enAz: 1, enFazla: 30, zorunlu: true, oge: { ad: metin(40, { zorunlu: true }), miktar: sayi(0, 10000), birim: metin(20) } },
      adimlar: { tip: 'dizi', enAz: 1, enFazla: 20, zorunlu: true, oge: { tip: 'metin', max: 240 } }
    }
  },

  // ---------- odak ve sağlık ----------
  nefes: {
    ad: 'Nefes egzersizi', renk: 'lahor', boyut: [3, 4], enAz: [3, 3], grup: 'Odak',
    tarif: 'Rehberli nefes: 4-7-8, kutu nefesi ya da derin nefes; canlı halka ile.',
    alanlar: { kip: secim(['dort_yedi_sekiz', 'kutu', 'derin'], 'kutu') }
  },
  metronom: {
    ad: 'Metronom', renk: 'is', boyut: [3, 3], enAz: [3, 3], grup: 'Odak',
    tarif: 'Müzik çalışması için ayarlanabilir tempolu metronom (BPM).',
    alanlar: { tempo: sayi(30, 240, { tam: true, varsayilan: 90 }) }
  },
  ses_ortami: {
    ad: 'Odak sesi', renk: 'gok', boyut: [3, 3], enAz: [3, 2], grup: 'Odak',
    tarif: 'Odaklanma ya da uyku için beyaz, pembe, kahverengi gürültü, yağmur ve dalga sesi (tarayıcıda üretilir).',
    alanlar: { kip: secim(['beyaz', 'pembe', 'kahverengi', 'yagmur', 'dalga'], 'yagmur') }
  },
  alarm: {
    ad: 'Alarm', renk: 'kokboya', boyut: [3, 3], enAz: [3, 2], grup: 'Odak',
    tarif: 'Günün belirli saatlerinde çalan hatırlatıcılar (sekme açıkken).',
    alanlar: { zamanlar: { tip: 'dizi', enAz: 1, enFazla: 10, zorunlu: true, oge: { ad: metin(40, { zorunlu: true }), saat: { ...saat, zorunlu: true } } } }
  },
  cizim: {
    ad: 'Çizim tahtası', renk: 'is', boyut: [4, 4], enAz: [3, 3], grup: 'Odak',
    tarif: 'Parmakla ya da fareyle karalama; renk seçimi, geri al, temizle.',
    alanlar: {}
  }
};

export const EK_ORNEKLER = {
  birim_cevirici: '5 mil kaç km', vki: 'Vücut kitle indeksi hesapla: 1.75 boy 72 kilo', kredi: '100 bin TL kredi 12 ay %3 faiz',
  yuzde: '1500 TL’ye %20 indirim', hesap_bolme: 'Hesabı 4 kişiye böl: 2400 TL', not_ortalamasi: 'Not ortalamamı hesapla',
  yas: 'Yaşımı hesapla: 14.05.2004', sifre: 'Güçlü şifre üret', kelime_sayaci: 'Kelime sayacı', plaka: 'Plaka kodları',
  ruh_hali: 'Ruh hâli takibi', olcum: 'Kilo takibi, hedef 70 kg', ilac: 'İlaç takibi: vitamin 09:00, demir 21:00',
  abonelik: 'Aboneliklerim: Netflix 229, Spotify 99', dogum_gunleri: 'Doğum günleri: annem 4 mart, Ali 12 ağustos',
  gun_sayaci: 'Sigarayı bırakalı kaç gün oldu: 1 ekim', pano: 'Görev panosu: rapor yaz, slayt hazırla', kripto: 'Bitcoin ve Ethereum fiyatı',
  altin: 'Gram altın kaç TL', hava_kalitesi: 'İstanbul hava kalitesi', gunes_ay: 'Güneş ne zaman batıyor', vikipedi: 'Mimar Sinan kimdir',
  tatil: 'Resmî tatiller', harita: 'Kapadokya haritası', video: 'Video ekle: https://www.youtube.com/watch?v=jNQXAC9IVRw', xox: 'XOX oynayalım',
  hafiza: 'Hafıza oyunu', sayi_tahmin: 'Sayı tahmin oyunu', gunun_kelimesi: 'Günün İngilizce kelimesi', bilgi: 'Günün bilgisi',
  tarif: 'Mercimek çorbası tarifi', nefes: 'Nefes egzersizi', metronom: '120 bpm metronom', ses_ortami: 'Yağmur sesi', alarm: 'Alarm kur: kalk 07:30',
  cizim: 'Çizim tahtası'
};
