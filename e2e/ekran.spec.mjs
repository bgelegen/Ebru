// Ekran görüntüsü testleri: boş tuval ve dolu tuval birebir piksel karşılaştırmasıyla korunur.
import { test, expect } from '@playwright/test';
import { disariyiSabitle } from './yardimci.mjs';

const AN = new Date('2026-12-18T14:00:00+03:00');

test.beforeEach(async ({ page }) => {
  await disariyiSabitle(page);
  await page.clock.install({ time: AN });
  await page.clock.pauseAt(AN);
  await page.addInitScript(() => { Math.random = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })(); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function gir(page) {
  await page.goto('/?yerel');
  await page.fill('#yerel-formu input[name=ad]', 'Batuhan');
  await page.click('#yerel-formu button[type=submit]');
  await expect(page.locator('#bos-tuval')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('boş tuval', async ({ page }) => {
  await gir(page);
  await expect(page).toHaveScreenshot('bos-tuval.png');
});

test('dolu tuval (6 kutu)', async ({ page }) => {
  await gir(page);
  for (const n of ["İzmir'de hava nasıl?", 'Final sınavıma geri sayım: 12 Ocak 09:00', 'Alışveriş listesi: süt, ekmek, yumurta ve peynir',
    'Tokyo ve New York saatleri', 'Dolar ve euro kaç TL', 'Haftalık çalışma grafiği: Pazartesi 3, Salı 5, Çarşamba 2, Perşembe 4, Cuma 6']) {
    await page.fill('#niyet', n);
    await page.press('#niyet', 'Enter');
    await page.click('#evet');
  }
  await page.mouse.move(0, 0);
  await expect(page.locator('.k-egilim-cizgi')).toHaveCount(2);
  await expect(page).toHaveScreenshot('dolu-tuval.png');
});
