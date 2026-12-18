// Sesle istek: Web Speech API (tr-TR). Desteklemeyen tarayıcıda mikrofon düğmesi görünmez.
import { ikon } from './ikonlar.js';

export function sesBaslat(dugme, girdi, { ara, son, hata }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  dugme.hidden = false;
  dugme.replaceChildren(ikon('mikrofon'));
  let tanima = null;
  let dinliyor = false;
  let metin = '';

  const durum = (d) => {
    dinliyor = d;
    dugme.setAttribute('aria-pressed', String(d));
    dugme.setAttribute('aria-label', d ? 'Dinlemeyi durdur' : 'Sesle söyle');
    dugme.classList.toggle('dinliyor', d);
    girdi.placeholder = d ? 'Dinliyorum… isteğini söyle' : girdi.dataset.yerTutucu ?? girdi.placeholder;
  };

  dugme.addEventListener('click', () => {
    if (dinliyor) { tanima?.stop(); return; }
    girdi.dataset.yerTutucu = girdi.placeholder;
    tanima = new SR();
    tanima.lang = 'tr-TR';
    tanima.interimResults = true;
    tanima.maxAlternatives = 1;
    tanima.continuous = false;
    metin = '';
    tanima.onresult = (e) => {
      let gecici = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) metin += r[0].transcript; else gecici += r[0].transcript;
      }
      ara((metin + gecici).trim());
    };
    tanima.onerror = (e) => {
      const m = {
        'not-allowed': 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verebilir ya da yazabilirsin.',
        'no-speech': 'Ses algılanmadı. Yeniden dene ya da yaz.',
        network: 'Ses tanıma için bağlantı gerekiyor.',
        'audio-capture': 'Mikrofon bulunamadı.'
      }[e.error];
      if (m) hata(m);
    };
    tanima.onend = () => {
      durum(false);
      if (metin.trim()) son(metin.trim());
    };
    try { tanima.start(); durum(true); } catch { hata('Ses tanıma başlatılamadı.'); }
  });
}
