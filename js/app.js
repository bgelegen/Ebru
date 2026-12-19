// Ebru — uygulama akışı: giriş, tuval, istek -> önizleme -> "Saklayayım mı?" -> kalıcılık.
import * as kimlik from './kimlik.js';
import { depoOlustur } from './depo.js';
import { coz, duzenle, oneriBul, renkBul } from './niyet.js';
import { dogrula } from './sema.js';
import { sor, ZekaHatasi, hataMesaji } from './zeka.js';
import { MODEL } from './istem.js';
import { TURLER, RENKLER, ORNEKLER, GRUPLAR, GORUNUMLER, GORUNUM_TARIFLERI, YAZILAR } from './katalog.js';
import { HAZIR_TEMALAR, TASARIM_SAYISI, karistir, temaAdi } from './tasarim.js';
import { katla } from './metin.js';
import { kutuIcerigi, el, ekle, yenile } from './kutular.js';
import { ikon } from './ikonlar.js';
import { Tekne, tohumlu, ozet, kenarEbrusu, logoEbrusu, damlaEbrusu } from './desen.js';
import { sesBaslat } from './ses.js';
import { secenekUret } from './secenekler.js';

const YAP = window.EBRU_YAPILANDIRMA ?? {};
const $ = (s) => document.querySelector(s);
const azHareket = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Tema ve renkler ----------
const PIGMENT = {
  acik: { civit: '#2f4a8a', lahor: '#1d6d76', toprak: '#3f7347', zerdecal: '#b9800f', kokboya: '#a8342b', gul: '#a95767', lavanta: '#5b4a9e', zeytin: '#5f6420', kahve: '#6e4b2f', is: '#2e3640', mercan: '#b04a22', gok: '#256aa3', su: '#dfe7e5', kagit: '#fcfdfb' },
  koyu: { civit: '#8ea6e6', lahor: '#5fb7bf', toprak: '#84b98a', zerdecal: '#e2b04a', kokboya: '#e57a6e', gul: '#e19aa8', lavanta: '#b8a9ee', zeytin: '#c6ca72', kahve: '#d5a77d', is: '#c9d1d9', mercan: '#f2a07c', gok: '#8cc4f0', su: '#0f1d21', kagit: '#172a2f' }
};
const tema = () => (document.documentElement.dataset.tema === 'koyu' ? 'koyu' : 'acik');
const pigment = (ad) => PIGMENT[tema()][ad];

function temaUygula(t) {
  document.documentElement.dataset.tema = t;
  const d = $('#tema-dugme');
  d.replaceChildren(ikon(t === 'koyu' ? 'gunes' : 'ay'));
  d.setAttribute('aria-label', t === 'koyu' ? 'Açık temaya geç' : 'Koyu temaya geç');
  try { localStorage.setItem('ebru:tema', t); } catch { /* yok */ }
  kutularinKenariniYenile();
  arkaPlaniCiz();
  markaCiz();
}

// Logo ve boş tuvaldeki damla, ebru benzetimiyle çizilir. Tohum kişinin kimliğidir: her tuvalin
// "ebru" yazısı kendi desenini taşır. Temaya göre boyalar yeniden seçilir.
function markaCiz() {
  const tohum = S.kullanici?.uid ?? 'ebru';
  const url = logoEbrusu(tohum, ['civit', 'kokboya', 'zerdecal', 'lahor', 'gul'].map(pigment), pigment('civit'));
  for (const m of document.querySelectorAll('.imza')) { m.style.backgroundImage = `url(${url})`; m.classList.add('ebrulu'); }
  const d = $('#bos-damla');
  if (d) {
    // Zemin, suyun rengine karışan soluk boyalar; lale canlı boyalarla açar.
    const solgun = ['civit', 'lahor', 'gul', 'toprak'].map((r) => `color-mix(in srgb, ${pigment(r)} 22%, ${pigment('su')})`);
    const zemin = solgun.map((c) => { const k = document.createElement('canvas').getContext('2d'); k.fillStyle = pigment('su'); k.fillStyle = c; return k.fillStyle; });
    d.style.backgroundImage = `url(${damlaEbrusu(tohum, zemin, ['civit', 'kagit', 'kokboya', 'zerdecal', 'kagit', 'lahor'].map(pigment), pigment('su'))})`;
  }
}

// ---------- Durum ----------
const S = {
  kullanici: null,
  depo: null,
  kutular: [],
  grid: null,
  cizilen: new Map(),   // id -> { el, temizle }
  duzenlenen: null,     // kutu id
  oneri: null,          // { tanim, iz, onceki? }
  mesgul: false,
  iptal: null,
  silinen: null
};

// ---------- Bildirimler ----------
function bildir(metin, { eylem = null, sure = 4000 } = {}) {
  const kutu = $('#bildirimler');
  const b = el('div', { sinif: 'bildirim' }, el('span', { metin }));
  if (eylem) b.append(el('button', { type: 'button', sinif: 'baglanti-dugme', metin: eylem.ad, onclick: () => { eylem.yap(); b.remove(); } }));
  kutu.append(b);
  setTimeout(() => b.classList.add('gidiyor'), sure - 300);
  setTimeout(() => b.remove(), sure);
}

function kayitDurumu(d, mesaj) {
  const p = $('#kayit-durumu');
  p.dataset.durum = d;
  p.textContent = { kaydediliyor: 'Kaydediliyor…', kaydedildi: 'Kaydedildi', cihazda: 'Bu cihazda kaydedildi', hata: mesaj ?? 'Kaydedilemedi' }[d] ?? '';
}

// ---------- Giriş ekranı ve tekne canlandırması ----------
let girisAnim = null;
function girisTeknesi() {
  const tuval = $('#giris-tekne');
  const ctx = tuval.getContext('2d');
  const oran = Math.min(2, devicePixelRatio || 1);
  let G, Y, t;
  const rnd = tohumlu(Date.now() & 0xffff);
  const renkler = ['civit', 'zerdecal', 'kokboya', 'lahor', 'toprak', 'gul'];
  const boyutla = () => {
    G = tuval.clientWidth; Y = tuval.clientHeight;
    tuval.width = G * oran; tuval.height = Y * oran;
    t = new Tekne(G, Y);
      // Açılışta tekne boş değil: birkaç damla ve bir tarak geçişiyle hazır bir desen.
    for (let i = 0; i < 20; i++) {
      const x = rnd() * G, y = rnd() * Y, r = 30 + rnd() * Math.min(G, Y) * 0.1;
      t.damla(x, y, r, pigment(renkler[i % 6]));
      if (i % 2 === 0) t.damla(x, y, r * 0.55, pigment(renkler[(i + 2) % 6]));
      if (i % 4 === 0) t.damla(x, y, r * 0.25, pigment('kagit'));
    }
    t.tarak(0, Y * (0.3 + rnd() * 0.4), 1, 0, 120, 40);
    for (let i = 0; i < 5; i++) t.tarak((i + 0.5) * G / 5, 0, 0, i % 2 ? 1 : -1, 60, 24);
    t.ciz(ctx, { zemin: pigment('su'), olcek: oran });
  };
  boyutla();
  let son = 0, sayac = 0, damlaAnim = null;
  const damlat = (x, y, r, renk) => {
    const taban = t.kopya();
    const bas = performance.now();
    damlaAnim = () => {
      const p = Math.min(1, (performance.now() - bas) / 650);
      const e = 1 - (1 - p) ** 3;
      const k = taban.kopya();
      k.damla(x, y, Math.max(1, r * e), renk);
      if (p >= 1) { t = k; damlaAnim = null; }
      k.ciz(ctx, { zemin: pigment('su'), olcek: oran });
    };
  };
  const tarakAnim = { aktif: null };
  const tara = () => {
    const yatay = sayac % 2 === 0;
    const taban = t.kopya();
    const bas = performance.now();
    const konum = yatay ? (0.2 + rnd() * 0.6) * Y : (0.2 + rnd() * 0.6) * G;
    const yon = rnd() > 0.5 ? 1 : -1;
    tarakAnim.aktif = () => {
      const p = Math.min(1, (performance.now() - bas) / 1400);
      const e = p * p * (3 - 2 * p);
      const k = taban.kopya();
      if (yatay) k.tarak(0, konum, yon, 0, 140 * e, 36); else k.tarak(konum, 0, 0, yon, 140 * e, 36);
      if (p >= 1) { t = k; tarakAnim.aktif = null; }
      k.ciz(ctx, { zemin: pigment('su'), olcek: oran });
    };
  };
  const dongu = (an) => {
    if (damlaAnim) damlaAnim();
    else if (tarakAnim.aktif) tarakAnim.aktif();
    else if (an - son > 1600 && !azHareket()) {
      son = an; sayac++;
      if (sayac % 5 === 0) tara();
      else damlat(rnd() * G, rnd() * Y, 26 + rnd() * Math.min(G, Y) * 0.08, pigment(renkler[sayac % 6]));
    }
    girisAnim = requestAnimationFrame(dongu);
  };
  tuval.addEventListener('pointerdown', (e) => {
    const r = tuval.getBoundingClientRect();
    if (!damlaAnim && !tarakAnim.aktif) damlat(e.clientX - r.left, e.clientY - r.top, 30 + Math.random() * 40, pigment(renkler[Math.floor(Math.random() * 6)]));
  });
  addEventListener('resize', boyutla);
  girisAnim = requestAnimationFrame(dongu);
  return () => { cancelAnimationFrame(girisAnim); removeEventListener('resize', boyutla); };
}

