// Kutu çizicileri. Her tür, doğrulanmış tanımı alır ve DOM'u yalnızca createElement/textContent
// ile kurar: yapay zekâdan ya da kullanıcıdan gelen hiçbir metin HTML olarak yorumlanmaz.
import { ikon } from './ikonlar.js';
import { havaGetir, kurGetir, kurSerisi, havaKodu, namazGetir, depremGetir } from './veri.js';
import { hesapla } from './hesap.js';
import { PARALAR } from './sehirler.js';
import { gununSozu } from './atasozleri.js';
import { AY_ADLARI, GUN_ADLARI, gunAnahtari } from './metin.js';

const rastgele = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const gecenSure = (ms) => { const d = Math.max(0, Math.round(ms / 6e4)); if (d < 1) return 'az önce'; if (d < 60) return `${d} dk önce`; const sa = Math.round(d / 60); if (sa < 48) return `${sa} sa önce`; return `${Math.round(sa / 24)} gün önce`; };
import { GUN_KODLARI } from './katalog.js';

// ---------- küçük DOM yardımcısı ----------
export function el(etiket, ozellik = {}, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'sinif') e.className = v;
    else if (k === 'metin') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'stil') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of cocuklar.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}

// DOM append(null) "null" metni yazar; bu yardımcılar boş çocukları atar.
const temiz = (c) => c.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false);
export const ekle = (ebeveyn, ...c) => ebeveyn.append(...temiz(c));
export const yenile = (ebeveyn, ...c) => ebeveyn.replaceChildren(...temiz(c));

const sayi = (n, basamak = 0) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: basamak, minimumFractionDigits: 0 }).format(n);
const para = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: n >= 100 ? 2 : 4, minimumFractionDigits: 2 }).format(n);
const ikiHane = (n) => String(n).padStart(2, '0');

function tarihYazi(d, saatli = true) {
  const s = `${d.getDate()} ${AY_ADLARI[d.getMonth()]} ${d.getFullYear()} ${GUN_ADLARI[d.getDay()]}`;
  return saatli ? `${s}, ${ikiHane(d.getHours())}:${ikiHane(d.getMinutes())}` : s;
}

function bekliyor(govde, metin = 'Yükleniyor') {
  yenile(govde, el('div', { sinif: 'k-bekle', role: 'status' }, el('span', { sinif: 'k-bekle-damla', 'aria-hidden': 'true' }), metin));
}

function hataGoster(govde, metin, yeniden) {
  yenile(govde, el('div', { sinif: 'k-hata', role: 'alert' },
    el('p', { metin }),
    yeniden ? el('button', { sinif: 'dugme dugme-kucuk', type: 'button', onclick: yeniden, metin: 'Yeniden dene' }) : null));
}

function kaynakSatiri(metin, eski) {
  return el('p', { sinif: `k-kaynak${eski ? ' k-eski' : ''}`, metin: eski ? `${metin} · bağlantı yok, son kayıtlı veri` : metin });
}

