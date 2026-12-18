// Şehir ve para birimi sözlüğü. Koordinatları burada tutmuyoruz: hava kutusu konumu
// Open-Meteo'nun adres aramasından alır. Burada yalnızca adı, ülkeyi ve saat dilimini biliriz.
import { katla, kelimeDeseni } from './metin.js';

export const ILLER = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin',
  'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa',
  'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum',
  'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir',
  'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kilis', 'Kırıkkale', 'Kırklareli',
  'Kırşehir', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir',
  'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Şanlıurfa', 'Siirt', 'Sinop', 'Şırnak', 'Sivas',
  'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak'
];

// Halk arasındaki kısa adlar.
const IL_TAKMA = {
  Antep: 'Gaziantep', Maraş: 'Kahramanmaraş', Urfa: 'Şanlıurfa', Afyon: 'Afyonkarahisar', İzmit: 'Kocaeli',
  Adapazarı: 'Sakarya', Hakkari: 'Hakkâri', Dersim: 'Tunceli', Bodrum: 'Muğla', Alanya: 'Antalya'
};

// Dünya şehirleri: Türkçe ad, aramada kullanılacak İngilizce ad, ülke kodu, saat dilimi.
export const DUNYA = [
  ['Londra', 'London', 'GB', 'Europe/London'], ['Paris', 'Paris', 'FR', 'Europe/Paris'],
  ['Berlin', 'Berlin', 'DE', 'Europe/Berlin'], ['Münih', 'Munich', 'DE', 'Europe/Berlin'],
  ['Frankfurt', 'Frankfurt', 'DE', 'Europe/Berlin'], ['Amsterdam', 'Amsterdam', 'NL', 'Europe/Amsterdam'],
  ['Brüksel', 'Brussels', 'BE', 'Europe/Brussels'], ['Roma', 'Rome', 'IT', 'Europe/Rome'],
  ['Milano', 'Milan', 'IT', 'Europe/Rome'], ['Madrid', 'Madrid', 'ES', 'Europe/Madrid'],
  ['Barselona', 'Barcelona', 'ES', 'Europe/Madrid'], ['Lizbon', 'Lisbon', 'PT', 'Europe/Lisbon'],
  ['Atina', 'Athens', 'GR', 'Europe/Athens'], ['Viyana', 'Vienna', 'AT', 'Europe/Vienna'],
  ['Prag', 'Prague', 'CZ', 'Europe/Prague'], ['Varşova', 'Warsaw', 'PL', 'Europe/Warsaw'],
  ['Budapeşte', 'Budapest', 'HU', 'Europe/Budapest'], ['Bükreş', 'Bucharest', 'RO', 'Europe/Bucharest'],
  ['Sofya', 'Sofia', 'BG', 'Europe/Sofia'], ['Saraybosna', 'Sarajevo', 'BA', 'Europe/Sarajevo'],
  ['Üsküp', 'Skopje', 'MK', 'Europe/Skopje'], ['Zürih', 'Zurich', 'CH', 'Europe/Zurich'],
  ['Cenevre', 'Geneva', 'CH', 'Europe/Zurich'], ['Stockholm', 'Stockholm', 'SE', 'Europe/Stockholm'],
  ['Oslo', 'Oslo', 'NO', 'Europe/Oslo'], ['Kopenhag', 'Copenhagen', 'DK', 'Europe/Copenhagen'],
  ['Helsinki', 'Helsinki', 'FI', 'Europe/Helsinki'], ['Dublin', 'Dublin', 'IE', 'Europe/Dublin'],
  ['Reykjavik', 'Reykjavik', 'IS', 'Atlantic/Reykjavik'], ['Moskova', 'Moscow', 'RU', 'Europe/Moscow'],
  ['Kiev', 'Kyiv', 'UA', 'Europe/Kyiv'], ['Lefkoşa', 'Nicosia', 'CY', 'Asia/Nicosia'],
  ['Bakü', 'Baku', 'AZ', 'Asia/Baku'], ['Tiflis', 'Tbilisi', 'GE', 'Asia/Tbilisi'],
  ['Taşkent', 'Tashkent', 'UZ', 'Asia/Tashkent'], ['Bişkek', 'Bishkek', 'KG', 'Asia/Bishkek'],
  ['Aşkabat', 'Ashgabat', 'TM', 'Asia/Ashgabat'], ['Tahran', 'Tehran', 'IR', 'Asia/Tehran'],
  ['Bağdat', 'Baghdad', 'IQ', 'Asia/Baghdad'], ['Beyrut', 'Beirut', 'LB', 'Asia/Beirut'],
  ['Amman', 'Amman', 'JO', 'Asia/Amman'], ['Riyad', 'Riyadh', 'SA', 'Asia/Riyadh'],
  ['Doha', 'Doha', 'QA', 'Asia/Qatar'], ['Dubai', 'Dubai', 'AE', 'Asia/Dubai'],
  ['Kahire', 'Cairo', 'EG', 'Africa/Cairo'], ['Tunus', 'Tunis', 'TN', 'Africa/Tunis'],
  ['Kazablanka', 'Casablanca', 'MA', 'Africa/Casablanca'], ['Nairobi', 'Nairobi', 'KE', 'Africa/Nairobi'],
  ['Lagos', 'Lagos', 'NG', 'Africa/Lagos'], ['Johannesburg', 'Johannesburg', 'ZA', 'Africa/Johannesburg'],
  ['İslamabad', 'Islamabad', 'PK', 'Asia/Karachi'], ['Yeni Delhi', 'New Delhi', 'IN', 'Asia/Kolkata'],
  ['Mumbai', 'Mumbai', 'IN', 'Asia/Kolkata'], ['Bangkok', 'Bangkok', 'TH', 'Asia/Bangkok'],
  ['Cakarta', 'Jakarta', 'ID', 'Asia/Jakarta'], ['Singapur', 'Singapore', 'SG', 'Asia/Singapore'],
  ['Kuala Lumpur', 'Kuala Lumpur', 'MY', 'Asia/Kuala_Lumpur'], ['Manila', 'Manila', 'PH', 'Asia/Manila'],
  ['Hong Kong', 'Hong Kong', 'HK', 'Asia/Hong_Kong'], ['Pekin', 'Beijing', 'CN', 'Asia/Shanghai'],
  ['Şanghay', 'Shanghai', 'CN', 'Asia/Shanghai'], ['Seul', 'Seoul', 'KR', 'Asia/Seoul'],
  ['Tokyo', 'Tokyo', 'JP', 'Asia/Tokyo'], ['Sidney', 'Sydney', 'AU', 'Australia/Sydney'],
  ['Melbourne', 'Melbourne', 'AU', 'Australia/Melbourne'], ['Auckland', 'Auckland', 'NZ', 'Pacific/Auckland'],
  ['Honolulu', 'Honolulu', 'US', 'Pacific/Honolulu'], ['Los Angeles', 'Los Angeles', 'US', 'America/Los_Angeles'],
  ['San Francisco', 'San Francisco', 'US', 'America/Los_Angeles'], ['Seattle', 'Seattle', 'US', 'America/Los_Angeles'],
  ['Vancouver', 'Vancouver', 'CA', 'America/Vancouver'], ['Denver', 'Denver', 'US', 'America/Denver'],
  ['Chicago', 'Chicago', 'US', 'America/Chicago'], ['Meksiko', 'Mexico City', 'MX', 'America/Mexico_City'],
  ['Toronto', 'Toronto', 'CA', 'America/Toronto'], ['New York', 'New York', 'US', 'America/New_York'],
  ['Washington', 'Washington', 'US', 'America/New_York'], ['Boston', 'Boston', 'US', 'America/New_York'],
  ['Miami', 'Miami', 'US', 'America/New_York'], ['Bogota', 'Bogota', 'CO', 'America/Bogota'],
  ['Lima', 'Lima', 'PE', 'America/Lima'], ['Santiago', 'Santiago', 'CL', 'America/Santiago'],
  ['Buenos Aires', 'Buenos Aires', 'AR', 'America/Argentina/Buenos_Aires'], ['Sao Paulo', 'Sao Paulo', 'BR', 'America/Sao_Paulo'],
  ['Rio de Janeiro', 'Rio de Janeiro', 'BR', 'America/Sao_Paulo']
];

