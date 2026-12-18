// Yapay zekâ katmanı: ağ taklit edilerek zaman aşımı, HTTP hataları ve bozuk çıktı denenir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sor, maliyet } from '../js/zeka.js';
import { govdeOlustur, MODEL } from '../js/istem.js';

const yol = { tur: 'anahtar', anahtar: 'test-anahtari' };
const girdi = { niyet: 'kitap okuma serimi takip et', simdi: '2026-12-18T14:00:00+03:00', tz: 'Europe/Istanbul' };
const geminiYaniti = (obj, kullanim = { promptTokenCount: 1500, candidatesTokenCount: 120 }) => ({
  ok: true, status: 200,
  json: async () => ({ candidates: [{ content: { parts: [{ text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] }, finishReason: 'STOP' }], usageMetadata: kullanim })
});

test('geçerli yanıt doğrulanmış kutuya dönüşür, maliyet hesaplanır', async () => {
  const r = await sor(girdi, yol, { fetchImpl: async () => geminiYaniti({ anlasilmadi: false, aciklama: 'ok', tur: 'aliskanlik', baslik: 'Kitap', ayar: { ad: 'Kitap okuma' } }) });
  assert.equal(r.tanim.tur, 'aliskanlik');
  assert.equal(r.katman, 'gemini');
  assert.ok(Math.abs(r.maliyet - maliyet({ girdi: 1500, cikti: 120 })) < 1e-12);
});

test('istek gövdesi: sıcaklık 0, sabit model, JSON şeması', async () => {
  let url, govde;
  await sor(girdi, yol, { fetchImpl: async (u, o) => { url = u; govde = JSON.parse(o.body); return geminiYaniti({ anlasilmadi: false, aciklama: '', tur: 'not', ayar: {} }); } });
  assert.ok(url.includes(MODEL));
  assert.equal(govde.generationConfig.temperature, 0);
  assert.equal(govde.generationConfig.responseMimeType, 'application/json');
  assert.ok(govde.generationConfig.responseSchema.properties.tur.enum.includes('hava'));
  assert.deepEqual(govdeOlustur(girdi), govdeOlustur(girdi));
});

test('zaman aşımı: yanıt gelmezse belirlenen sürede anlamlı hata', async () => {
  const yavas = (_u, o) => new Promise((_r, red) => o.signal.addEventListener('abort', () => red(new Error('aborted'))));
  const t0 = Date.now();
  await assert.rejects(sor(girdi, yol, { fetchImpl: yavas, zamanAsimi: 150 }), (e) => e.kod === 'zaman-asimi' && /saniye/.test(e.message));
  assert.ok(Date.now() - t0 < 1000);
});

test('ağ hatası', async () => {
  await assert.rejects(sor(girdi, yol, { fetchImpl: async () => { throw new TypeError('Failed to fetch'); } }), { kod: 'ag' });
});

for (const [durum, kod] of [[429, 'kota'], [401, 'yetki'], [403, 'yetki'], [500, 'sunucu'], [503, 'sunucu']]) {
  test(`HTTP ${durum} -> ${kod}`, async () => {
    await assert.rejects(sor(girdi, yol, { fetchImpl: async () => ({ ok: false, status: durum, json: async () => ({}) }) }), { kod });
  });
}

test('JSON olmayan çıktı reddedilir', async () => {
  await assert.rejects(sor(girdi, yol, { fetchImpl: async () => geminiYaniti('<div>işte kutun</div>') }), { kod: 'bozuk-json' });
});

test('şemaya uymayan çıktı reddedilir', async () => {
  await assert.rejects(sor(girdi, yol, { fetchImpl: async () => geminiYaniti({ anlasilmadi: false, aciklama: '', tur: 'html', ayar: { kod: '<script>' } }) }), { kod: 'sema' });
});

test('model anlamadığını söylerse açıklaması iletilir', async () => {
  await assert.rejects(sor(girdi, yol, { fetchImpl: async () => geminiYaniti({ anlasilmadi: true, aciklama: 'Şiir bir kutu değil.' }) }), (e) => e.kod === 'anlasilmadi' && e.message === 'Şiir bir kutu değil.');
});

test('güvenlik filtresi engeli', async () => {
  await assert.rejects(sor(girdi, yol, { fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ promptFeedback: { blockReason: 'SAFETY' } }) }) }), { kod: 'engel' });
});

test('bağlantı yoksa anahtar-yok', async () => {
  await assert.rejects(sor(girdi, null), { kod: 'anahtar-yok' });
});

test('aracı yolu: oturum jetonu gönderilir', async () => {
  let basliklar;
  const r = await sor(girdi, { tur: 'araci', url: '/api/niyet', token: 'jwt' }, {
    fetchImpl: async (_u, o) => { basliklar = o.headers; return { ok: true, status: 200, json: async () => ({ metin: JSON.stringify({ anlasilmadi: false, aciklama: '', tur: 'su', ayar: {} }), kullanim: { girdi: 10, cikti: 5 }, model: MODEL }) }; }
  });
  assert.equal(basliklar.authorization, 'Bearer jwt');
  assert.equal(r.tanim.tur, 'su');
});
