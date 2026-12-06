/* scripts/push-notify-run.js - Menjalankan api/push-notify.js LANGSUNG di GitHub Actions (tahap 3b migrasi ke Cloudflare Pages).

   api/push-notify.js adalah fungsi Vercel (handler (req, res)); Cloudflare Pages tidak menjalankannya, jadi workflow
   .github/workflows/push-notify.yml tidak lagi memanggil /api/push-notify lewat HTTP. Skrip ini memanggil handler yang SAMA, tanpa
   mengubah logikanya, dengan req/res tiruan di dalam proses Node. Seluruh pengiriman (push FCM, Discord, Telegram, DM admin untuk
   WhatsApp, mention peminta, patokan push:last_notified_id, kunci push:lock) tetap dikerjakan api/push-notify.js.

   Mode (env MODE atau argumen pertama):
     normal    kirim bila ada post baru (bawaan; dipakai saat push posts.json)
     dry       hanya hitung apa yang akan dikirim, tidak mengirim dan tidak mengubah apa pun
     test      kirim notifikasi uji ke push, Discord, Telegram, dan DM admin (tidak mengubah patokan)
     testping  seperti test, tetapi pesan Discord benar-benar mem-ping role (butuh DISCORD_PING_ROLE_ID)
     baseline  hapus patokan lama lalu catat id terbaru di situs sebagai patokan baru TANPA mengirim apa pun
               (dipakai bila ada post lama yang tidak ingin diumumkan; patokan lama dikembalikan bila langkahnya gagal)

   Environment (secret repo GitHub): wajib KV_REST_API_URL, KV_REST_API_TOKEN, dan (selain dry/baseline) FIREBASE_SERVICE_ACCOUNT;
   opsional DISCORD_WEBHOOK_URL, DISCORD_PING_ROLE_ID, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_THREAD_ID, TELEGRAM_ADMIN_CHAT_ID.
   PUSH_ADMIN_SECRET TIDAK diperlukan: skrip membuat kunci acak sekali pakai di dalam proses untuk memenuhi pemeriksaan handler.
   Nilai secret tidak pernah dicetak (hanya nama secret yang kurang). Keluar dengan kode 0 bila handler membalas 2xx, selain itu 1. */
'use strict';
const crypto = require('crypto');
const fs = require('fs');

const LAST_KEY = 'push:last_notified_id'; // sama dengan api/push-notify.js
const MODES = {
  normal: {},
  dry: { dry: true },
  test: { test: true },
  testping: { test: true, ping: true },
  baseline: {},
};

const mode = String(process.env.MODE || process.argv[2] || 'normal').trim().toLowerCase();
if (!Object.prototype.hasOwnProperty.call(MODES, mode)) {
  console.error('Mode tidak dikenal: "' + mode + '". Pilihan: ' + Object.keys(MODES).join(', '));
  process.exit(2);
}

const needSend = mode === 'normal' || mode === 'test' || mode === 'testping';
const missing = ['KV_REST_API_URL', 'KV_REST_API_TOKEN']
  .concat(needSend ? ['FIREBASE_SERVICE_ACCOUNT'] : [])
  .filter((n) => !String(process.env[n] || '').trim());
if (missing.length) {
  console.error('Secret repo belum diatur: ' + missing.join(', ') + ' (Settings > Secrets and variables > Actions).');
  process.exit(1);
}

function writeSummary(res) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (!f) return;
  try {
    fs.appendFileSync(f, '### Notifikasi script baru (mode: ' + mode + ')\n\nStatus: **' + res.statusCode + '**\n\n```json\n' + JSON.stringify(res.body, null, 2) + '\n```\n');
  } catch (e) { /* ringkasan hanya tambahan */ }
}

async function main() {
  process.env.PUSH_ADMIN_SECRET = crypto.randomBytes(24).toString('hex'); // kunci sekali pakai, hanya untuk pemeriksaan handler
  let redis = null;
  let previous = null;
  if (mode === 'baseline') {
    const { Redis } = require('@upstash/redis');
    redis = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
    previous = await redis.get(LAST_KEY);
    await redis.del(LAST_KEY);
    console.log('Patokan lama (' + (previous === null || previous === undefined ? 'tidak ada' : previous) + ') dihapus; id terbaru di situs dicatat sebagai patokan baru tanpa mengirim apa pun.');
  }

  const handler = require('../api/push-notify.js');
  const req = { method: 'POST', headers: { authorization: 'Bearer ' + process.env.PUSH_ADMIN_SECRET }, body: MODES[mode] };
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(o) { this.body = o; return this; },
  };
  let failed = false;
  try {
    await handler(req, res);
  } catch (e) {
    failed = true;
    console.error('Handler melempar error: ' + (e && e.message ? e.message : e));
  }
  const ok = !failed && res.statusCode >= 200 && res.statusCode < 300;
  if (mode === 'baseline' && !ok && previous !== null && previous !== undefined) {
    try { await redis.set(LAST_KEY, previous); console.error('Baseline gagal: patokan lama (' + previous + ') dikembalikan.'); } catch (e) { console.error('Baseline gagal dan patokan lama TIDAK bisa dikembalikan: ' + (e && e.message)); }
  }
  console.log('HTTP ' + res.statusCode);
  console.log(JSON.stringify(res.body, null, 2));
  writeSummary(res);
  process.exitCode = ok ? 0 : 1;
}

main().catch((e) => {
  console.error('Gagal: ' + (e && e.message ? e.message : e));
  process.exitCode = 1;
});
