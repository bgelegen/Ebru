// Arayüz simgeleri: sabit SVG çizimleri (kullanıcı verisi içermez). 24x24, 1.6 çizgi.
const YOL = {
  mikrofon: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  gonder: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  raptiye: '<path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7"/>',
  raptiyeDolu: '<path d="M9 4h6l-1 6 3 3H7l3-3-1-6z" fill="currentColor"/><path d="M12 13v7"/>',
  sil: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  gelistir: '<path d="M4 20l4-1 10-10-3-3L5 16l-1 4zM14 7l3 3"/>',
  kapat: '<path d="M6 6l12 12M18 6L6 18"/>',
  tamam: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  tutamak: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  ay: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  gunes: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  parcali: '<circle cx="9" cy="9" r="3.4"/><path d="M9 3v1.2M3 9h1.2M4.8 4.8l.9.9M13.2 4.8l-.9.9"/><path d="M8 19h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.4 1.6A2.8 2.8 0 0 0 8 19z"/>',
  bulut: '<path d="M7 18.5h10a4 4 0 0 0 .3-8 5.5 5.5 0 0 0-10.6 1.7A3.2 3.2 0 0 0 7 18.5z"/>',
  yagmur: '<path d="M7 14.5h10a3.6 3.6 0 0 0 .3-7.2 5 5 0 0 0-9.6 1.5A2.9 2.9 0 0 0 7 14.5z"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
  kar: '<path d="M7 14h10a3.6 3.6 0 0 0 .3-7.2 5 5 0 0 0-9.6 1.5A2.9 2.9 0 0 0 7 14z"/><circle cx="8.5" cy="18" r=".9"/><circle cx="12" cy="20" r=".9"/><circle cx="15.5" cy="18" r=".9"/>',
  sis: '<path d="M4 9h16M6 13h12M4 17h16"/>',
  firtina: '<path d="M7 14h10a3.6 3.6 0 0 0 .3-7.2 5 5 0 0 0-9.6 1.5A2.9 2.9 0 0 0 7 14z"/><path d="M12.5 15l-2 3.5h3l-2 3.5"/>',
  arti: '<path d="M12 5v14M5 12h14"/>',
  eksi: '<path d="M5 12h14"/>',
  oynat: '<path d="M8 5.5v13l10.5-6.5z"/>',
  durdur: '<path d="M8 5.5v13M16 5.5v13"/>',
  sifirla: '<path d="M5 12a7 7 0 1 0 2-4.9M5 4v4h4"/>',
  tablo: '<path d="M4 6h16M4 12h16M4 18h16M10 6v12"/>',
  geri: '<path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>',
  ayar: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  cikis: '<path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/>',
  bardak: '<path d="M6 4h12l-1.6 16H7.6z"/>',
  bardakDolu: '<path d="M6 4h12l-1.6 16H7.6z"/><path d="M7 9h10l-1.1 10H8.1z" fill="currentColor" stroke="none"/>',
  kod: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  palet: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.7 0-1 .8-1.6 1.8-1.6h2.1a4 4 0 0 0 4-4C20.5 6.4 16.7 3.5 12 3.5z"/><circle cx="7.8" cy="11" r="1.1"/><circle cx="10.5" cy="7.4" r="1.1"/><circle cx="15" cy="7.6" r="1.1"/>',
  karistir: '<path d="M4 7h3.5c2.2 0 3.6 1.2 4.6 3l1.8 3.6c1 1.8 2.4 3 4.6 3H20M17 13.5l3 3-3 3M4 17h3.5c1.3 0 2.3-.4 3.1-1.1M13.4 8.1c.8-.7 1.8-1.1 3.1-1.1H20M17 4l3 3-3 3"/>',
  bilgi: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>'
};

export function ikon(ad, { boyut = 20, etiket = null } = {}) {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" width="${boyut}" height="${boyut}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="ikon">${YOL[ad] ?? ''}</svg>`;
  const svg = t.content.firstChild;
  if (etiket) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', etiket); } else svg.setAttribute('aria-hidden', 'true');
  return svg;
}
