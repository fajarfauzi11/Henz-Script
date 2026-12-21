#!/usr/bin/env node
/* translate-en.js — Tahap 2 fitur Bahasa Inggris: mengisi memori terjemahan i18n/tm.en.json secara otomatis.

   Alur:
   1. Menjalankan `node build.js` (tanpa snapshot view) untuk mendapat daftar teks yang tampil di halaman tapi belum punya terjemahan
      (I18N_MISSING_OUT). Teks antarmuka (i18n/ui.en.json), nama (hero/skin/skill/kategori), tanggal, dan kode tidak pernah masuk daftar.
   2. Mengirim teks itu ke mesin penerjemah (Indonesia -> Inggris), sedikit demi sedikit. Nama hero, skin, skill, kategori, dan istilah
      situs dilindungi supaya tidak ikut diterjemahkan. Paragraf (baris baru) dipertahankan.
   3. Menyimpan hasil ke i18n/tm.en.json SETELAH SETIAP KELOMPOK (kalau berhenti di tengah, yang sudah selesai tidak hilang).
      Teks yang sudah ada di memori tidak pernah dikirim ulang, jadi berganti mesin tidak membuang terjemahan lama.

   Mesin (dipilih otomatis dari secret yang tersedia, atau paksa dengan I18N_PROVIDER=deepl|azure):
   - DeepL  : DEEPL_API_KEY (paket Developer gratis: total 1 juta karakter, TIDAK direset; kunci berakhiran ":fx" -> api-free.deepl.com)
   - Azure  : AZURE_TRANSLATOR_KEY (+ AZURE_TRANSLATOR_REGION bila resource-nya regional; paket F0 gratis 2 juta karakter/bulan)

   Pengaturan lewat variabel lingkungan:
   - I18N_MAX_CHARS : batas karakter yang dikirim dalam SATU kali jalan (bawaan 500000). Sisa teks diterjemahkan pada jalan berikutnya.
   - DRY_RUN=1      : hanya menghitung dan menampilkan contoh, tidak menghubungi mesin penerjemah (tidak memakai kuota).
   - I18N_API_BASE  : (khusus uji) ganti alamat server mesin penerjemah.
   - I18N_SOFT_NO_KEY=1 : tanpa kunci, lewati dengan pesan (dipakai workflow saat dipicu push) alih-alih gagal.

   Keluar dengan kode 0 kalau kuota mesin habis (progres tetap tersimpan, pesan jelas di log); kode 1 untuk kunci salah/galat lain. */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const I18N = require('./i18n-core.js');

const ROOT = path.resolve(__dirname, '..');
const TM_PATH = path.join(ROOT, 'i18n', 'tm.en.json');
const MAX_CHARS = Math.max(0, parseInt(process.env.I18N_MAX_CHARS || '500000', 10) || 0);
const DRY = process.env.DRY_RUN === '1' || process.env.DRY_RUN === 'true';
const BATCH_TEXTS = 40;          // DeepL: maks 50 teks per permintaan; Azure: maks 1000
const BATCH_CHARS = 20000;       // jauh di bawah batas ukuran permintaan kedua mesin (DeepL 128 KiB, Azure 50.000 karakter)

/* Istilah tetap yang selalu dilindungi (selain nama dari data situs). */
const FIXED_TERMS = ['Henz MLBB', 'Henz Script', 'Henz-Script', 'Henz Verse', 'Henz', 'MLBB', 'Mobile Legends: Bang Bang', 'Mobile Legends',
  'Moonton', 'Fix SFX', 'Fix Ulti', 'Fix Size', 'Fix Model', 'Vignate', 'KCM', 'ZArchiver', 'Land of Dawn', 'Moniyan Empire', 'Abyss',
  'Saweria', 'Eneba', 'PayPal', 'QRIS', 'sfile', 'Move2Link', 'WhatsApp', 'Telegram', 'Discord', 'YouTube', 'henzscript.com'];

function log(msg) { console.log('[translate-en] ' + msg); }
async function logUsage(provider, when) {
  if (!provider || !provider.usage) return null;
  const u = await provider.usage();
  if (!u) { log('kuota ' + provider.name + ' (' + when + '): tidak bisa dibaca dari ' + provider.host + '/v2/usage'); return null; }
  log('kuota ' + provider.name + ' (' + when + '): ' + u.character_count + ' / ' + u.character_limit + ' karakter terpakai'
    + ' (sisa ' + Math.max(0, u.character_limit - u.character_count) + ')');
  return u;
}
function die(msg) { console.error('[translate-en] GAGAL: ' + msg); process.exit(1); }