// ---------- türler ----------
const CIZICI = {
  not(govde, k, b) {
    if (b.onizleme) { ekle(govde, el('p', { sinif: 'k-not k-not-salt', metin: k.ayar.metin || 'Boş not. Saklayınca içine yazabilirsin.' })); return; }
    let zaman;
    const alan = el('textarea', {
      sinif: 'k-not', 'aria-label': `${k.baslik} içeriği`, placeholder: 'Buraya yaz…', maxlength: '1200',
      oninput: () => { clearTimeout(zaman); zaman = setTimeout(() => b.degisti({ ayar: { ...k.ayar, metin: alan.value } }), 500); }
    });
    alan.value = k.ayar.metin;
    ekle(govde, alan);
    return () => { clearTimeout(zaman); if (alan.value !== k.ayar.metin) b.degisti({ ayar: { ...k.ayar, metin: alan.value } }); };
  },

  liste(govde, k, b) {
    const maddeler = k.ayar.maddeler;
    const tamam = maddeler.filter((m) => m.tamam).length;
    const guncelle = (yeni) => b.degisti({ ayar: { ...k.ayar, maddeler: yeni } });
    const ul = el('ul', { sinif: 'k-liste' }, maddeler.map((m, i) => {
      const id = `${b.kimlik}-m${i}`;
      return el('li', { sinif: m.tamam ? 'bitti' : '' },
        el('input', { type: 'checkbox', id, checked: m.tamam, disabled: b.onizleme, onchange: (e) => guncelle(maddeler.map((x, j) => (j === i ? { ...x, tamam: e.target.checked } : x))) }),
        el('label', { for: id, metin: m.metin }),
        b.onizleme ? null : el('button', { type: 'button', sinif: 'k-madde-sil', 'aria-label': `${m.metin} maddesini sil`, onclick: () => guncelle(maddeler.filter((_, j) => j !== i)) }, ikon('kapat', { boyut: 14 })));
    }));
    ekle(govde, 
      maddeler.length ? el('p', { sinif: 'k-ozet', metin: `${tamam} / ${maddeler.length} tamamlandı` }) : el('p', { sinif: 'k-ozet', metin: 'Henüz madde yok.' }),
      ul);
    if (!b.onizleme) {
      const girdi = el('input', { type: 'text', sinif: 'k-madde-girdi', placeholder: 'Madde ekle ve Enter’a bas', maxlength: '90', 'aria-label': 'Yeni madde' });
      girdi.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && girdi.value.trim() && maddeler.length < 30) guncelle([...maddeler, { metin: girdi.value.trim(), tamam: false }]);
      });
      ekle(govde, girdi);
    }
  },

  geri_sayim(govde, k) {
    const hedef = new Date(k.ayar.tarih);
    const bas = k.ayar.baslangic ? new Date(k.ayar.baslangic) : null;
    const saatli = hedef.getHours() + hedef.getMinutes() > 0;
    const buyuk = el('span', { sinif: 'k-buyuk-sayi' });
    const birim = el('span', { sinif: 'k-birim' });
    const alt = el('p', { sinif: 'k-kaynak' });
    const cubuk = el('div', { sinif: 'k-ilerleme', role: 'progressbar', 'aria-label': 'Geçen süre', 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('span'));
    const etiket = k.ayar.etiket && k.ayar.etiket !== k.baslik ? el('p', { sinif: 'k-etiket', metin: k.ayar.etiket }) : null;
    ekle(govde, etiket, el('p', { sinif: 'k-sayac' }, buyuk, birim), bas ? cubuk : null, alt);
    const tikla = () => {
      const kalan = hedef - Date.now();
      const m = Math.abs(kalan);
      const g = Math.floor(m / 864e5), s = Math.floor((m % 864e5) / 36e5), d = Math.floor((m % 36e5) / 6e4);
      if (g >= 1) { buyuk.textContent = sayi(g); birim.textContent = kalan >= 0 ? ' gün kaldı' : ' gün geçti'; }
      else { buyuk.textContent = `${ikiHane(s)}:${ikiHane(d)}`; birim.textContent = kalan >= 0 ? ' saat kaldı' : ' önce doldu'; }
      alt.textContent = `${tarihYazi(hedef, saatli)}${g >= 1 && kalan > 0 ? ` · ${g} gün ${s} sa ${d} dk` : ''}`;
      if (bas) {
        const oran = Math.min(1, Math.max(0, (Date.now() - bas) / (hedef - bas || 1)));
        cubuk.firstChild.style.width = `${oran * 100}%`;
        cubuk.setAttribute('aria-valuenow', String(Math.round(oran * 100)));
      }
    };
    tikla();
    const z = setInterval(tikla, 15000);
    return () => clearInterval(z);
  },

  saat(govde, k) {
    const yerelTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const satirlar = k.ayar.sehirler.map((s) => {
      const saat = el('span', { sinif: 'k-saat-deger' });
      const fark = el('span', { sinif: 'k-saat-fark' });
      const sat = el('li', {}, el('span', { sinif: 'k-saat-ad', metin: s.ad }), saat, fark);
      return { s, saat, fark, sat };
    });
    ekle(govde, el('ul', { sinif: `k-saatler${k.ayar.sehirler.length > 1 ? ' coklu' : ''}` }, satirlar.map((x) => x.sat)));
    const ofset = (tz, an) => {
      const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(an);
      const v = Object.fromEntries(p.map((x) => [x.type, x.value]));
      return (Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute) - Math.floor(an / 6e4) * 6e4) / 36e5;
    };
    const tikla = () => {
      const an = new Date();
      const yerel = ofset(yerelTz, an);
      for (const x of satirlar) {
        x.saat.textContent = new Intl.DateTimeFormat('tr-TR', { timeZone: x.s.tz, hour: '2-digit', minute: '2-digit' }).format(an);
        const f = ofset(x.s.tz, an) - yerel;
        const saatDilim = Number(new Intl.DateTimeFormat('en-US', { timeZone: x.s.tz, hour: 'numeric', hourCycle: 'h23' }).format(an));
        const gece = saatDilim < 6 || saatDilim >= 20;
        x.fark.textContent = `${f === 0 ? 'senin saatin' : `${f > 0 ? '+' : '−'}${sayi(Math.abs(f), 1)} sa`}${gece ? ' · gece' : ''}`;
        x.sat.classList.toggle('gece', gece);
      }
    };
    tikla();
    const z = setInterval(tikla, 10000);
    return () => clearInterval(z);
  },

  hava(govde, k, b) {
    let iptal = false;
    const yukle = async () => {
      bekliyor(govde, `${k.ayar.sehir} için hava alınıyor`);
      try {
        const { veri, eski } = await havaGetir(k.ayar);
        if (iptal) return;
        const c = veri.current;
        const [aciklama, simge] = havaKodu(c.weather_code);
        const gunler = veri.daily.time.slice(0, k.ayar.tahmin_gun).map((t, i) => {
          const d = new Date(`${t}T12:00:00`);
          const [ac, sm] = havaKodu(veri.daily.weather_code[i]);
          return el('li', { title: `${tarihYazi(d, false)}: ${ac}, yağış olasılığı %${veri.daily.precipitation_probability_max?.[i] ?? '–'}` },
            el('span', { sinif: 'k-gun-ad', metin: i === 0 ? 'Bugün' : GUN_ADLARI[d.getDay()].slice(0, 3) }),
            ikon(sm, { boyut: 20, etiket: ac }),
            el('span', { sinif: 'k-gun-ust', metin: `${Math.round(veri.daily.temperature_2m_max[i])}°` }),
            el('span', { sinif: 'k-gun-alt', metin: `${Math.round(veri.daily.temperature_2m_min[i])}°` }));
        });
        yenile(govde, 
          el('div', { sinif: 'k-hava-simdi' },
            el('span', { sinif: 'k-hava-simge' }, ikon(simge === 'gunes' && !c.is_day ? 'ay' : simge, { boyut: 40, etiket: aciklama })),
            el('span', { sinif: 'k-buyuk-sayi', metin: `${Math.round(c.temperature_2m)}°` }),
            el('span', { sinif: 'k-hava-aciklama' }, el('strong', { metin: aciklama }), el('span', { metin: `Hissedilen ${Math.round(c.apparent_temperature)}° · Rüzgâr ${Math.round(c.wind_speed_10m)} km/sa · Nem %${c.relative_humidity_2m}` }))),
          k.ayar.tahmin_gun > 1 ? el('ul', { sinif: 'k-hava-gunler' }, gunler) : null,
          kaynakSatiri('Open-Meteo', eski));
      } catch (e) {
        if (iptal) return;
        hataGoster(govde, e.message === 'konum-yok' ? `“${k.ayar.sehir}” adında bir yer bulunamadı. Kutuyu geliştirip şehri değiştir.` : 'Hava verisi alınamadı. Bağlantını kontrol et.', yukle);
      }
    };
    yukle();
    const z = b.onizleme ? null : setInterval(yukle, 20 * 6e4);
    return () => { iptal = true; clearInterval(z); };
  },

  doviz(govde, k, b) {
    let iptal = false;
    const { karsi, paralar } = k.ayar;
    const yukle = async () => {
      bekliyor(govde, 'Kurlar alınıyor');
      try {
        const { veri, eski } = await kurGetir(k.ayar);
        if (iptal) return;
        let miktar = k.ayar.miktar;
        const satirlar = paralar.map((p) => {
          const oran = veri.rates[p] ? 1 / veri.rates[p] : null; // 1 p = oran karsi
          const deger = el('span', { sinif: 'k-kur-deger' });
          const egilim = el('span', { sinif: 'k-kur-egilim' });
          const yaz = () => { deger.textContent = oran ? `${para(miktar * oran)} ${PARALAR[karsi]?.sembol ?? karsi}` : '–'; };
          yaz();
          if (!b.onizleme && oran) {
            kurSerisi({ karsi, para: p }).then(({ veri: s }) => { if (!iptal) egilim.replaceChildren(...egilimCiz(s, karsi)); }).catch(() => {});
          }
          return { yaz, li: el('li', {}, el('span', { sinif: 'k-kur-ad' }, el('strong', { metin: `${sayi(miktar, 2)} ${p}` }), el('span', { metin: PARALAR[p]?.ad ?? p })), deger, egilim) };
        });
        const girdi = el('input', { type: 'number', min: '0', step: 'any', value: String(miktar), sinif: 'k-kur-miktar', 'aria-label': 'Çevrilecek miktar', disabled: b.onizleme });
        girdi.addEventListener('input', () => {
          const n = Number(girdi.value);
          if (n >= 0 && Number.isFinite(n)) {
            miktar = n;
            satirlar.forEach((s, i) => { s.li.querySelector('strong').textContent = `${sayi(miktar, 2)} ${paralar[i]}`; s.yaz(); });
          }
        });
        girdi.addEventListener('change', () => { if (miktar > 0) b.degisti({ ayar: { ...k.ayar, miktar } }); });
        yenile(govde, 
          el('label', { sinif: 'k-kur-cevir' }, 'Miktar', girdi),
          el('ul', { sinif: 'k-kurlar' }, satirlar.map((s) => s.li)),
          kaynakSatiri(`Avrupa Merkez Bankası, ${veri.date ?? ''}`, eski));
      } catch {
        if (!iptal) hataGoster(govde, 'Kurlar alınamadı. Bağlantını kontrol et.', yukle);
      }
    };
    yukle();
    return () => { iptal = true; };
  },

  aliskanlik(govde, k, b) {
    const isaret = new Set(k.durum?.isaretler ?? []);
    const n = k.ayar.gun_sayisi;
    const bugun = new Date(); bugun.setHours(12, 0, 0, 0);
    const gunler = [];
    for (let i = n - 1; i >= 0; i--) { const d = new Date(bugun); d.setDate(d.getDate() - i); gunler.push(d); }
    let seri = 0;
    for (let i = gunler.length - 1; i >= 0; i--) {
      const a = gunAnahtari(gunler[i]);
      if (isaret.has(a)) seri++;
      else if (i === gunler.length - 1) continue; // bugün henüz işaretlenmediyse zincir kopmuş sayılmaz
      else break;
    }
    const toplam = gunler.filter((d) => isaret.has(gunAnahtari(d))).length;
    const izgara = el('div', { sinif: 'k-zincir', role: 'group', 'aria-label': `${k.ayar.ad}: son ${n} gün` }, gunler.map((d, i) => {
      const a = gunAnahtari(d);
      const dolu = isaret.has(a);
      return el('button', {
        type: 'button', sinif: `k-zincir-gun${dolu ? ' dolu' : ''}${i === gunler.length - 1 ? ' bugun' : ''}`, disabled: b.onizleme,
        'aria-pressed': String(dolu), 'aria-label': `${tarihYazi(d, false)}${dolu ? ', yapıldı' : ''}`, title: tarihYazi(d, false),
        onclick: () => {
          const yeni = new Set(isaret);
          if (dolu) yeni.delete(a); else yeni.add(a);
          b.degisti({ durum: { ...k.durum, isaretler: [...yeni].sort().slice(-400) } });
        }
      });
    }));
    ekle(govde, 
      el('p', { sinif: 'k-sayac' }, el('span', { sinif: 'k-buyuk-sayi', metin: sayi(seri) }), el('span', { sinif: 'k-birim', metin: ' gün üst üste' })),
      izgara,
      el('p', { sinif: 'k-kaynak', metin: `Son ${n} günde ${toplam} gün · bir güne dokunarak işaretle` }));
  },

  su(govde, k, b) {
    const bugun = gunAnahtari(new Date());
    const icilen = k.durum?.tarih === bugun ? k.durum.sayi : 0;
    const hedef = k.ayar.hedef_bardak;
    const ayarla = (s) => b.degisti({ durum: { tarih: bugun, sayi: Math.max(0, Math.min(30, s)) } });
    ekle(govde, 
      el('p', { sinif: 'k-sayac' },
        el('span', { sinif: 'k-buyuk-sayi', metin: `${icilen}` }),
        el('span', { sinif: 'k-birim', metin: ` / ${hedef} bardak · ${sayi((icilen * k.ayar.bardak_ml) / 1000, 2)} L` })),
      el('div', { sinif: 'k-bardaklar', 'aria-hidden': 'true' }, Array.from({ length: hedef }, (_, i) => el('span', { sinif: i < icilen ? 'dolu' : '' }, ikon(i < icilen ? 'bardakDolu' : 'bardak', { boyut: 22 })))),
      b.onizleme ? null : el('div', { sinif: 'k-dugmeler' },
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk', onclick: () => ayarla(icilen - 1), disabled: icilen === 0, 'aria-label': 'Bir bardak çıkar' }, ikon('eksi', { boyut: 16 })),
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', onclick: () => ayarla(icilen + 1) }, ikon('arti', { boyut: 16 }), 'Bir bardak içtim')));
  },

  pomodoro(govde, k, b) {
    const durum = POMODORO.get(b.kimlik) ?? { kip: 'calisma', bitis: null, kalan: k.ayar.calisma_dk * 6e4 };
    POMODORO.set(b.kimlik, durum);
    const toplamMs = () => (durum.kip === 'calisma' ? k.ayar.calisma_dk : k.ayar.mola_dk) * 6e4;
    const C = 2 * Math.PI * 44;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'k-halka'); svg.setAttribute('aria-hidden', 'true');
    const iz = document.createElementNS(ns, 'circle'); Object.entries({ cx: 50, cy: 50, r: 44, class: 'k-halka-iz' }).forEach(([a, v]) => iz.setAttribute(a, v));
    const yay = document.createElementNS(ns, 'circle'); Object.entries({ cx: 50, cy: 50, r: 44, class: 'k-halka-yay', 'stroke-dasharray': C, transform: 'rotate(-90 50 50)' }).forEach(([a, v]) => yay.setAttribute(a, v));
    svg.append(iz, yay);
    const zaman = el('span', { sinif: 'k-pomo-zaman', role: 'timer', 'aria-live': 'off' });
    const kip = el('span', { sinif: 'k-pomo-kip' });
    const oynat = el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', disabled: b.onizleme });
    const sifirla = el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': 'Sıfırla', disabled: b.onizleme }, ikon('sifirla', { boyut: 16 }));
    const bugun = gunAnahtari(new Date());
    const tamamlanan = k.durum?.tarih === bugun ? k.durum.sayi : 0;
    ekle(govde, el('div', { sinif: 'k-pomo' }, el('div', { sinif: 'k-pomo-kadran' }, svg, el('div', {}, zaman, kip))),
      el('div', { sinif: 'k-dugmeler' }, oynat, sifirla),
      el('p', { sinif: 'k-kaynak', metin: `${k.ayar.calisma_dk} dk odak, ${k.ayar.mola_dk} dk mola · bugün ${tamamlanan} oturum` }));
    const kalan = () => (durum.bitis ? Math.max(0, durum.bitis - Date.now()) : durum.kalan);
    const ciz = () => {
      const m = kalan();
      zaman.textContent = `${ikiHane(Math.floor(m / 6e4))}:${ikiHane(Math.floor((m % 6e4) / 1000))}`;
      kip.textContent = durum.kip === 'calisma' ? 'Odak' : 'Mola';
      yay.setAttribute('stroke-dashoffset', String(C * (1 - m / toplamMs())));
      oynat.replaceChildren(ikon(durum.bitis ? 'durdur' : 'oynat', { boyut: 16 }), durum.bitis ? 'Duraklat' : 'Başlat');
      svg.classList.toggle('mola', durum.kip === 'mola');
      if (durum.bitis && m === 0) {
        if (durum.kip === 'calisma') b.degisti({ durum: { tarih: bugun, sayi: tamamlanan + 1 } });
        durum.kip = durum.kip === 'calisma' ? 'mola' : 'calisma';
        durum.bitis = null; durum.kalan = toplamMs();
        cin();
        ciz();
      }
    };
    oynat.addEventListener('click', () => {
      if (durum.bitis) { durum.kalan = kalan(); durum.bitis = null; } else durum.bitis = Date.now() + durum.kalan;
      ciz();
    });
    sifirla.addEventListener('click', () => { durum.kip = 'calisma'; durum.bitis = null; durum.kalan = k.ayar.calisma_dk * 6e4; ciz(); });
    ciz();
    const z = setInterval(ciz, 500);
    return () => clearInterval(z);
  },

  hedef(govde, k, b) {
    const { hedef_deger: hedef, birim } = k.ayar;
    const mevcut = Math.min(k.ayar.mevcut, hedef * 10);
    const oran = Math.min(1, mevcut / hedef);
    const adim = hedef <= 50 ? 1 : hedef <= 500 ? 5 : 10 ** Math.max(1, Math.floor(Math.log10(hedef)) - 1);
    const degistir = (yeni) => b.degisti({ ayar: { ...k.ayar, mevcut: Math.max(0, Math.round(yeni * 100) / 100) } });
    ekle(govde, 
      el('p', { sinif: 'k-sayac' }, el('span', { sinif: 'k-buyuk-sayi', metin: sayi(mevcut, 2) }), el('span', { sinif: 'k-birim', metin: ` / ${sayi(hedef, 2)} ${birim}` })),
      el('div', { sinif: 'k-ilerleme', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(oran * 100)), 'aria-label': k.ayar.ad },
        el('span', { stil: { width: `${oran * 100}%` } })),
      el('p', { sinif: 'k-kaynak', metin: oran >= 1 ? 'Hedefe ulaştın.' : `%${sayi(oran * 100)} · ${sayi(hedef - mevcut, 2)} ${birim} kaldı` }),
      b.onizleme ? null : el('div', { sinif: 'k-dugmeler' },
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': `${adim} azalt`, onclick: () => degistir(mevcut - adim) }, ikon('eksi', { boyut: 16 })),
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', onclick: () => degistir(mevcut + adim) }, ikon('arti', { boyut: 16 }), `${sayi(adim)} ${birim}`.trim())));
  },

  baglantilar(govde, k, b) {
    ekle(govde, el('ul', { sinif: 'k-baglantilar' }, k.ayar.ogeler.map((o) => {
      let alan = '';
      try { alan = new URL(o.url).hostname.replace(/^www\./, ''); } catch { /* doğrulayıcı zaten eler */ }
      return el('li', {}, el('a', { href: o.url, target: '_blank', rel: 'noopener noreferrer', tabindex: b.onizleme ? '-1' : null },
        el('span', { sinif: 'k-bag-harf', 'aria-hidden': 'true', metin: (o.ad[0] ?? '?').toLocaleUpperCase('tr-TR') }),
        el('span', { sinif: 'k-bag-metin' }, el('strong', { metin: o.ad }), el('span', { metin: alan }))));
    })));
  },

  soz(govde, k) {
    const gunluk = k.ayar.kip === 'gunluk';
    ekle(govde, el('blockquote', { sinif: 'k-soz' },
      el('p', { metin: gunluk ? gununSozu() : k.ayar.metin }),
      el('footer', { metin: gunluk ? 'Atasözü · her gün değişir' : (k.ayar.kaynak || 'Söz') })));
  },

  ders_programi(govde, k) {
    const dersler = k.ayar.dersler;
    if (!dersler.length) {
      ekle(govde, el('p', { sinif: 'k-bos', metin: 'Program boş. Kutuyu seçip “Salı 10:00 Fizik ekle” gibi yazarak ders ekleyebilirsin.' }));
      return;
    }
    const kullanilan = GUN_KODLARI.filter((g, i) => i < 5 || dersler.some((d) => d.gun === g));
    const bugunKod = GUN_KODLARI[(new Date().getDay() + 6) % 7];
    const simdi = `${ikiHane(new Date().getHours())}:${ikiHane(new Date().getMinutes())}`;
    const siradaki = dersler.filter((d) => d.gun === bugunKod && d.saat >= simdi).sort((a, b) => a.saat.localeCompare(b.saat))[0];
    ekle(govde, el('div', { sinif: 'k-program', stil: { gridTemplateColumns: `repeat(${kullanilan.length}, minmax(0, 1fr))` } },
      kullanilan.map((g) => el('section', { sinif: g === bugunKod ? 'bugun' : '', 'aria-label': GUN_ADLARI[(GUN_KODLARI.indexOf(g) + 1) % 7] },
        el('h4', { metin: GUN_ADLARI[(GUN_KODLARI.indexOf(g) + 1) % 7].slice(0, 3) }),
        dersler.filter((d) => d.gun === g).sort((a, b) => a.saat.localeCompare(b.saat)).map((d) =>
          el('p', { sinif: `k-ders${d === siradaki ? ' siradaki' : ''}` }, el('time', { metin: d.saat }), el('span', { metin: d.ad }), d.yer ? el('small', { metin: d.yer }) : null))))));
  },

  grafik(govde, k, b) {
    const { veriler, birim, grafik_turu: tur } = k.ayar;
    let tabloAcik = false;
    const kutuGovde = el('div', { sinif: 'k-grafik' });
    const anahtar = el('button', { type: 'button', sinif: 'dugme dugme-kucuk k-tablo-dugme', 'aria-pressed': 'false', disabled: b.onizleme }, ikon('tablo', { boyut: 14 }), 'Tablo');
    const ciz = () => {
      anahtar.setAttribute('aria-pressed', String(tabloAcik));
      if (tabloAcik) {
        kutuGovde.replaceChildren(el('table', { sinif: 'k-tablo' },
          el('thead', {}, el('tr', {}, el('th', { scope: 'col', metin: 'Etiket' }), el('th', { scope: 'col', metin: birim ? `Değer (${birim})` : 'Değer' }))),
          el('tbody', {}, veriler.map((v) => el('tr', {}, el('th', { scope: 'row', metin: v.etiket }), el('td', { metin: sayi(v.deger, 2) }))))));
      } else {
        const g = Math.max(160, kutuGovde.clientWidth || 320), y = Math.max(80, kutuGovde.clientHeight || 150);
        kutuGovde.replaceChildren(grafikSvg(veriler, tur, birim, k.baslik, g, y));
      }
    };
    anahtar.addEventListener('click', () => { tabloAcik = !tabloAcik; ciz(); });
    ekle(govde, kutuGovde, el('div', { sinif: 'k-grafik-alt' }, el('span', { sinif: 'k-kaynak', metin: birim ? `Birim: ${birim}` : 'Kendi verin' }), anahtar));
    // Grafik kutunun gerçek boyutunda çizilir; yazılar büzülmez.
    let son = '';
    const ro = new ResizeObserver(() => {
      const boyut = `${kutuGovde.clientWidth}x${kutuGovde.clientHeight}`;
      if (boyut !== son && !tabloAcik) { son = boyut; ciz(); }
    });
    ro.observe(kutuGovde);
    ciz();
    return () => ro.disconnect();
  }
};

Object.assign(CIZICI, {
  takvim(govde, k, b) {
    const bugun = new Date();
    let ay = new Date(bugun.getFullYear(), bugun.getMonth(), 1);
    let secili = gunAnahtari(bugun);
    const notlar = k.ayar.notlar;
    const baslik = el('span', { sinif: 'k-takvim-ay' });
    const izgara = el('div', { sinif: 'k-takvim-izgara', role: 'grid' });
    const notAlani = el('div', { sinif: 'k-takvim-not' });
    const ciz = () => {
      baslik.textContent = `${AY_ADLARI[ay.getMonth()]} ${ay.getFullYear()}`;
      const ilkGun = (ay.getDay() + 6) % 7;
      const gunSayisi = new Date(ay.getFullYear(), ay.getMonth() + 1, 0).getDate();
      const hucreler = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((g) => el('span', { sinif: 'k-takvim-gunadi', metin: g }));
      for (let i = 0; i < ilkGun; i++) hucreler.push(el('span'));
      for (let g = 1; g <= gunSayisi; g++) {
        const d = new Date(ay.getFullYear(), ay.getMonth(), g);
        const a = gunAnahtari(d);
        const not = notlar.filter((n) => n.tarih === a);
        hucreler.push(el('button', {
          type: 'button', sinif: `k-takvim-gun${a === gunAnahtari(bugun) ? ' bugun' : ''}${not.length ? ' notlu' : ''}${a === secili ? ' secili' : ''}`,
          'aria-label': `${g} ${AY_ADLARI[ay.getMonth()]}${not.length ? `, ${not.map((n) => n.metin).join(', ')}` : ''}`, tabindex: b.onizleme ? '-1' : null,
          metin: String(g), onclick: () => { secili = a; ciz(); }
        }));
      }
      izgara.replaceChildren(...hucreler);
      const o = notlar.filter((n) => n.tarih === secili);
      const [y, m, g] = secili.split('-').map(Number);
      const yaklasan = notlar.filter((n) => n.tarih >= gunAnahtari(bugun)).sort((p, q) => p.tarih.localeCompare(q.tarih))[0];
      yenile(notAlani,
        el('p', { sinif: 'k-kaynak', metin: o.length ? `${g} ${AY_ADLARI[m - 1]}: ${o.map((n) => n.metin).join(' · ')}` : yaklasan ? `Yaklaşan: ${Number(yaklasan.tarih.slice(8))} ${AY_ADLARI[Number(yaklasan.tarih.slice(5, 7)) - 1]} · ${yaklasan.metin}` : 'Bir güne not eklemek için kutuyu geliştir: “15 Ocak sınav ekle”.' }),
        b.onizleme ? null : (() => {
          const girdi = el('input', { type: 'text', sinif: 'k-madde-girdi', maxlength: '60', placeholder: `${g} ${AY_ADLARI[m - 1]} için not ekle`, 'aria-label': 'Seçili güne not' });
          girdi.addEventListener('keydown', (e) => { if (e.key === 'Enter' && girdi.value.trim()) b.degisti({ ayar: { ...k.ayar, notlar: [...notlar, { tarih: secili, metin: girdi.value.trim() }].slice(-60) } }); });
          return girdi;
        })());
    };
    const gec = (n) => { ay = new Date(ay.getFullYear(), ay.getMonth() + n, 1); ciz(); };
    ekle(govde, el('div', { sinif: 'k-takvim-ust' },
      el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'aria-label': 'Önceki ay', onclick: () => gec(-1), metin: '‹' }),
      baslik,
      el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'aria-label': 'Sonraki ay', onclick: () => gec(1), metin: '›' })),
    izgara, notAlani);
    ciz();
  },

  hesap_makinesi(govde, k, b) {
    let ifade = '';
    let sonuc = '';
    const ekran = el('output', { sinif: 'k-hesap-ekran', 'aria-live': 'polite' });
    const ust = el('span', { sinif: 'k-hesap-ifade' });
    const ciz = () => { ust.textContent = ifade || ' '; ekran.textContent = sonuc !== '' ? sonuc : (ifade ? '' : '0'); };
    const bas = (t) => {
      if (t === 'C') { ifade = ''; sonuc = ''; }
      else if (t === '⌫') { ifade = ifade.slice(0, -1); }
      else if (t === '=') {
        try { sonuc = sayi(hesapla(ifade), 10); } catch (e) { sonuc = e.message === 'sifir' ? 'Sıfıra bölünmez' : 'Hatalı ifade'; }
        return ciz();
      } else { if (sonuc !== '' && /[0-9.,(]/.test(t) && !/[+\-×÷%]$/.test(ifade)) ifade = ''; ifade = (ifade + t).slice(0, 60); }
      sonuc = '';
      ciz();
    };
    const tuslar = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', ',', '%', '='];
    const tablo = el('div', { sinif: 'k-hesap-tuslar' }, tuslar.map((t) => el('button', {
      type: 'button', sinif: `k-hesap-tus${/[÷×−+=]/.test(t) ? ' islem' : ''}${t === '=' ? ' esit' : ''}`, disabled: b.onizleme, metin: t, 'aria-label': { '÷': 'böl', '×': 'çarp', '−': 'eksi', '+': 'artı', '=': 'eşittir', C: 'temizle', '%': 'yüzde' }[t] ?? null,
      onclick: () => bas(t === '−' ? '−' : t)
    })));
    const kap = el('div', { sinif: 'k-hesap', tabindex: b.onizleme ? null : '0', 'aria-label': 'Hesap makinesi; klavyeden de yazabilirsin' }, el('div', { sinif: 'k-hesap-gosterge' }, ust, ekran), tablo);
    kap.addEventListener('keydown', (e) => {
      const harita = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C', '.': ',' };
      const t = harita[e.key] ?? (/^[0-9+%(),=]$/.test(e.key) ? e.key : null);
      if (t) { e.preventDefault(); e.stopPropagation(); bas(t); }
    });
    ekle(govde, kap);
    ciz();
  },

  zamanlayici(govde, k, b) {
    const durum = ZAMANLAYICI.get(b.kimlik) ?? { bitis: null, baslangic: null, birikim: 0, kalan: k.ayar.dakika * 6e4 };
    ZAMANLAYICI.set(b.kimlik, durum);
    const ileri = k.ayar.kip === 'ileri';
    const zaman = el('span', { sinif: 'k-pomo-zaman k-zaman-buyuk', role: 'timer' });
    const durumYazi = el('span', { sinif: 'k-pomo-kip' });
    const oynat = el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', disabled: b.onizleme });
    const sifir = el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': 'Sıfırla', disabled: b.onizleme }, ikon('sifirla', { boyut: 16 }));
    const calisiyor = () => (ileri ? durum.baslangic !== null : durum.bitis !== null);
    const deger = () => ileri ? durum.birikim + (durum.baslangic ? Date.now() - durum.baslangic : 0) : (durum.bitis ? Math.max(0, durum.bitis - Date.now()) : durum.kalan);
    const yaz = (ms) => { const s = Math.floor(ms / 1000); const sa = Math.floor(s / 3600); return `${sa ? `${sa}:` : ''}${ikiHane(Math.floor((s % 3600) / 60))}:${ikiHane(s % 60)}`; };
    const ciz = () => {
      const m = deger();
      zaman.textContent = yaz(m);
      oynat.replaceChildren(ikon(calisiyor() ? 'durdur' : 'oynat', { boyut: 16 }), calisiyor() ? 'Duraklat' : 'Başlat');
      durumYazi.textContent = ileri ? (calisiyor() ? 'Sayıyor' : 'Kronometre') : m === 0 ? 'Süre doldu' : calisiyor() ? 'Geri sayıyor' : 'Hazır';
      if (!ileri && durum.bitis && m === 0) { durum.bitis = null; durum.kalan = 0; cin(); ciz(); }
    };
    oynat.addEventListener('click', () => {
      if (ileri) { if (durum.baslangic) { durum.birikim += Date.now() - durum.baslangic; durum.baslangic = null; } else durum.baslangic = Date.now(); }
      else if (durum.bitis) { durum.kalan = deger(); durum.bitis = null; }
      else { if (durum.kalan === 0) durum.kalan = k.ayar.dakika * 6e4; durum.bitis = Date.now() + durum.kalan; }
      ciz();
    });
    sifir.addEventListener('click', () => { Object.assign(durum, { bitis: null, baslangic: null, birikim: 0, kalan: k.ayar.dakika * 6e4 }); ciz(); });
    ekle(govde, el('div', { sinif: 'k-zaman' }, zaman, durumYazi), el('div', { sinif: 'k-dugmeler' }, oynat, sifir));
    ciz();
    const z = setInterval(ciz, 250);
    return () => clearInterval(z);
  },

  harcama(govde, k, b) {
    const { kalemler, butce, para } = k.ayar;
    const toplam = kalemler.reduce((a, x) => a + x.tutar, 0);
    const p = (n) => `${sayi(n, 2)} ${para}`;
    const guncelle = (yeni) => b.degisti({ ayar: { ...k.ayar, kalemler: yeni } });
    const oran = butce ? Math.min(1, toplam / butce) : 0;
    ekle(govde,
      el('p', { sinif: 'k-sayac' }, el('span', { sinif: 'k-buyuk-sayi k-orta-sayi', metin: sayi(toplam, 2) }), el('span', { sinif: 'k-birim', metin: butce ? ` ${para} / ${sayi(butce, 2)} bütçe` : ` ${para} toplam` })),
      butce ? el('div', { sinif: `k-ilerleme${toplam > butce ? ' asildi' : ''}`, role: 'progressbar', 'aria-label': 'Bütçe kullanımı', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(oran * 100)) }, el('span', { stil: { width: `${oran * 100}%` } })) : null,
      butce ? el('p', { sinif: 'k-kaynak', metin: toplam > butce ? `Bütçe ${p(toplam - butce)} aşıldı` : `${p(butce - toplam)} kaldı` }) : null,
      el('ul', { sinif: 'k-liste k-harcamalar' }, [...kalemler].map((x, i) => [x, i]).reverse().map(([x, i]) => el('li', {},
        el('span', { sinif: 'k-harcama-ad', metin: x.ad }), el('span', { sinif: 'k-harcama-tutar', metin: p(x.tutar) }),
        b.onizleme ? null : el('button', { type: 'button', sinif: 'k-madde-sil', 'aria-label': `${x.ad} harcamasını sil`, onclick: () => guncelle(kalemler.filter((_, j) => j !== i)) }, ikon('kapat', { boyut: 14 }))))),
      b.onizleme ? null : (() => {
        const girdi = el('input', { type: 'text', sinif: 'k-madde-girdi', maxlength: '60', placeholder: 'Ör. “kahve 85” yazıp Enter’a bas', 'aria-label': 'Yeni harcama' });
        girdi.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter') return;
          const m = girdi.value.trim().match(/^(.*?)\s*(\d+(?:[.,]\d+)?)\s*(?:tl|₺|\$|€)?$/i);
          if (m && m[1]) guncelle([...kalemler, { ad: m[1].slice(0, 40), tutar: Number(m[2].replace(',', '.')) }].slice(-60));
          else girdi.setCustomValidity('Ad ve tutar yaz: “kahve 85”'), girdi.reportValidity(), girdi.setCustomValidity('');
        });
        return girdi;
      })());
  },

  sayac(govde, k, b) {
    const n = Number(k.durum?.sayi ?? 0);
    const { adim, hedef } = k.ayar;
    const ayarla = (v) => b.degisti({ durum: { ...k.durum, sayi: Math.max(0, v) } });
    ekle(govde,
      el('p', { sinif: 'k-sayac' }, el('span', { sinif: 'k-buyuk-sayi', metin: sayi(n) }), el('span', { sinif: 'k-birim', metin: hedef ? ` / ${sayi(hedef)}` : '' })),
      hedef ? el('div', { sinif: 'k-ilerleme', role: 'progressbar', 'aria-label': k.ayar.ad, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(Math.min(1, n / hedef) * 100)) }, el('span', { stil: { width: `${Math.min(1, n / hedef) * 100}%` } })) : null,
      b.onizleme ? null : el('div', { sinif: 'k-dugmeler' },
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': `${adim} azalt`, disabled: n === 0, onclick: () => ayarla(n - adim) }, ikon('eksi', { boyut: 16 })),
        el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', onclick: () => ayarla(n + adim) }, ikon('arti', { boyut: 16 }), adim > 1 ? `${adim}` : 'Bir tane daha'),
        n ? el('button', { type: 'button', sinif: 'dugme dugme-kucuk', 'aria-label': 'Sıfırla', onclick: () => ayarla(0) }, ikon('sifirla', { boyut: 16 })) : null));
  },

  kelime_karti(govde, k, b) {
    const kartlar = k.ayar.kartlar;
    let sira = Math.min(k.durum?.sira ?? 0, kartlar.length - 1);
    let arka = false;
    const kart = el('button', { type: 'button', sinif: 'k-kart', 'aria-live': 'polite', disabled: b.onizleme });
    const sayac = el('span', { sinif: 'k-kaynak' });
    const ciz = () => {
      const x = kartlar[sira];
      kart.classList.toggle('arka', arka);
      yenile(kart, el('span', { sinif: 'k-kart-yuz', metin: arka ? x.arka : x.on }), el('small', { metin: arka ? 'Anlamı · çevirmek için dokun' : 'Çevirmek için dokun' }));
      kart.setAttribute('aria-label', `${sira + 1}. kart: ${arka ? x.arka : x.on}. Çevirmek için tıkla.`);
      sayac.textContent = `${sira + 1} / ${kartlar.length}`;
    };
    const git = (n) => { sira = (sira + n + kartlar.length) % kartlar.length; arka = false; ciz(); if (!b.onizleme) b.sessiz?.({ durum: { ...k.durum, sira } }); };
    kart.addEventListener('click', () => { arka = !arka; ciz(); });
    ekle(govde, kart, el('div', { sinif: 'k-grafik-alt' },
      el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'aria-label': 'Önceki kart', disabled: b.onizleme, onclick: () => git(-1), metin: '‹' }),
      sayac,
      el('button', { type: 'button', sinif: 'dugme dugme-kucuk', disabled: b.onizleme, onclick: () => { sira = rastgele(kartlar.length); arka = false; ciz(); } }, 'Karıştır'),
      el('button', { type: 'button', sinif: 'dugme-simge dugme-simge-kucuk', 'aria-label': 'Sonraki kart', disabled: b.onizleme, onclick: () => git(1), metin: '›' })));
    ciz();
  },

  karar(govde, k, b) {
    const { kip, secenekler } = k.ayar;
    const sonuc = el('p', { sinif: 'k-karar-sonuc', 'aria-live': 'polite' });
    const liste = kip === 'secim' ? el('ul', { sinif: 'k-karar-liste' }, secenekler.map((x) => el('li', { metin: x }))) : null;
    const ZAR = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    let calisiyor = false;
    const at = () => {
      if (calisiyor) return;
      if (kip === 'secim' && secenekler.length < 2) { sonuc.textContent = 'En az iki seçenek ekle: kutuyu geliştirip “pizza, makarna ekle” yaz.'; return; }
      calisiyor = true;
      const n = kip === 'secim' ? secenekler.length : kip === 'zar' ? 6 : 2;
      const hedef = rastgele(n);
      const goster = (i) => {
        if (kip === 'zar') sonuc.textContent = `${ZAR[i]} ${i + 1}`;
        else if (kip === 'yazitura') sonuc.textContent = i ? 'Tura' : 'Yazı';
        else { sonuc.textContent = secenekler[i]; liste?.querySelectorAll('li').forEach((li, j) => li.classList.toggle('secili', j === i)); }
      };
      const adimlar = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 10;
      let a = 0;
      const tur = () => {
        if (a < adimlar) { goster((hedef + a + 1) % n); a++; setTimeout(tur, 60 + a * 18); }
        else { goster(hedef); sonuc.classList.add('kesin'); calisiyor = false; }
      };
      sonuc.classList.remove('kesin');
      tur();
    };
    ekle(govde, liste, sonuc, el('div', { sinif: 'k-dugmeler' }, el('button', { type: 'button', sinif: 'dugme dugme-kucuk dugme-renkli', disabled: b.onizleme, onclick: at }, kip === 'zar' ? 'Zar at' : kip === 'yazitura' ? 'Para at' : 'Benim yerime seç')));
    sonuc.textContent = kip === 'secim' ? (secenekler.length ? 'Kararsız mısın? Bir dokunuş yeter.' : 'Henüz seçenek yok.') : '?';
  },

  namaz(govde, k, b) {
    let iptal = false;
    const ADLAR = [['Fajr', 'İmsak'], ['Sunrise', 'Güneş'], ['Dhuhr', 'Öğle'], ['Asr', 'İkindi'], ['Maghrib', 'Akşam'], ['Isha', 'Yatsı']];
    let veri = null, eski = false, sayacEl = null, satirlar = [];
    const tikla = () => {
      if (!veri || !sayacEl) return;
      const simdi = new Date();
      const vakitler = ADLAR.map(([a, ad]) => { const [s, d] = veri.timings[a].slice(0, 5).split(':').map(Number); const t = new Date(simdi); t.setHours(s, d, 0, 0); return { ad, t }; });
      let sira = vakitler.findIndex((v) => v.t > simdi);
      const sonraki = sira >= 0 ? vakitler[sira] : { ad: 'İmsak', t: new Date(vakitler[0].t.getTime() + 864e5) };
      const kalan = sonraki.t - simdi;
      sayacEl.textContent = `${sonraki.ad} vaktine ${Math.floor(kalan / 36e5) ? `${Math.floor(kalan / 36e5)} sa ` : ''}${Math.floor((kalan % 36e5) / 6e4)} dk`;
      satirlar.forEach((li, i) => li.classList.toggle('siradaki', i === sira));
    };
    const yukle = async () => {
      bekliyor(govde, `${k.ayar.sehir} vakitleri alınıyor`);
      try {
        ({ veri, eski } = await namazGetir(k.ayar));
        veri = veri.data;
        if (iptal) return;
        sayacEl = el('p', { sinif: 'k-namaz-kalan' });
        satirlar = ADLAR.map(([a, ad]) => el('li', {}, el('span', { metin: ad }), el('time', { metin: veri.timings[a].slice(0, 5) })));
        yenile(govde, sayacEl, el('ul', { sinif: 'k-namaz' }, satirlar), kaynakSatiri(`Diyanet yöntemi · Aladhan${veri.date?.hijri ? ` · ${veri.date.hijri.day} ${veri.date.hijri.month.en} ${veri.date.hijri.year}` : ''}`, eski));
        tikla();
      } catch (e) {
        if (!iptal) hataGoster(govde, e.message === 'konum-yok' ? `“${k.ayar.sehir}” bulunamadı. Kutuyu geliştirip şehri değiştir.` : 'Vakitler alınamadı. Bağlantını kontrol et.', yukle);
      }
    };
    yukle();
    const z = setInterval(tikla, 30000);
    return () => { iptal = true; clearInterval(z); };
  },

  deprem(govde, k) {
    let iptal = false;
    const yukle = async () => {
      bekliyor(govde, 'Son depremler alınıyor');
      try {
        const { veri, eski } = await depremGetir(k.ayar);
        if (iptal) return;
        const olaylar = veri.features ?? [];
        yenile(govde,
          olaylar.length ? el('ul', { sinif: 'k-deprem' }, olaylar.map((o) => {
            const b = o.properties.mag;
            return el('li', {},
              el('span', { sinif: `k-deprem-buyukluk${b >= 5 ? ' guclu' : b >= 4 ? ' orta' : ''}`, metin: sayi(b, 1), 'aria-label': `Büyüklük ${sayi(b, 1)}` }),
              el('span', { sinif: 'k-deprem-yer' }, el('strong', { metin: String(o.properties.place ?? 'Bilinmeyen konum').replace(/, Turkey$/, '') }), el('span', { metin: `${gecenSure(Date.now() - o.properties.time)} · ${Math.round(o.geometry?.coordinates?.[2] ?? 0)} km derinlik` })));
          })) : el('p', { sinif: 'k-bos', metin: `Son 30 günde ${sayi(k.ayar.en_az, 1)} ve üzeri deprem yok.` }),
          kaynakSatiri(`USGS · ${sayi(k.ayar.en_az, 1)} ve üzeri`, eski));
      } catch {
        if (!iptal) hataGoster(govde, 'Deprem verisi alınamadı. Bağlantını kontrol et.', yukle);
      }
    };
    yukle();
    const z = setInterval(yukle, 5 * 6e4);
    return () => { iptal = true; clearInterval(z); };
  },

  serbest(govde, k) {
    for (const blok of k.ayar.bloklar) {
      const { tip, metin, maddeler = [], deger, hedef, birim = '', url } = blok;
      switch (tip) {
        case 'baslik': ekle(govde, el('h4', { sinif: 'k-s-baslik', metin })); break;
        case 'paragraf': ekle(govde, el('p', { sinif: 'k-s-paragraf', metin })); break;
        case 'alinti': ekle(govde, el('blockquote', { sinif: 'k-soz k-s-alinti' }, el('p', { metin }))); break;
        case 'liste': ekle(govde, metin ? el('p', { sinif: 'k-s-etiket', metin }) : null, el('ul', { sinif: 'k-s-liste' }, maddeler.map((m) => el('li', { metin: m })))); break;
        case 'numarali': ekle(govde, metin ? el('p', { sinif: 'k-s-etiket', metin }) : null, el('ol', { sinif: 'k-s-liste' }, maddeler.map((m) => el('li', { metin: m })))); break;
        case 'yapilacak': ekle(govde, metin ? el('p', { sinif: 'k-s-etiket', metin }) : null, el('ul', { sinif: 'k-s-yapilacak' }, maddeler.map((m) => el('li', { metin: m })))); break;
        case 'etiketler': ekle(govde, el('p', { sinif: 'k-s-etiketler' }, maddeler.map((m) => el('span', { metin: m })))); break;
        case 'sayi': ekle(govde, el('p', { sinif: 'k-sayac k-s-sayi' }, el('span', { sinif: 'k-buyuk-sayi k-orta-sayi', metin: sayi(deger, 2) }), el('span', { sinif: 'k-birim', metin: ` ${birim}${metin ? ` · ${metin}` : ''}` }))); break;
        case 'ilerleme': {
          const oran = hedef ? Math.min(1, Math.max(0, deger / hedef)) : 0;
          ekle(govde, el('p', { sinif: 'k-s-etiket', metin: `${metin ?? ''} · ${sayi(deger, 2)} / ${sayi(hedef, 2)} ${birim}`.replace(/^ · /, '') }),
            el('div', { sinif: 'k-ilerleme', role: 'progressbar', 'aria-label': metin ?? 'İlerleme', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(oran * 100)) }, el('span', { stil: { width: `${oran * 100}%` } })));
          break;
        }
        case 'baglanti': ekle(govde, el('p', { sinif: 'k-s-baglanti' }, el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', metin: metin }))); break;
        case 'ayrac': ekle(govde, el('hr', { sinif: 'k-s-ayrac' })); break;
      }
    }
  }
});

