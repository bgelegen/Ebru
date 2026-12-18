// Kutu kataloğu: her kutu türünün alanları, sınırları, varsayılan boyutu ve rengi.
// Hem doğrulayıcı (sema.js) hem yapay zekâ istemi (istem.js) hem de çizim bu tek kaynaktan beslenir.
import { PARA_KODLARI } from './sehirler.js';

export const RENKLER = {
  civit: 'Çivit',
  lahor: 'Lahor',
  toprak: 'Toprak yeşili',
  zerdecal: 'Zerdeçal',
  kokboya: 'Kök boya',
  gul: 'Gül kurusu'
};
export const RENK_ADLARI = Object.keys(RENKLER);

// Kutunun görünümü: ebru (kenar ebrulu kâğıt), mürekkep (renk zemine dolar), sade (çizgisiz, yalın).
export const GORUNUMLER = { ebru: 'Ebru', murekkep: 'Mürekkep', sade: 'Sade' };
export const GORUNUM_ADLARI = Object.keys(GORUNUMLER);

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

export const TUR_ADLARI = Object.keys(TURLER);
export const SINIR = { niyet: 400, baslik: 50, kutu: 40, sutun: 12, satir: 12 };
