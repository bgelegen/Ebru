// README için ekran görüntüleri (docs/). Hava ve kur değerleri e2e/yardimci.mjs içindeki sabit
// test verisidir; canlı sitede gerçek Open-Meteo ve Avrupa Merkez Bankası verisi görünür.
// Kullanım: python3 -m http.server 8080 & node scripts/ekran-goruntuleri.mjs
import { chromium } from '@playwright/test';
import { disariyiSabitle } from '../e2e/yardimci.mjs';

const KOK = process.env.KOK ?? 'http://localhost:8080';
const AN = new Date('2026-12-18T14:00:00+03:00');
const ISTEKLER = ["İzmir'de hava nasıl?", 'Final sınavıma geri sayım: 12 Ocak 09:00', 'Alışveriş listesi: süt, ekmek, yumurta ve peynir',
  'Tokyo ve New York saatleri', 'Dolar ve euro kaç TL', 'Haftalık çalışma grafiği: Pazartesi 3, Salı 5, Çarşamba 2, Perşembe 4, Cuma 6',
  '30 günlük kitap okuma alışkanlığı', 'günün atasözü', '50/10 pomodoro'];

async function oturum(tarayici, { tema = 'light', boyut = { width: 1440, height: 900 }, mobil = false } = {}) {
  const c = await tarayici.newContext({ viewport: boyut, deviceScaleFactor: 2, isMobile: mobil, hasTouch: mobil, timezoneId: 'Europe/Istanbul', locale: 'tr-TR', colorScheme: tema, reducedMotion: 'reduce' });
  const p = await c.newPage();
  await disariyiSabitle(p, { an: AN });
  await p.clock.install({ time: AN });
  await p.addInitScript(() => { let s = 11; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); });
  return p;
}

async function gir(p, ad = 'Batuhan') {
  await p.goto(`${KOK}/?yerel`);
  await p.evaluate(() => document.fonts.ready);
  await p.fill('#yerel-formu input[name=ad]', ad);
  await p.click('#yerel-formu button[type=submit]');
  await p.waitForSelector('#bos-tuval:not([hidden])');
}

// Bazı kutularda ikinci ya da üçüncü tasarım seçeneği seçilir (gerçek kullanımdaki gibi karışık görünümler).
const SECIM = { 'Tokyo ve New York saatleri': 1, 'günün atasözü': 1, '50/10 pomodoro': 2, 'Final sınavıma geri sayım: 12 Ocak 09:00': 1 };

async function doldur(p, istekler, { isaretle = false } = {}) {
  for (const [i, n] of istekler.entries()) {
    await p.fill('#niyet', n);
    await p.press('#niyet', 'Enter');
    await p.waitForSelector('#evet');
    if (SECIM[n]) await p.locator('.onizleme-kart.secenek').nth(SECIM[n]).click();
    await p.click('#evet');
    if (isaretle && i === 3) {
      // Gerçek kullanımdaki gibi: listeden iki madde işaretlenir, alışkanlık günleri dolar.
      await p.getByRole('checkbox', { name: 'Süt' }).check();
      await p.getByRole('checkbox', { name: 'Ekmek' }).check();
    }
  }
  const gunler = p.locator('.k-zincir-gun');
  if (isaretle && await gunler.count()) for (const i of [12, 13, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28]) await p.locator('.k-zincir-gun').nth(i).click();
  await p.locator('.bildirim').evaluateAll((l) => l.forEach((x) => x.remove()));
  await p.mouse.move(1, 1);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.clock.runFor(1000); // kayıt göstergesi "Kaydedildi"ye dönsün
  await p.waitForTimeout(300);
}

const t = await chromium.launch();

