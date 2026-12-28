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
  lines: 'audio-player/ache_bano_v2_lines.js',
  audioDir: 'assets/audio/ache_bano_v2',
  web: 'https://media.swadhyay.app/media/audio/ache_bano_v2/'
}, {
  slug: 'adhyatmavishayak-patr',
  title: 'अध्यात्मविषयक पत्र',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/adhyatma-vishayak-patra.webp',
  bookFile: 'अध्यात्मविषयक पत्र.html',
  lines: 'audio-player/adhyatm_patr_lines.js',
  coverTrack: true,
  audioDir: 'assets/audio/adhyatm_patr',
  // the folder is not in the repository, so the site plays the uploaded copies
  web: 'https://media.swadhyay.app/media/audio/adhyatm_patr/'
}, {
  slug: 'anany-bhaktise-bhagavatprapti',
  title: 'अनन्य भक्तिसे भगवत्प्राप्ति',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/ananya-bhakti-se-bhagwatprapti.jpg',
  bookFile: 'अनन्य भक्तिसे भगवत्प्राप्ति.html',
  lines: 'audio-player/anany_lines.js',
  coverLines: 3,
  audioDir: 'assets/audio/anany_bhakti',
  web: 'https://media.swadhyay.app/media/audio/anany_bhakti/'
}, {
  slug: 'dharm-kya-hai',
  title: 'धर्म क्या है? भगवान् क्या है ?',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/dharm-kyaa-hai-bhagavaan-kyaa-hai.webp',
  bookFile: 'धर्म क्या है भगवान् क्या है.html',
  lines: 'audio-player/dharm_bhagavan_lines.js',
  audioDir: 'assets/audio/dharm_bhagavan',
  web: 'https://media.swadhyay.app/media/audio/dharm_bhagavan/',
  numberFrom: 1
}, {
  slug: 'geeta-padhne-ke-laabh',
  title: 'गीता पढ़ने के लाभ (त्याग से भगवत्प्राप्ति गजलगीता सहित)',
  author: 'श्रद्धेय श्रीजयदयालजी गोयन्दका',
  category: 'प्रवचन',
  cover: 'assets/covers/geetaa-parhne-ke-laabh.webp',
  bookFile: 'गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html',
  lines: 'audio-player/gita_labh_lines.js',
  noFull: [4],
  audioDir: 'assets/audio/gita_labh',
  web: 'https://media.swadhyay.app/media/audio/gita_labh/',
  numberFrom: 1
}, {
  slug: 'satsang-ke-amrit-kan',
  title: 'सत्संग के अमृत कण',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/satsng-ke-amrit-kan.webp',
  bookFile: 'सत्संग के अमृत कण.html',
  lines: 'audio-player/amrit_kan_lines.js',
  audioDir: 'assets/audio/amrit_kan',
  web: 'https://media.swadhyay.app/media/audio/amrit_kan/',
  numberFrom: 1
}, {
  slug: 'param-pita-se-prarthana',
  title: 'परम पिता से प्रार्थना',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/param-pitaa-se-praarthanaa.webp',
  bookFile: 'परम पिता से प्रार्थना.html',
  lines: 'audio-player/param_pita_prarthana_lines.js',
  audioDir: 'assets/audio/param_pita_prarthana',
  web: 'https://media.swadhyay.app/media/audio/param_pita_prarthana/',
  numberFrom: 1
}, {
  slug: 'sachcha-guru',
  title: 'सच्चा गुरु कौन',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sachchaa-guru-kaun.webp',
  bookFile: 'सच्चा गुरु कौन.html',
  lines: 'audio-player/sachcha_guru_lines.js',
  audioDir: 'assets/audio/sachcha_guru',
  web: 'https://media.swadhyay.app/media/audio/sachcha_guru/',
  numberFrom: 1
}, {
  slug: 'ishwar-ko-kyon-manen',
  title: 'हम ईश्वर को क्यों मानें',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/ham-eeshvar-ko-kyon-maanen.webp',
  bookFile: 'हम ईश्वर को क्यों मानें.html',
  lines: 'audio-player/ishwar_ko_kyon_manen_lines.js',
  audioDir: 'assets/audio/ishwar_ko_kyon_manen',
  web: 'https://media.swadhyay.app/media/audio/ishwar_ko_kyon_manen/',
  numberFrom: 1
}, {
  slug: 'manas-mukta',
  title: 'मानस-मुक्ता',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/manas-mukta.webp',
  bookFile: 'मानस-मुक्ता.html',
  lines: 'audio-player/manas_mukta_lines.js',
  audioDir: 'assets/audio/manas_mukta',
  web: 'https://media.swadhyay.app/media/audio/manas_mukta/',
  numberFrom: 1
}, {
  slug: 'vikas-ya-vinash',
  title: 'यह विकास है या विनाश जरा सोचिये',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/yah-vikaas-hai-yaa-vinaash-jaraa-sochiye.webp',
  bookFile: 'यह विकास है या विनाश जरा सोचिये.html',
  lines: 'audio-player/vikas_ya_vinash_lines.js',
  audioDir: 'assets/audio/vikas_ya_vinash',
  web: 'https://media.swadhyay.app/media/audio/vikas_ya_vinash/',
  numberFrom: 1
}, {
  slug: 'yah-kaliyug',
  title: 'यह कलियुग है!',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/yah-kaliyug-hai.webp',
  bookFile: 'यह कलियुग है!.html',
  lines: 'audio-player/yah_kaliyug_lines.js',
  audioDir: 'assets/audio/yah_kaliyug',
  web: 'https://media.swadhyay.app/media/audio/yah_kaliyug/'
}, {
  slug: 'ek-nayi-baat',
  title: 'एक नयी बात',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/ek-nayee-baat.webp',
  bookFile: 'एक नयी बात.html',
  lines: 'audio-player/ek_nayi_baat_lines.js',
  audioDir: 'assets/audio/ek_nayi_baat',
  web: 'https://media.swadhyay.app/media/audio/ek_nayi_baat/',
  numberFrom: 1
}, {
  slug: 'sansar-ka-asar',
  title: 'संसार का असर कैसे छूटे',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/snsaar-kaa-asar-kaise-chhoote.webp',
  bookFile: 'संसार का असर कैसे छूटे.html',
  lines: 'audio-player/sansar_ka_asar_lines.js',
  audioDir: 'assets/audio/sansar_ka_asar',
  web: 'https://media.swadhyay.app/media/audio/sansar_ka_asar/',
  numberFrom: 1
}, {
  slug: 'sarvoch-pad',
  title: 'सर्वोच्च पद की प्राप्ति का साधन',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/sarvochch-pad-kee-praapti-kaa-saadhan.webp',
  bookFile: 'सर्वोच्च पद की प्राप्ति का साधन.html',
  lines: 'audio-player/sarvoch_pad_lines.js',
  audioDir: 'assets/audio/sarvoch_pad',
  web: 'https://media.swadhyay.app/media/audio/sarvoch_pad/',
  numberFrom: 1
}, {
  slug: 'saar-sangrah',
  title: 'सार संग्रह',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/saar-sngrah.webp',
  bookFile: 'सार संग्रह.html',
  lines: 'audio-player/saar_sangrah_lines.js',
  skip: [7],
  audioDir: 'assets/audio/saar_sangrah',
  web: 'https://media.swadhyay.app/media/audio/saar_sangrah/',
  numberFrom: 1
}, {
  slug: 'ek-sant-ki-vasiyat',
  title: 'एक संत की वसीयत',
  author: 'श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज',
  category: 'प्रवचन',
  cover: 'assets/covers/ek-snt-kee-vaseeyat.webp',
  bookFile: 'एक संत की वसीयत.html',
  lines: 'audio-player/ek_sant_ki_vasiyat_lines.js',
  audioDir: 'assets/audio/ek_sant_ki_vasiyat',
  web: 'https://media.swadhyay.app/media/audio/ek_sant_ki_vasiyat/',
  numberFrom: 1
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
  const html = fs.readFileSync(path.join(ROOT, 'Gita Press Books', 'Gita Press Books', book.bookFile), 'utf8')
    .replace(/<p\b[^>]*class="cover-[^>]*>[\s\S]*?<\/p>/g, '');   // the cover page is not shown in audio books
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
  // coverLines: lines at the start of the first chapter that are the cover; coverTrack: the first track is nothing but the cover
  if (book.coverLines) box.window.BOOK[0].full = box.window.BOOK[0].full.slice(book.coverLines);
  const first = book.coverTrack ? 1 : 0;                     // track numbers, and so file names, stay as recorded
  // skip: recorded chapters left out of the list (by track number)
  const kept = box.window.BOOK.map((ch, k) => k).slice(first).filter(k => !(book.skip || []).includes(k));
  const listed = kept.map(k => box.window.BOOK[k]);
  const pages = bookPages(book, listed);
  const chapters = listed.map((ch, i) => {
    const n = i;                                             // the player finds a chapter by its place in this list
    const id = 'ch' + String(kept[i]).padStart(2, '0');
    const num = i + (book.coverTrack ? 1 : book.numberFrom || 0);   // the number shown; 0 is front matter
    const track = (suffix) => {
      const file = `${id}${suffix}.mp3`, rel = `${book.audioDir}/${file}`;
      if (!fs.existsSync(path.join(ROOT, rel))) throw new Error('missing recording ' + rel);
      return { file, dur: mp3Seconds(rel), size: fs.statSync(path.join(ROOT, rel)).size };
    };
    const silent = (book.noFull || []).includes(kept[i]);   // summary only: no chapter recording on the site
    const data = { full: silent ? [] : ch.full, summary: ch.summary || [], page: silent ? '' : pages[i] };
    const hasSum = data.summary.length > 0;          // a book may have no chapter summaries
    const json = JSON.stringify(data);
    const text = `${n}-${crypto.createHash('sha1').update(json).digest('hex').slice(0, 8)}.json`;
    fs.writeFileSync(path.join(out, text), json);
    return { n, num, title: ch.title.replace(/^[०-९]+\.\s*/, ''), text, full: silent ? null : track(''), sum: hasSum ? track('_summary') : null };   // the site numbers chapters itself
  });
  const { lines, audioDir, web, ...rest } = book;
  console.log(book.slug, chapters.length, 'tracks,', chapters.filter(c => c.sum).length, 'summaries,',
    Math.round(chapters.reduce((s, c) => s + (c.full ? c.full.dur : 0), 0) / 60), 'minutes');
  return { ...rest, audioBase: web || audioDir + '/', chapters };
});

fs.writeFileSync(path.join(ROOT, 'swadhyay-audiobook-data.js'),
  '/* Audio book catalogue. Made by tools/build_audiobook.js -- do not edit by hand. */\n' +
  'window.SWADHYAY_AUDIOBOOKS = ' + JSON.stringify(catalogue) + ';\n');
