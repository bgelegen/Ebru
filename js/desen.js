// Ebru teknesi: matematiksel ebru (Jaffer & Lu, "Mathematical Marbling", 2012) benzetimi.
// Her damla, teknedeki tüm boya sınırlarını dışarı iter; tarak, boyayı bir doğru boyunca sürükler.
// Kâğıda alınan desen tamamen tohumlu rastgelelikle üretilir: aynı kutular -> aynı desen.

export function tohumlu(tohum) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ozet(metin) {
  let h = 2166136261;
  for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 16777619);
  return h >>> 0;
}

const KENAR = 6; // köşe uzunluğu bundan büyükse araya nokta eklenir

export class Tekne {
  constructor(genislik, yukseklik) {
    this.g = genislik;
    this.y = yukseklik;
    this.damlalar = []; // { renk, x: Float64Array, y: Float64Array }
  }

  kopya() {
    const t = new Tekne(this.g, this.y);
    t.damlalar = this.damlalar.map((d) => ({ renk: d.renk, x: d.x.slice(), y: d.y.slice() }));
    return t;
  }

  // Damla: her nokta p için p' = c + (p - c) * sqrt(1 + r² / |p - c|²)
  damla(cx, cy, r, renk, kose = 96) {
    const r2 = r * r;
    for (const d of this.damlalar) {
      const { x, y } = d;
      for (let i = 0; i < x.length; i++) {
        const dx = x[i] - cx, dy = y[i] - cy;
        const m2 = dx * dx + dy * dy || 1e-6;
        const k = Math.sqrt(1 + r2 / m2);
        x[i] = cx + dx * k;
        y[i] = cy + dy * k;
      }
      this.incelt(d);
    }
    const x = new Float64Array(kose), y = new Float64Array(kose);
    for (let i = 0; i < kose; i++) {
      const a = (i / kose) * Math.PI * 2;
      x[i] = cx + Math.cos(a) * r;
      y[i] = cy + Math.sin(a) * r;
    }
    this.damlalar.push({ renk, x, y });
    // Tekneden çok uzaklaşan eski boyalar görünmez; belleği şişirmesin.
    if (this.damlalar.length > 140) this.damlalar.splice(0, this.damlalar.length - 140);
  }

  // Tarak: (bx, by) noktasından geçen, (mx, my) yönlü doğru boyunca sürükleme.
  // p' = p + (alfa * lamda / (d + lamda)) * m ; d = p'nin doğruya uzaklığı
  tarak(bx, by, mx, my, alfa, lamda) {
    const uz = Math.hypot(mx, my) || 1;
    const ux = mx / uz, uy = my / uz;
    const nx = -uy, ny = ux;
    for (const dm of this.damlalar) {
      const { x, y } = dm;
      for (let i = 0; i < x.length; i++) {
        const d = Math.abs((x[i] - bx) * nx + (y[i] - by) * ny);
        const k = (alfa * lamda) / (d + lamda);
        x[i] += ux * k;
        y[i] += uy * k;
      }
      this.incelt(dm);
    }
  }

  // Gerilen kenarlara ara nokta ekler, köşe sayısını sınırlar.
  incelt(d) {
    const n = d.x.length;
    if (n > 1400) return;
    let ekle = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (Math.hypot(d.x[j] - d.x[i], d.y[j] - d.y[i]) > KENAR) ekle++;
    }
    if (!ekle) return;
    const x = new Float64Array(n + ekle), y = new Float64Array(n + ekle);
    let k = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      x[k] = d.x[i]; y[k] = d.y[i]; k++;
      if (Math.hypot(d.x[j] - d.x[i], d.y[j] - d.y[i]) > KENAR) {
        x[k] = (d.x[i] + d.x[j]) / 2; y[k] = (d.y[i] + d.y[j]) / 2; k++;
      }
    }
    d.x = x; d.y = y;
  }

  ciz(ctx, { zemin, olcek = 1, kontur = 'rgba(20,30,34,0.10)' } = {}) {
    ctx.save();
    ctx.setTransform(olcek, 0, 0, olcek, 0, 0);
    if (zemin) { ctx.fillStyle = zemin; ctx.fillRect(0, 0, this.g, this.y); } else ctx.clearRect(0, 0, this.g, this.y);
    ctx.lineJoin = 'round';
    for (const d of this.damlalar) {
      ctx.beginPath();
      ctx.moveTo(d.x[0], d.y[0]);
      for (let i = 1; i < d.x.length; i++) ctx.lineTo(d.x[i], d.y[i]);
      ctx.closePath();
      ctx.fillStyle = d.renk;
      ctx.fill();
      if (kontur) { ctx.strokeStyle = kontur; ctx.lineWidth = 1 / olcek; ctx.stroke(); }
    }
    ctx.restore();
  }
}

