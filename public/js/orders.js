/* orders.js — "Pesanan Saya": riwayat order Script Premium di browser ini + pengiriman order ke server (/api/order).
   Digabung ke dist/js/app.js oleh build.js, SEBELUM premium-order.js. Gaya: bagian "Pesanan Saya" di style.css.

   Alur: pembeli menekan WhatsApp/Telegram di langkah pembayaran (popup mahkota atau tombol Premium di post) -> commit(): order disimpan di
   localStorage dan dikirim ke functions/api/order.js -> bot Telegram memberi tahu admin -> admin mengubah status lewat tombol di Telegram ->
   status diambil lagi saat "Pesanan Saya" dibuka (tidak pernah dicek terus-menerus, supaya hemat kuota).
   Dibuka dari popup order (premium-order.js, tombol di bawah pilihan wilayah) dan dari baris "tersimpan" setelah order dikirim.
   Hanya order Indonesia (QRIS) yang dicatat; Global menyusul. Tautan WhatsApp/Telegram tetap berfungsi walau server gagal.

   localStorage hz_orders_v1 = maks 30 order, terbaru dulu:
     { i:kode, t:waktu, k:'c'|'p', h, r, o, f (custom) | slug, n, ti (post), p:total, v:'wa'|'tg', s:status, u:waktu status,
       ok: 0 belum tercatat di server | 1 tercatat | -1 ditolak server, x:1 = sudah tidak ada di server (lewat 90 hari) } */
