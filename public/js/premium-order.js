/* premium-order.js — Popup "Order Script Premium" (tombol mahkota emas di header, [data-hz-order]).
   Digabung ke dist/js/app.js oleh build.js (makeAppBundle), jadi tidak ada request JS tambahan.
   Markup popup dibuat lewat JS saat PERTAMA kali dibuka (tidak menambah ukuran HTML 377 halaman). Gaya: bagian
   "Order Script Premium" di style.css (memakai kerangka modal .hz-fm-overlay / .hz-fm-modal yang sama dengan popup Notifikasi).

   Alur: langkah 1 = benefit + form (Hero & Skin, Replace, 2 centang opsional) -> langkah 2 = ringkasan + cara bayar
   (QRIS untuk Indonesia, Eneba untuk Global) + tombol WhatsApp / Telegram berisi pesan pesanan yang sudah terisi.
   Isian form hanya hidup selama halaman terbuka. Begitu tombol WhatsApp/Telegram di langkah 2 ditekan (Indonesia), order dicatat lewat
   window.hzOrders (orders.js): riwayat "Pesanan Saya" + server + bot Telegram admin. Order Global belum dicatat.
   Tombol "Pesanan Saya" ada di baris di bawah pilihan wilayah (kedua langkah); tombol kembali di sana membuka lagi popup ini dengan isian utuh.
   Harga idr di CFG.price juga dipakai server: build.js menyalinnya ke /js/premium-price.json, jadi cukup diubah di sini.

   Ubah harga / kontak / teks di bagian KONFIGURASI di bawah. Daftar benefit SAMA dengan popup benefit di
   public/partials/premium-popup.html (array TB): bila salah satu diubah, samakan yang lain. */