function girisEkrani(kip) {
  $('#uygulama').hidden = true;
  $('#giris').hidden = false;
  document.querySelector('[data-kip="firebase"]').hidden = kip !== 'firebase';
  document.querySelector('[data-kip="yerel"]').hidden = kip !== 'yerel';
  if (!girisEkrani.durdur) girisEkrani.durdur = girisTeknesi();
}

function girisBagla() {
  let kayit = false;
  const form = $('#eposta-formu');
  const hata = $('#giris-hata');
  const mesgul = (m) => form.querySelectorAll('button, input').forEach((x) => { x.disabled = m; });
  $('#kayit-gecis').addEventListener('click', () => {
    kayit = !kayit;
    $('#ad-alani').hidden = !kayit;
    $('#eposta-gonder').textContent = kayit ? 'Hesap oluştur' : 'Giriş yap';
    $('#kayit-gecis').textContent = kayit ? 'Hesabın var mı? Giriş yap' : 'Hesabın yok mu? Hesap oluştur';
    form.sifre.autocomplete = kayit ? 'new-password' : 'current-password';
    hata.textContent = '';
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hata.textContent = '';
    const eposta = form.eposta.value.trim(), sifre = form.sifre.value;
    if (!eposta || !sifre) { hata.textContent = 'E-posta ve şifreyi yaz.'; return; }
    mesgul(true);
    try {
      if (kayit) await kimlik.kayitOl(eposta, sifre, form.ad.value.trim());
      else await kimlik.epostaIleGir(eposta, sifre);
    } catch (er) { hata.textContent = kimlik.kimlikHatasi(er); }
    mesgul(false);
  });
  $('#sifre-unuttum').addEventListener('click', async () => {
    const eposta = form.eposta.value.trim();
    if (!eposta) { hata.textContent = 'Önce e-posta adresini yaz.'; form.eposta.focus(); return; }
    try { await kimlik.sifreSifirla(eposta); hata.textContent = 'Şifre sıfırlama bağlantısı gönderildi.'; } catch (er) { hata.textContent = kimlik.kimlikHatasi(er); }
  });
  kimlik.girisHatasiDinle((er) => { hata.textContent = kimlik.kimlikHatasi(er); });
  $('#google-giris').addEventListener('click', async () => {
    hata.textContent = '';
    try { await kimlik.googleIleGir(); } catch (er) { hata.textContent = kimlik.kimlikHatasi(er); }
  });
  $('#yerel-formu').addEventListener('submit', (e) => {
    e.preventDefault();
    try { kimlik.yerelGir(e.target.ad.value); } catch (er) { e.target.ad.setCustomValidity(er.message); e.target.reportValidity(); }
  });
}

// ---------- Arka plan teknesi: kutularından doğan desen ----------
let tekneDurumu = null;
function arkaPlanTeknesi(kutular, son = null) {
  const tuval = $('#tekne');
  const G = 1200, Y = 800;
  const t = new Tekne(G, Y);
  const sirali = [...kutular].sort((a, b) => a.olusturma - b.olusturma);
  const adim = (k, tk) => {
    const r = tohumlu(ozet(k.id));
    const x = ((k.x + k.w / 2) / 12) * G * 0.8 + G * 0.1 + (r() - 0.5) * 120;
    const y = Y * (0.15 + r() * 0.7);
    const yaricap = 40 + Math.sqrt(k.w * k.h) * 22;
    return { x, y, yaricap, renk: pigment(k.renk), tarak: ozet(k.id) % 3 === 0, yon: r() > 0.5 ? 1 : -1, r };
  };
  for (const k of sirali) {
    if (son && k.id === son.id) continue;
    const a = adim(k, t);
    t.damla(a.x, a.y, a.yaricap, a.renk);
    t.damla(a.x, a.y, a.yaricap * 0.45, pigment('su'));
    if (a.tarak) t.tarak(0, a.y, a.yon, 0, 90, 30);
  }
  tekneDurumu = { t, G, Y, tuval, adim };
  return tekneDurumu;
}

function arkaPlaniCiz() {
  if (!tekneDurumu) return;
  const { t, tuval, G, Y } = tekneDurumu;
  tuval.width = G; tuval.height = Y;
  t.ciz(tuval.getContext('2d'), { zemin: pigment('su'), kontur: null });
}

function arkaPlaniYenile(yeniKutu = null) {
  const d = arkaPlanTeknesi(S.kutular, yeniKutu);
  if (!yeniKutu || azHareket()) {
    if (yeniKutu) { const a = d.adim(yeniKutu); d.t.damla(a.x, a.y, a.yaricap, a.renk); d.t.damla(a.x, a.y, a.yaricap * 0.45, pigment('su')); }
    arkaPlaniCiz();
    return;
  }
  const a = d.adim(yeniKutu);
  const taban = d.t.kopya();
  const bas = performance.now();
  const ctx = d.tuval.getContext('2d');
  d.tuval.width = d.G; d.tuval.height = d.Y;
  const kare = () => {
    const p = Math.min(1, (performance.now() - bas) / 900);
    const e = 1 - (1 - p) ** 3;
    const k = taban.kopya();
    k.damla(a.x, a.y, Math.max(1, a.yaricap * e), a.renk);
    if (p > 0.45) k.damla(a.x, a.y, Math.max(1, a.yaricap * 0.45 * ((p - 0.45) / 0.55)), pigment('su'));
    k.ciz(ctx, { zemin: pigment('su'), kontur: null });
    if (p < 1) requestAnimationFrame(kare);
    else { if (a.tarak) k.tarak(0, a.y, a.yon, 0, 90, 30); tekneDurumu.t = k; arkaPlaniCiz(); }
  };
  requestAnimationFrame(kare);
}

// ---------- Kutu çizimi ----------
function kenarUrl(k) {
  return kenarEbrusu(k.id, [pigment(k.renk), pigment(k.renk) + 'aa', pigment('kagit')], pigment('su'));
}
function kutularinKenariniYenile() {
  for (const [id, c] of S.cizilen) {
    const k = S.kutular.find((x) => x.id === id);
    if (k) c.el.querySelector('.kutu-kenar').style.backgroundImage = `url(${kenarUrl(k)})`;
  }
}

