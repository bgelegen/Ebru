// Kalıcılık: her kullanıcının tuvali tek bir belgede (ebru_tuvaller/{uid}) durur.
// Yazmadan önce bu cihazdaki kopya güncellenir; sayfa yenilenince önce o çizilir, sonra bulut
// sürümü gelir. Firestore kuralları belgeyi yalnızca sahibine açar (firestore.rules).
import { kayitliKutuDogrula } from './sema.js';
import { firestore } from './kimlik.js';

const KOLEKSIYON = 'ebru_tuvaller';
const yerelAnahtar = (uid) => `ebru:tuval:${uid}`;

export function temizle(liste) {
  return (Array.isArray(liste) ? liste : []).map(kayitliKutuDogrula).filter(Boolean).slice(0, 40);
}

export function yereldenOku(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(yerelAnahtar(uid)));
    return v && Array.isArray(v.kutular) ? { kutular: temizle(v.kutular), surum: v.surum ?? 0 } : null;
  } catch { return null; }
}

function yerele(uid, kutular, surum) {
  try { localStorage.setItem(yerelAnahtar(uid), JSON.stringify({ kutular, surum })); } catch { /* kota */ }
}

// durumCb('kaydediliyor' | 'kaydedildi' | 'cihazda' | 'hata', mesaj)
export function depoOlustur(uid, durumCb) {
  const f = firestore();
  let surum = yereldenOku(uid)?.surum ?? 0;
  let zaman = null, bekleyen = null, aboneIptal = null;

  async function buluta(kutular) {
    if (!f) { durumCb('cihazda'); return; }
    const { db, fs } = f;
    try {
      await fs.setDoc(fs.doc(db, KOLEKSIYON, uid), { kutular, surum, guncellendi: fs.serverTimestamp() });
      durumCb('kaydedildi');
    } catch (e) {
      console.error(e);
      durumCb('hata', e?.code === 'permission-denied' ? 'Bulut kaydı reddedildi; değişiklikler bu cihazda saklandı.' : 'Buluta kaydedilemedi; değişiklikler bu cihazda saklandı, bağlantı gelince yeniden denenecek.');
    }
  }

  return {
    async ilkYukleme() {
      const yerel = yereldenOku(uid);
      if (!f) return { kutular: yerel?.kutular ?? [], kaynak: 'cihaz' };
      try {
        const s = await f.fs.getDoc(f.fs.doc(f.db, KOLEKSIYON, uid));
        if (s.exists()) {
          const v = s.data();
          const uzak = { kutular: temizle(v.kutular), surum: v.surum ?? 0 };
          if (!yerel || uzak.surum >= yerel.surum) { surum = uzak.surum; yerele(uid, uzak.kutular, surum); return { kutular: uzak.kutular, kaynak: 'bulut' }; }
        }
        if (yerel?.kutular.length) { surum = yerel.surum; await buluta(yerel.kutular); }
        return { kutular: yerel?.kutular ?? [], kaynak: 'cihaz' };
      } catch (e) {
        console.warn('Bulut okunamadı:', e);
        return { kutular: yerel?.kutular ?? [], kaynak: 'cihaz', hata: true };
      }
    },
    // Başka cihazdan/sekmeden gelen değişiklikleri dinle.
    abone(cb) {
      if (!f) return;
      aboneIptal = f.fs.onSnapshot(f.fs.doc(f.db, KOLEKSIYON, uid), (s) => {
        if (!s.exists() || s.metadata.hasPendingWrites) return;
        const v = s.data();
        if ((v.surum ?? 0) > surum && !bekleyen) { surum = v.surum; const k = temizle(v.kutular); yerele(uid, k, surum); cb(k); }
      }, () => {});
    },
    kaydet(kutular) {
      surum += 1;
      const kopya = structuredClone(kutular);
      yerele(uid, kopya, surum);
      bekleyen = kopya;
      durumCb('kaydediliyor');
      clearTimeout(zaman);
      zaman = setTimeout(() => { const k = bekleyen; bekleyen = null; buluta(k); }, 500);
    },
    async simdiYaz() {
      if (!bekleyen) return;
      clearTimeout(zaman);
      const k = bekleyen; bekleyen = null;
      await buluta(k);
    },
    kapat() { aboneIptal?.(); clearTimeout(zaman); }
  };
}
