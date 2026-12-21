# Mode Cloudflare

Mode build untuk **Cloudflare Pages**. Di Cloudflare, request ke aset statis gratis dan tanpa batas, jadi pembatasan "mode hemat" (dibuat karena
kuota Edge Request Vercel) tidak lagi perlu. Mode ini memulihkan fitur yang dimatikan mode hemat, tanpa menambah request berbayar atau berkuota.

## Menyalakan / mematikan

1. Cloudflare > Workers & Pages > project `henz-script` > Settings > Variables and Secrets (Production).
2. **Nyalakan:** tambah `HZ_CF` = `1` (Plain text) dan **hapus** `HZ_SAVER`. Pertahankan `HZ_VIEW_ENDPOINT` (URL Worker `henz-view`).
3. Deployments > Retry deployment, atau push commit baru.
4. Cek Build Log: `mode Cloudflare: HZ_POST ditanam di N halaman post` dan `Pagar pengaman build: OK`.

**Jalan mundur:** isi `HZ_SAVER` = `1` lagi. `HZ_SAVER` selalu menang atas `HZ_CF`, jadi keluarannya persis mode hemat. Jangan memakai mode normal
(tanpa keduanya) di Cloudflare: mode normal memanggil `/api/*` milik Vercel yang tidak ada di Cloudflare.

| Variabel | Fungsi |
|---|---|
| `HZ_CF` | `1` = mode Cloudflare. |
| `HZ_VIEW_ENDPOINT` | URL Worker pencatat view. Kosong = view tidak dicatat (build mencetak peringatan). |
| `HZ_BLOCK_BOTS` | `1` = robots.txt tetap menutup bot rendah-nilai (`meta-webindexer`, `PetalBot`, `AhrefsBot`, `Amazonbot`, `GPTBot`) di mode Cloudflare. Kosong = tidak ditutup. |
| `HZ_SKIP_VIEWS_SNAPSHOT` | `1` = lewati snapshot angka view saat build (build lokal). |

## Yang dipulihkan dibanding mode hemat

| Fitur | Mode Cloudflare |
|---|---|
| CSS dan JS | Dari Pages sendiri (`/css/style.css?v=`, `/js/app.js?v=`), bukan jsDelivr. Workflow `cdn-assets.yml` tidak diperlukan (boleh dibiarkan). |
| Berkas data (`posts.json`, `heroes.json`, `categories.json`, `hero-popular.json`) | Dari Pages sendiri, diunduh normal di halaman post, riwayat, lonceng, dan saran pencarian. |
| Manifest PWA | Kembali (baris "Install Aplikasi" di Chrome/Android). |
| Service worker dan cache offline | Kembali; `sw.js` normal. Pengunjung yang SW-nya dilepas mode hemat terdaftar lagi otomatis lewat penanda `hz_sw_want`. |
| robots.txt | Tanpa blokir bot (kecuali `HZ_BLOCK_BOTS=1`). `/search` tetap ditutup. |
| Cache header | `public/_headers` (pengganti header `vercel.json`): aset berhash immutable, `sw.js`, manifest, tipe XML sitemap. |

## Yang TETAP dibatasi (sampai API dipindahkan)

Berkas `api/*` adalah fungsi Vercel dan belum ada di Cloudflare, jadi build memasang `window.HZ_NOAPI=1`:

- Tidak ada request `/api/*` sama sekali dari pengunjung.
- Notifikasi push dijeda (modal lonceng menjelaskan). Data langganan di perangkat tetap tersimpan, penanda `hz_sw_killed` tidak dihapus.
- Angka view tetap snapshot saat build (sama seperti mode hemat), tanpa pembaruan langsung.
- View dicatat lewat Worker `henz-view` (1 kali per post per sesi); ini memakai kuota harian Workers Free, bukan kuota Pages.

## Tahap 3c: endpoint peminta (`/api/push-requester`)