/* ---------- 1. daftar teks yang belum diterjemahkan ---------- */
function collectMissing() {
  const out = path.join(require('os').tmpdir(), 'hz-i18n-missing-' + process.pid + '.json');
  log('menjalankan build untuk mengumpulkan teks yang belum diterjemahkan...');
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'build.js')], {
      cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'],
      env: Object.assign({}, process.env, { HZ_SKIP_VIEWS_SNAPSHOT: '1', I18N_MISSING_OUT: out })
    });
  } catch (e) { die('build gagal dijalankan (' + e.message + ')'); }
  const list = JSON.parse(fs.readFileSync(out, 'utf8'));
  fs.unlinkSync(out);
  return list.map((x) => ({ key: x.text, raw: x.raw || x.text }));
}

/* ---------- 2. perlindungan istilah ---------- */
function readJson(p, d) { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } }
function buildProtector() {
  const js = (f, d) => readJson(path.join(ROOT, 'public', 'js', f), d);
  const dir = path.join(ROOT, 'public', 'data', 'posts');
  const postData = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(dir, f), null)) : [];
  const names = I18N.buildSkipSet({ posts: js('posts.json', []), heroes: js('heroes.json', []), categories: js('categories.json', {}), postData });
  const terms = new Set(FIXED_TERMS);
  names.forEach((n) => { if (n.length >= 3 && /[A-Za-z]/.test(n) && n.length <= 60) terms.add(n); });
  const sorted = Array.from(terms).sort((a, b) => b.length - a.length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // batas kata manual (nama bisa mengandung titik/apostrof/&, misal X.Borg, Chang'e, Popol & Kupa)
  const re = new RegExp('(?<![A-Za-z0-9\\u00c0-\\u024f])(' + sorted.map(esc).join('|') + ')(?![A-Za-z0-9\\u00c0-\\u024f])', 'g');
  return { re, count: sorted.length };
}
function escXml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function unescXml(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
}

/* ---------- 3. mesin penerjemah ---------- */
class QuotaError extends Error {}
class FatalError extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeProvider() {
  const want = (process.env.I18N_PROVIDER || '').toLowerCase();
  const deeplKey = process.env.DEEPL_API_KEY || '';
  const azureKey = process.env.AZURE_TRANSLATOR_KEY || '';
  const pick = want || (deeplKey ? 'deepl' : azureKey ? 'azure' : '');
  if (pick === 'deepl') {
    if (!deeplKey) die('I18N_PROVIDER=deepl tetapi DEEPL_API_KEY kosong');
    const base = process.env.I18N_API_BASE || (/:fx$/.test(deeplKey) ? 'https://api-free.deepl.com' : 'https://api.deepl.com');
    return {
      name: 'DeepL', host: base, tagOpen: '<x>', tagClose: '</x>',
      /* Pemakaian kuota langsung dari DeepL (GET /v2/usage, tidak memakai kuota). Gagal -> null, tidak menghentikan proses. */
      async usage() {
        try {
          const r = await fetch(base + '/v2/usage', { headers: { 'Authorization': 'DeepL-Auth-Key ' + deeplKey } });
          if (!r.ok) return null;
          const j = await r.json();
          return (j && typeof j.character_count === 'number') ? j : null;
        } catch (e) { return null; }
      },
      async translate(texts) {
        const r = await fetch(base + '/v2/translate', {
          method: 'POST',
          headers: { 'Authorization': 'DeepL-Auth-Key ' + deeplKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: texts, source_lang: 'ID', target_lang: 'EN-US', tag_handling: 'xml', ignore_tags: ['x'], preserve_formatting: true, split_sentences: 'nonewlines' })
        });
        if (r.status === 456) throw new QuotaError('kuota DeepL habis (456 Quota Exceeded)');
        if (r.status === 403 || r.status === 401) throw new FatalError('kunci DeepL ditolak (' + r.status + '). Periksa secret DEEPL_API_KEY.');
        if (r.status === 429 || r.status >= 500) { const e = new Error('DeepL sibuk (' + r.status + ')'); e.retry = true; throw e; }
        if (!r.ok) throw new FatalError('DeepL menjawab ' + r.status + ': ' + (await r.text()).slice(0, 300));
        const j = await r.json();
        if (!j || !Array.isArray(j.translations) || j.translations.length !== texts.length) throw new FatalError('jawaban DeepL tidak lengkap');
        return j.translations.map((t) => t.text);
      }
    };
  }
  if (pick === 'azure') {
    if (!azureKey) die('I18N_PROVIDER=azure tetapi AZURE_TRANSLATOR_KEY kosong');
    const base = process.env.I18N_API_BASE || 'https://api.cognitive.microsofttranslator.com';
    const region = process.env.AZURE_TRANSLATOR_REGION || '';
    return {
      name: 'Azure Translator', host: base, tagOpen: '<span class="notranslate">', tagClose: '</span>',
      async translate(texts) {
        const headers = { 'Ocp-Apim-Subscription-Key': azureKey, 'Content-Type': 'application/json' };
        if (region) headers['Ocp-Apim-Subscription-Region'] = region;
        const r = await fetch(base + '/translate?api-version=3.0&from=id&to=en&textType=html', {
          method: 'POST', headers, body: JSON.stringify(texts.map((t) => ({ Text: t })))
        });
        const body = await r.text();
        if (r.status === 403 && /quota|exceed/i.test(body)) throw new QuotaError('kuota Azure bulan ini habis (403)');
        if (r.status === 401 || r.status === 403) throw new FatalError('kunci/region Azure ditolak (' + r.status + '): ' + body.slice(0, 200));
        if (r.status === 429 || r.status >= 500) { const e = new Error('Azure sibuk (' + r.status + ')'); e.retry = true; throw e; }
        if (!r.ok) throw new FatalError('Azure menjawab ' + r.status + ': ' + body.slice(0, 300));
        const j = JSON.parse(body);
        if (!Array.isArray(j) || j.length !== texts.length) throw new FatalError('jawaban Azure tidak lengkap');
        return j.map((x) => (x.translations && x.translations[0] && x.translations[0].text) || '');
      }
    };
  }
  return null;
}
async function withRetry(fn) {
  let wait = 2000;
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) {
      if (!e.retry || i >= 4) throw e;
      log(e.message + ' — mencoba lagi dalam ' + (wait / 1000) + ' dtk');
      await sleep(wait); wait *= 2;
    }
  }
}

