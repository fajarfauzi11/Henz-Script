window.hzDataUrl=function(f){var d=window.HZ_DV;return '/js/'+f+'?'+(d&&d[f]?'v='+d[f]:'t='+Date.now());};
window.hzDataCdnUrl=function(f){var b=window.HZ_DC,d=window.HZ_DV;return b&&d&&d[f]?b+f.replace(/\.json$/,'.'+d[f]+'.json'):'';};
window.hzFetchData=function(f){var c=window.hzDataCdnUrl(f);if(!c)return fetch(window.hzDataUrl(f));return fetch(c).then(function(r){if(!r.ok)throw new Error('cdn');return r.clone().json().then(function(){return r;});}).catch(function(){return fetch(window.hzDataUrl(f));});};
/* card-template.js — Satu-satunya sumber desain "hz-card" (script card).
   Dipakai di 2 environment:
   - Browser: TIDAK lagi dimuat lewat <script> terpisah. Isi file ini digabung
     otomatis oleh build.js (fungsi buildAppBundle) ke dalam dist/js/app.js,
     bareng main.js, supaya browser cuma 1x request JS. main.js tetap akses
     lewat window.hzCard seperti biasa, cuma sumbernya sekarang 1 file gabungan.
   - Build-time (Node): di-require oleh build.js buat generate halaman
     kategori & hero detail secara statis. Bagian ini TIDAK berubah.
   Ubah desain card di sini -> otomatis nyebar ke beranda, search, kategori, dan hero detail
   begitu build.js dijalankan ulang (dan otomatis ikut ke app.js juga).
*/
(function(global){
  var MONTHS_SHORT={'Januari':'Jan','Februari':'Feb','Maret':'Mar','April':'Apr','Mei':'Mei','Juni':'Jun','Juli':'Jul','Agustus':'Agu','September':'Sep','Oktober':'Okt','November':'Nov','Desember':'Des'};

  function hzEscHtml(s){
    return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function hzShortDate(str){
    var parts=(str||'').trim().split(' ');
    if(parts.length===3&&MONTHS_SHORT[parts[1]])return parts[0]+' '+MONTHS_SHORT[parts[1]]+' '+parts[2];
    return str||'';
  }

  function hzFormatViewCount(n){
    n=parseInt(n,10)||0;
    if(n>=1000000)return (Math.floor(n/100000)/10).toString().replace(/\.0$/,'')+'M';
    if(n>=1000)return (Math.floor(n/100)/10).toString().replace(/\.0$/,'')+'K';
    return n.toLocaleString('id-ID');
  }

  /* Badge "Special" (opsional) di kiri atas thumbnail card. Sumber teks: field `badge` di posts.json.
     Dipakai juga oleh build.js untuk badge di banner post penuh, supaya aturan normalisasinya satu. */
  function hzBadgeText(raw){
    return String(raw==null?'':raw).replace(/\s+/g,' ').trim().slice(0,40);
  }

  /* Urutan "terbaru" situs = berdasarkan field date di posts.json (tanggal yang tampil di kartu; ikut berubah saat post
     diperbarui lewat tool), BUKAN id. Format bervariasi: "8 Nov 2026", "07 Dec 2026", "20 Juni 2026", "Update 8 Sep 2026".
     hzPostDay -> angka yyyymmdd (0 bila tidak terbaca, jadi turun ke paling bawah). Hari yang sama: id lebih besar duluan
     (tanggal tidak punya jam). Dipakai bersama oleh build.js (halaman hero/kategori/semua, Skin Lain) dan browser
     (beranda, pencarian), jadi aturannya cuma satu. Terlama = kebalikan persis dari Terbaru. */
  var MONTH_NUM={jan:1,januari:1,feb:2,februari:2,mar:3,maret:3,apr:4,april:4,mei:5,may:5,jun:6,juni:6,june:6,jul:7,juli:7,july:7,agu:8,agt:8,agustus:8,aug:8,august:8,sep:9,sept:9,september:9,okt:10,oktober:10,oct:10,october:10,nov:11,november:11,des:12,desember:12,dec:12,december:12};
  function hzPostDay(str){
    var t=String(str||'').replace(/^\s*update\s*/i,'').trim().split(/\s+/);
    if(t.length!==3||!/^\d{1,2}$/.test(t[0])||!/^\d{4}$/.test(t[2]))return 0;
    var mo=MONTH_NUM[t[1].toLowerCase().replace(/\./g,'')];
    var d=parseInt(t[0],10);
    if(!mo||d<1||d>31)return 0;
    return parseInt(t[2],10)*10000+mo*100+d;
  }
  function hzCompareNewest(a,b){
    a=a||{};b=b||{};
    return (hzPostDay(b.date)-hzPostDay(a.date))||((Number(b.id)||0)-(Number(a.id)||0));
  }
  /* Salinan baru yang sudah diurutkan (array asli tidak diubah). */
  function hzSortNewest(list){
    return (Array.isArray(list)?list:[]).slice().sort(hzCompareNewest);
  }

  function hzSlugFromUrl(url){
    return (url||'').replace(/^.*\/post\//,'').replace(/\.html$/,'').replace(/\/+$/,'');
  }

  /* Bangun markup <a class="hz-card">...</a> — desain tunggal dipakai di seluruh halaman.
     Caller yang butuh wrapper swiper-slide (beranda) tinggal bungkus sendiri di luar fungsi ini. */
  function hzBuildCard(e,opts){
    e=e||{};
    /* opts.views (angka) hanya diberikan oleh build.js saat snapshot view tersedia: angka dicetak langsung di HTML. Tanpa itu: "-" dan JS mengisinya. */
    var vc=(opts&&typeof opts.views==='number')?hzFormatViewCount(opts.views):'&ndash;';
    var thumb=e.thumb,label=e.cat,url=e.url,
      title=e.title||'Tanpa Judul',date=hzShortDate(e.date||''),auth=e.author||'Henz Official',
      ava=e.avatar||'https://i.ibb.co/fzWQDCf4/favicon.webp',
      esc=hzEscHtml(title);
    var badge=hzBadgeText(e.badge);
    /* onerror: tanpa badge perilaku lama persis (ganti isi wrap). Dengan badge, hanya <img> yang diganti
       supaya badge tidak ikut terhapus saat gambar gagal dimuat. */
    var imgErr=badge
      ?'this.outerHTML=\'<div class=&quot;hz-card-no-img&quot;>No Image</div>\''
      :'this.parentNode.innerHTML=\'<div class=&quot;hz-card-no-img&quot;>No Image</div>\'';
    var imgH=thumb
      ?'<img class="hz-card-img" src="'+thumb+'" alt="'+esc+'" loading="lazy" draggable="false" onerror="'+imgErr+'">'
      :'<div class="hz-card-no-img">No Image</div>';
    var badgeH=badge?'<span class="hz-card-badge">'+hzEscHtml(badge)+'</span>':'';
    return '<a class="hz-card" href="'+url+'">'
      +'<div class="hz-card-img-wrap">'+imgH+badgeH+'</div>'
      +'<div class="hz-card-body">'
      +(label?'<p class="hz-card-label">'+hzEscHtml(label)+'</p>':'')
      +'<h3 class="hz-card-title" title="'+esc+'">'+esc+'</h3>'
      +'<div class="hz-card-divider"></div>'
      +'<div class="hz-card-meta">'
      +'<div class="hz-card-author">'
      +'<img class="hz-card-avatar" src="'+ava+'" alt="'+hzEscHtml(auth)+'" onerror="this.style.background=\'#e4e4e7\';this.removeAttribute(\'src\')">'
      +'<span class="hz-card-author-name">'+hzEscHtml(auth)+'</span>'+'<svg class="hz-card-verified" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      +'</div>'
      +'<div class="hz-card-pills">'
      +'<span class="hz-card-pill hz-card-views" data-view-id="'+e.id+'" data-view-slug="'+hzSlugFromUrl(e.url)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg><span data-view-count>'+vc+'</span></span>'
      +'<span class="hz-card-pill hz-card-date"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg><span>'+date+'</span></span>'
      +'</div>'
      +'</div></div></a>';
  }

  var api={
    hzBuildCard:hzBuildCard,
    hzShortDate:hzShortDate,
    hzFormatViewCount:hzFormatViewCount,
    hzSlugFromUrl:hzSlugFromUrl,
    hzBadgeText:hzBadgeText,
    hzPostDay:hzPostDay,
    hzCompareNewest:hzCompareNewest,
    hzSortNewest:hzSortNewest
  };

  if(typeof module!=='undefined'&&module.exports){
    module.exports=api;
  }else{
    global.hzCard=api;
  }
})(typeof window!=='undefined'?window:this);

/* HenzScript Static Site — main.js identical to Blogger theme */
(function(){

/* Year */
var hzYrEl=document.getElementById('hz-year');
if(hzYrEl)hzYrEl.textContent=new Date().getFullYear();

/* ── Tombol "Kembali" yang aman ──
   Dipakai oleh semua tombol back di situs (post, hero, kategori, hasil pencarian).
   Masalah yang diperbaiki:
   1) User masuk dari Google Search → klik "Kembali" selama ini malah balik ke
      halaman hasil pencarian Google (karena history.back() polos ikut riwayat
      browser, padahal riwayat itu isinya Google, bukan halaman HenzScript lain).
   2) User masuk dari link WhatsApp/YouTube/link eksternal lain → sering kali
      TIDAK ADA riwayat sama sekali (tab/webview baru), jadi history.back()
      tidak bereaksi apa-apa.
   Solusi: cek document.referrer. Kalau referrer-nya dari domain HenzScript
   sendiri, aman pakai history.back() seperti biasa. Kalau bukan (termasuk
   kosong / dari luar situs), langsung arahkan ke fallbackUrl (biasanya "/"
   atau halaman listing yang relevan) alih-alih diam saja atau nyasar keluar. */
window.hzSmartBack = function(fallbackUrl){
  fallbackUrl = fallbackUrl || '/';
  var ref = document.referrer;
  if(ref){
    try{
      if(new URL(ref).hostname === window.location.hostname){
        history.back();
        return false;
      }
    }catch(e){ /* referrer tidak valid sebagai URL → anggap tidak aman, lanjut fallback di bawah */ }
  }
  window.location.href = fallbackUrl;
  return false;
};

/* Mobile Nav Drawer (Header V2 - pill) */
(function(){
  var btn=document.getElementById('henz-menu-btn');
  var nav=document.getElementById('henz-mobile-nav');
  var headerInner=btn?btn.closest('.henz-header-inner'):null;
  function hzOpenDrawer(){
    nav.style.display='flex';
    var items=nav.querySelectorAll('.hz-drawer-links li,.hz-drawer-search');
    items.forEach(function(el){el.style.animation='none';el.getBoundingClientRect();el.style.animation='';});
    nav.getBoundingClientRect();
    nav.classList.add('open');
    btn.classList.add('active');
    if(headerInner)headerInner.classList.add('hz-drawer-open');
  }
  function hzCloseDrawer(){
    nav.classList.remove('open');
    btn.classList.remove('active');
    if(headerInner)headerInner.classList.remove('hz-drawer-open');
    setTimeout(function(){if(!nav.classList.contains('open'))nav.style.display='none';},280);
  }
  if(btn&&nav){
    nav.style.display='none';
    btn.addEventListener('click',function(){if(nav.classList.contains('open')){hzCloseDrawer();}else{hzOpenDrawer();}});
  }
  window.hzV2CloseDrawer=hzCloseDrawer;
  document.addEventListener('click',function(e){
    if(nav&&nav.classList.contains('open')){
      if(!nav.contains(e.target)&&e.target!==btn&&!btn.contains(e.target)){hzCloseDrawer();}
    }
  });
})();

/* Mobile Nav Dropdown (Header V1 - box) */
(function(){
  var btn=document.getElementById('hz-hv1-menu-btn');
  var nav=document.getElementById('hz-hv1-mobile-nav');
  if(!btn||!nav)return;
  function open(){nav.classList.add('open');btn.classList.add('active');btn.setAttribute('aria-expanded','true');hzHv1CloseSearch();}
  function close(){nav.classList.remove('open');btn.classList.remove('active');btn.setAttribute('aria-expanded','false');}
  function toggle(){if(nav.classList.contains('open')){close();}else{open();}}
  window.hzHv1CloseNav=close;
  btn.addEventListener('click',toggle);
  document.addEventListener('click',function(e){
    if(nav.classList.contains('open')&&!nav.contains(e.target)&&e.target!==btn&&!btn.contains(e.target)){close();}
  });
})();

/* Cegah dua penanda aktif bersamaan di dropdown nav Header V1 saat ditekan */
(function(){
  var nav=document.getElementById('hz-hv1-mobile-nav');
  if(!nav)return;
  function norm(p){
    if(!p)return '/';
    p=p.split('?')[0].split('#')[0];
    p=p.replace(/index\.html$/,'').replace(/\.html$/,'');
    if(p.length>1)p=p.replace(/\/$/,'');
    return p||'/';
  }
  var currentPath=norm(window.location.pathname);
  function clearActive(){
    nav.querySelectorAll('a.active').forEach(function(a){a.classList.remove('active');});
  }
  function restoreActive(){
    nav.querySelectorAll('a').forEach(function(a){
      var href=norm(a.getAttribute('href'));
      a.classList.toggle('active',href===currentPath);
    });
  }
  nav.addEventListener('touchstart',function(e){
    if(e.target.closest('a'))clearActive();
  },{passive:true});
  nav.addEventListener('mousedown',function(e){
    if(e.target.closest('a'))clearActive();
  });
  var restoreTimer=null;
  function scheduleRestore(){
    clearTimeout(restoreTimer);
    restoreTimer=setTimeout(restoreActive,150);
  }
  nav.addEventListener('click',function(e){
    if(e.target.closest('a'))clearTimeout(restoreTimer);
  });
  document.addEventListener('touchend',scheduleRestore);
  document.addEventListener('touchcancel',scheduleRestore);
  document.addEventListener('mouseup',scheduleRestore);
})();

/* Search Toggle (Header V1 - expand ke kiri) */
(function(){
  var wrap=document.getElementById('hz-hv1-search-wrap');
  var btn=document.getElementById('hz-hv1-search-btn');
  var inner=wrap?wrap.closest('.hz-hv1-inner'):null;
  var input=wrap?wrap.querySelector('input[name="q"]'):null;
  if(!wrap||!btn)return;
  function open(){
    wrap.classList.add('open');
    if(inner)inner.classList.add('hz-search-active');
    btn.setAttribute('aria-expanded','true');
    if(window.hzHv1CloseNav)window.hzHv1CloseNav();
    if(input)input.focus({preventScroll:true});
  }
  function close(){
    wrap.classList.remove('open');
    if(inner)inner.classList.remove('hz-search-active');
    btn.setAttribute('aria-expanded','false');
  }
  window.hzHv1CloseSearch=close;
  btn.addEventListener('click',function(){if(wrap.classList.contains('open')){close();}else{open();}});
  document.addEventListener('click',function(e){
    if(wrap.classList.contains('open')&&!wrap.contains(e.target)){close();}
  });
})();

/* Sinkronkan posisi header dengan visual viewport (hindari ketutup UI browser mobile / keyboard) */
(function(){
  if(!window.visualViewport)return;
  var vv=window.visualViewport;
  var hv1=document.getElementById('hz-hv1-header');
  var hv2=document.querySelector('.henz-header');
  var mq=window.matchMedia('(max-width:768px)');
  function hv2BaseTop(){return mq.matches?8:24;}
  /* --hz-sat = inset status bar (hanya terdefinisi di PWA Android layar penuh: html.hz-e2e, lihat style.css);
     di tempat lain var() jatuh ke 0px sehingga hasilnya sama persis dengan sebelumnya. */
  function sync(){
    if(hv1)hv1.style.top='calc('+vv.offsetTop+'px + var(--hz-sat, 0px))';
    if(hv2)hv2.style.top='calc('+(vv.offsetTop+hv2BaseTop())+'px + var(--hz-sat, 0px))';
  }
  var ticking=false;
  function onVVChange(){
    if(ticking)return;
    ticking=true;
    requestAnimationFrame(function(){sync();ticking=false;});
  }
  vv.addEventListener('resize',onVVChange);
  vv.addEventListener('scroll',onVVChange);
  window.addEventListener('resize',onVVChange);
  sync();
})();

/* Header V1 <-> V2 crossfade on scroll */
(function(){
  var sentinel=document.getElementById('hz-header-sentinel');
  var hv1=document.getElementById('hz-hv1-header');
  if(!sentinel)return;
  function positionSentinel(){if(hv1)sentinel.style.top=hv1.offsetHeight+'px';}
  positionSentinel();
  window.addEventListener('resize',positionSentinel);
  /* Ukur ulang setelah halaman (CSS + font) selesai dimuat: kalau CSS datang terlambat, tinggi header V1 saat skrip ini jalan
     masih tinggi versi tanpa gaya, penanda jadi terlalu jauh ke bawah dan header V1 tidak kembali saat di posisi paling atas. */
  if(document.readyState!=='complete')window.addEventListener('load',positionSentinel);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(positionSentinel).catch(function(){});
  if(typeof IntersectionObserver==='undefined'){document.body.classList.add('hz-scrolled');return;}
  var switchTimer=null;
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      var willScroll=!entry.isIntersecting;
      clearTimeout(switchTimer);
      switchTimer=setTimeout(function(){
        document.body.classList.toggle('hz-scrolled',willScroll);
        if(window.hzHv1CloseNav)window.hzHv1CloseNav();
        if(window.hzHv1CloseSearch)window.hzHv1CloseSearch();
        if(window.hzV2CloseDrawer)window.hzV2CloseDrawer();
      },120);
    });
  },{root:null,threshold:0});
  io.observe(sentinel);
})();

/* Cegah browser mobile "melompat" scroll ke atas saat input search header di-fokus */
(function(){
  function guardScroll(input){
    var lockX=null,lockY=null,lockUntil=0,rafId=null;
    function tick(){
      if(Date.now()>lockUntil){lockY=null;rafId=null;return;}
      if(lockY!==null&&(window.scrollX!==lockX||window.scrollY!==lockY)){
        window.scrollTo(lockX,lockY);
      }
      rafId=requestAnimationFrame(tick);
    }
    function startLock(){
      lockX=window.scrollX;lockY=window.scrollY;
      lockUntil=Date.now()+600;
      if(!rafId)rafId=requestAnimationFrame(tick);
    }
    input.addEventListener('touchstart',function(e){
      startLock();
      if(document.activeElement!==input){
        e.preventDefault();
        input.focus({preventScroll:true});
      }
    },{passive:false});
    input.addEventListener('mousedown',startLock);
    input.addEventListener('focus',function(){if(lockY===null)startLock();});
  }
  document.querySelectorAll('.hz-hv1-header input[type="text"],.henz-header input[type="text"]').forEach(guardScroll);
})();

