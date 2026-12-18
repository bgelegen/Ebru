// Tasarım sistemi: stil × renk × yazı bileşimleri ve elle seçilmiş hazır temalar.
// Tasarım değişikliği verinin hiçbir alanına dokunmaz; yalnızca gorunum, renk ve yazi değişir.
import { GORUNUM_ADLARI, RENK_ADLARI, YAZI_ADLARI } from './katalog.js';

// Birbirine yakışan, adı olan bileşimler. Stüdyoda tek dokunuşla uygulanır ve yeni kutunun
// seçeneklerinde çeşitlilik için kullanılır.
export const HAZIR_TEMALAR = [
  { ad: 'İznik', gorunum: 'cini', renk: 'civit', yazi: 'klasik' },
  { ad: 'Gece mavisi', gorunum: 'gece', renk: 'gok', yazi: 'modern' },
  { ad: 'Okul defteri', gorunum: 'defter', renk: 'civit', yazi: 'el' },
  { ad: 'Saray', gorunum: 'tezhip', renk: 'kokboya', yazi: 'klasik' },
  { ad: 'Sabah gazetesi', gorunum: 'gazete', renk: 'is', yazi: 'klasik' },
  { ad: 'Lokum', gorunum: 'pastel', renk: 'gul', yazi: 'el' },
  { ad: 'Zeytinlik', gorunum: 'pastel', renk: 'zeytin', yazi: 'modern' },
  { ad: 'Afiş', gorunum: 'blok', renk: 'mercan', yazi: 'daktilo' },
  { ad: 'Gün batımı', gorunum: 'degrade', renk: 'mercan', yazi: 'modern' },
  { ad: 'Lavanta', gorunum: 'degrade', renk: 'lavanta', yazi: 'el' },
  { ad: 'Terminal', gorunum: 'gece', renk: 'zeytin', yazi: 'daktilo' },
  { ad: 'Kahvehane', gorunum: 'defter', renk: 'kahve', yazi: 'daktilo' },
  { ad: 'Lahor suyu', gorunum: 'murekkep', renk: 'lahor', yazi: 'klasik' },
  { ad: 'Çizgi roman', gorunum: 'blok', renk: 'zerdecal', yazi: 'el' },
  { ad: 'Yalın', gorunum: 'kontur', renk: 'is', yazi: 'modern' },
  { ad: 'Klasik ebru', gorunum: 'ebru', renk: 'civit', yazi: 'klasik' }
];

export const TASARIM_SAYISI = GORUNUM_ADLARI.length * RENK_ADLARI.length * YAZI_ADLARI.length;

const ayni = (a, b) => a.gorunum === b.gorunum && a.renk === b.renk && (a.yazi ?? 'klasik') === (b.yazi ?? 'klasik');

// Basit, belirlenimci karma: aynı istek her seferinde aynı seçenekleri getirir.
export function ozet(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

// Yeni kutu için iki farklı hazır tema (ilk seçenekle aynı olmayan, birbirinden farklı stilde).
export function temaSec(tohum, mevcut, adet = 2) {
  const aday = HAZIR_TEMALAR.filter((t) => t.gorunum !== mevcut.gorunum);
  const sonuc = [];
  let i = ozet(tohum) % aday.length;
  while (sonuc.length < adet && aday.length) {
    const t = aday[i % aday.length];
    if (!sonuc.some((x) => x.gorunum === t.gorunum)) sonuc.push(t);
    i += 5; // 5 ile 16 aralarında asal: bütün listeyi dolaşır
    if (sonuc.length < adet && i > aday.length * 6) break;
  }
  return sonuc;
}

// Karıştır: şu anki tasarımdan farklı, rastgele ama uyumlu bir bileşim.
export function karistir(mevcut, rastgele = Math.random) {
  for (let deneme = 0; deneme < 20; deneme++) {
    const t = rastgele() < 0.5
      ? HAZIR_TEMALAR[Math.floor(rastgele() * HAZIR_TEMALAR.length)]
      : {
          gorunum: GORUNUM_ADLARI[Math.floor(rastgele() * GORUNUM_ADLARI.length)],
          renk: RENK_ADLARI[Math.floor(rastgele() * RENK_ADLARI.length)],
          yazi: YAZI_ADLARI[Math.floor(rastgele() * YAZI_ADLARI.length)]
        };
    if (!ayni(t, mevcut)) return { gorunum: t.gorunum, renk: t.renk, yazi: t.yazi };
  }
  return { gorunum: 'ebru', renk: 'civit', yazi: 'klasik' };
}

export const temaAdi = (t) => HAZIR_TEMALAR.find((x) => ayni(x, t))?.ad ?? null;
