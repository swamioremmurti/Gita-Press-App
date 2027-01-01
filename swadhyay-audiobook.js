/* Swadhyay audio books: /audiobooks (list), /audiobooks/<book> (chapters and summaries), /audiobooks/<book>/<n> (reader).

   One <audio> element lives for the whole session, so a chapter keeps playing while the visitor moves about the site
   (a mini player follows them). The catalogue is swadhyay-audiobook-data.js (made by tools/build_audiobook.js); each
   chapter's lines and their times are fetched when it is opened, and the line being read is highlighted.

   Kept in this browser: where each chapter was left, the last one played, bookmarks, favourites, speed, text size and
   theme (localStorage swadhyay_abk_v1); downloaded recordings (Cache Storage swadhyay-abk-v1), which play without a
   connection while the site is open.

   Public API (window.SwadhyayAudiobook): pageHtml(), mount(ctx), pause(), stop(), books(). */
(function () {
  "use strict";

  var BOOKS = window.SWADHYAY_AUDIOBOOKS || [];
  var BY_SLUG = {};
  BOOKS.forEach(function (b) { BY_SLUG[b.slug] = b; });

  var LS = "swadhyay_abk_v1", CACHE = "swadhyay-abk-v1";
  var RATES = [0.75, 0.85, 1, 1.25, 1.5];
  var SIZES = [16, 18, 20, 23, 26, 30];
  var canKeep = !!(window.caches && window.fetch);

  var ctx = { tx: null, toast: null, navigate: null, bookUrl: null, segs: [], params: null };
  function T(hi, en) { return ctx.tx ? ctx.tx(hi, en) : hi; }
  function toast(m) { if (ctx.toast) ctx.toast(m); }

  /* ---------------- saved state ---------------- */
  function readStore() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(LS)); } catch (e) {}
    s = s || {};
    s.pos = s.pos || {}; s.books = s.books || {}; s.marks = s.marks || []; s.fav = s.fav || [];
    s.rate = +s.rate || 1; s.size = +s.size || 18; s.theme = s.theme || "";
    return s;
  }
  var store = readStore();
  function save() { try { localStorage.setItem(LS, JSON.stringify(store)); } catch (e) {} }

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clock(sec) {
    sec = Math.max(0, Math.floor(isFinite(sec) ? sec : 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return (h ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }
  function span(sec) {
    var m = Math.round(sec / 60), h = Math.floor(m / 60);
    return (h ? h + " " + T("घंटे", "h") + " " : "") + (m % 60) + " " + T("मिनट", "min");
  }
  function mb(bytes) { return (bytes / 1048576).toFixed(1) + " MB"; }
  function media(path) { return window.swadhyayMedia ? window.swadhyayMedia(path) : path; }

  function track(book, n, sum) {
    var ch = book && book.chapters[n];
    if (!ch) return null;
    var f = sum ? ch.sum : ch.full;
    return f ? { book: book, n: n, sum: !!sum, ch: ch, dur: f.dur, size: f.size, url: media(book.audioBase + f.file) } : null;
  }
  function keyOf(t) { return t.book.slug + "/" + t.n + (t.sum ? "/s" : ""); }
  function numberOf(book, n) { var c = book.chapters[n]; return c.num === undefined ? n : c.num; }
  /* what one part of a book is called: लेख, unless the book says otherwise (पत्र) */
  function unitOf(book) { return book.unit || "लेख"; }
  function chapterName(book, n) { var k = numberOf(book, n); return k ? T(unitOf(book) + " ", "Chapter ") + k : book.chapters[n].title; }
  function numbered(book, n) { var k = numberOf(book, n); return (k ? k + ". " : "") + book.chapters[n].title; }
  function chapterCount(book) { return book.chapters.filter(function (c) { return numberOf(book, c.n) > 0; }).length; }
  function totalSeconds(book) { return book.chapters.reduce(function (s, c) { return s + (c.full ? c.full.dur : 0); }, 0); }
  function urlOf(book, n, sum) {
    return "/audiobooks/" + book.slug + (n === undefined ? "" : "/" + n) + (sum ? "?saar=1" : "");
  }

  var I = (function () {
    function s(d, extra) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + ">" + d + "</svg>"; }
    function f(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">' + d + "</svg>"; }
    function ten(path) { return s(path + '<text x="12" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor" stroke="none">10</text>'); }
    return {
      play: f('<path d="M8 5.2v13.6a1 1 0 0 0 1.52.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2z"/>'),
      pause: f('<rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/>'),
      prev: f('<path d="M6 5h2v14H6zM19 5.6v12.8a.8.8 0 0 1-1.25.66L9 12.66a.8.8 0 0 1 0-1.32l8.75-6.4A.8.8 0 0 1 19 5.6z"/>'),
      next: f('<path d="M16 5h2v14h-2zM5 5.6v12.8a.8.8 0 0 0 1.25.66L15 12.66a.8.8 0 0 0 0-1.32L6.25 4.94A.8.8 0 0 0 5 5.6z"/>'),
      back10: ten('<path d="M12 4a8 8 0 1 1-7.4 5"/><path d="M4.2 4.5l.4 4.7 4.6-.6"/>'),
      fwd10: ten('<path d="M12 4a8 8 0 1 0 7.400 5"/><path d="M19.800 4.500l-.4 4.700-4.600-.6"/>'),
      back: s('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
      list: s('<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>'),
      book: s('<path d="M12 6c-2-1.600-4.600-2-8-1.500v14c3.400-.5 6-.1 8 1.500 2-1.600 4.600-2 8-1.500v-14C16.600 4 14 4.400 12 6zM12 6v14"/>'),
      doc: s('<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5"/>'),
      down: s('<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>'),
      done: s('<circle cx="12" cy="12" r="9"/><path d="M8 12.500l2.700 2.700L16 9.500"/>'),
      share: s('<path d="M12 15V4M8.500 7L12 3.500 15.500 7M7 11H5v10h14V11h-2"/>'),
      heart: s('<path d="M12 20l-7.200-7A4.600 4.600 0 0 1 12 7.400 4.600 4.600 0 0 1 19.200 13z"/>'),
      headset: s('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="4" y="13.500" width="4" height="6.500" rx="1.500"/><rect x="16" y="13.500" width="4" height="6.500" rx="1.500"/>'),
      chat: s('<path d="M4 5h16v11H10l-5 4v-4H4z"/>'),
      note: s('<path d="M9 18V6l10-2v11"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="15" r="2.500"/>'),
      moon: s('<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>'),
      mark: s('<path d="M7 4h10v17l-5-3.500L7 21z"/>'),
      dots: f('<circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>'),
      up: s('<path d="M6 15l6-6 6 6"/>'),
      home: s('<path d="M4 11l8-7 8 7M6 9.500V20h12V9.500M10 20v-5h4v5"/>'),
      search: s('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L21 21"/>'),
      user: s('<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>'),
      full: s('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
      close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
      chev: s('<path d="M6 9l6 6 6-6"/>'),
      unfull: s('<path d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5"/>'),
      gear: s('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
      more: f('<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>')
    };
  })();
  function btn(act, icon, label, cls, data) {
    return '<button type="button" class="' + (cls || "abk-ib") + '" data-abk="' + act + '" aria-label="' + esc(label) + '" title="' + esc(label) + '"' + (data || "") + ">" + icon + "</button>";
  }

  /* ---------------- the player ---------------- */
  var audio = new Audio();
  audio.preload = "metadata";
  var cur = null;            // the loaded track
  var loadToken = 0, seekTo = 0, lastSaved = 0, blobUrl = null;
  var ui = { sheet: "", focus: false, tune: false, dlTab: "done", detailTab: "full", cat: "", author: "", scrolledAt: 0, line: -1 };

  function playing() { return !!cur && !audio.paused && !audio.ended; }

  function remember() {
    if (!cur) return;
    var t = Math.floor(audio.currentTime || 0), k = keyOf(cur);
    if (seekTo) t = Math.floor(seekTo);                    // not yet moved to where it was left: keep that
    if (t > 1 && t < cur.dur - 3) store.pos[k] = t; else delete store.pos[k];
    store.books[cur.book.slug] = { n: cur.n, sum: cur.sum };
    store.last = { slug: cur.book.slug, n: cur.n, sum: cur.sum, at: Date.now() };
    save();
  }

  /* the other sounds of the site stop when a chapter starts, so two voices are never heard at once */
  function quietOthers() {
    var A = window.SwadhyayAudio, S = window.SwadhyayShlokaAudio;
    if (A && A.stop) A.stop();
    if (S && S.stop) S.stop();
  }

  function releaseBlob() { if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; } }

  /* loads a track; `opts.at` starts there, otherwise where it was left */
  function load(t, opts) {
    opts = opts || {};
    var same = cur && keyOf(cur) === keyOf(t);
    if (same) {
      if (opts.at !== undefined) { seekTo = 0; audio.currentTime = opts.at; }
      if (opts.play) start();
      return;
    }
    remember();
    cur = t;
    ui.line = -1;
    var token = ++loadToken;
    seekTo = opts.at !== undefined ? opts.at : (store.pos[keyOf(t)] || 0);
    audio.pause();
    releaseBlob();
    function use(src) {
      if (token !== loadToken) return;
      audio.src = src;
      audio.playbackRate = store.rate;
      if (opts.play) start();
    }
    if (kept[t.url]) {
      caches.open(CACHE).then(function (c) { return c.match(t.url); }).then(function (r) {
        return r ? r.blob() : null;
      }).then(function (b) {
        if (token !== loadToken) return;
        if (b) { blobUrl = URL.createObjectURL(b); use(blobUrl); } else use(t.url);
      }, function () { use(t.url); });
    } else use(t.url);       // set in the same tap, so the browser allows it to start
    setMediaSession(t);
    sync();
  }
  function start() {
    quietOthers();
    var p = audio.play();
    if (p && p.catch) p.catch(function (e) {
      if (e && e.name !== "NotAllowedError" && e.name !== "AbortError") toast(T("यह रिकॉर्डिंग चलाई नहीं जा सकी", "This recording could not be played"));
      sync();
    });
  }
  function toggle() {
    if (!cur) return;
    if (audio.paused) start(); else audio.pause();
  }
  function seek(sec) {
    if (!cur) return;
    seekTo = 0;
    if (audio.readyState < 1) seekTo = sec;
    else audio.currentTime = Math.max(0, Math.min(cur.dur - 0.2, sec));
    progress();
  }
  function step(dir, play) {
    if (!cur) return;
    var n = cur.n + dir;
    while (cur.book.chapters[n] && !track(cur.book, n, cur.sum)) n += dir;
    var t = track(cur.book, n, cur.sum);
    if (t) go(t, { play: play === undefined ? playing() : play });
  }
  /* switches to a track from inside the reader: the address follows without adding to the history */
  function go(t, opts) {
    load(t, opts);
    if (onReader()) {
      try { history.replaceState(null, "", urlOf(t.book, t.n, t.sum)); } catch (e) {}
      ctx.segs = ["audiobooks", t.book.slug, String(t.n)];
      renderReader(t);
    } else sync();
  }
  function stop() {
    remember();
    loadToken++;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    releaseBlob();
    cur = null;
    sync();
  }
  function cycleRate() { setRate(RATES[(RATES.indexOf(store.rate) + 1) % RATES.length]); }
  function setRate(r) { store.rate = r; audio.playbackRate = r; save(); sync(); if (ui.sheet === "settings") renderSheet(); }

  audio.addEventListener("loadedmetadata", function () {
    audio.playbackRate = store.rate;
    if (seekTo > 0 && seekTo < audio.duration) audio.currentTime = seekTo;
    seekTo = 0;
    progress();
  });
  audio.addEventListener("timeupdate", function () {
    progress();
    if (Math.abs(audio.currentTime - lastSaved) > 5) { lastSaved = audio.currentTime; if (!audio.paused) remember(); }
  });
  audio.addEventListener("play", function () { quietOthers(); sync(); });
  audio.addEventListener("pause", function () { remember(); sync(); });
  audio.addEventListener("ended", function () {
    delete store.pos[keyOf(cur)]; save();
    var t = track(cur.book, cur.n + 1, cur.sum);
    if (t) go(t, { play: true, at: 0 }); else sync();
  });
  audio.addEventListener("error", function () {
    if (cur && audio.getAttribute("src")) toast(T("यह रिकॉर्डिंग चलाई नहीं जा सकी", "This recording could not be played"));
    sync();
  });
  window.addEventListener("pagehide", remember);
  document.addEventListener("swadhyay-audio-state", function () {      // the bhajan player started: the audio book gives way
    var A = window.SwadhyayAudio;
    if (cur && A && A.isActive && A.isActive()) stop();
  });

  function setMediaSession(t) {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: numbered(t.book, t.n) + (t.sum ? " — " + T("सारांश", "Summary") : ""), artist: t.book.author, album: t.book.title,
        artwork: [{ src: new URL(media(t.book.cover), document.baseURI).href }]
      });
      var h = navigator.mediaSession;
      h.setActionHandler("play", start);
      h.setActionHandler("pause", function () { audio.pause(); });
      h.setActionHandler("previoustrack", function () { step(-1); });
      h.setActionHandler("nexttrack", function () { step(1); });
      h.setActionHandler("seekbackward", function () { seek(audio.currentTime - 10); });
      h.setActionHandler("seekforward", function () { seek(audio.currentTime + 10); });
    } catch (e) {}
  }

  /* ---------------- downloads ---------------- */
  var kept = {};            // url -> true once the recording is stored on the device
  var loading = {};         // url -> { got, size, ctl, key }
  function scanKept() {
    if (!canKeep) return;
    caches.open(CACHE).then(function (c) { return c.keys(); }).then(function (reqs) {
      var have = {};
      reqs.forEach(function (r) { have[r.url] = true; });
      BOOKS.forEach(function (b) {
        b.chapters.forEach(function (ch) {
          [false, true].forEach(function (sum) {
            var t = track(b, ch.n, sum);
            if (t && have[new URL(t.url, document.baseURI).href]) kept[t.url] = true;
          });
        });
      });
      paintDownloads();
    }, function () {});
  }
  function download(t) {
    if (!canKeep) { toast(T("इस ब्राउज़र में डाउनलोड की सुविधा नहीं है", "Downloads are not available in this browser")); return; }
    if (kept[t.url] || loading[t.url]) return;
    var job = loading[t.url] = { got: 0, size: t.size, key: keyOf(t), ctl: window.AbortController ? new AbortController() : null };
    paintDownloads();
    var type = "audio/mpeg";
    fetch(t.url, job.ctl ? { signal: job.ctl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      type = r.headers.get("content-type") || type;
      if (!r.body || !r.body.getReader) return r.arrayBuffer().then(function (a) { return [a]; });
      var reader = r.body.getReader(), parts = [];
      return (function pump() {
        return reader.read().then(function (x) {
          if (x.done) return parts;
          parts.push(x.value);
          job.got += x.value.byteLength;
          paintDownloads(true);
          return pump();
        });
      })();
    }).then(function (parts) {
      var blob = new Blob(parts, { type: type });
      if (blob.size < t.size) throw new Error("incomplete");
      return caches.open(CACHE).then(function (c) { return c.put(t.url, new Response(blob, { headers: { "content-type": type } })); });
    }).then(function () {
      delete loading[t.url];
      kept[t.url] = true;
      paintDownloads();
    }, function (e) {
      delete loading[t.url];
      if (!e || e.name !== "AbortError") toast(T("डाउनलोड पूरा नहीं हुआ", "The download did not finish"));
      paintDownloads();
    });
  }
  function removeDownload(t) {
    caches.open(CACHE).then(function (c) { return c.delete(t.url); }).then(function () {
      delete kept[t.url];
      paintDownloads();
    });
  }
  function trackFromKey(key) {
    var p = String(key || "").split("/");
    return track(BY_SLUG[p[0]], +p[1], p[2] === "s");
  }
  function downloadButton(t) {
    var job = loading[t.url], data = ' data-key="' + esc(keyOf(t)) + '"';
    if (job) {
      var pct = Math.round(job.got / job.size * 100);
      return btn("dl-cancel", '<span class="abk-ring" style="--p:' + pct + '"></span>', T("डाउनलोड रोकें", "Stop download"), "abk-dl", data);
    }
    if (kept[t.url]) return btn("dl-remove", I.done, T("डाउनलोड हटाएँ", "Remove download"), "abk-dl is-done", data);
    return btn("dl", I.down, T("डाउनलोड करें", "Download") + " (" + mb(t.size) + ")", "abk-dl", data);
  }
  var painting = false;
  function paintDownloads(soon) {
    if (soon) {                                           // while bytes arrive: at most a few times a second
      if (painting) return;
      painting = true;
      setTimeout(function () { painting = false; paintDownloads(); }, 250);
      return;
    }
    Array.prototype.forEach.call(document.querySelectorAll("[data-abk-dl]"), function (el) {
      var t = trackFromKey(el.getAttribute("data-abk-dl"));
      if (t) el.innerHTML = downloadButton(t);
    });
    if (ui.sheet === "downloads") renderSheet();
  }

  /* ---------------- pages ---------------- */
  function root() { return document.querySelector("[data-abk-view]"); }
  function onReader() { return !!document.querySelector(".abk-reader"); }

  function coverImg(book, cls) { return '<img class="' + cls + '" src="' + esc(media(book.cover)) + '" alt="' + esc(book.title) + '" loading="lazy">'; }

  /* one name per author, whether or not a book gives the honorific */
  function authorOf(b) { return String(b.author || "").replace(/^श्रद्धेय\s+/, ""); }

  function homeHtml() {
    var cats = [];
    BOOKS.forEach(function (b) { if (cats.indexOf(b.category) === -1) cats.push(b.category); });
    var authors = [], count = {};
    BOOKS.forEach(function (b) {
      var a = authorOf(b);
      if (!a) return;
      if (!count[a]) { authors.push(a); count[a] = 0; }
      count[a]++;
    });
    authors.sort(function (x, y) { return count[y] - count[x]; });
    var shown = BOOKS.filter(function (b) { return (!ui.cat || b.category === ui.cat) && (!ui.author || authorOf(b) === ui.author); });
    var html = "";

    var l = store.last, t = l && track(BY_SLUG[l.slug], l.n, l.sum);
    if (t) {
      var at = store.pos[keyOf(t)] || 0;
      html += '<h2 class="abk-h">' + esc(T("आगे सुनें", "Continue listening")) + "</h2>" +
        '<a class="abk-continue" href="' + urlOf(t.book, t.n, t.sum) + '">' + coverImg(t.book, "abk-thumb") +
        '<span class="abk-grow"><b>' + esc(t.book.title) + "</b><small>" + esc(numbered(t.book, t.n)) + (t.sum ? " · " + esc(T("सारांश", "Summary")) : "") + "</small>" +
        '<span class="abk-bar"><i style="width:' + Math.min(100, at / t.dur * 100) + '%"></i></span></span><span class="abk-round">' + I.play + "</span></a>";
    }

    html += '<h2 class="abk-h">' + esc(T("लोकप्रिय ऑडियो पुस्तकें", "Audio books")) +
      ' <span class="abk-count">(' + shown.length + (shown.length === BOOKS.length ? "" : " / " + BOOKS.length) + ")</span></h2>" +
      (authors.length > 1 ? '<div class="abk-chips abk-authors" role="group" aria-label="' + esc(T("लेखक", "Author")) + '">' +
        [""].concat(authors).map(function (a) {
          var label = (a || T("सभी लेखक", "All authors")) + " (" + (a ? count[a] : BOOKS.length) + ")";
          return btn("author", esc(label), label, "abk-chip" + (ui.author === a ? " is-on" : ""), ' data-author="' + esc(a) + '"');
        }).join("") + "</div>" : "") +
      '<div class="abk-cards">' + shown.map(function (b) {
        return '<a class="abk-card" href="' + urlOf(b) + '">' + coverImg(b, "abk-card-cover") +
          (b.pending ? '<span class="abk-tag">' + esc(T("सारांश बाकी", "Summaries pending")) + "</span>" : "") +
          "<b>" + esc(b.title) + "</b><small>" + chapterCount(b) + " " + esc(T(unitOf(b), "chapters")) + " · " + esc(span(totalSeconds(b))) + "</small></a>";
      }).join("") + "</div>";
    if (!BOOKS.length) html += '<p class="abk-empty">' + esc(T("ऑडियो पुस्तकें शीघ्र ही जोड़ी जाएँगी।", "Audio books will be added soon.")) + "</p>";

    html += '<h2 class="abk-h">' + esc(T("श्रेणियाँ", "Categories")) + '</h2><div class="abk-chips">' +
      [""].concat(cats).map(function (c) {
        return btn("cat", esc(c || T("सभी", "All")), c || T("सभी", "All"), "abk-chip" + (ui.cat === c ? " is-on" : ""), ' data-cat="' + esc(c) + '"');
      }).join("") + "</div>";
    return html;
  }

  function rowHtml(book, n, sum) {
    var t = track(book, n, sum);
    if (!t) return "";
    var on = cur && keyOf(cur) === keyOf(t);
    var title = book.chapters[n].title;
    return '<li class="abk-row' + (on ? " is-current" : "") + (on && playing() ? " is-playing" : "") + '">' +
      '<button type="button" class="abk-row-main" data-abk="open" data-key="' + esc(keyOf(t)) + '">' +
      '<span class="abk-round soft">' + (sum ? I.doc : on && playing() ? I.pause : I.play) + '<span class="abk-eq" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
      '<span class="abk-grow"><span class="abk-name"><b>' + esc(title) + "</b></span>" +
      '<em class="abk-nowline">' + nowText(on) + "</em></span>" +
      '<span class="abk-time">' + clock(t.dur) + "</span></button>" +
      '<span class="abk-rowdl" data-abk-dl="' + esc(keyOf(t)) + '">' + downloadButton(t) + "</span></li>";
  }
  function nowText(on) {
    return on ? I.play + "<span>" + esc(playing() ? T("अब चल रहा है…", "Now playing…") : T("रुका हुआ", "Paused")) + "</span>" : "";
  }

  function detailHtml(book) {
    var hasSum = book.chapters.some(function (c) { return c.sum; });   // some books have no summaries
    var mem = store.books[book.slug], sum = hasSum && ui.detailTab === "sum";
    var resume = mem && track(book, mem.n, mem.sum);
    var fav = store.fav.indexOf(book.slug) !== -1;
    var marks = store.marks.filter(function (m) { return m.slug === book.slug; });
    return '<div class="abk-topline">' +
      '<a class="abk-ib" href="/audiobooks" aria-label="' + esc(T("वापस", "Back")) + '">' + I.back + "</a><span class=\"abk-grow\"></span>" +
      btn("downloads", I.down, T("डाउनलोड", "Downloads")) +
      btn("share", I.share, T("साझा करें", "Share"), "abk-ib", ' data-slug="' + esc(book.slug) + '"') +
      btn("fav", I.heart, T("पसंदीदा", "Favourite"), "abk-ib" + (fav ? " is-on" : ""), ' data-slug="' + esc(book.slug) + '" aria-pressed="' + fav + '"') +
      "</div>" +
      '<div class="abk-hero">' + coverImg(book, "abk-hero-cover") + "<div><h1>" + esc(book.title) + '</h1><p class="abk-author">' + esc(book.author) + "</p>" +
      '<p class="abk-fact">' + I.headset + esc(T("ऑडियो पुस्तक", "Audio book")) + "</p>" +
      '<p class="abk-fact">' + I.book + chapterCount(book) + " " + esc(T(unitOf(book), "chapters")) + "</p>" +
      '<p class="abk-fact">' + I.list + esc(T("कुल अवधि: ", "Length: ") + span(totalSeconds(book))) + "</p></div></div>" +
      '<button type="button" class="abk-cta" data-abk="resume" data-slug="' + esc(book.slug) + '">' + I.play +
      esc(resume ? T("आगे सुनें · ", "Continue · ") + chapterName(book, resume.n) : T("सुनना प्रारम्भ करें", "Start listening")) + "</button>" +
      '<h2 class="abk-h abk-listhead">' + esc(T(unitOf(book) + " सूची", "Chapters")) + "</h2>" +
      (hasSum ? '<div class="abk-tabs abk-listtabs" role="tablist">' +
      btn("dtab", esc(T(unitOf(book), "Chapters")), T(unitOf(book), "Chapters"), "abk-tab" + (sum ? "" : " is-on"), ' data-tab="full"') +
      btn("dtab", esc(T("सारांश", "Summaries")), T("सारांश", "Summaries"), "abk-tab" + (sum ? " is-on" : ""), ' data-tab="sum"') +
      "</div>" : "") +
      '<ul class="abk-list">' + book.chapters.map(function (c) { return rowHtml(book, c.n, sum); }).join("") + "</ul>" +
      (marks.length ? '<h2 class="abk-h">' + esc(T("बुकमार्क", "Bookmarks")) + '</h2><ul class="abk-list">' + marks.map(function (m) {
        return '<li class="abk-row"><button type="button" class="abk-row-main" data-abk="mark-open" data-at="' + m.at + '">' +
          '<span class="abk-round soft">' + I.mark + '</span><span class="abk-grow"><b>' + esc(numbered(book, m.n)) + (m.sum ? " · " + esc(T("सारांश", "Summary")) : "") +
          "</b><small>" + esc(m.text) + '</small></span><span class="abk-time">' + clock(m.t) + "</span></button>" +
          btn("mark-remove", I.close, T("बुकमार्क हटाएँ", "Remove bookmark"), "abk-dl", ' data-at="' + m.at + '"') + "</li>";
      }).join("") + "</ul>" : "");
  }

  /* ---------------- the reader ---------------- */
  var lines = [], textCache = {};
  function themeName() {
    return store.theme || (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
  }

  function readerHtml(t) {
    var book = t.book, readUrl = ctx.bookUrl && ctx.bookUrl(book.bookFile);
    return '<div class="abk-reader abk-th-' + themeName() + (ui.focus ? " is-focus" : "") + '" style="--abk-size:' + store.size + 'px">' +
      '<div class="abk-rtop"><a class="abk-ib" href="' + urlOf(book) + '" aria-label="' + esc(T("वापस", "Back")) + '">' + I.back + "</a>" +
      "<h1>" + esc(book.title) + "</h1>" +
      (readUrl ? '<a class="abk-ib abk-wide" href="' + readUrl + '" aria-label="' + esc(T("पुस्तक पढ़ें", "Read the book")) + '" title="' + esc(T("पुस्तक पढ़ें", "Read the book")) + '">' + I.book + "</a>" : "") +
      btn("playlist", I.list, T("प्ले लिस्ट", "Playlist"), "abk-ib abk-wide") +
      btn("mark", I.mark, T("बुकमार्क लगाएँ", "Bookmark this line"), "abk-ib abk-narrow") +
      btn("more", I.dots, T("और विकल्प", "More"), "abk-ib abk-narrow", ' aria-haspopup="true" aria-expanded="false"') + "</div>" +
      '<div class="abk-rhead"><div class="abk-tabs" role="tablist">' +
      btn("rtab", I.headset + esc(T(unitOf(book), "Chapter")), T(unitOf(book), "Chapter"), "abk-tab" + (t.sum ? "" : " is-on"), ' data-tab="full"' + (t.ch.full ? "" : " disabled")) +
      btn("rtab", I.doc + esc(T("सारांश", "Summary")), T("सारांश", "Summary"), "abk-tab" + (t.sum ? " is-on" : ""), ' data-tab="sum"' + (t.ch.sum ? "" : " disabled")) +
      "</div><span class=\"abk-sep\" aria-hidden=\"true\"></span>" +
      '<select class="abk-select" aria-label="' + esc(T(unitOf(book) + " चुनें", "Choose a chapter")) + '">' + book.chapters.map(function (c) {
        if (!track(book, c.n, t.sum)) return "";
        return '<option value="' + c.n + '"' + (c.n === t.n ? " selected" : "") + ">" + esc(numbered(book, c.n)) + "</option>";
      }).join("") + "</select></div>" +
      '<div class="abk-text" data-abk-text><p class="abk-empty">' + esc(T("पाठ लोड हो रहा है…", "Loading…")) + "</p></div>" +
      '<div class="abk-player' + (ui.tune ? " is-tune" : "") + '">' +
      '<div class="abk-pinfo">' + coverImg(book, "abk-pcover") + '<span class="abk-grow"><b>' + esc((numberOf(book, t.n) ? chapterName(book, t.n) + " : " : "") + t.ch.title) + "</b><small>" +
      esc(book.title + (t.sum ? " · " + T("सारांश", "Summary") : "")) + "</small></span></div>" +
      '<div class="abk-seekrow"><span class="abk-now">0:00</span><span class="abk-slash">/</span><span class="abk-total">' + clock(t.dur) + "</span>" +
      '<input type="range" class="abk-seek" min="0" max="1000" value="0" aria-label="' + esc(T("समय", "Seek")) + '">' + btn("focus", I.unfull, T("पूर्ण स्क्रीन से बाहर", "Exit full screen"), "abk-ib abk-unfull") + "</div>" +
      '<div class="abk-ctrls">' +
      btn("playlist", I.list, T("प्ले लिस्ट", "Playlist"), "abk-sq abk-narrow") +
      btn("back10", I.back10, "-10s") +
      btn("prev", I.prev, T("पिछला " + unitOf(book), "Previous chapter")) +
      btn("toggle", playing() ? I.pause : I.play, T("चलाएँ या रोकें", "Play or pause"), "abk-main") +
      btn("next", I.next, T("अगला " + unitOf(book), "Next chapter")) +
      btn("fwd10", I.fwd10, "+10s") +
      btn("tune", ui.tune ? I.close : I.gear, T("सेटिंग्स", "Settings"), "abk-sq abk-narrow", ' aria-expanded="' + !!ui.tune + '"') + "</div>" +
      tuneHtml() +
      '<div class="abk-tools">' +
      btn("rate", '<b data-abk-rate>' + store.rate + "×</b>", T("गति", "Speed"), "abk-sq") +
      btn("settings", "<b>Aa</b>", T("सेटिंग्स", "Settings"), "abk-sq") +
      btn("theme", I.moon, T("गहरा / प्रकाश", "Dark / light"), "abk-sq") +
      btn("mark", I.mark, T("बुकमार्क लगाएँ", "Bookmark this line"), "abk-sq abk-wide") +
      btn("focus", I.full, T("पूरा पर्दा", "Full screen"), "abk-sq") +
      btn("more", I.more, T("और विकल्प", "More"), "abk-sq abk-wide", ' aria-haspopup="true" aria-expanded="false"') +
      "</div></div>" +
      '<div class="abk-menu" hidden></div></div>';
  }
  /* a phone keeps speed, text size and theme behind the gear, each a list to pick from */
  function tuneHtml() {
    function drop(name, face, text, now, options) {
      return '<label class="abk-drop">' + face + "<span>" + esc(text) + "</span>" + I.chev +
        '<select class="abk-pick" data-pick="' + name + '" aria-label="' + esc(text) + '">' + options.map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === now ? " selected" : "") + ">" + esc(o[1]) + "</option>";
        }).join("") + "</select></label>";
    }
    var names = [T("छोटा", "Small"), T("सामान्य", "Normal"), T("बड़ा", "Large"), T("और बड़ा", "Larger"), T("बहुत बड़ा", "Very large"), T("सबसे बड़ा", "Largest")];
    return '<div class="abk-tune">' +
      drop("rate", "<b data-abk-rate>" + store.rate + "×</b>", T("गति", "Speed"), store.rate, RATES.map(function (r) { return [r, r + "×"]; })) +
      drop("size", "<b>Aa</b>", T("पाठ आकार", "Text size"), store.size, SIZES.map(function (z, i) { return [z, names[i]]; })) +
      drop("theme", I.moon, T("थीम", "Theme"), themeName(), [["light", T("प्रकाश", "Light")], ["dark", T("गहरा", "Dark")], ["sepia", T("सेपिया", "Sepia")]]) +
      "</div>";
  }

  function closeMenu() {
    var menu = document.querySelector(".abk-menu");
    if (!menu || menu.hidden) return false;
    menu.hidden = true;
    expanded(false);
    return true;
  }
  function expanded(on) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-abk="more"]'), function (b) { b.setAttribute("aria-expanded", String(on)); });
  }
  function toggleMenu() {
    if (closeMenu() || !cur) return;
    var menu = document.querySelector(".abk-menu");
    if (!menu) return;
    var key = ' data-key="' + esc(keyOf(cur)) + '"', readUrl = ctx.bookUrl && ctx.bookUrl(cur.book.bookFile);
    function item(act, icon, label, data, cls) {
      return '<button type="button" class="abk-menu-item' + (cls ? " " + cls : "") + '" data-abk="' + act + '"' + (data || "") + ">" + icon + "<span>" + esc(label) + "</span></button>";
    }
    menu.innerHTML = item("playlist", I.list, T("प्ले लिस्ट", "Playlist")) +
      (kept[cur.url] ? item("dl-remove", I.done, T("डाउनलोड हटाएँ", "Remove download"), key)
        : item("dl", I.down, T("यह " + unitOf(cur.book) + " डाउनलोड करें", "Download this chapter") + " (" + mb(cur.size) + ")", key)) +
      item("downloads", I.headset, T("सभी डाउनलोड", "All downloads")) +
      item("share", I.share, T("साझा करें", "Share"), ' data-slug="' + esc(cur.book.slug) + '"') +
      item("focus", I.full, T("पूर्ण स्क्रीन", "Full screen"), "", "abk-narrow") +
      (readUrl ? '<a class="abk-menu-item" href="' + readUrl + '">' + I.book + "<span>" + esc(T("पुस्तक पढ़ें", "Read the book")) + "</span></a>" : "");
    menu.hidden = false;
    expanded(true);
  }

  /* the spoken lines as paragraphs, each line in its own span */
  function paragraphs(cls, list, from) {
    var html = "", open = false;
    (list || lines).forEach(function (l, i) {
      if (i < (from || 0)) return;
      if (l[2] || !open) { html += (open ? "</p>" : "") + (cls ? '<p class="' + cls + '">' : "<p>"); open = true; }
      html += '<span class="abk-l" data-i="' + i + '">' + esc(l[1]) + "</span> ";
    });
    return html + (open ? "</p>" : "");
  }
  /* a summary is set like the book's own prose (master.css: Heading, Normal) */
  function summaryPage(t, list) {
    var name = T("सारांश", "Summary") + (numberOf(t.book, t.n) ? " " + numberOf(t.book, t.n) : "") + " – ";
    // a recording opens by saying "अध्याय सार।" and the title: the heading stands for those two lines
    var opens = list.length > 1 && /सार।$/.test(list[0][1]);
    function said(i, text) { return '<span class="abk-l" data-i="' + i + '">' + esc(text) + "</span>"; }
    return '<p class="Heading">' + (opens ? said(0, name) + said(1, list[1][1]) : esc(name + t.ch.title)) + "</p>" +
      paragraphs("Normal", list, opens ? 2 : 0);
  }

  function renderReader(t) {
    var el = root();
    if (!el) return;
    el.innerHTML = readerHtml(t);
    ui.line = -1; ui.scrolledAt = 0; lines = [];
    var box = el.querySelector("[data-abk-text]");
    var url = "assets/data/audiobooks/" + t.book.slug + "/" + t.ch.text;
    var want = textCache[url] || (textCache[url] = fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }));
    want.then(function (d) {
      if (!box.isConnected) return;
      if (!t.sum && d.page) return showPage(box, d.page, d.full || [], false);
      if (t.sum) return showPage(box, summaryPage(t, d.summary || []), d.summary || [], true);
      lines = d.full || [];                  // a chapter not found in the book file: just the spoken lines
      box.innerHTML = paragraphs("");
      box.addEventListener("wheel", handScroll, { passive: true });
      box.addEventListener("touchmove", handScroll, { passive: true });
      progress();
    }, function () {
      delete textCache[url];
      if (box.isConnected) box.innerHTML = '<p class="abk-empty">' + esc(T("पाठ लोड नहीं हो सका — सुन सकते हैं।", "The text could not be loaded; the audio still plays.")) + "</p>";
    });
    sync();
  }
  function handScroll() { ui.scrolledAt = Date.now(); }

  /* ---------------- the chapter as it stands in the book ----------------
     A frame, so that the books' master.css (which styles bare tags) stays away from the rest of the site, as in the reader. */
  var PAGE_BG = { light: "#fdf6ec", sepia: "#f1e2c3", dark: "#121212" };
  function frameDoc() {
    var f = document.querySelector(".abk-reader .abk-bookframe");
    return f && f.contentDocument && f.contentDocument.body ? f.contentDocument : null;
  }
  /* theme and text size, also when they change while the page is open */
  function paintPage() {
    var doc = frameDoc();
    if (!doc) return;
    doc.documentElement.className = "th-" + themeName();
    doc.body.style.fontSize = Math.round(store.size * (window.innerWidth < 700 ? 1 : 1.2) * 10) / 10 + "px";    // book text is already set large
    if (window.SwadhyayVerseFit && doc.__vfInit) window.SwadhyayVerseFit.fit(doc);
  }
  /* marked: the lines are already in their spans (a summary); otherwise they are looked for on the book's page */
  function showPage(box, html, list, marked) {
    var dir = (window.SWADHYAY_CDN && window.SWADHYAY_CDN.books) || "Gita Press Books/Gita Press Books/";
    var base = new URL(dir.replace(/\/?$/, "/"), document.baseURI).href;
    var body = window.SwadhyayCodeGuard.clean(new DOMParser().parseFromString(html, "text/html")).body.innerHTML;
    var css = "html{background:" + PAGE_BG.light + ";scrollbar-width:thin}html.th-sepia{background:" + PAGE_BG.sepia + "}html.th-dark{background:" + PAGE_BG.dark + "}" +
      "body{margin:0 auto !important;max-width:900px;min-height:100vh;padding:.4rem 1.2rem 3rem !important;box-sizing:border-box;background:transparent !important}" +
      /* the night page is the day page turned over, as in the reader */
      "html.th-dark body{background:#fff !important;filter:invert(.93) hue-rotate(180deg)}" +
      "body,body *{font-family:'NotoSerifDevanagari',serif !important;line-height:1.6em !important}" +
      "body p:not(.para-style-override-61){text-indent:0 !important}p.Heading,p.Sub-Heading{overflow-wrap:anywhere}" +
      "hr{border:0;margin:1.2rem 0}" +
      ".abk-l{cursor:pointer;border-radius:3px;-webkit-box-decoration-break:clone;box-decoration-break:clone}" +
      ".abk-l.is-on{background:#fbdfae;box-shadow:0 0 0 2px #fbdfae}html.th-sepia .abk-l.is-on{background:#ecc77d;box-shadow:0 0 0 2px #ecc77d}" +
      (ctx.bookCss ? ctx.bookCss.replace(/<\/(?=style)/gi, "<\\/") : "");
    var frame = document.createElement("iframe");
    frame.className = "abk-bookframe";
    frame.title = T("पाठ", "Chapter text");
    frame.srcdoc = '<!DOCTYPE html><html lang="hi" class="th-' + themeName() + '"><head><meta charset="UTF-8">' +
      '<meta http-equiv="Content-Security-Policy" content="script-src \'none\'; object-src \'none\'; frame-src \'none\'; form-action \'none\'">' +
      '<base href="' + esc(base) + '"><link rel="stylesheet" href="' + esc(new URL("master.css", document.baseURI).href) + '">' +
      "<style>" + css + "</style></head><body>" + body + "</body></html>";
    frame.addEventListener("load", function () {
      var doc = frame.contentDocument;
      if (!doc || !doc.body || !frame.isConnected) return;
      paintPage();
      // footnotes open in the same pop-up as in the reader; they are never narrated
      if (window.SwadhyayFootnotes) window.SwadhyayFootnotes.init(doc);
      if (!marked) markLines(doc, list);
      if (window.SwadhyayVerseFit) window.SwadhyayVerseFit.init(doc);
      doc.addEventListener("wheel", handScroll, { passive: true });
      doc.addEventListener("touchmove", handScroll, { passive: true });
      doc.addEventListener("click", function (e) {
        if (e.target.closest("a")) e.preventDefault();          // a link in the book must not replace the page
        closeMenu();
        playLine(e.target.closest(".abk-l"), doc.defaultView);
      });
      lines = list; ui.line = -1;
      progress();
    });
    box.innerHTML = "";
    box.classList.add("is-page");
    box.appendChild(frame);
  }

  /* puts <span class="abk-l" data-i> round each spoken line where it stands on the page. The recording's text and the page differ in
     punctuation, numbers and spacing, so only the Devanagari letters are compared, in reading order. */
  var LETTER = /[\u0900-\u0963\u0971-\u097F]/;
  function markLines(doc, list) {
    var walker = doc.createTreeWalker(doc.body, 4), nodes = [], text = "", inNode = [], inPos = [], node;
    while ((node = walker.nextNode())) {
      var s = node.nodeValue;
      for (var i = 0; i < s.length; i++) if (LETTER.test(s[i])) { text += s[i]; inNode.push(nodes.length); inPos.push(i); }
      nodes.push(node);
    }
    var ptr = 0, cuts = nodes.map(function () { return []; });
    list.forEach(function (line, li) {
      var want = String(line[1]).split("").filter(function (c) { return LETTER.test(c); }).join("");
      if (!want) return;
      function far(at) { return at < 0 || (at - ptr > 2000 && want.length < 25); }
      function mark(from, to) {
        var a = inNode[from], b = inNode[to - 1];
        for (var k = a; k <= b; k++) cuts[k].push([k === a ? inPos[from] : 0, k === b ? inPos[to - 1] + 1 : nodes[k].nodeValue.length, li]);
      }
      var from = text.indexOf(want, ptr), to = from + want.length;
      if (far(from)) {              // a word read differently from the page: go by how the line begins and ends
        var n = Math.min(14, want.length);
        from = text.indexOf(want.slice(0, n), ptr);
        if (far(from)) {            // read in another order than printed (a title page): a long line can be found further back
          var back = want.length >= 25 ? text.indexOf(want) : -1;
          if (back >= 0) mark(back, back + want.length);
          return;
        }
        var end = text.indexOf(want.slice(-n), from);
        to = end >= 0 && end + n - from < want.length * 1.5 + 20 ? end + n : Math.min(text.length, from + want.length);
      }
      ptr = to;
      mark(from, to);
    });
    cuts.forEach(function (list, k) {
      var el = nodes[k], s = el.nodeValue, done = 0;
      list.sort(function (x, y) { return x[0] - y[0]; });
      list.forEach(function (c, j) {            // take in the numbers, quotes and dandas that belong to the line
        if (c[0] < done) c[0] = done;
        while (c[0] > done && /[०-९0-9.()\[\]‘“'"॥\s]/.test(s[c[0] - 1])) c[0]--;
        var stop = j + 1 < list.length ? list[j + 1][0] : s.length;
        while (c[1] < stop && /[।॥?!.,;:’”'")\]\-—\s]/.test(s[c[1]])) c[1]++;
        while (c[0] < c[1] && /\s/.test(s[c[0]])) c[0]++;
        while (c[1] > c[0] && /\s/.test(s[c[1] - 1])) c[1]--;
        done = c[1];
      });
      for (var j = list.length - 1; j >= 0; j--) {          // from the end, so that the places before stay true
        var c = list[j];
        if (c[1] <= c[0]) continue;
        if (c[1] < el.nodeValue.length) el.splitText(c[1]);
        var mid = c[0] > 0 ? el.splitText(c[0]) : el, span = doc.createElement("span");
        span.className = "abk-l";
        span.setAttribute("data-i", c[2]);
        mid.parentNode.insertBefore(span, mid);
        span.appendChild(mid);
      }
    });
  }

  /* where the track is: seek bar, clock, highlighted line, mini player */
  function progress() {
    if (!cur) return;
    var at = seekTo || audio.currentTime || 0, pct = Math.min(100, at / cur.dur * 100);
    var seekEl = document.querySelector(".abk-reader .abk-seek");
    if (seekEl && !seekEl.__dragging) {
      seekEl.value = Math.round(pct * 10);
      seekEl.style.setProperty("--p", pct + "%");
      document.querySelector(".abk-reader .abk-now").textContent = clock(at);
    }
    var bar = dock && dock.querySelector(".abk-dock-bar i");
    if (bar) bar.style.width = pct + "%";
    var box = document.querySelector(".abk-reader [data-abk-text]");
    if (!box || !lines.length || !onTrackShown()) return;
    var lo = 0, hi = lines.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (lines[mid][0] <= at + 0.05) lo = mid; else hi = mid - 1; }
    if (lo === ui.line) return;
    var page = frameDoc(), scope = page || box;
    var found = scope.querySelectorAll('.abk-l[data-i="' + lo + '"]'), now = found[0];
    var first = ui.line === -1;
    ui.line = lo;
    if (!now) return;                                        // a line with no place on the page: the last mark stays
    Array.prototype.forEach.call(scope.querySelectorAll(".abk-l.is-on"), function (x) { x.classList.remove("is-on"); });
    Array.prototype.forEach.call(found, function (x) { x.classList.add("is-on"); });
    if (first && lo === 0) return;
    // the reader is left alone for a few seconds after scrolling by hand
    if (first || Date.now() - ui.scrolledAt > 4000) {
      var scroller = page ? page.scrollingElement : box, r = now.getBoundingClientRect();
      var view = page ? { top: 0, height: page.defaultView.innerHeight } : box.getBoundingClientRect();
      scroller.scrollTo({ top: scroller.scrollTop + r.top - view.top - Math.max(20, (view.height - r.height) / 3), behavior: first ? "instant" : "smooth" });
    }
  }
  function onTrackShown() {
    return ctx.segs[1] === (cur && cur.book.slug) && +ctx.segs[2] === cur.n;
  }

  /* ---------------- mini player, sheets ---------------- */
  var dock = null, sheet = null, nav = null;
  function shell() {
    if (dock) return;
    dock = document.createElement("div");
    dock.className = "abk-dock"; dock.hidden = true;
    sheet = document.createElement("div");
    sheet.className = "abk-sheet"; sheet.hidden = true;
    nav = document.createElement("nav");
    nav.className = "abk-nav"; nav.hidden = true;
    swipeAway(dock);
    document.body.appendChild(dock);
    document.body.appendChild(nav);
    document.body.appendChild(sheet);
  }

  /* a phone's mini player has no close button: a swipe down or aside closes it */
  function swipeAway(el) {
    var x = 0, y = 0;
    el.addEventListener("touchstart", function (e) { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 90 || dy > 45) stop();
    }, { passive: true });
  }

  /* brings every button and the mini player in line with the player */
  function sync() {
    shell();
    var on = playing();
    var reader = document.querySelector(".abk-reader");
    if (reader) {
      var main = reader.querySelector(".abk-main");
      if (main) main.innerHTML = on ? I.pause : I.play;
      Array.prototype.forEach.call(reader.querySelectorAll("[data-abk-rate]"), function (b) { b.textContent = store.rate + "×"; });
      var pick = reader.querySelector('[data-pick="rate"]');
      if (pick) pick.value = store.rate;
    }
    Array.prototype.forEach.call(document.querySelectorAll('.abk-row-main[data-abk="open"]'), function (b) {
      var t = trackFromKey(b.getAttribute("data-key"));
      var mine = !!(t && cur && keyOf(cur) === keyOf(t));
      b.parentNode.classList.toggle("is-current", mine);
      b.parentNode.classList.toggle("is-playing", mine && on);
      b.querySelector(".abk-nowline").innerHTML = nowText(mine);
      if (t && !t.sum) b.querySelector(".abk-round > svg").outerHTML = mine && on ? I.pause : I.play;
    });
    var show = !!cur && !reader;
    dock.hidden = !show;
    document.body.classList.toggle("has-abk-dock", show);
    if (show) {
      var href = urlOf(cur.book, cur.n, cur.sum);
      dock.innerHTML = '<a class="abk-dock-main" href="' + href + '">' + coverImg(cur.book, "abk-thumb") +
        '<span class="abk-grow"><b>' + esc((numberOf(cur.book, cur.n) ? chapterName(cur.book, cur.n) + " : " : "") + cur.ch.title) + "</b><small>" +
        esc(cur.book.title + (cur.sum ? " · " + T("सारांश", "Summary") : "")) + "</small></span></a>" +
        btn("toggle", on ? I.pause : I.play, on ? T("रोकें", "Pause") : T("चलाएँ", "Play"), "abk-ib abk-dock-play") +
        '<a class="abk-ib abk-dock-open" href="' + href + '" aria-label="' + esc(T("प्लेयर खोलें", "Open player")) + '">' + I.up + "</a>" +
        btn("stop", I.close, T("बंद करें", "Close"), "abk-ib abk-dock-close") + '<div class="abk-dock-bar"><i></i></div>';
    } else dock.innerHTML = "";
    sectionNav(!!root() && !reader);
    if (ui.sheet === "list") renderSheet();
    progress();
  }

  /* on a phone the audio book pages have their own bottom bar, with names under the icons */
  function sectionNav(show) {
    document.body.classList.toggle("abk-section", show);
    if (!show) { nav.hidden = true; return; }
    function link(href, icon, text, on) { return '<a href="' + href + '"' + (on ? ' class="is-on" aria-current="page"' : "") + ">" + icon + "<span>" + esc(text) + "</span></a>"; }
    function act(name, icon, text) { return '<button type="button" data-abk="' + name + '">' + icon + "<span>" + esc(text) + "</span></button>"; }
    nav.innerHTML = link("/", I.home, T("होम", "Home")) + link("/library", I.book, T("पुस्तकें", "Books")) +
      link("/audiobooks", I.headset, T("ऑडियो", "Audio"), true) + act("nav-search", I.search, T("खोज", "Search")) + act("nav-profile", I.user, T("प्रोफ़ाइल", "Profile"));
    nav.hidden = false;
  }

  function openSheet(name) { ui.sheet = name; renderSheet(); }
  function closeSheet() { ui.sheet = ""; renderSheet(); }
  function renderSheet() {
    shell();
    sheet.hidden = !ui.sheet;
    if (!ui.sheet) { sheet.innerHTML = ""; return; }
    var title = "", body = "";
    if (ui.sheet === "list" && cur) {
      title = T("प्ले लिस्ट / आगे सुनें", "Playlist");
      body = '<ul class="abk-list">' + cur.book.chapters.map(function (c) {
        var t = track(cur.book, c.n, cur.sum);
        if (!t) return "";
        var mine = c.n === cur.n;
        return '<li class="abk-row' + (mine ? " is-current" : "") + '"><button type="button" class="abk-row-main" data-abk="queue" data-key="' + esc(keyOf(t)) + '">' +
          '<span class="abk-round soft">' + (mine ? (playing() ? I.pause : I.play) : I.list) + '</span><span class="abk-grow"><b>' + esc(numbered(cur.book, c.n)) + "</b>" +
          (mine ? "<small>" + esc(playing() ? T("अभी चल रहा है", "Now playing") : T("रुका हुआ", "Paused")) + "</small>" : "") +
          '</span><span class="abk-time">' + clock(t.dur) + "</span></button></li>";
      }).join("") + "</ul>";
    } else if (ui.sheet === "settings") {
      title = T("ऑडियो सेटिंग्स", "Audio settings");
      var th = themeName();
      body = "<h3>" + esc(T("प्लेबैक गति", "Playback speed")) + '</h3><div class="abk-chips">' + RATES.map(function (r) {
        return btn("set-rate", r + "×", r + "×", "abk-chip" + (r === store.rate ? " is-on" : ""), ' data-v="' + r + '"');
      }).join("") + "</div><h3>" + esc(T("टेक्स्ट का आकार", "Text size")) + '</h3><div class="abk-chips">' +
        btn("size", "A−", T("अक्षर छोटे करें", "Smaller text"), "abk-chip", ' data-v="-1"') +
        btn("size", "A", T("सामान्य आकार", "Normal size"), "abk-chip", ' data-v="0"') +
        btn("size", "A+", T("अक्षर बड़े करें", "Bigger text"), "abk-chip", ' data-v="1"') +
        "</div><h3>" + esc(T("थीम", "Theme")) + '</h3><div class="abk-chips">' +
        [["light", T("प्रकाश", "Light")], ["dark", T("गहरा", "Dark")], ["sepia", T("सेपिया", "Sepia")]].map(function (x) {
          return btn("set-theme", esc(x[1]), x[1], "abk-chip" + (th === x[0] ? " is-on" : ""), ' data-v="' + x[0] + '"');
        }).join("") + "</div>";
    } else if (ui.sheet === "downloads") {
      title = T("डाउनलोड", "Downloads");
      var busy = Object.keys(loading), done = [];
      BOOKS.forEach(function (b) {
        b.chapters.forEach(function (c) {
          [false, true].forEach(function (s) { var t = track(b, c.n, s); if (t && kept[t.url]) done.push(t); });
        });
      });
      var tabNow = ui.dlTab === "busy";
      var list = tabNow ? busy.map(function (u) { return trackFromKey(loading[u].key); }) : done;
      body = '<div class="abk-tabs">' +
        btn("dltab", esc(T("डाउनलोड हो रहा है", "Downloading") + " (" + busy.length + ")"), T("डाउनलोड हो रहा है", "Downloading"), "abk-tab" + (tabNow ? " is-on" : ""), ' data-tab="busy"') +
        btn("dltab", esc(T("डाउनलोड पूर्ण", "Downloaded") + " (" + done.length + ")"), T("डाउनलोड पूर्ण", "Downloaded"), "abk-tab" + (tabNow ? "" : " is-on"), ' data-tab="done"') +
        '</div><ul class="abk-list">' + list.map(function (t) {
          var job = loading[t.url];
          return '<li class="abk-row"><span class="abk-row-main"><span class="abk-round soft">' + I.headset + '</span><span class="abk-grow"><b>' +
            esc(numbered(t.book, t.n) + (t.sum ? " · " + T("सारांश", "Summary") : "")) + "</b><small>" +
            (job ? mb(job.got) + " / " + mb(job.size) + " (" + Math.round(job.got / job.size * 100) + "%)" : esc(t.book.title) + " · " + mb(t.size)) +
            "</small></span></span>" + downloadButton(t) + "</li>";
        }).join("") + "</ul>" +
        (list.length ? "" : '<p class="abk-empty">' + esc(tabNow ? T("अभी कुछ डाउनलोड नहीं हो रहा।", "Nothing is downloading.") : T("अभी कोई डाउनलोड नहीं है।", "Nothing downloaded yet.")) + "</p>");
    }
    var card = sheet.querySelector(".abk-sheet-body"), keep = card ? card.scrollTop : null;
    sheet.innerHTML = '<div class="abk-scrim" data-abk="sheet-close"></div><div class="abk-sheet-card" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="abk-sheet-head"><h2>' + esc(title) + "</h2>" + btn("sheet-close", I.close, T("बंद करें", "Close")) + "</div>" +
      '<div class="abk-sheet-body">' + body + "</div></div>";
    card = sheet.querySelector(".abk-sheet-body");
    if (keep !== null) card.scrollTop = keep;
    else {
      var now = card.querySelector(".is-current");
      if (now) card.scrollTop = Math.max(0, now.offsetTop - card.offsetTop - 60);
    }
  }

  function addBookmark() {
    if (!cur) return;
    var at = seekTo || audio.currentTime || 0;
    var line = ui.line >= 0 && lines[ui.line] ? lines[ui.line] : null;
    store.marks.unshift({ slug: cur.book.slug, n: cur.n, sum: cur.sum, t: Math.floor(line ? line[0] : at), text: line ? line[1].slice(0, 80) : "", at: Date.now() });
    store.marks = store.marks.slice(0, 100);
    save();
    toast(T("बुकमार्क लगाया — पुस्तकके पन्नेपर मिलेगा", "Bookmarked — see it on the book's page"));
  }

  function share(book) {
    var url = location.origin + urlOf(book);
    if (navigator.share) { navigator.share({ title: book.title, url: url }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast(T("लिंक कॉपी हो गया", "Link copied")); }, function () { toast(url); });
    else toast(url);
  }

  function openTrack(t, at) {
    var opts = { play: true };
    if (at !== undefined) opts.at = at;
    load(t, opts);
    if (ctx.navigate) ctx.navigate(urlOf(t.book, t.n, t.sum));
  }

  /* ---------------- events ---------------- */
  function onClick(e) {
    if (e.target.closest && !e.target.closest('[data-abk="more"]')) closeMenu();
    var el = e.target.closest ? e.target.closest("[data-abk]") : null;
    if (!el || el.disabled) return;
    var a = el.getAttribute("data-abk"), key = el.getAttribute("data-key"), v = el.getAttribute("data-v");
    var t = key ? trackFromKey(key) : null;
    var book = BY_SLUG[el.getAttribute("data-slug") || ctx.segs[1]];
    if (a === "open" && t) openTrack(t);
    else if (a === "queue" && t) { closeSheet(); go(t, { play: true }); }
    else if (a === "resume" && book) {
      var mem = store.books[book.slug] || { n: 0, sum: false };
      openTrack(track(book, mem.n, mem.sum) || track(book, 0, false));
    }
    else if (a === "toggle") toggle();
    else if (a === "stop") stop();
    else if (a === "prev") step(-1);
    else if (a === "next") step(1);
    else if (a === "back10") seek(audio.currentTime - 10);
    else if (a === "fwd10") seek(audio.currentTime + 10);
    else if (a === "rate") cycleRate();
    else if (a === "more") toggleMenu();
    else if (a === "nav-search" || a === "nav-profile") {
      var top = document.querySelector(a === "nav-search" ? ".global-search-btn" : "#profileBtn");
      if (top) setTimeout(function () { top.click(); }, 0);          // after this tap is over, or it closes what it opened
    }
    else if (a === "playlist") openSheet("list");
    else if (a === "settings") openSheet("settings");
    else if (a === "tune") {
      ui.tune = !ui.tune;
      el.innerHTML = ui.tune ? I.close : I.gear;
      el.setAttribute("aria-expanded", String(ui.tune));
      el.closest(".abk-player").classList.toggle("is-tune", ui.tune);
    }
    else if (a === "downloads") { ui.dlTab = Object.keys(loading).length ? "busy" : "done"; openSheet("downloads"); }
    else if (a === "sheet-close") closeSheet();
    else if (a === "dltab") { ui.dlTab = el.getAttribute("data-tab"); renderSheet(); }
    else if (a === "dl" && t) download(t);
    else if (a === "dl-cancel" && t) { var job = loading[t.url]; if (job && job.ctl) job.ctl.abort(); }
    else if (a === "dl-remove" && t) { if (window.confirm(T("इस डाउनलोड को हटाएँ?", "Remove this download?"))) removeDownload(t); }
    else if (a === "cat") { ui.cat = el.getAttribute("data-cat"); render(); }
    else if (a === "author") { ui.author = el.getAttribute("data-author"); render(); }
    else if (a === "dtab") { ui.detailTab = el.getAttribute("data-tab"); render(); }
    else if (a === "rtab") {
      var sum = el.getAttribute("data-tab") === "sum", now = cur && track(cur.book, cur.n, sum);
      if (now && sum !== cur.sum) go(now, { play: playing() });
    }
    else if (a === "fav" && book) {
      var i = store.fav.indexOf(book.slug);
      if (i === -1) store.fav.push(book.slug); else store.fav.splice(i, 1);
      save(); render();
    }
    else if (a === "share" && book) share(book);
    else if (a === "mark") addBookmark();
    else if (a === "mark-open" || a === "mark-remove") {
      var at = +el.getAttribute("data-at"), m = store.marks.filter(function (x) { return x.at === at; })[0];
      if (!m) return;
      if (a === "mark-remove") { store.marks.splice(store.marks.indexOf(m), 1); save(); render(); }
      else { var mt = track(BY_SLUG[m.slug], m.n, m.sum); if (mt) openTrack(mt, m.t); }
    }
    else if (a === "theme") setTheme(themeName() === "dark" ? "light" : "dark");
    else if (a === "set-theme") setTheme(v);
    else if (a === "set-rate") setRate(+v);
    else if (a === "size") {
      var k = SIZES.indexOf(store.size);
      setSize(+v === 0 || k === -1 ? 18 : SIZES[Math.max(0, Math.min(SIZES.length - 1, k + +v))]);
    }
    else if (a === "focus") {
      ui.focus = !ui.focus;
      var rd = document.querySelector(".abk-reader");
      if (rd) rd.classList.toggle("is-focus", ui.focus);
      try {
        var page = document.documentElement;
        if (ui.focus && page.requestFullscreen) page.requestFullscreen().catch(function () {});
        else if (!ui.focus && document.fullscreenElement) document.exitFullscreen();
      } catch (err) {}
    }
    else return;
    e.preventDefault();
  }
  function setSize(px) {
    store.size = px;
    save();
    var r = document.querySelector(".abk-reader");
    if (r) r.style.setProperty("--abk-size", px + "px");
    paintPage();
  }
  function setTheme(name) {
    store.theme = name;
    save();
    var r = document.querySelector(".abk-reader");
    if (r) r.className = "abk-reader abk-th-" + name + (ui.focus ? " is-focus" : "");
    paintPage();
    if (ui.sheet === "settings") renderSheet();
  }
  /* a tap on a line of the text plays from it (the text's spans carry no button of their own) */
  function onLine(e) {
    playLine(e.target.closest ? e.target.closest(".abk-reader .abk-l") : null, window);
  }
  function playLine(l, win) {
    if (!l || String(win.getSelection && win.getSelection())) return;
    var i = +l.getAttribute("data-i");
    if (!lines[i]) return;
    var b = BY_SLUG[ctx.segs[1]], t = cur && onTrackShown() ? cur : track(b, +ctx.segs[2], !!(ctx.params && ctx.params.get("saar")));
    if (!t) return;
    ui.scrolledAt = 0;
    load(t, { play: true, at: lines[i][0] });
  }
  function onInput(e) {
    var el = e.target;
    if (!el.classList || !el.classList.contains("abk-seek") || !cur) return;
    el.__dragging = true;
    el.style.setProperty("--p", el.value / 10 + "%");
    el.parentNode.querySelector(".abk-now").textContent = clock(cur.dur * el.value / 1000);
  }
  function onChange(e) {
    var el = e.target;
    if (!el.classList) return;
    if (el.classList.contains("abk-seek")) {
      el.__dragging = false;
      if (cur) { ui.scrolledAt = 0; seek(cur.dur * el.value / 1000); }
    } else if (el.classList.contains("abk-pick")) {
      var what = el.getAttribute("data-pick");
      if (what === "rate") setRate(+el.value);
      else if (what === "size") setSize(+el.value);
      else setTheme(el.value);
    } else if (el.classList.contains("abk-select") && cur) {
      var t = track(cur.book, +el.value, cur.sum);
      if (t) go(t, { play: playing() });
    }
  }
  function leaveFocus() {
    ui.focus = false;
    var r = document.querySelector(".abk-reader");
    if (r) r.classList.remove("is-focus");
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
  }
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && ui.focus) leaveFocus(); });
  document.addEventListener("click", onClick);
  document.addEventListener("click", onLine);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (closeMenu()) return;
    if (ui.sheet) closeSheet();
    else if (ui.focus) leaveFocus();
  });

  /* ---------------- routing ---------------- */
  function render() {
    var el = root();
    document.body.classList.remove("abk-reading");
    if (!el) return;
    var book = BY_SLUG[ctx.segs[1]], n = ctx.segs[2];
    if (book && n !== undefined) {
      var sum = !!(ctx.params && ctx.params.get("saar")), t = track(book, +n, sum) || track(book, +n, false) || track(book, 0, false);
      // a chapter already playing stays; only its mode may differ from the address (auto-advance keeps both in step)
      if (!cur || keyOf(cur) !== keyOf(t)) load(t, { play: false });
      document.body.classList.add("abk-reading");
      renderReader(t);
    } else {
      el.innerHTML = book ? detailHtml(book) : homeHtml();
    }
  }

  scanKept();

  window.SwadhyayAudiobook = {
    pageHtml: function () { return '<main class="content-pad abk abk-page" data-abk-view></main>'; },
    /* Call after every page render: draws the audio book page if it is the one shown, and keeps the mini player in step. */
    mount: function (h) {
      if (h) Object.keys(h).forEach(function (k) { ctx[k] = h[k]; });
      shell();
      closeSheet();
      if (ui.focus && !(ctx.segs[0] === "audiobooks" && ctx.segs[2] !== undefined)) leaveFocus();
      render();
      sync();
    },
    pause: function () { if (cur && !audio.paused) audio.pause(); },
    stop: function () { if (cur) stop(); },
    books: function () { return BOOKS.slice(); }
  };
})();
