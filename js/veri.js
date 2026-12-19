// Dış veri: Open-Meteo (hava, anahtar gerektirmez) ve Frankfurter (Avrupa Merkez Bankası kurları).
// Her çağrının süresi sınırlıdır ve yanıtlar kısa süre önbellekte tutulur; servis düşerse kutu
// son bilinen veriyi "eski" etiketiyle gösterir.

const ONBELLEK_ONEKI = 'ebru:veri:';
const ZAMAN = 7000;

async function getir(url, zaman = ZAMAN) {
  const k = new AbortController();
  const s = setTimeout(() => k.abort(), zaman);
  try {
    const c = await fetch(url, { signal: k.signal });
    if (!c.ok) throw new Error(`HTTP ${c.status}`);
    return await c.json();
  } finally {
    clearTimeout(s);
  }
}

function oku(anahtar) {
  try { return JSON.parse(localStorage.getItem(ONBELLEK_ONEKI + anahtar)); } catch { return null; }
}
function yaz(anahtar, veri) {
  try { localStorage.setItem(ONBELLEK_ONEKI + anahtar, JSON.stringify({ zaman: Date.now(), veri })); } catch { /* dolu */ }
}

// Önbellek tazeyse onu, değilse ağı; ağ hata verirse eski önbelleği { eski: true } ile döndürür.
// Aynı anda gelen aynı istekler (ör. üç seçenekli önizleme) tek ağ çağrısını paylaşır.
const suren = new Map();
function onbellekli(anahtar, omurMs, uret) {
  if (!suren.has(anahtar)) suren.set(anahtar, onbellekliCalistir(anahtar, omurMs, uret).finally(() => suren.delete(anahtar)));
  return suren.get(anahtar);
}

async function onbellekliCalistir(anahtar, omurMs, uret) {
  const o = oku(anahtar);
  if (o && Date.now() - o.zaman < omurMs) return { veri: o.veri, zaman: o.zaman, eski: false };
  try {
    const veri = await uret();
    yaz(anahtar, veri);
    return { veri, zaman: Date.now(), eski: false };
  } catch (e) {
    if (o) return { veri: o.veri, zaman: o.zaman, eski: true };
    throw e;
  }
}

export async function konumBul({ sehir, ara, ulke }) {
  const ad = ara || sehir;
  return onbellekli(`konum:${ad}:${ulke ?? ''}`, 30 * 864e5, async () => {
    const p = new URLSearchParams({ name: ad, count: '1', language: 'tr', format: 'json' });
    if (ulke) p.set('countryCode', ulke);
    const v = await getir(`https://geocoding-api.open-meteo.com/v1/search?${p}`);
    const r = v?.results?.[0];
    if (!r) throw new Error('konum-yok');
    return { enlem: r.latitude, boylam: r.longitude, ad: r.name, ulke: r.country_code };
  });
}

export async function havaGetir(ayar) {
  const k = await konumBul(ayar);
  const { enlem, boylam } = k.veri;
  const gun = ayar.tahmin_gun ?? 3;
  return onbellekli(`hava:${enlem.toFixed(2)},${boylam.toFixed(2)}:${gun}`, 20 * 6e4, async () => {
    const p = new URLSearchParams({
      latitude: enlem, longitude: boylam, timezone: 'auto', forecast_days: String(Math.max(gun, 1)),
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    });
    return getir(`https://api.open-meteo.com/v1/forecast?${p}`);
  });
}

export async function kurGetir({ karsi, paralar }) {
  const semboller = paralar.filter((p) => p !== karsi);
  if (!semboller.length) return { veri: { rates: {} }, zaman: Date.now(), eski: false };
  return onbellekli(`kur:${karsi}:${semboller.join(',')}`, 60 * 6e4, () =>
    getir(`https://api.frankfurter.dev/v1/latest?base=${karsi}&symbols=${semboller.join(',')}`));
}

// Son 30 günün kur serisi (küçük eğilim çizgisi için).
export async function kurSerisi({ karsi, para }) {
  const bas = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10);
  return onbellekli(`seri:${karsi}:${para}:${bas}`, 6 * 3600e3, () =>
    getir(`https://api.frankfurter.dev/v1/${bas}..?base=${para}&symbols=${karsi}`));
}

// Namaz vakitleri: Aladhan API, Diyanet İşleri Başkanlığı yöntemi (method=13).
export async function namazGetir(ayar, gun = new Date()) {
  const k = await konumBul(ayar);
  const { enlem, boylam } = k.veri;
  const t = `${String(gun.getDate()).padStart(2, '0')}-${String(gun.getMonth() + 1).padStart(2, '0')}-${gun.getFullYear()}`;
  return onbellekli(`namaz:${enlem.toFixed(2)},${boylam.toFixed(2)}:${t}`, 12 * 3600e3, () =>
    getir(`https://api.aladhan.com/v1/timings/${t}?latitude=${enlem}&longitude=${boylam}&method=13`));
}

