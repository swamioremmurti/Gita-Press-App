// Build the audio book section's data from the recordings.
//   node tools/build_audiobook.js
// Writes swadhyay-audiobook-data.js (the catalogue) and assets/data/audiobooks/<slug>/<n>-<hash>.json
// (each chapter's lines with their times, and the chapter's pages cut from the book file, which the player shows). A changed chapter gets a new file name, because /assets is cached for a year.
// To add a book, add an entry to BOOKS: `lines` is a script setting window.BOOK = [{title, full:[[seconds, text, newParagraph]], summary}],
// and the recordings are <audioDir>/chNN.mp3 and chNN_summary.mp3.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');

const BOOKS = [{
  slug: 'ache-bano',
  title: 'अच्छे बनो',
  author: 'स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/achhe-bano.jpg',
  bookFile: 'अच्छे बनो.html',                       // the same book in the library, for the "read the book" button
  lines: 'audio-player/ache_bano_lines.js',
  audioDir: 'assets/audio/ache_bano',
  web: 'https://pub-f339f7a93414429b8fed95c2a4562137.r2.dev/media/audio/ache_bano/'
}, {
  slug: 'adhyatmavishayak-patr',
  title: 'अध्यात्मविषयक पत्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/adhyatma-vishayak-patra.webp',
  bookFile: 'अध्यात्मविषयक पत्र.html',
  lines: 'audio-player/adhyatm_patr_lines.js',
  audioDir: 'assets/audio/adhyatm_patr',
  // the folder is not in the repository, so the site plays the uploaded copies
  web: 'https://pub-f339f7a93414429b8fed95c2a4562137.r2.dev/media/audio/adhyatm_patr/'
}, {
  slug: 'anany-bhaktise-bhagavatprapti',
  title: 'अनन्य भक्तिसे भगवत्प्राप्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/ananya-bhakti-se-bhagwatprapti.jpg',
  bookFile: 'अनन्य भक्तिसे भगवत्प्राप्ति.html',
  lines: 'audio-player/anany_lines.js',
  audioDir: 'assets/audio/anany_bhakti',
  web: 'https://pub-f339f7a93414429b8fed95c2a4562137.r2.dev/media/audio/anany_bhakti/'
}];

// length of an MP3 file in seconds, by walking its frames
function mp3Seconds(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  let i = 0, secs = 0;
  if (b.toString('latin1', 0, 3) === 'ID3') i = 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]);
  const KBPS = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  const HZ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  while (i + 4 <= b.length) {
    const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, br = b[i + 2] >> 4, sr = (b[i + 2] >> 2) & 3;
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0 || ver === 1 || layer !== 1 || br === 0 || br === 15 || sr === 3) { i++; continue; }
    const rate = HZ[ver][sr], samples = ver === 3 ? 1152 : 576;
    i += Math.floor((samples / 8) * KBPS[ver === 3 ? 3 : 2][br] * 1000 / rate) + ((b[i + 2] >> 1) & 1);
    secs += samples / rate;
  }
  return Math.round(secs * 10) / 10;
}

// The pages of the book (cut at <hr>, as the reader cuts them) that a chapter's recording reads. The recording's text and the page
// differ in punctuation, numbers and spacing, so only the Devanagari letters are compared, in reading order.
const letters = s => s.replace(/<[^>]*>/g, '').replace(/[^\u0900-\u0963\u0971-\u097F]/g, '');
function bookPages(book, chapters) {
  const html = fs.readFileSync(path.join(ROOT, 'Gita Press Books', 'Gita Press Books', book.bookFile), 'utf8');
  const chunks = html.split(/<body[^>]*>/i)[1].split(/<\/body>/i)[0].split(/<hr[^>]*>/i)
    .filter(c => letters(c) && !/class="Heading"[^>]*>\s*विषय[\s-]*सूची/.test(c));
  const starts = [];
  let all = '';
  for (const c of chunks) { starts.push(all.length); all += letters(c); }
  const chunkAt = pos => starts.filter(s => s <= pos).length - 1;
  let ptr = 0;
  return chapters.map((ch, n) => {
    let first = -1, last = -1, found = 0, total = 0;
    for (const line of ch.full) {
      const want = letters(line[1]);
      if (!want) continue;
      total++;
      const at = all.indexOf(want, ptr);
      if (at < 0 || (at - ptr > 2000 && want.length < 25)) continue;
      if (first < 0) first = at;
      ptr = at + want.length; last = ptr - 1; found++;
    }
    if (found < total * 0.8) console.warn('  ' + book.slug + ' chapter ' + n + ': only ' + found + ' of ' + total + ' lines found in the book');
    return found ? chunks.slice(chunkAt(first), chunkAt(last) + 1).join('<hr>').trim() : '';
  });
}

const catalogue = BOOKS.map(book => {
  const box = { window: {} };
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(ROOT, book.lines), 'utf8'), box);
  const out = path.join(ROOT, 'assets', 'data', 'audiobooks', book.slug);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const pages = bookPages(book, box.window.BOOK);
  const chapters = box.window.BOOK.map((ch, n) => {
    const id = 'ch' + String(n).padStart(2, '0');
    const track = (suffix) => {
      const file = `${id}${suffix}.mp3`, rel = `${book.audioDir}/${file}`;
      if (!fs.existsSync(path.join(ROOT, rel))) throw new Error('missing recording ' + rel);
      return { file, dur: mp3Seconds(rel), size: fs.statSync(path.join(ROOT, rel)).size };
    };
    const data = { full: ch.full, summary: ch.summary || [], page: pages[n] };
    const hasSum = data.summary.length > 0;          // a book may have no chapter summaries
    const json = JSON.stringify(data);
    const text = `${n}-${crypto.createHash('sha1').update(json).digest('hex').slice(0, 8)}.json`;
    fs.writeFileSync(path.join(out, text), json);
    return { n, title: ch.title.replace(/^[०-९]+\.\s*/, ''), text, full: track(''), sum: hasSum ? track('_summary') : null };   // the site numbers chapters itself
  });
  const { lines, audioDir, web, ...rest } = book;
  console.log(book.slug, chapters.length, 'tracks,', chapters.filter(c => c.sum).length, 'summaries,',
    Math.round(chapters.reduce((s, c) => s + c.full.dur, 0) / 60), 'minutes');
  return { ...rest, audioBase: web || audioDir + '/', chapters };
});

fs.writeFileSync(path.join(ROOT, 'swadhyay-audiobook-data.js'),
  '/* Audio book catalogue. Made by tools/build_audiobook.js -- do not edit by hand. */\n' +
  'window.SWADHYAY_AUDIOBOOKS = ' + JSON.stringify(catalogue) + ';\n');
