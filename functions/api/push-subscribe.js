/* functions/api/push-subscribe.js — Cloudflare Pages Function (tahap 3a migrasi), pengganti api/push-subscribe.js (Vercel).
   Dipanggil public/js/notify.js (URL sama: /api/push-subscribe), hanya bila halaman memuat window.HZ_PUSH=1 (variabel Pages HZ_PUSH=1).
   POST   {token} -> token didaftarkan ke topic FCM "all" (+ dicatat di Redis hash push:subs untuk cadangan/penghitungan)
   DELETE {token} -> token dibatalkan dari topic dan dihapus dari push:subs
   Dibatasi 30 permintaan per IP per jam (kunci Redis push:rl:<ip>, sama seperti versi Vercel).
   Variabel Pages (Secret): KV_REST_API_URL, KV_REST_API_TOKEN (token tulis), FIREBASE_SERVICE_ACCOUNT. */
import { topicSubscribe } from '../_lib/fcm.js';
import { redisCmd } from '../_lib/redis.js';

const SUBS_KEY = 'push:subs';
const RATE_LIMIT = 30;
const TOKEN_RE = /^[A-Za-z0-9_:\-]{50,4096}$/;
const MAX_BODY_BYTES = 8192;

function json(status, obj, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {}),
  });
}

function clientIp(request) {
  const cf = request.headers.get('CF-Connecting-IP');
  if (cf) return cf.trim();
  const xff = String(request.headers.get('X-Forwarded-For') || '');
  return (xff.split(',')[0] || '').trim() || 'unknown';
}

export async function onRequest(context) {
  const { request, env } = context;
  try {
    if (request.method !== 'POST' && request.method !== 'DELETE') return json(405, { error: 'Method not allowed' }, { Allow: 'POST, DELETE' });

    let body = {};
    try {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Body terlalu besar' });
      body = text ? JSON.parse(text) : {};
    } catch (e) {
      body = {};
    }
    const token = body && typeof body.token === 'string' ? body.token.trim() : '';
    if (!TOKEN_RE.test(token)) return json(400, { error: 'Token tidak valid' });

    const rlKey = 'push:rl:' + clientIp(request);
    const n = Number(await redisCmd(env, ['INCR', rlKey]));
    if (n === 1) await redisCmd(env, ['EXPIRE', rlKey, 3600]);
    if (n > RATE_LIMIT) return json(429, { error: 'Terlalu banyak permintaan' });

    if (request.method === 'POST') {
      await topicSubscribe(env, token, true);
      await redisCmd(env, ['HSET', SUBS_KEY, token, Date.now()]);
      return json(200, { ok: true });
    }

    await topicSubscribe(env, token, false);
    await redisCmd(env, ['HDEL', SUBS_KEY, token]);
    return json(200, { ok: true });
  } catch (err) {
    console.error('push-subscribe:', err && err.message); // tanpa token
    return json(500, { error: 'Server error' });
  }
}
