// Sunucu tarafı aracı: tarayıcı Gemini anahtarını hiç görmez. İstek önce Firebase oturum
// jetonuyla doğrulanır, sonra hız sınırından ve giriş denetiminden geçer; istem sunucuda kurulur
// (aracı genel amaçlı bir Gemini geçidi olarak kullanılamaz).
import { govdeOlustur, yanitCoz, MODEL } from '../js/istem.js';
import { TURLER } from '../js/katalog.js';
import { denetle } from '../js/niyet.js';
import { dogrula, gecerliTz } from '../js/sema.js';

const SINIR = { dakika: 12, gun: 150 };
const kayit = new Map(); // uid -> zaman damgaları (sunucu örneği başına, en iyi çaba)

export function hizSiniri(uid, an = Date.now()) {
  const liste = (kayit.get(uid) ?? []).filter((t) => an - t < 864e5);
  const sonDakika = liste.filter((t) => an - t < 6e4).length;
  if (sonDakika >= SINIR.dakika || liste.length >= SINIR.gun) { kayit.set(uid, liste); return false; }
  liste.push(an);
  kayit.set(uid, liste);
  return true;
}

const hata = (durum, kod, mesaj) => ({ durum, govde: { hata: { kod, mesaj } } });

export async function isle({ govde, yetki }, { dogrulayici, fetchImpl = fetch, env = process.env, zamanAsimi = 7500 }) {
  if (!env.GEMINI_API_KEY) return hata(503, 'yapilandirma', 'Sunucuda yapay zekâ anahtarı tanımlı değil.');
  const jeton = /^Bearer (.+)$/.exec(yetki ?? '')?.[1];
  if (!jeton) return hata(401, 'yetki', 'Oturum jetonu gerekli.');
  let uid;
  try { uid = await dogrulayici(jeton); } catch { return hata(401, 'yetki', 'Oturum doğrulanamadı.'); }
  if (!hizSiniri(uid)) return hata(429, 'kota', 'Çok sık istek gönderdin. Bir dakika bekleyip yeniden dene.');

  if (!govde || typeof govde !== 'object') return hata(400, 'girdi', 'Geçersiz istek gövdesi.');
  const d = denetle(govde.niyet);
  if (!d.ok) return hata(400, d.kod, d.mesaj);
  let mevcut = null;
  if (govde.mevcut) {
    const m = dogrula(govde.mevcut);
    if (!m.ok) return hata(400, 'girdi', 'Düzenlenecek kutu geçersiz.');
    mevcut = m.tanim;
  }
  const simdi = typeof govde.simdi === 'string' && Number.isFinite(Date.parse(govde.simdi)) ? govde.simdi.slice(0, 40) : new Date().toISOString();
  const tz = gecerliTz(govde.tz) ? govde.tz : 'Europe/Istanbul';
  // Kural katmanının tanıdığı tür (isteğe bağlı): yalnızca katalogdaki adlar kabul edilir.
  const tur = !mevcut && typeof govde.tur === 'string' && Object.hasOwn(TURLER, govde.tur) ? govde.tur : null;
  const model = env.GEMINI_MODEL || MODEL;

  const k = new AbortController();
  const s = setTimeout(() => k.abort(), zamanAsimi);
  let c;
  try {
    c = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify(govdeOlustur({ niyet: d.metin, mevcut, simdi, tz, tur })),
      signal: k.signal
    });
  } catch {
    return k.signal.aborted ? hata(504, 'zaman-asimi', 'Yapay zekâ zamanında yanıt vermedi.') : hata(502, 'ag', 'Yapay zekâya ulaşılamadı.');
  } finally {
    clearTimeout(s);
  }
  if (c.status === 429) return hata(429, 'kota', 'Yapay zekâ kullanım sınırı doldu. Biraz sonra yeniden dene.');
  if (!c.ok) return hata(502, 'sunucu', `Yapay zekâ servisi hata döndürdü (${c.status}).`);
  const y = yanitCoz(await c.json());
  return { durum: 200, govde: { metin: y.metin, kullanim: y.kullanim, engel: y.engel, model } };
}

export function izinliKokenler(env = process.env) {
  return (env.EBRU_KOKENLER ?? '').split(',').map((x) => x.trim()).filter(Boolean);
}
