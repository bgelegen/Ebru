// Küçük DOM yardımcıları: öğeler yalnızca createElement/textContent ile kurulur, HTML yorumlanmaz.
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
