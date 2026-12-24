/* functions/api/tg-order.js — Cloudflare Pages Function: webhook bot Telegram untuk tombol status order Script Premium.
   Alamat ini didaftarkan ke Telegram SEKALI lewat workflow GitHub "Webhook order Telegram" (scripts/telegram-webhook.js).

   Keamanan: (1) header X-Telegram-Bot-Api-Secret-Token harus cocok dengan kunci turunan token bot, (2) penekan tombol harus salah satu
   TELEGRAM_ADMIN_CHAT_ID. Selain itu ditolak. Hanya callback_query yang diproses; pembaruan lain diabaikan (dijawab 200). */
import { redisCmd } from '../_lib/redis.js';
import { ID_RE, STATUS, orderKey, isStatus, normStatus, telegramConfig, webhookSecret, safeEqual, tgCall, orderMessage, orderKeyboard } from '../_lib/order.js';

function reply(status) { return new Response(status === 200 ? 'ok' : 'ditolak', { status, headers: { 'Cache-Control': 'no-store' } }); }

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== 'POST') return reply(405);
  const tg = telegramConfig(env);
  if (!tg.ready) return reply(503);
  if (!safeEqual(request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '', await webhookSecret(tg.token))) return reply(401);

  let q = null;
  try { q = (await request.json()).callback_query; } catch (e) { q = null; }
  if (!q || !q.id) return reply(200);
  const answer = (text, alert) => tgCall(tg.token, 'answerCallbackQuery', { callback_query_id: q.id, text, show_alert: !!alert });

  if (!q.from || tg.admins.indexOf(String(q.from.id)) === -1) { await answer('Hanya admin yang bisa mengubah status.', true); return reply(200); }
  const p = /^o:([a-z]+):(HZ-[0-9A-Z]{8})$/.exec(String(q.data || ''));
  if (!p || !isStatus(p[1]) || !ID_RE.test(p[2])) { await answer('Tombol tidak dikenal.'); return reply(200); }
  const st = p[1];
  const id = p[2];

  try {
    const key = orderKey(id);
    const [raw, cur, curU, m] = await redisCmd(env, ['HMGET', key, 'd', 'st', 'u', 'm']);
    if (!raw) { await answer('Order ' + id + ' sudah kedaluwarsa (lebih dari 90 hari).', true); return reply(200); }
    const same = normStatus(cur) === st;
    const u = same ? Number(curU) || 0 : Date.now();
    if (!same) await redisCmd(env, ['HSET', key, 'st', st, 'u', u]);
    await answer(id + ' \u2192 ' + STATUS[st].label);

    /* Perbarui semua pesan order ini (bila admin lebih dari satu, semuanya melihat status yang sama). */
    const list = [];
    try { (JSON.parse(m || '[]') || []).forEach((x) => { if (Array.isArray(x) && x.length === 2) list.push(x); }); } catch (e) { /* pakai pesan yang ditekan saja */ }
    if (q.message && q.message.chat && !list.some((x) => String(x[0]) === String(q.message.chat.id) && x[1] === q.message.message_id)) list.push([q.message.chat.id, q.message.message_id]);
    const text = orderMessage(id, JSON.parse(raw), st, u);
    await Promise.all(list.slice(0, 10).map((x) => tgCall(tg.token, 'editMessageText', {
      chat_id: x[0], message_id: x[1], text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: orderKeyboard(id, st),
    })));
  } catch (e) {
    console.error('tg-order:', e && e.message);
    await answer('Gagal menyimpan status. Coba tekan lagi.', true);
  }
  return reply(200); // selalu 200: Telegram mengulang terus bila dijawab selain 2xx
}