function kutuKabugu(k, { onizleme = false } = {}) {
  const baslikId = `${k.id}-baslik`;
  const kabuk = el('article', {
    sinif: `kutu${onizleme ? ' kutu-onizleme' : ''}${k.sabit ? ' sabit' : ''}`, 'data-renk': k.renk, 'data-tur': k.tur, 'data-gorunum': k.gorunum ?? 'ebru', 'data-yazi': k.yazi ?? 'klasik',
    'aria-labelledby': baslikId, tabindex: onizleme ? null : '0'
  });
  const kenar = el('div', { sinif: 'kutu-kenar', 'aria-hidden': 'true' });
  kenar.style.backgroundImage = `url(${kenarUrl(k)})`;
  kenar.style.setProperty('--kenar-x', `${-(ozet(k.id) % 360)}px`);
  const araclar = onizleme ? null : el('div', { sinif: 'kutu-araclar' },
    el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'data-eylem': 'sabitle', 'aria-pressed': String(!!k.sabit), 'aria-label': k.sabit ? 'Sabitlemeyi kaldır' : 'Yerine sabitle', title: k.sabit ? 'Sabitlemeyi kaldır' : 'Yerine sabitle' }, ikon(k.sabit ? 'raptiyeDolu' : 'raptiye', { boyut: 16 })),
    el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'data-eylem': 'tasarim', 'aria-label': `${k.baslik} kutusunun tasarımını değiştir`, title: 'Tasarım' }, ikon('palet', { boyut: 16 })),
    el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'data-eylem': 'gelistir', 'aria-label': `${k.baslik} kutusunu geliştir`, title: 'Geliştir' }, ikon('gelistir', { boyut: 16 })),
    el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'data-eylem': 'sil', 'aria-label': `${k.baslik} kutusunu sil`, title: 'Sil' }, ikon('sil', { boyut: 16 })));
  const bas = el('header', { sinif: 'kutu-bas' },
    el('h3', { id: baslikId, metin: k.baslik }),
    el('span', { sinif: `kutu-koken koken-${k.kaynak ?? 'kural'}`, title: k.kaynak === 'gemini' ? 'Yapay zekâ ile oluşturuldu' : 'Kural katmanıyla oluşturuldu', metin: k.kaynak === 'gemini' ? 'YZ' : '' }),
    araclar);
  const { govde, temizle } = kutuIcerigi(k, {
    onizleme, kimlik: onizleme ? `on-${k.id}` : k.id,
    degisti: (yama) => kutuGuncelle(k.id, yama),
    // Yeniden çizmeden kaydet: yazarken odak ve imleç kaybolmasın (hesaplayıcılar, oyun skorları).
    sessiz: onizleme ? () => {} : (yama) => kutuSessizGuncelle(k.id, yama)
  });
  ekle(kabuk, kenar, bas, govde);
  return { kabuk, temizle };
}

function kutuCiz(k) {
  const eski = S.cizilen.get(k.id);
  const { kabuk, temizle } = kutuKabugu(k);
  if (eski) {
    eski.temizle();
    const odak = eski.el.contains(document.activeElement) ? document.activeElement.dataset?.eylem : null;
    eski.el.replaceWith(kabuk);
    S.cizilen.set(k.id, { el: kabuk, temizle });
    tutamaklariYenile(kabuk);
    if (odak) kabuk.querySelector(`[data-eylem="${odak}"]`)?.focus();
    return kabuk;
  }
  S.cizilen.set(k.id, { el: kabuk, temizle });
  return kabuk;
}

// gridstack tutamakları (.kutu-bas) kurulduğu anda yakalar. Kutu yeniden çizilince başlık öğesi
// değişir; yenilenmezse eski, sayfadan kalkmış başlık dinlenir ve kutu artık sürüklenemez.
function tutamaklariYenile(kabuk) {
  kabuk.closest('.grid-stack-item')?.ddElement?.ddDraggable?.refreshHandles();
}

function izgaraOgesi(k) {
  const icerik = kutuCiz(k);
  const oge = el('div', { sinif: 'grid-stack-item', 'gs-id': k.id }, el('div', { sinif: 'grid-stack-item-content' }, icerik));
  return oge;
}

function tuvaliKur(kutular) {
  for (const c of S.cizilen.values()) c.temizle();
  S.cizilen.clear();
  S.grid.removeAll(true);
  S.kutular = kutular;
  S.grid.batchUpdate();
  for (const k of kutular) {
    const oge = izgaraOgesi(k);
    S.grid.el.append(oge);
    S.grid.makeWidget(oge, { x: k.x, y: k.y, w: k.w, h: k.h, id: k.id, noMove: k.sabit, noResize: k.sabit, locked: k.sabit, minW: TURLER[k.tur].enAz[0], minH: TURLER[k.tur].enAz[1] });
  }
  S.grid.batchUpdate(false);
  bosDurum();
  arkaPlaniYenile();
}

function bosDurum() {
  $('#bos-tuval').hidden = S.kutular.length > 0;
  document.body.classList.toggle('tuval-bos', S.kutular.length === 0);
}

function kaydet() {
  S.depo?.kaydet(S.kutular);
}

const EN_COK_KUTU = 40;

function kutuSessizGuncelle(id, yama) {
  const i = S.kutular.findIndex((k) => k.id === id);
  if (i < 0) return;
  const k = S.kutular[i];
  S.kutular[i] = { ...k, ...(yama.ayar ? { ayar: { ...k.ayar, ...yama.ayar } } : {}), ...(yama.durum ? { durum: { ...k.durum, ...yama.durum } } : {}), guncelleme: Date.now() };
  kaydet();
}

function kutuGuncelle(id, yama) {
  const i = S.kutular.findIndex((k) => k.id === id);
  if (i < 0) return;
  const k = { ...S.kutular[i], ...yama, guncelleme: Date.now() };
  S.kutular[i] = k;
  kutuCiz(k);
  kaydet();
}

// ---------- Kutu eylemleri ----------
function sabitle(id) {
  const k = S.kutular.find((x) => x.id === id);
  if (!k) return;
  const sabit = !k.sabit;
  const oge = S.grid.engine.nodes.find((n) => n.id === id)?.el;
  if (oge) S.grid.update(oge, { noMove: sabit, noResize: sabit, locked: sabit });
  kutuGuncelle(id, { sabit });
  bildir(sabit ? `“${k.baslik}” yerine sabitlendi.` : `“${k.baslik}” artık taşınabilir.`);
}

function sil(id) {
  const i = S.kutular.findIndex((x) => x.id === id);
  if (i < 0) return;
  const k = S.kutular[i];
  const oge = S.grid.engine.nodes.find((n) => n.id === id)?.el;
  S.cizilen.get(id)?.temizle();
  S.cizilen.delete(id);
  if (oge) S.grid.removeWidget(oge, true, false);
  S.kutular.splice(i, 1);
  if (S.duzenlenen === id) duzenlemeyiBirak();
  S.silinen = k;
  kaydet();
  bosDurum();
  arkaPlaniYenile();
  bildir(`“${k.baslik}” silindi.`, { eylem: { ad: 'Geri al', yap: () => geriAl(k) }, sure: 7000 });
}

function geriAl(k) {
  if (S.kutular.some((x) => x.id === k.id)) return;
  kutuEkle(k, { canlandir: false });
  bildir(`“${k.baslik}” geri geldi.`);
}

