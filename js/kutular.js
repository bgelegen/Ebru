// Kutu çizicileri. Her tür, doğrulanmış tanımı alır ve DOM'u yalnızca createElement/textContent
// ile kurar: yapay zekâdan ya da kullanıcıdan gelen hiçbir metin HTML olarak yorumlanmaz.
import { ikon } from './ikonlar.js';
import { havaGetir, kurGetir, kurSerisi, havaKodu } from './veri.js';
import { PARALAR } from './sehirler.js';
import { gununSozu } from './atasozleri.js';
import { AY_ADLARI, GUN_ADLARI, gunAnahtari } from './metin.js';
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
