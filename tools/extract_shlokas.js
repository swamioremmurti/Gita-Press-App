// Shlokas and uvach lines of a book, for TTS and for tools/map_book_audio.js.
//   node tools/extract_shlokas.js "<book>.html" <key>   ->  <key>_shlokas.json, <key>_uvach.json
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const [book, key] = process.argv.slice(2);
const html = fs.readFileSync(path.join(ROOT, 'Gita Press Books', 'Gita Press Books', book), 'utf8');
const text = h => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const END = /॥\s*[०-९\d]*\s*॥?\s*[*†]*$/;          // a verse's last line
const pre = key[0];
const shlokas = [], uvach = [], loose = [];
let cur = null, chapter = '', title = '';
const flush = why => {
  if (!cur) return;
  if (!cur.lines.some(l => /[।॥]/.test(l))) { cur = null; return; }   // a title set in verse style
  cur.id = pre + String(shlokas.length + 1).padStart(4, '0');
  if (why) loose.push(cur.id);
  shlokas.push(cur); cur = null;
};
for (let m, re = /<p\b([^>]*)>([\s\S]*?)<\/p>/g; (m = re.exec(html));) {
  const cls = (m[1].match(/class="([^"]*)"/) || [])[1] || '';
  const t = text(m[2]);
  if (!t) continue;
  if (/^(SHLOK|Shlok|Shlok-part-\d)( |$)/.test(cls)) {
    if (!cur) cur = { chapter, title, pos: m.index, lines: [] };
    cur.lines.push(t);
    // one paragraph may hold several lines, broken by <br>: kept apart for the recording (the mapper matches the paragraph)
    if (/<br/i.test(m[2])) (cur.br = cur.br || []).push(...m[2].split(/<br\s*\/?>/i).map(text).filter(Boolean));
    if (END.test(t)) flush();
    else if (cur.lines.length >= 10) flush('long');
    continue;
  }
  if (!/^(Page-Break|Footnotes)/.test(cls)) flush('cut');
  if (/^Heading/.test(cls)) { chapter = (m[1].match(/id="([^"]*)"/) || [])[1] || chapter; title = t; }
  else if (/^(uwach|uvach|uvaacha)/i.test(cls) && /(उवाच|रुवाच|त्युवाच|ऊचुः|ऊचतुः|वाच)\s*[।॥]?$/.test(t) && !uvach.some(u => u.text === t))
    uvach.push({ id: pre + 'u' + String(uvach.length + 1).padStart(2, '0'), text: t });
}
flush('end');
fs.writeFileSync(path.join(ROOT, key + '_shlokas.json'), JSON.stringify(shlokas, null, 1));
fs.writeFileSync(path.join(ROOT, key + '_uvach.json'), JSON.stringify(uvach, null, 1));
console.log(shlokas.length, 'shlokas,', uvach.length, 'uvach,', shlokas.reduce((n, s) => n + s.lines.length, 0), 'lines');
console.log('unterminated:', loose.length, loose.slice(0, 30).join(' '));
