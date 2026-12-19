// Yapay zekâ katmanı: kural katmanının çözemediği istekleri Gemini'ye sorar.
// İki yol vardır: sunucudaki aracı (anahtar sunucuda, kullanıcı oturumu doğrulanır) ya da
// kullanıcının kendi anahtarı (yalnızca bu tarayıcıda saklanır). Her iki yolda da yanıt
// sema.js'den geçmeden kutuya dönüşmez.
import { govdeOlustur, yanitCoz, MODEL, FIYAT } from './istem.js';
import { dogrula } from './sema.js';

export const ZAMAN_ASIMI = 8000;

export class ZekaHatasi extends Error {
  constructor(kod, mesaj, ayrinti = null) {
    super(mesaj);
    this.kod = kod;
    this.ayrinti = ayrinti;
  }
}

const MESAJ = {
  'zaman-asimi': (ms) => `Yapay zekâ ${Math.round(ms / 1000)} saniye içinde yanıt vermedi. İsteği kısaltıp yeniden dene.`,
  ag: () => 'Yapay zekâya ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.',
  kota: () => 'Yapay zekâ kullanım sınırı doldu. Bir dakika bekleyip yeniden dene.',
  yetki: () => 'Yapay zekâ isteği yetkilendirilemedi: anahtar geçersiz ya da oturum süresi dolmuş. Ayarlardan anahtarı kontrol et ya da yeniden giriş yap.',
  sunucu: (kod) => `Yapay zekâ servisi hata döndürdü (${kod}). Biraz sonra yeniden dene.`,
  'bozuk-json': () => 'Yapay zekâ geçerli bir JSON döndürmedi; güvenlik için kutu oluşturulmadı.',
  sema: (h) => `Yapay zekânın önerdiği kutu şemaya uymadı (${h}); güvenlik için reddedildi.`,
  engel: () => 'İstek, modelin güvenlik filtresine takıldı. Farklı sözcüklerle yeniden dene.',
  'anahtar-yok': () => 'Bu isteği kural katmanı çözemedi ve yapay zekâ bağlantısı kurulu değil. Ayarlar > Yapay zekâ bölümünden kendi Gemini anahtarını ekleyebilirsin.'
};
export const hataMesaji = (kod, ek) => (MESAJ[kod] ? MESAJ[kod](ek) : 'Beklenmeyen bir hata oluştu.');

export function maliyet(kullanim, fiyat = FIYAT) {
  return ((kullanim.girdi * fiyat.girdi) + (kullanim.cikti * fiyat.cikti)) / 1e6;
}

function httpHatasi(durum) {
  if (durum === 429) return new ZekaHatasi('kota', hataMesaji('kota'));
  if (durum === 401 || durum === 403) return new ZekaHatasi('yetki', hataMesaji('yetki'));
  return new ZekaHatasi('sunucu', hataMesaji('sunucu', durum));
}

// yol: { tur: 'araci', url, token } ya da { tur: 'anahtar', anahtar, model }
export async function sor(girdi, yol, { fetchImpl = globalThis.fetch, zamanAsimi = ZAMAN_ASIMI, sinyal = null } = {}) {
  if (!yol) throw new ZekaHatasi('anahtar-yok', hataMesaji('anahtar-yok'));
  const kontrol = new AbortController();
  let zamanDoldu = false;
  const sayac = setTimeout(() => { zamanDoldu = true; kontrol.abort(); }, zamanAsimi);
  const iptal = () => kontrol.abort();
  sinyal?.addEventListener('abort', iptal, { once: true });
  const t0 = Date.now();
  let cevap;
  try {
    if (yol.tur === 'araci') {
      cevap = await fetchImpl(yol.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${yol.token}` },
        body: JSON.stringify({ niyet: girdi.niyet, mevcut: girdi.mevcut ?? null, simdi: girdi.simdi, tz: girdi.tz, tur: girdi.tur ?? null }),
        signal: kontrol.signal
      });
    } else {
      const model = yol.model || MODEL;
      cevap = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': yol.anahtar },
        body: JSON.stringify(govdeOlustur(girdi)),
        signal: kontrol.signal
      });
    }
  } catch (e) {
    if (zamanDoldu) throw new ZekaHatasi('zaman-asimi', hataMesaji('zaman-asimi', zamanAsimi));
    if (sinyal?.aborted) throw new ZekaHatasi('iptal', 'İstek iptal edildi.');
    throw new ZekaHatasi('ag', hataMesaji('ag'), String(e?.message ?? e));
  } finally {
    clearTimeout(sayac);
    sinyal?.removeEventListener('abort', iptal);
  }
  if (!cevap.ok) {
    let ayrinti = null;
    try { ayrinti = (await cevap.json())?.hata?.mesaj ?? null; } catch { /* gövde yok */ }
    const h = httpHatasi(cevap.status);
    if (ayrinti && cevap.status === 429) h.message = ayrinti;
    throw h;
  }
  let veri;
  try { veri = await cevap.json(); } catch { throw new ZekaHatasi('bozuk-json', hataMesaji('bozuk-json')); }
  const y = yol.tur === 'araci'
    ? { metin: veri.metin ?? '', kullanim: veri.kullanim ?? { girdi: 0, cikti: 0 }, engel: veri.engel ?? null, model: veri.model ?? MODEL }
    : { ...yanitCoz(veri), model: yol.model || MODEL };
  if (y.engel) throw new ZekaHatasi('engel', hataMesaji('engel'));
  let ham;
  try { ham = JSON.parse(y.metin); } catch { throw new ZekaHatasi('bozuk-json', hataMesaji('bozuk-json'), y.metin.slice(0, 200)); }
  const d = dogrula(ham);
  if (!d.ok) {
    if (d.kod === 'anlasilmadi') { const h = new ZekaHatasi('anlasilmadi', d.hatalar[0]); h.oneriler = d.oneriler; throw h; }
    throw new ZekaHatasi('sema', hataMesaji('sema', d.hatalar.slice(0, 2).join('; ')), d.hatalar);
  }
  return { tanim: d.tanim, katman: 'gemini', model: y.model, sure: Date.now() - t0, kullanim: y.kullanim, maliyet: maliyet(y.kullanim), ham };
}
