// Hesap makinesi için güvenli ifade çözücü (eval yok; içerik güvenlik politikası da eval'e izin vermez).
// Desteklenen: + − × ÷ * / %, parantez, ondalık (virgül ya da nokta), tekli eksi.
export function hesapla(ifade) {
  const s = String(ifade).replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.');
  if (!s) return 0;
  if (s.length > 120 || /[^0-9.+\-*/%()]/.test(s)) throw new Error('gecersiz');
  let i = 0;
  const bak = () => s[i];
  function sayi() {
    const m = /^\d*\.?\d+(?:e[+-]?\d+)?|^\d+\.?/.exec(s.slice(i));
    if (!m) throw new Error('gecersiz');
    i += m[0].length;
    return parseFloat(m[0]);
  }
  function oge() {
    if (bak() === '-') { i++; return -oge(); }
    if (bak() === '+') { i++; return oge(); }
    let v;
    if (bak() === '(') { i++; v = toplam(); if (bak() !== ')') throw new Error('parantez'); i++; } else v = sayi();
    while (bak() === '%') { i++; v /= 100; }
    return v;
  }
  function carpim() {
    let v = oge();
    while (bak() === '*' || bak() === '/') {
      const op = s[i++];
      const sag = oge();
      if (op === '/' && sag === 0) throw new Error('sifir');
      v = op === '*' ? v * sag : v / sag;
    }
    return v;
  }
  function toplam() {
    let v = carpim();
    while (bak() === '+' || bak() === '-') { const op = s[i++]; const sag = carpim(); v = op === '+' ? v + sag : v - sag; }
    return v;
  }
  const sonuc = toplam();
  if (i !== s.length || !Number.isFinite(sonuc)) throw new Error('gecersiz');
  return Math.round(sonuc * 1e10) / 1e10;
}
