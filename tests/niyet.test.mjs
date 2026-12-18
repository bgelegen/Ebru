// Kural katmanı: altın set ve uç durumlar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coz, duzenle, denetle } from '../js/niyet.js';
import { dogrula } from '../js/sema.js';

const altin = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
const simdi = new Date(altin.simdi);

function kismiEsit(gercek, beklenen, yol = '') {
  for (const [k, v] of Object.entries(beklenen)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) kismiEsit(gercek?.[k], v, `${yol}.${k}`);
    else assert.deepEqual(gercek?.[k], v, `${yol}.${k}`);
  }
}

for (const o of altin.ornekler) {
  test(`altın: ${o.id} — ${o.niyet.trim() || '(boş)'}`, () => {
    const r = coz(o.niyet, { simdi });
    if (o.beklenenDurum) { assert.equal(r.durum, o.beklenenDurum); return; }
    assert.equal(r.durum, 'tamam', r.neden);
    const d = dogrula(r.tanim);
    assert.ok(d.ok, `şema: ${d.hatalar}`);
    kismiEsit(d.tanim, o.beklenen);
  });
}

test('kural katmanı ağ kullanmaz ve hızlıdır (28 niyet < 50 ms)', () => {
  const t0 = performance.now();
  for (const o of altin.ornekler) coz(o.niyet, { simdi });
  assert.ok(performance.now() - t0 < 50);
});

test('400 karakteri aşan istek reddedilir', () => {
  const r = coz('a'.repeat(401));
  assert.equal(r.durum, 'red');
  assert.equal(r.kod, 'uzun');
});

test('"şu" kelimesi su takibi sanılmaz', () => {
  const r = coz('şu tarihe geri sayım: 3 Şubat', { simdi });
  assert.equal(r.tanim.tur, 'geri_sayim');
});

test('"karşı" kelimesi Kars şehri sanılmaz', () => {
  const r = coz('dolara karşı euro kuru', { simdi });
  assert.equal(r.tanim.tur, 'doviz');
});

test('cumartesi, cuma ile karışmaz', () => {
  const r = coz('cumartesi 10:00 maç hatırlat', { simdi });
  assert.equal(r.tanim.ayar.tarih, '2026-12-19T10:00:00+03:00');
});

test('HTML içeren not metin olarak saklanır (çizimde textContent kullanılır)', () => {
  const r = coz('not: <img src=x onerror=alert(1)>', { simdi });
  assert.equal(r.tanim.ayar.metin, '<img src=x onerror=alert(1)>');
});

test('javascript: bağlantısı şemadan geçemez', () => {
  const d = dogrula({ tur: 'baglantilar', ayar: { ogeler: [{ ad: 'x', url: 'javascript:alert(1)' }] } });
  assert.equal(d.ok, false);
});

test('düzenleme: hava kutusunda şehir değişir, renk korunur', () => {
  const kutu = coz("İzmir'de hava", { simdi }).tanim;
  const r = duzenle('Trabzon yap', kutu, { simdi });
  assert.equal(r.durum, 'tamam');
  assert.equal(r.tanim.ayar.sehir, 'Trabzon');
  assert.equal(r.tanim.renk, kutu.renk);
});

test('düzenleme: listeye madde eklenir, eskiler korunur', () => {
  const kutu = coz('Alışveriş listesi: süt, ekmek', { simdi }).tanim;
  kutu.ayar.maddeler[0].tamam = true;
  const r = duzenle('peynir ve zeytin ekle', kutu, { simdi });
  assert.deepEqual(r.tanim.ayar.maddeler.map((m) => m.metin), ['Süt', 'Ekmek', 'Peynir', 'Zeytin']);
  assert.equal(r.tanim.ayar.maddeler[0].tamam, true);
});

test('düzenleme: büyüt + renk birlikte', () => {
  const kutu = coz('pomodoro', { simdi }).tanim;
  const r = duzenle('büyüt ve mavi yap', kutu, { simdi });
  assert.deepEqual([r.tanim.w, r.tanim.h, r.tanim.renk], [kutu.w + 2, kutu.h + 1, 'civit']);
});

test('düzenleme: tür değişikliği yapay zekâya bırakılır', () => {
  const kutu = coz("İzmir'de hava", { simdi }).tanim;
  assert.equal(duzenle('bunu grafiğe çevir', kutu, { simdi }).durum, 'belirsiz');
});

test('denetim: boş ve boşluk dolu istek', () => {
  assert.equal(denetle('').kod, 'bos');
  assert.equal(denetle('   \n ').kod, 'bos');
});

test('düzenleme: kısmen anlaşılan istek "kismi" döner, kısmi sonuç yedek olarak gelir', () => {
  const kutu = coz("İzmir'de hava", { simdi }).tanim;
  const r = duzenle('bunu Ege için haftalık ve daha ferah yap', kutu, { simdi });
  assert.equal(r.durum, 'kismi');
  assert.deepEqual(r.artan, ['ege', 'ferah']);
  assert.equal(r.tanim.ayar.tahmin_gun, 7);
  assert.equal(duzenle('rengini yeşil yap', kutu, { simdi }).durum, 'tamam');
});