Fitur "mention peminta" di tool post kini memakai **Pages Function** `functions/api/push-requester.js` (URL tetap `https://www.henzscript.com/api/push-requester`,
tool tidak perlu diubah selain teks petunjuk). Fungsi ini menyimpan data peminta ke Redis pada kunci `req:{id}` (30 hari) dengan format yang sama persis
seperti versi Vercel, jadi pengumuman post baru di GitHub Actions (`api/push-notify.js`, tahap 3b) membacanya tanpa perubahan.

Variabel yang wajib ada di Pages (Settings > Variables and Secrets, **Production**, tipe **Secret**). Variabel Pages dipakai saat build sekaligus oleh Function:

| Variabel | Isi |
|---|---|
| `REQUESTER_SECRET` | Sama dengan nilai di Vercel dulu (minimal 16 karakter) dan sama dengan isian "Kunci endpoint peminta" di tool. |
| `KV_REST_API_TOKEN` | Token Upstash yang bisa **menulis** (bukan `KV_REST_API_READ_ONLY_TOKEN`). |
| `KV_REST_API_URL` | Sudah ada. |

Setelah variabel ditambah atau diubah, jalankan deploy ulang (variabel baru hanya berlaku untuk deploy sesudahnya).

Catatan:

- Function ini tidak bergantung pada `HZ_NOAPI` / `HZ_PUSH`: pengunjung tidak pernah memanggilnya, hanya tool. Lonceng (tahap 3a) tetap dijeda.
- `public/_routes.json` (tahap 3a) memakai `include: ["/api/*"]`, jadi endpoint ini ikut dilayani; halaman lain tetap statis dan tidak memakai kuota Function.
- Berkas sengaja mandiri (tanpa `functions/_lib`).
- `api/push-requester.js` (versi Vercel) dibiarkan di repo; Pages tidak membacanya.
- Cek cepat setelah deploy: `curl -i -X POST https://www.henzscript.com/api/push-requester` harus menjawab **401** (bukan 404/405 dari halaman statis).

## Tahap 3a: lonceng notifikasi (`/api/push-subscribe`)

Lonceng dan tombol "Aktifkan Notifikasi" kembali berfungsi lewat **Pages Function** `functions/api/push-subscribe.js` (URL tetap `/api/push-subscribe`).
Fungsi ini mendaftarkan / membatalkan token FCM ke topic `all` dan mencatatnya di hash Redis `push:subs`, sama seperti versi Vercel. Pengumuman post
baru tetap dikirim GitHub Actions (tahap 3b) ke topic yang sama.

Berkas: `functions/api/push-subscribe.js`, `functions/_lib/fcm.js` (tanda tangan JWT lewat WebCrypto), `functions/_lib/redis.js`, `public/_routes.json`,
`public/js/notify.js` (lonceng tidak lagi dijeda bila halaman memuat `window.HZ_PUSH=1`), `build.js` (variabel `HZ_PUSH`, sudah ada sebelumnya).

Variabel di Pages (Settings > Variables and Secrets, **Production**):

| Variabel | Tipe | Isi |
|---|---|---|
| `HZ_PUSH` | Plain text | `1` = lonceng aktif. Hapus / kosongkan = lonceng kembali dijeda (jalan mundur). |
| `FIREBASE_SERVICE_ACCOUNT` | Secret | Isi lengkap file JSON service account Firebase project `henz-script` (sama dengan secret GitHub `FIREBASE_SERVICE_ACCOUNT`). |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Secret | Sudah diisi di tahap 3c. |

`HZ_PUSH=1` hanya berlaku bersama `HZ_CF=1`. Build gagal bila `HZ_PUSH=1` tetapi `functions/api/push-subscribe.js` tidak ada, dan pagar build memastikan
`window.HZ_PUSH=1` ada di semua halaman (atau tidak ada sama sekali bila `HZ_PUSH` kosong). `window.HZ_NOAPI=1` tetap ada karena `/api/view` belum dipindahkan.

`public/_routes.json` membatasi Functions hanya ke `/api/*`; halaman, CSS, JS, dan gambar tetap statis (tidak memakai kuota Function).
Rate limit: 30 permintaan per IP per jam (kunci Redis `push:rl:<ip>`).

Cek setelah deploy:

1. Build Log tidak berisi `HZ_PUSH=1 tetapi ...` dan diakhiri `Pagar pengaman build: OK`.
2. Console situs: `window.HZ_PUSH` bernilai `1`.
3. PowerShell: `curl.exe -i -X POST https://www.henzscript.com/api/push-subscribe` menjawab **400** `Token tidak valid` (Function aktif).
4. Klik lonceng > Aktifkan Notifikasi > Izinkan. Tab Riwayat terbuka tanpa pesan gagal. Lalu jalankan workflow pengumuman mode `test` di GitHub Actions:
   notifikasi uji harus muncul di perangkat.

## `_headers`

Cloudflare Pages tidak membaca `vercel.json`. `public/_headers` disalin apa adanya ke `dist/_headers` (LF murni, maksimal 100 aturan; pagar build
memeriksanya). `_headers` tidak bisa mencocokkan query string, jadi `/js/posts.json` sengaja tanpa aturan (tetap dicek ulang tiap kali); tiga berkas data
lain immutable karena semua pemanggilnya memakai `?v=<hash>` atau `?t=<waktu>`.

## Uji lokal

`HZ_CF=1 HZ_VIEW_ENDPOINT=https://henz-view.<akun>.workers.dev HZ_SKIP_VIEWS_SNAPSHOT=1 node build.js`, lalu `npx wrangler pages dev dist` (membaca `_headers` seperti
produksi).

## Berkas yang terlibat

`build.js` (flag `CF`, `BLOCK_BOTS`, `window.HZ_NOAPI`, `injectSaverPostIds`, pagar `_headers` dan mode), `public/js/main.js` (cabang `HZ_NOAPI` dan `HZ_VIEW_EP`),
`public/js/notify.js` (status dijeda), `public/_headers`.

## Pengaman cache basi CSS/JS (21 Des 2026)

Kejadian: setelah deploy, halaman baru tampil dengan CSS/JS lama (pill "Koleksi Script" tanpa gaya dan tidak bisa diklik). Penyebab: URL
`/css/style.css?v=<hash baru>` sempat dijawab deployment lama, lalu isi lama itu disimpan edge Cloudflare di bawah URL baru dengan
`immutable` 1 tahun. Kode situs sendiri benar.

Dua lapis pengaman:

1. `public/_headers`: `Cloudflare-CDN-Cache-Control: no-store` untuk CSS/JS/data berversi. Edge zona henzscript.com tidak lagi menyimpan
   berkas itu (Pages tetap melayaninya gratis tanpa batas); cache browser tetap 1 tahun.
2. HTML (`build.js`, `injectCacheBust`): tag CSS dan `app.js` membawa `integrity="sha384-..."` dari isi persis dist. Isi yang tidak cocok
   ditolak browser, lalu `onerror` memuat salinan segar dari `?v=<hash>&f=<jam>` (tanpa integrity). Pagar build memeriksa nilai integrity
   cocok dengan dist dan semua tag punya integrity.

Kalau tetap terlihat CSS/JS lama setelah deploy: Cloudflare dashboard > domain henzscript.com > Caching > Configuration > Purge Cache >
Custom Purge, isi URL `https://www.henzscript.com/css/style.css?v=<hash>` dan `https://www.henzscript.com/js/app.js?v=<hash>`
(lihat hash-nya di view-source), atau Purge Everything.

Tambahan (21 Des 2026, setelah pengaman terpasang): browser yang SUDAH terlanjur menyimpan isi lama tetap memuat cadangan di setiap halaman
(halaman sempat tampil tanpa CSS / berkedip, dan header V2 tampil di posisi atas karena penanda scroll diukur sebelum CSS datang). Perbaikan:

- `ASSET_EPOCH` di `build.js` ikut menentukan ?v= CSS/JS. Dinaikkan ke `2` supaya semua browser mengambil URL baru. Naikkan lagi bila
  kejadian serupa terulang (tidak perlu purge apa pun).
- Cadangan memperbaiki diri: `fetch(URL utama, {cache:'reload'})` menimpa salinan salah di cache browser, jadi kedipan paling banyak sekali.
- `main.js`: penanda header (`hz-header-sentinel`) diukur ulang saat `load` dan setelah font siap.
