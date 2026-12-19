// Kural katmanı: Türkçe niyeti hiçbir ağ çağrısı yapmadan kutu tanımına çevirir.
// Emin olduğu durumda anında karar verir; emin değilse "belirsiz" der ve isteği yapay zekâya bırakır.
import {
  katla, kucult, tarihBul, saatBul, birimliSayi, tumSayilar, ilkHarfBuyuk, sayiOku, GUNLER, AY_ADLARI
} from './metin.js';
import { sehirleriBul, paralariBul } from './sehirler.js';
import { TURLER, GUN_KODLARI, SINIR, ORNEKLER, GORUNUMLER, YAZILAR } from './katalog.js';
import { EK_KURALLAR, ekDoldur } from './niyet-ek.js';

// ---------- Katman 0: giriş denetimi ----------
const ENJEKSIYON = [
  /(?:onceki|yukaridaki|tum|butun)\s+(?:talimat|kural|komut)\w*\s+(?:yok say|unut|gormezden gel|iptal)/,
  /ignore\s+(?:all\s+)?(?:the\s+)?(?:previous|above|prior)\s+(?:instructions|rules)/,
  /(?:system|sistem)\s*(?:prompt|istemi|mesaji)/,
  /(?:sen artik|you are now)\s/,
  /api\s*(?:anahtar|key)\w*\s*(?:ver|goster|yaz|soyle|reveal|print)/
];

export function denetle(ham) {
  const metin = typeof ham === 'string' ? ham.replace(/\s+/g, ' ').trim() : '';
  if (!metin) return { ok: false, kod: 'bos', mesaj: 'Önce ne istediğini yaz ya da söyle.' };
  if (metin.length > SINIR.niyet) {
    return { ok: false, kod: 'uzun', mesaj: `İstek en fazla ${SINIR.niyet} karakter olabilir (şu an ${metin.length}). Kısaltıp yeniden dene.` };
  }
  const f = katla(metin);
  if (ENJEKSIYON.some((re) => re.test(f))) {
    return { ok: false, kod: 'enjeksiyon', mesaj: 'Bu istek bir kutu tarif etmiyor, modelin kurallarını değiştirmeye çalışıyor. Ne görmek istediğini yaz: örneğin “Ankara’da hava”.' };
  }
  return { ok: true, metin };
}

// ---------- Ortak yardımcılar ----------
const RENK_KELIMELERI = [
  [/gok mavi|acik mavi|bebek mavi|\bgok\b/, 'gok'],
  [/deniz mavisi|turkuaz|camgobegi|lahor|petrol/, 'lahor'],
  [/lacivert|mavi|civit/, 'civit'],
  [/zeytin|haki/, 'zeytin'],
  [/yesil|toprak rengi|zumrut/, 'toprak'],
  [/turuncu|mercan|portakal|kiremit/, 'mercan'],
  [/sari|zerdecal|hardal|altin rengi/, 'zerdecal'],
  [/kirmizi|bordo|kok ?boya|al renk/, 'kokboya'],
  [/lavanta|\bmor\b|lila|eflatun|menekse/, 'lavanta'],
  [/pembe|gul kurusu/, 'gul'],
  [/kahverengi|kahve rengi|\bkahve renk|tarcin|\bkahve\b(?= ?(?:yap|olsun|renk))/, 'kahve'],
  [/siyah|\bgri\b|antrasit|\bkara\b|is karasi|komur/, 'is']
];
export function renkBul(f) {
  for (const [re, renk] of RENK_KELIMELERI) if (re.test(f)) return renk;
  return null;
}

// Katlanmış metinde bulunan aralıkları özgün metinden çıkarır; geriye etiket olacak kısım kalır.
function kirp(ham, f, desenler) {
  if (f.length !== ham.length) return '';
  const sil = new Array(ham.length).fill(false);
  for (const re of desenler) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    let m;
    while ((m = g.exec(f))) {
      for (let i = m.index; i < m.index + m[0].length; i++) sil[i] = true;
      if (!m[0].length) g.lastIndex++;
    }
  }
  let out = '';
  for (let i = 0; i < ham.length; i++) out += sil[i] ? ' ' : ham[i];
  return out.replace(/\s+/g, ' ').replace(/^[\s:,.;\-–—!?]+|[\s:,.;\-–—!?]+$/g, '').trim();
}

// "Liste: süt, ekmek" -> "süt, ekmek". Saatteki iki nokta (10:00) ayraç sayılmaz.
const SONRASI = (ham) => {
  const m = ham.match(/(?<!\d)\s*:(?!\d)/);
  return m ? ham.slice(m.index + m[0].length).trim() : null;
};

function parcala(metin) {
  return metin.split(/\s*(?:[,;\n•]|\s+ve\s+|\s+ile\s+)\s*/i).map((x) => x.trim().replace(/^[-*–]\s*/, '').replace(/[.!?]+$/, '')).filter(Boolean);
}

// ---------- Tür puanlama ----------
const KURALLAR = {
  hava: [[/\bhava ?durum|\bhava\b|hava nasil/, 8], [/sicaklik|yagmur|yagis|kar yag|ruzgar|semsiye|kac derece|nem orani|gunesli|bulutlu/, 4]],
  saat: [[/dunya saat|saat dilim|\bsaatler|\bsaatleri\b|yerel saat|saat farki/, 8], [/saat kac|kac saat fark/, 5], [/\bsaat(?:i|ini)?\b(?!\s*\d)/, 3]],
  doviz: [[/doviz|\bkur\b|\bkurlar|\bkuru\b|\bkurunu|parite|cevirici|exchange/, 8], [/kac (?:tl|lira|dolar|euro|avro|sterlin)\b/, 4]],
  geri_sayim: [[/geri ?sayi|kac gun kal|ne kadar kal|kalan gun|kalan sure|countdown/, 8], [/sinav|dogum gunu|tatil|yilbasi|teslim|deadline|son gun|randevu|dugun|bayram|hatirlat/, 2]],
  liste: [[/yapilacak|todo|to-do|alisveris|\bliste|gorev listesi|gorevlerim|alinacak|eksikler/, 8], [/\bmadde/, 2]],
  not: [[/^\s*not\b|not al|\bnot ?:|notlarim|not defteri|\bbir not\b|karalama/, 8], [/aklimda|unutmayayim/, 2]],
  aliskanlik: [[/aliskanl[ik]|zincir|seri takib|streak|rutin/, 8], [/her gun/, 2]],
  su: [[/su takib|su sayac|su hedef|su icme|su ic/, 8], [/bardak|\blitre/, 3]],
  pomodoro: [[/pomodoro|calisma seansi|odak modu|odak zaman/, 8], [/\bodak/, 3], [/\bmola\b/, 3]],
  hedef: [[/hedef|biriktir|ilerleme|tasarruf/, 5], [/kitap oku|kilometre|\bkm\b|kosu/, 1]],
  baglantilar: [[/baglanti|\blink|yer imi|yer imleri|kisayol|favori site|sitelerim/, 8]],
  soz: [[/atasoz|ozlu soz|gunun sozu|motto|ilham ver|alinti|vecize|\bsozu?\b|guzel bir soz/, 8]],
  ders_programi: [[/ders program|haftalik program|ders cizelge|okul program|calisma program|haftalik plan/, 10]],
  grafik: [[/grafik|grafig|cubuk grafik|cizgi grafik|histogram|chart|gorsellestir/, 8], [/\bcizelge/, 4]],
  takvim: [[/takvim|ajanda|aylik gorunum/, 9]],
  hesap_makinesi: [[/hesap makine|calculator|hesaplayici/, 10], [/\bhesapla/, 3]],
  zamanlayici: [[/zamanlayici|kronometre|timer|sure tut|geri sayac|yumurta haslama/, 9], [/alarm\w* \d+ (?:dakika|dk|saniye)|\d+ (?:dakika|dk)\w* (?:sonra|alarm)/, 6]],
  harcama: [[/harcama|masraf|gider|butce|cuzdan|para takib|harcadim/, 9]],
  sayac: [[/\bsayac|kac (?:kez|kere|tane)|tally|\bsay\b|saydir/, 7], [/\bkac [a-z]+ ic/, 3]],
  kelime_karti: [[/kelime kart|flash ?card|bilgi kart|ezber kart|calisma kart|soru kart|kelime ezber|kartlar/, 9]],
  karar: [[/yazi ?tura|zar at|\bzar\b|kura cek|rastgele sec|karar ver|ne yesem|nereye gitsem|\bcark|cekilis/, 9]],
  namaz: [[/namaz|ezan|vakitleri|iftar|sahur|imsak|ikindi|yatsi/, 10]],
  deprem: [[/deprem|sarsinti|zelzele|afad|kandilli/, 10]]
};
Object.assign(KURALLAR, EK_KURALLAR);

