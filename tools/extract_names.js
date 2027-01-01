// The numbered name lists ("१ ॐ ... नमः।") of a namavali book, ten names to a clip.
//   node tools/extract_names.js "<book>.html" <key>   ->  <key>_names_shlokas.json
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const [book, key] = process.argv.slice(2);
const html = fs.readFileSync(path.join(ROOT, 'Gita Press Books', 'Gita Press Books', book), 'utf8');
const text = h => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const groups = [];
let cur = null, chapter = '', title = '', names = 0, other = [];
const flush = () => { if (cur) { cur.id = 'n' + String(groups.length + 1).padStart(4, '0'); groups.push(cur); cur = null; } };
for (let m, re = /<p\b([^>]*)>([\s\S]*?)<\/p>/g; (m = re.exec(html));) {
  const cls = (m[1].match(/class="([^"]*)"/) || [])[1] || '';
  const t = text(m[2]);
  if (!t) continue;
  if (/^Heading/.test(cls)) { flush(); chapter = (m[1].match(/id="([^"]*)"/) || [])[1] || chapter; title = t; continue; }
  if (/^Text-/.test(cls) && /^[०-९\d]+[.)]?\s*ॐ.*नमः\s*।?\s*[*†]*$/.test(t)) {
    if (!cur) cur = { chapter, title, pos: m.index, lines: [] };
    cur.lines.push(t); names++;
    if (cur.lines.length === 10) flush();
  } else if (/^Text-/.test(cls) && /ॐ.*नमः\s*।?$/.test(t) && t.length < 90) other.push(t);
}
flush();
fs.writeFileSync(path.join(ROOT, key + '_names_shlokas.json'), JSON.stringify(groups, null, 1));
fs.writeFileSync(path.join(ROOT, key + '_names_uvach.json'), '[]');
console.log(names, 'names in', groups.length, 'clips;', new Set(groups.map(g => g.title)).size, 'lists; unnumbered not taken:', other.length, other.slice(0, 4).join(' | '));
