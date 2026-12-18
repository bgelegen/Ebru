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
    const s = secenekUret(t, o.niyet);
    assert.equal(s.length, 3);
    assert.deepEqual(s[0].tanim, { ...t, gorunum: 'ebru', yazi: 'klasik' });
    const stiller = s.map((x) => x.tanim.gorunum);
    assert.equal(stiller[0], 'ebru');
    assert.equal(new Set(stiller).size, 3, 'üç seçenek üç farklı stilde');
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

test('mevcut görünüm mürekkepse ilk seçenek onu korur, diğer ikisi farklı stillerdir', () => {
  const t = { ...dogrula(coz('not: a', { simdi }).tanim).tanim, gorunum: 'murekkep' };
  const g = secenekUret(t, 'not: a').map((x) => x.tanim.gorunum);
  assert.equal(g[0], 'murekkep');
  assert.equal(new Set(g).size, 3);
});

test('aynı istek her seferinde aynı tasarım seçeneklerini getirir; farklı istekler çeşitlenir', () => {
  const t = dogrula(coz('Günde 8 bardak su takibi', { simdi }).tanim).tanim;
  const a = JSON.stringify(secenekUret(t, 'Günde 8 bardak su takibi'));
  assert.equal(a, JSON.stringify(secenekUret(t, 'Günde 8 bardak su takibi')));
  const stiller = new Set(['su', 'kahve', 'kitap', 'spor', 'ders', 'iş', 'film'].flatMap((x) => secenekUret(t, x).slice(1).map((s) => s.tanim.gorunum)));
  assert.ok(stiller.size >= 5, `yalnızca ${stiller.size} farklı stil`);
});

test('kullanıcı rengi söylediyse seçenekler rengi korur', () => {
  const t = dogrula(coz('kırmızı bir not', { simdi }).tanim).tanim;
  for (const s of secenekUret(t, 'kırmızı bir not', { renkSabit: true })) assert.equal(s.tanim.renk, 'kokboya');
});
