// Put a play button on every shloka of गणेशस्तोत्ररत्नाकर that has a recording.
// Recordings: assets/audio/ganesha/<id>.mp3 (or .wav); ids and line counts: ganesha_shlokas.json.
// Adds data-audio="..." to the LAST line of each shloka. Safe to run again: old marks are replaced.
//   node tools/map_ganesha_audio.js          (writes the book)
//   node tools/map_ganesha_audio.js --check  (reports only)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BOOK = path.join(ROOT, 'Gita Press Books', 'Gita Press Books', 'गणेशस्तोत्ररत्नाकर.html');
const DIR = 'assets/audio/ganesha';          // the local recordings (not in git)
// where the published copies are (tools/cdn/upload-r2.mjs --sub audio/ganesha): the book links there
const WEB = 'https://media.swadhyay.app/media/audio/ganesha';
const check = process.argv.includes('--check');

const shlokas = JSON.parse(fs.readFileSync(path.join(ROOT, 'ganesha_shlokas.json'), 'utf8'));
const html = fs.readFileSync(BOOK, 'utf8').replace(/ data-audio="[^"]*audio\/ganesha\/[^"]*"/g, '');
const text = h => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// every verse line of the book, in order, with the place where an attribute can be inserted
const lines = [];
const re = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
for (let m; (m = re.exec(html));) {
  const cls = (m[1].match(/class="([^"]*)"/) || [])[1] || '';
  const t = text(m[2]);
  if (/^(SHLOK|Shlok|Shlok-part-\d)$/.test(cls) && t) lines.push({ t, at: m.index + 2 }); // right after "<p"
}

let next = 0;
const inserts = [], wrong = [];
for (const s of shlokas) {
  let i = next;
  while (i < lines.length && !s.lines.every((l, k) => lines[i + k] && lines[i + k].t === l)) i++;
  if (i === lines.length) { wrong.push(s.id); continue; }
  next = i + s.lines.length;
  const file = ['mp3', 'wav'].map(e => `${DIR}/${s.id}.${e}`).find(f => fs.existsSync(path.join(ROOT, f)));
  if (file) inserts.push({ id: s.id, at: lines[next - 1].at, file });
}

// every uvach line: one recording per speaker, ids in ganesha_uvach.json
const uvFile = path.join(ROOT, 'ganesha_uvach.json');
const uvach = fs.existsSync(uvFile) ? JSON.parse(fs.readFileSync(uvFile, 'utf8')) : [];
const uvId = new Map(uvach.map(u => [u.text, u.id]));
let uvTotal = 0, uvMarked = 0;
for (let m, ur = /<p\b([^>]*)>([\s\S]*?)<\/p>/g; (m = ur.exec(html));) {
  if (!/class="Uwach"/.test(m[1]) || !text(m[2])) continue;
  uvTotal++;
  const id = uvId.get(text(m[2]));
  const file = id && ['mp3', 'wav'].map(e => `${DIR}/${id}.${e}`).find(f => fs.existsSync(path.join(ROOT, f)));
  if (file) { inserts.push({ id, at: m.index + 2, file }); uvMarked++; }
}
inserts.sort((a, b) => a.at - b.at);

let out = html;
for (const x of inserts.slice().reverse()) out = out.slice(0, x.at) + ` data-audio="${WEB}/${path.basename(x.file)}"` + out.slice(x.at);
console.log(`${shlokas.length} shlokas, ${shlokas.length - wrong.length} found in the book, ${inserts.length - uvMarked} with audio; ${uvMarked} of ${uvTotal} uvach lines with audio`);
if (wrong.length) console.log('not found:', wrong.join(' '));
if (inserts.length <= 10) inserts.forEach(x => console.log(' ', x.id, '->', x.file));
if (!check) fs.writeFileSync(BOOK, out);
console.log(check ? 'check only, book not changed' : 'book written');