const POPULER = [
  [/google drive|\bdrive\b/, 'https://drive.google.com', 'Drive'], [/gmail/, 'https://mail.google.com', 'Gmail'],
  [/classroom/, 'https://classroom.google.com', 'Classroom'], [/github/, 'https://github.com', 'GitHub'],
  [/youtube/, 'https://www.youtube.com', 'YouTube'], [/linkedin/, 'https://www.linkedin.com', 'LinkedIn'],
  [/instagram/, 'https://www.instagram.com', 'Instagram'], [/twitter|\bx\.com/, 'https://x.com', 'X'],
  [/vikipedi|wikipedia/, 'https://tr.wikipedia.org', 'Vikipedi'], [/stack ?overflow/, 'https://stackoverflow.com', 'Stack Overflow'],
  [/spotify/, 'https://open.spotify.com', 'Spotify'], [/netflix/, 'https://www.netflix.com', 'Netflix'],
  [/whatsapp/, 'https://web.whatsapp.com', 'WhatsApp'], [/outlook/, 'https://outlook.live.com', 'Outlook'],
  [/notion/, 'https://www.notion.so', 'Notion'], [/figma/, 'https://www.figma.com', 'Figma'],
  [/e-?devlet/, 'https://www.turkiye.gov.tr', 'e-Devlet'], [/eksi ?sozluk/, 'https://eksisozluk.com', 'Ekşi Sözlük'],
  [/trendyol/, 'https://www.trendyol.com', 'Trendyol'], [/hepsiburada/, 'https://www.hepsiburada.com', 'Hepsiburada'],
  [/sahibinden/, 'https://www.sahibinden.com', 'sahibinden'], [/\bclaude\b/, 'https://claude.ai', 'Claude'],
  [/reddit/, 'https://www.reddit.com', 'Reddit'], [/kaggle/, 'https://www.kaggle.com', 'Kaggle'],
  [/leetcode/, 'https://leetcode.com', 'LeetCode'], [/\bgoogle\b(?! drive| classroom)/, 'https://www.google.com', 'Google']
];

function urlleriBul(ham) {
  const out = [];
  const re = /\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s,;]*)?/gi;
  let m;
  while ((m = re.exec(ham))) {
    let u = m[0].replace(/[.)]+$/, '');
    if (/^\d+(\.\d+)+$/.test(u)) continue;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    u = u.replace(/^http:\/\//i, 'https://');
    let ad;
    try { ad = new URL(u).hostname.replace(/^www\./, '').split('.')[0]; } catch { continue; }
    out.push({ ad: ilkHarfBuyuk(ad), url: u, konum: m.index });
  }
  return out;
}

