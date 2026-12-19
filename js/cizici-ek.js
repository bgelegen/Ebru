// Ek kutu türlerinin çizicileri. Hepsi DOM'u createElement/textContent ile kurar; kullanıcıdan
// ya da yapay zekâdan gelen metin hiçbir zaman HTML olarak yorumlanmaz. Bağlantı ve gömme
// adresleri doğrulayıcıdan (yalnızca https) geçmiştir ve yine de burada ayrıca denetlenir.
import { el, ekle, yenile } from './dom.js';
import { ikon } from './ikonlar.js';
import { OLCULER, OLCU_ADLARI } from './katalog-ek.js';
import { kriptoGetir, KRIPTO, ONS_GRAM, havaKalitesiGetir, gunesGetir, vikipediGetir, tatilGetir, konumBul } from './veri.js';
import { PLAKALAR, KELIMELER, BILGILER, ayEvresi } from './yerel-veri.js';
import { AY_ADLARI, GUN_ADLARI, gunAnahtari, katla } from './metin.js';

// ---------- ortak yardımcılar ----------
const sayi = (n, b = 0) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: b, minimumFractionDigits: 0 }).format(n);
const tl = (n, para = 'TL') => `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2, minimumFractionDigits: Math.abs(n) < 1000 ? 2 : 0 }).format(n)} ${para}`;
const ikiHane = (n) => String(n).padStart(2, '0');
const rastgele = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const bugunAnahtar = () => gunAnahtari(new Date());
const gunFarki = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
const tarihKisa = (d) => `${d.getDate()} ${AY_ADLARI[d.getMonth()]}`;
const yerelGun = (s) => { const [y, m, g] = s.split('-').map(Number); return new Date(y, m - 1, g); };
const gunYaz = (n) => (n === 0 ? 'bugün' : n === 1 ? 'yarın' : `${n} gün sonra`);

function bekliyor(govde, metin = 'Yükleniyor') {
  yenile(govde, el('div', { sinif: 'k-bekle', role: 'status' }, el('span', { sinif: 'k-bekle-damla', 'aria-hidden': 'true' }), metin));
}
function hataGoster(govde, metin, yeniden) {
  yenile(govde, el('div', { sinif: 'k-hata', role: 'alert' }, el('p', { metin }),
    yeniden ? el('button', { sinif: 'dugme dugme-kucuk', type: 'button', onclick: yeniden, metin: 'Yeniden dene' }) : null));
}
const kaynak = (metin, eski) => el('p', { sinif: `k-kaynak${eski ? ' k-eski' : ''}`, metin: eski ? `${metin} · bağlantı yok, son kayıtlı veri` : metin });

