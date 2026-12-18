// Yayın adımında çalışır: ortam değişkenlerinden js/yapilandirma.js dosyasını üretir.
// Gerekli değişkenler: FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID, FIREBASE_APP_ID
// İsteğe bağlı: EBRU_ARACI_URL (varsayılan '/api/niyet' yalnızca Vercel'de)
// Vercel'in canlı yayınında Google girişi sitenin kendi adresinden yapılır (vercel.json'daki /__/auth
// yönlendirmesi). Böylece üçüncü taraf depolamayı engelleyen tarayıcılarda da giriş çalışır.
import { writeFileSync } from 'node:fs';

const e = process.env;
const firebase = e.FIREBASE_API_KEY && e.FIREBASE_PROJECT_ID ? {
  apiKey: e.FIREBASE_API_KEY,
  authDomain: e.EBRU_GIRIS_ALANI || (e.VERCEL_ENV === 'production' && e.VERCEL_PROJECT_PRODUCTION_URL) || e.FIREBASE_AUTH_DOMAIN || `${e.FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId: e.FIREBASE_PROJECT_ID,
  appId: e.FIREBASE_APP_ID || undefined
} : null;
const araciUrl = e.EBRU_ARACI_URL ?? (e.VERCEL ? '/api/niyet' : '');
const icerik = `// Bu dosya yayın sırasında üretildi (scripts/yapilandirma-yaz.mjs). Elle düzenleme.\nwindow.EBRU_YAPILANDIRMA = ${JSON.stringify({ firebase, araciUrl }, null, 2)};\n`;
writeFileSync(new URL('../js/yapilandirma.js', import.meta.url), icerik);
console.log(`yapilandirma.js yazıldı (firebase: ${firebase ? 'var' : 'yok'}, aracı: ${araciUrl || 'yok'})`);