function kutuEkle(k, { canlandir = true } = {}) {
  S.kutular.push(k);
  const oge = izgaraOgesi(k);
  S.grid.el.append(oge);
  const tip = TURLER[k.tur];
  S.grid.makeWidget(oge, { x: k.x, y: k.y, w: k.w, h: k.h, id: k.id, autoPosition: k.x === undefined, minW: tip.enAz[0], minH: tip.enAz[1], noMove: k.sabit, noResize: k.sabit, locked: k.sabit });
  const n = S.grid.engine.nodes.find((x) => x.id === k.id);
  if (n) { k.x = n.x; k.y = n.y; k.w = n.w; k.h = n.h; }
  bosDurum();
  kaydet();
  arkaPlaniYenile(canlandir ? k : null);
  if (canlandir && !azHareket()) {
    const kab = S.cizilen.get(k.id).el;
    kab.classList.add('yeni');
    setTimeout(() => kab.classList.remove('yeni'), 900);
    kab.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function duzenlemeyeBasla(id) {
  const k = S.kutular.find((x) => x.id === id);
  if (!k) return;
  S.duzenlenen = id;
  $('#duzenlenen').hidden = false;
  $('#duzenlenen-metin').textContent = `Geliştiriliyor: ${k.baslik}`;
  $('#niyet').placeholder = `“${k.baslik}” kutusunda neyi değiştireyim? Örneğin “büyüt”, “rengi yeşil olsun”`;
  for (const [kid, c] of S.cizilen) c.el.classList.toggle('secili', kid === id);
  $('#niyet').focus();
}

function duzenlemeyiBirak() {
  S.duzenlenen = null;
  $('#duzenlenen').hidden = true;
  $('#niyet').placeholder = 'Ne istersin? Örneğin “İzmir’de hava nasıl?”';
  for (const c of S.cizilen.values()) c.el.classList.remove('secili');
}

// Klavye ile taşıma ve boyutlandırma (Alt + ok, Alt + Shift + ok).
function klavyeIleTasi(e) {
  const kab = e.target.closest?.('.kutu');
  if (!kab || e.target !== kab || !e.altKey) return;
  const yon = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!yon) return;
  e.preventDefault();
  const id = [...S.cizilen].find(([, c]) => c.el === kab)?.[0];
  const n = S.grid.engine.nodes.find((x) => x.id === id);
  const k = S.kutular.find((x) => x.id === id);
  if (!n || !k || k.sabit) { bildir('Sabitlenmiş kutu taşınamaz.'); return; }
  if (e.shiftKey) S.grid.update(n.el, { w: Math.max(TURLER[k.tur].enAz[0], n.w + yon[0]), h: Math.max(TURLER[k.tur].enAz[1], n.h + yon[1]) });
  else S.grid.update(n.el, { x: Math.max(0, n.x + yon[0]), y: Math.max(0, n.y + yon[1]) });
  kab.focus();
}

// ---------- İstek işleme ----------
function istekDurumu(metin, tur = '') {
  const p = $('#istek-durum');
  p.textContent = metin;
  p.dataset.tur = tur;
}

function yapayZekaYolu(tokenVar) {
  let anahtar = '', model = '';
  try { anahtar = localStorage.getItem('ebru:gemini-anahtar') ?? ''; model = localStorage.getItem('ebru:gemini-model') ?? ''; } catch { /* yok */ }
  if (anahtar) return { tur: 'anahtar', anahtar, model: model || MODEL };
  if (YAP.araciUrl && tokenVar) return { tur: 'araci', url: YAP.araciUrl };
  return null;
}

async function isle(niyet) {
  if (S.mesgul) return;
  const mevcut = S.duzenlenen ? S.kutular.find((k) => k.id === S.duzenlenen) : null;
  const simdi = new Date();
  // Kayıt (yerel ve bulut) tuval başına en fazla EN_COK_KUTU kutu tutar; fazlası sessizce kaybolmasın.
  if (!mevcut && S.kutular.length >= EN_COK_KUTU) {
    istekDurumu(`Tuval dolu: en fazla ${EN_COK_KUTU} kutu sığar. Yeni kutu için birini sil ya da birleştir.`, 'hata');
    return;
  }
  const kural = mevcut ? duzenle(niyet, mevcut, { simdi }) : coz(niyet, { simdi });

  if (kural.durum === 'red') { istekDurumu(kural.mesaj, 'hata'); return; }
  if (kural.durum === 'tasarim' && mevcut) { tasarimStudyosu({ onceki: mevcut, odak: kural.odak, niyet }); return; }
  // Kısmi kural sonucu: yapay zekâ bağlıysa ona sor; değilse kuralların yapabildiğini öner.
  const tokenOnce = kural.durum === 'kismi' ? await kimlik.jeton().catch(() => null) : null;
  if (kural.durum === 'kismi' && !yapayZekaYolu(!!tokenOnce)) {
    kural.durum = 'tamam';
    kural.notlar = [`${kural.neden} Yapay zekâ bağlı olmadığı için yalnızca anlaşılan kısmı uyguladım.`];
  }
  if (kural.durum === 'tamam') {
    const d = dogrula(kural.tanim);
    if (d.ok) {
      oneriGoster({ tanim: d.tanim, niyet, onceki: mevcut, iz: { katman: 'kural', sure: kural.sure ?? 0, guven: kural.guven, nedenler: kural.nedenler, degisiklikler: kural.degisiklikler, notlar: kural.notlar } });
      return;
    }
  }

  // Kural katmanı emin değil: yapay zekâya sor.
  const token = await kimlik.jeton().catch(() => null);
  const yol = yapayZekaYolu(!!token);
  if (yol?.tur === 'araci') yol.token = token;
  if (!yol) {
    if (mevcut) { istekDurumu(`${kural.neden ?? ''} ${hataMesaji('anahtar-yok')}`.trim(), 'hata'); return; }
    yonlendir({
      niyet,
      neden: `${kural.neden ?? 'Bu isteği tanıyamadım.'} Yapay zekâ bağlı olmadığı için yalnızca hazır kutu türlerini anlayabiliyorum.`,
      oneriler: oneriBul(niyet, { yzVar: false })
    });
    return;
  }
  S.mesgul = true;
  S.iptal = new AbortController();
  formMesgul(true);
  istekDurumu('Yapay zekâya soruluyor…', 'bekle');
  try {
    // Kural katmanı türü tanıyıp dolduramadıysa tür ipucu gider; model yalnızca o türün alanlarını görür.
    const turIpucu = !mevcut && kural.durum === 'belirsiz' && kural.tur ? kural.tur : null;
    const girdi = { niyet, mevcut, simdi: new Date().toISOString(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, tur: turIpucu };
    let r;
    try {
      r = await sor(girdi, yol, { sinyal: S.iptal.signal });
    } catch (e) {
      // Daraltılmış şemada bozuk çıktı (ör. bitmeyen sayı) gelirse bir kez tam şemayla yeniden sor.
      if (!turIpucu || !['bozuk-json', 'sema'].includes(e?.kod)) throw e;
      r = await sor({ ...girdi, tur: null }, yol, { sinyal: S.iptal.signal });
    }
    if (mevcut && r.tanim.tur === mevcut.tur) r.tanim.ayar = { ...mevcut.ayar, ...r.tanim.ayar };
    // Kurallar isteğin bir kısmını kesin olarak anladıysa ("haftalık" -> 7 gün), o alanları
    // modelin önerisinin üstüne yaz: iki katman birlikte karar verir.
    const birlesen = [];
    if (kural.durum === 'kismi' && mevcut && r.tanim.tur === kural.tanim.tur) {
      for (const [a, v] of Object.entries(kural.tanim.ayar)) {
        if (JSON.stringify(v) !== JSON.stringify(mevcut.ayar[a]) && JSON.stringify(r.tanim.ayar[a]) !== JSON.stringify(v)) { r.tanim.ayar[a] = v; birlesen.push(a); }
      }
      for (const a of ['renk', 'w', 'h']) {
        if (kural.tanim[a] !== mevcut[a] && r.tanim[a] !== kural.tanim[a]) { r.tanim[a] = kural.tanim[a]; birlesen.push(a); }
      }
      const d = dogrula(r.tanim);
      if (d.ok) r.tanim = { ...d.tanim, aciklama: r.tanim.aciklama };
    }
    oneriGoster({ tanim: r.tanim, niyet, onceki: mevcut, iz: { katman: 'gemini', sure: r.sure, model: r.model, kullanim: r.kullanim, maliyet: r.maliyet, kuralNedeni: kural.neden, aciklama: r.tanim.aciklama, notlar: birlesen.length ? [`Kural katmanının kesin anladığı kısım (${birlesen.join(', ')}) yapay zekânın önerisine eklendi.`] : [] } });
  } catch (e) {
    const mesaj = e instanceof ZekaHatasi ? e.message : 'Beklenmeyen bir hata oluştu. Yeniden dene.';
    if (e?.kod === 'anlasilmadi' && !mevcut) {
      const yerel = oneriBul(niyet, { yzVar: true });
      yonlendir({ niyet, neden: mesaj, oneriler: [...new Set([...(e.oneriler ?? []), ...yerel])].slice(0, 3) });
    } else istekDurumu(e?.kod === 'iptal' ? 'İstek iptal edildi.' : mesaj, 'hata');
    if (e?.kod !== 'iptal') console.warn('Yapay zekâ hatası:', e?.kod, e?.ayrinti ?? e);
  } finally {
    S.mesgul = false;
    S.iptal = null;
    formMesgul(false);
  }
}

function formMesgul(m) {
  const g = $('#gonder');
  g.disabled = m;
  g.textContent = m ? 'Düşünüyor…' : 'Kutu öner';
  $('#istek-formu').classList.toggle('mesgul', m);
}

const sayiYaz = (n, b = 0) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: b }).format(n);

