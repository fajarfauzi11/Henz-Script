/* Sinkronkan popup Download Premium ke tool post editor.
   Sumber tunggal: public/partials/premium-popup.html. Tool (tool/post-editor-tool.html) menyimpan salinannya di
   variabel HZ_PREM_POPUP untuk live-preview. Setelah mengubah partial, jalankan:  node sync-premium-popup.js
   (build.js juga memberi peringatan saat salinan di tool sudah usang). */
const fs = require('fs');
const path = require('path');
const partialPath = path.join(__dirname, 'public', 'partials', 'premium-popup.html');
const toolPath = path.join(__dirname, 'tool', 'post-editor-tool.html');
const partial = fs.readFileSync(partialPath, 'utf8');
let tool = fs.readFileSync(toolPath, 'utf8');
const nl = tool.indexOf('\r\n') !== -1 ? '\r\n' : '\n';
const literal = JSON.stringify(partial).replace(/</g, '\\u003C'); // tanpa "<" mentah: aman di dalam <script> tool
const re = /(\/\* HZ_PREM_POPUP_BEGIN[^\r\n]*\*\/\r?\n)var HZ_PREM_POPUP = [^\r\n]*\r?\n(\/\* HZ_PREM_POPUP_END \*\/)/;
if (!re.test(tool)) { console.error('Penanda HZ_PREM_POPUP_BEGIN/END tidak ditemukan di tool.'); process.exit(1); }
tool = tool.replace(re, (m, a, b) => a + 'var HZ_PREM_POPUP = ' + literal + ';' + nl + b);
fs.writeFileSync(toolPath, tool);
console.log('Tool disinkronkan dengan premium-popup.html (' + partial.length + ' karakter).');
