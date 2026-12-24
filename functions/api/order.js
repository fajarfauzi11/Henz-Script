/* functions/api/order.js — Cloudflare Pages Function: mencatat order Script Premium (Indonesia/QRIS) dan memberi tahu admin lewat bot Telegram.
   Dipanggil public/js/orders.js. Order Global (EUR) belum dicatat.

   POST /api/order   saat pembeli menekan tombol WhatsApp/Telegram di langkah pembayaran.
     { id, k:"c", h, r, o, f, v }        order custom (popup mahkota): Hero & Skin, Replace, 2 centang
     { id, k:"p", slug, n, p, v }        tombol Premium di halaman post: slug post, nama baris, harga yang tampil
     v = "wa" | "tg" (tombol yang ditekan), t = waktu di browser (dipakai saat pengiriman ulang)
     HARGA SELALU DIHITUNG DI SERVER dari berkas situs sendiri: /js/premium-price.json (dibuat build.js dari CFG.price di
     premium-order.js) atau /data/posts/<slug>.json. Angka dari browser tidak pernah dipercaya.
     ID yang sama boleh dikirim berkali-kali (mis. menekan WhatsApp lalu Telegram): order tetap satu, notifikasi tidak dobel.
     -> { ok:true, s:<status>, u:<waktu>, p:<total>, notified:true|false }
   GET /api/order?ids=HZ-XXXXXXXX,HZ-YYYYYYYY   (maks 20) -> { ok:true, orders:{ id: {s,u} | null } }

   Batas per IP per jam: 15 order, 240 pengecekan (kunci Redis order:rl:*, terhapus sendiri setelah 1 jam). */
import { redisCmd, redisPipe } from '../_lib/redis.js';
import { ID_RE, ORDER_TTL, orderKey, normStatus, telegramConfig, tgCall, orderMessage, orderKeyboard } from '../_lib/order.js';

const MAX_BODY_BYTES = 4096;
const MAX_LEN = 60;
const MAX_IDS = 20;
const LIMIT_POST = 15;
const LIMIT_GET = 240;
const RETRY_WINDOW = 3 * 24 * 3600 * 1000; // pengiriman ulang dari browser paling lama 3 hari
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

class Reject extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function json(status, obj, extra) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }, extra || {}),
  });
}
function clean(s, max) {
  if (typeof s !== 'string') return '';
  // buang karakter kontrol dan pembalik arah teks, rapikan spasi
  const t = s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(t).slice(0, max).join('');
}
async function rateLimit(env, request, kind, max) {
  const ip = (request.headers.get('CF-Connecting-IP') || 'unknown').trim();
  const key = 'order:rl:' + kind + ':' + ip;
  const n = Number(await redisCmd(env, ['INCR', key]));
  if (n === 1) await redisCmd(env, ['EXPIRE', key, 3600]);
  if (n > max) throw new Reject(429, 'Terlalu banyak permintaan');
}
/* Berkas JSON statis milik deployment yang sama. null = tidak ada (404). */
async function siteJson(context, path) {
  const url = new URL(path, context.request.url);
  const r = await context.env.ASSETS.fetch(new Request(url.toString()));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('aset ' + path + ' HTTP ' + r.status);
  const t = await r.text();
  try { return JSON.parse(t); } catch (e) { return null; } // halaman 404 HTML dsb.
}

/* Memvalidasi isian dan menghitung harga. Melempar Reject(400) bila tidak valid. */
async function buildOrder(context, b) {
  const now = Date.now();
  const t = Number.isFinite(b.t) && b.t > now - RETRY_WINDOW && b.t < now ? Math.round(b.t) : now;
  const d = { k: b.k, v: b.v === 'tg' ? 'tg' : 'wa', t };
  if (b.k === 'c') {
    d.h = clean(b.h, MAX_LEN);
    d.r = clean(b.r, MAX_LEN);
    if (!d.h || !d.r) throw new Reject(400, 'Hero & Skin dan Replace wajib diisi');
    d.o = b.o === true || b.o === 1 ? 1 : 0;
    d.f = b.f === true || b.f === 1 ? 1 : 0;
    const price = await siteJson(context, '/js/premium-price.json');
    const idr = price && price.idr;
    if (!idr || !Number.isInteger(idr.base) || !Number.isInteger(idr.add) || idr.base <= 0) throw new Error('premium-price.json tidak valid');
    d.p = idr.base + idr.add * (d.o + d.f);
    return d;
  }
  if (b.k === 'p') {
    const slug = typeof b.slug === 'string' ? b.slug.toLowerCase() : '';
    const name = clean(b.n, 120);
    if (!SLUG_RE.test(slug) || !name) throw new Reject(400, 'Data script tidak valid');
    const post = await siteJson(context, '/data/posts/' + slug + '.json');
    const dl = (post && post.download) || {};
    const rows = [].concat(dl.rowsTab1 || [], dl.rowsTab2 || []).filter((r) => r && r.premium && Number(r.priceIdr) > 0 && clean(String(r.name || ''), 120) === name);
    if (!rows.length) throw new Reject(400, 'Script premium tidak ditemukan');
    const row = rows.find((r) => Number(r.priceIdr) === Number(b.p)) || rows[0]; // nama sama di dua tab dengan harga berbeda: pilih yang tampil
    d.n = name;
    d.ti = clean(String(post.namehero || ''), 120);
    d.slug = slug;
    d.url = new URL('/post/' + slug, context.request.url).toString();
    d.p = Math.round(Number(row.priceIdr));
    return d;
  }
  throw new Reject(400, 'Jenis order tidak dikenal');
}

