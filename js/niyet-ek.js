// Ek türler için kural katmanı: Türkçe isteği tanıma (puan) ve alanları doldurma.
// niyet.js bu kuralları kendi tablosuna ekler ve doldurmayı ekDoldur'a devreder.
import { OLCULER } from './katalog-ek.js';
import { TARIFLER, PLAKALAR } from './yerel-veri.js';
import { katla, sayiOku, birimliSayi, tumSayilar, AYLAR, ilkHarfBuyuk, gunAnahtari } from './metin.js';

export const EK_KURALLAR = {
  birim_cevirici: [[/birim cevir|olcu cevir|birim donustur/, 13], [/(?:su|cay) bardag\w* kac|kasig\w* kac|kac (?:su |cay )?bardak/, 6], [/fahrenheit|santigrat|celsius|kelvin|\binc\b|\binch|\bfeet\b|\bayak\b|\byarda|\blibre|\bpound|\bgalon|\bons\b(?! altin)|knot|hektar|donum|dekar|\bmil\b|\d[\d.,]*\s?[a-z/° ]{1,24}\bkac (?:km|metre|cm|mm|kg|gram|gr|litre|ml|mil|gb|mb|tb|saniye|dakika|saat|gun|derece)\b/, 10]],
  vki: [[/vucut kitle|\bvki\b|\bbmi\b|ideal kilo|kilom normal mi/, 13]],
  kredi: [[/\bkredi|taksit|konut kredisi|ihtiyac kredisi|tasit kredisi/, 12], [/faiz/, 5]],
  yuzde: [[/\byuzde|indirim|\bkdv\b|zam orani|artis orani|% ?\d|\d ?%|yuzdesi|yuzde kac/, 9]],
  hesap_bolme: [[/hesab\w*.{0,24}\bbol|hesap bol|kisiye bol|kisi basi|bahsis|adisyon|hesabi paylas/, 13]],
  not_ortalamasi: [[/not ortalama|\bgano\b|\bagno\b|ortalama hesap|harf not|ortalamam/, 14]],
  yas: [[/yasimi hesapla|yas hesap|kac yasindayim|yasim kac|kac gun yasadim|kac yasinda/, 13]],
  sifre: [[/sifre uret|sifre olustur|parola|guclu sifre|guvenli sifre|password|rastgele sifre/, 13]],
  kelime_sayaci: [[/kelime say|karakter say|harf say|kac kelime/, 14]],
  plaka: [[/plaka/, 13]],
  ruh_hali: [[/ruh hal|\bmood\b|duygu durum|nasil hissed|duygu takib/, 13]],
  olcum: [[/kilo takib|kilomu takip|kilo gunlug|tansiyon|seker olc|kan sekeri|\bolcum|nabiz|bel cevresi|vucut olcu/, 11]],
  ilac: [[/\bilac|\bhap\b|haplar|vitamin|takviye|antibiyotik|serum/, 11]],
  abonelik: [[/abonelik|uyelik|netflix|spotify|disney|youtube premium|amazon prime|aylik odeme/, 11]],
  dogum_gunleri: [[/dogum gunleri|dogum gunu listesi|dogum gunlerini|dogum gunu takvim/, 12]],
  gun_sayaci: [[/gun sayac|kac gun ol|birakali|bastan beri|\w+(?:ali|eli|dan beri) kac gun|kac gundur|gecen gun say|evlilik yil|gun oldu/, 12]],
  pano: [[/\bpano|kanban|trello|is takibi|gorev takip|gorev panosu|proje takip/, 12]],
  kripto: [[/bitcoin|\bbtc\b|ethereum|\beth\b|kripto|\bcoin|dogecoin|solana|\bxrp\b|ripple|cardano|binance/, 12]],
  altin: [[/\baltin\b(?! ?reng)|gram altin|ceyrek altin|yarim altin|tam altin|\bons\b fiyat/, 11]],
  hava_kalitesi: [[/hava kalite|kirlilik|pm ?2|pm ?10|\baqi\b|hava kirli|temiz hava/, 13]],
  gunes_ay: [[/gun dogum|gun batim|gunes\w* (?:ne zaman|kacta|saat kacta)|gunes dog|gunes bat|kacta bat|kacta dog|ay evre|dolunay|ay ne zaman|hilal|gun uzunlu/, 12]],
  vikipedi: [[/vikipedi|wikipedia|kimdir|nedir\b|hakkinda bilgi|ansiklopedi/, 10]],
  tatil: [[/resmi tatil|bayram ne zaman|tatiller|bayramlar|tatil gunleri|ne zaman bayram|uzun hafta sonu|kurban bayram|ramazan bayram/, 12]],
  harita: [[/harita|nerede\b|konum goster|yol tarifi/, 11]],
  video: [[/\bvideo|youtube\.com\/watch|youtu\.be\/|youtube videosu|klip/, 10]],
  xox: [[/\bxox\b|tic.?tac|tik ?tak ?to|x ?o ?x/, 14]],
  hafiza: [[/hafiza oyun|eslestirme|kart eslest|memory|esini bul/, 14]],
  sayi_tahmin: [[/sayi tahmin|tahmin oyun|aklimdan sayi|aklindan sayi|sayi bul/, 14]],
  gunun_kelimesi: [[/gunun kelime|ingilizce kelime|kelime ogren|yeni kelime|kelime of the day/, 11]],
  bilgi: [[/gunun bilgi|ilginc bilgi|biliyor muydun|bilgi ver|ilginc bir sey/, 12]],
  tarif: [[/tarif|nasil yapilir|yemek yapim|malzemeler/, 11], [new RegExp(Object.keys(TARIFLER).map(katla).join('|')), 3]],
  nefes: [[/nefes|meditasyon|rahatla|sakinles|stres at|derin nefes/, 11]],
  metronom: [[/metronom|\bbpm\b|tempo tut/, 13]],
  ses_ortami: [[/gurultu|yagmur sesi|dalga sesi|doga sesi|odak sesi|uyku sesi|ruzgar sesi|ortam sesi|white noise/, 13]],
  alarm: [[/\balarm|uyandir|beni kaldir|beni uyandir|hatirlatici/, 12]],
  cizim: [[/cizim|karalama tahta|resim ciz|\bciz\b|boyama|eskiz/, 12]]
};

