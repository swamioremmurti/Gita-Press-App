/* paginate.js — flow book blocks into fixed-size pages (async, with progress).
 * Lays the text out in a hidden box with exactly the size/fonts of a real page,
 * so the page breaks seen on screen are the ones measured.
 * Chapter headings (p.Heading, h1, h2) start a new page. Long paragraphs are split
 * across pages word by word, keeping inline spans (verse colour, bold).
 * Verses, headings, tables and pictures are never split.
 */
(function (g) {
  'use strict';
  const isHead = b => b.classList.contains('Heading') || /^H[12]$/.test(b.tagName);
  const noSplit = b => !/^(P|LI)$/.test(b.tagName) || /Shlok|Heading/.test(b.className);

  function textNodes(root) {
    const out = [], tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) out.push(tw.currentNode);
    return out;
  }
  function countWords(p) {
    let n = 0;
    textNodes(p).forEach(t => { n += (t.data.match(/\S+/g) || []).length; });
    return n;
  }
  // copy of p holding only words [from, to)
  function sliceWords(p, from, to) {
    const c = p.cloneNode(true);
    const starts = [];
    p.textContent.replace(/\S+/g, (w, i) => { starts.push(i); return w; });
    let idx = 0;
    textNodes(c).forEach(nd => {
      let out = '';
      nd.data.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { if (idx > from && idx < to) out += part; return; }   // keep only the gaps between kept words
        if (idx >= from && idx < to) out += part;
        idx++;
      });
      nd.data = out;
    });
    // inline elements whose text went to the other page (link marks, spans) would be left behind empty: drop them
    [...c.querySelectorAll('*')].reverse().forEach(e => { if (!e.textContent && !/^(IMG|BR|HR)$/.test(e.tagName) && !e.querySelector('img,br')) e.remove(); });
    // char offset (in the whole original block) where this fragment's text starts: highlights and bookmarks are stored with it
    c.dataset.cs = (+p.dataset.cs || 0) + (starts[from] || 0);
    return c;
  }
  const tick = () => new Promise(r => setTimeout(r, 0));

  // size = { w, h, u } of the real page in px; onProgress(0..1); cancelled() -> true to abort
  // opts.even  : every chapter must start on a right-hand page (blank pages are inserted); opts.start: pages already before this run
  async function paginate(blocks, size, onProgress, cancelled, opts) {
    opts = opts || {};
    const m = document.createElement('div');
    m.className = 'bk bk-measure';
    m.style.width = size.w + 'px';
    m.style.height = size.h + 'px';
    m.style.setProperty('--u', size.u + 'px');
    if (size.fs != null) m.style.setProperty('--fs', size.fs);       // measure with the new text settings even while the old pages are still shown
    if (size.lh != null) m.style.setProperty('--lh', size.lh);
    m.innerHTML = '<div class="bc"></div>';
    document.body.appendChild(m);
    const bc = m.firstChild;
    const pages = [], chapters = [];
    let cur = [];
    const fits = () => bc.scrollHeight <= bc.clientHeight + 1;
    const flush = () => {
      if (cur.length) pages.push(cur.map(e => e.outerHTML).join(''));
      cur = []; bc.innerHTML = '';
    };
    function place(el) {
      bc.appendChild(el);
      if (fits()) { cur.push(el); return; }
      bc.removeChild(el);
      const total = noSplit(el) ? 0 : countWords(el);
      if (total > 8) {
        let lo = 0, hi = total - 1, best = 0;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const t = sliceWords(el, 0, mid);
          bc.appendChild(t);
          const ok = fits();
          bc.removeChild(t);
          if (ok) { best = mid; lo = mid + 1; } else hi = mid - 1;
        }
        if (best >= 6 && total - best >= 3) {
          const first = sliceWords(el, 0, best);
          bc.appendChild(first); cur.push(first); flush();
          place(sliceWords(el, best, total));
          return;
        }
      }
      if (cur.length) { flush(); place(el); return; }
      bc.appendChild(el); cur.push(el); flush();    // taller than a page: force it
    }
    try {
      for (let i = 0; i < blocks.length; i++) {
        if (i % 120 === 0) {
          await tick();
          if (cancelled && cancelled()) throw 'cancel';
          if (onProgress) onProgress(i / blocks.length);
        }
        const b = blocks[i];
        if (isHead(b)) {
          flush();
          if (opts.even && ((opts.start || 0) + pages.length) % 2 === 1) pages.push('');     // blank left page so the chapter opens on the right
          chapters.push({ title: b.textContent.replace(/\s+/g, ' ').trim(), page: pages.length });
        }
        place(b.cloneNode(true));
      }
      flush();
    } finally { m.remove(); }
    return { pages, chapters };
  }
  paginate.isHead = isHead;
  g.paginate = paginate;
})(window);