/* Active nav */
function hzNormalizePath(p){
  if(!p)return '/';
  p=p.split('?')[0].split('#')[0];
  p=p.replace(/index\.html$/,'');
  p=p.replace(/\.html$/,'');
  if(p.length>1)p=p.replace(/\/$/,'');
  if(p==='')p='/';
  return p;
}
var hzCurrentPath=hzNormalizePath(window.location.pathname);
document.querySelectorAll('.henz-nav a,.henz-mobile-nav a,.hz-hv1-mobile-nav a').forEach(function(link){
  var href=hzNormalizePath(link.getAttribute('href'));
  if(href&&href===hzCurrentPath)link.classList.add('active');
});

/* Search form */
document.querySelectorAll('.hz-search-form-js').forEach(function(form){
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var q=form.querySelector('input[name="q"]');
    if(q&&q.value.trim()){
      if(window.hzSgRecord)window.hzSgRecord(q.value.trim());
      window.location.href='/search?q='+encodeURIComponent(q.value.trim());
    }
  });
});

/* Placeholder henz-header v2: "Cari" → "Cari Script" saat focus */
(function(){
  var hv2=document.querySelector('.henz-header .henz-search-input');
  if(!hv2)return;
  hv2.addEventListener('focus',function(){this.placeholder='Cari Script';});
  hv2.addEventListener('blur',function(){this.placeholder='Cari';});
})();

/* URL berkas data (posts/heroes/categories/hero-popular): ?v=<hash isi berkas> dari window.hzDataUrl (prolog bundle + window.HZ_DV di
   tiap HTML, lihat build.js) supaya bisa di-cache lama oleh browser dan baru berganti saat isi berkasnya berganti. Tanpa itu
   (berkas mentah): ?t=waktu seperti sebelumnya. */
function hzDataUrl(f){return window.hzDataUrl?window.hzDataUrl(f):'/js/'+f+'?t='+Date.now();}
/* Ambil berkas data: di mode hemat dari jsDelivr (window.HZ_DC), selain itu dari Vercel; gagal => otomatis cadangan ke Vercel (lihat prolog di build.js). */
function hzFetchData(f){return window.hzFetchData?window.hzFetchData(f):fetch(hzDataUrl(f));}

/* Fetch posts.json */
function hzFetchPosts(cb){
  hzFetchData('posts.json')
    .then(function(r){return r.json();})
    .then(function(d){
      var list=Array.isArray(d)?d:[];
      try{if(window.hzNotifySync)window.hzNotifySync(list);}catch(e){} /* notify.js: perbarui titik merah lonceng tanpa request tambahan */
      try{if(window.hzLogSync)window.hzLogSync(list);}catch(e){} /* floating-menu.js: penanda "Baru" Log Update tanpa request tambahan */
      /* Urutan situs = tanggal terbaru (field date; sama hari: id terbesar), bukan urutan baris di posts.json.
         Notifikasi & Log Update di atas tetap memakai id/upd mereka sendiri. Aturan di card-template.js (hzSortNewest). */
      if(window.hzCard&&window.hzCard.hzSortNewest)list=window.hzCard.hzSortNewest(list);
      cb(list);
    })
    .catch(function(){cb([]);});
}

/* Build slider card — desain card dipusatkan di /js/card-template.js (window.hzCard) */
function hzBuildSlide(e){
  return '<div class="swiper-slide" style="height:auto">'+window.hzCard.hzBuildCard(e)+'</div>';
}


/* Init Swiper */
function hzInitSwiper(id){
  if(typeof Swiper==='undefined')return null;
  var el=document.getElementById(id);
  if(!el)return null;
  return new Swiper('#'+id,{
    slidesPerView:2,spaceBetween:12,grabCursor:true,simulateTouch:true,touchRatio:1.5,resistanceRatio:0.8,
    pagination:{el:'#'+id+' .swiper-pagination',clickable:true,dynamicBullets:true},
    navigation:{nextEl:'#'+id+' .swiper-button-next',prevEl:'#'+id+' .swiper-button-prev'},
    breakpoints:{640:{slidesPerView:3,spaceBetween:20},1024:{slidesPerView:4,spaceBetween:24}}
  });
}

/* Ganti isi slide sebuah instance Swiper yang SUDAH ter-init (dipakai saat skeleton -> konten asli).
   CATATAN PENTING: sengaja TIDAK pakai swiper.removeAllSlides()+appendSlide() karena di Swiper v11
   (versi yang dipakai situs ini) kedua method itu gagal menghapus slide lama saat container-nya
   sedang display:none (mis. tab "Script Terpopuler" yang belum aktif) — slide lama & baru numpuk
   jadi satu, sehingga konten asli ketutup skeleton lama. Sudah dites & dikonfirmasi ulang lewat
   simulasi dengan Swiper v11.2.10 asli (persis versi CDN yang dipakai). Ganti innerHTML wrapper
   langsung + swiper.update() terbukti benar-benar mengganti seluruh isi, konsisten di semua kondisi. */
function hzSwapSlides(swiper,htmlArray){
  if(!swiper||!swiper.wrapperEl)return;
  try{
    swiper.wrapperEl.innerHTML=htmlArray.join('');
    swiper.update();
  }catch(err){
    console.error('hzSwapSlides error:',err);
  }
}

/* Init langsung di atas skeleton yang sudah ada di HTML sejak awal render,
   supaya dari paint pertama layout sudah presisi sama Swiper (bukan perkiraan CSS). */
var hzSwiperLatest=hzInitSwiper('hz-swiper-latest');
var hzSwiperPopular=hzInitSwiper('hz-swiper-popular');

/* Segmented Control */
var seg=document.getElementById('hz-seg');
var pill=document.getElementById('hz-seg-pill');
if(seg&&pill){
  var items=seg.querySelectorAll('.hz-seg-item');
  var secLatest=document.getElementById('hz-section-latest');
  var secPopular=document.getElementById('hz-section-popular');
  function movePill(btn){var pad=4;pill.style.width=btn.offsetWidth+'px';pill.style.translate=(btn.offsetLeft-pad)+'px';}
  function activate(btn){
    items.forEach(function(b){b.classList.remove('active');b.setAttribute('aria-checked','false');});
    btn.classList.add('active');btn.setAttribute('aria-checked','true');movePill(btn);
    var target=btn.getAttribute('data-target');
    if(secLatest)secLatest.style.display=(target==='hz-section-latest')?'block':'none';
    if(secPopular)secPopular.style.display=(target==='hz-section-popular')?'block':'none';
    /* Swiper yang di-update() sementara container-nya display:none akan menghitung lebar 0
       (geometri jadi rusak/tidak valid). Paksa recalculate begitu section benar-benar terlihat,
       supaya slide selalu tampil benar berapa pun kali tab ini dibuka. */
    if(target==='hz-section-latest'&&hzSwiperLatest)hzSwiperLatest.update();
    if(target==='hz-section-popular'&&hzSwiperPopular)hzSwiperPopular.update();
  }
  items.forEach(function(btn){btn.addEventListener('click',function(){activate(btn);});});
  if(secPopular)secPopular.style.display='none';
  /* Pill diukur LANGSUNG (bukan hanya di requestAnimationFrame/ResizeObserver, yang tidak berjalan selama browser belum
     menggambar frame: tab latar, prerender, panel tersembunyi), lalu diukur ulang setiap kali lebar tombol bisa berubah:
     teks ditukar ID/EN (sinyal hz:lang dari i18n.js), font selesai dimuat, halaman selesai dimuat, ukuran tombol berubah. */
  function syncPill(){var a=seg.querySelector('.hz-seg-item.active');if(a)movePill(a);}
  syncPill();
  requestAnimationFrame(function(){requestAnimationFrame(syncPill);});
  window.addEventListener('hz:lang',syncPill);
  window.addEventListener('load',syncPill);
  try{if(document.fonts&&document.fonts.ready)document.fonts.ready.then(syncPill);}catch(e){}
  if(window.ResizeObserver){
    var segRo=new ResizeObserver(syncPill);
    items.forEach(function(b){segRo.observe(b);});
  }
}

/* View Count — hzSlugFromUrl & hzFormatViewCount sekarang dari window.hzCard (card-template.js) */
/* Terapkan angka views (dari data yang SUDAH ada di tangan) ke semua elemen [data-view-id]
   di dalam scope tertentu, TANPA fetch baru. Dipisah dari hzLoadViewCounts supaya bisa
   dipakai ulang di homepage (1 hasil fetch dipakai buat slider Terbaru & Terpopuler
   sekaligus) — lihat blok "Load Sliders" di bawah. */
function hzApplyViewCounts(root,views){
  var scope=root||document;
  var els=scope.querySelectorAll('[data-view-id]');
  els.forEach(function(el){
    var id=el.getAttribute('data-view-id');
    var span=el.querySelector('[data-view-count]');
    if(span)span.textContent=window.hzCard.hzFormatViewCount((views&&views[id])||0);
  });
}
/* Angka view: SATU permintaan GET /api/view?all=1 (URL tetap, dipakai SEMUA halaman) yang boleh disimpan browser 15 menit dan CDN
   10 menit (lihat api/view.js; angka view sengaja boleh tertinggal, maks. 30 menit). Dulu tiap halaman meminta ?items=<id halaman itu>,
   jadi URL-nya berbeda-beda dan tidak pernah bisa dipakai ulang. Hasilnya diingat per halaman (hzViewsAllPromise) supaya pemanggilan
   berulang (mis. tiap draw() di halaman pencarian) tidak membuat request lagi.
   Bentuk respons: { all:true, views:{ "<id>:<slug>": jumlah } }. Respons TANPA all:true ditolak: server lama membalas ?all=1 dengan
   {views:{}} (items kosong) dan itu akan tampil sebagai angka 0 di semua kartu.
   hzGetViews(items) menerima [{id,slug}] dan mengembalikan Promise<{id: jumlah}>, bentuk yang sama dengan jalur lama (?items=), jadi
   semua pemakai tidak berubah. Kalau mode "all" gagal (jaringan, 500, format tak terduga), otomatis memakai jalur lama ?items=. */
var hzViewsAllPromise=null;
function hzViewKey(id,slug){return id+':'+String(slug||'').trim().replace(/[^a-zA-Z0-9-_]/g,'').slice(0,80);}
function hzFetchViewsAll(){
  if(!hzViewsAllPromise){
    /* Beranda dan pencarian: angka dari snapshot saat build ditanam di HTML (window.HZ_VIEWS, bentuk sama dengan respons ?all=1) -> TANPA request. */
    if(window.HZ_VIEWS&&typeof window.HZ_VIEWS==='object'){hzViewsAllPromise=Promise.resolve(window.HZ_VIEWS);return hzViewsAllPromise;}
    /* Mode hemat (window.HZ_SAVER, lihat build.js): TIDAK ada request /api/view sama sekali. Tanpa snapshot, angka tetap "-". */
    if(window.HZ_SAVER||window.HZ_NOAPI){hzViewsAllPromise=Promise.reject(new Error('saver'));hzViewsAllPromise.catch(function(){});return hzViewsAllPromise;}
    hzViewsAllPromise=fetch('/api/view?all=1')
      .then(function(r){if(!r.ok)throw new Error('view api error');return r.json();})
      .then(function(d){if(!d||d.all!==true||!d.views||typeof d.views!=='object')throw new Error('view api format');return d.views;});
    hzViewsAllPromise.catch(function(){hzViewsAllPromise=null;});
  }
  return hzViewsAllPromise;
}
function hzGetViews(items){
  return hzFetchViewsAll().then(function(all){
    var out={};
    items.forEach(function(it){var v=all[hzViewKey(it.id,it.slug)];if(v!==undefined)out[it.id]=v;});
    return out;
  }).catch(function(){
    if(window.HZ_SAVER||window.HZ_NOAPI)throw new Error('saver'); /* mode hemat / mode Cloudflare (HZ_NOAPI, tanpa /api/*): tanpa jalur cadangan ?items= */
    var q=items.map(function(it){return it.id+':'+(it.slug||'');});
    return fetch('/api/view?items='+encodeURIComponent(q.join(',')))
      .then(function(r){if(!r.ok)throw new Error('view api error');return r.json();})
      .then(function(data){return (data&&data.views)||{};});
  });
}
function hzLoadViewCounts(root){
  if(window.HZ_VB)return; /* angka view sudah dicetak ke HTML saat build (snapshot, lihat build.js): tidak perlu request */
  var scope=root||document;
  var els=scope.querySelectorAll('[data-view-id]');
  if(!els.length)return;
  var items=[],seen={};
  els.forEach(function(el){
    var id=el.getAttribute('data-view-id');
    var slug=el.getAttribute('data-view-slug')||'';
    if(id&&!seen[id]){seen[id]=1;items.push({id:id,slug:slug});}
  });
  if(!items.length)return;
  hzGetViews(items)
    .then(function(views){hzApplyViewCounts(scope,views);})
    .catch(function(){});
}
/* Homepage menangani view count sendiri lewat 1 fetch gabungan di blok "Load Sliders"
   di bawah (dijalankan setelah slide selesai dirender dari data async). Trigger otomatis
   generik ini sengaja DILEWATI khusus di homepage, supaya tidak ada celah timing yang
   bisa memicu /api/view kedua kalinya di sana. Halaman lain (hero/post/kategori/search)
   tetap pakai jalur ini seperti biasa karena kartu-kartunya sudah ada di HTML sejak awal. */
if(!document.getElementById('hz-swiper-latest')){
  document.addEventListener('DOMContentLoaded',function(){hzLoadViewCounts();});
  if(document.readyState==='complete'||document.readyState==='interactive')hzLoadViewCounts();
}

/* Mode hemat: id+slug post sudah ditanam di HTML (window.HZ_POST) jadi posts.json TIDAK diunduh di halaman post. View dicatat lewat
   endpoint Cloudflare Worker (window.HZ_VIEW_EP, bukan Vercel); bila endpoint tidak diset, view tidak dicatat. Permintaan memakai
   Content-Type text/plain supaya tidak ada preflight OPTIONS. */
if(document.body.classList.contains('page-post')&&(window.HZ_SAVER||window.HZ_VIEW_EP)){ /* HZ_VIEW_EP tanpa HZ_SAVER = mode Cloudflare (docs/mode-cloudflare.md): jalur Worker yang sama */
  (function(){
    var p=window.HZ_POST,ep=window.HZ_VIEW_EP;
    if(!p||!p.id||!ep)return;
    var flagKey='kz_viewed_'+p.id;
    try{if(sessionStorage.getItem(flagKey))return;}catch(e){}
    try{
      fetch(ep,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({id:p.id,slug:p.slug}),mode:'cors',credentials:'omit',keepalive:true})
        .then(function(r){if(r&&r.ok){try{sessionStorage.setItem(flagKey,'1');}catch(e){}}}).catch(function(){});
    }catch(e){}
  })();
}else if(document.body.classList.contains('page-post')&&!window.HZ_NOAPI){
  hzFetchPosts(function(posts){
    var path=window.location.pathname.replace(/\/+$/,'');
    var current=posts.filter(function(p){return (p.url||'').replace(/\/+$/,'')===path;})[0];
    if(!current||!current.id)return;
    var slug=window.hzCard.hzSlugFromUrl(current.url);
    var flagKey='kz_viewed_'+current.id;
    if(sessionStorage.getItem(flagKey))return;
    fetch('/api/view',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:current.id,slug:slug})
    }).then(function(){sessionStorage.setItem(flagKey,'1');}).catch(function(){});
  });
}

/* Load Sliders */
if(document.getElementById('hz-swiper-latest')){
  hzFetchPosts(function(posts){
    if(!posts.length)return;
    var latestSlides=[];
    for(var i=0;i<Math.min(posts.length,10);i++)latestSlides.push(hzBuildSlide(posts[i]));
    hzSwapSlides(hzSwiperLatest,latestSlides);

    function renderPopular(sortedPosts){
      var popularSlides=[];
      for(var i=0;i<Math.min(sortedPosts.length,10);i++)popularSlides.push(hzBuildSlide(sortedPosts[i]));
      hzSwapSlides(hzSwiperPopular,popularSlides);
    }

    /* Satu fetch ini dipakai utk 2 keperluan sekaligus: (1) mengurutkan "Terpopuler",
       (2) menampilkan angka view di slider "Terbaru" MAUPUN "Terpopuler" — supaya
       homepage cukup 1x panggil /api/view (dulu 3x: 1x buat Terbaru, 1x buat sortir,
       1x lagi buat Terpopuler — padahal datanya sama). */
    var items=posts.map(function(p){return {id:p.id,slug:window.hzCard.hzSlugFromUrl(p.url)};});
    hzGetViews(items)
      .then(function(views){
        var sortedByViews=posts.slice().sort(function(a,b){
          return (parseInt(views[b.id],10)||0)-(parseInt(views[a.id],10)||0);
        });
        renderPopular(sortedByViews);
        hzApplyViewCounts(document,views);
      })
      .catch(function(){
        renderPopular(posts.slice());
        hzLoadViewCounts();
      });
  });
}

/* Hero Terpopuler (Home) */
var hzSwiperHeroPopular=hzInitHeroSwiper('hz-swiper-hero-popular');
if(document.getElementById('hz-hero-popular-wrapper')){
  Promise.all([
    hzFetchData('heroes.json').then(function(r){return r.json();}).catch(function(){return [];}),
    hzFetchData('hero-popular.json').then(function(r){return r.json();}).catch(function(){return [];})
  ]).then(function(res){
    var heroes=Array.isArray(res[0])?res[0]:[];
    var keys=Array.isArray(res[1])?res[1]:[];
    var byName={};
    heroes.forEach(function(h){byName[(h.name||'').toLowerCase()]=h;});
    var heroSlides=[];
    keys.forEach(function(key){
      var h=byName[(key||'').toLowerCase()];
      if(!h)return;
      heroSlides.push('<div class="swiper-slide" style="height:auto">'+hzDhBuildCard(h)+'</div>');
    });
    if(heroSlides.length){
      hzSwapSlides(hzSwiperHeroPopular,heroSlides);
    }else{
      var wrapper=document.getElementById('hz-hero-popular-wrapper');
      if(wrapper)wrapper.innerHTML='<div class="hz-dh-empty">Belum ada hero populer.</div>';
    }
  });
}

/* Init Swiper Hero Terpopuler (config sama dengan hzInitSwiper, cuma slidesPerView disesuaikan buat kartu hero yang lebih kecil) */
function hzInitHeroSwiper(id){
  if(typeof Swiper==='undefined')return null;
  var el=document.getElementById(id);
  if(!el)return null;
  return new Swiper('#'+id,{
    slidesPerView:3,spaceBetween:10,grabCursor:true,simulateTouch:true,touchRatio:1.5,resistanceRatio:0.8,
    pagination:{el:'#'+id+' .swiper-pagination',clickable:true,dynamicBullets:true},
    navigation:{nextEl:'#'+id+' .swiper-button-next',prevEl:'#'+id+' .swiper-button-prev'},
    breakpoints:{480:{slidesPerView:4,spaceBetween:12},768:{slidesPerView:5,spaceBetween:14},1024:{slidesPerView:6,spaceBetween:14}}
  });
}

/* Category State */
var hzCatState={labels:[]};

