// Split the recorded stotra books into single stotras for /audio/stotras.
// A stotra starts at a Heading or Sub-Heading; its verses are the ones carrying data-audio
// (written by tools/map_*_audio.js). A stotra with any verse still unrecorded is left out.
// Writes stotra-audio/index.json and one stotra-audio/<album>.json per book. Run again after mapping:
//   node tools/build_stotra_audio.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'stotra-audio');
const ALBUMS = [
  { slug: 'ganesha', title: 'गणेशस्तोत्ररत्नाकर', file: 'गणेशस्तोत्ररत्नाकर.html', cover: 'assets/covers/ganeshastotraratnaakar.webp' },
  { slug: 'devi', title: 'देवीस्तोत्ररत्नाकर', file: 'देवीस्तोत्ररत्नाकर.html', cover: 'assets/covers/devi-stotra-ratnakar.jpg' },
  { slug: 'shiv', title: 'शिवस्तोत्ररत्नाकर', file: 'शिव स्तोत्र रत्नाकर.html', cover: 'assets/covers/shiv-stotra-ratnakar.jpg' },
  { slug: 'vishnu', title: 'श्रीविष्णुस्तोत्ररत्नाकर', file: 'श्रीविष्णुस्तोत्ररत्नाकर.html', cover: 'assets/covers/shri-vishnu-stotra-ratnakar.webp' }
];
const text = h => h.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const END = /॥\s*(\(?[०-९]+\)?\s*॥)?\s*[*†]*$/;

// each recording's length, for the stotra's timeline (read from the local copy under assets/audio/)
const seconds = src => {
  const file = path.join(ROOT, 'assets', 'audio', src.split('/audio/')[1]);
  const out = require('child_process').execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Math.round(parseFloat(out) * 100) / 100;
};

fs.mkdirSync(OUT, { recursive: true });
const index = [];
for (const a of ALBUMS) {
  const html = fs.readFileSync(path.join(ROOT, 'Gita Press Books', 'Gita Press Books', a.file), 'utf8');
  const all = [];
  let cur = null, verse = [];
  const open = title => { cur = { title, verses: [], missing: 0 }; all.push(cur); };
  const lost = () => { if (verse.length && cur && !/—/.test(verse[0])) { cur.missing++; cur.verses.push([null, verse]); } verse = []; };
  const re = /<p\b([^>]*)>([\s\S]*?)<\/p>/g;
  for (let m; (m = re.exec(html));) {
    const cls = (m[1].match(/class="([^"]*)"/) || [])[1] || '';
    const src = (m[1].match(/data-audio="([^"]*)"/) || [])[1];
    const t = text(m[2]);
    if (!t) continue;
    if (/^(Sub-)?Heading/.test(cls)) { lost(); open(t.replace(/^[०-९]+[.।]\s*/, '').replace(/\s*[*†]+$/, '')); continue; }
    if (/^shlok/i.test(cls)) {
      verse.push(...m[2].split(/<br\s*\/?>/i).map(text).filter(Boolean));
      if (src) { if (cur) cur.verses.push([src, verse]); verse = []; }
      else if (END.test(t)) lost();
      continue;
    }
    lost();
    if (/^(Uvaacha|Uvach|Uwach)/.test(cls) && src && cur) cur.verses.push([src, [t]]);
  }
  lost();
  // Shiv is still being recorded: its stotras appear once complete. In the other books the odd
  // unrecorded verse is shown as text and the player passes over it.
  const stotras = all.filter(s => s.verses.some(v => v[0]) && !(a.slug === 'shiv' && s.missing) && s.title !== 'निवेदन');
  const gaps = stotras.filter(s => s.missing);
  for (const s of stotras) for (const v of s.verses) if (v[0]) v.push(seconds(v[0]));
  fs.writeFileSync(path.join(OUT, a.slug + '.json'), JSON.stringify(stotras.map(s => ({ title: s.title, verses: s.verses }))));
  index.push({ slug: a.slug, title: a.title, cover: a.cover, stotras: stotras.map(s => [s.title, s.verses.filter(v => v[0]).length]) });
  console.log(`${a.slug}: ${stotras.length} stotras, ${stotras.reduce((n, s) => n + s.verses.filter(v => v[0]).length, 0)} recorded verses; with gaps: ${gaps.map(s => `${s.title} (${s.missing})`).join(', ') || 'none'}`);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index));