(function(){
  'use strict';
  var KEY = 'hz_orders_v1', MAX = 30, DAY = 864e5;
  var API = '/api/order';
  var RETRY_MS = 3 * DAY;           // sama dengan RETRY_WINDOW di functions/api/order.js
  var MIN_REFRESH = 10000;          // jeda minimal antar pengecekan status
  var ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  var ID_RE = /^HZ-[2-9A-HJKMNP-Z]{8}$/;
  var ST = {
    wait: { t: 'Menunggu Verifikasi', n: 1, d: 'Kirim bukti pembayaran ke admin kalau belum.' },
    process: { t: 'Diproses', n: 2, d: 'Pembayaran diterima, admin sedang menyiapkan script-mu.' },
    done: { t: 'Selesai', n: 3, d: 'Script sudah dikirim admin lewat chat.' },
    cancel: { t: 'Dibatalkan', n: 0, d: 'Order ini dibatalkan. Hubungi admin kalau ada pertanyaan.' }
  };
  var OFF = { t: 'Belum tercatat', n: 0, d: 'Order belum tercatat otomatis. Kirim kode ini ke admin lewat chat.' };

  /* ===================== PENYIMPANAN ===================== */
  var mem = null; // cadangan bila localStorage diblokir (mode privat tertentu)
  function valid(e){ return !!e && typeof e === 'object' && ID_RE.test(e.i) && Number(e.t) > 0 && (e.k === 'c' || e.k === 'p') && Object.prototype.hasOwnProperty.call(ST, e.s); }
  function load(){
    if(mem) return mem.slice();
    try{ var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(valid).slice(0, MAX) : []; }catch(e){ return []; }
  }
  function save(a){
    a = a.slice(0, MAX);
    if(mem){ mem = a; return; }
    try{ if(a.length) localStorage.setItem(KEY, JSON.stringify(a)); else localStorage.removeItem(KEY); }catch(e){ mem = a; }
  }
  function patch(id, o){
    var a = load(), hit = false;
    a.forEach(function(e){ if(e.i === id){ hit = true; for(var k in o) e[k] = o[k]; } });
    if(hit){ save(a); sync(); }
  }
  function isActive(e){ return (e.s === 'wait' || e.s === 'process') && !e.x && Date.now() - e.t < 30 * DAY; }

  /* ===================== KODE ORDER ===================== */
  function newId(){
    var out = '', b = new Uint8Array(24), i;
    while(out.length < 8){
      (window.crypto || window.msCrypto).getRandomValues(b);
      for(i = 0; i < b.length && out.length < 8; i++) if(b[i] < 248) out += ABC.charAt(b[i] % 31); // 248 = 31*8: sebaran rata
    }
    return 'HZ-' + out;
  }
  function sig(e){ return e.k === 'c' ? ['c', e.h, e.r, e.o ? 1 : 0, e.f ? 1 : 0].join('\n') : ['p', e.slug, e.n, e.p].join('\n'); }
  var pend = {};
  /* Kode untuk isi order ini. Isi yang sama = kode yang sama (menekan WhatsApp lalu Telegram, atau mengulang dalam 24 jam, tidak membuat order dobel);
     isi berubah = kode baru. Belum menyimpan apa pun sampai commit(). */
  function codeFor(info){
    var s = sig(info), a = load(), i;
    for(i = 0; i < a.length; i++) if(a[i].s === 'wait' && !a[i].x && Date.now() - a[i].t < DAY && sig(a[i]) === s) return a[i].i;
    if(!pend[s]) pend[s] = newId();
    return pend[s];
  }

  /* ===================== SERVER ===================== */
  var sending = {};
  function send(e){
    if(sending[e.i] || !window.fetch) return Promise.resolve();
    sending[e.i] = 1;
    var body = { id: e.i, k: e.k, v: e.v, t: e.t };
    if(e.k === 'c'){ body.h = e.h; body.r = e.r; body.o = e.o ? 1 : 0; body.f = e.f ? 1 : 0; }
    else { body.slug = e.slug; body.n = e.n; body.p = e.p; }
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).then(function(r){
      if(r.status === 400 || r.status === 413) return { bad: 1 };
      return r.ok ? r.json() : null;
    }).catch(function(){ return null; }).then(function(j){
      delete sending[e.i];
      if(j && j.bad) patch(e.i, { ok: -1 });
      else if(j && j.ok && ST[j.s]) patch(e.i, { ok: 1, s: j.s, u: j.u || 0, p: Number(j.p) || e.p });
      else sync();
    });
  }
  function commit(info, via, id){
    var a = load(), e = null, k;
    a.forEach(function(x){ if(x.i === id) e = x; });
    if(e){
      if(e.ok === 1) return; // sudah tercatat; tombol kedua hanya membuka chat
      send(e); return;
    }
    e = { i: id, t: Date.now(), s: 'wait', u: 0, ok: 0, v: via };
    for(k in info) e[k] = info[k];
    delete pend[sig(info)];
    a.unshift(e); save(a);
    send(e); sync();
  }
  var lastRef = 0, refState = ''; // '' | 'load' | 'ok' | 'err'
  function refresh(force){
    if(refState === 'load' || !window.fetch) return;
    if(!force && Date.now() - lastRef < MIN_REFRESH) return;
    var a = load(), now = Date.now();
    var redo = a.filter(function(e){ return e.ok === 0 && now - e.t < RETRY_MS; });
    /* Yang sudah selesai/dibatalkan masih dicek 1 hari, karena admin bisa mengoreksi salah tekan. */
    var ids = a.filter(function(e){ return e.ok === 1 && !e.x && (isActive(e) || now - (e.u || e.t) < DAY); }).map(function(e){ return e.i; }).slice(0, 20);
    if(!redo.length && !ids.length){ refState = ''; renderFoot(); return; }
    lastRef = now; refState = 'load'; renderFoot();
    var jobs = redo.slice(0, 5).map(send);
    var bad = false;
    if(ids.length) jobs.push(fetch(API + '?ids=' + ids.join(','), { cache: 'no-store' }).then(function(r){ if(!r.ok) throw new Error('http'); return r.json(); }).then(function(j){
      if(!j || !j.ok || !j.orders) throw new Error('isi');
      var L = load(), again = [];
      L.forEach(function(e){
        if(ids.indexOf(e.i) === -1 || !(e.i in j.orders)) return;
        var o = j.orders[e.i];
        if(!o){ e.x = 1; return; }
        if(ST[o.s]){ e.s = o.s; e.u = o.u || 0; }
        if(!o.n && now - e.t < RETRY_MS) again.push(e); // tercatat tapi bot gagal mengabari admin: minta server mencoba lagi
      });
      save(L);
      again.slice(0, 3).forEach(send);
    }).catch(function(){ bad = true; }));
    Promise.all(jobs).then(function(){ refState = bad ? 'err' : 'ok'; sync(); });
  }

  /* ===================== TAMPILAN ===================== */
  var built = false, ov = null, E = {}, lastFocus = null, onBack = null, confirming = false;
  var SVG = {
    bag: '<path d="M6 7h12l1 13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    ref: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><polyline points="20 4 20 11 13 11"/>',
    bin: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'
  };
  function svg(k, w){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SVG[k] + '</svg>'; }
  function el(tag, cls, text, raw){
    var n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text != null) n.textContent = text;
    if(raw) n.setAttribute('translate', 'no'); // isian pembeli / kode / harga: tidak diterjemahkan
    return n;
  }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function fmtTime(d){ return pad(d.getHours()) + '.' + pad(d.getMinutes()); }
  function fmtDate(ts){ var d = new Date(ts); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + fmtTime(d); }
  function fmtIdr(n){ return 'Rp ' + String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function nameOf(e){ return e.k === 'c' ? e.h : (e.ti ? e.ti + ' \u2014 ' : '') + e.n; }

  function build(){
    ov = el('div', 'hz-fm-overlay hz-od');
    ov.id = 'hz-od';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'hz-od-title'); ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML =
      '<div class="hz-fm-modal">' +
        '<div class="hz-fm-head"><button type="button" class="hz-fm-close hz-od-back" id="hz-od-back" aria-label="Kembali" hidden>' + svg('back', 2.4) + '</button>' +
          '<h2 class="hz-fm-modal-title" id="hz-od-title">' + svg('bag', 2.2) + '<span>Pesanan Saya</span></h2>' +
          '<button type="button" class="hz-fm-close" id="hz-od-close" aria-label="Tutup">' + svg('x', 2.2) + '</button></div>' +
        '<p class="hz-fm-modal-sub">Order Script Premium dari browser ini. Simpan kode order-mu, karena riwayat ini hilang kalau data browser dihapus.</p>' +
        '<div class="hz-fm-list" id="hz-od-list"></div>' +
        '<div class="hz-od-foot" id="hz-od-foot">' +
          '<div class="hz-od-main" id="hz-od-main"><button type="button" class="hz-od-ref" id="hz-od-ref">' + svg('ref', 2.2) + '<span>Perbarui</span></button>' +
            '<span class="hz-od-info" id="hz-od-info" role="status" aria-live="polite"></span>' +
            '<button type="button" class="hz-fm-clear" id="hz-od-clear">' + svg('bin') + '<span>Hapus</span></button></div>' +
          '<div class="hz-od-ask" id="hz-od-ask" hidden><span class="hz-fm-confirm-text">Hapus riwayat pesanan di browser ini? Order di admin tidak ikut dibatalkan.</span>' +
            '<span class="hz-fm-confirm-btns"><button type="button" class="hz-fm-cancel" id="hz-od-no">Batal</button><button type="button" class="hz-fm-confirm-yes" id="hz-od-yes">Ya, Hapus</button></span></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    ['close', 'back', 'list', 'foot', 'main', 'ref', 'info', 'clear', 'ask', 'no', 'yes'].forEach(function(k){ E[k] = document.getElementById('hz-od-' + k); });
    E.close.addEventListener('click', close);
    E.back.addEventListener('click', function(){ var f = onBack; close(); if(f) f(); });
    ov.addEventListener('click', function(e){ if(e.target === ov) close(); });
    E.ref.addEventListener('click', function(){ refresh(); });
    E.clear.addEventListener('click', function(){ confirming = true; renderFoot(); E.no.focus(); });
    E.no.addEventListener('click', function(){ confirming = false; renderFoot(); E.clear.focus(); });
    E.yes.addEventListener('click', function(){ confirming = false; save([]); refState = ''; sync(); E.close.focus(); });
    document.addEventListener('keydown', onKey);
    built = true;
  }
  function contact(kind, e){
    var c = window.hzOrderContact; if(!c) return null;
    var text = 'Halo admin Henz, saya mau tanya soal order ' + e.i + ' (' + nameOf(e) + ').';
    var a = el('a', 'hz-od-ct hz-po-' + kind);
    a.href = (kind === 'wa' ? 'https://wa.me/' + c.wa : 'https://t.me/' + c.tg) + '?text=' + encodeURIComponent(text);
    a.target = '_blank'; a.rel = 'noopener';
    a.setAttribute('aria-label', kind === 'wa' ? 'WhatsApp admin' : 'Telegram admin');
    a.innerHTML = kind === 'wa' ? c.svgWa : c.svgTg;
    return a;
  }
  function card(e){
    var off = e.ok !== 1 && !sending[e.i], s = off ? OFF : ST[e.s], c = el('div', 'hz-od-card'), r, i, n, tag;
    c.setAttribute('data-id', e.i);
    r = el('div', 'hz-od-top');
    r.appendChild(el('span', 'hz-od-id', e.i, true));
    r.appendChild(el('span', 'hz-od-chip hz-od-chip--' + (off ? 'off' : e.s), s.t));
    c.appendChild(r);
    if(e.k === 'p' && /^[a-z0-9-]+$/i.test(e.slug || '')){ n = el('a', 'hz-od-name', nameOf(e), true); n.href = '/post/' + e.slug; }
    else n = el('div', 'hz-od-name', nameOf(e), true);
    c.appendChild(n);
    if(e.k === 'c'){
      r = el('div', 'hz-od-tags');
      tag = el('span', 'hz-od-tag'); tag.appendChild(el('span', '', 'Replace')); tag.appendChild(el('b', '', e.r, true)); r.appendChild(tag);
      if(e.o) r.appendChild(el('span', 'hz-od-tag', 'Nama & kategori asli'));
      if(e.f) r.appendChild(el('span', 'hz-od-tag', 'Fix tambahan'));
      c.appendChild(r);
    }
    if(!off && e.s !== 'cancel'){
      r = el('div', 'hz-od-bar'); r.setAttribute('aria-hidden', 'true');
      for(i = 1; i <= 3; i++) r.appendChild(el('i', i <= s.n ? 'on' : ''));
      c.appendChild(r);
    }
    c.appendChild(el('p', 'hz-od-hint', s.d));
    r = el('div', 'hz-od-bot');
    n = el('div', 'hz-od-pay'); n.appendChild(el('b', '', fmtIdr(e.p), true)); n.appendChild(el('span', '', fmtDate(e.t), true)); r.appendChild(n);
    if(e.s !== 'done') ['wa', 'tg'].forEach(function(k){ var a = contact(k, e); if(a) r.appendChild(a); });
    c.appendChild(r);
    return c;
  }
  function renderFoot(){
    if(!built) return;
    var any = load().length > 0;
    if(!any) confirming = false;
    E.foot.hidden = !any; E.main.hidden = confirming; E.ask.hidden = !confirming;
    E.ref.classList.toggle('spin', refState === 'load');
    E.ref.disabled = refState === 'load';
    E.info.textContent = refState === 'load' ? 'Memeriksa status\u2026' : refState === 'err' ? 'Gagal memeriksa status' : refState === 'ok' ? 'Terakhir dicek ' + fmtTime(new Date(lastRef)) : '';
  }
  function render(){
    if(!built) return;
    var a = load(), box = E.list, top = box.scrollTop, act = document.activeElement, d, b;
    var fid = act && box.contains(act) && act.closest ? act.closest('[data-id]') : null, fh = fid ? act.className : '';
    fid = fid ? fid.getAttribute('data-id') : '';
    while(box.firstChild) box.removeChild(box.firstChild);
    if(!a.length){
      d = el('div', 'hz-fm-empty');
      d.appendChild(el('strong', '', 'Belum ada pesanan'));
      d.appendChild(el('span', '', 'Order Script Premium yang kamu kirim ke admin akan muncul di sini.'));
      if(typeof window.hzOrderOpen === 'function'){
        b = el('button', 'hz-od-cta', 'Order Script Premium'); b.type = 'button';
        b.addEventListener('click', function(){ close(); window.hzOrderOpen(); });
        d.appendChild(b);
      }
      box.appendChild(d);
    } else a.forEach(function(e){ box.appendChild(card(e)); });
    box.scrollTop = top;
    if(fid){ // fokus keyboard tetap di tempatnya setelah daftar digambar ulang
      d = box.querySelector('[data-id="' + fid + '"]');
      b = d && Array.prototype.filter.call(d.querySelectorAll('a'), function(x){ return x.className === fh; })[0];
      (b || E.close).focus();
    }
    renderFoot();
  }
  function badge(){
    var c = document.getElementById('hz-po-ord-n'); if(!c) return;
    var n = load().filter(isActive).length;
    c.textContent = String(n); c.hidden = n === 0;
  }
  function isOpen(){ return !!ov && ov.classList.contains('open'); }
  function sync(){ badge(); if(isOpen()) render(); }

  /* back (opsional) = fungsi yang membuka lagi popup asal; bila ada, tombol kembali tampil di kiri judul. */
  function open(from, back){
    if(!built) build();
    lastFocus = from || null;
    onBack = typeof back === 'function' ? back : null;
    E.back.hidden = !onBack;
    if(typeof window.hzFmClosePanel === 'function') window.hzFmClosePanel();
    confirming = false;
    if(refState !== 'load' && Date.now() - lastRef >= MIN_REFRESH) refState = '';
    ov.classList.add('open'); ov.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('hz-fm-lock');
    render(); E.list.scrollTop = 0;
    refresh();
    setTimeout(function(){ if(isOpen()) E.close.focus(); }, 30);
  }
  function close(){
    if(!isOpen()) return;
    ov.classList.remove('open'); ov.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('hz-fm-lock');
    if(lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function onKey(e){
    if(!isOpen()) return;
    if(e.key === 'Escape' || e.key === 'Esc'){ if(confirming){ confirming = false; renderFoot(); E.clear.focus(); } else close(); return; }
    if(e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(ov.querySelectorAll('a[href], button'), function(x){ return x.offsetParent !== null && !x.disabled; });
    if(!f.length) return;
    var a = f[0], z = f[f.length - 1], cur = document.activeElement;
    if(!ov.contains(cur)){ e.preventDefault(); a.focus(); }
    else if(e.shiftKey && cur === a){ e.preventDefault(); z.focus(); }
    else if(!e.shiftKey && cur === z){ e.preventDefault(); a.focus(); }
  }

  /* Baris kecil "tersimpan" di popup pembayaran, tampil setelah tombol WhatsApp/Telegram ditekan.
     go = aksi tautannya; popup premium di halaman post hanya menutup dirinya, lalu Pesanan Saya dibuka di sini. */
  function note(box, id, go){
    if(!box) return;
    box.textContent = '';
    if(!id){ box.hidden = true; return; }
    var p = el('span', 'hz-od-nt'); p.appendChild(el('b', '', id, true)); p.appendChild(document.createTextNode(' ')); p.appendChild(el('span', '', 'tersimpan di riwayat')); box.appendChild(p);
    var b = el('button', 'hz-od-nb', 'Pesanan Saya'); b.type = 'button';
    b.addEventListener('click', function(){ if(go) go(); if(!isOpen()) open(document.getElementById('hz-fm-btn')); });
    box.appendChild(b);
    box.hidden = false;
  }

  window.hzOrders = { codeFor: codeFor, commit: commit, open: open, note: note, badge: badge, has: function(id){ return load().some(function(e){ return e.i === id; }); } };

  window.addEventListener('storage', function(e){ if(e.key === KEY || e.key === null) sync(); });
  window.addEventListener('pageshow', function(e){ if(e.persisted) sync(); });
})();
