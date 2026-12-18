// Kutu tanımı doğrulayıcı. Yapay zekânın (ya da kural katmanının) ürettiği JSON buradan
// geçmeden tuvale ulaşamaz. Kural: tanınmayan alan atılır, sınır aşan uzunluk kırpılır,
// tür/biçim hatası ise kutuyu tümden reddeder.
import { TURLER, RENK_ADLARI, GORUNUM_ADLARI, YAZI_ADLARI, SINIR, BLOK_KURALI } from './katalog.js';

const KONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;

function metinTemizle(v, max) {
  return String(v).replace(KONTROL, '').replace(/\r\n?/g, '\n').trim().slice(0, max);
}

let tzOnbellek = new Map();
export function gecerliTz(tz) {
  if (typeof tz !== 'string' || !/^[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+){0,2}$/.test(tz)) return false;
  if (tzOnbellek.has(tz)) return tzOnbellek.get(tz);
  let ok = true;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { ok = false; }
  tzOnbellek.set(tz, ok);
  return ok;
}

export function guvenliUrl(v) {
  if (typeof v !== 'string') return null;
  let s = v.trim();
  if (s.length > 300 || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(s)) return null;
    s = 'https://' + s;
  }
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return null;
  return u.href;
}

function alanDogrula(spec, deger, yol, hatalar) {
  const yok = deger === undefined || deger === null || deger === '';
  if (yok) {
    if (spec.zorunlu) { hatalar.push(`${yol} eksik`); return undefined; }
    if (spec.tip === 'dizi') return spec.varsayilan !== undefined ? [] : undefined;
    return spec.varsayilan;
  }
  switch (spec.tip) {
    case 'metin': {
      if (typeof deger !== 'string' && typeof deger !== 'number') { hatalar.push(`${yol} metin olmalı`); return undefined; }
      const t = metinTemizle(deger, spec.max);
      if (!t && spec.zorunlu) { hatalar.push(`${yol} boş olamaz`); return undefined; }
      return t;
    }
    case 'sayi': {
      const n = typeof deger === 'string' ? Number(deger.replace(',', '.')) : deger;
      if (typeof n !== 'number' || !Number.isFinite(n)) { hatalar.push(`${yol} sayı olmalı`); return undefined; }
      let s = Math.min(spec.max, Math.max(spec.min, n));
      if (spec.tam) s = Math.round(s);
      return Math.round(s * 100) / 100;
    }
    case 'mantik':
      return deger === true;
    case 'secim': {
      const aday = spec.secenekler.find((x) => x.toLowerCase() === String(deger).toLowerCase());
      if (!aday) { hatalar.push(`${yol} izin verilen değerlerden biri değil`); return undefined; }
      return aday;
    }
    case 'tarih': {
      if (typeof deger !== 'string') { hatalar.push(`${yol} tarih metni olmalı`); return undefined; }
      const t = Date.parse(deger);
      if (!Number.isFinite(t)) { hatalar.push(`${yol} okunamayan tarih`); return undefined; }
      const yil = new Date(t).getUTCFullYear();
      if (yil < 1970 || yil > 2100) { hatalar.push(`${yol} 1970-2100 aralığında olmalı`); return undefined; }
      return deger.slice(0, 40);
    }
    case 'tz':
      if (!gecerliTz(deger)) { hatalar.push(`${yol} geçersiz saat dilimi`); return undefined; }
      return deger;
    case 'url': {
      const u = guvenliUrl(deger);
      if (!u) { hatalar.push(`${yol} güvenli bir https adresi değil`); return undefined; }
      return u;
    }
    case 'desen':
      if (typeof deger !== 'string' || !spec.desen.test(deger)) { hatalar.push(`${yol} biçimi uygun değil`); return undefined; }
      return deger;
    case 'dizi': {
      if (!Array.isArray(deger)) { hatalar.push(`${yol} liste olmalı`); return undefined; }
      const liste = deger.slice(0, spec.enFazla);
      if (spec.enAz && liste.length < spec.enAz) { hatalar.push(`${yol} en az ${spec.enAz} öğe içermeli`); return undefined; }
      return liste.map((oge, i) => typeof spec.oge.tip === 'string'
        ? alanDogrula({ ...spec.oge, zorunlu: true }, oge, `${yol}[${i}]`, hatalar)
        : nesneDogrula(spec.oge, oge, `${yol}[${i}]`, hatalar));
    }
    default:
      hatalar.push(`${yol} bilinmeyen alan tipi`);
      return undefined;
  }
}