// Son depremler: USGS deprem kataloğu (GeoJSON). Türkiye için yaklaşık sınır kutusu.
export async function depremGetir({ en_az, adet, bolge }) {
  const bas = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const p = new URLSearchParams({ format: 'geojson', orderby: 'time', limit: String(adet), minmagnitude: String(en_az), starttime: bas });
  if (bolge === 'turkiye') Object.entries({ minlatitude: 35, maxlatitude: 43, minlongitude: 25, maxlongitude: 45 }).forEach(([a, v]) => p.set(a, String(v)));
  return onbellekli(`deprem:${p}`, 5 * 6e4, () => getir(`https://earthquake.usgs.gov/fdsnws/event/1/query?${p}`));
}

// WMO hava kodu -> Türkçe açıklama ve simge adı.
export function havaKodu(kod) {
  if (kod === 0) return ['Açık', 'gunes'];
  if (kod <= 2) return [kod === 1 ? 'Az bulutlu' : 'Parçalı bulutlu', 'parcali'];
  if (kod === 3) return ['Kapalı', 'bulut'];
  if (kod === 45 || kod === 48) return ['Sisli', 'sis'];
  if (kod >= 51 && kod <= 57) return ['Çisenti', 'yagmur'];
  if (kod >= 61 && kod <= 67) return ['Yağmurlu', 'yagmur'];
  if (kod >= 71 && kod <= 77) return ['Karlı', 'kar'];
  if (kod >= 80 && kod <= 82) return ['Sağanak', 'yagmur'];
  if (kod === 85 || kod === 86) return ['Kar sağanağı', 'kar'];
  if (kod >= 95) return ['Gök gürültülü', 'firtina'];
  return ['Bilinmiyor', 'bulut'];
}

// ---------- Yeni canlı veri kaynakları (hepsi anahtarsız, tarayıcıdan doğrudan erişilebilir) ----------

// CoinGecko: kripto paralar ve altın. Altın için PAX Gold (1 PAXG = 1 ons altın) kullanılır;
// gram altın = ons / 31,1035. Ücretsiz uç nokta dakikada ~30 istek kabul eder, 5 dk önbellek yeter.
export const KRIPTO = {
  bitcoin: ['Bitcoin', 'BTC'], ethereum: ['Ethereum', 'ETH'], tether: ['Tether', 'USDT'], binancecoin: ['BNB', 'BNB'],
  solana: ['Solana', 'SOL'], ripple: ['XRP', 'XRP'], cardano: ['Cardano', 'ADA'], dogecoin: ['Dogecoin', 'DOGE'],
  'avalanche-2': ['Avalanche', 'AVAX'], tron: ['TRON', 'TRX'], 'pax-gold': ['PAX Gold', 'PAXG']
};
export async function kriptoGetir(idler, karsi = 'try') {
  const k = [...new Set(idler)].sort().join(',');
  return onbellekli(`kripto:${k}:${karsi}`, 5 * 6e4, () =>
    getir(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(k)}&vs_currencies=${karsi}&include_24hr_change=true`));
}
export const ONS_GRAM = 31.1034768;

// Open-Meteo hava kalitesi: Avrupa hava kalitesi indeksi ve partiküller.
export async function havaKalitesiGetir(ayar) {
  const { enlem, boylam } = (await konumBul(ayar)).veri;
  return onbellekli(`hk:${enlem.toFixed(2)},${boylam.toFixed(2)}`, 30 * 6e4, () =>
    getir(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${enlem}&longitude=${boylam}&timezone=auto&current=european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,uv_index`));
}

// Gün doğumu / batımı (Open-Meteo); ay evresi yerelde hesaplanır.
export async function gunesGetir(ayar) {
  const { enlem, boylam } = (await konumBul(ayar)).veri;
  return onbellekli(`gunes:${enlem.toFixed(2)},${boylam.toFixed(2)}:${new Date().toDateString()}`, 6 * 36e5, () =>
    getir(`https://api.open-meteo.com/v1/forecast?latitude=${enlem}&longitude=${boylam}&timezone=auto&forecast_days=2&daily=sunrise,sunset,daylight_duration,uv_index_max`));
}

// Vikipedi özeti (Türkçe). Başlık bulunamazsa arama yapılıp ilk sonucun özeti alınır.
export async function vikipediGetir(konu) {
  const baslik = konu.trim().replace(/\s+/g, '_');
  return onbellekli(`viki:${baslik.toLocaleLowerCase('tr')}`, 24 * 36e5, async () => {
    const ozet = (b) => getir(`https://tr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(b)}`);
    try { const v = await ozet(baslik); if (v?.extract) return v; } catch { /* aramaya geç */ }
    const a = await getir(`https://tr.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&limit=1&search=${encodeURIComponent(konu)}`);
    const ilk = a?.[1]?.[0];
    if (!ilk) throw new Error('bulunamadi');
    return ozet(ilk.replace(/\s+/g, '_'));
  });
}

// Resmî tatiller (Nager.Date; Türkiye için dini bayramlar dahil).
export async function tatilGetir(ulke = 'TR') {
  const yil = new Date().getFullYear();
  return onbellekli(`tatil:${ulke}:${yil}`, 7 * 864e5, async () => {
    const [a, b] = await Promise.all([yil, yil + 1].map((y) => getir(`https://date.nager.at/api/v3/PublicHolidays/${y}/${ulke}`)));
    return [...a, ...b];
  });
}