// Birim eş anlamlıları (katlanmış) -> katalogdaki birim.
const BIRIM_ADLARI = [
  [/kilometre|\bkm\b/, 'km'], [/santimetre|santim|\bcm\b/, 'cm'], [/milimetre|\bmm\b/, 'mm'], [/\bmetre\b|\bm\b/, 'm'],
  [/\bmil\b/, 'mil'], [/\binc\b|\binch\w*/, 'inc'], [/\bayak\b|\bfeet\b|\bfoot\b|\bft\b/, 'ayak'], [/yarda/, 'yarda'],
  [/kilogram|\bkg\b|\bkilo\b/, 'kg'], [/\bgram\b|\bgr\b|\bg\b/, 'g'], [/miligram|\bmg\b/, 'mg'], [/\bton\b/, 'ton'], [/\bons\b/, 'ons'], [/libre|pound|\blb\b/, 'libre'],
  [/mililitre|\bml\b/, 'ml'], [/\blitre\b|\blt\b|\bl\b/, 'l'], [/su bardag/, 'su bardağı'], [/cay bardag/, 'çay bardağı'], [/yemek kasig/, 'yemek kaşığı'], [/cay kasig/, 'çay kaşığı'], [/galon/, 'galon'], [/metrekup|\bm3\b/, 'm3'],
  [/kilometrekare|\bkm2\b/, 'km2'], [/metrekare|\bm2\b/, 'm2'], [/dekar/, 'dekar'], [/donum/, 'dönüm'], [/hektar/, 'hektar'],
  [/km ?\/ ?sa|km\/h|kilometre hiz/, 'km/sa'], [/m ?\/ ?sn|m\/s\b/, 'm/sn'], [/mil ?\/ ?sa|mph/, 'mil/sa'], [/knot|deniz mili/, 'knot'],
  [/terabayt|\btb\b/, 'TB'], [/gigabayt|\bgb\b/, 'GB'], [/megabayt|\bmb\b/, 'MB'], [/kilobayt|\bkb\b/, 'KB'], [/\bbayt\b|\bbyte\b/, 'B'],
  [/saniye/, 'saniye'], [/dakika/, 'dakika'], [/\bsaat\b/, 'saat'], [/\bgun\b/, 'gün'], [/hafta/, 'hafta'], [/\byil\b/, 'yıl'],
  [/fahrenheit|°f/, '°F'], [/kelvin/, 'K'], [/santigrat|celsius|°c|\bderece\b/, '°C']
];
function birimleriBul(f) {
  const bulunan = [];
  for (const [re, b] of BIRIM_ADLARI) {
    const g = new RegExp(re.source, 'g'); let m;
    while ((m = g.exec(f))) bulunan.push({ b, konum: m.index });
  }
  bulunan.sort((x, y) => x.konum - y.konum);
  return bulunan.filter((x, i) => !bulunan.slice(0, i).some((y) => y.b === x.b)).map((x) => x.b);
}
const olcuBul = (b) => Object.keys(OLCULER).find((o) => b in OLCULER[o]);

