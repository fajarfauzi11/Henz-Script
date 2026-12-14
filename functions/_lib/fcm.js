/* functions/_lib/fcm.js — Pembantu Firebase Cloud Messaging untuk Cloudflare Pages Functions (tahap 3a migrasi).
   Padanan api/_lib/fcm.js (Vercel), tetapi memakai WebCrypto (crypto.subtle) karena runtime Workers tidak punya modul 'crypto' Node.
   Folder _lib tidak menjadi rute: hanya berkas di functions/api/ yang menjadi endpoint.

   Butuh variabel FIREBASE_SERVICE_ACCOUNT (Secret di Pages) = isi lengkap file JSON service account Firebase.
   - getAccessToken(env) : tukar JWT RS256 bertanda tangan service account dengan access token OAuth2 (dicache per isolate selama berlaku)
   - topicSubscribe(env, token, subscribe) : daftarkan / batalkan token ke topic "all" lewat iid.googleapis.com (sama seperti versi Vercel) */

export const TOPIC = 'all';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES = [
  'https://www.googleapis.com/auth/firebase.messaging',
  'https://www.googleapis.com/auth/cloud-platform',
].join(' ');

let cachedRaw = null;
let cachedSa = null;
let cachedKey = null; // CryptoKey hasil import private_key
let cachedToken = null; // { value, exp(ms) }

export function loadServiceAccount(env) {
  const raw = env && env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT belum diatur');
  if (cachedSa && raw === cachedRaw) return cachedSa;
  let sa;
  try {
    sa = JSON.parse(raw);
  } catch (e) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT bukan JSON yang valid');
  }
  if (!sa || !sa.client_email || !sa.private_key || !sa.project_id) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT tidak lengkap (butuh client_email, private_key, project_id)');
  }
  sa.private_key = String(sa.private_key).replace(/\\n/g, '\n'); // jaga-jaga kalau newline ter-escape ganda
  cachedRaw = raw;
  cachedSa = sa;
  cachedKey = null;
  cachedToken = null; // service account berganti: token lama tidak dipakai lagi
  return sa;
}

function b64urlBytes(bytes) {
  let bin = '';
  const u = new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  return btoa(bin).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function b64urlText(s) {
  return b64urlBytes(new TextEncoder().encode(s));
}

async function importKey(pem) {
  if (cachedKey) return cachedKey;
  pem = String(pem);
  if (pem.indexOf('-----BEGIN PRIVATE KEY-----') === -1) throw new Error('private_key harus berformat PKCS#8 (BEGIN PRIVATE KEY)');
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s+/g, '');
  let der;
  try {
    der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  } catch (e) {
    throw new Error('private_key bukan base64 yang valid');
  }
  cachedKey = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  return cachedKey;
}

export async function signJwt(sa, nowSec) {
  const header = b64urlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64urlText(JSON.stringify({
    iss: sa.client_email,
    scope: SCOPES,
    aud: TOKEN_URL,
    iat: nowSec,
    exp: nowSec + 3600,
  }));
  const unsigned = header + '.' + claims;
  const key = await importKey(sa.private_key);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  return unsigned + '.' + b64urlBytes(sig);
}

export async function getAccessToken(env) {
  const sa = loadServiceAccount(env);
  const now = Date.now();
  if (cachedToken && cachedToken.exp - 60000 > now) return cachedToken.value;
  const assertion = await signJwt(sa, Math.floor(now / 1000));
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + encodeURIComponent(assertion),
  });
  const text = await res.text();
  if (!res.ok) throw new Error('OAuth gagal (' + res.status + '): ' + text.slice(0, 300));
  let json;
  try { json = JSON.parse(text); } catch (e) { throw new Error('OAuth: respons bukan JSON'); }
  if (!json.access_token) throw new Error('OAuth: access_token kosong');
  cachedToken = { value: json.access_token, exp: now + (Number(json.expires_in) || 3600) * 1000 };
  return cachedToken.value;
}

export async function topicSubscribe(env, token, subscribe) {
  const accessToken = await getAccessToken(env);
  const res = await fetch('https://iid.googleapis.com/iid/v1:' + (subscribe ? 'batchAdd' : 'batchRemove'), {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json',
      access_token_auth: 'true',
    },
    body: JSON.stringify({ to: '/topics/' + TOPIC, registration_tokens: [token] }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error('Topic ' + (subscribe ? 'add' : 'remove') + ' gagal (' + res.status + '): ' + text.slice(0, 300));
  let json = {};
  try { json = JSON.parse(text); } catch (e) { /* respons kosong dianggap sukses */ }
  const r0 = json && Array.isArray(json.results) ? json.results[0] : null;
  if (r0 && r0.error) throw new Error('Topic ' + (subscribe ? 'add' : 'remove') + ' ditolak: ' + r0.error);
  return true;
}

/* Hanya untuk uji: kosongkan cache modul. */
export function _resetForTest() {
  cachedRaw = null; cachedSa = null; cachedKey = null; cachedToken = null;
}