function izSatiri(iz) {
  const parcalar = [];
  if (iz.katman === 'kural') {
    parcalar.push(el('strong', { metin: 'Kural katmanı' }), ` karar verdi · ${sayiYaz(iz.sure, 1)} ms`);
    if (iz.guven) parcalar.push(` · güven %${Math.round(iz.guven * 100)}`);
    parcalar.push(' · internete çıkmadı');
  } else {
    parcalar.push(el('strong', { metin: 'Gemini' }), ` (${iz.model}) · ${sayiYaz(iz.sure)} ms`);
    if (iz.kullanim) parcalar.push(` · ${sayiYaz(iz.kullanim.girdi + iz.kullanim.cikti)} token`);
    if (iz.maliyet !== undefined) parcalar.push(` · ≈ $${iz.maliyet.toFixed(5)}`);
  }
  return el('p', { sinif: `iz iz-${iz.katman}` }, el('span', { sinif: 'iz-damla', 'aria-hidden': 'true' }), ...parcalar);
}

const teknikAcik = () => { try { return localStorage.getItem('ebru:teknik') === '1'; } catch { return false; } };
const tanimMetni = (t) => JSON.stringify({ tur: t.tur, baslik: t.baslik, renk: t.renk, gorunum: t.gorunum, w: t.w, h: t.h, ayar: t.ayar }, null, 2);

function oneriGoster(oneri) {
  oneriKapat(true);
  S.oneri = oneri;
  istekDurumu('');
  const { tanim, onceki } = oneri;
  const kaynak = oneri.iz.katman === 'gemini' ? 'gemini' : 'kural';
  const geciciId = 'onizleme-' + Math.random().toString(36).slice(2, 8);
  const gecici = (t, ek = '') => ({ ...t, id: onceki ? onceki.id : geciciId + ek, kaynak, durum: onceki?.durum ?? {}, olusturma: Date.now() });
  // Yeni kutuda üç tasarım seçeneği; düzenlemede önce / sonra.
  oneri.secenekler = onceki ? null : secenekUret(tanim, oneri.niyet, { renkSabit: !!renkBul(katla(oneri.niyet ?? '')) });
  oneri.secili = 0;
  const bolum = $('#onizleme');
  const cok = !!oneri.secenekler && oneri.secenekler.length > 1;
  const kartlar = el('div', { sinif: `onizleme-kartlar${onceki ? ' iki' : ''}${cok ? ' secenekli' : ''}`, role: cok ? 'radiogroup' : null, 'aria-label': cok ? 'Tasarım seçenekleri' : null });
  const kart = (k, etiket, sira = null) => {
    const { kabuk, temizle } = kutuKabugu(k, { onizleme: true });
    S.oneri.temizleyiciler = [...(S.oneri.temizleyiciler ?? []), temizle];
    kabuk.style.setProperty('--h', Math.min(k.h, 5));
    if (sira === null) return el('figure', { sinif: 'onizleme-kart' }, etiket ? el('figcaption', { metin: etiket }) : null, kabuk);
    const s = oneri.secenekler[sira];
    return el('figure', {
      sinif: `onizleme-kart secenek${sira === 0 ? ' secili' : ''}`, role: 'radio', tabindex: sira === 0 ? '0' : '-1',
      'aria-checked': String(sira === 0), 'aria-label': `Seçenek ${sira + 1}: ${s.ad}, ${s.aciklama}`, 'data-sira': String(sira),
      onclick: () => secenekSec(sira)
    }, el('figcaption', {}, el('span', { sinif: 'secenek-no', 'aria-hidden': 'true', metin: String(sira + 1) }), el('strong', { metin: s.ad }), el('span', { metin: s.aciklama })), kabuk);
  };
  if (onceki) kartlar.append(kart({ ...onceki }, 'Önce'), kart(gecici(tanim), 'Sonra'));
  else if (cok) oneri.secenekler.forEach((s, i) => kartlar.append(kart(gecici(s.tanim, `-s${i}`), null, i)));
  else kartlar.append(kart(gecici(tanim), null));
  kartlar.addEventListener('keydown', (e) => {
    if (!cok || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const yon = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    secenekSec((S.oneri.secili + yon + S.oneri.secenekler.length) % S.oneri.secenekler.length, true);
  });

  const notlar = [...(oneri.iz.notlar ?? []), ...(oneri.iz.degisiklikler?.length ? [`Değişiklik: ${oneri.iz.degisiklikler.join(', ')}.`] : []), ...(oneri.iz.aciklama ? [oneri.iz.aciklama] : [])];
  const jsonAc = teknikAcik() ? el('details', { sinif: 'tanim' }, el('summary', {}, ikon('kod', { boyut: 14 }), 'Kutu tanımı (JSON)'), el('pre', { id: 'tanim-json', metin: tanimMetni(tanim) })) : null;
  const evet = el('button', { type: 'button', sinif: 'dugme dugme-renkli', id: 'evet', onclick: oneriyiSakla }, ikon('tamam', { boyut: 16 }), onceki ? 'Evet, uygula' : 'Evet, sakla');
  const hayir = el('button', { type: 'button', sinif: 'dugme', id: 'hayir', onclick: oneriyiReddet }, 'Hayır');
  const soru = onceki ? 'Değişikliği uygulayayım mı?' : cok ? 'Birini seç. Saklayayım mı?' : 'Saklayayım mı?';
  yenile(bolum,
    el('div', { sinif: 'onizleme-ust' }, izSatiri(oneri.iz), cok ? el('p', { sinif: 'iz-ek' }, '3 seçenek · ek sorgu yok · 1, 2, 3 ile seç · ',
      el('button', { type: 'button', sinif: 'baglanti-dugme', id: 'daha-fazla-tasarim', onclick: () => tasarimStudyosu({ tanim: oneri.secenekler[oneri.secili].tanim, niyet: oneri.niyet, iz: oneri.iz }) }, `${TASARIM_SAYISI} tasarımdan seç`)) : null),
    kartlar,
    notlar.length ? el('ul', { sinif: 'onizleme-notlar' }, notlar.map((n) => el('li', { metin: n }))) : null,
    el('div', { sinif: 'karar' }, el('p', { sinif: 'karar-soru', id: 'karar-soru', metin: soru }), el('div', { sinif: 'karar-dugmeler', role: 'group', 'aria-labelledby': 'karar-soru' }, hayir, evet)),
    jsonAc);
  document.querySelector('.istek-kati').classList.toggle('genis', cok);
  bolum.hidden = false;
  bolum.classList.remove('kapaniyor');
  bolum.classList.add('aciliyor');
  setTimeout(() => bolum.classList.remove('aciliyor'), 700);
  evet.focus({ preventScroll: true });
}

// Tasarım stüdyosu: 12 stil × 12 renk × 4 yazı, hazır temalar ve karıştır. Yalnızca gorunum,
// renk ve yazi değişir; kutunun verisine dokunulmaz. Yapay zekâya sorulmaz, anında önizlenir.
function radyoOklari(e) {
  const yon = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!yon) return;
  const dugmeler = [...e.currentTarget.querySelectorAll('[role=radio]')];
  const i = dugmeler.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  const sonraki = dugmeler[(i + yon + dugmeler.length) % dugmeler.length];
  sonraki.click();
  sonraki.focus();
}

