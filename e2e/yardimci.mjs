// Testlerde dış dünyayı sabitler: yazı tipleri yerelden, hava/kur/Gemini yanıtları sabit örneklerden gelir.
// Böylece ekran görüntüsü testleri her çalıştırmada aynı pikselleri üretir.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dosya = (paket, ad) => readFileSync(require.resolve(`${paket}/files/${ad}`));

const YAZI = [
  ['Alegreya', 500], ['Alegreya', 600], ['Alegreya', 700],
  ['Commissioner', 400], ['Commissioner', 500], ['Commissioner', 600],
  ['Caveat', 600], ['Caveat', 700], ['IBM Plex Mono', 500]
];
const PAKET = { alegreya: '@fontsource/alegreya', commissioner: '@fontsource/commissioner', caveat: '@fontsource/caveat', 'ibm-plex-mono': '@fontsource/ibm-plex-mono' };
const ARALIK = {
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext': 'U+0100-02AF, U+0304, U+0308, U+0329, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF'
};
const yaziCss = YAZI.flatMap(([aile, agirlik]) => ['latin', 'latin-ext'].map((alt) =>
  `@font-face{font-family:'${aile}';font-style:normal;font-weight:${agirlik};font-display:block;src:url(https://fonts.gstatic.com/yerel/${aile.toLowerCase().replace(/ /g, '-')}-${alt}-${agirlik}-normal.woff2) format('woff2');unicode-range:${ARALIK[alt]};}`)).join('\n');

export const HAVA = {
  current: { temperature_2m: 14.2, apparent_temperature: 12.8, weather_code: 2, wind_speed_10m: 11.3, relative_humidity_2m: 64, is_day: 1 },
  daily: {
    time: ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'],
    weather_code: [2, 61, 3, 0, 1, 80, 2], temperature_2m_max: [15, 13, 12, 16, 17, 12, 14], temperature_2m_min: [8, 9, 7, 6, 8, 7, 6],
    precipitation_probability_max: [10, 80, 30, 0, 5, 70, 20]
  }
};
export const KUR = { amount: 1, base: 'TRY', date: '2026-12-17', rates: { USD: 0.02341, EUR: 0.02228, GBP: 0.01853, JPY: 3.62 } };

function seri(baz, karsi) {
  const rates = {};
  const temel = { USD: 42.7, EUR: 44.9, GBP: 53.9, JPY: 0.276 }[baz] ?? 1;
  for (let i = 0; i < 22; i++) {
    const d = new Date(Date.UTC(2026, 10, 17 + i + Math.floor(i / 5) * 2)).toISOString().slice(0, 10);
    rates[d] = { [karsi]: +(temel * (1 + i * 0.0011 + Math.sin(i / 2) * 0.002)).toFixed(4) };
  }
  return { base: baz, rates };
}

