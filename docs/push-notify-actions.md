# Notifikasi script baru lewat GitHub Actions

Sejak migrasi ke Cloudflare Pages, pengumuman post baru **tidak lagi lewat endpoint `/api/push-notify`** (fungsi Vercel yang tidak ada di
Cloudflare). Workflow `.github/workflows/push-notify.yml` kini menjalankan `scripts/push-notify-run.js`, yang memanggil handler yang SAMA
(`api/push-notify.js`, tidak diubah) langsung di dalam proses Node di GitHub Actions. Tidak memakai kuota Cloudflare sama sekali.

Yang dikirim, per post baru: push web (topic FCM `all`), embed Discord, foto + tombol di Telegram, dan pesan siap tempel ke DM admin
(untuk dibagikan manual ke WhatsApp). Mention peminta (dari tool post) ikut seperti sebelumnya.

## Secret repo (Settings > Secrets and variables > Actions)

Nilainya sama dengan environment variable di Vercel (nama sama persis).

| Secret | Wajib | Keterangan |
|---|---|---|
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | ya | Upstash Redis (token TULIS, bukan read-only). |
| `FIREBASE_SERVICE_ACCOUNT` | ya, kecuali mode `dry` dan `baseline` | Isi lengkap berkas JSON service account. Push dikirim lebih dulu; bila gagal, pengumuman Discord/Telegram untuk post itu juga tidak dikirim. |
| `DISCORD_WEBHOOK_URL`, `DISCORD_PING_ROLE_ID` | tidak | Kosong = Discord dilewati / tanpa ping. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_THREAD_ID` | tidak | Grup/channel Telegram dan topik forum (opsional). |
| `TELEGRAM_ADMIN_CHAT_ID` | tidak | ID akun admin (boleh beberapa, dipisah koma). Admin harus sudah menekan Start pada bot. |

`PUSH_ADMIN_SECRET` tidak lagi dipakai (skrip membuat kunci acak sekali pakai di dalam proses). Bila ada variabel Vercel berjenis
*Sensitive* yang nilainya tidak bisa dilihat lagi, buat nilai baru (token bot, webhook, atau service account) lalu isi di sini.

## Mode (Actions > Notifikasi script baru > Run workflow)

| Mode | Fungsi |
|---|---|
| `normal` | Kirim bila ada post dengan id lebih besar dari `push:last_notified_id`. Otomatis berjalan tiap push `posts.json`. |
| `dry` | Hanya menghitung: menampilkan `would_send` (daftar post yang akan diumumkan). Tidak mengirim dan tidak mengubah apa pun. |
| `test` | Pesan uji ke push, Discord, Telegram, dan DM admin. Tidak mengubah patokan. **Notifikasi uji push ikut terkirim ke semua pelanggan push.** |
| `testping` | Seperti `test`, tetapi pesan Discord benar-benar mem-ping role. |
| `baseline` | Menghapus patokan lama lalu mencatat id terbaru di situs sebagai patokan baru, TANPA mengirim apa pun. Patokan lama dikembalikan bila langkahnya gagal. |

## Pertama kali dipakai

Patokan di Redis tertinggal sejak pengumuman terakhir berhasil di era Vercel, jadi post yang terbit selama jeda akan dianggap "baru".

1. Isi secret di atas.
2. Jalankan mode `dry` dan baca `would_send` di log (atau ringkasan Job).
3. Bila daftarnya memang perlu diumumkan, jalankan `normal` (sampai 3 post dikirim satuan, lebih dari itu diringkas jadi satu pesan).
   Bila tidak perlu, jalankan `baseline`.
4. Opsional: `test` untuk memastikan Telegram, Discord, dan DM admin sampai.
5. Sesudahnya, tiap push `public/js/posts.json` yang menambah post akan mengumumkannya otomatis.

## Catatan penting

- Workflow menunggu situs live memuat id post terbaru (sampai sekitar 13 menit) sebelum mengirim. Bila gagal dengan pesan "Situs live belum memuat id ...",
  periksa deployment Cloudflare Pages-nya.
- Patokan maju per post dan kunci `push:lock` (120 detik) mencegah pengiriman ganda bila dua workflow berjalan berdekatan.
- Push web ke pengunjung baru menunggu lonceng dipulihkan (tahap 3a). Perangkat yang service worker-nya dilepas mode hemat baru menerima push lagi setelah itu.
  Discord, Telegram, dan DM admin langsung bekerja.
- Repo ini publik, jadi log Actions bisa dibaca siapa saja. Handler tidak mencetak token, URL webhook, atau identitas peminta, dan GitHub menyamarkan
  nilai secret. Jangan menambahkan `console.log` yang mencetak environment.

## Pemecahan masalah

| Pesan di log | Artinya |
|---|---|
| `Secret repo belum diatur: ...` | Secret yang disebut belum diisi (hanya nama yang dicetak). |
| `HTTP 502` dengan `FCM send gagal (403/401 ...)` | `FIREBASE_SERVICE_ACCOUNT` salah/kedaluwarsa atau API FCM belum diaktifkan. Tidak ada pengumuman terkirim dan patokan tidak maju. |
| `HTTP 409` | Pengiriman lain sedang berjalan (kunci `push:lock`, kedaluwarsa sendiri dalam 120 detik). Jalankan ulang. |
| `discord ... failed` / `telegram ... failed` dalam JSON | Webhook/bot ditolak (izin, ID chat, atau bot belum di-Start). Push tetap terkirim; patokan tetap maju. |
| `HTTP 502` dengan `posts.json HTTP ...` | Situs tidak bisa dibaca saat pengiriman. Jalankan ulang setelah situs normal. |

## Berkas yang terlibat

`.github/workflows/push-notify.yml`, `scripts/push-notify-run.js`, `api/push-notify.js` dan `api/_lib/fcm.js` (tidak diubah).
