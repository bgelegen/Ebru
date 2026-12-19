// 36 ek türün uçtan uca testleri: hepsi kural katmanından hatasız kurulur, etkileşimler
// doğru hesaplar, kayıtlar yenilemeden sonra da durur.
import { test, expect } from '@playwright/test';
import { disariyiSabitle } from './yardimci.mjs';
import { EK_ORNEKLER } from '../js/katalog-ek.js';

async function girisYap(sayfa, ad) {
  await sayfa.goto('/?yerel');
  await sayfa.fill('#yerel-formu input[name=ad]', ad);
  await sayfa.click('#yerel-formu button[type=submit]');
  await expect(sayfa.locator('#uygulama')).toBeVisible();
}
async function sakla(sayfa, metin) {
  await sayfa.fill('#niyet', metin);
  await sayfa.press('#niyet', 'Enter');
  await expect(sayfa.locator('#onizleme #evet')).toBeVisible();
  await sayfa.click('#evet');
  await expect(sayfa.locator('#onizleme')).toBeHidden();
}
const kutu = (sayfa, b) => sayfa.locator('#izgara .kutu', { has: sayfa.locator('h3', { hasText: b }) });

test.beforeEach(async ({ page }) => { await disariyiSabitle(page); });

test('36 ek türün her örneği kural katmanıyla hatasız kutuya dönüşür', async ({ page }) => {
  test.setTimeout(120000);
  const hatalar = [];
  page.on('pageerror', (e) => hatalar.push(e.message));
  await girisYap(page, 'Hepsi');
  const ornekler = Object.entries(EK_ORNEKLER);
  for (let i = 0; i < ornekler.length; i++) {
    const [tur, metin] = ornekler[i];
    if (i && i % 30 === 0) { // kural: en fazla 40 kutu; yarıda tuvali boşalt
      await page.evaluate(() => { localStorage.clear(); });
      await girisYap(page, `Hepsi${i}`);
    }
    await sakla(page, metin);
    await expect(page.locator(`#izgara .kutu[data-tur="${tur}"]`)).toHaveCount(1);
  }
  await expect(page.locator('#izgara .k-hata')).toHaveCount(0);
  expect(hatalar).toEqual([]);
});

test('Hesaplayıcılar doğru sonuç verir ve yazarken odak kaybolmaz', async ({ page }) => {
  await girisYap(page, 'Hesap');
  await sakla(page, '5 mil kaç km');
  const b = kutu(page, 'mil → km');
  await expect(b.locator('output')).toHaveText('8,0467 km');
  const miktar = b.getByLabel('Miktar');
  await miktar.fill('');
  await miktar.pressSequentially('10');
  await expect(miktar).toBeFocused(); // yeniden çizilmedi
  await expect(b.locator('output')).toHaveText('16,0934 km');

  await sakla(page, '100 bin TL kredi 12 ay %3 faiz');
  // Vergili aylık oran %3,9 → taksit 10.593,48 TL
  await expect(kutu(page, 'Kredi hesaplama')).toContainText('10.593,48 TL');
  await kutu(page, 'Kredi hesaplama').getByText('BSMV ve KKDF ekle').click();
  await expect(kutu(page, 'Kredi hesaplama')).toContainText('10.046,21 TL');

  await sakla(page, 'Vücut kitle indeksi hesapla: 1.75 boy 72 kilo');
  await expect(kutu(page, 'Vücut kitle indeksi')).toContainText('23,5');
  await expect(kutu(page, 'Vücut kitle indeksi')).toContainText('Normal');

  await sakla(page, 'Not ortalaması: Matematik 6 BA, Fizik 5 BB, Kimya 4 CC');
  // (6×3,5 + 5×3 + 4×2) / 15 = 2,93
  await expect(kutu(page, 'Not ortalaması').locator('.k-buyuk-sonuc')).toHaveText('2,93');
  await kutu(page, 'Not ortalaması').getByLabel('Kimya notu').selectOption('AA');
  await expect(kutu(page, 'Not ortalaması').locator('.k-buyuk-sonuc')).toHaveText('3,47');

  await page.waitForTimeout(700);
  await page.reload();
  await expect(kutu(page, 'mil → km').locator('output')).toHaveText('16,0934 km');
  await expect(kutu(page, 'Not ortalaması').locator('.k-buyuk-sonuc')).toHaveText('3,47');
});