function tasarimStudyosu({ onceki = null, tanim = null, odak = 'stil', niyet = '', iz = null }) {
  if (S.mesgul) return;
  const temel = tanim ?? { tur: onceki.tur, baslik: onceki.baslik, renk: onceki.renk, gorunum: onceki.gorunum ?? 'ebru', yazi: onceki.yazi ?? 'klasik', w: onceki.w, h: onceki.h, ayar: onceki.ayar };
  oneriKapat(true);
  istekDurumu('');
  const o = { tanim: structuredClone(temel), onceki, niyet, iz: iz ?? { katman: 'kural', sure: 0 }, studyo: true, temizleyiciler: [], secenekler: null };
  o.tanim.gorunum ??= 'ebru';
  o.tanim.yazi ??= 'klasik';
  S.oneri = o;
  const bolum = $('#onizleme');
  const sahne = el('div', { sinif: 'studyo-sahne' });
  const ad = el('p', { sinif: 'studyo-ad', 'aria-live': 'polite' });
  const ilk = `${GORUNUMLER[o.tanim.gorunum]} · ${RENKLER[o.tanim.renk]} · ${YAZILAR[o.tanim.yazi]}`;
  const miniler = [];

  const onizle = () => {
    o.temizleyiciler.forEach((t) => t());
    o.temizleyiciler = [];
    const k = { ...o.tanim, id: onceki ? onceki.id : 'studyo', kaynak: onceki?.kaynak ?? (o.iz.katman === 'gemini' ? 'gemini' : 'kural'), durum: onceki?.durum ?? {}, olusturma: Date.now() };
    const { kabuk, temizle } = kutuKabugu(k, { onizleme: true });
    o.temizleyiciler.push(temizle);
    kabuk.style.setProperty('--h', Math.min(k.h, 5));
    yenile(sahne, kabuk);
    const tema = temaAdi(o.tanim);
    ad.textContent = `${tema ? `${tema} · ` : ''}${GORUNUMLER[o.tanim.gorunum]} · ${RENKLER[o.tanim.renk]} · ${YAZILAR[o.tanim.yazi]}`;
    for (const b of bolum.querySelectorAll('[data-alan]')) {
      const secili = o.tanim[b.dataset.alan] === b.dataset.deger;
      b.setAttribute('aria-checked', String(secili));
      b.tabIndex = secili ? 0 : -1;
    }
    for (const b of bolum.querySelectorAll('[data-tema]')) b.setAttribute('aria-pressed', String(tema === b.dataset.tema));
    for (const m of miniler) {
      m.dataset.renk = o.tanim.renk;
      m.dataset.yazi = o.tanim.yazi;
      m.firstChild.style.backgroundImage = `url(${kenarUrl({ id: `mini-${m.dataset.gorunum}`, renk: o.tanim.renk })})`;
    }
  };
  const sec = (alan, deger) => { o.tanim[alan] = deger; onizle(); };
  const grup = (baslik, alan, secenekler, icerik) => el('fieldset', { sinif: `studyo-alan studyo-${alan}` },
    el('legend', { metin: baslik }),
    el('div', { sinif: 'studyo-secimler', role: 'radiogroup', 'aria-label': baslik, onkeydown: radyoOklari },
      secenekler.map(([deger, etiket]) => el('button', {
        type: 'button', role: 'radio', 'data-alan': alan, 'data-deger': deger, 'aria-checked': 'false', tabindex: '-1',
        title: etiket, onclick: () => sec(alan, deger)
      }, ...icerik(deger, etiket)))));

  const stiller = grup('Stil', 'gorunum', Object.entries(GORUNUMLER), (g, etiket) => {
    const mini = el('span', { sinif: 'kutu studyo-mini', 'data-gorunum': g, 'data-renk': o.tanim.renk, 'data-yazi': o.tanim.yazi, 'aria-hidden': 'true' },
      el('span', { sinif: 'kutu-kenar' }), el('span', { sinif: 'studyo-mini-baslik', metin: 'Aa' }), el('span', { sinif: 'studyo-mini-cizgi' }));
    miniler.push(mini);
    return [mini, el('span', { sinif: 'studyo-etiket', metin: etiket }), el('span', { sinif: 'gorunmez', metin: `: ${GORUNUM_TARIFLERI[g]}` })];
  });
  const renkler = grup('Renk', 'renk', Object.entries(RENKLER), (r, etiket) => [el('span', { sinif: 'studyo-renk', 'aria-hidden': 'true', stil: { background: `var(--${r})` } }), el('span', { sinif: 'gorunmez', metin: etiket })]);
  const yazilar = grup('Yazı', 'yazi', Object.entries(YAZILAR), (y, etiket) => [el('span', { sinif: 'studyo-yazi-ornek', 'data-yazi': y, 'aria-hidden': 'true', metin: 'Aa' }), el('span', { sinif: 'studyo-etiket', metin: etiket })]);
  const temalar = el('fieldset', { sinif: 'studyo-alan studyo-temalar' },
    el('legend', { metin: 'Hazır temalar' }),
    el('div', { sinif: 'studyo-tema-liste' }, HAZIR_TEMALAR.map((t) => el('button', {
      type: 'button', sinif: 'studyo-tema', 'data-tema': t.ad, 'aria-pressed': 'false',
      onclick: () => { Object.assign(o.tanim, { gorunum: t.gorunum, renk: t.renk, yazi: t.yazi }); onizle(); }
    }, el('span', { sinif: 'studyo-tema-nokta', 'aria-hidden': 'true', stil: { background: `var(--${t.renk})` } }), t.ad))));

  const evet = el('button', { type: 'button', sinif: 'dugme dugme-renkli', id: 'evet', onclick: oneriyiSakla }, ikon('tamam', { boyut: 16 }), onceki ? 'Evet, uygula' : 'Evet, sakla');
  const hayir = el('button', { type: 'button', sinif: 'dugme', id: 'hayir', onclick: oneriyiReddet }, 'Hayır');
  const karistirDugme = el('button', { type: 'button', sinif: 'dugme dugme-kucuk', id: 'karistir', onclick: () => { Object.assign(o.tanim, karistir(o.tanim)); onizle(); } }, ikon('karistir', { boyut: 15 }), 'Karıştır');
  yenile(bolum,
    el('div', { sinif: 'onizleme-ust' },
      el('p', { sinif: 'iz iz-kural' }, el('span', { sinif: 'iz-damla', 'aria-hidden': 'true' }), el('strong', { metin: 'Tasarım stüdyosu' }), ` · ${TASARIM_SAYISI} bileşim · ek sorgu yok · veriler korunur`),
      karistirDugme),
    el('div', { sinif: 'studyo' },
      el('div', { sinif: 'studyo-sol' }, sahne, ad, onceki ? el('p', { sinif: 'studyo-once', metin: `Şu an: ${ilk}` }) : null),
      el('div', { sinif: 'studyo-sag' }, temalar, stiller, renkler, yazilar)),
    el('div', { sinif: 'karar' }, el('p', { sinif: 'karar-soru', id: 'karar-soru', metin: onceki ? 'Bu tasarımı uygulayayım mı?' : 'Bu tasarımla saklayayım mı?' }),
      el('div', { sinif: 'karar-dugmeler', role: 'group', 'aria-labelledby': 'karar-soru' }, hayir, evet)));
  bolum.classList.add('studyo-acik');
  document.querySelector('.istek-kati').classList.add('genis');
  onizle();
  bolum.hidden = false;
  bolum.classList.remove('kapaniyor');
  const hedef = { stil: stiller, renk: renkler, yazi: yazilar }[odak] ?? stiller;
  hedef.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  if (onceki) for (const [kid, c] of S.cizilen) c.el.classList.toggle('secili', kid === onceki.id);
}

// Kutuya çevrilemeyen istek: boş bir ret yerine çalışan öneriler ve tüm türlerin listesi.
function onerIste(metin) {
  const g = $('#niyet');
  g.value = metin;
  sayacGuncelle();
  $('#istek-formu').requestSubmit();
}

