// Kutu kataloğu: her kutu türünün alanları, sınırları, varsayılan boyutu ve rengi.
// Hem doğrulayıcı (sema.js) hem yapay zekâ istemi (istem.js) hem de çizim bu tek kaynaktan beslenir.
import { PARA_KODLARI } from './sehirler.js';
import { EK_TURLER, EK_ORNEKLER } from './katalog-ek.js';

export const RENKLER = {
  civit: 'Çivit',
  lahor: 'Lahor',
  toprak: 'Toprak yeşili',
  zerdecal: 'Zerdeçal',
  kokboya: 'Kök boya',
  gul: 'Gül kurusu',
  lavanta: 'Lavanta',
  zeytin: 'Zeytin',
  kahve: 'Kahve',
  is: 'İs karası',
  mercan: 'Mercan',
  gok: 'Gök mavisi'
};
export const RENK_ADLARI = Object.keys(RENKLER);

// Kutunun görünümü (stil). Hepsi aynı veriyi gösterir; yalnızca kâğıt, kenar ve gölge değişir.
export const GORUNUMLER = {
  ebru: 'Ebru', murekkep: 'Mürekkep', sade: 'Sade', cini: 'Çini', defter: 'Defter', gece: 'Gece',
  kontur: 'Kontur', gazete: 'Gazete', pastel: 'Pastel', tezhip: 'Tezhip', blok: 'Blok', degrade: 'Degrade'
};
export const GORUNUM_ADLARI = Object.keys(GORUNUMLER);
export const GORUNUM_TARIFLERI = {
  ebru: 'kenarı ebrulu kâğıt', murekkep: 'renk zemine dolar', sade: 'çizgisiz, yalın', cini: 'İznik çinisi bordürlü sırlı beyaz',
  defter: 'çizgili defter sayfası', gece: 'her temada koyu, ışıyan renk', kontur: 'yalnızca kalın renkli çerçeve', gazete: 'gazete sütunu, çift çizgi',
  pastel: 'renge boyanmış yumuşak zemin', tezhip: 'altın yaldızlı çerçeve', blok: 'kalın çerçeve, keskin gölge', degrade: 'renkten renge geçen zemin'
};

// Yazı tipi: başlık ve büyük sayılar bu yazıyla dizilir.
export const YAZILAR = { klasik: 'Klasik', modern: 'Modern', daktilo: 'Daktilo', el: 'El yazısı' };
export const YAZI_ADLARI = Object.keys(YAZILAR);

export const GUN_KODLARI = ['pzt', 'sal', 'car', 'per', 'cum', 'cmt', 'paz'];

const metin = (max, ek = {}) => ({ tip: 'metin', max, ...ek });
const sayi = (min, max, ek = {}) => ({ tip: 'sayi', min, max, ...ek });