const DUNYA_TAKMA = { NewYork: 'New York', Delhi: 'Yeni Delhi', Pekin: 'Pekin', Beijing: 'Pekin', London: 'Londra', Moscow: 'Moskova', Rome: 'Roma', Athens: 'Atina', Vienna: 'Viyana', Cairo: 'Kahire', Sydney: 'Sidney', Singapore: 'Singapur', Jakarta: 'Cakarta', Lisbon: 'Lizbon', Seoul: 'Seul', Rio: 'Rio de Janeiro' };

function kayit(ad, ara, ulke, tz) {
  return { ad, ara, ulke, tz };
}

const SOZLUK = [];
for (const il of ILLER) SOZLUK.push({ anahtar: katla(il), kayit: kayit(il, il, 'TR', 'Europe/Istanbul') });
for (const [takma, il] of Object.entries(IL_TAKMA)) SOZLUK.push({ anahtar: katla(takma), kayit: kayit(il, il, 'TR', 'Europe/Istanbul') });
for (const [ad, ara, ulke, tz] of DUNYA) SOZLUK.push({ anahtar: katla(ad), kayit: kayit(ad, ara, ulke, tz) });
for (const [takma, ad] of Object.entries(DUNYA_TAKMA)) {
  const d = DUNYA.find((x) => x[0] === ad);
  if (d) SOZLUK.push({ anahtar: katla(takma === 'NewYork' ? 'newyork' : takma), kayit: kayit(...d) });
}
// Uzun adlar önce denenir ("Yeni Delhi" "Delhi"den önce).
SOZLUK.sort((a, b) => b.anahtar.length - a.anahtar.length);
for (const s of SOZLUK) s.desen = kelimeDeseni(s.anahtar);