async function notifyAdmins(tg, id, d, st, u) {
  const sent = await Promise.all(tg.admins.map((chat) => tgCall(tg.token, 'sendMessage', {
    chat_id: chat,
    text: orderMessage(id, d, st, u),
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    reply_markup: orderKeyboard(id, st),
  }).then((m) => (m && m.message_id ? [Number(chat), m.message_id] : null))));
  return sent.filter(Boolean);
}

async function handlePost(context) {
  const { request, env } = context;
  /* Hanya dari halaman situs sendiri (bukan situs lain yang menitipkan form/skrip). */
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) throw new Reject(403, 'Origin ditolak');
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new Reject(413, 'Body terlalu besar');
  let b = null;
  try { b = JSON.parse(text); } catch (e) { b = null; }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Reject(400, 'Body tidak valid');
  const id = typeof b.id === 'string' ? b.id : '';
  if (!ID_RE.test(id)) throw new Reject(400, 'Kode order tidak valid');
  const tg = telegramConfig(env);
  if (!tg.ready) { console.error('order: TELEGRAM_BOT_TOKEN / TELEGRAM_ADMIN_CHAT_ID belum diisi di Pages'); throw new Reject(503, 'Pencatatan order belum aktif'); }

  await rateLimit(env, request, 'p', LIMIT_POST);
  const d = await buildOrder(context, b);
  const key = orderKey(id);
  const created = Number(await redisCmd(env, ['HSETNX', key, 'd', JSON.stringify(d)])) === 1;
  if (created) {
    await redisCmd(env, ['EXPIRE', key, ORDER_TTL]);
  } else {
    /* Sudah ada: jangan ditimpa. Notifikasi hanya dicoba lagi bila sebelumnya gagal; kunci order:nl:* mencegah dua permintaan bersamaan mengirim dobel. */
    const [raw, st, u, m] = await redisCmd(env, ['HMGET', key, 'd', 'st', 'u', 'm']);
    const old = JSON.parse(raw);
    if (m) return json(200, { ok: true, s: normStatus(st), u: Number(u) || 0, p: old.p, notified: true });
    if ((await redisCmd(env, ['SET', 'order:nl:' + id, '1', 'NX', 'EX', 30])) === null) return json(200, { ok: true, s: normStatus(st), u: Number(u) || 0, p: old.p, notified: false });
    const again = await notifyAdmins(tg, id, old, st, Number(u) || 0);
    if (again.length) await redisCmd(env, ['HSET', key, 'm', JSON.stringify(again)]);
    return json(200, { ok: true, s: normStatus(st), u: Number(u) || 0, p: old.p, notified: again.length > 0 });
  }
  await redisCmd(env, ['SET', 'order:nl:' + id, '1', 'EX', 30]);
  const msgs = await notifyAdmins(tg, id, d, 'wait', 0);
  if (msgs.length) await redisCmd(env, ['HSET', key, 'm', JSON.stringify(msgs)]);
  return json(200, { ok: true, s: 'wait', u: 0, p: d.p, notified: msgs.length > 0 });
}

async function handleGet(context) {
  const { request, env } = context;
  const ids = Array.from(new Set(String(new URL(request.url).searchParams.get('ids') || '').split(','))).filter((x) => ID_RE.test(x)).slice(0, MAX_IDS);
  if (!ids.length) throw new Reject(400, 'Kode order tidak valid');
  await rateLimit(env, request, 'g', LIMIT_GET);
  const res = await redisPipe(env, ids.map((id) => ['HMGET', orderKey(id), 'st', 'u', 'm', 'd']));
  const orders = {};
  /* Hanya status dan waktu yang keluar; isi order tidak pernah dikirim balik. */
  ids.forEach((id, i) => {
    const [st, u, m, d] = res[i] || [];
    orders[id] = d ? { s: normStatus(st), u: Number(u) || 0, n: m ? 1 : 0 } : null;
  });
  return json(200, { ok: true, orders });
}

export async function onRequest(context) {
  try {
    const method = context.request.method;
    if (method === 'POST') {
      const job = handlePost(context);
      if (context.waitUntil) context.waitUntil(job.catch(() => {})); // tetap selesai walau browser berpindah ke WhatsApp/Telegram sebelum jawaban sampai
      return await job;
    }
    if (method === 'GET') return await handleGet(context);
    return json(405, { ok: false, error: 'Method not allowed' }, { Allow: 'GET, POST' });
  } catch (e) {
    if (e instanceof Reject) return json(e.status, { ok: false, error: e.message });
    console.error('order:', e && e.message);
    return json(500, { ok: false, error: 'Server error' });
  }
}
