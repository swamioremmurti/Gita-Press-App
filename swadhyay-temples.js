/* मन्दिर — the temple pages.

     /temples            the master list: every temple, with search, deity and state filters, grouped by state
     /temples/<deity>    the temples of one deity: a map with a marker for each, the same list beside it
                         (?t=<temple id> opens that temple on the map)
     /temples/<deity>/<temple id>
                         one temple's own page: picture band, introduction, key facts with a small map, visiting
                         information, photo gallery and the temples nearest to it

   "Temples near me" (both pages) asks the device for its location, only when pressed, and lists the nearest
   first with the straight-line distance. The position is kept in memory for this visit only: it is not
   stored or sent to the server (the map provider does see which area of the map is then shown).

   Data: swadhyay-temples-data.js (window.SwadhyayTempleData).

   The map is MapLibre GL with the OpenFreeMap "Liberty" style. The library is fetched only when a map page
   is opened (pinned version, checked against its hash); if it or the map cannot load, the list still works.
   Country, state and disputed border lines are switched off: the open map data does not draw India's
   borders as the Survey of India does.

   Public API: window.SwadhyayTemples.pageHtml(ctx), .mount(ctx), .unmount(), .deity(key), .temple(key, id)
   ctx = { tx, esc, sub (the deity key, "" on the master page), item (temple id in the path), temple (id from ?t=),
           state, q (filters of the master page, from the address) }   */