// Şehir adına benzeyen gündelik kelimeler ("karşı" -> "Kars" + "ı" olmasın).
const YANLIS_ESLESME = new Set(['karsi', 'karsin', 'vana', 'agrisi']);

// Katlanmış metindeki tüm şehirleri, metinde geçtikleri sırayla döndürür.
export function sehirleriBul(f) {
  const bulunan = [];
  const dolu = [];
  for (const s of SOZLUK) {
    s.desen.lastIndex = 0;
    let m;
    while ((m = s.desen.exec(f))) {
      if (YANLIS_ESLESME.has(m[0].replace(/^[^a-z0-9]/, ''))) continue;
      const bas = m.index + m[0].indexOf(m[1]);
      const son = bas + m[1].length;
      if (dolu.some(([a, b]) => bas < b && son > a)) continue;
      dolu.push([bas, son]);
      if (!bulunan.some((x) => x.kayit.ad === s.kayit.ad)) bulunan.push({ konum: bas, kayit: s.kayit, metin: m[1] });
    }
  }
  return bulunan.sort((a, b) => a.konum - b.konum).map((x) => ({ ...x.kayit, konum: x.konum, metin: x.metin }));
}

export function sehirKaydi(ad) {
  const k = katla(ad);
  return SOZLUK.find((s) => s.anahtar === k)?.kayit ?? null;
}

