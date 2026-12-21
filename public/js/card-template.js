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
