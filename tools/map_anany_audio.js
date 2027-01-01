// Put a play button on every paragraph of अनन्य भक्तिसे भगवत्प्राप्ति that has a recording.
// Recordings and their paragraph numbers: assets/audio/anany_bhakti/paragraphs.json (not in git).
// The marks point at the local recordings. Upload them and use --web before publishing, or the live buttons will be silent.
// Safe to run again: old marks are replaced.
//   node tools/map_anany_audio.js          (writes the book)
//   node tools/map_anany_audio.js --check  (reports only)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BOOK = path.join(ROOT, 'Gita Press Books', 'Gita Press Books', 'अनन्य भक्तिसे भगवत्प्राप्ति.html');
const DIR = 'assets/audio/anany_bhakti';
// --web: where the published copies will be (tools/cdn/upload-r2.mjs --sub audio/anany_bhakti)
const WEB = process.argv.includes('--web') ? 'https://media.swadhyay.app/media/audio/anany_bhakti' : DIR;
const check = process.argv.includes('--check');

const units = JSON.parse(fs.readFileSync(path.join(ROOT, DIR, 'paragraphs.json'), 'utf8'));
const html = fs.readFileSync(BOOK, 'utf8').replace(/ data-audio="[^"]*audio\/anany_bhakti\/[^"]*"/g, '');

// where an attribute goes in each <p>, numbered the way paragraphs.json numbers them
const paras = [];
for (let m, re = /<p\b([^>]*)>[\s\S]*?<\/p>/g; (m = re.exec(html));)
  paras.push({ at: m.index + 2, cls: (m[1].match(/class="([^"]*)"/) || [])[1] || '' });

const inserts = [];
for (const u of units) {
  if (!fs.existsSync(path.join(ROOT, DIR, u.file))) throw new Error('missing recording ' + u.file);
  if (/^Heading/.test(paras[u.p[0]].cls)) continue;       // the heading carries the reader's "play all" button
  // a verse gets its button on its last line, a paragraph cut in two by the page layout on its first part
  const i = /^Shlok|^Tavmev/i.test(paras[u.p[0]].cls) ? u.p[u.p.length - 1] : u.p[0];
  inserts.push({ at: paras[i].at, file: `${WEB}/${u.file}` });
}
inserts.sort((a, b) => b.at - a.at);
let out = html;
for (const x of inserts) out = out.slice(0, x.at) + ` data-audio="${x.file}"` + out.slice(x.at);
if (!check) fs.writeFileSync(BOOK, out);
console.log(`${paras.length} paragraphs, ${units.length} recordings, ${inserts.length}`, check ? 'marks, book not changed' : 'marks written');
