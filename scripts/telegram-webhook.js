/* scripts/telegram-webhook.js — Memasang / memeriksa / melepas webhook bot Telegram untuk tombol status order Script Premium.
   Dijalankan workflow .github/workflows/telegram-webhook.yml (secret TELEGRAM_BOT_TOKEN sudah ada di GitHub).
   MODE=pasang | cek | lepas. Token tidak pernah dicetak. Panduan: docs/order-premium.md. */
'use strict';
const crypto = require('crypto');

const URL_HOOK = 'https://www.henzscript.com/api/tg-order';
const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
const mode = String(process.env.MODE || 'cek').trim();

/* Rumus sama dengan webhookSecret() di functions/_lib/order.js. */
function webhookSecret(t) { return crypto.createHash('sha256').update('hz-order-webhook:' + t).digest('hex'); }

async function call(method, params) {
  const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}), signal: AbortSignal.timeout(15000),
  });
  const j = await r.json().catch(() => null);
  if (!j || !j.ok) throw new Error(method + ' gagal: HTTP ' + r.status + (j && j.description ? ' - ' + j.description : ''));
  return j.result;
}

async function main() {
  if (!/^\d{6,12}:[\w-]{30,}$/.test(token)) throw new Error('Secret TELEGRAM_BOT_TOKEN kosong atau formatnya salah.');
  if (['pasang', 'cek', 'lepas'].indexOf(mode) === -1) throw new Error('MODE harus pasang, cek, atau lepas.');
  const me = await call('getMe');
  console.log('Bot: @' + me.username);
  const before = await call('getWebhookInfo');
  if (mode === 'pasang') {
    if (before.url && before.url !== URL_HOOK && process.env.FORCE !== '1') {
      throw new Error('Bot ini sudah memakai webhook lain (' + new URL(before.url).host + '). Bila memang ingin diganti, jalankan lagi dengan centang "ganti".');
    }
    /* Pastikan Function sudah aktif dan memakai token yang SAMA, supaya tombol tidak dipasang ke alamat yang belum siap. */
    const t = await fetch(URL_HOOK, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': webhookSecret(token) }, body: '{}', signal: AbortSignal.timeout(15000) });
    if (t.status === 503) throw new Error('Function menjawab 503: isi TELEGRAM_BOT_TOKEN dan TELEGRAM_ADMIN_CHAT_ID di Cloudflare Pages (Production), lalu Retry deployment.');
    if (t.status === 401) throw new Error('Function menjawab 401: TELEGRAM_BOT_TOKEN di Cloudflare Pages berbeda dengan yang di GitHub.');
    if (t.status !== 200) throw new Error('Function menjawab HTTP ' + t.status + ' (harusnya 200). Pastikan deploy terbaru sudah selesai.');
    await call('setWebhook', { url: URL_HOOK, secret_token: webhookSecret(token), allowed_updates: ['callback_query'], max_connections: 5 });
    console.log('Webhook terpasang.');
  } else if (mode === 'lepas') {
    await call('deleteWebhook', {});
    console.log('Webhook dilepas. Tombol status di Telegram tidak berfungsi sampai dipasang lagi.');
  }
  const w = await call('getWebhookInfo');
  console.log('Alamat webhook : ' + (w.url || '(belum dipasang)'));
  console.log('Antrean        : ' + (w.pending_update_count || 0));
  if (w.last_error_message) console.log('Galat terakhir : ' + w.last_error_message + ' (' + new Date(w.last_error_date * 1000).toISOString() + ')');
}

module.exports = { webhookSecret };
if (require.main === module) main().catch((e) => { console.error('GAGAL: ' + e.message); process.exit(1); });
