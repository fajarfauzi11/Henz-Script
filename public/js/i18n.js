/* i18n.js — Terjemahan Bahasa Inggris (metode "tukar teks di halaman yang sama"). Ikut digabung ke dist/js/app.js oleh build.js.

   Alur:
   1. Skrip kecil di <head> (#hz-i18n-init, disisipkan build.js) membaca pilihan bahasa (localStorage hz_lang). Kalau "en": halaman
      disembunyikan sementara (html.hz-tr-wait, maks 2,5 detik) dan kamus mulai diunduh SEKARANG (window.HZ_I18N.p), sejajar dengan
      CSS/JS, supaya tidak menambah waktu tunggu.
   2. Berkas ini menggabungkan kamus antarmuka (/i18n/en/ui.<hash>.json: teks pendek + pola berangka) dengan kamus khusus halaman
      (/i18n/en/p/<hash>.json, dari memori terjemahan: lore, deskripsi skill, tooltip, halaman panjang), lalu menukar setiap potongan
      teks yang cocok PERSIS (setelah spasi dinormalkan) dan atribut placeholder/title/aria-label/alt.
   3. MutationObserver ikut menerjemahkan teks yang muncul belakangan (hasil pencarian, popup, toast, hitung mundur gerbang download).
   4. Kembali ke Indonesia: semua teks yang ditukar dikembalikan ke aslinya (tanpa memuat ulang halaman), pengamat dimatikan.

   Teks yang tidak ada di kamus dibiarkan apa adanya (bahasa Indonesia) — tidak pernah ada yang rusak/kosong. Elemen bertanda
   translate="no" atau class "notranslate" (termasuk turunannya) tidak pernah disentuh. Uji cepat tanpa menu: tambahkan ?lang=en
   atau ?lang=id ke alamat halaman. */
