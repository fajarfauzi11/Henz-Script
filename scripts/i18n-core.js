/* i18n-core.js — dipakai build.js (dan skrip penerjemah tahap 2) untuk fitur terjemahan Bahasa Inggris (metode "tukar teks di halaman").

   Cara kerja singkat:
   - Setiap halaman jadi (HTML di dist) dipecah menjadi potongan teks (teks di antara tag + atribut placeholder/title/aria-label/alt),
     dinormalkan (spasi beruntun -> satu spasi, dipangkas), PERSIS sama dengan normalisasi di browser (public/js/i18n.js, fungsi norm).
   - Terjemahan dicari berdasarkan teks sumber hasil normalisasi:
       i18n/ui.en.json  -> kamus antarmuka buatan tangan (prioritas pertama) + pola untuk teks berangka/bernama dari JavaScript
       i18n/tm.en.json  -> memori terjemahan mesin (lore, deskripsi skill, tooltip, halaman panjang), diisi skrip penerjemah
   - Teks yang hanya berupa nama (judul post, hero, kategori, nama skill, dll.) atau tidak berhuruf tidak pernah dikirim ke penerjemah.

   Modul ini TIDAK punya dependensi npm. */
'use strict';

/* Normalisasi teks: sama persis dengan browser. \s di JavaScript sudah mencakup NBSP (\u00a0). */
function norm(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '\u00a9', reg: '\u00ae', hellip: '\u2026',
  ndash: '\u2013', mdash: '\u2014', laquo: '\u00ab', raquo: '\u00bb', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c',
  middot: '\u00b7', bull: '\u2022', times: '\u00d7', trade: '\u2122', larr: '\u2190', rarr: '\u2192', uarr: '\u2191', darr: '\u2193' };
function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, e) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(cp); } catch (err) { return m; }
    }
    const v = NAMED[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

/* Elemen yang isinya bukan teks tampilan (dibuang utuh beserta isinya). Sama dengan daftar lewati di browser. */
const DROP_RE = /<(script|style|template|svg|noscript|textarea|code|pre)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const ATTR_RE = /\s(placeholder|title|aria-label|alt)\s*=\s*("([^"]*)"|'([^']*)')/gi;

/* Semua potongan teks yang mungkin ditampilkan halaman ini: Map(teks hasil norm -> teks asli). Teks asli = entitas sudah diurai,
   baris baru dipertahankan (paragraf lore/deskripsi ditampilkan dengan white-space:pre-line), spasi di ujung tiap baris dipangkas.
   Kunci pencocokan selalu versi norm; teks asli dipakai penerjemah supaya terjemahannya tetap berparagraf. */
function rawClean(t) {
  return String(t).replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function extractPageTexts(html) {
  const out = new Map();
  const src = String(html).replace(/<!--[\s\S]*?-->/g, ' ').replace(DROP_RE, ' ');
  const re = /<[^>]*>/g;
  let last = 0; let m;
  const pushText = (t) => { const d = decodeEntities(t); const n = norm(d); if (n && !out.has(n)) out.set(n, rawClean(d)); };
  while ((m = re.exec(src))) {
    if (m.index > last) pushText(src.slice(last, m.index));
    last = re.lastIndex;
    const tag = m[0];
    if (tag[1] === '/' || tag[1] === '!') continue;
    let a; ATTR_RE.lastIndex = 0;
    while ((a = ATTR_RE.exec(tag))) pushText(a[3] !== undefined ? a[3] : a[4]);
  }
  if (last < src.length) pushText(src.slice(last));
  return out;
}

/* Layak diterjemahkan: berisi huruf, minimal 2 karakter, bukan URL/surel/kode/nama. */
function isTranslatable(s, skip) {
  if (!s || s.length < 2) return false;
  if (!/[A-Za-z\u00c0-\u024f]/.test(s)) return false;
  if (/^(https?:|www\.|\/|#)/i.test(s) || /^[\w.+-]+@[\w-]+\.[\w.]+$/.test(s)) return false;
  if (skip && skip.has(s)) return false;
  if (/^Hero\d+$/.test(s)) return false;                                   // teks alt ikon download (kode aset game)
  if (/^(Update )?\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}$/.test(s)) return false; // tanggal berbulan Inggris
  if (/^(FIGHTER|ASSASSIN|MAGE|MARKSMAN|TANK|SUPPORT)(\/(FIGHTER|ASSASSIN|MAGE|MARKSMAN|TANK|SUPPORT))*$/.test(s)) return false; // role hero
  return true;
}

/* Kumpulan teks "nama" yang tidak perlu diterjemahkan (dikumpulkan dari data situs). */
function buildSkipSet(ctx) {
  const skip = new Set();
  const add = (v) => { const n = norm(v); if (n) skip.add(n); };
  (ctx.posts || []).forEach((p) => { if (!p) return; add(p.title); add(p.hero); add(p.cat); });
  (ctx.heroes || []).forEach((h) => { if (!h) return; if (typeof h === 'string') add(h); else { add(h.name); add(h.role); } });
  const cats = ctx.categories || {};
  (Array.isArray(cats) ? cats : Object.keys(cats)).forEach((c) => { if (!c) return; if (typeof c === 'string') add(c); else add(c.name); });
  add('Henz MLBB'); add('Henz Script'); add('Henz-Script'); add('MLBB'); add('Mobile Legends'); add('Mobile Legends: Bang Bang');
  (ctx.postData || []).forEach((d) => {
    if (!d) return;
    add(d.namehero); add(d.herolink); add(d.kategoriskin); add(d.authorname); add(d.keywords);
    const ab = [d.abilitiesPasif].concat(d.abilitiesList || []);
    ab.forEach((a) => { if (!a) return; for (let i = 1; i <= 7; i++) { const sfx = i === 1 ? '' : String(i); add(a['name' + sfx]); add(a['kategori' + sfx]); } add(a.label); });
    const tn = d.dualTabNames || {}; Object.keys(tn).forEach((k) => add(tn[k]));
    const dl = d.download || {};
    ['rowsTab1', 'rowsTab2'].forEach((k) => (dl[k] || []).forEach((r) => { if (r) add(r.name); }));
  });
  return skip;
}

/* Kamus antarmuka -> objek siap pakai {strings, patterns} dengan kunci sudah dinormalkan. */
function loadUi(json) {
  const strings = {};
  const src = (json && json.strings) || {};
  Object.keys(src).forEach((k) => { const n = norm(k); if (n && typeof src[k] === 'string' && src[k].trim()) strings[n] = src[k]; });
  const patterns = [];
  ((json && json.patterns) || []).forEach((p) => {
    if (!Array.isArray(p) || p.length !== 2) throw new Error('i18n/ui.en.json: pola harus [regex, pengganti]: ' + JSON.stringify(p));
    new RegExp(p[0]); // lempar galat kalau regex tidak valid -> build gagal dengan pesan jelas
    patterns.push([p[0], p[1]]);
  });
  return { strings, patterns };
}

function matchesPattern(s, patterns) {
  for (let i = 0; i < patterns.length; i++) if (new RegExp(patterns[i][0]).test(s)) return true;
  return false;
}

function loadTm(json) {
  const out = {};
  const src = (json && json.entries) || {};
  Object.keys(src).forEach((k) => { const n = norm(k); const v = src[k]; if (n && typeof v === 'string' && v.trim()) out[n] = v; });
  return out;
}

module.exports = { norm, decodeEntities, extractPageTexts, isTranslatable, buildSkipSet, loadUi, loadTm, matchesPattern };