export const TURLER = {
  not: {
    ad: 'Not', renk: 'zerdecal', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Serbest metin notu.',
    alanlar: { metin: metin(1200, { varsayilan: '' }) }
  },
  liste: {
    ad: 'Yapılacaklar', renk: 'civit', boyut: [3, 4], enAz: [2, 2],
    tarif: 'İşaretlenebilir maddeler (yapılacaklar, alışveriş, eksikler).',
    alanlar: {
      maddeler: { tip: 'dizi', enFazla: 30, varsayilan: [], oge: { metin: metin(90, { zorunlu: true }), tamam: { tip: 'mantik', varsayilan: false } } }
    }
  },
  geri_sayim: {
    ad: 'Geri sayım', renk: 'kokboya', boyut: [3, 2], enAz: [2, 2],
    tarif: 'Bir tarihe kalan süre (sınav, doğum günü, teslim).',
    alanlar: { tarih: { tip: 'tarih', zorunlu: true }, etiket: metin(60, { varsayilan: '' }), baslangic: { tip: 'tarih' } }
  },
  saat: {
    ad: 'Dünya saatleri', renk: 'civit', boyut: [4, 2], enAz: [2, 2],
    tarif: 'Bir veya birkaç şehrin yerel saati.',
    alanlar: {
      sehirler: { tip: 'dizi', enAz: 1, enFazla: 6, zorunlu: true, oge: { ad: metin(40, { zorunlu: true }), tz: { tip: 'tz', zorunlu: true } } }
    }
  },
  hava: {
    ad: 'Hava durumu', renk: 'lahor', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Bir şehrin şu anki havası ve günlük tahmini (Open-Meteo).',
    alanlar: {
      sehir: metin(60, { zorunlu: true }),
      ara: metin(60),
      ulke: { tip: 'desen', desen: /^[A-Z]{2}$/ },
      tahmin_gun: sayi(1, 7, { tam: true, varsayilan: 3 })
    }
  },
  doviz: {
    ad: 'Döviz', renk: 'toprak', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Güncel kurlar ve çevirici (Avrupa Merkez Bankası, Frankfurter).',
    alanlar: {
      karsi: { tip: 'secim', secenekler: PARA_KODLARI, varsayilan: 'TRY' },
      paralar: { tip: 'dizi', enAz: 1, enFazla: 5, zorunlu: true, oge: { tip: 'secim', secenekler: PARA_KODLARI } },
      miktar: sayi(0.01, 1e9, { varsayilan: 1 })
    }
  },
  aliskanlik: {
    ad: 'Alışkanlık', renk: 'toprak', boyut: [4, 3], enAz: [3, 2],
    tarif: 'Her gün işaretlenen alışkanlık zinciri.',
    alanlar: { ad: metin(50, { zorunlu: true }), gun_sayisi: sayi(7, 63, { tam: true, varsayilan: 28 }) }
  },
  su: {
    ad: 'Su takibi', renk: 'lahor', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Gün içinde içilen bardak sayısı.',
    alanlar: { hedef_bardak: sayi(1, 20, { tam: true, varsayilan: 8 }), bardak_ml: sayi(100, 1000, { tam: true, varsayilan: 250 }) }
  },
  pomodoro: {
    ad: 'Odak zamanlayıcı', renk: 'kokboya', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Pomodoro tekniği: çalışma ve mola süreleri.',
    alanlar: { calisma_dk: sayi(1, 120, { tam: true, varsayilan: 25 }), mola_dk: sayi(1, 60, { tam: true, varsayilan: 5 }) }
  },
  hedef: {
    ad: 'Hedef', renk: 'zerdecal', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Sayısal bir hedefe ilerleme (kitap, para, kilometre).',
    alanlar: {
      ad: metin(50, { zorunlu: true }),
      hedef_deger: sayi(0.01, 1e9, { zorunlu: true }),
      mevcut: sayi(0, 1e9, { varsayilan: 0 }),
      birim: metin(14, { varsayilan: '' })
    }
  },
  baglantilar: {
    ad: 'Bağlantılar', renk: 'civit', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Sık açılan sitelerin kısayolları (yalnızca https).',
    alanlar: {
      ogeler: { tip: 'dizi', enAz: 1, enFazla: 12, zorunlu: true, oge: { ad: metin(40, { zorunlu: true }), url: { tip: 'url', zorunlu: true } } }
    }
  },
  soz: {
    ad: 'Günün sözü', renk: 'gul', boyut: [4, 2], enAz: [2, 2],
    tarif: 'Sabit bir söz ya da her gün değişen bir atasözü.',
    alanlar: {
      kip: { tip: 'secim', secenekler: ['gunluk', 'sabit'], varsayilan: 'gunluk' },
      metin: metin(240, { varsayilan: '' }),
      kaynak: metin(60, { varsayilan: '' })
    }
  },
  ders_programi: {
    ad: 'Ders programı', renk: 'civit', boyut: [6, 4], enAz: [3, 3],
    tarif: 'Haftalık ders ya da çalışma programı.',
    alanlar: {
      dersler: {
        tip: 'dizi', enFazla: 50, varsayilan: [],
        oge: {
          gun: { tip: 'secim', secenekler: GUN_KODLARI, zorunlu: true },
          saat: { tip: 'desen', desen: /^([01]\d|2[0-3]):[0-5]\d$/, zorunlu: true },
          ad: metin(40, { zorunlu: true }),
          yer: metin(30, { varsayilan: '' })
        }
      }
    }
  },
  grafik: {
    ad: 'Grafik', renk: 'lahor', boyut: [4, 3], enAz: [3, 2],
    tarif: 'Küçük çubuk ya da çizgi grafik (kullanıcının verdiği sayılarla).',
    alanlar: {
      grafik_turu: { tip: 'secim', secenekler: ['cubuk', 'cizgi'], varsayilan: 'cubuk' },
      veriler: { tip: 'dizi', enAz: 2, enFazla: 24, zorunlu: true, oge: { etiket: metin(16, { zorunlu: true }), deger: sayi(-1e9, 1e9, { zorunlu: true }) } },
      birim: metin(14, { varsayilan: '' })
    }
  }
};