(function(){
  'use strict';
  var KEY = 'hz_lang';
  var doc = document, root = doc.documentElement;
  var CFG = window.HZ_I18N || null;          // {ui: URL kamus antarmuka, p: Promise unduhan awal} dari skrip <head>
  if (!CFG || !CFG.ui) return;               // halaman tanpa skrip <head> (mis. offline.html): fitur tidak aktif

  function norm(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  /* Pilihan tersimpan (dipilih pengunjung) menang; kalau belum ada, pakai tebakan otomatis dari skrip <head> (CFG.auto, hanya
     saat HZ_I18N=1). Tebakan tidak pernah disimpan, jadi begitu pengunjung memilih ID/EN, pilihannya yang dipakai seterusnya. */
  function getLang(){
    var v = null;
    try { v = localStorage.getItem(KEY); } catch(e){}
    if (v === 'en' || v === 'id') return v;
    return CFG.auto === 'en' ? 'en' : 'id';
  }
  function saveLang(l){ try { localStorage.setItem(KEY, l); } catch(e){} }
  function reveal(){ root.classList.remove('hz-tr-wait'); }

  var dict = null;          // objek tanpa prototipe: teks sumber (dinormalkan) -> teks Inggris
  var pats = [];            // [[RegExp, pengganti]]
  var log = [];             // catatan perubahan untuk dikembalikan: [node/elemen, atribut|null, asli, terjemahan]
  var obs = null, active = false, loading = null;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP_TAG = { SCRIPT:1, STYLE:1, NOSCRIPT:1, TEXTAREA:1, CODE:1, PRE:1, TEMPLATE:1, svg:1, SVG:1, IFRAME:1, OBJECT:1 };

  function skipEl(el){
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAG[el.tagName]) return true;
    if (el.getAttribute('translate') === 'no') return true;
    if (el.classList && el.classList.contains('notranslate')) return true;
    if (el.isContentEditable) return true;
    return false;
  }
  function skipAncestors(node){
    for (var el = node && node.nodeType === 1 ? node : node && node.parentNode; el && el !== doc; el = el.parentNode){
      if (skipEl(el)) return true;
    }
    return false;
  }

  /* Teks di dalam judul <h1> boleh punya terjemahan khusus (kunci "h1:<teks>"), untuk judul dua warna yang urutan katanya dibalik. */
  function inH1(node){
    for (var el = node && node.parentNode, i = 0; el && el.nodeType === 1 && i < 3; el = el.parentNode, i++){ if (el.tagName === 'H1') return true; }
    return false;
  }
  /* Pengganti pola boleh memuat \u27e6..\u27e7 (mis. "New script \u00b7 \u27e6$1\u27e7"): isi kurungnya diterjemahkan lagi lewat kamus/pola
     (maks 2 tingkat), untuk teks gabungan yang memuat tanggal atau kata lain. Tidak ketemu -> isi dibiarkan apa adanya. */
  function lookup(s, node, depth){
    var n = norm(s);
    if (!n) return null;
    if (node && dict['h1:' + n] !== undefined && inH1(node)) return dict['h1:' + n];
    if (dict[n] !== undefined) return dict[n];
    for (var i = 0; i < pats.length; i++){
      var re = pats[i][0];
      if (re.test(n)){
        var out = n.replace(re, pats[i][1]);
        if (out.indexOf('\u27e6') === -1) return out;
        var d = depth || 0;
        return out.replace(/\u27e6([^\u27e7]*)\u27e7/g, function(m, inner){
          var r = d < 2 ? lookup(inner, null, d + 1) : null;
          return r == null ? inner : r;
        });
      }
    }
    return null;
  }

  function doText(node){
    var v = node.nodeValue;
    if (!v || !/\S/.test(v)) return;
    var t = lookup(v, node);
    if (t == null) return;
    var lead = /^\s*/.exec(v)[0], trail = /\s*$/.exec(v)[0];
    var nv = lead + t + trail;
    if (nv === v) return;
    log.push([node, null, v, nv]);
    node.nodeValue = nv;
  }
  function doAttrs(el){
    for (var i = 0; i < ATTRS.length; i++){
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var v = el.getAttribute(a);
      var t = lookup(v);
      if (t == null || t === v) continue;
      log.push([el, a, v, t]);
      el.setAttribute(a, t);
    }
  }
  function walk(rootNode){
    if (rootNode.nodeType === 3){ doText(rootNode); return; }
    if (rootNode.nodeType !== 1 || skipEl(rootNode)) return;
    doAttrs(rootNode);
    var tw = doc.createTreeWalker(rootNode, 5 /* SHOW_ELEMENT | SHOW_TEXT */, {
      acceptNode: function(n){
        if (n.nodeType === 1) return skipEl(n) ? 2 /* REJECT: lewati seluruh isinya */ : 1;
        return 1;
      }
    });
    var n;
    while ((n = tw.nextNode())){
      if (n.nodeType === 3) doText(n); else doAttrs(n);
    }
  }

  var titleLog = null;
  function applyAll(){
    walk(doc.body);
    var t = lookup(doc.title);
    if (t != null && t !== doc.title){ titleLog = [doc.title, t]; doc.title = t; }
    root.setAttribute('lang', 'en');
    root.setAttribute('data-lang', 'en');
  }
  function onMutations(list){
    if (!active) return;
    for (var i = 0; i < list.length; i++){
      var m = list[i];
      if (m.type === 'childList'){
        for (var j = 0; j < m.addedNodes.length; j++){
          var n = m.addedNodes[j];
          if (n.nodeType === 3){ if (!skipAncestors(n.parentNode)) doText(n); }
          else if (n.nodeType === 1 && !skipAncestors(n.parentNode)) walk(n);
        }
      } else if (m.type === 'characterData'){
        if (!skipAncestors(m.target.parentNode)) doText(m.target);
      } else if (m.type === 'attributes'){
        if (!skipAncestors(m.target)) doAttrs(m.target);
      }
    }
  }
  function startObserver(){
    if (obs || !window.MutationObserver) return;
    obs = new MutationObserver(onMutations);
    obs.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function getJson(url){
    return fetch(url).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; });
  }
  function loadDicts(){
    if (dict) return Promise.resolve(true);
    if (loading) return loading;
    var page = root.getAttribute('data-i18n');
    var p = CFG.p || Promise.all([getJson(CFG.ui), page ? getJson('/i18n/en/p/' + page + '.json') : null]);
    CFG.p = null;
    loading = p.then(function(res){
      var ui = res && res[0], pg = res && res[1];
      if (!ui || typeof ui !== 'object') return false; // kamus antarmuka gagal dimuat -> tetap Indonesia
      var d = Object.create(null), k;
      var s = ui.s || {};
      for (k in s) if (Object.prototype.hasOwnProperty.call(s, k)) d[k] = s[k];
      if (pg && typeof pg === 'object') for (k in pg) if (Object.prototype.hasOwnProperty.call(pg, k) && d[k] === undefined) d[k] = pg[k];
      var ps = [];
      (ui.p || []).forEach(function(x){ try { ps.push([new RegExp(x[0]), x[1]]); } catch(e){} });
      dict = d; pats = ps;
      return true;
    }).catch(function(){ return false; });
    return loading;
  }
  function whenParsed(fn){
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', fn, { once: true }); else fn();
  }

  /* Sinyal "hz:lang" setiap kali teks halaman selesai ditukar (ke EN atau kembali ke ID): komponen yang ukurannya bergantung pada
     panjang teks (mis. pill segmented di beranda & halaman post) mengukur ulang dirinya secara langsung, tanpa menunggu frame. */
  function announce(){
    try {
      var ev;
      try { ev = new Event('hz:lang'); } catch(e){ ev = doc.createEvent('Event'); ev.initEvent('hz:lang', false, false); }
      window.dispatchEvent(ev);
    } catch(e){}
  }
  function activate(){
    return loadDicts().then(function(ok){
      return new Promise(function(done){
        whenParsed(function(){
          if (ok && !active){ active = true; applyAll(); startObserver(); announce(); }
          reveal(); syncUi(); done(ok);
        });
      });
    });
  }
  function deactivate(){
    active = false;
    if (obs){ obs.disconnect(); obs = null; }
    for (var i = log.length - 1; i >= 0; i--){
      var r = log[i];
      if (r[1] === null){ if (r[0].nodeValue === r[3]) r[0].nodeValue = r[2]; }
      else if (r[0].getAttribute(r[1]) === r[3]) r[0].setAttribute(r[1], r[2]);
    }
    log = [];
    if (titleLog && doc.title === titleLog[1]) doc.title = titleLog[0];
    titleLog = null;
    root.setAttribute('lang', 'id');
    root.setAttribute('data-lang', 'id');
    syncUi();
    announce();
  }

  /* Baris "Bahasa" di menu pengaturan (#hz-fm-lang): dua tombol ID | EN. */
  function syncUi(){
    var cur = active ? 'en' : 'id';
    var btns = doc.querySelectorAll('[data-hz-lang]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-hz-lang') === cur ? 'true' : 'false');
    if (active) root.setAttribute('data-i18n-on', '');
  }
  function setLang(l){
    l = l === 'en' ? 'en' : 'id';
    saveLang(l);
    if (l === 'en') return activate();
    deactivate();
    return Promise.resolve(true);
  }
  doc.addEventListener('click', function(e){
    var b = e.target && e.target.closest ? e.target.closest('[data-hz-lang]') : null;
    if (!b) return;
    e.preventDefault();
    var l = b.getAttribute('data-hz-lang');
    if ((l === 'en') === active) return;
    b.setAttribute('aria-busy', 'true');
    setLang(l).then(function(){ b.removeAttribute('aria-busy'); });
  });

  window.hzI18n = {
    lang: function(){ return active ? 'en' : 'id'; },
    set: setLang,
    t: function(s){ return active && dict ? (lookup(s) || s) : s; }
  };

  whenParsed(syncUi);
  if (getLang() === 'en') activate(); else reveal();
})();
