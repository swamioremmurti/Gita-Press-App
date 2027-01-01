// Put a play button on every paragraph of अध्यात्मविषयक पत्र that has a recording.
// Recordings and their paragraph numbers: assets/audio/adhyatm_patr/paragraphs.json (not in git).
// Safe to run again: old marks are replaced.
//   node tools/map_patr_audio.js          (writes the book)
//   node tools/map_patr_audio.js --check  (reports only)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BOOK = path.join(ROOT, 'Gita Press Books', 'Gita Press Books', 'अध्यात्मविषयक पत्र.html');
const DIR = 'assets/audio/adhyatm_patr';
// where the published copies are (tools/cdn/upload-r2.mjs --sub audio/adhyatm_patr)
const WEB = 'https://media.swadhyay.app/media/audio/adhyatm_patr';
const check = process.argv.includes('--check');

const units = JSON.parse(fs.readFileSync(path.join(ROOT, DIR, 'paragraphs.json'), 'utf8'));
const html = fs.readFileSync(BOOK, 'utf8').replace(/ data-audio="[^"]*audio\/adhyatm_patr\/[^"]*"/g, '');

// where an attribute goes in each <p>, numbered the way paragraphs.json numbers them
const paras = [];
for (let m, re = /<p\b([^>]*)>[\s\S]*?<\/p>/g; (m = re.exec(html));)
  paras.push({ at: m.index + 2, cls: (m[1].match(/class="([^"]*)"/) || [])[1] || '' });

const inserts = [];
for (const u of units) {
  if (!fs.existsSync(path.join(ROOT, DIR, u.file))) throw new Error('missing recording ' + u.file);
  if (/^Heading/.test(paras[u.p[0]].cls)) continue;       // the heading carries the reader's "play all" button
  // a verse gets its button on its last line, a paragraph cut in two by the page layout on its first part
  const i = /^Shlok|^Tavmev/.test(paras[u.p[0]].cls) ? u.p[u.p.length - 1] : u.p[0];
  inserts.push({ at: paras[i].at, file: `${WEB}/${u.file}` });
}
inserts.sort((a, b) => b.at - a.at);
let out = html;
for (const x of inserts) out = out.slice(0, x.at) + ` data-audio="${x.file}"` + out.slice(x.at);
if (!check) fs.writeFileSync(BOOK, out);
console.log(`${paras.length} paragraphs, ${units.length} recordings, ${inserts.length}`, check ? 'marks, book not changed' : 'marks written');