// ---------- Para birimleri (Frankfurter / Avrupa Merkez Bankası listesi) ----------
export const PARALAR = {
  TRY: { ad: 'Türk lirası', sembol: '₺', kelimeler: ['tl', 'try', 'turk lirasi', 'lira', 'turk lira'] },
  USD: { ad: 'ABD doları', sembol: '$', kelimeler: ['dolar', 'usd', 'amerikan dolari', 'abd dolari'] },
  EUR: { ad: 'Euro', sembol: '€', kelimeler: ['euro', 'avro', 'eur'] },
  GBP: { ad: 'İngiliz sterlini', sembol: '£', kelimeler: ['sterlin', 'gbp', 'pound', 'ingiliz sterlini'] },
  CHF: { ad: 'İsviçre frangı', sembol: 'CHF', kelimeler: ['isvicre frangi', 'frank', 'frang', 'chf'] },
  JPY: { ad: 'Japon yeni', sembol: '¥', kelimeler: ['japon yeni', 'jpy'] },
  CNY: { ad: 'Çin yuanı', sembol: '¥', kelimeler: ['yuan', 'cny', 'renminbi'] },
  CAD: { ad: 'Kanada doları', sembol: 'C$', kelimeler: ['kanada dolari', 'cad'] },
  AUD: { ad: 'Avustralya doları', sembol: 'A$', kelimeler: ['avustralya dolari', 'aud'] },
  SEK: { ad: 'İsveç kronu', sembol: 'kr', kelimeler: ['isvec kronu', 'sek'] },
  NOK: { ad: 'Norveç kronu', sembol: 'kr', kelimeler: ['norvec kronu', 'nok'] },
  DKK: { ad: 'Danimarka kronu', sembol: 'kr', kelimeler: ['danimarka kronu', 'dkk'] },
  PLN: { ad: 'Polonya zlotisi', sembol: 'zł', kelimeler: ['zloti', 'pln'] },
  INR: { ad: 'Hindistan rupisi', sembol: '₹', kelimeler: ['rupi', 'inr'] },
  KRW: { ad: 'Güney Kore wonu', sembol: '₩', kelimeler: ['won', 'krw'] },
  BRL: { ad: 'Brezilya reali', sembol: 'R$', kelimeler: ['brezilya reali', 'brl'] },
  MXN: { ad: 'Meksika pesosu', sembol: '$', kelimeler: ['peso', 'mxn'] }
};
export const PARA_KODLARI = Object.keys(PARALAR);

const PARA_SOZLUK = [];
for (const [kod, p] of Object.entries(PARALAR)) for (const k of p.kelimeler) PARA_SOZLUK.push({ anahtar: k, kod });
PARA_SOZLUK.push({ anahtar: '$', kod: 'USD', sembol: true }, { anahtar: '€', kod: 'EUR', sembol: true }, { anahtar: '£', kod: 'GBP', sembol: true }, { anahtar: '₺', kod: 'TRY', sembol: true });
PARA_SOZLUK.sort((a, b) => b.anahtar.length - a.anahtar.length);
for (const p of PARA_SOZLUK) if (!p.sembol) p.desen = kelimeDeseni(p.anahtar);

// Ham metin (sembol için) ve katlanmış metin alır; geçiş sırasına göre kodlar döner.
export function paralariBul(ham, f) {
  const bulunan = [];
  const dolu = [];
  for (const p of PARA_SOZLUK) {
    if (p.sembol) {
      const i = ham.indexOf(p.anahtar);
      if (i >= 0) bulunan.push({ kod: p.kod, konum: i / Math.max(ham.length, 1) * f.length });
      continue;
    }
    p.desen.lastIndex = 0;
    let m;
    while ((m = p.desen.exec(f))) {
      const bas = m.index + m[0].indexOf(m[1]);
      const son = bas + m[1].length;
      if (dolu.some(([a, b]) => bas < b && son > a)) continue;
      dolu.push([bas, son]);
      bulunan.push({ kod: p.kod, konum: bas });
    }
  }
  bulunan.sort((a, b) => a.konum - b.konum);
  const sirali = [];
  for (const b of bulunan) if (!sirali.includes(b.kod)) sirali.push(b.kod);
  return sirali;
}