(function(){
  'use strict';

  /* ===================== KONFIGURASI ===================== */
  var CFG = {
    wa: '6285142600821',            // nomor WhatsApp admin (format internasional, tanpa +)
    tg: 'ffguilo',                  // username Telegram admin
    eneba: 'https://www.eneba.com/paypal-instant-top-up-1-eur-global',
    qris: '/img/qris-henz-shop.png',
    /* Harga dalam satuan terkecil: IDR rupiah, EUR sen. base = harga dasar, add = tambahan per centang.
       was = harga normal sebelum diskon (opsional): bila ada dan lebih besar dari base, harga coret + label persen tampil. Hapus was = diskon berakhir. */
    price: { idr: { base: 10000, was: 15000, add: 5000 }, eur: { base: 150, add: 50 } },
    maxLen: 60                      // batas karakter kolom Hero & Skin dan Replace
  };
  var IC = {
    fx: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    sfx: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    bg: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3L16 12l4 4.5"/>',
    head: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.2"/><path d="M6.2 18.4a6.5 6.5 0 0 1 11.6 0"/>',
    lang: '<path d="M4 6h9M8.5 4v2M6 6c.5 3 2.5 5.5 5.5 7M12 6c-.5 3-3 6-7 7.5"/><path d="M12.5 20l4.5-10 4.5 10M14 17h6"/>',
    pack: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/><path d="M9.5 9.2l5-2.8"/>',
    dl: '<path d="M12 4v10M7.5 10l4.5 4.5 4.5-4.5M5 19h14"/>',
    upd: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>'
  };
  /* Teks per bahasa: [0] Indonesia (IDR, QRIS), [1] Global (Inggris, EUR, Eneba). */
  var TX = [
    {
      lang: 'id', ttl: 'Order Script Premium', ttl2: 'Pembayaran Order', ben: 'Benefit', ord: 'Pesanan Saya',
      it: [['pack', 'File Dibuat Sendiri dan Terkompres'], ['fx', 'Full Effect & Sound Kualitas Premium'], ['sfx', 'Perbaikan SFX Replay & Musuh'],
           ['bg', 'Share Background / Splash Art'], ['head', 'Head Icon / Icon Hero'], ['lang', 'Voice Hero Mendukung Semua Bahasa'],
           ['dl', 'File Langsung (Download Tanpa Iklan)'], ['upd', 'Akses Update Terbaru']],
      hero: 'Hero & Skin', heroPh: 'Contoh: Fanny Aspirant', code: 'Kode order',
      rep: 'Replace / Skin yang diubah', repPh: 'Contoh: Starlight',
      orig: 'Nama & kategori skin menyesuaikan skin asli', origSub: 'Opsional',
      fix: 'Fix Tambahan, seperti fix size dll', fixSub: 'Ceklis jika skin butuh perbaikan tambahan, wajib diskusikan dengan admin sebelum pembayaran',
      disc: 'Hero dan Efek Transform Beda Harga, Diskusikan Dahulu Dengan Admin',
      total: 'Total', next: 'Lanjut ke Pembayaran', need: 'Isi Hero & Skin dan Replace dulu',
      back: 'Ubah pesanan', yes: 'Ya', no: 'Tidak', sOrig: 'Nama & kategori asli', sFix: 'Fix tambahan', pay: 'Pembayaran',
      send: 'Kirim pesanan + bukti bayar ke admin (pesan otomatis terisi):',
      unsure: 'Jika masih ragu bisa diskusi dengan admin sebelum melakukan pembayaran',
      qrCap: 'Ketuk untuk perbesar', qrFail: 'QRIS gagal dimuat. Hubungi admin lewat tombol di bawah.', qrZoomHint: 'Ketuk di mana saja untuk menutup',
      steps: function(t){ return ['Scan QRIS dari e-wallet atau m-banking.', 'Ketik nominal <b>' + t + '</b>, lalu bayar.', 'Kirim bukti pembayaran ke admin.', 'Script dikirim setelah pembayaran terverifikasi.']; },
      msgHead: 'Halo admin Henz, saya mau order script premium:', msgPay: 'QRIS', msgEnd: 'Berikut bukti pembayaran saya:',
      ask: 'Halo admin Henz, saya mau diskusi dulu soal order script premium.',
      close: 'Tutup', zoomLbl: 'Perbesar kode QRIS'
    },
    {
      lang: 'en', ttl: 'Premium Script Order', ttl2: 'Order Payment', ben: 'Benefits', ord: 'My Orders',
      it: [['pack', 'Self-Made & Compressed Files'], ['fx', 'Full Effect & Sound Premium Quality'], ['sfx', 'Fix SFX Replay & Enemy'],
           ['bg', 'Share Background / Splash Art'], ['head', 'Head Icon / Icon Hero'], ['lang', 'Voice Hero Support All Languages'],
           ['dl', 'Direct File (No ads Download)'], ['upd', 'Get Access to the Latest Updates']],
      hero: 'Hero & Skin', heroPh: 'Example: Fanny Aspirant',
      rep: 'Replacement', repPh: 'Example: Starlight',
      orig: 'Skin name & category match the original skin', origSub: 'Optional',
      fix: 'Additional Fix, e.g. size fix etc.', fixSub: 'Check if the skin needs extra fixes, must be discussed with admin before payment',
      disc: 'Heroes & Transform Effects Are Priced Differently, Discuss With Admin First',
      total: 'Total', next: 'Continue to Payment', need: 'Fill in Hero & Skin and Replacement first',
      back: 'Edit order', yes: 'Yes', no: 'No', sOrig: 'Original name & category', sFix: 'Additional fix', pay: 'Payment',
      send: 'Send your order + payment link to admin (message is pre-filled):',
      unsure: "If you're still unsure, you can discuss with admin before making a payment",
      qrCap: 'Tap to enlarge', qrFail: 'QRIS failed to load. Contact admin with the buttons below.', qrZoomHint: 'Tap anywhere to close',
      steps: function(t){ return ['Buy <b>PayPal Instant Top Up</b> on Eneba worth <b>' + t + '</b> using the link below.', 'After purchase, Eneba gives you an instant top-up link.', 'Send that link to admin below. <b class="hz-po-em">Don\'t open or redeem it yourself.</b>', 'Admin verifies it, then sends you the script.']; },
      msgHead: 'Hello admin Henz, I want to order a premium script:', msgPay: 'PayPal top-up via Eneba', msgEnd: 'Here is my Eneba top-up link:',
      ask: 'Hello admin Henz, I would like to discuss a premium script order first.',
      close: 'Close', zoomLbl: 'Enlarge QRIS code'
    }
  ];
  var SVG_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.79h-.01c-1.77 0-3.51-.48-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88zm8.41-18.3A11.81 11.81 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41z"/></svg>';
  var SVG_TG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.94 4.66l-3.12 14.73c-.23 1.04-.85 1.3-1.72.81l-4.75-3.5-2.29 2.2c-.25.25-.47.47-.96.47l.34-4.84 8.81-7.96c.38-.34-.08-.53-.6-.19L6.75 13.24l-4.69-1.47c-1.02-.32-1.04-1.02.21-1.51L20.6 3.2c.85-.31 1.59.19 1.34 1.46z"/></svg>';
  var SVG_CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#F2C037" stroke="#B8860B" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  var SVG_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  var SVG_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  var SVG_NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var SVG_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var SVG_FLAG = '<svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true"><rect x="0.5" y="0.5" width="19" height="13" rx="2.5" fill="#fff" stroke="#c9c9c9"/><path d="M3 .5h14A2.5 2.5 0 0 1 19.5 3v4h-19V3A2.5 2.5 0 0 1 3 .5z" fill="#E70011"/></svg>';
  var SVG_GLOBE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M4.5 7.5h15M4.5 16.5h15"/></svg>';
  var SVG_EXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
  var SVG_BAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l1 13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg>';
  var SVG_ZOOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/></svg>';

  /* ===================== STATE ===================== */
  var st = { i: 0, hero: '', rep: '', orig: false, fix: false, step: 1, code: '' };
  var built = false, ov = null, lastFocus = null, E = {};

  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clean(s){ return String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CFG.maxLen); }
  function adds(){ return (st.orig ? 1 : 0) + (st.fix ? 1 : 0); }
  function amount(cur){ var p = CFG.price[cur]; return p.base + p.add * adds(); }
  function fmtIdr(n){ return 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function fmtEur(c){ return '€' + (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2)); }
  function fmtAdd(i){ return '+' + (i === 0 ? fmtIdr(CFG.price.idr.add) : fmtEur(CFG.price.eur.add)); }
  function totalText(){ return st.i === 0 ? fmtIdr(amount('idr')) : fmtEur(amount('eur')); }
  /* Diskon mata uang yang sedang dipilih: {was: total sebelum diskon, off: label persen}, atau null. Persen dihitung dari total (termasuk centang). */
  function promo(){
    var cur = st.i === 0 ? 'idr' : 'eur', p = CFG.price[cur];
    if(!p.was || p.was <= p.base) return null;
    var full = p.was + p.add * adds();
    return { was: st.i === 0 ? fmtIdr(full) : fmtEur(full), off: '-' + Math.round((p.was - p.base) / full * 100) + '%' };
  }
  function ready(){ return !!(clean(st.hero) && clean(st.rep)); }

  /* Isi order untuk hzOrders (hanya Indonesia/QRIS). */
  function info(){ return { k: 'c', h: clean(st.hero), r: clean(st.rep), o: st.orig ? 1 : 0, f: st.fix ? 1 : 0, p: amount('idr') }; }
  function message(){
    var t = TX[st.i];
    var lines = [t.msgHead].concat(st.code ? ['• ' + t.code + ': ' + st.code] : [], [
      '• ' + t.hero + ': ' + clean(st.hero),
      '• ' + t.rep + ': ' + clean(st.rep),
      '• ' + t.sOrig + ': ' + (st.orig ? t.yes : t.no),
      '• ' + t.sFix + ': ' + (st.fix ? t.yes : t.no),
      '• ' + t.total + ': ' + totalText() + ' (' + t.msgPay + ')',
      '', t.msgEnd]);
    return lines.join('\n');
  }
  function waUrl(text){ return 'https://wa.me/' + CFG.wa + '?text=' + encodeURIComponent(text); }
  function tgUrl(text){ return 'https://t.me/' + CFG.tg + '?text=' + encodeURIComponent(text); }

  /* ===================== MARKUP ===================== */
  function build(){
    ov = document.createElement('div');
    ov.className = 'hz-fm-overlay hz-po';
    ov.id = 'hz-po';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'hz-po-title');
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML =
      '<div class="hz-fm-modal hz-po-modal">' +
        '<div class="hz-fm-head">' +
          '<h2 class="hz-fm-modal-title hz-po-title" id="hz-po-title">' + SVG_CROWN + '<span id="hz-po-ttl"></span></h2>' +
          '<button type="button" class="hz-fm-close" id="hz-po-close">' + SVG_X + '</button>' +
        '</div>' +
        '<div class="hz-po-scroll" id="hz-po-scroll">' +
          '<div class="hz-po-seg" role="group" aria-label="Wilayah / Region">' +
            '<span class="hz-po-th" id="hz-po-th"></span>' +
            '<button type="button" class="hz-po-sb" data-i="0" aria-pressed="true">' + SVG_FLAG + 'Indonesia - IDR</button>' +
            '<button type="button" class="hz-po-sb" data-i="1" aria-pressed="false">' + SVG_GLOBE + 'Global - €</button>' +
          '</div>' +
          /* Baris bersama: kiri = judul Benefit (langkah 1) atau Ubah pesanan (langkah 2), kanan = Pesanan Saya */
          '<div class="hz-po-bar">' +
            '<div class="hz-po-sec" id="hz-po-ben"></div>' +
            '<button type="button" class="hz-po-back" id="hz-po-back" hidden>' + SVG_BACK + '<span id="hz-po-back-t"></span></button>' +
            '<button type="button" class="hz-po-ord" id="hz-po-ord" aria-haspopup="dialog">' + SVG_BAG + '<span id="hz-po-ord-t"></span><span class="hz-fm-item-count" id="hz-po-ord-n" hidden>0</span></button>' +
          '</div>' +
          /* Langkah 1 */
          '<div id="hz-po-s1">' +
            '<div id="hz-po-list"></div>' +
            '<hr class="hz-po-hr">' +
            '<label class="hz-po-lbl" for="hz-po-hero" id="hz-po-l1"></label>' +
            '<input class="hz-po-in" id="hz-po-hero" type="text" autocomplete="off" maxlength="' + CFG.maxLen + '" required aria-required="true">' +
            '<label class="hz-po-lbl" for="hz-po-rep" id="hz-po-l2"></label>' +
            '<input class="hz-po-in" id="hz-po-rep" type="text" autocomplete="off" maxlength="' + CFG.maxLen + '" required aria-required="true">' +
            '<button type="button" class="hz-po-chk" id="hz-po-orig" role="checkbox" aria-checked="false"><span class="hz-po-box">' + SVG_CHECK + '</span>' +
              '<span class="hz-po-ct"><span id="hz-po-orig-t"></span><small id="hz-po-orig-s"></small></span><span class="hz-po-add" id="hz-po-orig-a"></span></button>' +
            '<button type="button" class="hz-po-chk" id="hz-po-fix" role="checkbox" aria-checked="false"><span class="hz-po-box">' + SVG_CHECK + '</span>' +
              '<span class="hz-po-ct"><span id="hz-po-fix-t"></span><small id="hz-po-fix-s"></small></span><span class="hz-po-add" id="hz-po-fix-a"></span></button>' +
          '</div>' +
          /* Langkah 2 */
          '<div id="hz-po-s2" hidden>' +
            '<div class="hz-po-sum" id="hz-po-sum"></div>' +
            '<div class="hz-po-sec" id="hz-po-pay"></div>' +
            '<div class="hz-po-p0" id="hz-po-p0">' +
              '<div class="hz-po-qcol"><button type="button" class="hz-po-qrb" id="hz-po-qrb">' +
                '<img id="hz-po-qr" width="132" height="132" alt="QRIS Henz Shop" decoding="async">' +
                '<span class="hz-po-zi" id="hz-po-zi" aria-hidden="true">' + SVG_ZOOM + '</span>' +
                '<span class="hz-po-qrfail" id="hz-po-qrfail"></span></button>' +
                '<div class="hz-po-qcap"><b>Henz Shop · QRIS</b><span id="hz-po-qcap"></span></div></div>' +
              '<div class="hz-po-steps" id="hz-po-st0"></div>' +
            '</div>' +
            '<div class="hz-po-p1" id="hz-po-p1"><div class="hz-po-steps" id="hz-po-st1"></div></div>' +
            '<p class="hz-po-cl" id="hz-po-cl"></p>' +
            '<div class="hz-po-contacts">' +
              '<a class="hz-po-cb hz-po-wa" id="hz-po-wa" href="#" target="_blank" rel="noopener">' + SVG_WA + 'WhatsApp</a>' +
              '<a class="hz-po-cb hz-po-tg" id="hz-po-tg" href="#" target="_blank" rel="noopener">' + SVG_TG + 'Telegram</a>' +
            '</div>' +
            '<div class="hz-od-note" id="hz-po-note" role="status" hidden></div>' +
            '<p class="hz-po-unsure" id="hz-po-unsure"></p>' +
            '<div class="hz-po-msg" id="hz-po-msg" translate="no"></div>' + /* pesan yang benar-benar terkirim ke admin: tidak diterjemahkan */
          '</div>' +
        '</div>' +
        /* Bar bawah langkah 1 (selalu terlihat) */
        '<div class="hz-po-foot" id="hz-po-foot">' +
          '<p class="hz-po-disc"><span id="hz-po-disc"></span>' +
            '<a class="hz-po-mini hz-po-wa" id="hz-po-dwa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp admin">' + SVG_WA + '</a>' +
            '<a class="hz-po-mini hz-po-tg" id="hz-po-dtg" href="#" target="_blank" rel="noopener" aria-label="Telegram admin">' + SVG_TG + '</a></p>' +
          '<div class="hz-po-tot"><span class="hz-po-tr"><span class="hz-po-tl" id="hz-po-tl"></span><i class="hz-po-off" id="hz-po-off" aria-hidden="true" hidden></i></span>' +
            '<s class="hz-po-was" id="hz-po-was" aria-hidden="true" hidden></s><span class="hz-po-tv" id="hz-po-tv"></span></div>' +
          '<button type="button" class="hz-po-go" id="hz-po-go" aria-disabled="true"><span id="hz-po-go-t"></span>' + SVG_NEXT + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="hz-po-zoom" id="hz-po-zoom" hidden><div class="hz-po-zoom-card"><img id="hz-po-qr2" alt="QRIS Henz Shop"><b>Henz Shop · QRIS</b><span id="hz-po-zhint"></span></div></div>';
    document.body.appendChild(ov);

    ['ttl', 'close', 'scroll', 's1', 's2', 'ben', 'list', 'l1', 'l2', 'hero', 'rep', 'orig', 'fix', 'orig-t', 'orig-s', 'orig-a', 'fix-t', 'fix-s', 'fix-a',
     'back', 'back-t', 'ord', 'ord-t', 'sum', 'pay', 'p0', 'p1', 'qrb', 'qr', 'zi', 'qrfail', 'qcap', 'st0', 'st1', 'cl', 'wa', 'tg', 'note', 'unsure', 'msg',
     'foot', 'disc', 'dwa', 'dtg', 'tl', 'tv', 'off', 'was', 'go', 'go-t', 'th', 'zoom', 'qr2', 'zhint'].forEach(function(k){ E[k] = document.getElementById('hz-po-' + k); });

    /* --- Peristiwa --- */
    E.close.addEventListener('click', close);
    ov.addEventListener('click', function(e){ if(e.target === ov) close(); });
    Array.prototype.forEach.call(ov.querySelectorAll('.hz-po-sb'), function(b){
      b.addEventListener('click', function(){ st.i = Number(b.getAttribute('data-i')) === 1 ? 1 : 0; render(); });
    });
    E.hero.addEventListener('input', function(){ st.hero = E.hero.value; E.hero.classList.remove('hz-po-err'); renderPrice(); });
    E.rep.addEventListener('input', function(){ st.rep = E.rep.value; E.rep.classList.remove('hz-po-err'); renderPrice(); });
    E.orig.addEventListener('click', function(){ st.orig = !st.orig; renderPrice(); });
    E.fix.addEventListener('click', function(){ st.fix = !st.fix; renderPrice(); });
    E.go.addEventListener('click', function(){
      if(!ready()){
        var miss = !clean(st.hero) ? E.hero : E.rep;
        if(!clean(st.hero)) E.hero.classList.add('hz-po-err');
        if(!clean(st.rep)) E.rep.classList.add('hz-po-err');
        miss.focus();
        return;
      }
      st.step = 2; render(); E.scroll.scrollTop = 0; E.back.focus();
    });
    E.back.addEventListener('click', function(){ st.step = 1; render(); E.scroll.scrollTop = 0; E.hero.focus(); });
    /* Order dicatat saat tombol chat ditekan; tautannya sendiri tetap terbuka seperti biasa. */
    [['wa', E.wa], ['tg', E.tg]].forEach(function(x){
      x[1].addEventListener('click', function(){
        if(st.i !== 0 || !st.code) return;
        window.hzOrders.commit(info(), x[0], st.code);
        window.hzOrders.note(E.note, st.code, openOrders);
      });
    });
    E.ord.addEventListener('click', openOrders);
    E.qr.addEventListener('error', function(){ E.qr.style.display = 'none'; E.zi.style.display = 'none'; E.qrfail.style.display = 'block'; E.qrb.disabled = true; });
    E.qrb.addEventListener('click', function(){ if(E.qrb.disabled) return; E.qr2.src = CFG.qris; E.zoom.hidden = false; });
    E.zoom.addEventListener('click', function(){ E.zoom.hidden = true; E.qrb.focus(); });
    document.addEventListener('keydown', onKey);
    built = true;
  }

  /* ===================== RENDER ===================== */
  function renderPrice(){
    var t = TX[st.i], ok = ready();
    E.orig.classList.toggle('on', st.orig); E.orig.setAttribute('aria-checked', st.orig ? 'true' : 'false');
    E.fix.classList.toggle('on', st.fix); E.fix.setAttribute('aria-checked', st.fix ? 'true' : 'false');
    E.tv.textContent = totalText();
    var pr = promo();
    E.off.hidden = E.was.hidden = !pr;
    if(pr){ E.off.textContent = pr.off; E.was.textContent = pr.was; }
    E.go.classList.toggle('off', !ok);
    E.go.setAttribute('aria-disabled', ok ? 'false' : 'true');
    E.go.title = ok ? '' : t.need;
    var ask = t.ask + (clean(st.hero) ? '\n' + t.hero + ': ' + clean(st.hero) : '');
    E.dwa.href = waUrl(ask); E.dtg.href = tgUrl(ask);
  }
  function render(){
    var t = TX[st.i], i = st.i;
    ov.setAttribute('lang', t.lang);
    E.ttl.textContent = st.step === 1 ? t.ttl : t.ttl2;
    E.close.setAttribute('aria-label', t.close);
    E.th.style.transform = i === 1 ? 'translateX(100%)' : 'none';
    Array.prototype.forEach.call(ov.querySelectorAll('.hz-po-sb'), function(b){ b.setAttribute('aria-pressed', Number(b.getAttribute('data-i')) === i ? 'true' : 'false'); });
    /* langkah 1 */
    E.ben.textContent = t.ben;
    E.ord.hidden = !window.hzOrders;
    E['ord-t'].textContent = t.ord;
    if(window.hzOrders) window.hzOrders.badge();
    E.list.innerHTML = t.it.map(function(x){
      return '<div class="hz-po-li"><span class="hz-po-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[x[0]] || IC.fx) + '</svg></span><span class="hz-po-t">' + esc(x[1]) + '</span></div>';
    }).join('');
    E.l1.textContent = t.hero; E.hero.placeholder = t.heroPh;
    E.l2.textContent = t.rep; E.rep.placeholder = t.repPh;
    E['orig-t'].textContent = t.orig; E['orig-s'].textContent = t.origSub; E['orig-a'].textContent = fmtAdd(i);
    E['fix-t'].textContent = t.fix; E['fix-s'].textContent = t.fixSub; E['fix-a'].textContent = fmtAdd(i);
    E.disc.textContent = t.disc;
    E.tl.textContent = t.total;
    E['go-t'].textContent = t.next;
    renderPrice();
    E.s1.hidden = E.ben.hidden = st.step !== 1;
    E.foot.hidden = st.step !== 1;
    E.s2.hidden = E.back.hidden = st.step !== 2;
    if(st.step === 2){
      st.code = i === 0 && window.hzOrders ? window.hzOrders.codeFor(info()) : '';
      window.hzOrders && window.hzOrders.note(E.note, st.code && window.hzOrders.has(st.code) ? st.code : '', openOrders);
      var tot = totalText(), pr = promo(), rows = [[t.hero, clean(st.hero)], [t.rep, clean(st.rep)], [t.sOrig, st.orig ? t.yes : t.no], [t.sFix, st.fix ? t.yes : t.no]];
      E['back-t'].textContent = t.back;
      /* Isian pembeli (nama hero/skin) tidak pernah diterjemahkan (translate="no"); label barisnya boleh. */
      E.sum.innerHTML = (st.code ? '<div><span>' + esc(t.code) + '</span><span translate="no">' + esc(st.code) + '</span></div>' : '') + rows.map(function(r, k){ return '<div><span>' + esc(r[0]) + '</span><span' + (k < 2 ? ' translate="no"' : '') + '>' + esc(r[1]) + '</span></div>'; }).join('') +
        '<div class="hz-po-sumt"><span>' + esc(t.total) + '</span><span>' + (pr ? '<s class="hz-po-was" aria-hidden="true">' + esc(pr.was) + '</s><i class="hz-po-off" aria-hidden="true">' + esc(pr.off) + '</i>' : '') + esc(tot) + '</span></div>';
      E.pay.textContent = t.pay;
      var steps = t.steps(esc(tot)).map(function(s, k){ return '<p class="hz-po-st"><span class="hz-po-n">' + (k + 1) + '</span><span>' + s + '</span></p>'; });
      if(i === 0){
        E.st0.innerHTML = steps.join('');
        E.qcap.textContent = t.qrCap; E.qrfail.textContent = t.qrFail; E.qrb.setAttribute('aria-label', t.zoomLbl); E.zhint.textContent = t.qrZoomHint;
        if(!E.qr.getAttribute('src')) E.qr.src = CFG.qris; // QRIS baru diunduh saat langkah pembayaran Indonesia dibuka
      } else {
        steps.splice(1, 0, '<a class="hz-po-eneba" href="' + esc(CFG.eneba) + '" target="_blank" rel="noopener">Open Eneba ' + SVG_EXT + '</a>');
        E.st1.innerHTML = steps.join('');
      }
      E.p0.hidden = i !== 0; E.p1.hidden = i !== 1;
      E.cl.textContent = t.send;
      E.unsure.textContent = t.unsure;
      var msg = message();
      E.msg.textContent = msg;
      E.wa.href = waUrl(msg); E.tg.href = tgUrl(msg);
    }
  }

  /* ===================== BUKA / TUTUP ===================== */
  function open(from){
    if(!built) build();
    lastFocus = from || null;
    if(typeof window.hzFmClosePanel === 'function') window.hzFmClosePanel();
    render();
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('hz-fm-lock');
    setTimeout(function(){ E.close.focus(); }, 30);
  }
  function close(){
    if(!ov || !ov.classList.contains('open')) return;
    E.zoom.hidden = true;
    ov.classList.remove('open');
    ov.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('hz-fm-lock');
    if(lastFocus && lastFocus.focus && lastFocus.offsetParent !== null) lastFocus.focus();
  }
  /* Pindah ke Pesanan Saya. Isian dan langkah tetap tersimpan, jadi tombol kembali di sana melanjutkan popup ini. */
  function openOrders(){
    var from = lastFocus;
    close();
    window.hzOrders.open(from, function(){ open(from); });
  }
  function onKey(e){
    if(!ov || !ov.classList.contains('open')) return;
    var k = e.key || '';
    if(k === 'Escape' || k === 'Esc'){
      if(!E.zoom.hidden){ E.zoom.hidden = true; E.qrb.focus(); return; }
      close(); return;
    }
    if(k === 'Enter' && st.step === 1 && (e.target === E.hero || e.target === E.rep)){ e.preventDefault(); E.go.click(); return; }
    if(k === 'Tab'){
      var f = ov.querySelectorAll('a[href], button, input'), vis = [];
      for(var j = 0; j < f.length; j++){ if(f[j].offsetParent !== null && !f[j].disabled) vis.push(f[j]); }
      if(!vis.length) return;
      var a = vis[0], z = vis[vis.length - 1];
      if(e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); }
      else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
    }
  }

  function init(){
    var btns = document.querySelectorAll('[data-hz-order]');
    Array.prototype.forEach.call(btns, function(b){ b.addEventListener('click', function(){ open(b); }); });
  }
  window.hzOrderOpen = function(){ open(null); };
  window.hzOrderContact = { wa: CFG.wa, tg: CFG.tg, svgWa: SVG_WA, svgTg: SVG_TG }; // dipakai orders.js (tombol tanya admin)
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