let p = await oturum(t);
await p.goto(`${KOK}/?yerel`);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: 'docs/giris.png' });
await gir(p);
await p.screenshot({ path: 'docs/bos-tuval.png' });
await p.fill('#niyet', "İzmir'de hava nasıl?");
await p.press('#niyet', 'Enter');
await p.waitForSelector('#evet');
await p.waitForTimeout(300);
await p.screenshot({ path: 'docs/onizleme.png' });
await p.click('#evet');
await doldur(p, ISTEKLER.slice(1), { isaretle: true });
await p.screenshot({ path: 'docs/dolu-tuval.png' });
const hava = p.locator('.kutu', { hasText: 'İzmir havası' });
await hava.hover();
await hava.locator('[data-eylem=gelistir]').click();
await p.fill('#niyet', 'Trabzon yap ve büyüt');
await p.press('#niyet', 'Enter');
await p.waitForSelector('#evet');
await p.waitForTimeout(300);
await p.screenshot({ path: 'docs/gelistir.png' });
await p.context().close();

// Yeni hazır türler ve yönlendirme paneli
p = await oturum(t);
await gir(p, 'Türler');
await doldur(p, ['Takvim: 15 Ocak sınav, 20 Aralık doğum günü', 'Hesap makinesi', 'Harcamalar: market 450, kira 9000, kahve 85, bütçe 12000',
  'Ankara namaz vakitleri', 'Son depremler', 'Kelime kartları: apple = elma, book = kitap', 'pizza mı makarna mı döner mi', 'Kaç kahve içtiğimi say']);
for (const tus of ['7', '×', '6']) await p.locator('.k-hesap-tus', { hasText: tus }).first().click();
await p.locator('.k-hesap-tus.esit').click();
await p.getByRole('button', { name: 'Benim yerime seç' }).click();
await p.clock.runFor(2000);
await p.getByRole('button', { name: 'Bir tane daha' }).click();
await p.clock.runFor(1000);
await p.mouse.move(1, 1);
await p.screenshot({ path: 'docs/yeni-turler.png' });
await p.fill('#niyet', 'satranç oynamak istiyorum');
await p.press('#niyet', 'Enter');
await p.locator('.katalog summary').click();
await p.waitForTimeout(300);
await p.screenshot({ path: 'docs/yonlendirme.png' });
await p.context().close();

// Ek türlerden bir seçki ve tasarım stüdyosu
p = await oturum(t);
await gir(p, 'Seçki');
await doldur(p, ['Görev panosu: rapor yaz, slayt hazırla, e-posta at', 'Bitcoin ve Ethereum fiyatı', 'Not ortalaması: Matematik 6 BA, Fizik 5 BB, Kimya 4 CC',
  '100 bin TL kredi 12 ay %3 faiz', 'İzmir güneş ne zaman batıyor', 'XOX oynayalım', 'Ruh hâli takibi', 'Gram altın kaç TL', 'Mercimek çorbası tarifi']);
await p.getByRole('button', { name: 'Rapor yaz: Sürüyor sütununa taşı' }).click();
await p.getByRole('button', { name: 'E-posta at: Sürüyor sütununa taşı' }).click();
await p.getByRole('button', { name: 'E-posta at: Bitti sütununa taşı' }).click();
await p.getByRole('radio', { name: 'İyi' }).click();
for (const i of [4, 0]) await p.locator('.k-xox button:not([disabled])').nth(i).click();
await p.clock.runFor(1500);
await p.mouse.move(1, 1);
await p.screenshot({ path: 'docs/cok-tur.png' });
const kr = p.locator('.kutu', { hasText: 'Kredi hesaplama' });
await kr.hover();
await kr.locator('[data-eylem=tasarim]').click();
await p.getByRole('button', { name: 'Okul defteri' }).click();
await p.locator('.studyo-renk [title="Lavanta"]').click();
await p.waitForTimeout(300);
await p.screenshot({ path: 'docs/tasarim-studyosu.png' });
await p.context().close();

p = await oturum(t, { tema: 'dark' });
await gir(p, 'Gece');
await doldur(p, ISTEKLER);
await p.screenshot({ path: 'docs/koyu-tema.png' });
await p.context().close();

p = await oturum(t, { boyut: { width: 390, height: 844 }, mobil: true });
await gir(p, 'Mobil');
await doldur(p, ISTEKLER.slice(0, 3));
await p.evaluate(() => window.scrollTo(0, 0));
await p.screenshot({ path: 'docs/mobil.png' });
await p.context().close();

await t.close();
console.log('docs/ güncellendi');
