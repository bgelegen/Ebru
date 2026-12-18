// Vercel sunucusuz işlevi: POST /api/niyet
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { isle, izinliKokenler } from './_cekirdek.js';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

async function firebaseJetonu(jeton) {
  const proje = process.env.FIREBASE_PROJECT_ID;
  const { payload } = await jwtVerify(jeton, JWKS, { issuer: `https://securetoken.google.com/${proje}`, audience: proje, algorithms: ['RS256'] });
  if (!payload.sub) throw new Error('uid yok');
  return payload.sub;
}

export default async function handler(req, res) {
  const koken = req.headers.origin;
  const izinli = izinliKokenler();
  if (koken && izinli.includes(koken)) {
    res.setHeader('Access-Control-Allow-Origin', koken);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ hata: { kod: 'yontem', mesaj: 'Yalnızca POST.' } });
  if (koken && !izinli.includes(koken) && !koken.endsWith(`//${req.headers.host}`)) {
    return res.status(403).json({ hata: { kod: 'koken', mesaj: 'Bu kökene izin verilmiyor.' } });
  }
  if (JSON.stringify(req.body ?? {}).length > 8000) return res.status(413).json({ hata: { kod: 'buyuk', mesaj: 'İstek çok büyük.' } });
  const sonuc = await isle({ govde: req.body, yetki: req.headers.authorization }, { dogrulayici: firebaseJetonu });
  return res.status(sonuc.durum).json(sonuc.govde);
}
