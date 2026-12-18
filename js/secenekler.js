// Tasarım seçenekleri: bir öneriden, yapay zekâya ikinci kez sormadan üç seçenek türetir.
// Birinci seçenek her zaman isteğin kendisidir; diğer ikisi görünümü ve türe göre içeriği değiştirir.
// Kullanıcının verdiği bilgi (şehir, tarih, maddeler, sayılar) hiçbir seçenekte değişmez.
import { TURLER, GORUNUMLER, SINIR } from './katalog.js';
import { temaSec } from './tasarim.js';
import { dogrula } from './sema.js';

const kopya = (t) => structuredClone(t);
const sinirla = (t) => {
  const tip = TURLER[t.tur];
  t.w = Math.min(SINIR.sutun, Math.max(tip.enAz[0], t.w));
  t.h = Math.min(SINIR.satir, Math.max(tip.enAz[1], t.h));
  return t;
};

// Türe özgü içerik seçenekleri: [etiket, değiştirici]. Değiştirici yeni tanımı yerinde düzenler.
const ICERIK = {
  hava: (t) => {
    const g = t.ayar.tahmin_gun;
    const adaylar = [
      ['Yalnızca şu an', (x) => { x.ayar.tahmin_gun = 1; x.h = 2; }],
      ['3 günlük', (x) => { x.ayar.tahmin_gun = 3; x.w = Math.max(x.w, 3); x.h = 3; }],
      ['Haftalık', (x) => { x.ayar.tahmin_gun = 7; x.w = Math.max(x.w, 6); x.h = 3; }]
    ];
    return adaylar.filter(([, f]) => { const x = kopya(t); f(x); return x.ayar.tahmin_gun !== g; });
  },
  geri_sayim: (t) => [
    t.ayar.baslangic ? ['İlerleme çubuksuz', (x) => { delete x.ayar.baslangic; }] : ['İlerleme çubuklu', (x) => { x.ayar.baslangic = new Date().toISOString(); }],
    ['Geniş', (x) => { x.w = Math.max(x.w + 1, 4); }]
  ],
  grafik: (t) => [
    [t.ayar.grafik_turu === 'cizgi' ? 'Çubuk grafik' : 'Çizgi grafik', (x) => { x.ayar.grafik_turu = x.ayar.grafik_turu === 'cizgi' ? 'cubuk' : 'cizgi'; }],
    ['Geniş', (x) => { x.w = Math.min(SINIR.sutun, x.w + 2); }]
  ],
  saat: (t) => [
    t.w >= t.ayar.sehirler.length * 2 ? ['Dar', (x) => { x.w = Math.max(3, Math.ceil(x.w / 2)); x.h = Math.max(x.h, Math.min(4, x.ayar.sehirler.length + 1)); }] : ['Yan yana', (x) => { x.w = Math.min(SINIR.sutun, x.ayar.sehirler.length * 3); }],
    ['Büyük', (x) => { x.w = Math.min(SINIR.sutun, x.w + 1); x.h += 1; }]
  ],
  doviz: () => [['Geniş', (x) => { x.w += 1; }], ['Uzun', (x) => { x.h += 1; }]],
  liste: () => [['Uzun', (x) => { x.h += 2; }], ['Geniş', (x) => { x.w += 1; }]],
  not: () => [['Geniş', (x) => { x.w += 2; }], ['Küçük', (x) => { x.w = 2; x.h = 2; }]],
  aliskanlik: () => [['Geniş', (x) => { x.w += 2; x.h = Math.max(2, x.h - 1); }], ['Kompakt', (x) => { x.w = 3; }]],
  ders_programi: () => [['Tam genişlik', (x) => { x.w = SINIR.sutun; }], ['Uzun', (x) => { x.h += 2; }]],
  soz: () => [['Geniş', (x) => { x.w += 2; }], ['Kare', (x) => { x.w = 3; x.h = 3; }]],
  baglantilar: () => [['Geniş', (x) => { x.w += 2; }], ['Uzun', (x) => { x.h += 1; }]]
};

const VARSAYILAN = () => [['Geniş', (x) => { x.w += 1; }], ['Büyük', (x) => { x.w += 1; x.h += 1; }]];

// Dönüş: [{ ad, aciklama, tanim }] — 3 seçenek (tanım geçersiz kalırsa daha az).
// tohum: aynı istek aynı seçenekleri getirsin diye (genellikle kullanıcının cümlesi).
export function secenekUret(tanim, tohum = '', { renkSabit = false } = {}) {
  const ilk = kopya(tanim);
  ilk.gorunum ??= 'ebru';
  ilk.yazi ??= 'klasik';
  const temalar = temaSec(`${tohum}|${tanim.tur}`, ilk);
  const icerik = (ICERIK[tanim.tur] ?? VARSAYILAN)(ilk);
  while (icerik.length < 2) icerik.push(...VARSAYILAN());
  const sonuc = [{ ad: GORUNUMLER[ilk.gorunum], aciklama: 'İsteğin', tanim: ilk }];
  for (let i = 0; i < 2; i++) {
    const x = kopya(ilk);
    const [etiket, degistir] = icerik[i];
    degistir(x);
    const t = temalar[i] ?? { gorunum: Object.keys(GORUNUMLER).filter((g) => g !== ilk.gorunum)[i], renk: x.renk, yazi: x.yazi };
    // Kullanıcı rengi kendisi söylediyse renk korunur; yalnızca stil ve yazı değişir.
    Object.assign(x, { gorunum: t.gorunum, yazi: t.yazi, renk: renkSabit ? x.renk : t.renk });
    const d = dogrula(sinirla(x));
    if (d.ok) sonuc.push({ ad: t.ad ?? GORUNUMLER[x.gorunum], aciklama: etiket, tanim: d.tanim });
  }
  return sonuc;
}
