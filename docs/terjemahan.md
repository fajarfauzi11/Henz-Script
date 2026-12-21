# Terjemahan Bahasa Inggris (metode "tukar teks di halaman")

Pengunjung memilih **ID | EN** di menu pengaturan (⚙️). Alamat halaman tidak berubah; teks Indonesia ditukar dengan terjemahan
Inggris di browser. Teks yang belum punya terjemahan tetap tampil dalam bahasa Indonesia (tidak ada yang kosong/rusak).

## Berkas

| Berkas | Isi |
|---|---|
| `i18n/ui.en.json` | Kamus antarmuka buatan tangan: menu, tombol, judul, label (`strings`) + pola teks berangka/bernama (`patterns`). Kunci berawalan `h1:` hanya berlaku di judul `<h1>` dua warna yang urutan katanya dibalik. |
| `i18n/tm.en.json` | Memori terjemahan mesin: lore, deskripsi skill, tooltip, halaman panjang. Diisi skrip penerjemah (tahap 2). Boleh disunting manual untuk memperbaiki terjemahan. |
| `scripts/i18n-core.js` | Pengambil potongan teks dari HTML + penyaring nama (dipakai `build.js` dan skrip penerjemah). |
| `public/js/i18n.js` | Penukar teks di browser (ikut `app.js`): kamus, pengamat perubahan, kembali ke Indonesia tanpa muat ulang. |

Saat build, `buildI18n()` (paling akhir di `build.js`) menyisipkan skrip awal `#hz-i18n-init` ke `<head>` setiap halaman yang
memuat `app.js`, menulis `dist/i18n/en/ui.<hash>.json`, dan membuat kamus khusus halaman `dist/i18n/en/p/<hash>.json` dari memori
terjemahan (hanya teks yang ada di halaman itu). Pagar build gagal kalau kamus yang dirujuk halaman tidak ada.

## Saklar dan uji

- `HZ_I18N=1` (variabel build di Cloudflare Pages): baris **Bahasa** tampil untuk semua pengunjung. Tanpa saklar ini baris tetap
  tersembunyi, jadi fitur bisa dipasang bertahap tanpa terlihat setengah jadi.
- Uji tanpa saklar: buka halaman mana pun dengan `?lang=en` (kembali: `?lang=id`). Selama bahasa Inggris aktif, baris Bahasa ikut tampil.
- Pengunjung yang memilih Indonesia (bawaan) tidak mengunduh kamus apa pun.
- `I18N_MISSING_OUT=missing.json node build.js` menulis daftar teks yang belum diterjemahkan (beserta jumlah halamannya).

## Menambah / memperbaiki terjemahan antarmuka

Tambahkan pasangan ke `strings` di `i18n/ui.en.json` dengan teks sumber **persis** seperti yang tampil di halaman (spasi beruntun
tidak masalah). Untuk teks yang berisi angka atau nama, pakai `patterns`: `["^(\\d+) script tersedia$", "$1 scripts available"]`
(urutan berpengaruh; pola dicek setelah `strings`). Build gagal dengan pesan jelas kalau JSON atau regex-nya rusak.
Elemen yang tidak boleh diterjemahkan: beri atribut `translate="no"` atau class `notranslate`.

## Tahap 2: terjemahan otomatis (GitHub Actions)

Skrip `scripts/translate-en.js` + workflow `.github/workflows/translate-en.yml` ("Terjemahan Inggris (i18n)").

1. Daftar paket **DeepL API Developer** (gratis, tanpa kartu) di https://www.deepl.com/pro-api, buat API key.
   Paket ini memberi **total 1.000.000 karakter sekali pakai (tidak direset bulanan)**. Terjemahan awal situs butuh ±460 ribu.
2. GitHub repo > Settings > Secrets and variables > Actions > New repository secret: `DEEPL_API_KEY` = kunci tadi.
3. Tab Actions > "Terjemahan Inggris (i18n)" > Run workflow. Sebaiknya pertama kali centang **dry_run** untuk melihat jumlah
   karakter tanpa memakai kuota, lalu jalankan lagi tanpa centang.
4. Workflow meng-commit `i18n/tm.en.json` ke main (pengirim: github-actions[bot]) dan Cloudflare Pages membangun ulang.
   **Di GitHub Desktop, Pull dulu sebelum Push** supaya tidak bentrok dengan commit dari workflow.