/* ---------- 4. memori terjemahan ---------- */
function loadTmRaw() {
  const j = readJson(TM_PATH, null);
  if (j === null && fs.existsSync(TM_PATH)) die('i18n/tm.en.json bukan JSON yang valid — perbaiki dulu sebelum menjalankan penerjemah');
  return (j && j.entries) || {};
}
function saveTm(entries) {
  const sorted = {};
  Object.keys(entries).sort().forEach((k) => { sorted[k] = entries[k]; });
  const tmp = TM_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, entries: sorted }, null, 1) + '\n', 'utf8');
  fs.renameSync(tmp, TM_PATH);
}

/* ---------- utama ---------- */
(async function main() {
  const provider = makeProvider();
  if (!provider && !DRY && process.env.I18N_SOFT_NO_KEY === '1') {
    log('dilewati: belum ada secret DEEPL_API_KEY / AZURE_TRANSLATOR_KEY (isi salah satunya untuk mulai menerjemahkan otomatis).');
    console.log('::notice title=Terjemahan otomatis dilewati::Belum ada secret DEEPL_API_KEY atau AZURE_TRANSLATOR_KEY.');
    return;
  }
  if (!provider && !DRY) die('tidak ada kunci mesin penerjemah. Isi secret DEEPL_API_KEY (atau AZURE_TRANSLATOR_KEY), atau jalankan dengan DRY_RUN=1.');
  const missing = collectMissing();
  const entries = loadTmRaw();
  const known = new Set(Object.keys(entries).map(I18N.norm));
  const todo = missing.filter((t) => !known.has(t.key));
  const total = todo.reduce((a, t) => a + t.key.length, 0);
  log('teks belum diterjemahkan: ' + todo.length + ' (' + total + ' karakter); memori terjemahan saat ini: ' + Object.keys(entries).length + ' teks');
  if (!todo.length) { log('semua teks sudah punya terjemahan. Selesai.'); return; }

  /* Potong menjadi baris (paragraf dipertahankan), baris kosong tidak dikirim. Batasi total karakter per jalan. */
  const prot = buildProtector();
  const jobs = [];
  let budget = MAX_CHARS, skipped = 0;
  for (const t of todo) {
    if (t.key.length > budget) { skipped++; continue; }
    budget -= t.key.length;
    jobs.push(t);
  }
  const sendChars = jobs.reduce((a, t) => a + t.key.length, 0);
  if (provider) log('server: ' + provider.host);
  await logUsage(provider, 'sebelum');
  log('mesin: ' + (provider ? provider.name : '(tidak ada — DRY_RUN)') + '; istilah dilindungi: ' + prot.count + '; dikirim kali ini: ' + jobs.length
    + ' teks (' + sendChars + ' karakter, batas ' + MAX_CHARS + ')' + (skipped ? '; ditunda ke jalan berikutnya: ' + skipped + ' teks' : ''));
  if (DRY) {
    jobs.slice(0, 5).forEach((t) => log('  contoh: ' + t.key.slice(0, 120)));
    log('DRY_RUN: tidak ada yang dikirim, kuota tidak terpakai.');
    return;
  }

  const wrap = (line) => escXml(line).replace(prot.re, (m) => provider.tagOpen + m + provider.tagClose);
  const tagRe = new RegExp(provider.tagOpen.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([\\s\\S]*?)' + provider.tagClose.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  // buang penanda perlindungan (juga varian yang atributnya diubah mesin), lalu urai entitas
  const unwrap = (s) => unescXml(String(s).replace(tagRe, '$1').replace(/<span\b[^>]*notranslate[^>]*>([\s\S]*?)<\/span>/gi, '$1').replace(/<\/?x>/g, ''));

  // susun unit kirim: setiap teks -> barisnya
  const units = []; // {job, lineIdx, text}
  const plan = jobs.map((job) => {
    const src = job.key;
    const lines = job.raw.split('\n');
    const slots = lines.map((l, i) => {
      const lead = /^\s*/.exec(l)[0], trail = /\s*$/.exec(l)[0], core = l.trim();
      if (!core || !/[A-Za-z\u00c0-\u024f]/.test(core)) return { fixed: l };
      units.push({ src, i, core, wrapped: wrap(core) });
      return { lead, trail, out: null };
    });
    return { src, slots };
  });
  const byKey = new Map(plan.map((p) => [p.src, p]));

  let done = 0, usedChars = 0, added = 0;
  const finishJobs = new Set();
  const flush = () => {
    for (const src of finishJobs) {
      const p = byKey.get(src);
      if (p.slots.some((s) => s.fixed === undefined && s.out == null)) continue;
      const en = p.slots.map((s) => (s.fixed !== undefined ? s.fixed : s.lead + s.out + s.trail)).join('\n');
      if (en.trim()) { entries[src] = en; added++; }
      finishJobs.delete(src);
    }
    saveTm(entries);
  };
  try {
    for (let i = 0; i < units.length;) {
      const batch = []; let chars = 0;
      while (i < units.length && batch.length < BATCH_TEXTS && (chars + units[i].wrapped.length <= BATCH_CHARS || !batch.length)) {
        chars += units[i].wrapped.length; batch.push(units[i]); i++;
      }
      const res = await withRetry(() => provider.translate(batch.map((u) => u.wrapped)));
      res.forEach((t, k) => {
        const u = batch[k];
        const out = unwrap(t).trim();
        byKey.get(u.src).slots[u.i].out = out || u.core; // jawaban kosong -> pakai teks asli (tidak pernah kosong)
        finishJobs.add(u.src);
      });
      done += batch.length; usedChars += batch.reduce((a, u) => a + u.core.length, 0);
      flush();
      if (done % 200 < batch.length || i >= units.length) log('progres: ' + done + '/' + units.length + ' baris, ±' + usedChars + ' karakter terkirim');
    }
  } catch (e) {
    flush();
    if (e instanceof QuotaError) {
      log('BERHENTI: ' + e.message + '. Progres tersimpan (' + added + ' teks baru). Sisa teks akan diterjemahkan saat kuota tersedia'
        + ' atau setelah pindah mesin (isi secret AZURE_TRANSLATOR_KEY).');
      console.log('::warning title=Kuota penerjemah habis::' + e.message + ' — ' + added + ' teks baru tersimpan.');
      await logUsage(provider, 'sesudah');
      return;
    }
    die(e.message + ' (progres tersimpan: ' + added + ' teks baru)');
  }
  log('selesai: ' + added + ' teks baru ditambahkan ke i18n/tm.en.json (±' + usedChars + ' karakter terkirim ke ' + provider.name + ').');
  await logUsage(provider, 'sesudah');
})().catch((e) => die(e && e.stack || String(e)));
