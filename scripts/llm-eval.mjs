// Yapay zekâ katmanını altın set üzerinde ölçer: doğruluk, belirlenimcilik, gecikme, token ve maliyet.
// Kullanım: GEMINI_API_KEY=... node scripts/llm-eval.mjs   (anahtar yalnızca ortam değişkeninden okunur)
// Kural katmanı devre dışıdır: her niyet doğrudan Gemini'ye gider ki model tek başına ölçülsün.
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
      turlar.push({ hata: e.kod ?? 'hata', mesaj: e.message });
    }
    await bekle(4500); // ücretsiz katman dakika sınırına takılmamak için
  }
  const [a, b] = turlar;
  satir.sure = a.sure ?? null;
  satir.kullanim = a.kullanim ?? null;
  satir.belirlenimci = JSON.stringify(a.tanim ?? a.hata) === JSON.stringify(b.tanim ?? b.hata);
  if (o.beklenenDurum === 'belirsiz') {
    satir.sonuc = a.hata === 'anlasilmadi' ? 'dogru' : 'kural-disi';
    satir.not = a.hata === 'anlasilmadi' ? a.mesaj : `model kutu üretti: ${a.tanim?.tur ?? a.hata}`;
  } else if (a.hata) {
    satir.sonuc = 'hata'; satir.not = `${a.hata}: ${a.mesaj}`;
  } else {
    const fark = kismi(a.tanim, o.beklenen);
    satir.tur = a.tanim.tur;
    satir.sonuc = a.tanim.tur !== o.beklenen.tur ? 'yanlis-tur' : fark.length ? 'kismi' : 'dogru';
    if (fark.length) satir.not = fark.slice(0, 3).join(' | ');
  }
  sonuclar.push(satir);
  console.log(`${satir.sonuc.padEnd(10)} ${satir.belirlenimci ? 'aynı ' : 'FARKLI'} ${String(satir.sure ?? '-').padStart(5)} ms  ${o.id}${satir.not ? `  — ${satir.not}` : ''}`);
}

const n = sonuclar.length;
const say = (s) => sonuclar.filter((x) => x.sonuc === s).length;
const turDogru = sonuclar.filter((x) => x.sonuc === 'dogru' || x.sonuc === 'kismi').length;
const sureler = sonuclar.map((x) => x.sure).filter(Number.isFinite).sort((a, b) => a - b);
const kullanimlar = sonuclar.map((x) => x.kullanim).filter(Boolean);
const ort = (d) => d.reduce((a, b) => a + b, 0) / Math.max(1, d.length);
const ozet = {
  tarih: new Date().toISOString(), model, fiyat: FIYAT, ornek: n,
  tamDogru: say('dogru'), turDogru, kismi: say('kismi'), yanlisTur: say('yanlis-tur'), hata: say('hata'), kuralDisi: say('kural-disi'),
  belirlenimci: sonuclar.filter((x) => x.belirlenimci).length,
  gecikmeMs: { medyan: sureler[Math.floor(sureler.length / 2)] ?? null, p90: sureler[Math.floor(sureler.length * 0.9)] ?? null },
  ortalamaToken: { girdi: Math.round(ort(kullanimlar.map((k) => k.girdi))), cikti: Math.round(ort(kullanimlar.map((k) => k.cikti))) },
};
ozet.sorguBasinaMaliyetUSD = maliyet({ girdi: ozet.ortalamaToken.girdi, cikti: ozet.ortalamaToken.cikti });
writeFileSync(new URL('../tests/llm-sonuc.json', import.meta.url), JSON.stringify({ ozet, sonuclar }, null, 2));
console.log('\n', ozet);
