// Şema doğrulayıcı: geçersiz yapay zekâ çıktısının tuvale ulaşmadığını gösterir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dogrula, kayitliKutuDogrula } from '../js/sema.js';
import { TURLER } from '../js/katalog.js';

test('bilinmeyen tür reddedilir', () => {
  const d = dogrula({ tur: 'iframe', ayar: {} });
  assert.equal(d.ok, false);
  assert.equal(d.kod, 'sema');
});

test('nesne olmayan yanıt reddedilir', () => {
  for (const x of [null, 'metin', 42, [1, 2]]) assert.equal(dogrula(x).ok, false);
});

test('anlasilmadi bayrağı ayrı kodla döner', () => {
  const d = dogrula({ anlasilmadi: true, aciklama: 'Şiir bir kutu türü değil.' });
  assert.equal(d.kod, 'anlasilmadi');
});

test('zorunlu alan eksikse reddedilir', () => {
  assert.equal(dogrula({ tur: 'geri_sayim', ayar: {} }).ok, false);
  assert.equal(dogrula({ tur: 'saat', ayar: { sehirler: [] } }).ok, false);
});

test('geçersiz saat dilimi ve tarih reddedilir', () => {
  assert.equal(dogrula({ tur: 'saat', ayar: { sehirler: [{ ad: 'X', tz: 'Mars/Olympus' }] } }).ok, false);
  assert.equal(dogrula({ tur: 'geri_sayim', ayar: { tarih: 'yarın' } }).ok, false);
  assert.equal(dogrula({ tur: 'geri_sayim', ayar: { tarih: '2400-01-01T00:00:00Z' } }).ok, false);
});

test('yanlış tipte sayı reddedilir, sınır dışı sayı kırpılır', () => {
  assert.equal(dogrula({ tur: 'su', ayar: { hedef_bardak: 'çok' } }).ok, false);
  assert.equal(dogrula({ tur: 'su', ayar: { hedef_bardak: 500 } }).tanim.ayar.hedef_bardak, 20);
});

test('tanınmayan alanlar atılır, uzun metin kırpılır', () => {
  const d = dogrula({ tur: 'not', baslik: 'x'.repeat(200), html: '<b>', ayar: { metin: 'a', onclick: 'kotu()' } });
  assert.ok(d.ok);
  assert.equal(d.tanim.baslik.length, 50);
  assert.equal(d.tanim.html, undefined);
  assert.equal(d.tanim.ayar.onclick, undefined);
});

test('yalnızca https bağlantılar; alan adı https ile tamamlanır', () => {
  assert.equal(dogrula({ tur: 'baglantilar', ayar: { ogeler: [{ ad: 'a', url: 'http://x.com' }] } }).ok, false);
  assert.equal(dogrula({ tur: 'baglantilar', ayar: { ogeler: [{ ad: 'a', url: 'https://u:p@x.com' }] } }).ok, false);
  assert.equal(dogrula({ tur: 'baglantilar', ayar: { ogeler: [{ ad: 'a', url: 'odtu.edu.tr' }] } }).tanim.ayar.ogeler[0].url, 'https://odtu.edu.tr/');
});

test('bilinmeyen renk ve boyut varsayılana döner', () => {
  const d = dogrula({ tur: 'hava', renk: 'neon', w: 99, h: 'büyük', ayar: { sehir: 'Van' } });
  assert.equal(d.tanim.renk, TURLER.hava.renk);
  assert.equal(d.tanim.w, 12);
  assert.equal(d.tanim.h, TURLER.hava.boyut[1]);
});

test('görünmez yön karakterleri temizlenir', () => {
  const d = dogrula({ tur: 'not', ayar: { metin: 'abc\u202Edef\u0000' } });
  assert.equal(d.tanim.ayar.metin, 'abcdef');
});

test('her tür varsayılan tanımla doğrulanır (katalog tutarlılığı)', () => {
  const ornek = {
    geri_sayim: { tarih: '2027-01-01T00:00:00+03:00' }, saat: { sehirler: [{ ad: 'Ankara', tz: 'Europe/Istanbul' }] },
    hava: { sehir: 'Ankara' }, doviz: { paralar: ['USD'] }, aliskanlik: { ad: 'Koşu' }, hedef: { ad: 'Kitap', hedef_deger: 10 },
    baglantilar: { ogeler: [{ ad: 'a', url: 'https://a.com' }] }, grafik: { veriler: [{ etiket: 'a', deger: 1 }, { etiket: 'b', deger: 2 }] },
    kelime_karti: { kartlar: [{ on: 'a', arka: 'b' }] }, sayac: { ad: 'Kahve' }, namaz: { sehir: 'Ankara' }, serbest: { bloklar: [{ tip: 'paragraf', metin: 'x' }] },
    olcum: { ad: 'Kilo' }, ilac: { zamanlar: [{ ad: 'Vitamin', saat: '09:00' }] }, alarm: { zamanlar: [{ ad: 'Kalk', saat: '07:30' }] },
    gun_sayaci: { tarih: '2026-10-01' }, kripto: { varliklar: ['bitcoin'] }, hava_kalitesi: { sehir: 'Ankara' }, gunes_ay: { sehir: 'Ankara' },
    vikipedi: { konu: 'Mimar Sinan' }, harita: { sehir: 'Ankara' }, video: { url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw' },
    tarif: { malzemeler: [{ ad: 'un', miktar: 1, birim: 'kg' }], adimlar: ['Karıştır'] }
  };
  for (const tur of Object.keys(TURLER)) assert.ok(dogrula({ tur, ayar: ornek[tur] ?? {} }).ok, tur);
});

test('kayıtlı kutu: bozuk kimlik ve aşırı büyük durum ayıklanır', () => {
  assert.equal(kayitliKutuDogrula({ id: '<x>', tur: 'not', ayar: {} }), null);
  const k = kayitliKutuDogrula({ id: 'k-1234', tur: 'not', ayar: {}, durum: { a: 'x'.repeat(9000) }, x: -5, y: 3 });
  assert.deepEqual(k.durum, {});
  assert.equal(k.x, 0);
});

test('harcama: ISO para kodu kısa yazıma çevrilir', () => {
  const r = dogrula({ tur: 'harcama', baslik: 'Harcamalar', ayar: { para: 'TRY', kalemler: [{ ad: 'Market', tutar: 450 }] } });
  assert.equal(r.ok, true);
  assert.equal(r.tanim.ayar.para, 'TL');
});