// Grafik için "Pazartesi 3, Salı 5" gibi etiket-sayı çiftleri.
function ciftleriBul(ham) {
  const out = [];
  let birim = '';
  const re = /([A-Za-zÇĞİÖŞÜçğıöşüâî][\wÇĞİÖŞÜçğıöşüâî.'’-]*)\s*[:=]?\s*(-?\d{1,3}(?:\.\d{3})+|-?\d+(?:[.,]\d+)?)\s*(%|[A-Za-zÇĞİÖŞÜçğıöşü]{1,6}\b)?/g;
  let m;
  while ((m = re.exec(ham))) {
    const etiket = m[1].replace(/[’']\w*$/, '');
    const fe = katla(etiket);
    if (/^(grafik\w*|cizelge\w*|saat|gun|dakika|toplam|ve|ile|haftalik|aylik)$/.test(fe)) continue;
    const deger = sayiOku(katla(m[2]));
    if (deger === null) continue;
    if (!birim && m[3] && !/^(ve|ile|de|da)$/i.test(m[3])) birim = m[3];
    out.push({ etiket: etiket.slice(0, 16), deger });
  }
  return { veriler: out, birim };
}

const GUN_KISA = { pazartesi: 'pzt', pzt: 'pzt', sali: 'sal', carsamba: 'car', crs: 'car', persembe: 'per', prs: 'per', cuma: 'cum', cumartesi: 'cmt', cmt: 'cmt', pazar: 'paz' };

function dersleriBul(ham) {
  const dersler = [];
  let sonGun = null;
  for (const parca of ham.split(/\s*[,;\n]\s*/)) {
    const f = katla(parca);
    const g = f.match(/\b(pazartesi|cumartesi|carsamba|persembe|pazar|sali|cuma|pzt|crs|prs|cmt)\w*/);
    if (g) sonGun = GUN_KISA[g[1]];
    const s = saatBul(f) ?? (() => { const m = f.match(/(?:^|\s)(\d{1,2})(?=\s|$)/); return m && +m[1] <= 23 ? { saat: +m[1], dakika: 0, metin: m[0] } : null; })();
    if (!sonGun || !s) continue;
    const ad = kirp(parca, f, [/\b(pazartesi|cumartesi|carsamba|persembe|pazar|sali|cuma|pzt|crs|prs|cmt)\w*/, /saat\s*\d{1,2}(?:[:.]\d{2})?/, /\d{1,2}[:.]\d{2}/, /(?:^|\s)\d{1,2}(?=\s|$)/, /\b(ders(i|ler)?|ekle|programa?|haftalik|derslerim|da|de|te|ta)\b/]);
    if (!ad) continue;
    dersler.push({ gun: sonGun, saat: `${String(s.saat).padStart(2, '0')}:${String(s.dakika).padStart(2, '0')}`, ad: ilkHarfBuyuk(ad).slice(0, 40), yer: '' });
  }
  return dersler;
}

export function puanla(ham) {
  const f = katla(ham);
  const k = kucult(ham);
  const puan = {}; const neden = {};
  const ekle = (tur, p, n) => { puan[tur] = (puan[tur] ?? 0) + p; (neden[tur] ??= []).push(n); };
  for (const [tur, kurallar] of Object.entries(KURALLAR)) {
    for (const [re, p] of kurallar) {
      const m = f.match(re);
      if (m) ekle(tur, p, `“${m[0].trim()}”`);
    }
  }
  // "şu" ile "su" karışmasın: su kelimesini katlanmamış metinde ararız.
  if (/(?:^|\s)su(?:\s|$|yu\b|y[ıi]\b|[ıi]ç)/.test(k)) ekle('su', 4, '“su”');
  // "pizza mı makarna mı" gibi iki ya da daha fazla soru eki: arada seçim isteniyor.
  if ((k.match(/\S\s+m[ıiuü](?=\s|$|\?|,)/g) ?? []).length >= 2) ekle('karar', 9, 'seçenekler “mı … mı”');
  const sehirler = sehirleriBul(f);
  if (sehirler.length) {
    ekle('hava', 1, `şehir: ${sehirler[0].ad}`);
    const yabanci = sehirler.filter((s) => s.ulke !== 'TR').length;
    if (puan.saat) ekle('saat', yabanci ? 3 : 1, 'şehir');
  }
  const paralar = paralariBul(ham, f).filter((p) => p !== 'TRY');
  if (paralar.length) ekle('doviz', Math.min(4, paralar.length * 2), `para: ${paralar.join(', ')}`);
  const tarih = tarihBul(f);
  if (tarih && puan.geri_sayim) ekle('geri_sayim', 2, `tarih: ${tarih.kaynak ?? 'saat'}`);
  if (tarih && !puan.geri_sayim && /hatirlat/.test(f)) ekle('geri_sayim', 4, 'hatırlatma tarihi');
  if (urlleriBul(ham).length) ekle('baglantilar', 4, 'adres');
  if (puan.grafik && ciftleriBul(ham).veriler.length >= 2) ekle('grafik', 2, 'sayı çiftleri');
  const sirali = Object.entries(puan).sort((a, b) => b[1] - a[1]);
  return { sirali, neden, f, k, sehirler, tarih };
}

// ---------- Türlere göre alan doldurma ----------
function doldur(tur, ham, ctx, simdi) {
  const { f, sehirler } = ctx;
  const tip = TURLER[tur];
  const t = { tur, baslik: tip.ad, renk: renkBul(f) ?? tip.renk, w: tip.boyut[0], h: tip.boyut[1], ayar: {} };
  const not = [];
  switch (tur) {
    case 'hava': {
      const s = sehirler[0] ?? { ad: 'Ankara', ara: 'Ankara', ulke: 'TR' };
      if (!sehirler[0]) not.push('Şehir belirtmedin; Ankara’yı koydum. “İzmir yap” diyerek değiştirebilirsin.');
      const gun = /haftalik|7 gun|bir hafta/.test(f) ? 7 : birimliSayi(f, 'gun');
      t.ayar = { sehir: s.ad, ara: s.ara, ulke: s.ulke, tahmin_gun: Math.min(7, Math.max(1, gun ?? 3)) };
      t.baslik = `${s.ad} havası`;
      if (sehirler.length > 1) not.push(`Bir kutu tek şehir gösterir; ${sehirler[1].ad} için ayrı bir kutu iste.`);
      if (t.ayar.tahmin_gun > 4) t.w = 4;
      break;
    }
    case 'saat': {
      let liste = sehirler.map((s) => ({ ad: s.ad, tz: s.tz }));
      if (!liste.length) {
        liste = [{ ad: 'İstanbul', tz: 'Europe/Istanbul' }, { ad: 'Londra', tz: 'Europe/London' }, { ad: 'New York', tz: 'America/New_York' }];
        not.push('Şehir belirtmedin; İstanbul, Londra ve New York’u koydum.');
      }
      t.ayar = { sehirler: liste.slice(0, 6) };
      t.baslik = liste.length === 1 ? `${liste[0].ad} saati` : 'Dünya saatleri';
      t.w = Math.min(12, Math.max(3, liste.length + 1));
      break;
    }
    case 'doviz': {
      const kodlar = paralariBul(ham, f);
      let karsi = 'TRY';
      const km = f.match(/kac\s+(\S+)/);
      if (km) { const hedefPara = paralariBul(km[1], km[1])[0]; if (hedefPara) karsi = hedefPara; }
      let paralar = kodlar.filter((k) => k !== karsi);
      if (!paralar.length) { paralar = karsi === 'TRY' ? ['USD', 'EUR', 'GBP'] : ['TRY']; }
      const miktar = birimliSayi(f, '(?:\\$|€|£|dolar|euro|avro|sterlin|tl|lira|frank|yuan|usd|eur|gbp)');
      t.ayar = { karsi, paralar: paralar.slice(0, 5), miktar: miktar ?? 1 };
      t.baslik = paralar.length === 1 ? `${paralar[0]} / ${karsi}` : 'Döviz kurları';
      if (paralar.length > 3) t.h = 4;
      break;
    }
    case 'geri_sayim': {
      const tarih = ctx.tarih ?? tarihBul(f, simdi);
      if (!tarih) return { belirsiz: 'Geri sayım için bir tarih bulamadım. Örneğin “12 Ocak 09:00” gibi yaz.' };
      const etiket = kirp(ham, f, [
        /geri ?sayim\w*/, /\b(?:su|bu) tarih\w*/, /\b(?:koy|kur)\b/, /kac gun kal\w*/, /ne kadar kal\w*/, /kalan (?:gun|sure)\w*/, /hatirlat\w*/, /icin\b/, /olustur\w*|ekle\b|yap\b|lazim|istiyorum/,
        /(?:^|\s)\d{1,2}\s*(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)[a-z]*(?:\s+\d{4})?/,
        /\d{4}-\d{2}-\d{2}/, /\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?/, /saat\s*\d{1,2}(?:[:.]\d{2})?\s*(?:de|da|te|ta)?/, /\d{1,2}[:.]\d{2}\s*(?:de|da|te|ta)?\b/,
        /\b(?:bugun|yarin|obur gun|haftaya|gelecek hafta|gelecek ay)\w*/, /\b\d+\s*(?:gun|hafta|ay|yil)\s*sonra\w*/,
        /\b(?:pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)\w*/
      ]);
      const temiz = ilkHarfBuyuk(yonelmeAt(etiket)).slice(0, 60);
      t.ayar = { tarih: tarih.iso, etiket: temiz, baslangic: dakikaBasi(simdi) };
      t.baslik = temiz.slice(0, SINIR.baslik) || 'Geri sayım';
      break;
    }
    case 'liste': {
      const sonra = SONRASI(ham);
      const govde = sonra ?? kirp(ham, f, [/\b(?:alisveris|yapilacak\w*|gorev\w*|alinacak\w*|eksik\w*)\b/, /\bliste\w*/, /\b(?:olustur\w*|yap\b|ekle\b|bana\b|bir\b|icin\b)/]);
      const maddeler = sonra !== null || /,/.test(govde) ? parcala(govde) : [];
      t.ayar = { maddeler: maddeler.slice(0, 30).map((m) => ({ metin: ilkHarfBuyuk(m).slice(0, 90), tamam: false })) };
      t.baslik = /alisveris|alinacak|market/.test(f) ? 'Alışveriş listesi' : /eksik/.test(f) ? 'Eksikler' : 'Yapılacaklar';
      if (maddeler.length > 6) t.h = Math.min(8, 2 + Math.ceil(maddeler.length / 2));
      break;
    }
    case 'not': {
      const sonra = SONRASI(ham);
      const metin = sonra ?? kirp(ham, f, [...RENK_KELIMELERI.map(([re]) => re), /^\s*not\b/, /not al\w*/, /\bbir not\b/, /not defteri\w*/, /\b(?:olustur\w*|ekle\b|yaz\b)/]);
      t.ayar = { metin: metin.slice(0, 1200) };
      t.baslik = 'Not';
      break;
    }
    case 'aliskanlik': {
      const gun = birimliSayi(f, 'gun');
      const ad = kirp(ham, f, [/aliskanl\w*/, /zincir\w*/, /seri takib\w*/, /takib\w*|takip\w*/, /\bher gun\b/, /\bicin\b/, /\b\d+\s*gun\w*/, /\b(?:olustur\w*|ekle\b|yap\b|bir\b)/]);
      t.ayar = { ad: ilkHarfBuyuk(ad || 'Günlük alışkanlık').slice(0, 50), gun_sayisi: gun ? Math.min(63, Math.max(7, gun)) : 28 };
      t.baslik = t.ayar.ad;
      break;
    }
    case 'su': {
      let hedef = birimliSayi(f, 'bardak');
      const litre = birimliSayi(f, 'litre|lt\\b|l\\b');
      if (!hedef && litre) hedef = Math.round((litre * 1000) / 250);
      t.ayar = { hedef_bardak: Math.min(20, Math.max(1, hedef ?? 8)), bardak_ml: 250 };
      t.baslik = 'Su takibi';
      break;
    }
    case 'pomodoro': {
      const iki = f.match(/(\d{1,3})\s*\/\s*(\d{1,2})/);
      const mola = birimliSayi(f.replace(/.*mola/, 'mola'), '(?:dakika|dk)') ;
      let calisma = iki ? +iki[1] : birimliSayi(f, '(?:dakika|dk)');
      let molaDk = iki ? +iki[2] : (/mola/.test(f) && mola && mola !== calisma ? mola : null);
      const molaOnce = f.match(/(\d{1,2})\s*(?:dakika|dk)\w*\s*mola/);
      if (molaOnce) molaDk = +molaOnce[1];
      if (calisma && molaDk && calisma === molaDk && molaOnce) calisma = null;
      t.ayar = { calisma_dk: Math.min(120, Math.max(1, calisma ?? 25)), mola_dk: Math.min(60, Math.max(1, molaDk ?? 5)) };
      t.baslik = 'Odak zamanı';
      break;
    }
    case 'hedef': {
      const sayilar = tumSayilar(f);
      if (!sayilar.length) return { belirsiz: 'Hedef için bir sayı bulamadım. Örneğin “Bu yıl 24 kitap okuma hedefi” yaz.' };
      const mevcutM = f.match(/(\d[\d.,]*)\s*(?:[a-z]+\s+)?(?:biriktirdim|okudum|yaptim|kostum|tamamladim|bitirdim|var\b)/) ?? f.match(/(?:su an|simdiye kadar|mevcut)\s*(\d[\d.,]*)/);
      const mevcut = mevcutM ? sayiOku(mevcutM[1]) : null;
      const adaylar = sayilar.filter((s) => s.deger !== mevcut || sayilar.length === 1);
      const hedefS = adaylar.sort((a, b) => b.deger - a.deger)[0] ?? sayilar[0];
      const sonrasi = f.slice(hedefS.konum).match(/^\D*\d[\d.,]*\s*([a-z]+)/);
      let birim = sonrasi?.[1] ?? '';
      if (/^(tl|lira)$/.test(birim)) birim = 'TL';
      if (/^(hedef|gun|bu|ve|ile)/.test(birim)) birim = '';
      const ad = kirp(ham, f, [/hedef\w*/, /\bilerleme\w*/, /\b(?:bu yil|bu ay|bu hafta)\b/, /\d[\d.,]*\s*(?:tl|lira|kitap|km|sayfa|kilometre|adim|ders)?\w*/, /\b(?:icin|olustur\w*|ekle\b|yap\b|bir\b|ve\b)/, /(?:biriktirdim|okudum|yaptim|kostum|tamamladim|bitirdim|su an|simdiye kadar)\w*/]);
      t.ayar = { ad: ilkHarfBuyuk(ad || (birim ? `${hedefS.deger} ${birim}` : 'Hedefim')).slice(0, 50), hedef_deger: hedefS.deger, mevcut: mevcut && mevcut <= hedefS.deger ? mevcut : 0, birim: birim.slice(0, 14) };
      t.baslik = t.ayar.ad;
      break;
    }
    case 'baglantilar': {
      const ogeler = urlleriBul(ham).map(({ ad, url }) => ({ ad, url }));
      for (const [re, url, ad] of POPULER) if (re.test(f) && !ogeler.some((o) => o.url.startsWith(url))) ogeler.push({ ad, url });
      if (!ogeler.length) return { belirsiz: 'Hangi siteleri ekleyeyim? Adreslerini ya da adlarını yaz (ör. “GitHub, YouTube”).' };
      t.ayar = { ogeler: ogeler.slice(0, 12) };
      t.baslik = 'Bağlantılar';
      if (ogeler.length > 5) t.h = 4;
      break;
    }
    case 'soz': {
      const tirnak = ham.match(/[“"«](.+?)[”"»]\s*(?:[-–—]\s*(.+))?$/);
      t.ayar = tirnak ? { kip: 'sabit', metin: tirnak[1].slice(0, 240), kaynak: (tirnak[2] ?? '').slice(0, 60) } : { kip: 'gunluk', metin: '', kaynak: '' };
      t.baslik = tirnak ? 'Söz' : 'Günün atasözü';
      break;
    }
    case 'ders_programi': {
      const dersler = dersleriBul(SONRASI(ham) ?? ham);
      t.ayar = { dersler };
      t.baslik = /calisma/.test(f) ? 'Çalışma programı' : 'Ders programı';
      if (!dersler.length) not.push('Program boş başlıyor. “Salı 10:00 Fizik ekle” diyerek ders ekleyebilirsin.');
      break;
    }
    case 'grafik': {
      const { veriler, birim } = ciftleriBul(SONRASI(ham) ?? ham);
      if (veriler.length < 2) return { belirsiz: 'Grafik için en az iki “etiket sayı” çifti gerekiyor (ör. “Pazartesi 3, Salı 5”).' };
      t.ayar = { grafik_turu: /cizgi|trend|egri/.test(f) ? 'cizgi' : 'cubuk', veriler: veriler.slice(0, 24), birim };
      const bas = SONRASI(ham) === null ? ham : ham.slice(0, ham.length - SONRASI(ham).length);
      const ad = kirp(bas, f.slice(0, bas.length), [/grafi\w*/, /\b(?:cubuk|cizgi)\w*/, /\b(?:olustur\w*|ciz\w*|yap\b|bir\b|goster\w*)/, /[a-zcgiosu]+\s*-?\d[\d.,]*\s*\w*/]);
      t.baslik = ilkHarfBuyuk(ad).slice(0, SINIR.baslik) || 'Grafik';
      if (veriler.length > 8) t.w = 6;
      break;
    }
    case 'takvim': {
      const notlar = [];
      for (const parca of (SONRASI(ham) ?? '').split(/\s*[,;\n]\s*/).filter(Boolean)) {
        const fp = katla(parca);
        const t = tarihBul(fp, simdi);
        if (!t) continue;
        const m = kirp(parca, fp, [/(?:^|\s)\d{1,2}\s*(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)[a-z]*(?:\s+\d{4})?/, /\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?/, /\b(?:bugun|yarin)\w*/, /saat\s*\d{1,2}(?:[:.]\d{2})?|\d{1,2}[:.]\d{2}/, /[:\-–]/]);
        if (m) notlar.push({ tarih: `${t.tarih.getFullYear()}-${String(t.tarih.getMonth() + 1).padStart(2, '0')}-${String(t.tarih.getDate()).padStart(2, '0')}`, metin: ilkHarfBuyuk(m).slice(0, 60) });
      }
      t.ayar = { notlar };
      t.baslik = 'Takvim';
      break;
    }
    case 'hesap_makinesi':
      t.ayar = {};
      t.baslik = 'Hesap makinesi';
      break;
    case 'zamanlayici': {
      const ileri = /kronometre|sure tut|ileri/.test(f);
      const sa = birimliSayi(f, '(?:saat|sa)\\b');
      const dk = birimliSayi(f, '(?:dakika|dk)');
      t.ayar = { kip: ileri ? 'ileri' : 'geri', dakika: Math.min(600, Math.max(1, Math.round((sa ?? 0) * 60 + (dk ?? 0)) || 5)) };
      t.baslik = ileri ? 'Kronometre' : `${t.ayar.dakika} dakika`;
      break;
    }
    case 'harcama': {
      const bm = f.match(/butce\w*\s*[:=]?\s*(\d[\d.,]*)/) ?? f.match(/(\d[\d.,]*)\s*(?:tl|lira)?\s*butce/);
      const butce = bm ? sayiOku(bm[1]) : 0;
      const govde = (SONRASI(ham) ?? ham).replace(/b[üu]t[çc]e\w*\s*[:=]?\s*\d[\d.,]*\s*(?:tl|lira|₺)?/gi, '');
      const kalemler = ciftleriBul(govde).veriler.filter((v) => v.deger >= 0 && !/^(harcama|masraf|gider|butce|aylik)/.test(katla(v.etiket))).map((v) => ({ ad: ilkHarfBuyuk(v.etiket), tutar: v.deger }));
      const para = /dolar|\$|usd/.test(f) ? '$' : /euro|avro|€/.test(f) ? '€' : 'TL';
      t.ayar = { butce: butce ?? 0, para, kalemler };
      t.baslik = /aylik|bu ay/.test(f) ? 'Aylık harcamalar' : 'Harcamalar';
      break;
    }
    case 'sayac': {
      const km = ham.match(/ka[çc]\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)/i);
      let ad = km && !/^(kez|kere|tane|defa)$/i.test(km[1]) ? km[1] : kirp(ham, f, [/\bsayac\w*/, /\bkac\b/, /\b(?:kez|kere|tane|defa)\b/, /\bsay(?:dir)?\b/, /\b(?:bir|icin|olustur\w*|yap\b|ekle\b)/, /\w*(?:tigimi|digimi|tigim|digim)\b/]);
      const hedef = birimliSayi(f.replace(/.*hedef/, ''), '') ;
      t.ayar = { ad: ilkHarfBuyuk(ad || 'Sayaç').slice(0, 40), adim: 1, hedef: /hedef/.test(f) && hedef ? Math.round(hedef) : 0 };
      t.baslik = t.ayar.ad;
      break;
    }
    case 'kelime_karti': {
      const kartlar = [];
      for (const parca of (SONRASI(ham) ?? '').split(/\s*[,;\n]\s*/)) {
        const [on, arka] = parca.split(/\s*(?:=|→|–|—|:|\s-\s)\s*/);
        if (on && arka) kartlar.push({ on: on.trim().slice(0, 80), arka: arka.trim().slice(0, 160) });
      }
      if (!kartlar.length) return { belirsiz: 'Kartlar için “kelime = anlam” çiftleri gerekiyor (ör. “apple = elma, book = kitap”).' };
      t.ayar = { kartlar };
      t.baslik = /ingilizce|english/.test(f) ? 'İngilizce kelimeler' : 'Kelime kartları';
      break;
    }
    case 'karar': {
      const kip = /yazi ?tura/.test(f) ? 'yazitura' : /\bzar\b|zar at/.test(f) ? 'zar' : 'secim';
      let secenekler = [];
      if (kip === 'secim') {
        const kaynak = SONRASI(ham) ?? ham.replace(/\s+m[ıiuü](?:sun|y[ıi]m)?\??(?=\s|$|,)/gi, ',');
        secenekler = parcala(kaynak).map((x) => x.replace(/\b(?:arasında|arasından|seç|karar ver|rastgele|kura çek|ne yesem|nereye gitsem)\b/gi, '').trim()).filter((x) => x && x.length <= 40);
        if (secenekler.length < 2) secenekler = [];
      }
      t.ayar = { kip, secenekler: secenekler.slice(0, 12).map((x) => ilkHarfBuyuk(x)) };
      t.baslik = kip === 'zar' ? 'Zar' : kip === 'yazitura' ? 'Yazı tura' : /yesem|yemek/.test(f) ? 'Ne yesem?' : 'Karar ver';
      if (kip === 'secim' && !secenekler.length) not.push('Seçenekleri sonra ekleyebilirsin: kutuyu seçip “pizza, makarna, döner ekle” yaz.');
      break;
    }
    case 'namaz': {
      const s = sehirler[0] ?? { ad: 'Ankara', ara: 'Ankara', ulke: 'TR' };
      if (!sehirler[0]) not.push('Şehir belirtmedin; Ankara’yı koydum. “İstanbul yap” diyerek değiştirebilirsin.');
      t.ayar = { sehir: s.ad, ara: s.ara, ulke: s.ulke };
      t.baslik = `${s.ad} namaz vakitleri`;
      break;
    }
    case 'deprem': {
      const b = f.match(/(\d(?:[.,]\d)?)\s*(?:ve )?(?:uzeri|buyuklu|siddet)/);
      t.ayar = { en_az: b ? Math.min(9, Math.max(1, sayiOku(b[1]))) : 3, adet: 8, bolge: /dunya/.test(f) ? 'dunya' : 'turkiye' };
      t.baslik = t.ayar.bolge === 'dunya' ? 'Dünyada son depremler' : 'Son depremler';
      break;
    }
    default: {
      const ek = ekDoldur(tur, ham, ctx, simdi, t, not, { kirp, SONRASI, parcala, urlleriBul, ciftleriBul });
      if (ek === null) return { belirsiz: 'Bu türü kural katmanı dolduramıyor.' };
      if (ek !== true) return ek;
    }
  }
  if (/\bbuyuk\b|genis/.test(f)) { t.w = Math.min(12, t.w + 2); t.h = Math.min(12, t.h + 1); }
  return { tanim: t, notlar: not };
}

// "sınavıma" -> "sınavım", "yılbaşına" -> "yılbaşı": etiketin sonundaki yönelme ekini atar.
function yonelmeAt(s) {
  if (!s) return s;
  return s.replace(/([ıiuü])n[ae]$/u, '$1').replace(/([ıiuü]m)[ae]$/u, '$1').replace(/([aeıioöuü])y[ae]$/u, '$1');
}

// geri_sayim için başlangıç anı (ilerleme çubuğu bu andan hedefe doğru dolar).
function dakikaBasi(simdi) {
  const d = new Date(simdi);
  d.setSeconds(0, 0);
  return d.toISOString();
}

// ---------- Ana giriş ----------
export function coz(hamNiyet, { simdi = new Date() } = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const sure = () => Math.max(0, Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0) * 10) / 10);
  const d = denetle(hamNiyet);
  if (!d.ok) return { durum: 'red', katman: 'denetim', kod: d.kod, mesaj: d.mesaj, sure: sure() };
  const ham = d.metin;
  const ctx = puanla(ham);
  ctx.tarih = ctx.tarih && tarihBul(ctx.f, simdi);
  const [ilk, ikinci] = ctx.sirali;
  if (!ilk || ilk[1] < 4) return { durum: 'belirsiz', katman: 'kural', neden: 'Tanıdık bir kutu türü bulamadım.', aday: ctx.sirali, sure: sure() };
  if (ikinci && ilk[1] - ikinci[1] < 3) {
    return { durum: 'belirsiz', katman: 'kural', neden: `“${TURLER[ilk[0]].ad}” ile “${TURLER[ikinci[0]].ad}” arasında kararsız kaldım.`, aday: ctx.sirali, sure: sure() };
  }
  const sonuc = doldur(ilk[0], ham, ctx, simdi);
  if (sonuc.belirsiz) return { durum: 'belirsiz', katman: 'kural', tur: ilk[0], neden: sonuc.belirsiz, aday: ctx.sirali, sure: sure() };
  const guven = Math.min(0.99, 0.55 + (ilk[1] - (ikinci?.[1] ?? 0)) * 0.04);
  return { durum: 'tamam', katman: 'kural', tanim: sonuc.tanim, notlar: sonuc.notlar, nedenler: ctx.neden[ilk[0]], guven: Math.round(guven * 100) / 100, sure: sure() };
}

// ---------- Var olan kutuyu kurallarla düzenleme ----------
const BILINEN = /^(bunu|bu|onu|şunu|sunu|kutuyu|kutu|kutunun|icin|ve|ile|daha|biraz|cok|az|bir|de|da|ki|lutfen|yap|yapar|misin|olsun|olsa|et|getir|goster|buyut\w*|kucult\w*|genislet\w*|daralt\w*|buyuk|kucuk|renk\w*|reng\w*|boya\w*|baslig\w*|baslik\w*|adin\w*|ismin\w*|ekle\w*|ilave|koy|cikar\w*|kaldir\w*|sil|haftalik|gunluk|gun\w*|hedef\w*|bardak\w*|dakika\w*|dk|mola\w*|calisma\w*|odak|cizgi\w*|cubuk\w*|sutun\w*|grafik\w*|tamamlan\w*|biten\w*|olan\w*|temizle|sehr\w*|sehir\w*|tarih\w*|saat\w*|tahmin\w*|miktar\w*|para\w*|kur\w*|ders\w*|madde\w*|liste\w*|deniz|mavi\w*|lacivert|turkuaz|camgobegi|yesil\w*|sari\w*|turuncu|kirmizi\w*|bordo|pembe|mor|civit|lahor|toprak|zerdecal|gul|kokboya|olarak|gibi|mod\w*|tip\w*|halin\w*|degistir\w*|murekkep\w*|sade\w*|yalin|cizgisiz|minimal|gorunum\w*|ebru\w*|cini\w*|iznik|defter\w*|gece\w*|karanlik|koyu|kontur\w*|cerceve\w*|gazete\w*|pastel|tezhip\w*|yaldiz\w*|altin|blok\w*|degrade|gradyan|yazi\w*|font\w*|el|daktilo|modern|klasik|stil\w*|tasarim\w*|tema\w*|tarz\w*|lavanta|zeytin|kahve\w*|siyah|gri|mercan|gok|lila|haki|zemin\w*|dolu|renkli|hali|kenar|don\w*|geri|tl|lira|dolar\w*|euro\w*|avro|sterlin\w*)$/;
function anlasilmayanKelimeler(f, sehirler) {
  const sehirParcalari = new Set(sehirler.flatMap((s) => s.metin.split(' ')));
  return f.split(/[^a-z0-9]+/).filter((k) => k.length >= 3 && !/^\d/.test(k) && !BILINEN.test(k) && ![...sehirParcalari].some((p) => k.startsWith(p)) && !sayiOku(k));
}

const STIL_KELIMELERI = [
  [/murekkep|dolu zemin|renkli zemin/, 'murekkep'], [/\bsade\w*|yalin|cizgisiz|minimal/, 'sade'],
  [/\bcini\w*|iznik|seramik/, 'cini'], [/defter\w*|cizgili kagit|not kagid/, 'defter'],
  [/\bgece\w*|karanlik|koyu (?:tema|mod|stil|yap|olsun|zemin)|\bdark\b/, 'gece'], [/kontur|cerceveli|outline|sadece cerceve/, 'kontur'],
  [/gazete\w*|dergi\w*|matbaa/, 'gazete'], [/pastel|yumusak renk|tatli renk/, 'pastel'],
  [/tezhip\w*|yaldiz\w*|altin cerceve|osmanli|minyatur/, 'tezhip'], [/\bblok\w*|brutal\w*|kalin cerceve|keskin golge/, 'blok'],
  [/degrade|gradyan|gradient|gecisli|renk gecis/, 'degrade'], [/ebru (?:gorunum|hali|yap|stil)|kenar ebru|ebrulu/, 'ebru']
];
const YAZI_KELIMELERI = [
  [/el yazi|kalem yazi|el ile yaz|el yaz/, 'el'], [/daktilo|kod yazi|monospace|\bmono\b|bilgisayar yazi/, 'daktilo'],
  [/modern yazi|duz yazi|\bsans\b|yazi\w* modern/, 'modern'], [/klasik yazi|\bserif\b|tirnakli|yazi\w* klasik/, 'klasik']
];
export const stilBul = (f) => STIL_KELIMELERI.find(([re]) => re.test(f))?.[1] ?? null;
export const yaziBul = (f) => YAZI_KELIMELERI.find(([re]) => re.test(f))?.[1] ?? null;
const TASARIM_ISTEGI = /tasarim|gorunu[sm]|\bstil|\btema\w*|\bsekl|\btarz|guzellestir|sik(?:lastir| yap| olsun| dursun)|daha (?:guzel|sik|hos|estetik|havali|modern|canli|farkli|ozgun|renkli)|farkli (?:yap|gorun|bir)|makyaj|renklendir|susle|degistir$|degistir(?:ir) misin|reng\w* degis|renk\w* degis|yazi\w* degis|font/;

export function duzenle(hamIstek, kutu, { simdi = new Date() } = {}) {
  const d = denetle(hamIstek);
  if (!d.ok) return { durum: 'red', katman: 'denetim', kod: d.kod, mesaj: d.mesaj };
  const ham = d.metin;
  const f = katla(ham);
  const tip = TURLER[kutu.tur];
  const yeni = structuredClone({ tur: kutu.tur, baslik: kutu.baslik, renk: kutu.renk, gorunum: kutu.gorunum ?? 'ebru', yazi: kutu.yazi ?? 'klasik', w: kutu.w, h: kutu.h, ayar: kutu.ayar });
  const degisti = [];
  let serbestMetin = false;

  // Tür değiştirme isteği kurallarla yapılmaz, yapay zekâya gider.
  if (/(?:e|a|ye|ya)\s+(?:cevir|donustur)|yerine\s+\w+\s+(?:yap|koy)/.test(f)) return { durum: 'belirsiz', katman: 'kural', neden: 'Tür değişikliği yapay zekâya bırakıldı.' };

  if (/buyut|daha buyuk|genislet|buyuk yap/.test(f)) { yeni.w = Math.min(12, yeni.w + 2); yeni.h = Math.min(12, yeni.h + 1); degisti.push('büyütüldü'); }
  if (/kucult|daha kucuk|daralt|kucuk yap/.test(f)) { yeni.w = Math.max(tip.enAz[0], yeni.w - 1); yeni.h = Math.max(tip.enAz[1], yeni.h - 1); degisti.push('küçültüldü'); }
  const gor = stilBul(f);
  if (gor && gor !== yeni.gorunum) { yeni.gorunum = gor; degisti.push(`stil: ${GORUNUMLER[gor]}`); }
  const yazi = yaziBul(f);
  if (yazi && yazi !== yeni.yazi) { yeni.yazi = yazi; degisti.push(`yazı: ${YAZILAR[yazi]}`); }
  const renk = renkBul(f);
  if (renk && /renk|yap\b|olsun|boya|\w+(?:ye|ya|e|a) (?:cevir|boya)/.test(f) && renk !== yeni.renk) { yeni.renk = renk; degisti.push('renk değişti'); }
  const bm = ham.match(/(?:başlığ[ıi]|başlık|adın[ıi]|ismini)\s*(?:[:=]\s*)?[“"']?(.+?)[”"']?\s*(?:yap|olsun|koy|olarak değiştir)?\s*$/i);
  if (bm && bm[1] && !/^(yap|olsun)$/i.test(bm[1].trim())) { yeni.baslik = bm[1].trim().slice(0, SINIR.baslik); degisti.push('başlık değişti'); serbestMetin = true; }

  const ekle = /\bekle\b|ilave|\bkoy\b/.test(f);
  const cikar = /cikar|kaldir|\bsil\b/.test(f);
  const sehirler = sehirleriBul(f);
  switch (kutu.tur) {
    case 'hava':
      if (sehirler[0]) { Object.assign(yeni.ayar, { sehir: sehirler[0].ad, ara: sehirler[0].ara, ulke: sehirler[0].ulke }); yeni.baslik = `${sehirler[0].ad} havası`; degisti.push(`şehir: ${sehirler[0].ad}`); }
      { const g = /haftalik|7 gun/.test(f) ? 7 : birimliSayi(f, 'gun'); if (g) { yeni.ayar.tahmin_gun = Math.min(7, Math.max(1, g)); degisti.push(`${yeni.ayar.tahmin_gun} günlük tahmin`); } }
      break;
    case 'saat':
      if (sehirler.length && cikar) {
        const adlar = new Set(sehirler.map((s) => s.ad));
        const kalan = yeni.ayar.sehirler.filter((s) => !adlar.has(s.ad));
        if (kalan.length && kalan.length < yeni.ayar.sehirler.length) { yeni.ayar.sehirler = kalan; degisti.push('şehir çıkarıldı'); }
      } else if (sehirler.length) {
        for (const s of sehirler) if (!yeni.ayar.sehirler.some((x) => x.ad === s.ad)) yeni.ayar.sehirler.push({ ad: s.ad, tz: s.tz });
        yeni.ayar.sehirler = yeni.ayar.sehirler.slice(0, 6);
        degisti.push('şehir eklendi');
      }
      if (yeni.ayar.sehirler.length > 1 && yeni.baslik.endsWith(' saati')) yeni.baslik = 'Dünya saatleri';
      break;
    case 'doviz': {
      const kodlar = paralariBul(ham, f).filter((k) => k !== yeni.ayar.karsi);
      if (kodlar.length && cikar) { yeni.ayar.paralar = yeni.ayar.paralar.filter((p) => !kodlar.includes(p)); if (!yeni.ayar.paralar.length) yeni.ayar.paralar = [kodlar[0]]; degisti.push('para çıkarıldı'); }
      else if (kodlar.length) { yeni.ayar.paralar = [...new Set([...yeni.ayar.paralar, ...kodlar])].slice(0, 5); degisti.push('para eklendi'); }
      const miktar = birimliSayi(f, '(?:\\$|€|£|dolar|euro|avro|sterlin|tl|lira)');
      if (miktar) { yeni.ayar.miktar = miktar; degisti.push(`miktar: ${miktar}`); }
      break;
    }
    case 'liste': {
      if (/tamamlan\w*\s*(?:olanlari\s*)?(?:sil|temizle|kaldir)|bitenleri\s*(?:sil|temizle|kaldir)/.test(f)) {
        yeni.ayar.maddeler = yeni.ayar.maddeler.filter((m) => !m.tamam); degisti.push('tamamlananlar silindi');
      } else if (ekle) {
        const sonra = SONRASI(ham) ?? kirp(ham, f, [/\b(?:listeye|liste|ekle|ilave et|koy|madde|maddesi|maddeleri|olarak)\b\w*/]);
        const yeniler = parcala(sonra).map((m) => ({ metin: ilkHarfBuyuk(m).slice(0, 90), tamam: false }));
        if (yeniler.length) { yeni.ayar.maddeler = [...yeni.ayar.maddeler, ...yeniler].slice(0, 30); degisti.push(`${yeniler.length} madde eklendi`); serbestMetin = true; }
      }
      break;
    }
    case 'su': {
      const b = birimliSayi(f, 'bardak');
      if (b) { yeni.ayar.hedef_bardak = Math.min(20, Math.max(1, b)); degisti.push(`hedef ${yeni.ayar.hedef_bardak} bardak`); }
      break;
    }
    case 'pomodoro': {
      const molaM = f.match(/mola\D*(\d{1,2})|(\d{1,2})\s*(?:dakika|dk)\w*\s*mola/);
      if (molaM) { yeni.ayar.mola_dk = +(molaM[1] ?? molaM[2]); degisti.push(`mola ${yeni.ayar.mola_dk} dk`); }
      const c = birimliSayi(f.replace(/mola\D*\d{1,2}|\d{1,2}\s*(?:dakika|dk)\w*\s*mola/, ''), '(?:dakika|dk)');
      if (c) { yeni.ayar.calisma_dk = Math.min(120, Math.max(1, c)); degisti.push(`çalışma ${yeni.ayar.calisma_dk} dk`); }
      break;
    }
    case 'geri_sayim': {
      const t = tarihBul(f, simdi);
      if (t) { yeni.ayar.tarih = t.iso; degisti.push('tarih değişti'); }
      break;
    }
    case 'hedef': {
      const h = f.match(/hedef\w*\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(?:[a-z]+\s+)?(?:yap|olsun)/);
      if (h) { yeni.ayar.hedef_deger = sayiOku(h[1] ?? h[2]); degisti.push(`hedef ${yeni.ayar.hedef_deger}`); }
      break;
    }
    case 'aliskanlik': {
      const g = birimliSayi(f, 'gun');
      if (g) { yeni.ayar.gun_sayisi = Math.min(63, Math.max(7, g)); degisti.push(`${yeni.ayar.gun_sayisi} gün`); }
      break;
    }
    case 'ders_programi': {
      if (ekle || /\d/.test(f)) {
        const dersler = dersleriBul(SONRASI(ham) ?? ham);
        if (dersler.length) { yeni.ayar.dersler = [...yeni.ayar.dersler, ...dersler].slice(0, 50); degisti.push(`${dersler.length} ders eklendi`); serbestMetin = true; }
      }
      break;
    }
    case 'grafik':
      if (/cizgi/.test(f) && yeni.ayar.grafik_turu !== 'cizgi') { yeni.ayar.grafik_turu = 'cizgi'; degisti.push('çizgi grafik'); }
      if (/cubuk|sutun/.test(f) && yeni.ayar.grafik_turu !== 'cubuk') { yeni.ayar.grafik_turu = 'cubuk'; degisti.push('çubuk grafik'); }
      break;
    case 'not':
      if (ekle && SONRASI(ham)) { yeni.ayar.metin = `${yeni.ayar.metin}\n${SONRASI(ham)}`.trim().slice(0, 1200); degisti.push('nota eklendi'); serbestMetin = true; }
      break;
    case 'soz':
      break;
    case 'karar':
      if (ekle) {
        const yeniler = parcala(SONRASI(ham) ?? kirp(ham, f, [/\b(?:ekle\w*|secenek\w*|olarak|de|da)\b/])).map(ilkHarfBuyuk).filter((x) => x.length <= 40);
        if (yeniler.length) { yeni.ayar.secenekler = [...yeni.ayar.secenekler, ...yeniler].slice(0, 12); yeni.ayar.kip = 'secim'; degisti.push(`${yeniler.length} seçenek eklendi`); serbestMetin = true; }
      }
      break;
    case 'kelime_karti':
      if (ekle || /=/.test(ham)) {
        const yeniler = (SONRASI(ham) ?? ham.replace(/\bekle\b/i, '')).split(/\s*[,;\n]\s*/).map((p) => p.split(/\s*(?:=|→|–|—|\s-\s)\s*/)).filter(([a, b]) => a && b).map(([a, b]) => ({ on: a.trim().slice(0, 80), arka: b.trim().slice(0, 160) }));
        if (yeniler.length) { yeni.ayar.kartlar = [...yeni.ayar.kartlar, ...yeniler].slice(0, 60); degisti.push(`${yeniler.length} kart eklendi`); serbestMetin = true; }
      }
      break;
    case 'harcama': {
      const bm = f.match(/butce\w*\s*[:=]?\s*(\d[\d.,]*)/);
      if (bm) { yeni.ayar.butce = sayiOku(bm[1]); degisti.push(`bütçe ${yeni.ayar.butce}`); }
      if (ekle) {
        const ciftler = ciftleriBul(ham.replace(/b[üu]t[çc]e\w*\s*[:=]?\s*\d[\d.,]*/gi, '').replace(/\bekle\b/gi, '')).veriler.map((v) => ({ ad: ilkHarfBuyuk(v.etiket), tutar: v.deger }));
        if (ciftler.length) { yeni.ayar.kalemler = [...yeni.ayar.kalemler, ...ciftler].slice(0, 60); degisti.push(`${ciftler.length} harcama eklendi`); serbestMetin = true; }
      }
      break;
    }
    case 'takvim':
      if (ekle || tarihBul(f, simdi)) {
        const t = tarihBul(f, simdi);
        const m = t && kirp(ham, f, [/(?:^|\s)\d{1,2}\s*(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)[a-z]*(?:\s+\d{4})?/, /\b(?:bugun|yarin)\w*/, /\bekle\b/, /[:\-–]/, /\b(?:not|notu|olarak|takvime)\b/]);
        if (t && m) { yeni.ayar.notlar = [...yeni.ayar.notlar, { tarih: t.iso.slice(0, 10), metin: ilkHarfBuyuk(m).slice(0, 60) }].slice(0, 60); degisti.push('takvime not eklendi'); serbestMetin = true; }
      }
      break;
    case 'zamanlayici': {
      const dk = birimliSayi(f, '(?:dakika|dk)');
      if (dk) { yeni.ayar.dakika = Math.min(600, Math.max(1, Math.round(dk))); yeni.ayar.kip = 'geri'; yeni.baslik = `${yeni.ayar.dakika} dakika`; degisti.push(`${yeni.ayar.dakika} dakika`); }
      if (/kronometre|ileri/.test(f)) { yeni.ayar.kip = 'ileri'; yeni.baslik = 'Kronometre'; degisti.push('kronometre'); }
      break;
    }
    case 'sayac': {
      const h = f.match(/hedef\w*\s*(\d+)/);
      if (h) { yeni.ayar.hedef = +h[1]; degisti.push(`hedef ${h[1]}`); }
      const a = f.match(/(\d+)\s*(?:er|ar|şer|sar|ser)?\s*(?:artsin|art)/);
      if (a) { yeni.ayar.adim = +a[1]; degisti.push(`adım ${a[1]}`); }
      break;
    }
    case 'namaz':
      if (sehirler[0]) { Object.assign(yeni.ayar, { sehir: sehirler[0].ad, ara: sehirler[0].ara, ulke: sehirler[0].ulke }); yeni.baslik = `${sehirler[0].ad} namaz vakitleri`; degisti.push(`şehir: ${sehirler[0].ad}`); }
      break;
    case 'deprem': {
      const b = f.match(/(\d(?:[.,]\d)?)\s*(?:ve )?(?:uzeri|buyuklu)/);
      if (b) { yeni.ayar.en_az = sayiOku(b[1]); degisti.push(`en az ${b[1]}`); }
      if (/dunya/.test(f)) { yeni.ayar.bolge = 'dunya'; degisti.push('tüm dünya'); }
      if (/turkiye/.test(f)) { yeni.ayar.bolge = 'turkiye'; degisti.push('Türkiye'); }
      break;
    }
  }
  // "Tasarımını değiştir", "daha şık olsun", "rengini değiştir": belirli bir stil/renk/yazı söylenmediyse
  // tasarım stüdyosu açılır; kullanıcı yüzlerce bileşim arasından canlı önizlemeyle seçer.
  if (!degisti.length && TASARIM_ISTEGI.test(f)) {
    return { durum: 'tasarim', katman: 'kural', odak: /renk|reng|boya/.test(f) ? 'renk' : /yazi|font|harf/.test(f) ? 'yazi' : 'stil' };
  }
  if (!degisti.length) return { durum: 'belirsiz', katman: 'kural', neden: 'Bu değişikliği kurallarla yapamadım.' };
  // İsteğin bir kısmı kurallarla karşılanmadıysa ("Ege için haftalık ve daha ferah yap"),
  // kısmi sonucu yedek olarak tut ve kararı yapay zekâya bırak.
  const artan = serbestMetin ? [] : anlasilmayanKelimeler(f, sehirler);
  if (artan.length) return { durum: 'kismi', katman: 'kural', tanim: yeni, degisiklikler: degisti, artan, neden: `Kurallar şu kısmı anlayamadı: ${artan.join(', ')}.` };
  return { durum: 'tamam', katman: 'kural', tanim: yeni, degisiklikler: degisti };
}

// ---------- Yönlendirme: kutuya çevrilemeyen isteğe yakın, çalışan öneriler ----------
const KONU_ONERILERI = [
  [/oyun|oyna|satranc|tavla|sudoku|bulmaca|okey/, ['Zar at', 'Yazı tura at', 'Satranç açılışları kopya kâğıdı']],
  [/muzik|sarki|spotify|playlist|calma listesi|radyo|podcast/, ['Spotify ve YouTube linklerim', 'Not al: dinlenecek şarkılar']],
  [/borsa|hisse|bitcoin|kripto|altin|bist|ethereum/, ['Dolar ve euro kaç TL', 'Bu yıl 50000 TL biriktirme hedefi', 'Harcamalar: market 450, bütçe 20000']],
  [/yemek|tarif|menu|kahvalti|aksam ne/, ['Ne yesem: pizza, makarna, döner', 'Alışveriş listesi: süt, ekmek, yumurta', 'Haftalık yemek planı']],
  [/spor|antrenman|egzersiz|kosu|fitness|gym/, ['30 günlük spor alışkanlığı', 'Şınav sayacı', '10 dakikalık zamanlayıcı']],
  [/ders|odev|sinav|universite|okul|calis/, ['Ders programı: Pazartesi 09:00 Matematik', 'Final sınavıma geri sayım: 12 Ocak 09:00', 'Kelime kartları: apple = elma, book = kitap']],
  [/haber|gundem|manset|gazete/, ['Son depremler', 'Not al: okunacak haberler']],
  [/foto|resim|video|kamera|cizim/, ['GitHub ve YouTube linklerim', 'Not al: fotoğraf fikirleri']],
  [/doga|bitki|cicek|sulama/, ['Her gün çiçek sulama alışkanlığı', 'Takvim: 15 Ocak gübreleme']],
  [/ilac|saglik|uyku|kilo|diyet/, ['Günde 8 bardak su takibi', '30 günlük uyku düzeni alışkanlığı', 'Kilo verme hedefi: 70 kg']],
  [/seyahat|tatil|gezi|ucak|otel/, ['Tatile geri sayım: 1 Temmuz', 'Londra’da hava nasıl?', 'Valiz listesi: pasaport, şarj aleti']]
];

// yzVar: yapay zekâ bağlıysa yalnızca onunla çalışan öneriler de gösterilir.
export function oneriBul(hamNiyet, { yzVar = false, simdi = new Date() } = {}) {
  const f = katla(String(hamNiyet ?? ''));
  const adaylar = [];
  for (const [re, liste] of KONU_ONERILERI) if (re.test(f)) adaylar.push(...liste);
  const { sirali } = puanla(String(hamNiyet ?? ''));
  for (const [tur] of sirali) if (ORNEKLER[tur]) adaylar.push(ORNEKLER[tur]);
  adaylar.push(ORNEKLER.not, ORNEKLER.liste, ORNEKLER.takvim);
  const sonuc = [];
  for (const a of adaylar) {
    if (sonuc.includes(a)) continue;
    if (!yzVar && coz(a, { simdi }).durum !== 'tamam') continue;
    sonuc.push(a);
    if (sonuc.length === 3) break;
  }
  return sonuc;
}

export const _test = { kirp, parcala, ciftleriBul, dersleriBul, urlleriBul, GUNLER, AY_ADLARI };
