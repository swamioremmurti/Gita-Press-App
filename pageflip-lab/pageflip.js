/* PageFlip — realistic book page turn with a curl.
 *
 * Each turning leaf is cut into N vertical strips chained in 3D (each strip is
 * hinged to the previous one), so the paper bows like real paper while it turns.
 * Strips are lit per-angle, and the turning leaf casts a moving shadow on the
 * pages beneath. Desktop = two-page spread, narrow/portrait = single page.
 *
 *   const pf = new PageFlip(stageEl, { pages: ['<div>..</div>', ...] });
 *   pf.next(); pf.prev(); pf.setOptions({curl: 70});
 */
(function (global) {
  'use strict';

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => -(Math.cos(Math.PI * t) - 1) / 2;  // sine in-out: soft start and stop
  const el = (cls, tag) => { const e = document.createElement(tag || 'div'); if (cls) e.className = cls; return e; };

  class PageFlip {
    constructor(stage, opts) {
      this.stage = stage;
      this.o = Object.assign({
        pages: [],          // HTML strings, one per page (page 0 = front cover)
        curl: 46,          // degrees of bow while turning
        duration: 900,      // ms for a full turn
        shadow: 1,          // shadow strength multiplier
        mode: 'auto',       // 'auto' | 'single' | 'double'
        strips: 40,        // smoothness of the curl
        ratio: 1.5,         // page height / width
        onchange: null,
        transform: null,    // (pageIndex, html) -> html, applied whenever a page is drawn (e.g. highlights)
        canKey: null,       // () -> false to pause arrow-key paging (e.g. while a dialog is open)
        nav: false,         // add < > buttons beside the book, vertically centred
        onlayout: null      // called after every (re)layout with the real page size
      }, opts);
      this.cur = 0;         // double: spread index, single: page index
      this.t = 0;
      this.flip = null;
      this.anim = null;
      this.drag = null;

      stage.classList.add('pf-stage');
      this.book = el('pf-book');
      stage.appendChild(this.book);
      if (this.o.nav) {
        const mk = (cls, label, d, fn) => {
          const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label);
          b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
          b.onclick = fn; stage.appendChild(b); return b;
        };
        this.navL = mk('pf-nav', 'Previous page', 'M15 5l-7 7 7 7', () => this.prev());
        this.navR = mk('pf-nav', 'Next page', 'M9 5l7 7-7 7', () => this.next());
      }

      this._onDown = e => this._down(e);
      this._onMove = e => this._move(e);
      this._onUp = e => this._up(e);
      this._onKey = e => this._key(e);
      this._onResize = () => { clearTimeout(this._rt); this._rt = setTimeout(() => this.layout(), 80); };
      stage.addEventListener('pointerdown', this._onDown);
      stage.addEventListener('pointermove', this._onMove);
      stage.addEventListener('pointerup', this._onUp);
      stage.addEventListener('pointercancel', this._onUp);
      document.addEventListener('keydown', this._onKey);
      window.addEventListener('resize', this._onResize);
      if (window.ResizeObserver) { this._ro = new ResizeObserver(this._onResize); this._ro.observe(stage); }   // also fires when a side panel opens
      this.layout();
    }

    destroy() {
      this._cancel();
      this.stage.removeEventListener('pointerdown', this._onDown);
      this.stage.removeEventListener('pointermove', this._onMove);
      this.stage.removeEventListener('pointerup', this._onUp);
      this.stage.removeEventListener('pointercancel', this._onUp);
      document.removeEventListener('keydown', this._onKey);
      window.removeEventListener('resize', this._onResize);
      if (this._ro) this._ro.disconnect();
      this.book.remove();
    }

    setOptions(o) {
      const prevMode = this.o.mode;
      Object.assign(this.o, o);
      if ('mode' in o && o.mode !== prevMode || 'strips' in o || 'pages' in o) this.layout();
    }

    /* ---------- layout ---------- */
    layout() {
      this._cancel();
      const W = this.stage.clientWidth, H = this.stage.clientHeight;
      if (!W || !H) return;
      const wasDouble = this.double;
      let double;
      if (this.o.mode === 'single') double = false;
      else if (this.o.mode === 'double') double = true;
      else double = W >= 760 && W / H >= 1.05;

      const real = this.o.pages;
      this.n = real.length;
      this.pages = real.slice();
      if (double && this.pages.length % 2) this.pages.push('');
      this.N = this.o.strips;

      // keep the reader on the same page when the mode changes
      if (wasDouble !== undefined && wasDouble !== double) {
        if (double) this.cur = Math.ceil(this.cur / 2);
        else this.cur = clamp(this.cur === 0 ? 0 : this.cur * 2, 0, this.n - 1);
      }
      this.double = double;
      const availH = H - 56;
      const r = this.o.ratio;
      // desktop: the two-page spread fills 80% of the width; mobile: one page 92%
      this.pw = Math.floor(double ? W * 0.4 : W * 0.92);
      // height follows the card shape but never overflows; text scales with --u below
      this.ph = Math.floor(Math.min(this.pw * r, availH));
      this.spineX = double ? this.pw : 0;
      this.last = double ? this.pages.length / 2 : this.n - 1;
      this.cur = clamp(this.cur, 0, this.last);

      const b = this.book;
      b.innerHTML = '';
      b.style.width = (double ? this.pw * 2 : this.pw) + 'px';
      b.style.height = this.ph + 'px';
      b.style.perspective = Math.round(this.pw * 4) + 'px';
      this.u = Math.sqrt(this.pw * this.ph / r) / 100;   // 1 'u' = 1% of an equivalent 2:3 page, so text scales with page area
      b.style.setProperty('--u', this.u + 'px');
      b.classList.toggle('pf-single', !double);

      this.lEl = double ? this._mkPage('l', 0) : null;
      this.rEl = this._mkPage('r', double ? this.pw : 0);
      this._showStatic();
      this._applyShift(this._shiftOf(this.cur));
      this._changed();
      if (this.o.onlayout) this.o.onlayout({ pw: this.pw, ph: this.ph, u: this.u, double });
    }

    _mkPage(side, left) {
      const p = el('pf-page ' + side);
      p.style.left = left + 'px';
      p.style.width = this.pw + 'px';
      p.style.height = this.ph + 'px';
      p.appendChild(el('pf-slot'));
      p.appendChild(el('pf-cast'));
      this.book.appendChild(p);
      return p;
    }

    _pg(idx) { const h = this.pages[idx]; return this.o.transform && h ? this.o.transform(idx, h) : h; }
    refresh() { if (!this.flip) { this._showStatic(); } }

    // swap in a longer page list without re-laying-out (pages already shown keep their numbers); used while a book is still being paginated
    setPagesLive(pages) {
      this.o.pages = pages;
      this.n = pages.length;
      this.pages = pages.slice();
      if (this.double && this.pages.length % 2) this.pages.push('');
      this.last = this.double ? this.pages.length / 2 : this.n - 1;
      if (!this.flip) { this._showStatic(); this._applyShift(this._shiftOf(this.cur)); }
      this._changed();
    }

    _box(idx, side) {
      const html = this._pg(idx);
      return '<div class="pf-pagebox ' + side + '"><div class="pf-body">' + html + '</div><div class="pf-gut"></div></div>';
    }

    _setStatic(p, idx, side) {
      const ok = idx >= 0 && idx < this.pages.length;
      p.classList.toggle('empty', !ok);
      p.firstChild.innerHTML = ok ? this._box(idx, side) : '';
      p.lastChild.style.background = 'none';
    }

    _showStatic() {
      if (this.double) {
        this._setStatic(this.lEl, 2 * this.cur - 1, 'l');
        this._setStatic(this.rEl, 2 * this.cur, 'r');
      } else {
        this._setStatic(this.rEl, this.cur, 'r');
      }
    }

    _shiftOf(k) {            // closed book sits centred on its one visible page
      if (!this.double) return 0;
      if (k === 0) return -this.pw / 2;
      if (k === this.last) return this.pw / 2;
      return 0;
    }
    _applyShift(x) {
      this.book.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
      if (this.navL) {          // hug the book's outer edges (follows the closed-book shift while turning)
        const W = this.stage.clientWidth, half = (this.double ? this.pw : this.pw / 2), cx = W / 2 + x, g = 12, bw = 44;
        this.navL.style.left = clamp(cx - half - g - bw, 6, W - bw - 6) + 'px';
        this.navR.style.left = clamp(cx + half + g, 6, W - bw - 6) + 'px';
      }
    }

    goTo(idx) {            // jump (no animation) so that page idx is visible
      this._cancel();
      idx = clamp(idx, 0, Math.max(0, this.n - 1));
      this.cur = clamp(this.double ? Math.ceil(idx / 2) : idx, 0, this.last);
      this._showStatic();
      this._applyShift(this._shiftOf(this.cur));
      this._changed();
    }

    /* ---------- state ---------- */
    _can(dir) { return dir === 'next' ? this.cur < this.last : this.cur > 0; }
    next() { this._auto('next'); }
    prev() { this._auto('prev'); }
    _auto(dir) {
      if (this.flip || !this._can(dir)) return;
      this._begin(dir);
      this._render(dir === 'next' ? 0 : 1);
      this._animate(dir === 'next' ? 1 : 0, true);
    }
    _changed() {
      if (this.navL) { this.navL.disabled = !this._can('prev'); this.navR.disabled = !this._can('next'); }
      if (this.o.onchange) this.o.onchange(this.info());
    }
    info() {
      const k = this.cur;
      if (this.double) {
        const l = 2 * k - 1, r = 2 * k;
        return { double: true, left: l >= 0 && l < this.n ? l : null, right: r < this.n ? r : null, total: this.n, cur: k, last: this.last };
      }
      return { double: false, left: null, right: k, total: this.n, cur: k, last: this.last };
    }

    /* ---------- building the turning leaf ---------- */
    _begin(dir) {
      const k = this.cur, d = this.double, fwd = dir === 'next';
      let front, back, underL, underR, A, B;
      if (d) {
        if (fwd) { front = 2 * k; back = 2 * k + 1; underL = 2 * k - 1; underR = 2 * k + 2; A = k; B = k + 1; }
        else { front = 2 * k - 2; back = 2 * k - 1; underL = 2 * k - 3; underR = 2 * k; A = k - 1; B = k; }
        this._setStatic(this.lEl, underL, 'l');
        this._setStatic(this.rEl, underR, 'r');
      } else {
        if (fwd) { front = k; underR = k + 1; A = k; B = k + 1; }
        else { front = k - 1; underR = k; A = k - 1; B = k; }
        back = -1;
        this._setStatic(this.rEl, underR, 'r');
      }

      const N = this.N, pw = this.pw, ph = this.ph, sw = pw / N;
      const leaf = el('pf-leaf');
      leaf.style.left = this.spineX + 'px';
      leaf.style.height = ph + 'px';
      const frontBox = this._box(front, 'r');
      const backBox = back >= 0 ? this._box(back, 'l') : '<div class="pf-pagebox l pf-blank"><div class="pf-gut"></div></div>';
      const strips = [];
      let parent = leaf;
      for (let i = 0; i < N; i++) {
        const s = el('pf-strip');
        s.style.width = sw + 'px';
        s.style.height = ph + 'px';
        const W = sw + 1;
        const f = el('pf-face pf-front');
        f.style.width = W + 'px';
        const fi = el('pf-inner');
        fi.style.left = (-i * sw) + 'px'; fi.style.width = pw + 'px'; fi.style.height = ph + 'px';
        fi.innerHTML = frontBox;
        const fs = el('pf-shade');
        f.append(fi, fs);
        const b = el('pf-face pf-back');
        b.style.width = W + 'px';
        const bi = el('pf-inner');
        bi.style.left = (-(pw - (i + 1) * sw - 1)) + 'px'; bi.style.width = pw + 'px'; bi.style.height = ph + 'px';
        bi.innerHTML = backBox;
        const bs = el('pf-shade');
        b.append(bi, bs);
        s.append(f, b);
        if (i === N - 1) { f.classList.add('pf-tip'); b.classList.add('pf-tip'); }
        parent.appendChild(s);
        parent = s;
        strips.push({ s, fs, bs });
      }
      this.book.appendChild(leaf);
      this.flip = { dir, A, B, leaf, strips };
    }

    _end(commit) {
      const f = this.flip;
      if (f) {
        f.leaf.remove();
        if (commit) this.cur += f.dir === 'next' ? 1 : -1;
        this.flip = null;
      }
      this.t = 0;
      this._showStatic();
      this._applyShift(this._shiftOf(this.cur));
      this._changed();
    }

    /* ---------- the physics-ish part ---------- */
    _render(t) {
      const f = this.flip;
      if (!f) return;
      this.t = t;
      const N = this.N, sw = this.pw / N, o = this.o;
      // bow: leads while lifting, trails while settling, always some curve mid-turn
      const c = o.curl * (0.55 * Math.sin(2 * Math.PI * t) + 0.45 * Math.sin(Math.PI * t));
      const per = -c / (N - 1);
      const nx = -0.45, nz = 0.89, K = 0.46 * o.shadow;
      let phi = 0, tip = 0;
      for (let i = 0; i < N; i++) {
        const d = i === 0 ? -180 * t : per;
        phi += d;
        const st = f.strips[i];
        st.s.style.transform = i === 0 ? 'rotateY(' + d.toFixed(3) + 'deg)'
          : 'translateX(' + sw.toFixed(3) + 'px) rotateY(' + d.toFixed(3) + 'deg)';
        const rad = phi * Math.PI / 180, sp = Math.sin(rad), cp = Math.cos(rad);
        tip += sw * cp;
        const lf = sp * nx + cp * nz;
        const lb = -sp * nx - cp * nz;
        st.fs.style.opacity = (K * (1 - clamp(lf / 0.95, 0, 1))).toFixed(3);
        st.bs.style.opacity = (K * (1 - clamp(lb / 0.95, 0, 1))).toFixed(3);
      }

      // shadow the leaf throws on the pages underneath
      const a = 0.55 * o.shadow * Math.pow(Math.sin(Math.PI * t), 0.6);
      const shw = this.pw * 0.32;
      const rc = this.rEl.lastChild;
      rc.style.background = tip > 0 && a > 0.005
        ? 'linear-gradient(to right, rgba(0,0,0,' + (a * 0.5).toFixed(3) + ') 0px, rgba(0,0,0,' + a.toFixed(3) + ') ' + tip.toFixed(1) + 'px, rgba(0,0,0,0) ' + (tip + shw).toFixed(1) + 'px)'
        : 'none';
      if (this.lEl) {
        const m = -tip;
        this.lEl.lastChild.style.background = tip < 0 && a > 0.005
          ? 'linear-gradient(to left, rgba(0,0,0,' + (a * 0.5).toFixed(3) + ') 0px, rgba(0,0,0,' + a.toFixed(3) + ') ' + m.toFixed(1) + 'px, rgba(0,0,0,0) ' + (m + shw).toFixed(1) + 'px)'
          : 'none';
      }
      if (this.double) this._applyShift(lerp(this._shiftOf(f.A), this._shiftOf(f.B), ease(t)));
    }

    /* ---------- animation ---------- */
    _animate(target, commit) {
      const from = this.t, d = Math.abs(target - from);
      const dur = Math.max(160, this.o.duration * Math.pow(d, 0.8));
      const t0 = performance.now();
      const step = now => {
        const p = clamp((now - t0) / dur, 0, 1);
        const e = ease(p);
        this._render(from + (target - from) * e);
        if (p < 1) this.anim = requestAnimationFrame(step);
        else { this.anim = null; this._end(commit); }
      };
      this.anim = requestAnimationFrame(step);
    }
    _cancel() {
      if (this.anim) { cancelAnimationFrame(this.anim); this.anim = null; }
      if (this.flip) this._end(false);
      this.drag = null;
    }

    /* ---------- input ---------- */
    _down(e) {
      if (e.button > 0 || this.anim || this.flip) return;
      if (e.target.closest && e.target.closest('button,input,select,a')) return;
      const inText = !!(e.target.closest && e.target.closest('.bc'));
      if (inText && e.pointerType !== 'touch') return;      // mouse in the text: let the browser select text; page turns start from the margins
      const r = this.book.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (y < 0 || y > this.ph || x < 0 || x > this.pw * (this.double ? 2 : 1)) return;
      let dir, startRel;
      if (this.double) {
        dir = x >= this.pw ? 'next' : 'prev';
        startRel = x - this.pw;
        if (dir === 'next') startRel = Math.max(startRel, this.pw * 0.05);
        else startRel = Math.min(startRel, -this.pw * 0.05);
      } else {
        dir = x < this.pw * 0.3 ? 'prev' : 'next';
        startRel = x;
      }
      if (!this._can(dir)) return;
      this.drag = { id: e.pointerId, dir, startX: e.clientX, startRel, started: false, hist: [], inText };
      try { this.stage.setPointerCapture(e.pointerId); } catch (_) {}
    }

    _tFor(dx) {
      const dg = this.drag, pw = this.pw;
      if (this.double) {
        return dg.dir === 'next' ? clamp(-dx / (dg.startRel + pw), 0, 1)
          : clamp(1 - dx / (pw - dg.startRel), 0, 1);
      }
      return dg.dir === 'next' ? clamp(-dx / (pw * 0.9), 0, 1) : clamp(1 - dx / (pw * 0.9), 0, 1);
    }

    _move(e) {
      const dg = this.drag;
      if (!dg || e.pointerId !== dg.id) return;
      const dx = e.clientX - dg.startX;
      if (!dg.started) {
        if (Math.abs(dx) < 6) return;
        if ((dg.dir === 'next') !== (dx < 0)) { this.drag = null; return; }  // wrong way: ignore
        dg.started = true;
        this._begin(dg.dir);
        this.stage.classList.add('pf-dragging');
      }
      const t = this._tFor(dx);
      this._render(t);
      const now = performance.now();
      dg.hist.push([now, t]);
      while (dg.hist.length > 2 && now - dg.hist[0][0] > 90) dg.hist.shift();
    }

    _up(e) {
      const dg = this.drag;
      if (!dg || e.pointerId !== dg.id) return;
      this.drag = null;
      this.stage.classList.remove('pf-dragging');
      try { this.stage.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!dg.started) { if (!dg.inText) this._auto(dg.dir); return; }   // a tap on text (touch) is not a page turn
      const h = dg.hist, t = this.t;
      let vt = 0;
      if (h.length > 1) { const a = h[0], b = h[h.length - 1]; vt = (b[1] - a[1]) / Math.max(1, b[0] - a[0]); }
      const fwd = dg.dir === 'next';
      const toward = fwd ? vt > 0.0008 : vt < -0.0008;
      const away = fwd ? vt < -0.0008 : vt > 0.0008;
      const commit = toward || (!away && (fwd ? t > 0.5 : t < 0.5));
      const target = commit ? (fwd ? 1 : 0) : (fwd ? 0 : 1);
      this._animate(target, commit);
    }

    _key(e) {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (this.o.canKey && !this.o.canKey()) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') this.next();
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') this.prev();
    }
  }

  global.PageFlip = PageFlip;
})(window);
