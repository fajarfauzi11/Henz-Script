/* functions/api/push-requester.js — Cloudflare Pages Function (tahap 3c migrasi), pengganti api/push-requester.js (Vercel).
   Menyimpan data peminta script (fitur "mention peminta") ke Redis Upstash. URL tetap sama: POST /api/push-requester.
   Dipanggil dari tool/post-editor-tool.html SEBELUM posts.json di-commit, dengan header
   Authorization: Bearer <REQUESTER_SECRET>. Tanpa secret yang benar -> 401.

   Body JSON: { "id": 157, "url": "/post/nama-post", "requester": { "discord": ["123456789012345678"], "telegram": ["username"], "whatsapp": ["62812xxxxxxx"] } }
   - Minimal satu platform. Hanya platform yang dikirim yang akan di-mention (tampil di platform itu saja).
   - Tiap platform menerima satu nilai (string) atau daftar (array), maksimal 5 orang per platform.
   - Disimpan di Redis pada kunci req:{id} selama 30 hari, lalu dibaca dan dihapus oleh api/push-notify.js (jalan di GitHub Actions).
     Nilai ditulis sebagai string JSON, sama persis dengan cara @upstash/redis menyimpan objek, jadi redis.get() di push-notify.js
     tetap mendapat objek yang sama seperti saat endpoint ini masih di Vercel.
   - {"id":157, "clear":true} menghapus data (opsional).
   Variabel di Pages (Settings > Variables and Secrets, Production, tipe Secret): KV_REST_API_URL, KV_REST_API_TOKEN (token tulis,
   bukan read-only), REQUESTER_SECRET (minimal 16 karakter).
   Berkas ini sengaja mandiri (tanpa functions/_lib) supaya tidak bertabrakan dengan berkas tahap 3a yang belum dipasang.
   Data pribadi: JANGAN simpan di repo/posts.json, dan jangan dicatat ke log. Respons tidak pernah memantulkan nilainya. */

const TTL_SECONDS = 30 * 24 * 60 * 60;
const MAX_PER_PLATFORM = 5;
const MAX_BODY_BYTES = 8192;
const SPECS = {
  discord: { re: /^\d{17,20}$/, norm: (s) => s },
  telegram: { re: /^[A-Za-z][A-Za-z0-9_]{4,31}$/, norm: (s) => s.replace(/^@+/, '') },
  whatsapp: { re: /^\d{8,15}$/, norm: (s) => s },
};

// Tool dibuka dari luar domain situs (file lokal), jadi CORS diperlukan. Aman karena akses dijaga secret Bearer, bukan cookie.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '600',
};

function json(status, obj, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS, extra || {}),
  });
}

// Perbandingan waktu-konstan (panjang berbeda tetap ditolak tanpa membocorkan posisi karakter).
function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diff |= (i < x.length ? x[i] : 0) ^ (i < y.length ? y[i] : 0);
  return diff === 0;
}

function authorized(request, env) {
  const secret = String(env.REQUESTER_SECRET || '');
  if (secret.length < 16) return false; // tidak diatur / terlalu pendek: tolak semua
  const h = String(request.headers.get('Authorization') || '');
  const given = h.indexOf('Bearer ') === 0 ? h.slice(7) : '';
  return safeEqual(given, secret);
}

// Satu perintah Redis lewat REST Upstash. Melempar error bila gagal (pesan tanpa data peminta).
async function redisCmd(env, cmd) {
  const base = String(env.KV_REST_API_URL || '').replace(/\/+$/, '');
  const token = String(env.KV_REST_API_TOKEN || '');
  if (!/^https:\/\//.test(base) || !token) throw new Error('KV_REST_API_URL / KV_REST_API_TOKEN belum diatur');
  const r = await fetch(base, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok || !j || j.error) throw new Error('redis ' + (cmd[0] || '') + ' HTTP ' + r.status + (j && j.error ? ' ' + String(j.error).slice(0, 80) : ''));
  return j.result;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: Object.assign({ 'Cache-Control': 'no-store' }, CORS) });
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' }, { Allow: 'POST, OPTIONS' });
  if (!authorized(request, env)) return json(401, { error: 'Unauthorized' });

  let body = {};
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'body terlalu besar' });
    body = text ? JSON.parse(text) : {};
  } catch (e) {
    body = {};
  }
  body = body && typeof body === 'object' && !Array.isArray(body) ? body : {};

  const id = body.id;
  if (!Number.isInteger(id) || id < 1 || id > 1000000000) return json(400, { error: 'id tidak valid' });
  const key = 'req:' + id;

  try {
    if (body.clear === true) {
      await redisCmd(env, ['DEL', key]);
      return json(200, { ok: true, id, cleared: true });
    }

    const url = body.url;
    if (typeof url !== 'string' || !/^\/post\/[a-z0-9][a-z0-9-]{0,119}$/.test(url)) return json(400, { error: 'url tidak valid' });
    const rq = body.requester && typeof body.requester === 'object' ? body.requester : {};
    const value = { url };
    for (const k of Object.keys(SPECS)) {
      if (rq[k] === undefined) continue;
      const arr = Array.isArray(rq[k]) ? rq[k] : [rq[k]];
      if (arr.length < 1 || arr.length > MAX_PER_PLATFORM) return json(400, { error: 'jumlah ' + k + ' harus 1-' + MAX_PER_PLATFORM });
      const list = [];
      for (let i = 0; i < arr.length; i++) {
        const s = SPECS[k].norm(String(arr[i]).trim());
        if (!SPECS[k].re.test(s)) return json(400, { error: 'format ' + k + ' entri ke-' + (i + 1) + ' tidak valid' }); // jangan memantulkan nilainya
        const dup = list.some((x) => (k === 'telegram' ? x.toLowerCase() === s.toLowerCase() : x === s)); // username Telegram tidak membedakan huruf besar/kecil
        if (!dup) list.push(s);
      }
      value[k] = list;
    }
    const platforms = ['discord', 'telegram', 'whatsapp'].filter((k) => value[k] !== undefined);
    if (!platforms.length) return json(400, { error: 'minimal satu platform' });

    await redisCmd(env, ['SET', key, JSON.stringify(value), 'EX', String(TTL_SECONDS)]);
    return json(200, { ok: true, id, platforms, count: platforms.reduce((n, k) => n + value[k].length, 0), ttl_days: 30 });
  } catch (err) {
    console.error('push-requester:', err && err.message); // jangan pernah mencatat isi data peminta
    return json(502, { error: 'Gagal menyimpan' });
  }
}