if(document.getElementById('hz-category-page')){
  document.getElementById('hz-category-page').classList.add('active');
  hzFetchPosts(function(posts){
    var labelMap={};
    posts.forEach(function(e){
      if(e.cat&&['Category','Community','Social'].indexOf(e.cat)===-1){
        labelMap[e.cat]=(labelMap[e.cat]||0)+1;
      }
    });
    var labels=Object.keys(labelMap).sort(function(a,b){return a.localeCompare(b);});
    hzCatState.labels=labels.map(function(n){return{name:n,count:labelMap[n]};});
    hzCatRenderTabs();
  });
}

function hzCatRenderTabs(){
  var cont=document.getElementById('hz-cp-tabs');
  if(!cont)return;
  var html='<a class="hz-cp-tab" href="/kategori-skin/semua">Semua</a>';
  hzCatState.labels.forEach(function(l){
    var href='/kategori-skin/'+hzDhSlugify(l.name);
    html+='<a class="hz-cp-tab" href="'+href+'">'+l.name+'</a>';
  });
  cont.innerHTML=html;
  var gridSkel=document.getElementById('hz-cp-grid-skel');
  if(gridSkel)gridSkel.remove();
}

/* Search */
function hzSvEsc(s){
  return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* Fuzzy match — "did you mean" buat search kosong.
   Levenshtein distance dinormalisasi jadi skor kemiripan 0..1 (1 = identik). */
function hzLevenshtein(a,b){
  a=a||'';b=b||'';
  var m=a.length,n=b.length;
  if(!m)return n;
  if(!n)return m;
  var prev=[];for(var j=0;j<=n;j++)prev[j]=j;
  for(var i=1;i<=m;i++){
    var cur=[i];
    for(var j=1;j<=n;j++){
      var cost=a.charAt(i-1)===b.charAt(j-1)?0:1;
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
    }
    prev=cur;
  }
  return prev[n];
}
function hzSimilarity(a,b){
  a=(a||'').toLowerCase().trim();b=(b||'').toLowerCase().trim();
  if(!a||!b)return 0;
  var maxLen=Math.max(a.length,b.length);
  return 1-(hzLevenshtein(a,b)/maxLen);
}

/* Gabung kandidat hero + kategori, ranking murni berdasar skor kemiripan ke kata kunci.
   Kalau kandidat yang lolos ambang batas kurang dari 3, sisanya ditambal pill populer (fallback). */
var KZ_SUGGEST_THRESHOLD=0.5;
function hzRankSuggestions(qVal,heroes,cats,popular){
  var q=(qVal||'').toLowerCase().trim();
  var pool=[];
  heroes.forEach(function(h){
    if(h&&h.name)pool.push({label:h.name,href:'/search?q='+encodeURIComponent(h.name),score:hzSimilarity(q,h.name)});
  });
  Object.keys(cats).forEach(function(catName){
    pool.push({label:catName,href:'/kategori-skin/'+hzDhSlugify(catName),score:hzSimilarity(q,catName)});
  });
  pool.sort(function(a,b){return b.score-a.score;});
  var picked=[],seen={};
  pool.forEach(function(item){
    if(picked.length>=3||item.score<KZ_SUGGEST_THRESHOLD||seen[item.label])return;
    seen[item.label]=1;
    picked.push(item);
  });
  if(picked.length<3){
    popular.forEach(function(name){
      if(picked.length>=3||seen[name])return;
      seen[name]=1;
      picked.push({label:name,href:'/search?q='+encodeURIComponent(name)});
    });
  }
  return picked.slice(0,3);
}
function hzBuildSuggestions(qVal,callback){
  if(window.HZ_SAVER&&!window.HZ_DC){callback([]);return;} /* mode hemat TANPA data jsDelivr: tanpa fetch heroes/categories/hero-popular */
  Promise.all([
    hzFetchData('heroes.json').then(function(r){return r.json();}).catch(function(){return [];}),
    hzFetchData('categories.json').then(function(r){return r.json();}).catch(function(){return {};}),
    hzFetchData('hero-popular.json').then(function(r){return r.json();}).catch(function(){return [];})
  ]).then(function(res){
    callback(hzRankSuggestions(qVal,res[0]||[],res[1]||{},res[2]||[]));
  }).catch(function(){callback([]);});
}

/* "Maksudmu": posisi 1 daftar saran (hzBuildSuggestions) hanya dipromosikan bila skornya cukup tinggi
   DAN jauh di atas posisi 2. Pill tambalan populer tidak punya skor, jadi tidak pernah jadi "Maksudmu". */
var KZ_DIDYOU_MIN=0.7,KZ_DIDYOU_GAP=0.1;
function hzDidYouMean(picked){
  var a=picked&&picked[0],b=picked&&picked[1];
  if(!a||typeof a.score!=='number'||a.score<KZ_DIDYOU_MIN)return null;
  if(b&&typeof b.score==='number'&&a.score-b.score<KZ_DIDYOU_GAP)return null;
  return a;
}

/* Tampilan "tidak ditemukan". picked/dym (opsional) = hasil hzBuildSuggestions/hzDidYouMean yang sudah dihitung
   pemanggil; tanpa itu fungsi ini mengambil sendiri (perilaku lama: 3 pill terdekat). */
function hzBuildSearchEmpty(qVal,picked,dym){
  var esc=hzSvEsc(qVal);
  var html='<div class="hz-sv-empty">'
    +'<div class="hz-sv-empty-icon"><svg viewBox="0 0 96 96" fill="none">'
    +'<circle cx="40" cy="40" r="26" stroke="#e6e6e6" stroke-width="7"/>'
    +'<circle cx="40" cy="40" r="26" stroke="#e53232" stroke-width="7" stroke-dasharray="30 300" stroke-linecap="round" transform="rotate(-45 40 40)"/>'
    +'<line x1="59" y1="59" x2="82" y2="82" stroke="#e6e6e6" stroke-width="8" stroke-linecap="round"/>'
    +'<line x1="30" y1="30" x2="50" y2="50" stroke="#e53232" stroke-width="5" stroke-linecap="round"/>'
    +'<line x1="50" y1="30" x2="30" y2="50" stroke="#e53232" stroke-width="5" stroke-linecap="round"/>'
    +'</svg></div>'
    +'<div class="hz-sv-empty-title">Script tidak ditemukan</div>'
    +'<p class="hz-sv-empty-sub">Kami tidak menemukan script untuk kata kunci <b>&ldquo;'+esc+'&rdquo;</b>. Coba periksa kembali ejaannya atau gunakan kata kunci lain.</p>'
    +(dym?'<div class="hz-sv-empty-dym">Maksudmu <a class="hz-sv-empty-tip hz-sv-empty-tip--main" href="'+dym.href+'">'+hzSvEsc(dym.label)+'</a>?</div>':'')
    +'<div class="hz-sv-empty-tips" id="hz-sv-empty-tips"></div>'
    +'<a class="hz-sv-empty-cta" href="/request-script">Request script ini'
    +'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14M13 5l7 7-7 7"/></svg>'
    +'</a>'
    +'<a class="hz-sv-empty-cta2" href="/daftar-hero">Lihat Daftar Hero</a></div>';
  function fill(list){
    var tipsEl=document.getElementById('hz-sv-empty-tips');
    if(!tipsEl)return;
    tipsEl.innerHTML=list.map(function(item){
      return '<a class="hz-sv-empty-tip" href="'+item.href+'">'+hzSvEsc(item.label)+'</a>';
    }).join('');
  }
  if(picked){setTimeout(function(){fill(dym?picked.slice(1):picked);},0);}
  else hzBuildSuggestions(qVal,fill);
  return html;
}

/* Cocokkan kata kunci ke judul+kategori+keywords: semua kata harus muncul (substring) */
function hzSvMatch(posts,q){
  var words=(q||'').toLowerCase().split(/\s+/).filter(Boolean);
  return posts.filter(function(e){
    var h=((e.title||'')+' '+(e.cat||'')+' '+(e.keywords||'')).toLowerCase();
    return words.every(function(w){return h.indexOf(w)!==-1;});
  });
}

if(document.getElementById('hz-search-heading')){
  var shWrap=document.getElementById('hz-search-heading');
  var svGrid=document.getElementById('hz-sv-grid');
  var urlParams=new URLSearchParams(window.location.search);
  var qVal=urlParams.get('q')||'';
  var exactOnly=urlParams.get('exact')==='1';
  shWrap.style.display='block';
  shWrap.innerHTML='<a class="hz-sh-back" href="/" onclick="return hzSmartBack(this.getAttribute(\'href\'));">'
    +'&#8592; Halaman Sebelumnya</a>'
    +'<h1>Hasil pencarian untuk: <em>&ldquo;'+qVal.replace(/</g,'&lt;')+'&rdquo;</em></h1>'
    +'<div id="hz-sv-note"></div>'
    +'<div class="hz-sv-chips" id="hz-sv-chips" role="group" aria-label="Filter kategori" hidden></div>'
    +'<div class="hz-sv-meta"><p class="hz-sh-count" id="hz-sh-count" aria-live="polite">Memuat...</p>'
    +'<label class="hz-sv-sort" id="hz-sv-sort" hidden><select id="hz-sv-sort-sel" aria-label="Urutkan hasil">'
    +'<option value="new">Terbaru</option><option value="old">Terlama</option><option value="az">Nama A&ndash;Z</option></select></label></div>';

  var svCountEl=document.getElementById('hz-sh-count');
  function svEmpty(picked,dym){
    svCountEl.style.display='none';
    if(svGrid)svGrid.innerHTML=hzBuildSearchEmpty(qVal,picked,dym);
  }
  /* Tampilkan hasil + filter kategori + urutan. corr = {from,to} bila ini hasil koreksi salah ketik. */
  function svShow(results,corr){
    if(corr){
      document.getElementById('hz-sv-note').innerHTML='<div class="hz-sv-note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg>'
        +'<span>Menampilkan hasil untuk <b>'+hzSvEsc(corr.to)+'</b>. <a href="/search?q='+encodeURIComponent(corr.from)+'&amp;exact=1">Cari persis &ldquo;'+hzSvEsc(corr.from)+'&rdquo;</a></span></div>';
    }
    var state={cat:'',sort:'new'};
    var counts={};
    results.forEach(function(e){var c=e.cat||'';if(c)counts[c]=(counts[c]||0)+1;});
    var catNames=Object.keys(counts).sort(function(a,b){return counts[b]-counts[a]||a.localeCompare(b);});
    function draw(){
      var list=results.filter(function(e){return !state.cat||e.cat===state.cat;});
      list.sort(function(a,b){
        if(state.sort==='az')return (a.title||'').localeCompare(b.title||'');
        var c=window.hzCard.hzCompareNewest(a,b); /* tanggal, bukan id (sama dengan urutan situs) */
        return state.sort==='old'?-c:c;
      });
      svCountEl.style.display='block';
      svCountEl.textContent='Menemukan '+list.length+' script yang sesuai.';
      svGrid.innerHTML='';
      list.forEach(function(e){
        var tmp=document.createElement('div');tmp.innerHTML=window.hzCard.hzBuildCard(e);
        var cardEl=tmp.querySelector('.hz-card');if(cardEl)svGrid.appendChild(cardEl);
      });
      hzLoadViewCounts();
    }
    if(catNames.length>1){
      var chipsEl=document.getElementById('hz-sv-chips');
      var defs=[{k:'',t:'Semua'}].concat(catNames.map(function(c){return {k:c,t:c};}));
      defs.forEach(function(d){
        var b=document.createElement('button');
        b.type='button';b.className='hz-sv-chip';b.setAttribute('data-cat',d.k);
        b.setAttribute('aria-pressed',d.k===''?'true':'false');
        b.textContent=d.t;
        b.addEventListener('click',function(){
          state.cat=d.k;
          Array.prototype.forEach.call(chipsEl.children,function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
          draw();
        });
        chipsEl.appendChild(b);
      });
      chipsEl.hidden=false;
    }
    if(results.length>1){
      document.getElementById('hz-sv-sort').hidden=false;
      var sortSel=document.getElementById('hz-sv-sort-sel'),viaPointer=false;
      sortSel.addEventListener('pointerdown',function(){viaPointer=true;});
      sortSel.addEventListener('keydown',function(){viaPointer=false;});
      sortSel.addEventListener('change',function(){
        state.sort=this.value;draw();
        if(viaPointer){viaPointer=false;this.blur();} /* pilihan lewat sentuh/klik: jangan biarkan ring fokus merah menetap */
      });
    }
    draw();
  }

  if(!qVal){svCountEl.style.display='none';if(svGrid)svGrid.innerHTML='<div class="hz-cp-empty">Masukkan kata kunci pencarian.</div>';}
  else{
    hzFetchPosts(function(posts){
      var exact=hzSvMatch(posts,qVal);
      if(exact.length){svShow(exact,null);return;}
      if(exactOnly){hzBuildSuggestions(qVal,function(picked){svEmpty(picked,null);});return;}
      hzBuildSuggestions(qVal,function(picked){
        var dym=hzDidYouMean(picked);
        if(dym){
          var fixed=hzSvMatch(posts,dym.label);
          if(fixed.length){svShow(fixed,{from:qVal,to:dym.label});return;}
        }
        svEmpty(picked,dym);
      });
    });
  }
}

/* ===== Saran pencarian di header (dropdown): pencarian terakhir, hero populer, kategori, saran saat mengetik =====
   - Pencarian terakhir disimpan di localStorage key hz_sq_v1 (maks 8, terbaru di atas), hanya di browser pengunjung.
   - Data (posts/heroes/categories/hero-popular) diambil sekali saat input pertama kali difokuskan, bukan saat halaman dimuat.
   - Logika "Maksudmu" memakai hzRankSuggestions + hzDidYouMean yang sama dengan halaman hasil. */
(function(){
  var SQ_KEY='hz_sq_v1',SQ_MAX=8;
  var inputs=document.querySelectorAll('.henz-search-input,.hz-hv1-search-toggle-form input,.henz-mobile-search-pill input');
  if(!inputs.length)return;
  function sqLoad(){
    try{var a=JSON.parse(localStorage.getItem(SQ_KEY)||'[]');return Array.isArray(a)?a.filter(function(x){return typeof x==='string'&&x;}).slice(0,SQ_MAX):[];}
    catch(e){return [];}
  }
  function sqSave(a){try{localStorage.setItem(SQ_KEY,JSON.stringify(a));}catch(e){}}
  function sqRecord(t){
    t=(t||'').trim().slice(0,60);
    if(!t)return;
    var low=t.toLowerCase();
    var a=sqLoad().filter(function(x){return x.toLowerCase()!==low;});
    a.unshift(t);
    sqSave(a.slice(0,SQ_MAX));
  }
  window.hzSgRecord=sqRecord;

  var ICO={
    clock:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
    x:'<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    bulb:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/></svg>',
    search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    arrow:'<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>'
  };
  var data=null,loading=null,panel=null,dim=null,cur=null,items=[],active=-1,uid=0,opening=null;
  function enc(s){return encodeURIComponent(s);}
  function safeUrl(u){return /^https?:\/\//i.test(u||'')?u:'';}
  function cap(s){s=s||'';return s.charAt(0).toUpperCase()+s.slice(1);}
  function hl(text,words){
    var t=String(text||'');
    if(!words||!words.length)return hzSvEsc(t);
    var re=new RegExp('('+words.map(function(w){return w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}).join('|')+')','gi');
    return t.split(re).map(function(part,i){return i%2?'<b>'+hzSvEsc(part)+'</b>':hzSvEsc(part);}).join('');
  }
  function sgLoad(cb){
    if(data){cb();return;}
    if(loading){loading.push(cb);return;}
    loading=[cb];
    if(window.HZ_SAVER&&!window.HZ_DC){ /* mode hemat TANPA data jsDelivr: dropdown hanya pencarian terakhir (localStorage), tanpa request */
      data={posts:[],heroes:[],cats:{},popular:[]};
      var qs=loading;loading=null;
      qs.forEach(function(f){f();});
      return;
    }
    Promise.all([
      new Promise(function(res){hzFetchPosts(res);}),
      hzFetchData('heroes.json').then(function(r){return r.json();}).catch(function(){return [];}),
      hzFetchData('categories.json').then(function(r){return r.json();}).catch(function(){return {};}),
      hzFetchData('hero-popular.json').then(function(r){return r.json();}).catch(function(){return [];})
    ]).then(function(r){
      data={posts:r[0]||[],heroes:r[1]||[],cats:r[2]||{},popular:r[3]||[]};
      var q=loading;loading=null;
      q.forEach(function(f){f();});
    });
  }
  function ensure(){
    if(panel)return;
    dim=document.createElement('div');dim.id='hz-sg-dim';
    dim.addEventListener('click',function(){close();});
    panel=document.createElement('div');panel.id='hz-sg';
    panel.setAttribute('role','listbox');panel.setAttribute('aria-label','Saran pencarian');
    panel.addEventListener('mousedown',function(e){e.preventDefault();}); /* fokus tetap di input */
    panel.addEventListener('error',function(e){if(e.target&&e.target.tagName==='IMG')e.target.style.display='none';},true);
    panel.addEventListener('click',function(e){
      e.stopPropagation(); /* jangan ikut menutup toggle pencarian header */
      var t=e.target,el=t;
      while(el&&el!==panel&&!(el.getAttribute&&(el.getAttribute('data-act')||el.classList.contains('hz-sg-item'))))el=el.parentNode;
      if(!el||el===panel)return;
      var act=el.getAttribute('data-act');
      if(act==='del'){
        e.preventDefault();
        var a=sqLoad();a.splice(parseInt(el.getAttribute('data-i'),10),1);sqSave(a);render();
      }else if(act==='clear-recent'){
        e.preventDefault();sqSave([]);render();
      }else{
        var rec=el.getAttribute('data-rec');
        if(rec)sqRecord(rec);
      }
    });
    document.body.appendChild(dim);document.body.appendChild(panel);
  }
  function place(){
    if(!panel||!cur)return;
    var hdr=cur.closest('.hz-hv1-header,.henz-header');
    var hb=Math.round((hdr||cur).getBoundingClientRect().bottom);
    var vw=document.documentElement.clientWidth;
    var vh=window.visualViewport?window.visualViewport.height:window.innerHeight;
    var top=hb;
    if(vw<=768){panel.style.left='0';panel.style.right='0';panel.style.width='auto';}
    else{
      var r=cur.getBoundingClientRect(),w=Math.min(420,vw-24);
      panel.style.width=w+'px';panel.style.right='auto';
      panel.style.left=Math.max(12,Math.min(Math.round(r.right-w),vw-w-12))+'px';
      top=Math.round(Math.max(hb,r.bottom)+6);
    }
    panel.style.top=top+'px';
    panel.style.maxHeight=Math.max(200,vh-top-12)+'px';
    dim.style.top=hb+'px';
  }
  function isOpen(){return !!(panel&&panel.classList.contains('open'));}
  function open(inp){
    if(isOpen()&&cur===inp){place();return;} /* sudah terbuka untuk input ini: jangan render ulang (gambar berkedip) */
    if(opening===inp)return;                  /* data masih dimuat untuk input ini */
    opening=inp;ensure();cur=inp;
    sgLoad(function(){
      if(opening!==inp)return;               /* ditutup / pindah input saat data dimuat */
      opening=null;
      panel.classList.add('open');dim.classList.add('open');
      inp.setAttribute('aria-expanded','true');
      place();render();
    });
  }
  function close(){
    opening=null;
    if(!panel)return;
    panel.classList.remove('open');dim.classList.remove('open');
    if(cur){cur.setAttribute('aria-expanded','false');cur.removeAttribute('aria-activedescendant');}
    active=-1;
  }
  function sec(title,right){
    return '<div class="hz-sg-sec"><span>'+title+'</span>'+(right||'')+'</div>';
  }
  function row(href,rec,lead,title,sub){
    return '<a class="hz-sg-item hz-sg-row" role="option" href="'+href+'"'+(rec?' data-rec="'+hzSvEsc(rec)+'"':'')+'>'
      +lead+'<span class="hz-sg-txt"><span class="hz-sg-t">'+title+'</span>'+(sub?'<span class="hz-sg-s">'+sub+'</span>':'')+'</span>'+ICO.arrow+'</a>';
  }
  function avatar(h,size){
    var img=h&&safeUrl(h.image)?'<img src="'+hzSvEsc(h.image)+'" alt="" loading="lazy" decoding="async">':'';
    var nm=(h&&h.name)||'?';
    return '<span class="hz-sg-av'+(size?' hz-sg-av--'+size:'')+'"><span>'+hzSvEsc(nm.charAt(0).toUpperCase())+'</span>'+img+'</span>';
  }
  function findHero(name){
    var low=(name||'').toLowerCase();
    for(var i=0;i<data.heroes.length;i++){if(data.heroes[i].name&&data.heroes[i].name.toLowerCase()===low)return data.heroes[i];}
    return null;
  }
  function heroRow(h){
    var n=0,low=h.name.toLowerCase();
    data.posts.forEach(function(p){if((p.hero||'').toLowerCase()===low)n++;});
    var sub=cap(h.role||'')+(n?(h.role?' &middot; ':'')+n+' script':'');
    return row('/hero/'+hzDhSlugify(h.name),'',avatar(h,'sm'),hzSvEsc(h.name),sub);
  }
  function renderIdle(){
    var h='',rec=sqLoad();
    if(rec.length){
      h+=sec('Pencarian terakhir','<button type="button" class="hz-sg-clear" data-act="clear-recent">Hapus semua</button>')+'<div class="hz-sg-chips">';
      rec.forEach(function(t,i){
        h+='<span class="hz-sg-rchip"><a class="hz-sg-item hz-sg-rlink" role="option" href="/search?q='+enc(t)+'" data-rec="'+hzSvEsc(t)+'" data-del="'+i+'">'+ICO.clock+hzSvEsc(t)+'</a>'
          +'<button type="button" class="hz-sg-x" data-act="del" data-i="'+i+'" aria-label="Hapus '+hzSvEsc(t)+' dari pencarian terakhir">'+ICO.x+'</button></span>';
      });
      h+='</div>';
    }
    var pops=data.popular.slice(0,5).map(function(n){return findHero(n)||{name:n};});
    if(pops.length){
      h+=sec('Hero populer')+'<div class="hz-sg-heroes">';
      pops.forEach(function(p){
        h+='<a class="hz-sg-item hz-sg-hero" role="option" href="/hero/'+hzDhSlugify(p.name)+'">'+avatar(p)+'<span>'+hzSvEsc(p.name)+'</span></a>';
      });
      h+='</div>';
    }
    var cnt={};
    data.posts.forEach(function(p){if(p.cat)cnt[p.cat]=(cnt[p.cat]||0)+1;});
    var cats=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a]||a.localeCompare(b);}).slice(0,8);
    if(cats.length){
      h+=sec('Kategori')+'<div class="hz-sg-chips hz-sg-chips--cat">';
      cats.forEach(function(c){h+='<a class="hz-sg-item hz-sg-cat" role="option" href="/kategori-skin/'+hzDhSlugify(c)+'">'+hzSvEsc(c)+'</a>';});
      h+='</div>';
    }
    return h;
  }
  function renderQuery(q){
    var words=q.toLowerCase().split(/\s+/).filter(Boolean);
    var scripts=hzSvMatch(data.posts,q);
    var heroes=data.heroes.filter(function(h){
      var n=(h.name||'').toLowerCase();
      return n&&words.every(function(w){return n.indexOf(w)!==-1;});
    }).sort(function(a,b){
      return (a.name.toLowerCase().indexOf(words[0])===0?0:1)-(b.name.toLowerCase().indexOf(words[0])===0?0:1);
    }).slice(0,2);
    var dym=null,hlWords=words;
    if(!scripts.length&&!heroes.length){
      dym=hzDidYouMean(hzRankSuggestions(q,data.heroes,data.cats,data.popular));
      if(dym){
        scripts=hzSvMatch(data.posts,dym.label);
        var hh=findHero(dym.label);
        if(hh)heroes=[hh];
        hlWords=null;
      }
    }
    var h='';
    if(dym){
      h+='<a class="hz-sg-item hz-sg-dym" role="option" href="'+(dym.href.indexOf('/search')===0?'/search?q='+enc(dym.label):dym.href)+'" data-rec="'+hzSvEsc(dym.label)+'">'+ICO.bulb+'<span>Mungkin maksudmu <b>'+hzSvEsc(dym.label)+'</b>?</span></a>';
    }
    if(heroes.length){h+=sec('Hero');heroes.forEach(function(x){h+=heroRow(x);});}
    if(scripts.length){
      h+=sec('Script');
      scripts.slice(0,4).forEach(function(p){
        var th=safeUrl(p.thumb)?'<img src="'+hzSvEsc(p.thumb)+'" alt="" loading="lazy" decoding="async">':'';
        h+=row(p.url,'','<span class="hz-sg-th">'+th+'</span>',hl(p.title,hlWords),hzSvEsc(p.cat||'')+(p.date?' &middot; '+hzSvEsc(p.date):''));
      });
    }
    if(!dym&&!heroes.length&&!scripts.length)h+='<div class="hz-sg-none">Belum ada saran untuk &ldquo;'+hzSvEsc(q)+'&rdquo;.</div>';
    h+='<a class="hz-sg-item hz-sg-all" role="option" href="/search?q='+enc(q)+'" data-rec="'+hzSvEsc(q)+'">'+ICO.search+'<span>Lihat semua hasil untuk &ldquo;'+hzSvEsc(q)+'&rdquo;</span>'+ICO.arrow+'</a>';
    return h;
  }
  function render(){
    if(!panel||!cur||!data)return;
    var q=cur.value.trim();
    panel.innerHTML=q?renderQuery(q):renderIdle();
    fitCats();
    items=Array.prototype.slice.call(panel.querySelectorAll('.hz-sg-item'));
    items.forEach(function(it){it.id='hz-sg-o'+(++uid);});
    active=-1;cur.removeAttribute('aria-activedescendant');
    panel.scrollTop=0;
  }
  /* Pill kategori maksimal 2 baris: buang pill paling akhir (jumlah script paling sedikit) sampai muat */
  function fitCats(){
    var box=panel.querySelector('.hz-sg-chips--cat');
    if(!box)return;
    var chips=box.children;
    function rows(){
      var tops=[];
      for(var i=0;i<chips.length;i++){var t=chips[i].offsetTop;if(tops.indexOf(t)===-1)tops.push(t);}
      return tops.length;
    }
    while(chips.length>1&&rows()>2)box.removeChild(chips[chips.length-1]);
  }
  function setActive(n){
    if(!items.length)return;
    if(active>=0&&items[active])items[active].classList.remove('is-active');
    active=(n+items.length)%items.length;
    var it=items[active];
    it.classList.add('is-active');
    cur.setAttribute('aria-activedescendant',it.id);
    if(it.scrollIntoView)it.scrollIntoView({block:'nearest'});
  }
  Array.prototype.forEach.call(inputs,function(inp){
    inp.setAttribute('role','combobox');inp.setAttribute('aria-autocomplete','list');
    inp.setAttribute('aria-expanded','false');inp.setAttribute('aria-controls','hz-sg');
    inp.addEventListener('focus',function(){open(inp);});
    inp.addEventListener('click',function(){if(!isOpen()||cur!==inp)open(inp);});
    inp.addEventListener('input',function(){if(isOpen()&&cur===inp)render();else open(inp);});
    inp.addEventListener('keydown',function(e){
      var k=e.key;
      if(k==='ArrowDown'||k==='ArrowUp'){
        if(!isOpen()||cur!==inp){open(inp);return;}
        e.preventDefault();setActive(active<0?(k==='ArrowDown'?0:items.length-1):active+(k==='ArrowDown'?1:-1));
      }else if(k==='Enter'&&isOpen()&&active>=0&&items[active]){
        e.preventDefault();items[active].click();
      }else if(k==='Delete'&&isOpen()&&active>=0&&items[active]&&items[active].hasAttribute('data-del')){
        e.preventDefault();
        var a=sqLoad();a.splice(parseInt(items[active].getAttribute('data-del'),10),1);sqSave(a);render();
      }else if(k==='Escape'&&isOpen()){
        close();
      }
    });
  });
  /* Toggle pencarian mobile (header V1): input bisa masih terfokus saat toggle menutup, jadi event focus tidak terulang.
     Hook ini membuka dropdown saat toggle terbuka dan menutupnya saat toggle tertutup, tanpa menutup-lalu-membuka lagi. */
  var sgTb=document.getElementById('hz-hv1-search-btn');
  if(sgTb)sgTb.addEventListener('click',function(){
    setTimeout(function(){
      var w=document.getElementById('hz-hv1-search-wrap');
      var i=w&&w.classList.contains('open')?w.querySelector('input[name="q"]'):null;
      if(i)open(i);else close();
    },0);
  });
  document.addEventListener('click',function(e){
    if(!isOpen())return;
    var f=cur&&cur.form;
    if(f&&f.contains(e.target))return;
    if(sgTb&&sgTb.contains(e.target))return; /* ikon cari header V1: ditangani hook di bawah, bukan ditutup lalu dibuka lagi */
    close();
  });
  function relayout(){if(!isOpen())return;place();if(!cur.value.trim())render();} /* lebar berubah: pill kategori dihitung ulang */
  window.addEventListener('resize',relayout);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',function(){if(isOpen())place();});
})();