const ZAMANLAYICI = new Map();
const POMODORO = new Map();

function cin() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = new AC();
    const o = ac.createOscillator(); const g = ac.createGain();
    o.frequency.value = 660; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, ac.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 1.2);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 1.3);
  } catch { /* ses yoksa sessiz geç */ }
}

// 30 günlük kur eğilimi: tek seri, 2px çizgi, eksen yok; değişim yüzdesi metin olarak yanında.
function egilimCiz(seri, karsi) {
  const tarihler = Object.keys(seri.rates ?? {}).sort();
  const degerler = tarihler.map((t) => seri.rates[t][karsi]).filter(Number.isFinite);
  if (degerler.length < 2) return [];
  const en = Math.min(...degerler), eb = Math.max(...degerler);
  const G = 64, Y = 20;
  const noktalar = degerler.map((v, i) => `${(i / (degerler.length - 1)) * G},${Y - 2 - ((v - en) / (eb - en || 1)) * (Y - 4)}`).join(' ');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${G} ${Y}`); svg.setAttribute('width', G); svg.setAttribute('height', Y); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'polyline');
  p.setAttribute('points', noktalar); p.setAttribute('class', 'k-egilim-cizgi');
  svg.append(p);
  const degisim = ((degerler.at(-1) - degerler[0]) / degerler[0]) * 100;
  return [svg, el('span', { sinif: 'k-egilim-yuzde', metin: `${degisim >= 0 ? '+' : '−'}%${sayi(Math.abs(degisim), 1)}`, title: '30 günlük değişim' })];
}

// Küçük grafik: ince işaretler, 4px yuvarlak uç, taban çizgisinde başlayan çubuklar, seçici etiketler.
function grafikSvg(veriler, tur, birim, baslik, G = 320, Y = 160) {
  const ns = 'http://www.w3.org/2000/svg';
  const sol = 4, sag = 4, ust = 18, alt = 20;
  const en = Math.min(0, ...veriler.map((v) => v.deger));
  const eb = Math.max(0, ...veriler.map((v) => v.deger)) || 1;
  const yx = (v) => ust + (1 - (v - en) / (eb - en)) * (Y - ust - alt);
  const genis = (G - sol - sag) / veriler.length;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${G} ${Y}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${baslik}: ${veriler.map((v) => `${v.etiket} ${sayi(v.deger, 2)}`).join(', ')}${birim ? ` ${birim}` : ''}`);
  svg.setAttribute('class', `k-grafik-svg ${tur}`);
  const yap = (ad, oz) => { const e = document.createElementNS(ns, ad); for (const [a, v] of Object.entries(oz)) e.setAttribute(a, v); return e; };
  svg.append(yap('line', { x1: sol, x2: G - sag, y1: yx(0), y2: yx(0), class: 'k-taban' }));
  const ipucu = el('div', { sinif: 'k-ipucu', role: 'status' });
  const enYuksek = veriler.reduce((a, v, i) => (v.deger > veriler[a].deger ? i : a), 0);
  const goster = (i, x) => {
    const v = veriler[i];
    ipucu.textContent = `${v.etiket}: ${sayi(v.deger, 2)}${birim ? ` ${birim}` : ''}`;
    ipucu.style.left = `${(x / G) * 100}%`;
    ipucu.classList.add('acik');
    svg.querySelectorAll('.k-isaret').forEach((m, j) => m.classList.toggle('vurgu', j === i));
  };
  const gizle = () => { ipucu.classList.remove('acik'); svg.querySelectorAll('.k-isaret').forEach((m) => m.classList.remove('vurgu')); };
  if (tur === 'cizgi') {
    const xs = veriler.map((_, i) => sol + genis * (i + 0.5));
    svg.append(yap('polyline', { points: veriler.map((v, i) => `${xs[i]},${yx(v.deger)}`).join(' '), class: 'k-cizgi' }));
    veriler.forEach((v, i) => svg.append(yap('circle', { cx: xs[i], cy: yx(v.deger), r: 4, class: 'k-isaret' })));
  } else {
    const bw = Math.max(4, Math.min(36, genis * 0.62));
    veriler.forEach((v, i) => {
      const x = sol + genis * i + (genis - bw) / 2;
      const y0 = yx(0), y1 = yx(v.deger);
      const h = Math.abs(y0 - y1);
      const r = Math.min(4, h, bw / 2);
      // yalnızca uçta yuvarlak köşe, taban düz
      const yukari = v.deger >= 0;
      const d = yukari
        ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 + r}V${y0}Z`
        : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 - r}V${y0}Z`;
      svg.append(yap('path', { d, class: 'k-isaret' }));
    });
  }
  // seçici etiketler: en yüksek değer ve son değer
  for (const i of new Set([enYuksek, veriler.length - 1])) {
    const t = yap('text', { x: sol + genis * (i + 0.5), y: yx(veriler[i].deger) - 6, class: 'k-deger', 'text-anchor': 'middle' });
    t.textContent = sayi(veriler[i].deger, 1);
    svg.append(t);
  }
  const adim = Math.ceil(veriler.length / Math.max(2, Math.floor(G / 56)));
  veriler.forEach((v, i) => {
    if (i % adim) return;
    const t = yap('text', { x: sol + genis * (i + 0.5), y: Y - 6, class: 'k-eksen', 'text-anchor': 'middle' });
    const sigar = Math.max(3, Math.floor((genis * adim) / 7));
    t.textContent = v.etiket.length > sigar ? `${v.etiket.slice(0, sigar - 1)}.` : v.etiket;
    svg.append(t);
  });
  // geniş dokunma alanları
  veriler.forEach((_, i) => {
    const alan = yap('rect', { x: sol + genis * i, y: 0, width: genis, height: Y, class: 'k-dokun' });
    alan.addEventListener('pointerenter', () => goster(i, sol + genis * (i + 0.5)));
    alan.addEventListener('pointerleave', gizle);
    svg.append(alan);
  });
  return el('div', { sinif: 'k-grafik-kap' }, svg, ipucu);
}

// ---------- dış arayüz ----------
export function kutuIcerigi(kutu, secenek) {
  const govde = el('div', { sinif: `k-govde kg-${kutu.tur}` });
  const ciz = CIZICI[kutu.tur];
  let temizle = null;
  try {
    temizle = ciz ? ciz(govde, kutu, secenek) : null;
  } catch (e) {
    console.error(e);
    hataGoster(govde, 'Bu kutu çizilemedi. Kutuyu silip yeniden oluşturabilirsin.');
  }
  return { govde, temizle: typeof temizle === 'function' ? temizle : () => {} };
}
