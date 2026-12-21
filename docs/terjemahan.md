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