// "14.05.2004", "14 mayıs 2004", "4 mart" (yıl yoksa geçmiş/gelecek kuralı çağırana kalır).
function gecmisTarih(f, { yilsizGecmis = true, simdi = new Date() } = {}) {
  let m = f.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
  if (m) return gunAnahtari(new Date(+m[3], +m[2] - 1, +m[1]));
  m = f.match(new RegExp(`\\b(\\d{1,2}) (${AYLAR.join('|')})\\w*(?: (\\d{4}))?`));
  if (!m) return null;
  const ay = AYLAR.indexOf(m[2]);
  let yil = m[3] ? +m[3] : simdi.getFullYear();
  if (!m[3] && yilsizGecmis && new Date(yil, ay, +m[1]) > simdi) yil -= 1;
  return gunAnahtari(new Date(yil, ay, +m[1]));
}

// "vitamin 09:00, demir 21:00" ya da "kalk 7:30" -> [{ ad, saat }]
function saatliMaddeler(ham, parcala, varsayilanAd) {
  const out = [];
  const govde = ham.includes(':') && /:\D/.test(ham) ? ham.slice(ham.search(/:(?!\d)/) + 1) : ham;
  for (const p of parcala(govde)) {
    const m = p.match(/(\d{1,2})[:.](\d{2})/);
    let saat = m ? `${String(Math.min(23, +m[1])).padStart(2, '0')}:${m[2]}` : null;
    const fp = katla(p);
    if (!saat) saat = /sabah/.test(fp) ? '09:00' : /ogle/.test(fp) ? '13:00' : /aksam/.test(fp) ? '20:00' : /gece|yatarken/.test(fp) ? '22:30' : null;
    if (!saat) continue;
    const ad = p.replace(/(?:saat\s*)?\d{1,2}[:.]\d{2}(?:['’]\S*)?/, '').replace(/\b(beni|uyandır\w*|uyandir\w*|kaldır|kaldir)\b/gi, '').replace(/\b(sabah|öğle|ogle|akşam|aksam|gece|yatarken|alarm\w*|kur|ilaç\w*|ilac\w*|takib\w*|saat\w*|de|da|te|ta)\b/gi, '').replace(/\s+/g, ' ').trim();
    out.push({ ad: ilkHarfBuyuk(ad || varsayilanAd).slice(0, 40), saat });
  }
  return out;
}

const KRIPTO_ADLARI = [[/bitcoin|\bbtc\b/, 'bitcoin'], [/ethereum|\beth\b/, 'ethereum'], [/tether|usdt/, 'tether'], [/\bbnb\b|binance coin/, 'binancecoin'], [/solana|\bsol\b/, 'solana'],
  [/ripple|\bxrp\b/, 'ripple'], [/cardano|\bada\b/, 'cardano'], [/dogecoin|\bdoge\b/, 'dogecoin'], [/avalanche|avax/, 'avalanche-2'], [/\btron\b|\btrx\b/, 'tron']];

// t: doldurulacak tanım (tur, baslik, renk, w, h, ayar hazır). Dönüş: null (desteklenmiyor),
// { belirsiz } ya da true (t dolduruldu).
export function ekDoldur(tur, ham, ctx, simdi, t, not, { kirp, SONRASI, parcala, urlleriBul, ciftleriBul }) {
  const { f, sehirler } = ctx;
  const sayilar = tumSayilar(f).map((x) => x.deger);
  const yerAl = (varsayilan = true) => {
    const s = sehirler[0];
    if (s) return { sehir: s.ad, ara: s.ara, ulke: s.ulke };
    if (!varsayilan) return null;
    not.push('Şehir belirtmedin; Ankara’yı koydum.');
    return { sehir: 'Ankara', ara: 'Ankara', ulke: 'TR' };
  };
  switch (tur) {
    case 'birim_cevirici': {
      const b = birimleriBul(f);
      const kip = olcuBul(b[0]) ?? 'uzunluk';
      const ayniOlcu = b.filter((x) => olcuBul(x) === kip);
      const birimler = Object.keys(OLCULER[kip]);
      t.ayar = { kip, miktar: sayilar[0] ?? 1, birim: ayniOlcu[0] ?? birimler[0], hedef_birim: ayniOlcu[1] ?? birimler.find((x) => x !== (ayniOlcu[0] ?? birimler[0])) };
      t.baslik = ayniOlcu.length >= 2 ? `${ayniOlcu[0]} → ${ayniOlcu[1]}` : 'Birim çevirici';
      return true;
    }
    case 'vki': {
      let boy = birimliSayi(f, 'cm|santim|boy') ?? sayilar.find((n) => n >= 1.2 && n <= 2.3) ?? sayilar.find((n) => n >= 120 && n <= 230);
      if (boy && boy < 3) boy *= 100;
      const kilo = birimliSayi(f, 'kg|kilo') ?? sayilar.find((n) => n >= 30 && n <= 250 && n !== boy);
      t.ayar = { boy: boy ?? 170, kilo: kilo ?? 70 };
      if (!boy || !kilo) not.push('Boy ve kiloyu kutunun içinden girebilirsin.');
      return true;
    }
    case 'kredi': {
      const binli = f.match(/(\d+(?:[.,]\d+)?)\s*(bin|milyon)/);
      const miktar = binli ? sayiOku(binli[1]) * (binli[2] === 'bin' ? 1e3 : 1e6) : sayilar.find((n) => n >= 1000);
      const faiz = f.match(/%\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*%|(\d+(?:[.,]\d+)?)\s*faiz/);
      const vade = birimliSayi(f, 'ay\\b|aylik|ay vade') ?? (birimliSayi(f, 'yil') ? birimliSayi(f, 'yil') * 12 : null);
      t.ayar = { miktar: miktar ?? 100000, faiz: faiz ? sayiOku(faiz[1] ?? faiz[2] ?? faiz[3]) : 3, vade: vade ?? 12, vergi: !/vergisiz|ticari|bsmv yok/.test(f) };
      if (/konut/.test(f)) { t.baslik = 'Konut kredisi'; t.ayar.vergi = false; } else if (/tasit|araba|arac/.test(f)) t.baslik = 'Taşıt kredisi';
      return true;
    }
    case 'yuzde': {
      const oranM = f.match(/%\s*(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s*%|yuzde\s*(\d+(?:[.,]\d+)?)/);
      const oran = oranM ? sayiOku(oranM[1] ?? oranM[2] ?? oranM[3]) : null;
      const digerleri = sayilar.filter((n) => n !== oran);
      const kip = /kdv/.test(f) ? 'kdv' : /indirim|ucuz/.test(f) ? 'indirim' : /artis|azalis|zam|degisim|den .* ye|dan .* ya/.test(f) ? 'artis' : /yuzde kac/.test(f) ? 'oran' : 'indirim';
      if (kip === 'oran' || kip === 'artis') t.ayar = { kip, miktar: digerleri[0] ?? sayilar[0] ?? 50, oran: digerleri[1] ?? sayilar[1] ?? 200 };
      else t.ayar = { kip, miktar: digerleri[0] ?? 1000, oran: oran ?? (kip === 'kdv' ? 20 : 10) };
      t.baslik = { indirim: 'İndirim hesabı', kdv: 'KDV hesabı', oran: 'Yüzde kaçı', artis: 'Değişim oranı' }[kip];
      return true;
    }
    case 'hesap_bolme': {
      const kisi = birimliSayi(f, 'kisi');
      const bahsis = f.match(/%\s*(\d+)|(\d+)\s*%\s*bahsis|bahsis\D{0,8}(\d+)/);
      const tutar = sayilar.filter((n) => n !== kisi && n !== Number(bahsis?.[1] ?? bahsis?.[2] ?? bahsis?.[3])).sort((a, b) => b - a)[0];
      t.ayar = { miktar: tutar ?? 1000, kisi: kisi ?? 2, oran: bahsis ? sayiOku(bahsis[1] ?? bahsis[2] ?? bahsis[3]) : 0 };
      return true;
    }
    case 'not_ortalamasi': {
      const dersler = [];
      for (const p of parcala(SONRASI(ham) ?? '')) {
        const m = p.match(/^(.+?)\s+(\d+(?:[.,]\d)?)\s*(?:kredi|akts)?\s*([A-Fa-f]{2})?$/);
        if (m) dersler.push({ ad: m[1].slice(0, 40), kredi: sayiOku(m[2]), ...(m[3] && /^(AA|BA|BB|CB|CC|DC|DD|FD|FF)$/i.test(m[3]) ? { harf: m[3].toUpperCase() } : {}) });
      }
      t.ayar = { ders_notlari: dersler };
      return true;
    }
    case 'yas': {
      const tarih = gecmisTarih(f, { simdi });
      t.ayar = { tarih: tarih ?? undefined, etiket: '' };
      if (!tarih) not.push('Doğum tarihini kutunun içinden seçebilirsin.');
      return true;
    }
    case 'sifre':
      t.ayar = { uzunluk: Math.min(64, Math.max(6, birimliSayi(f, 'karakter|hane|haneli|harf') ?? 16)) };
      return true;
    case 'kelime_sayaci':
      t.ayar = { metin: '', hedef: birimliSayi(f, 'kelime') ?? 0 };
      return true;
    case 'plaka': {
      const kod = sayilar.find((n) => Number.isInteger(n) && n >= 1 && n <= 81);
      const il = PLAKALAR.find((p) => new RegExp(`\\b${katla(p)}`).test(f));
      t.ayar = { metin: kod ? String(kod) : il ?? '' };
      return true;
    }
    case 'ruh_hali': case 'gunun_kelimesi': case 'bilgi': case 'cizim':
      t.ayar = {};
      return true;
    case 'olcum': {
      const TURLER = [[/tansiyon/, 'Tansiyon', 'mmHg'], [/seker/, 'Kan şekeri', 'mg/dL'], [/nabiz/, 'Nabız', 'bpm'], [/bel/, 'Bel çevresi', 'cm'], [/adim/, 'Adım', 'adım'], [/kilo|agirlik/, 'Kilo', 'kg']];
      const [, ad, birim] = TURLER.find(([re]) => re.test(f)) ?? [null, 'Kilo', 'kg'];
      const hedef = f.match(/hedef\w*\D{0,6}(\d+(?:[.,]\d+)?)/);
      t.ayar = { ad, birim, ...(hedef ? { hedef_deger: sayiOku(hedef[1]) } : {}) };
      t.baslik = `${ad} takibi`;
      return true;
    }
    case 'ilac': case 'alarm': {
      const z = saatliMaddeler(ham, parcala, tur === 'ilac' ? 'İlaç' : 'Alarm');
      if (!z.length) return { belirsiz: tur === 'ilac' ? 'İlaçların saatini yazmadın (ör. “vitamin 09:00”).' : 'Alarmın saatini yazmadın (ör. “kalk 07:30”).' };
      t.ayar = { zamanlar: z.slice(0, tur === 'ilac' ? 12 : 10) };
      return true;
    }
    case 'abonelik': {
      const { veriler } = ciftleriBul(SONRASI(ham) ?? ham);
      t.ayar = { para: /dolar|\$/.test(f) ? '$' : 'TL', kalemler: veriler.filter((v) => !/^(aylik|abonelik\w*)$/i.test(katla(v.etiket))).map((v) => ({ ad: v.etiket, tutar: v.deger })) };
      return true;
    }
    case 'dogum_gunleri': {
      const notlar = [];
      for (const p of parcala(SONRASI(ham) ?? '')) {
        const fp = katla(p);
        const tarih = gecmisTarih(fp, { yilsizGecmis: false, simdi });
        if (!tarih) continue;
        const yilVar = /\d{4}/.test(fp);
        const ad = p.replace(/\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{1,2}\s+\S+(\s+\d{4})?/, '').trim();
        notlar.push({ tarih: yilVar ? tarih : `1900${tarih.slice(4)}`, metin: ilkHarfBuyuk(ad || 'İsimsiz').slice(0, 40) });
      }
      t.ayar = { notlar };
      return true;
    }
    case 'gun_sayaci': {
      const tarih = gecmisTarih(f, { simdi });
      if (!tarih) return { belirsiz: 'Hangi tarihten beri sayayım? (ör. “sigarayı bırakalı: 1 ekim”)' };
      const etiket = kirp(ham, f, [/kac gun\w*( ol\w*)?|gun sayac\w*|\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{1,2} (?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\w*( \d{4})?|beri|\bsay\w*/]);
      t.ayar = { tarih, etiket: etiket.slice(0, 60) };
      t.baslik = etiket ? ilkHarfBuyuk(etiket).slice(0, 40) : 'Gün sayacı';
      return true;
    }
    case 'pano':
      t.ayar = { maddeler: parcala(SONRASI(ham) ?? '').map((m) => ({ metin: ilkHarfBuyuk(m).slice(0, 80), asama: 'yapilacak' })).slice(0, 40) };
      return true;
    case 'kripto': {
      const v = KRIPTO_ADLARI.filter(([re]) => re.test(f)).map(([, id]) => id);
      t.ayar = { varliklar: v.length ? v : ['bitcoin', 'ethereum'], karsi: /dolar|usd|\$/.test(f) ? 'USD' : 'TRY' };
      if (v.length === 1) t.baslik = ilkHarfBuyuk(v[0]);
      return true;
    }
    case 'altin': {
      const g = birimliSayi(f, 'gram|gr|g\\b');
      t.ayar = { miktar: g && /altin\w* (var|elimde)|elimdeki|gramim/.test(f) ? g : 0 };
      return true;
    }
    case 'hava_kalitesi': case 'gunes_ay': {
      const y = yerAl();
      t.ayar = y;
      t.baslik = tur === 'gunes_ay' ? `${y.sehir} güneş ve ay` : `${y.sehir} hava kalitesi`;
      return true;
    }
    case 'harita': {
      let y = yerAl(false);
      if (!y) {
        const yer = kirp(ham, f, [/harita\w*|nerede\w*|konum\w*|goster\w*|\bnedir\b/]);
        if (!yer) return { belirsiz: 'Hangi yerin haritası?' };
        y = { sehir: ilkHarfBuyuk(yer).slice(0, 60), ara: yer.slice(0, 60) };
      }
      t.ayar = { ...y, yakinlik: /ulke|turkiye/.test(f) ? 5 : y.ulke === 'TR' && !y.ara?.includes(' ') ? 11 : 12 };
      t.baslik = `${y.sehir} haritası`;
      return true;
    }
    case 'vikipedi': {
      const konu = kirp(ham, f, [/vikipedi\w*|wikipedia|kimdir|nedir|hakkinda bilgi\w*|ansiklopedi\w*|\bara\w*|\bbilgi\w*|\bver\b|\bgoster\w*/]).replace(/[’'](?:[ıiuü]n|n[ıiuü]n|y[ıiuü])?$/i, '');
      if (!konu) return { belirsiz: 'Vikipedi’de neyi arayayım?' };
      t.ayar = { konu: konu.slice(0, 80) };
      t.baslik = ilkHarfBuyuk(konu).slice(0, 40);
      return true;
    }
    case 'tatil':
      t.ayar = { ulke: 'TR', adet: Math.min(15, Math.max(3, birimliSayi(f, 'tatil|tane') ?? 6)) };
      return true;
    case 'video': {
      const u = urlleriBul(ham).find((x) => /youtube\.com|youtu\.be/i.test(x.url));
      if (!u) return { belirsiz: 'Bir YouTube adresi yapıştır (ör. https://youtu.be/…).' };
      t.ayar = { url: u.url };
      return true;
    }
    case 'xox':
      t.ayar = { kip: /kolay|basit|cocuk/.test(f) ? 'kolay' : 'zor' };
      return true;
    case 'hafiza':
      t.ayar = { adet: Math.min(10, Math.max(4, birimliSayi(f, 'cift|es') ?? 8)) };
      return true;
    case 'sayi_tahmin':
      t.ayar = { hedef: Math.min(10000, Math.max(10, sayilar.filter((n) => n >= 10).at(-1) ?? 100)) };
      return true;
    case 'tarif': {
      const anahtar = Object.keys(TARIFLER).find((a) => f.includes(katla(a)));
      if (!anahtar) return { belirsiz: 'Bu tarifi bilmiyorum; yapay zekâ bağlıysa o hazırlar.' };
      const r = TARIFLER[anahtar];
      t.baslik = r.ad;
      t.ayar = { porsiyon: r.porsiyon, malzemeler: r.malzemeler.map(([ad, miktar, birim]) => ({ ad, miktar, birim })), adimlar: r.adimlar };
      return true;
    }
    case 'nefes':
      t.ayar = { kip: /4.?7.?8/.test(f) ? 'dort_yedi_sekiz' : /kutu|box|4.?4.?4/.test(f) ? 'kutu' : /derin|uyku|basit/.test(f) ? 'derin' : 'kutu' };
      return true;
    case 'metronom':
      t.ayar = { tempo: Math.min(240, Math.max(30, birimliSayi(f, 'bpm|tempo') ?? sayilar.find((n) => n >= 30 && n <= 240) ?? 90)) };
      return true;
    case 'ses_ortami': {
      const kip = /beyaz/.test(f) ? 'beyaz' : /pembe/.test(f) ? 'pembe' : /kahverengi|brown/.test(f) ? 'kahverengi' : /dalga|deniz|okyanus/.test(f) ? 'dalga' : 'yagmur';
      t.ayar = { kip };
      t.baslik = { beyaz: 'Beyaz gürültü', pembe: 'Pembe gürültü', kahverengi: 'Kahverengi gürültü', yagmur: 'Yağmur sesi', dalga: 'Dalga sesi' }[kip];
      return true;
    }
    default:
      return null;
  }
}
