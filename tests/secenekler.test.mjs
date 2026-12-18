// Tasarım seçenekleri: kullanıcının verisi korunur, her seçenek şemadan geçer, ek sorgu yoktur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coz } from '../js/niyet.js';
import { dogrula } from '../js/sema.js';
import { secenekUret } from '../js/secenekler.js';

const altin = JSON.parse(readFileSync(new URL('./golden.json', import.meta.url), 'utf8'));
const simdi = new Date(altin.simdi);

for (const o of altin.ornekler.filter((x) => x.beklenen)) {
  test(`seçenekler: ${o.id}`, () => {
    const t = dogrula(coz(o.niyet, { simdi }).tanim).tanim;
    const s = secenekUret(t);
    assert.equal(s.length, 3);
    assert.deepEqual(s[0].tanim, { ...t, gorunum: 'ebru' });
    assert.deepEqual(s.map((x) => x.tanim.gorunum), ['ebru', 'murekkep', 'sade']);
    for (const x of s) {
      assert.ok(dogrula(x.tanim).ok);
      assert.equal(x.tanim.tur, t.tur);
      assert.equal(x.tanim.baslik, t.baslik);
      assert.ok(x.ad && x.aciklama);
    }
    // Kullanıcının verdiği içerik alanları değişmez (görsel alanlar hariç).
    const gorsel = new Set(['tahmin_gun', 'grafik_turu', 'baslangic']);
    for (const x of s.slice(1)) for (const [a, v] of Object.entries(t.ayar)) if (!gorsel.has(a)) assert.deepEqual(x.tanim.ayar[a], v, `${o.id}.${a}`);
  });
}

test('hava: isteğin kendisiyle aynı içerik seçeneği tekrar edilmez', () => {
  const t = dogrula(coz('Trabzon için haftalık hava', { simdi }).tanim).tanim;
  const gunler = secenekUret(t).map((x) => x.tanim.ayar.tahmin_gun);
  assert.equal(new Set(gunler).size, 3);
});

test('mevcut görünüm mürekkepse ilk seçenek onu korur', () => {
  const t = { ...dogrula(coz('not: a', { simdi }).tanim).tanim, gorunum: 'murekkep' };
  assert.deepEqual(secenekUret(t).map((x) => x.tanim.gorunum), ['murekkep', 'ebru', 'sade']);
});
