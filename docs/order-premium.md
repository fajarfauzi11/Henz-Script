# Order Premium: riwayat pembeli dan status lewat Telegram

Order Script Premium Indonesia (QRIS) dicatat saat pembeli menekan **WhatsApp** atau **Telegram** di langkah pembayaran, baik dari popup
mahkota di header maupun tombol Premium di halaman post. Order Global (EUR) belum dicatat.

1. Browser menyimpan order di **Pesanan Saya**, tombol di dalam popup mahkota di bawah pilihan Indonesia/Global (localStorage `hz_orders_v1`, maksimal 30) dan mengirimnya ke `/api/order`.
2. Server menghitung harga sendiri, menyimpan order di Redis (`order:<kode>`, terhapus otomatis setelah 90 hari), lalu bot mengirim pesan ke admin.
3. Admin menekan **Diproses**, **Selesai**, atau **Dibatalkan**. Salah tekan bisa dikoreksi, karena tombol status lain selalu tersedia.
4. Pembeli melihat status terbaru saat membuka **Pesanan Saya**.

Kalau server gagal, tombol WhatsApp/Telegram tetap membuka chat seperti biasa. Order ditandai "Belum tercatat" dan dikirim ulang saat
Pesanan Saya dibuka lagi (paling lama 3 hari).

## Pemasangan (sekali saja)

1. **Push** semua berkas, lalu tunggu deploy Cloudflare Pages selesai.
2. Cloudflare Pages > project `henz-script` > Settings > Variables and Secrets > **Production**, tambahkan:

   | Variabel | Tipe | Isi |
   |---|---|---|
   | `TELEGRAM_BOT_TOKEN` | Secret | Token bot dari @BotFather, **sama** dengan secret di GitHub |
   | `TELEGRAM_ADMIN_CHAT_ID` | Secret | ID angka akun Telegram admin (bukan @username). Lebih dari satu dipisah koma |

   `KV_REST_API_URL` dan `KV_REST_API_TOKEN` sudah terisi sejak tahap 3c. ID angka bisa dilihat lewat bot seperti @userinfobot.
   Admin harus pernah menekan **Start** di bot.
3. **Retry deployment** supaya variabel terbaca.
4. GitHub > Actions > **Webhook order Telegram** > Run workflow > mode **pasang**. Workflow memeriksa dulu apakah server sudah siap dan
   token di GitHub sama dengan di Cloudflare; pesan galatnya menjelaskan apa yang kurang.

## Uji setelah pemasangan

1. Buka situs, klik mahkota, isi order percobaan, lanjut ke pembayaran, lalu tekan WhatsApp (pesannya tidak perlu dikirim).
2. Bot mengirim pesan order ke admin. Tekan **Diproses**.
3. Klik mahkota > **Pesanan Saya**: status berubah menjadi Diproses. Tekan **Dibatalkan** di Telegram untuk menutup order percobaan.

## Kalau bermasalah

| Gejala | Penyebab yang paling mungkin |
|---|---|
| Semua order "Belum tercatat" | Variabel Telegram belum diisi di Pages, atau belum Retry deployment (`/api/order` menjawab 503) |
| Order tercatat tetapi bot diam | Admin belum menekan Start di bot, atau ID admin salah |
| Tombol di Telegram berputar terus | Webhook belum dipasang. Jalankan workflow mode **cek** dan lihat "Galat terakhir" |
| Token bot diganti | Perbarui di GitHub **dan** Pages, Retry deployment, lalu jalankan mode **pasang** lagi |

Satu bot hanya bisa punya satu webhook. Pengumuman post baru (GitHub Actions) tidak terganggu, karena hanya mengirim pesan.

## Mengubah harga

Cukup ubah `CFG.price` di `public/js/premium-order.js`. Build menyalin harga itu ke `/js/premium-price.json` yang dibaca server, dan build gagal
bila formatnya tidak terbaca. Harga baris premium di halaman post dibaca server dari `data/posts/<slug>.json`.

## Keamanan dan batas

- Harga dari browser tidak dipakai. Kode order acak 8 karakter; `GET /api/order` hanya mengembalikan status, bukan isi order.
- Batas per IP per jam: 15 pencatatan, 240 pengecekan status.
- Webhook menolak permintaan tanpa kunci Telegram yang benar, dan hanya menerima tombol dari `TELEGRAM_ADMIN_CHAT_ID`.
- Order tercatat **bukan** bukti sudah bayar. Selalu cek mutasi QRIS sebelum menekan Diproses.

## Permintaan hapus dari pembeli

Upstash Console > Data Browser > hapus kunci `order:<kode>`, lalu hapus pesan bot-nya di Telegram.

## Berkas yang terlibat

`functions/api/order.js`, `functions/api/tg-order.js`, `functions/_lib/order.js`, `functions/_lib/redis.js`, `public/js/orders.js`,
`public/js/premium-order.js`, `public/partials/premium-popup.html` (jalankan `node sync-premium-popup.js` setelah diubah),
`public/partials/floating-menu.html`, `public/css/style.css`, `build.js`, `scripts/telegram-webhook.js`,
`.github/workflows/telegram-webhook.yml`, `i18n/ui.en.json`.
