// Örnek yapılandırma. Yayına alırken scripts/yapilandirma-yaz.mjs bu dosyanın yerine
// ortam değişkenlerinden js/yapilandirma.js üretir (o dosya depoya girmez).
// Firebase web yapılandırması gizli değildir (tarayıcıya zaten gider); güvenliği Firestore
// kuralları ve yetkili alan adları sağlar. Yine de depoda anahtar bulunmasın diye ayrı tutulur.
window.EBRU_YAPILANDIRMA = {
  firebase: null, // { apiKey, authDomain, projectId, appId, ... }
  araciUrl: ''    // ör. '/api/niyet' (Vercel'de aynı alan) ya da 'https://ebru.vercel.app/api/niyet'
};