function katalogListesi(acik = false) {
  return el('details', { sinif: 'katalog', open: acik },
    el('summary', { metin: `Yapabildiklerim (${Object.keys(TURLER).length} kutu türü)` }),
    GRUPLAR.map((g) => {
      const turler = Object.entries(TURLER).filter(([, t]) => t.grup === g);
      return el('section', { sinif: 'katalog-grup', 'aria-label': g },
        el('h4', { metin: `${g} · ${turler.length}` }),
        el('ul', { sinif: 'katalog-liste' }, turler.map(([tur, t]) => el('li', {},
          el('button', { type: 'button', sinif: 'katalog-oge', onclick: () => onerIste(ORNEKLER[tur]) },
            el('strong', { metin: t.ad }), el('span', { metin: ORNEKLER[tur] }))))));
    }));
}

function yonlendir({ niyet = '', neden, oneriler = [], baslik = 'Bunu bir kutuya çeviremedim.' }) {
  oneriKapat(true);
  istekDurumu('');
  const bolum = $('#onizleme');
  yenile(bolum,
    el('div', { sinif: 'yonlendirme-ust' },
      el('div', {}, el('p', { sinif: 'karar-soru', metin: baslik }), neden ? el('p', { sinif: 'yonlendirme-neden', metin: neden }) : null),
      el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'aria-label': 'Kapat', onclick: () => oneriKapat() }, ikon('kapat', { boyut: 16 }))),
    oneriler.length ? el('div', { sinif: 'yonlendirme-oneriler' },
      el('p', { sinif: 'k-s-etiket', metin: 'Bunlardan biri işine yarayabilir:' }),
      el('ul', { sinif: 'oneriler sola' }, oneriler.map((o) => el('li', {}, el('button', { type: 'button', sinif: 'oneri', metin: o, onclick: () => onerIste(o) }))))) : null,
    katalogListesi(!oneriler.length));
  bolum.classList.add('yonlendirme');
  bolum.hidden = false;
  bolum.querySelector('.oneri, summary')?.focus({ preventScroll: true });
  S.yonlendirme = { niyet };
}

function secenekSec(sira, odakla = false) {
  const o = S.oneri;
  if (!o?.secenekler?.[sira]) return;
  o.secili = sira;
  document.querySelectorAll('.onizleme-kart.secenek').forEach((k, i) => {
    k.classList.toggle('secili', i === sira);
    k.setAttribute('aria-checked', String(i === sira));
    k.tabIndex = i === sira ? 0 : -1;
    if (i === sira && odakla) k.focus({ preventScroll: true });
  });
  const pre = document.getElementById('tanim-json');
  if (pre) pre.textContent = tanimMetni(o.secenekler[sira].tanim);
}

function oneriKapat(hemen = false) {
  const bolum = $('#onizleme');
  S.oneri?.temizleyiciler?.forEach((t) => t());
  const studyodu = S.oneri?.studyo && S.oneri.onceki && !S.duzenlenen;
  S.oneri = null;
  S.yonlendirme = null;
  bolum.classList.remove('yonlendirme', 'studyo-acik');
  document.querySelector('.istek-kati').classList.remove('genis');
  if (studyodu) for (const c of S.cizilen.values()) c.el.classList.remove('secili');
  if (hemen || azHareket()) { bolum.hidden = true; bolum.replaceChildren(); return; }
  bolum.classList.add('kapaniyor');
  setTimeout(() => { if (!S.oneri) { bolum.hidden = true; bolum.replaceChildren(); bolum.classList.remove('kapaniyor'); } }, 380);
}