// Sayı girişi: Türkçe ondalık virgülü kabul eder; her değişiklikte geri çağrı.
function sayiGirdisi({ etiket, deger, birim = '', min, max, adim = 'any', degisti, kimlik }) {
  const id = `${kimlik}-${katla(etiket).replace(/[^a-z0-9]/g, '')}`;
  const g = el('input', { id, type: 'text', inputmode: 'decimal', sinif: 'k-sayi-girdi', value: deger === undefined || deger === null ? '' : String(deger).replace('.', ','), autocomplete: 'off' });
  g.addEventListener('input', () => {
    const n = Number(g.value.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
    const gecerli = g.value.trim() !== '' && Number.isFinite(n) && (min === undefined || n >= min) && (max === undefined || n <= max);
    g.setAttribute('aria-invalid', String(!gecerli));
    if (gecerli) degisti(n);
  });
  return el('label', { sinif: 'k-alan', for: id }, el('span', { metin: etiket }), el('span', { sinif: 'k-alan-girdi' }, g, birim ? el('span', { sinif: 'k-birim', metin: birim }) : null));
}

function secimKutusu({ etiket, deger, secenekler, degisti, kimlik }) {
  const id = `${kimlik}-${katla(etiket).replace(/[^a-z0-9]/g, '')}`;
  const s = el('select', { id, sinif: 'k-secim' }, secenekler.map(([d, e]) => el('option', { value: d, selected: d === deger, metin: e })));
  s.addEventListener('change', () => degisti(s.value));
  return el('label', { sinif: 'k-alan', for: id }, el('span', { metin: etiket }), s);
}

// Küçük çizgi grafik (SVG): değerler ve isteğe bağlı hedef çizgisi.
function minikGrafik(degerler, { hedef = null, etiket = '' } = {}) {
  const G = 260; const Y = 70;
  if (degerler.length < 2) return null;
  const tum = hedef === null ? degerler : [...degerler, hedef];
  const mn = Math.min(...tum); const mx = Math.max(...tum);
  const ay = (v) => (mx === mn ? Y / 2 : Y - 6 - ((v - mn) / (mx - mn)) * (Y - 12));
  const ax = (i) => 4 + (i / (degerler.length - 1)) * (G - 8);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${G} ${Y}`); svg.setAttribute('class', 'k-minik-grafik'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', etiket);
  if (hedef !== null) {
    const h = document.createElementNS(ns, 'line');
    Object.entries({ x1: 0, x2: G, y1: ay(hedef), y2: ay(hedef), class: 'k-hedef-cizgi' }).forEach(([a, v]) => h.setAttribute(a, v));
    svg.append(h);
  }
  const p = document.createElementNS(ns, 'polyline');
  p.setAttribute('points', degerler.map((v, i) => `${ax(i).toFixed(1)},${ay(v).toFixed(1)}`).join(' '));
  p.setAttribute('class', 'k-cizgi');
  svg.append(p);
  const son = document.createElementNS(ns, 'circle');
  Object.entries({ cx: ax(degerler.length - 1), cy: ay(degerler.at(-1)), r: 3.5, class: 'k-cizgi-son' }).forEach(([a, v]) => son.setAttribute(a, v));
  svg.append(son);
  return svg;
}

// Web Audio: tek bir bağlam, ilk kullanıcı dokunuşunda açılır.
let SES = null;
const sesBaglami = () => { SES ??= new (window.AudioContext || window.webkitAudioContext)(); if (SES.state === 'suspended') SES.resume(); return SES; };
function bip(frekans = 880, sure = 0.12, ses = 0.18) {
  try {
    const c = sesBaglami(); const o = c.createOscillator(); const g = c.createGain();
    o.frequency.value = frekans; g.gain.setValueAtTime(ses, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + sure);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + sure);
  } catch { /* ses desteklenmiyor */ }
}

const SICAKLIK = { '°C': [(x) => x, (x) => x], '°F': [(x) => (x - 32) * 5 / 9, (x) => x * 9 / 5 + 32], K: [(x) => x - 273.15, (x) => x + 273.15] };
export function birimCevir(kip, miktar, kaynakBirim, hedefBirim) {
  const o = OLCULER[kip];
  if (!o || !(kaynakBirim in o) || !(hedefBirim in o)) return null;
  if (kip === 'sicaklik') return SICAKLIK[hedefBirim][1](SICAKLIK[kaynakBirim][0](miktar));
  return (miktar * o[kaynakBirim]) / o[hedefBirim];
}

export function krediHesapla(anapara, aylikFaiz, vade, vergili = true) {
  const r = (aylikFaiz / 100) * (vergili ? 1.3 : 1); // BSMV %15 + KKDF %15
  const taksit = r === 0 ? anapara / vade : (anapara * r) / (1 - (1 + r) ** -vade);
  return { taksit, toplam: taksit * vade, faiz: taksit * vade - anapara, efektifAylik: r * 100 };
}

export const HARF_PUAN = { AA: 4, BA: 3.5, BB: 3, CB: 2.5, CC: 2, DC: 1.5, DD: 1, FD: 0.5, FF: 0 };
export function ortalamaHesapla(dersler) {
  const say = dersler.filter((d) => d.harf in HARF_PUAN);
  const kredi = say.reduce((t, d) => t + d.kredi, 0);
  return { ortalama: kredi ? say.reduce((t, d) => t + d.kredi * HARF_PUAN[d.harf], 0) / kredi : null, kredi };
}

export function yasHesapla(dogum, simdi = new Date()) {
  let yil = simdi.getFullYear() - dogum.getFullYear();
  let ay = simdi.getMonth() - dogum.getMonth();
  let gun = simdi.getDate() - dogum.getDate();
  if (gun < 0) { ay -= 1; gun += new Date(simdi.getFullYear(), simdi.getMonth(), 0).getDate(); }
  if (ay < 0) { yil -= 1; ay += 12; }
  let sonraki = new Date(simdi.getFullYear(), dogum.getMonth(), dogum.getDate());
  if (gunFarki(simdi, sonraki) < 0) sonraki = new Date(simdi.getFullYear() + 1, dogum.getMonth(), dogum.getDate());
  return { yil, ay, gun, toplamGun: gunFarki(dogum, simdi), sonrakiGun: gunFarki(simdi, sonraki), sonrakiYas: sonraki.getFullYear() - dogum.getFullYear() };
}

export function vkiHesapla(boyCm, kilo) {
  const m = boyCm / 100;
  const v = kilo / (m * m);
  const sinif = v < 18.5 ? ['Zayıf', 0] : v < 25 ? ['Normal', 1] : v < 30 ? ['Fazla kilolu', 2] : v < 35 ? ['1. derece obez', 3] : v < 40 ? ['2. derece obez', 4] : ['3. derece obez', 5];
  return { vki: v, sinif: sinif[0], derece: sinif[1], saglikliAlt: 18.5 * m * m, saglikliUst: 24.9 * m * m };
}

// Kazanma kontrolü ve yenilmez hamle (minimax) — XOX.
const CIZGILER = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function xoxKazanan(t) {
  for (const [a, b, c] of CIZGILER) if (t[a] && t[a] === t[b] && t[a] === t[c]) return { kim: t[a], cizgi: [a, b, c] };
  return t.every(Boolean) ? { kim: 'berabere' } : null;
}
export function xoxHamle(t, kip = 'zor') {
  const bos = t.map((v, i) => (v ? null : i)).filter((i) => i !== null);
  if (kip === 'kolay' && rastgele(3) > 0) return bos[rastgele(bos.length)];
  const minimax = (tahta, sira, derinlik) => {
    const k = xoxKazanan(tahta);
    if (k) return k.kim === 'O' ? 10 - derinlik : k.kim === 'X' ? derinlik - 10 : 0;
    const skorlar = tahta.map((v, i) => (v ? null : i)).filter((i) => i !== null).map((i) => {
      const y = [...tahta]; y[i] = sira; return minimax(y, sira === 'O' ? 'X' : 'O', derinlik + 1);
    });
    return sira === 'O' ? Math.max(...skorlar) : Math.min(...skorlar);
  };
  let en = null; let enSkor = -Infinity;
  for (const i of bos) { const y = [...t]; y[i] = 'O'; const s = minimax(y, 'X', 0); if (s > enSkor) { enSkor = s; en = i; } }
  return en;
}

export function sifreUret(uzunluk, { buyuk = true, kucuk = true, rakam = true, sembol = true } = {}) {
  const takimlar = [buyuk && 'ABCDEFGHJKLMNPQRSTUVWXYZ', kucuk && 'abcdefghijkmnopqrstuvwxyz', rakam && '23456789', sembol && '!@#$%&*?-_=+'].filter(Boolean);
  if (!takimlar.length) return '';
  const hepsi = takimlar.join('');
  const s = takimlar.map((t) => t[rastgele(t.length)]); // her takımdan en az bir karakter
  while (s.length < uzunluk) s.push(hepsi[rastgele(hepsi.length)]);
  for (let i = s.length - 1; i > 0; i--) { const j = rastgele(i + 1); [s[i], s[j]] = [s[j], s[i]]; }
  return { sifre: s.slice(0, uzunluk).join(''), bit: Math.round(uzunluk * Math.log2(hepsi.length)) };
}

export function youtubeKimligi(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return null;
    const h = u.hostname.replace(/^www\.|^m\./, '');
    let id = null;
    if (h === 'youtu.be') id = u.pathname.slice(1);
    else if (h === 'youtube.com' || h === 'youtube-nocookie.com') id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

const DUYGULAR = [['Harika', '#3f7347'], ['İyi', '#7aa36f'], ['İdare eder', '#c9a23a'], ['Kötü', '#c46b3c'], ['Çok kötü', '#a8342b']];
const DUYGU_YUZU = ['😄', '🙂', '😐', '😕', '😢'];
const HAFIZA_SIMGE = ['◆', '●', '▲', '★', '♥', '♣', '✿', '☾', '✦', '☀'];
const CIZIM_RENK = ['#1b2a2f', '#2f4a8a', '#a8342b', '#3f7347', '#b9800f', '#a95767'];

// ---------- çiziciler ----------
export const EK_CIZICI = {
  birim_cevirici(govde, k, b) {
    const a = { ...k.ayar };
    const birimler = () => Object.keys(OLCULER[a.kip]);
    if (!birimler().includes(a.birim)) a.birim = birimler()[a.kip === 'sicaklik' ? 0 : 2] ?? birimler()[0];
    if (!birimler().includes(a.hedef_birim)) a.hedef_birim = birimler().find((x) => x !== a.birim);
    const sonuc = el('output', { sinif: 'k-buyuk-sonuc', 'aria-live': 'polite' });
    const hesapla = () => {
      const v = birimCevir(a.kip, a.miktar, a.birim, a.hedef_birim);
      sonuc.textContent = v === null ? '–' : `${sayi(v, Math.abs(v) < 1 ? 6 : 4)} ${a.hedef_birim}`;
      b.sessiz({ ayar: a });
    };
    const ciz = () => {
      yenile(govde,
        secimKutusu({ etiket: 'Ölçü', deger: a.kip, kimlik: b.kimlik, secenekler: Object.entries(OLCU_ADLARI), degisti: (v) => { a.kip = v; a.birim = undefined; a.hedef_birim = undefined; const bs = birimler(); a.birim = bs[0]; a.hedef_birim = bs[1]; ciz(); } }),
        el('div', { sinif: 'k-satir' },
          sayiGirdisi({ etiket: 'Miktar', deger: a.miktar, kimlik: b.kimlik, degisti: (n) => { a.miktar = n; hesapla(); } }),
          secimKutusu({ etiket: 'Birim', deger: a.birim, kimlik: `${b.kimlik}-k`, secenekler: birimler().map((x) => [x, x]), degisti: (v) => { a.birim = v; hesapla(); } })),
        el('div', { sinif: 'k-satir k-satir-son' },
          el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': 'Birimleri yer değiştir', onclick: () => { [a.birim, a.hedef_birim] = [a.hedef_birim, a.birim]; ciz(); } }, '⇄'),
          secimKutusu({ etiket: 'Hedef', deger: a.hedef_birim, kimlik: `${b.kimlik}-h`, secenekler: birimler().map((x) => [x, x]), degisti: (v) => { a.hedef_birim = v; hesapla(); } })),
        sonuc);
      hesapla();
    };
    ciz();
  },

  vki(govde, k, b) {
    const a = { ...k.ayar };
    const sonuc = el('div', { sinif: 'k-vki-sonuc', 'aria-live': 'polite' });
    const hesapla = () => {
      const r = vkiHesapla(a.boy, a.kilo);
      const konum = Math.min(100, Math.max(0, ((r.vki - 15) / 25) * 100));
      yenile(sonuc,
        el('p', { sinif: 'k-buyuk-sonuc' }, sayi(r.vki, 1), el('span', { sinif: `k-vki-sinif d${r.derece}`, metin: r.sinif })),
        el('div', { sinif: 'k-vki-olcek', 'aria-hidden': 'true' }, el('span', { sinif: 'k-vki-imlec', stil: { left: `${konum}%` } })),
        el('p', { sinif: 'k-ozet', metin: `Boyuna göre sağlıklı aralık: ${sayi(r.saglikliAlt, 1)}–${sayi(r.saglikliUst, 1)} kg` }),
        el('p', { sinif: 'k-kaynak', metin: 'DSÖ sınıflaması · tanı yerine geçmez' }));
      b.sessiz({ ayar: a });
    };
    ekle(govde, el('div', { sinif: 'k-satir' },
      sayiGirdisi({ etiket: 'Boy', birim: 'cm', deger: a.boy, min: 50, max: 250, kimlik: b.kimlik, degisti: (n) => { a.boy = n; hesapla(); } }),
      sayiGirdisi({ etiket: 'Kilo', birim: 'kg', deger: a.kilo, min: 10, max: 400, kimlik: b.kimlik, degisti: (n) => { a.kilo = n; hesapla(); } })), sonuc);
    hesapla();
  },

  kredi(govde, k, b) {
    const a = { ...k.ayar };
    const sonuc = el('div', { sinif: 'k-kredi-sonuc', 'aria-live': 'polite' });
    const hesapla = () => {
      const r = krediHesapla(a.miktar, a.faiz, a.vade, a.vergi);
      yenile(sonuc,
        el('p', { sinif: 'k-etiketli' }, el('span', { metin: 'Aylık taksit' }), el('strong', { sinif: 'k-buyuk-sonuc', metin: tl(r.taksit) })),
        el('dl', { sinif: 'k-tablo-dl' },
          el('dt', { metin: 'Toplam geri ödeme' }), el('dd', { metin: tl(r.toplam) }),
          el('dt', { metin: 'Toplam faiz' + (a.vergi ? ' ve vergi' : '') }), el('dd', { metin: tl(r.faiz) }),
          el('dt', { metin: 'Vergili aylık oran' }), el('dd', { metin: `%${sayi(r.efektifAylik, 3)}` })));
      b.sessiz({ ayar: a });
    };
    const vergi = el('input', { type: 'checkbox', id: `${b.kimlik}-vergi`, checked: a.vergi, onchange: (e) => { a.vergi = e.target.checked; hesapla(); } });
    ekle(govde,
      sayiGirdisi({ etiket: 'Kredi tutarı', birim: 'TL', deger: a.miktar, min: 1, kimlik: b.kimlik, degisti: (n) => { a.miktar = n; hesapla(); } }),
      el('div', { sinif: 'k-satir' },
        sayiGirdisi({ etiket: 'Aylık faiz', birim: '%', deger: a.faiz, min: 0, max: 20, kimlik: b.kimlik, degisti: (n) => { a.faiz = n; hesapla(); } }),
        sayiGirdisi({ etiket: 'Vade', birim: 'ay', deger: a.vade, min: 1, max: 360, kimlik: b.kimlik, degisti: (n) => { a.vade = Math.round(n); hesapla(); } })),
      el('label', { sinif: 'k-onay', for: `${b.kimlik}-vergi` }, vergi, 'BSMV ve KKDF ekle (bireysel kredi)'),
      sonuc);
    hesapla();
  },

  yuzde(govde, k, b) {
    const a = { ...k.ayar };
    const ETIKET = {
      indirim: ['Fiyat', 'İndirim %'], kdv: ['Tutar', 'KDV %'], oran: ['Sayı', 'Toplam'], artis: ['Eski değer', 'Yeni değer']
    };
    const sonuc = el('div', { sinif: 'k-yuzde-sonuc', 'aria-live': 'polite' });
    const hesapla = () => {
      const x = a.miktar; const y = a.oran;
      const satirlar = {
        indirim: [['İndirimli fiyat', tl(x * (1 - y / 100))], ['Kazancın', tl(x * y / 100)]],
        kdv: [['KDV dahil', tl(x * (1 + y / 100))], ['KDV hariç (tutar dahilse)', tl(x / (1 + y / 100))], ['KDV tutarı', tl(x * y / 100)]],
        oran: [[`${sayi(x, 2)}, ${sayi(y, 2)} sayısının`, y ? `%${sayi((x / y) * 100, 2)}` : '–']],
        artis: [['Değişim', x ? `${y >= x ? '+' : '−'}%${sayi(Math.abs((y - x) / x) * 100, 2)}` : '–'], ['Fark', sayi(y - x, 2)]]
      }[a.kip];
      yenile(sonuc, el('dl', { sinif: 'k-tablo-dl' }, satirlar.flatMap(([e, v], i) => [el('dt', { metin: e }), el('dd', { sinif: i === 0 ? 'k-vurgulu' : '', metin: v })])));
      b.sessiz({ ayar: a });
    };
    const ciz = () => {
      yenile(govde,
        secimKutusu({ etiket: 'Hesap', deger: a.kip, kimlik: b.kimlik, secenekler: [['indirim', 'İndirim'], ['kdv', 'KDV'], ['oran', 'Yüzde kaçı'], ['artis', 'Artış / azalış']], degisti: (v) => { a.kip = v; ciz(); } }),
        el('div', { sinif: 'k-satir' },
          sayiGirdisi({ etiket: ETIKET[a.kip][0], deger: a.miktar, kimlik: b.kimlik, degisti: (n) => { a.miktar = n; hesapla(); } }),
          sayiGirdisi({ etiket: ETIKET[a.kip][1], deger: a.oran, kimlik: `${b.kimlik}-2`, degisti: (n) => { a.oran = n; hesapla(); } })),
        sonuc);
      hesapla();
    };
    ciz();
  },

  hesap_bolme(govde, k, b) {
    const a = { ...k.ayar };
    const sonuc = el('div', { 'aria-live': 'polite' });
    const hesapla = () => {
      const toplam = a.miktar * (1 + a.oran / 100);
      yenile(sonuc,
        el('p', { sinif: 'k-etiketli' }, el('span', { metin: 'Kişi başı' }), el('strong', { sinif: 'k-buyuk-sonuc', metin: tl(toplam / a.kisi) })),
        el('p', { sinif: 'k-ozet', metin: a.oran ? `Bahşişle toplam ${tl(toplam)} (bahşiş ${tl(toplam - a.miktar)})` : `Toplam ${tl(toplam)}` }));
      b.sessiz({ ayar: a });
    };
    ekle(govde,
      sayiGirdisi({ etiket: 'Hesap', birim: 'TL', deger: a.miktar, min: 0, kimlik: b.kimlik, degisti: (n) => { a.miktar = n; hesapla(); } }),
      el('div', { sinif: 'k-satir' },
        sayiGirdisi({ etiket: 'Kişi', deger: a.kisi, min: 1, max: 100, kimlik: b.kimlik, degisti: (n) => { a.kisi = Math.max(1, Math.round(n)); hesapla(); } }),
        sayiGirdisi({ etiket: 'Bahşiş', birim: '%', deger: a.oran, min: 0, max: 50, kimlik: b.kimlik, degisti: (n) => { a.oran = n; hesapla(); } })),
      sonuc);
    hesapla();
  },

  not_ortalamasi(govde, k, b) {
    const dersler = k.ayar.ders_notlari;
    const guncelle = (yeni) => b.degisti({ ayar: { ...k.ayar, ders_notlari: yeni } });
    const r = ortalamaHesapla(dersler);
    const harfler = Object.keys(HARF_PUAN);
    ekle(govde,
      el('p', { sinif: 'k-etiketli' }, el('span', { metin: 'Ağırlıklı ortalama' }),
        el('strong', { sinif: 'k-buyuk-sonuc', metin: r.ortalama === null ? '–' : sayi(r.ortalama, 2) }),
        el('span', { sinif: 'k-ozet', metin: ` · ${sayi(r.kredi, 1)} kredi` })),
      dersler.length ? el('table', { sinif: 'k-ortalama-tablo' },
        el('thead', {}, el('tr', {}, el('th', { metin: 'Ders' }), el('th', { metin: 'Kredi' }), el('th', { metin: 'Not' }), el('th', {}, el('span', { sinif: 'gorunmez', metin: 'Sil' })))),
        el('tbody', {}, dersler.map((d, i) => el('tr', {},
          el('td', { metin: d.ad }), el('td', { metin: sayi(d.kredi, 1) }),
          el('td', {}, b.onizleme ? (d.harf ?? '–') : el('select', { sinif: 'k-secim k-secim-kucuk', 'aria-label': `${d.ad} notu`, onchange: (e) => guncelle(dersler.map((x, j) => (j === i ? { ...x, harf: e.target.value || undefined } : x))) },
            el('option', { value: '', metin: '–', selected: !d.harf }), harfler.map((h) => el('option', { value: h, selected: d.harf === h, metin: h })))),
          el('td', {}, b.onizleme ? null : el('button', { type: 'button', sinif: 'k-madde-sil', 'aria-label': `${d.ad} dersini sil`, onclick: () => guncelle(dersler.filter((_, j) => j !== i)) }, ikon('kapat', { boyut: 14 }))))))) : el('p', { sinif: 'k-ozet', metin: 'Ders ekle: “Matematik 6 BA” gibi yaz, Enter’a bas.' }));
    if (!b.onizleme) {
      const g = el('input', { type: 'text', sinif: 'k-madde-girdi', placeholder: 'Ders kredi not (ör. Fizik 5 BB)', 'aria-label': 'Ders ekle', maxlength: '60' });
      g.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const m = g.value.trim().match(/^(.+?)\s+(\d+(?:[.,]\d)?)\s*([A-Fa-f]{2})?$/);
        if (!m) { g.setAttribute('aria-invalid', 'true'); return; }
        const harf = m[3]?.toUpperCase();
        guncelle([...dersler, { ad: m[1].slice(0, 40), kredi: Number(m[2].replace(',', '.')), ...(harf in HARF_PUAN ? { harf } : {}) }].slice(0, 30));
      });
      ekle(govde, g);
    }
  },

  yas(govde, k, b) {
    const ciz = (tarih) => {
      const ust = [];
      if (tarih) {
        const d = yerelGun(tarih); const r = yasHesapla(d);
        ust.push(
          el('p', { sinif: 'k-buyuk-sonuc' }, `${r.yil}`, el('span', { sinif: 'k-birim', metin: ' yaş' })),
          el('p', { sinif: 'k-ozet', metin: `${r.yil} yıl ${r.ay} ay ${r.gun} gün · ${sayi(r.toplamGun)} gün yaşandı` }),
          el('p', { sinif: 'k-ozet', metin: r.sonrakiGun === 0 ? `Bugün doğum günü! ${r.sonrakiYas} yaşına girildi.` : `${r.sonrakiYas}. yaş gününe ${r.sonrakiGun} gün · doğduğu gün ${GUN_ADLARI[d.getDay()]}` }));
      } else ust.push(el('p', { sinif: 'k-ozet', metin: 'Doğum tarihini seç.' }));
      const g = el('input', { type: 'date', sinif: 'k-tarih-girdi', value: tarih ?? '', max: bugunAnahtar(), 'aria-label': 'Doğum tarihi', disabled: b.onizleme });
      g.addEventListener('change', () => { if (g.value) b.degisti({ ayar: { ...k.ayar, tarih: g.value } }); });
      yenile(govde, ...ust, g);
    };
    ciz(k.ayar.tarih);
  },

  sifre(govde, k, b) {
    const a = { ...k.ayar };
    const secim = { buyuk: true, kucuk: true, rakam: true, sembol: true };
    const cikti = el('output', { sinif: 'k-sifre', 'aria-live': 'polite' });
    const guc = el('p', { sinif: 'k-ozet' });
    const uret = () => {
      const r = sifreUret(a.uzunluk, secim);
      if (!r) { cikti.textContent = 'En az bir karakter türü seç.'; guc.textContent = ''; return; }
      cikti.textContent = r.sifre;
      guc.textContent = `${r.bit} bit · ${r.bit >= 100 ? 'çok güçlü' : r.bit >= 70 ? 'güçlü' : r.bit >= 50 ? 'orta' : 'zayıf'} · kaydedilmez, yalnızca bu cihazda üretilir`;
    };
    const kaydirici = el('input', { type: 'range', min: '6', max: '64', value: String(a.uzunluk), sinif: 'k-kaydirici', 'aria-label': 'Şifre uzunluğu' });
    const uzunlukYazi = el('span', { metin: `${a.uzunluk} karakter` });
    kaydirici.addEventListener('input', () => { a.uzunluk = Number(kaydirici.value); uzunlukYazi.textContent = `${a.uzunluk} karakter`; uret(); b.sessiz({ ayar: a }); });
    const kutucuk = (ad, etiket) => el('label', { sinif: 'k-onay' }, el('input', { type: 'checkbox', checked: true, onchange: (e) => { secim[ad] = e.target.checked; uret(); } }), etiket);
    ekle(govde, cikti,
      el('div', { sinif: 'k-satir k-satir-son' },
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', onclick: uret }, ikon('sifirla', { boyut: 14 }), 'Yenile'),
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk', onclick: async (e) => { try { await navigator.clipboard.writeText(cikti.textContent); e.currentTarget.textContent = 'Kopyalandı'; } catch { e.currentTarget.textContent = 'Kopyalanamadı'; } } }, 'Kopyala')),
      el('label', { sinif: 'k-alan' }, uzunlukYazi, kaydirici),
      el('div', { sinif: 'k-onaylar' }, kutucuk('buyuk', 'ABC'), kutucuk('kucuk', 'abc'), kutucuk('rakam', '123'), kutucuk('sembol', '#$&')),
      guc);
    uret();
  },

  kelime_sayaci(govde, k, b) {
    const a = { ...k.ayar };
    const alan = el('textarea', { sinif: 'k-not k-sayac-metin', placeholder: 'Metni buraya yaz ya da yapıştır…', 'aria-label': 'Sayılacak metin', maxlength: '5000', disabled: b.onizleme });
    alan.value = a.metin;
    const ozet = el('dl', { sinif: 'k-istatistik', 'aria-live': 'polite' });
    let zaman;
    const say = () => {
      const t = alan.value;
      const kelime = (t.match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
      const cumle = (t.match(/[^.!?…]+[.!?…]+/g) ?? []).length || (t.trim() ? 1 : 0);
      const dk = Math.max(1, Math.round(kelime / 200));
      yenile(ozet,
        el('div', {}, el('dt', { metin: 'Kelime' }), el('dd', { metin: sayi(kelime) })),
        el('div', {}, el('dt', { metin: 'Karakter' }), el('dd', { metin: sayi(t.length) })),
        el('div', {}, el('dt', { metin: 'Boşluksuz' }), el('dd', { metin: sayi(t.replace(/\s/g, '').length) })),
        el('div', {}, el('dt', { metin: 'Cümle' }), el('dd', { metin: sayi(cumle) })),
        el('div', {}, el('dt', { metin: 'Okuma' }), el('dd', { metin: kelime ? `~${dk} dk` : '–' })),
        a.hedef ? el('div', {}, el('dt', { metin: 'Hedef' }), el('dd', { metin: `%${Math.min(100, Math.round((kelime / a.hedef) * 100))}` })) : null);
    };
    alan.addEventListener('input', () => { say(); clearTimeout(zaman); zaman = setTimeout(() => { a.metin = alan.value; b.sessiz({ ayar: a }); }, 600); });
    ekle(govde, ozet, alan);
    say();
    return () => { clearTimeout(zaman); if (alan.value !== a.metin) b.sessiz({ ayar: { ...a, metin: alan.value } }); };
  },

  plaka(govde, k, b) {
    const sonuc = el('p', { sinif: 'k-buyuk-sonuc k-plaka-sonuc', 'aria-live': 'polite' });
    const g = el('input', { type: 'text', sinif: 'k-madde-girdi', placeholder: 'Plaka kodu ya da il (ör. 35, Rize)', 'aria-label': 'Plaka kodu ya da il', maxlength: '30', disabled: b.onizleme });
    const ara = () => {
      const v = g.value.trim();
      if (!v) { sonuc.textContent = '–'; return; }
      if (/^\d{1,2}$/.test(v)) { const n = Number(v); sonuc.textContent = PLAKALAR[n - 1] ? `${ikiHane(n)} · ${PLAKALAR[n - 1]}` : 'Böyle bir plaka kodu yok'; return; }
      const f = katla(v);
      const i = PLAKALAR.findIndex((il) => katla(il).startsWith(f));
      sonuc.textContent = i >= 0 ? `${PLAKALAR[i]} · ${ikiHane(i + 1)}` : 'İl bulunamadı';
    };
    g.value = k.ayar.metin;
    g.addEventListener('input', () => { ara(); b.sessiz({ ayar: { metin: g.value.slice(0, 30) } }); });
    ekle(govde, g, sonuc, el('details', { sinif: 'k-plaka-liste' }, el('summary', { metin: '81 ilin listesi' }),
      el('ol', {}, PLAKALAR.map((il) => el('li', { metin: il })))));
    ara();
  }
};

// ---------- takip ----------
Object.assign(EK_CIZICI, {
  ruh_hali(govde, k, b) {
    const gunler = k.durum.gunler ?? {};
    const bugun = bugunAnahtar();
    const sec = (i) => b.degisti({ durum: { gunler: Object.fromEntries(Object.entries({ ...gunler, [bugun]: i }).sort().slice(-120)) } });
    const son = [];
    for (let i = 34; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); son.push(gunAnahtari(d)); }
    const sayim = [0, 0, 0, 0, 0];
    for (const g of son) if (gunler[g] !== undefined) sayim[gunler[g]]++;
    const enCok = sayim.some(Boolean) ? sayim.indexOf(Math.max(...sayim)) : null;
    ekle(govde,
      el('p', { sinif: 'k-ozet', metin: gunler[bugun] !== undefined ? `Bugün: ${DUYGULAR[gunler[bugun]][0]}` : 'Bugün nasılsın?' }),
      el('div', { sinif: 'k-duygular', role: 'radiogroup', 'aria-label': 'Bugünkü ruh hâli' }, DUYGULAR.map(([ad], i) =>
        el('button', { type: 'button', role: 'radio', 'aria-checked': String(gunler[bugun] === i), 'aria-label': ad, title: ad, disabled: b.onizleme, onclick: () => sec(i) }, DUYGU_YUZU[i]))),
      el('ol', { sinif: 'k-duygu-takvim', 'aria-label': 'Son 35 gün' }, son.map((g) => {
        const v = gunler[g];
        return el('li', { title: `${tarihKisa(yerelGun(g))}: ${v === undefined ? 'kayıt yok' : DUYGULAR[v][0]}`, stil: v === undefined ? {} : { background: DUYGULAR[v][1] } });
      })),
      el('p', { sinif: 'k-kaynak', metin: enCok === null ? 'Son 35 günde kayıt yok' : `Son 35 günde en sık: ${DUYGULAR[enCok][0]} (${sayim[enCok]} gün)` }));
  },

  olcum(govde, k, b) {
    const kayitlar = k.durum.kayitlar ?? [];
    const birim = k.ayar.birim;
    const degerler = kayitlar.map((x) => x[1]);
    const son = degerler.at(-1);
    const fark = degerler.length > 1 ? son - degerler[0] : null;
    ekle(govde,
      el('p', { sinif: 'k-etiketli' },
        el('strong', { sinif: 'k-buyuk-sonuc', metin: son === undefined ? '–' : sayi(son, 1) }), el('span', { sinif: 'k-birim', metin: birim ? ` ${birim}` : '' }),
        fark !== null ? el('span', { sinif: `k-degisim ${fark > 0 ? 'artti' : fark < 0 ? 'azaldi' : ''}`, metin: ` ${fark > 0 ? '+' : ''}${sayi(fark, 1)} (ilk kayıttan)` }) : null),
      minikGrafik(degerler.slice(-30), { hedef: k.ayar.hedef_deger ?? null, etiket: `${k.ayar.ad} son ${Math.min(30, degerler.length)} kayıt` }),
      k.ayar.hedef_deger !== undefined ? el('p', { sinif: 'k-ozet', metin: `Hedef ${sayi(k.ayar.hedef_deger, 1)} ${birim}${son !== undefined ? ` · ${sayi(Math.abs(son - k.ayar.hedef_deger), 1)} ${birim} kaldı` : ''}` }) : null);
    if (!b.onizleme) {
      const g = el('input', { type: 'text', inputmode: 'decimal', sinif: 'k-madde-girdi', placeholder: `Bugünkü ${k.ayar.ad.toLocaleLowerCase('tr')} (Enter)`, 'aria-label': 'Yeni ölçüm', maxlength: '12' });
      g.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const n = Number(g.value.replace(',', '.'));
        if (!Number.isFinite(n)) { g.setAttribute('aria-invalid', 'true'); return; }
        const bugun = bugunAnahtar();
        const yeni = [...kayitlar.filter((x) => x[0] !== bugun), [bugun, n]].sort((x, y) => (x[0] < y[0] ? -1 : 1)).slice(-90);
        b.degisti({ durum: { kayitlar: yeni } });
      });
      ekle(govde, el('div', { sinif: 'k-satir k-satir-son' }, g,
        kayitlar.length ? el('button', { type: 'button', sinif: 'dugme dugme-kucuk', onclick: () => b.degisti({ durum: { kayitlar: kayitlar.slice(0, -1) } }) }, ikon('geri', { boyut: 14 }), 'Son kaydı sil') : null));
    }
  },

  ilac(govde, k, b) {
    const bugun = bugunAnahtar();
    const alinan = k.durum.tarih === bugun ? (k.durum.alinan ?? []) : [];
    const simdi = new Date(); const dk = simdi.getHours() * 60 + simdi.getMinutes();
    const sirali = k.ayar.zamanlar.map((z, i) => ({ ...z, i })).sort((x, y) => (x.saat < y.saat ? -1 : 1));
    const siradaki = sirali.find((z) => !alinan.includes(z.i));
    ekle(govde,
      el('p', { sinif: 'k-ozet', metin: siradaki ? `Sıradaki: ${siradaki.ad}, ${siradaki.saat}` : 'Bugünkülerin hepsi tamam.' }),
      el('ul', { sinif: 'k-liste k-ilac' }, sirali.map((z) => {
        const [h, m] = z.saat.split(':').map(Number);
        const gecikti = !alinan.includes(z.i) && h * 60 + m < dk;
        const id = `${b.kimlik}-i${z.i}`;
        return el('li', { sinif: `${alinan.includes(z.i) ? 'bitti' : ''}${gecikti ? ' gecikti' : ''}` },
          el('input', { type: 'checkbox', id, checked: alinan.includes(z.i), disabled: b.onizleme, onchange: (e) => b.degisti({ durum: { tarih: bugun, alinan: e.target.checked ? [...alinan, z.i] : alinan.filter((x) => x !== z.i) } }) }),
          el('label', { for: id }, el('span', { sinif: 'k-ilac-saat', metin: z.saat }), ` ${z.ad}`, gecikti ? el('span', { sinif: 'k-etiket-uyari', metin: 'saati geçti' }) : null));
      })));
  },

  abonelik(govde, k, b) {
    const { kalemler, para } = k.ayar;
    const bugun = new Date();
    const sonraki = (gun) => {
      if (!gun) return null;
      let d = new Date(bugun.getFullYear(), bugun.getMonth(), Math.min(gun, new Date(bugun.getFullYear(), bugun.getMonth() + 1, 0).getDate()));
      if (gunFarki(bugun, d) < 0) d = new Date(bugun.getFullYear(), bugun.getMonth() + 1, Math.min(gun, new Date(bugun.getFullYear(), bugun.getMonth() + 2, 0).getDate()));
      return d;
    };
    const liste = kalemler.map((x, i) => ({ ...x, i, tarih: sonraki(x.gun) })).sort((x, y) => (x.tarih && y.tarih ? x.tarih - y.tarih : x.tarih ? -1 : 1));
    const toplam = kalemler.reduce((t, x) => t + x.tutar, 0);
    const guncelle = (yeni) => b.degisti({ ayar: { ...k.ayar, kalemler: yeni } });
    ekle(govde,
      el('p', { sinif: 'k-etiketli' }, el('strong', { sinif: 'k-buyuk-sonuc', metin: tl(toplam, para) }), el('span', { sinif: 'k-ozet', metin: ` / ay · yılda ${tl(toplam * 12, para)}` })),
      el('ul', { sinif: 'k-harcama-liste' }, liste.map((x) => el('li', {},
        el('span', {}, x.ad, x.tarih ? el('small', { metin: ` · ${gunYaz(gunFarki(bugun, x.tarih))}` }) : null),
        el('span', { metin: tl(x.tutar, para) }),
        b.onizleme ? null : el('button', { type: 'button', sinif: 'k-madde-sil', 'aria-label': `${x.ad} aboneliğini sil`, onclick: () => guncelle(kalemler.filter((_, j) => j !== x.i)) }, ikon('kapat', { boyut: 14 }))))));
    if (!b.onizleme) {
      const g = el('input', { type: 'text', sinif: 'k-madde-girdi', placeholder: 'Ad tutar gün (ör. YouTube 79 12)', 'aria-label': 'Abonelik ekle', maxlength: '60' });
      g.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const m = g.value.trim().match(/^(.+?)\s+(\d+(?:[.,]\d+)?)(?:\s+(\d{1,2}))?$/);
        if (!m) { g.setAttribute('aria-invalid', 'true'); return; }
        guncelle([...kalemler, { ad: m[1].slice(0, 40), tutar: Number(m[2].replace(',', '.')), ...(m[3] && +m[3] >= 1 && +m[3] <= 31 ? { gun: +m[3] } : {}) }].slice(0, 30));
      });
      ekle(govde, g);
    }
  },

  dogum_gunleri(govde, k, b) {
    const bugun = new Date();
    const liste = k.ayar.notlar.map((n, i) => {
      const d = yerelGun(n.tarih);
      let s = new Date(bugun.getFullYear(), d.getMonth(), d.getDate());
      if (gunFarki(bugun, s) < 0) s = new Date(bugun.getFullYear() + 1, d.getMonth(), d.getDate());
      return { ...n, i, d, kalan: gunFarki(bugun, s), yas: d.getFullYear() > 1900 ? s.getFullYear() - d.getFullYear() : null };
    }).sort((x, y) => x.kalan - y.kalan);
    const guncelle = (yeni) => b.degisti({ ayar: { ...k.ayar, notlar: yeni } });
    ekle(govde,
      liste[0] ? el('p', { sinif: 'k-ozet', metin: liste[0].kalan === 0 ? `Bugün ${liste[0].metin}’in doğum günü!` : `Sıradaki: ${liste[0].metin}, ${gunYaz(liste[0].kalan)}` }) : el('p', { sinif: 'k-ozet', metin: 'Henüz kimse yok.' }),
      el('ul', { sinif: 'k-dg-liste' }, liste.map((x) => el('li', { sinif: x.kalan === 0 ? 'bugun' : '' },
        el('span', { sinif: 'k-dg-gun', metin: x.kalan === 0 ? '🎂' : String(x.kalan) }),
        el('span', {}, el('strong', { metin: x.metin }), el('small', { metin: ` ${tarihKisa(x.d)}${x.yas ? ` · ${x.yas} yaşına giriyor` : ''}` })),
        b.onizleme ? null : el('button', { type: 'button', sinif: 'k-madde-sil', 'aria-label': `${x.metin} kaydını sil`, onclick: () => guncelle(k.ayar.notlar.filter((_, j) => j !== x.i)) }, ikon('kapat', { boyut: 14 }))))));
    if (!b.onizleme) {
      const ad = el('input', { type: 'text', sinif: 'k-madde-girdi', placeholder: 'Ad', 'aria-label': 'Ad', maxlength: '40' });
      const tarih = el('input', { type: 'date', sinif: 'k-tarih-girdi', 'aria-label': 'Doğum tarihi' });
      const ekleDugme = el('button', { type: 'button', sinif: 'dugme dugme-kucuk', onclick: () => { if (ad.value.trim() && tarih.value) guncelle([...k.ayar.notlar, { tarih: tarih.value, metin: ad.value.trim() }].slice(0, 60)); } }, ikon('arti', { boyut: 14 }), 'Ekle');
      ekle(govde, el('div', { sinif: 'k-satir k-satir-son' }, ad, tarih, ekleDugme));
    }
  },

  gun_sayaci(govde, k) {
    const bas = new Date(k.ayar.tarih);
    const gun = gunFarki(bas, new Date());
    const esikler = [7, 30, 100, 365, 500, 1000, 2000, 3650, 5000, 10000];
    const sonraki = esikler.find((e) => e > gun);
    const yil = Math.floor(gun / 365.2425); const ay = Math.floor((gun % 365.2425) / 30.44);
    ekle(govde,
      el('p', { sinif: 'k-etiketli' }, el('strong', { sinif: 'k-buyuk-sayi', metin: sayi(Math.max(0, gun)) }), el('span', { sinif: 'k-birim', metin: gun < 0 ? ' gün sonra başlıyor' : ' gün' })),
      el('p', { sinif: 'k-ozet', metin: `${k.ayar.etiket ? `${k.ayar.etiket} · ` : ''}${tarihKisa(bas)} ${bas.getFullYear()}${yil || ay ? ` · ${yil ? `${yil} yıl ` : ''}${ay ? `${ay} ay` : ''}` : ''}` }),
      sonraki && gun >= 0 ? el('p', { sinif: 'k-kaynak', metin: `${sayi(sonraki)}. güne ${sayi(sonraki - gun)} gün kaldı` }) : null);
  },

  pano(govde, k, b) {
    const maddeler = k.ayar.maddeler;
    const SUTUN = [['yapilacak', 'Yapılacak'], ['suruyor', 'Sürüyor'], ['bitti', 'Bitti']];
    const guncelle = (yeni) => b.degisti({ ayar: { ...k.ayar, maddeler: yeni } });
    const tasi = (i, yon) => {
      const s = SUTUN.findIndex(([a]) => a === (maddeler[i].asama ?? 'yapilacak'));
      const yeniSutun = SUTUN[Math.min(2, Math.max(0, s + yon))][0];
      guncelle(maddeler.map((m, j) => (j === i ? { ...m, asama: yeniSutun } : m)));
    };
    ekle(govde, el('div', { sinif: 'k-pano' }, SUTUN.map(([a, ad], si) => {
      const kartlar = maddeler.map((m, i) => ({ ...m, i })).filter((m) => (m.asama ?? 'yapilacak') === a);
      return el('section', { sinif: `k-pano-sutun s-${a}`, 'aria-label': ad },
        el('h4', {}, ad, el('span', { metin: String(kartlar.length) })),
        el('ul', {}, kartlar.map((m) => el('li', {},
          el('span', { metin: m.metin }),
          b.onizleme ? null : el('span', { sinif: 'k-pano-eylem' },
            si > 0 ? el('button', { type: 'button', 'aria-label': `${m.metin}: ${SUTUN[si - 1][1]} sütununa taşı`, onclick: () => tasi(m.i, -1) }, '‹') : null,
            si < 2 ? el('button', { type: 'button', 'aria-label': `${m.metin}: ${SUTUN[si + 1][1]} sütununa taşı`, onclick: () => tasi(m.i, 1) }, '›') : null,
            el('button', { type: 'button', 'aria-label': `${m.metin} kartını sil`, onclick: () => guncelle(maddeler.filter((_, j) => j !== m.i)) }, '×'))))));
    })));
    if (!b.onizleme) {
      const g = el('input', { type: 'text', sinif: 'k-madde-girdi', placeholder: 'Yeni görev ve Enter', 'aria-label': 'Yeni görev', maxlength: '80' });
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' && g.value.trim() && maddeler.length < 40) guncelle([...maddeler, { metin: g.value.trim(), asama: 'yapilacak' }]); });
      ekle(govde, g);
    }
  }
});

// ---------- canlı veri ----------
function veriKutusu(govde, b, { metin, getir, ciz, hata, yenileDk = 30 }) {
  let iptal = false;
  const yukle = async () => {
    bekliyor(govde, metin);
    try {
      const r = await getir();
      if (!iptal) ciz(r);
    } catch (e) {
      if (!iptal) hataGoster(govde, hata(e), yukle);
    }
  };
  yukle();
  const z = b.onizleme ? null : setInterval(yukle, yenileDk * 6e4);
  return () => { iptal = true; clearInterval(z); };
}

Object.assign(EK_CIZICI, {
  kripto(govde, k, b) {
    const karsi = k.ayar.karsi.toLowerCase();
    return veriKutusu(govde, b, {
      metin: 'Fiyatlar alınıyor', yenileDk: 5, getir: () => kriptoGetir(k.ayar.varliklar, karsi),
      hata: () => 'Kripto fiyatları alınamadı (CoinGecko). Biraz sonra yeniden dene.',
      ciz: ({ veri, eski }) => yenile(govde,
        el('ul', { sinif: 'k-kur-liste' }, k.ayar.varliklar.map((id) => {
          const v = veri[id]; const [ad, kod] = KRIPTO[id] ?? [id, id];
          if (!v) return el('li', {}, el('span', { metin: ad }), el('span', { metin: '–' }));
          const d = v[`${karsi}_24h_change`];
          return el('li', {},
            el('span', {}, el('strong', { metin: kod }), el('small', { metin: ` ${ad}` })),
            el('span', { sinif: 'k-kripto-fiyat' }, tl(v[karsi], karsi === 'try' ? '₺' : '$'),
              d !== undefined ? el('small', { sinif: `k-degisim ${d >= 0 ? 'artti' : 'azaldi'}`, metin: ` ${d >= 0 ? '▲' : '▼'} %${sayi(Math.abs(d), 2)}` }) : null));
        })),
        kaynak('CoinGecko · 24 saatlik değişim', eski))
    });
  },

  altin(govde, k, b) {
    return veriKutusu(govde, b, {
      metin: 'Altın fiyatı alınıyor', yenileDk: 10, getir: () => kriptoGetir(['pax-gold'], 'try'),
      hata: () => 'Altın fiyatı alınamadı. Biraz sonra yeniden dene.',
      ciz: ({ veri, eski }) => {
        const ons = veri['pax-gold']?.try; const d = veri['pax-gold']?.try_24h_change;
        if (!ons) { hataGoster(govde, 'Altın fiyatı alınamadı.'); return; }
        const gram = ons / ONS_GRAM;
        const satirlar = [['Gram (24 ayar)', gram], ['Çeyrek (has)', gram * 1.754 * 0.916], ['Yarım (has)', gram * 3.508 * 0.916], ['Tam (has)', gram * 7.016 * 0.916], ['Ons', ons]];
        yenile(govde,
          el('p', { sinif: 'k-etiketli' }, el('span', { metin: 'Gram altın' }), el('strong', { sinif: 'k-buyuk-sonuc', metin: tl(gram, '₺') }),
            d !== undefined ? el('small', { sinif: `k-degisim ${d >= 0 ? 'artti' : 'azaldi'}`, metin: ` ${d >= 0 ? '▲' : '▼'} %${sayi(Math.abs(d), 2)}` }) : null),
          el('dl', { sinif: 'k-tablo-dl' }, satirlar.slice(1).flatMap(([e, v]) => [el('dt', { metin: e }), el('dd', { metin: tl(v, '₺') })])),
          k.ayar.miktar ? el('p', { sinif: 'k-ozet', metin: `${sayi(k.ayar.miktar, 2)} gram: ${tl(k.ayar.miktar * gram, '₺')}` }) : null,
          kaynak('Uluslararası ons fiyatından hesaplanır; kuyumcu fiyatı işçilik ve makas içerir', eski));
      }
    });
  },

  hava_kalitesi(govde, k, b) {
    const SINIF = [[20, 'İyi', 'iyi'], [40, 'Makul', 'makul'], [60, 'Orta', 'orta'], [80, 'Kötü', 'kotu'], [100, 'Çok kötü', 'cokkotu'], [Infinity, 'Son derece kötü', 'cokkotu']];
    return veriKutusu(govde, b, {
      metin: `${k.ayar.sehir} için hava kalitesi alınıyor`, getir: () => havaKalitesiGetir(k.ayar),
      hata: (e) => (e.message === 'konum-yok' ? `“${k.ayar.sehir}” bulunamadı.` : 'Hava kalitesi alınamadı.'),
      ciz: ({ veri, eski }) => {
        const c = veri.current ?? {};
        const aqi = c.european_aqi;
        const [, ad, sinif] = SINIF.find(([s]) => aqi <= s) ?? SINIF.at(-1);
        yenile(govde,
          el('p', { sinif: 'k-etiketli' }, el('strong', { sinif: 'k-buyuk-sayi', metin: aqi === undefined ? '–' : String(Math.round(aqi)) }), el('span', { sinif: `k-hk-sinif ${sinif}`, metin: ad })),
          el('div', { sinif: 'k-hk-olcek', 'aria-hidden': 'true' }, el('span', { stil: { left: `${Math.min(100, (aqi ?? 0))}%` } })),
          el('dl', { sinif: 'k-tablo-dl' },
            el('dt', { metin: 'PM2.5' }), el('dd', { metin: `${sayi(c.pm2_5 ?? 0, 1)} µg/m³` }),
            el('dt', { metin: 'PM10' }), el('dd', { metin: `${sayi(c.pm10 ?? 0, 1)} µg/m³` }),
            el('dt', { metin: 'UV indeksi' }), el('dd', { metin: sayi(c.uv_index ?? 0, 1) })),
          kaynak('Avrupa hava kalitesi indeksi · Open-Meteo', eski));
      }
    });
  },

  gunes_ay(govde, k, b) {
    return veriKutusu(govde, b, {
      metin: 'Gün doğumu alınıyor', yenileDk: 60, getir: () => gunesGetir(k.ayar),
      hata: (e) => (e.message === 'konum-yok' ? `“${k.ayar.sehir}” bulunamadı.` : 'Güneş verisi alınamadı.'),
      ciz: ({ veri, eski }) => {
        const dogus = new Date(veri.daily.sunrise[0]); const batis = new Date(veri.daily.sunset[0]);
        const simdi = new Date();
        const oran = Math.min(1, Math.max(0, (simdi - dogus) / (batis - dogus)));
        const sure = veri.daily.daylight_duration?.[0] ?? (batis - dogus) / 1000;
        const ay = ayEvresi(simdi);
        const saatYaz = (d) => `${ikiHane(d.getHours())}:${ikiHane(d.getMinutes())}`;
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', '0 0 40 40'); svg.setAttribute('class', 'k-ay'); svg.setAttribute('aria-hidden', 'true');
        const c = document.createElementNS(ns, 'circle'); Object.entries({ cx: 20, cy: 20, r: 17, class: 'k-ay-karanlik' }).forEach(([a, v]) => c.setAttribute(a, v)); svg.append(c);
        const p = document.createElementNS(ns, 'path');
        const x = 17 * Math.cos(ay.oran * 2 * Math.PI);
        const buyuyen = ay.oran < 0.5;
        p.setAttribute('d', `M20 3 A17 17 0 0 ${buyuyen ? 1 : 0} 20 37 A${Math.abs(x).toFixed(2)} 17 0 0 ${(buyuyen ? x > 0 : x < 0) ? 0 : 1} 20 3`);
        p.setAttribute('class', 'k-ay-aydinlik'); svg.append(p);
        yenile(govde,
          el('div', { sinif: 'k-gunes' },
            el('div', {}, el('span', { metin: 'Doğuş' }), el('strong', { metin: saatYaz(dogus) })),
            el('div', {}, el('span', { metin: 'Batış' }), el('strong', { metin: saatYaz(batis) }))),
          el('div', { sinif: 'k-ilerleme', role: 'progressbar', 'aria-label': 'Gündüzün geçen kısmı', 'aria-valuenow': String(Math.round(oran * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('span', { stil: { width: `${oran * 100}%` } })),
          el('p', { sinif: 'k-ozet', metin: `Gün uzunluğu ${Math.floor(sure / 3600)} sa ${Math.round((sure % 3600) / 60)} dk${simdi > batis ? ' · güneş battı' : simdi < dogus ? ' · güneş henüz doğmadı' : ''}` }),
          el('div', { sinif: 'k-ay-satir' }, svg, el('p', {}, el('strong', { metin: ay.ad }), el('br'), el('small', { metin: `%${Math.round(ay.aydinlik * 100)} aydınlık · dolunaya ${Math.round(ay.dolunayaKalan)} gün` }))),
          kaynak(`${k.ayar.sehir} · Open-Meteo; ay evresi yerelde hesaplanır`, eski));
      }
    });
  },

  vikipedi(govde, k, b) {
    return veriKutusu(govde, b, {
      metin: `“${k.ayar.konu}” aranıyor`, yenileDk: 24 * 60, getir: () => vikipediGetir(k.ayar.konu),
      hata: (e) => (e.message === 'bulunamadi' ? `Vikipedi’de “${k.ayar.konu}” bulunamadı.` : 'Vikipedi’ye ulaşılamadı.'),
      ciz: ({ veri, eski }) => {
        const resim = veri.thumbnail?.source;
        const guvenli = typeof resim === 'string' && /^https:\/\/upload\.wikimedia\.org\//.test(resim);
        const sayfa = veri.content_urls?.desktop?.page;
        yenile(govde,
          el('div', { sinif: 'k-viki' },
            guvenli ? el('img', { src: resim, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null,
            el('div', {}, veri.title !== k.baslik ? el('h4', { metin: veri.title }) : null, veri.description ? el('p', { sinif: 'k-ozet', metin: veri.description }) : null)),
          el('p', { sinif: 'k-viki-metin', metin: veri.extract }),
          typeof sayfa === 'string' && sayfa.startsWith('https://tr.wikipedia.org/') ? el('a', { href: sayfa, target: '_blank', rel: 'noopener noreferrer', sinif: 'k-dis-baglanti' }, 'Vikipedi’de oku') : null,
          kaynak('Vikipedi · CC BY-SA', eski));
      }
    });
  },

  tatil(govde, k, b) {
    return veriKutusu(govde, b, {
      metin: 'Tatiller alınıyor', yenileDk: 24 * 60, getir: () => tatilGetir(k.ayar.ulke),
      hata: () => 'Tatil listesi alınamadı.',
      ciz: ({ veri, eski }) => {
        const bugun = new Date();
        const gelecek = veri.map((t) => ({ ...t, d: yerelGun(t.date) })).filter((t) => gunFarki(bugun, t.d) >= 0);
        // Ardışık bayram günlerini tek satırda topla ("Kurban Bayramı 1. Gün" … "4. Gün").
        const gruplar = [];
        for (const t of gelecek) {
          const ad = t.localName.replace(/\s*\d+\.\s*Gün.*$/i, '').replace(/\s*\(Tentative Date\)/i, '').trim();
          const son = gruplar.at(-1);
          if (son && son.ad === ad && gunFarki(son.bitis, t.d) <= 1) { son.bitis = t.d; son.gun++; } else gruplar.push({ ad, bas: t.d, bitis: t.d, gun: 1 });
        }
        yenile(govde,
          el('ul', { sinif: 'k-dg-liste' }, gruplar.slice(0, k.ayar.adet).map((g) => {
            const kalan = gunFarki(bugun, g.bas);
            return el('li', { sinif: kalan === 0 ? 'bugun' : '' },
              el('span', { sinif: 'k-dg-gun', metin: kalan === 0 ? '★' : String(kalan) }),
              el('span', {}, el('strong', { metin: g.ad }), el('small', { metin: ` ${tarihKisa(g.bas)}${g.gun > 1 ? ` – ${tarihKisa(g.bitis)} (${g.gun} gün)` : ''} · ${GUN_ADLARI[g.bas.getDay()]}` })));
          })),
          kaynak('Nager.Date · bayram tarihleri tahminidir', eski));
      }
    });
  },

  harita(govde, k, b) {
    let iptal = false;
    bekliyor(govde, `${k.ayar.sehir} bulunuyor`);
    konumBul(k.ayar).then(({ veri }) => {
      if (iptal) return;
      const z = k.ayar.yakinlik ?? 12;
      const genislik = 360 / 2 ** z * 2.2; const yukseklik = genislik * 0.6;
      const bbox = [veri.boylam - genislik, veri.enlem - yukseklik, veri.boylam + genislik, veri.enlem + yukseklik].map((x) => x.toFixed(5)).join(',');
      const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${veri.enlem.toFixed(5)},${veri.boylam.toFixed(5)}`;
      yenile(govde,
        b.onizleme ? el('div', { sinif: 'k-harita-onizleme', metin: `${veri.ad} haritası (saklayınca yüklenir)` })
          : el('iframe', { sinif: 'k-harita', src, title: `${k.ayar.sehir} haritası`, loading: 'lazy', referrerpolicy: 'no-referrer', sandbox: 'allow-scripts allow-same-origin allow-popups' }),
        el('a', { href: `https://www.openstreetmap.org/?mlat=${veri.enlem.toFixed(5)}&mlon=${veri.boylam.toFixed(5)}#map=${z}/${veri.enlem.toFixed(4)}/${veri.boylam.toFixed(4)}`, target: '_blank', rel: 'noopener noreferrer', sinif: 'k-dis-baglanti' }, 'Büyük haritada aç'));
    }).catch((e) => { if (!iptal) hataGoster(govde, e.message === 'konum-yok' ? `“${k.ayar.sehir}” bulunamadı.` : 'Konum bulunamadı.'); });
    return () => { iptal = true; };
  },

  video(govde, k, b) {
    const id = youtubeKimligi(k.ayar.url);
    if (!id) { hataGoster(govde, 'Bu adres bir YouTube videosu değil.'); return; }
    if (b.onizleme) {
      ekle(govde, el('div', { sinif: 'k-video-onizleme' }, el('img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: 'Video önizlemesi', loading: 'lazy' }), el('span', { sinif: 'k-video-oynat', 'aria-hidden': 'true' }, ikon('oynat', { boyut: 28 }))));
      return;
    }
    ekle(govde, el('iframe', {
      sinif: 'k-video', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: `${k.baslik} (YouTube)`, loading: 'lazy',
      allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
      sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups'
    }));
  }
});

// ---------- eğlence ----------
const OYUN = new Map(); // kutu kimliği -> anlık oyun durumu (yeniden çizimde kaybolmasın)

Object.assign(EK_CIZICI, {
  xox(govde, k, b) {
    const d = OYUN.get(b.kimlik) ?? { tahta: Array(9).fill(null), bitti: null };
    OYUN.set(b.kimlik, d);
    const skor = { kazanma: 0, kaybetme: 0, beraberlik: 0, ...(k.durum.skor ?? {}) };
    const durumYazi = el('p', { sinif: 'k-ozet', 'aria-live': 'polite' });
    const izgara = el('div', { sinif: 'k-xox', role: 'grid', 'aria-label': 'XOX tahtası' });
    const skorYazi = el('p', { sinif: 'k-kaynak' });
    const bitir = (sonuc) => {
      d.bitti = sonuc;
      const alan = sonuc.kim === 'X' ? 'kazanma' : sonuc.kim === 'O' ? 'kaybetme' : 'beraberlik';
      skor[alan]++;
      b.sessiz({ durum: { skor } });
    };
    const ciz = () => {
      yenile(izgara, d.tahta.map((v, i) => el('button', {
        type: 'button', sinif: `${v ? `x-${v}` : ''}${d.bitti?.cizgi?.includes(i) ? ' kazanan' : ''}`, 'aria-label': `${Math.floor(i / 3) + 1}. satır ${i % 3 + 1}. sütun: ${v ?? 'boş'}`,
        disabled: b.onizleme || !!v || !!d.bitti, onclick: () => oyna(i)
      }, v ?? '')));
      durumYazi.textContent = d.bitti ? (d.bitti.kim === 'X' ? 'Kazandın!' : d.bitti.kim === 'O' ? 'Bilgisayar kazandı.' : 'Berabere.') : 'Sıra sende (X).';
      skorYazi.textContent = `Sen ${skor.kazanma} · Bilgisayar ${skor.kaybetme} · Berabere ${skor.beraberlik} · ${k.ayar.kip === 'zor' ? 'yenilmez mod' : 'kolay mod'}`;
    };
    const oyna = (i) => {
      if (d.tahta[i] || d.bitti) return;
      d.tahta[i] = 'X';
      let s = xoxKazanan(d.tahta);
      if (!s) { d.tahta[xoxHamle(d.tahta, k.ayar.kip)] = 'O'; s = xoxKazanan(d.tahta); }
      if (s) bitir(s);
      ciz();
    };
    ekle(govde, durumYazi, izgara, el('div', { sinif: 'k-satir k-satir-son' },
      el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, onclick: () => { d.tahta = Array(9).fill(null); d.bitti = null; ciz(); } }, ikon('sifirla', { boyut: 14 }), 'Yeni oyun')), skorYazi);
    ciz();
  },

  hafiza(govde, k, b) {
    const n = k.ayar.adet;
    const yeniOyun = () => {
      const kartlar = [...HAFIZA_SIMGE.slice(0, n), ...HAFIZA_SIMGE.slice(0, n)];
      for (let i = kartlar.length - 1; i > 0; i--) { const j = rastgele(i + 1); [kartlar[i], kartlar[j]] = [kartlar[j], kartlar[i]]; }
      return { kartlar, acik: [], bulunan: new Set(), hamle: 0, kilit: false };
    };
    let d = OYUN.get(b.kimlik);
    if (!d || d.kartlar.length !== n * 2) { d = yeniOyun(); OYUN.set(b.kimlik, d); }
    const enIyi = k.durum.enIyi?.[n];
    const durumYazi = el('p', { sinif: 'k-ozet', 'aria-live': 'polite' });
    const izgara = el('div', { sinif: 'k-hafiza', stil: { gridTemplateColumns: `repeat(${n * 2 > 16 ? 5 : 4}, 1fr)` } });
    const ciz = () => {
      yenile(izgara, d.kartlar.map((s, i) => {
        const gorunur = d.acik.includes(i) || d.bulunan.has(s);
        return el('button', { type: 'button', sinif: `${gorunur ? 'acik' : ''}${d.bulunan.has(s) ? ' bulundu' : ''}`, disabled: b.onizleme || d.bulunan.has(s), 'aria-label': gorunur ? `Kart ${i + 1}: ${s}` : `Kart ${i + 1}: kapalı`, onclick: () => cevir(i) }, gorunur ? s : '');
      }));
      const bitti = d.bulunan.size === n;
      durumYazi.textContent = bitti ? `Bitti! ${d.hamle} hamle${enIyi ? ` · en iyi ${Math.min(enIyi, d.hamle)}` : ''}` : `${d.hamle} hamle · ${d.bulunan.size}/${n} eş${enIyi ? ` · en iyi ${enIyi}` : ''}`;
    };
    const cevir = (i) => {
      if (d.kilit || d.acik.includes(i)) return;
      d.acik.push(i);
      if (d.acik.length === 2) {
        d.hamle++;
        const [a, c] = d.acik;
        if (d.kartlar[a] === d.kartlar[c]) {
          d.bulunan.add(d.kartlar[a]); d.acik = [];
          if (d.bulunan.size === n && (!enIyi || d.hamle < enIyi)) b.sessiz({ durum: { enIyi: { ...(k.durum.enIyi ?? {}), [n]: d.hamle } } });
        } else { d.kilit = true; setTimeout(() => { d.acik = []; d.kilit = false; ciz(); }, 750); }
      }
      ciz();
    };
    ekle(govde, durumYazi, izgara, el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, onclick: () => { d = yeniOyun(); OYUN.set(b.kimlik, d); ciz(); } }, ikon('sifirla', { boyut: 14 }), 'Karıştır'));
    ciz();
  },

  sayi_tahmin(govde, k, b) {
    const ust = k.ayar.hedef;
    let d = OYUN.get(b.kimlik);
    if (!d || d.ust !== ust) { d = { ust, sayi: 1 + rastgele(ust), tahminler: [] }; OYUN.set(b.kimlik, d); }
    const enIyi = k.durum.enIyi;
    const geri = el('p', { sinif: 'k-buyuk-sonuc k-tahmin-geri', 'aria-live': 'polite' });
    const gecmis = el('p', { sinif: 'k-kaynak' });
    const g = el('input', { type: 'text', inputmode: 'numeric', sinif: 'k-madde-girdi', placeholder: `1–${ust} arası tahmin (Enter)`, 'aria-label': 'Tahminin', maxlength: '6', disabled: b.onizleme });
    const ciz = () => {
      const son = d.tahminler.at(-1);
      geri.textContent = son === undefined ? `1 ile ${sayi(ust)} arasında bir sayı tuttum.` : son === d.sayi ? `Bildin! ${d.tahminler.length} tahminde.` : son < d.sayi ? `${son}: daha büyük ↑` : `${son}: daha küçük ↓`;
      gecmis.textContent = `${d.tahminler.length} tahmin${enIyi ? ` · en iyi ${enIyi}` : ''}`;
    };
    g.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const n = Number(g.value);
      if (!Number.isInteger(n) || n < 1 || n > ust || d.tahminler.at(-1) === d.sayi) return;
      d.tahminler.push(n); g.value = '';
      if (n === d.sayi && (!enIyi || d.tahminler.length < enIyi)) b.sessiz({ durum: { enIyi: d.tahminler.length } });
      ciz();
    });
    ekle(govde, geri, g, el('div', { sinif: 'k-satir k-satir-son' }, el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, onclick: () => { d = { ust, sayi: 1 + rastgele(ust), tahminler: [] }; OYUN.set(b.kimlik, d); ciz(); g.focus(); } }, ikon('sifirla', { boyut: 14 }), 'Yeni sayı'), gecmis));
    ciz();
  },

  gunun_kelimesi(govde) {
    const gun = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
    const [kelime, okunus, anlam, ornek] = KELIMELER[gun % KELIMELER.length];
    ekle(govde,
      el('p', { sinif: 'k-kelime', lang: 'en', metin: kelime }),
      el('p', { sinif: 'k-kaynak', metin: `/${okunus}/` }),
      el('p', { sinif: 'k-kelime-anlam', metin: anlam }),
      el('p', { sinif: 'k-ozet', lang: 'en', metin: `“${ornek}”` }),
      'speechSynthesis' in window ? el('button', { type: 'button', sinif: 'dugme dugme-kucuk', onclick: () => { const s = new SpeechSynthesisUtterance(kelime); s.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(s); } }, ikon('oynat', { boyut: 14 }), 'Dinle') : null);
  },

  bilgi(govde, k, b) {
    let i = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % BILGILER.length;
    const p = el('p', { sinif: 'k-bilgi', 'aria-live': 'polite', metin: BILGILER[i] });
    ekle(govde, p, el('div', { sinif: 'k-satir k-satir-son' },
      el('span', { sinif: 'k-kaynak', metin: 'Her gün yeni bir bilgi' }),
      el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, onclick: () => { i = (i + 1) % BILGILER.length; p.textContent = BILGILER[i]; } }, 'Bir tane daha')));
  },

  tarif(govde, k, b) {
    let porsiyon = k.durum.porsiyon ?? k.ayar.porsiyon;
    const yapilan = new Set(k.durum.yapilan ?? []);
    const liste = el('ul', { sinif: 'k-malzeme' });
    const pYazi = el('strong', { metin: `${porsiyon} kişilik` });
    const malzemeler = () => yenile(liste, k.ayar.malzemeler.map((m) => {
      const miktar = m.miktar ? (m.miktar * porsiyon) / k.ayar.porsiyon : null;
      return el('li', {}, el('span', { metin: m.ad }), el('span', { metin: miktar ? `${sayi(miktar, miktar < 10 ? 1 : 0)} ${m.birim ?? ''}`.trim() : m.birim ?? '' }));
    }));
    const ayarla = (n) => { porsiyon = Math.min(50, Math.max(1, n)); pYazi.textContent = `${porsiyon} kişilik`; malzemeler(); b.sessiz({ durum: { porsiyon } }); };
    ekle(govde,
      el('div', { sinif: 'k-satir' },
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': 'Bir kişi azalt', disabled: b.onizleme, onclick: () => ayarla(porsiyon - 1) }, ikon('eksi', { boyut: 14 })),
        pYazi,
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': 'Bir kişi artır', disabled: b.onizleme, onclick: () => ayarla(porsiyon + 1) }, ikon('arti', { boyut: 14 }))),
      el('h4', { sinif: 'k-alt-baslik', metin: 'Malzemeler' }), liste,
      el('h4', { sinif: 'k-alt-baslik', metin: 'Yapılışı' }),
      el('ol', { sinif: 'k-adimlar' }, k.ayar.adimlar.map((a, i) => {
        const id = `${b.kimlik}-a${i}`;
        return el('li', { sinif: yapilan.has(i) ? 'bitti' : '' },
          el('input', { type: 'checkbox', id, checked: yapilan.has(i), disabled: b.onizleme, onchange: (e) => { e.target.checked ? yapilan.add(i) : yapilan.delete(i); e.target.closest('li').classList.toggle('bitti', e.target.checked); b.sessiz({ durum: { yapilan: [...yapilan] } }); } }),
          el('label', { for: id, metin: a }));
      })));
    malzemeler();
  }
});

