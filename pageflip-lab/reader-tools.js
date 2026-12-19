/* reader-tools.js — footnote modal, selection toolbar (copy / highlight), bookmarks and the
 * bookmark / highlight lists for book.html.
 *
 * Pages are re-flowed whenever the page size or text size changes, so nothing here is stored by page number.
 * Every paragraph has a block number (data-b) and every page fragment knows where it starts inside its block
 * (data-cs, in characters). A highlight is {block, start, end}; a bookmark is {block, offset}. After a re-flow
 * the page that holds that spot is looked up again.
 *
 * Uses these globals of book.html: $, dev, BOOK, OFFSET, pf, book, S.
 */
(function (g) {
  'use strict';

  const key = n => 'pflab_' + n + '_' + BOOK;
  const load = (n, d) => { try { return JSON.parse(localStorage.getItem(key(n))) || d; } catch (e) { return d; } };
  const save = (n, v) => { try { localStorage.setItem(key(n), JSON.stringify(v)); } catch (e) {} };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const COLORS = { y: 'hl-y', g: 'hl-g', p: 'hl-p' };

  let HL = load('hl', []);        // [{id, g, b, s, e, c, t}]
  let BM = load('bm', []);        // [{id, b, co, t, ts}]
  let notes = {};                 // footnote id -> html
  let anchors = [];               // content page -> [block, charStart] of its first fragment
  let hlByBlock = {};
  let barTarget = null;           // mark element the toolbar was opened on (click on a highlight)

  const indexHL = () => { hlByBlock = {}; HL.forEach(h => (hlByBlock[h.b] = hlByBlock[h.b] || []).push(h)); };
  indexHL();

  /* ---------------------------------------------------------------- toast ---- */
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  /* ------------------------------------------------------ page <-> position ---- */
  function setPages(pages) {      // after every (re)pagination
    anchors = [];
    let last = [0, 0];
    pages.forEach(h => {
      const tag = /<[a-z0-9]+\s[^>]*data-b="(\d+)"[^>]*>/i.exec(h);
      if (tag) { const cs = /data-cs="(\d+)"/.exec(tag[0]); last = [+tag[1], cs ? +cs[1] : 0]; }
      anchors.push(last);
    });
  }
  function pageOf(b, off) {       // content page that holds (block b, char off)
    let lo = 0, hi = anchors.length - 1, best = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, a = anchors[mid];
      if (a[0] < b || (a[0] === b && a[1] <= off)) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return best;
  }
  function visiblePages() {       // content pages (0-based) on screen
    const i = pf.info(), n = book.pages.length;
    return [i.left, i.right].filter(x => x !== null && x >= OFFSET && x < OFFSET + n).map(x => x - OFFSET);
  }
  const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

  /* ----------------------------------------------------------- highlights ---- */
  function wrapRange(root, start, end, cls, gid) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const todo = [];
    let pos = 0, n;
    while ((n = tw.nextNode())) {
      const len = n.data.length, a = Math.max(start, pos), b = Math.min(end, pos + len);
      if (a < b) todo.push([n, a - pos, b - pos]);
      pos += len;
      if (pos >= end) break;
    }
    todo.forEach(([node, a, b]) => {
      const rg = document.createRange();
      rg.setStart(node, a); rg.setEnd(node, b);
      const m = document.createElement('mark');
      m.className = 'hl ' + cls; m.dataset.g = gid;
      rg.surroundContents(m);
    });
  }

  // engine hook: paint highlights into a page's html (also used for the turning leaf, so nothing pops in or out)
  function transform(idx, html) {
    if (!HL.length || html.indexOf('data-b=') < 0) return html;
    let any = false;
    html.replace(/data-b="(\d+)"/g, (m, b) => { if (hlByBlock[b]) any = true; return m; });
    if (!any) return html;
    const box = document.createElement('div');
    box.innerHTML = html;
    box.querySelectorAll('.bc > [data-b]').forEach(el => {
      const list = hlByBlock[el.dataset.b];
      if (!list) return;
      const cs = +el.dataset.cs || 0, len = el.textContent.length;
      list.forEach(h => {
        const s = Math.max(h.s, cs) - cs, e = Math.min(h.e, cs + len) - cs;
        if (s < e) wrapRange(el, s, e, COLORS[h.c] || 'hl-y', h.g);
      });
    });
    return box.innerHTML;
  }

  const fragRoot = n => { const el = n.nodeType === 1 ? n : n.parentElement; return el && el.closest ? el.closest('.bc > [data-b]') : null; };
  function textOffset(root, node, off) { const r = document.createRange(); r.setStart(root, 0); r.setEnd(node, off); return r.toString().length; }

  // the selection as pieces of blocks: [{b, s, e, text}]
  function piecesOf(range) {
    const out = [];
    document.querySelectorAll('#stage .bc > [data-b]').forEach(el => {
      if (!range.intersectsNode(el)) return;
      const len = el.textContent.length;
      let s = 0, e = len;
      if (el.contains(range.startContainer)) s = textOffset(el, range.startContainer, range.startOffset);
      if (el.contains(range.endContainer)) e = textOffset(el, range.endContainer, range.endOffset);
      const txt = el.textContent.slice(s, e);
      const lead = txt.length - txt.replace(/^\s+/, '').length, trail = txt.length - txt.replace(/\s+$/, '').length;
      s += lead; e -= trail;
      if (e <= s) return;
      const cs = +el.dataset.cs || 0;
      out.push({ b: +el.dataset.b, s: cs + s, e: cs + e, text: el.textContent.slice(s, e) });
    });
    return out;
  }

  function addHighlight(color) {
    const sel = getSelection();
    if (!sel || sel.isCollapsed) return;
    const pieces = piecesOf(sel.getRangeAt(0));
    if (!pieces.length) return;
    const gid = uid();
    pieces.forEach(p => HL.push({ id: uid(), g: gid, b: p.b, s: p.s, e: p.e, c: color, t: plain(p.text).slice(0, 110) }));
    commit('hl');
    sel.removeAllRanges();
    hideBar();
    toast('हाइलाइट किया');
  }
  function removeHighlightIn(range) {
    const pieces = piecesOf(range), gone = new Set();
    HL.forEach(h => { if (pieces.some(p => p.b === h.b && p.s < h.e && p.e > h.s)) gone.add(h.g); });
    return removeGroups(gone);
  }
  function removeGroups(gone) {
    if (!gone.size) return false;
    HL = HL.filter(h => !gone.has(h.g));
    commit('hl');
    return true;
  }
  function commit(what) {
    if (what === 'hl') { save('hl', HL); indexHL(); pf.refresh(); }
    else save('bm', BM);
    renderLists();
  }

  /* ----------------------------------------------------- selection toolbar ---- */
  const bar = () => $('selbar');
  function hideBar() { bar().classList.remove('show'); barTarget = null; }
  function showBarAt(rect, withRemove) {
    const b = bar();
    b.classList.toggle('can-remove', !!withRemove);
    b.classList.add('show');
    const w = b.offsetWidth, h = b.offsetHeight;
    let x = rect.left + rect.width / 2 - w / 2, y = rect.top - h - 10;
    if (y < 8) y = rect.bottom + 10;
    b.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px';
    b.style.top = Math.max(8, y) + 'px';
  }
  function selectionInPages(sel) {
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    return (fragRoot(r.startContainer) && fragRoot(r.endContainer)) ? r : null;
  }
  let selTimer;
  function updateBar() {
    clearTimeout(selTimer);
    selTimer = setTimeout(() => {
      if (pf && pf.flip) { hideBar(); return; }
      const r = selectionInPages(getSelection());
      if (!r) { if (!barTarget) hideBar(); return; }
      barTarget = null;
      const rects = r.getClientRects(), rect = rects.length ? rects[0] : r.getBoundingClientRect();
      const has = [...document.querySelectorAll('#stage mark.hl')].some(m => r.intersectsNode(m));
      showBarAt({ left: r.getBoundingClientRect().left, width: r.getBoundingClientRect().width, top: rect.top, bottom: r.getBoundingClientRect().bottom }, has);
    }, 140);
  }
  function copyText(txt) {
    const done = () => toast('कॉपी हो गया');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
    else fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('कॉपी नहीं हो सका'); }
    ta.remove();
  }

  /* ---------------------------------------------------------- footnotes ---- */
  function openNote(id) {
    const html = notes[id];
    if (!html) return;
    $('fnBody').innerHTML = html;
    $('fnModal').classList.add('open');
    document.body.classList.add('modal-open');
    $('fnX').focus({ preventScroll: true });
  }
  function closeNote() { $('fnModal').classList.remove('open'); document.body.classList.remove('modal-open'); }

  /* ---------------------------------------------------------- bookmarks ---- */
  function bookmarkedHere() {
    const vis = visiblePages();
    return BM.filter(m => vis.includes(pageOf(m.b, m.co)));
  }
  function toggleBookmark() {
    const vis = visiblePages();
    if (!vis.length) { toast('कवर पर बुकमार्क नहीं लगता'); return; }
    const here = bookmarkedHere();
    if (here.length) {
      const ids = new Set(here.map(m => m.id));
      BM = BM.filter(m => !ids.has(m.id));
      commit('bm'); toast('बुकमार्क हटाया');
    } else {
      const p = vis[0], a = anchors[p] || [0, 0];
      BM.push({ id: uid(), b: a[0], co: a[1], t: plain(book.pages[p]).slice(0, 80), ts: Date.now() });
      commit('bm'); toast('बुकमार्क जोड़ा');
    }
    updateBmBtn();
  }
  function updateBmBtn() {
    if (!book) return;
    const on = bookmarkedHere().length > 0;
    const b = $('bmBtn');
    b.textContent = on ? '★' : '☆';
    b.classList.toggle('on', on);
  }

  /* ---------------------------------------------------- drawer: the lists ---- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function renderLists() {
    if (!book) return;
    const bmSorted = BM.slice().sort((x, y) => x.b - y.b || x.co - y.co);
    $('bmList').innerHTML = bmSorted.length ? bmSorted.map(m =>
      '<div class="item" data-go="' + (pageOf(m.b, m.co) + OFFSET) + '"><div class="itxt"><small>पृ. ' + dev(pageOf(m.b, m.co) + 1) + '</small>' + esc(m.t) + '</div><button class="idel" data-bm="' + m.id + '" aria-label="हटाएँ">✕</button></div>'
    ).join('') : '<p class="empty">अभी कोई बुकमार्क नहीं। ऊपर ☆ दबाकर जोड़ें।</p>';
    const groups = [], seen = {};
    HL.slice().sort((x, y) => x.b - y.b || x.s - y.s).forEach(h => { if (!seen[h.g]) { seen[h.g] = { g: h.g, b: h.b, s: h.s, c: h.c, t: h.t }; groups.push(seen[h.g]); } else seen[h.g].t += ' … ' + h.t; });
    $('hlList').innerHTML = groups.length ? groups.map(h =>
      '<div class="item" data-go="' + (pageOf(h.b, h.s) + OFFSET) + '"><div class="itxt"><small><i class="dot ' + (COLORS[h.c] || 'hl-y') + '"></i>पृ. ' + dev(pageOf(h.b, h.s) + 1) + '</small>' + esc(h.t.slice(0, 160)) + '</div><button class="idel" data-hl="' + h.g + '" aria-label="हटाएँ">✕</button></div>'
    ).join('') : '<p class="empty">अभी कोई हाइलाइट नहीं। पाठ चुनकर रंग दबाएँ।</p>';
    $('cntBm').textContent = BM.length ? ' ' + dev(BM.length) : '';
    $('cntHl').textContent = groups.length ? ' ' + dev(groups.length) : '';
  }
  function showTab(name) {
    document.querySelectorAll('#toc .tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
    document.querySelectorAll('#toc .panel').forEach(p => p.classList.toggle('on', p.dataset.panel === name));
  }

  /* ------------------------------------------------------------- wiring ---- */
  function init() {
    bar().addEventListener('mousedown', e => e.preventDefault());      // keep the selection while a button is pressed
    bar().addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'copy') {
        const sel = getSelection();
        copyText(sel && !sel.isCollapsed ? sel.toString() : (barTarget ? barTarget.textContent : ''));
        hideBar();
      } else if (act === 'hl') addHighlight(btn.dataset.c);
      else if (act === 'rm') {
        if (barTarget) removeGroups(new Set([barTarget.dataset.g]));
        else { const r = selectionInPages(getSelection()); if (r) removeHighlightIn(r); }
        getSelection().removeAllRanges(); hideBar(); toast('हाइलाइट हटाया');
      }
    });
    document.addEventListener('selectionchange', updateBar);
    document.addEventListener('scroll', hideBar, true);
    $('stage').addEventListener('click', e => {
      const fn = e.target.closest('.fn-ref');
      if (fn && fn.closest('.bc')) { e.preventDefault(); openNote(fn.dataset.fn); return; }
      const m = e.target.closest('mark.hl');
      const sel = getSelection();
      if (m && (!sel || sel.isCollapsed)) { barTarget = m; showBarAt(m.getBoundingClientRect(), true); }
    });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#selbar, mark.hl')) { barTarget = null; if (!getSelection() || getSelection().isCollapsed) hideBar(); } });

    $('fnX').onclick = closeNote;
    $('fnModal').addEventListener('mousedown', e => { if (e.target === $('fnModal')) closeNote(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeNote(); hideBar(); } });

    $('bmBtn').onclick = toggleBookmark;
    document.querySelectorAll('#toc .tab').forEach(t => t.onclick = () => showTab(t.dataset.tab));
    $('toc').addEventListener('click', e => {
      const del = e.target.closest('.idel');
      if (del) {
        if (del.dataset.bm) { BM = BM.filter(m => m.id !== del.dataset.bm); commit('bm'); updateBmBtn(); }
        else if (del.dataset.hl) removeGroups(new Set([del.dataset.hl]));
        return;
      }
      const it = e.target.closest('.item[data-go]');
      if (it) { pf.goTo(+it.dataset.go); if (innerWidth <= 800) setToc(false); }
    });
  }

  g.RT = { init, setPages, setNotes: m => { notes = m || {}; }, transform, renderLists, updateBmBtn, isModalOpen: () => $('fnModal').classList.contains('open') };
})(window);