(function () {
  "use strict";

  var LIB = "https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl";
  var LIB_JS_HASH = "sha256-qcniqjbU1bY7Ex8nwScvGiiIPu7MDt3R4Nv65AM7x8k=";
  var LIB_CSS_HASH = "sha256-qx5w1Z7EBGW65+cDDaLzzPKBM/1QLmK9WY7vut/XpzI=";
  var STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
  var HIDDEN_LAYERS = ["boundary_2", "boundary_3", "boundary_disputed"];
  var INDIA = [[68, 7], [90, 33]];

  var libPromise = null, map = null, markers = {}, meMarker = null, alive = 0;
  var here = null;                    // { lat, lon, accuracy } once the visitor has shared it
  var radius = "";                    // "" = any distance, else km
  var locating = false, onLocation = null;   // onLocation: redraws whichever temple page is open when the answer arrives
  var RADII = ["50", "100", "250", "500"];

  function data() { return window.SwadhyayTempleData || { deities: [], statesHi: {}, temples: [] }; }
  // "all" is the page of every deity on one map; it is not a deity of the directory
  var ALL = { key: "all", hi: "सभी देवता", en: "All deities", aboutHi: "सभी देवताओं के मन्दिर — एक मानचित्र पर", aboutEn: "Temples of every deity on one map" };
  function deity(key) { return key === "all" ? ALL : data().deities.filter(function (d) { return d.key === key; })[0] || null; }
  /* the groups a temple belongs to, as names in the visitor's language */
  function categoryNames(ctx, t) {
    var all = data().categories || {};
    return (t.categories || []).map(function (k) { return all[k] ? ctx.tx(all[k].hi, all[k].en) : ""; }).filter(Boolean);
  }
  /* a deity may belong to another (Narasimha to Vishnu): the parent's page holds its temples too */
  function inDeity(t, key) { return !key || key === "all" || t.god === key || ((deity(t.god) || {}).parent === key); }
  function topDeities() { return data().deities.filter(function (d) { return !d.parent; }); }
  function groupHas(t, g) { return g.by === "god" ? t.god === g.key : (t.categories || []).indexOf(g.key) !== -1; }
  function ofDeity(key) { return data().temples.filter(function (t) { return inDeity(t, key); }); }
  function stateName(ctx, s) { return ctx.tx(data().statesHi[s] || s, s); }
  /* a temple's text in the visitor's language: name -> nameHi in Hindi. (Not ctx.tx: an empty English field must stay empty.) */
  function field(ctx, t, key) { return ctx.tx("hi", "en") === "hi" ? t[key + "Hi"] || t[key] || "" : t[key] || ""; }
  function place(ctx, t) {
    var town = field(ctx, t, "place"), district = field(ctx, t, "district");
    return [town === district ? "" : town, district, stateName(ctx, t.state)].filter(Boolean).join(", ");
  }
  // by name, not by coordinates: ours are not verified, and Google knows the temples by name
  function googleUrl(t) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([t.name, t.place, t.district, t.state].filter(Boolean).join(", ")); }
  /* a deity's page, optionally with one temple opened on its map */
  function pagePath(key, id) { return "/temples/" + encodeURIComponent(key) + (id ? "?t=" + encodeURIComponent(id) : ""); }
  function templePath(t) { return "/temples/" + encodeURIComponent(t.god) + "/" + encodeURIComponent(t.id); }
  function temple(key, id) { return ofDeity(key).filter(function (t) { return t.god === key && t.id === id; })[0] || null; }

  /* straight-line (great-circle) distance in km from a point { lat, lon } to a temple */
  // a temple whose coordinates have not been added yet has no point on any map
  function hasPoint(t) { return typeof t.latitude === "number" && typeof t.longitude === "number" && isFinite(t.latitude) && isFinite(t.longitude); }
  function kmBetween(from, t) {
    if (!hasPoint(t)) return 1e9;
    var rad = Math.PI / 180, dLat = (t.latitude - from.lat) * rad, dLon = (t.longitude - from.lon) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(from.lat * rad) * Math.cos(t.latitude * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function distance(t) { return kmBetween(here, t); }       // from the visitor
  function kmText(ctx, km) {
    if (km >= 1e8) return "";
    if (km < 1) return ctx.tx("१ कि.मी. से कम दूर", "less than 1 km away");
    var n = km < 10 ? km.toFixed(1) : String(Math.round(km));
    return ctx.tx("लगभग " + n + " कि.मी. दूर", "about " + n + " km away");
  }

  function nearHtml(ctx) {
    return '<div class="tm-nearbar"><button type="button" class="tm-near" id="tmNear"></button>' +
      '<select id="tmRadius" class="tm-input" aria-label="' + ctx.esc(ctx.tx("दूरी", "Distance")) + '" hidden>' +
        options(RADII.map(function (r) { return [r, ctx.esc(ctx.tx(r + " कि.मी. के भीतर", "Within " + r + " km"))]; }), ctx.esc(ctx.tx("कितनी भी दूरी", "Any distance"))) + '</select>' +
      '<span class="tm-near-msg" id="tmNearMsg" role="status"></span></div>';
  }

  function matches(t, q, state, god, group) {
    if (state && t.state !== state) return false;
    if (!inDeity(t, god)) return false;
    if (group) {
      var def = (deity(god) || {}).groups, g = (def || []).filter(function (x) { return x.key === group; })[0];
      if (g && !groupHas(t, g)) return false;
    }
    if (!q) return true;
    var d = deity(t.god) || {}, groups = [], up = d.parent ? deity(d.parent) || {} : {};
    (t.categories || []).forEach(function (k) { var c = (data().categories || {})[k]; if (c) groups.push(c.hi, c.en); });
    var hay = [t.name, t.nameHi, t.localName, t.state, data().statesHi[t.state], t.place, t.placeHi, t.district, t.districtHi, t.form, t.formHi, t.period, t.periodHi, d.hi, d.en, up.hi, up.en].concat(groups).filter(Boolean).join(" ").toLocaleLowerCase();
    return q.toLocaleLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function options(list, all) {
    return '<option value="">' + all + '</option>' + list.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join("");
  }

  /* the deity's picture (assets/deity/<img>.webp, the same ones the stotra and vrat pages use); a deity without one shows ॐ */
  function icon(ctx, d) {
    return d && d.img ? '<img src="assets/deity/' + ctx.esc(d.img) + '.webp" width="96" height="96" alt="" decoding="async">' : "ॐ";
  }

  function filtersHtml(ctx, key) {
    var states = ofDeity(key).map(function (t) { return t.state; }).filter(function (s, i, a) { return a.indexOf(s) === i; }).sort();
    return '<div class="tm-filters">' +
      '<input id="tmSearch" class="tm-input" type="search" autocomplete="off" aria-label="' + ctx.esc(ctx.tx("मन्दिर खोजें", "Search temples")) + '" placeholder="' + ctx.esc(ctx.tx("मन्दिर, स्वरूप या ज़िला खोजें…", "Search temple, form or district…")) + '">' +
      (key && key !== "all" ? "" : '<select id="tmGod" class="tm-input" aria-label="' + ctx.esc(ctx.tx("देवता", "Deity")) + '">' +
        options(topDeities().map(function (d) { return [ctx.esc(d.key), ctx.esc(ctx.tx(d.hi, d.en))]; }), ctx.esc(ctx.tx("सभी देवता", "All deities"))) + '</select>') +
      (key && (deity(key) || {}).groups ? '<select id="tmGroup" class="tm-input" aria-label="' + ctx.esc(ctx.tx("स्वरूप", "Form")) + '">' +
        options(deity(key).groups.map(function (g) { return [ctx.esc(g.key), ctx.esc(ctx.tx(g.hi, g.en))]; }), ctx.esc(ctx.tx("सभी स्वरूप", "All forms"))) + '</select>' : "") +
      '<select id="tmState" class="tm-input" aria-label="' + ctx.esc(ctx.tx("राज्य", "State")) + '">' +
        options(states.map(function (s) { return [ctx.esc(s), ctx.esc(stateName(ctx, s))]; }), ctx.esc(ctx.tx("सभी राज्य", "All states"))) + '</select>' +
      '<span class="tm-count" id="tmCount" role="status"></span></div>';
  }

  function names(ctx, t) {
    return '<span class="tm-name">' + ctx.esc(field(ctx, t, "name")) + '</span>' +
      (t.localName ? '<span class="tm-local" lang="' + ctx.esc(t.localLang || "") + '">' + ctx.esc(t.localName) + '</span>' : "") +
      '<span class="tm-place">' + ctx.esc(place(ctx, t)) + '</span>' +
      (here ? '<span class="tm-dist">' + ctx.esc(kmText(ctx, distance(t))) + '</span>' : "");
  }

  function factsHtml(ctx, t) {
    var form = field(ctx, t, "form"), period = field(ctx, t, "period"), about = field(ctx, t, "description");
    var groups = categoryNames(ctx, t).join(", ");
    return (groups ? '<p class="tm-fact"><b>' + ctx.esc(ctx.tx("श्रेणी", "Category")) + ':</b> ' + ctx.esc(groups) + '</p>' : "") +
      (form ? '<p class="tm-fact"><b>' + ctx.esc(ctx.tx("स्वरूप", "Form")) + ':</b> ' + ctx.esc(form) + '</p>' : "") +
      (period ? '<p class="tm-fact"><b>' + ctx.esc(ctx.tx("काल", "Period")) + ':</b> ' + ctx.esc(period) + '</p>' : "") +
      (about ? '<p class="tm-desc">' + ctx.esc(about) + '</p>' : "");
  }

  function linksHtml(ctx, t, withRoute) {
    // directions start from wherever Google Maps finds the visitor: our copy of their position is not put in the link
    var route = here || withRoute ? '<a class="tm-link" href="' + ctx.esc("https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent([t.name, t.place, t.district, t.state].filter(Boolean).join(", "))) +
      '" target="_blank" rel="noopener noreferrer">' + ctx.esc(ctx.tx("रास्ता देखें", "Directions")) + ' ↗</a>' : "";
    return route + '<a class="tm-link" href="' + ctx.esc(googleUrl(t)) + '" target="_blank" rel="noopener noreferrer">' + ctx.esc(ctx.tx("गूगल मानचित्र पर देखें", "Find on Google Maps")) + ' ↗</a>';
  }

  function noteHtml(ctx) {
    return '<p class="tm-note">' + ctx.esc(ctx.tx("स्थान और काल-सम्बन्धी विवरण अनुमानित हैं। यात्रा से पहले मन्दिर से पुष्टि कर लें।",
      "Locations and historical details are approximate. Please confirm with the temple before travelling.")) + '</p>';
  }

  function emptyHtml(ctx) { return '<div class="empty-state">' + ctx.esc(ctx.tx("कोई मन्दिर नहीं मिला।", "No temples match your search.")) + '</div>'; }

  /* ---------------- master page ---------------- */
  function savedHtml(ctx) {
    var ids = saved(), rows = data().temples.filter(function (t) { return ids.indexOf(t.id) !== -1; });
    return rows.length ? '<h2 class="tm-h">' + ctx.esc(ctx.tx("मेरे सहेजे हुए मन्दिर", "My saved temples")) + '</h2><div class="tm-cards">' +
      rows.map(function (t) { return cardHtml(ctx, t); }).join("") + '</div>' : "";
  }

  function masterHtml(ctx) {
    var tiles = topDeities().map(function (d) {
      var n = ofDeity(d.key).length;
      return '<a class="tm-god" href="' + pagePath(d.key) + '"><span class="tm-om" aria-hidden="true">' + icon(ctx, d) + '</span><span class="tm-god-t">' +
        '<b>' + ctx.esc(ctx.tx(d.hi, d.en)) + '</b><small>' + ctx.esc(ctx.tx(d.aboutHi, d.aboutEn)) + '</small>' +
        '<small class="tm-god-n">' + n + " " + ctx.esc(ctx.tx("मन्दिर · मानचित्र", "temples · map")) + ' →</small></span></a>';
    }).join("");
    return '<main class="content-pad tm-wrap">' +
      '<h1 class="tm-title">' + ctx.esc(ctx.tx("मन्दिर", "Temples")) + '</h1>' +
      '<p class="tm-sub">' + ctx.esc(ctx.tx("भारत के मन्दिर — सूची, राज्य एवं देवता के अनुसार", "Temples of India, by state and by deity")) + '</p>' +
      '<h2 class="tm-h">' + ctx.esc(ctx.tx("देवता के अनुसार", "Temples by deity")) + '</h2><div class="tm-gods">' + tiles + '</div>' +
      savedHtml(ctx) +
      '<h2 class="tm-h">' + ctx.esc(ctx.tx("सभी मन्दिर", "All temples")) + '</h2>' + nearHtml(ctx) + filtersHtml(ctx, "") +
      '<div id="tmList"></div>' + noteHtml(ctx) + '</main>';
  }

  /* the name block with the name itself leading to the temple's page */
  function linkedNames(ctx, t) {
    return names(ctx, t).replace(/<span class="tm-name">([\s\S]*?)<\/span>/, function (m, name) {
      return '<a class="tm-name" href="' + templePath(t) + '">' + name + '</a>';
    });
  }

  function cardHtml(ctx, t) {
    var d = deity(t.god);
    return '<article class="tm-card">' + linkedNames(ctx, t) +
      (d ? '<a class="tm-chip" href="' + pagePath(d.key) + '">' + ctx.esc(ctx.tx(d.hi, d.en)) + '</a>' : "") + factsHtml(ctx, t) +
      '<div class="tm-links"><a class="tm-link" href="' + templePath(t) + '">' + ctx.esc(ctx.tx("मन्दिर का पृष्ठ", "View temple")) + ' →</a>' +
      '<a class="tm-link" href="' + pagePath(t.god, t.id) + '">' + ctx.esc(ctx.tx("मानचित्र पर", "Show on map")) + ' →</a>' + linksHtml(ctx, t) + '</div></article>';
  }

  /* by state; or, once the visitor's position is known, one list with the nearest first (rows arrive sorted) */
  function masterList(ctx, rows) {
    if (!rows.length) return emptyHtml(ctx);
    if (here) return '<div class="tm-cards">' + rows.map(function (t) { return cardHtml(ctx, t); }).join("") + '</div>';
    var by = {};
    rows.forEach(function (t) { (by[t.state] = by[t.state] || []).push(t); });
    return Object.keys(by).sort().map(function (s) {
      return '<section class="tm-state"><h3>' + ctx.esc(stateName(ctx, s)) + ' <span>' + by[s].length + '</span></h3><div class="tm-cards">' +
        by[s].map(function (t) { return cardHtml(ctx, t); }).join("") + '</div></section>';
    }).join("");
  }

  /* ---------------- one deity ---------------- */
  function deityHtml(ctx, d) {
    var all = '<a class="tm-tab' + (d.key === "all" ? " active" : "") + '" href="' + pagePath("all") + '">' + ctx.esc(ctx.tx("सभी देवता", "All deities")) + '</a>';
    var tabs = all + topDeities().map(function (x) {
      return '<a class="tm-tab' + (x.key === d.key || x.key === d.parent ? " active" : "") + '" href="' + pagePath(x.key) + '">' + ctx.esc(ctx.tx(x.hi, x.en)) + '</a>';
    }).join("");
    return '<main class="content-pad tm-wrap"><a class="tm-back" href="/temples">← ' + ctx.esc(ctx.tx("सभी मन्दिर", "All temples")) + '</a>' +
      '<h1 class="tm-title">' + ctx.esc(d.key === "all" ? ctx.tx("सभी मन्दिर", "All temples") : ctx.tx(d.hi + " मन्दिर", d.en + " Temples")) + '</h1>' +
      '<p class="tm-sub">' + ctx.esc(ctx.tx(d.aboutHi, d.aboutEn)) + '</p>' +
      (d.parent && deity(d.parent) ? '<p class="tm-sub"><a href="' + pagePath(d.parent) + '">' + ctx.esc(ctx.tx("यह " + deity(d.parent).hi + " मन्दिरों का एक भाग है", "Part of " + deity(d.parent).en + " temples")) + ' →</a></p>' : "") +
      '<nav class="tm-tabs" aria-label="' + ctx.esc(ctx.tx("देवता", "Deity")) + '">' + tabs + '</nav>' + nearHtml(ctx) + filtersHtml(ctx, d.key) +
      '<div class="tm-explore"><div class="tm-side" id="tmList"></div>' +
      '<div class="tm-main"><div class="tm-mapbox"><div id="tmMap" class="tm-map"></div>' +
      '<p class="tm-map-msg" id="tmMapMsg">' + ctx.esc(ctx.tx("मानचित्र लोड हो रहा है…", "Loading the map…")) + '</p></div>' +
      '<article class="tm-detail" id="tmDetail" aria-live="polite" hidden></article></div></div>' + noteHtml(ctx) + '</main>';
  }

  function deityList(ctx, rows) {
    if (!rows.length) return emptyHtml(ctx);
    return rows.map(function (t) {
      return '<button type="button" class="tm-item" data-temple="' + ctx.esc(t.id) + '">' + names(ctx, t) + '</button>';
    }).join("");
  }

  /* ---------------- one temple ---------------- */
  function nearestTo(t, count) {
    if (!hasPoint(t)) return [];
    var from = { lat: t.latitude, lon: t.longitude };
    return data().temples.filter(function (x) { return x !== t && hasPoint(x); })
      .map(function (x) { return { t: x, km: kmBetween(from, x) }; })
      .sort(function (a, b) { return a.km - b.km; }).slice(0, count);
  }

  /* small line icons of the temple page, drawn in the text colour */
  var ICONS = {
    home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
    temple: "M12 2v3M8 11l4-6 4 6M6 11h12M7 11v9M17 11v9M3 20h18M10 20v-4a2 2 0 014 0v4",
    deity: "M12 7a3 3 0 100-6 3 3 0 000 6zM6 21c0-6 2-9 6-9s6 3 6 9M4 21h16",
    info: "M12 2a10 10 0 100 20 10 10 0 000-20zM12 11v6M12 7v.5",
    star: "M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3-5.6-3.1-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z",
    pin: "M12 22s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
    clock: "M12 2a10 10 0 100 20 10 10 0 000-20zM12 6v6l4 2",
    calendar: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2",
    lamp: "M3 13h18c-1 5-4.5 7-9 7s-8-2-9-7zM12 10c-2-2-1-4 1-7 1 3 2 5-1 7z",
    map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
    check: "M12 2a10 10 0 100 20 10 10 0 000-20zM7 12.5l3.5 3.5L17 9",
    book: "M4 5c3-1.5 6-1 8 1 2-2 5-2.5 8-1v14c-3-1.5-6-1-8 1-2-2-5-2.5-8-1zM12 6v14",
    photo: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3z"
  };
  function svg(name) {
    return '<svg class="tp-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
  }
  function head(ctx, icon, hi, en) { return '<h2 class="tp-h">' + svg(icon) + '<span>' + ctx.esc(ctx.tx(hi, en)) + '</span></h2>'; }

  /* only pictures of our own folder are shown (a record may not point the page at another site) */
  function ownPicture(src) { return /^assets\/[\w\/.-]+\.(webp|jpe?g|png)$/.test(src || "") ? src : ""; }

  function heroArt(ctx, t) {
    var src = ownPicture(t.heroPhoto);
    var credit = field(ctx, t, "heroCredit");
    if (src) return '<div class="tp-hero-pic"><img src="' + ctx.esc(src) + '" alt="' + ctx.esc(field(ctx, t, "name")) + '">' + (credit ? '<small class="tp-credit">' + ctx.esc(credit) + '</small>' : "") + '</div>';
    // no photograph held yet: a drawn gopuram, not a picture of some other temple
    return '<div class="tp-hero-pic tp-hero-drawn" aria-hidden="true">' + gopuramSvg() + '</div>';
  }

  function gopuramSvg() {
    function arch(x, y, w, h) { return '<path class="tp-niche" d="M' + x + ' ' + (y + h) + 'v-' + (h - w / 2) + 'a' + (w / 2) + ' ' + (w / 2) + ' 0 01' + w + ' 0v' + (h - w / 2) + 'z"/>'; }
    var out = '<path d="M0 240V194l56-44 46 32 38-22 60 44 62-56 60 46 78-40v86z" opacity=".16"/>', i, k;
    // five storeys, narrower as they rise, each with its ledge and a row of niches
    for (i = 0; i < 5; i++) {
      var w = 184 - i * 22, y = 168 - i * 24, x = 200 - w / 2, count = 7 - i;
      out += '<path d="M' + x + ' ' + y + 'l8 -20h' + (w - 16) + 'l8 20z"/><rect x="' + (x - 5) + '" y="' + (y - 2) + '" width="' + (w + 10) + '" height="5" rx="2"/>';
      for (k = 0; k < count; k++) out += arch(200 - (count * 16 - 8) / 2 + k * 16, y - 16, 8, 13);
    }
    // the barrel roof and its three pots
    out += '<path d="M158 52c0-16 12-22 42-22s42 6 42 22z"/>';
    [176, 200, 224].forEach(function (cx) { out += '<circle cx="' + cx + '" cy="' + (cx === 200 ? 22 : 25) + '" r="4"/><path d="M' + (cx - 1) + ' ' + (cx === 200 ? 8 : 12) + 'h2v14h-2z"/>'; });
    // gateway, and the walls on either side
    out += '<path d="M100 170h200v70H100z"/><path d="M92 168h216v7H92z"/><path class="tp-door" d="M178 240v-38a22 22 0 01 44 0v38z"/>';
    [116, 140, 244, 268].forEach(function (nx) { out += arch(nx, 188, 16, 34); });
    out += '<path d="M34 240v-40h66v40zM300 240v-40h66v40z" opacity=".8"/>';
    for (i = 0; i < 4; i++) out += '<circle cx="' + (42 + i * 16) + '" cy="199" r="6" opacity=".8"/><circle cx="' + (310 + i * 16) + '" cy="199" r="6" opacity=".8"/>';
    return '<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax meet" fill="currentColor">' + out + '</svg>';
  }

  /* ---------------- the visitor guide (tools/temple_research.js) ---------------- */
  var GUIDE = [
    ["deities", "temple", "देवता एवं उप देवता", "Devata and Upa Devatas"],
    ["scripture", "book", "शास्त्रीय एवं पौराणिक सन्दर्भ", "Scriptural references"],
    ["architecture", "temple", "मन्दिर वास्तुकला एवं विशेषताएँ", "Architecture and shrines"],
    ["facilities", "info", "यात्री सुविधाएँ", "Pilgrim facilities"],
    ["circuits", "map", "सुझाए गए तीर्थ-मार्ग", "Suggested pilgrimage routes"],
    ["history", "book", "इतिहास: स्थापना एवं जीर्णोद्धार", "History: founding and renovation"],
    ["steps", "pin", "सीढ़ियाँ एवं चढ़ाई", "Steps and the climb"],
    ["timings", "clock", "दर्शन समय", "Darshan timings"],
    ["bestTime", "calendar", "यात्रा का उत्तम समय", "Best time to visit"],
    ["festivals", "calendar", "प्रमुख उत्सव", "Temple festivals"],
    ["tips", "info", "यात्रियों के लिए सुझाव", "Tips for visitors"],
    ["stays", "home", "निकट ठहरने के स्थान", "Places to stay nearby"],
    ["cautions", "info", "सावधानियाँ एवं ठगी से बचाव", "Cautions and scams"]
  ];
  var STATUS = { official: ["आधिकारिक स्रोत", "Official source"], agreed: ["एकाधिक स्रोत", "Several sources"],
    reported: ["अपुष्ट", "Unconfirmed"], tradition: ["मान्यता", "Tradition"] };

  // approved guides; on this computer also the drafts waiting for review
  function isLocal() { return /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname); }
  if (isLocal()) (function () {
    var js = document.createElement("script");
    js.src = "/swadhyay-temples-guide.draft.js";
    js.onload = function () { if (/^\/temples\//.test(window.location.pathname)) window.dispatchEvent(new PopStateEvent("popstate")); };
    document.head.appendChild(js);
  })();
  function guideOf(t) {
    var draft = isLocal() && window.SwadhyayTempleGuideDraft;
    return (draft && draft[t.id]) || (window.SwadhyayTempleGuide || {})[t.id] || null;
  }
  // a record without timings of its own gets the researched ones, in a card with their labels
  function guideTimings(ctx, t) {
    var g = guideOf(t), sec = g && g.sections.timings;
    return !t.timings && sec && sec.items.length ? ctx.tx("नीचे “दर्शन समय” में देखें", "See “Darshan timings” below") : "";
  }

  // the brief introduction (with sthalapurana and mahima); a record's own `intro` comes before it
  function guideIntro(ctx, t) {
    var g = !t.intro && guideOf(t), sec = g && g.sections.intro;
    if (!sec || !sec.items.length) return "";
    return (sec.draft ? '<p class="tg-draft">' + ctx.esc(ctx.tx("प्रारूप: जाँच बाकी (केवल इस कम्प्यूटर पर)", "Draft, not yet reviewed (shown on this computer only)")) + '</p>' : "") +
      sec.items.map(function (it) {
        var title = field(ctx, it, "title");
        return (title ? '<h3 class="tg-intro-h">' + ctx.esc(title) + '</h3>' : "") + '<p>' + ctx.esc(field(ctx, it, "text")) + '</p>';
      }).join("");
  }

  var KIND = { founded: ["निर्माण", "Founding"], renovated: ["जीर्णोद्धार", "Renovation"], gift: ["दान", "Gift"],
    inscription: ["अभिलेख", "Inscription"], legend: ["कथा", "Legend"] };
  // the page's four parts, in order, with the guide cards of each
  var PARTS = [
    ["spirit", "आध्यात्मिक परिचय", "Spiritual introduction", ["deities", "scripture", "history", "architecture"]],
    ["worship", "पूजा एवं उत्सव", "Worship and festivals", ["timings", "festivals"]],
    ["travel", "यात्रा एवं दर्शन", "Visit and travel", ["steps", "bestTime", "facilities", "tips", "stays", "cautions"]],
    ["nearby", "आसपास के तीर्थ", "Nearby pilgrimage", ["circuits"]]
  ];
  // a route through several places, opened in Google Maps in the order given
  function routeUrl(stops) {
    return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(stops[0]) + "&destination=" + encodeURIComponent(stops[stops.length - 1]) +
      (stops.length > 2 ? "&waypoints=" + encodeURIComponent(stops.slice(1, -1).join("|")) : "");
  }

  var ROLE = { devata: ["प्रधान देवता", "Devata (presiding deity)"], devi: ["देवी", "Devi"], upa: ["उप देवता", "Upa Devata"] };
  var FOLD = { history: 4, festivals: 4 };    // how many items show before "show more"

  function guideHtml(ctx, t, keys) {
    var cards = guideCards(ctx, t, keys);
    return cards ? '<div class="tg">' + cards + '</div>' : "";
  }
  function guideCards(ctx, t, keys) {
    var g = guideOf(t);
    if (!g) return "";
    return keys.map(function (key) {
      var k = GUIDE.filter(function (x) { return x[0] === key; })[0];
      var sec = g.sections[key];
      // the record's own timings, shown in the strip above, come before the researched ones
      if (!sec || (k[0] === "timings" && t.timings)) return "";
      var items = sec.items.map(function (it) {
        var title = field(ctx, it, "title"), when = field(ctx, it, "when"), mark = STATUS[it.status], kind = KIND[it.kind];
        var pic = ownPicture(it.photo), role = key === "deities" && ROLE[it.role];
        return '<li>' + (role ? '<small class="tg-role">' + ctx.esc(ctx.tx(role[0], role[1])) + '</small>' : "") + (key === "deities" && pic ? '<img class="tg-pic" src="' + ctx.esc(pic) + '" alt="' + ctx.esc(title) + '" loading="lazy">' : "") + (key !== "architecture" ? "" : pic ? '<img class="tg-pic" src="' + ctx.esc(pic) + '" alt="' + ctx.esc(title) + '" loading="lazy">'
          : '<span class="tg-pic tg-nopic" aria-hidden="true">' + svg("temple") + '</span>') + (title ? '<b>' + ctx.esc(title) + '</b>' : "") +
          (kind ? '<span class="tg-mark tg-kind">' + ctx.esc(ctx.tx(kind[0], kind[1])) + '</span>' : "") +
          (mark ? '<span class="tg-mark tg-' + ctx.esc(it.status) + '">' + ctx.esc(ctx.tx(mark[0], mark[1])) + '</span>' : "") +
          (when ? '<span class="tg-when">' + ctx.esc(when) + '</span>' : "") +
          '<p>' + ctx.esc(field(ctx, it, "text")) + '</p>' +
          (it.stops && it.stops.length > 1 ? '<p class="tm-links"><a href="' + ctx.esc(routeUrl(it.stops)) + '" target="_blank" rel="noopener">' +
            ctx.esc(ctx.tx("Google Maps पर मार्ग", "Route on Google Maps")) + ' ↗</a></p>' : "") + '</li>';
      });
      var list = items.length ? '<ul>' + items.slice(0, FOLD[key] || items.length).join("") + '</ul>' : "";
      if (FOLD[key] && items.length > FOLD[key]) list += '<details class="tg-more"><summary>' + ctx.esc(ctx.tx("और देखें", "Show more")) + ' (' + (items.length - FOLD[key]) + ')</summary><ul>' + items.slice(FOLD[key]).join("") + '</ul></details>';
      var dated = key === "timings" || key === "facilities" || key === "stays";
      var gap = field(ctx, sec, "gapNote");
      return '<section class="tp-card tg-card tg-sec-' + k[0] + '">' + head(ctx, k[1], k[2], k[3]) +
        (sec.draft ? '<p class="tg-draft">' + ctx.esc(ctx.tx("प्रारूप: जाँच बाकी (केवल इस कम्प्यूटर पर)", "Draft, not yet reviewed (shown on this computer only)")) + '</p>' : "") +
        (dated ? '<p class="tg-asof">' + ctx.esc(ctx.tx("जानकारी एकत्र: ", "Gathered: ") + g.checkedOn) + '</p>' : "") + list + (gap ? '<p class="tg-gap">' + ctx.esc(gap) + '</p>' : "") + '</section>';
    }).join("");
  }
  /* ---------------- saved temples (on this device only) ---------------- */
  var SAVED_KEY = "swadhyay_saved_temples_v1";
  function saved() {
    try { var v = JSON.parse(window.localStorage.getItem(SAVED_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function toggleSaved(id) {
    var list = saved(), at = list.indexOf(id);
    if (at === -1) list.push(id); else list.splice(at, 1);
    try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch (e) { return false; }
    return at === -1;
  }
  function saveText(ctx, on) { return on ? ctx.tx("सहेजा गया ✓", "Saved ✓") : ctx.tx("सहेजें", "Save"); }
  function pointUrl(t) { return "https://www.google.com/maps/search/?api=1&query=" + t.latitude + "," + t.longitude; }
  function actionsHtml(ctx, t) {
    var on = saved().indexOf(t.id) !== -1, g = guideOf(t), site = /^https:\/\/[^\s"<>]+$/.test(t.website || "") ? t.website : "";
    var timed = t.timings || (g && g.sections.timings);
    return '<div class="tp-actions">' +
      '<a class="tp-act tp-act-main" href="' + ctx.esc(googleUrl(t)) + '" target="_blank" rel="noopener">' + svg("pin") + ctx.esc(ctx.tx("मार्ग देखें", "Navigate")) + '</a>' +
      (timed ? '<button type="button" class="tp-act" data-jump="' + (t.timings ? "tpStrip" : "tp-worship") + '">' + svg("clock") + ctx.esc(ctx.tx("दर्शन समय", "Darshan timings")) + '</button>' : "") +
      '<button type="button" class="tp-act" id="tpSave" aria-pressed="' + on + '">' + svg("star") + '<span>' + ctx.esc(saveText(ctx, on)) + '</span></button>' +
      '<button type="button" class="tp-act" id="tpShare">' + svg("map") + '<span>' + ctx.esc(ctx.tx("साझा करें", "Share")) + '</span></button>' +
      (site ? '<a class="tp-act" href="' + ctx.esc(site) + '" target="_blank" rel="noopener">' + svg("temple") + ctx.esc(field(ctx, t, "websiteName") || ctx.tx("आधिकारिक वेबसाइट", "Official website")) + ' ↗</a>' : "") +
      '</div>' + (g ? '<p class="tp-asof">' + ctx.esc(ctx.tx("यात्रा-जानकारी एकत्र: ", "Visitor information gathered: ") + g.checkedOn) + '</p>' : "");
  }
  // copy, then say so on the button for a moment
  function copyText(ctx, button, text) {
    var label = button.querySelector("span") || button, was = label.textContent;
    function say(hi, en) { label.textContent = ctx.tx(hi, en); window.setTimeout(function () { label.textContent = was; }, 1800); }
    if (!navigator.clipboard) { say("कॉपी नहीं हुआ", "Could not copy"); return; }
    navigator.clipboard.writeText(text).then(function () { say("कॉपी हो गया", "Copied"); }, function () { say("कॉपी नहीं हुआ", "Could not copy"); });
  }
  var onScroll = null;
  /* ---------------- a temple's own scripture text (record field `mahatmya`, a JSON file under assets/temples/) ----------------
     All of it sits, folded, at the foot of the sthala purana card: verses with meanings and the visiting notes. */
  function mahatmyaSlot(t) {
    return /^assets\/temples\/[a-z0-9-]+\/[a-z0-9-]+\.json$/.test(t.mahatmya || "") ? '<div class="tm-mahatmya" data-mahatmya></div>' : "";
  }
  function mountMahatmya(ctx, t) {
    var slot = document.querySelector("[data-mahatmya]");
    if (!slot) return;
    var mine = alive;
    function p(text, cls) { return text ? '<p' + (cls ? ' class="' + cls + '"' : "") + ' lang="hi">' + ctx.esc(text) + '</p>' : ""; }
    function part(hi, en, body) { return '<section><h3>' + ctx.esc(ctx.tx(hi, en)) + '</h3>' + body + '</section>'; }
    function fold(title, body, cls) { return '<details class="tg-more' + (cls ? " " + cls : "") + '"><summary lang="hi">' + ctx.esc(title) + '</summary>' + body + '</details>'; }
    fetch("/" + t.mahatmya).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (m) {
      if (mine !== alive) return;
      var verses = '<section>' + (
        m.groups.map(function (g) {
          return fold(g.title, g.verses.map(function (v) {
            return '<div class="tm-verse"><p class="tm-shlok" lang="sa">' + v.lines.map(ctx.esc).join("<br>") + '</p>' + p(v.meaning) + '</div>';
          }).join(""), "tm-verses");
        }).join("") + p(m.colophon, "tm-shlok tm-colophon")) + '</section>';
      var travel = part("योगनरसिंह मंदिर की यात्रा-विधि", "How to visit the Yoga Narasimha temple",
        p(m.travelIntro) + '<ul>' + m.travel.map(function (s) { return '<li>' + p(s) + '</li>'; }).join("") + '</ul>');
      slot.innerHTML = '<details class="tm-whole"><summary><b lang="hi">' + ctx.esc(m.title) + '</b>' + m.subtitle.map(function (s) { return '<small lang="hi">' + ctx.esc(s) + '</small>'; }).join("") +
        '</summary><div class="tg-card tm-text">' + verses + travel + '</div></details>';
    }).catch(function () {
      slot.innerHTML = '<p class="tp-none">' + ctx.esc(ctx.tx("माहात्म्य का पाठ नहीं खुल सका।", "The scripture text could not be loaded.")) + '</p>';
    });
  }

  function mountActions(ctx, t) {
    mountMahatmya(ctx, t);
    var save = document.getElementById("tpSave"), share = document.getElementById("tpShare"), copy = document.getElementById("tpCopy"), up = document.getElementById("tpUp");
    if (save) save.addEventListener("click", function () {
      var on = toggleSaved(t.id);
      save.setAttribute("aria-pressed", on);
      save.querySelector("span").textContent = saveText(ctx, on);
    });
    if (share) share.addEventListener("click", function () {
      var url = window.location.origin + templePath(t);
      if (navigator.share) navigator.share({ title: field(ctx, t, "name"), url: url }).catch(function () { });
      else copyText(ctx, share, url);
    });
    if (copy) copy.addEventListener("click", function () { copyText(ctx, copy, t.latitude + ", " + t.longitude); });
    if (up) {
      up.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
      onScroll = function () { up.hidden = window.scrollY < 700; };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }
  }

  function checkedHtml(ctx, t) {
    var g = guideOf(t);
    return g ? '<p class="tg-checked">' + ctx.esc(ctx.tx("यात्रा-जानकारी की खोज की तिथि: ", "Visitor information gathered on: ") + g.checkedOn +
      ctx.tx("। समय, तिथियाँ और व्यवस्थाएँ बदल सकती हैं।", ". Timings, dates and arrangements may change.")) + '</p>' : "";
  }

  function templeHtml(ctx, d, t) {
    var isHi = ctx.tx("hi", "en") === "hi";
    var name = field(ctx, t, "name"), other = (isHi ? t.name : t.nameHi) || "";
    var district = field(ctx, t, "district"), spot = field(ctx, t, "place"), state = stateName(ctx, t.state);
    var form = field(ctx, t, "form"), period = field(ctx, t, "period"), about = field(ctx, t, "description");
    var tradition = field(ctx, t, "tradition") || ctx.tx(d.traditionHi || "", d.tradition || ""), features = field(ctx, t, "features");
    function chip(icon, text) { return text ? '<span class="tp-chip">' + svg(icon) + ctx.esc(text) + '</span>' : ""; }
    function row(label, value) { return value ? '<div><dt>' + ctx.esc(label) + '</dt><dd>' + ctx.esc(value) + '</dd></div>' : ""; }
    function crumb(href, text) { return '<li><a href="' + ctx.esc(href) + '">' + ctx.esc(text) + '</a></li>'; }
    var gps = "";
    if (hasPoint(t)) gps = ctx.tx("लगभग ", "approx. ") + t.latitude.toFixed(2) + "° N, " + t.longitude.toFixed(2) + "° E";
    if (gps && t.areaPin) gps += ctx.tx(" — केवल क्षेत्र का चिह्न; सटीक स्थान सत्यापित नहीं", " — marks the area only; the exact spot is not verified");

    var crumbs = '<nav class="tp-crumbs" aria-label="' + ctx.esc(ctx.tx("पथ", "Breadcrumb")) + '"><ol>' +
      '<li><a href="/" aria-label="' + ctx.esc(ctx.tx("होम", "Home")) + '">' + svg("home") + '</a></li>' +
      crumb("/temples", t.abroad ? ctx.tx("मन्दिर", "Temples") : ctx.tx("भारत के मन्दिर", "Temples of India")) +
      crumb("/temples?state=" + encodeURIComponent(t.state), state) +
      (t.district ? crumb("/temples?q=" + encodeURIComponent(t.district), district) : "") +
      '<li aria-current="page">' + ctx.esc(name) + '</li></ol></nav>';

    var side = ownPicture(t.heroSideArt) || d.art;
    var hero = '<header class="tp-hero">' + heroArt(ctx, t) + '<div class="tp-hero-text">' +
      (side ? '<img class="tp-watermark' + (ownPicture(t.heroSideArt) ? ' tp-watermark-own' : '') + '" src="' + ctx.esc(side) + '" alt="" aria-hidden="true">' : "") +
      '<h1>' + ctx.esc(name) + '</h1>' +
      (other ? '<p class="tp-other" lang="' + (isHi ? "en" : "hi") + '">' + ctx.esc(other) + '</p>' : "") +
      (t.localName ? '<p class="tp-local" lang="' + ctx.esc(t.localLang || "") + '">' + ctx.esc(t.localName) + '</p>' : "") +
      '<div class="tp-rule" aria-hidden="true"><span>ॐ</span></div>' +
      '<div class="tp-chips">' + (d.parent && deity(d.parent) ? '<a class="tp-chip" href="' + pagePath(d.parent) + '">' + svg("deity") + ctx.esc(ctx.tx(deity(d.parent).hi, deity(d.parent).en)) + '</a>' : "") + '<a class="tp-chip" href="' + pagePath(d.key) + '">' + svg("deity") + ctx.esc(ctx.tx(d.hi, d.en)) + '</a>' + chip("lamp", tradition) + categoryNames(ctx, t).map(function (c) { return chip("star", c); }).join("") + chip("temple", form) + '</div>' +
      '<p class="tp-where">' + svg("pin") + '<span>' + ctx.esc([spot, district && ctx.tx(district + " ज़िला", district + " district"), state === stateName(ctx, "India") ? "" : state, t.abroad ? "" : ctx.tx("भारत", "India")].filter(Boolean).join(", ")) + '</span></p>' + actionsHtml(ctx, t) +
      (here ? '<p class="tp-from">' + ctx.esc(ctx.tx("आपसे ", "From you: ") + kmText(ctx, distance(t))) + '</p>' : "") +
      // the badge is earned, record by record: "verified: true" once someone has checked it
      (t.verified === true ? '<p class="tp-verified">' + svg("check") + ctx.esc(ctx.tx("प्रमाणित जानकारी", "Verified information")) + '</p>' : "") +
      '</div></header>';

    var murti = ownPicture(t.deityPhoto), large = murti || ownPicture(d.art), figure = large || (d.img ? "assets/deity/" + d.img + ".webp" : "");
    var note = murti ? field(ctx, t, "deityCredit") : ctx.tx("प्रतीक चित्र — इस मन्दिर के विग्रह का नहीं", "Representative picture, not this temple's murti");
    var deityCard = '<figure class="tp-card tp-deity">' + (figure ? '<img' + (large ? "" : ' class="tp-deity-small"') + ' src="' + ctx.esc(figure) + '" alt="' + ctx.esc(ctx.tx(d.hi, d.en)) + '" loading="lazy">' : "") +
      '<figcaption><b>' + svg("deity") + ctx.esc(murti ? ctx.tx("मूल विराजमान", "Presiding deity") : ctx.tx("आराध्य देव", "Deity")) + '</b><span>' + ctx.esc(ctx.tx(d.hi, d.en)) + '</span>' +
      (note ? '<small>' + ctx.esc(note) + '</small>' : "") + '</figcaption></figure>';

    function paras(list) { return [].concat(list).map(function (p) { return '<p>' + ctx.esc(p) + '</p>'; }).join(""); }
    function points(list) { return '<ul class="tp-features">' + list.map(function (f) { return '<li>' + svg("check") + '<span>' + ctx.esc(f) + '</span></li>'; }).join("") + '</ul>'; }
    var second = features && features.length
      ? head(ctx, "star", "मुख्य विशेषताएँ", "Key features") + points(features)
      : period ? head(ctx, "star", "इतिहास एवं काल", "History and period") + '<p>' + ctx.esc(period) + '</p>' : "";
    var intro = '<section class="tp-card tp-intro">' + head(ctx, "temple", "संक्षिप्त परिचय", "Introduction") + (guideIntro(ctx, t) || paras(field(ctx, t, "intro") || about)) +
      (second ? '<div class="tp-sub">' + second + '</div>' : "") + '</section>';

    var info = '<section class="tp-card tp-info">' + head(ctx, "info", "मुख्य जानकारी", "Key information") + '<dl>' +
      row(ctx.tx("मुख्य देवता", "Deity"), ctx.tx(d.hi, d.en)) + row(ctx.tx("स्वरूप", "Form"), form) + row(ctx.tx("श्रेणी", "Category"), categoryNames(ctx, t).join(", ")) +
      row(ctx.tx("मन्दिर प्रकार", "Tradition"), tradition) + row(t.abroad ? ctx.tx("देश", "Country") : ctx.tx("राज्य", "State"), state) + row(ctx.tx("ज़िला", "District"), district) +
      row(ctx.tx("स्थान", "Place"), spot) + row(ctx.tx("तीर्थ क्षेत्र", "Sacred area"), field(ctx, t, "area")) + row(ctx.tx("पिन कोड", "PIN code"), t.pin) + (features && features.length ? row(ctx.tx("काल", "Period"), period) : "") + (gps ? '<div><dt>' + ctx.esc(ctx.tx("समन्वय (GPS)", "GPS")) + '</dt><dd><a class="tp-gps" href="' + ctx.esc(pointUrl(t)) + '" target="_blank" rel="noopener">' + ctx.esc(gps) + '</a> <button type="button" class="tp-copy" id="tpCopy"><span>' + ctx.esc(ctx.tx("कॉपी", "Copy")) + '</span></button></dd></div>' : "") + '</dl>' +
      (hasPoint(t) ? '<div class="tm-mapbox tp-map"><div id="tmMap" class="tm-map"></div>' +
      '<p class="tm-map-msg" id="tmMapMsg">' + ctx.esc(ctx.tx("मानचित्र लोड हो रहा है…", "Loading the map…")) + '</p>' +
      '<a class="tp-mapbtn" href="' + pagePath(d.key, t.id) + '">' + svg("map") + ctx.esc(ctx.tx("मानचित्र देखें", "View map")) + '</a></div>'
        : '<p class="tp-none">' + ctx.esc(ctx.tx("सटीक स्थान अभी जोड़ा नहीं गया", "Exact location not yet added")) + '</p>') + '</section>';

    var purana = field(ctx, t, "purana"), significance = field(ctx, t, "significance");
    var remark = field(ctx, t, "puranaNote"), region = field(ctx, t, "kshetra");
    // "name: text" points get the name in bold
    function named(list) {
      return '<ul class="tp-features">' + list.map(function (f) {
        var cut = f.indexOf(":") + 1;
        return '<li>' + svg("check") + '<span>' + (cut ? '<b>' + ctx.esc(f.slice(0, cut)) + '</b>' : "") + ctx.esc(f.slice(cut)) + '</span></li>';
      }).join("") + '</ul>';
    }
    var tale = purana ? '<section class="tp-card tp-purana">' + head(ctx, "book", "स्थलपुराण", "Sthala Purana") + paras(purana) +
      (remark ? '<p class="tp-purana-note">' + ctx.esc(remark) + '</p>' : "") + mahatmyaSlot(t) + '</section>' : "";
    var lists = (significance ? '<section class="tp-card tp-significance">' + head(ctx, "star", "धार्मिक महत्त्व", "Religious significance") + points(significance) + '</section>' : "") +
      (region ? '<section class="tp-card tp-region">' + head(ctx, "pin", "क्षेत्र का विशेष महत्त्व", "Significance of the kshetra") + named(region) + '</section>' : "");
    var story = tale + (lists ? '<div class="tp-lists">' + lists + '</div>' : "");
    if (story) story = '<div class="tp-story">' + story + '</div>';

    function fact(icon, hi, en, body) { return '<div class="tp-fact">' + svg(icon) + '<div><h3>' + ctx.esc(ctx.tx(hi, en)) + '</h3>' + body + '</div></div>'; }
    function small(value) { return [].concat(value || []).map(function (v) { return v ? '<p class="tp-small">' + ctx.esc(v) + '</p>' : ""; }).join(""); }
    function text(value, extra) { return value ? paras(value) + small(extra) : '<p class="tp-none">' + ctx.esc(ctx.tx("जानकारी अभी उपलब्ध नहीं", "Not yet available")) + '</p>'; }
    var festival = field(ctx, t, "festivals"), fest = d.festival;
    var strip = '<section class="tp-card tp-strip" id="tpStrip">' +
      fact("clock", "दर्शन समय", "Darshan timings", text(field(ctx, t, "timings") || guideTimings(ctx, t), field(ctx, t, "timingsNote"))) +
      fact("calendar", "मुख्य उत्सव", "Main festivals", festival || !fest ? text(festival)
        : '<p>' + (fest.path ? '<a href="' + ctx.esc(fest.path) + '">' + ctx.esc(ctx.tx(fest.hi, fest.en)) + '</a>' : ctx.esc(ctx.tx(fest.hi, fest.en))) + '<br>' + ctx.esc(ctx.tx(fest.whenHi || "", fest.when || "")) + '</p>' + small(field(ctx, t, "festivalNotes"))) +
      fact("lamp", "विशेष पूजा", "Special worship", text(field(ctx, t, "puja"), field(ctx, t, "pujaNote"))) +
      fact("pin", "कैसे पहुँचें", "How to reach", (field(ctx, t, "reach") ? '<p>' + ctx.esc(field(ctx, t, "reach")) + '</p>' : "") + '<p class="tm-links">' + linksHtml(ctx, t, true) + '</p>') +
      '</section>';

    // the long directions have their own card under the four boxes
    var routes = field(ctx, t, "routes"), address = field(ctx, t, "address");
    var reach = routes || address ? '<section class="tp-card tp-routes">' + head(ctx, "pin", "कैसे पहुँचें", "How to reach") +
      (address ? '<p class="tp-address"><b>' + ctx.esc(ctx.tx("मन्दिर का पता: ", "Temple address: ")) + '</b>' + ctx.esc(address) + '</p>' : "") +
      (routes ? '<div class="tp-route-list">' + routes.map(function (r) { return '<div><h3>' + ctx.esc(r.title) + '</h3>' + points(r.lines) + '</div>'; }).join("") + '</div>' : "") +
      '</section>' : "";

    var photos = (t.photos || []).filter(function (p) { return ownPicture(p.src); });
    var gallery = '<section class="tp-card tp-gallery">' + head(ctx, "photo", "छायाचित्र (चित्र संग्रह)", "Photo gallery") +
      (photos.length ? '<div class="tp-reel"><button type="button" class="tp-arrow" data-step="-1" aria-label="' + ctx.esc(ctx.tx("पिछले चित्र", "Previous pictures")) + '">‹</button><div class="tp-shots" id="tpShots">' +
        photos.map(function (p) {
          var caption = field(ctx, p, "caption");
          return '<a href="' + ctx.esc(p.src) + '" target="_blank" rel="noopener"><img src="' + ctx.esc(p.src) + '" alt="' + ctx.esc(caption || name) + '" loading="lazy">' + (caption ? '<span>' + ctx.esc(caption) + '</span>' : "") + '</a>';
        }).join("") + '</div><button type="button" class="tp-arrow" data-step="1" aria-label="' + ctx.esc(ctx.tx("अगले चित्र", "Next pictures")) + '">›</button></div>'
        : '<p class="tp-none">' + ctx.esc(ctx.tx("इस मन्दिर के चित्र अभी जोड़े नहीं गए हैं।", "Pictures of this temple have not been added yet.")) + '</p>') + '</section>';

    var others = nearestTo(t, 4).map(function (n) {
      return '<a class="tm-card tm-card-link" href="' + templePath(n.t) + '"><span class="tm-name">' + ctx.esc(field(ctx, n.t, "name")) + '</span>' +
        '<span class="tm-place">' + ctx.esc(place(ctx, n.t)) + '</span><span class="tm-dist">' + ctx.esc(kmText(ctx, n.km)) + '</span></a>';
    }).join("");

    var nearby = others ? '<h3 class="tm-h">' + ctx.esc(ctx.tx("निकट के अन्य मन्दिर (सीधी दूरी)", "Other temples nearby (straight-line distance)")) + '</h3><div class="tm-cards">' + others + '</div>' : "";
    // the deities of the temple stand in the first row, beside the murti and the key information
    var deitiesCard = guideCards(ctx, t, ["deities"]);
    var before = { spirit: '<div class="tp-row">' + deityCard + intro + info + deitiesCard + '</div>' + story, travel: reach }, after = { nearby: nearby };
    var parts = PARTS.map(function (p) {
      var body = (before[p[0]] || "") + guideHtml(ctx, t, deitiesCard ? p[3].filter(function (k) { return k !== "deities"; }) : p[3]) + (after[p[0]] || "");
      return body ? { id: "tp-" + p[0], label: ctx.tx(p[1], p[2]), body: body } : null;
    }).filter(Boolean);
    // buttons, not "#" links: the app's router owns the address
    var tabs = '<nav class="tp-tabs" aria-label="' + ctx.esc(ctx.tx("पृष्ठ के भाग", "Parts of this page")) + '">' + parts.map(function (p) {
      return '<button type="button" data-jump="' + p.id + '">' + ctx.esc(p.label) + '</button>';
    }).join("") + '</nav>';
    var sections = parts.map(function (p) { return '<section class="tp-part" id="' + p.id + '"><h2 class="tp-part-h">' + ctx.esc(p.label) + '</h2>' + p.body + '</section>'; }).join("");
    var report = '<p class="tg-checked"><a href="/feedback">' + ctx.esc(ctx.tx("कोई जानकारी गलत है? हमें बताएँ", "Something wrong here? Tell us")) + '</a></p>';

    return '<main class="content-pad tm-wrap tp">' + crumbs + hero + strip + tabs + sections + gallery + checkedHtml(ctx, t) + report +
      noteHtml(ctx) +
      '<button type="button" class="tp-up" id="tpUp" hidden aria-label="' + ctx.esc(ctx.tx("ऊपर जाएँ", "Back to top")) + '">↑</button></main>';
  }

  function pageHtml(ctx) {
    var d = ctx.sub ? deity(ctx.sub) : null;
    if (!d) return masterHtml(ctx);
    var t = ctx.item ? temple(d.key, ctx.item) : null;
    return t ? templeHtml(ctx, d, t) : deityHtml(ctx, d);
  }

  /* ---------------- the map ---------------- */
  function loadLib() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    if (libPromise) return libPromise;
    libPromise = new Promise(function (resolve, reject) {
      var css = document.createElement("link");
      css.rel = "stylesheet"; css.href = LIB + ".css"; css.integrity = LIB_CSS_HASH; css.crossOrigin = "anonymous";
      var js = document.createElement("script");
      js.src = LIB + ".js"; js.integrity = LIB_JS_HASH; js.crossOrigin = "anonymous";
      js.onload = function () { if (window.maplibregl) resolve(window.maplibregl); else reject(new Error("no map library")); };
      js.onerror = function () { libPromise = null; js.remove(); css.remove(); reject(new Error("map library did not load")); };
      document.head.appendChild(css);
      document.head.appendChild(js);
    });
    return libPromise;
  }

  function mapMessage(text) {
    var m = document.getElementById("tmMapMsg");
    if (m) { m.textContent = text || ""; m.hidden = !text; }
  }

  /* a map in #tmMap; resolves to the map library once the map exists, or to null if the page has been left meanwhile */
  function openMap(ctx, mine, view) {
    function failed() { if (mine === alive) mapMessage(ctx.tx("मानचित्र नहीं खुल सका।", "The map could not be opened.")); }
    return loadLib().then(function (gl) {
      var host = document.getElementById("tmMap");
      if (mine !== alive || !host) return null;
      map = new gl.Map(Object.assign({ container: host, style: STYLE_URL, maxPitch: 60, cooperativeGestures: true, attributionControl: { compact: true } }, view));
      if (view.interactive !== false) {
        map.addControl(new gl.NavigationControl(), "top-right");
        map.addControl(new gl.FullscreenControl(), "top-right");
        map.addControl(new gl.ScaleControl({ unit: "metric" }), "bottom-left");
      }
      map.on("style.load", function () {
        HIDDEN_LAYERS.forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none"); });
      });
      // the message goes with the first map tiles ("load" waits for every one of them, which can be slow)
      map.on("sourcedata", function (e) { if (e.tile) mapMessage(""); });
      var ready = false;
      map.on("load", function () { ready = true; });
      map.on("error", function () { if (!ready && !map.isStyleLoaded()) failed(); });   // a missing tile later on is not worth a message
      return gl;
    }).catch(function () { failed(); return null; });
  }

  function popupFor(gl, ctx, t) {
    return new gl.Popup({ offset: 24, maxWidth: "260px", focusAfterOpen: false, closeOnClick: false })
      .setHTML('<div class="tm-popup"><strong>' + ctx.esc(field(ctx, t, "name")) + '</strong><span>' + ctx.esc(place(ctx, t)) + '</span>' +
        '<a href="' + templePath(t) + '">' + ctx.esc(ctx.tx("मन्दिर का पृष्ठ", "View temple")) + ' →</a></div>');
  }

  /* one temple's page: a small still map with a pin on the temple, and the arrows of the picture row */
  function mountTemple(ctx, t) {
    var mine = alive, shots = document.getElementById("tpShots");
    mountActions(ctx, t);
    document.querySelectorAll("[data-jump]").forEach(function (b) {
      b.addEventListener("click", function () {
        var part = document.getElementById(b.getAttribute("data-jump"));
        if (part) part.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    document.querySelectorAll(".tp-arrow").forEach(function (b) {
      b.addEventListener("click", function () { shots.scrollBy({ left: Number(b.getAttribute("data-step")) * shots.clientWidth * 0.8, behavior: "smooth" }); });
    });
    if (hasPoint(t)) openMap(ctx, mine, { center: [t.longitude, t.latitude], zoom: 10.5, interactive: false }).then(function (gl) {
      if (!gl) return;
      new gl.Marker({ color: "#c4161c" }).setLngLat([t.longitude, t.latitude]).addTo(map);
    });
  }

  /* asked only when the visitor presses the button; the browser (or phone) puts its own permission question */
  function locate(ctx) {
    function say(hi, en) { var m = document.getElementById("tmNearMsg"); if (m) m.textContent = ctx.tx(hi, en); }
    if (!navigator.geolocation) { say("इस उपकरण पर स्थान-सेवा उपलब्ध नहीं है।", "Location is not available on this device."); return; }
    locating = true;
    if (onLocation) onLocation(false);
    navigator.geolocation.getCurrentPosition(function (pos) {
      locating = false;
      here = { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy };
      if (onLocation) onLocation(true);
    }, function (err) {
      locating = false;
      if (onLocation) onLocation(false);
      if (err && err.code === 1) say("स्थान की अनुमति नहीं मिली। ब्राउज़र या फ़ोन की सेटिंग में इस साइट को अनुमति देकर फिर प्रयास करें।",
        "Location permission was not given. Allow location for this site in your browser or phone settings, then try again.");
      else say("आपका स्थान पता नहीं चल सका। फ़ोन की लोकेशन चालू करके फिर प्रयास करें।",
        "Your location could not be found. Check that location is switched on, then try again.");
    }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
  }

  function unmount() {
    if (onScroll) { window.removeEventListener("scroll", onScroll); onScroll = null; }
    alive++;
    markers = {};
    meMarker = null;
    onLocation = null;
    if (map) { try { map.remove(); } catch (e) {} map = null; }
  }

  function mount(ctx) {
    unmount();
    var one = ctx.sub && ctx.item ? temple(ctx.sub, ctx.item) : null;
    if (one) { mountTemple(ctx, one); return; }
    var list = document.getElementById("tmList");
    if (!list) return;
    var mine = alive, d = ctx.sub ? deity(ctx.sub) : null, key = d ? d.key : "";
    var search = document.getElementById("tmSearch"), stateSel = document.getElementById("tmState"), godSel = document.getElementById("tmGod"), groupSel = document.getElementById("tmGroup");
    var all = ofDeity(key), shown = all, selected = null;

    var nearBtn = document.getElementById("tmNear"), radiusSel = document.getElementById("tmRadius");

    /* everything shown; or, with the visitor's position known, that position and the three nearest */
    function fit(animate) {
      var pinned = shown.filter(hasPoint);
      if (!map || !pinned.length) return;
      var box = new window.maplibregl.LngLatBounds();
      (here ? pinned.slice(0, 3) : pinned).forEach(function (t) { box.extend([t.longitude, t.latitude]); });
      if (here) box.extend([here.lon, here.lat]);
      map.fitBounds(box, { padding: 40, maxZoom: here ? 11 : 9, duration: animate ? 800 : 0 });
    }

    function syncMe() {
      if (!map || !here) { if (meMarker) { meMarker.remove(); meMarker = null; } return; }
      if (!meMarker) {
        var dot = document.createElement("div");
        dot.className = "tm-me"; dot.title = ctx.tx("आपका स्थान", "Your location");
        meMarker = new window.maplibregl.Marker({ element: dot }).setLngLat([here.lon, here.lat]).addTo(map);
      } else meMarker.setLngLat([here.lon, here.lat]);
    }

    function paintNear() {
      if (!nearBtn) return;
      nearBtn.disabled = locating;
      nearBtn.classList.toggle("active", !!here);
      nearBtn.textContent = locating ? ctx.tx("आपका स्थान खोज रहे हैं…", "Finding your location…") :
        here ? "✕ " + ctx.tx("निकटता-क्रम बन्द करें", "Stop sorting by distance") : "📍 " + ctx.tx("मेरे निकट के मन्दिर", "Temples near me");
      if (radiusSel) { radiusSel.hidden = !here; radiusSel.value = radius; }
      var msg = document.getElementById("tmNearMsg");
      if (!msg) return;
      var rough = here && here.accuracy > 5000 ? " " + ctx.tx("(स्थान अनुमानित है)", "(your location is only approximate)") : "";
      msg.textContent = here ? ctx.tx("सबसे निकट के मन्दिर पहले — सीधी रेखा की दूरी", "Nearest temples first, by straight-line distance") + rough :
        ctx.tx("आपका स्थान सहेजा नहीं जाता।", "Your location is not saved.");
    }

    function syncMarkers() {
      Object.keys(markers).forEach(function (id) {
        var on = shown.some(function (t) { return t.id === id; }), m = markers[id];
        m.getElement().style.display = on ? "" : "none";
        m.getElement().classList.toggle("is-active", id === selected);
        if (!on && m.getPopup().isOpen()) m.togglePopup();
      });
    }

    function showDetail(t) {
      var box = document.getElementById("tmDetail");
      if (!box) return;
      box.hidden = !t;
      box.innerHTML = !t ? "" : '<button type="button" class="tm-close" aria-label="' + ctx.esc(ctx.tx("बन्द करें", "Close")) + '">×</button>' +
        linkedNames(ctx, t) + factsHtml(ctx, t) + '<div class="tm-links"><a class="tm-link" href="' + templePath(t) + '">' + ctx.esc(ctx.tx("मन्दिर का पृष्ठ", "View temple")) + ' →</a>' + linksHtml(ctx, t) + '</div>';
      var close = box.querySelector(".tm-close");
      if (close) close.addEventListener("click", function () { select(null); fit(true); });
    }

    function fly(t) {
      if (!map || !t || !hasPoint(t)) return;
      map.flyTo({ center: [t.longitude, t.latitude], zoom: 10, speed: 1.2 });
      Object.keys(markers).forEach(function (id) {
        var open = markers[id].getPopup().isOpen();
        if (open !== (id === t.id)) markers[id].togglePopup();
      });
    }

    function select(id) {
      var t = all.filter(function (x) { return x.id === id; })[0] || null;
      selected = t ? t.id : null;
      list.querySelectorAll("[data-temple]").forEach(function (b) {
        var on = b.getAttribute("data-temple") === selected;
        b.classList.toggle("active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      showDetail(t);
      syncMarkers();
      if (!t && map) Object.keys(markers).forEach(function (k) { if (markers[k].getPopup().isOpen()) markers[k].togglePopup(); });
    }

    function draw() {
      var q = search ? search.value.trim() : "", state = stateSel ? stateSel.value : "", god = godSel ? godSel.value : key, group = groupSel ? groupSel.value : "";
      shown = all.filter(function (t) { return matches(t, q, state, god, group); });
      var tooFar = null;
      if (here) {
        shown.sort(function (a, b) { return distance(a) - distance(b); });
        if (radius) {
          var near = shown.filter(function (t) { return distance(t) <= Number(radius); });
          if (!near.length) tooFar = shown[0] || null;
          shown = near;
        }
      }
      list.innerHTML = tooFar ? '<div class="empty-state">' + ctx.esc(ctx.tx(radius + " कि.मी. के भीतर कोई मन्दिर नहीं है। सबसे निकट: ", "No temple within " + radius + " km. The nearest is ") +
          field(ctx, tooFar, "name") + ", " + place(ctx, tooFar) + " (" + kmText(ctx, distance(tooFar)) + ")") + '</div>'
        : d ? deityList(ctx, shown) : masterList(ctx, shown);
      paintNear();
      var count = document.getElementById("tmCount");
      if (count) count.textContent = ctx.tx(shown.length + " मन्दिर", shown.length + (shown.length === 1 ? " temple" : " temples"));
      if (d) {
        select(shown.some(function (t) { return t.id === selected; }) ? selected : null);
      }
    }

    [search, stateSel, godSel, groupSel].forEach(function (el) {
      if (el) el.addEventListener(el === search ? "input" : "change", function () { draw(); if (d && !selected) fit(true); });
    });
    if (nearBtn) nearBtn.addEventListener("click", function () {
      if (!here) { locate(ctx); return; }
      here = null; radius = "";
      draw(); syncMe(); fit(true);
    });
    if (radiusSel) radiusSel.addEventListener("change", function () { radius = radiusSel.value; draw(); if (d && !selected) fit(true); });
    onLocation = function (found) {
      if (!found) { paintNear(); return; }
      draw(); list.scrollTop = 0;
      if (d) { select(null); syncMe(); fit(true); }
    };
    // /temples?state=…&q=… : the links of a temple page's breadcrumb
    if (!d && stateSel && ctx.state) stateSel.value = ctx.state;
    if (!d && search && ctx.q) search.value = ctx.q;
    draw();
    if (!d) {
      if (ctx.state || ctx.q) { var bar = document.querySelector(".tm-nearbar"); if (bar) bar.scrollIntoView({ block: "start" }); }
      return;
    }

    list.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-temple]") : null;
      if (!b) return;
      select(b.getAttribute("data-temple"));
      fly(all.filter(function (t) { return t.id === selected; })[0]);
      var box = document.querySelector(".tm-mapbox");
      if (box && window.matchMedia("(max-width: 860px)").matches) box.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    if (ctx.temple) {
      select(ctx.temple);
      var cur = list.querySelector(".tm-item.active");
      if (cur) list.scrollTop = cur.offsetTop - list.offsetTop;
    }

    openMap(ctx, mine, { bounds: INDIA }).then(function (gl) {
      if (!gl) return;
      map.on("load", function () {
        var sel = all.filter(function (t) { return t.id === selected; })[0];
        if (sel) fly(sel); else fit(false);
      });
      all.filter(hasPoint).forEach(function (t) {
        var node = document.createElement("button");
        node.type = "button"; node.className = "tm-marker"; node.innerHTML = icon(ctx, deity(t.god));
        node.title = field(ctx, t, "name");
        node.addEventListener("click", function (e) { e.stopPropagation(); select(t.id); fly(t); });
        markers[t.id] = new gl.Marker({ element: node }).setLngLat([t.longitude, t.latitude]).setPopup(popupFor(gl, ctx, t)).addTo(map);
        node.setAttribute("aria-label", field(ctx, t, "name") + ", " + place(ctx, t));
      });
      syncMarkers();
      syncMe();
    });
  }

  window.SwadhyayTemples = { pageHtml: pageHtml, mount: mount, unmount: unmount, deity: deity, temple: temple };
})();