// gemini: (govde) => yanıt nesnesi | 'zaman-asimi' | { durum: 500 }
export async function disariyiSabitle(sayfa, { gemini = null, an = null } = {}) {
  await sayfa.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ contentType: 'text/css', body: yaziCss }));
  await sayfa.route('https://fonts.gstatic.com/yerel/**', (r) => {
    const ad = r.request().url().split('/').pop();
    const paket = PAKET[Object.keys(PAKET).find((k) => ad.startsWith(k))];
    r.fulfill({ contentType: 'font/woff2', body: dosya(paket, ad), headers: { 'access-control-allow-origin': '*' } });
  });
  await sayfa.route('https://www.gstatic.com/firebasejs/**', (r) => r.abort());
  await sayfa.route('https://geocoding-api.open-meteo.com/**', (r) => {
    const u = new URL(r.request().url());
    const ad = u.searchParams.get('name');
    if (/yok/i.test(ad)) return r.fulfill({ json: {} });
    r.fulfill({ json: { results: [{ name: ad, latitude: 38.42, longitude: 27.14, country_code: u.searchParams.get('countryCode') ?? 'TR' }] } });
  });
  await sayfa.route('https://api.open-meteo.com/**', (r) => {
    if (!r.request().url().includes('sunrise')) return r.fulfill({ json: HAVA });
    const g = (an ?? new Date()).toISOString().slice(0, 10);
    r.fulfill({ json: { daily: { sunrise: [`${g}T08:14`], sunset: [`${g}T17:39`], daylight_duration: [33900], uv_index_max: [2.1] } } });
  });
  await sayfa.route('https://air-quality-api.open-meteo.com/**', (r) => r.fulfill({ json: { current: { european_aqi: 47, pm10: 31.2, pm2_5: 19.8, uv_index: 1.4 } } }));
  await sayfa.route('https://api.coingecko.com/**', (r) => r.fulfill({ json: {
    bitcoin: { try: 3012450, try_24h_change: 1.84, usd: 70120, usd_24h_change: 1.71 }, ethereum: { try: 112840, try_24h_change: -0.62, usd: 2627, usd_24h_change: -0.75 },
    solana: { try: 6210, try_24h_change: 3.1, usd: 144.6, usd_24h_change: 3.0 }, 'pax-gold': { try: 116300, try_24h_change: 0.41 }
  } }));
  await sayfa.route('https://tr.wikipedia.org/**', (r) => {
    if (r.request().url().includes('opensearch')) return r.fulfill({ json: ['x', ['Mimar Sinan']] });
    r.fulfill({ json: { title: 'Mimar Sinan', description: 'Osmanlı mimarı (1488–1588)', extract: 'Mimar Sinan, Osmanlı İmparatorluğu’nun baş mimarı ve inşaat mühendisi. Süleymaniye ve Selimiye camileri başta olmak üzere 300’den fazla yapının mimarıdır.', content_urls: { desktop: { page: 'https://tr.wikipedia.org/wiki/Mimar_Sinan' } } } });
  });
  await sayfa.route('https://date.nager.at/**', (r) => {
    const y = Number(r.request().url().match(/(\d{4})\/TR/)?.[1] ?? 2027);
    r.fulfill({ json: [['01-01', 'Yılbaşı'], ['03-10', 'Ramazan Bayramı 1. Gün (Tentative Date)'], ['03-11', 'Ramazan Bayramı 2. Gün (Tentative Date)'], ['03-12', 'Ramazan Bayramı 3. Gün (Tentative Date)'], ['04-23', 'Ulusal Egemenlik ve Çocuk Bayramı'], ['05-01', 'İşçi Bayramı'], ['05-19', 'Atatürk’ü Anma, Gençlik ve Spor Bayramı'], ['10-29', 'Cumhuriyet Bayramı']].map(([g, ad]) => ({ date: `${y}-${g}`, localName: ad })) });
  });
  await sayfa.route('https://www.openstreetmap.org/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#dfe9e4;font:14px sans-serif;display:grid;place-items:center;height:100vh">harita</body>' }));
  await sayfa.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:#111;color:#fff;font:14px sans-serif;display:grid;place-items:center;height:100vh">video</body>' }));
  await sayfa.route('https://i.ytimg.com/**', (r) => r.fulfill({ status: 404 }));
  await sayfa.route('https://upload.wikimedia.org/**', (r) => r.fulfill({ status: 404 }));
  await sayfa.route('https://api.frankfurter.dev/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.includes('..')) return r.fulfill({ json: seri(u.searchParams.get('base'), u.searchParams.get('symbols')) });
    r.fulfill({ json: KUR });
  });
  await sayfa.route('https://api.aladhan.com/**', (r) => r.fulfill({ json: { code: 200, data: {
    timings: { Fajr: '06:41', Sunrise: '08:12', Dhuhr: '13:02', Asr: '15:27', Maghrib: '17:42', Isha: '19:07' },
    date: { hijri: { day: '28', month: { en: 'Jumādá al-ākhirah' }, year: '1448' } }
  } } }));
  await sayfa.route('https://earthquake.usgs.gov/**', (r) => r.fulfill({ json: { features: [
    [4.6, 'Sındırgı, Balıkesir', 3, 11], [3.4, '18 km W of Malatya', 52, 7], [3.1, 'Aegean Sea', 140, 12], [5.1, 'Eastern Mediterranean Sea', 600, 33], [3.0, 'Kahramanmaraş', 1200, 9]
  ].map(([mag, place, dk, derin]) => ({ properties: { mag, place, time: (an ? an.getTime() : Date.now()) - dk * 6e4 }, geometry: { coordinates: [28, 39, derin] } })) } }));
  await sayfa.route('https://generativelanguage.googleapis.com/**', async (r) => {
    if (!gemini) return r.fulfill({ status: 500, json: {} });
    const govde = JSON.parse(r.request().postData() ?? '{}');
    const y = await gemini(govde);
    if (y === 'zaman-asimi') return; // hiç yanıt verme
    if (y?.durum) return r.fulfill({ status: y.durum, json: {} });
    r.fulfill({ json: { candidates: [{ content: { parts: [{ text: typeof y === 'string' ? y : JSON.stringify(y) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1630, candidatesTokenCount: 96 } } });
  });
}

// Saat ve rastgeleliği sabitler (ekran görüntüleri için).
export async function zamaniSabitle(sayfa, an = '2026-12-18T14:00:00+03:00') {
  await sayfa.clock.install({ time: new Date(an) });
  await sayfa.clock.pauseAt(new Date(an));
}
