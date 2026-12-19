// Yapay zekâ katmanını altın set üzerinde ölçer: doğruluk, belirlenimcilik, gecikme, token ve maliyet.
// Kullanım: GEMINI_API_KEY=... node scripts/llm-eval.mjs   (anahtar yalnızca ortam değişkeninden okunur)
// Birinci geçişte kural katmanı devre dışıdır: her niyet doğrudan Gemini'ye gider ki model tek başına ölçülsün.
// İkinci geçişte kutu örnekleri tür ipucuyla (daraltılmış şema) gönderilir.
import { readFileSync, writeFileSync } from 'node:fs';
import { sor, maliyet } from '../js/zeka.js';
import { MODEL, FIYAT } from '../js/istem.js';

const anahtar = process.env.GEMINI_API_KEY;
if (!anahtar) { console.error('GEMINI_API_KEY ortam değişkeni gerekli.'); process.exit(1); }
const model = process.env.GEMINI_MODEL || MODEL;
const altin = JSON.parse(readFileSync(new URL('../tests/golden.json', import.meta.url), 'utf8'));
const yol = { tur: 'anahtar', anahtar, model };

function kismi(g, b, yol = '') {
  const hatalar = [];
  for (const [k, v] of Object.entries(b)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) hatalar.push(...kismi(g?.[k] ?? {}, v, `${yol}.${k}`));
    else if (JSON.stringify(g?.[k]) !== JSON.stringify(v)) hatalar.push(`${yol}.${k}: beklenen ${JSON.stringify(v)}, gelen ${JSON.stringify(g?.[k])}`);
  }
  return hatalar;
}
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const sonuclar = [];
for (const o of altin.ornekler) {
  if (!o.niyet.trim() || o.beklenenDurum === 'red') continue; // denetim katmanı bunları zaten modele göndermez
  const satir = { id: o.id, niyet: o.niyet };
  const turlar = [];
  for (let tekrar = 0; tekrar < 2; tekrar++) {
    try {
      const r = await sor({ niyet: o.niyet, simdi: altin.simdi, tz: 'Europe/Istanbul' }, yol, { zamanAsimi: 15000 });
      turlar.push({ tanim: r.tanim, sure: r.sure, kullanim: r.kullanim });
    } catch (e) {
      turlar.push({ hata: e.kod ?? 'hata', mesaj: e.message, oneriler: e.oneriler });
    }
    await bekle(4200); // ücretsiz katman dakika sınırına takılmamak için
  }
  const [a, b] = turlar;
  satir.sure = a.sure ?? null;
  satir.kullanim = a.kullanim ?? null;
  satir.belirlenimci = JSON.stringify(a.tanim ?? a.hata) === JSON.stringify(b.tanim ?? b.hata);
  if (o.beklenenDurum === 'belirsiz') {
    // Kural katmanının çözemediği istek: model ya reddetmeli ya da belirtilen türü (ör. serbest) üretmeli.
    const bek = o.llmBeklenen ?? { anlasilmadi: true };
    if (bek.anlasilmadi) {
      satir.sonuc = a.hata === 'anlasilmadi' ? 'dogru' : 'kural-disi';
      satir.not = a.hata === 'anlasilmadi' ? `${a.mesaj}${a.oneriler?.length ? ` · öneriler: ${a.oneriler.join(' / ')}` : ''}` : `model kutu üretti: ${a.tanim?.tur ?? a.hata}`;
    } else {
      satir.tur = a.tanim?.tur;
      satir.sonuc = a.tanim?.tur === bek.tur ? 'dogru' : 'kural-disi';
      satir.not = a.tanim ? `${a.tanim.tur}: ${a.tanim.baslik}${a.tanim.tur === 'serbest' ? ` (${a.tanim.ayar.bloklar.length} blok)` : ''}` : `${a.hata}: ${a.mesaj}`;
    }
  } else if (a.hata) {
    satir.sonuc = 'hata'; satir.not = `${a.hata}: ${a.mesaj}`;
  } else {
    const fark = kismi(a.tanim, o.beklenen);
    satir.tur = a.tanim.tur;
    satir.sonuc = a.tanim.tur !== o.beklenen.tur ? 'yanlis-tur' : fark.length ? 'kismi' : 'dogru';
    if (fark.length) satir.not = fark.slice(0, 3).join(' | ');
  }
  // İkinci geçiş: kural katmanının tanıdığı tür ipucuyla (daraltılmış şema). Uygulamada kural katmanı
  // türü bulup alanları dolduramadığında yapay zekâ bu yolla çağrılır.
  if (o.beklenen) {
    await bekle(4200);
    try {
      const r = await sor({ niyet: o.niyet, simdi: altin.simdi, tz: 'Europe/Istanbul', tur: o.beklenen.tur }, yol, { zamanAsimi: 15000 });
      const fark = kismi(r.tanim, o.beklenen);
      satir.ipuclu = { sonuc: r.tanim.tur !== o.beklenen.tur ? 'yanlis-tur' : fark.length ? 'kismi' : 'dogru', kullanim: r.kullanim, sure: r.sure, ...(fark.length ? { not: fark.slice(0, 3).join(' | ') } : {}) };
    } catch (e) {
      satir.ipuclu = { sonuc: 'hata', not: `${e.kod ?? 'hata'}: ${e.message}` };
    }
  }
  sonuclar.push(satir);
  console.log(`${satir.sonuc.padEnd(10)} ${satir.belirlenimci ? 'aynı ' : 'FARKLI'} ${String(satir.sure ?? '-').padStart(5)} ms  ${o.id}${satir.not ? `  — ${satir.not}` : ''}`);
}

