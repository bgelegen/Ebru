// Türkçe metin yardımcıları: küçültme, katlama (aksan atma), ek tanıma, sayı ve tarih okuma.
// Tarayıcıda ve Node'da aynı şekilde çalışır; dışarıya hiçbir şey sormaz.

export const kucult = (s) => String(s ?? '').toLocaleLowerCase('tr-TR');

// "Şişli'de İZMİR" -> "sisli de izmir": eşleştirmeyi Türkçe klavyesiz yazıma dayanıklı yapar.
export function katla(s) {
  return kucult(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[’'`´]/g, ' ')
    .replace(/\s/g, ' ');
}
// Not: katla() uzunluğu korur (bir karakter -> bir karakter). Böylece katlanmış metinde bulunan
// konumlar özgün metinde de aynı yeri gösterir ve etiketler özgün yazımıyla kesilebilir.

export const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Özel isimlerin ardından gelebilecek yaygın ekler (katlanmış hâlleriyle).
const EKLER = [
  'nin', 'nun', 'in', 'un', 'deki', 'daki', 'teki', 'taki', 'de', 'da', 'te', 'ta', 'den', 'dan', 'ten',
  'tan', 'ye', 'ya', 'e', 'a', 'yi', 'yu', 'i', 'u', 'le', 'la', 'yle', 'yla', 'li', 'lu', 'ca', 'ce', 'dir'
];
export const EK_DESENI = `(?:${EKLER.join('|')})?`;

// "izmir" ifadesini "izmirde", "izmir de", "izmirin" gibi biçimlerde de bulan desen.
export function kelimeDeseni(katlanmis) {
  const govde = katlanmis.split(' ').map(kacis).join('\\s+');
  return new RegExp(`(?:^|[^a-z0-9])(${govde})${EK_DESENI}(?=$|[^a-z0-9])`, 'g');
}

const SAYI_KELIMELERI = {
  sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9,
  on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90,
  yuz: 100, bin: 1000, yarim: 0.5
};

// Katlanmış metindeki "on bes" -> 15, "iki bin" -> 2000. Rakamları ve virgüllü sayıları da okur.
export function sayiOku(parca) {
  const p = parca.trim();
  if (/^-?\d+(?:[.,]\d+)?$/.test(p)) return Number(p.replace(',', '.'));
  if (/^\d{1,3}(?:\.\d{3})+$/.test(p)) return Number(p.replace(/\./g, ''));
  const kelimeler = p.split(/\s+/);
  let toplam = 0, ara = 0, bulundu = false;
  for (const k of kelimeler) {
    if (!(k in SAYI_KELIMELERI)) return null;
    bulundu = true;
    const d = SAYI_KELIMELERI[k];
    if (d === 100) ara = (ara || 1) * 100;
    else if (d === 1000) { toplam += (ara || 1) * 1000; ara = 0; }
    else ara += d;
  }
  return bulundu ? toplam + ara : null;
}

const SAYI_PARCASI = `(?:\\d{1,3}(?:\\.\\d{3})+|\\d+(?:[.,]\\d+)?|(?:(?:${Object.keys(SAYI_KELIMELERI).join('|')})\\s*)+)`;

// Bir birimin hemen önündeki sayıyı bulur: "sekiz bardak", "2,5 litre", "45 dk".
export function birimliSayi(f, birimDeseni) {
  const re = new RegExp(`(?:^|[^a-z0-9.,])(${SAYI_PARCASI})\\s*(?:${birimDeseni})`, 'g');
  let m;
  while ((m = re.exec(f))) {
    const s = sayiOku(m[1]);
    if (s !== null && Number.isFinite(s)) return s;
  }
  return null;
}

export function tumSayilar(f) {
  const out = [];
  const re = /(?:^|[^a-z0-9])(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)(?=$|[^0-9])/g;
  let m;
  while ((m = re.exec(f))) {
    const n = sayiOku(m[1]);
    if (n !== null) out.push({ deger: n, konum: m.index });
  }
  return out;
}

// ---------- Tarih ----------
export const AYLAR = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
export const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// JS'de 0 = pazar.
export const GUNLER = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi'];
export const GUN_ADLARI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

const pad = (n) => String(n).padStart(2, '0');

// Yerel saatle "2027-01-12T09:00:00+03:00" biçimi; kullanıcının saat dilimini korur.
export function yerelISO(d) {
  const ofs = -d.getTimezoneOffset();
  const isaret = ofs >= 0 ? '+' : '-';
  const a = Math.abs(ofs);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${isaret}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

export const gunAnahtari = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Katlanmış metinden saat okur: "saat 9", "09:30", "14.00'te".
export function saatBul(f) {
  let m = f.match(/saat\s*(\d{1,2})(?:[:.](\d{2}))?/);
  if (!m) m = f.match(/(?:^|[^0-9.:/])(\d{1,2})[:.](\d{2})(?![0-9]|[./]\d)/);
  if (!m) return null;
  const s = Number(m[1]), d = Number(m[2] ?? 0);
  if (s > 23 || d > 59) return null;
  return { saat: s, dakika: d, metin: m[0] };
}

// Katlanmış metinden tarih okur. Bulamazsa null. simdi: test edilebilirlik için dışarıdan verilir.
export function tarihBul(f, simdi = new Date()) {
  const bugun = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
  const saat = saatBul(f);
  let gun = null, kaynak = null;

  const ayDeseni = AYLAR.join('|');
  let m = f.match(new RegExp(`(?:^|[^0-9])(\\d{1,2})\\s*(${ayDeseni})[a-z]*(?:\\s+(\\d{4}))?`));
  if (m) {
    const g = Number(m[1]), ay = AYLAR.indexOf(m[2]);
    let yil = m[3] ? Number(m[3]) : simdi.getFullYear();
    if (g >= 1 && g <= 31) {
      gun = new Date(yil, ay, g);
      if (!m[3] && gun < bugun) gun = new Date(yil + 1, ay, g);
      kaynak = m[0];
    }
  }
  if (!gun && (m = f.match(/(\d{4})-(\d{2})-(\d{2})/))) {
    gun = new Date(+m[1], +m[2] - 1, +m[3]); kaynak = m[0];
  }
  if (!gun && (m = f.match(/(?:^|[^0-9])(\d{1,2})[./](\d{1,2})[./](\d{2,4})(?![0-9])/))) {
    let yil = +m[3]; if (yil < 100) yil += 2000;
    if (+m[2] >= 1 && +m[2] <= 12) { gun = new Date(yil, +m[2] - 1, +m[1]); kaynak = m[0]; }
  }
  if (!gun && (m = f.match(/(?:^|[^0-9])(\d{1,2})\/(\d{1,2})(?![0-9/])/))) {
    if (+m[2] >= 1 && +m[2] <= 12) {
      gun = new Date(simdi.getFullYear(), +m[2] - 1, +m[1]);
      if (gun < bugun) gun = new Date(simdi.getFullYear() + 1, +m[2] - 1, +m[1]);
      kaynak = m[0];
    }
  }
  if (!gun) {
    const goreli = [
      [/\bbugun/, 0], [/\byarin/, 1], [/\b(?:obur|ertesi) ?gun/, 2], [/\bhaftaya\b(?! [a-z]*(?:pazar|sali|carsamba|persembe|cuma))/, 7],
      [/\bgelecek hafta\b/, 7], [/\bgelecek ay\b/, 30]
    ];
    for (const [re, ek] of goreli) {
      const mm = f.match(re);
      if (mm) { gun = new Date(bugun); gun.setDate(gun.getDate() + ek); kaynak = mm[0]; break; }
    }
  }
  if (!gun && (m = f.match(new RegExp(`(${SAYI_PARCASI})\\s*(gun|hafta|ay|yil)\\s*sonra`)))) {
    const n = sayiOku(m[1]);
    if (n) {
      gun = new Date(bugun);
      if (m[2] === 'gun') gun.setDate(gun.getDate() + n);
      if (m[2] === 'hafta') gun.setDate(gun.getDate() + 7 * n);
      if (m[2] === 'ay') gun.setMonth(gun.getMonth() + n);
      if (m[2] === 'yil') gun.setFullYear(gun.getFullYear() + n);
      kaynak = m[0];
    }
  }
  if (!gun && /yilbasi/.test(f)) { gun = new Date(simdi.getFullYear() + 1, 0, 1); kaynak = 'yilbasi'; }
  if (!gun) {
    // Uzun adlar önce: "cumartesi" içinde "cuma" geçer.
    const sirali = GUNLER.map((g, i) => [g, i]).sort((a, b) => b[0].length - a[0].length);
    for (const [ad, i] of sirali) {
      const mm = f.match(new RegExp(`(?:^|[^a-z])${ad}(?:[a-z]{0,4})?(?=$|[^a-z])`));
      if (mm && !(ad === 'cuma' && /cumartesi/.test(mm[0]))) {
        gun = new Date(bugun);
        let fark = (i - bugun.getDay() + 7) % 7;
        if (fark === 0) fark = 7;
        if (/haftaya|gelecek hafta/.test(f) && fark < 7) fark += 7;
        gun.setDate(gun.getDate() + fark);
        kaynak = mm[0].trim();
        break;
      }
    }
  }
  if (!gun) {
    if (!saat) return null;
    // Yalnız saat verildiyse: bugün o saat, geçtiyse yarın.
    gun = new Date(bugun);
    const aday = new Date(gun); aday.setHours(saat.saat, saat.dakika);
    if (aday <= simdi) gun.setDate(gun.getDate() + 1);
  }
  if (Number.isNaN(gun.getTime())) return null;
  const sonuc = new Date(gun);
  sonuc.setHours(saat ? saat.saat : 0, saat ? saat.dakika : 0, 0, 0);
  return { tarih: sonuc, iso: yerelISO(sonuc), saatVar: !!saat, kaynak, saatMetni: saat?.metin ?? null };
}

export const ilkHarfBuyuk = (s) => {
  const t = String(s ?? '').trim();
  return t ? t[0].toLocaleUpperCase('tr-TR') + t.slice(1) : t;
};