function oneriyiSakla() {
  const o = S.oneri;
  if (!o) return;
  const kaynak = o.iz.katman === 'gemini' ? 'gemini' : 'kural';
  const { aciklama, ...tanim } = o.secenekler?.[o.secili]?.tanim ?? o.tanim;
  if (!o.onceki && S.kutular.length >= EN_COK_KUTU) { oneriKapat(); istekDurumu(`Tuval dolu: en fazla ${EN_COK_KUTU} kutu sığar.`, 'hata'); return; }
  if (o.onceki) {
    const id = o.onceki.id;
    const k = S.kutular.find((x) => x.id === id);
    if (k) {
      const tasindi = { ...k, ...tanim, kaynak: kaynak === 'gemini' || k.kaynak === 'gemini' ? 'gemini' : 'kural', guncelleme: Date.now() };
      if (tanim.tur !== k.tur) tasindi.durum = {};
      const idx = S.kutular.indexOf(k);
      S.kutular[idx] = tasindi;
      const n = S.grid.engine.nodes.find((x) => x.id === id);
      kutuCiz(tasindi);
      if (n) S.grid.update(n.el, { w: tasindi.w, h: tasindi.h, minW: TURLER[tasindi.tur].enAz[0], minH: TURLER[tasindi.tur].enAz[1] });
      kaydet();
      arkaPlaniYenile();
      bildir(`“${tasindi.baslik}” güncellendi.`);
    }
    oneriKapat();
    duzenlemeyiBirak();
  } else {
    const k = { id: `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, ...tanim, durum: {}, sabit: false, kaynak, niyet: o.niyet, olusturma: Date.now() };
    oneriKapat(true);
    kutuEkle(k);
    bildir(`“${k.baslik}” tuvaline eklendi.`);
  }
  const g = $('#niyet');
  g.value = '';
  sayacGuncelle();
  g.focus({ preventScroll: true });
}

function oneriyiReddet() {
  if (!S.oneri) return;
  oneriKapat();
  bildir('Öneri atıldı. İsteği değiştirip yeniden deneyebilirsin.');
  $('#niyet').focus({ preventScroll: true });
}

function sayacGuncelle() {
  const g = $('#niyet');
  const n = g.value.length;
  $('#niyet-sayac').textContent = n > 300 ? `${n}/400` : '';
  g.style.height = 'auto';
  g.style.height = `${Math.min(g.scrollHeight, 120)}px`;
}

// ---------- Öneriler (boş tuval) ----------
// Her gruptan bir örnek: ilk bakışta uygulamanın genişliği görünsün. Gün değişince ya da
// "Başka öneriler" ile yenilenir; nokta, türün kendi boyasıdır.
let oneriTuru = 0;
function onerileriCiz() {
  const r = tohumlu(Math.floor(Date.now() / 864e5) * 31 + oneriTuru * 7919);
  const adaylar = Object.entries(ORNEKLER).filter(([tur, o]) => TURLER[tur] && tur !== 'serbest' && !/https?:/.test(o) && o.length <= 34);
  const secili = [...GRUPLAR].sort(() => r() - 0.5).map((g) => {
    const l = adaylar.filter(([t]) => TURLER[t].grup === g);
    return l[Math.floor(r() * l.length)];
  }).filter(Boolean);
  $('#oneriler').replaceChildren(...secili.map(([tur, o]) => {
    const b = el('button', { type: 'button', sinif: 'oneri', title: TURLER[tur].ad, onclick: () => { $('#niyet').value = o; sayacGuncelle(); $('#niyet').focus(); } }, o);
    b.style.setProperty('--oneri-renk', `var(--${TURLER[tur].renk})`);
    return el('li', {}, b);
  }));
  $('#bos-sayi').textContent = `${Object.keys(TURLER).length} kutu türü · ${TASARIM_SAYISI} tasarım · yaz ya da söyle`;
}

// Yer tutucu her birkaç saniyede başka bir türden örnek gösterir (alan boşken ve odak dışındayken).
function yerTutucuDondur() {
  const ornekler = Object.values(ORNEKLER).filter((o) => !/https?:/.test(o) && o.length < 46);
  let i = Math.floor(Math.random() * ornekler.length);
  setInterval(() => {
    const g = $('#niyet');
    if (!g || document.hidden || document.activeElement === g || g.value || $('#uygulama').hidden) return;
    i = (i + 1) % ornekler.length;
    g.placeholder = `Ne istersin? Örneğin “${ornekler[i]}”`;
  }, 4200);
}

// ---------- Ayarlar penceresi ----------
function ayarBagla() {
  const p = $('#ayar-penceresi');
  const f = $('#ayar-formu');
  $('#ayar-dugme').replaceChildren(ikon('ayar'));
  // Görünümle ilgili tercih anında uygulanır; Kaydet'e basmayı beklemez.
  f.teknik.addEventListener('change', () => { try { localStorage.setItem('ebru:teknik', f.teknik.checked ? '1' : '0'); } catch { /* yok */ } });
  $('#ayar-dugme').addEventListener('click', () => {
    let anahtar = '', model = '';
    try { anahtar = localStorage.getItem('ebru:gemini-anahtar') ?? ''; model = localStorage.getItem('ebru:gemini-model') ?? ''; } catch { /* yok */ }
    f.anahtar.value = anahtar;
    f.model.value = model || MODEL;
    f.teknik.checked = teknikAcik();
    $('#ayar-yol').textContent = anahtar ? 'Şu an: kendi anahtarınla doğrudan Gemini.'
      : YAP.araciUrl && kimlik.kipi() === 'firebase' ? 'Şu an: Ebru sunucu aracısı (anahtar sunucuda, oturumun doğrulanır).'
        : 'Şu an: yalnızca kural katmanı. Yapay zekâ için anahtar ekle.';
    p.showModal();
  });
  p.addEventListener('close', () => {
    try {
      if (p.returnValue === 'kaydet') {
        const a = f.anahtar.value.trim();
        if (a) localStorage.setItem('ebru:gemini-anahtar', a); else localStorage.removeItem('ebru:gemini-anahtar');
        localStorage.setItem('ebru:gemini-model', f.model.value.trim() || MODEL);
        localStorage.setItem('ebru:teknik', f.teknik.checked ? '1' : '0');
        bildir(a ? 'Anahtar bu tarayıcıya kaydedildi.' : 'Ayarlar kaydedildi.');
      } else if (p.returnValue === 'sil') {
        localStorage.removeItem('ebru:gemini-anahtar');
        bildir('Anahtar silindi.');
      }
    } catch { bildir('Ayar kaydedilemedi.'); }
  });
}

// ---------- Oturum ----------
async function oturumAc(k) {
  S.kullanici = k;
  girisEkrani.durdur?.();
  girisEkrani.durdur = null;
  $('#giris').hidden = true;
  $('#uygulama').hidden = false;
  $('#profil-harf').textContent = (k.ad[0] ?? '?').toLocaleUpperCase('tr-TR');
  $('#profil-ad').textContent = k.ad;
  $('#profil-eposta').textContent = k.saglayici === 'yerel' ? 'Yerel profil (yalnızca bu cihaz)' : k.eposta;
  S.depo?.kapat();
  S.depo = depoOlustur(k.uid, kayitDurumu);
  onerileriCiz();
  markaCiz();
  const ilk = await S.depo.ilkYukleme();
  if (S.kullanici?.uid !== k.uid) return;
  tuvaliKur(ilk.kutular);
  kayitDurumu(ilk.hata ? 'hata' : ilk.kaynak === 'bulut' ? 'kaydedildi' : 'cihazda', ilk.hata ? 'Bulut okunamadı; bu cihazdaki kopya gösteriliyor.' : undefined);
  S.depo.abone((kutular) => { tuvaliKur(kutular); bildir('Tuvalin başka bir cihazda güncellendi.'); });
  if (!S.kutular.length) $('#niyet').focus({ preventScroll: true });
}

function oturumKapat() {
  S.depo?.kapat();
  S.depo = null;
  S.kullanici = null;
  markaCiz();
  oneriKapat(true);
  duzenlemeyiBirak();
  for (const c of S.cizilen.values()) c.temizle();
  S.cizilen.clear();
  S.grid?.removeAll(true);
  S.kutular = [];
  girisEkrani(kimlik.kipi());
}

// ---------- Başlat ----------
async function baslat() {
  const kayitliTema = (() => { try { return localStorage.getItem('ebru:tema'); } catch { return null; } })();
  document.documentElement.dataset.tema = kayitliTema ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik');
  temaUygula(document.documentElement.dataset.tema);
  $('#tema-dugme').addEventListener('click', () => temaUygula(tema() === 'koyu' ? 'acik' : 'koyu'));
  $('#oneri-karistir').prepend(ikon('karistir', { boyut: 15 }));
  $('#oneri-karistir').addEventListener('click', () => { oneriTuru++; onerileriCiz(); });
  yerTutucuDondur();
  $('#duzenleme-iptal').replaceChildren(ikon('kapat', { boyut: 14 }));
  $('#duzenleme-iptal').addEventListener('click', duzenlemeyiBirak);
  girisBagla();
  ayarBagla();

  S.grid = window.GridStack.init({
    column: 12, cellHeight: 78, margin: 7, float: true, animate: !azHareket(), handle: '.kutu-bas',
    resizable: { handles: 'se' },
    columnOpts: { breakpoints: [{ w: 760, c: 1 }], layout: 'list' }
  }, '#izgara');
  S.grid.on('change', (_e, nodes) => {
    let degisti = false;
    for (const n of nodes ?? []) {
      const k = S.kutular.find((x) => x.id === n.id);
      if (k && S.grid.getColumn() === 12 && (k.x !== n.x || k.y !== n.y || k.w !== n.w || k.h !== n.h)) { Object.assign(k, { x: n.x, y: n.y, w: n.w, h: n.h }); degisti = true; }
    }
    if (degisti) kaydet();
  });

  $('#izgara').addEventListener('click', (e) => {
    const d = e.target.closest('[data-eylem]');
    if (!d) return;
    const id = d.closest('.grid-stack-item')?.getAttribute('gs-id');
    if (!id) return;
    if (d.dataset.eylem === 'sil') sil(id);
    if (d.dataset.eylem === 'sabitle') sabitle(id);
    if (d.dataset.eylem === 'gelistir') (S.duzenlenen === id ? duzenlemeyiBirak() : duzenlemeyeBasla(id));
    if (d.dataset.eylem === 'tasarim') { const k = S.kutular.find((x) => x.id === id); if (k) tasarimStudyosu({ onceki: k }); }
  });
  $('#izgara').addEventListener('keydown', klavyeIleTasi);

  const g = $('#niyet');
  g.addEventListener('input', () => { sayacGuncelle(); if ($('#istek-durum').dataset.tur === 'hata') istekDurumu(''); });
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#istek-formu').requestSubmit(); } });
  $('#istek-formu').addEventListener('submit', (e) => { e.preventDefault(); isle(g.value); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (S.mesgul) S.iptal?.abort();
      else if (S.oneri) oneriyiReddet();
      else if (S.yonlendirme) oneriKapat();
      else if (S.duzenlenen) duzenlemeyiBirak();
    }
    if (e.key === '/' && document.activeElement === document.body) { e.preventDefault(); g.focus(); }
    if (S.oneri?.secenekler && /^[1-3]$/.test(e.key) && !/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); secenekSec(Number(e.key) - 1, true); }
  });
  $('#cikis-dugme').addEventListener('click', async () => { await S.depo?.simdiYaz(); kimlik.cikis(); });
  addEventListener('beforeunload', () => { S.depo?.simdiYaz(); });

  sesBaslat($('#mikrofon'), g, {
    ara: (m) => { g.value = m; sayacGuncelle(); },
    son: (m) => { g.value = m; sayacGuncelle(); if (m.trim()) $('#istek-formu').requestSubmit(); },
    hata: (m) => istekDurumu(m, 'hata')
  });

  kimlik.dinle((k) => { if (k) oturumAc(k); else oturumKapat(); });
  const { mod } = await kimlik.baslat(YAP);
  if (!kimlik.kullanici()) girisEkrani(mod);
  document.documentElement.classList.add('hazir');
}

baslat();

// Testler ve hata ayıklama için küçük bir pencere (durumu değiştirmez).
window.ebru = { durum: () => structuredClone(S.kutular) };
