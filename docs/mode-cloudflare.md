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
- Tanpa `public/_routes.json`, Pages hanya menjalankan Function untuk `/api/push-requester`; halaman lain tetap statis dan tidak memakai kuota Function.
  Bila tahap 3a nanti memasang `public/_routes.json`, pastikan `/api/push-requester` ikut ada di daftar `include`.
- Berkas sengaja mandiri (tanpa `functions/_lib`), supaya tidak bertabrakan dengan berkas tahap 3a.
- `api/push-requester.js` (versi Vercel) dibiarkan di repo; Pages tidak membacanya.
- Cek cepat setelah deploy: `curl -i -X POST https://www.henzscript.com/api/push-requester` harus menjawab **401** (bukan 404/405 dari halaman statis).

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