test('Takip türleri: pano kartı taşınır, ilaç işaretlenir, ölçüm eklenir; yenileyince kalır', async ({ page }) => {
  await girisYap(page, 'Takip');
  await sakla(page, 'Görev panosu: rapor yaz, slayt hazırla');
  const p = kutu(page, 'Görev panosu');
  await p.getByRole('button', { name: 'Rapor yaz: Sürüyor sütununa taşı' }).click();
  await expect(p.locator('.s-suruyor li')).toHaveCount(1);
  await sakla(page, 'İlaç takibi: vitamin 09:00, demir 21:00');
  await kutu(page, 'İlaç takibi').getByLabel(/Vitamin/).check();
  await sakla(page, 'Kilo takibi, hedef 70 kg');
  const o = kutu(page, 'Kilo takibi');
  await o.getByLabel('Yeni ölçüm').fill('74,5');
  await o.getByLabel('Yeni ölçüm').press('Enter');
  await expect(o.locator('.k-buyuk-sonuc')).toHaveText('74,5');
  await expect(o).toContainText('4,5 kg kaldı');
  await page.waitForTimeout(700);
  await page.reload();
  await expect(kutu(page, 'Görev panosu').locator('.s-suruyor li')).toContainText('Rapor yaz');
  await expect(kutu(page, 'İlaç takibi').getByLabel(/Vitamin/)).toBeChecked();
  await expect(kutu(page, 'Kilo takibi').locator('.k-buyuk-sonuc')).toHaveText('74,5');
});

test('Canlı veri türleri: kripto, altın, vikipedi, tatil, hava kalitesi, video ve harita', async ({ page }) => {
  await girisYap(page, 'Canli');
  await sakla(page, 'Bitcoin ve Ethereum fiyatı');
  await expect(kutu(page, 'Kripto paralar')).toContainText('3.012.450 ₺');
  await sakla(page, 'Gram altın kaç TL');
  await expect(kutu(page, 'Altın')).toContainText('3.739,13 ₺'); // 116.300 / 31,1035
  await sakla(page, 'Mimar Sinan kimdir');
  await expect(kutu(page, 'Mimar Sinan')).toContainText('Selimiye');
  await expect(kutu(page, 'Mimar Sinan').getByRole('link', { name: 'Vikipedi’de oku' })).toHaveAttribute('href', 'https://tr.wikipedia.org/wiki/Mimar_Sinan');
  await sakla(page, 'Resmî tatiller');
  await expect(kutu(page, 'Resmî tatiller')).toContainText('Ramazan Bayramı');
  await expect(kutu(page, 'Resmî tatiller')).toContainText('(3 gün)');
  await sakla(page, 'İstanbul hava kalitesi');
  await expect(kutu(page, 'İstanbul hava kalitesi')).toContainText('Orta');
  await sakla(page, 'Video ekle: https://youtu.be/jNQXAC9IVRw');
  await expect(kutu(page, 'Video').locator('iframe')).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/jNQXAC9IVRw?rel=0');
  await sakla(page, 'Kapadokya haritası');
  await expect(kutu(page, 'Kapadokya haritası').locator('iframe')).toHaveAttribute('src', /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?bbox=/);
});

test('Oyunlar: XOX yenilmez, hafıza ve sayı tahmini oynanır', async ({ page }) => {
  await girisYap(page, 'Oyun');
  await sakla(page, 'XOX oynayalım');
  const x = kutu(page, 'XOX');
  for (let tur = 0; tur < 5; tur++) {
    const bos = x.locator('.k-xox button:not([disabled])');
    if (!(await bos.count())) break;
    await bos.first().click();
  }
  await expect(x.locator('.k-ozet')).not.toHaveText('Kazandın!'); // minimax yenilmez
  await expect(x.locator('.k-kaynak')).toContainText('Sen 0');

  await sakla(page, 'Sayı tahmin oyunu');
  const s = kutu(page, 'Sayı tahmini');
  let alt = 1, ust = 100;
  for (let i = 0; i < 8; i++) {
    const t = Math.floor((alt + ust) / 2);
    await s.getByLabel('Tahminin').fill(String(t));
    await s.getByLabel('Tahminin').press('Enter');
    const g = await s.locator('.k-tahmin-geri').textContent();
    if (g.startsWith('Bildin')) break;
    if (g.includes('büyük')) alt = t + 1; else ust = t - 1;
  }
  await expect(s.locator('.k-tahmin-geri')).toContainText('Bildin!'); // ikili arama en fazla 7 tahminde bulur

  await sakla(page, 'Hafıza oyunu');
  const h = kutu(page, 'Hafıza oyunu');
  await h.locator('.k-hafiza button').nth(0).click();
  await h.locator('.k-hafiza button').nth(1).click();
  await expect(h.locator('.k-ozet')).toContainText('1 hamle');
});