Object.assign(TURLER, {
  takvim: {
    ad: 'Takvim', renk: 'civit', boyut: [4, 4], enAz: [3, 4],
    tarif: 'Aylık takvim; bugünü gösterir, günlere kısa not düşülür.',
    alanlar: {
      notlar: { tip: 'dizi', enFazla: 60, varsayilan: [], oge: { tarih: { tip: 'desen', desen: /^\d{4}-\d{2}-\d{2}$/, zorunlu: true }, metin: metin(60, { zorunlu: true }) } }
    }
  },
  hesap_makinesi: {
    ad: 'Hesap makinesi', renk: 'civit', boyut: [3, 4], enAz: [2, 4],
    tarif: 'Dört işlem, yüzde ve parantezli hesap makinesi.',
    alanlar: {}
  },
  zamanlayici: {
    ad: 'Zamanlayıcı', renk: 'kokboya', boyut: [3, 3], enAz: [2, 2],
    tarif: 'Geri sayan zamanlayıcı (dakika) ya da ileri sayan kronometre.',
    alanlar: { kip: { tip: 'secim', secenekler: ['geri', 'ileri'], varsayilan: 'geri' }, dakika: sayi(1, 600, { tam: true, varsayilan: 5 }) }
  },
  harcama: {
    ad: 'Harcamalar', renk: 'toprak', boyut: [3, 4], enAz: [3, 3],
    tarif: 'Harcama listesi, toplam ve isteğe bağlı aylık bütçe.',
    alanlar: {
      butce: sayi(0, 1e9, { varsayilan: 0 }),
      para: metin(6, { varsayilan: 'TL' }),
      kalemler: { tip: 'dizi', enFazla: 60, varsayilan: [], oge: { ad: metin(40, { zorunlu: true }), tutar: sayi(0, 1e9, { zorunlu: true }) } }
    }
  },
  sayac: {
    ad: 'Sayaç', renk: 'gul', boyut: [3, 2], enAz: [2, 2],
    tarif: 'Dokundukça artan sayaç (kahve, şınav, sayfa…).',
    alanlar: { ad: metin(40, { zorunlu: true }), adim: sayi(1, 1000, { tam: true, varsayilan: 1 }), hedef: sayi(0, 1e6, { tam: true, varsayilan: 0 }) }
  },
  kelime_karti: {
    ad: 'Kelime kartları', renk: 'lahor', boyut: [3, 3], enAz: [3, 3],
    tarif: 'Önü ve arkası olan çalışma kartları (kelime, terim, soru-cevap).',
    alanlar: {
      kartlar: { tip: 'dizi', enAz: 1, enFazla: 60, zorunlu: true, oge: { on: metin(80, { zorunlu: true }), arka: metin(160, { zorunlu: true }) } }
    }
  },
  karar: {
    ad: 'Karar ver', renk: 'zerdecal', boyut: [3, 3], enAz: [2, 3],
    tarif: 'Seçenekler arasından rastgele seçim, zar ya da yazı-tura.',
    alanlar: {
      kip: { tip: 'secim', secenekler: ['secim', 'zar', 'yazitura'], varsayilan: 'secim' },
      secenekler: { tip: 'dizi', enFazla: 12, varsayilan: [], oge: { tip: 'metin', max: 40 } }
    }
  },
  namaz: {
    ad: 'Namaz vakitleri', renk: 'lahor', boyut: [3, 4], enAz: [3, 3],
    tarif: 'Bir şehrin günlük namaz vakitleri ve sıradaki vakte kalan süre (Diyanet yöntemi).',
    alanlar: { sehir: metin(60, { zorunlu: true }), ara: metin(60), ulke: { tip: 'desen', desen: /^[A-Z]{2}$/ } }
  },
  deprem: {
    ad: 'Son depremler', renk: 'kokboya', boyut: [4, 4], enAz: [3, 3],
    tarif: 'Türkiye ve çevresindeki son depremler (USGS kataloğu).',
    alanlar: { en_az: sayi(1, 9, { varsayilan: 3 }), adet: sayi(3, 20, { tam: true, varsayilan: 8 }), bolge: { tip: 'secim', secenekler: ['turkiye', 'dunya'], varsayilan: 'turkiye' } }
  },
  serbest: {
    ad: 'Serbest kutu', renk: 'gul', boyut: [4, 4], enAz: [2, 2],
    tarif: 'Hiçbir türe uymayan bilgi, plan ya da notlar için güvenli yapı taşlarından kurulan kutu.',
    alanlar: {
      bloklar: {
        tip: 'dizi', enAz: 1, enFazla: 14, zorunlu: true,
        oge: {
          tip: { tip: 'secim', secenekler: ['baslik', 'paragraf', 'liste', 'numarali', 'yapilacak', 'sayi', 'ilerleme', 'alinti', 'etiketler', 'baglanti', 'ayrac'], zorunlu: true },
          metin: metin(400),
          maddeler: { tip: 'dizi', enFazla: 20, oge: { tip: 'metin', max: 120 } },
          deger: sayi(-1e12, 1e12),
          hedef: sayi(0, 1e12),
          birim: metin(16),
          url: { tip: 'url' }
        }
      }
    }
  }
});

