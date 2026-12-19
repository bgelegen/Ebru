// Sürükleme: kutu yeniden çizildikten sonra da (sabitleme, içerik değişikliği, görünüm) tutup taşınabilmeli.
import { test, expect } from '@playwright/test';
import { disariyiSabitle } from './yardimci.mjs';

async function girisYap(sayfa, ad) {
  await sayfa.goto('/?yerel');
  await sayfa.fill('#yerel-formu input[name=ad]', ad);
  await sayfa.click('#yerel-formu button[type=submit]');
  await expect(sayfa.locator('#uygulama')).toBeVisible();
}
async function sakla(sayfa, metin) {
  await sayfa.fill('#niyet', metin);
  await sayfa.press('#niyet', 'Enter');
  await expect(sayfa.locator('#onizleme')).toBeVisible();
  await sayfa.click('#evet');
  await expect(sayfa.locator('#onizleme')).toBeHidden();
}
const konum = (sayfa, b) => sayfa.evaluate((b) => { const k = window.ebru.durum().find((x) => x.baslik === b); return k && `${k.x},${k.y}`; }, b);
const kutu = (sayfa, b) => sayfa.locator('#izgara .kutu', { has: sayfa.locator('h3', { hasText: b }) });

async function surukle(sayfa, baslik, dx, dy) {
  const once = await konum(sayfa, baslik);
  const bas = await kutu(sayfa, baslik).locator('.kutu-bas h3').boundingBox();
  await sayfa.mouse.move(bas.x + 10, bas.y + 8);
  await sayfa.mouse.down();
  await sayfa.mouse.move(bas.x + 10 + dx, bas.y + 8 + dy, { steps: 12 });
  await sayfa.mouse.up();
  return once;
}

test.beforeEach(async ({ page }) => { await disariyiSabitle(page); });

test('Sabitle → sabitlemeyi kaldır → yine sürüklenir', async ({ page }) => {
  await girisYap(page, 'Raptiye');
  await sakla(page, 'Günde 8 bardak su takibi');
  const su = kutu(page, 'Su takibi');
  await expect(su).not.toHaveClass(/yeni/);
  await su.hover();
  await su.locator('[data-eylem=sabitle]').click();
  await expect(su).toHaveClass(/sabit/);
  const sabitken = await surukle(page, 'Su takibi', 400, 200);
  await page.waitForTimeout(400);
  expect(await konum(page, 'Su takibi')).toBe(sabitken);

  await su.hover();
  await su.locator('[data-eylem=sabitle]').click();
  await expect(su).not.toHaveClass(/sabit/);
  const once = await surukle(page, 'Su takibi', 400, 200);
  await expect.poll(() => konum(page, 'Su takibi')).not.toBe(once);
});

test('İçeriği değişen kutu (bardak eklendi) sürüklenebilir kalır', async ({ page }) => {
  await girisYap(page, 'İçerik');
  await sakla(page, 'Günde 8 bardak su takibi');
  const su = kutu(page, 'Su takibi');
  await expect(su).not.toHaveClass(/yeni/);
  await su.locator('button', { hasText: /bardak|Bir|\+/ }).first().click();
  const once = await surukle(page, 'Su takibi', 420, 160);
  await expect.poll(() => konum(page, 'Su takibi')).not.toBe(once);
});

test('Sabitlenmiş kutu yenilemeden sonra sabitlemesi kaldırılınca sürüklenir', async ({ page }) => {
  await girisYap(page, 'Yenile');
  await sakla(page, 'Günde 8 bardak su takibi');
  const su = kutu(page, 'Su takibi');
  await expect(su).not.toHaveClass(/yeni/);
  await su.hover();
  await su.locator('[data-eylem=sabitle]').click();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(kutu(page, 'Su takibi')).toHaveClass(/sabit/);
  await kutu(page, 'Su takibi').hover();
  await kutu(page, 'Su takibi').locator('[data-eylem=sabitle]').click();
  const once = await surukle(page, 'Su takibi', 400, 200);
  await expect.poll(() => konum(page, 'Su takibi')).not.toBe(once);
});

test('Arka plan teknesinde CSS süzgeci yok ve kendi katmanında (sürükleme kasmasın)', async ({ page }) => {
  await girisYap(page, 'Katman');
  const s = await page.evaluate(() => { const t = getComputedStyle(document.querySelector('#tekne')); return { filter: t.filter, willChange: t.willChange }; });
  expect(s.filter).toBe('none');
  expect(s.willChange).toContain('transform');
});