// ---------- odak ve sağlık ----------
const SESLER = new Map(); // kutu kimliği -> { durdur }

function gurultu(tur) {
  const c = sesBaglami();
  const uzunluk = c.sampleRate * 4;
  const tampon = c.createBuffer(1, uzunluk, c.sampleRate);
  const v = tampon.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, son = 0;
  for (let i = 0; i < uzunluk; i++) {
    const w = Math.random() * 2 - 1;
    if (tur === 'beyaz') v[i] = w * 0.5;
    else if (tur === 'pembe' || tur === 'yagmur') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      v[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.11;
      if (tur === 'yagmur' && Math.random() < 0.0009) v[i] += (Math.random() - 0.5) * 0.9; // tek tük damla
    } else { son = (son + 0.02 * w) / 1.02; v[i] = son * 3.5; } // kahverengi ve dalga
  }
  const kaynakSes = c.createBufferSource(); kaynakSes.buffer = tampon; kaynakSes.loop = true;
  const kazanc = c.createGain(); kazanc.gain.value = 0.0001;
  let lfo = null;
  if (tur === 'dalga') {
    lfo = c.createOscillator(); lfo.frequency.value = 0.12;
    const derinlik = c.createGain(); derinlik.gain.value = 0.25;
    lfo.connect(derinlik).connect(kazanc.gain); lfo.start();
  }
  kaynakSes.connect(kazanc).connect(c.destination); kaynakSes.start();
  return {
    ses: (s) => kazanc.gain.setTargetAtTime(tur === 'dalga' ? s * 0.5 : s, c.currentTime, 0.3),
    durdur: () => { kazanc.gain.setTargetAtTime(0.0001, c.currentTime, 0.15); setTimeout(() => { try { kaynakSes.stop(); lfo?.stop(); } catch { /* durmuş */ } }, 600); }
  };
}