// Serbest kutuda blok türüne göre zorunlu alanlar (doğrulayıcı kullanır).
export const BLOK_KURALI = {
  baslik: ['metin'], paragraf: ['metin'], alinti: ['metin'], liste: ['maddeler'], numarali: ['maddeler'], yapilacak: ['maddeler'],
  etiketler: ['maddeler'], sayi: ['deger'], ilerleme: ['deger', 'hedef'], baglanti: ['metin', 'url'], ayrac: []
};

// "Yapabildiklerim" listesinde ve önerilerde kullanılan örnek istekler.
export const ORNEKLER = {
  hava: 'İzmir’de hava nasıl?', saat: 'Tokyo ve New York saatleri', doviz: 'Dolar ve euro kaç TL', geri_sayim: 'Final sınavıma geri sayım: 12 Ocak 09:00',
  takvim: 'Takvim: 15 Ocak sınav, 20 Ocak doğum günü', liste: 'Alışveriş listesi: süt, ekmek, yumurta', not: 'Not al: toplantı 10:00’da',
  hesap_makinesi: 'Hesap makinesi', zamanlayici: '10 dakikalık zamanlayıcı', pomodoro: '50/10 pomodoro', harcama: 'Harcamalar: market 450, kira 9000, bütçe 20000',
  hedef: 'Bu yıl 24 kitap okuma hedefi', aliskanlik: '30 günlük spor alışkanlığı', su: 'Günde 8 bardak su takibi', sayac: 'Kaç kahve içtiğimi say',
  kelime_karti: 'Kelime kartları: apple = elma, book = kitap', karar: 'Yazı tura at', namaz: 'Ankara namaz vakitleri', deprem: 'Son depremler',
  ders_programi: 'Ders programı: Pazartesi 09:00 Matematik', grafik: 'Grafik: Pazartesi 3, Salı 5, Çarşamba 2', baglantilar: 'GitHub ve YouTube linklerim',
  soz: 'Günün atasözü', serbest: 'Satranç açılışları kopya kâğıdı'
};

Object.assign(TURLER, EK_TURLER);
Object.assign(ORNEKLER, EK_ORNEKLER);

// "Yapabildiklerim" listesinde türler gruplanır.
const GRUP = {
  hava: 'Canlı veri', doviz: 'Canlı veri', saat: 'Canlı veri', namaz: 'Canlı veri', deprem: 'Canlı veri',
  not: 'Düzen', liste: 'Düzen', takvim: 'Düzen', geri_sayim: 'Düzen', ders_programi: 'Düzen', baglantilar: 'Düzen', serbest: 'Düzen',
  hesap_makinesi: 'Hesaplayıcılar', harcama: 'Takip', hedef: 'Takip', aliskanlik: 'Takip', su: 'Takip', sayac: 'Takip', grafik: 'Takip',
  pomodoro: 'Odak', zamanlayici: 'Odak', kelime_karti: 'Eğlence', karar: 'Eğlence', soz: 'Eğlence'
};
for (const [tur, t] of Object.entries(TURLER)) t.grup ??= GRUP[tur] ?? 'Düzen';
export const GRUPLAR = ['Düzen', 'Takip', 'Hesaplayıcılar', 'Canlı veri', 'Odak', 'Eğlence'];

export const TUR_ADLARI = Object.keys(TURLER);
export const SINIR = { niyet: 400, baslik: 50, kutu: 40, sutun: 12, satir: 12 };