test('Tarif porsiyona göre ölçeklenir; ruh hâli kaydedilir', async ({ page }) => {
  await girisYap(page, 'Mutfak');
  await sakla(page, 'Mercimek çorbası tarifi');
  const t = kutu(page, 'Mercimek çorbası');
  await expect(t.locator('.k-malzeme li').first()).toContainText('1 su bardağı');
  for (let i = 0; i < 4; i++) await t.getByRole('button', { name: 'Bir kişi artır' }).click();
  await expect(t.locator('.k-malzeme li').first()).toContainText('2 su bardağı');
  await sakla(page, 'Ruh hâli takibi');
  await kutu(page, 'Ruh hâli').getByRole('radio', { name: 'İyi' }).click();
  await expect(kutu(page, 'Ruh hâli')).toContainText('Bugün: İyi');
  await page.waitForTimeout(700);
  await page.reload();
  await expect(kutu(page, 'Ruh hâli')).toContainText('Bugün: İyi');
  await expect(kutu(page, 'Mercimek çorbası')).toContainText('8 kişilik');
});

test('Tuval 40 kutuda dolar: 41. istek açık bir uyarıyla durur, hiçbir kutu kaybolmaz', async ({ page }) => {
  test.setTimeout(90000);
  await girisYap(page, 'Dolu');
  await page.evaluate(() => {
    const id = Object.keys(localStorage).find((k) => k.startsWith('ebru:tuval:'));
    const kutular = Array.from({ length: 40 }, (_, i) => ({ id: `k-dolu${i}`, tur: 'not', baslik: `Not ${i}`, renk: 'civit', gorunum: 'ebru', x: (i % 4) * 3, y: Math.floor(i / 4) * 3, w: 3, h: 3, ayar: { metin: '' }, durum: {}, kaynak: 'kural', olusturma: 1, guncelleme: 1 }));
    localStorage.setItem(id ?? 'ebru:tuval:yerel-dolu', JSON.stringify({ surum: 1, kutular }));
  });
  await page.reload();
  await expect(page.locator('#izgara .kutu')).toHaveCount(40);
  await page.fill('#niyet', 'Hesap makinesi');
  await page.press('#niyet', 'Enter');
  await expect(page.locator('#istek-durum')).toContainText('Tuval dolu');
  await expect(page.locator('#onizleme')).toBeHidden();
  await expect(page.locator('#izgara .kutu')).toHaveCount(40);
});

test('Tür ipucu: kural türü tanıyıp dolduramazsa daraltılmış şema gider; bozuk çıktıda tam şemayla bir kez yeniden sorulur', async ({ page }) => {
  const semalar = [];
  await disariyiSabitle(page, {
    gemini: (govde) => {
      const s = govde.generationConfig.responseSchema;
      semalar.push(s.properties.tur.enum.length);
      if (s.properties.tur.enum.length === 1) return '{"tur":"tarif","ayar":{"porsiyon":4.0000000000000000000000'; // kesik, bitmeyen sayı
      return { anlasilmadi: false, aciklama: 'Tarif', tur: 'tarif', baslik: 'Lahmacun', renk: 'mercan', w: 4, h: 5, ayar: { porsiyon: 4, malzemeler: [{ ad: 'un', miktar: 500, birim: 'g' }], adimlar: ['Hamuru yoğur.', 'Harcı yay, pişir.'] } };
    }
  });
  await page.addInitScript(() => localStorage.setItem('ebru:gemini-anahtar', 'test-anahtari'));
  await girisYap(page, 'Ipucu');
  await page.fill('#niyet', 'Lahmacun tarifi');
  await page.press('#niyet', 'Enter');
  await expect(page.locator('#onizleme .kutu[data-tur="tarif"]').first()).toContainText('500 g');
  expect(semalar[0]).toBe(1);              // önce yalnızca tarif alanları
  expect(semalar[1]).toBeGreaterThan(50);  // sonra tam şema
});