const n = sonuclar.length;
const say = (s) => sonuclar.filter((x) => x.sonuc === s).length;
const turDogru = sonuclar.filter((x) => x.sonuc === 'dogru' || x.sonuc === 'kismi').length;
const kutuSonuclari = sonuclar.filter((x) => !altin.ornekler.find((o) => o.id === x.id)?.beklenenDurum);
const sureler = sonuclar.map((x) => x.sure).filter(Number.isFinite).sort((a, b) => a - b);
const kullanimlar = sonuclar.map((x) => x.kullanim).filter(Boolean);
const ort = (d) => d.reduce((a, b) => a + b, 0) / Math.max(1, d.length);
const ozet = {
  tarih: new Date().toISOString(), model, fiyat: FIYAT, ornek: n,
  kutuOrnegi: kutuSonuclari.length, kutuTamDogru: kutuSonuclari.filter((x) => x.sonuc === 'dogru').length, kutuTurDogru: kutuSonuclari.filter((x) => ['dogru', 'kismi'].includes(x.sonuc)).length,
  belirsizOrnegi: n - kutuSonuclari.length, belirsizDogru: sonuclar.filter((x) => altin.ornekler.find((o) => o.id === x.id)?.beklenenDurum && x.sonuc === 'dogru').length,
  tamDogru: say('dogru'), turDogru, kismi: say('kismi'), yanlisTur: say('yanlis-tur'), hata: say('hata'), kuralDisi: say('kural-disi'),
  belirlenimci: sonuclar.filter((x) => x.belirlenimci).length,
  gecikmeMs: { medyan: sureler[Math.floor(sureler.length / 2)] ?? null, p90: sureler[Math.floor(sureler.length * 0.9)] ?? null },
  ortalamaToken: { girdi: Math.round(ort(kullanimlar.map((k) => k.girdi))), cikti: Math.round(ort(kullanimlar.map((k) => k.cikti))) },
};
ozet.sorguBasinaMaliyetUSD = maliyet({ girdi: ozet.ortalamaToken.girdi, cikti: ozet.ortalamaToken.cikti });
const ipuclu = sonuclar.map((x) => x.ipuclu).filter(Boolean);
const ipucluKullanim = ipuclu.map((x) => x.kullanim).filter(Boolean);
const ipucluSure = ipuclu.map((x) => x.sure).filter(Number.isFinite).sort((a, b) => a - b);
ozet.ipuclu = {
  ornek: ipuclu.length, tamDogru: ipuclu.filter((x) => x.sonuc === 'dogru').length, kismi: ipuclu.filter((x) => x.sonuc === 'kismi').length,
  hata: ipuclu.filter((x) => x.sonuc === 'hata').length, gecikmeMedyanMs: ipucluSure[Math.floor(ipucluSure.length / 2)] ?? null,
  ortalamaToken: { girdi: Math.round(ort(ipucluKullanim.map((k) => k.girdi))), cikti: Math.round(ort(ipucluKullanim.map((k) => k.cikti))) }
};
ozet.ipuclu.sorguBasinaMaliyetUSD = maliyet(ozet.ipuclu.ortalamaToken);
writeFileSync(new URL('../tests/llm-sonuc.json', import.meta.url), JSON.stringify({ ozet, sonuclar }, null, 2));
console.log('\n', ozet);