Object.assign(EK_CIZICI, {
  nefes(govde, k, b) {
    const DESEN = { dort_yedi_sekiz: [['Nefes al', 4], ['Tut', 7], ['Nefes ver', 8]], kutu: [['Nefes al', 4], ['Tut', 4], ['Nefes ver', 4], ['Tut', 4]], derin: [['Nefes al', 5], ['Nefes ver', 5]] };
    const ADI = { dort_yedi_sekiz: '4-7-8', kutu: 'Kutu nefesi (4-4-4-4)', derin: 'Derin nefes (5-5)' };
    const adimlar = DESEN[k.ayar.kip];
    const halka = el('div', { sinif: 'k-nefes-halka', 'aria-hidden': 'true' });
    const yazi = el('p', { sinif: 'k-nefes-yazi', 'aria-live': 'polite', metin: 'Hazır olduğunda başla' });
    const tur = el('p', { sinif: 'k-kaynak', metin: ADI[k.ayar.kip] });
    let z = null; let tikZ = null; let sayac = 0; let aktif = false;
    const adim = (i) => {
      const [ad, sn] = adimlar[i % adimlar.length];
      yazi.textContent = `${ad} · ${sn}`;
      halka.style.transitionDuration = `${sn}s`;
      halka.dataset.faz = ad === 'Nefes al' ? 'buyu' : ad === 'Nefes ver' ? 'kucul' : halka.dataset.faz;
      if (i % adimlar.length === 0 && i > 0) { sayac++; tur.textContent = `${ADI[k.ayar.kip]} · ${sayac} tur`; }
      let kalan = sn;
      clearInterval(tikZ);
      tikZ = setInterval(() => { kalan--; if (kalan > 0) yazi.textContent = `${ad} · ${kalan}`; }, 1000);
      z = setTimeout(() => { clearInterval(tikZ); if (aktif) adim(i + 1); }, sn * 1000);
    };
    const dugme = el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', disabled: b.onizleme }, ikon('oynat', { boyut: 14 }), 'Başla');
    const durdur = () => { aktif = false; clearTimeout(z); clearInterval(tikZ); halka.dataset.faz = ''; yazi.textContent = sayac ? `${sayac} tur tamamlandı` : 'Hazır olduğunda başla'; yenile(dugme, ikon('oynat', { boyut: 14 }), 'Başla'); };
    dugme.addEventListener('click', () => { if (aktif) durdur(); else { aktif = true; sayac = 0; yenile(dugme, ikon('durdur', { boyut: 14 }), 'Durdur'); adim(0); } });
    ekle(govde, el('div', { sinif: 'k-nefes' }, halka, yazi), el('div', { sinif: 'k-satir k-satir-son' }, dugme, tur));
    return durdur;
  },

  metronom(govde, k, b) {
    const a = { ...k.ayar };
    const gosterge = el('div', { sinif: 'k-metronom-vurus', 'aria-hidden': 'true' }, [0, 1, 2, 3].map(() => el('span')));
    const bpm = el('strong', { sinif: 'k-buyuk-sayi', metin: String(a.tempo) });
    const kaydirici = el('input', { type: 'range', min: '30', max: '240', value: String(a.tempo), sinif: 'k-kaydirici', 'aria-label': 'Tempo (BPM)', disabled: b.onizleme });
    let calisiyor = false; let sonraki = 0; let vurus = 0; let zamanlayici = null;
    const planla = () => {
      const c = sesBaglami();
      while (sonraki < c.currentTime + 0.12) {
        const o = c.createOscillator(); const g = c.createGain();
        o.frequency.value = vurus % 4 === 0 ? 1320 : 880;
        g.gain.setValueAtTime(0.25, sonraki); g.gain.exponentialRampToValueAtTime(0.0001, sonraki + 0.05);
        o.connect(g).connect(c.destination); o.start(sonraki); o.stop(sonraki + 0.06);
        const v = vurus % 4; const gecikme = Math.max(0, (sonraki - c.currentTime) * 1000);
        setTimeout(() => { [...gosterge.children].forEach((s, i) => s.classList.toggle('aktif', i === v)); }, gecikme);
        sonraki += 60 / a.tempo; vurus++;
      }
    };
    const dugme = el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', disabled: b.onizleme }, ikon('oynat', { boyut: 14 }), 'Başlat');
    const durdur = () => { calisiyor = false; clearInterval(zamanlayici); [...gosterge.children].forEach((s) => s.classList.remove('aktif')); yenile(dugme, ikon('oynat', { boyut: 14 }), 'Başlat'); };
    dugme.addEventListener('click', () => {
      if (calisiyor) { durdur(); return; }
      calisiyor = true; vurus = 0; sonraki = sesBaglami().currentTime + 0.05; planla(); zamanlayici = setInterval(planla, 25);
      yenile(dugme, ikon('durdur', { boyut: 14 }), 'Durdur');
    });
    kaydirici.addEventListener('input', () => { a.tempo = Number(kaydirici.value); bpm.textContent = String(a.tempo); b.sessiz({ ayar: a }); });
    ekle(govde, el('p', { sinif: 'k-etiketli' }, bpm, el('span', { sinif: 'k-birim', metin: ' BPM' })), gosterge, kaydirici, dugme);
    return durdur;
  },

  ses_ortami(govde, k, b) {
    const ADI = { beyaz: 'Beyaz gürültü', pembe: 'Pembe gürültü', kahverengi: 'Kahverengi gürültü', yagmur: 'Yağmur', dalga: 'Dalga' };
    const a = { ...k.ayar };
    let s = SESLER.get(b.kimlik) ?? null;
    let seviye = 0.35;
    const dugme = el('button', { type: 'button', sinif: 'dugme dugme-renkli', disabled: b.onizleme });
    const etiket = () => yenile(dugme, ikon(s ? 'durdur' : 'oynat', { boyut: 15 }), s ? 'Durdur' : 'Çal');
    const sec = secimKutusu({ etiket: 'Ses', deger: a.kip, kimlik: b.kimlik, secenekler: Object.entries(ADI), degisti: (v) => { a.kip = v; b.sessiz({ ayar: a }); if (s) { s.durdur(); s = gurultu(a.kip); s.ses(seviye); SESLER.set(b.kimlik, s); } } });
    const kaydirici = el('input', { type: 'range', min: '0', max: '100', value: '35', sinif: 'k-kaydirici', 'aria-label': 'Ses düzeyi', disabled: b.onizleme });
    kaydirici.addEventListener('input', () => { seviye = Number(kaydirici.value) / 100; s?.ses(seviye); });
    dugme.addEventListener('click', () => {
      if (s) { s.durdur(); s = null; SESLER.delete(b.kimlik); } else { s = gurultu(a.kip); s.ses(seviye); SESLER.set(b.kimlik, s); }
      etiket();
    });
    etiket();
    ekle(govde, sec, el('label', { sinif: 'k-alan' }, el('span', { metin: 'Ses düzeyi' }), kaydirici), dugme, el('p', { sinif: 'k-kaynak', metin: 'Tarayıcıda üretilir, internetten indirilmez' }));
    return () => { s?.durdur(); SESLER.delete(b.kimlik); };
  },

  alarm(govde, k, b) {
    const bugun = bugunAnahtar();
    const calan = new Set(k.durum.tarih === bugun ? (k.durum.calan ?? []) : []);
    const liste = el('ul', { sinif: 'k-liste k-ilac' });
    const ust = el('p', { sinif: 'k-ozet', 'aria-live': 'polite' });
    const uyari = el('div', { sinif: 'k-alarm-uyari', role: 'alert', hidden: true });
    let bipZ = null;
    const kontrol = () => {
      const s = new Date(); const dk = s.getHours() * 60 + s.getMinutes();
      const sirali = k.ayar.zamanlar.map((z, i) => ({ ...z, i, dk: Number(z.saat.slice(0, 2)) * 60 + Number(z.saat.slice(3)) })).sort((x, y) => x.dk - y.dk);
      const siradaki = sirali.find((z) => z.dk > dk) ?? sirali[0];
      const kalan = ((siradaki.dk - dk) + 1440) % 1440 || 1440;
      ust.textContent = `Sıradaki: ${siradaki.ad}, ${siradaki.saat} (${Math.floor(kalan / 60) ? `${Math.floor(kalan / 60)} sa ` : ''}${kalan % 60} dk)`;
      yenile(liste, sirali.map((z) => el('li', { sinif: calan.has(z.i) ? 'bitti' : '' }, el('span', { sinif: 'k-ilac-saat', metin: z.saat }), ` ${z.ad}`)));
      if (b.onizleme) return;
      const vakti = sirali.find((z) => z.dk === dk && !calan.has(z.i));
      if (vakti) {
        calan.add(vakti.i);
        b.sessiz({ durum: { tarih: bugun, calan: [...calan] } });
        uyari.hidden = false;
        yenile(uyari, el('strong', { metin: `${vakti.saat} · ${vakti.ad}` }), el('button', { type: 'button', sinif: 'dugme dugme-kucuk', onclick: () => { uyari.hidden = true; clearInterval(bipZ); } }, 'Kapat'));
        let n = 0; clearInterval(bipZ); bipZ = setInterval(() => { bip(n % 2 ? 660 : 880, 0.25, 0.25); if (++n > 20) clearInterval(bipZ); }, 500);
        try { if (Notification?.permission === 'granted') new Notification(`Ebru alarmı: ${vakti.ad}`, { body: vakti.saat }); } catch { /* bildirim yok */ }
      }
    };
    ekle(govde, uyari, ust, liste, b.onizleme ? null : el('p', { sinif: 'k-kaynak', metin: 'Sekme açıkken çalar' }));
    kontrol();
    const z = setInterval(kontrol, 15000);
    return () => { clearInterval(z); clearInterval(bipZ); };
  },

  cizim(govde, k, b) {
    // Çizgiler kısa bir metne sıkıştırılır: her nokta 0–1295 aralığında iki base36 haneyle saklanır.
    const OLCEK = 1295;
    const coz = (s) => (s ?? '').split('|').filter(Boolean).map((p) => ({ r: Number(p[0]), n: (p.slice(1).match(/.{4}/g) ?? []).map((q) => [parseInt(q.slice(0, 2), 36) / OLCEK, parseInt(q.slice(2), 36) / OLCEK]) }));
    const paketle = (cizgiler) => cizgiler.map((c) => `${c.r}${c.n.map(([x, y]) => Math.round(x * OLCEK).toString(36).padStart(2, '0') + Math.round(y * OLCEK).toString(36).padStart(2, '0')).join('')}`).join('|');
    let cizgiler = coz(k.durum.cizgiler);
    let renk = 0;
    const tuval = el('canvas', { sinif: 'k-cizim', 'aria-label': 'Çizim alanı', role: 'img' });
    const ciz = () => {
      const r = tuval.getBoundingClientRect(); const o = devicePixelRatio || 1;
      if (!r.width) return;
      tuval.width = r.width * o; tuval.height = r.height * o;
      const c = tuval.getContext('2d'); c.scale(o, o); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 2.5;
      for (const s of cizgiler) {
        c.strokeStyle = CIZIM_RENK[s.r] ?? CIZIM_RENK[0]; c.beginPath();
        s.n.forEach(([x, y], i) => (i ? c.lineTo(x * r.width, y * r.height) : c.moveTo(x * r.width, y * r.height)));
        if (s.n.length === 1) c.lineTo(s.n[0][0] * r.width + 0.1, s.n[0][1] * r.height);
        c.stroke();
      }
    };
    const kaydet = () => {
      let p = paketle(cizgiler);
      while (p.length > 7000 && cizgiler.length > 1) { cizgiler.shift(); p = paketle(cizgiler); }
      b.sessiz({ durum: { cizgiler: p } });
    };
    let aktif = null;
    const nokta = (e) => { const r = tuval.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    if (!b.onizleme) {
      tuval.addEventListener('pointerdown', (e) => { tuval.setPointerCapture(e.pointerId); aktif = { r: renk, n: [nokta(e)] }; cizgiler.push(aktif); ciz(); });
      tuval.addEventListener('pointermove', (e) => { if (!aktif) return; const p = nokta(e); const s = aktif.n.at(-1); if (Math.hypot(p[0] - s[0], p[1] - s[1]) > 0.006) { aktif.n.push(p); ciz(); } });
      const bitir = () => { if (aktif) { aktif = null; kaydet(); } };
      tuval.addEventListener('pointerup', bitir); tuval.addEventListener('pointercancel', bitir);
    }
    const paletler = el('div', { sinif: 'k-cizim-renkler', role: 'radiogroup', 'aria-label': 'Kalem rengi' }, CIZIM_RENK.map((c, i) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(i === 0), 'aria-label': `Renk ${i + 1}`, stil: { background: c }, disabled: b.onizleme,
      onclick: (e) => { renk = i; paletler.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-checked', String(j === i))); e.currentTarget.focus(); }
    })));
    ekle(govde, tuval, el('div', { sinif: 'k-satir k-satir-son' }, paletler,
      el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, 'aria-label': 'Son çizgiyi geri al', onclick: () => { cizgiler.pop(); ciz(); kaydet(); } }, ikon('geri', { boyut: 14 })),
      el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, onclick: () => { cizgiler = []; ciz(); kaydet(); } }, 'Temizle')));
    const go = new ResizeObserver(ciz); go.observe(tuval);
    return () => go.disconnect();
  }
});