Setelah itu setiap push yang mengubah data post / halaman / partial otomatis menerjemahkan teks baru saja (teks yang sudah ada di
memori tidak pernah dikirim ulang). Nama hero, skin, skill, kategori, dan istilah situs (Fix SFX, Vignate, ZArchiver, dll.) dilindungi.

Kalau kuota DeepL habis: workflow tetap hijau dengan peringatan "Kuota penerjemah habis", progres tersimpan. Untuk lanjut, buat
resource **Azure Translator** paket F0 (gratis 2 juta karakter per bulan, direset bulanan) dan isi secret `AZURE_TRANSLATOR_KEY`
(+ `AZURE_TRANSLATOR_REGION`, misalnya `southeastasia`, bila resource-nya regional). Hapus secret DeepL atau pilih provider "azure"
saat Run workflow. Tanpa secret apa pun, workflow yang dipicu push dilewati (tidak gagal).

Memperbaiki terjemahan mesin: sunting nilainya langsung di `i18n/tm.en.json` (kuncinya = teks Indonesia), commit, push.
Uji lokal tanpa kuota: `DRY_RUN=1 node scripts/translate-en.js`.

Catatan: `dist/` ikut dilacak git di repo ini, dan skrip terjemahan menjalankan `build.js` sehingga `dist/` di mesin GitHub ikut berubah.
Workflow membuang perubahan itu sebelum menyimpan; hanya `i18n/tm.en.json` yang di-commit. Hasil terjemahan setiap run juga disimpan
sebagai artifact `tm-en-<nomor run>` (30 hari). Kalau langkah "Simpan hasil ke repo" gagal: buka halaman run > Artifacts, unduh,
ekstrak, timpa `i18n/tm.en.json` di repo, lalu commit dan push. Kuota yang sudah terpakai tidak perlu dipakai ulang.

## Tahap 3: teks yang dibuat JavaScript

Teks yang muncul belakangan (dropdown & hasil pencarian, menu ⚙️: Riwayat/Favorit/Log Update/Notifikasi, toast, gerbang download,
popup premium & Order Script Premium) diterjemahkan oleh pengamat halaman (MutationObserver) memakai `i18n/ui.en.json`:

- `strings`: teks persis seperti tampil -> terjemahan. Satu potongan teks = satu entri. Kalimat yang dipotong oleh `<b>`/`<a>`
  (mis. "Kami tidak menemukan script untuk kata kunci <b>“x”</b>. Coba ...") ditulis per potongan.
- `patterns`: untuk teks berangka/bernama, mis. `^Menemukan (\d+) script yang sesuai\.$` -> `Found $1 matching scripts.`
  Bagian hasil yang diberi ⟦...⟧ diterjemahkan lagi (mis. tanggal di "Script baru · 21 Desember 2026" -> "New script · 21 Dec 2026").
- "Kategori <nama>" di Log Update: polanya dibuat otomatis saat build dari daftar kategori.
- Catatan pembaruan dari tool post (`upd.n` di posts.json) ikut diterjemahkan otomatis oleh workflow, sama seperti teks halaman.
- Isian pengunjung dan pesan yang dikirim ke admin (popup Order Script Premium) diberi `translate="no"` dan tidak pernah diterjemahkan.

Kalau menambah teks baru di JavaScript: tambahkan terjemahannya ke `i18n/ui.en.json` (atau polanya bila memuat angka/nama).
Teks yang belum ada di kamus tetap tampil dalam Bahasa Indonesia (tidak pernah kosong/rusak). Uji cepat: buka halaman dengan `?lang=en`.

## Bahasa awal pengunjung & label menu

- Pengunjung yang belum pernah memilih ID/EN mendapat tebakan otomatis (hanya saat `HZ_I18N=1`, dihitung di browser, tidak disimpan):
  bahasa browser Indonesia/Melayu/Jawa/Sunda -> ID; zona waktu Indonesia (WIB/WITA/WIT) -> ID apa pun bahasa browsernya;
  bot mesin pencari (Googlebot, Lighthouse, dll.) -> ID supaya indeks Google tetap versi Indonesia; selain itu (mis. Tagalog, Inggris di luar Indonesia) -> EN.
  Begitu pengunjung menekan ID atau EN di menu (atau membuka `?lang=id` / `?lang=en`), pilihannya disimpan dan selalu menang.
- Label baris di menu ⚙️ sengaja dibalik: mode Indonesia menampilkan "Language", mode Inggris menampilkan "Bahasa".