// Kenar ebrusu: kitap ciltlerindeki gibi, her kutunun üst kenarına basılan küçük desen.
const kenarOnbellek = new Map();
export function kenarEbrusu(tohumMetni, renkler, zemin, genislik = 360, yukseklik = 28) {
  const anahtar = `${tohumMetni}|${renkler.join(',')}|${zemin}`;
  if (kenarOnbellek.has(anahtar)) return kenarOnbellek.get(anahtar);
  const rnd = tohumlu(ozet(tohumMetni));
  const t = new Tekne(genislik, yukseklik);
  // İç içe damlalar (battal ebru), ardından enine ve boyuna tarak.
  for (let i = 0; i < 30; i++) {
    const x = rnd() * genislik, y = rnd() * yukseklik, r = 7 + rnd() * 9;
    t.damla(x, y, r, renkler[i % renkler.length], 40);
    if (i % 3 === 0) t.damla(x, y, r * 0.5, renkler[(i + 1) % renkler.length], 32);
  }
  t.tarak(0, yukseklik / 2, 1, 0, 22, 10);
  for (let s = 0; s < 9; s++) t.tarak((s + 0.5) * (genislik / 9), 0, 0, s % 2 ? 1 : -1, 12, 6);
  const tuval = typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined'
    ? new OffscreenCanvas(genislik * 2, yukseklik * 2)
    : Object.assign(document.createElement('canvas'), { width: genislik * 2, height: yukseklik * 2 });
  t.ciz(tuval.getContext('2d'), { zemin, olcek: 2, kontur: null });
  const url = tuval.toDataURL('image/png');
  kenarOnbellek.set(anahtar, url);
  return url;
}

function tuvaleCiz(t, genislik, yukseklik, zemin, olcek = 2) {
  const tuval = Object.assign(document.createElement('canvas'), { width: genislik * olcek, height: yukseklik * olcek });
  t.ciz(tuval.getContext('2d'), { zemin, olcek, kontur: null });
  return tuval.toDataURL('image/png');
}

// Logo dokusu: battal damlalar, ardından gelgit taraması ve bülbül yuvası kıvrımı. Tohum kişiye
// göre değişir; böylece her tuvalin "ebru" yazısı kendi desenini taşır.
const logoOnbellek = new Map();
export function logoEbrusu(tohumMetni, renkler, zemin, genislik = 360, yukseklik = 120) {
  const anahtar = `${tohumMetni}|${renkler.join(',')}|${zemin}|${genislik}`;
  if (logoOnbellek.has(anahtar)) return logoOnbellek.get(anahtar);
  const rnd = tohumlu(ozet(tohumMetni));
  const t = new Tekne(genislik, yukseklik);
  for (let i = 0; i < 120; i++) {
    const x = rnd() * genislik, y = rnd() * yukseklik, r = 7 + rnd() * 9;
    t.damla(x, y, r, renkler[i % renkler.length], 44);
    if (i % 2 === 0) t.damla(x, y, r * 0.55, renkler[(i + 2) % renkler.length], 32); // battal halkası
  }
  for (let s = 0; s < 12; s++) t.tarak((s + 0.5) * (genislik / 12), 0, 0, s % 2 ? 1 : -1, 34, 7); // gelgit
  for (let s = 0; s < 8; s++) t.tarak(0, (s + 0.5) * (yukseklik / 8), 1, 0, s % 2 ? 22 : -22, 5); // tarak
  const url = tuvaleCiz(t, genislik, yukseklik, zemin);
  logoOnbellek.set(anahtar, url);
  return url;
}

// Boş tuvaldeki damla: teknenin yuvarlak bir penceresi. Zemin battal ebruyla örtülür, ortasına iç içe
// damlalar atılır ve iğne alttan yukarı çekilerek klasik ebru lalesi açılır.
export function damlaEbrusu(tohumMetni, zeminRenkleri, laleRenkleri, zemin, boyut = 220) {
  const rnd = tohumlu(ozet(tohumMetni));
  const t = new Tekne(boyut, boyut);
  for (let i = 0; i < 70; i++) t.damla(rnd() * boyut, rnd() * boyut, 9 + rnd() * 12, zeminRenkleri[i % zeminRenkleri.length], 40);
  for (let s = 0; s < 6; s++) t.tarak(0, (s + 0.5) * (boyut / 6), 1, 0, s % 2 ? 12 : -12, 10);
  const c = boyut / 2;
  for (let i = 0; i < laleRenkleri.length; i++) t.damla(c, c + 18, 34 - i * 5.5, laleRenkleri[i], 160);
  t.tarak(c, 0, 0, -1, 46, 5);       // iğne: lalenin ucu
  t.tarak(c - 9, 0, 0, -1, 14, 4);   // yan yapraklar
  t.tarak(c + 9, 0, 0, -1, 14, 4);
  return tuvaleCiz(t, boyut, boyut, zemin);
}
