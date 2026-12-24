/* functions/_lib/order.js — Bagian bersama untuk order Script Premium (dipakai functions/api/order.js dan functions/api/tg-order.js).

   Penyimpanan (Redis Upstash), satu hash per order, kunci "order:<ID>", terhapus otomatis setelah 90 hari:
     d  = JSON isi order (lihat buildOrder di functions/api/order.js)  — ditulis sekali, tidak pernah diubah
     st = status: wait | process | done | cancel (kosong = wait)       — hanya ditulis lewat tombol di Telegram admin
     u  = waktu status terakhir berubah (epoch ms)
     m  = JSON [[chat_id, message_id], ...] pesan bot ke admin (kosong = notifikasi belum berhasil terkirim)
   Tidak ada nama, nomor, atau alamat IP pembeli di dalam order.

   Variabel Pages (Production, tipe Secret): TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID (ID angka; boleh beberapa, dipisah koma),
   KV_REST_API_URL, KV_REST_API_TOKEN. Panduan: docs/order-premium.md. */

export const ORDER_TTL = 90 * 24 * 60 * 60;
/* 8 karakter tanpa 0/O/1/I/L (31^8 = +-850 miliar kemungkinan): tidak bisa ditebak, tetap mudah dibaca. Sama dengan public/js/orders.js. */
export const ID_RE = /^HZ-[2-9A-HJKMNP-Z]{8}$/;
export const STATUS = {
  wait: { label: 'Menunggu Verifikasi', icon: '\u{1F552}', btn: 'Menunggu' },
  process: { label: 'Diproses', icon: '\u{1F6E0}\u{FE0F}', btn: 'Diproses' },
  done: { label: 'Selesai', icon: '\u2705', btn: 'Selesai' },
  cancel: { label: 'Dibatalkan', icon: '\u274C', btn: 'Dibatalkan' },
};

export function orderKey(id) { return 'order:' + id; }
export function isStatus(s) { return Object.prototype.hasOwnProperty.call(STATUS, s); }
export function normStatus(s) { return isStatus(s) ? s : 'wait'; }

/* Token dan ID admin. ready=false bila salah satunya belum diisi / formatnya salah. */
export function telegramConfig(env) {
  const token = String((env && env.TELEGRAM_BOT_TOKEN) || '').trim();
  const tokenOk = /^\d{6,12}:[\w-]{30,}$/.test(token);
  const admins = String((env && env.TELEGRAM_ADMIN_CHAT_ID) || '').split(/[\s,;]+/).filter((x) => /^\d{5,15}$/.test(x)).slice(0, 5);
  return { token: tokenOk ? token : '', admins, ready: tokenOk && admins.length > 0 };
}

/* Kunci webhook diturunkan dari token bot, jadi tidak ada secret tambahan yang harus diisi. Rumus yang sama dipakai scripts/telegram-webhook.js. */
export async function webhookSecret(token) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hz-order-webhook:' + token));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function safeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0, n = Math.max(x.length, y.length); i < n; i++) diff |= (i < x.length ? x[i] : 0) ^ (i < y.length ? y[i] : 0);
  return diff === 0;
}

/* Satu panggilan Bot API. Tidak pernah melempar error dan tidak pernah mencatat token. Hasil: objek result, atau null bila gagal. */
export async function tgCall(token, method, params) {
  try {
    const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(8000),
    });
    let j = null;
    try { j = await r.json(); } catch (e) { j = null; }
    if (r.ok && j && j.ok) return j.result === undefined ? true : j.result;
    const desc = j && j.description ? String(j.description).slice(0, 200) : '';
    if (/message is not modified/i.test(desc)) return true; // tombol yang sama ditekan dua kali: bukan kegagalan
    console.error('telegram ' + method + ' HTTP ' + r.status + (desc ? ' ' + desc : ''));
  } catch (e) {
    console.error('telegram ' + method + ': ' + (e && e.name));
  }
  return null;
}

function htmlEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function fmtIdr(n) { return 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
export function fmtWib(ms) {
  const d = new Date(Number(ms) + 7 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return d.getUTCDate() + ' ' + mon[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ', ' + p(d.getUTCHours()) + '.' + p(d.getUTCMinutes()) + ' WIB';
}

/* Isi pesan bot untuk satu order + status saat ini (HTML Telegram). */
export function orderMessage(id, d, st, u) {
  const s = STATUS[normStatus(st)];
  const L = ['\u{1F451} <b>Order Premium</b> \u00b7 <code>' + htmlEsc(id) + '</code>', ''];
  if (d.k === 'p') {
    L.push('<b>Script:</b> ' + htmlEsc(d.ti ? d.ti + ' \u2014 ' + d.n : d.n));
    L.push('<b>Halaman:</b> ' + htmlEsc(d.url));
  } else {
    L.push('<b>Hero &amp; Skin:</b> ' + htmlEsc(d.h));
    L.push('<b>Replace:</b> ' + htmlEsc(d.r));
    L.push('<b>Nama &amp; kategori asli:</b> ' + (d.o ? 'Ya' : 'Tidak'));
    L.push('<b>Fix tambahan:</b> ' + (d.f ? 'Ya' : 'Tidak'));
  }
  L.push('<b>Total:</b> ' + fmtIdr(d.p) + ' (QRIS)');
  L.push('<b>Dikirim lewat:</b> ' + (d.v === 'tg' ? 'Telegram' : 'WhatsApp'));
  L.push('<b>Waktu:</b> ' + fmtWib(d.t));
  L.push('');
  L.push(s.icon + ' <b>Status: ' + s.label + '</b>' + (u ? '\nDiubah ' + fmtWib(u) : ''));
  if (normStatus(st) === 'wait') L.push('<i>Cek mutasi QRIS dulu sebelum menekan Diproses.</i>');
  return L.join('\n');
}

/* Tombol: tiga status selain status saat ini, supaya salah tekan selalu bisa dikoreksi. callback_data maksimal 64 byte. */
export function orderKeyboard(id, st) {
  const now = normStatus(st);
  const b = Object.keys(STATUS).filter((k) => k !== now).map((k) => ({ text: STATUS[k].icon + ' ' + STATUS[k].btn, callback_data: 'o:' + k + ':' + id }));
  return { inline_keyboard: [b.slice(0, 2), b.slice(2)] };
}
