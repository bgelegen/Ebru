// Kimlik: Firebase Authentication (Google ya da e-posta/şifre). Firebase yapılandırması yoksa
// ya da yüklenemezse "yerel mod" devreye girer: profil yalnızca bu tarayıcıda tutulur.
const FB_SURUM = '10.12.2';
const YEREL_ANAHTAR = 'ebru:yerel-oturum';

let fb = null;        // { auth, mod: {...firebase-auth} , db, fs: {...firestore} }
let mod = 'yok';      // 'firebase' | 'yerel'
const dinleyiciler = new Set();
let simdiki = null;
let sonGirisHatasi = null;
const hataDinleyicileri = new Set();
// Yönlendirmeyle yapılan girişin hatası sayfa yeniden yüklenince gelir; giriş ekranı bunu gösterir.
export function girisHatasiDinle(f) { hataDinleyicileri.add(f); if (sonGirisHatasi) f(sonGirisHatasi); }

function bildir(k) {
  simdiki = k;
  for (const d of dinleyiciler) d(k);
}

export async function baslat(yapilandirma) {
  const zorlaYerel = new URLSearchParams(location.search).has('yerel');
  if (yapilandirma?.firebase && !zorlaYerel) {
    try {
      const kok = `https://www.gstatic.com/firebasejs/${FB_SURUM}`;
      const [app, auth, fs] = await Promise.all([
        import(`${kok}/firebase-app.js`), import(`${kok}/firebase-auth.js`), import(`${kok}/firebase-firestore.js`)
      ]);
      const uyg = app.initializeApp(yapilandirma.firebase);
      const a = auth.getAuth(uyg);
      a.languageCode = 'tr';
      const db = fs.initializeFirestore(uyg, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
      fb = { auth: a, au: auth, db, fs };
      mod = 'firebase';
      await auth.setPersistence(a, auth.browserLocalPersistence);
      auth.getRedirectResult(a).catch((e) => { sonGirisHatasi = e; for (const d of hataDinleyicileri) d(e); });
      auth.onAuthStateChanged(a, (u) => bildir(u ? {
        uid: u.uid, ad: u.displayName || u.email?.split('@')[0] || 'Sen', eposta: u.email ?? '', foto: u.photoURL ?? null, saglayici: 'firebase'
      } : null));
      return { mod };
    } catch (e) {
      console.warn('Firebase yüklenemedi, yerel moda geçiliyor:', e);
    }
  }
  mod = 'yerel';
  let k = null;
  try { k = JSON.parse(localStorage.getItem(YEREL_ANAHTAR)); } catch { /* yok */ }
  queueMicrotask(() => bildir(k && typeof k.uid === 'string' ? k : null));
  return { mod };
}

export const kipi = () => mod;
export const kullanici = () => simdiki;
export const firestore = () => (mod === 'firebase' ? { db: fb.db, fs: fb.fs } : null);

export function dinle(cb) {
  dinleyiciler.add(cb);
  if (simdiki !== null) cb(simdiki);
  return () => dinleyiciler.delete(cb);
}

const HATA = {
  'auth/invalid-email': 'E-posta adresi geçerli görünmüyor.',
  'auth/invalid-credential': 'E-posta ya da şifre hatalı.',
  'auth/wrong-password': 'E-posta ya da şifre hatalı.',
  'auth/user-not-found': 'Bu e-postayla bir hesap yok. “Hesap oluştur”u dene.',
  'auth/email-already-in-use': 'Bu e-postayla zaten bir hesap var. Giriş yapmayı dene.',
  'auth/weak-password': 'Şifre en az 6 karakter olmalı.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Birkaç dakika sonra yeniden dene.',
  'auth/popup-closed-by-user': 'Giriş penceresi kapatıldı.',
  'auth/network-request-failed': 'Bağlantı kurulamadı. İnternetini kontrol et.',
  'auth/operation-not-allowed': 'Bu giriş yöntemi şu an kapalı.',
  'auth/unauthorized-domain': 'Bu adres giriş için yetkilendirilmemiş.'
};
export const kimlikHatasi = (e) => HATA[e?.code] ?? 'Giriş yapılamadı. Yeniden dene.';

export async function googleIleGir() {
  const { au, auth } = fb;
  const s = new au.GoogleAuthProvider();
  s.setCustomParameters({ prompt: 'select_account' });
  try {
    await au.signInWithPopup(auth, s);
  } catch (e) {
    if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') return au.signInWithRedirect(auth, s);
    throw e;
  }
}

export async function epostaIleGir(eposta, sifre) {
  return fb.au.signInWithEmailAndPassword(fb.auth, eposta, sifre);
}

export async function kayitOl(eposta, sifre, ad) {
  const s = await fb.au.createUserWithEmailAndPassword(fb.auth, eposta, sifre);
  if (ad) {
    await fb.au.updateProfile(s.user, { displayName: ad });
    bildir({ ...simdiki, ad });
  }
  return s;
}

export async function sifreSifirla(eposta) {
  return fb.au.sendPasswordResetEmail(fb.auth, eposta);
}

// Yerel mod: ad -> sabit kimlik. Aynı ad, aynı tuval; farklı ad, ayrı tuval.
export function yerelGir(ad) {
  const temiz = String(ad).trim().slice(0, 30);
  if (!temiz) throw new Error('Bir ad yaz.');
  const uid = 'yerel-' + temiz.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
  const k = { uid, ad: temiz, eposta: '', foto: null, saglayici: 'yerel' };
  localStorage.setItem(YEREL_ANAHTAR, JSON.stringify(k));
  bildir(k);
}

export async function cikis() {
  if (mod === 'firebase') await fb.au.signOut(fb.auth);
  else { localStorage.removeItem(YEREL_ANAHTAR); bildir(null); }
}

export async function jeton() {
  if (mod !== 'firebase' || !fb.auth.currentUser) return null;
  return fb.auth.currentUser.getIdToken();
}