function nesneDogrula(alanlar, nesne, yol, hatalar) {
  if (!nesne || typeof nesne !== 'object' || Array.isArray(nesne)) { hatalar.push(`${yol} nesne olmalı`); return undefined; }
  const out = {};
  for (const [ad, spec] of Object.entries(alanlar)) {
    const v = alanDogrula(spec, nesne[ad], `${yol}.${ad}`, hatalar);
    if (v !== undefined) out[ad] = v;
  }
  return out;
}

const tamSayi = (v, min, max, varsayilan) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : varsayilan;
};

// Ham tanımı doğrular. Dönüş: { ok:true, tanim } ya da { ok:false, kod, hatalar }.
export function dogrula(ham) {
  if (!ham || typeof ham !== 'object' || Array.isArray(ham)) return { ok: false, kod: 'sema', hatalar: ['yanıt bir JSON nesnesi değil'] };
  if (ham.anlasilmadi === true) {
    const oneriler = Array.isArray(ham.oneriler) ? ham.oneriler.filter((x) => typeof x === 'string').map((x) => metinTemizle(x, 80)).filter(Boolean).slice(0, 3) : [];
    return { ok: false, kod: 'anlasilmadi', hatalar: [metinTemizle(ham.aciklama ?? 'İstek bir kutuya dönüştürülemedi.', 200)], oneriler };
  }
  const tur = typeof ham.tur === 'string' ? ham.tur.trim().toLowerCase() : '';
  const tip = TURLER[tur];
  if (!tip) return { ok: false, kod: 'sema', hatalar: [`bilinmeyen kutu türü: ${String(ham.tur).slice(0, 30)}`] };
  const hatalar = [];
  const ayar = nesneDogrula(tip.alanlar, ham.ayar ?? {}, 'ayar', hatalar);
  if (!hatalar.length && tur === 'harcama') {
    const kisa = { TRY: 'TL', USD: '$', EUR: '€', GBP: '£' };
    ayar.para = kisa[ayar.para.toUpperCase()] ?? ayar.para;
  }
  if (!hatalar.length && tur === 'serbest') {
    ayar.bloklar.forEach((b, i) => {
      for (const alan of BLOK_KURALI[b.tip]) {
        const v = b[alan];
        if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) hatalar.push(`ayar.bloklar[${i}].${alan} (${b.tip} için) eksik`);
      }
      for (const fazla of Object.keys(b)) if (fazla !== 'tip' && !BLOK_KURALI[b.tip].includes(fazla) && !(fazla === 'birim' && ['sayi', 'ilerleme'].includes(b.tip)) && !(fazla === 'metin' && b.tip !== 'ayrac')) delete b[fazla];
    });
  }
  if (hatalar.length) return { ok: false, kod: 'sema', hatalar };
  const baslik = typeof ham.baslik === 'string' && metinTemizle(ham.baslik, SINIR.baslik) || tip.ad;
  const renk = RENK_ADLARI.includes(ham.renk) ? ham.renk : tip.renk;
  const w = tamSayi(ham.w, tip.enAz[0], SINIR.sutun, tip.boyut[0]);
  const h = tamSayi(ham.h, tip.enAz[1], SINIR.satir, tip.boyut[1]);
  const gorunum = GORUNUM_ADLARI.includes(ham.gorunum) ? ham.gorunum : 'ebru';
  const yazi = YAZI_ADLARI.includes(ham.yazi) ? ham.yazi : 'klasik';
  const tanim = { tur, baslik, renk, gorunum, yazi, w, h, ayar };
  if (typeof ham.aciklama === 'string' && ham.aciklama.trim()) tanim.aciklama = metinTemizle(ham.aciklama, 200);
  return { ok: true, tanim };
}

// Depodan okunan kayıtlı kutuyu doğrular (bozuk ya da elle değiştirilmiş veri tuvali çökertmesin).
export function kayitliKutuDogrula(k) {
  const d = dogrula(k);
  if (!d.ok) return null;
  if (typeof k.id !== 'string' || !/^[a-z0-9-]{4,40}$/.test(k.id)) return null;
  let durum = {};
  if (k.durum && typeof k.durum === 'object' && !Array.isArray(k.durum)) {
    try { if (JSON.stringify(k.durum).length <= 8000) durum = k.durum; } catch { /* boş bırak */ }
  }
  const { aciklama, ...tanim } = d.tanim;
  return {
    ...tanim,
    id: k.id,
    x: tamSayi(k.x, 0, SINIR.sutun - 1, 0),
    y: tamSayi(k.y, 0, 500, 0),
    sabit: k.sabit === true,
    durum,
    kaynak: ['kural', 'gemini'].includes(k.kaynak) ? k.kaynak : 'kural',
    niyet: typeof k.niyet === 'string' ? metinTemizle(k.niyet, SINIR.niyet) : '',
    olusturma: Number.isFinite(k.olusturma) ? k.olusturma : 0
  };
}
