/* /audio/stotras -- the recorded stotra books as albums; every stotra has its own page and player.
   The player runs through one stotra's verses and stops; it never goes on to the next stotra.
   Data: stotra-audio/index.json and one file per album (tools/build_stotra_audio.js). */
(function () {
  var audio = new Audio();
  var index = null, albums = {}, loading = {};
  var cur = { key: "", list: [], i: -1 };          // the stotra on screen and the verse being played
  var tx = function (hi) { return hi; };
  var root = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function getJson(url) {
    if (!loading[url]) loading[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function (e) { delete loading[url]; throw e; });
    return loading[url];
  }
  function src(p) {
    var m = window.swadhyayMedia ? window.swadhyayMedia(p) : p;
    return /^(https?:)?\/\//i.test(m) || m.charAt(0) === "/" ? m : "/" + m;
  }

  function style() {
    if (document.getElementById("stotraAudioCss")) return;
    var s = document.createElement("style");
    s.id = "stotraAudioCss";
    s.textContent =
      ".sta{max-width:860px;margin:0 auto;padding-bottom:96px}.sta h1{text-align:center;color:var(--accent);margin:.2em 0 .6em;font-size:1.7rem}" +
      ".sta-back{display:inline-block;margin-bottom:8px;color:var(--gold);text-decoration:none}" +
      ".sta-albums{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:16px}" +
      ".sta-album{background:var(--surface);border:1px solid var(--rule);border-radius:var(--radius);padding:10px;text-align:center;text-decoration:none;color:var(--ink);box-shadow:var(--shadow)}" +
      ".sta-album img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:8px}.sta-album b{display:block;margin-top:8px}" +
      ".sta small{color:var(--muted)}" +
      ".sta-list{list-style:none;margin:0;padding:0}.sta-list a{display:flex;gap:12px;align-items:center;padding:12px 14px;margin-bottom:8px;background:var(--surface);border:1px solid var(--rule);border-radius:10px;text-decoration:none;color:var(--ink)}" +
      ".sta-list a b{flex:1;font-weight:600}.sta-list a i{font-style:normal;color:var(--accent)}" +
      ".sta-verse{display:block;width:100%;text-align:center;background:none;color:var(--ink);border:0;border-radius:8px;padding:2px 8px;margin:0 0 14px;font:inherit;font-size:1.18rem;line-height:1.95;cursor:pointer;scroll-margin:80px 0 160px;transition:background .25s,color .25s}" +
      ".sta-verse.on{background:rgba(196,89,17,.14);color:var(--accent);font-weight:600}" +
      ".sta-verse:disabled{cursor:default;color:var(--muted)}" +
      ".sta-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:34;width:min(560px,calc(100% - 24px));display:flex;align-items:center;gap:4px;background:var(--surface);border:1px solid var(--rule);border-radius:999px;padding:4px 10px;box-shadow:var(--shadow)}" +
      ".sta-bar button{flex:none;border:0;background:none;color:var(--accent);font-size:.95rem;cursor:pointer;width:32px;height:36px;padding:0}" +
      ".sta-bar .sta-play{background:var(--accent);color:#fff;border-radius:50%;width:36px;font-size:.85rem}" +
      ".sta-bar small{flex:none;color:var(--muted);min-width:34px;text-align:center;font-variant-numeric:tabular-nums}" +
      ".sta-bar input{flex:1;min-width:0;accent-color:var(--accent);height:28px;margin:0 2px;cursor:pointer}" +
      "@media (max-width:760px){.sta-bar{bottom:var(--sta-bottom,64px);width:100%;border-radius:0;border-width:1px 0 0;box-shadow:none}}" +
      "body:has(.sta-bar) .audio-dock{display:none}";
    document.head.appendChild(s);
  }

  /* ---------------- pages ---------------- */
  function albumsHtml() {
    return "<h1>" + tx("स्तोत्र", "Stotras") + '</h1><div class="sta-albums">' + index.map(function (a) {
      return '<a class="sta-album" href="/audio/stotras/' + a.slug + '"><img src="/' + a.cover + '" alt="" loading="lazy"><b>' + esc(a.title) +
        "</b><small>" + a.stotras.length + " " + tx("स्तोत्र", "stotras") + "</small></a>";
    }).join("") + "</div>";
  }
  function albumHtml(a) {
    return '<a class="sta-back" href="/audio/stotras">‹ ' + tx("सभी एल्बम", "All albums") + "</a><h1>" + esc(a.title) + '</h1><ul class="sta-list">' +
      a.stotras.map(function (s, n) {
        return '<li><a href="/audio/stotras/' + a.slug + "/" + (n + 1) + '"><i>▶</i><b>' + esc(s[0]) + "</b><small>" + s[1] + " " + tx("श्लोक", "verses") + "</small></a></li>";
      }).join("") + "</ul>";
  }
  function stotraHtml(a, s) {
    return '<a class="sta-back" href="/audio/stotras/' + a.slug + '">‹ ' + esc(a.title) + "</a><h1>" + esc(s.title) + "</h1>" +
      s.verses.map(function (v, i) {
        return '<button type="button" class="sta-verse" data-sta="' + i + '"' + (v[0] ? "" : " disabled") + ">" + v[1].map(esc).join("<br>") + "</button>";
      }).join("") +
      '<div class="sta-bar"><button type="button" data-sta="prev" aria-label="' + tx("पिछला श्लोक", "Previous verse") + '">⏮</button>' +
      '<button type="button" class="sta-play" data-sta="toggle"></button>' +
      '<button type="button" data-sta="next" aria-label="' + tx("अगला श्लोक", "Next verse") + '">⏭</button>' +
      '<small class="sta-now">0:00</small><input type="range" class="sta-range" min="0" max="1000" value="0" aria-label="' + tx("समय", "Position") + '">' +
      '<small class="sta-total">0:00</small></div>';
  }

  /* ---------------- player: one stotra, then stop ---------------- */
  function step(from, by) {                       // the next recorded verse in that direction, or -1
    for (var i = from + by; i >= 0 && i < cur.list.length; i += by) if (cur.list[i][0]) return i;
    return -1;
  }
  /* one timeline for the whole stotra: the verses' lengths laid end to end */
  var dragging = false;
  function secs(i) { return cur.list[i] && cur.list[i][0] ? cur.list[i][2] || 0 : 0; }
  function before(i) { for (var t = 0, k = 0; k < i; k++) t += secs(k); return t; }
  function clock(t) { t = Math.floor(t || 0); return Math.floor(t / 60) + ":" + (t % 60 < 10 ? "0" : "") + (t % 60); }
  function progress() {
    if (!root || dragging) return;
    var r = root.querySelector(".sta-range"), total = before(cur.list.length);
    if (!r) return;
    var now = cur.i < 0 ? 0 : before(cur.i) + Math.min(audio.currentTime || 0, secs(cur.i));
    r.value = total ? Math.round(now / total * 1000) : 0;
    root.querySelector(".sta-now").textContent = clock(now);
    root.querySelector(".sta-total").textContent = clock(total);
  }
  function seek(t) {                              // to this many seconds from the start of the stotra
    var i = step(-1, 1), next;
    if (i < 0) return;
    while ((next = step(i, 1)) >= 0 && before(next) <= t) i = next;
    var off = Math.max(0, Math.min(t - before(i), secs(i) - 0.1));
    if (i === cur.i && !audio.ended) { audio.currentTime = off; if (audio.paused) audio.play().catch(paint); progress(); }
    else play(i, off);
  }
  audio.addEventListener("timeupdate", progress);
  document.addEventListener("input", function (e) {
    var r = e.target;
    if (!r.classList || !r.classList.contains("sta-range")) return;
    dragging = true;
    root.querySelector(".sta-now").textContent = clock(before(cur.list.length) * r.value / 1000);
  });
  document.addEventListener("change", function (e) {
    var r = e.target;
    if (!r.classList || !r.classList.contains("sta-range")) return;
    dragging = false;
    seek(before(cur.list.length) * r.value / 1000);
  });

  function play(i, off) {
    if (i < 0) return;
    cur.i = i;
    audio.src = src(cur.list[i][0]);
    if (off) audio.addEventListener("loadedmetadata", function () { if (cur.i === i) audio.currentTime = off; }, { once: true });
    if (window.SwadhyayAudio && window.SwadhyayAudio.pause) window.SwadhyayAudio.pause();
    if (window.SwadhyayShlokaAudio) window.SwadhyayShlokaAudio.stop();
    if (window.SwadhyayAudiobook) window.SwadhyayAudiobook.pause();
    audio.play().catch(paint);
    paint();
    var el = root && root.querySelector('.sta-verse[data-sta="' + i + '"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  function toggle() {
    if (cur.i < 0) play(step(-1, 1));
    else if (audio.paused) audio.play().catch(paint);
    else audio.pause();
  }
  function stop() { audio.pause(); cur.i = -1; paint(); }
  function paint() {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll(".sta-verse"), function (el) { el.classList.toggle("on", +el.getAttribute("data-sta") === cur.i); });
    var b = root.querySelector(".sta-play");
    if (b) { b.textContent = audio.paused ? "▶" : "❚❚"; b.setAttribute("aria-label", audio.paused ? tx("चलाएँ", "Play") : tx("रोकें", "Pause")); }
    progress();
  }
  audio.addEventListener("play", paint);
  audio.addEventListener("pause", paint);
  audio.addEventListener("ended", function () {
    var next = step(cur.i, 1);
    if (next < 0) { stop(); return; }              // end of this stotra: no going on to the next one
    play(next);
  });
  document.addEventListener("swadhyay-audio-state", function () {      // the bhajan player started: give way
    var A = window.SwadhyayAudio;
    if (!audio.paused && A && A.isActive && A.isActive()) audio.pause();
  });
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-sta]") : null;
    if (!el) return;
    var a = el.getAttribute("data-sta");
    if (a === "toggle") toggle();
    else if (a === "prev") play(step(cur.i < 0 ? 0 : cur.i, -1));
    else if (a === "next") play(step(cur.i, 1));
    else if (+a === cur.i) toggle();
    else play(+a);
  });

  window.SwadhyayStotraAudio = {
    pageHtml: function () { return '<main class="content-pad"><div class="sta" id="staRoot"></div></main>'; },
    /* after every page render: leaving a stotra's page stops it */
    mount: function (h) {
      tx = (h && h.tx) || tx;
      root = document.getElementById("staRoot");
      var seg = (h && h.segs) || [];
      var key = root && seg[2] && seg[3] ? seg[2] + "/" + seg[3] : "";
      if (key !== cur.key) { stop(); cur = { key: key, list: [], i: -1 }; }
      if (!root) return;
      style();
      var here = root;
      function show(html) { if (here === root && here.isConnected) here.innerHTML = html; }
      getJson("/stotra-audio/index.json").then(function (ix) {
        index = ix;
        var a = index.filter(function (x) { return x.slug === seg[2]; })[0];
        if (!a) return show(albumsHtml());
        var n = parseInt(seg[3], 10) - 1;
        if (!a.stotras[n]) return show(albumHtml(a));
        return getJson("/stotra-audio/" + a.slug + ".json").then(function (list) {
          albums[a.slug] = list;
          if (here !== root || !here.isConnected) return;
          cur.list = list[n].verses;
          show(stotraHtml(a, list[n]));
          var nav = document.querySelector(".bottom-nav");           // sit exactly on the bottom menu
          if (nav && nav.offsetHeight) here.style.setProperty("--sta-bottom", nav.offsetHeight + "px");
          paint();
        });
      }).catch(function () { show("<p>" + tx("स्तोत्र अभी नहीं खुल सके। दोबारा कोशिश करें।", "The stotras could not be loaded. Please try again.") + "</p>"); });
    }
  };
})();