/* Daftar Hero Page */
if(document.getElementById('hz-dh-sections')){
  var hzDhLimit=window.matchMedia('(max-width:768px)').matches?6:12;
  hzFetchData('heroes.json')
    .then(function(r){return r.json();})
    .then(function(d){hzDhInit(Array.isArray(d)?d:[]);})
    .catch(function(){hzDhInit([]);});
}

function hzDhEsc(s){
  return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function hzDhSlugify(name){
  return (name||'').toLowerCase().replace(/'/g,'').replace(/[^a-z0-9]+/g,'-').replace(/(^-+|-+$)/g,'');
}

function hzDhBuildCard(h){
  var name=h.name||'Hero',esc=hzDhEsc(name),img=h.image||'',
    initial=esc.charAt(0).toUpperCase(),
    href='/hero/'+hzDhSlugify(name);
  var avatarH=img
    ?'<img src="'+img+'" alt="'+esc+'" loading="lazy" draggable="false" onerror="var p=this.parentNode;p.innerHTML=\''+initial+'\';p.style.cssText=\'display:flex;align-items:center;justify-content:center;font-weight:800;color:#bbb;font-family:Manrope,sans-serif;\'">'
    :initial;
  return '<a class="hz-dh-card" href="'+href+'">'
    +'<div class="hz-dh-avatar-wrap">'+avatarH+'</div>'
    +'<span class="hz-dh-name">'+esc+'</span>'
    +'</a>';
}

function hzDhInit(heroes){
  var byRole={};
  heroes.forEach(function(h){
    var r=(h.role||'').toLowerCase();
    if(!byRole[r])byRole[r]=[];
    byRole[r].push(h);
    var r2=(h.role2||'').toLowerCase();
    if(r2&&r2!==r){
      if(!byRole[r2])byRole[r2]=[];
      byRole[r2].push(h);
    }
  });
  document.querySelectorAll('.hz-dh-section').forEach(function(section){
    var role=section.getAttribute('data-role');
    var list=byRole[role]||[];
    var grid=section.querySelector('[data-role-grid]');
    var countEl=section.querySelector('[data-count]');
    var toggleBtn=section.querySelector('[data-role-toggle]');
    if(countEl)countEl.textContent=list.length?'('+list.length+')':'';
    if(!list.length){
      if(grid)grid.innerHTML='<div class="hz-dh-empty">Belum ada hero untuk role ini.</div>';
      if(toggleBtn)toggleBtn.classList.remove('show');
      return;
    }
    var expanded=false;
    function render(){
      var slice=expanded?list:list.slice(0,hzDhLimit);
      var html='';
      slice.forEach(function(h){html+=hzDhBuildCard(h);});
      if(grid)grid.innerHTML=html;
    }
    render();
    if(list.length>hzDhLimit&&toggleBtn){
      toggleBtn.classList.add('show');
      toggleBtn.addEventListener('click',function(){
        expanded=!expanded;
        toggleBtn.classList.toggle('expanded',expanded);
        toggleBtn.childNodes[0].nodeValue=expanded?'Sembunyikan':'Tampilkan Semua';
        render();
      });
    }
  });
}

/* Load More — Detail Hero & Kategori Skin.
   Semua card sudah ada di HTML sejak build (baik utk SEO), card ke-21 dst
   cuma disembunyikan via CSS (.hz-cp-limited + nth-child(n+21)). Tiap klik
   nambah HZ_CP_BATCH card (override display inline, menang atas rule CSS),
   tombol tetap tampil selama masih ada card yang disembunyikan. */
var HZ_CP_BATCH=20;
/* Jumlah kartu yang terlihat disimpan di data-cp-shown pada grid (bukan variabel lokal), supaya pill urutan
   (di bawah) bisa menyusun ulang kartu tanpa mengubah berapa banyak yang sedang terlihat. Dihitung ulang
   dari urutan DOM saat ini: kartu ke-21..shown dipaksa tampil (inline flex), sisanya ikut aturan CSS. */
function hzCpApplyVisible(grid){
  if(!grid.classList.contains('hz-cp-limited'))return;
  var cards=grid.querySelectorAll('.hz-card');
  var shown=parseInt(grid.getAttribute('data-cp-shown'),10)||HZ_CP_BATCH;
  for(var i=0;i<cards.length;i++){cards[i].style.display=(i>=HZ_CP_BATCH&&i<shown)?'flex':'';}
}
document.querySelectorAll('[data-cp-loadmore]').forEach(function(btn){
  var wrap=btn.closest('.hz-cp-loadmore-wrap');
  var grid=wrap?wrap.previousElementSibling:null;
  if(!grid||!grid.classList.contains('hz-cp-grid'))return;
  grid.setAttribute('data-cp-shown',String(HZ_CP_BATCH));
  btn.addEventListener('click',function(){
    var total=grid.querySelectorAll('.hz-card').length;
    var shown=Math.min((parseInt(grid.getAttribute('data-cp-shown'),10)||HZ_CP_BATCH)+HZ_CP_BATCH,total);
    grid.setAttribute('data-cp-shown',String(shown));
    hzCpApplyVisible(grid);
    if(shown>=total){
      grid.classList.remove('hz-cp-limited');
      wrap.remove();
    }
  });
});

/* Pill urutan "Koleksi Script" (halaman hero & kategori, dibuat build.js: buildSortPills).
   Kartu dicetak build sudah urut Terbaru, jadi: Terbaru = urutan awal, Terlama = kebalikannya persis,
   Nama = A-Z menurut judul kartu (judul sama: tetap urutan Terbaru). Hanya memindahkan kartu yang sudah ada
   (tanpa request), lalu jumlah kartu yang terlihat (Lihat Lebih Banyak) dipertahankan. */
document.querySelectorAll('[data-col-sort]').forEach(function(group){
  var head=group.closest('.hz-col-head');
  var grid=head?head.nextElementSibling:null;
  while(grid&&!grid.classList.contains('hz-cp-grid'))grid=grid.nextElementSibling;
  if(!grid)return;
  var base=Array.prototype.filter.call(grid.children,function(c){return c.classList.contains('hz-card');});
  if(base.length<2)return;
  var names=base.map(function(c){var t=c.querySelector('.hz-card-title');return t?(t.textContent||'').trim():'';});
  var cur='new';
  group.addEventListener('click',function(ev){
    var b=ev.target.closest?ev.target.closest('.hz-col-pill'):null;
    if(!b||!group.contains(b))return;
    var key=b.getAttribute('data-sort');
    if(!key||key===cur)return;
    cur=key;
    Array.prototype.forEach.call(group.querySelectorAll('.hz-col-pill'),function(p){p.setAttribute('aria-pressed',p===b?'true':'false');});
    var order;
    if(key==='old'){order=base.slice().reverse();}
    else if(key==='az'){
      var idx=base.map(function(c,i){return i;});
      idx.sort(function(x,y){return names[x].localeCompare(names[y],'id',{sensitivity:'base',numeric:true})||x-y;});
      order=idx.map(function(i){return base[i];});
    }
    else{order=base.slice();}
    var frag=document.createDocumentFragment();
    order.forEach(function(c){frag.appendChild(c);});
    grid.appendChild(frag);
    hzCpApplyVisible(grid);
  });
});

/* Saran hero (empty state detail hero): pool kandidat (role sama, sudah punya script) disiapkan
   saat build sbg JSON di data-suggest-pool. Di sini dipilih 3 SECARA ACAK tiap page load/refresh,
   supaya variatif tapi tetap dalam role yang sama (pool-nya sudah difilter role saat build). */
function hzRenderRandomHeroSuggest(){
  var el=document.getElementById('hz-hero-suggest-tips');
  if(!el)return;
  var pool;
  try{ pool=JSON.parse(el.getAttribute('data-suggest-pool')||'[]'); }catch(e){ pool=[]; }
  if(!pool.length)return;
  for(var i=pool.length-1;i>0;i--){
    var j=Math.floor(Math.random()*(i+1));
    var tmp=pool[i];pool[i]=pool[j];pool[j]=tmp;
  }
  var picked=pool.slice(0,3);
  var html=picked.map(function(item){
    var name=(item.name||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    var slug=(item.slug||'').replace(/"/g,'&quot;');
    return '<a class="hz-sv-empty-tip" href="/hero/'+slug+'">'+name+'</a>';
  }).join('');
  el.innerHTML=html;
}
hzRenderRandomHeroSuggest();

/* ── Welcome Popup (ajakan subscribe YouTube) ──
   Muncul SETIAP SESI BARU (sessionStorage: hilang saat tab/browser ditutup,
   tapi TIDAK muncul lagi kalau cuma refresh/pindah halaman dalam sesi yang
   sama). Mulai kemunculan ke-2 (sesi ke-2 dst), ditambahkan checkbox
   "Sudah Subscribe, Jangan Tampilkan Lagi" — jumlah sesi yang sudah pernah
   menampilkan popup disimpan permanen di localStorage supaya tahu kapan
   harus mulai menampilkan checkbox itu. Kalau checkbox dicentang, popup
   berhenti tampil selamanya (localStorage optout, menang atas semuanya).
   Batas maksimal: 5 sesi/kemunculan — setelah itu berhenti otomatis
   walau checkbox tidak pernah dicentang. */
window.hzOpenWelcomePopup = function(showOptout){
  var overlay = document.getElementById('hz-welcome-popup-overlay');
  if(!overlay)return;
  var imgEl = document.getElementById('hz-welcome-popup-img');
  if(imgEl){
    var imgWrap = imgEl.closest('.hz-tooltip-imgwrap');
    if(imgWrap)imgWrap.style.display = imgEl.getAttribute('src') ? 'block' : 'none';
  }
  var optoutRow = document.getElementById('hz-welcome-popup-optout-row');
  if(optoutRow)optoutRow.style.display = showOptout ? 'flex' : 'none';
  overlay.style.display = 'flex';
  requestAnimationFrame(function(){ overlay.classList.add('open'); });
};
window.hzCloseWelcomePopup = function(){
  var overlay = document.getElementById('hz-welcome-popup-overlay');
  if(!overlay)return;
  overlay.classList.remove('open');
  setTimeout(function(){ overlay.style.display = 'none'; }, 180);
};
(function(){
  var OPTOUT_KEY = 'hz_welcome_popup_optout';
  var SESSION_SHOWN_KEY = 'hz_welcome_popup_shown';
  var SESSION_COUNT_KEY = 'hz_welcome_popup_session_count';
  var VERSION_KEY = 'hz_welcome_popup_version';
  var MAX_SESSIONS = 5;
  var overlay = document.getElementById('hz-welcome-popup-overlay');
  if(!overlay)return;

  /* ── Content-version reset ──
     Naikkan CONTENT_VERSION setiap kali konten popup berubah signifikan
     (mis. dari ajakan subscribe YouTube -> ajakan join saluran WhatsApp)
     dan ingin popup tampil lagi ke SEMUA user, termasuk yang sudah pernah
     centang "Jangan Tampilkan Lagi" atau sudah mencapai batas 5 sesi.
     Sekali versi berubah, status optout & hitungan sesi user direset ke 0,
     lalu siklus normal (max 5 sesi, checkbox muncul mulai kemunculan ke-2)
     berjalan lagi dari awal seperti user baru. */
  var CONTENT_VERSION = 'wa-channel-1';
  try{
    if(localStorage.getItem(VERSION_KEY) !== CONTENT_VERSION){
      localStorage.removeItem(OPTOUT_KEY);
      localStorage.setItem(SESSION_COUNT_KEY, '0');
      sessionStorage.removeItem(SESSION_SHOWN_KEY);
      localStorage.setItem(VERSION_KEY, CONTENT_VERSION);
    }
  }catch(e){}

  var checkbox = document.getElementById('hz-welcome-popup-optout-checkbox');
  if(checkbox){
    checkbox.addEventListener('change', function(){
      try{
        if(checkbox.checked){ localStorage.setItem(OPTOUT_KEY, '1'); }
        else{ localStorage.removeItem(OPTOUT_KEY); }
      }catch(e){}
    });
  }

  try{
    if(localStorage.getItem(OPTOUT_KEY))return;
    if(sessionStorage.getItem(SESSION_SHOWN_KEY))return;
  }catch(e){ return; }

  var sessionCount = 0;
  try{ sessionCount = parseInt(localStorage.getItem(SESSION_COUNT_KEY), 10) || 0; }catch(e){}
  if(sessionCount >= MAX_SESSIONS)return;
  var showOptout = sessionCount >= 1;

  setTimeout(function(){
    window.hzOpenWelcomePopup(showOptout);
    try{
      sessionStorage.setItem(SESSION_SHOWN_KEY, '1');
      localStorage.setItem(SESSION_COUNT_KEY, String(sessionCount + 1));
    }catch(e){}
  }, 600);
})();

})();

;
/* floating-menu.js — Menu melayang (tombol pengaturan di pojok kanan bawah) + Riwayat Script.
   Markup: public/partials/floating-menu.html (disisipkan build.js di semua halaman).
   File ini digabung ke dist/js/app.js oleh build.js (buildAppBundle), jadi tidak ada request JS tambahan.

   Riwayat disimpan di localStorage (key: hz_history_v1), hanya di perangkat/browser ini:
   [{u:'/post/slug', t:'Judul', i:'https://thumb', ts:1700000000000}, ...] — terbaru di urutan pertama.
   - Dicatat otomatis saat halaman post dibuka (post draft/noindex TIDAK dicatat).
   - Membuka ulang script yang sama memindahkannya ke paling atas.
   - Maksimal 30 entri. Entri yang post-nya sudah tidak ada di posts.json dibuang saat modal dibuka.

   Favorit disimpan di localStorage key hz_fav_v1 (format entri sama dengan riwayat, maks 100, terbaru di atas):
   - Tombol hati (#hz-fav-btn) hanya ada di banner halaman post penuh; post draft/noindex tidak bisa difavoritkan.
   - Daftar dibuka lewat baris "Favorit Saya" di menu gear; entri yang post-nya sudah tidak ada di posts.json dibuang.

   Switch Mode Gelap (key hz_theme) juga ditangani di sini; lihat blok "Mode Gelap" di init().

   Log Update: baris di menu gear + modal #hz-fm-log (tab Update | Baru), data dari posts.json; lihat blok "Log Update" di init().
   Penanda "Baru" (titik di ikon gear + pil di baris menu): localStorage hz_log_seen_v1 {si,su,ki,ku} = id/waktu-pembaruan terbaru yang sudah dilihat dan yang diketahui.

   PWA ("Install Aplikasi"): blok "PWA" di bawah mendaftarkan /sw.js dan mengatur atribut <html data-pwa>:
   - "prompt" = Chromium (Chrome/Edge/Samsung Internet) sudah memicu beforeinstallprompt -> tombol memanggil prompt bawaan.
   - "ios"    = iPhone/iPad -> tidak ada prompt bawaan, tombol membuka modal petunjuk (#hz-fm-ios).
   - tidak ada = tidak bisa/tidak perlu (sudah terpasang, mode aplikasi, atau browser tanpa dukungan) -> baris disembunyikan CSS. */
/* Titik kuning di tombol gear (#hz-fm-dot) dipakai dua sumber: Log Update ('log', di bawah) dan Notifikasi ('nt', notify.js:
   ada post baru sejak riwayat notifikasi terakhir dilihat). Titik tampil bila salah satu aktif. */
window.hzFmDot = (function(){
  var src = {};
  return function(k, on){
    src[k] = !!on;
    var d = document.getElementById('hz-fm-dot');
    if(d) d.hidden = !(src.log || src.nt);
  };
})();
(function(){
  var KEY = 'hz_history_v1';
  var MAX = 30;
  var FKEY = 'hz_fav_v1';
  var FMAX = 100;
  var swHistoryCheck = null; // diisi registerServiceWorker(): dipanggil tiap riwayat/favorit tersimpan (pemicu 4 pendaftaran service worker)

  /* ---------- Storage (semua dibungkus try/catch: mode privat / storage diblokir tidak boleh merusak halaman) ---------- */
  function isValid(e){
    return e && typeof e === 'object' &&
      typeof e.u === 'string' && e.u.indexOf('/post/') === 0 &&
      typeof e.t === 'string' && e.t.length > 0 &&
      typeof e.ts === 'number' && isFinite(e.ts);
  }
  function loadK(key, max){
    try{
      var arr = JSON.parse(localStorage.getItem(key) || '[]');
      if(!Array.isArray(arr)) return [];
      return arr.filter(isValid).slice(0, max);
    }catch(err){ return []; }
  }
  function saveK(key, arr){
    var ok = false;
    try{ localStorage.setItem(key, JSON.stringify(arr)); ok = true; }
    catch(err){ ok = false; }
    if(ok && swHistoryCheck){ try{ swHistoryCheck(); }catch(err){} }
    return ok;
  }
  function load(){ return loadK(KEY, MAX); }
  function save(arr){ return saveK(KEY, arr); }
  function favLoad(){ return loadK(FKEY, FMAX); }
  function favSave(arr){ return saveK(FKEY, arr); }
  function normPath(p){
    return String(p || '').replace(/[?#].*$/, '').replace(/\.html$/i, '').replace(/\/+$/, '');
  }
  function safeThumb(u){
    return (typeof u === 'string' && /^https:\/\//i.test(u)) ? u : '';
  }

  /* ---------- Catat script yang sedang dibuka ---------- */
  function currentEntry(){
    if(!document.body || !document.body.classList.contains('page-post')) return null;
    var robots = document.querySelector('meta[name="robots"]');
    if(robots && /noindex/i.test(robots.getAttribute('content') || '')) return null; // post tidak publik
    var path = normPath(location.pathname);
    if(path.indexOf('/post/') !== 0 || path === '/post') return null;
    var og = document.querySelector('meta[property="og:title"]');
    var title = (og && og.getAttribute('content')) || document.title || '';
    title = title.replace(/\s*[\u2014\-]\s*Henz MLBB\s*$/i, '').replace(/^Script Skin\s+/i, '').trim();
    if(!title) return null;
    var ogImg = document.querySelector('meta[property="og:image"]');
    return { u: path, t: title, i: safeThumb(ogImg && ogImg.getAttribute('content')), ts: Date.now() };
  }
  function record(){
    var entry = currentEntry();
    if(!entry) return;
    var list = load().filter(function(e){ return e.u !== entry.u; });
    list.unshift(entry);
    save(list.slice(0, MAX));
  }

  /* ---------- PWA: service worker + Install Aplikasi ---------- */
  var deferredInstall = null;
  function isStandalone(){
    try{
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    }catch(err){ return false; }
  }
  function isIOS(){
    var ua = navigator.userAgent || '';
    var ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if(!ios) return false;
    return !/FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua); // browser dalam aplikasi (IG/FB/dll) tidak bisa memasang
  }
  function setPwaState(){
    var el = document.documentElement;
    if(isStandalone()){ el.removeAttribute('data-pwa'); return; }
    if(deferredInstall) el.setAttribute('data-pwa', 'prompt');
    else if(isIOS()) el.setAttribute('data-pwa', 'ios');
    else el.removeAttribute('data-pwa');
  }
  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault(); // prompt bawaan ditahan; dipanggil lewat baris "Install Aplikasi" di menu
    deferredInstall = e;
    setPwaState();
  });
  window.addEventListener('appinstalled', function(){ deferredInstall = null; setPwaState(); });
  try{
    var mq = window.matchMedia('(display-mode: standalone)');
    if(mq.addEventListener) mq.addEventListener('change', setPwaState);
    else if(mq.addListener) mq.addListener(setPwaState);
  }catch(err){}
  setPwaState();

  function registerServiceWorker(){
    if(!('serviceWorker' in navigator)) return;
    var host = location.hostname;
    if(location.protocol !== 'https:' && host !== 'localhost' && host !== '127.0.0.1') return;
    /* MODE HEMAT (window.HZ_SAVER, lihat build.js): service worker dilepas total, tidak ada pendaftaran, tidak ada pemeriksaan sw.js.
       Registrasi lama dilepas dari sisi halaman (langsung, tanpa menunggu pemeriksaan sw.js) dan cache hz-* dihapus. Bila memang ada
       registrasi yang dilepas, tersimpan penanda hz_sw_killed + hz_sw_want: saat mode hemat dimatikan, SW terdaftar lagi otomatis di
       kunjungan berikutnya dan notify.js memulihkan langganan push (lihat maybeRefresh). sw.js versi hemat juga mengirim pesan yang sama. */
    if(window.HZ_SAVER){
      var markKilled = function(){ try{ localStorage.setItem('hz_sw_killed', '1'); localStorage.setItem('hz_sw_want', '1'); }catch(err){} };
      window.hzEnsureSW = function(){ return Promise.resolve(); };
      try{ navigator.serviceWorker.addEventListener('message', function(e){ if(e && e.data && e.data.hzSwKilled) markKilled(); }); }catch(err){}
      var killAll = function(){
        var get = navigator.serviceWorker.getRegistrations ? navigator.serviceWorker.getRegistrations() : Promise.resolve([]);
        get.then(function(regs){
          var had = false;
          regs.forEach(function(r){ if(r && (r.active || r.waiting || r.installing)) had = true; r.unregister().catch(function(){}); });
          if(had) markKilled();
        }).catch(function(){});
        if(window.caches && caches.keys) caches.keys().then(function(ks){ ks.forEach(function(k){ if(k.indexOf('hz-') === 0) caches.delete(k); }); }).catch(function(){});
      };
      if(document.readyState === 'complete') killAll(); else window.addEventListener('load', killAll);
      return;
    }
    /* Service worker TIDAK lagi didaftarkan untuk semua pengunjung di kunjungan pertama. Setiap pendaftaran = request sw.js dan /offline
       ke Vercel, padahal pengunjung yang hanya mampir sebentar tidak memakai manfaatnya (offline, prompt install, notifikasi).
       Pendaftaran dilakukan saat SALAH SATU pemicu terpenuhi:
       1) Tindakan eksplisit: menekan "Aktifkan" di modal notifikasi dan memberi izin (notify.js getToken memanggil window.hzEnsureSW;
          sekadar membuka lonceng TIDAK cukup), atau menekan
          "Install Aplikasi" di iPhone.
       2) Penanda hz_sw_want di localStorage: salah satu pemicu pernah terpenuhi di perangkat ini (berlaku seterusnya).
       3) Aktif di situs >= NEED_ACTIVE detik DAN minimal satu interaksi (klik/ketuk/tekan tombol). "Aktif" = tab terlihat dan ada aktivitas
          (gulir/gerak kursor/sentuh/tombol) dalam IDLE_MS terakhir. Detik aktif dan penanda interaksi dijumlahkan antar-halaman dalam satu tab
          (sessionStorage: hz_sw_a, hz_sw_i).
       4) Favorit >= FAV_MIN atau riwayat script >= HIST_MIN (melihat-lihat sebentar tidak cukup).
       Pengunjung yang SUDAH punya registrasi tidak dilepas dan tidak dibatasi: tetap dirawat seperti sebelumnya (migrasi updateViaCache +
       update paling sering sekali per 24 jam).
       Catatan teknis: Chrome memeriksa sw.js pada SETIAP navigasi ke halaman yang dikontrol SW (balasan 304 pun dihitung request ke Vercel).
       Karena itu SW didaftarkan dengan updateViaCache:'all' dan sw.js diberi Cache-Control max-age pendek di vercel.json, sehingga
       pemeriksaan itu dilayani cache HTTP dan baru ke jaringan setelah max-age habis. */
    var SW_CHK = 'hz_sw_chk', SW_WANT = 'hz_sw_want', SW_DAY = 86400000;
    var NEED_ACTIVE = 60, IDLE_MS = 30000, FAV_MIN = 3, HIST_MIN = 5;
    var A_KEY = 'hz_sw_a', I_KEY = 'hz_sw_i';
    var stamp = function(){ try{ localStorage.setItem(SW_CHK, String(Date.now())); }catch(err){} };
    var reg = function(){ stamp(); return navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'all' }).catch(function(){}); };
    var alive = function(r){ return !!(r && (r.active || r.waiting || r.installing)); };
    var wanted = function(){ try{ return localStorage.getItem(SW_WANT) === '1'; }catch(err){ return false; } };
    var enoughHistory = function(){
      try{ return favLoad().length >= FAV_MIN || load().length >= HIST_MIN; }catch(err){ return false; }
    };
    /* Registrasi sudah ada: pindahkan ke updateViaCache 'all' bila belum, dan update paling sering sekali per 24 jam. */
    function maintain(r){
      if(r.updateViaCache !== 'all') return reg();
      var last = 0;
      try{ last = parseInt(localStorage.getItem(SW_CHK) || '0', 10) || 0; }catch(err){}
      if(Date.now() - last > SW_DAY){ stamp(); r.update().catch(function(){}); }
      return Promise.resolve(r);
    }
    var gated = false;           // true selama menunggu pemicu (belum punya registrasi dan belum "lolos")
    var stopWatch = function(){};
    var ensuring = null;
    /* Pastikan service worker terdaftar (dipakai semua pemicu). Mengembalikan Promise<registrasi | undefined>; bila gagal, boleh dicoba lagi. */
    function ensureSW(){
      if(ensuring) return ensuring;
      try{ localStorage.setItem(SW_WANT, '1'); }catch(err){}
      stopWatch();
      var get = navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration('/') : Promise.resolve(null);
      ensuring = get.then(function(r){ return alive(r) ? maintain(r) : reg(); }, function(){ return reg(); })
        .then(function(r){ if(!r) ensuring = null; return r; });
      return ensuring;
    }
    window.hzEnsureSW = ensureSW;
    swHistoryCheck = function(){ if(gated && enoughHistory()) ensureSW(); };

    /* Pemicu 3: pantau keaktifan sampai syarat terpenuhi. */
    function watchEngagement(){
      gated = true;
      var active = 0, interacted = false, lastPresence = Date.now(), done = false;
      try{
        active = parseInt(sessionStorage.getItem(A_KEY) || '0', 10) || 0;
        interacted = sessionStorage.getItem(I_KEY) === '1';
      }catch(err){}
      function save(){
        try{ sessionStorage.setItem(A_KEY, String(active)); if(interacted) sessionStorage.setItem(I_KEY, '1'); }catch(err){}
      }
      function check(){ if(!done && active >= NEED_ACTIVE && interacted) ensureSW(); }
      function present(){ lastPresence = Date.now(); }
      function interact(){
        var first = !interacted;
        interacted = true; present();
        if(first){ save(); check(); }
      }
      var timer = setInterval(function(){
        if(done) return;
        if(document.visibilityState === 'hidden') return;      // tab tersembunyi tidak dihitung
        if(Date.now() - lastPresence > IDLE_MS) return;        // diam terlalu lama tidak dihitung
        active++;
        if(active % 5 === 0) save();
        check();
      }, 1000);
      var interactEv = ['pointerdown', 'mousedown', 'touchstart', 'keydown'];
      var presentEv = ['scroll', 'wheel', 'mousemove', 'touchmove'];
      interactEv.forEach(function(n){ window.addEventListener(n, interact, true); });
      presentEv.forEach(function(n){ window.addEventListener(n, present, { capture: true, passive: true }); });
      window.addEventListener('pagehide', save);
      document.addEventListener('visibilitychange', save);
      stopWatch = function(){
        done = true; gated = false; clearInterval(timer);
        interactEv.forEach(function(n){ window.removeEventListener(n, interact, true); });
        presentEv.forEach(function(n){ window.removeEventListener(n, present, true); });
        window.removeEventListener('pagehide', save);
        document.removeEventListener('visibilitychange', save);
        stopWatch = function(){};
      };
    }

    var go = function(){
      var decide = function(r){
        if(alive(r)){ maintain(r); return; }                          // sudah punya SW: perilaku lama
        if(wanted() || enoughHistory()){ ensureSW(); return; }         // pemicu 2 dan 4
        watchEngagement();                                            // pemicu 3 (pemicu 1 lewat window.hzEnsureSW)
      };
      if(!navigator.serviceWorker.getRegistration){ decide(null); return; }
      navigator.serviceWorker.getRegistration('/').then(decide, function(){ decide(null); });
    };
    if(document.readyState === 'complete') go(); else window.addEventListener('load', go);
  }
  registerServiceWorker();

  /* ---------- UI ---------- */
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function fmtDate(ts){
    var d = new Date(ts);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + pad(d.getHours()) + '.' + pad(d.getMinutes());
  }
  var SVG_NS = 'http://www.w3.org/2000/svg';
  function chevron(){
    var s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2.4');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'hz-fm-hist-arrow');
    var p = document.createElementNS(SVG_NS, 'polyline');
    p.setAttribute('points', '9 18 15 12 9 6');
    s.appendChild(p);
    return s;
  }

  function heartIcon(){
    var s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2.1');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z');
    s.appendChild(p);
    return s;
  }
  function toast(msg, act, kind){
    if(typeof window.hzShowToast === 'function') window.hzShowToast(msg, act, kind);
  }

  /* Log Update: main.js memanggil window.hzLogSync(list) tiap halaman selesai mengambil posts.json (tanpa request tambahan).
     Bila dipanggil sebelum init() selesai, daftarnya ditahan di logPending lalu diproses saat blok "Log Update" siap. */
  var logSyncFn = null, logPending = null;
  window.hzLogSync = function(list){
    if(!Array.isArray(list)) return;
    if(logSyncFn) logSyncFn(list); else logPending = list;
  };

  function init(){
    record();

    var root = document.getElementById('hz-fm-root');
    if(!root) return;
    var btn = document.getElementById('hz-fm-btn');
    var panel = document.getElementById('hz-fm-panel');
    var openHistBtn = document.getElementById('hz-fm-open-history');
    var overlay = document.getElementById('hz-fm-history');
    var closeBtn = document.getElementById('hz-fm-history-close');
    var listEl = document.getElementById('hz-fm-history-list');
    var foot = document.getElementById('hz-fm-history-foot');
    var clearBtn = document.getElementById('hz-fm-clear-btn');
    var cancelBtn = document.getElementById('hz-fm-cancel-btn');
    var confirmBtn = document.getElementById('hz-fm-confirm-btn');
    if(!btn || !panel || !overlay || !listEl) return;

    var htmlEl = document.documentElement;
    var pruned = false;
    var favOverlay = document.getElementById('hz-fm-fav');
    var favRerender = null, favSync = null, favCloseFn = null; // diisi oleh blok "Favorit" di bawah
    var installBtn = document.getElementById('hz-fm-install');
    var iosOverlay = document.getElementById('hz-fm-ios');
    var iosClose = document.getElementById('hz-fm-ios-close');

    /* --- Mode Gelap ---
       Aktif di halaman bertanda <html data-dark-ready> (disisipkan build.js: injectThemeInit, semua halaman);
       tanpa atribut itu baris switch-nya disembunyikan CSS dan fungsi ini tidak melakukan apa-apa.
       Pilihan disimpan di localStorage key hz_theme ('dark'; terang = key dihapus). Default selalu terang.
       Pemasangan awal data-theme (anti kilatan putih) dilakukan script #hz-theme-init di <head>. */
    var darkBtn = document.getElementById('hz-fm-dark');
    var THEME_KEY = 'hz_theme';
    function themeIsDark(){ return htmlEl.getAttribute('data-theme') === 'dark'; }
    function storedDark(){ try{ return localStorage.getItem(THEME_KEY) === 'dark'; }catch(err){ return false; } }
    function syncThemeColor(dark){
      var m = document.getElementById('hz-theme-color');
      if(dark){
        if(!m){ m = document.createElement('meta'); m.name = 'theme-color'; m.id = 'hz-theme-color'; document.head.appendChild(m); }
        m.setAttribute('content', '#1c1c1f');
      }else if(m && m.parentNode){
        m.parentNode.removeChild(m);
      }
    }
    function applyTheme(dark){
      if(!htmlEl.hasAttribute('data-dark-ready')) return;
      if(dark) htmlEl.setAttribute('data-theme', 'dark'); else htmlEl.removeAttribute('data-theme');
      syncThemeColor(dark);
      if(darkBtn) darkBtn.setAttribute('aria-checked', dark ? 'true' : 'false');
    }
    if(darkBtn){
      darkBtn.setAttribute('aria-checked', themeIsDark() ? 'true' : 'false');
      darkBtn.addEventListener('click', function(){
        var next = !themeIsDark();
        applyTheme(next);
        try{
          if(next) localStorage.setItem(THEME_KEY, 'dark'); else localStorage.removeItem(THEME_KEY);
        }catch(err){}
      });
    }
    /* Tab/halaman lain mengubah tema: ikut menyesuaikan */
    window.addEventListener('storage', function(e){
      if(e.key === THEME_KEY || e.key === null) applyTheme(storedDark());
    });
    window.addEventListener('pageshow', function(e){
      if(e.persisted) applyTheme(storedDark());
    });

    /* --- Panel --- */
    function panelOpen(){ return root.classList.contains('open'); }
    function openPanel(){
      var tt = document.getElementById('hz-toast'); // toast tidak boleh menutupi isi panel
      if(tt) tt.classList.remove('show');
      root.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('aria-label', 'Tutup menu pengaturan');
    }
    function closePanel(){
      root.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'Buka menu pengaturan');
    }
    window.hzFmClosePanel = closePanel; // dipakai notify.js (baris Notifikasi) sebelum membuka modalnya
    btn.addEventListener('click', function(){ panelOpen() ? closePanel() : openPanel(); });
    document.addEventListener('click', function(e){
      if(panelOpen() && !root.contains(e.target)) closePanel();
    });

    /* --- Riwayat: render --- */
    function render(){
      var items = load();
      while(listEl.firstChild) listEl.removeChild(listEl.firstChild);
      if(!items.length){
        var empty = document.createElement('div');
        empty.className = 'hz-fm-empty';
        var t1 = document.createElement('strong');
        t1.textContent = 'Belum ada riwayat';
        var t2 = document.createElement('span');
        t2.textContent = 'Script yang kamu buka akan muncul di sini.';
        empty.appendChild(t1);
        empty.appendChild(t2);
        listEl.appendChild(empty);
        foot.classList.add('is-empty');
        return;
      }
      foot.classList.remove('is-empty');
      items.forEach(function(it){
        var a = document.createElement('a');
        a.className = 'hz-fm-hist-item';
        a.href = it.u;
        var th = document.createElement('span');
        th.className = 'hz-fm-hist-thumb';
        var src = safeThumb(it.i);
        if(src){
          var img = document.createElement('img');
          img.alt = '';
          img.loading = 'lazy';
          img.decoding = 'async';
          img.src = src;
          img.addEventListener('error', function(){ img.style.display = 'none'; });
          th.appendChild(img);
        }
        var body = document.createElement('span');
        body.className = 'hz-fm-hist-body';
        var name = document.createElement('strong');
        name.textContent = it.t;
        var when = document.createElement('span');
        when.textContent = 'Dibuka: ' + fmtDate(it.ts);
        body.appendChild(name);
        body.appendChild(when);
        a.appendChild(th);
        a.appendChild(body);
        a.appendChild(chevron());
        listEl.appendChild(a);
      });
    }

    /* Cocokkan dengan posts.json sekali per halaman: buang entri yang post-nya sudah dihapus,
       dan segarkan judul/thumbnail kalau berubah. Kalau fetch gagal, riwayat dibiarkan apa adanya. */
    function pruneAgainstIndex(){
      if(window.HZ_SAVER && !window.HZ_DC) return; // mode hemat TANPA data jsDelivr: tanpa fetch posts.json (entri yatim dibersihkan lagi nanti)
      if(pruned) return;
      pruned = true;
      (window.hzFetchData ? window.hzFetchData('posts.json') : fetch('/js/posts.json?t=' + Date.now()))
        .then(function(r){ if(!r.ok) throw new Error('posts.json'); return r.json(); })
        .then(function(posts){
          if(!Array.isArray(posts)) return;
          var byUrl = {};
          posts.forEach(function(p){ if(p && p.url) byUrl[normPath(p.url)] = p; });
          function syncList(ld, sv, again){
            var before = ld();
            var after = [];
            before.forEach(function(e){
              var p = byUrl[e.u];
              if(!p) return;
              if(p.title) e.t = String(p.title);
              var th = safeThumb(p.thumb);
              if(th) e.i = th;
              after.push(e);
            });
            if(JSON.stringify(before) !== JSON.stringify(after)){
              sv(after);
              again();
            }
          }
          syncList(load, save, function(){ if(overlay.classList.contains('open')) render(); });
          syncList(favLoad, favSave, function(){
            if(favSync) favSync();
            if(favOverlay && favOverlay.classList.contains('open') && favRerender) favRerender();
          });
        })
        .catch(function(){});
    }

    /* --- Riwayat: buka/tutup modal --- */
    var lastFocus = null;
    function resetConfirm(){ foot.classList.remove('confirming'); }
    function openHistory(){
      closePanel();
      lastFocus = btn; // panel menutup saat modal terbuka, jadi fokus dikembalikan ke tombol gear (yang tetap terlihat)
      resetConfirm();
      render();
      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
      htmlEl.classList.add('hz-fm-lock');
      setTimeout(function(){ closeBtn.focus(); }, 30);
      pruneAgainstIndex();
    }
    function closeHistory(){
      overlay.classList.remove('open');
      overlay.setAttribute('aria-hidden', 'true');
      htmlEl.classList.remove('hz-fm-lock');
      resetConfirm();
      if(lastFocus && lastFocus.focus) lastFocus.focus();
    }
    openHistBtn.addEventListener('click', openHistory);
    closeBtn.addEventListener('click', closeHistory);
    overlay.addEventListener('click', function(e){ if(e.target === overlay) closeHistory(); });

    /* --- Favorit ---
       Tombol hati #hz-fav-btn (banner post) + baris "Favorit Saya" + modal #hz-fm-fav. Semua storage dibungkus try/catch. */
    var openFavBtn = document.getElementById('hz-fm-open-fav');
    var favCount = document.getElementById('hz-fm-fav-count');
    var favList = document.getElementById('hz-fm-fav-list');
    var favFoot = document.getElementById('hz-fm-fav-foot');
    var favTotal = document.getElementById('hz-fm-fav-total');
    var favClose = document.getElementById('hz-fm-fav-close');
    var favClear = document.getElementById('hz-fm-fav-clear');
    var favCancel = document.getElementById('hz-fm-fav-cancel');
    var favConfirm = document.getElementById('hz-fm-fav-confirm');
    var favBtn = document.getElementById('hz-fav-btn');
    var favPage = currentEntry(); // entri post yang sedang dibuka; null = bukan post publik

    function favIndex(u){
      var a = favLoad();
      for(var i = 0; i < a.length; i++){ if(a[i].u === u) return i; }
      return -1;
    }
    function syncFav(){
      var n = favLoad().length;
      if(favCount){ favCount.textContent = String(n); favCount.hidden = (n === 0); }
      if(favTotal) favTotal.textContent = n + ' script tersimpan';
      if(favBtn){
        if(!favPage){ favBtn.hidden = true; }
        else{
          var on = favIndex(favPage.u) !== -1;
          favBtn.hidden = false;
          favBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
          favBtn.setAttribute('aria-label', on ? 'Hapus dari Favorit' : 'Simpan ke Favorit');
        }
      }
    }
    favSync = syncFav;

    if(favOverlay && favList && favFoot && favClose && openFavBtn){
      function renderFav(){
        var items = favLoad();
        while(favList.firstChild) favList.removeChild(favList.firstChild);
        if(!items.length){
          var empty = document.createElement('div');
          empty.className = 'hz-fm-empty';
          var t1 = document.createElement('strong');
          t1.textContent = 'Belum ada favorit';
          var t2 = document.createElement('span');
          t2.textContent = 'Ketuk ikon hati di pojok banner script untuk menyimpannya di browser ini.';
          empty.appendChild(t1);
          empty.appendChild(t2);
          favList.appendChild(empty);
          favFoot.classList.add('is-empty');
          syncFav();
          return;
        }
        favFoot.classList.remove('is-empty');
        items.forEach(function(it){
          var row = document.createElement('div');
          row.className = 'hz-fm-hist-item hz-fm-fav-item';
          var a = document.createElement('a');
          a.className = 'hz-fm-fav-link';
          a.href = it.u;
          var th = document.createElement('span');
          th.className = 'hz-fm-hist-thumb';
          var src = safeThumb(it.i);
          if(src){
            var img = document.createElement('img');
            img.alt = '';
            img.loading = 'lazy';
            img.decoding = 'async';
            img.src = src;
            img.addEventListener('error', function(){ img.style.display = 'none'; });
            th.appendChild(img);
          }
          var body = document.createElement('span');
          body.className = 'hz-fm-hist-body';
          var name = document.createElement('strong');
          name.textContent = it.t;
          var when = document.createElement('span');
          when.textContent = 'Disimpan: ' + fmtDate(it.ts);
          body.appendChild(name);
          body.appendChild(when);
          a.appendChild(th);
          a.appendChild(body);
          var rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'hz-fm-fav-rm';
          rm.setAttribute('aria-label', 'Hapus dari favorit: ' + it.t);
          rm.appendChild(heartIcon());
          rm.addEventListener('click', function(){
            favSave(favLoad().filter(function(e){ return e.u !== it.u; }));
            renderFav();
            var next = favList.querySelector('.hz-fm-fav-rm');
            (next || favClose).focus();
          });
          row.appendChild(a);
          row.appendChild(rm);
          favList.appendChild(row);
        });
        syncFav();
      }
      favRerender = renderFav;
      function openFav(from){
        closePanel();
        lastFocus = from || btn;
        favFoot.classList.remove('confirming');
        renderFav();
        favOverlay.classList.add('open');
        favOverlay.setAttribute('aria-hidden', 'false');
        htmlEl.classList.add('hz-fm-lock');
        setTimeout(function(){ favClose.focus(); }, 30);
        pruneAgainstIndex();
      }
      function closeFav(){
        favOverlay.classList.remove('open');
        favOverlay.setAttribute('aria-hidden', 'true');
        htmlEl.classList.remove('hz-fm-lock');
        favFoot.classList.remove('confirming');
        if(lastFocus && lastFocus.focus && !lastFocus.hidden) lastFocus.focus();
      }
      favCloseFn = closeFav;
      openFavBtn.addEventListener('click', function(){ openFav(btn); });
      favClose.addEventListener('click', closeFav);
      favOverlay.addEventListener('click', function(e){ if(e.target === favOverlay) closeFav(); });
      if(favClear) favClear.addEventListener('click', function(){
        favFoot.classList.add('confirming');
        setTimeout(function(){ if(favCancel) favCancel.focus(); }, 0);
      });
      if(favCancel) favCancel.addEventListener('click', function(){
        favFoot.classList.remove('confirming');
        if(favClear) favClear.focus();
      });
      if(favConfirm) favConfirm.addEventListener('click', function(){
        try{ localStorage.removeItem(FKEY); }catch(err){}
        favFoot.classList.remove('confirming');
        renderFav();
        favClose.focus();
      });
      if(favBtn) favBtn.addEventListener('click', function(){
        if(!favPage) return;
        var arr = favLoad();
        var idx = -1;
        for(var i = 0; i < arr.length; i++){ if(arr[i].u === favPage.u){ idx = i; break; } }
        if(idx !== -1){
          arr.splice(idx, 1);
          if(favSave(arr)) toast('Dihapus dari Favorit', null, 'off'); else toast('Gagal menyimpan favorit');
        }else{
          var entry = currentEntry() || favPage;
          entry.ts = Date.now();
          arr.unshift(entry);
          if(favSave(arr.slice(0, FMAX))) toast('Ditambahkan ke Favorit', { label: 'Lihat', fn: function(){ openFav(favBtn); } }, 'on');
          else toast('Gagal menyimpan favorit');
        }
        syncFav();
      });
    }
    window.addEventListener('storage', function(e){
      if(e.key === FKEY || e.key === null){
        syncFav();
        if(favOverlay && favOverlay.classList.contains('open') && favRerender) favRerender();
      }
    });
    window.addEventListener('pageshow', function(e){ if(e.persisted) syncFav(); });
    syncFav();

    /* --- Install Aplikasi --- */
    function iosOpen(){ return !!(iosOverlay && iosOverlay.classList.contains('open')); }
    function openIos(){
      if(!iosOverlay) return;
      closePanel();
      lastFocus = btn;
      iosOverlay.classList.add('open');
      iosOverlay.setAttribute('aria-hidden', 'false');
      htmlEl.classList.add('hz-fm-lock');
      setTimeout(function(){ if(iosClose) iosClose.focus(); }, 30);
    }
    function closeIos(){
      if(!iosOverlay) return;
      iosOverlay.classList.remove('open');
      iosOverlay.setAttribute('aria-hidden', 'true');
      htmlEl.classList.remove('hz-fm-lock');
      if(lastFocus && lastFocus.focus) lastFocus.focus();
    }
    if(installBtn){
      installBtn.addEventListener('click', function(){
        if(deferredInstall){
          var ev = deferredInstall;
          deferredInstall = null; // event hanya bisa dipakai sekali
          closePanel();
          setPwaState();
          try{ ev.prompt(); }catch(err){}
        }else if(isIOS()){
          if(window.hzEnsureSW) window.hzEnsureSW(); // tindakan eksplisit: pendaftaran service worker (pemicu 1)
          openIos();
        }
      });
    }
    if(iosClose) iosClose.addEventListener('click', closeIos);
    if(iosOverlay) iosOverlay.addEventListener('click', function(e){ if(e.target === iosOverlay) closeIos(); });

    /* --- Hapus riwayat (dengan konfirmasi) --- */
    clearBtn.addEventListener('click', function(){
      foot.classList.add('confirming');
      setTimeout(function(){ cancelBtn.focus(); }, 0);
    });
    cancelBtn.addEventListener('click', function(){
      resetConfirm();
      clearBtn.focus();
    });
    confirmBtn.addEventListener('click', function(){
      try{ localStorage.removeItem(KEY); }catch(err){}
      resetConfirm();
      render();
      closeBtn.focus();
    });

    /* --- Log Update ---
       Baris "Log Update" di menu gear + modal #hz-fm-log dengan 2 tab:
       - Update: script lama yang diperbarui, dari field `upd` di posts.json ({t:<epoch ms>, n:<catatan>}); terbaru dulu, maks LOG_MAX.
       - Baru: LOG_MAX id terbesar di posts.json (id naik terus, jadi tidak bergantung format tanggal teks).
       Data = posts.json yang SAMA dengan halaman lain (window.hzFetchData: URL ber-?v=hash dan cache panjang; jsDelivr di mode hemat).
       Diambil LAZY hanya saat modal dibuka, disimpan di memori selama halaman terbuka (gagal = dicoba lagi di pembukaan berikutnya).
       Tidak ada localStorage dan tidak ada request lain. Semua teks dari data dipasang lewat textContent (bukan innerHTML). */
    var logOverlay = document.getElementById('hz-fm-log');
    var logCloseFn = null;
    var openLogBtn = document.getElementById('hz-fm-open-log');
    if(logOverlay && openLogBtn){
      (function(){
        var LOG_MAX = 10;
        var NOTE_MAX = 120;
        var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        var SUBS = {
          upd: 'Script lama yang baru diperbarui oleh Henz. Ketuk untuk membuka script-nya.',
          'new': '10 script terbaru yang baru dirilis. Ketuk untuk membuka script-nya.'
        };
        var closeB = document.getElementById('hz-fm-log-close');
        var tabs = { upd: document.getElementById('hz-fm-log-tab-upd'), 'new': document.getElementById('hz-fm-log-tab-new') };
        var panes = { upd: document.getElementById('hz-fm-log-pane-upd'), 'new': document.getElementById('hz-fm-log-pane-new') };
        var subEl = document.getElementById('hz-fm-log-sub');
        var footEl = document.getElementById('hz-fm-log-foot');
        if(!closeB || !tabs.upd || !tabs['new'] || !panes.upd || !panes['new'] || !subEl || !footEl) return;

        var logPosts = null;   // isi posts.json (array) setelah berhasil diambil
        var loading = false;
        var tab = 'upd';
        var picked = false;    // true = pengunjung sudah memilih tab sendiri (jangan dipindah otomatis)
        var counts = { upd: 0, 'new': 0 };

        /* Penanda "ada yang baru": localStorage hz_log_seen_v1 = {si,su: id & waktu-pembaruan terbaru yang SUDAH dilihat (modal dibuka);
           ki,ku: yang terbaru diketahui}. Pengunjung baru: posisi awal dicatat diam-diam (tanpa titik). Titik = ki>si atau ku>su.
           Halaman yang tidak memuat posts.json tetap bisa menampilkan titik dari catatan ini. Storage dibungkus try/catch. */
        var SEEN_KEY = 'hz_log_seen_v1';
        var dotEl = document.getElementById('hz-fm-dot');
        var newEl = document.getElementById('hz-fm-log-new');
        function readSeen(){
          try{
            var o = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null');
            if(o && typeof o === 'object' && isFinite(o.si) && isFinite(o.su) && isFinite(o.ki) && isFinite(o.ku)) return o;
          }catch(e){}
          return null;
        }
        function writeSeen(o){ try{ localStorage.setItem(SEEN_KEY, JSON.stringify(o)); return true; }catch(e){ return false; } }
        function setDot(on){ window.hzFmDot('log', on); if(newEl) newEl.hidden = !on; }
        function dotFromRec(){ var r = readSeen(); setDot(!!(r && (r.ki > r.si || r.ku > r.su))); }
        function maxOf(list){
          var mi = 0, mu = 0;
          list.forEach(function(p){
            if(!validPost(p)) return;
            if(p.id > mi) mi = p.id;
            if(p.upd && typeof p.upd.t === 'number' && isFinite(p.upd.t) && p.upd.t > mu) mu = p.upd.t;
          });
          return { i: mi, u: mu };
        }
        function syncDot(list){
          var m = maxOf(list);
          if(!m.i) return; // daftar kosong/rusak: jangan jadikan acuan
          var r = readSeen();
          if(!r){ writeSeen({ si: m.i, su: m.u, ki: m.i, ku: m.u }); setDot(false); return; }
          var ki = Math.max(r.ki, m.i), ku = Math.max(r.ku, m.u);
          if(ki !== r.ki || ku !== r.ku){ r.ki = ki; r.ku = ku; writeSeen(r); }
          setDot(ki > r.si || ku > r.su);
        }
        function markSeen(list){
          var m = maxOf(list), r = readSeen() || { si: 0, su: 0, ki: 0, ku: 0 };
          var i = Math.max(r.ki, m.i), u = Math.max(r.ku, m.u);
          writeSeen({ si: i, su: u, ki: i, ku: u });
          setDot(false);
        }

        function safeHref(u){
          return (typeof u === 'string' && u.charAt(0) === '/' && u.charAt(1) !== '/') ? u : '';
        }
        function dayDiff(ts){
          var a = new Date(), b = new Date(ts);
          var d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
          var d1 = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
          return Math.round((d0 - d1) / 86400000);
        }
        function relTime(ts){
          var d = dayDiff(ts);
          if(d <= 0) return 'Hari ini';
          if(d === 1) return 'Kemarin';
          if(d < 7) return d + ' hari lalu';
          var b = new Date(ts);
          return b.getDate() + ' ' + MONTHS[b.getMonth()] + ' ' + b.getFullYear();
        }
        function clip(t, max){
          t = String(t).replace(/\s+/g, ' ').trim();
          return t.length > max ? t.slice(0, max - 1).replace(/\s+$/, '') + '\u2026' : t;
        }
        function validPost(p){
          return !!(p && typeof p.id === 'number' && p.title && safeHref(p.url));
        }
        function getUpdates(list){
          return list.filter(function(p){
            return validPost(p) && p.upd && typeof p.upd.t === 'number' && isFinite(p.upd.t) && p.upd.t > 0;
          }).sort(function(a, b){ return b.upd.t - a.upd.t; }).slice(0, LOG_MAX);
        }
        function getNew(list){
          return list.filter(validPost).sort(function(a, b){ return b.id - a.id; }).slice(0, LOG_MAX);
        }
        function el(tag, cls, text){
          var n = document.createElement(tag);
          if(cls) n.className = cls;
          if(text) n.textContent = text;
          return n;
        }
        function mkItem(p, kind){
          var a = el('a', 'hz-fm-hist-item');
          a.href = safeHref(p.url);
          var th = el('span', 'hz-fm-hist-thumb');
          var src = safeThumb(p.thumb);
          if(src){
            var img = document.createElement('img');
            img.alt = '';
            img.loading = 'lazy';
            img.decoding = 'async';
            img.src = src;
            img.addEventListener('error', function(){ img.style.display = 'none'; });
            th.appendChild(img);
          }
          var body = el('span', 'hz-fm-hist-body');
          body.appendChild(el('strong', '', String(p.title)));
          var meta = el('span', 'hz-lg-meta');
          if(kind === 'upd'){
            var note = typeof p.upd.n === 'string' ? clip(p.upd.n, NOTE_MAX) : '';
            if(note) body.appendChild(el('span', 'hz-lg-note', note));
            meta.appendChild(el('span', 'hz-lg-chip hz-lg-chip--upd', 'Diperbarui'));
            meta.appendChild(el('span', '', relTime(p.upd.t)));
          } else {
            if(p.cat) body.appendChild(el('span', 'hz-lg-note', 'Kategori ' + String(p.cat)));
            meta.appendChild(el('span', 'hz-lg-chip hz-lg-chip--new', 'Baru'));
            if(p.date) meta.appendChild(el('span', '', String(p.date)));
          }
          body.appendChild(meta);
          a.appendChild(th);
          a.appendChild(body);
          a.appendChild(chevron());
          return a;
        }
        function clear(node){ while(node.firstChild) node.removeChild(node.firstChild); }
        function emptyBlock(node, title, text){
          clear(node);
          var e = el('div', 'hz-fm-empty');
          e.appendChild(el('strong', '', title));
          if(text) e.appendChild(el('span', '', text));
          node.appendChild(e);
        }
        function fillPane(kind, items){
          var node = panes[kind];
          clear(node);
          counts[kind] = items.length;
          if(!items.length){
            if(kind === 'upd') emptyBlock(node, 'Belum ada pembaruan', 'Pembaruan script akan muncul di sini.');
            else emptyBlock(node, 'Belum ada script baru', 'Script yang baru dirilis akan muncul di sini.');
            return;
          }
          items.forEach(function(p){ node.appendChild(mkItem(p, kind)); });
        }
        function syncChrome(){
          subEl.textContent = SUBS[tab];
          var n = counts[tab];
          if(logPosts && n > 0){
            footEl.textContent = tab === 'upd' ? 'Menampilkan ' + n + ' pembaruan terbaru.' : 'Menampilkan ' + n + ' script terbaru.';
            footEl.hidden = false;
          } else {
            footEl.hidden = true;
          }
        }
        function setTab(name, focusTab){
          tab = name === 'new' ? 'new' : 'upd';
          ['upd', 'new'].forEach(function(k){
            var on = k === tab;
            tabs[k].setAttribute('aria-selected', on ? 'true' : 'false');
            tabs[k].tabIndex = on ? 0 : -1;
            panes[k].hidden = !on;
          });
          panes[tab].scrollTop = 0;
          syncChrome();
          if(focusTab) tabs[tab].focus();
        }
        function renderAll(){
          var upd = getUpdates(logPosts), nw = getNew(logPosts);
          fillPane('upd', upd);
          fillPane('new', nw);
          if(!picked && !upd.length && nw.length) tab = 'new'; // belum ada pembaruan: buka langsung tab Baru
          setTab(tab, false);
          if(logOverlay.classList.contains('open')) markSeen(logPosts); // sudah dilihat: titik "Baru" padam
        }
        function fetchPosts(){
          return (window.hzFetchData ? window.hzFetchData('posts.json') : fetch('/js/posts.json?t=' + Date.now()))
            .then(function(r){ if(!r.ok) throw new Error('posts'); return r.json(); })
            .then(function(d){ if(!Array.isArray(d)) throw new Error('format'); return d; });
        }
        function load(){
          if(logPosts){ renderAll(); return; }
          if(loading) return;
          loading = true;
          counts.upd = 0; counts['new'] = 0;
          emptyBlock(panes.upd, 'Memuat\u2026', '');
          emptyBlock(panes['new'], 'Memuat\u2026', '');
          setTab(tab, false);
          fetchPosts().then(function(list){
            logPosts = list;
            loading = false;
            renderAll();
          }, function(){
            loading = false;
            counts.upd = 0; counts['new'] = 0;
            emptyBlock(panes.upd, 'Gagal memuat data', 'Periksa koneksimu lalu buka lagi menu ini.');
            emptyBlock(panes['new'], 'Gagal memuat data', 'Periksa koneksimu lalu buka lagi menu ini.');
            syncChrome();
          });
        }
        function openLog(){
          closePanel();
          lastFocus = btn; // panel menutup saat modal terbuka, jadi fokus dikembalikan ke tombol gear
          picked = false;
          tab = 'upd';
          logOverlay.classList.add('open');
          logOverlay.setAttribute('aria-hidden', 'false');
          htmlEl.classList.add('hz-fm-lock');
          load();
          setTimeout(function(){ closeB.focus(); }, 30);
        }
        function closeLog(){
          logOverlay.classList.remove('open');
          logOverlay.setAttribute('aria-hidden', 'true');
          htmlEl.classList.remove('hz-fm-lock');
          if(lastFocus && lastFocus.focus) lastFocus.focus();
        }
        logCloseFn = closeLog;
        openLogBtn.addEventListener('click', openLog);
        closeB.addEventListener('click', closeLog);
        logOverlay.addEventListener('click', function(e){ if(e.target === logOverlay) closeLog(); });
        ['upd', 'new'].forEach(function(k){
          tabs[k].addEventListener('click', function(){ picked = true; setTab(k, false); });
          tabs[k].addEventListener('keydown', function(e){
            var key = e.key || '';
            if(key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Left' || key === 'Right'){
              e.preventDefault();
              picked = true;
              setTab(k === 'upd' ? 'new' : 'upd', true);
            }
          });
        });

        logSyncFn = function(list){
          syncDot(list);
          if(!logPosts) logPosts = list.slice(); // data modal ikut dari halaman (tanpa mengambil lagi)
        };
        if(logPending){ var lp = logPending; logPending = null; logSyncFn(lp); } else dotFromRec();
        window.addEventListener('storage', function(e){ if(e.key === SEEN_KEY) dotFromRec(); });
        window.addEventListener('pageshow', function(e){ if(e.persisted) dotFromRec(); });
      })();
    }

    /* --- Keyboard: ESC menutup, Tab dikurung di dalam modal --- */
    document.addEventListener('keydown', function(e){
      var key = e.key || '';
      if(key === 'Escape' || key === 'Esc'){
        if(overlay.classList.contains('open')){ closeHistory(); }
        else if(favOverlay && favOverlay.classList.contains('open') && favCloseFn){ favCloseFn(); }
        else if(logOverlay && logOverlay.classList.contains('open') && logCloseFn){ logCloseFn(); }
        else if(iosOpen()){ closeIos(); }
        else if(panelOpen()){ closePanel(); btn.focus(); }
        return;
      }
      var trap = overlay.classList.contains('open') ? overlay : ((favOverlay && favOverlay.classList.contains('open')) ? favOverlay : ((logOverlay && logOverlay.classList.contains('open')) ? logOverlay : (iosOpen() ? iosOverlay : null)));
      if(key === 'Tab' && trap){
        var f = trap.querySelectorAll('a[href], button');
        var vis = [];
        for(var i = 0; i < f.length; i++){
          if(f[i].offsetParent !== null) vis.push(f[i]);
        }
        if(!vis.length) return;
        var first = vis[0], last = vis[vis.length - 1];
        if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
        else if(!trap.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
      }
    });

    /* Halaman dipulihkan dari bfcache (tombol Back): catat ulang supaya waktu "Dibuka" ikut diperbarui */
    window.addEventListener('pageshow', function(e){ if(e.persisted){ record(); setPwaState(); } });
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

;
/* notify.js — Notifikasi script baru (Firebase Cloud Messaging, paket Spark) + popup lonceng 2 tab.
   Markup popup: public/partials/floating-menu.html (blok #hz-nt, disisipkan build.js di semua halaman).
   Pembuka modal: baris "Notifikasi" di menu gear (public/partials/floating-menu.html, #hz-fm-open-nt / [data-hz-nt-open]).
   (Dulu tombol lonceng di header; posisi itu kini dipakai tombol mahkota Order Script Premium, premium-order.js.)
   File ini digabung ke dist/js/app.js oleh build.js (buildAppBundle), jadi tidak ada request JS tambahan.

   ALUR
   - Klik lonceng: sudah aktif -> langsung Tab 2 (Riwayat); belum aktif -> Tab 1 (ajakan + tutorial).
   - "Aktifkan": minta izin browser (harus dari klik pengguna) -> ambil token FCM -> kirim ke /api/push-subscribe
     (server mendaftarkan token ke topic FCM "all"). SDK Firebase dimuat LAZY dari gstatic, hanya saat dibutuhkan.
   - Riwayat (opsi A, daftar global): semua post di /js/posts.json yang id-nya LEBIH BARU dari id terbaru saat
     pengguna mengaktifkan (rec.since). Tidak ada penyimpanan di server dan tidak ada request tambahan.
   - Titik merah di lonceng = ada post dengan id > rec.seen (terakhir dilihat di Tab 2). Dihitung dari data posts.json
     yang SUDAH diambil main.js (hook window.hzNotifySync), jadi tidak menambah request.

   STORAGE (localStorage, key hz_notif_v1, hanya di browser ini):
   {since:<id post terbaru saat aktif>, seen:<id terakhir dilihat>, max:<id terbaru yang pernah diketahui>, chk:<ms refresh token terakhir>}

   Kode sengaja ES5 (var/function, tanpa async/await) seperti file lain, dan TIDAK memakai sintaks import() langsung:
   browser lama akan gagal mem-parse seluruh app.js. Pemuatan modul lewat new Function() di dalam try/catch. */
(function(){
  var FB_VER = '12.13.0';
  var FB_CONFIG = {
    apiKey: 'AIzaSyAOxg3WcVAmsXlhmFmkZ0SNyWdqU9Cnam4',
    authDomain: 'henz-script.firebaseapp.com',
    projectId: 'henz-script',
    storageBucket: 'henz-script.firebasestorage.app',
    messagingSenderId: '381849813819',
    appId: '1:381849813819:web:7d66942569c52b75ce6d1e'
  };
  var VAPID_KEY = 'BDYJy-tFqg0X8TQSWXdiQT14rdu6Yyw9Z_8kyK7e6PbyD8ZJ15OqDhMSHlDrh6L9Grm_0h6HC4oeqBO15qfdo2Q';
  var API = '/api/push-subscribe';
  var KEY = 'hz_notif_v1';
  var MAX_ITEMS = 30;
  var REFRESH_MS = 7 * 24 * 3600 * 1000;

  /* ---------- Storage (dibungkus try/catch: mode privat / storage diblokir tidak boleh merusak halaman) ---------- */
  function readRec(){
    try{
      var r = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(r && typeof r === 'object' && typeof r.since === 'number' && isFinite(r.since)){
        if(typeof r.seen !== 'number') r.seen = r.since;
        if(typeof r.max !== 'number') r.max = r.since;
        return r;
      }
    }catch(err){}
    return null;
  }
  function writeRec(r){
    try{ localStorage.setItem(KEY, JSON.stringify(r)); return true; }
    catch(err){ return false; }
  }
  function clearRec(){
    try{ localStorage.removeItem(KEY); }catch(err){}
  }

  /* ---------- Deteksi lingkungan ---------- */
  var UA = navigator.userAgent || '';
  function isIOS(){
    return /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function isStandalone(){
    try{
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    }catch(err){ return false; }
  }
  function isInApp(){
    return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|; wv\)/i.test(UA);
  }
  function hasPushApi(){
    return ('Notification' in window) && ('serviceWorker' in navigator) && ('PushManager' in window) && window.isSecureContext !== false;
  }

  /* Status: unsupported | ios-install | denied | ready | on */
  /* Notifikasi dijeda bila mode hemat (HZ_SAVER), atau mode Cloudflare (HZ_NOAPI) TANPA HZ_PUSH. Dengan HZ_PUSH=1 (variabel Pages, tahap 3a),
     /api/push-subscribe dilayani Pages Function functions/api/push-subscribe.js, jadi lonceng aktif normal walau HZ_NOAPI tetap 1 (/api/view belum ada). */
  function pushPaused(){ return !!(window.HZ_SAVER || (window.HZ_NOAPI && !window.HZ_PUSH)); }
  function getState(){
    if(pushPaused()) return 'saver'; // mode hemat: service worker dilepas, notifikasi dijeda (data langganan di localStorage tetap utuh); HZ_NOAPI (mode Cloudflare): /api/push-subscribe belum tersedia, notifikasi juga dijeda
    if(isIOS() && !isStandalone()) return 'ios-install';
    if(!hasPushApi()) return 'unsupported';
    var perm = Notification.permission;
    var rec = readRec();
    if(perm === 'denied'){ if(rec) clearRec(); return 'denied'; }
    if(perm === 'granted' && rec) return 'on';
    if(rec) clearRec(); // izin dicabut/direset dari pengaturan browser: anggap belum aktif
    return 'ready';
  }

  /* ---------- Data posts.json ---------- */
  var postsCache = null;
  function maxId(posts){
    var m = 0;
    for(var i = 0; i < posts.length; i++){
      var id = posts[i] && posts[i].id;
      if(typeof id === 'number' && id > m) m = id;
    }
    return m;
  }
  function loadPosts(){
    return (window.hzFetchData ? window.hzFetchData('posts.json') : fetch('/js/posts.json?t=' + Date.now()))
      .then(function(r){ if(!r.ok) throw new Error('posts'); return r.json(); })
      .then(function(d){
        var list = Array.isArray(d) ? d : [];
        postsCache = list;
        syncBadge(list);
        return list;
      });
  }

  /* ---------- Penanda "Baru" di baris Notifikasi (menu gear) + titik di tombol gear ---------- */
  var bells = []; // pembuka modal: [data-hz-nt-open]
  function setBadge(on){
    var n = document.getElementById('hz-fm-nt-new'), row = document.getElementById('hz-fm-open-nt');
    if(n) n.hidden = !on;
    if(row) row.classList.toggle('has-new', !!on); // "Baru" menggantikan label status agar baris tidak melebar
    if(typeof window.hzFmDot === 'function') window.hzFmDot('nt', on);
  }
  /* Label status di baris Notifikasi: Aktif / Mati / Diblokir / Dijeda (tidak tampil untuk status lain). */
  var ST_LABEL = { on: ['Aktif', 'on'], ready: ['Mati', 'off'], denied: ['Diblokir', 'bad'], saver: ['Dijeda', 'off'] };
  function setRowState(st){
    var e = document.getElementById('hz-fm-nt-st');
    if(!e) return;
    var l = ST_LABEL[st];
    e.hidden = !l;
    if(l){ e.textContent = l[0]; e.setAttribute('data-st', l[1]); }
  }
  function badgeFromRec(){
    var rec = readRec();
    setBadge(!!(rec && rec.max > rec.seen && getState() === 'on'));
  }
  function syncBadge(posts){
    var rec = readRec();
    if(!rec){ setBadge(false); return; }
    var m = maxId(posts);
    if(m > rec.max){ rec.max = m; writeRec(rec); }
    setBadge(getState() === 'on' && rec.max > rec.seen);
  }
  /* Dipanggil main.js (hzFetchPosts) setiap halaman selesai mengambil posts.json: tanpa request tambahan */
  window.hzNotifySync = function(posts){
    try{ if(Array.isArray(posts)){ postsCache = posts; syncBadge(posts); } }catch(err){}
  };

  /* ---------- Firebase (LAZY) ---------- */
  var fbP = null;
  function dynImport(url){
    return (new Function('u', 'return import(u)'))(url);
  }
  function withTimeout(p, ms, code){
    return new Promise(function(resolve, reject){
      var t = setTimeout(function(){ reject({ code: code || 'timeout' }); }, ms);
      p.then(function(v){ clearTimeout(t); resolve(v); }, function(e){ clearTimeout(t); reject(e); });
    });
  }
  function loadFirebase(){
    if(fbP) return fbP;
    var base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
    fbP = Promise.all([dynImport(base + 'firebase-app.js'), dynImport(base + 'firebase-messaging.js')]).then(function(m){
      var appMod = m[0], msgMod = m[1];
      return msgMod.isSupported().then(function(ok){
        if(!ok) throw { code: 'unsupported' };
        var app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FB_CONFIG);
        return { mod: msgMod, messaging: msgMod.getMessaging(app) };
      });
    });
    fbP.then(null, function(){ fbP = null; });
    return fbP;
  }
  /* Service worker tidak lagi didaftarkan otomatis di kunjungan pertama (lihat floating-menu.js, registerServiceWorker). Tanpa registrasi,
     navigator.serviceWorker.ready tidak pernah selesai, jadi daftarkan dulu lewat window.hzEnsureSW. Pemicunya HANYA tombol "Aktifkan":
     getToken() baru dipanggil setelah izin notifikasi diberikan, jadi membuka lonceng/modal, atau menolak izin, TIDAK mendaftarkan service worker. */
  function ensureSW(){
    try{ return window.hzEnsureSW ? window.hzEnsureSW() : Promise.resolve(); }
    catch(err){ return Promise.resolve(); }
  }
  function getToken(){
    return Promise.all([
      loadFirebase(),
      withTimeout(ensureSW().then(function(){ return navigator.serviceWorker.ready; }), 10000, 'sw')
    ]).then(function(r){
      return r[0].mod.getToken(r[0].messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: r[1] });
    }).then(function(t){
      if(!t) throw { code: 'notoken' };
      return t;
    });
  }
  function callServer(method, token){
    return fetch(API, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token }),
      credentials: 'omit'
    }).then(function(r){
      if(!r.ok) throw { code: 'server' };
      return r.json().catch(function(){ return {}; });
    });
  }
  function askPermission(){
    return new Promise(function(resolve){
      var done = false;
      function fin(v){ if(!done){ done = true; resolve(v); } }
      try{
        var r = Notification.requestPermission(fin);
        if(r && typeof r.then === 'function') r.then(fin, function(){ fin('default'); });
      }catch(err){ fin('default'); }
    });
  }

  /* Perbarui token secara berkala (token FCM bisa berganti) tanpa mengganggu pengguna */
  function maybeRefresh(){
    /* hz_sw_killed: service worker pernah dilepas oleh mode hemat (floating-menu.js). Langganan push ikut terputus, jadi begitu mode
       normal kembali, token diperbarui SEKARANG (tanpa menunggu REFRESH_MS). Izin sudah diberikan, jadi tidak ada dialog baru. */
    var killed = false;
    try{ killed = localStorage.getItem('hz_sw_killed') === '1'; }catch(err){}
    var rec = readRec();
    var st = getState();
    if(!rec || st !== 'on'){
      if(killed && st !== 'saver'){ try{ localStorage.removeItem('hz_sw_killed'); }catch(err){} }
      return;
    }
    if(!killed && Date.now() - (rec.chk || 0) < REFRESH_MS) return;
    var run = function(){
      getToken().then(function(t){ return callServer('POST', t); }).then(function(){
        var r2 = readRec();
        if(r2){ r2.chk = Date.now(); writeRec(r2); }
        if(killed){ try{ localStorage.removeItem('hz_sw_killed'); }catch(err){} }
      }).then(null, function(){});
    };
    if(window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 8000 });
    else setTimeout(run, 4000);
  }

  /* ---------- UI ---------- */
  function init(){
    bells = Array.prototype.slice.call(document.querySelectorAll('[data-hz-nt-open]'));
    var overlay = document.getElementById('hz-nt');
    if(!overlay || !bells.length) return;

    var htmlEl = document.documentElement;
    var closeBtn = document.getElementById('hz-nt-close');
    var tabs = overlay.querySelectorAll('.hz-nt-tab');
    var paneInfo = document.getElementById('hz-nt-pane-info');
    var paneHist = document.getElementById('hz-nt-pane-hist');
    var enableBtn = document.getElementById('hz-nt-enable');
    var disableBtn = document.getElementById('hz-nt-disable');
    var msgEl = document.getElementById('hz-nt-msg');
    var inappEl = document.getElementById('hz-nt-inapp');
    if(pushPaused() && !document.getElementById('hz-nt-saver')){ // blok status "dijeda" (dibuat lewat JS: HTML dua mode tetap sama)
      var svBlock = document.createElement('div');
      svBlock.className = 'hz-nt-st';
      svBlock.id = 'hz-nt-saver';
      svBlock.setAttribute('data-st', 'saver');
      svBlock.hidden = true;
      var svH = document.createElement('h3');
      svH.className = 'hz-nt-h';
      svH.textContent = 'Notifikasi dijeda sementara';
      var svP = document.createElement('p');
      svP.className = 'hz-nt-p';
      svP.textContent = window.HZ_SAVER ? 'Fitur notifikasi dimatikan sementara untuk menghemat kuota situs. Notifikasi akan aktif kembali otomatis dan pengaturanmu tetap tersimpan.' : 'Fitur notifikasi dijeda sementara karena situs sedang dipindahkan ke server baru. Notifikasi akan aktif kembali otomatis dan pengaturanmu tetap tersimpan.';
      svBlock.appendChild(svH);
      svBlock.appendChild(svP);
      paneInfo.appendChild(svBlock);
    }
    var blocks = overlay.querySelectorAll('.hz-nt-st');
    if(!closeBtn || !paneInfo || !paneHist || !enableBtn || !disableBtn) return;

    var busy = false;
    var lastFocus = null;
    var tab = 'info';

    function setMsg(t){ msgEl.textContent = t || ''; }
    /* Isi asli tombol disimpan sebagai node (bukan teks) lalu dipasang kembali: kalau halaman sedang berbahasa Inggris,
       node itu tetap tercatat oleh mesin terjemahan sehingga bisa dikembalikan ke Indonesia tanpa salah bahasa. */
    function setBusy(on, btn, label){
      busy = on;
      btn.disabled = on;
      if(on){
        if(!btn._hzKids) btn._hzKids = Array.prototype.slice.call(btn.childNodes);
        btn.textContent = label;
      } else if(btn._hzKids){
        while(btn.firstChild) btn.removeChild(btn.firstChild);
        for(var i = 0; i < btn._hzKids.length; i++) btn.appendChild(btn._hzKids[i]);
        btn._hzKids = null;
      }
    }

    /* Tampilkan blok Tab 1 yang sesuai status */
    function applyState(){
      var st = getState();
      overlay.setAttribute('data-state', st);
      for(var i = 0; i < blocks.length; i++){
        var want = (blocks[i].getAttribute('data-st') || '').split(' ');
        blocks[i].hidden = want.indexOf(st) === -1;
      }
      if(inappEl) inappEl.hidden = !(st === 'unsupported' && isInApp());
      badgeFromRec();
      setRowState(st);
      return st;
    }

    /* ----- Riwayat ----- */
    var SVG_NS = 'http://www.w3.org/2000/svg';
    function chevron(){
      var s = document.createElementNS(SVG_NS, 'svg');
      s.setAttribute('viewBox', '0 0 24 24');
      s.setAttribute('fill', 'none');
      s.setAttribute('stroke', 'currentColor');
      s.setAttribute('stroke-width', '2.4');
      s.setAttribute('stroke-linecap', 'round');
      s.setAttribute('stroke-linejoin', 'round');
      s.setAttribute('aria-hidden', 'true');
      s.setAttribute('class', 'hz-fm-hist-arrow');
      var p = document.createElementNS(SVG_NS, 'polyline');
      p.setAttribute('points', '9 18 15 12 9 6');
      s.appendChild(p);
      return s;
    }
    function safeThumb(u){ return (typeof u === 'string' && /^https:\/\//i.test(u)) ? u : ''; }
    function clearList(){ while(paneHist.firstChild) paneHist.removeChild(paneHist.firstChild); }
    function emptyBlock(title, text, btnLabel, onClick){
      var empty = document.createElement('div');
      empty.className = 'hz-fm-empty';
      var t1 = document.createElement('strong');
      t1.textContent = title;
      var t2 = document.createElement('span');
      t2.textContent = text;
      empty.appendChild(t1);
      empty.appendChild(t2);
      if(btnLabel){
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'hz-nt-cta hz-nt-cta--sm';
        b.textContent = btnLabel;
        b.addEventListener('click', onClick);
        empty.appendChild(b);
      }
      paneHist.appendChild(empty);
    }
    function renderItems(posts, since){
      var items = posts.filter(function(p){ return p && typeof p.id === 'number' && p.id > since && p.url && p.title; })
        .sort(function(a, b){ return b.id - a.id; })
        .slice(0, MAX_ITEMS);
      clearList();
      if(!items.length){
        emptyBlock('Belum ada notifikasi', 'Script baru akan muncul di sini begitu dirilis.');
        return;
      }
      items.forEach(function(p){
        var a = document.createElement('a');
        a.className = 'hz-fm-hist-item';
        a.href = p.url;
        var th = document.createElement('span');
        th.className = 'hz-fm-hist-thumb';
        var src = safeThumb(p.thumb);
        if(src){
          var img = document.createElement('img');
          img.alt = '';
          img.loading = 'lazy';
          img.decoding = 'async';
          img.src = src;
          img.addEventListener('error', function(){ img.style.display = 'none'; });
          th.appendChild(img);
        }
        var body = document.createElement('span');
        body.className = 'hz-fm-hist-body';
        var name = document.createElement('strong');
        name.textContent = String(p.title);
        var when = document.createElement('span');
        when.textContent = 'Script baru' + (p.date ? ' \u00b7 ' + p.date : ''); // EN: pola "Script baru · <tanggal>" (ui.en.json)
        body.appendChild(name);
        body.appendChild(when);
        a.appendChild(th);
        a.appendChild(body);
        a.appendChild(chevron());
        paneHist.appendChild(a);
      });
    }
    function renderHistory(){
      var st = getState();
      var rec = readRec();
      clearList();
      if(st === 'saver'){
        emptyBlock('Notifikasi dijeda sementara', 'Riwayat tampil lagi begitu fitur ini aktif kembali.');
        return;
      }
      if(st !== 'on' || !rec){
        emptyBlock('Notifikasi belum aktif', 'Aktifkan notifikasi supaya kabar script baru muncul di sini.', 'Cara mengaktifkan', function(){ showTab('info'); });
        return;
      }
      emptyBlock('Memuat\u2026', '');
      var useCache = postsCache && postsCache.length;
      (useCache ? Promise.resolve(postsCache) : loadPosts()).then(function(posts){
        if(tab !== 'hist' || !overlay.classList.contains('open')) return;
        var cur = readRec();
        if(!cur) return;
        renderItems(posts, cur.since);
        var m = maxId(posts);
        cur.max = Math.max(cur.max, m);
        cur.seen = cur.max; // sudah dilihat
        writeRec(cur);
        setBadge(false);
      }).then(null, function(){
        clearList();
        emptyBlock('Gagal memuat', 'Periksa koneksi internet, lalu coba lagi.', 'Coba lagi', renderHistory);
      });
    }

    /* ----- Tab ----- */
    function showTab(name){
      tab = name === 'hist' ? 'hist' : 'info';
      for(var i = 0; i < tabs.length; i++){
        var on = tabs[i].getAttribute('data-tab') === tab;
        tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
        tabs[i].tabIndex = on ? 0 : -1;
      }
      paneInfo.hidden = tab !== 'info';
      paneHist.hidden = tab !== 'hist';
      if(tab === 'hist') renderHistory();
    }
    for(var ti = 0; ti < tabs.length; ti++){
      (function(t){
        t.addEventListener('click', function(){ showTab(t.getAttribute('data-tab')); });
        t.addEventListener('keydown', function(e){
          var k = e.key || '';
          if(k === 'ArrowRight' || k === 'ArrowLeft'){
            e.preventDefault();
            var next = t.getAttribute('data-tab') === 'info' ? 'hist' : 'info';
            showTab(next);
            for(var j = 0; j < tabs.length; j++){ if(tabs[j].getAttribute('data-tab') === next) tabs[j].focus(); }
          }
        });
      })(tabs[ti]);
    }

    /* ----- Buka / tutup ----- */
    function openModal(from){
      if(typeof window.hzFmClosePanel === 'function') window.hzFmClosePanel(); // baris ada di panel gear: tutup panelnya dulu
      var gear = document.getElementById('hz-fm-btn');
      var root = document.getElementById('hz-fm-root');
      lastFocus = (from && !(root && root.contains(from))) ? from : (gear || null); // baris di panel gear ikut tersembunyi: kembalikan fokus ke tombol gear
      setMsg('');
      var st = applyState();
      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
      htmlEl.classList.add('hz-fm-lock');
      showTab(st === 'on' ? 'hist' : 'info');
      setTimeout(function(){ closeBtn.focus(); }, 30);
    }
    function closeModal(){
      overlay.classList.remove('open');
      overlay.setAttribute('aria-hidden', 'true');
      htmlEl.classList.remove('hz-fm-lock');
      if(lastFocus && lastFocus.focus) lastFocus.focus();
    }
    bells.forEach(function(b){
      b.addEventListener('click', function(){ openModal(b); });
    });
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function(e){ if(e.target === overlay) closeModal(); });

    /* ----- Aktifkan ----- */
    function enable(){
      if(busy || getState() !== 'ready') return;
      setMsg('');
      setBusy(true, enableBtn, 'Memproses\u2026');
      var already = Notification.permission === 'granted';
      (already ? Promise.resolve('granted') : askPermission()).then(function(perm){
        if(perm !== 'granted') throw { code: perm === 'denied' ? 'denied' : 'dismissed' };
        return Promise.all([getToken(), loadPosts()]);
      }).then(function(res){
        return callServer('POST', res[0]).then(function(){ return res[1]; });
      }).then(function(posts){
        var m = maxId(posts);
        writeRec({ since: m, seen: m, max: m, chk: Date.now() });
        setBusy(false, enableBtn);
        applyState();
        showTab('hist');
      }).then(null, function(err){
        setBusy(false, enableBtn);
        var code = err && err.code;
        var st = applyState();
        if(code === 'denied' || st === 'denied') return;
        if(code === 'dismissed') setMsg('Izin belum diberikan. Tekan tombol lagi lalu pilih "Izinkan" saat browser bertanya.');
        else if(code === 'unsupported') setMsg('Browser ini belum mendukung notifikasi.');
        else setMsg('Gagal mengaktifkan notifikasi. Periksa koneksi internet lalu coba lagi.');
      });
    }
    enableBtn.addEventListener('click', enable);

    /* ----- Matikan ----- */
    function disable(){
      if(busy || getState() !== 'on') return;
      setMsg('');
      setBusy(true, disableBtn, 'Memproses\u2026');
      var tok = null;
      getToken().then(function(t){
        tok = t;
        return callServer('DELETE', t);
      }).then(function(){
        return loadFirebase().then(function(fb){ return fb.mod.deleteToken(fb.messaging); });
      }).then(function(){
        clearRec();
        setBusy(false, disableBtn);
        applyState();
        showTab('info');
      }).then(null, function(){
        setBusy(false, disableBtn);
        setMsg('Gagal mematikan notifikasi. Periksa koneksi internet lalu coba lagi.');
      });
    }
    disableBtn.addEventListener('click', disable);

    /* ----- Keyboard: ESC menutup, Tab dikurung di dalam popup ----- */
    document.addEventListener('keydown', function(e){
      if(!overlay.classList.contains('open')) return;
      var key = e.key || '';
      if(key === 'Escape' || key === 'Esc'){ closeModal(); return; }
      if(key === 'Tab'){
        var f = overlay.querySelectorAll('a[href], button');
        var vis = [];
        for(var i = 0; i < f.length; i++){
          if(f[i].offsetParent !== null && !f[i].disabled) vis.push(f[i]);
        }
        if(!vis.length) return;
        var first = vis[0], last = vis[vis.length - 1];
        if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
        else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
        else if(!overlay.contains(document.activeElement)){ e.preventDefault(); first.focus(); }
      }
    });

    /* Kembali dari bfcache / izin diubah di pengaturan browser: segarkan status */
    window.addEventListener('pageshow', function(e){ if(e.persisted){ applyState(); } });
    document.addEventListener('visibilitychange', function(){
      if(!document.hidden && overlay.classList.contains('open')){
        var before = overlay.getAttribute('data-state');
        var now = applyState();
        if(now !== before) showTab(now === 'on' ? 'hist' : 'info');
      }
    });

    applyState();
    maybeRefresh();
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

;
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

;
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

;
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
