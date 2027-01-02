// Put a play button on every shloka, uvach line and name group of a book that has a recording.
// Lists: <key>_shlokas.json, <key>_uvach.json (tools/extract_shlokas.js), <key>_names_shlokas.json (tools/extract_names.js).
// Recordings: assets/audio/<key>/<id>.mp3 or .wav. Safe to run again: old marks are replaced.
//   node tools/map_book_audio.js "<book>.html" <key> [--check] [--web]
// --web: link the published copies (tools/cdn/upload-r2.mjs --sub audio/<key>) instead of the local files.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const [book, key] = process.argv.slice(2);
const check = process.argv.includes('--check');
const BOOK = path.join(ROOT, 'Gita Press Books', 'Gita Press Books', book);
const DIR = `assets/audio/${key}`;
const WEB = `https://media.swadhyay.app/media/audio/${key}`;
const list = f => fs.existsSync(path.join(ROOT, f)) ? JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) : [];
const text = h => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const fileOf = id => ['mp3', 'wav'].map(e => `${DIR}/${id}.${e}`).find(f => fs.existsSync(path.join(ROOT, f)));
const html = fs.readFileSync(BOOK, 'utf8').replace(new RegExp(` data-audio="[^"]*audio/${key}/[^"]*"`, 'g'), '');

const paras = [];
for (let m, re = /<p\b([^>]*)>([\s\S]*?)<\/p>/g; (m = re.exec(html));) {
  const t = text(m[2]);
  if (t) paras.push({ t, cls: (m[1].match(/class="([^"]*)"/) || [])[1] || '', at: m.index + 2 });
}
const inserts = [];
// verses and name groups: find each one's run of lines, in book order
function place(items, isLine, markLast, onlyText) {
  const lines = paras.filter(p => isLine.test(p.cls) && (!onlyText || onlyText.test(p.t)));
  let next = 0, found = 0, done = 0;
  for (const s of items) {
    let i = next;
    while (i < lines.length && !s.lines.every((l, k) => lines[i + k] && lines[i + k].t === l)) i++;
    if (i === lines.length) continue;
    found++; next = i + s.lines.length;
    const file = fileOf(s.id);
    if (file) { inserts.push({ at: lines[markLast ? next - 1 : i].at, file }); done++; }
  }
  return `${done} with audio (${found} of ${items.length} found)`;
}
console.log('shlokas:', place(list(`${key}_shlokas.json`), /^(SHLOK|Shlok|Shlok-part-\d)( |$)/, true));
console.log('name groups:', place(list(`${key}_names_shlokas.json`), /^Text-/, false, /^[०-९\d]+[.)]?\s*ॐ.*नमः\s*।?\s*[*†]*$/));   // button on the first name

const uvId = new Map(list(`${key}_uvach.json`).map(u => [u.text, u.id]));
let uv = 0;
for (const p of paras) {
  const file = /^(uwach|uvach|uvaacha)( |$)/i.test(p.cls) && uvId.has(p.t) && fileOf(uvId.get(p.t));
  if (file) { inserts.push({ at: p.at, file }); uv++; }
}
console.log('uvach lines with audio:', uv);

inserts.sort((a, b) => b.at - a.at);
let out = html;
const web = process.argv.includes('--web');
for (const x of inserts) if (web) x.file = `${WEB}/${path.basename(x.file)}`;
for (const x of inserts) out = out.slice(0, x.at) + ` data-audio="${x.file}"` + out.slice(x.at);
if (!check) fs.writeFileSync(BOOK, out);
console.log(inserts.length, check ? 'marks, book not changed' : 'marks written');
