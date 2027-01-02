/* Swadhyay — app shell logic. Vanilla JS, hash-router, localStorage-backed. */
(function () {
  "use strict";

  /* Book files come from the site itself, or from a CDN folder when swadhyay-config.js names one. */
  var CDN_BOOKS = (typeof window !== "undefined" && window.SWADHYAY_CDN && window.SWADHYAY_CDN.books) || "";
  if (CDN_BOOKS && CDN_BOOKS.slice(-1) !== "/") CDN_BOOKS += "/";
  var BOOKS_DIR = CDN_BOOKS || "Gita Press Books/Gita Press Books/";

  var CATEGORY_META = [
    { key: "all", hi: "सभी", en: "All", icon: "ॐ" },
    { key: "Vedas", hi: "वेद", en: "Vedas", icon: "ॐ" },
    { key: "Upanishad", hi: "उपनिषद्", en: "Upanishads", icon: "📖" },
    { key: "Vedant", hi: "वेदान्त", en: "Vedanta", icon: "🧘" },
    { key: "Gita", hi: "गीता", en: "Gita", icon: "📗" },
    { key: "Purans", hi: "पुराण", en: "Puranas", icon: "🏛️" },
    { key: "Upa Puran", hi: "उपपुराण", en: "Upapuranas", icon: "⛩️" },
    { key: "Itihasas", hi: "इतिहास", en: "Itihasa (Epics)", icon: "📚" },
    { key: "Stotra evam Naamavali", hi: "स्तोत्र एवं नामावली", en: "Stotras & Namavali", icon: "🙏" },
    { key: "Bajans", hi: "भजन", en: "Bhajans", icon: "🎵" },
    { key: "Pravachan", hi: "प्रवचन", en: "Discourses", icon: "🎤" },
    { key: "Siksha evam Katha", hi: "शिक्षा एवं कथा", en: "Teachings & Stories", icon: "💡" },
    { key: "Balaupayogi", hi: "बालोपयोगी", en: "For Children", icon: "🧒" },
    { key: "Nitya Puja evam Karmakand", hi: "नित्य पुजा एवं कर्मकाण्ड", en: "Daily Worship & Rituals", icon: "🔔" },
    { key: "Swami Sharnanand Sahitya", hi: "स्वामी शरणानन्द जी महाराज साहित्य", en: "Swami Sharnanand Ji Maharaj Literature", icon: "🕉️" },
    { key: "Teerth Sthal", hi: "तीर्थ स्थल", en: "Pilgrimage Places", icon: "🛕" }
  ];
  var CATEGORY_BY_KEY = {};
  CATEGORY_META.forEach(function (c) { CATEGORY_BY_KEY[c.key] = c; });

  var PALETTE = [
    ["#a51512", "#7a0f0d"], ["#c45911", "#8f3d0a"], ["#1066b1", "#0a4a82"],
    ["#7a4b1f", "#4f3013"], ["#9c1f5c", "#6c1540"], ["#2f6b3a", "#1f4a27"],
    ["#6a3fa0", "#472a6d"], ["#b8860b", "#7d5c07"]
  ];

  /* ==================== पंचांग (approximate astronomical panchang) ====================
     Low-precision Sun/Moon position formulas (abbreviated Meeus algorithms, accurate to a
     fraction of a degree -- ample for tithi/nakshatra/yoga/karan display purposes) plus the
     classic NOAA/Almanac sunrise-sunset equation. This is an approximation, not a substitute
     for a published, ephemeris-verified panchang. */
  var PANCHANG_CITIES = [
    { key: "delhi", hi: "दिल्ली", lat: 28.6139, lon: 77.2090, tz: 5.5 },
    { key: "mumbai", hi: "मुंबई", lat: 19.0760, lon: 72.8777, tz: 5.5 },
    { key: "varanasi", hi: "वाराणसी", lat: 25.3176, lon: 82.9739, tz: 5.5 },
    { key: "chennai", hi: "चेन्नई", lat: 13.0827, lon: 80.2707, tz: 5.5 },
    { key: "kolkata", hi: "कोलकाता", lat: 22.5726, lon: 88.3639, tz: 5.5 },
    { key: "bengaluru", hi: "बैंगलोर", lat: 12.9716, lon: 77.5946, tz: 5.5 }
  ];
  var TITHI_NAMES = ["प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी"];
  var NAKSHATRA_NAMES = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाती", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"];
  var YOGA_NAMES = ["विष्कुम्भ", "प्रीति", "आयुष्मान्", "सौभाग्य", "शोभन", "अतिगण्ड", "सुकर्मा", "धृति", "शूल", "गण्ड", "वृद्धि", "ध्रुव", "व्याघात", "हर्षण", "वज्र", "सिद्धि", "व्यतीपात", "वरीयान्", "परिघ", "शिव", "सिद्ध", "साध्य", "शुभ", "शुक्ल", "ब्रह्म", "ऐन्द्र", "वैधृति"];
  var KARAN_MOVABLE = ["बव", "बालव", "कौलव", "तैतिल", "गरज", "वणिज", "विष्टि"];
  var KARAN_FIXED = ["शकुनि", "चतुष्पाद", "नाग", "किंस्तुघ्न"];
  var WEEKDAY_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
  var RAHU_PART = [8, 2, 7, 5, 6, 4, 3]; // segment (1-8, sunrise->sunset split in 8) by getDay()
  var YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6];
  var GULIKA_PART = [7, 6, 5, 4, 3, 2, 1];

  function normDeg(d) { d = d % 360; return d < 0 ? d + 360 : d; }
  function sinDeg(d) { return Math.sin(d * Math.PI / 180); }
  function cosDeg(d) { return Math.cos(d * Math.PI / 180); }
  function tanDeg(d) { return Math.tan(d * Math.PI / 180); }
  function asinDeg(x) { return Math.asin(x) * 180 / Math.PI; }
  function acosDeg(x) { return Math.acos(Math.max(-1, Math.min(1, x))) * 180 / Math.PI; }
  function atanDeg(x) { return Math.atan(x) * 180 / Math.PI; }

  function toJulianDay(y, m, d, hourUTC) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + hourUTC / 24 + B - 1524.5;
  }

  // Sun's apparent ecliptic longitude (low-precision, Meeus ch.25), degrees.
  function sunLongitudeAt(T) {
    var L0 = normDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
    var M = normDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinDeg(M) +
      (0.019993 - 0.000101 * T) * sinDeg(2 * M) + 0.000289 * sinDeg(3 * M);
    return { longitude: normDeg(L0 + C), meanAnomaly: M };
  }

  // Moon's apparent ecliptic longitude (abbreviated ELP2000 / Meeus ch.47 leading terms), degrees.
  function moonLongitudeAt(T, sunM) {
    var Lp = normDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T * T * T / 538841);
    var D = normDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T * T * T / 545868);
    var Mm = normDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T * T * T / 69699);
    var F = normDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - T * T * T / 3526000);
    var corr = 6.289 * sinDeg(Mm) + 1.274 * sinDeg(2 * D - Mm) + 0.658 * sinDeg(2 * D) +
      0.214 * sinDeg(2 * Mm) - 0.186 * sinDeg(sunM) - 0.114 * sinDeg(2 * F);
    return normDeg(Lp + corr);
  }

  function lahiriAyanamsa(dateUTC) {
    var years = (dateUTC.getTime() - Date.UTC(2000, 0, 1, 12)) / (365.25 * 86400000);
    return 23.853 + years * 0.013970;
  }

  function dayOfYearUTC(y, m, d) {
    return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
  }

  // Classic Almanac sunrise/sunset equation -> local decimal hours, or null (polar day/night).
  function sunEventLocalHour(y, m, d, lat, lon, tz, isRise) {
    var N = dayOfYearUTC(y, m, d);
    var lngHour = lon / 15;
    var t = N + ((isRise ? 6 : 18) - lngHour) / 24;
    var M = 0.9856 * t - 3.289;
    var L = normDeg(M + 1.916 * sinDeg(M) + 0.020 * sinDeg(2 * M) + 282.634);
    var RA = normDeg(atanDeg(0.91764 * tanDeg(L)));
    RA += (Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90);
    RA /= 15;
    var sinDec = 0.39782 * sinDeg(L);
    var cosDec = Math.cos(Math.asin(sinDec));
    var cosH = (cosDeg(90.833) - sinDec * sinDeg(lat)) / (cosDec * cosDeg(lat));
    if (cosH > 1 || cosH < -1) return null;
    var H = (isRise ? 360 - acosDeg(cosH) : acosDeg(cosH)) / 15;
    var Tt = H + RA - 0.06571 * t - 6.622;
    var UT = ((Tt - lngHour) % 24 + 24) % 24;
    return (UT + tz + 24) % 24;
  }

  function fmtHourMin(h) {
    if (h == null) return "—";
    var hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if (mm === 60) { mm = 0; hh += 1; }
    hh = ((hh % 24) + 24) % 24;
    return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
  }
  function addHours(h, delta) { return ((h + delta) % 24 + 24) % 24; }

  /* The lunar month (चैत्र ... फाल्गुन), named the northern way -- purnimanta, the month ends at the full moon, so the
     कृष्ण पक्ष belongs to the NEXT amanta month. The amanta month is named after the Sun's sidereal sign at the new moon that
     begins it (Meena -> चैत्र, Mesha -> वैशाख ...); a month in which the Sun changes no sign is the extra, अधिक मास. */
  var HINDU_MONTHS = ["चैत्र", "वैशाख", "ज्येष्ठ", "आषाढ़", "श्रावण", "भाद्रपद", "आश्विन", "कार्तिक", "मार्गशीर्ष", "पौष", "माघ", "फाल्गुन"];
  function elongationAt(JD) {
    var T = (JD - 2451545.0) / 36525, s = sunLongitudeAt(T);
    return normDeg(moonLongitudeAt(T, s.meanAnomaly) - s.longitude);
  }
  function newMoonNear(jd) {
    for (var i = 0; i < 12; i++) {
      var e = elongationAt(jd);
      if (e > 180) e -= 360;
      jd -= e / 12.19;
      if (Math.abs(e) < 0.001) break;
    }
    return jd;
  }
  function sunRashiAt(JD) {
    var T = (JD - 2451545.0) / 36525;
    var ay = lahiriAyanamsa(new Date((JD - 2440587.5) * 86400000));
    return Math.floor(normDeg(sunLongitudeAt(T).longitude - ay) / 30);
  }
  function lunarMonthAt(JD, elongation) {
    var prevNM = newMoonNear(JD - elongation / 12.19);
    var nextNM = newMoonNear(prevNM + 29.53);
    var r1 = sunRashiAt(prevNM);
    return { amanta: (r1 + 1) % 12, adhika: r1 === sunRashiAt(nextNM) };
  }

  /* Local hour (can pass 24) at which the Moon rises on that date, or null. The Moon is taken on the ecliptic (its latitude,
     up to 5 degrees, is ignored): good to about 20 minutes, which is all the tithi at moonrise needs. */
  function moonriseLocalHour(y, m, d, lat, lon, tz) {
    var jd = toJulianDay(y, m, d, 20 - tz), eps = 23.4393, rate = 360.98564736629;
    for (var i = 0; i < 6; i++) {
      var T = (jd - 2451545.0) / 36525, lam = moonLongitudeAt(T, sunLongitudeAt(T).meanAnomaly);
      var sinDec = sinDeg(eps) * sinDeg(lam), cosDec = Math.sqrt(1 - sinDec * sinDec);
      var ra = normDeg(Math.atan2(cosDeg(eps) * sinDeg(lam), cosDeg(lam)) * 180 / Math.PI);
      var cosH = (sinDeg(0.125) - sinDeg(lat) * sinDec) / (cosDeg(lat) * cosDec);
      if (cosH > 1 || cosH < -1) return null;
      var diff = normDeg(ra - acosDeg(cosH) - (280.46061837 + rate * (jd - 2451545.0) + lon));
      if (diff > 180) diff -= 360;
      jd += diff / rate;
    }
    return (jd - toJulianDay(y, m, d, 0)) * 24 + tz;
  }

  /* paksha, tithi and month at another hour of the same day (local time) -- for vrats observed in the evening or at midnight */
  function lunarStateAt(y, m, d, hourLocal, tz) {
    var jd = toJulianDay(y, m, d, hourLocal - tz), T = (jd - 2451545.0) / 36525, sun = sunLongitudeAt(T);
    var ang = normDeg(moonLongitudeAt(T, sun.meanAnomaly) - sun.longitude), idx = Math.floor(ang / 12);
    var pk = idx < 15 ? "शुक्ल" : "कृष्ण", lm = lunarMonthAt(jd, ang);
    return { paksha: pk, tithiNum: (idx % 15) + 1, adhika: lm.adhika, maas: lm.adhika ? "अधिक" : HINDU_MONTHS[pk === "शुक्ल" ? lm.amanta : (lm.amanta + 1) % 12] };
  }

  function getPanchang(date, city) {
    city = city || PANCHANG_CITIES[0];
    var y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    // Noon local time, converted to UT, as the reference instant for tithi/nakshatra/yoga.
    var hourUTC = 12 - city.tz;
    var JD = toJulianDay(y, m, d, hourUTC);
    var T = (JD - 2451545.0) / 36525;
    var sun = sunLongitudeAt(T);
    var moonLong = moonLongitudeAt(T, sun.meanAnomaly);

    var tithiAngle = normDeg(moonLong - sun.longitude);
    var tithiIdx = Math.floor(tithiAngle / 12); // 0..29
    var paksha = tithiIdx < 15 ? "शुक्ल" : "कृष्ण";
    var tithiInPaksha = (tithiIdx % 15) + 1;
    var tithiName = tithiInPaksha === 15 ? (paksha === "शुक्ल" ? "पूर्णिमा" : "अमावस्या") : TITHI_NAMES[tithiInPaksha - 1];
    var lm = lunarMonthAt(JD, tithiAngle);
    var maas = lm.adhika ? "अधिक" : HINDU_MONTHS[paksha === "शुक्ल" ? lm.amanta : (lm.amanta + 1) % 12];

    var ayanamsa = lahiriAyanamsa(new Date(Date.UTC(y, m - 1, d, hourUTC)));
    var siderealMoon = normDeg(moonLong - ayanamsa);
    var siderealSun = normDeg(sun.longitude - ayanamsa);
    var nakshatraIdx = Math.floor(siderealMoon / (360 / 27));
    var nakshatraPada = Math.floor((siderealMoon % (360 / 27)) / ((360 / 27) / 4)) + 1;

    var yogaAngle = normDeg(siderealSun + siderealMoon);
    var yogaIdx = Math.floor(yogaAngle / (360 / 27));

    var karanIdx = Math.floor(tithiAngle / 6); // 0..59
    var karanName = karanIdx === 0 ? KARAN_FIXED[3] :
      karanIdx <= 56 ? KARAN_MOVABLE[(karanIdx - 1) % 7] :
      KARAN_FIXED[karanIdx - 57];

    var sunriseH = sunEventLocalHour(y, m, d, city.lat, city.lon, city.tz, true);
    var sunsetH = sunEventLocalHour(y, m, d, city.lat, city.lon, city.tz, false);
    var dayLen = (sunriseH != null && sunsetH != null) ? (sunsetH - sunriseH + 24) % 24 : 12;
    if (sunriseH == null) sunriseH = 6;
    if (sunsetH == null) sunsetH = 18;
    var segment = dayLen / 8;
    var weekday = date.getDay();
    var rahuStart = addHours(sunriseH, (RAHU_PART[weekday] - 1) * segment);
    var yamaStart = addHours(sunriseH, (YAMAGANDA_PART[weekday] - 1) * segment);
    var gulikaStart = addHours(sunriseH, (GULIKA_PART[weekday] - 1) * segment);
    var solarNoon = addHours(sunriseH, dayLen / 2);
    var muhurta = dayLen / 15;

    return {
      date: date, city: city,
      weekdayHi: WEEKDAY_HI[weekday],
      paksha: paksha, tithiName: tithiName, paksha: paksha, tithiNum: tithiInPaksha, maas: maas, adhika: lm.adhika,
      nakshatraName: NAKSHATRA_NAMES[nakshatraIdx % 27], nakshatraPada: nakshatraPada,
      yogaName: YOGA_NAMES[yogaIdx % 27],
      karanName: karanName,
      sunrise: fmtHourMin(sunriseH), sunset: fmtHourMin(sunsetH),
      rahukal: { start: fmtHourMin(rahuStart), end: fmtHourMin(addHours(rahuStart, segment)) },
      yamaganda: { start: fmtHourMin(yamaStart), end: fmtHourMin(addHours(yamaStart, segment)) },
      gulikakal: { start: fmtHourMin(gulikaStart), end: fmtHourMin(addHours(gulikaStart, segment)) },
      abhijit: { start: fmtHourMin(addHours(solarNoon, -muhurta / 2)), end: fmtHourMin(addHours(solarNoon, muhurta / 2)) }
    };
  }

  function getPanchangCity() {
    var key = localStorage.getItem(LS.panchangCity);
    for (var i = 0; i < PANCHANG_CITIES.length; i++) if (PANCHANG_CITIES[i].key === key) return PANCHANG_CITIES[i];
    return PANCHANG_CITIES[0];
  }
  function setPanchangCity(key) {
    localStorage.setItem(LS.panchangCity, key);
  }

  var HINDI_DATE_MONTHS = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितम्बर", "अक्टूबर", "नवम्बर", "दिसम्बर"];
  function formatHindiDate(date) {
    return date.getDate() + " " + HINDI_DATE_MONTHS[date.getMonth()] + " " + date.getFullYear();
  }

  /* SEO-friendly URL slugs: keeps Devanagari (best keyword match for Hindi search
     queries, since this is a Hindi-content site) plus ASCII alphanumerics and hyphens,
     collapsing whitespace/punctuation to a single hyphen. */
  function slugify(str) {
    var s = String(str || "").trim();
    s = s.replace(/\s+/g, "-");
    s = s.replace(/[^0-9A-Za-zऀ-ॿ-]/g, "");
    s = s.replace(/-{2,}/g, "-").replace(/^-+|-+$/g, "");
    return s || "x";
  }

  function titleFromFile(file) {
    var t = file.replace(/\.html$/i, "");
    if (t.indexOf("u_") === 0) t = t.slice(2);
    t = t.replace(/[_\s-]+(?=्)/g, "");                  // a halant (्) is never separated from its letter: "भगवान_् पर" -> "भगवान् पर"
    t = t.replace(/[_-]+/g, " ").trim();
    return t;
  }

  function hashCode(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) { h = ((h << 5) - h) + str.charCodeAt(i); h |= 0; }
    return Math.abs(h);
  }

  /* ---------------- Devanagari -> Roman search index ----------------
     So English/Roman-script queries ("krishna", "ramayan", "gita") match Devanagari titles.
     Not a display-quality transliteration -- just phonetic enough for substring search. */
  var DEVA_VOWELS = { "अ": "a", "आ": "aa", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ॠ": "ri", "ऌ": "l", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au" };
  var DEVA_MATRAS = { "ा": "aa", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "ॄ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "e" };
  var DEVA_CONS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "ळ": "l",
    "श": "sh", "ष": "sh", "स": "s", "ह": "h",
    "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f", "य़": "y"
  };
  var DEVA_DIGITS = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };

  function devanagariToRoman(str) {
    var out = "", i = 0, n = str.length;
    while (i < n) {
      var c = str[i], next = str[i + 1];
      if (DEVA_CONS[c]) {
        if (next === "्") { out += DEVA_CONS[c]; i += 2; }
        else if (next && DEVA_MATRAS[next]) { out += DEVA_CONS[c] + DEVA_MATRAS[next]; i += 2; }
        else { out += DEVA_CONS[c] + "a"; i += 1; }
      } else if (DEVA_VOWELS[c]) { out += DEVA_VOWELS[c]; i += 1; }
      else if (c === "ं") { out += "n"; i += 1; }       // anusvara
      else if (c === "ः") { out += "h"; i += 1; }       // visarga
      else if (c === "ँ" || c === "ऽ" || c === "्") { i += 1; } // chandrabindu / avagraha / stray virama
      else if (DEVA_DIGITS[c]) { out += DEVA_DIGITS[c]; i += 1; }
      else if (c === "।" || c === "॥") { out += " "; i += 1; }       // danda / double danda
      else { out += c; i += 1; }
    }
    return out;
  }

  /* ---------------- Devanagari -> Roman URL slug ----------------
     Book and author addresses are Roman ("/book/amrit-bindu"): short, readable and safe to paste anywhere (a
     Devanagari address turns into a hundred characters of %E0%A4... once copied). Long vowels are written short
     (गीता -> gita, श्री -> shri) and the inherent "a" is dropped at the end of a word (राम -> ram), the way the
     names are written in everyday Roman Hindi. Long Sanskrit compounds stay one word; SLUG_ROMAN below fixes those. */
  var SLUG_VOWELS = { "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ॠ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ऍ": "e" };
  var SLUG_MATRAS = { "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "ॄ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "e", "ॉ": "o" };
  var SLUG_CONS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "ळ": "l",
    "श": "sh", "ष": "sh", "स": "s", "ह": "h"
  };
  var SLUG_NUKTA = { "ज": "z", "ड": "r", "ढ": "rh", "फ": "f" };   // ज़ ड़ ढ़ फ़ (the other nukta letters read as the plain one)

  function devanagariToSlug(str) {
    var s = String(str || "").normalize("NFD").replace(/[‌‍]/g, ""), out = "", i = 0, n = s.length;   // zero-width joiners carry no sound
    function isDeva(ch) { return ch >= "ऀ" && ch <= "ॿ"; }
    while (i < n) {
      var c = s[i];
      if (SLUG_CONS[c]) {
        var cons = SLUG_CONS[c], j = i + 1;
        if (s[j] === "़") { cons = SLUG_NUKTA[c] || cons; j++; }
        if (c === "ज" && s[j] === "्" && s[j + 1] === "ञ") { cons = "gy"; j += 2; }       // ज्ञ
        var nx = s[j];
        if (nx === "्") { out += cons; i = j + 1; }
        else if (nx && SLUG_MATRAS[nx]) { out += cons + SLUG_MATRAS[nx]; i = j + 1; }
        else { out += cons + (nx && isDeva(nx) && nx !== "।" && nx !== "॥" ? "a" : ""); i = j; }   // the "a" is dropped when the word ends here
      } else if (SLUG_VOWELS[c]) { out += SLUG_VOWELS[c]; i++; }
      else if (c === "ं") {
        /* anusvara: "m" before a lip letter and after a Sanskrit "a" at the end of a word (स्तोत्रं -> stotram),
           otherwise "n" (संसार -> sansar, करें -> karen, हैं -> hain) */
        var after = s[i + 1], atEnd = !after || !isDeva(after);
        out += (!atEnd && "पफबभम".indexOf(after) !== -1) || (atEnd && out.slice(-1) === "a") ? "m" : "n"; i++;
      }
      else if (c === "ः") { out += "h"; i++; }
      else if (c === "ँ") { out += "n"; i++; }
      else if (c === "ॐ") { out += " om "; i++; }
      else if (DEVA_DIGITS[c]) { out += DEVA_DIGITS[c]; i++; }
      else if (isDeva(c)) { out += " "; i++; }      // danda, avagraha, stray marks
      else { out += c; i++; }
    }
    return out;
  }

  /* A Roman URL slug from any text: Devanagari transliterated as above, everything else lower-cased,
     separators -> "-", capped at ~80 characters on a word boundary. */
  var SLUG_WORDS = {   // spellings everyone already knows (applied to whole words)
    svami: "swami", sarasvati: "saraswati", sinh: "singh",
    stotr: "stotra", charitr: "charitra", sutr: "sutra", mahatmy: "mahatmya", bhashy: "bhashya"
  };
  function romanSlug(str) {
    var s = devanagariToSlug(str).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    /* Sanskrit compounds come out as one long word; cut them at the words that end them (...-puran, ...-stotram,
       ...-gita) and after a leading श्री, so "shrimadbhagavadgita" reads "shrimad-bhagavad-gita". */
    for (var k = 0; k < 3; k++) {
      s = s.replace(/([a-z])(puran|stotram|stotra?|sahasranama?|chalisa|upanishad|upanishat|kavach|gita|sangrah|bhashy|charitr|ratnakar|mahatmy)(?=-|$)/g, "$1-$2");
    }
    s = s.replace(/(^|-)shrimad(?=[a-z])/g, "$1shrimad-").replace(/(^|-)shri(?=[a-z])(?!mad)/g, "$1shri-");
    s = s.split("-").map(function (w) { return SLUG_WORDS[w] || w; }).join("-");
    if (s.length > 80) s = s.slice(0, 80).replace(/-[^-]*$/, "");
    return s || "x";
  }

  /* A person's name without the title in front of it (श्रद्धेय, पं०, डॉ., ...), for their address. */
  function personSlug(name) {
    return romanSlug(String(name).replace(/([^०-९\s])०/g, "$1").replace(/(^|\s)(श्रद्धेय|पं\.?|डॉ\.?|प्रा\.|स्व\.|परमाचार्य|चतुर्वेदी)(?=\s|$)/g, " "));
  }

  // Collapses consecutive identical letters (e.g. "raamaayana" -> "ramayana", "gitaa" -> "gita")
  // so both the generated transliteration and a casually-typed English query converge on the
  // same normalized form regardless of long/short-vowel spelling choices.
  function normalizeRoman(str) {
    // Non-alnum runs collapse to a single space (not removed outright) so word boundaries are
    // preserved -- otherwise adjacent words can accidentally fuse into a false substring match
    // (e.g. "...dashi" + "vrata..." losing their boundary would wrongly contain "shiv").
    return str.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/(.)\1+/g, "$1");
  }

  function bookHref(file) {
    return encodeURI(BOOKS_DIR + file);
  }

  function estMinutes(sizeKB) {
    return Math.max(12, Math.round(sizeKB / 3));
  }

  function formatDuration(minutes) {
    var h = Math.floor(minutes / 60), m = minutes % 60;
    if (h <= 0) return m + "m";
    return h + "h " + (m > 0 ? m + "m" : "");
  }

  var COVER_OVERRIDES = {
    "नृसिंह चतुर्दशी.html": "assets/covers/nrisinh-chaturdashee-swadhyay.webp",
    "सुन्दरकाण्ड (सटीक).html": "assets/covers/sundarakand-satik.webp",
    "श्रीकृष्णांक.html": "assets/covers/shreekrishnaank.webp",
    "भारतीय मनोविज्ञान.html": "assets/covers/bhaarateey-manovijnyaan.webp",
    "ब्रज का एक दिन.html": "assets/covers/braj-kaa-ek-din.webp",
    "कल्कि अवतार.html": "assets/covers/kalki-avataar.webp",
    "जीवन-निर्माण.html": "assets/covers/jeevan-nirmaan.webp",
    "संक्षिप्त कूर्मपुराण.html": "assets/covers/snkshipt-koormapuraan.webp",
    "जगदम्बा अपराधक्षमापण स्तोत्रम्.html": "assets/covers/jagadambaa-aparaadhakshamaapan-stotram-swadhyay.webp",
    "श्री अन्नपूर्णाकवचम्.html": "assets/covers/shree-annapoornaakavacham-swadhyay.webp",
    "श्री गुर्वष्टकम्.html": "assets/covers/shree-gurvashtakam-swadhyay.webp",
    "आत्मोपनिषद्.html": "assets/covers/aatmopanishad-swadhyay.webp",
    "श्रीललितात्रिपुरसुन्दरी-अपराधक्षमापणस्तोत्रम्.html": "assets/covers/shreelalitaatripurasundaree-aparaadhakshamaapanastotram-swadhyay.webp",
    "श्रीगणेशापराधक्षमापणस्तोत्रम्.html": "assets/covers/shreeganeshaaparaadhakshamaapanastotram-swadhyay.webp",
    "श्रीदत्तात्रेयापराधक्षमापणस्तोत्रम् २.html": "assets/covers/shreedattaatreyaaparaadhakshamaapanastotram-2-swadhyay.webp",
    "श्रीगणेशभुजङ्गप्रयातस्तोत्रम्.html": "assets/covers/shreeganeshabhujanggaprayaatastotram-swadhyay.webp",
    "श्रीअष्टलक्ष्मीमहामन्त्रम्.html": "assets/covers/shreeashtalakshmeemahaamantram-swadhyay.webp",
    "श्री कार्तवीर्यार्जुन मन्त्र.html": "assets/covers/shree-kartaviryarjun-mantra-swadhyay.webp",
    "सामवेदीया लोमशी शिक्षा.html": "assets/covers/saamavedeeyaa-lomashee-shikshaa-swadhyay.webp",
    "नारदीयशिक्षा.html": "assets/covers/naaradeeyashikshaa.webp",
    "पाणिनीयशिक्षा.html": "assets/covers/paanineeyashikshaa.webp",
    "कौषीतकिब्राह्मणोपनिषत्.html": "assets/covers/kausheetakibraahmanopanishat.webp",
    "श्रीआद्यशंकराचार्यविरचित अपरोक्षानुभूति.html": "assets/covers/shreeaadyashnkaraachaaryavirachit-aparokshaanubhooti.webp",
    "योग एवं भक्ति.html": "assets/covers/yog-evn-bhakti.webp",
    "जैसा बीज वैसा फल.html": "assets/covers/jaisaa-beej-vaisaa-phal.webp",
    "भाईजी चरितामृत.html": "assets/covers/bhaaeejee-charitaamrit.webp",
    "सरस-प्रसंग.html": "assets/covers/saras-prasng.webp",
    "प्रेम और प्रेमी.html": "assets/covers/prem-aur-premee.webp",
    "सुखी होनेके उपाय.html": "assets/covers/sukhee-honeke-upaay.webp",
    "कालियनागपर कृपा.html": "assets/covers/kaaliyanaagapar-kripaa.webp",
    "भागवत नवनीत.html": "assets/covers/bhagavat-navaneet-2009.webp",
    "भजन-संग्रह.html": "assets/covers/bhajan-sngrah.webp",
    "भगवत्प्राप्तिमें भावकी प्रधानता.html": "assets/covers/bhagavatpraaptimen-bhaavakee-pradhaanataa.webp",
    "भगवत्प्राप्ति की युक्तियाँ.html": "assets/covers/bhagavatpraapti-kee-yuktiyaan.webp",
    "भगवच्चर्चा.html": "assets/covers/bhagavachcharchaa.webp",
    "निष्कामभाव से भगवत्प्राप्ति.html": "assets/covers/nishkaamabhaav-se-bhagavatpraapti.webp",
    "दिव्य सन्देश.html": "assets/covers/divy-sandesh.webp",
    "तत्त्वज्ञान कैसे हो.html": "assets/covers/tattvajnyaan-kaise-ho.webp",
    "जैमिनीकृत महाभारतमें भक्तोंकी गाथा.html": "assets/covers/jaimineekrit-mahaabhaaratamen-bhaktonkee-gaathaa.webp",
    "श्रीकृष्ण चैतन्य.html": "assets/covers/shreekrishn-chaitany.webp",
    "ब्रज-भाव.html": "assets/covers/braj-bhaav.webp",
    "भक्ति-रहस्य.html": "assets/covers/bhakti-rahasy.webp",
    "व्रत परिचय.html": "assets/covers/vrat-parichay.webp",
    "सहस्रनामस्तोत्रसंग्रह.html": "assets/covers/sahasranaamastotrasngrah.webp",
    "नित्यकर्म-प्रयोग.html": "assets/covers/nityakarm-prayog.webp",
    "भगवत्कृपा.html": "assets/covers/bhagavatkripaa.webp",
    "सरस भजनावली.html": "assets/covers/saras-bhajanaavalee.webp",
    "बन गये आप अकेले सब कुछ.html": "assets/covers/ban-gaye-aap-akele-sab-kuchh.webp",
    "पायो परम बिश्रामु.html": "assets/covers/paayo-param-bishraamu.webp",
    "रहस्यमयी वार्ता.html": "assets/covers/rahasyamayee-vaartaa.webp",
    "मैं नहीं, मेरा नहीं.html": "assets/covers/main-naheen-meraa-naheen.webp",
    "गरुडपुराण-सारोद्धार.html": "assets/covers/garudapuraan-saaroddhaar.webp",
    "शिवपुराण-कथासार.html": "assets/covers/shivpuran-kathasar.webp",
    "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र.html": "assets/covers/naarad-bhakti-sootr.webp",
    "नारी-अङ्क.html": "assets/covers/naaree-angk.webp",
    "श्रीपंचरत्नगीता.html": "assets/covers/shreepncharatnageetaa.webp",
    "स्तोत्ररत्नावली.html": "assets/covers/stotraratnaavalee.webp",
    "मूर्तिपूजा-नाम-जपकी महिमा.html": "assets/covers/moortipoojaa-naam-japakee-mahimaa.webp",
    "संतवाणी—ढाई हजार अनमोल बोल.html": "assets/covers/sant-vani-dhai-hazaar-anmol-bol.webp",
    "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html": "assets/covers/prem-kaa-sachchaa-svaroop.webp",
    "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html": "assets/covers/bhagavaan-kaa-hetu-rahit-sauhaard.webp",
    "परलोक और पुनर्जन्म एवं वैराग्य.html": "assets/covers/paralok-punarjanm-vairagya.webp",
    "कल्याण कैसे हो.html": "assets/covers/kalyan-kaise-ho.webp",
    "अग्निपुराण.html": "assets/covers/agni-puran.webp",
    "हनुमान-बाहुक भावार्थ सहित.html": "assets/covers/hanuman-bahuk-bhavarth-sahit.webp",
    "लव कुश चरित्र.html": "assets/covers/lav-kush-charitra.webp",
    "प्रेरणाप्रद कथाएँ.html": "assets/covers/prernaprad-kathaen.webp",
    "श्रीनारायणीयम्.html": "assets/covers/shri-narayaneeyam.webp",
    "संक्षिप्त महाभारत.html": "assets/covers/sankshipt-mahabharat.webp",
    "पदच्छेद.html": "assets/covers/padachchhed.webp",
    "धर्म क्या है भगवान् क्या है.html": "assets/covers/dharm-kyaa-hai-bhagavaan-kyaa-hai.webp",
    "गीतावली.html": "assets/covers/geetaavalee.webp",
    "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html": "assets/covers/geetaa-parhne-ke-laabh.webp",
    "गीता पढ़ने के लाभ.html": "assets/covers/geetaa-parhne-ke-laabh.webp",
    "क्रान्तिकारी सन्तवाणी.html": "assets/covers/kraantikaaree-santavaanee.webp",
    "ज्ञान-मणिमाला तथा सत्संग माला.html": "assets/covers/jnyaan-manimaalaa-tathaa-satsng-maalaa.webp",
    "गीता के परम प्रचारक.html": "assets/covers/geetaa-ke-param-prachaarak.webp",
    "आनन्द मार्ग.html": "assets/covers/aanand-maarg.webp",
    "क्या करें क्या न करें.html": "assets/covers/kyaa-karen-kyaa-n-karen.webp",
    "आवश्यक शिक्षा.html": "assets/covers/aavashyak-shikshaa.webp",
    "श्रीरामसहस्रनामस्तोत्रम् नामावली तथा संक्षिप्त प्रयोग-विधि सहित.html": "assets/covers/shreeraamasahasranaamastotram-naamaavalee-tathaa-snkshipt-prayog-vidhi-sahit.webp",
    "कल्याण प्राप्ति के उपाय.html": "assets/covers/kalyaan-praapti-ke-upaay.webp",
    "आनन्द कैसे मिले.html": "assets/covers/aanand-kaise-mile.webp",
    "ईश्वर की सत्ता और महत्ता.html": "assets/covers/eeshvar-kee-sattaa-aur-mahattaa.webp",
    "ईश्वर.html": "assets/covers/eeshvar.webp",
    "ईश्वरसाक्षात्कार के लिये नाम-जप सर्वोपरि साधन है.html": "assets/covers/eeshvarasaakshaatkaar-ke-liye-naam-jap-sarvopari-saadhan-hai.webp",
    "एकै साधै सब सधै.html": "assets/covers/ekai-saadhai-sab-sadhai.webp",
    "कर्णवास का सत्संग.html": "assets/covers/karnavaas-kaa-satsng.webp",
    "कर्मयोग का तत्त्व.html": "assets/covers/karmayog-kaa-tattv.webp",
    "कल्याण कुंज.html": "assets/covers/kalyaan-kunj.webp",
    "कल्याणकारी प्रवचन.html": "assets/covers/kalyaanakaaree-pravachan.webp",
    "क्या गुरु बिना मुक्ति नहीं.html": "assets/covers/kyaa-guru-binaa-mukti-naheen.webp",
    "गंगालहरी.html": "assets/covers/gngaalaharee.webp",
    "गजलगीता.html": "assets/covers/gajalageetaa.webp",
    "गीता माधुर्य.html": "assets/covers/gita-madhurya-388.webp",
    "श्रीविष्णुस्तोत्ररत्नाकर.html": "assets/covers/shri-vishnu-stotra-ratnakar.webp",
    "गीता माधुर्यम्.html": "assets/covers/geetaa-maadhury.webp",   // this picture reads गीता-माधुर्यम्
    "गो सेवा के चमत्कार.html": "assets/covers/go-sevaa-ke-chamatkaar.webp",
    "चिन्ता शोक कैसे मिटें.html": "assets/covers/chintaa-shok-kaise-miten.webp",
    "जित देखूँ तित तू.html": "assets/covers/jit-dekhoon-tit-too.webp",
    "जीवन का कर्तव्य.html": "assets/covers/jeevan-kaa-kartavy.webp",
    "जीवन का सत्य.html": "assets/covers/jeevan-kaa-saty.webp",
    "जीवन सुधार की बातें.html": "assets/covers/jeevan-sudhaar-kee-baaten.webp",
    "जीवनोपयोगी प्रवचन.html": "assets/covers/jeevanopayogee-pravachan.webp",
    "ज्ञानयोग का तत्त्व.html": "assets/covers/jnyaanayog-kaa-tattv.webp",
    "तत्त्वविचार.html": "assets/covers/tattvavichaar.webp",
    "तात्त्विक प्रवचन.html": "assets/covers/taattvik-pravachan.webp",
    "तुलसी दल.html": "assets/covers/tulasee-dal.webp",
    "त्याग की महिमा.html": "assets/covers/tyaag-kee-mahimaa.webp",
    "दीन-दुखियों के प्रति कर्तव्य.html": "assets/covers/deen-dukhiyon-ke-prati-kartavy.webp",
    "धर्मसे लाभ और अधर्म से हानि.html": "assets/covers/dharmase-laabh-aur-adharm-se-haani.webp",
    "नल दमयन्ती.html": "assets/covers/nal-damayantee.webp",
    "नैवेद्य.html": "assets/covers/naivedy.webp",
    "परम शान्ति का मार्ग.html": "assets/covers/param-shaanti-kaa-maarg.webp",
    "परम साधन.html": "assets/covers/param-saadhan.webp",
    "परमानन्द की खेती.html": "assets/covers/paramaanand-kee-khetee.webp",
    "पौराणिक कथाएँ.html": "assets/covers/pauraanik-kathaaen.webp",
    "पौराणिक कहानियाँ.html": "assets/covers/pauraanik-kahaaniyaan.webp",
    "प्रश्नोत्तर मणिमाला.html": "assets/covers/prashnottar-manimaalaa.webp",
    "प्रेम योग.html": "assets/covers/prem-yog.webp",
    "भक्त कुसुम.html": "assets/covers/bhakt-kusum.webp",
    "भक्त महिलारत्न.html": "assets/covers/bhakt-mahilaaratn.webp",
    "भक्त सौरभ.html": "assets/covers/bhakt-saurabh.webp",
    "भक्त-पंचरत्न.html": "assets/covers/bhakt-pncharatn.webp",
    "भक्त-सप्तरत्न.html": "assets/covers/bhakt-saptaratn.webp",
    "भक्ति भक्त भगवान्.html": "assets/covers/bhakti-bhakt-bhagavaan.webp",
    "भगवत्तत्त्व.html": "assets/covers/bhagavattattv.webp",
    "भगवत्प्राप्ति की सुगमता.html": "assets/covers/bhagavatpraapti-kee-sugamataa.webp",
    "भगवत्प्राप्तिकी अमूल्य बातें.html": "assets/covers/bhagavatpraaptikee-amooly-baaten.webp",
    "भगवन्नाम.html": "assets/covers/bhagavannaam.webp",
    "भगवान_् और उनकी भक्ति.html": "assets/covers/bhagavaan-aur-unakee-bhakti.webp",
    "भगवान_् पर विश्वास.html": "assets/covers/bhagavaan-par-vishvaas.webp",
    "भगवान_् से अपनापन.html": "assets/covers/bhagavaan-se-apanaapan.webp",
    "भगवान् की दया.html": "assets/covers/bhagavaan-kee-dayaa.webp",
    "भारतीय संस्कृति तथा शास्त्रों में नारी धर्म.html": "assets/covers/bhaarateey-snskriti-tathaa-shaastron-men-naaree-dharm.webp",
    "मधुर.html": "assets/covers/madhur.webp",
    "मनुष्य जीवन की सफलता.html": "assets/covers/manushy-jeevan-kee-saphalataa.webp",
    "महत्त्वपूर्ण चेतावनी.html": "assets/covers/mahattvapoorn-chetaavanee.webp",
    "महत्त्वपूर्ण प्रश्नोत्तर.html": "assets/covers/mahattvapoorn-prashnottar.webp",
    "महत्वपूर्ण शिक्षा.html": "assets/covers/mahatvapoorn-shikshaa.webp",
    "महाकुम्भ पर्व.html": "assets/covers/mahaakumbh-parv.webp",
    "महाभारत के कुछ आदर्श पात्र.html": "assets/covers/mahaabhaarat-ke-kuchh-aadarsh-paatr.webp",
    "मानव धर्म.html": "assets/covers/maanav-dharm.webp",
    "मानसिक दक्षता.html": "assets/covers/maanasik-dakshataa.webp",
    "यह विकास है या विनाश जरा सोचिये.html": "assets/covers/yah-vikaas-hai-yaa-vinaash-jaraa-sochiye.webp",
    "रहस्यमय प्रवचन.html": "assets/covers/rahasyamay-pravachan.webp",
    "रामस्तवराज.html": "assets/covers/raamastavaraaj.webp",
    "रामाज्ञा प्रश्न.html": "assets/covers/raamaajnyaa-prashn.webp",
    "रुद्राष्टाध्यायी.html": "assets/covers/rudraashtaadhyaayee.webp",
    "वर्तमान शिक्षा.html": "assets/covers/vartamaan-shikshaa.webp",
    "वास्तविक त्याग.html": "assets/covers/vaastavik-tyaag.webp",
    "वास्तविक सुख.html": "assets/covers/vaastavik-sukh.webp",
    "विवाह में दहेज.html": "assets/covers/vivaah-men-dahej.webp",
    "व्यवहारमें परमार्थकी कला.html": "assets/covers/vyavahaaramen-paramaarthakee-kalaa.webp",
    "शरणागति.html": "assets/covers/sharanaagati.webp",
    "शान्ति का उपाय.html": "assets/covers/shaanti-kaa-upaay.webp",
    "शिक्षाप्रद पत्र.html": "assets/covers/shikshaaprad-patr.webp",
    "श्रीजैमिनीयाश्वमेधपर्व.html": "assets/covers/shreejaimineeyaashvamedhaparv.webp",
    "श्रीभीष्मपितामह.html": "assets/covers/shreebheeshmapitaamah.webp",
    "श्रीशुक सुधा सागर.html": "assets/covers/shreeshuk-sudhaa-saagar.webp",
    "संस्कार प्रकाश.html": "assets/covers/snskaar-prakaash.webp",
    "सच्ची सलाह.html": "assets/covers/sachchee-salaah.webp",
    "सत्संग का प्रसाद.html": "assets/covers/satsng-kaa-prasaad.webp",
    "सत्संग की विलक्षणता.html": "assets/covers/satsng-kee-vilakshanataa.webp",
    "सत्संग-सुधा.html": "assets/covers/satsng-sudhaa.webp",
    "सफलता के शिखर की सीढ़ियाँ.html": "assets/covers/saphalataa-ke-shikhar-kee-seerh-yaan.webp",
    "सब साधनोंका सार.html": "assets/covers/sab-saadhanonkaa-saar.webp",
    "समता अमृत और विषमता विष.html": "assets/covers/samataa-amrit-aur-vishamataa-vish.webp",
    "सर्वोच्च पद की प्राप्ति का साधन.html": "assets/covers/sarvochch-pad-kee-praapti-kaa-saadhan.webp",
    "सागरके मोती.html": "assets/covers/saagarake-motee.webp",
    "साधक में साधुता.html": "assets/covers/saadhak-men-saadhutaa.webp",
    "साधन नवनीत.html": "assets/covers/saadhan-navaneet.webp",
    "साधन पथ.html": "assets/covers/saadhan-path.webp",
    "साधनोपयोगी पत्र.html": "assets/covers/saadhanopayogee-patr.webp",
    "सावित्री और सत्यवान्.html": "assets/covers/saavitree-aur-satyavaan.webp",
    "सिनेमा – मनोरञ्जन या विनाश का साधन.html": "assets/covers/sinemaa-manoranyjan-yaa-vinaash-kaa-saadhan.webp",
    "सुखी जीवन.html": "assets/covers/sukhee-jeevan.webp",
    "सुखी बनो.html": "assets/covers/sukhee-bano.webp",
    "सूक्ति सुधाकर.html": "assets/covers/sookti-sudhaakar.webp",
    "सूर विनय पत्रिका.html": "assets/covers/soor-vinay-patrikaa.webp",
    "स्वर्ण पथ.html": "assets/covers/svarn-path.webp",
    "हम ईश्वर को क्यों मानें.html": "assets/covers/ham-eeshvar-ko-kyon-maanen.webp",
    "श्रीकृष्ण.html": "assets/covers/shreekrishn.webp",
    "पूर्ण-समर्पण_भगवच्चर्चा भाग-६.html": "assets/covers/poorn-samarpan-bhagavachcharchaa-bhaag-6.webp",
    "साधकोंका सहारा भगवच्चर्चा भाग-४.html": "assets/covers/saadhakonkaa-sahaaraa-bhagavachcharchaa-bhaag-4.webp",
    "गीतोक्त संन्यास या सांख्ययोग का स्वरूप.html": "assets/covers/geetokt-snnyaas-yaa-saankhyayog-kaa-svaroop.webp",
    "ध्यानावस्था में प्रभु से वार्तालाप.html": "assets/covers/dhyaanaavasthaa-men-prabhu-se-vaartaalaap.webp",
    "श्रीप्रेमभक्तिप्रकाश.html": "assets/covers/shreepremabhaktiprakaash.webp",
    "वैराग्य संदीपनी.html": "assets/covers/vairaagy-sndeepanee.webp",
    "प्रेम का सच्चा स्वरूप.html": "assets/covers/prem-kaa-sachchaa-svaroop.webp",
    "शोक नाश के उपाय.html": "assets/covers/shok-naash-ke-upaay.webp",
    "शीघ्र कल्याण के सोपान.html": "assets/covers/sheeghr-kalyaan-ke-sopaan.webp",
    "भगवान् का हेतु रहित सौहार्द.html": "assets/covers/bhagavaan-kaa-hetu-rahit-sauhaard.webp",
    "महात्मा किसे कहते हैं.html": "assets/covers/mahaatmaa-kise-kahate-hain.webp",
    "सार संग्रह.html": "assets/covers/saar-sngrah.webp",
    "सत्संग के अमृत कण.html": "assets/covers/satsng-ke-amrit-kan.webp",
    "गोवध भारतका कलंक एवं गायका माहात्म्य.html": "assets/covers/govadh-bhaarat-kaa-kalnk.webp",
    "पातञ्जलयोगप्रदीप.html": "assets/covers/paatanyjalayogapradeep.webp",
    "पातञ्जलयोगदर्शन.html": "assets/covers/paatanyjalayogadarshan.webp",
    "व्यापार सुधार की आवश्यकता.html": "assets/covers/vyaapaar-sudhaar-kee-aavashyakataa.webp",
    "पाण्डवगीता.html": "assets/covers/paandavageetaa.webp",
    "रामरक्षास्तोत्रम्.html": "assets/covers/raamarakshaastotram.webp",
    "आध्यात्मिक प्रवचन.html": "assets/covers/aadhyaatmik-pravachan.webp",
    "आनन्द का स्वरूप.html": "assets/covers/aanand-kaa-svaroop.webp",
    "आनन्द की लहरें.html": "assets/covers/aanand-kee-laharen.webp",
    "आनन्दमय जीवन.html": "assets/covers/aanandamay-jeevan.webp",
    "आरती-संग्रह.html": "assets/covers/aaratee-sngrah.webp",
    "आवागमन से मुक्ति.html": "assets/covers/aavaagaman-se-mukti.webp",
    "इसी जन्ममें परमात्मप्राप्ति.html": "assets/covers/isee-janmamen-paramaatmapraapti.webp",
    "ईश्वर और संसार.html": "assets/covers/eeshvar-aur-snsaar.webp",
    "उद्धार कैसे हो.html": "assets/covers/uddhaar-kaise-ho.webp",
    "उपदेशप्रद कहानियाँ.html": "assets/covers/upadeshaprad-kahaaniyaan.webp",
    "उपनिषदों के चौदह रत्न.html": "assets/covers/upanishadon-ke-chaudah-ratn.webp",
    "एक नयी बात.html": "assets/covers/ek-nayee-baat.webp",
    "एक महात्मा का प्रसाद.html": "assets/covers/ek-mahaatmaa-kaa-prasaad.webp",
    "एक महापुरुषके अनुभवकी बातें.html": "assets/covers/ek-mahaapurushake-anubhavakee-baaten.webp",
    "एक संत की वसीयत.html": "assets/covers/ek-snt-kee-vaseeyat.webp",
    "कलेजे के अक्षर.html": "assets/covers/kaleje-ke-akshar.webp",
    "कल्याण पथ.html": "assets/covers/kalyaan-path.webp",
    "कल्याणकारी आचरण.html": "assets/covers/kalyaanakaaree-aacharan.webp",
    "कल्याणकारी दोहा संग्रह.html": "assets/covers/kalyaanakaaree-dohaa-sngrah.webp",
    "कवितावली.html": "assets/covers/kavitaavalee.webp",
    "गजेंद्रमोक्ष.html": "assets/covers/gajendramoksh.webp",
    "गीता संग्रह.html": "assets/covers/geetaa-sngrah.webp",
    "गृहस्थमें कैसे रहें.html": "assets/covers/grihasthamen-kaise-rahen.webp",
    "गोपी प्रेम.html": "assets/covers/gopee-prem.webp",
    "चेतावनी और सामयिक चेतावनी.html": "assets/covers/chetaavanee-aur-saamayik-chetaavanee.webp",
    "चेतावनी पद संग्रह.html": "assets/covers/chetaavanee-pad-sngrah.webp",
    "चोखी कहानियाँ.html": "assets/covers/chokhee-kahaaniyaan.webp",
    "जन्म-मरण से छुटकारा.html": "assets/covers/janm-maran-se-chhutakaaraa.webp",
    "जानकी मंगल.html": "assets/covers/jaanakee-mngal.webp",
    "जिन खोजा तिन पाइया.html": "assets/covers/jin-khojaa-tin-paaiyaa.webp",
    "जीवन में नया प्रकाश.html": "assets/covers/jeevan-men-nayaa-prakaash.webp",
    "जीवन संजीवनी.html": "assets/covers/jeevan-snjeevanee.webp",
    "जीवनचर्या विज्ञान.html": "assets/covers/jeevanacharyaa-vijnyaan.webp",
    "जीवनोपयोगी कल्याण मार्ग.html": "assets/covers/jeevanopayogee-kalyaan-maarg.webp",
    "ज्ञान के दीप जले.html": "assets/covers/jnyaan-ke-deep-jale.webp",
    "तत्त्वचिन्तामणि.html": "assets/covers/tattvachintaamani.webp",
    "तू ही तू.html": "assets/covers/too-hee-too.webp",
    "त्रिपिण्डीश्राद्धपद्धति.html": "assets/covers/tripindeeshraaddhapaddhati.webp",
    "दाम्पत्य जीवन का आदर्श.html": "assets/covers/daampaty-jeevan-kaa-aadarsh.webp",
    "दिव्य सुख की सरिता.html": "assets/covers/divy-sukh-kee-saritaa.webp",
    "दुःखोंका नाश कैसे हो.html": "assets/covers/duhkhonkaa-naash-kaise-ho.webp",
    "दुख क्यों होते हैं.html": "assets/covers/dukh-kyon-hote-hain.webp",
    "दुख में भगवत्कृपा.html": "assets/covers/dukh-men-bhagavatkripaa.webp",
    "दुर्गति से बचो.html": "assets/covers/durgati-se-bacho.webp",
    "देवर्षि नारद.html": "assets/covers/devarshi-naarad.webp",
    "दैनिक कल्याण सूत्र.html": "assets/covers/dainik-kalyaan-sootr.webp",
    "दोहावली.html": "assets/covers/dohaavalee.webp",
    "धर्म के नाम पर पाप.html": "assets/covers/dharm-ke-naam-par-paap.webp",
    "ध्यान और मानसिक पूजा.html": "assets/covers/dhyaan-aur-maanasik-poojaa.webp",
    "नवधा भक्ति.html": "assets/covers/navadhaa-bhakti.webp",
    "नारद भक्ति सूत्र.html": "assets/covers/naarad-bhakti-sootr.webp",
    "नारी धर्म.html": "assets/covers/naaree-dharm.webp",
    "नारी-शिक्षा.html": "assets/covers/naaree-shikshaa.webp",
    "नित्यकर्म-पूजाप्रकाश.html": "assets/covers/nityakarm-poojaaprakaash-2.webp",
    "नित्ययोग की प्राप्ति.html": "assets/covers/nityayog-kee-praapti.webp",
    "निष्काम श्रद्धा और प्रेम.html": "assets/covers/nishkaam-shraddhaa-aur-prem.webp",
    "नेत्रों में भगवान् को बसा लें.html": "assets/covers/netron-men-bhagavaan-ko-basaa-len.webp",
    "पंचदेव अथर्वशीर्ष संग्रह.html": "assets/covers/pnchadev-atharvasheersh-sngrah.webp",
    "परम पिता से प्रार्थना.html": "assets/covers/param-pitaa-se-praarthanaa.webp",
    "परम सेवा.html": "assets/covers/param-sevaa.webp",
    "परमार्थ की मन्दाकिनी.html": "assets/covers/paramaarth-kee-mandaakinee.webp",
    "परमार्थ सूत्र संग्रह.html": "assets/covers/paramaarth-sootr-sngrah.webp",
    "परलोक और पुनर्जन्म.html": "assets/covers/paralok-aur-punarjanm.webp",
    "परलोक और पुनर्जन्मकी सत्य घटनाएँ.html": "assets/covers/paralok-aur-punarjanmakee-saty-ghatanaaen.webp",
    "परोपकार और सच्चाई का फल.html": "assets/covers/paropakaar-aur-sachchaaee-kaa-phal.webp",
    "पारमार्थिक पत्र.html": "assets/covers/paaramaarthik-patr.webp",
    "पार्वती मंगल.html": "assets/covers/paarvatee-mngal.webp",
    "पिता की सीख.html": "assets/covers/pitaa-kee-seekh.webp",
    "पुरुषोत्तमसहस्रनामस्तोत्रम्.html": "assets/covers/purushottamasahasranaamastotram.webp",
    "प्रतिकूलता में प्रसन्नता.html": "assets/covers/pratikoolataa-men-prasannataa.webp",
    "प्रत्यक्ष भगवद्दर्शन के उपाय.html": "assets/covers/pratyaksh-bhagavaddarshan-ke-upaay.webp",
    "प्रश्नोत्तरी.html": "assets/covers/prashnottaree.webp",
    "प्राचीन भक्त.html": "assets/covers/praacheen-bhakt.webp",
    "प्रार्थना.html": "assets/covers/praarthanaa.webp",
    "प्रेम के वश में भगवान्.html": "assets/covers/prem-ke-vash-men-bhagavaan.webp",
    "प्रेम दर्शन (नारद भक्ति सूत्र की व्याख्या).html": "assets/covers/prem-darshan-naarad-bhakti-sootr-kee-vyaakhyaa.webp",
    "प्रेम में विलक्षण एकता.html": "assets/covers/prem-men-vilakshan-ekataa.webp",
    "प्रेम सत्संग सुधा माला.html": "assets/covers/prem-satsng-sudhaa-maalaa.webp",
    "प्रेमयोग का तत्त्व.html": "assets/covers/premayog-kaa-tattv.webp",
    "प्रेमी भक्त उद्धव.html": "assets/covers/premee-bhakt-uddhav.webp",
    "प्रेमी भक्त.html": "assets/covers/premee-bhakt.webp",
    "प्रेरक कहानियाँ.html": "assets/covers/prerak-kahaaniyaan.webp",
    "बड़ोंके जीवन से शिक्षा.html": "assets/covers/bar-nke-jeevan-se-shikshaa.webp",
    "बाल शिक्षा.html": "assets/covers/baal-shikshaa.webp",
    "बालकों के कर्तव्य.html": "assets/covers/baalakon-ke-kartavy.webp",
    "भक्त चन्द्रिका.html": "assets/covers/bhakt-chandrikaa.webp",
    "भक्त दिवाकर.html": "assets/covers/bhakt-divaakar.webp",
    "भक्त नरसिंह मेहता.html": "assets/covers/bhakt-narasinh-mehataa.webp",
    "भक्त नारी.html": "assets/covers/bhakt-naaree.webp",
    "भक्त बालक.html": "assets/covers/bhakt-baalak.webp",
    "भक्त रत्नाकर .html": "assets/covers/bhakt-ratnaakar.webp",
    "भक्त सरोज.html": "assets/covers/bhakt-saroj.webp",
    "भक्त सुधाकर.html": "assets/covers/bhakt-sudhaakar.webp",
    "भक्त सुमन.html": "assets/covers/bhakt-suman.webp",
    "भक्तराज ध्रुव.html": "assets/covers/bhaktaraaj-dhruv.webp",
    "भक्तराज हनुमान्.html": "assets/covers/bhaktaraaj-hanumaan.webp",
    "भक्ति सुधा.html": "assets/covers/bhakti-sudhaa.webp",
    "भगवच्चर्चा (भाग-५).html": "assets/covers/bhagavachcharchaa-bhaag-5.webp",
    "भगवत्प्राप्ति एवं हिंदू संस्कृति.html": "assets/covers/bhagavatpraapti-evn-hindoo-snskriti.webp",
    "भगवत्प्राप्ति कठिन नहीं.html": "assets/covers/bhagavatpraapti-kathin-naheen.webp",
    "भगवत्प्राप्ति के विविध उपाय.html": "assets/covers/bhagavatpraapti-ke-vividh-upaay.webp",
    "भगवत्प्राप्ति के सुगम साधन.html": "assets/covers/bhagavatpraapti-ke-sugam-saadhan.webp",
    "भगवत्प्राप्ति सहज है.html": "assets/covers/bhagavatpraapti-sahaj-hai.webp",
    "भगवत्प्रेम प्राप्ति के उपाय.html": "assets/covers/bhagavatprem-praapti-ke-upaay.webp",
    "भगवत्प्रेमकी प्राप्ति कैसे हो.html": "assets/covers/bhagavatpremakee-praapti-kaise-ho.webp",
    "भगवद्दर्शन की उत्कण्ठा.html": "assets/covers/bhagavaddarshan-kee-utkanthaa.webp",
    "भगवान_् के रहने के पाँच स्थान.html": "assets/covers/bhagavaan-ke-rahane-ke-paanch-sthaan.webp",
    "भगवान_् के सामने सच्चा सो सच्चा.html": "assets/covers/bhagavaan-ke-saamane-sachchaa-so-sachchaa.webp",
    "भगवान् की पूजा के पुष्प.html": "assets/covers/bhagavaan-kee-poojaa-ke-pushp.webp",
    "भगवान् के स्वभाव का रहस्य.html": "assets/covers/bhagavaan-ke-svabhaav-kaa-rahasy.webp",
    "भगवान् सदा तुम्हारे साथ हैं.html": "assets/covers/bhagavaan-sadaa-tumhaare-saath-hain.webp",
    "भगवान् कैसे मिलें.html": "assets/covers/bhagavaan-kaise-milen.webp",
    "भजनामृत.html": "assets/covers/bhajanaamrit.webp",
    "भले का फल भला.html": "assets/covers/bhale-kaa-phal-bhalaa.webp",
    "भवरोगकी रामबाण दवा.html": "assets/covers/bhavarogakee-raamabaan-davaa.webp",
    "भागवतरत्न प्रह्लाद.html": "assets/covers/bhaagavataratn-prahlaad.webp",
    "भागवतस्तुतिसंग्रह.html": "assets/covers/bhaagavatastutisngrah.webp",
    "भीष्मस्तवराज.html": "assets/covers/bheeshmastavaraaj.webp",
    "भूले न भुलाये.html": "assets/covers/bhoole-n-bhulaaye.webp",
    "मन को वश करने के कुछ उपाय.html": "assets/covers/man-ko-vash-karane-ke-kuchh-upaay.webp",
    "मनुष्य जीवन का उद्देश्य.html": "assets/covers/manushy-jeevan-kaa-uddeshy.webp",
    "महत्त्वपूर्ण कल्याणकारी बातें.html": "assets/covers/mahattvapoorn-kalyaanakaaree-baaten.webp",
    "महात्मा विदुर.html": "assets/covers/mahaatmaa-vidur.webp",
    "महापाप से बचो.html": "assets/covers/mahaapaap-se-bacho.webp",
    "महाभाव कल्लोलिनी.html": "assets/covers/mahaabhaav-kallolinee.webp",
    "माघ मास माहात्म्य.html": "assets/covers/maagh-maas-maahaatmy.webp",
    "मातृशक्ति का घोर अपमान.html": "assets/covers/maatrishakti-kaa-ghor-apamaan.webp",
    "मानव कल्याण के साधन.html": "assets/covers/maanav-kalyaan-ke-saadhan.webp",
    "मानव जीवन का लक्ष्य.html": "assets/covers/maanav-jeevan-kaa-lakshy.webp",
    "मानवता का पुजारी.html": "assets/covers/maanavataa-kaa-pujaaree.webp",
    "मानस में नाम-वन्दना.html": "assets/covers/maanas-men-naam-vandanaa.webp",
    "मानस शंका समाधान.html": "assets/covers/maanas-shnkaa-samaadhaan.webp",
    "मेरा अनुभव.html": "assets/covers/meraa-anubhav.webp",
    "मेरे तो गिरधर गोपाल.html": "assets/covers/mere-to-giradhar-gopaal.webp",
    "रामायण के कुछ आदर्श पात्र.html": "assets/covers/raamaayan-ke-kuchh-aadarsh-paatr.webp",
    "लघुसिद्धान्तकौमुदी.html": "assets/covers/laghusiddhaantakaumudee.webp",
    "वासुदेवः सर्वम्.html": "assets/covers/vaasudev-sarvam.webp",
    "विदुरनीति.html": "assets/covers/viduraneeti.webp",
    "विनय-पत्रिका.html": "assets/covers/vinay-patrikaa.webp",
    "विरह पदावली.html": "assets/covers/virah-padaavalee.webp",
    "विवेक चूडामणि.html": "assets/covers/vivek-choodaamani.webp",
    "वीर बालक.html": "assets/covers/veer-baalak.webp",
    "वेदान्त-दर्शन (ब्रह्मसूत्र).html": "assets/covers/vedaant-darshan-brahmasootr.webp",
    "योग-दर्शन.html": "assets/covers/yog-darshan.webp",
    "वैदिक सूक्त संग्रह.html": "assets/covers/vaidik-sookt-sngrah.webp",
    "वैशाख कार्तिक माघ मास माहात्म्य.html": "assets/covers/vaishaakh-kaartik-maagh-maas-maahaatmy.webp",
    "व्यवहार और परमार्थ.html": "assets/covers/vyavahaar-aur-paramaarth.webp",
    "व्यवहार दर्शन पीयूष.html": "assets/covers/vyavahaar-darshan-peeyoosh.webp",
    "व्यवहार सुधार और परमार्थ.html": "assets/covers/vyavahaar-sudhaar-aur-paramaarth.webp",
    "शक्तिपीठ दर्शन.html": "assets/covers/shaktipeeth-darshan.webp",
    "शान्ति कैसे मिले.html": "assets/covers/shaanti-kaise-mile.webp",
    "शिक्षाप्रद ग्यारह कहानियाँ.html": "assets/covers/shikshaaprad-gyaarah-kahaaniyaan.webp",
    "श्रद्धा विश्वास और प्रेम.html": "assets/covers/shraddhaa-vishvaas-aur-prem.webp",
    "श्रावणमासमाहात्म्य.html": "assets/covers/shraavanamaasamaahaatmy.webp",
    "श्री प्रेम सुधा सागर.html": "assets/covers/shree-prem-sudhaa-saagar.webp",
    "श्री भगवन्नाम-चिन्तन.html": "assets/covers/shree-bhagavannaam-chintan.webp",
    "श्री राम चिन्तन.html": "assets/covers/shree-raam-chintan.webp",
    "श्री सत्यनारायण व्रत कथा.html": "assets/covers/shree-satyanaaraayan-vrat-kathaa.webp",
    "श्रीकृष्ण गीतावली.html": "assets/covers/shreekrishn-geetaavalee.webp",
    "श्रीकृष्ण बाल माधुरी.html": "assets/covers/shreekrishn-baal-maadhuree.webp",
    "श्रीतुकाराम-चरित्र.html": "assets/covers/shreetukaaraam-charitr.webp",
    "श्रीदुर्गासप्तशती.html": "assets/covers/shreedurgaasaptashatee.webp",
    "श्रीनारायणकवच.html": "assets/covers/shreenaaraayanakavach.webp",
    "श्रीभक्तमाल.html": "assets/covers/shreebhaktamaal.webp",
    "श्रीभगवन्नाम.html": "assets/covers/shreebhagavannaam.webp",
    "श्रीमद्वाल्मीकीय रामायण.html": "assets/covers/shreemadvaalmeekeey-raamaayan.webp",
    "श्रीराधा माधव चिन्तन.html": "assets/covers/shreeraadhaa-maadhav-chintan.webp",
    "श्रीराधिकासहस्रनामस्तोत्रम्.html": "assets/covers/shreeraadhikaasahasranaamastotram.webp",
    "श्रीरामकृष्णलीला भजनावली.html": "assets/covers/shreeraamakrishnaleelaa-bhajanaavalee.webp",
    "श्रीलक्ष्मीसहस्रनामस्तोत्रम्.html": "assets/covers/shreelakshmeesahasranaamastotram.webp",
    "श्रीविष्णुसहस्रनाम (शांकरभाष्य, हिन्दी अनुवाद सहित).html": "assets/covers/shreevishnusahasranaam-shaankarabhaashy-hindee-anuvaad-sahit-2.webp",
    "श्रीविष्णुसहस्रनामस्तोत्रम्.html": "assets/covers/shreevishnusahasranaamastotram.webp",
    "श्रीश्रीचैतन्य-चरितावली.html": "assets/covers/shreeshreechaitany-charitaavalee.webp",
    "श्रीहनुमानचालीसा (लाल रंग में).html": "assets/covers/shreehanumaanachaaleesaa-laal-rng-men-1917.webp",
    "संत महिमा.html": "assets/covers/snt-mahimaa.webp",
    "संत वाणी.html": "assets/covers/snt-vaanee.webp",
    "संत समागम.html": "assets/covers/snt-samaagam.webp",
    "संतानगोपालस्तोत्र (संतानप्राप्तिके शास्त्रीय उपाय).html": "assets/covers/sntaanagopaalastotr-sntaanapraaptike-shaastreey-upaay.webp",
    "संध्या.html": "assets/covers/sndhyaa.webp",
    "संसार का असर कैसे छूटे.html": "assets/covers/snsaar-kaa-asar-kaise-chhoote.webp",
    "सच्चा गुरु कौन.html": "assets/covers/sachchaa-guru-kaun.webp",
    "सच्चा सुख और उसकी प्राप्ति के उपाय.html": "assets/covers/sachchaa-sukh-aur-usakee-praapti-ke-upaay.webp",
    "सच्चे और ईमानदार बालक.html": "assets/covers/sachche-aur-eemaanadaar-baalak.webp",
    "सती द्रौपदी.html": "assets/covers/satee-draupadee.webp",
    "सती सुकला.html": "assets/covers/satee-sukalaa.webp",
    "सत्य की खोज.html": "assets/covers/saty-kee-khoj.webp",
    "सत्यप्रेमी हरिश्चन्द्र.html": "assets/covers/satyapremee-harishchandr.webp",
    "सत्संग की कुछ सार बातें.html": "assets/covers/satsng-kee-kuchh-saar-baaten.webp",
    "सत्संग की मार्मिक बातें.html": "assets/covers/satsng-kee-maarmik-baaten.webp",
    "सत्संग के फूल.html": "assets/covers/satsng-ke-phool.webp",
    "सत्संग के बिखरे मोती.html": "assets/covers/satsng-ke-bikhare-motee.webp",
    "सत्संग मुक्ताहार.html": "assets/covers/satsng-muktaahaar.webp",
    "सब जग ईश्वररूप है.html": "assets/covers/sab-jag-eeshvararoop-hai.webp",
    "सम्पूर्ण दुखोंका अभाव कैसे हो.html": "assets/covers/sampoorn-dukhonkaa-abhaav-kaise-ho.webp",
    "सहज साधना.html": "assets/covers/sahaj-saadhanaa.webp",
    "साधकों के प्रति.html": "assets/covers/saadhakon-ke-prati.webp",
    "साधन की आवश्यकता.html": "assets/covers/saadhan-kee-aavashyakataa.webp",
    "साधना पथ.html": "assets/covers/saadhanaa-path.webp",
    "सुख-शान्ति का मार्ग.html": "assets/covers/sukh-shaanti-kaa-maarg.webp",
    "सुखी बनने के उपाय.html": "assets/covers/sukhee-banane-ke-upaay.webp",
    "सुन्दर समाज का निर्माण.html": "assets/covers/sundar-samaaj-kaa-nirmaan.webp",
    "सूर रामचरितावली.html": "assets/covers/soor-raamacharitaavalee.webp",
    "स्त्री धर्म प्रश्नोत्तरी.html": "assets/covers/stree-dharm-prashnottaree.webp",
    "स्वाधीन कैसे बनें.html": "assets/covers/svaadheen-kaise-banen.webp",
    "हम कैसे रहें.html": "assets/covers/ham-kaise-rahen.webp",
    "हमारा आश्चर्य.html": "assets/covers/hamaaraa-aashchary.webp",
    "हृदय की आदर्श विशालता.html": "assets/covers/hriday-kee-aadarsh-vishaalataa.webp",
    "महकते जीवन-फूल.html": "assets/covers/mahakate-jeevan-phool.webp",
    "आध्यात्मिक कहानियाँ.html": "assets/covers/aadhyaatmik-kahaaniyaan.webp",
    "किसान और गाय.html": "assets/covers/kisaan-aur-gaay.webp",
    "भगवत्पथ दर्शन.html": "assets/covers/bhagavatpath-darshan.webp",
    "भगवत्प्राप्ति कैसे ह.html": "assets/covers/bhagavatpraapti-kaise-h.webp",
    "भगवान् श्रीकृष्ण की कृपा तथा दिव्य प्रेमकी प्राप्तिके लिये.html": "assets/covers/bhagavaan-shreekrishn-kee-kripaa-tathaa-divy-premakee-praaptike-liye.webp",
    "महात्माओं की अहैतु की दया.html": "assets/covers/mahaatmaaon-kee-ahaitu-kee-dayaa.webp",
    "मानवमात्र के कल्याण के लिये.html": "assets/covers/maanavamaatr-ke-kalyaan-ke-liye.webp",
    "मानस रहस्य.html": "assets/covers/maanas-rahasy.webp",
    "लोक परलोक का सुधार.html": "assets/covers/lok-paralok-kaa-sudhaar.webp",
    "श्री एकनाथ चरित्र.html": "assets/covers/shree-ekanaath-charitr.webp",
    "श्री सीताराम भजन.html": "assets/covers/shree-seetaaraam-bhajan.webp",
    "श्रीगोविन्ददामोदरस्तोत्रम्.html": "assets/covers/shreegovindadaamodarastotram.webp",
    "श्रीदुर्गाचालीसा एवं श्रीविन्ध्येश्वरीचालीसा.html": "assets/covers/shreedurgaachaaleesaa-evn-shreevindhyeshvareechaaleesaa.webp",
    "श्रीराधा माधव रस सुधा (षोडश गीत).html": "assets/covers/shreeraadhaa-maadhav-ras-sudhaa-shodash-geet.webp",
    "सन्ध्या, सन्ध्या गायत्री का महत्त्व और ब्रह्मचर्य.html": "assets/covers/sandhyaa-sandhyaa-gaayatree-kaa-mahattv-aur-brahmachary.webp",
    "साधन और साध्य.html": "assets/covers/saadhan-aur-saadhy.webp",
    "सिद्धान्त एवं रहस्य की बातें.html": "assets/covers/siddhaant-evn-rahasy-kee-baaten.webp",
    "स्त्रियों के लिये कर्तव्य शिक्षा.html": "assets/covers/striyon-ke-liye-kartavy-shikshaa.webp",
    "सत्य एवं प्रेरक घटनाएँ.html": "assets/covers/saty-evn-prerak-ghatanaaen.webp",
    "शतनामस्तोत्रसंग्रह.html": "assets/covers/shatanaamastotrasngrah.webp",
    "आत्मोद्धारके साधन भाग - १.html": "assets/covers/atmoddhar-ke-sadhan-bhag-1.webp",
    "आदर्श मानव हृदय.html": "assets/covers/adarsh-manav-hriday.webp",
    "आदर्श भ्रातृ प्रेम.html": "assets/covers/adarsh-bhratri-prem.webp",
    "आदर्श भक्त.html": "assets/covers/adarsh-bhakt.webp",
    "आदर्श नारी सुशीला.html": "assets/covers/adarsh-nari-sushila.webp",
    "आदर्श देवियाँ.html": "assets/covers/adarsh-deviyan.webp",
    "आदर्श कहानियाँ.html": "assets/covers/adarsh-kahaniyan.webp",
    "आदर्श उपकार.html": "assets/covers/adarsh-upkar.webp",
    "साधन-कल्पतरु.html": "assets/covers/sadhan-kalpataru.webp",
    "आत्मोद्धारके सरल उपाय.html": "assets/covers/atmoddhar-ke-saral-upay.webp",
    "आत्मकल्याण के विविध उपाय.html": "assets/covers/atmakalyan-ke-vividh-upay.webp",
    "असीम नीचता और असीम साधुता.html": "assets/covers/aseem-neechata-sadhuta.webp",
    "अष्टावक्रगीता.html": "assets/covers/ashtavakra-gita.webp",
    "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त.html": "assets/covers/ishwar-dayalu-avatar-siddhant.webp",
    "अमृत वचन.html": "assets/covers/amrit-vachan.webp",
    "अयोध्या-दर्शन.html": "assets/covers/ayodhya-darshan.webp",
    "काशी-दर्शन.html": "assets/covers/kashi-darshan.webp",
    "पंचांग-पूजन-पद्धति.html": "assets/covers/panchang-pujan-paddhati.webp",
    "श्रीशिवमहापुराण.html": "assets/covers/shiv-mahapuran-full.webp",
    "महाभागवत (देवीपुराण).html": "assets/covers/mahabhagavat-devipurana.webp",
    "छान्दोग्योपनिषद् (शांकरभाष्य).html": "assets/covers/chandogyopanishad-shankara-bhashya.webp",
    "श्रीकृष्णलीलाका चिन्तन.html": "assets/covers/shri-krishna-leela-chintan.webp",
    "सुन्दरकाण्ड (मूल).html": "assets/covers/sundarakand-mool.webp",
    "गीता बाल प्रश्नोत्तरी.html": "assets/covers/gita-bal-prashnottari.webp",
    "गीता ज्ञान प्रवेशिका.html": "assets/covers/gita-gyan-praveshika.webp",
    "गीता दर्पण.html": "assets/covers/gita-darpan.webp",
    "गीता-प्रबोधनी.html": "assets/covers/gita-prabodhani.webp",
    "अमृत बिन्दु.html": "assets/covers/amrit-bindu.webp",
    "अमृत कण.html": "assets/covers/amrit-kan.webp",
    "अमृत के घूँट.html": "assets/covers/amrit-ke-ghoont.webp",
    "अमूल्य समय का सदुपयोग.html": "assets/covers/amulya-samay-ka-sadupayog.webp",
    "देश की वर्तमान दशा तथा उसका परिणाम.html": "assets/covers/desh-ki-vartaman-dasha.webp",
    "उद्धव संदेश.html": "assets/covers/uddhav-sandesh.webp",
    "अनंत चतुर्दशी व्रत महत्व व पूजा विधि एवं कथा.html": "assets/covers/anant-chaturdashi.webp",
    "अनुस्मृति.html": "assets/covers/anusmriti.webp",
    "आदित्यहृदयस्तोत्रम्.html": "assets/covers/aadityahridayastotram.webp",
    "अमोघ शिवकवच.html": "assets/covers/amogh-shivakavach.webp",
    "अथर्वशिखोपनिषत्.html": "assets/covers/atharvashikhopanishat-swadhyay.webp",
    "गणेशस्तोत्ररत्नाकर.html": "assets/covers/ganeshastotraratnaakar.webp",
    "चाणक्य नीति.html": "assets/covers/chaanaky-neeti-swadhyay.webp",
    "नीतिशतकं.html": "assets/covers/neetishatakn-swadhyay.webp",
    "प्रेमयोग.html": "assets/covers/premyog.jpg",
    "श्रीमद्भगवद्गीता शांकरभाष्य.html": "assets/covers/gita-shankarbhashya.webp",
    "श्रीमद्भगवद्गीता श्रीरामानुज भाष्य.html": "assets/covers/gita-ramanujbhashya.webp",
    "कर्म रहस्य.html": "assets/covers/karma-rahasya.webp",
    "श्रीरामचरितमानस.html": "assets/covers/ramcharitmanas.webp",
    "श्रीमद्भगवद्गीता_मोटे_अक्षरोंमें.html": "assets/covers/gita-mahatmya-mote.webp",
    "श्रीमद्भगवद्गीता माहात्म्य की कहानियाँ.html": "assets/covers/gita-mahatmya-kahaniyan.webp",
    "श्रीमद्भगवद्गीता_साधक_संजीवनी.html": "assets/covers/sadhak-sanjeevani.webp",
    "पद-रत्नाकर.html": "assets/covers/pad-ratnakar.jpg",
    "भक्त-चरिताङ्क.html": "assets/covers/bhakt-charitank.jpg",
    "श्रीहनुमान-अङ्क.html": "assets/covers/hanuman-ank.jpg",
    "साधन सुधा निधि.html": "assets/covers/sadhan-sudha-nidhi.jpg",
    "साधन सुधा सिन्धु.html": "assets/covers/sadhan-sudha-sindhu.jpg",
    "अच्छे बनो.html": "assets/covers/achhe-bano.jpg",
    "अध्यात्म-पथ-प्रदर्शक.html": "assets/covers/adhyatma-path-pradarshak-2.webp",
    "अध्यात्मरामायण.html": "assets/covers/adhyatma-ramayan.jpg",
    "अध्यात्मविषयक पत्र.html": "assets/covers/adhyatma-vishayak-patra.webp",
    "अनन्य भक्तिसे भगवत्प्राप्ति.html": "assets/covers/ananya-bhakti-se-bhagwatprapti.jpg",
    "अनन्यभक्ति कैसे प्राप्त हो.html": "assets/covers/ananyabhakti-kaise-prapt-ho.jpg",
    "अनुराग पदावली.html": "assets/covers/anurag-padavali.jpg",
    "अन्त्यकर्म श्राद्धप्रकाश.html": "assets/covers/antyakarma-shraddhaprakash.jpg",
    "u_बृहदारण्यकोपनिषत्.html": "assets/covers/brihadaranyakopanishat.webp",
    "अमरता की ओर.html": "assets/covers/amarata-ki-or.jpg",
    "अमूल्य वचन.html": "assets/covers/amulya-vachan.jpg",
    "अपात्रको भी भगवत्प्राप्ति.html": "assets/covers/apatra-ko-bhi-bhagwatprapti.webp",
    "ऋग्वेद.html": "assets/covers/rigved.webp",
    "अमूल्य शिक्षा.html": "assets/covers/amulya-shiksha.jpg",
    "एकादशी व्रत का माहात्म्य.html": "assets/covers/ekadashi-vrat-mahatmya.webp",
    "गयाश्राद्धपद्धति_माहात्म्य तथा_गयायात्राविधानसहित.html": "assets/covers/gaya-shraddha-paddhati-mahatmya.webp",
    "गुरु और माता-पिता के भक्त बालक.html": "assets/covers/guru-aur-mata-pita-ke-bhakt-balak.webp",
    "बाल अमृत वचन.html": "assets/covers/baal-amrit-vachan.jpg",
    "बाल प्रश्नोत्तरी.html": "assets/covers/baal-prashnottari.jpg",
    "बालकों की बोलचाल.html": "assets/covers/balakon-ki-bolchaal.jpg",
    "संक्षिप्त शिवपुराण.html": "assets/covers/sankshipt-shivpuran.jpg",
    "संध्योपासनविधि और तर्पण एवं बलिवैश्वदेव विधि.html": "assets/covers/sandhyopasan-vidhi-tarpan-balivaishvadev-vidhi.jpg",
    "शिव-आराधना.html": "assets/covers/shiv-aradhana.webp",
    "यजुर्वेद.html": "assets/covers/yajurved.webp",
    "श्रीविष्णुपुराण.html": "assets/covers/shri-vishnu-puran.webp",
    "संक्षिप्त श्रीगणेशपुराण.html": "assets/covers/sankshipt-shri-ganesh-puran.webp",
    "श्रीगणेशसहस्रनामस्तोत्रम्.html": "assets/covers/shri-ganesh-sahasranama-stotram.webp",
    "शिव स्मरण.html": "assets/covers/shiv-smaran.webp",
    "शिवमहिम्नस्तोत्र.html": "assets/covers/shiv-mahimna-stotra.webp",
    "श्रीशिवचालीसा.html": "assets/covers/shri-shiv-chalisa.webp",
    "श्रीशिवसहस्रनामस्तोत्रम्.html": "assets/covers/shri-shiv-sahasranama-stotram.webp",
    "श्रीमद्देवीभागवतमहापुराण.html": "assets/covers/shrimad-devi-bhagwat-mahapuran.jpg",
    "संक्षिप्त स्कन्दपुराण.html": "assets/covers/sankshipt-skanda-puran.jpg",
    "संक्षिप्त श्रीवराहपुराण.html": "assets/covers/sankshipt-shri-varah-puran.jpg",
    "संक्षिप्त मार्कण्डेयपुराण.html": "assets/covers/sankshipt-markandeya-puran.jpg",
    "संक्षिप्त ब्रह्मवैवर्तपुराण.html": "assets/covers/sankshipt-brahmavaivart-puran.jpg",
    "संक्षिप्त ब्रह्मपुराण.html": "assets/covers/sankshipt-brahma-puran.jpg",
    "संक्षिप्त पद्मपुराण.html": "assets/covers/sankshipt-padma-puran.jpg",
    "संक्षिप्त नारदपुराण.html": "assets/covers/sankshipt-narad-puran.jpg",
    "संक्षिप्त गरुडपुराण.html": "assets/covers/sankshipt-garud-puran.jpg",
    "श्रीहरिवंशपुराण.html": "assets/covers/shri-harivansh-puran.jpg",
    "श्रीवामनपुराण.html": "assets/covers/shri-vaman-puran.jpg",
    "श्रीमद‍्भागवतमहापुराण.html": "assets/covers/shrimad-bhagwat-mahapuran.jpg",
    "मत्स्यमहापुराण.html": "assets/covers/matsya-mahapuran.jpg",
    "श्रीनरसिंहपुराण.html": "assets/covers/shri-narasimha-puran.jpg",
    "श्रीलिङ्ग-महापुराण (केवल हिन्दी).html": "assets/covers/shri-linga-mahapuran.webp",
    "दत्तात्रेय वज्र कवच.html": "assets/covers/dattatreya-vajra-kavach.jpg",
    "सामवेद.html": "assets/covers/samved.jpg",
    "अथर्ववेद.html": "assets/covers/atharvaved.jpg",
    "एक लोटा पानी.html": "assets/covers/ek-lota-pani.jpg",
    "गीता चिंतन.html": "assets/covers/gita-chintan.jpg",
    "देवीस्तोत्ररत्नाकर.html": "assets/covers/devi-stotra-ratnakar.jpg",
    "संक्षिप्त योगवासिष्ठ.html": "assets/covers/sankshipt-yogvasishtha.jpg",
    "श्रीमद्भगवद्गीता_तत्त्वविवेचनी हिन्दी_टीकासहित.html": "assets/covers/tattva-vivechani.webp",
    "श्रीमद्भगवद्गीता_तत्त्वविवेचनी पदच्छेद_अन्वयसहित.html": "assets/covers/tattva-vivechani.webp",
    "ईशावास्योपनिषद्.html": "assets/covers/ishavasyopanishad.jpg",
    "केनोपनिषद्.html": "assets/covers/kenopanishad.jpg",
    "कठोपनिषद्.html": "assets/covers/kathopanishad.jpg",
    "प्रश्नोपनिषद्.html": "assets/covers/prashnopanishad.jpg",
    "मुण्डकोपनिषद्.html": "assets/covers/mundakopanishad.jpg",
    "माण्डूक्योपनिषद्.html": "assets/covers/mandukyopanishad.jpg",
    "ऐतरेयोपनिषद्.html": "assets/covers/aitareyopanishad.jpg",
    "तैत्तिरीयोपनिषद्.html": "assets/covers/taittiriyopanishad.jpg",
    "श्वेताश्वतरोपनिषद्.html": "assets/covers/shvetashvataropanishad.jpg",
    "तैत्तिरीयोपनिषद् (शांकरभाष्य).html": "assets/covers/taittiriyopanishad-shankara-bhashya.webp",
    "श्वेताश्वतरोपनिषद् (शांकरभाष्य).html": "assets/covers/shvetashvataropanishad-shankara-bhashya.jpg",
    "ईस्वर अंस जीव अबिनासी.html": "assets/covers/ishwar-ansh-jeev-abinasi.webp",
    "मेरे नाथ! मेरे प्रभो.html": "assets/covers/mere-nath-mere-prabho.webp",
    "अयोध्या-माहात्म्य.html": "assets/covers/ayodhya-mahatmya.jpg",
    "शिव स्तोत्र रत्नाकर.html": "assets/covers/shiv-stotra-ratnakar.jpg",
    "जीवन्मुक्तिके रहस्य.html": "assets/covers/jivanmukti-ke-rahasya.webp",
    "यह कलियुग है!.html": "assets/covers/yah-kaliyug-hai.webp",
    "मानस-मुक्ता.html": "assets/covers/manas-mukta.webp",
    "श्रीहनुमानचालीसा.html": "assets/covers/shri-hanuman-chalisa.webp"
  };

  // Books whose text credits a publisher other than Gita Press (Manav Seva Sangh,
  // Gita Prakashan, Tirumala Tirupati Devasthanam, etc.) — affiliate buy buttons are
  // hidden for these since Gita Press does not sell them.
  var NON_GITA_PRESS_BOOKS = {
    "बृहस्पतिवार व्रतकथा.html": true,
    "प्रदोष (त्रयोदशी) व्रत कथा.html": true,
    "नृसिंह चतुर्दशी.html": true,
    "श्रीविष्णुस्तोत्ररत्नाकर.html": true,
    "भारतीय मनोविज्ञान.html": true,
    "ब्रज का एक दिन.html": true,
    "कल्कि अवतार.html": true,
    "जीवन-निर्माण.html": true,
    "श्रीकृष्ण विज्ञान.html": true,
    "अथर्वशिखोपनिषत्.html": true,
    "नीतिशतकं.html": true,
    "चाणक्य नीति.html": true,
    "भक्त नंदनार.html": true,
    "प्रेमयोग.html": true,
    "श्रीकृष्ण चैतन्य.html": true,
    "स्वामी विवेकानन्द संक्षिप्त जीवनी तथा उपदेश.html": true,
    "भक्तियोग.html": true,
    "राजयोग.html": true,
    "मानस-मुक्ता.html": true,
    "यह कलियुग है!.html": true,
    "मैं नहीं, मेरा नहीं.html": true,
    "रहस्यमयी वार्ता.html": true,
    "पायो परम बिश्रामु.html": true,
    "बन गये आप अकेले सब कुछ.html": true,
    "सरस भजनावली.html": true,
    "भगवत्कृपा.html": true,
    "भक्ति-रहस्य.html": true,
    "ब्रज-भाव.html": true,
    "प्रेम और प्रेमी.html": true,
    "सरस-प्रसंग.html": true,
    "सुखी होनेके उपाय.html": true,
    "कालियनागपर कृपा.html": true,
    "भाईजी चरितामृत.html": true,
    "जैसा बीज वैसा फल.html": true,
    "कौषीतकिब्राह्मणोपनिषत्.html": true,
    "पाणिनीयशिक्षा.html": true,
    "नारदीयशिक्षा.html": true,
    "सामवेदीया लोमशी शिक्षा.html": true,
    "श्रीअष्टलक्ष्मीमहामन्त्रम्.html": true,
    "श्री कार्तवीर्यार्जुन मन्त्र.html": true,
    "नवग्रह-मन्त्र-मञ्जरी.html": true,
    "योग एवं भक्ति.html": true,
    "जीवन्मुक्तिके रहस्य.html": true,
    "मेरे नाथ! मेरे प्रभो.html": true,
    "ईस्वर अंस जीव अबिनासी.html": true,
    "चित्त शुद्धि भाग - 1.html": true,
    "चित्त शुद्धि भाग - 2.html": true,
    "जीवन पथ.html": true,
    "जीवन-दर्शन भाग 1.html": true,
    "जीवन-दर्शन भाग 2.html": true,
    "तिरुपति-यात्रा.html": true,
    "दर्शन और नीति.html": true,
    "दुःख का प्रभाव.html": true,
    "पथ प्रदीप.html": true,
    "पाथेय - 1.html": true,
    "पाथेय - 2.html": true,
    "प्रबोधनी.html": true,
    "प्रश्नोत्तरी संतवाणी - 1.html": true,
    "प्रश्नोत्तरी संतवाणी - 2.html": true,
    "प्रार्थना तथा पद.html": true,
    "प्रेरणा पथ.html": true,
    "मंगलमय विधान.html": true,
    "मानव की मांग.html": true,
    "मानव सेवा संघ परिचय.html": true,
    "मानवता के मूल सिधान्त.html": true,
    "मानव–दर्शन.html": true,
    "मूक-सत्संग तया नित्य-योग.html": true,
    "मैं की खोज.html": true,
    "रजत जयन्ती स्मारिका.html": true,
    "सत्संग और साधन.html": true,
    "सन्त उद्बोधन.html": true,
    "क्रान्तिकारी सन्तवाणी.html": true,
    "सन्त पत्रावली - 1.html": true,
    "सन्त पत्रावली - 2.html": true,
    "सन्त पत्रावली - 3.html": true,
    "सन्त वाणी भाग -1.html": true,
    "सन्त वाणी भाग -2.html": true,
    "सन्त वाणी भाग -3.html": true,
    "सन्त वाणी भाग -4.html": true,
    "सन्त वाणी भाग -5B.html": true,
    "सन्त वाणी भाग -6.html": true,
    "सन्त वाणी भाग -7.html": true,
    "सन्त वाणी भाग -8.html": true,
    "सन्त वाणी भाग- 5A.html": true,
    "सन्त समागम भाग - 1.html": true,
    "सन्त समागम भाग - 2.html": true,
    "सन्त समागम भाग - 3.html": true,
    "सन्त सौरभ (सन्त वाणी ).html": true,
    "सन्त हृदयोद्गार.html": true,
    "सन्त-जीवन-दर्पण.html": true,
    "साधन-तत्त्व.html": true,
    "साधन-त्रिवेणी.html": true,
    "साधन-निधि.html": true,
  
  };

  // Display-only title overrides — shown in the app, never alters the underlying book file.
  function cardTitle(t) { var SF = window.SwadhyayStotraFormat; return SF && SF.softTitle ? SF.softTitle(t) : esc(t); }   // a long stotra name may break at its soft hyphen
  var TITLE_OVERRIDES = {
    "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र.html": "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र",
    "नारी-अङ्क.html": "नारी-अङ्क",
    "गरुडपुराण-सारोद्धार.html": "गरुडपुराण-सारोद्धार",
    "शिवपुराण-कथासार.html": "शिवपुराण-कथासार",
    "भक्ति-रहस्य.html": "भक्ति-रहस्य",
    "ब्रज-भाव.html": "ब्रज-भाव",
    "चित्त शुद्धि भाग - 1.html": "चित्त शुद्धि भाग-1",
    "चित्त शुद्धि भाग - 2.html": "चित्त शुद्धि भाग-2",
    "मूर्तिपूजा-नाम-जपकी महिमा.html": "मूर्तिपूजा-नाम-जपकी महिमा",
    "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html": "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय",
    "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html": "भगवान‍्का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं ?",
    "परलोक और पुनर्जन्म एवं वैराग्य.html": "परलोक और पुनर्जन्म एवं वैराग्य",
    "पदच्छेद.html": "श्रीमद्भगवद्‍गीता - (पदच्छेद अन्वय और साधारण भाषाटीकासहित)",
    "धर्म क्या है भगवान् क्या है.html": "धर्म क्या है? भगवान् क्या है ?",
    "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html": "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित)",
    "ज्ञान-मणिमाला तथा सत्संग माला.html": "ज्ञान-मणिमाला तथा सत्संग माला",
    "श्रीमद्भगवद्गीता_तत्त्वविवेचनी हिन्दी_टीकासहित.html": "श्रीमद्भगवद्गीता तत्त्वविवेचनी",
    "श्रीमद्भगवद्गीता_तत्त्वविवेचनी पदच्छेद_अन्वयसहित.html": "श्रीमद्भगवद्गीता तत्त्वविवेचनी (पदच्छेद-अन्वयसहित)",
    "श्रीलिङ्ग-महापुराण (केवल हिन्दी).html": "श्रीलिङ्ग महापुराण",
    "महाभारत (आदिपर्व से स्वर्गारोहणपर्व).html": "महाभारत",
    "आत्मोद्धारके साधन भाग - १.html": "आत्मोद्धारके साधन भाग - १",
    "भगवान_् पर विश्वास.html": "भगवान् पर विश्वास",
    "श्रीमद्भगवद्गीता_मोटे_अक्षरोंमें.html": "श्रीमद्भगवद्गीता-माहात्म्यसहित",     // same text as the "- माहात्म्यसहित" edition, in large print
  
  };

  /* The data file stores several people in one field separated by "; ". */
  function splitPeople(s) {
    return String(s || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
  }

  /* Books that stay in the library folder and in swadhyay-data.js but are switched off on the site: not listed,
     searched, linked, or put in the sitemap. Remove the line to switch a book back on. */
  /* A book's address normally comes from its file name. These are the exceptions: the address a renamed book should have, and the
     earlier addresses that still lead to it (links shared before the change). */
  var SLUG_OVERRIDES = {
    "श्रीमद्भगवद्गीता_मोटे_अक्षरोंमें.html": "माहात्म्यसहित श्रीमद्भगवद्गीता"
  };
  var SLUG_ALIASES = {
    /* "चित्त शुद्धि भाग - 2" was "चित शुधि भाग - 2": the old addresses open it */
    "chit-shudhi-bhag-2": "चित्त शुद्धि भाग - 2.html",
    "चित-शुधि-भाग---2": "चित्त शुद्धि भाग - 2.html",
    /* "चित्त शुद्धि भाग - 1" was "चित शुधि भाग - 1": the old addresses open it */
    "chit-shudhi-bhag-1": "चित्त शुद्धि भाग - 1.html",
    "चित-शुधि-भाग---1": "चित्त शुद्धि भाग - 1.html",
    /* the two books merged into "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र": their old addresses open it */
    "narad-bhakti-sutra": "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र.html",
    "shandily-bhakti-sutra": "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र.html",
    "नारद-भक्ति-सूत्र": "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र.html",
    "शाण्डिल्य-भक्ति-सूत्र": "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र.html",
    /* "वासुदेवः सर्वम्" was "वासुदेव सर्वम्": the old addresses open it */
    "vasudev-sarvam": "वासुदेवः सर्वम्.html",
    "वासुदेव-सर्वम्": "वासुदेवः सर्वम्.html",
    /* "गोवध भारतका कलंक एवं गायका माहात्म्य" was "गोवध भारत का कलंक": the old addresses open it */
    "govadh-bharat-ka-kalank": "गोवध भारतका कलंक एवं गायका माहात्म्य.html",
    "गोवध-भारत-का-कलंक": "गोवध भारतका कलंक एवं गायका माहात्म्य.html",
    /* the two books merged into "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय": their old addresses open it */
    "prem-ka-sachcha-svarup": "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html",
    "shok-nash-ke-upay": "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html",
    "प्रेम-का-सच्चा-स्वरूप": "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html",
    "शोक-नाश-के-उपाय": "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय.html",
    /* the two books merged into "भगवान‍्का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं ?": their old addresses open it */
    "bhagavan-ka-hetu-rahit-sauhard": "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html",
    "mahatma-kise-kahate-hain": "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html",
    "भगवान्-का-हेतु-रहित-सौहार्द": "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html",
    "महात्मा-किसे-कहते-हैं": "भगवान् का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं.html",
    /* the two books merged into "परलोक और पुनर्जन्म एवं वैराग्य": their old addresses open it */
    "paralok-aur-punarjanm": "परलोक और पुनर्जन्म एवं वैराग्य.html",
    "vairagy": "परलोक और पुनर्जन्म एवं वैराग्य.html",
    "परलोक-और-पुनर्जन्म": "परलोक और पुनर्जन्म एवं वैराग्य.html",
    "वैराग्य": "परलोक और पुनर्जन्म एवं वैराग्य.html",
    "श्रीमद्भगवद्गीतामोटेअक्षरोंमें": "श्रीमद्भगवद्गीता_मोटे_अक्षरोंमें.html",
    /* the two books that were merged into one: their old addresses open the merged book */
    "ishvar-dayalu-aur-nyayakari-hai": "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त.html",
    "avatar-ka-siddhant": "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त.html",
    "ईश्वर-दयालु-और-न्यायकारी-है": "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त.html",
    "अवतार-का-सिद्धान्त": "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त.html",
    /* the two books that were merged into "ज्ञान-मणिमाला तथा सत्संग माला": their old addresses open it */
    "gyan-mani-mala": "ज्ञान-मणिमाला तथा सत्संग माला.html",
    "satsang-mala": "ज्ञान-मणिमाला तथा सत्संग माला.html",
    "ज्ञान-मणि-माला": "ज्ञान-मणिमाला तथा सत्संग माला.html",
    "सत्संग-माला": "ज्ञान-मणिमाला तथा सत्संग माला.html",
    /* the two books merged into "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित)" */
    "gita-parhane-ke-labh": "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html",
    "tyag-se-bhagavatprapti": "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html",
    "गीता-पढ़ने-के-लाभ": "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html",
    "त्याग-से-भगवत्प्राप्ति": "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित).html",
    /* the two books merged into "धर्म क्या है? भगवान् क्या है ?" */
    "dharm-kya-hai": "धर्म क्या है भगवान् क्या है.html",
    "bhagavan-kya-hai": "धर्म क्या है भगवान् क्या है.html",
    "धर्म-क्या-है": "धर्म क्या है भगवान् क्या है.html",
    "भगवान्-क्या-है": "धर्म क्या है भगवान् क्या है.html",
    /* the two books merged into "मूर्तिपूजा-नाम-जपकी महिमा" */
    "murti-puja": "मूर्तिपूजा-नाम-जपकी महिमा.html",
    "nam-jap-ki-mahima": "मूर्तिपूजा-नाम-जपकी महिमा.html",
    "मूर्ति-पूजा": "मूर्तिपूजा-नाम-जपकी महिमा.html",
    "नाम-जप-की-महिमा": "मूर्तिपूजा-नाम-जपकी महिमा.html",
    /* आत्मोद्धारके साधन was renamed "आत्मोद्धारके साधन भाग - १": its old addresses still work */
    "atmoddharake-sadhan": "आत्मोद्धारके साधन भाग - १.html",
    "आत्मोद्धारके-साधन": "आत्मोद्धारके साधन भाग - १.html"
  };
  /* Hand-written Roman addresses (file name -> slug) for titles whose automatic form reads badly -- mostly long Sanskrit
     compounds that come out as one word. A book not listed here gets romanSlug(title). */
  var SLUG_ROMAN = {
    "श्रीहनुमानचालीसा.html": "shri-hanuman-chalisa",   // श्रीहनुमानचालीसा
    "श्रीहनुमानचालीसा (लाल रंग में).html": "shri-hanuman-chalisa-lal-rang-men",   // श्रीहनुमानचालीसा (लाल रंग में)
    "श्रीरामचरितमानस.html": "shri-ramcharitmanas",   // श्रीरामचरितमानस
    "श्रीरामचरितमानस (मूल).html": "shri-ramcharitmanas-mul",
    "काशी-दर्शन.html": "kashi-darshan",
    "श्रीशिवमहापुराण.html": "shiv-mahapuran",
    "श्रीवाग्देवीस्तवः.html": "shri-vagdevi-stavah",
    "श्रीविष्णुस्तोत्ररत्नाकर.html": "shri-vishnu-stotra-ratnakar",
    "महाभागवत (देवीपुराण).html": "mahabhagavat-devipurana",
    "छान्दोग्योपनिषद् (शांकरभाष्य).html": "chandogyopanishad-shankara-bhashya",
    "श्रीकृष्णलीलाका चिन्तन.html": "shri-krishna-leela-chintan",
    "सुन्दरकाण्ड (मूल).html": "sundarkand-mul",
    "पंचांग-पूजन-पद्धति.html": "panchang-pujan-paddhati",
    "श्रीमद‍्भागवतमहापुराण.html": "shrimad-bhagavat-mahapuran",   // श्रीमद‍्भागवतमहापुराण
    "श्रीमद्देवीभागवतमहापुराण.html": "shrimad-devi-bhagavat-mahapuran",   // श्रीमद्देवीभागवतमहापुराण
    "संक्षिप्त श्रीमद्देवीभागवत.html": "sankshipt-shrimad-devi-bhagavat",   // संक्षिप्त श्रीमद्देवीभागवत
    "श्रीलिङ्ग-महापुराण (केवल हिन्दी).html": "shri-ling-mahapuran",   // श्रीलिङ्ग महापुराण
    "मत्स्यमहापुराण.html": "matsya-mahapuran",   // मत्स्यमहापुराण
    "श्रीनरसिंहपुराण.html": "shri-narasimha-puran",   // श्रीनरसिंहपुराण
    "आदित्यहृदयस्तोत्रम्.html": "aditya-hridaya-stotram",   // आदित्यहृदयस्तोत्रम्
    "रामरक्षास्तोत्रम्.html": "ram-raksha-stotram",   // रामरक्षास्तोत्रम्
    "श्रीमद्वाल्मीकीय रामायण.html": "shrimad-valmikiya-ramayan",   // श्रीमद्वाल्मीकीय रामायण
    "श्रीकृष्ण.html": "shri-krishna",   // श्रीकृष्ण
  };
  /* Same for people (name -> slug), e.g. a loan word the transliteration can't know. */
  var PERSON_SLUG_ROMAN = {
    "श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज": "swami-ramsukhdas-ji-maharaj",
    "श्रद्धेय श्रीजयदयालजी गोयन्दका": "jaydayal-goyandka",
    "श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार": "hanuman-prasad-poddar",
    "श्रीहरिकृष्णदास गोयन्दका": "harikrishndas-goyandka",
    "श्रीगोस्वामी तुलसीदासजी": "goswami-tulsidas-ji",
    "गीताप्रेस": "gita-press",
    "महर्षि वेदव्यास": "maharshi-ved-vyas",
    "गीता प्रकाशन, गोरखपुर": "gita-prakashan-gorakhpur",
    "श्रीसूरदासजी": "surdas-ji",
    "डॉ० रामचरण महेन्द्र": "ramcharan-mahendra",
    "पं० श्रीशान्तनुविहारीजी द्विवेदी": "shantanu-bihari-ji-dwivedi",
    "श्रीमुनिलाल गुप्त": "munilal-gupta",
    "जगद्गुरु आदि शंकराचार्य": "jagadguru-adi-shankaracharya",
    "पं० श्रीरामकृष्णजी शास्त्री": "ramkrishna-ji-shastri",
    "स्वाध्याय": "swadhyay",
    "रामकृष्ण मठ": "ramakrishna-math",
    "कौटिल्य विष्णुगुप्त (चाणक्य)": "kautilya-vishnugupta-chanakya",
    "तिरुमल तिरुपति देवस्थानम्, तिरुपति": "tirumala-tirupati-devasthanam-tirupati",
    "तिरुमल तिरुपति देवस्थानम्": "tirumala-tirupati-devasthanam",
    "स्वामी विवेकानन्द": "swami-vivekananda",
    "सुदर्शनसिंह ‘चक्र’": "sudarshan-singh-chakra",
  };
  var HIDDEN_BOOKS = {
    "नारद भक्ति सूत्र.html": true,                                     // merged into "नारद भक्ति सूत्र एवं शाण्डिल्य भक्ति सूत्र"
    "शाण्डिल्य-भक्ति-सूत्र.html": true,                                // (same)
    "प्रेम का सच्चा स्वरूप.html": true,                                // merged into "प्रेमका सच्चा स्वरूप और शोकनाशके उपाय"
    "शोक नाश के उपाय.html": true,                                      // (same)
    "भगवान् का हेतु रहित सौहार्द.html": true,                         // merged into "भगवान‍्का हेतु रहित सौहार्द एवं महात्मा किसे कहते हैं ?"
    "महात्मा किसे कहते हैं.html": true,                                 // (same)
    "परलोक और पुनर्जन्म.html": true,                                   // merged into "परलोक और पुनर्जन्म एवं वैराग्य"
    "वैराग्य.html": true,                                              // (same)
    "संक्षिप्त श्रीमद्देवीभागवत.html": true,                              // switched off (hidden from the library)
    "श्रीमद्भगवद्गीता_तत्त्वविवेचनी हिन्दी_टीकासहित.html": true,  // replaced by the पदच्छेद-अन्वयसहित
    "श्रीमद्भगवद्गीता - माहात्म्यसहित.html": true,                   // same text as the large-print edition, which now carries this title edition
    "ईश्वर दयालु और न्यायकारी है.html": true,                         // merged into "ईश्वर दयालु और न्यायकारी है और अवतार का सिद्धान्त"
    "अवतार का सिद्धान्त.html": true,                                  // (same)
    "आचार्य के सदुपेदश.html": true,                                   // switched off (hidden from the library)
    "श्रीकृष्ण विज्ञान.html": true,     
    "ज्ञान मणि माला.html": true,                                       // merged into "ज्ञान-मणिमाला तथा सत्संग माला"
    "सत्संग माला.html": true,                                          // (same)
    "गीता पढ़ने के लाभ.html": true,                                     // merged into "गीता पढ़ने के लाभ ( त्याग से भगवत्प्राप्ति गजलगीता सहित)"
    "त्याग से भगवत्प्राप्ति.html": true,                                 // (same)                                // switched off (not a Gita Press book; hidden from the site)
    "धर्म क्या है.html": true,                                         // merged into "धर्म क्या है? भगवान् क्या है ?"
    "भगवान् क्या है.html": true,                                        // (same)
    "मूर्ति पूजा.html": true,                                           // merged into "मूर्तिपूजा-नाम-जपकी महिमा"
    "नाम जप की महिमा.html": true                                        // (same)
  };

  /* "Normal, Footnotes*" (the catalogue's arth_hide) -> paragraph selectors for the reader's "hide meaning" mode:
     "Name" = paragraphs with exactly that class, "Name*" = any class containing Name, "Name!Other" = class Name unless the
     paragraph also has class Other (for a book whose Sanskrit prose shares the meaning class). */
  function arthSelectors(spec) {
    return String(spec || "").split(",").map(function (t) { return t.trim(); })
      .filter(function (t) { return /^[A-Za-z0-9_-]+(?:\*|![A-Za-z0-9_-]+)?$/.test(t); })
      .map(function (t) {
        var not = t.split("!");
        if (not.length === 2) return 'p[class~="' + not[0] + '"]:not([class~="' + not[1] + '"])';
        return t.slice(-1) === "*" ? 'p[class*="' + t.slice(0, -1) + '"]' : 'p[class~="' + t + '"]';
      });
  }

  var seenBookSlugs = {}, seenLegacySlugs = {};
  /* One catalogue entry. `ov` carries what the admin panel changed (title, cover, description, Gita Press flag); the people
     fields are merged into `b` by the caller. */
  var BOOKS_RAW_COUNT = (window.SWADHYAY_BOOKS_RAW || []).length;
  function makeBook(b, i, ov) {
    ov = ov || {};
    var arthSel = String(b.swith_arth || "").toLowerCase() === "yes" ? arthSelectors(b.arth_hide) : [];
    var cat = CATEGORY_BY_KEY[b.category] || { key: b.category, hi: b.category, en: b.category, icon: "📖" };
    var title = ov.title || TITLE_OVERRIDES[b.file] || titleFromFile(b.file);
    var authors = splitPeople(b.author), tikakars = splitPeople(b.tikakar), translators = splitPeople(b.translator);
    var publisher = (b.publisher || "").trim();
    /* `author` is the single display line used on cards/search/blurb: whoever is credited
       first, falling back to the publisher when the book names nobody. */
    var author = authors.join(", ") || tikakars.join(", ") || translators.join(", ") || publisher ||
      (NON_GITA_PRESS_BOOKS[b.file] || ov.isGitaPress === false ? "" : "गीता प्रेस, गोरखपुर");   // never credit Gita Press with another's book
    var everyone = authors.concat(tikakars, translators, publisher ? [publisher] : []).join(" ");
    /* The address is the Roman form of the title (SLUG_ROMAN / SLUG_OVERRIDES win). The earlier Devanagari address,
       built from the file name, is kept as legacySlug so links shared before the change still lead here. */
    var baseSlug = SLUG_ROMAN[b.file] || romanSlug(SLUG_OVERRIDES[b.file] || title);
    var slug = baseSlug, dupeN = 2;
    while (seenBookSlugs[slug]) { slug = baseSlug + "-" + dupeN; dupeN++; }
    seenBookSlugs[slug] = true;
    var legacyBase = slugify(SLUG_OVERRIDES[b.file] || b.file.replace(/\.html$/i, ""));
    var legacySlug = legacyBase; dupeN = 2;
    while (seenLegacySlugs[legacySlug]) { legacySlug = legacyBase + "-" + dupeN; dupeN++; }
    seenLegacySlugs[legacySlug] = true;
    return {
      id: i,
      slug: slug,
      legacySlug: legacySlug,
      file: b.file,
      href: bookHref(b.file),
      title: title,
      titleRoman: normalizeRoman(devanagariToRoman(title)),
      author: author,
      authors: authors,
      tikakars: tikakars,
      translators: translators,
      publisher: publisher,
      people: everyone,
      authorRoman: normalizeRoman(devanagariToRoman(everyone)),
      category: b.category,
      categoryMeta: cat,
      /* Multi-category/tags/author-link support: these start as a one-item fallback built
         from the legacy single `category` field above, and get overwritten with the real
         (possibly multi-valued) data once applyBookMetaOverrides() resolves the server's
         /api/book-meta response at boot. Kept as arrays from the start (rather than being
         undefined until the fetch resolves) so every render path can safely assume they
         exist, including a render that happens before/without that fetch succeeding (e.g.
         the server isn't running) -- the app degrades to exactly today's single-category
         behavior in that case. */
      categoryKeys: [b.category],
      categoryMetas: [cat],
      tags: [],
      sizeKB: b.sizeKB || 10,
      minutes: estMinutes(b.sizeKB || 10),
      paletteIdx: hashCode(title) % PALETTE.length,
      initial: title.trim().charAt(0) || "ॐ",
      coverImage: ov.cover || COVER_OVERRIDES[b.file] || null,
      description: ov.description || "",
      featured: false,
      contentHref: null,         // set when the admin panel edited the text: the reader then loads it from the API
      isGitaPress: ov.isGitaPress !== undefined ? !!ov.isGitaPress : !NON_GITA_PRESS_BOOKS[b.file],
      stview: !!b.stview,   // a text shown in the stotra viewer (verse, word list, commentary) that is NOT a stotra (an Upanishad): opens at /stotra/<slug>, is not listed on /stotras
      stotra: ov.stotra || b.stotra || "",   // the stotra category key when this book is a stotra page (swadhyay-stotra.js): listed on /stotras, opens in the stotra viewer
      swithArth: arthSel.length > 0,    // reader gets a button to hide the meaning/commentary (only shloks stay)
      arthHideSel: arthSel
    };
  }
  var BOOKS = (window.SWADHYAY_BOOKS_RAW || []).map(function (b, i) { return makeBook(b, i); })
    .filter(function (b) { return !HIDDEN_BOOKS[b.file]; });   // ids were fixed by the map above, so hiding a book never renumbers the rest
  var BOOKS_BY_ID = {};
  var BOOKS_BY_FILE = {};
  var BOOKS_BY_SLUG = {};
  var BOOKS_BY_LEGACY_SLUG = {};   // earlier Devanagari addresses (/book/<devanagari file name>)
  BOOKS.forEach(function (b) { BOOKS_BY_ID[b.id] = b; BOOKS_BY_FILE[b.file] = b; BOOKS_BY_SLUG[b.slug] = b; BOOKS_BY_LEGACY_SLUG[b.legacySlug] = b; });

  function findByFile(file) {
    return BOOKS_BY_FILE[file] || null;
  }

  /* ---------------- people: built straight from the four book fields ----------------
     Everyone named as author / tikakar / translator / publisher, with the books they
     appear in under each role. The authors page and author pages render from this, so
     there is no server round trip. */
  var PERSON_ROLES = [
    { key: "authors", label: "लेखक", en: "Author" },
    { key: "tikakars", label: "टीकाकार", en: "Commentator" },
    { key: "translators", label: "अनुवादक", en: "Translator" },
    { key: "publishers", label: "प्रकाशक", en: "Publisher" }
  ];
  function roleLabel(role, plural) {
    return tx(role.label, plural ? role.en + "s" : role.en);
  }
  function booksWord(n) { return getTaxLang() === "en" ? (n === 1 ? "book" : "books") : "ग्रंथ"; }
  var PEOPLE = [];
  var PEOPLE_BY_NAME = {};
  var PEOPLE_BY_SLUG = {};
  var PEOPLE_BY_LEGACY_SLUG = {};   // the earlier Devanagari addresses (/author/<devanagari name>)
  /* (Re)builds PEOPLE from BOOKS, in place -- run again after the admin panel's overrides changed who wrote what. */
  function buildPeople() {
    PEOPLE.length = 0;
    [PEOPLE_BY_NAME, PEOPLE_BY_SLUG, PEOPLE_BY_LEGACY_SLUG].forEach(function (m) { Object.keys(m).forEach(function (k) { delete m[k]; }); });
    function person(name) {
      if (PEOPLE_BY_NAME[name]) return PEOPLE_BY_NAME[name];
      var base = PERSON_SLUG_ROMAN[name] || personSlug(name), slug = base, n = 2;
      while (PEOPLE_BY_SLUG[slug]) { slug = base + "-" + n; n++; }
      var legacyBase = slugify(name), legacySlug = legacyBase; n = 2;
      while (PEOPLE_BY_LEGACY_SLUG[legacySlug]) { legacySlug = legacyBase + "-" + n; n++; }
      var p = { name: name, slug: slug, legacySlug: legacySlug, roles: { authors: [], tikakars: [], translators: [], publishers: [] } };
      PEOPLE_BY_NAME[name] = p; PEOPLE_BY_SLUG[slug] = p; PEOPLE_BY_LEGACY_SLUG[legacySlug] = p; PEOPLE.push(p);
      return p;
    }
    BOOKS.forEach(function (book) {
      book.authors.forEach(function (n) { person(n).roles.authors.push(book); });
      book.tikakars.forEach(function (n) { person(n).roles.tikakars.push(book); });
      book.translators.forEach(function (n) { person(n).roles.translators.push(book); });
      if (book.publisher) person(book.publisher).roles.publishers.push(book);
    });
  }
  buildPeople();
  function personPath(name) {
    var p = PEOPLE_BY_NAME[name];
    return "/author/" + encodeURIComponent(p ? p.slug : personSlug(name));
  }
  function personLink(name) {
    return '<a href="' + personPath(name) + '">' + esc(name) + '</a>';
  }

  /* Resolves a /book/:x or /read/:x URL segment to a book: tries the SEO slug first,
     then falls back to a bare numeric id so old #/book/12-style links (bookmarked or
     shared before this app switched to slugs) keep working. */
  function resolveBookParam(x) {
    if (x === undefined || x === null) return null;
    var decoded;
    try { decoded = decodeURIComponent(x); } catch (e) { decoded = x; }
    return BOOKS_BY_SLUG[decoded] || BOOKS_BY_LEGACY_SLUG[decoded] || (SLUG_ALIASES[decoded] && BOOKS_BY_FILE[SLUG_ALIASES[decoded]]) || BOOKS_BY_ID[parseInt(x, 10)] || null;
  }
  function bookPath(book) { return "/book/" + encodeURIComponent(book.slug); }
  function readPath(book, chapterIdx) {
    if (book.stotra || book.stview) return "/stotra/" + encodeURIComponent(book.slug);   // a stotra is one continuous page: "start reading" opens the stotra viewer
    return "/read/" + encodeURIComponent(book.slug) + (chapterIdx !== undefined && chapterIdx !== null ? "/" + chapterIdx : "");
  }

  /* ---------------- the admin panel's layer ----------------
     Everything the admin panel changes is kept in the database and arrives with /api/book-meta. It is laid over the static
     catalogue in place, at boot (and, with the same function, by server/lib/seo.js for the crawlable pages):
       categories  renamed / hidden / reordered / added shelves
       created     books made in the panel (no entry in swadhyay-data.js); ids continue after the catalogue's
       overrides   title, people, cover, description, publisher flag -- the web address (slug) never changes with a title
       content     books whose text was edited in the panel are read from the API instead of the static file
       meta        categories and tags per book
       disabled    books switched off: removed from every list and address
       site        announcement banner and the course (LMS) switch */
  var RAW_BY_FILE = {};
  (window.SWADHYAY_BOOKS_RAW || []).forEach(function (r) { RAW_BY_FILE[r.file] = r; });
  var SITE_STATE = { announcement: null, lms: { enabled: true, notice: "" }, css: null };

  function indexBook(b) { BOOKS_BY_ID[b.id] = b; BOOKS_BY_FILE[b.file] = b; BOOKS_BY_SLUG[b.slug] = b; BOOKS_BY_LEGACY_SLUG[b.legacySlug] = b; }
  function dropBook(b) {
    delete BOOKS_BY_ID[b.id]; delete BOOKS_BY_FILE[b.file]; delete BOOKS_BY_SLUG[b.slug]; delete BOOKS_BY_LEGACY_SLUG[b.legacySlug];
    var at = BOOKS.indexOf(b);
    if (at !== -1) BOOKS.splice(at, 1);
  }
  function withPeople(raw, ov) {
    var out = {};
    Object.keys(raw).forEach(function (k) { out[k] = raw[k]; });
    ["author", "tikakar", "translator", "publisher"].forEach(function (k) { if (ov[k] !== undefined) out[k] = ov[k]; });
    return out;
  }

  function mergeCategories(list) {
    var order = [];
    list.forEach(function (c) {
      var cur = CATEGORY_BY_KEY[c.key];
      if (cur) {
        if (c.edited) { cur.hi = c.hi; cur.en = c.en; cur.icon = c.icon; }   // untouched built-in shelves keep the labels written in this file
      } else {
        cur = { key: c.key, hi: c.hi, en: c.en, icon: c.icon || "📖" };
        CATEGORY_META.push(cur);
        CATEGORY_BY_KEY[c.key] = cur;
      }
      cur.hidden = !!c.hidden;
      order.push(c.key);
    });
    var rank = {};
    order.forEach(function (k, i) { rank[k] = i + 1; });
    var sorted = CATEGORY_META.map(function (c, i) { return { c: c, r: c.key === "all" ? 0 : (rank[c.key] || 1000 + i) }; })
      .sort(function (a, b) { return a.r - b.r; });
    sorted.forEach(function (x, i) { CATEGORY_META[i] = x.c; });
  }

  function applyCatalogueState(data) {
    data = data || {};
    var overrides = data.overrides || {};
    if (data.categories && data.categories.length) mergeCategories(data.categories);

    var madeNow = {};
    (data.created || []).forEach(function (c, n) {
      if (BOOKS_BY_FILE[c.file]) return;
      var ov = overrides[c.file] || {};
      var raw = withPeople(Object.assign({ file: c.file, category: "", author: "", tikakar: "", translator: "", publisher: "" }, c.raw || {}), ov);
      RAW_BY_FILE[c.file] = raw;
      var book = makeBook(raw, BOOKS_RAW_COUNT + n, ov);
      BOOKS.push(book);
      indexBook(book);
      madeNow[c.file] = true;
    });

    Object.keys(overrides).forEach(function (file) {
      var book = BOOKS_BY_FILE[file];
      if (!book || madeNow[file] || !RAW_BY_FILE[file]) return;
      var ov = overrides[file];
      var fresh = makeBook(withPeople(RAW_BY_FILE[file], ov), book.id, ov);
      fresh.slug = book.slug; fresh.legacySlug = book.legacySlug;   // addresses already shared must keep working
      Object.keys(fresh).forEach(function (k) { book[k] = fresh[k]; });
    });

    Object.keys(data.content || {}).forEach(function (file) {
      var book = BOOKS_BY_FILE[file];
      if (book) book.contentHref = "/api/book-content?file=" + encodeURIComponent(file) + "&v=" + data.content[file];
    });
    (data.featured || []).forEach(function (file) { if (BOOKS_BY_FILE[file]) BOOKS_BY_FILE[file].featured = true; });

    var metaMap = data.meta || {};
    Object.keys(metaMap).forEach(function (file) {
      var book = BOOKS_BY_FILE[file];
      if (!book) return;
      var m = metaMap[file];
      if (m.categories && m.categories.length) {
        book.categoryKeys = m.categories.map(function (c) { return c.key; });
        /* Labels come from CATEGORY_META (it carries the Hindi and proper English names);
           the server's rows are only a fallback for categories the app doesn't know yet. */
        book.categoryMetas = m.categories.map(function (c) { return CATEGORY_BY_KEY[c.key] || c; });
        book.category = book.categoryKeys[0];
        book.categoryMeta = book.categoryMetas[0];
      }
      book.tags = (m.tags || []).map(function (t) { return t.label; });
    });

    (data.disabled || []).forEach(function (file) { if (BOOKS_BY_FILE[file]) dropBook(BOOKS_BY_FILE[file]); });
    buildPeople();
    if (data.audio && window.SwadhyayAudio && window.SwadhyayAudio.applyState) window.SwadhyayAudio.applyState(data.audio);
    if (window.SwadhyayStotra && window.SwadhyayStotra.applyCategories) window.SwadhyayStotra.applyCategories(data.stotraCats);
    if (data.site) SITE_STATE = { announcement: data.site.announcement || null, lms: data.site.lms || { enabled: true, notice: "" } };
    SITE_STATE.css = data.css || null;
  }

  /* The admin's custom stylesheet for the app (admin panel -> CSS editor), laid after swadhyay.css. The admin's live preview
     replaces the text of this same element. */
  function renderCustomCss() {
    var el = document.getElementById("kalyan-custom-css");
    var css = SITE_STATE.css && SITE_STATE.css.site || "";
    if (!css) { if (el) el.parentNode.removeChild(el); return; }
    if (!el) { el = document.createElement("style"); el.id = "kalyan-custom-css"; document.head.appendChild(el); }
    el.textContent = css;
  }

  /* The announcement banner sits above the page and can be closed for the rest of the visit. */
  function renderSiteNotice() {
    var old = document.getElementById("siteNotice");
    var a = SITE_STATE.announcement;
    var key = a ? "swadhyay_notice_" + hashCode(a.text) : "";
    var closed = false;
    try { closed = !!(key && sessionStorage.getItem(key)); } catch (e) {}
    if (!a || closed) { if (old) old.parentNode.removeChild(old); return; }
    var el = old || document.createElement("div");
    el.id = "siteNotice";
    el.className = "site-notice tone-" + (a.tone || "info");
    el.setAttribute("role", "status");
    el.innerHTML = '<span class="site-notice-text">' + esc(a.text) + '</span>' +
      (a.link ? ' <a class="site-notice-link" href="' + esc(a.link) + '">' + esc(a.linkText || "Learn more") + '</a>' : "") +
      '<button type="button" class="site-notice-x" aria-label="Close">×</button>';
    el.querySelector(".site-notice-x").onclick = function () {
      try { sessionStorage.setItem(key, "1"); } catch (e) {}
      if (el.parentNode) el.parentNode.removeChild(el);
    };
    if (!old) {
      var root = document.getElementById("viewRoot");
      if (root && root.parentNode) root.parentNode.insertBefore(el, root);
    }
  }

  /* ---------------- affiliate links ----------------
     No per-book product mapping exists yet, so these build a search-results link on each
     store from the book title. Replace AMAZON_AFFILIATE_TAG with a real Amazon Associates
     tracking id, and swap in exact product URLs per book once that mapping exists. */
  var AMAZON_AFFILIATE_TAG = "swadhyay0d-21";
  function amazonBuyUrl(book) {
    var q = encodeURIComponent(book.title + " Gita Press Gorakhpur");
    return "https://www.amazon.in/s?k=" + q + "&tag=" + encodeURIComponent(AMAZON_AFFILIATE_TAG);
  }
  function gitaPressBuyUrl(book) {
    return "https://www.gitapress.org/result?search=" + encodeURIComponent(book.title) + "&category=";
  }

  /* ---------------- localStorage state ---------------- */
  var LS = {
    fav: "swadhyay_favorites_v1",
    reads: "swadhyay_myreads_v1",
    theme: "swadhyay_theme_v1",
    seeded: "swadhyay_seeded_v1",
    comments: "swadhyay_comments_v1",
    currentUser: "swadhyay_current_user_v1",
    readerTheme: "swadhyay_reader_theme_v1",
    readerFont: "swadhyay_reader_font_v1",
    readerLineHeight: "swadhyay_reader_line_height_v1",
    readerArth: "swadhyay_reader_arth_v1",
    bookmarks: "swadhyay_bookmarks_v1",
    highlights: "swadhyay_highlights_v1",
    readerLayout: "swadhyay_reader_layout_v1",
    readerMode: "swadhyay_reader_mode_v1",
    panchangCity: "swadhyay_panchang_city_v1",
    feedback: "swadhyay_feedback_v1",
    taxLang: "swadhyay_taxonomy_lang_v1"
  };

  /* Taxonomy language: category names, library filters and author-role labels can be shown
     in Hindi (default) or English. Book titles, author names and content stay as they are. */
  function getTaxLang() {
    // English unless the visitor has explicitly chosen Hindi.
    try { return localStorage.getItem(LS.taxLang) === "hi" ? "hi" : "en"; } catch (e) { return "en"; }
  }
  function setTaxLang(lang) {
    lang = lang === "hi" ? "hi" : "en";
    try { localStorage.setItem(LS.taxLang, lang); } catch (e) {}
    document.documentElement.setAttribute("lang-mode", lang);
    document.querySelectorAll("#sideLangSwitch [data-l]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-l") === lang);
    });
    applyShellLanguage();
  }

  /* The side menu, bottom bar and top-bar buttons are static markup in index.html (Hindi),
     so they are relabelled here whenever the language changes. */
  var SHELL_LABELS = {
    home: ["होम", "Home"], granth: ["ज्ञान भंडार", "KnowHub"], library: ["ग्रंथालय", "Granthalay"], favorites: ["पसंदीदा", "Favorites"],
    myreads: ["अध्ययन", "My Reading"], authors: ["लेखक", "Lekhak"], chat: ["प्रश्नोत्तर", "Q & A"],
    panchang: ["पंचांग", "Panchang"], admin: ["एडमिन पैनल", "Admin Panel"], settings: ["सेटिंग्स", "Settings"],
    help: ["सहायता", "Help"], feedback: ["विषय सुधार", "Feedback"],
    gita: ["गीता LMS", "Gita LMS"], audio: ["ऑडियो", "Audio"], audiobooks: ["ऑडियो पुस्तकें", "Audio Books"], stotraaudio: ["स्तोत्र ऑडियो", "Stotra Audio"], sankalp: ["पाठ-संकल्प", "Path Sankalp"], vrat: ["व्रत एवं पर्व", "Vrats & Festivals"], temples: ["मन्दिर", "Temples"],
    prashnavali: ["प्रश्नावली", "Prashnavali"], shalaka: ["राम शलाका", "Ram Shalaka"], hanuman: ["हनुमान प्रश्नावली", "Hanuman Prashnavali"], vangmay: ["वाङ्मय", "Vangmay"], stotras: ["स्तोत्र", "Stotras"]
  };
  var SHELL_TITLES = [
    ["#appDrawerBtn", "मेनू", "Menu"], [".global-search-btn", "खोजें", "Search"], [".theme-switch", "डार्क मोड", "Dark mode"],
    [".logo-link", "होम", "Home"], ["#notifyBtn", "सूचनाएँ", "Notifications"], ["#profileBtn", "प्रोफ़ाइल", "Profile"]
  ];
  function applyShellLanguage() {
    document.querySelectorAll("[data-nav], [data-label-key]").forEach(function (el) {
      var pair = SHELL_LABELS[el.getAttribute("data-nav") || el.getAttribute("data-label-key")];
      var label = el.querySelector("span:not(.ic)");
      if (pair && label) label.textContent = tx(pair[0], pair[1]);
    });
    SHELL_TITLES.forEach(function (t) {
      document.querySelectorAll(t[0]).forEach(function (el) {
        var text = tx(t[1], t[2]);
        el.setAttribute("title", text);
        if (el.hasAttribute("aria-label")) el.setAttribute("aria-label", text);
      });
    });
  }
  function tx(hi, en) { return getTaxLang() === "en" && en ? en : hi; }
  /* the book page's favourite button: its two states in either language */
  function favBtnText(on) { return on ? "♥ " + tx("पसंदीदा में शामिल", "In favourites") : "♡ " + tx("पसंदीदा में जोड़ें", "Add to favourites"); }

  function readJSON(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function getFavorites() { return readJSON(LS.fav, []); }
  function setFavorites(arr) { writeJSON(LS.fav, arr); }
  function isFavorite(id) { return getFavorites().indexOf(id) !== -1; }
  function toggleFavorite(id) {
    var arr = getFavorites();
    var idx = arr.indexOf(id);
    if (idx === -1) arr.unshift(id); else arr.splice(idx, 1);
    setFavorites(arr);
    return arr.indexOf(id) !== -1;
  }

  /* ---------------- server API helpers ----------------
     Thin fetch() wrappers for the Node API in server/server.js (auth, admin, comments,
     progress sync). All same-origin, JSON in/out. A non-2xx response rejects with the
     server's {error} message when present. Every call site that matters for the static
     (no-server) experience wraps these in try/catch so the app keeps working -- just
     without login/sync/admin -- if the API isn't reachable (e.g. opened via the plain
     static file server instead of server/server.js). */
  function apiCall(method, path, body) {
    var opts = { method: method, credentials: "same-origin", headers: {} };
    if (body !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
    return fetch(path, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
        return data;
      });
    });
  }
  function apiGet(path) { return apiCall("GET", path); }
  function apiPost(path, body) { return apiCall("POST", path, body || {}); }
  function apiPatch(path, body) { return apiCall("PATCH", path, body || {}); }
  function apiDelete(path) { return apiCall("DELETE", path); }

  function getReads() { return readJSON(LS.reads, {}); }
  function setReads(obj) { writeJSON(LS.reads, obj); }

  function pushProgress(book, entry) {
    if (!book || !isLoggedIn()) return;
    apiPost("/api/progress", {
      file: book.file,
      progress: entry.progress || 0,
      lastOpenedAt: entry.lastOpenedAt,
      firstOpenedAt: entry.firstOpenedAt
    }).catch(function () {});
  }

  function recordOpen(id) {
    var reads = getReads();
    var entry = reads[id] || { progress: 0 };
    entry.lastOpenedAt = Date.now();
    if (!entry.firstOpenedAt) entry.firstOpenedAt = entry.lastOpenedAt;
    reads[id] = entry;
    setReads(reads);
    pushProgress(BOOKS_BY_ID[id], entry);
  }
  function setProgress(id, pct) {
    var reads = getReads();
    var entry = reads[id] || {};
    entry.progress = pct;
    entry.lastOpenedAt = Date.now();
    if (!entry.firstOpenedAt) entry.firstOpenedAt = entry.lastOpenedAt;
    reads[id] = entry;
    setReads(reads);
    pushProgress(BOOKS_BY_ID[id], entry);
  }
  function clearHistory() { setReads({}); }

  /** Pull this user's server-side progress and merge it into local reads (newer
   *  lastOpenedAt wins per book), keyed by the book's stable `file` on the wire and
   *  the local numeric `id` in localStorage -- see the admin-panel plan for why `file`
   *  is the sync key (array-index ids aren't stable across a changing book list). */
  function syncProgressFromServer() {
    if (!isLoggedIn()) return Promise.resolve();
    return apiGet("/api/progress").then(function (data) {
      var remote = data.progress || {};
      var reads = getReads();
      var changed = false;
      Object.keys(remote).forEach(function (file) {
        var book = BOOKS_BY_FILE[file];
        if (!book) return;
        var r = remote[file];
        var local = reads[book.id];
        if (!local || (r.lastOpenedAt || 0) > (local.lastOpenedAt || 0)) {
          reads[book.id] = {
            progress: r.progress,
            lastOpenedAt: r.lastOpenedAt,
            firstOpenedAt: (local && local.firstOpenedAt) ? Math.min(local.firstOpenedAt, r.firstOpenedAt || r.lastOpenedAt) : (r.firstOpenedAt || r.lastOpenedAt),
            lastChapter: local ? local.lastChapter : undefined,
            totalChapters: local ? local.totalChapters : undefined,
            scrollPct: local ? local.scrollPct : undefined
          };
          changed = true;
        }
      });
      if (changed) setReads(reads);
    }).catch(function () {});
  }

  /* ---------------- auth ----------------
     Real session-cookie auth against server/server.js's /api/auth/* routes. The current
     user is cached in this module-level var (not localStorage -- the HttpOnly cookie is
     the actual source of truth); refreshCurrentUser() populates it at boot and after
     login/signup/logout. */
  var CURRENT_USER = null;
  var GOOGLE_CLIENT_ID = null; // fetched from /api/auth/config at boot; null until a real ID is configured server-side
  function getCurrentUser() { return CURRENT_USER; }
  function isLoggedIn() { return !!CURRENT_USER; }
  function isAdmin() { return !!(CURRENT_USER && CURRENT_USER.role === "admin"); }
  function refreshCurrentUser() {
    return apiGet("/api/auth/me").then(function (data) {
      CURRENT_USER = data.user || null;
      return CURRENT_USER;
    }).catch(function () { CURRENT_USER = null; return null; });
  }

  /* No real subscription/billing system yet (to be built separately). isSubscribed() always
     returns false until a real subscription flow marks the current user's record, so
     "Listen to this book" stays visible to everyone but opens a subscribe prompt on click. */
  function isSubscribed() { var u = getCurrentUser(); return !!(u && u.subscribed); }

  /* ---------------- comments (server-backed, per book `file`) ---------------- */
  function getComments(bookFile) {
    return apiGet("/api/books/" + encodeURIComponent(bookFile) + "/comments").then(function (data) {
      return data.comments || [];
    }).catch(function () { return []; });
  }
  function addComment(bookFile, text) {
    return apiPost("/api/books/" + encodeURIComponent(bookFile) + "/comments", { text: text });
  }

  function timeAgo(ts) {
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return "अभी";
    var m = Math.round(s / 60); if (m < 60) return m + " मिनट पहले";
    var h = Math.round(m / 60); if (h < 24) return h + " घंटे पहले";
    var d = Math.round(h / 24); if (d < 30) return d + " दिन पहले";
    var mo = Math.round(d / 30); if (mo < 12) return mo + " महीने पहले";
    return Math.round(mo / 12) + " वर्ष पहले";
  }

  function getTheme() { return localStorage.getItem(LS.theme) || "light"; }

  // Mobile gets its own hero art (same breakpoint as the .hero-banner mobile layout in
  // swadhyay.css, 860px) rather than just scaling down the desktop banner.
  function heroBannerUrl(t) {
    var mobile = window.innerWidth <= 860;
    return "assets/hero_banner_" + (mobile ? "mobile_" : "") + (t === "dark" ? "dark" : "light") + ".webp";
  }
  function applyHeroBanner() {
    var hero = document.querySelector(".hero-banner");
    if (hero) hero.style.backgroundImage = "url('" + heroBannerUrl(getTheme()) + "')";
  }

  function setTheme(t) {
    localStorage.setItem(LS.theme, t);
    document.documentElement.setAttribute("data-theme", t);
    applyHeroBanner();
    var themeSwitch = document.getElementById("themeSwitch");
    if (themeSwitch) themeSwitch.checked = (t === "dark");
  }

  function seedDemoData() {
    if (localStorage.getItem(LS.seeded)) return;
    localStorage.setItem(LS.seeded, "1");
    var favSeed = [
      "श्रीमद्भगवद्गीता शांकरभाष्य.html", "श्रीरामगीता.html",
      "प्रेम दर्शन (नारद भक्ति सूत्र की व्याख्या).html", "गीता के परम प्रचारक.html",
      "हंसगीता.html", "गीता संग्रह.html"
    ];
    var favIds = favSeed.map(findByFile).filter(Boolean).map(function (b) { return b.id; });
    if (favIds.length) setFavorites(favIds);

    /* Reading history is intentionally NOT seeded: My Reads starts at zero and
       only reflects what the user actually opens. */
  }

  /* "New Additions" on the home page: the books most recently added to the library -- the tail of swadhyay-data.js, where
     tools/book_converter.py appends every new book -- newest first (the same order as /library?sort=latest). */
  var NEW_ADDITIONS_COUNT = 10;

  /* ---------------- home page: पंचांग-आधारित सुझाव / AI / संग्रह data ---------------- */
  var VRAT_BY_TITHI = {
    "एकादशी": { title: "एकादशी व्रत", desc: "आज एकादशी है। भगवान् विष्णुके व्रत और उपासनाका विशेष महत्व है।", keyword: "एकादशी" },
    "चतुर्थी": { title: "संकष्टी चतुर्थी", desc: "आज चतुर्थी है। भगवान् श्रीगणेशके पूजनका विशेष महत्व है।", keyword: "गणेश" },
    "त्रयोदशी": { title: "प्रदोष व्रत", desc: "आज त्रयोदशी है। शिव पूजन और रुद्राभिषेकका विशेष महत्व है।", keyword: "शिव" },
    "पूर्णिमा": { title: "पूर्णिमा व्रत", desc: "आज पूर्णिमा है। सत्यनारायण पूजन और दान-पुण्यका विशेष महत्व है।", keyword: "सत्यनारायण" },
    "अमावस्या": { title: "अमावस्या", desc: "आज अमावस्या है। पितृ-तर्पण और स्नान-दानका विशेष महत्व है।", keyword: "पितर" },
    "अष्टमी": { title: "अष्टमी व्रत", desc: "आज अष्टमी है। देवी भगवतीके पूजनका विशेष महत्व है।", keyword: "देवी" }
  };
  /* ---------- vrat / festival catalogue (from the database, /api/vrats): which vrat falls on a day ----------
     Each vrat carries `rules` -- { maas, tithis, vaar } -- and is observed when ANY rule matches the panchang of the day:
     maas = purnimanta month name ("अधिक" for an adhika month), tithis = "S:10" (शुक्ल दशमी) / "K:4" (कृष्ण चतुर्थी),
     vaar = weekday (0 = रविवार). A rule with only a month covers the whole month. The list is kept in localStorage so
     the home page has it at once on the next visit, and refreshed from the API on every load. */
  var LS_VRATS = "swadhyay_vrats_v1";
  var VRATS = [];
  var VRAT_AUTO = { festival: 1, tithi: 1, weekly: 1 };      // kinds shown by themselves; the others are list / reference entries
  try { var cachedVrats = JSON.parse(localStorage.getItem(LS_VRATS)); if (cachedVrats && Array.isArray(cachedVrats.vrats)) VRATS = cachedVrats.vrats; } catch (e) {}
  function loadVrats() {
    return apiGet("/api/vrats").then(function (data) {
      if (data && Array.isArray(data.vrats) && data.vrats.length) {
        VRATS = data.vrats;
        try { localStorage.setItem(LS_VRATS, JSON.stringify({ vrats: VRATS })); } catch (e) {}
      }
    }).catch(function () {});
  }
  /* month and tithi of a rule against a lunar state { maas, paksha, tithiNum } */
  function vratStateHit(r, q) {
    if (r.maas && r.maas.length && r.maas.indexOf(q.maas) === -1) return false;
    if (r.tithis && r.tithis.length && r.tithis.indexOf((q.paksha === "शुक्ल" ? "S:" : "K:") + q.tithiNum) === -1) return false;
    return true;
  }
  /* the lunar state at the hour an observance goes by: "moonrise" (Sankashti, Karwa Chauth), "pradosh" (a little after
     sunset: Pradosh, Diwali, Holika Dahan) or "night" (about midnight: Mahashivratri, Janmashtami) */
  var VRAT_STATES = {};
  function vratStateAt(kind, date, city) {
    var y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate(), key = kind + "|" + city.key + "|" + y + "-" + m + "-" + d;
    if (VRAT_STATES[key]) return VRAT_STATES[key];
    var h;
    if (kind === "moonrise") h = moonriseLocalHour(y, m, d, city.lat, city.lon, city.tz) || 21;
    else if (kind === "pradosh") { h = sunEventLocalHour(y, m, d, city.lat, city.lon, city.tz, false); h = (h == null ? 18 : h) + 0.75; }
    else if (kind === "sunrise") { h = sunEventLocalHour(y, m, d, city.lat, city.lon, city.tz, true); if (h == null) h = 6; }
    else if (kind === "noon") h = 12;
    else h = 23.9;
    return (VRAT_STATES[key] = lunarStateAt(y, m, d, h, city.tz));
  }
  /* The same for a vrat that goes by the tithi at noon (most of them). It falls on the first day whose noon has the tithi.
     A tithi shorter than a day can slip between two noons -- the Purnima of 25-26 Oct 2026 does -- and must still be
     observed: then it counts on the day it is there in the evening or at night, or, if it is there only in the morning,
     on that day. */
  function vratNoonHitOne(r, p, dedupe) {
    var c = p.city, day = function (n) { return new Date(p.date.getFullYear(), p.date.getMonth(), p.date.getDate() + n); };
    var noon = function (n) { return vratStateHit(r, n === 0 ? p : vratStateAt("noon", day(n), c)); };
    var at = function (kind, n) { return vratStateHit(r, vratStateAt(kind, day(n), c)); };
    if (noon(0)) return dedupe ? !noon(-1) : true;
    if (noon(1)) return false;
    if (at("pradosh", 0) || at("night", 0)) return true;
    return !noon(-1) && !at("pradosh", -1) && !at("night", -1) && at("sunrise", 0);
  }
  /* Such an observance falls on the day whose moonrise / pradosh / midnight has the tithi. A tithi longer than a day touches
     two of them: the first day counts. A short one that begins after one moonrise and ends before the next touches none: then
     the day it begins at night counts -- so every month has its day. */
  function vratAtHitOne(r, p, dedupe) {
    var day = function (n) { return new Date(p.date.getFullYear(), p.date.getMonth(), p.date.getDate() + n); };
    var at = function (kind, n) { return vratStateHit(r, vratStateAt(kind, day(n), p.city)); };
    var kind = r.at;
    if (at(kind, 0)) return dedupe ? !at(kind, -1) : true;
    if (kind === "moonrise") return at("night", 0) && !at(kind, 1);
    // pradosh / midnight: a tithi that slips between two of them counts on the day whose daytime has it
    return !at(kind, -1) && (at("sunrise", 0) || at("noon", 0) || (kind === "pradosh" ? at("night", -1) : at("pradosh", 0)));
  }
  /* A rule is tried tithi by tithi. With one tithi the vrat is a single day: the first day that has it. With several (Navratri,
     पितृपक्ष ...) it lasts as long as any of them is there, so every such day counts. */
  function vratEachTithi(fn) {
    return function (r, p) {
      var t = r.tithis || [];
      for (var i = 0; i < t.length; i++) if (fn({ maas: r.maas, tithis: [t[i]], at: r.at }, p, t.length === 1)) return true;
      return false;
    };
  }
  var vratNoonHit = vratEachTithi(vratNoonHitOne), vratAtHit = vratEachTithi(vratAtHitOne);
  function vratRuleHit(r, p, wd) {
    var hasM = r.maas && r.maas.length, hasT = r.tithis && r.tithis.length;
    if (!hasM && !hasT && r.vaar == null) return false;
    if (r.vaar != null && r.vaar !== wd) return false;
    if (!hasT) return vratStateHit(r, p);                    // a weekday, or a whole month
    return r.at ? vratAtHit(r, p) : vratNoonHit(r, p);
  }
  function vratsFor(p) {
    var wd = p.date.getDay();
    return VRATS.filter(function (v) { return VRAT_AUTO[v.kind] && v.rules.some(function (r) { return vratRuleHit(r, p, wd); }); })
      .sort(function (a, b) { return a.priority - b.priority || a.order - b.order; });
  }
  /* When is a vrat next observed? The panchang of every coming day is worked out once (and kept for the day) and each
     vrat's rules are tried against it. A vrat that runs over several days counts from its first day. */
  var VRAT_DAYS = { key: "", list: [] }, VRAT_NEXT = {};
  function vratDay(i) {
    var city = getPanchangCity(), t = new Date(), key = city.key + dayKeyOf(t);
    if (VRAT_DAYS.key !== key) { VRAT_DAYS = { key: key, list: [] }; VRAT_NEXT = {}; }
    return VRAT_DAYS.list[i] || (VRAT_DAYS.list[i] = getPanchang(new Date(t.getFullYear(), t.getMonth(), t.getDate() + i), city));
  }
  function dayKeyOf(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function vratHitOn(v, i) {
    var p = vratDay(i), wd = p.date.getDay();
    return v.rules.some(function (r) { return vratRuleHit(r, p, wd); });
  }
  /* the first days (up to `count`) on which a vrat starts, within `span` days from today: [{ date, days }] */
  function vratOccurrences(v, count, span) {
    vratDay(0);
    var out = [], prev = false;
    for (var i = 0; i < span && out.length < count; i++) {
      var hit = vratHitOn(v, i);
      if (hit && !prev) out.push({ date: vratDay(i).date, days: i });
      prev = hit;
    }
    return out;
  }
  function vratNext(v) {
    vratDay(0);
    if (!(v.slug in VRAT_NEXT)) VRAT_NEXT[v.slug] = VRAT_AUTO[v.kind] ? (vratOccurrences(v, 1, 420)[0] || null) : null;   // the list looks a year ahead; the vrat's own page, further
    return VRAT_NEXT[v.slug];
  }
  /* an adhika-month vrat is not due within the year: look further (an adhika month comes about every three years) */
  function vratNextFar(v) {
    if (!VRAT_AUTO[v.kind] || !(v.rules || []).some(function (r) { return (r.maas || []).indexOf("अधिक") !== -1; })) return null;
    var key = v.slug + "#far";
    if (!(key in VRAT_NEXT)) VRAT_NEXT[key] = vratOccurrences(v, 1, 1250)[0] || null;
    return VRAT_NEXT[key];
  }
  function vratNextText(o) {
    if (!o) return "";
    var ds = o.date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    return ds + " · " + (o.days === 0 ? tx("आज", "today") : o.days === 1 ? tx("कल", "tomorrow") : tx(o.days + " दिन में", "in " + o.days + " days"));
  }
  function vratWhen(p) { return (p.adhika ? "अधिक मास" : p.maas) + " " + p.paksha + " पक्ष " + p.tithiName + " · " + p.weekdayHi; }
  function vratPath(v) { return "/vrat/" + encodeURIComponent(v.slug); }
  /* a book written about one vrat (vrat slug -> book files): linked at the top of that vrat's page and first among its books */
  var VRAT_OWN_BOOKS = {
    "नृसिंह-जयन्तीव्रत": ["नृसिंह चतुर्दशी.html"],
    "brihaspativar-vrat": ["बृहस्पतिवार व्रतकथा.html"],
    "pradosh-vrat": ["प्रदोष (त्रयोदशी) व्रत कथा.html"]
  };
  function vratOwnBooks(v) { return (VRAT_OWN_BOOKS[v.slug] || []).map(findByFile).filter(Boolean); }
  /* the books shown beside a vrat: its own books, the व्रत परिचय book, then books whose title has one of the vrat's keywords */
  function vratBooks(v) {
    var out = [], seen = {};
    function add(b) { if (b && !seen[b.id] && out.length < 4) { seen[b.id] = 1; out.push(b); } }
    vratOwnBooks(v).forEach(add);
    add(findByFile("व्रत परिचय.html"));
    (v.keywords || []).forEach(function (kw) { BOOKS.forEach(function (b) { if (b.title.indexOf(kw) !== -1) add(b); }); });
    pickN(BOOKS, 4, 13).forEach(add);
    return out;
  }
  function getTodaysSpecial(panchang) {
    var list = vratsFor(panchang);
    if (list.length) return { vrat: list[0], others: list.slice(1, 6), books: vratBooks(list[0]) };
    // the catalogue has not arrived (offline / first visit with the server down): the small built-in table
    var v = VRAT_BY_TITHI[panchang.tithiName];
    if (!v) return null;
    var matches = BOOKS.filter(function (b) { return b.title.indexOf(v.keyword) !== -1; });
    if (matches.length < 4) matches = matches.concat(pickN(BOOKS, 4 - matches.length, 13));
    return { title: v.title, desc: v.desc, books: matches.slice(0, 4) };
  }

  var AI_TOPIC_CHIPS = [
    { label: "सभी ग्रंथ", icon: "📖" },
    { label: "गीता", icon: "📗" },
    { label: "रामायण", icon: "🏛" },
    { label: "उपनिषद्", icon: "📖" },
    { label: "पुराण", icon: "📜" },
    { label: "शिव पुराण", icon: "🔱" }
  ];

  var SPECIAL_COLLECTIONS = [
    { icon: "🪷", hi: "दैनिक स्तोत्र", en: "Daily Stotras", sub: "सुबह-शाम के लिए", subEn: "For morning & evening", q: "स्तोत्र" },
    { icon: "🪔", hi: "व्रत एवं त्योहार", en: "Fasts & Festivals", sub: "विधि और महत्व", subEn: "Rituals & significance", q: "व्रत" },
    { icon: "🌿", hi: "जीवन मार्गदर्शन", en: "Life Guidance", sub: "आचार, विचार, आचरण", subEn: "Conduct, thought, behaviour", q: "जीवन" },
    { icon: "🪶", hi: "संस्कृत सीखें", en: "Learn Sanskrit", sub: "श्लोक, उच्चारण, व्याकरण", subEn: "Shlokas, pronunciation, grammar", q: "व्याकरण" }
  ];

  var POPULAR_AUTHOR_HINTS = ["हनुमानप्रसाद", "शंकराचार्य", "विवेकानन्द", "तुलसीदास"];
  /* The credited person (as an author, else in any role) whose name contains `hint`. */
  function findAuthorLabel(hint) {
    var best = null;
    PEOPLE.forEach(function (p) {
      if (p.name.indexOf(hint) === -1) return;
      if (!best || p.roles.authors.length > best.roles.authors.length) best = p;
    });
    return best ? best.name : hint;
  }

  /* ---------------- rendering helpers ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function bilingual(hi) {
    return esc(hi);
  }

  /* a cover picture whose shape is close to its frame's is stretched to fill the frame (no empty strips beside or above it); one of a very
     different shape (a wide booklet) keeps its own proportions */
  window.fitCoverImg = function (img) {
    var box = img.parentNode;
    if (!box || !img.naturalWidth || !box.clientWidth) return;
    var cs = window.getComputedStyle(box);
    var w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (w <= 0 || h <= 0) return;
    var r = (img.naturalWidth / img.naturalHeight) / (w / h);
    if (r > 0.78 && r < 1.28) img.classList.add("fit-fill");
  };
  function coverEl(book, size) {
    if (book.coverImage) {
      return '<div class="cover cover-' + (size || "md") + ' has-img">' +
        '<img src="' + esc(book.coverImage) + '" alt="' + esc(book.title) + '" loading="lazy" onload="window.fitCoverImg&&fitCoverImg(this)">' +
        '</div>';
    }
    var g = PALETTE[book.paletteIdx];
    return '<div class="cover cover-' + (size || "md") + '" style="background:linear-gradient(150deg,' + g[0] + ',' + g[1] + ')">' +
      '<span class="cover-letter">' + esc(book.initial) + '</span>' +
      '<span class="cover-mark">ॐ</span>' +
      '</div>';
  }

  function bookCard(book) {
    var fav = isFavorite(book.id);
    return '<div class="book-card" data-id="' + book.id + '">' +
      '<a class="book-card-link" href="' + bookPath(book) + '">' +
      coverEl(book, "md") +
      '</a>' +
      '<button class="fav-toggle ' + (fav ? "active" : "") + '" data-fav="' + book.id + '" title="पसंदीदा">♥</button>' +
      '<div class="book-card-body">' +
      '<a href="' + bookPath(book) + '" class="book-title">' + cardTitle(book.title) + '</a>' +
      '<div class="book-author">' + esc(book.author) + '</div>' +
      '</div></div>';
  }

  function bookRow(book) {
    var read = getReads()[book.id];
    var pct = read ? (read.progress || 0) : 0;
    return '<div class="book-row-item" data-id="' + book.id + '">' +
      '<a class="book-card-link" href="' + bookPath(book) + '">' + coverEl(book, "sm") + '</a>' +
      '<div class="book-row-body">' +
      '<a href="' + bookPath(book) + '" class="book-title">' + cardTitle(book.title) + '</a>' +
      (read ? '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div><span class="progress-pct">' + pct + '%</span>' :
        '<div class="book-author">' + esc(book.author) + '</div>') +
      '</div></div>';
  }

  /* `sub` is an optional [hindi, english] pair shown after the title. */
  function carousel(titleHi, titleEn, sub, items, viewAllHash, extraClass) {
    if (!items.length) return "";
    var html = '<section class="row-section' + (extraClass ? " " + extraClass : "") + '">' +
      '<div class="row-head"><h2>' + esc(tx(titleHi, titleEn)) + (sub ? ' <span class="row-sub">| ' + esc(tx(sub[0], sub[1])) + '</span>' : '') + '</h2>' +
      '<a class="view-all" href="' + viewAllHash + '">' + esc(tx("सभी देखें", "View All")) + ' →</a></div>' +
      '<div class="row-scroll-wrap">' +
      '<button class="row-nav prev" aria-label="पिछला">‹</button>' +
      '<div class="row-scroll">' + items.map(bookRow).join("") + '</div>' +
      '<button class="row-nav next" aria-label="अगला">›</button>' +
      '</div></section>';
    return html;
  }

  /* Small Hindi/English switch for category, filter and author-role labels. It shows the
     language you would switch TO. */
  function taxLangToggleHtml() {
    var toEn = getTaxLang() !== "en";
    return '<button type="button" class="taxlang-toggle" data-taxlang-toggle title="' + esc(toEn ? "Show categories in English" : "श्रेणियाँ हिन्दी में दिखाएँ") + '">' +
      (toEn ? "EN" : "हिं") + '</button>';
  }

  /* icons of the book page (24x24 line drawings in the text colour; "fill" paints the shape solid) */
  function svgIcon(inner, size, viewBox, fill) {
    return '<svg viewBox="' + (viewBox || "0 0 24 24") + '" width="' + size + '" height="' + size + '" fill="' + (fill ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  var BD_ICONS = {
    person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
    museum: '<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18M3 10h18"/>',
    book: '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><path d="M4 15a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2zM20 15a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z"/>',
    play: '<path d="M7 4.5l12.5 7.5L7 19.5z"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.2M8.2 13.2l7.6 4.2"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    comment: '<path d="M5 4h14v12H9.5L5 20z"/><path d="M8.5 9h7M8.5 12h4"/>',
    lotus: '<path d="M12 4c-2 3-2 7 0 10 2-3 2-7 0-10zM12 14c-4-.5-6.500-3-7-7 3.500.500 6 3 7 7zM12 14c4-.5 6.500-3 7-7-3.500.500-6 3-7 7zM12 14c-5 1-8.500-.5-10.500-3.500 3.500-1 8 .5 10.500 3.500zM12 14c5 1 8.500-.5 10.500-3.500-3.500-1-8 .5-10.500 3.500z"/>'
  };
  /* the book page's favourite button: heart and label, in either state and either language */
  function favBtnInner(on) {
    return svgIcon(BD_ICONS.heart, 18, "0 0 24 24", on);
  }
  /* books that share a category with this one -- those by the same author first, then by how many categories they share */
  function relatedBooks(book) {
    var keys = book.categoryKeys || [];
    return BOOKS.filter(function (b) { return b.id !== book.id && b.categoryKeys.some(function (k) { return keys.indexOf(k) !== -1; }); })
      .map(function (b) {
        var shared = b.categoryKeys.filter(function (k) { return keys.indexOf(k) !== -1; }).length;
        return { b: b, score: shared + (book.author && b.author === book.author ? 3 : 0) + (b.coverImage ? 0.5 : 0) };
      })
      .sort(function (x, y) { return y.score - x.score || x.b.title.localeCompare(y.b.title, "hi"); })
      .slice(0, 14).map(function (x) { return x.b; });
  }

  /* small line icons (24x24, drawn with the text colour) for the library's category tabs and the page's lotus / magnifier */
  function lineIcon(inner) {
    return '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  var CAT_ICONS = {
    "all": '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    "Vedas": '<path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a3 3 0 0 1-3-3V7a3 3 0 0 1 2-3z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    "Upanishad": '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5z"/><path d="M12 6v13"/>',
    "Vedant": '<circle cx="12" cy="6" r="2.3"/><path d="M12 9v4M7 12l5 1 5-1M4 19c2-3 5-4 8-4s6 1 8 4"/>',
    "Gita": '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><circle cx="12" cy="11" r="3"/><path d="M12 8v6M9 11h6"/>',
    "Purans": '<path d="M3 20h18M5 20V10M9 20V10M15 20V10M19 20V10M3 10l9-6 9 6z"/>',
    "Upa Puran": '<path d="M12 3l3 4v3H9V7z"/><path d="M6 20V11h12v9M4 20h16M11 20v-4h2v4"/>',
    "Itihasas": '<rect x="4" y="15" width="16" height="4" rx="1"/><rect x="5" y="10" width="14" height="4" rx="1"/><rect x="6" y="5" width="12" height="4" rx="1"/>',
    "Stotra evam Naamavali": '<path d="M12 3v5M8 9l4-2 4 2v4l-4 7-4-7z"/>',
    "Bajans": '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    "Pravachan": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
    "Siksha evam Katha": '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3z"/>',
    "Balaupayogi": '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
    "Nitya Puja evam Karmakand": '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    "Swami Sharnanand Sahitya": '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
    "Teerth Sthal": '<path d="M12 2v3M8 8l4-3 4 3M5 10h14v10H5zM10 20v-5h4v5"/>'
  };
  /* the little icons on the library's filter chips */
  function chipIcon(inner) {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }
  var CHIP_ICONS = {
    "popular": '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    "short": '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',
    "az": '<path d="M5 18l3.5-10L12 18M6.3 14h4.4M16 7v10m0 0l-2.5-2.5M16 17l2.5-2.5"/>',
    "latest": '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
  };
  var SEARCH_SVG ='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
  var LOTUS_SVG = '<svg viewBox="0 0 132 52" width="132" height="52" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M66 5C58 17 58 30 66 42C74 30 74 17 66 5z"/><path d="M66 42C50 38 41 28 39 15C52 17 62 26 66 42z"/><path d="M66 42C82 38 91 28 93 15C80 17 70 26 66 42z"/>' +
    '<path d="M66 42C44 44 28 38 20 27C34 25 54 30 66 42z"/><path d="M66 42C88 44 104 38 112 27C98 25 78 30 66 42z"/>' +
    '<path d="M2 36c9 0 13-8 21-4M130 36c-9 0-13-8-21-4"/><circle cx="10" cy="31" r="2.2"/><circle cx="122" cy="31" r="2.2"/></svg>';

  /* the coloured category pictures (assets/cat/*.webp, 100px, each under 10 KB); a shelf without one keeps its line icon / emoji */
  var PROFILE_ICON_HTML = '<span class="ui" style="--ui:url(assets/ui/profile.png)"></span>';   // the top bar's profile button without a photo
  var CAT_IMGS = {
    "all": "all", "Vedas": "vedas", "Upanishad": "upanishad", "Vedant": "vedant", "Gita": "gita", "Purans": "purans", "Upa Puran": "upa-puran",
    "Itihasas": "itihasas", "Stotra evam Naamavali": "stotra", "Bajans": "bajans", "Pravachan": "pravachan", "Siksha evam Katha": "siksha-katha",
    "Balaupayogi": "balaupayogi", "Nitya Puja evam Karmakand": "nitya-puja", "Swami Sharnanand Sahitya": "sharnanand", "Teerth Sthal": "teerth-sthal"
  };
  function catImg(key, size) {
    return CAT_IMGS[key] ? '<img src="/assets/cat/' + CAT_IMGS[key] + '.webp" width="' + size + '" height="' + size + '" alt="" loading="lazy" decoding="async">' : "";
  }

  /* the library's one-line control bar: category tabs (the ones that do not fit fold into "अन्य"), the search box and a filter button */
  function libBarHtml(activeKey, searchHtml, filterChips, filterOn) {
    var tabs = CATEGORY_META.filter(function (c) { return !c.hidden; }).map(function (c) {
      var count = c.key === "all" ? BOOKS.length : BOOKS.filter(function (b) { return b.categoryKeys.indexOf(c.key) !== -1; }).length;
      return '<a class="cat-tab' + (c.key === activeKey ? " active" : "") + '" href="/library?cat=' + encodeURIComponent(c.key) + '">' +
        '<span class="cat-ic' + (CAT_IMGS[c.key] ? " has-img" : "") + '" aria-hidden="true">' + (catImg(c.key, 34) || lineIcon(CAT_ICONS[c.key] || CAT_ICONS.all)) + '</span>' +
        '<span class="cat-tx"><span class="cat-nm">' + esc(tx(c.hi, c.en)) + '</span> <span class="cnt">(' + count + ')</span></span></a>';
    }).join("");
    return '<div class="lib-bar" id="libBar">' +
      '<nav class="lib-bar-cats" id="libCats">' + tabs + '</nav>' +
      '<div class="lib-more" id="libMore" hidden><button type="button" class="lib-more-btn" id="libMoreBtn" aria-expanded="false" aria-haspopup="true" aria-label="' + esc(tx("अन्य श्रेणियाँ", "More categories")) + '">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="7" cy="7" r="3.2" fill="currentColor"/><circle cx="17" cy="7" r="3.2" fill="currentColor"/><circle cx="7" cy="17" r="3.2" fill="currentColor"/><circle cx="17" cy="17" r="3.2" fill="currentColor"/></svg>' +
        '<span class="lib-more-lb">' + esc(tx("अन्य", "More")) + '</span><svg class="lib-caret" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>' +
        '<div class="lib-more-menu" id="libMoreMenu" hidden></div></div>' +
      searchHtml +
      '<div class="lib-filter"><button type="button" class="lib-filter-btn' + (filterOn ? " on" : "") + '" id="libFilterBtn" aria-expanded="false" aria-haspopup="true" aria-label="' + esc(tx("फ़िल्टर", "Filters")) + '" title="' + esc(tx("फ़िल्टर", "Filters")) + '">' +
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg></button>' +
        '<div class="lib-filter-menu" id="libFilterMenu" hidden>' + filterChips + '</div></div>' +
      '</div>';
  }

  function categoryTabs(activeKey) {
    return '<div class="cat-tabs-wrap">' +
      '<button class="row-nav prev" type="button" aria-label="पिछला"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
      '<nav class="cat-tabs" id="catTabs">' + CATEGORY_META.filter(function (c) { return !c.hidden; }).map(function (c) {
        var count = c.key === "all" ? BOOKS.length : BOOKS.filter(function (b) { return b.categoryKeys.indexOf(c.key) !== -1; }).length;
        return '<a class="cat-tab' + (c.key === activeKey ? " active" : "") + '" href="/library?cat=' + encodeURIComponent(c.key) + '">' +
          '<span class="cat-ic' + (CAT_IMGS[c.key] ? " has-img" : "") + '" aria-hidden="true">' + (catImg(c.key, 34) || lineIcon(CAT_ICONS[c.key] || CAT_ICONS.all)) + '</span>' +
          '<span class="cat-tx"><span class="cat-nm">' + esc(tx(c.hi, c.en)) + '</span> <span class="cnt">(' + count + ')</span></span></a>';
      }).join("") + '</nav>' +
      '<button class="row-nav next" type="button" aria-label="अगला"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' +
      '</div>';
  }

  function categoryGrid() {
    return '<section class="row-section"><div class="row-head"><h2>' + esc(tx("ग्रंथ श्रेणियाँ", "Granth Categories")) +
      '</h2><a class="view-all" href="/library">' + esc(tx("सभी देखें", "View All")) + ' →</a></div>' +
      '<div class="row-scroll-wrap">' +
      '<button class="row-nav prev" aria-label="पिछला">‹</button>' +
      '<div class="row-scroll cat-scroll">' + CATEGORY_META.filter(function (c) { return !c.hidden; }).map(function (c) {
        var count = c.key === "all" ? BOOKS.length : BOOKS.filter(function (b) { return b.categoryKeys.indexOf(c.key) !== -1; }).length;
        return '<a class="cat-tile" href="/library?cat=' + encodeURIComponent(c.key) + '">' +
          '<span class="cat-tile-icon' + (CAT_IMGS[c.key] ? " has-img" : "") + '">' + (catImg(c.key, 56) || c.icon) + '</span>' +
          '<span class="cat-tile-label">' + esc(tx(c.hi, c.en)) + '</span>' +
          '<span class="cat-tile-count">' + count + '</span></a>';
      }).join("") + '</div>' +
      '<button class="row-nav next" aria-label="अगला">›</button>' +
      '</div></section>';
  }

  /* ---------------- home: पंचांग कार्ड ---------------- */
  function panchangCard(p) {
    var cityOpts = PANCHANG_CITIES.map(function (c) {
      return '<option value="' + c.key + '"' + (c.key === p.city.key ? " selected" : "") + '>' + esc(c.hi) + '</option>';
    }).join("");
    return '<div class="panchang-card">' +
      '<div class="pc-head"><span class="pc-head-icon">📅</span><h3>' + bilingual("आज का पंचांग") + '</h3>' +
      '<select class="pc-city" id="panchangCitySelect">' + cityOpts + '</select></div>' +
      '<div class="pc-date">' + esc(p.weekdayHi) + ', ' + esc(formatHindiDate(p.date)) + '</div>' +
      '<div class="pc-tithi-line">' + esc(p.adhika ? "अधिक मास" : p.maas) + ' • ' + esc(p.paksha) + ' पक्ष • ' + esc(p.tithiName) + '</div>' +
      '<div class="pc-grid">' +
      '<div class="pc-col">' +
      '<div class="pc-fact"><span class="pc-ic">🌙</span><span class="pc-fact-data"><b>तिथि</b>' + esc(p.tithiName) + '</span></div>' +
      '<div class="pc-fact"><span class="pc-ic">✦</span><span class="pc-fact-data"><b>नक्षत्र</b>' + esc(p.nakshatraName) + '</span></div>' +
      '<div class="pc-fact"><span class="pc-ic">☯</span><span class="pc-fact-data"><b>योग</b>' + esc(p.yogaName) + '</span></div>' +
      '<div class="pc-fact"><span class="pc-ic">◐</span><span class="pc-fact-data"><b>करण</b>' + esc(p.karanName) + '</span></div>' +
      '</div>' +
      '<div class="pc-col">' +
      '<div class="pc-fact"><span class="pc-ic">🌅</span><span class="pc-fact-data"><b>सूर्योदय</b>' + esc(p.sunrise) + '</span></div>' +
      '<div class="pc-fact"><span class="pc-ic">🌇</span><span class="pc-fact-data"><b>सूर्यास्त</b>' + esc(p.sunset) + '</span></div>' +
      '<div class="pc-fact"><span class="pc-ic">⛔</span><span class="pc-fact-data"><b>राहुकाल</b>' + esc(p.rahukal.start) + ' – ' + esc(p.rahukal.end) + '</span></div>' +
      '<div class="pc-fact"><span class="pc-ic">🕉</span><span class="pc-fact-data"><b>अभिजीत मुहूर्त</b>' + esc(p.abhijit.start) + ' – ' + esc(p.abhijit.end) + '</span></div>' +
      '</div>' +
      '</div>' +
      '<a class="btn-primary pc-full-btn" href="/panchang">' + bilingual("पूर्ण पंचांग देखें") + ' →</a>' +
      '</div>';
  }

  /* ---------------- home: ग्रंथों से पूछें AI कार्ड ---------------- */
  function aiAskCard() {
    return '<div class="ai-ask-card">' +
      '<div class="ai-head"><img class="ai-head-icon-badge" src="assets/om-medallion-s.webp" alt="ॐ"><h3>' + bilingual("ग्रंथों से पूछें") + '</h3><span class="ai-badge">AI</span></div>' +
      '<p class="ai-sub">' + bilingual("स्वाध्याय के ग्रंथों के आधार पर संदर्भ सहित उत्तर प्राप्त करें") + '</p>' +
      '<form class="ai-ask-form" id="homeAiForm">' +
      '<span class="ai-ask-search-ic">🔍</span>' +
      '<input type="text" id="homeAiInput" placeholder="आप क्या जानना चाहते हैं?">' +
      '<button type="submit" class="ai-ask-send" aria-label="भेजें">➤</button>' +
      '</form>' +
      '<div class="ai-chips">' + AI_TOPIC_CHIPS.map(function (t, i) {
        return '<button class="chip ai-topic-chip' + (i === 0 ? " active" : "") + '" data-q="' + esc(t.label) + '">' +
          '<span class="chip-ic">' + t.icon + '</span>' + esc(t.label) + '</button>';
      }).join("") + '</div>' +
      '<div class="ai-footer-note"><span>📖</span>' + bilingual("ग्रंथों में खोजकर संदर्भ सहित उत्तर मिलेगा") + '</div>' +
      '</div>';
  }

  /* ---------------- home: आज के लिए विशेष ---------------- */
  function specialBookTile(book) {
    return '<div class="special-book-tile">' +
      '<a href="' + bookPath(book) + '">' + coverEl(book, "md") + '</a>' +
      '<a href="' + bookPath(book) + '" class="special-book-title">' + esc(book.title) + '</a>' +
      '<div class="special-book-sub">' + esc(tx(book.categoryMetas[0].hi, book.categoryMetas[0].en)) + '</div>' +
      '<a class="special-book-cta" href="' + bookPath(book) + '">' + esc(tx("पढ़ें", "Read")) + ' →</a>' +
      '</div>';
  }

  function todaysSpecialSection(panchang) {
    var special = getTodaysSpecial(panchang);
    if (!special) return "";
    var banner;
    if (special.vrat) {
      var v = special.vrat;
      var more = special.others.length
        ? '<div class="festival-more"><span>' + esc(tx("आज के अन्य व्रत:", "Also today:")) + '</span>' +
          special.others.map(function (o) { return '<a href="' + vratPath(o) + '">' + esc(o.name) + '</a>'; }).join("") + '</div>'
        : "";
      banner = '<div class="festival-banner">' +
        '<div class="festival-icon">' + vratIco(v, "🔱") + '</div>' +
        '<div class="festival-body"><small class="festival-when">' + esc(vratWhen(panchang)) + '</small><h4>' + esc(v.name) + '</h4><p>' + esc(v.intro) + '</p>' + more +
        '<a class="btn-outline festival-cta" href="' + vratPath(v) + '">' + esc(tx("विस्तार देखें", "View details")) + ' →</a></div>' +
        '</div>';
    } else {
      banner = '<div class="festival-banner">' +
        '<div class="festival-icon">🔱</div>' +
        '<div class="festival-body"><h4>' + esc(special.title) + '</h4><p>' + esc(special.desc) + '</p>' +
        '<a class="btn-outline festival-cta" href="/library?q=' + encodeURIComponent(special.title) + '">' + esc(tx("विस्तार देखें", "View details")) + ' →</a></div>' +
        '</div>';
    }
    return '<section class="row-section"><div class="row-head"><h2>' + esc(tx("आज के लिए विशेष", "Special for Today")) +
      ' <span class="row-sub">| ' + esc(tx("आज के पंचांग के अनुसार अनुशंसित ग्रंथ और पाठ", "Books and readings recommended by today's Panchang")) + '</span></h2>' +
      (VRATS.length ? '<a class="view-all" href="/vrat">' + esc(tx("सभी व्रत एवं पर्व", "All vrats & festivals")) + ' →</a>' : "") + '</div>' +
      '<div class="today-special-grid">' + banner +
      '<div class="special-book-row">' + special.books.map(specialBookTile).join("") + '</div>' +
      '</div></section>';
  }

  /* ---------------- home: आज क्या पढ़ें? CTA ---------------- */
  function suggestedReadBanner() {
    var day = Math.floor(Date.now() / 86400000);
    var book = BOOKS[day % BOOKS.length];
    return '<section class="row-section"><a class="cta-banner" href="' + bookPath(book) + '">' +
      '<div class="cta-banner-body"><h3>' + esc(tx("आज क्या पढ़ें?", "What to read today?")) + '</h3>' +
      '<p>' + esc(tx("आज के दिन के अनुसार उपयुक्त पाठ, स्तोत्र और साधना सुझाव", "Readings, stotras and sadhana suggestions suited to today")) + '</p>' +
      '<span class="btn-primary">' + esc(tx("देखें", "View")) + ' →</span></div>' +
      '<div class="cta-banner-cover" title="' + esc(book.title) + '">' + coverEl(book, "md") + '</div>' +
      '</a></section>';
  }

  /* ---------------- home: विशेष संग्रह ---------------- */
  function specialCollectionsSection() {
    return '<section class="row-section"><div class="row-head"><h2>' + esc(tx("विशेष संग्रह", "Special Collections")) +
      '</h2><a class="view-all" href="/library">' + esc(tx("सभी देखें", "View All")) + ' →</a></div>' +
      '<div class="collections-grid">' + SPECIAL_COLLECTIONS.map(function (c) {
        return '<a class="collection-tile" href="/library?q=' + encodeURIComponent(c.q) + '">' +
          '<span class="collection-icon">' + c.icon + '</span>' +
          '<span class="collection-label">' + esc(tx(c.hi, c.en)) + '</span>' +
          '<span class="collection-sub">' + esc(tx(c.sub, c.subEn)) + '</span></a>';
      }).join("") + '</div></section>';
  }

  /* ---------------- home: लोकप्रिय लेखक ---------------- */
  function popularAuthorsSection() {
    return '<section class="row-section"><div class="row-head"><h2>' + esc(tx("लोकप्रिय लेखक", "Popular Authors")) +
      '</h2><a class="view-all" href="/authors">' + esc(tx("सभी देखें", "View All")) + ' →</a></div>' +
      '<div class="authors-row">' + POPULAR_AUTHOR_HINTS.map(function (hint, i) {
        var label = findAuthorLabel(hint);
        var g = PALETTE[i % PALETTE.length];
        return '<a class="author-tile" href="' + (PEOPLE_BY_NAME[label] ? personPath(label) : '/library?q=' + encodeURIComponent(hint)) + '">' +
          (AUTHOR_PHOTOS[label]
            ? '<span class="author-avatar author-avatar-photo" style="background-image:url(\'' + AUTHOR_PHOTOS[label] + '\')"></span>'
            : '<span class="author-avatar" style="background:linear-gradient(150deg,' + g[0] + ',' + g[1] + ')">' + esc(label.charAt(0)) + '</span>') +
          '<span class="author-name">' + esc(label) + '</span></a>';
      }).join("") + '</div></section>';
  }

  /* ---------------- views ---------------- */
  function pickN(arr, n, seedOffset) {
    if (arr.length <= n) return arr.slice();
    var out = [];
    var used = {};
    var seed = seedOffset || 1;
    while (out.length < n) {
      var idx = (hashCode("s" + seed) + seed * 37) % arr.length;
      seed++;
      if (!used[idx]) { used[idx] = true; out.push(arr[idx]); }
      if (seed > arr.length * 3) break;
    }
    return out;
  }

  function viewHome() {
    var reads = getReads();
    var recentIds = Object.keys(reads).sort(function (a, b) { return reads[b].lastOpenedAt - reads[a].lastOpenedAt; }).slice(0, 8);
    var recentBooks = recentIds.map(function (id) { return BOOKS_BY_ID[id]; }).filter(Boolean);

    var newAdd = BOOKS.slice(-NEW_ADDITIONS_COUNT).reverse();

    var favIds = getFavorites();
    var favBooks = favIds.map(function (id) { return BOOKS_BY_ID[id]; }).filter(Boolean).slice(0, 8);

    var panchang = getPanchang(new Date(), getPanchangCity());

    var html = '';
    html += '<section class="hero-banner">' +
      '<div class="hero-overlay">' +
      '<h1 class="hero-title">' + bilingual("स्वाध्यायान्मा प्रमदः") + '</h1>' +
      '<p class="hero-title-src">— तैत्तिरीयोपनिषद्</p>' +
      '<div class="hero-quote" id="heroQuote"><p class="hero-sub">“ज्ञानं परमं बलम्” — ज्ञान ही परम बल है।</p></div>' +
      '</div></section>';

    html += '<main class="content-pad">';
    html += '<div class="home-top-grid">' + panchangCard(panchang) + aiAskCard() + '</div>';
    if (window.SwadhyayDaily) html += window.SwadhyayDaily.homeHtml();      // gita study, manas pathways, daily bhajan
    html += categoryGrid();
    if (recentBooks.length) html += carousel("हाल में पढ़ा", "Recently Read", ["जहाँ से छोड़ा था, वहाँ से आगे पढ़ें", "Pick up where you left off"], recentBooks, "/myreads");
    html += todaysSpecialSection(panchang);
    html += carousel("नये आगमन", "New Additions", "", newAdd, "/library?cat=all&sort=latest", "new-arrivals-row");
    if (favBooks.length) html += carousel("आपके प्रिय ग्रंथ", "Your Favorites", "", favBooks, "/favorites");
    html += '<div class="home-lower-grid">' +
      '<div class="hl-cta">' + suggestedReadBanner() + '</div>' +
      '<div class="hl-coll">' + specialCollectionsSection() + '</div>' +
      '<div class="hl-auth">' + popularAuthorsSection() + '</div>' +
      (window.SwadhyayAudio ? window.SwadhyayAudio.homePanelHtml() : '') +
      '</div>';
    html += '</main>';
    return html;
  }

  /* ---------------- quote of the day (hero card) ----------------
     /api/quote-of-the-day returns one short saying per revered saint, the same for everyone on a
     given day. Each becomes a slide in the white hero card; until they arrive (or if the request
     fails) the card keeps its original "ज्ञानं परमं बलम्" line. */
  var QOTD_KEY = "swadhyay_qotd_v1";
  var qotdTimer = null;

  function quoteSlidesHtml(list) {
    return list.map(function (q, i) {
      var book = q.book && findByFile(q.book.file);
      var person = q.author && PEOPLE_BY_NAME[q.author] ? personLink(q.author).replace(esc(q.author), esc(q.name)) : esc(q.name);
      return '<figure class="qs-slide' + (i === 0 ? " is-active" : "") + '" aria-hidden="' + (i === 0 ? "false" : "true") + '">' +
        '<blockquote class="qs-text">' + esc(q.text) + '</blockquote>' +
        '<figcaption class="qs-by"><span class="qs-name">' + person + '</span>' +
        (q.book ? ' · <span class="qs-book">' + (book ? '<a href="' + bookPath(book) + '">' + esc(q.book.title) + '</a>' : esc(q.book.title)) + '</span>' : '') +
        '</figcaption></figure>';
    }).join("");
  }

  function renderQuoteSlider(box, list) {
    box.innerHTML =
      '<div class="qs" role="region" aria-roledescription="carousel" aria-label="' + esc(tx("आज का सुविचार", "Quote of the day")) + '">' +
      '<div class="qs-label"><span class="qs-mark" aria-hidden="true">“</span>' + esc(tx("आज का सुविचार", "Quote of the day")) + '</div>' +
      '<button type="button" class="qs-share" data-qs="share" aria-label="' + esc(tx("शेयर करें", "Share")) + '" title="' + esc(tx("शेयर करें", "Share")) + '"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M18 8a3 3 0 1 0-2.82-4H15a3 3 0 0 0 .1.76L8.9 8.3a3 3 0 1 0 0 7.4l6.2 3.54A3 3 0 0 0 15 20a3 3 0 1 0 .9-2.14L9.7 14.3a3 3 0 0 0 0-4.6l6.2-3.56A3 3 0 0 0 18 8z" fill="currentColor"/></svg></button>' +
      '<div class="qs-track" aria-live="off">' + quoteSlidesHtml(list) + '</div>' +
      (list.length > 1
        ? '<div class="qs-nav"><button type="button" class="qs-arrow" data-qs="prev" aria-label="' + esc(tx("पिछला", "Previous")) + '">‹</button>' +
          '<span class="qs-dots">' + list.map(function (q, i) {
            return '<button type="button" class="qs-dot' + (i === 0 ? " is-active" : "") + '" data-qs="' + i + '" aria-label="' + esc(q.name) + '"></button>';
          }).join("") + '</span>' +
          '<button type="button" class="qs-arrow" data-qs="next" aria-label="' + esc(tx("अगला", "Next")) + '">›</button></div>'
        : '') +
      '</div>';
    wireQuoteSlider(box.querySelector(".qs"), list);
  }

  function wireQuoteSlider(root, list) {
    var n = list.length;
    if (!root) return;
    var idx = 0, paused = false;
    function show(i) {
      idx = (i + n) % n;
      Array.prototype.forEach.call(root.querySelectorAll(".qs-slide"), function (s, k) {
        s.classList.toggle("is-active", k === idx);
        s.setAttribute("aria-hidden", k === idx ? "false" : "true");
      });
      Array.prototype.forEach.call(root.querySelectorAll(".qs-dot"), function (d, k) { d.classList.toggle("is-active", k === idx); });
    }
    root.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-qs]") : null;
      if (!b) return;
      var v = b.getAttribute("data-qs");
      if (v === "share") {
        if (window.SwadhyayQuoteShare) window.SwadhyayQuoteShare.open(list[idx], { tx: tx, toast: toast });
        return;
      }
      show(v === "next" ? idx + 1 : v === "prev" ? idx - 1 : parseInt(v, 10));
    });
    if (n < 2) return;
    root.addEventListener("mouseenter", function () { paused = true; });
    root.addEventListener("mouseleave", function () { paused = false; });
    root.addEventListener("focusin", function () { paused = true; });
    root.addEventListener("focusout", function () { paused = false; });
    var sx = 0, sy = 0;
    root.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    root.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) show(idx + (dx < 0 ? 1 : -1));
    }, { passive: true });
    clearInterval(qotdTimer);
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      qotdTimer = setInterval(function () {
        if (!document.body.contains(root)) { clearInterval(qotdTimer); return; }
        if (!paused && !document.hidden) show(idx + 1);
      }, 8000);
    }
  }

  function loadQuoteOfTheDay() {
    var box = document.getElementById("heroQuote");
    if (!box) return;
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(QOTD_KEY)); } catch (e) {}
    if (cached && cached.quotes && cached.quotes.length) renderQuoteSlider(box, cached.quotes);
    fetch("/api/quote-of-the-day").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.quotes || !d.quotes.length) return;
      try { sessionStorage.setItem(QOTD_KEY, JSON.stringify(d)); } catch (e) {}
      var live = document.getElementById("heroQuote");
      if (live && !(cached && cached.date === d.date)) renderQuoteSlider(live, d.quotes);
    }).catch(function () {});
  }

  function matchesQuery(book, q) {
    if (!q) return true;
    var ql = q.toLowerCase();
    if (book.title.toLowerCase().indexOf(ql) !== -1 || book.people.toLowerCase().indexOf(ql) !== -1) return true;
    if (book.tags.some(function (t) { return t.toLowerCase().indexOf(ql) !== -1; })) return true;
    // Roman/English-script fallback (e.g. "krishna" matching "कृष्ण"), and equally useful the
    // other way round for a Devanagari query with slightly different spelling conventions.
    var qRoman = normalizeRoman(devanagariToRoman(q));
    if (!qRoman) return false;
    if (book.titleRoman.indexOf(qRoman) !== -1 || book.authorRoman.indexOf(qRoman) !== -1) return true;
    /* Word-by-word: every typed word must appear somewhere in the title/people index, and a
       word may drop its trailing "a". The index spells Hindi words with their final schwa
       ("pada ratnakara") while people type "pad ratnakar", so a whole-phrase substring test
       misses them even though each word matches on its own. */
    var hay = book.titleRoman + " " + book.authorRoman;
    var haySkel = hay.replace(/a/g, "");
    return qRoman.split(" ").every(function (w) {
      if (hay.indexOf(w) !== -1) return true;
      var bare = w.replace(/a$/, "");
      if (bare.length >= 2 && bare !== w && hay.indexOf(bare) !== -1) return true;
      /* People also drop the schwas inside a word ("ramcharitmanas" for
         "ramacharitamanasa"), so as a last resort compare both with every "a" removed.
         Three or more letters left keeps this from matching on noise. */
      var skel = w.replace(/a/g, "");
      return skel.length >= 3 && haySkel.indexOf(skel) !== -1;
    });
  }

  var PAGE_SIZE = 40;
  var libraryState = { page: 1 };
  var panchangState = { dayOffset: 0 };
  var chatState = { history: [], busy: false, turns: [], pendingInput: "", books: null, off: null, pickerOpen: false };

  /* Book picker: every book is selected by default; the unselected ids are remembered in this browser. */
  function chatOffSet() {
    if (!chatState.off) {
      var o = [];
      try { o = JSON.parse(localStorage.getItem("chatBooksOff") || "[]"); } catch (e) {}
      chatState.off = {};
      (Array.isArray(o) ? o : []).forEach(function (id) { chatState.off[id] = 1; });
    }
    return chatState.off;
  }
  function chatSelectedIds() {
    var off = chatOffSet();
    return (chatState.books || []).filter(function (b) { return !off[b.bookId]; }).map(function (b) { return b.bookId; });
  }
  function chatSaveOff() { try { localStorage.setItem("chatBooksOff", JSON.stringify(Object.keys(chatOffSet()).map(Number))); } catch (e) {} }
  function chatLoadBooks() {
    if (chatState.books || chatState.booksLoading) return;
    chatState.booksLoading = true;
    fetch("/api/chat/books").then(function (r) { return r.json(); }).then(function (j) {
      chatState.books = (j && j.books) || [];
      chatState.booksLoading = false;
      if (!chatState.busy) rerenderChat();
    }).catch(function () { chatState.booksLoading = false; });
  }
  var CHAT_ICON_GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M19.4 13.5c.1-.5.1-1 .1-1.5s0-1-.1-1.5l2-1.6-2-3.4-2.4 1a7.600 7.600 0 0 0-2.600-1.500L14 3.500h-4l-.4 2.500a7.600 7.600 0 0 0-2.600 1.500l-2.400-1-2 3.400 2 1.600c-.1.500-.1 1-.1 1.500s0 1 .1 1.500l-2 1.600 2 3.400 2.400-1a7.600 7.600 0 0 0 2.600 1.500l.4 2.500h4l.4-2.500a7.600 7.600 0 0 0 2.600-1.500l2.400 1 2-3.400z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  function chatPickerHtml() {
    var books = chatState.books;
    if (!books || books.length < 2) return "";
    var off = chatOffSet(), n = chatSelectedIds().length;
    var fab = '<button type="button" class="chat-settings-fab" id="chatBooksToggle" aria-expanded="' + (chatState.pickerOpen ? "true" : "false") +
      '" title="' + esc("सेटिंग्स — पुस्तकें चुनें") + '">' + CHAT_ICON_GEAR + (n < books.length ? "<b>" + n + "</b>" : "") + "</button>";
    if (!chatState.pickerOpen) return '<div class="chat-settings">' + fab + "</div>";
    var items = books.map(function (b) {
      return '<label class="chat-book-opt"><input type="checkbox" data-book="' + b.bookId + '"' + (off[b.bookId] ? "" : " checked") + "><span>" + esc(b.title) + "</span></label>";
    }).join("");
    return '<div class="chat-settings">' + fab + '<div class="chat-books-panel"><div class="chat-settings-title">' + bilingual("सेटिंग्स") + " · " + bilingual("पुस्तकें चुनें") +
      " (" + n + "/" + books.length + ')</div><div class="chat-books-actions">' +
      '<button type="button" id="chatBooksAll">' + bilingual("सभी चुनें") + '</button><button type="button" id="chatBooksNone">' + bilingual("सभी हटाएँ") + "</button></div>" +
      '<div class="chat-books-list">' + items + "</div>" +
      (n === 0 ? '<p class="chat-books-warn">' + bilingual("कम से कम एक पुस्तक चुनें।") + "</p>" : "") + "</div></div>";
  }

  function viewLibrary(params) {
    if (params.get("layout") === "new") return viewLibraryNew(params);          // preview of the new layout
    var cat = params.get("cat") || "all";
    var q = params.get("q") || "";
    var tag = params.get("tag") || "";
    var sort = params.get("sort") || "az";               // the library opens in A–Z (वर्णानुक्रम) order
    var filter = params.get("filter") || "all";

    var list = BOOKS.filter(function (b) {
      return (cat === "all" || b.categoryKeys.indexOf(cat) !== -1) &&
        (!tag || b.tags.indexOf(tag) !== -1) &&
        matchesQuery(b, q);
    });

    if (filter === "short") list = list.filter(function (b) { return b.sizeKB < 150; });
    if (filter === "popular") list = list.filter(function (b) { return hashCode(b.file) % 3 === 0; });

    if (sort === "latest") list = list.slice().reverse();
    else list = list.slice().sort(function (a, b) { return a.title.localeCompare(b.title, "hi"); });

    var meta = CATEGORY_BY_KEY[cat] || { hi: cat, en: cat };
    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    var page = Math.min(libraryState.page, totalPages);
    var pageItems = list.slice(0, page * PAGE_SIZE);

    /* no heading and no language selector: the search bar, the category strip and the covers come first (the count is on the tab) */
    var searchHtml = '<div class="lib-search-wrap"><div class="lib-search lib-search-pill"><span class="lib-search-ic" aria-hidden="true">' + SEARCH_SVG + '</span>' +
      '<span class="lib-search-box"><input id="librarySearch" type="text" autocomplete="off" placeholder="' + esc(tx("खोजें…", "Search…")) + '" value="' + esc(q) + '">' +
      '<button type="button" id="librarySearchClear" class="lib-search-clear" aria-label="' + esc(tx("खोज मिटाएँ", "Clear search")) + '" title="' + esc(tx("खोज मिटाएँ", "Clear search")) + '"' + (q ? "" : " hidden") + '>&times;</button></span></div>' +
      '<div class="lib-suggest" id="librarySuggest" role="listbox" hidden></div></div>';
    var filterChips = '<div class="filter-tabs">' +
      [["all", "सभी", "All"], ["popular", "लोकप्रिय", "Popular"], ["short", "लघु पाठ", "Short reads"]].map(function (f) {
        var key = f[0];
        return '<a class="filter-tab' + (filter === key ? " active" : "") + '" href="/library?cat=' + encodeURIComponent(cat) + '&filter=' + key + (q ? "&q=" + encodeURIComponent(q) : "") + '">' +
          (CHIP_ICONS[key] ? '<span class="chip-ic" aria-hidden="true">' + chipIcon(CHIP_ICONS[key]) + '</span>' : "") + esc(tx(f[1], f[2])) + '</a>';
      }).join("") +
      '<a class="filter-tab' + (sort !== "latest" ? " active" : "") + '" href="/library?cat=' + encodeURIComponent(cat) + '&sort=az"><span class="chip-ic" aria-hidden="true">' + chipIcon(CHIP_ICONS.az) + '</span>' + esc(tx("वर्णानुक्रम", "A–Z")) + '</a>' +
      '<a class="filter-tab' + (sort === "latest" ? " active" : "") + '" href="/library?cat=' + encodeURIComponent(cat) + '&sort=latest"><span class="chip-ic" aria-hidden="true">' + chipIcon(CHIP_ICONS.latest) + '</span>' + esc(tx("नवीनतम", "Latest")) + '</a>' +
      '</div>';
    var tagHtml = (tag ? '<div class="lib-tag"><span>#' + esc(tag) + '</span> <a href="/library?cat=' + encodeURIComponent(cat) + '" aria-label="' + esc(tx("टैग हटाएँ", "Remove tag")) + '">&times;</a></div>' : "");
    var html = '<div class="lib-controls" id="libControls"><div class="lib-controls-tray"><div class="lib-controls-body">' +
      libBarHtml(cat, searchHtml, filterChips, filter !== "all" || sort === "latest") + tagHtml +
      '</div></div></div>';

    if (!pageItems.length) {
      html += '<div class="empty-state">' + bilingual("कोई पुस्तक नहीं मिली", "No books found") + '</div>';
    } else {
      html += '<div class="book-grid">' + pageItems.map(bookCard).join("") + '</div>';
      if (page < totalPages) html += '<div class="load-more-wrap" id="libraryLoadSentinel"><span class="load-more-spinner"></span></div>';
    }
    return '<main class="content-pad lib-page">' + html + '</main>';
  }

  /* ---------------- library page, new layout (preview: /library?layout=new) ----------------
     A filter panel on the left (title, search, the category and author lists as multi-select dropdowns, the quick filters), a banner on
     top, and the covers on the right with a count, the sort and a grid / list switch.  Filters live in the address:
       cat=a,b   several categories (a book in any of them)     by=n1|n2  several authors     filter=popular|short     sort=az|latest     view=grid|list */
  var lib2Open = "";                                    // the dropdown that was open when the page was last drawn (it is drawn open again after a change)

  function libUrl(over) {
    var p = new URLSearchParams(parsePath().params.toString());
    Object.keys(over).forEach(function (k) {
      if (over[k] === null || over[k] === "" || over[k] === undefined) p.delete(k); else p.set(k, over[k]);
    });
    var s = p.toString();
    return "/library" + (s ? "?" + s : "");
  }
  function listParam(params, key, sep) {
    return (params.get(key) || "").split(sep).filter(Boolean);
  }
  var LIB2_ICONS = {
    listen: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.6"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6"/>',
    doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-9-9.3C2 8 4 5.4 6.9 5.4c1.8 0 3.2.9 4 2.3.8-1.4 2.2-2.3 4-2.3 2.9 0 4.9 2.6 3.9 5.8-1.5 4.7-6.8 9.3-6.8 9.3z"/>',
    more: '<circle cx="12" cy="5.5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="18.5" r="1.4"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    sort: '<path d="M8 4v16m0 0l-3-3m3 3l3-3M16 20V4m0 0l-3 3m3-3l3 3"/>',
    caret: '<path d="M6 9l6 6 6-6"/>',
    cat: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4"/>',
    author: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-3.8 3.7-6 7.5-6s6.7 2.2 7.5 6"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    clear: '<path d="M20 11a8 8 0 1 0-2.4 5.7"/><path d="M20 4v7h-7"/>'
  };
  function l2i(name, size) { return svgIcon(LIB2_ICONS[name], size || 20); }

  /* a multi-select dropdown: a button that says what is chosen, and a list of check-boxes (with a filter box when the list is long) */
  function lib2Dropdown(id, iconName, label, options, selected, summaryAll) {
    var sel = {};
    selected.forEach(function (k) { sel[k] = true; });
    var names = options.filter(function (o) { return sel[o.key]; }).map(function (o) { return o.label; });
    var summary = !names.length ? summaryAll : names.length === 1 ? names[0] : names.length + " " + tx("चयनित", "selected");
    var open = lib2Open === id;
    return '<div class="lib2-dd' + (open ? " open" : "") + '" data-dd="' + id + '">' +
      '<button type="button" class="lib2-dd-btn" data-dd-toggle="' + id + '" aria-expanded="' + (open ? "true" : "false") + '">' +
      '<span class="lib2-dd-ic">' + l2i(iconName, 20) + '</span>' +
      '<span class="lib2-dd-tx"><span class="lib2-dd-lb">' + esc(label) + '</span><span class="lib2-dd-val">' + esc(summary) + '</span></span>' +
      (names.length ? '<span class="lib2-dd-n">' + names.length + '</span>' : "") +
      '<span class="lib2-dd-caret">' + l2i("caret", 18) + '</span></button>' +
      '<div class="lib2-dd-menu"' + (open ? "" : " hidden") + '>' +
      (options.length > 8 ? '<input type="search" class="lib2-dd-find" data-dd-find placeholder="' + esc(tx("खोजें…", "Find…")) + '">' : "") +
      '<div class="lib2-dd-list">' + options.map(function (o) {
        return '<label class="lib2-opt"><input type="checkbox" data-dd-opt="' + id + '" value="' + esc(o.key) + '"' + (sel[o.key] ? " checked" : "") + '>' +
          '<span class="lib2-opt-tx">' + esc(o.label) + '</span><span class="lib2-opt-n">' + o.count + '</span></label>';
      }).join("") + '</div>' +
      '<div class="lib2-dd-foot"><button type="button" class="lib2-link" data-dd-clear="' + id + '"' + (names.length ? "" : " disabled") + '>' + esc(tx("साफ़ करें", "Clear")) + '</button>' +
      '<button type="button" class="lib2-link lib2-link-main" data-dd-close>' + esc(tx("बंद करें", "Close")) + '</button></div>' +
      '</div></div>';
  }

  function bookCard2(book) {
    var fav = isFavorite(book.id);
    var tags = book.categoryMetas.slice(0, 2).map(function (c) { return '<span class="lib2-tag">' + esc(tx(c.hi, c.en)) + '</span>'; }).join("");
    return '<div class="book-card lib2-card" data-id="' + book.id + '">' +
      '<a class="book-card-link" href="' + bookPath(book) + '">' + coverEl(book, "md") + '</a>' +
      '<div class="lib2-card-body">' +
      '<a href="' + bookPath(book) + '" class="book-title">' + cardTitle(book.title) + '</a>' +
      '<div class="lib2-author">' + esc(book.author || "") + '</div>' +
      '<div class="lib2-tags">' + tags + '</div>' +
      '<div class="lib2-acts">' +
      '<button type="button" class="lib2-act" data-lib2-listen title="' + esc(tx("सुनें", "Listen")) + '" aria-label="' + esc(tx("सुनें", "Listen")) + '">' + l2i("listen", 20) + '</button>' +
      '<a class="lib2-act" href="' + readPath(book) + '" title="' + esc(tx("पढ़ें", "Read")) + '" aria-label="' + esc(tx("पढ़ें", "Read")) + '">' + l2i("doc", 20) + '</a>' +
      '<button type="button" class="lib2-act' + (fav ? " active" : "") + '" data-fav="' + book.id + '" title="' + esc(tx("पसंदीदा", "Favourite")) + '" aria-label="' + esc(tx("पसंदीदा", "Favourite")) + '">' + l2i("heart", 20) + '</button>' +
      '<a class="lib2-act" href="' + bookPath(book) + '" title="' + esc(tx("विवरण", "Details")) + '" aria-label="' + esc(tx("विवरण", "Details")) + '">' + l2i("more", 20) + '</a>' +
      '</div></div></div>';
  }

  function viewLibraryNew(params) {
    var cats = listParam(params, "cat", ",").filter(function (k) { return k !== "all" && CATEGORY_BY_KEY[k]; });
    var by = listParam(params, "by", "|");
    var q = params.get("q") || "";
    var tag = params.get("tag") || "";
    var sort = params.get("sort") === "latest" ? "latest" : "az";
    var filter = params.get("filter") || "all";
    var view = params.get("view") === "list" ? "list" : "grid";

    var list = BOOKS.filter(function (b) {
      return (!cats.length || cats.some(function (k) { return b.categoryKeys.indexOf(k) !== -1; })) &&
        (!by.length || by.some(function (n) { return (b.authors || []).indexOf(n) !== -1; })) &&
        (!tag || b.tags.indexOf(tag) !== -1) && matchesQuery(b, q);
    });
    if (filter === "short") list = list.filter(function (b) { return b.sizeKB < 150; });
    if (filter === "popular") list = list.filter(function (b) { return hashCode(b.file) % 3 === 0; });
    list = sort === "latest" ? list.slice().reverse() : list.slice().sort(function (a, b) { return a.title.localeCompare(b.title, "hi"); });

    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    var page = Math.min(libraryState.page, totalPages);
    var pageItems = list.slice(0, page * PAGE_SIZE);

    var catOpts = CATEGORY_META.filter(function (c) { return c.key !== "all" && !c.hidden; }).map(function (c) {
      return { key: c.key, label: tx(c.hi, c.en), count: BOOKS.filter(function (b) { return b.categoryKeys.indexOf(c.key) !== -1; }).length };
    });
    var authorCount = {};
    BOOKS.forEach(function (b) { (b.authors || []).forEach(function (n) { authorCount[n] = (authorCount[n] || 0) + 1; }); });
    var authorOpts = Object.keys(authorCount).sort(function (a, b) { return authorCount[b] - authorCount[a] || a.localeCompare(b, "hi"); })
      .map(function (n) { return { key: n, label: n, count: authorCount[n] }; });

    var chips = [];
    cats.forEach(function (k) { chips.push([tx(CATEGORY_BY_KEY[k].hi, CATEGORY_BY_KEY[k].en), libUrl({ cat: cats.filter(function (x) { return x !== k; }).join(",") })]); });
    by.forEach(function (n) { chips.push([n, libUrl({ by: by.filter(function (x) { return x !== n; }).join("|") })]); });
    if (filter !== "all") chips.push([filter === "short" ? tx("लघु पाठ", "Short reads") : tx("लोकप्रिय", "Popular"), libUrl({ filter: null })]);
    if (tag) chips.push(["#" + tag, libUrl({ tag: null })]);
    if (q) chips.push(["“" + q + "”", libUrl({ q: null })]);

    var panel = '<aside class="lib2-panel" id="lib2Panel">' +
      '<div class="lib2-brand"><span class="lib2-lotus" aria-hidden="true">' + LOTUS_SVG + '</span><div><h1>' + esc(tx("पुस्तकालय", "Library")) + '</h1>' +
      '<p>' + esc(tx("सनातन ज्ञान, सदैव आपके साथ", "Sanatan wisdom, always with you")) + '</p></div></div>' +
      '<div class="lib-search-wrap"><div class="lib-search lib-search-pill"><span class="lib-search-ic" aria-hidden="true">' + SEARCH_SVG + '</span>' +
      '<span class="lib-search-box"><input id="librarySearch" type="text" autocomplete="off" placeholder="' + esc(tx("पुस्तक, विषय या लेखक खोजें…", "Search books, topics or authors…")) + '" value="' + esc(q) + '">' +
      '<button type="button" id="librarySearchClear" class="lib-search-clear" aria-label="' + esc(tx("खोज मिटाएँ", "Clear search")) + '"' + (q ? "" : " hidden") + '>&times;</button></span></div>' +
      '<div class="lib-suggest" id="librarySuggest" role="listbox" hidden></div></div>' +
      '<div class="lib2-sec-title">' + l2i("filter", 18) + '<span>' + esc(tx("फ़िल्टर", "Filters")) + '</span></div>' +
      lib2Dropdown("cat", "cat", tx("श्रेणी", "Category"), catOpts, cats, tx("सभी श्रेणियाँ", "All categories")) +
      lib2Dropdown("by", "author", tx("लेखक", "Author"), authorOpts, by, tx("सभी लेखक", "All authors")) +
      '<div class="lib2-group"><div class="lib2-group-lb">' + esc(tx("प्रकार", "Type")) + '</div>' +
      [["all", "सभी", "All"], ["popular", "लोकप्रिय", "Popular"], ["short", "लघु पाठ", "Short reads"]].map(function (f) {
        return '<label class="lib2-radio"><input type="radio" name="lib2filter" data-lib2-filter value="' + f[0] + '"' + (filter === f[0] ? " checked" : "") + '><span>' + esc(tx(f[1], f[2])) + '</span></label>';
      }).join("") + '</div>' +
      '<a class="lib2-clear' + (chips.length ? "" : " off") + '" href="/library?layout=new">' + l2i("clear", 18) + '<span>' + esc(tx("फ़िल्टर साफ़ करें", "Clear filters")) + '</span></a>' +
      '</aside>';

    var main = '<section class="lib2-main">' +
      '<div class="lib2-toolbar"><div class="lib2-count"><b>' + list.length + '</b> ' + esc(tx("पुस्तकें", "books")) + '</div>' +
      '<button type="button" class="lib2-filter-btn" id="lib2PanelToggle">' + l2i("filter", 18) + '<span>' + esc(tx("फ़िल्टर", "Filters")) + (chips.length ? " (" + chips.length + ")" : "") + '</span></button>' +
      '<label class="lib2-sort"><span class="lib2-sort-ic">' + l2i("sort", 18) + '</span><select id="lib2Sort" aria-label="' + esc(tx("क्रम", "Sort")) + '">' +
      '<option value="az"' + (sort === "az" ? " selected" : "") + '>' + esc(tx("वर्णानुक्रम", "A–Z")) + '</option>' +
      '<option value="latest"' + (sort === "latest" ? " selected" : "") + '>' + esc(tx("नवीनतम पहले", "Newest first")) + '</option></select></label>' +
      '<div class="lib2-view"><button type="button" class="' + (view === "grid" ? "on" : "") + '" data-lib2-view="grid" aria-label="Grid">' + l2i("grid", 20) + '</button>' +
      '<button type="button" class="' + (view === "list" ? "on" : "") + '" data-lib2-view="list" aria-label="List">' + l2i("list", 20) + '</button></div></div>' +
      (chips.length ? '<div class="lib2-chips">' + chips.map(function (c) {
        return '<a class="lib2-chip" href="' + c[1] + '" title="' + esc(tx("हटाएँ", "Remove")) + '">' + esc(c[0]) + ' <span aria-hidden="true">&times;</span></a>';
      }).join("") + '</div>' : "");
    if (!pageItems.length) main += '<div class="empty-state">' + bilingual("कोई पुस्तक नहीं मिली", "No books found") + '</div>';
    else {
      main += '<div class="lib2-grid ' + view + '">' + pageItems.map(bookCard2).join("") + '</div>';
      if (page < totalPages) main += '<div class="load-more-wrap" id="libraryLoadSentinel"><span class="load-more-spinner"></span></div>';
    }
    main += '</section>';

    lib2Open = "";                                              // the dropdown is drawn open once, not on every later redraw
    return '<main class="content-pad lib-page lib2-page">' + '<div class="lib2">' + panel + main + '</div></main>';
  }

  /* ---- "About the book" shows the book's own preface (निवेदन / प्रकाशकीय / प्रस्तावना ...) when it has one ----
     Only the first ~96 KB of the book file is requested (Range), the preface is cut out of it and shown in place of the generated blurb;
     a book without a recognisable preface, or whose admin description is set, keeps the blurb. */
  var PREFACE_RE = /^(?:(?:श्री)?प्रकाशक(?:ीय| ?का निवेदन| ?का वक्तव्य)?|(?:नम्र |विनम्र |प्रकाशकका )?निवेदन|प्रस्तावना|भूमिका|प्राक्कथन|सम्पादकीय|संपादकीय|पुरोवाक्|अपनी बात|दो शब्द|आमुख)[\s:।]*$/;
  var prefaceCache = {};
  function extractPreface(htmlText) {
    var doc = new DOMParser().parseFromString(htmlText, "text/html");
    var nodes = Array.prototype.slice.call(doc.body.querySelectorAll("p, hr"));
    function has(el, re) { return re.test(" " + (el.getAttribute("class") || "") + " "); }
    var start = -1, label = "";
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.tagName !== "P" || !has(n, /\s(?:Heading|Sub-Heading)[\s]/)) continue;
      var t = (n.textContent || "").replace(/\s+/g, " ").trim();
      if (PREFACE_RE.test(t)) { start = i; label = t; break; }
      if (i > 200 && start < 0) break;                      // the preface comes first: stop after the first few headings
    }
    if (start < 0) return null;
    var out = [], chars = 0;
    for (var j = start + 1; j < nodes.length; j++) {
      var p = nodes[j];
      if (p.tagName === "HR") break;
      if (has(p, /\s(?:Heading|Sub-Heading|Chapter-End-Text|Page-Break|Image|Footnotes)[\s]/) || has(p, /\scover-/)) {
        if (has(p, /\s(?:Heading|Sub-Heading)[\s]/)) break;
        continue;
      }
      var sups = p.querySelectorAll("sup"); for (var s = 0; s < sups.length; s++) sups[s].parentNode.removeChild(sups[s]);
      var txt = (p.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt) continue;
      var cls = has(p, /\s(?:Shlok|word-break)/) ? "about-sh" : (has(p, /\s(?:TXT-Right|Shlok-Right)[\s]/) ? "about-sign" : "");
      out.push({ t: txt, c: cls });
      chars += txt.length;
    }
    return out.length ? { label: label, paras: out, chars: chars } : null;
  }
  function loadPreface(book) {
    var host = document.getElementById("aboutBlock");
    if (!host || book.description) return;
    function show(pf) {
      var cur = document.getElementById("aboutBlock");
      if (!pf || !cur || cur.getAttribute("data-book") !== String(book.id)) return;
      var long = pf.chars > 1600;
      cur.innerHTML = '<h3>' + esc(tx("इस पुस्तक के बारे में", "About this book")) + '</h3>' +
        '<div class="about-preface-label">' + esc(pf.label) + '</div>' +
        '<div class="about-preface' + (long ? " clamp" : "") + '" id="aboutPreface">' +
        pf.paras.map(function (x) { return '<p' + (x.c ? ' class="' + x.c + '"' : "") + '>' + esc(x.t) + '</p>'; }).join("") + '</div>' +
        (long ? '<button type="button" class="about-more" id="aboutMore">' + esc(tx("और पढ़ें", "Read more")) + '</button>' : "");
      var more = document.getElementById("aboutMore");
      if (more) more.addEventListener("click", function () {
        var box = document.getElementById("aboutPreface");
        var open = box.classList.toggle("clamp") === false;
        more.textContent = open ? tx("कम दिखाएँ", "Show less") : tx("और पढ़ें", "Read more");
      });
    }
    if (prefaceCache.hasOwnProperty(book.file)) { show(prefaceCache[book.file]); return; }
    fetch(book.contentHref || book.href, { headers: { Range: "bytes=0-98303" } }).then(function (res) {
      if (!res.ok) throw new Error("fetch failed");
      return res.text();
    }).then(function (text) {
      var cut = text.lastIndexOf("</p>");
      var pf = null;
      try { pf = extractPreface(cut > 0 && text.length >= 98000 ? text.slice(0, cut + 4) : text); } catch (e) {}
      prefaceCache[book.file] = pf;
      show(pf);
    }).catch(function () { prefaceCache[book.file] = null; });
  }

  function genBlurb(book) {
    if (book.description) return esc(book.description);
    var meta = book.categoryMetas[0];
    var source = book.isGitaPress
      ? "गीता प्रेस की प्रामाणिक शैली में प्रकाशित"
      : "सुधी पाठकों के लिए सुलभ कराया गया";
    return "इस ग्रंथ का विषय — " + meta.hi + " — सनातन धर्म की समृद्ध परम्परा का अंग है। " +
      (book.author ? esc(book.author) + " द्वारा प्रस्तुत, " : "") + source + " यह संस्करण सरल एवं सुगम पठन के लिए तैयार किया गया है।";
  }

  /* ---------------- table of contents ----------------
     The book page's विषय सूची mirrors the reader's own chapter list (buildReaderBook), so
     every entry opens in the in-app reader -- the chapter at /read/<slug>/<n>, and a
     Sub-Heading inside it at /read/<slug>/<n>?a=<anchor> -- instead of the raw .html file.
     The parsed book goes into readerCache, so opening the reader afterwards is instant. */
  /* Pages are flat in reader.chapters; the contents show them grouped by the chapter they were
     cut from -- the chapter's first page is the group header, its Sub-Heading pages are the
     children. Returns [{idx, subIdx:[page indexes]}]. */
  function groupPages(pages) {
    var groups = [];
    pages.forEach(function (pg, i) {
      if (!pg.isSub || !groups.length) groups.push({ idx: i, subIdx: [] });
      else groups[groups.length - 1].subIdx.push(i);
    });
    return groups;
  }

  function tocLink(href, text) {
    return '<a href="' + href + '">' + esc(text) + '</a>';
  }

  function renderTOCList(book, chapters) {
    if (!chapters.length) return '<div class="empty-state small">इस पुस्तक की विषय-सूची उपलब्ध नहीं है।</div>';
    function deeper(pg, i, level) {
      return (pg.subs || []).map(function (sb) {
        return '<li class="toc-item toc-level-' + level + '">' + tocLink(readPath(book, i) + "?a=" + encodeURIComponent(sb.anchorId), sb.text) + '</li>';
      }).join("");
    }
    return '<div class="toc-accordion">' + groupPages(chapters).map(function (g) {
      var head = chapters[g.idx];
      var kids = deeper(head, g.idx, 3) + g.subIdx.map(function (j) {
        return '<li class="toc-item toc-level-2">' + tocLink(readPath(book, j), chapters[j].label) + '</li>' + deeper(chapters[j], j, 3);
      }).join("");
      return '<div class="toc-section">' +
        '<div class="toc-section-header">' +
        (kids ? '<button class="toc-toggle" type="button" aria-label="विस्तार करें">▸</button>' : '<span class="toc-toggle-spacer"></span>') +
        tocLink(readPath(book, g.idx), head.label) +
        '</div>' + (kids ? '<ul class="toc-children">' + kids + '</ul>' : '') + '</div>';
    }).join("") + '</div>';
  }

  function loadTOC(book, panel) {
    var ce = cachedEntry(book);
    if (ce) { panel.innerHTML = renderTOCList(book, ce.chapters); return; }
    panel.innerHTML = '<div class="empty-state small">विषय-सूची लोड हो रही है…</div>';
    fetch(book.contentHref || book.href).then(function (res) {
      if (!res.ok) throw new Error("fetch failed");
      return res.text();
    }).then(function (htmlText) {
      var entry = cachedEntry(book) || buildReaderBook(book.id, htmlText);
      panel.innerHTML = renderTOCList(book, entry.chapters);
    }).catch(function () {
      panel.innerHTML = '<div class="empty-state small">विषय-सूची लोड नहीं हो सकी। पुस्तक खोलकर देखें।</div>';
    });
  }

  /* ---------------- in-app book reader ----------------
     Books are fetched, split into "chapters" at every <hr> (the
     universal chapter-boundary convention used across the whole library), and rendered
     one chapter at a time inside a sandboxed same-origin iframe. The iframe keeps every
     book's own master.css (with its hard-coded per-class colors) fully isolated from the
     app shell's own styles -- master.css resets bare tags like body/div/p/img, which would
     otherwise wreck the app chrome if loaded globally. */
  var READER_THEMES = ["day", "night", "sepia"];
  var readerCache = {};              // bookId -> { headHtml, chapters:[{label, html, subs}] }
  var READER_LINE_HEIGHT_MIN = 0.8, READER_LINE_HEIGHT_MAX = 2.5, READER_LINE_HEIGHT_STEP = 0.1;
  var reader = { open: false, bookId: null, book: null, headHtml: "", chapters: null, idx: 0, theme: "day", fontSize: 19, lineHeight: 1.6, expandedChapters: {}, arthHidden: false, mode: "" };

  /* Reading modes (पाठ-विधि) of a book that can be read in more than one way. The book file carries the headings of every mode, each
     tagged data-mode="<key>"; the reader keeps those of the chosen mode and drops the others before it cuts the pages (a mode that
     no element is tagged with -- "akhand" -- therefore keeps none: one page per Heading, here one per kāṇḍa). The chosen mode is
     remembered per book; bookmarks, highlights and the resume point are kept per mode, since a page number means a different place in each. */
  var READ_MODES = {
    "श्रीरामचरितमानस.html": {
      def: "book",
      modes: [
        { key: "book", label: "पुस्तक", hint: "विषय-खण्ड" },
        { key: "masa", label: "मास-पारायण", hint: "३० दिन" },
        { key: "navah", label: "नवाह्न-पारायण", hint: "९ दिन" },
        { key: "akhand", label: "अखण्ड पाठ", hint: "काण्ड-काण्ड" }
      ]
    }
  };
  function bookModes(book) { return (book && READ_MODES[book.file]) || null; }
  function getReadMode(book) {
    var m = bookModes(book);
    if (!m) return "";
    var s = readJSON(LS.readerMode, {})[book.file];
    return m.modes.some(function (k) { return k.key === s; }) ? s : m.def;
  }
  function setReadMode(book, key) {
    var all = readJSON(LS.readerMode, {});
    all[book.file] = key;
    writeJSON(LS.readerMode, all);
  }
  /* the key under which this reader's bookmarks and highlights are stored: the plain book id in the default mode (as before),
     "<id>~<mode>" in the others */
  function readerStateKey() {
    var m = bookModes(reader.book);
    return m && reader.mode && reader.mode !== m.def ? reader.bookId + "~" + reader.mode : reader.bookId;
  }
  /* a built book from the cache, if it was built for the mode now chosen */
  function cachedEntry(book) {
    var e = readerCache[book.id];
    return e && (e.mode || "") === getReadMode(book) ? e : null;
  }

  /* Per book (swith_arth books only): whether the reader last left the meaning/commentary hidden. */
  function getArthHidden(book) {
    return !!(book && book.swithArth && readJSON(LS.readerArth, {})[book.file]);
  }
  function setArthHidden(book, hidden) {
    var m = readJSON(LS.readerArth, {});
    if (hidden) m[book.file] = true; else delete m[book.file];
    writeJSON(LS.readerArth, m);
  }

  function getReaderTheme() {
    var t = localStorage.getItem(LS.readerTheme);
    return READER_THEMES.indexOf(t) !== -1 ? t : "day";
  }
  function setReaderTheme(t) {
    if (READER_THEMES.indexOf(t) === -1) t = "day";
    try { localStorage.setItem(LS.readerTheme, t); } catch (e) {}
    return t;
  }
  function getReaderFontSize() {
    var n = parseInt(localStorage.getItem(LS.readerFont), 10);
    return (n >= 12 && n <= 32) ? n : 19;
  }
  function setReaderFontSize(n) {
    n = Math.max(12, Math.min(32, n));
    try { localStorage.setItem(LS.readerFont, String(n)); } catch (e) {}
    return n;
  }
  function getReaderLineHeight() {
    var n = parseFloat(localStorage.getItem(LS.readerLineHeight));
    return (n >= READER_LINE_HEIGHT_MIN && n <= READER_LINE_HEIGHT_MAX) ? n : 1.6;
  }
  function setReaderLineHeight(n) {
    n = Math.round(Math.max(READER_LINE_HEIGHT_MIN, Math.min(READER_LINE_HEIGHT_MAX, n)) * 10) / 10;
    try { localStorage.setItem(LS.readerLineHeight, String(n)); } catch (e) {}
    return n;
  }

  /* ---- bookmarks: { [bookId]: [ {chapterIdx, label, ts} ] } ---- */
  function getAllBookmarks() { return readJSON(LS.bookmarks, {}); }
  function getBookmarks(bookId) { return getAllBookmarks()[bookId] || []; }
  function isChapterBookmarked(bookId, chapterIdx) {
    return getBookmarks(bookId).some(function (b) { return b.chapterIdx === chapterIdx; });
  }
  function toggleBookmark(bookId, chapterIdx, label) {
    var all = getAllBookmarks();
    var list = all[bookId] || [];
    var idx = list.findIndex(function (b) { return b.chapterIdx === chapterIdx; });
    if (idx !== -1) { list.splice(idx, 1); }
    else { list.push({ chapterIdx: chapterIdx, label: label, ts: Date.now() }); list.sort(function (a, b) { return a.chapterIdx - b.chapterIdx; }); }
    all[bookId] = list;
    writeJSON(LS.bookmarks, all);
    return idx === -1;
  }

  /* ---- highlights: { [bookId]: { [chapterIdx]: [ {text, ts, color} ] } } ---- */
  function getAllHighlights() { return readJSON(LS.highlights, {}); }
  function getChapterHighlights(bookId, chapterIdx) {
    var byBook = getAllHighlights()[bookId] || {};
    return byBook[chapterIdx] || [];
  }
  function addHighlightEntry(bookId, chapterIdx, text) {
    if (!text || !text.trim()) return;
    var all = getAllHighlights();
    var byBook = all[bookId] || {};
    var list = byBook[chapterIdx] || [];
    list.push({ text: text, ts: Date.now(), color: "#ffe58a" });
    byBook[chapterIdx] = list;
    all[bookId] = byBook;
    writeJSON(LS.highlights, all);
  }
  function removeHighlightEntry(bookId, chapterIdx, text) {
    var all = getAllHighlights();
    var byBook = all[bookId] || {};
    var list = byBook[chapterIdx] || [];
    var idx = list.findIndex(function (h) { return h.text === text; });
    if (idx !== -1) list.splice(idx, 1);
    byBook[chapterIdx] = list;
    all[bookId] = byBook;
    writeJSON(LS.highlights, all);
  }

  // Every book built into this library separates chapters/sections with this exact
  // marker, regardless of whatever wrapper markup (plain <p>s, or <section><div>) sits
  // around it -- so a plain string split is far more robust here than trying to
  // re-group an arbitrarily-nested DOM tree.
  function splitBookChapters(bodyHtml) {
    var raw = bodyHtml.split(/<hr\s*\/?>|<hr[^>]*\bclass=["']page-break["'][^>]*>/i);
    var chunks = raw.map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
    return chunks.length ? chunks : [bodyHtml];
  }

  // Only these top-level classes start a new reader "chapter". Sub-Heading (and its
  // variants), verse/meter labels like "Numbers", etc. are section markers *within* a
  // chapter -- they must never split it, however print pagination happened to fall, so
  // they're deliberately left out of this list (see buildReaderBook).
  var CHAPTER_LABEL_CLASSES = ["cover-Book-Name", "Heading", "Chapter-Number"];

  function stripTagsForLabel(s) {
    return s.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/\s+/g, " ").trim();
  }

  // Returns the chunk's own heading/sub-heading text, or null if it has none at all
  // (a page-break with no new section -- just a leftover print-pagination split).
  function findChapterHeading(chunkHtml) {
    for (var i = 0; i < CHAPTER_LABEL_CLASSES.length; i++) {
      // Match the class as a whole token in the attribute (bounded by quote/whitespace),
      // not just a \b-bounded substring -- otherwise a search for "Heading" also matches
      // class="Sub-Heading", since "-" isn't a word character.
      var re = new RegExp('<p[^>]*\\bclass="(?:[^"]*\\s)?' + CHAPTER_LABEL_CLASSES[i] + '(?:\\s[^"]*)?"[^>]*>([\\s\\S]*?)</p>');
      var m = chunkHtml.match(re);
      if (m) {
        var text = stripTagsForLabel(m[1]);
        if (text) return text.length > 60 ? text.slice(0, 57) + "…" : text;
      }
    }
    return null;
  }

  // The reader has its own TOC drawer, so a book's own baked-in "विषय-सूची" page
  // (in any of its hyphen/dash/space spellings) is redundant here and gets dropped.
  function isTocLabel(label) {
    return label.replace(/[\s\-–—]/g, "") === "विषयसूची";
  }

  // Sub-Heading-level markers never split a chapter (see CHAPTER_LABEL_CLASSES above),
  // but they're still real structure worth surfacing in the TOC -- nested under their
  // enclosing chapter rather than as siblings of it.
  var SUB_HEADING_CLASSES = ["Sub-Heading", "Sub-Heading-2", "Sub-Heading-3", "Sub-Heading-4"];

  // Finds every Sub-Heading-class paragraph in a (already chapter-merged) chunk of HTML,
  // gives each one a stable anchor id (reusing an existing id="" if the source already had
  // one, e.g. "Chapter_8_1"), and returns the patched HTML plus the {text, anchorId} list.
  function extractSubHeadings(html, chapterIdx) {
    var subs = [];
    var counter = 0;
    var classRe = new RegExp('\\bclass="(?:[^"]*\\s)?(?:' + SUB_HEADING_CLASSES.join("|") + ')(?:\\s[^"]*)?"');
    var idRe = /\bid="([^"]+)"/;
    var newHtml = html.replace(/<p\s+([^>]*)>([\s\S]*?)<\/p>/g, function (whole, attrs, inner) {
      if (!classRe.test(attrs)) return whole;
      var text = stripTagsForLabel(inner);
      if (!text) return whole;
      counter++;
      var idMatch = attrs.match(idRe);
      var anchorId;
      if (idMatch) {
        anchorId = idMatch[1];
      } else {
        anchorId = "rdr-sub-" + chapterIdx + "-" + counter;
        attrs = 'id="' + anchorId + '" ' + attrs;
      }
      subs.push({ text: text.length > 70 ? text.slice(0, 67) + "…" : text, anchorId: anchorId });
      return '<p ' + attrs + '>' + inner + '</p>';
    });
    return { html: newHtml, subs: subs };
  }

  /* Cuts one chapter's HTML at every <p class="Sub-Heading"> (only that level -- the
     deeper Sub-Heading-2/3/4 stay inside their page, still reachable from the contents).
     A page shorter than READER_MIN_PAGE_CHARS is never closed, so a bare Heading followed
     straight away by a Sub-Heading, or a one-line section, rides along with the next
     section rather than becoming a page of its own.
     Returns [{html, label, len}] -- label is the Sub-Heading text for pages that open with one. */
  var READER_MIN_PAGE_CHARS = 800;
  var READER_LAYOUT = 2;   // 1 = one page per chapter (old), 2 = pages cut at Sub-Headings
  function splitAtSubHeadings(html) {
    var re = /<p\b[^>]*\bclass="(?:[^"]*\s)?Sub-Heading(?:\s[^"]*)?"[^>]*>/g;
    var starts = [], m;
    while ((m = re.exec(html))) starts.push(m.index);
    if (!starts.length) return [{ html: html, label: null, len: stripTagsForLabel(html).length }];
    var segs = [{ html: html.slice(0, starts[0]), label: null }];
    starts.forEach(function (st, k) {
      var seg = html.slice(st, k + 1 < starts.length ? starts[k + 1] : html.length);
      var inner = seg.match(/<p[^>]*>([\s\S]*?)<\/p>/);
      var text = inner ? stripTagsForLabel(inner[1]) : "";
      segs.push({ html: seg, label: text.length > 60 ? text.slice(0, 57) + "…" : text });
    });
    var pages = [];
    var cur = null;
    /* a title page (cover-Book-Name) that has no Heading of its own and is followed by Sub-Headings is a page by itself, however
       short: it must not ride along with the first Sub-Heading section (books without any Heading paragraph) */
    segs[0].cover = /\bclass="cover-Book-Name\b/.test(segs[0].html) && !/\bclass="Heading\b/.test(segs[0].html);
    segs.forEach(function (seg) {
      seg.len = stripTagsForLabel(seg.html).length;
      if (cur && cur.cover) { pages.push(cur); cur = null; }
      /* a Sub-Heading marked data-own-page="1" (the Ramcharitmanas' Book mode) always opens a page of its own, however short the page before it;
         only the part of the chapter before its first Sub-Heading (the title and the Heading) is not closed for it */
      if (cur && seg.label && cur.label && /^<p[^>]*data-own-page="1"/.test(seg.html)) { pages.push(cur); cur = null; }
      if (cur && cur.len >= READER_MIN_PAGE_CHARS) { pages.push(cur); cur = null; }
      if (!cur) { cur = { html: seg.html, label: seg.label, len: seg.len, cover: seg.cover }; return; }
      cur.html += seg.html;
      cur.len += seg.len;
      if (!cur.label) cur.label = seg.label;
    });
    if (cur) pages.push(cur);
    // Whatever opened the chapter before its first Sub-Heading is the chapter's own page.
    pages.forEach(function (pg, i) { if (i === 0) pg.label = null; });
    return pages.filter(function (pg) { return pg.len > 0 || pg.html.indexOf("<img") !== -1; });
  }

  /* A book whose headings are not separated by page-break markers (e.g. one long run of
     paragraphs with Heading paragraphs in it) still gets one reader page per Heading: the
     chunk is cut at every Heading / Chapter-Number / Book-Name paragraph. A cut-off piece
     that is only a title (a Heading straight followed by another) rides along with the next
     piece so a two-line title never becomes a page of its own. */
  /* Bhajan books (भजन-संग्रह): every bhajan is a paragraph carrying id="bhajan_<section>_<no>".
     Each bhajan is its own reader page, whatever its length (no minimum-size merging). A
     Sub-Heading sitting just above a bhajan's number ("स्तुति", "नाम" ...) opens that bhajan's
     page rather than closing the previous one. The first bhajan of a chapter stays on the
     chapter's own page, with the section Heading. Returns null when the chapter has none. */
  var BHAJAN_ID_RE = /<p\b[^>]*\bid="bhajan_[^"]*"[^>]*>/g;
  function bhajanLabel(html) {
    var num = html.match(/<p\b[^>]*\bid="bhajan_\d+_(\d+)"[^>]*>/);
    var NUM_DIGITS = "०१२३४५६७८९";
    var no = num ? num[1].replace(/\d/g, function (d) { return NUM_DIGITS.charAt(+d); }) : "";
    var first = html.match(/<p\b[^>]*\bclass="(?:[^"]*\s)?Shlok(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/p>/);
    var line = first ? stripTagsForLabel(first[1]) : "";
    var label = (no ? no + ". " : "") + line;
    return label.length > 60 ? label.slice(0, 57) + "…" : label;
  }
  function splitAtBhajans(html) {
    var starts = [], m;
    BHAJAN_ID_RE.lastIndex = 0;
    while ((m = BHAJAN_ID_RE.exec(html))) starts.push(m.index);
    if (!starts.length) return null;
    var cuts = starts.slice(1).map(function (st) {
      for (;;) {                                  // take in the Sub-Heading(s) right above it
        var before = html.slice(0, st).replace(/\s+$/, "");
        if (before.slice(-4) !== "</p>") return st;
        var ps = before.lastIndexOf("<p");
        if (ps < 0 || !/^<p\b[^>]*\bclass="(?:[^"]*\s)?Sub-Heading/.test(before.slice(ps))) return st;
        st = ps;
      }
    });
    var edges = [0].concat(cuts, [html.length]);
    var pages = [];
    for (var k = 0; k + 1 < edges.length; k++) {
      var seg = html.slice(edges[k], edges[k + 1]);
      pages.push({ html: seg, label: k === 0 ? null : bhajanLabel(seg), len: stripTagsForLabel(seg).length });
    }
    return pages.filter(function (pg) { return pg.len > 0 || pg.html.indexOf("<img") !== -1; });
  }

  var HEADING_START_RE = /<p\b[^>]*\bclass="(?:[^"]*\s)?(?:cover-Book-Name|Heading|Chapter-Number)(?:\s[^"]*)?"[^>]*>/g;
  var TITLE_ONLY_CHARS = 100;
  function splitAtHeadings(html) {
    var starts = [], m;
    HEADING_START_RE.lastIndex = 0;
    while ((m = HEADING_START_RE.exec(html))) starts.push(m.index);
    // Whatever sits between the page break and the chunk's first Heading (an invocation line,
    // verses, a picture) belongs to that Heading, exactly as before -- so the first cut is
    // at the SECOND heading, never at the first.
    if (starts.length < 2) return [html];
    var cuts = [0].concat(starts.slice(1));
    var pieces = cuts.map(function (st, k) { return html.slice(st, k + 1 < cuts.length ? cuts[k + 1] : html.length); });
    var out = [], carry = "";
    pieces.forEach(function (pc, k) {
      pc = carry + pc;
      carry = "";
      var txt = stripTagsForLabel(pc);
      if (k < pieces.length - 1 && txt.length < TITLE_ONLY_CHARS && pc.indexOf("<img") === -1) { carry = pc; return; }
      if (txt.length || pc.indexOf("<img") !== -1) out.push(pc);
    });
    // A title-only leftover at the very end stays on the page before it, as it always did.
    if (carry) { if (out.length) out[out.length - 1] += carry; else out.push(carry); }
    return out.length ? out : [html];
  }

  /* a सम्बन्ध paragraph: class Sambandh, or the mark data-sambandh (साधक संजीवनी, whose paragraphs are classed Italik) */
  var SAMBANDH_START_RE = /^\s*<p\s[^>]*(?:\bclass="(?:[^"]*\s)?Sambandh(?:\s[^"]*)?"|\bdata-sambandh=)/;

  // "श्लोक-४" / "श्लोक-४–५" from the Shlok-Number lines of a सम्बन्ध-led page; falls back to
  // the opening words of the सम्बन्ध paragraph itself.
  function sambandhLabel(html) {
    var nums = [], re = /<p\s[^>]*\bclass="(?:[^"]*\s)?Shlok-Number(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/p>/g, m;
    while ((m = re.exec(html))) {
      var t = stripTagsForLabel(m[1]).replace(/^[\(\[\s]+|[\)\]\s]+$/g, "");
      if (t) nums.push(t);
    }
    if (nums.length) {
      var first = nums[0], last = nums[nums.length - 1].split(/[-–]/).pop();
      return nums.length > 1 && last && first.indexOf(last) === -1 ? first + "–" + last : first;
    }
    // Verses numbered inline at the end of their last line ("…सञ्जय॥१") -> "श्लोक-१" / "श्लोक-४–६"
    var vre = /<p\s[^>]*\bclass="(?:[^"]*\s)?(?:Shlok|Etalic|word-break)[^"]*"[^>]*>([\s\S]*?)<\/p>/g, vn = [];
    while ((m = vre.exec(html))) {
      var vm = stripTagsForLabel(m[1]).replace(/\*/g, "").match(/॥\s*([०-९]+)$/);
      if (vm) vn.push(vm[1]);
    }
    if (vn.length) return "श्लोक-" + vn[0] + (vn.length > 1 && vn[vn.length - 1] !== vn[0] ? "–" + vn[vn.length - 1] : "");
    var sm = html.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    var text = sm ? stripTagsForLabel(sm[1]) : "";
    return text.length > 60 ? text.slice(0, 57) + "…" : (text || "सम्बन्ध");
  }

  /* A chapter with no Headings or Sub-Headings inside it (the Ramcharitmanas kandas: one 1.5 MB, 6,000-paragraph,
     400,000 px-tall page) is slow to open and to scroll. Any page longer than READER_LONG_PAGE characters is
     cut into parts of about READER_PAGE_TARGET characters, always between two paragraphs and, when it can, right
     after a numbered unit (a doha: "... ॥ ३६॥"). The parts are named by the numbers they hold ("दोहा ३७–७२"),
     or "भाग N". Returns null when the page is short enough. */
  var READER_LONG_PAGE = 60000, READER_PAGE_TARGET = 40000;
  var UNIT_END_RE = /॥\s*[०-९0-9]+\s*(?:\([^)<]{0,6}\))?\s*॥?\s*(?:<[^>]*>\s*)*$/;
  var UNIT_NUM_RE = /(?:दो०|सो०)[^॥]{0,400}?॥\s*([०-९0-9]+)/g;     // the number that closes a doha / sortha
  function splitLongPage(html) {
    if (html.length <= READER_LONG_PAGE) return null;
    /* A page that is deliberately one unit (a Heading or Sub-Heading carrying data-whole-page="1" -- the Ramcharitmanas'
       मासपारायण विश्राम, one page each) is never cut into parts, however long it is. */
    if (html.indexOf('data-whole-page="1"') !== -1) return null;
    var re = /<\/p>/g, m, cuts = [], last = 0;
    var HEAD_P = /^<p\b[^>]*\bclass="(?:[^"]*\s)?(?:Heading|Sub-[Hh]ead|Chapter-Heading|Main-Heading|Book-Title)/;
    while ((m = re.exec(html))) {
      var end = m.index + 4, acc = end - last;
      if (acc < READER_PAGE_TARGET) continue;
      /* never cut straight after a heading (a Sub-head-2 would be left alone at the foot of one part and its text on the next) ... */
      var pStart = html.lastIndexOf("<p", m.index);
      if (pStart >= 0 && HEAD_P.test(html.slice(pStart, pStart + 300))) continue;
      /* ... and cut gladly straight before one: the next part then opens with its heading */
      var nextP = html.indexOf("<p", end), beforeHeading = nextP >= 0 && HEAD_P.test(html.slice(nextP, nextP + 300));
      // (tags stripped first: a doha's number sits in its own <span> now, between the ॥ and the digits)
      if (acc >= READER_LONG_PAGE || beforeHeading || UNIT_END_RE.test(html.slice(Math.max(last, end - 400), m.index).replace(/<[^>]+>/g, ""))) { cuts.push(end); last = end; }
    }
    if (!cuts.length) return null;
    if (html.length - cuts[cuts.length - 1] < READER_PAGE_TARGET * 0.3) cuts.pop();      // no tiny last part
    if (!cuts.length) return null;
    var edges = [0].concat(cuts, [html.length]), parts = [];
    for (var k = 0; k + 1 < edges.length; k++) {
      var seg = html.slice(edges[k], edges[k + 1]), text = stripTagsForLabel(seg), nums = [], nm;
      UNIT_NUM_RE.lastIndex = 0;
      while ((nm = UNIT_NUM_RE.exec(text))) nums.push(nm[1]);
      var label = "भाग " + (k + 1);
      if (nums.length) label = "दोहा " + nums[0] + (nums[nums.length - 1] !== nums[0] ? "–" + nums[nums.length - 1] : "");
      parts.push({ html: seg, label: label, len: text.length });
    }
    return parts;
  }

  /* The name of a later part of a long page: the Sub-Heading whose section the cut falls in, plus "(भाग N)" -- "महाभारतमें ... प्रसङ्ग (भाग 2)".
     A part that opens with a Sub-Heading of its own is simply named after it. fullHtml is the whole page, starts[] where each part begins in it,
     pi the part, partHtml its html, fallback the page's own name (used when no Sub-Heading precedes the cut). */
  function continuationLabel(fullHtml, starts, pi, partHtml, fallback) {
    var SUB = /<p\b[^>]*\bclass="(?:[^"]*\s)?Sub-Heading(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/p>/g;
    function clip(t) { return t.length > 60 ? t.slice(0, 57) + "…" : t; }
    var own = /^\s*<p\b[^>]*\bclass="(?:[^"]*\s)?Sub-Heading(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/p>/.exec(partHtml);
    if (own) { var ot = stripTagsForLabel(own[1]); if (ot) return clip(ot); }
    var before = fullHtml.slice(0, starts[pi]), m, base = null, basePos = -1;
    while ((m = SUB.exec(before))) { var t = stripTagsForLabel(m[1]); if (t) { base = t; basePos = m.index; } }
    if (base === null) return (fallback || "") + " (भाग " + (pi + 1) + ")";
    var k = 1;
    for (var j = 1; j <= pi; j++) if (starts[j] > basePos) k++;
    return clip(base) + " (भाग " + k + ")";
  }

  function buildReaderBook(bookId, htmlText) {
    /* No code from a book ever reaches the page: scripts, "on..." attributes, javascript: links, frames, forms and comments are
       taken out here, before anything is cut into pages (swadhyay-code-guard.js). If that file failed to load, no book opens. */
    var doc = window.SwadhyayCodeGuard.clean(new DOMParser().parseFromString(htmlText, "text/html"));
    /* a book with reading modes: keep the headings of the chosen mode, drop those of the others (see READ_MODES) */
    var readMode = getReadMode(BOOKS_BY_ID[bookId]);
    if (readMode) {
      Array.prototype.slice.call(doc.querySelectorAll("[data-mode]")).forEach(function (n) {
        if (n.getAttribute("data-mode") !== readMode) n.parentNode.removeChild(n);
      });
    }
    /* master.css is the only stylesheet of the books: the <style> blocks some of them carry in their own head (page width, fonts, a colour for one
       class ...) are not used by the reader */
    if (doc.head) Array.prototype.slice.call(doc.head.querySelectorAll("style")).forEach(function (n) { n.parentNode.removeChild(n); });
    var headHtml = doc.head ? doc.head.innerHTML : "";
    /* Every book links its stylesheet as ../../master.css, which only resolves to the site root when the book is
       served from the site. From a CDN folder that path would land on the CDN, so point it back at the site. */
    if (CDN_BOOKS) headHtml = headHtml.replace(/(["'])(?:\.\.\/)+master\.css/g, function (m, q) { return q + new URL("master.css", document.baseURI).href; });
    /* the admin's custom stylesheet for book text (admin panel -> CSS editor), after the book's own styles */
    if (SITE_STATE.css && SITE_STATE.css.books) headHtml += "<style>" + SITE_STATE.css.books.replace(/<\/(?=style)/gi, "<\\/") + "</style>";
    var bodyHtml = doc.body ? doc.body.innerHTML : "";
    var rawChunks = splitBookChapters(bodyHtml);

    /* "Legacy" chapter numbers (one chapter per page-break chunk, before pages were cut at
       Headings / Sub-Headings) are still what an old bookmark, highlight or resume point
       refers to, so every chunk remembers which legacy chapter it came from. */
    var rawLegacy = [], legacyCount = 0, sawLegacyHeading = false;
    rawChunks.forEach(function (html, r) {
      var h = findChapterHeading(html);
      if (h && isTocLabel(h)) { rawLegacy[r] = -1; return; }
      if (h) { legacyCount++; sawLegacyHeading = true; }
      else if (!(sawLegacyHeading && legacyCount)) legacyCount++;
      rawLegacy[r] = legacyCount - 1;
    });

    var chunks = [];
    rawChunks.forEach(function (html, r) {
      if (rawLegacy[r] === -1) return;           // the book's own built-in contents page
      splitAtHeadings(html).forEach(function (piece) { chunks.push({ html: piece, legacy: rawLegacy[r] }); });
    });

    var chapters = [];
    var sawRealHeading = false;
    var lastHeadingLabel = "";
    chunks.forEach(function (chunk) {
      var html = chunk.html;
      var heading = findChapterHeading(html);
      if (heading && isTocLabel(heading)) return;

      if (heading) {
        chapters.push({ html: html, label: heading, legacy: chunk.legacy });
        lastHeadingLabel = heading;
        sawRealHeading = true;
      } else if (sawRealHeading && chapters.length && SAMBANDH_START_RE.test(html)) {
        // A page break placed right before a "सम्बन्ध—" paragraph is a deliberate section
        // start (one per verse group in साधक-संजीवनी), not a print-pagination leftover: it
        // becomes its own page, listed under the chapter above and named after its श्लोक numbers.
        chapters.push({ html: html, label: sambandhLabel(html), parentLabel: lastHeadingLabel, sub: true, legacy: chunk.legacy });
      } else if (sawRealHeading && chapters.length) {
        // No heading here -- just a leftover page-break inside the chapter above
        // (e.g. print-pagination remnants), so fold it into that chapter instead of
        // spawning a spurious, unlabelled "पृष्ठ N" entry of its own.
        chapters[chapters.length - 1].html += html;
      } else {
        // Nothing headed has appeared yet (or this book has no headings anywhere) --
        // keep the old per-page fallback so headless books still paginate sensibly.
        // the book's own title page (class cover-… / Book-Title) is named as such, not "पृष्ठ 1"
        var isTitlePage = !chapters.length && /class="(?:[^"]*\s)?(?:cover-|Main-Heading|Book-Title)/.test(html);
        chapters.push({ html: html, label: isTitlePage ? "शीर्षक पृष्ठ" : "पृष्ठ " + (chapters.length + 1), legacy: chunk.legacy });
      }
    });

    /* Each chapter is then cut into reader pages at every Sub-Heading, so a long chapter is
       a run of short pages instead of one endless scroll. The books themselves stay as they
       are -- this only changes how the reader slices them. */
    var pages = [], legacyFirst = [], legacyPieces = [];
    /* l2First / l2Pieces: where each page of the previous layout (cut at Sub-Headings only,
       READER_LAYOUT 2) went, so saved positions in a bhajan book can be carried over. */
    var l2First = [], l2Pieces = [], l2Count = 0, hasBhajans = false, hasLongSplit = false;
    chapters.forEach(function (ch) {
      var bhajanPages = splitAtBhajans(ch.html);
      var l2 = bhajanPages ? splitAtSubHeadings(ch.html) : null, firstNew = pages.length;
      var base = bhajanPages || splitAtSubHeadings(ch.html), list = [];
      base.forEach(function (bp, bi) {                 // very long pages are cut into parts (never bhajan pages)
        var parts = bhajanPages ? null : splitLongPage(bp.html);
        if (!parts) { list.push({ html: bp.html, label: bp.label, len: bp.len, bi: bi, part: 0 }); return; }
        hasLongSplit = true;
        /* a later part of a section is named after the section: "<section name> (भाग 2)" (parts named by their doha numbers keep those) */
        var starts = [], off = 0;
        parts.forEach(function (pt) { starts.push(off); off += pt.html.length; });
        parts.forEach(function (pt, pi) {
          var lab = pi === 0 ? bp.label : (/^भाग \d+$/.test(pt.label) ? continuationLabel(bp.html, starts, pi, pt.html, bp.label || ch.label) : pt.label);
          list.push({ html: pt.html, label: lab, len: pt.len, bi: bi, part: pi });
        });
      });
      var l2Map = {};
      list.forEach(function (piece, j) {
        var extracted = extractSubHeadings(piece.html, pages.length);
        var subs = extracted.subs;
        // A sub page opens with its own Sub-Heading, which is already the page's label.
        if (j > 0 && piece.part === 0 && subs.length) subs = subs.slice(1);
        if (bhajanPages) { subs = []; hasBhajans = true; }
        pages.push({
          html: extracted.html,
          label: j === 0 ? ch.label : piece.label,
          parentLabel: ch.parentLabel || ch.label,
          legacy: ch.legacy,
          isSub: j > 0 || !!ch.sub,
          subs: subs
        });
        var L = ch.legacy;
        if (legacyFirst[L] === undefined) legacyFirst[L] = pages.length - 1;
        (legacyPieces[L] = legacyPieces[L] || []).push({ idx: pages.length - 1, len: piece.len });
        if (!bhajanPages) (l2Map[piece.bi] = l2Map[piece.bi] || []).push({ idx: pages.length - 1, len: piece.len });
      });
      if (!bhajanPages) {                              // each layout-2 page -> the page(s) it became
        base.forEach(function (bp, bi) { l2First[l2Count] = l2Map[bi][0].idx; l2Pieces[l2Count] = l2Map[bi]; l2Count++; });
      }
      if (bhajanPages) {
        // old page -> the bhajan pages that overlap it (by running text length)
        var newEnds = [], acc = 0;
        bhajanPages.forEach(function (bp, q) { acc += bp.len; newEnds.push({ idx: firstNew + q, from: acc - bp.len, to: acc }); });
        var oldAcc = 0;
        l2.forEach(function (op) {
          var a = oldAcc, b = oldAcc + op.len, hits = [];
          oldAcc = b;
          newEnds.forEach(function (ne) {
            var ov = Math.min(b, ne.to) - Math.max(a, ne.from);
            if (ov > 0 || (op.len === 0 && ne.from <= a && a < ne.to)) hits.push({ idx: ne.idx, len: Math.max(ov, 0) });
          });
          if (!hits.length) hits.push({ idx: firstNew, len: 0 });
          l2First[l2Count] = hits[0].idx;
          l2Pieces[l2Count] = hits;
          l2Count++;
        });
      }
    });
    var entry = { headHtml: headHtml, chapters: pages, legacyFirst: legacyFirst, legacyPieces: legacyPieces,
      l2First: l2First, l2Pieces: l2Pieces, layout: hasBhajans ? 3 : hasLongSplit ? 4 : READER_LAYOUT, mode: readMode };
    readerCache[bookId] = entry;
    return entry;
  }

  /* Saved bookmarks, highlights and the resume point are keyed by page number. Before the
     reader cut chapters at Sub-Headings (layout 1) a "page" was a whole chapter, so those
     numbers are re-pointed once per book at the page that now holds the same spot. */
  function migrateReaderLayout(bookId, entry) {
    if (bookModes(BOOKS_BY_ID[bookId])) return;        // a book with reading modes keeps its positions per mode (see READ_MODES)
    var done = readJSON(LS.readerLayout, {});
    var layoutTarget = entry.layout || READER_LAYOUT;      // 3 = one page per bhajan (भजन-संग्रह); 4 = very long pages cut into parts
    if (done[bookId] === layoutTarget) return;
    // saved positions already in layout 2 (cut at Sub-Headings) move from there, older ones from the chapters
    var fromL2 = (layoutTarget === 3 || layoutTarget === 4) && done[bookId] === 2;
    var first = fromL2 ? entry.l2First : entry.legacyFirst, pieces = fromL2 ? entry.l2Pieces : entry.legacyPieces;

    var reads = getReads();
    var r = reads[bookId];
    if (r && typeof r.lastChapter === "number" && pieces[r.lastChapter]) {
      var list = pieces[r.lastChapter];
      var total = list.reduce(function (n, p) { return n + p.len; }, 0) || 1;
      var target = (r.scrollPct || 0) * total, acc = 0, hit = list[list.length - 1], within = 1;
      for (var k = 0; k < list.length; k++) {
        if (target <= acc + list[k].len || k === list.length - 1) { hit = list[k]; within = list[k].len ? Math.min(1, (target - acc) / list[k].len) : 0; break; }
        acc += list[k].len;
      }
      r.lastChapter = hit.idx;
      r.scrollPct = Math.max(0, within);
      setReads(reads);
    }

    var marks = getAllBookmarks();
    if (marks[bookId] && marks[bookId].length) {
      var seen = {};
      marks[bookId] = marks[bookId].map(function (b) {
        return typeof first[b.chapterIdx] === "number" ? { chapterIdx: first[b.chapterIdx], label: b.label, ts: b.ts } : null;
      }).filter(function (b) {
        if (!b || seen[b.chapterIdx]) return false;
        seen[b.chapterIdx] = true;
        return true;
      }).sort(function (a, b) { return a.chapterIdx - b.chapterIdx; });
      writeJSON(LS.bookmarks, marks);
    }

    var hl = getAllHighlights();
    var old = hl[bookId];
    if (old) {
      var moved = {};
      Object.keys(old).forEach(function (key) {
        var plist = pieces[key];
        if (!plist || !plist.length) return;
        (old[key] || []).forEach(function (h) {
          var dest = plist[0].idx;
          for (var k = 0; k < plist.length; k++) {
            if (stripTagsForLabel(entry.chapters[plist[k].idx].html).indexOf(h.text) !== -1) { dest = plist[k].idx; break; }
          }
          (moved[dest] = moved[dest] || []).push(h);
        });
      });
      hl[bookId] = moved;
      writeJSON(LS.highlights, hl);
    }

    done[bookId] = layoutTarget;
    writeJSON(LS.readerLayout, done);
  }

  /* ---------------- search within the open book ----------------
     Each reader page's text is matched forgivingly (case, zero-width joiners and the visarga/colon spelling are
     ignored). A result is (page, nth occurrence on that page); the page's iframe later re-runs the same match on
     its own DOM (__readerFindLocate) to find and mark exactly that occurrence. */
  var FIND_SKIP_TAGS = { SCRIPT: 1, STYLE: 1, BUTTON: 1, NOSCRIPT: 1, TEMPLATE: 1 };
  var FIND_COMBINING_RE = /[ऀ-ःऺ-ॏ॑-ॗॢॣ]/;
  var FIND_BATCH = 200;
  var findTpl = null;

  function findTextEligible(node) {
    for (var p = node.parentNode; p && p.nodeType === 1; p = p.parentNode) {
      if (FIND_SKIP_TAGS[p.nodeName] || (p.classList && p.classList.contains("rdr-bar"))) return false;
    }
    return true;
  }

  // All the text under root as one string, plus where each text node starts inside it.
  function findCollect(doc, root) {
    var walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
    var segs = [], parts = [], len = 0, n;
    while ((n = walker.nextNode())) {
      if (!findTextEligible(n)) continue;
      var v = n.nodeValue;
      segs.push({ node: n, start: len });
      parts.push(v);
      len += v.length;
    }
    return { raw: parts.join(""), segs: segs };
  }

  // Lower-cases, drops zero-width characters, maps visarga to ":" (the books often spell it "दु:ख"), splits
  // precomposed nukta letters and collapses whitespace. map[i] = index in `str` that normalised char i came from.
  function findNorm(str, wantMap) {
    var out = [], map = wantMap ? [] : null, lastSpace = false;
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i), r;
      if (code === 0xAD || (code >= 0x200B && code <= 0x200D) || code === 0x2060 || code === 0xFEFF) continue;
      if (code === 32 || (code >= 9 && code <= 13) || code === 0xA0) {
        if (lastSpace) continue;
        lastSpace = true; r = " ";
      } else {
        lastSpace = false;
        if (code < 128) r = (code >= 65 && code <= 90) ? String.fromCharCode(code + 32) : str.charAt(i);
        else if (code === 0x0903) r = ":";
        else if (code >= 0x0900 && code <= 0x097F && !(code >= 0x0958 && code <= 0x095F)) r = str.charAt(i);
        else r = str.charAt(i).toLowerCase().normalize("NFD");
      }
      out.push(r);
      if (map) for (var k = 0; k < r.length; k++) map.push(i);
    }
    return { text: out.join(""), map: map };
  }

  // Non-overlapping occurrences of query in raw, as [start, end) offsets into raw.
  function findMatches(raw, query) {
    var nq = findNorm(query).text.trim();
    if (nq.length < 2) return [];
    var nr = findNorm(raw, true), hay = nr.text, map = nr.map, res = [], p = 0;
    while ((p = hay.indexOf(nq, p)) !== -1) {
      var e = map[p + nq.length - 1] + 1;
      // a match that stops before a vowel sign / anusvara / virama would leave it dangling outside the highlight
      while (e < raw.length && FIND_COMBINING_RE.test(raw.charAt(e))) e++;
      res.push({ s: map[p], e: e });
      p += nq.length;
    }
    return res;
  }

  function findChapterRaw(ch) {
    if (typeof ch._raw === "string") return ch._raw;
    if (!findTpl) findTpl = document.createElement("template");
    findTpl.innerHTML = ch.html;
    ch._raw = findCollect(document, findTpl.content).raw;
    findTpl.innerHTML = "";
    return ch._raw;
  }

  // Wraps raw[s, e) in <mark class="rdr-find"> (one per text node it spans); returns the first mark.
  function findMark(doc, segs, s, e) {
    var hit = [], first = null, i;
    for (i = 0; i < segs.length; i++) {
      var a = segs[i].start, b = a + segs[i].node.nodeValue.length;
      if (b <= s) continue;
      if (a >= e) break;
      hit.push({ node: segs[i].node, from: Math.max(s, a) - a, to: Math.min(e, b) - a });
    }
    for (i = hit.length - 1; i >= 0; i--) {     // last first, so splitting never shifts a pending offset
      var t = hit[i], node = t.node;
      if (t.to < node.nodeValue.length) node.splitText(t.to);
      var mid = t.from > 0 ? node.splitText(t.from) : node;
      var mk = doc.createElement("mark");
      mk.className = "rdr-find";
      mid.parentNode.insertBefore(mk, mid);
      mk.appendChild(mid);
      first = mk;
    }
    return first;
  }

  window.__readerFindLocate = function (doc, n) {
    var f = reader.find;
    if (!reader.open || !f || !f.query) return null;
    var col = findCollect(doc, doc.body);
    var hits = findMatches(col.raw, f.query);
    if (!hits.length) return null;
    var h = hits[Math.min(n, hits.length - 1)];
    return findMark(doc, col.segs, h.s, h.e);
  };

  function readerPageLabel(ch) { return ch.isSub ? ch.parentLabel + " › " + ch.label : ch.label; }

  function readerFindSnippet(raw, s, e) {
    var a = Math.max(0, s - 36), b = Math.min(raw.length, e + 70);
    while (a < s && FIND_COMBINING_RE.test(raw.charAt(a))) a++;
    while (b < raw.length && FIND_COMBINING_RE.test(raw.charAt(b))) b++;
    function sp(x) { return esc(x.replace(/\s+/g, " ")); }
    return (a > 0 ? "…" : "") + sp(raw.slice(a, s)) + "<mark>" + sp(raw.slice(s, e)) + "</mark>" + sp(raw.slice(e, b)) + (b < raw.length ? "…" : "");
  }

  function readerFindStatus(st) {
    var el = document.getElementById("readerFindStatus"), more = document.getElementById("readerFindMore");
    if (!el) return;
    var msg, showMore = false;
    if (!st) msg = "किसी शब्द या वाक्यांश को खोजें (कम से कम 2 अक्षर)।";
    else if (st.tooShort) msg = "कम से कम 2 अक्षर लिखें।";
    else if (st.running) msg = "खोज रहे हैं… " + Math.round(100 * st.next / reader.chapters.length) + "%" + (st.results.length ? " · " + st.results.length + " परिणाम" : "");
    else if (!st.results.length) msg = "“" + st.query + "” के लिए कोई परिणाम नहीं मिला।";
    else if (st.next >= reader.chapters.length) msg = st.results.length + " परिणाम";
    else { msg = "पहले " + st.results.length + " परिणाम दिखाए गए हैं।"; showMore = true; }
    el.textContent = msg;
    if (more) more.hidden = !showMore;
  }

  function readerFindRender(st, reset) {
    var ul = document.getElementById("readerFindResults");
    if (!ul) return;
    if (reset) { ul.innerHTML = ""; st.rendered = 0; }
    var html = "", total = reader.chapters.length;
    for (var i = st.rendered; i < st.results.length; i++) {
      var r = st.results[i], ch = reader.chapters[r.idx];
      html += '<li class="reader-find-item" data-i="' + i + '" tabindex="0" role="button">' +
        '<div class="reader-find-meta">' + esc(readerPageLabel(ch)) + ' <span>· ' + (r.idx + 1) + ' / ' + total + '</span></div>' +
        '<div class="reader-find-snippet">' + readerFindSnippet(ch._raw, r.s, r.e) + '</div></li>';
    }
    st.rendered = st.results.length;
    if (html) ul.insertAdjacentHTML("beforeend", html);
    readerFindStatus(st);
  }

  // Scans pages in short time slices (so the UI stays responsive) until the result limit or the end of the book.
  function readerFindScan(st) {
    var chapters = reader.chapters, bookId = reader.bookId, token = ++st.token;
    st.running = true;
    function step() {
      if (token !== st.token || reader.bookId !== bookId) return;
      var t0 = Date.now();
      while (st.next < chapters.length && st.results.length < st.limit && Date.now() - t0 < 40) {
        var i = st.next++, hits = findMatches(findChapterRaw(chapters[i]), st.query);
        for (var k = 0; k < hits.length; k++) st.results.push({ idx: i, n: k, s: hits[k].s, e: hits[k].e });
      }
      var finished = st.next >= chapters.length || st.results.length >= st.limit;
      if (finished) st.running = false;
      readerFindRender(st);
      if (!finished) setTimeout(step, 0);
    }
    step();
  }

  function readerFindSubmit(q) {
    q = (q || "").trim();
    if (reader.find) reader.find.token++;
    var ul = document.getElementById("readerFindResults");
    if (ul) ul.innerHTML = "";
    if (!q) { reader.find = null; readerFindStatus(null); return; }
    var st = { query: q, results: [], next: 0, limit: FIND_BATCH, running: false, token: 0, rendered: 0, tooShort: false };
    reader.find = st;
    if (findNorm(q).text.trim().length < 2) { st.tooShort = true; readerFindStatus(st); return; }
    readerFindScan(st);
  }

  function readerFindGo(i) {
    var st = reader.find, r = st && st.results[i];
    if (!r) return;
    readerFindClose();
    readerGo(r.idx, "find:" + r.n);
  }

  function readerFindClose() {
    var ov = document.getElementById("readerFindOverlay");
    if (ov) ov.remove();
    document.removeEventListener("keydown", readerFindKey);
  }
  function readerFindKey(e) { if (e.key === "Escape") readerFindClose(); }

  function readerFindOpen() {
    if (!reader.chapters || document.getElementById("readerFindOverlay")) return;
    closeDrawerAndSettings();
    var ov = document.createElement("div");
    ov.className = "modal-overlay reader-find-overlay";
    ov.id = "readerFindOverlay";
    ov.innerHTML =
      '<div class="modal-card reader-find-card" role="dialog" aria-modal="true" aria-label="पुस्तक में खोजें">' +
      '<button class="modal-close" id="readerFindClose" aria-label="बंद करें">✕</button>' +
      '<h3>पुस्तक में खोजें</h3>' +
      '<form class="reader-find-form" id="readerFindForm">' +
      '<input type="search" id="readerFindInput" placeholder="शब्द या वाक्यांश लिखें…" autocomplete="off" enterkeyhint="search">' +
      '<button type="submit" class="btn-primary">खोजें</button></form>' +
      '<div class="reader-find-status" id="readerFindStatus"></div>' +
      '<ul class="reader-find-results" id="readerFindResults"></ul>' +
      '<button type="button" class="btn-outline reader-find-more" id="readerFindMore" hidden>और परिणाम दिखाएँ</button>' +
      '</div>';
    document.body.appendChild(ov);

    var input = document.getElementById("readerFindInput"), list = document.getElementById("readerFindResults"), timer = null;
    ov.addEventListener("click", function (e) { if (e.target === ov) readerFindClose(); });
    document.getElementById("readerFindClose").addEventListener("click", readerFindClose);
    document.getElementById("readerFindForm").addEventListener("submit", function (e) {
      e.preventDefault();
      clearTimeout(timer);
      readerFindSubmit(input.value);
    });
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { readerFindSubmit(input.value); }, 350);
    });
    list.addEventListener("click", function (e) {
      var li = e.target.closest(".reader-find-item");
      if (li) readerFindGo(parseInt(li.getAttribute("data-i"), 10));
    });
    list.addEventListener("keydown", function (e) {
      var li = e.target.closest(".reader-find-item");
      if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); readerFindGo(parseInt(li.getAttribute("data-i"), 10)); }
    });
    document.getElementById("readerFindMore").addEventListener("click", function () {
      var st = reader.find;
      if (!st || st.running) return;
      st.limit += FIND_BATCH;
      readerFindScan(st);
    });
    document.addEventListener("keydown", readerFindKey);

    var st = reader.find;
    if (st) { input.value = st.query; readerFindRender(st, true); } else readerFindStatus(null);
    input.focus();
    input.select();
  }

  function readerBaseUrl(book) {
    /* document.baseURI (not location.href) -- this must stay anchored to the site root
       regardless of which real path the reader was opened from (e.g. /read/<slug>/2),
       since book.href is itself root-relative ("Gita Press Books/..."). Resolving against
       location.href here would instead resolve relative to that deep path and break the
       book's own <link href="../../master.css"> once carried into the reader iframe. */
    var abs = new URL(book.href, document.baseURI);
    return abs.href.replace(/[^/]*$/, "");
  }

  function readerThemeCSS() {
    return ".rdr-night{background:#fff;filter:invert(0.93) hue-rotate(180deg);}" +
      ".rdr-sepia{filter:sepia(0.55) saturate(1.15) brightness(0.98);}";
  }

  // A value written into the reader's inline script. "<" is escaped so that no text -- a page address, a highlighted passage --
  // can close the script tag and start its own.
  function scriptValue(v) {
    return JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  }

  /* The page inside the reader frame may run one script only: the reader's own, marked with a number made fresh for every page
     (Content-Security-Policy). Anything else -- even if it slipped past the clean-up of the book text -- is refused by the browser. */
  function readerNonce() {
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.prototype.map.call(bytes, function (b) { return (b + 256).toString(16).slice(1); }).join("");
  }

  // Runs inside the same-origin iframe: swipe-to-turn-page, scroll-position
  // tracking (for exact last-read-position resume), highlight re-application on load,
  // and a selection popup offering "Highlight" + "Copy". Talks back to the parent shell
  // via window.parent.__reader* (same-origin srcdoc iframes share the app's origin).
  /* the icons of the reader's play buttons are drawn, not typed: a "▶" from a font sits off-centre in its circle. The button keeps its
     text (made invisible); the triangle is placed by its centre of weight, a third of the way from its flat side. */
  var SHLOKA_ICON_CSS = ".rdr-sh-play{position:relative;padding:0;color:transparent;overflow:hidden}" +
    ".rdr-sh-play::before{content:'';position:absolute;left:50%;top:50%;width:.78em;height:.9em;margin:-.45em 0 0 -.26em;background:#fff;clip-path:polygon(0 0,100% 50%,0 100%)}" +
    ".rdr-sh-play.on::before{box-sizing:border-box;width:.72em;height:.82em;margin:-.41em 0 0 -.36em;background:none;clip-path:none;border-left:.25em solid #fff;border-right:.25em solid #fff}" +
    ".rdr-sh-play.all.on::before{width:.72em;height:.72em;margin:-.36em 0 0 -.36em;background:#fff;border:0}";
  function readerInlineScript(highlightList, restoreScrollPct, anchorId) {
    return '(function(){' +
      'var HL=' + scriptValue(highlightList) + ';' +
      'var RESTORE_PCT=' + scriptValue(restoreScrollPct || 0) + ';' +
      'var ANCHOR_ID=' + scriptValue(anchorId || null) + ';' +
      /* footnotes: the reference mark ("*", "[१]" ...) opens the note in a modal instead of the note sitting under the paragraph
         (swadhyay-footnotes.js). Done first, before the scroll position is restored, since it hides the notes. */
      '(function(){try{if(parent.SwadhyayFootnotes)parent.SwadhyayFootnotes.init(document);}catch(err){}})();' +
      /* verse lines that never break: a line wider than its column has its type shrunk to fit (swadhyay-verse-fit.js) */
      '(function(){try{if(parent.SwadhyayVerseFit)parent.SwadhyayVerseFit.init(document);}catch(err){}})();' +
      /* Gita shlokas that have a recording get a small play button after the shloka number
         (swadhyay-shloka-audio.js lists them by their anchor id; this is a no-op for every other book) */
      'var SHA=' + scriptValue(window.SwadhyayShlokaAudio && reader.book && SHLOKA_AUDIO_BOOKS[reader.book.file] ? window.SwadhyayShlokaAudio.anchors() : {}) + ';' +
      '(function(){try{var P=parent.SwadhyayShlokaAudio;if(!P)return;var ids=Object.keys(SHA),btns={},any=false;' +
      'var st=document.createElement("style");' +
      'st.textContent=".rdr-sh-play{display:inline-flex;align-items:center;justify-content:center;width:1.9em;height:1.9em;margin-left:.7em;border:0;border-radius:50%;background:#8f1a12;color:#fff;font-size:.6em;line-height:1;vertical-align:middle;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.3)}.rdr-sh-play.on{background:#176b3d}" + ' + scriptValue(SHLOKA_ICON_CSS) + ';' +
      'document.head.appendChild(st);' +
      'ids.forEach(function(id){var el=document.getElementById(id);if(!el)return;any=true;' +
      'var b=document.createElement("button");b.type="button";b.className="rdr-sh-play";b.setAttribute("aria-label","श्लोक सुनें");b.textContent="▶";' +
      'b.addEventListener("click",function(ev){ev.stopPropagation();P.play(SHA[id]);});' +
      'b.addEventListener("mousedown",function(ev){ev.stopPropagation();});' +
      'el.appendChild(b);btns[id]=b;});' +
      'if(any)P.onState(function(k){ids.forEach(function(id){var b=btns[id];if(!b)return;var on=SHA[id]===k;b.classList.toggle("on",on);b.textContent=on?"❚❚":"▶";});},"reader");' +
      'if(any)window.addEventListener("pagehide",function(){try{P.onState(function(){},"reader");}catch(e){}});' +
      '}catch(err){}})();' +
      /* any verse or mantra the book marks with data-audio="<mp3 path>" gets the same play button (any book) */
      '(function(){try{var P=parent.SwadhyayShlokaAudio;if(!P)return;var els=[].slice.call(document.querySelectorAll("[data-audio]"));if(!els.length)return;var bt=[];' +
      'var st=document.createElement("style");' +
      'st.textContent=".rdr-sh-play{display:inline-flex;align-items:center;justify-content:center;width:1.9em;height:1.9em;margin-left:.7em;border:0;border-radius:50%;background:#8f1a12;color:#fff;font-size:.6em;line-height:1;vertical-align:middle;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.3)}.rdr-sh-play.on{background:#176b3d}p.audio-play{text-align:center;margin:1em 0}p.audio-play .rdr-sh-play{font-size:.8em}" + ' + scriptValue(SHLOKA_ICON_CSS) + ';' +
      'document.head.appendChild(st);' +
      'els.forEach(function(el){var src=el.getAttribute("data-audio"),aid=el.getAttribute("data-audio-id");' +
      'try{var tk=aid&&parent.SwadhyayAudio&&parent.SwadhyayAudio.byId&&parent.SwadhyayAudio.byId(aid);if(tk&&tk.src)src=tk.src;}catch(err){}' +
      'var b=document.createElement("button");b.type="button";b.className="rdr-sh-play";b.setAttribute("aria-label","सुनें");b.textContent="▶";' +
      'b.addEventListener("click",function(ev){ev.stopPropagation();picked=bt.map(function(x){return x[1];}).indexOf(b);P.play(src);});b.addEventListener("mousedown",function(ev){ev.stopPropagation();});' +
      'el.appendChild(b);bt.push([src,b]);});' +
      /* a "play all" button on the page title, for pages with two or more recordings */
      'var picked=-1,all=null,head=document.querySelector("h1,h2,h3,p.Heading,p.Sub-Heading"),mine=false;' +
      'if(bt.length>1&&P.playAll){all=document.createElement("button");all.type="button";all.className="rdr-sh-play all";' +
      'all.addEventListener("click",function(ev){ev.stopPropagation();mine=true;P.playAll(bt.map(function(x){return x[0];}));});' +
      'all.addEventListener("mousedown",function(ev){ev.stopPropagation();});' +
      'if(head)head.appendChild(all);else{var w=document.createElement("p");w.className="audio-play";w.appendChild(all);document.body.insertBefore(w,document.body.firstChild);}}' +
      'function showAll(){if(!all)return;var on=P.playingAll();all.classList.toggle("on",on);all.textContent=on?"■":"▶";' +
      'all.title=on?"रोकें":"सभी सुनें";all.setAttribute("aria-label",all.title);}' +
      'showAll();' +
      'P.onState(function(k){var at=P.playingAt?P.playingAt():-1;bt.forEach(function(x,i){var on=x[0]===k&&(at<0?(picked<0||bt[picked][0]!==k||i===picked):i===at);x[1].classList.toggle("on",on);x[1].textContent=on?"❚❚":"▶";' +
      /* while playing all, keep the verse or paragraph being read in view (from its first line if it is taller than the screen) */
      'if(on&&P.playingAll&&P.playingAll()){var p=x[1].parentNode;p.scrollIntoView({block:p.offsetHeight<window.innerHeight?"center":"start",behavior:"smooth"});}});showAll();},"reader-mantra");' +
      'window.addEventListener("pagehide",function(){try{if(mine&&P.playingAll())P.stop();P.onState(function(){},"reader-mantra");}catch(e){}});' +
      '}catch(err){}})();' +
      'var sx=0,sy=0,t0=0;' +
      'document.addEventListener("touchstart",function(e){var t=e.touches[0];sx=t.clientX;sy=t.clientY;t0=Date.now();},{passive:true});' +
      'document.addEventListener("touchend",function(e){var t=e.changedTouches[0];var dx=t.clientX-sx,dy=t.clientY-sy;' +
      'if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*1.4 && (Date.now()-t0)<700){' +
      'try{parent.__readerSwipe(dx<0?"next":"prev");}catch(err){}}},{passive:true});' +

      'var scrollTimer=null;' +
      'window.addEventListener("scroll",function(){' +
      'clearTimeout(scrollTimer);' +
      'scrollTimer=setTimeout(function(){' +
      'var max=document.documentElement.scrollHeight-window.innerHeight;' +
      'var pct=max>0?Math.max(0,Math.min(1,window.scrollY/max)):0;' +
      'try{parent.__readerScrollSave(pct);}catch(err){}' +
      '},400);' +
      '},{passive:true});' +
      /* a link written <a data-goto="<id>"> (e.g. a book's own index of pictures) jumps to the page of the book that holds that id */
      'document.addEventListener("click",function(ev){var gl=ev.target&&ev.target.closest?ev.target.closest("a[data-goto]"):null;if(!gl)return;' +
      'ev.preventDefault();try{parent.__readerGotoAnchor(gl.getAttribute("data-goto"));}catch(err){}});' +
      'if(ANCHOR_ID){setTimeout(function(){' +
      /* "find:<n>": the nth occurrence of the reader's current in-book search. Marked by the parent's matcher, then
         kept centred while fonts/images settle (unless the reader has already scrolled themselves). */
      'if(ANCHOR_ID.indexOf("find:")===0){' +
      'var fm=null;try{fm=parent.__readerFindLocate(document,parseInt(ANCHOR_ID.slice(5),10));}catch(err){}' +
      /* the hit is inside meaning/commentary that is currently hidden -> show it again so it can be seen */
      'if(fm&&!fm.getClientRects().length){var fnOpen=false;try{fnOpen=!!(parent.SwadhyayFootnotes&&parent.SwadhyayFootnotes.revealFor(fm));}catch(err){}' +
      'if(!fnOpen){try{parent.__readerArthReveal();}catch(err){}}}' +
      'if(fm){var moved=false;' +
      'var center=function(){if(!moved)fm.scrollIntoView({block:"center",behavior:"instant"});};' +
      '["wheel","touchmove","keydown","mousedown"].forEach(function(t){window.addEventListener(t,function(){moved=true;},{passive:true,once:true});});' +
      'center();window.addEventListener("load",center);' +
      'if(document.fonts&&document.fonts.ready)document.fonts.ready.then(center);}' +
      'return;}' +
      'var el=null;' +
      'if(ANCHOR_ID.indexOf("txt:")===0){' +      /* "txt:<some words>": the first paragraph containing them */
      'var q=ANCHOR_ID.slice(4),ps=document.querySelectorAll("p");' +
      'for(var i=0;i<ps.length;i++){if(ps[i].textContent.replace(/\\s+/g," ").indexOf(q)!==-1){el=ps[i];break;}}' +
      '}else{el=document.getElementById(ANCHOR_ID);}' +
      /* behavior:"instant" -- the books' own master.css makes the page scroll smoothly, and a smooth scroll over
         thousands of pixels is cut short (the page stayed at the top for a shloka far down the page) */
      'if(el) el.scrollIntoView({block:"start",behavior:"instant"});' +
      '},30);}' +
      'else if(RESTORE_PCT>0){setTimeout(function(){' +
      'var max=document.documentElement.scrollHeight-window.innerHeight;' +
      'if(max>0) window.scrollTo(0,max*RESTORE_PCT);' +
      '},30);}' +

      'function wrapRange(range,color){' +
      'var mark=document.createElement("mark");' +
      'mark.className="rdr-hl";mark.style.background=color||"#ffe58a";mark.style.borderRadius="2px";' +
      'mark.style.cursor="pointer";mark.title="हटाने के लिए टैप करें";' +
      'try{range.surroundContents(mark);}catch(err){' +
      'var frag=range.extractContents();mark.appendChild(frag);range.insertNode(mark);' +
      '}' +
      'mark.addEventListener("click",function(ev){' +
      'ev.stopPropagation();var t=mark.textContent;var p=mark.parentNode;' +
      'while(mark.firstChild) p.insertBefore(mark.firstChild,mark);' +
      'p.removeChild(mark);p.normalize();' +
      'try{parent.__readerRemoveHighlight(t);}catch(err){}' +
      '});' +
      'return mark;' +
      '}' +
      'function reapplyHighlight(text,color){' +
      'if(!text) return;' +
      'var walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null,false);' +
      'var node;' +
      'while((node=walker.nextNode())){' +
      'if(node.parentNode && node.parentNode.classList && node.parentNode.classList.contains("rdr-hl")) continue;' +
      'var idx=node.nodeValue.indexOf(text);' +
      'if(idx!==-1){' +
      'var range=document.createRange();' +
      'range.setStart(node,idx);range.setEnd(node,idx+text.length);' +
      'wrapRange(range,color);' +
      'return;' +
      '}' +
      '}' +
      '}' +
      'HL.forEach(function(h){ reapplyHighlight(h.text,h.color); });' +

      'var bar=document.createElement("div");' +
      'bar.className="rdr-bar";' +
      'bar.style.cssText="position:absolute;display:none;z-index:9999;background:#231f20;border-radius:8px;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.35);overflow:hidden;white-space:nowrap;";' +
      'function mkBtn(label){var b=document.createElement("button");b.textContent=label;' +
      'b.style.cssText="border:none;background:transparent;color:#fff;padding:.5rem .8rem;font-size:.82rem;cursor:pointer;font-family:inherit;";' +
      'return b;}' +
      'var hlBtn=mkBtn("✎ हाइलाइट"),cpBtn=mkBtn("⧉ कॉपी");' +
      'bar.appendChild(hlBtn);bar.appendChild(cpBtn);' +
      'document.body.appendChild(bar);' +
      'function hideBar(){bar.style.display="none";}' +
      'var activeSel=null;' +
      'function showBarForSelection(){' +
      'var sel=window.getSelection();' +
      'if(!sel||sel.isCollapsed||!sel.rangeCount){hideBar();return;}' +
      'var text=sel.toString();' +
      'if(!text||!text.trim()){hideBar();return;}' +
      'activeSel=sel;' +
      'var rect=sel.getRangeAt(0).getBoundingClientRect();' +
      'bar.style.left=Math.max(4,rect.left+window.scrollX)+"px";' +
      'bar.style.top=Math.max(4,rect.top+window.scrollY-42)+"px";' +
      'bar.style.display="block";' +
      '}' +
      'hlBtn.addEventListener("mousedown",function(ev){ev.preventDefault();ev.stopPropagation();' +
      'if(!activeSel||!activeSel.rangeCount) return;' +
      'var range=activeSel.getRangeAt(0).cloneRange();var t=activeSel.toString();' +
      'wrapRange(range,"#ffe58a");' +
      'try{parent.__readerHighlightSave(t);}catch(err){}' +
      'window.getSelection().removeAllRanges();hideBar();' +
      '});' +
      'cpBtn.addEventListener("mousedown",function(ev){ev.preventDefault();ev.stopPropagation();' +
      'if(!activeSel) return;var t=activeSel.toString();' +
      'if(navigator.clipboard && navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(function(){});}' +
      'else{try{document.execCommand("copy");}catch(err){}}' +
      'try{parent.__readerToast("टेक्स्ट कॉपी हो गया");}catch(err){}' +
      'hideBar();' +
      '});' +
      'document.addEventListener("mouseup",function(){setTimeout(showBarForSelection,10);});' +
      'document.addEventListener("touchend",function(){setTimeout(showBarForSelection,10);});' +
      'document.addEventListener("mousedown",function(e){if(e.target!==hlBtn && e.target!==cpBtn) hideBar();});' +
      '})();';
  }

  /* false: the reader shows every paragraph flush left (master.css's own 12-18px indents are cancelled too). true: prose paragraphs get the
     READER_PARA_INDENT first-line indent below (except the books in READER_NO_INDENT_BOOKS). */
  var READER_FIRST_LINE_INDENT = false;
  /* The recorded Gita shlokas are listed by anchor id ("Chapter_9_3", ...). Those ids are only meaningful in the Gita book below; many other books
     have headings with the same ids, and must not get a play button there. */
  var SHLOKA_AUDIO_BOOKS = { "श्रीमद्भगवद्गीता_तत्त्वविवेचनी पदच्छेद_अन्वयसहित.html": true };
  /* A book is set 30% larger than the size the reader's A-/A+ buttons show (the buttons keep their own scale: 19 means 19 x 1.3 px
     on the page). Everything in a book is sized in em, so it all grows together. */
  var READER_FONT_SCALE = 1.3;
  var READER_PARA_INDENT = "2.2em";
  /* books whose paragraphs read better flush left (short instruction lines, step lists): no first-line indent at all, not even master.css's own */
  var READER_NO_INDENT_BOOKS = { "अनंत चतुर्दशी व्रत महत्व व पूजा विधि एवं कथा.html": true };
  var READER_INDENT_SELECTORS = "p.Text,p.Sambandh,p.Italik,p.Vayakhya,p.Bhav,p.Bhav-1,p.Bhav-2,p.Prashna,p.Uttar,p.Arth,p.Bhav-3,p.Bhav-4,p.Bhav-5,p.Bhav-6,p.Bhav-7,p.Bhav-8,p.Bhav-9,p.Bhav-10,p.Bhav-11,p.Bhav-12,p.Bhav-13,p.Bhav-14,p.Bhav-15,p.Bhav-16,p.Padchched-1,p.Paradhan-Vishay,p.Normal,p.Gadya,p.Text-2,p.Vyakhya,p.TEXT,p.TEXT-2,p.TEXT-1,p.TXT-Bold,p.Text-,p.TXT-hindi,p.prashn,p.samadan";

  // night: the page is a white body that a filter inverts; the canvas around it must match what that gives (#121212)
  function readerBg(theme) { return theme === "sepia" ? "#f4ecd8" : theme === "night" ? "#121212" : "#ffffff"; }
  /* The iframe element itself is the colour you see while a page is being swapped, so it follows the theme too
     (it used to be white, which flashed on every page turn in night view). */
  function readerPaintFrame(iframe, theme) {
    iframe.style.background = readerBg(theme);
    iframe.style.colorScheme = theme === "night" ? "dark" : "light";
  }

  function renderIframeDoc(book, headHtml, chapterHtml, fontSize, lineHeight, theme, highlightList, restoreScrollPct, anchorId, arthHidden) {
    var themeClass = theme === "night" ? "rdr-night" : theme === "sepia" ? "rdr-sepia" : "";
    // "meaning hidden" is a body class (toggled live by readerArthSet), so the rule is always present for swith_arth books
    var arthCss = book.swithArth ? book.arthHideSel.map(function (s) { return "body.rdr-noarth " + s; }).join(",") + "{display:none !important;}" : "";
    if (book.swithArth && arthHidden) themeClass = (themeClass + " rdr-noarth").trim();
    var bg = readerBg(theme);
    var nonce = readerNonce();
    // the canvas colour comes first, ahead of the book's own (render-blocking) stylesheet, so nothing paints white while that loads
    return '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
      /* must stand before anything that comes from the book: only the script carrying this page's nonce may run */
      '<meta http-equiv="Content-Security-Policy" content="script-src \'nonce-' + nonce + '\'; object-src \'none\'; frame-src \'none\'; form-action \'none\'">' +
      '<meta name="color-scheme" content="' + (theme === "night" ? "dark" : "light") + '">' +
      '<style>html{background:' + bg + ';}</style>' +
      '<base href="' + esc(readerBaseUrl(book)) + '">' +
      headHtml +
      '<style>' +
      'html{background:' + bg + ';}' +
      'body{margin:0;padding:1.1rem 1.2rem 4rem;max-width:900px;margin-left:auto;margin-right:auto;' +
      'font-size:' + (Math.round(fontSize * READER_FONT_SCALE * 10) / 10) + 'px;box-sizing:border-box;}' +
      /* !important: the book's own master.css sets an explicit (unitless) line-height on
         almost every paragraph class, so a plain body{line-height} rule would be overridden
         by those more specific selectors -- this reading-comfort control needs to win everywhere. */
      /* one font for every book: the head of a book file may still say Georgia, and some paragraph classes name no font at all */
      "body, body *{font-family:'NotoSerifDevanagari',serif !important;}" +
      /* a very long heading word (लघुसिद्धान्तकौमुद्यांगणेष्वपठितानाम्...) breaks instead of making the page scroll sideways */
      "p.Heading, p.Sub-Heading{overflow-wrap:anywhere;}" +
      'body, body *{line-height:' + lineHeight + 'em !important;}' +
      /* Paragraph indent: master.css indents body text only 12-18px (about 0.5em), which reads as barely
         indented on screen. Prose paragraphs (justified, indented in master.css; not footnotes, verses
         or titles) get a deeper first-line indent that grows with the font size. */
      (READER_FIRST_LINE_INDENT && !READER_NO_INDENT_BOOKS[book.file]
        ? READER_INDENT_SELECTORS + '{text-indent:' + READER_PARA_INDENT + ' !important;}'
        : 'body p:not(.para-style-override-61){text-indent:0 !important;}') +      // no first-line indent anywhere (one hanging-indent class is left alone)
      '@media (min-width:900px){body{max-width:1100px;padding:1.4rem 2rem 4rem;}}' +
      'mark.rdr-hl{background:#ffe58a;border-radius:2px;}' +
      'mark.rdr-find{background:#ffb74d;color:#1a1a1a;border-radius:3px;box-shadow:0 0 0 2px #ff8f00;animation:rdrFindPulse 1.1s ease-in-out 2;}' +
      '@keyframes rdrFindPulse{0%,100%{box-shadow:0 0 0 2px #ff8f00;}50%{box-shadow:0 0 0 7px rgba(255,143,0,.35);}}' +
      arthCss +
      readerThemeCSS() +
      '</style></head><body class="' + themeClass + '">' + chapterHtml +
      '<script nonce="' + nonce + '">' + readerInlineScript(highlightList, restoreScrollPct, anchorId) + '</script>' +
      '</body></html>';
  }

  window.__readerSwipe = function (dir) {
    if (!reader.open) return;
    if (dir === "next") readerGo(reader.idx + 1);
    else if (dir === "prev") readerGo(reader.idx - 1);
  };
  window.__readerScrollSave = function (pct) {
    if (!reader.open) return;
    var reads = getReads();
    var entry = reads[reader.bookId] || {};
    entry.scrollPct = pct;
    entry.lastChapter = reader.idx;
    if (reader.mode) entry.mode = reader.mode;
    reads[reader.bookId] = entry;
    setReads(reads);
  };
  window.__readerHighlightSave = function (text) {
    if (!reader.open) return;
    addHighlightEntry(readerStateKey(), reader.idx, text);
  };
  window.__readerRemoveHighlight = function (text) {
    if (!reader.open) return;
    removeHighlightEntry(readerStateKey(), reader.idx, text);
  };
  window.__readerToast = function (msg) { toast(msg); };
  /* in-book link: go to the reader page that holds the element with this id (see the data-goto handler in the page script) */
  window.__readerGotoAnchor = function (id) {
    if (!reader.open || !reader.chapters || !id) return;
    var needle = 'id="' + id + '"';
    for (var i = 0; i < reader.chapters.length; i++) {
      if (reader.chapters[i].html.indexOf(needle) !== -1) { readerGo(i, id); return; }
    }
  };

  function readerOverlayShell() {
    return '<div class="reader-overlay" id="readerOverlay">' +
      '<header class="reader-topbar">' +
      '<button class="reader-icon-btn" id="readerBackBtn" title="' + esc(tx("वापस", "Back")) + '" aria-label="' + esc(tx("वापस", "Back")) + '">←</button>' +
      '<button class="reader-icon-btn" id="readerTocToggle" title="विषय-सूची" aria-label="विषय-सूची">☰</button>' +
      '<div class="reader-title" id="readerTitleText"></div>' +
      '<button class="reader-arth-btn" id="readerArthBtn" type="button" hidden aria-pressed="false">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="arth-slash" d="M3 3l18 18"/></svg>' +
      '<span class="arth-label">अर्थ</span></button>' +
      '<button class="reader-icon-btn" id="readerListenBtn" type="button" hidden title="' + esc(tx("अध्याय सुनें", "Listen to this chapter")) + '" aria-label="' + esc(tx("अध्याय सुनें", "Listen to this chapter")) + '" aria-pressed="false">&#127911;</button>' +
      '<button class="reader-icon-btn" id="readerSearchBtn" title="पुस्तक में खोजें" aria-label="पुस्तक में खोजें">&#128269;</button>' +
      '<button class="reader-icon-btn" id="readerBookmarkToggle" title="बुकमार्क" aria-label="बुकमार्क">☆</button>' +
      '<button class="reader-icon-btn" id="readerSettingsToggle" title="सेटिंग्स" aria-label="सेटिंग्स">Aa</button>' +
      '</header>' +
      '<div class="reader-body">' +
      '<div class="reader-scrim" id="readerScrim"></div>' +
      '<aside class="reader-drawer" id="readerDrawer">' +
      '<div class="reader-drawer-tabs">' +
      '<button class="reader-drawer-tab active" id="readerDrawerTabToc" data-tab="toc">विषय-सूची</button>' +
      '<button class="reader-drawer-tab" id="readerDrawerTabBm" data-tab="bm">☆ बुकमार्क</button>' +
      '</div>' +
      '<ul class="reader-toc reader-drawer-panel active" id="readerTocList" data-panel="toc"></ul>' +
      '<div class="reader-bookmarks reader-drawer-panel" id="readerBookmarksList" data-panel="bm"></div>' +
      '</aside>' +
      '<div class="reader-settings" id="readerSettings">' +
      '<div class="reader-settings-row" id="readerModeRow" hidden><span>पाठ-विधि</span><div class="reader-mode-btns" id="readerModeBtns"></div></div>' +
      '<div class="reader-settings-row"><span>थीम</span>' +
      '<div class="reader-theme-btns">' +
      '<button data-theme="day" class="rdr-theme-btn">☀ दिन</button>' +
      '<button data-theme="sepia" class="rdr-theme-btn">📜 सीपिया</button>' +
      '<button data-theme="night" class="rdr-theme-btn">🌙 रात्रि</button>' +
      '</div></div>' +
      '<div class="reader-settings-row"><span>फ़ॉन्ट आकार</span>' +
      '<div class="reader-font-btns">' +
      '<button id="readerFontDec" aria-label="छोटा करें">A−</button>' +
      '<span id="readerFontVal"></span>' +
      '<button id="readerFontInc" aria-label="बड़ा करें">A+</button>' +
      '</div></div>' +
      '<div class="reader-settings-row"><span>पंक्ति ऊँचाई</span>' +
      '<div class="reader-lineheight-ctl">' +
      '<input type="range" id="readerLineHeightSlider" min="' + READER_LINE_HEIGHT_MIN + '" max="' + READER_LINE_HEIGHT_MAX + '" step="' + READER_LINE_HEIGHT_STEP + '" aria-label="पंक्ति ऊँचाई">' +
      '<span id="readerLineHeightVal"></span>' +
      '</div></div>' +
      '</div>' +
      '<div class="reader-content" id="readerContent">' +
      '<iframe class="reader-iframe" id="readerIframe" title="पुस्तक सामग्री" allow="clipboard-write"></iframe>' +
      '<div class="reader-tts" id="readerTtsBar" hidden>' +
      '<button type="button" id="readerTtsPlay" aria-label="' + esc(tx("रोकें / चलाएँ", "Pause / play")) + '">&#10073;&#10073;</button>' +
      '<span class="reader-tts-spin" id="readerTtsSpin" hidden></span>' +
      '<span class="reader-tts-pos" id="readerTtsPos"></span>' +
      '<button type="button" id="readerTtsSlow" aria-label="' + esc(tx("धीमा", "Slower")) + '">&minus;</button>' +
      '<span class="reader-tts-rate" id="readerTtsRate"></span>' +
      '<button type="button" id="readerTtsFast" aria-label="' + esc(tx("तेज़", "Faster")) + '">+</button>' +
      '<button type="button" id="readerTtsStop" aria-label="' + esc(tx("बंद करें", "Stop")) + '">&#10005;</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<nav class="reader-bottomnav">' +
      '<button class="reader-nav-btn" id="readerPrevBtn">‹ पिछला</button>' +
      '<span class="reader-page-ind" id="readerPageInd"></span>' +
      '<button class="reader-nav-btn" id="readerNextBtn">अगला ›</button>' +
      '</nav></div>';
  }

  function readerTocHtml() {
    var marks = getBookmarks(readerStateKey());
    function star(i) { return marks.some(function (b) { return b.chapterIdx === i; }) ? '<span class="reader-toc-star">★</span> ' : ''; }
    function deeper(pg, i) {
      return (pg.subs || []).map(function (sb) {
        return '<li class="reader-toc-subitem" data-idx="' + i + '" data-anchor="' + esc(sb.anchorId) + '">' + esc(sb.text) + '</li>';
      }).join("");
    }
    return groupPages(reader.chapters).map(function (g) {
      var head = reader.chapters[g.idx];
      var kids = deeper(head, g.idx) + g.subIdx.map(function (j) {
        return '<li class="reader-toc-subitem' + (j === reader.idx ? " active" : "") + '" data-idx="' + j + '">' + star(j) + esc(reader.chapters[j].label) + '</li>' + deeper(reader.chapters[j], j);
      }).join("");
      var hasKids = kids !== "";
      var holdsActive = reader.idx === g.idx || g.subIdx.indexOf(reader.idx) !== -1;
      var expanded = hasKids && (holdsActive || reader.expandedChapters[g.idx]);
      return '<li class="reader-toc-group">' +
        '<div class="reader-toc-item' + (reader.idx === g.idx ? " active" : "") + '" data-idx="' + g.idx + '">' +
        (hasKids ? '<button class="reader-toc-expand' + (expanded ? " open" : "") + '" data-toggle="' + g.idx + '" aria-label="विस्तार करें"><svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d="M4 2l4.5 4L4 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '<span class="reader-toc-expand-spacer"></span>') +
        star(g.idx) + esc(head.label) +
        '</div>' + (hasKids ? '<ul class="reader-toc-subs' + (expanded ? " open" : "") + '">' + kids + '</ul>' : '') + '</li>';
    }).join("");
  }

  function readerBookmarksHtml() {
    var marks = getBookmarks(readerStateKey());
    if (!marks.length) {
      return '<div class="empty-state small reader-bm-empty">अभी तक कोई बुकमार्क नहीं है। किसी अध्याय को बुकमार्क करने के लिए ऊपर ☆ दबाएँ।</div>';
    }
    return '<ul class="reader-bookmarks-ul">' +
      marks.map(function (b) {
        return '<li class="reader-bm-item" data-idx="' + b.chapterIdx + '">' +
          '<span class="reader-bm-label">★ ' + esc(b.label) + '</span>' +
          '<button class="reader-bm-remove" data-remove-idx="' + b.chapterIdx + '" title="बुकमार्क हटाएँ" aria-label="बुकमार्क हटाएँ">✕</button>' +
          '</li>';
      }).join("") + '</ul>';
  }

  function closeDrawerAndSettings() {
    var d = document.getElementById("readerDrawer");
    var s = document.getElementById("readerSettings");
    var scrim = document.getElementById("readerScrim");
    if (d) d.classList.remove("open");
    if (s) s.classList.remove("open");
    if (scrim) scrim.classList.remove("show");
  }

  function readerUpdateChrome() {
    var titleEl = document.getElementById("readerTitleText");
    var cur = reader.chapters[reader.idx];
    var curLabel = cur.isSub ? cur.parentLabel + " › " + cur.label : cur.label;
    if (titleEl) titleEl.textContent = reader.book.title + " · " + curLabel;
    setPageMeta(reader.book, curLabel);
    var ind = document.getElementById("readerPageInd");
    if (ind) ind.textContent = (reader.idx + 1) + " / " + reader.chapters.length;
    var prevBtn = document.getElementById("readerPrevBtn");
    var nextBtn = document.getElementById("readerNextBtn");
    if (prevBtn) prevBtn.disabled = reader.idx <= 0;
    if (nextBtn) nextBtn.disabled = reader.idx >= reader.chapters.length - 1;
    var list = document.getElementById("readerTocList");
    if (list) {
      list.innerHTML = readerTocHtml();
      var activeItem = list.querySelector(".active");
      if (activeItem) activeItem.scrollIntoView({ block: "nearest" });
    }
    var bmList = document.getElementById("readerBookmarksList");
    if (bmList) bmList.innerHTML = readerBookmarksHtml();
    var bmTab = document.getElementById("readerDrawerTabBm");
    if (bmTab) {
      var bmCount = getBookmarks(readerStateKey()).length;
      bmTab.textContent = "☆ बुकमार्क" + (bmCount ? " (" + bmCount + ")" : "");
    }
    var bmBtn = document.getElementById("readerBookmarkToggle");
    if (bmBtn) {
      var marked = isChapterBookmarked(readerStateKey(), reader.idx);
      bmBtn.textContent = marked ? "★" : "☆";
      bmBtn.classList.toggle("active", marked);
    }
    var arthBtn = document.getElementById("readerArthBtn");
    if (arthBtn) {
      var arthOn = !!(reader.book && reader.book.swithArth);
      arthBtn.hidden = !arthOn;
      arthBtn.classList.toggle("off", arthOn && reader.arthHidden);
      arthBtn.setAttribute("aria-pressed", arthOn && reader.arthHidden ? "true" : "false");
      var arthTip = reader.arthHidden ? "अर्थ व टीका दिखाएँ" : "अर्थ व टीका छुपाएँ — केवल श्लोक पढ़ें";
      arthBtn.title = arthTip;
      arthBtn.setAttribute("aria-label", arthTip);
    }
    var modeRow = document.getElementById("readerModeRow"), modeDef = bookModes(reader.book);
    if (modeRow) {
      modeRow.hidden = !modeDef;
      if (modeDef) {
        document.getElementById("readerModeBtns").innerHTML = modeDef.modes.map(function (k) {
          return '<button type="button" class="rdr-mode-btn' + (k.key === reader.mode ? " active" : "") + '" data-mode="' + k.key + '"><b>' + esc(k.label) +
            '</b><small>' + esc(k.hint) + '</small></button>';
        }).join("");
      }
    }
    var fv = document.getElementById("readerFontVal");
    if (fv) fv.textContent = reader.fontSize + "px";
    var lhSlider = document.getElementById("readerLineHeightSlider");
    if (lhSlider) lhSlider.value = reader.lineHeight;
    var lhVal = document.getElementById("readerLineHeightVal");
    if (lhVal) lhVal.textContent = reader.lineHeight.toFixed(1) + "em";
    document.querySelectorAll(".rdr-theme-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-theme") === reader.theme);
    });
  }

  function readerCurrentScrollPct() {
    try {
      var w = document.getElementById("readerIframe").contentWindow;
      var d = w.document.documentElement;
      var max = d.scrollHeight - w.innerHeight;
      return max > 0 ? Math.max(0, Math.min(1, w.scrollY / max)) : 0;
    } catch (e) { return 0; }
  }

  function readerRenderIframe(restoreScrollPct, anchorId) {
    var iframe = document.getElementById("readerIframe");
    if (!iframe) return;
    var chapter = reader.chapters[reader.idx];
    var highlights = getChapterHighlights(readerStateKey(), reader.idx);
    readerPaintFrame(iframe, reader.theme);
    iframe.srcdoc = renderIframeDoc(reader.book, reader.headHtml, chapter.html, reader.fontSize, reader.lineHeight, reader.theme, highlights, restoreScrollPct || 0, anchorId, reader.arthHidden);
  }

  /* Show/hide the meaning and commentary of a swith_arth book. Flips a class on the page already on screen (no
     reload), and holds the first paragraph still visible where it was so the reader does not lose their place. */
  function readerArthSet(hidden, persist) {
    if (!reader.book || !reader.book.swithArth) return;
    reader.arthHidden = hidden;
    if (persist) setArthHidden(reader.book, hidden);
    var iframe = document.getElementById("readerIframe"), win = null, doc = null;
    try { win = iframe.contentWindow; doc = win.document; } catch (e) {}
    if (doc && doc.body) {
      var sel = reader.book.arthHideSel.join(","), anchor = null, topBefore = 0, ps = doc.body.querySelectorAll("p");
      for (var i = 0; i < ps.length; i++) {
        if (hidden && ps[i].matches(sel)) continue;          // about to disappear -- cannot be the anchor
        var r = ps[i].getBoundingClientRect();
        if (r.height > 0 && r.bottom > 4) { anchor = ps[i]; topBefore = r.top; break; }
      }
      doc.body.classList.toggle("rdr-noarth", hidden);
      if (anchor) win.scrollBy(0, anchor.getBoundingClientRect().top - topBefore);
    }
    readerUpdateChrome();
  }
  // A search hit lay inside hidden meaning: show the meaning again (this once; the saved preference is untouched).
  window.__readerArthReveal = function () { if (reader.open && reader.arthHidden) readerArthSet(false, false); };

  function readerSaveProgress(scrollPct) {
    var reads = getReads();
    var entry = reads[reader.bookId] || {};
    entry.lastChapter = reader.idx;
    if (reader.mode) entry.mode = reader.mode;
    entry.totalChapters = reader.chapters.length;
    entry.progress = Math.round(((reader.idx + 1) / reader.chapters.length) * 100);
    entry.scrollPct = scrollPct || 0;
    entry.lastOpenedAt = Date.now();
    if (!entry.firstOpenedAt) entry.firstOpenedAt = entry.lastOpenedAt;
    reads[reader.bookId] = entry;
    setReads(reads);
  }

  /* ---------------- listen to the open chapter (on the device; no sound is made on a server or kept) ----------------
     The chapter's paragraphs are read one after another, cut into short pieces (some engines drop out on long ones),
     the paragraph being read is highlighted and kept in view, and at the end the next chapter carries on.
     Two voices, both our own (never the device's built-in text-to-speech): Hindi prose by Piper "pratham", shlokas (class Shlok…)
     and speaker lines (class Uwach) by the Sanskrit voice Alpa. In a browser both come from swadhyay-voice.js; in the Android app
     Hindi goes to the app's engine through its speechSynthesis bridge, Sanskrit through swadhyay-voice.js to the app's engine.
     A line that cannot be read is skipped. Text in other scripts is not read. */
  var tts = { on: false, paused: false, paras: [], pi: 0, ci: 0, chunks: [], advancing: false, token: 0, run: 0, rate: 1, saved: null };
  var TTS_RATES = [0.7, 0.85, 1, 1.15, 1.3, 1.5, 1.75, 2];
  try { var tr = parseFloat(localStorage.getItem("swadhyay_tts_rate")); if (tr >= 0.5 && tr <= 2.5) tts.rate = tr; } catch (e) {}
  /* inside the Android app, Hindi is spoken through the app's bridge (it answers as window.speechSynthesis) */
  function ttsInApp() { return !!window.KSAndroid; }
  function ttsCanRead(kind) {
    if (kind === "hi" && ttsInApp()) return !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
    var voice = window.SwadhyayVoice;
    return !!(voice && voice.supported(kind));
  }
  function ttsSupported() { return ttsCanRead("hi") || ttsCanRead("sa"); }
  function ttsNoStart() { ttsStop(); toast(tx("आवाज़ शुरू नहीं हो सकी — इंटरनेट देखकर फिर कोशिश करें।", "The voice could not start — check your connection and try again.")); }
  function ttsNoSound() { ttsStop(); toast(tx("आवाज़ चलाई नहीं जा सकी।", "Could not play the voice.")); }
  /* The pieces a line is spoken in: short ones (at most TTS_MAXW words) so that each is quick to prepare and the voice never
     has a long stretch to chew on. A sentence is cut at the comma / dash nearest its middle, else into equal halves; very short
     neighbours are joined. (The highlight still covers the whole line.) */
  var TTS_MAXW = 12;
  function ttsWords(t) { return t ? t.split(" ").filter(Boolean).length : 0; }
  function ttsSplit(words, out) {
    if (words.length <= TTS_MAXW) { out.push(words.join(" ")); return; }
    var mid = words.length / 2, best = -1, bd = 1e9, i;
    for (i = 3; i < words.length - 2; i++) if (/[,;:—–]$/.test(words[i - 1]) && Math.abs(i - mid) < bd) { bd = Math.abs(i - mid); best = i; }
    if (best < 0) best = Math.ceil(words.length / 2);
    ttsSplit(words.slice(0, best), out); ttsSplit(words.slice(best), out);
  }
  function ttsChunks(text) {
    text = text.replace(/[॥]+/g, "। ").replace(/\s+/g, " ").trim();
    var sents = text.match(/[^।.!?;]+[।.!?;]*/g) || [text], pieces = [], out = [], cur = "";
    sents.forEach(function (x) { ttsSplit(x.trim().split(" ").filter(Boolean), pieces); });
    pieces.forEach(function (p) {
      if (cur && ttsWords(cur) + ttsWords(p) <= TTS_MAXW) cur += " " + p;
      else { if (cur) out.push(cur); cur = p; }
    });
    if (cur) out.push(cur);
    return out.filter(function (c) { return TTS_HINDI.test(c); });                  // the Hindi voice reads Devanagari only
  }
  var TTS_HINDI = /[ऄ-हॐक़-ॡॲ-ॿ]/;
  /* The chapter as a list of LINES to read: a line is cut at every line break (<br>) and at every danda / full stop / "?" / "!",
     so a shloka is read line by line. A verse number ("॥ १७ ॥") is neither read nor highlighted. */
  var TTS_LETTER = /[^\s\d०-९।॥|.,;:!?'"‘’“”()\[\]\-–—*]/;
  var TTS_VERSE_NO = /[॥|]+\s*[०-९0-9][०-९0-9.\-–,\s]*[॥|]*/g;
  function ttsClean(raw) { return raw.replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, "").replace(/\u0001/g, " ").replace(TTS_VERSE_NO, " ").replace(/[॥|]+/g, "").replace(/\s+/g, " ").trim(); }
  function ttsCollect() {
    var doc = null; try { doc = document.getElementById("readerIframe").contentDocument; } catch (e) {}
    if (!doc || !doc.body) return [];
    var sel = "p, h1, h2, h3, h4, h5, li, blockquote", els = Array.prototype.slice.call(doc.body.querySelectorAll(sel)), out = [];
    /* never read: footnote marks and notes, a verse split into its words (.word-break) and the meaning given word by word (.word-meaning) */
    var unread = "[class*='footnote'], .fn, [class*='fn-'], .word-break, .word-meaning";
    var skip = "sup, script, style, " + unread;
    /* A paragraph is a shloka (or speaker line) when it, or a small block around it (a verse box), has a class Shlok… / Uwach….
       Some books wrap a whole chapter in one outer element with such a class; that wrapper is not a verse, so it does not count:
       a wrapping element counts only when it holds fewer than 8 blocks or under half of the page's blocks. */
    var verse = "[class*='shlok' i]:not(.inline_shlok), [class*='uwach' i]", total = els.length;
    var sanskrit = ttsCanRead("sa"), hindi = ttsCanRead("hi");
    function verseClassed(el) {
      if (el.matches(verse)) return true;
      for (var a = el.parentElement; a && a !== doc.body; a = a.parentElement) {
        if (!a.matches(verse)) continue;
        var n = a.querySelectorAll(sel).length;
        if (n < 8 || n < total / 2) return true;
      }
      return false;
    }
    els.forEach(function (el) {
      if (el.querySelector(sel)) return;                                            // read the inner paragraph, not its container
      if (el.closest(unread + ", nav, script, style")) return;
      /* a "word = meaning" list is skipped whole (without the meanings only "word =" would remain): a paragraph holding
         .word-meaning, or a .Padchched-1 paragraph with "=" (a few Padchched-1 paragraphs are ordinary text and are read) */
      if (el.querySelector(".word-meaning") || (el.matches(".Padchched-1") && el.textContent.indexOf("=") >= 0)) return;
      var cs = doc.defaultView.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      var whole = verseClassed(el);
      /* verse numbers and source references -- "(श्लोक-५)", "(गीता २।४७)" -- are not read by either voice */
      if (el.closest("[class*='shlok-number' i], [class*='shlok-reference' i], [class*='shloka-no' i]")) return;
      if (whole && /^\s*[(\[][^()\[\]]*[)\]]\s*[।॥]?\s*$/.test(el.textContent)) return;
      var entries = [], full = "", runs = [], sa = null, node;                      // runs: where the voice changes within the paragraph
      var w = doc.createTreeWalker(el, 5, { acceptNode: function (n) {
        if (n.nodeType === 3) return 1;
        if (n.tagName === "BR") return 1;
        return n.matches(skip) ? 2 : 3;
      } });
      while ((node = w.nextNode())) {
        if (node.nodeType !== 3) { full += "\u0001"; continue; }
        if (TTS_LETTER.test(node.nodeValue)) {                                      // spaces and dandas go with what is before them
          var is = whole;
          for (var a = node.parentElement; !is && a && a !== el; a = a.parentElement) is = a.matches(verse);
          if (is !== sa) {
            if (sa !== null) full += "\u0001";
            sa = is; runs.push({ at: full.length, sa: is });
          }
        }
        entries.push({ node: node, start: full.length }); full += node.nodeValue;
      }
      /* a reference in brackets inside a verse ("… (गीता २।४७)") is blanked, so its dandas do not cut it into pieces */
      if (runs.some(function (r) { return r.sa; })) full = full.replace(/\([^()\u0001]*\)/g, function (x) { return new Array(x.length + 1).join(" "); });
      var re = /[^\u0001।॥|.!?;]+(?:[।॥|.!?;]+|\u0001+)?|[।॥|.!?;\u0001]+/g, m, r = 0;
      while ((m = re.exec(full))) {
        if (!TTS_LETTER.test(ttsClean(m[0]))) continue;                             // a lone number, danda or the like
        var s = m.index, e = m.index + m[0].length;
        while (s < e && /[\s\u0001]/.test(full.charAt(s))) s++;
        while (e > s && /[\s\u0001]/.test(full.charAt(e - 1))) e--;
        while (r + 1 < runs.length && runs[r + 1].at <= s) r++;
        if (!runs[r] || !runs[r].sa) {
          if (hindi && TTS_HINDI.test(m[0])) out.push({ el: el, entries: entries, s: s, e: e, text: ttsClean(m[0]) });
          continue;
        }
        if (!sanskrit) continue;                                                    // no Sanskrit voice here: verses stay unread
        var text = m[0].replace(/\u0001/g, " ").replace(TTS_VERSE_NO, "॥ ").replace(/\s+/g, " ").trim();      // the voice pauses at dandas
        var prev = out[out.length - 1];
        if (prev && prev.sa && /[ऀ-ॿ‌‍][-‐‑­]$/.test(prev.text)) {          // a word broken at the line end
          prev.text = prev.text.slice(0, -1) + text; prev.endEntries = entries; prev.e = e;
          continue;
        }
        out.push({ el: el, entries: entries, s: s, e: e, text: text, sa: true });
      }
    });
    return out;
  }
  function ttsPos(entries, off, atEnd) {
    for (var i = 0; i < entries.length; i++) {
      var en = entries[i], len = en.node.nodeValue.length;
      if (off >= en.start && (off < en.start + len || (atEnd && off === en.start + len))) return [en.node, off - en.start];
    }
    return null;
  }
  function ttsMark(on) {
    var doc = null, win = null; try { var f = document.getElementById("readerIframe"); doc = f.contentDocument; win = f.contentWindow; } catch (e) {}
    if (!doc || !win) return;
    var hl = win.CSS && win.CSS.highlights && win.Highlight ? win.CSS.highlights : null;
    try {
      if (hl) hl.delete("ks-tts");
      if (tts.saved) { tts.saved.el.style.backgroundColor = tts.saved.bg; tts.saved = null; }
      var p = tts.paras[tts.pi];
      if (!on || !p) return;
      var a = ttsPos(p.entries, p.s, false), b = ttsPos(p.endEntries || p.entries, p.e, true);
      if (!a || !b) return;
      var r = doc.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], b[1]);
      if (hl) {
        if (!doc.getElementById("ks-tts-style")) {
          var st = doc.createElement("style"); st.id = "ks-tts-style";
          st.textContent = "::highlight(ks-tts){background-color:rgba(190,120,20,.35);}";
          doc.head.appendChild(st);
        }
        hl.set("ks-tts", new win.Highlight(r));
      } else {                                                                      // no highlight support: mark the whole paragraph
        tts.saved = { el: p.el, bg: p.el.style.backgroundColor };
        p.el.style.backgroundColor = "rgba(190, 120, 20, .22)";
      }
      var rc = r.getBoundingClientRect();
      if (rc.top < 70 || rc.bottom > win.innerHeight - 110) win.scrollBy({ top: rc.top - win.innerHeight * 0.35, behavior: "smooth" });
    } catch (e) {}
  }
  function ttsPaint() {
    var btn = document.getElementById("readerListenBtn"), bar = document.getElementById("readerTtsBar");
    if (btn) { btn.classList.toggle("on", tts.on); btn.setAttribute("aria-pressed", tts.on ? "true" : "false"); }
    if (bar) bar.hidden = !tts.on;
    var pl = document.getElementById("readerTtsPlay"); if (pl) pl.innerHTML = tts.paused ? "&#9654;" : "&#10073;&#10073;";
    var spin = document.getElementById("readerTtsSpin"); if (spin) spin.hidden = !(tts.on && tts.loading);
    if (btn) btn.classList.toggle("loading", !!(tts.on && tts.loading));
    var pos = document.getElementById("readerTtsPos");
    if (pos) pos.textContent = tts.on && tts.loading ? tx("आवाज़ तैयार…", "Preparing…") : tts.paras.length ? (tts.pi + 1) + "/" + tts.paras.length : "…";
    var rt = document.getElementById("readerTtsRate"); if (rt) rt.textContent = tts.rate + "×";
  }
  /* the next n Hindi pieces to be spoken (across lines), so the voice can have them ready; verses are never made ahead */
  function ttsUpcoming(n) {
    var out = [], pi = tts.pi, ci = tts.ci + 1, ch = tts.paras[pi] && tts.paras[pi].sa ? [] : tts.chunks;
    while (out.length < n) {
      if (ci < ch.length) { out.push(ch[ci++]); continue; }
      pi++;
      if (!tts.paras[pi]) break;
      ch = tts.paras[pi].sa ? [] : ttsChunks(tts.paras[pi].text); ci = 0;
    }
    return out;
  }
  function ttsPrefetch() {
    try {                                                   // the next Hindi is made ready while this plays: a few pieces in the app, one in a browser
      if (!ttsInApp()) { ttsUpcoming(1).forEach(function (t) { window.SwadhyayVoice.prefetch("hi", t, tts.rate); }); return; }
      if (window.speechSynthesis.prefetch) ttsUpcoming(4).forEach(function (t) { window.speechSynthesis.prefetch(t, tts.rate); });
    } catch (e) {}
  }
  /* a verse is kept whole (the Sanskrit voice pauses at its dandas) unless it is very long */
  function ttsVerseChunks(text) {
    var words = text.split(" "), out = [];
    if (words.length <= 2 * TTS_MAXW) return [text];
    ttsSplit(words, out);
    return out;
  }
  /* silence both voices */
  function ttsHush() {
    clearTimeout(tts.spin);
    if (ttsInApp()) { try { window.speechSynthesis.cancel(); } catch (e) {} }
    try { if (window.SwadhyayVoice) window.SwadhyayVoice.cancel(); } catch (e) {}
  }
  /* A piece spoken through swadhyay-voice.js: every verse, and in a browser the Hindi too. One that cannot be said is skipped.
     Shlokas: after 6 in a row the Sanskrit voice is left off. Hindi: if the voice cannot start, or 4 pieces in a row fail, stop. */
  function ttsSpeakOwn(tok, kind) {
    var voice = window.SwadhyayVoice;
    tts.cur = { tok: tok, own: true };                                              // this voice times itself
    function current() { return tok === tts.token && tts.on && !tts.paused; }
    function next() { clearTimeout(tts.spin); tts.loading = false; tts.ci++; ttsSpeak(); }
    clearTimeout(tts.spin);
    tts.spin = setTimeout(function () { if (current()) { tts.loading = true; ttsPaint(); } }, 700);
    voice.speak(kind, tts.chunks[tts.ci], tts.rate, {
      start: function () { if (!current()) return; clearTimeout(tts.spin); tts.loading = false; ttsPaint(); },
      end: function () { if (!current()) return; if (kind === "sa") tts.saErrs = 0; else tts.errs = 0; next(); },
      error: function () {
        if (!current()) return;
        if (kind === "sa") { if (++tts.saErrs >= 6) voice.disable("sa"); }
        else if (!voice.supported("hi")) { ttsNoStart(); return; }
        else if (++tts.errs >= 4) { ttsNoSound(); return; }
        next();
      }
    });
    if (current()) ttsPrefetch();
  }
  function ttsSpeak() {
    if (!tts.on || tts.paused || tts.advancing) return;                             // between two chapters: ttsChapterDone carries on
    var tok = ++tts.token;
    var p = tts.paras[tts.pi];
    if (!p) { ttsChapterDone(); return; }
    if (!tts.chunks.length) tts.chunks = p.sa ? ttsVerseChunks(p.text) : ttsChunks(p.text), tts.ci = 0;
    if (tts.ci >= tts.chunks.length) { ttsMark(false); tts.pi++; tts.chunks = []; ttsMark(true); ttsPaint(); ttsSpeak(); return; }
    if (p.sa || !ttsInApp()) { ttsSpeakOwn(tok, p.sa ? "sa" : "hi"); return; }
    var u = new window.SpeechSynthesisUtterance(tts.chunks[tts.ci]);               // the app's Hindi voice
    u.lang = "hi-IN";
    u.rate = tts.rate;
    var cur = tts.cur = { tok: tok, t0: Date.now(), alive: Date.now(), started: false, len: u.text.length, retried: tts.retryNext };
    tts.retryNext = false;
    u.onstart = function () { cur.started = true; cur.alive = Date.now(); };
    u.onboundary = function () { cur.alive = Date.now(); };
    u.onend = function () { if (tok !== tts.token || !tts.on || tts.paused) return; tts.errs = 0; tts.ci++; ttsSpeak(); };
    u.onerror = function (ev) {
      if (tok !== tts.token) return;
      var e = ev && ev.error;
      if (e === "canceled" || e === "interrupted") return;
      if (e === "voice-unavailable") { ttsNoStart(); return; }
      ttsGiveUp();
    };
    try { window.speechSynthesis.speak(u); } catch (e) { ttsGiveUp(); return; }
    ttsPrefetch();
  }
  /* The app's Hindi voice: should a piece never start, or end without saying so, the watchdog notices, says it once more, and if
     that fails too, skips it -- so listening never just halts. */
  function ttsGiveUp() {
    if (!tts.on) return;
    var c = tts.cur;
    if (c && !c.retried) { tts.retryNext = true; tts.token++; ttsHush(); setTimeout(ttsSpeak, 150); return; }
    if (++tts.errs >= 4) { ttsNoSound(); return; }
    tts.token++; ttsHush();
    tts.ci++; setTimeout(ttsSpeak, 150);
  }
  function ttsWatch() {
    var c = tts.cur;
    if (!tts.on || tts.paused || tts.advancing || !c || c.tok !== tts.token || c.own) return;     // swadhyay-voice.js times itself
    var now = Date.now(), age = now - c.t0, speaking = false;
    try { speaking = window.speechSynthesis.speaking; } catch (e) {}
    if (c.started && !speaking && now - c.alive > 1500) {                          // it finished but never said so: carry on
      tts.errs = 0; tts.token++; tts.ci++; ttsSpeak(); return;
    }
    if ((!c.started && age > 40000) || age > 12000 + c.len * 150 / tts.rate) ttsGiveUp();           // generous: a fresh start waits for the voice to load and for the first lines to be ready
  }
  function ttsBegin() {
    tts.paras = ttsCollect(); tts.pi = 0; tts.ci = 0; tts.chunks = [];
    if (!tts.paras.length) { ttsStop(); toast(tx("इस पृष्ठ पर सुनने योग्य पाठ नहीं मिला।", "Nothing to read aloud on this page.")); return; }
    if (window.SwadhyayVoice) {            // the models this page needs start loading now, the one wanted first before the other
      var kinds = tts.paras.map(function (p) { return p.sa ? "sa" : "hi"; });
      kinds.filter(function (k, i) { return kinds.indexOf(k) === i && !(k === "hi" && ttsInApp()); })
        .forEach(function (k) { window.SwadhyayVoice.warm(k); });
    }
    ttsMark(true); ttsPaint(); ttsSpeak();
  }
  function ttsStart() {
    if (!ttsSupported()) { toast(tx("इस ब्राउज़र में सुनने की सुविधा नहीं है।", "Listening is not available in this browser.")); return; }
    if (window.SwadhyayAudiobook) window.SwadhyayAudiobook.pause();             // one voice at a time
    tts.on = true; tts.paused = false; tts.errs = 0; tts.saErrs = 0; tts.retryNext = false; ttsPaint();
    if (window.SwadhyayVoice) window.SwadhyayVoice.unlock();                       // sound has to be allowed during the tap
    clearInterval(tts.wd); tts.wd = setInterval(ttsWatch, 700);
    ttsBegin();
  }
  function ttsStop() {
    tts.on = false; tts.paused = false; tts.loading = false; tts.advancing = false; tts.token++; tts.run++; clearInterval(tts.wd);
    ttsHush();
    if (window.SwadhyayVoice) window.SwadhyayVoice.release();                      // drops any sound; frees the models (a browser: shortly after)
    ttsMark(false); tts.paras = []; tts.chunks = []; ttsPaint();
  }
  function ttsPause(pause) {
    if (!tts.on) return;
    tts.paused = pause; tts.token++;
    ttsHush(); tts.loading = false;                                               // pause() is unreliable on phones: stop, and say this piece again on resume
    if (!pause && window.SwadhyayVoice) window.SwadhyayVoice.unlock();
    ttsPaint();
    if (!pause) ttsSpeak();
  }
  function ttsSetRate(dir) {
    var i = 0, best = 99;
    TTS_RATES.forEach(function (r, k) { if (Math.abs(r - tts.rate) < best) { best = Math.abs(r - tts.rate); i = k; } });
    tts.rate = TTS_RATES[Math.max(0, Math.min(TTS_RATES.length - 1, i + dir))];
    try { localStorage.setItem("swadhyay_tts_rate", String(tts.rate)); } catch (e) {}
    ttsPaint();
    if (tts.on && !tts.paused) { tts.token++; ttsHush(); ttsSpeak(); }
  }
  function ttsChapterDone() {
    ttsMark(false);
    if (!reader.chapters || reader.idx >= reader.chapters.length - 1) { ttsStop(); toast(tx("पुस्तक पूरी हुई।", "End of the book.")); return; }
    var iframe = document.getElementById("readerIframe");
    tts.advancing = true; tts.paras = []; tts.chunks = []; ttsPaint();
    var started = false, run = tts.run;                                             // a stop in the meantime ends this hand-over
    function go() {
      if (started || run !== tts.run) return;
      started = true;
      setTimeout(function () { if (run !== tts.run) return; tts.advancing = false; ttsBegin(); }, 350);
    }
    iframe.addEventListener("load", go, { once: true });
    setTimeout(go, 3000);
    readerGo(reader.idx + 1);
  }
  function ttsInit() {
    var btn = document.getElementById("readerListenBtn");
    if (!btn || btn.dataset.ttsWired) return;
    btn.dataset.ttsWired = "1";
    window.__ksTtsState = function (st) { tts.loading = st === "loading"; ttsPaint(); };      // the app says when it is preparing lines
    if (!ttsSupported()) return;
    btn.hidden = false;
    btn.addEventListener("click", function () { if (tts.on) ttsStop(); else ttsStart(); });
    document.getElementById("readerTtsPlay").addEventListener("click", function () { ttsPause(!tts.paused); });
    document.getElementById("readerTtsStop").addEventListener("click", ttsStop);
    document.getElementById("readerTtsSlow").addEventListener("click", function () { ttsSetRate(-1); });
    document.getElementById("readerTtsFast").addEventListener("click", function () { ttsSetRate(1); });
    window.addEventListener("pagehide", ttsHush);
  }

  function readerGo(idx, anchorId) {
    if (tts.on && !tts.advancing) ttsStop();                                       // the reader moved on their own: stop listening
    if (!reader.chapters) return;
    idx = Math.max(0, Math.min(reader.chapters.length - 1, idx));
    reader.idx = idx;
    readerRenderIframe(0, anchorId);
    readerUpdateChrome();
    readerSaveProgress(0);
    try { history.replaceState(null, "", readPath(reader.book, idx)); } catch (e) {}
    closeDrawerAndSettings();
  }

  /* The first paragraph at the top of the page being read, to find the same place again after the pages have been cut differently. */
  function readerTopSnippet() {
    try {
      var ps = document.getElementById("readerIframe").contentDocument.querySelectorAll("p");
      for (var i = 0; i < ps.length; i++) {
        var r = ps[i].getBoundingClientRect();
        if (r.height > 0 && r.bottom > 48) {
          var t = ps[i].textContent.replace(/\s+/g, " ").trim();
          if (t.length >= 18 && !/^(?:मासपारायण|नवाह्नपारायण)/.test(t)) return t.slice(0, 44);
        }
      }
    } catch (e) {}
    return "";
  }
  function readerPageHolding(snippet) {
    if (!snippet) return -1;
    for (var i = 0; i < reader.chapters.length; i++) {
      if (stripTagsForLabel(reader.chapters[i].html).indexOf(snippet) !== -1) return i;
    }
    return -1;
  }

  /* Reading mode switch (पाठ-विधि): the book is cut into pages again for the chosen mode and the reader lands on the page that holds
     the paragraph it was reading. */
  function readerSwitchMode(key) {
    var book = reader.book, m = bookModes(book), prev = reader.mode;
    if (!m || key === prev || !reader.chapters) return;
    var snippet = readerTopSnippet(), id = reader.bookId;
    setReadMode(book, key);
    delete readerCache[book.id];
    closeDrawerAndSettings();
    fetch(book.contentHref || book.href).then(function (res) {
      if (!res.ok) throw new Error("fetch failed");
      return res.text();
    }).then(function (text) {
      if (!reader.open || reader.bookId !== id) return;
      reader.mode = key;
      var entry = buildReaderBook(book.id, text);
      reader.headHtml = entry.headHtml;
      reader.chapters = entry.chapters;
      reader.expandedChapters = {};
      var idx = readerPageHolding(snippet);
      reader.idx = idx < 0 ? 0 : idx;
      readerRenderIframe(0, idx >= 0 ? "txt:" + snippet : null);
      readerUpdateChrome();
      readerSaveProgress(0);
      try { history.replaceState(null, "", readPath(book, reader.idx)); } catch (e) {}
    }).catch(function () {
      setReadMode(book, prev);
      toast("पाठ-विधि बदली नहीं जा सकी");
    });
  }

  function wireReaderChrome() {
    document.getElementById("readerBackBtn").addEventListener("click", function () { history.back(); });
    document.getElementById("readerTocToggle").addEventListener("click", function () {
      document.getElementById("readerSettings").classList.remove("open");
      var d = document.getElementById("readerDrawer");
      d.classList.toggle("open");
      document.getElementById("readerScrim").classList.toggle("show", d.classList.contains("open"));
    });
    document.getElementById("readerSettingsToggle").addEventListener("click", function () {
      document.getElementById("readerDrawer").classList.remove("open");
      var s = document.getElementById("readerSettings");
      s.classList.toggle("open");
      document.getElementById("readerScrim").classList.toggle("show", s.classList.contains("open"));
    });
    document.getElementById("readerScrim").addEventListener("click", closeDrawerAndSettings);
    document.getElementById("readerSearchBtn").addEventListener("click", readerFindOpen);
    ttsInit();
    document.getElementById("readerArthBtn").addEventListener("click", function () {
      if (reader.chapters) readerArthSet(!reader.arthHidden, true);
    });
    document.getElementById("readerTocList").addEventListener("click", function (e) {
      var toggleBtn = e.target.closest("[data-toggle]");
      if (toggleBtn) {
        var ci = parseInt(toggleBtn.getAttribute("data-toggle"), 10);
        reader.expandedChapters[ci] = !reader.expandedChapters[ci];
        readerUpdateChrome();
        return;
      }
      var subItem = e.target.closest(".reader-toc-subitem");
      if (subItem) {
        readerGo(parseInt(subItem.getAttribute("data-idx"), 10), subItem.getAttribute("data-anchor"));
        return;
      }
      var item = e.target.closest(".reader-toc-item");
      if (item) readerGo(parseInt(item.getAttribute("data-idx"), 10));
    });
    document.getElementById("readerModeBtns").addEventListener("click", function (e) {
      var b = e.target.closest("[data-mode]");
      if (b) readerSwitchMode(b.getAttribute("data-mode"));
    });
    document.getElementById("readerPrevBtn").addEventListener("click", function () { readerGo(reader.idx - 1); });
    document.getElementById("readerNextBtn").addEventListener("click", function () { readerGo(reader.idx + 1); });
    document.querySelectorAll(".rdr-theme-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        var pct = readerCurrentScrollPct();
        reader.theme = setReaderTheme(b.getAttribute("data-theme"));
        readerRenderIframe(pct);
        readerUpdateChrome();
      });
    });
    document.getElementById("readerFontDec").addEventListener("click", function () {
      var pct = readerCurrentScrollPct();
      reader.fontSize = setReaderFontSize(reader.fontSize - 1);
      readerRenderIframe(pct);
      readerUpdateChrome();
    });
    document.getElementById("readerFontInc").addEventListener("click", function () {
      var pct = readerCurrentScrollPct();
      reader.fontSize = setReaderFontSize(reader.fontSize + 1);
      readerRenderIframe(pct);
      readerUpdateChrome();
    });
    document.getElementById("readerLineHeightSlider").addEventListener("input", function (e) {
      var pct = readerCurrentScrollPct();
      reader.lineHeight = setReaderLineHeight(parseFloat(e.target.value));
      readerRenderIframe(pct);
      readerUpdateChrome();
    });
    document.getElementById("readerBookmarkToggle").addEventListener("click", function () {
      var nowMarked = toggleBookmark(readerStateKey(), reader.idx, reader.chapters[reader.idx].label);
      readerUpdateChrome();
      toast(nowMarked ? "बुकमार्क जोड़ा गया" : "बुकमार्क हटाया गया");
    });
    document.getElementById("readerBookmarksList").addEventListener("click", function (e) {
      var rm = e.target.closest("[data-remove-idx]");
      if (rm) {
        toggleBookmark(readerStateKey(), parseInt(rm.getAttribute("data-remove-idx"), 10), "");
        readerUpdateChrome();
        return;
      }
      var li = e.target.closest("[data-idx]");
      if (li) readerGo(parseInt(li.getAttribute("data-idx"), 10));
    });
    document.querySelectorAll(".reader-drawer-tab").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        var target = tabBtn.getAttribute("data-tab");
        document.querySelectorAll(".reader-drawer-tab").forEach(function (b) { b.classList.toggle("active", b === tabBtn); });
        document.querySelectorAll(".reader-drawer-panel").forEach(function (p) {
          p.classList.toggle("active", p.getAttribute("data-panel") === target);
        });
      });
    });
    document.addEventListener("keydown", function (e) {
      if (!reader.open || document.getElementById("readerFindOverlay")) return;
      if (e.key === "ArrowRight") readerGo(reader.idx + 1);
      else if (e.key === "ArrowLeft") readerGo(reader.idx - 1);
      else if (e.key === "Escape") closeDrawerAndSettings();
    });
  }

  /* Opens a book in the reader at a given spot -- used by the home page's daily cards.
     where = { id: "<element id>" } (a shloka, a विश्राम ...) or { text: "<words from the opening line>" }.
     It loads the book if needed, finds the reader page that holds the spot, and goes there. */
  function openBookAt(file, where) {
    var book = findByFile(file);
    if (!book) { navigate("/library"); return; }
    function go(entry) {
      var idx = 0, anchor = null;
      if (where && where.id) {
        anchor = where.id;
        for (var i = 0; i < entry.chapters.length; i++) {
          if (entry.chapters[i].html.indexOf('id="' + where.id + '"') !== -1) { idx = i; break; }
        }
      } else if (where && where.text) {
        anchor = "txt:" + where.text;
        for (var k = 0; k < entry.chapters.length; k++) {
          if (stripTagsForLabel(entry.chapters[k].html).indexOf(where.text) !== -1) { idx = k; break; }
        }
      }
      navigate(readPath(book, idx) + (anchor ? "?a=" + encodeURIComponent(anchor) : ""));
    }
    if (cachedEntry(book)) { go(cachedEntry(book)); return; }
    toast("पुस्तक खुल रही है…");
    fetch(book.contentHref || book.href).then(function (res) {
      if (!res.ok) throw new Error("fetch failed");
      return res.text();
    }).then(function (text) { go(cachedEntry(book) || buildReaderBook(book.id, text)); })
      .catch(function () { navigate(bookPath(book)); });
  }
  window.__swadhyayApp = {
    openBookAt: openBookAt,
    getPanchang: function (d) { return getPanchang(d || new Date(), getPanchangCity()); },
    vratsFor: function (p) { return vratsFor(p); },
    navigate: function (p) { navigate(p); },
    isLoggedIn: function () { return isLoggedIn(); },
    getUser: function () { return getCurrentUser(); },
    api: function (method, path, body) { return apiCall(method, path, body); },
    bookPath: function (file) { var b = findByFile(file); return b ? bookPath(b) : "/library"; },
    readPath: function (file) { var b = findByFile(file); return b ? readPath(b) : "/library"; },
    siteState: function () { return SITE_STATE; },
    bookProgress: function (file) { var b = findByFile(file), r = b && getReads()[b.id]; return r && typeof r.progress === "number" ? r.progress : 0; }
  };

  function openReader(bookId, startIdx, anchorId) {
    var book = BOOKS_BY_ID[bookId];
    if (!book) { navigate("/library"); return; }
    if (tts.on) ttsStop();                                                         // the page being read is about to be replaced

    document.body.classList.add("reader-active");
    if (!document.getElementById("readerOverlay")) {
      document.body.insertAdjacentHTML("beforeend", readerOverlayShell());
      wireReaderChrome();
    }
    document.getElementById("readerOverlay").classList.add("show");

    reader.open = true;
    reader.bookId = bookId;
    reader.book = book;
    // opened from the dark site -> the book opens in night view too; otherwise the reader's own saved choice
    reader.arthHidden = getArthHidden(book);
    var arthBtnEl = document.getElementById("readerArthBtn");
    if (arthBtnEl) arthBtnEl.hidden = true;      // shown again by readerUpdateChrome once the book has loaded
    reader.mode = getReadMode(book);
    reader.theme = getTheme() === "dark" ? "night" : getReaderTheme();
    reader.fontSize = getReaderFontSize();
    reader.lineHeight = getReaderLineHeight();
    reader.chapters = null;
    reader.expandedChapters = {};
    if (reader.find) reader.find.token++;
    reader.find = null;
    var staleFind = document.getElementById("readerFindOverlay");
    if (staleFind) staleFind.remove();

    var iframe = document.getElementById("readerIframe");
    readerPaintFrame(iframe, reader.theme);
    iframe.srcdoc = '<!DOCTYPE html><html><body style="font-family:NotoSerifDevanagari,serif;padding:2rem;color:#888;text-align:center;' + (reader.theme === "night" ? "background:#121212;" : "") + '">लोड हो रहा है…</body></html>';
    document.getElementById("readerTitleText").textContent = book.title;
    if (window.SwadhyaySankalp) window.SwadhyaySankalp.readerBar(book.file);   // today's portion of an active पाठ-संकल्प

    recordOpen(bookId);

    function proceed(entry) {
      reader.headHtml = entry.headHtml;
      reader.chapters = entry.chapters;
      migrateReaderLayout(bookId, entry);
      var saved = getReads()[bookId];
      if (saved && reader.mode && saved.mode !== reader.mode) saved = null;      // a position saved in another reading mode points somewhere else here
      var isResume = !(startIdx !== null && startIdx !== undefined && !isNaN(startIdx));
      var idx = !isResume ? startIdx : (saved && typeof saved.lastChapter === "number") ? saved.lastChapter : 0;
      reader.idx = Math.max(0, Math.min(entry.chapters.length - 1, idx));
      var restorePct = (isResume && saved && reader.idx === saved.lastChapter) ? (saved.scrollPct || 0) : 0;
      if (anchorId) restorePct = 0;
      readerRenderIframe(restorePct, anchorId || null);
      readerUpdateChrome();
      readerSaveProgress(restorePct);
      try { history.replaceState(null, "", readPath(book, reader.idx)); } catch (e) {}
    }

    if (cachedEntry(book)) {
      proceed(cachedEntry(book));
    } else {
      fetch(book.contentHref || book.href).then(function (res) {
        if (!res.ok) throw new Error("fetch failed");
        return res.text();
      }).then(function (text) {
        proceed(buildReaderBook(bookId, text));
      }).catch(function (err) {
        try { console.error("reader: the book could not be opened", err); } catch (e) {}
        iframe.srcdoc = '<!DOCTYPE html><html><body style="font-family:NotoSerifDevanagari,serif;padding:2rem;color:#a51512;text-align:center;">' +
          'पुस्तक लोड नहीं हो सकी। <a href="' + esc(book.href) + '" target="_blank">यहाँ खोलें</a></body></html>';
      });
    }
  }

  function closeReader() {
    if (!reader.open) return;
    reader.open = false;
    ttsStop();
    readerFindClose();
    document.body.classList.remove("reader-active");
    var skBar = document.getElementById("skReadBar"); if (skBar) skBar.remove();
    var overlay = document.getElementById("readerOverlay");
    if (overlay) overlay.classList.remove("show");
  }

  /* ---------------- comments (server-backed, lazy-loaded like the TOC tab) ---------------- */
  function renderCommentList(list) {
    if (!list.length) return '<div class="empty-state small">अभी तक कोई टिप्पणी नहीं है। सबसे पहली टिप्पणी आप ही करें!</div>';
    return '<div class="comment-list">' + list.map(function (c) {
      return '<div class="comment-item"><div class="comment-head"><b>' + esc(c.author) + '</b>' +
        '<span class="comment-time">' + timeAgo(c.created_at) + '</span></div>' +
        '<p>' + esc(c.text) + '</p></div>';
    }).join("") + '</div>';
  }

  function refreshCommentList(book) {
    var wrap = document.getElementById("commentListWrap");
    return getComments(book.file).then(function (list) {
      wrap = document.getElementById("commentListWrap"); // re-query: the view may have re-rendered while awaiting
      if (wrap) wrap.innerHTML = renderCommentList(list);
      var tabBtn = document.querySelector('.detail-tab[data-tab="comments"]');
      if (tabBtn) tabBtn.textContent = tx("टिप्पणियाँ", "Comments") + (list.length ? " (" + list.length + ")" : "");
      return list;
    });
  }

  function renderCommentsTab(book) {
    var user = getCurrentUser();
    var html = '<div class="comments-block">';
    html += user
      ? '<form class="comment-form" id="commentForm" data-book="' + esc(book.file) + '">' +
        '<textarea id="commentText" rows="3" maxlength="1000" placeholder="अपनी टिप्पणी लिखें…" required></textarea>' +
        '<button type="submit" class="btn-primary">टिप्पणी भेजें</button></form>'
      : '<div class="comment-login-gate">🔒 टिप्पणी करने के लिए <a href="/login">साइन इन</a> करना आवश्यक है।</div>';
    html += '<div id="commentListWrap"><div class="empty-state small">लोड हो रहा है…</div></div>';
    html += '</div>';
    return html;
  }

  function viewBook(id) {
    var book = BOOKS_BY_ID[id];
    if (!book) return '<main class="content-pad"><div class="empty-state">पुस्तक नहीं मिली</div></main>';
    var fav = isFavorite(book.id);
    var reads = getReads();
    var read = reads[book.id];
    var pct = read ? (read.progress || 0) : 0;
    var g = PALETTE[book.paletteIdx];

    var parts = book.title.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    var mainTitle = parts && parts[1] ? parts[1] : book.title, subTitle = parts && parts[1] ? parts[2] : "";

    var html = '<main class="content-pad book-detail">';
    html += '<a href="javascript:history.back()" class="back-link">← ' + esc(tx("वापस", "Back")) + '</a>';
    html += '<section class="bd-hero">';

    /* left: the cover, and under it the two buy buttons side by side, together exactly as wide as the cover */
    html += '<div class="bd-cover-col">';
    html += book.coverImage
      ? '<div class="book-detail-cover has-img"><img src="' + esc(book.coverImage) + '" alt="' + esc(book.title) + '"></div>'
      : '<div class="book-detail-cover" style="background:linear-gradient(150deg,' + g[0] + ',' + g[1] + ')">' +
        '<span class="cover-letter">' + esc(book.initial) + '</span><span class="cover-mark">ॐ</span></div>';
    if (book.isGitaPress) {
      html += '<div class="bd-buy">' +
        '<a class="affiliate-btn" href="' + esc(amazonBuyUrl(book)) + '" target="_blank" rel="noopener noreferrer sponsored">' +
        '<img src="assets/affiliate/buy-on-amazon.png" alt="Buy on Amazon"></a>' +
        '<a class="affiliate-btn" href="' + esc(gitaPressBuyUrl(book)) + '" target="_blank" rel="noopener noreferrer sponsored">' +
        '<img src="assets/affiliate/buy-at-gitapress.png" alt="Buy at Gita Press"></a>' +
        '</div>';
    }
    html += '</div>';

    /* right: title, people / publisher / language / time, topics, the four actions, the teaser */
    html += '<div class="bd-info">';
    /* the favourite and share buttons: two small round icons in the top-right corner, level with the title */
    html += '<div class="bd-mini">' +
      '<button class="bd-mini-btn ' + (fav ? "active" : "") + '" id="favBtn" data-fav="' + book.id + '" title="' + esc(tx("पसंदीदा में जोड़ें", "Add to favourites")) + '" aria-label="' + esc(tx("पसंदीदा में जोड़ें", "Add to favourites")) + '">' + favBtnInner(fav) + '</button>' +
      '<button class="bd-mini-btn" id="shareBtn" title="' + esc(tx("साझा करें", "Share")) + '" aria-label="' + esc(tx("साझा करें", "Share")) + '">' + svgIcon(BD_ICONS.share, 18) + '</button>' +
      '</div>';
    var SF = window.SwadhyayStotraFormat, hyTitle = SF && SF.hyTitle ? SF.hyTitle(mainTitle) : null;
    html += '<h1 class="bd-title">' + (hyTitle && SF && SF.lineHtml ? SF.lineHtml(hyTitle) : esc(mainTitle)) + '</h1>';
    if (subTitle) html += '<p class="bd-subtitle">( ' + esc(subTitle) + ' )</p>';

    html += '<div class="bd-tags">' + book.categoryMetas.map(function (cm) {
      return '<span class="tag">' + esc(tx(cm.hi, cm.en)) + '</span>';
    }).join("") + book.tags.map(function (t) {
      return '<a class="tag tag-topic" href="/library?tag=' + encodeURIComponent(t) + '">#' + esc(t) + '</a>';
    }).join("") + '</div>';

    html += '<div class="bd-meta">';
    [["person", PERSON_ROLES[0], book.authors], ["person", PERSON_ROLES[1], book.tikakars], ["person", PERSON_ROLES[2], book.translators],
     ["museum", PERSON_ROLES[3], book.publisher ? [book.publisher] : []]].forEach(function (row) {
      if (!row[2].length) return;
      html += '<div class="bd-meta-card"><span class="bd-meta-ic">' + svgIcon(BD_ICONS[row[0]], 24) + '</span><span class="bd-meta-tx"><span class="bd-meta-lb">' +
        esc(roleLabel(row[1])) + '</span><span class="bd-meta-val">' + row[2].map(personLink).join(", ") + '</span></span></div>';
    });
    html += '<div class="bd-meta-card"><span class="bd-meta-ic">' + svgIcon(BD_ICONS.book, 24) + '</span><span class="bd-meta-tx"><span class="bd-meta-lb">' +
      esc(tx("भाषा", "Language")) + '</span><span class="bd-meta-val">' + esc(tx("हिन्दी", "Hindi")) + '</span></span></div>';
    html += '<div class="bd-meta-card"><span class="bd-meta-ic">' + svgIcon(BD_ICONS.clock, 24) + '</span><span class="bd-meta-tx"><span class="bd-meta-lb">' +
      esc(tx("अनुमानित पठन समय", "Estimated reading time")) + '</span><span class="bd-meta-val">' + formatDuration(book.minutes) + '</span></span></div>';
    html += '</div>';


    html += '<div class="bd-actions">' +
      '<button class="bd-btn bd-btn-primary" id="listenBtn"><span class="bd-btn-ic">' + svgIcon(BD_ICONS.headphones, 24) + '</span><span class="bd-btn-lb">' +
        esc(tx("इस पुस्तक को सुनें", "Listen to this book")) + '</span><span class="bd-btn-go">' + svgIcon(BD_ICONS.chevron, 20) + '</span></button>' +
      '<a class="bd-btn bd-btn-outline" href="' + readPath(book) + '" id="startReadingBtn"><span class="bd-btn-ic">' + svgIcon(BD_ICONS.book, 22) + '</span><span class="bd-btn-lb">' +
        esc(tx("पढ़ना शुरू करें", "Start reading")) + '</span><span class="bd-btn-go">' + svgIcon(BD_ICONS.chevron, 20) + '</span></a>' +
      '</div>';
    html += '<div class="progress-block"><label>' + bilingual("आपकी प्रगति") + ': <b id="progressLabel">' + pct + '%</b></label>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%" id="progressFillBar"></div></div></div>';
    html += '</div>';

    /* the tabs close the hero card; the related books are not a tab -- they follow the tab content as a slider */
    html += '<div class="detail-tabs bd-tabs" id="detailTabs" data-book="' + book.id + '">' +
      '<button class="detail-tab active" data-tab="intro"><span class="bd-tab-ic">' + svgIcon(BD_ICONS.book, 22) + '</span>' + esc(tx("किताब का परिचय", "About the book")) + '</button>' +
      '<button class="detail-tab" data-tab="toc"><span class="bd-tab-ic">' + svgIcon(BD_ICONS.list, 22) + '</span>' + esc(tx("विषय सूची", "Contents")) + '</button>' +
      '<button class="detail-tab" data-tab="comments"><span class="bd-tab-ic">' + svgIcon(BD_ICONS.comment, 22) + '</span>' + esc(tx("टिप्पणियाँ", "Comments")) + '</button>' +
      '</div>';
    html += '</section>';

    html += '<div class="detail-tab-panel active" data-panel="intro">' +
      '<div class="about-block" id="aboutBlock" data-book="' + book.id + '"><h3>' + esc(tx("इस पुस्तक के बारे में", "About this book")) + '</h3><p>' + genBlurb(book) + '</p></div></div>';
    html += '<div class="detail-tab-panel" data-panel="toc" id="tocPanel"></div>';
    html += '<div class="detail-tab-panel" data-panel="comments" id="commentsPanel">' + renderCommentsTab(book) + '</div>';

    var related = relatedBooks(book);
    html += carousel("संबंधित पुस्तकें", "Related books", "", related, "/library?cat=" + encodeURIComponent((book.categoryKeys || ["all"])[0]), "bd-related");

    html += '</main>';
    return html;
  }

  function viewFavorites() {
    var favBooks = getFavorites().map(function (id) { return BOOKS_BY_ID[id]; }).filter(Boolean);
    var html = '<div class="page-header"><h1>' + bilingual("आपके प्रिय ग्रंथ", "Your Favorites") + ' <span class="cnt">(' + favBooks.length + ')</span></h1></div>';
    if (!favBooks.length) {
      html += '<div class="empty-state">' + bilingual("आपने अभी तक कोई पुस्तक पसंदीदा में नहीं जोड़ी है।", "You haven't added any favorites yet.") +
        '<br><a class="btn-primary" href="/library">' + bilingual("पुस्तकालय देखें", "Browse Library") + '</a></div>';
    } else {
      html += '<div class="book-grid">' + favBooks.map(bookCard).join("") + '</div>';
    }
    return '<main class="content-pad">' + html + '</main>';
  }

  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }

  function computeStreak(reads) {
    var days = {};
    Object.keys(reads).forEach(function (id) { days[dayKey(reads[id].lastOpenedAt)] = true; });
    var streak = 0;
    var cursor = Date.now();
    while (true) {
      var k = dayKey(cursor);
      if (days[k]) { streak++; cursor -= 86400000; } else break;
    }
    return streak;
  }

  function viewMyReads() {
    var reads = getReads();
    var ids = Object.keys(reads).sort(function (a, b) { return reads[b].lastOpenedAt - reads[a].lastOpenedAt; });
    var books = ids.map(function (id) { return { book: BOOKS_BY_ID[id], read: reads[id] }; }).filter(function (x) { return x.book; });

    var totalMinutes = books.reduce(function (sum, x) { return sum + Math.round(x.book.minutes * (x.read.progress || 0) / 100); }, 0);
    var streak = computeStreak(reads);

    var html = '<div class="page-header"><h1>' + bilingual("मेरा अध्ययन", "My Reads") + '</h1></div>';
    html += '<div class="stats-row">' +
      '<div class="stat-card"><div class="stat-num">' + books.length + '</div><div class="stat-label">' + bilingual("पुस्तकें पढ़ीं", "Books Read") + '</div></div>' +
      '<div class="stat-card"><div class="stat-num">' + formatDuration(totalMinutes) + '</div><div class="stat-label">' + bilingual("पठन समय", "Reading Time") + '</div></div>' +
      '<div class="stat-card"><div class="stat-num">' + streak + '</div><div class="stat-label">' + bilingual("दिन लगातार", "Day Streak") + '</div></div>' +
      '</div>';

    if (books.length) {
      var top = books[0];
      html += '<div class="continue-card"><div class="continue-label">' + bilingual("पढ़ना जारी रखें", "Continue Reading") + '</div>' +
        '<div class="continue-body">' + coverEl(top.book, "sm") +
        '<div><a class="book-title" href="' + bookPath(top.book) + '">' + esc(top.book.title) + '</a>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + (top.read.progress || 0) + '%"></div></div></div>' +
        '<a class="btn-primary" href="' + readPath(top.book) + '">' + bilingual("जारी रखें", "Continue") + '</a></div></div>';
    }

    html += '<div class="page-header" style="margin-top:2rem"><h2>' + bilingual("पठन इतिहास", "Reading History") + '</h2>' +
      (books.length ? '<button id="clearHistoryBtn" class="btn-outline">' + bilingual("इतिहास साफ़ करें", "Clear History") + '</button>' : '') + '</div>';

    if (!books.length) {
      html += '<div class="empty-state">' + bilingual("अभी तक कोई पठन इतिहास नहीं है।", "No reading history yet.") +
        '<br><a class="btn-primary" href="/library">' + bilingual("पढ़ना शुरू करें", "Start Reading") + '</a></div>';
    } else {
      html += '<div class="history-list">' + books.map(function (x) {
        return '<div class="history-item">' + coverEl(x.book, "sm") +
          '<div class="history-body"><a class="book-title" href="' + bookPath(x.book) + '">' + esc(x.book.title) + '</a>' +
          '<div class="book-author">' + esc(x.book.author) + '</div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + (x.read.progress || 0) + '%"></div></div></div>' +
          '<span class="progress-pct">' + (x.read.progress || 0) + '%</span></div>';
      }).join("") + '</div>';
    }
    return '<main class="content-pad">' + html + '</main>';
  }

  function chatSourceChip(s) {
    var inner = "[" + s.n + "] " + esc(s.title);
    var srcBook = s.bookId != null ? BOOKS_BY_ID[s.bookId] : null;
    return srcBook
      ? '<a class="chat-source-chip" href="' + bookPath(srcBook) + '">' + inner + "</a>"
      : '<span class="chat-source-chip">' + inner + "</span>";
  }

  var CHAT_ICON_BOOK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C10.3 5.2 8 4.7 4.5 5v12.5c3.5-.3 5.8.2 7.5 1.5 1.7-1.3 4-1.8 7.5-1.5V5c-3.5-.3-5.8.2-7.5 1.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 6.5V19" stroke="currentColor" stroke-width="1.6"/></svg>';
  var CHAT_ICON_USER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.6" fill="currentColor"/><path d="M4.8 20c.5-4 3.4-6.2 7.2-6.2s6.7 2.2 7.2 6.2z" fill="currentColor"/></svg>';
  var CHAT_ICON_SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  var CHAT_ICON_PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4c-6 .5-11 4.5-12.5 11L6 19l4-1.5C16.500 16 19.500 10 20 4zM6 19c1-3 3-5.500 6-7.500" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  var CHAT_ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.500 12.300 3 3 6-6.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHAT_FLOURISH = '<svg class="chat-flourish" viewBox="0 0 44 14" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M2 7c3-6 9-6 11-2 1.5 2.5-1 4.5-3 3.5M42 7c-3-6-9-6-11-2-1.5 2.5 1 4.5 3 3.5"/></g><circle cx="22" cy="7" r="2.2" fill="currentColor"/></svg>';
  var CHAT_ORNAMENT ='<svg class="chat-ornament" viewBox="0 0 300 20" aria-hidden="true"><path d="M0 10h112M188 10h112" stroke="currentColor" stroke-width="1" opacity=".55"/><g fill="none" stroke="currentColor" stroke-width="1.300"><circle cx="150" cy="10" r="3" fill="currentColor"/><path d="M144 10c-4-7-12-7-16-2 4 0 8 3 10 6M156 10c4-7 12-7 16-2-4 0-8 3-10 6M144 10c-4 7-12 7-16 2 4 0 8-3 10-6M156 10c4 7 12 7 16 2-4 0-8-3-10-6"/></g></svg>';

  // Turns the model's plain-text answer into structured HTML: an optional lead line, numbered/bulleted
  // items with hexagon badges, paragraphs, and [n] citations as small chips (linked to the cited book).
  function chatFormat(text, sources) {
    var cut = text.search(/^\s*(स्रोत|सन्दर्भ|Sources?)\s*[:：]/m);   // sources are shown in their own row below
    if (cut > -1) text = text.slice(0, cut);
    var byN = {};
    (sources || []).forEach(function (s) { byN[s.n] = s; });
    function cites(h) {
      // **verse line** -> bold (the assistant marks shlokas, dohas and chaupais this way); a "**" still open at the end of a line
      // (the answer is streaming) is bolded to the end, and any stray ** is dropped
      h = h.replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="chat-verse">$1</strong>').replace(/\*\*([^*\n]+)$/, '<strong class="chat-verse">$1</strong>').replace(/\*\*/g, "");
      return h.replace(/\[(\d+(?:\s*[,，]\s*\d+)*)\]/g, function (m, nums) {
        return nums.split(/\s*[,，]\s*/).map(function (n) {
          var s = byN[n], b = s && s.bookId != null ? BOOKS_BY_ID[s.bookId] : null;
          return b ? '<a class="chat-cite" href="' + bookPath(b) + '" title="' + esc(s.title) + '">' + n + "</a>"
                   : '<span class="chat-cite">' + n + "</span>";
        }).join("");
      });
    }
    var out = [], list = null;
    function closeList() { if (list) { out.push("<ol class=\"chat-list\">" + list.join("") + "</ol>"); list = null; } }
    text.replace(/\s+$/, "").split("\n").forEach(function (line) {
      if (!line.trim()) { closeList(); return; }
      var m = /^\s*([0-9०-९]+)\s*[.)]\s+(.*)$/.exec(line), b = /^\s*[-•]\s+(.*)$/.exec(line);
      if (m || b) {
        // a "-" line under a numbered point (or indented in the answer) is a second-level point
        var sub = !!b && !m && (/^\s{2,}\S/.test(line) || (list && list.hasNumbered));
        if (m) (list = list || []).hasNumbered = true;
        (list = list || []).push('<li' + (sub ? ' class="chat-li-sub"' : "") + '><span class="chat-num">' + (m ? m[1] : "•") + "</span><span>" + cites(esc(m ? m[2] : b[1])) + "</span></li>");
      } else {
        closeList();
        var lead = !out.length && /[:：—-]\s*$/.test(line.trim());
        out.push('<p class="' + (lead ? "chat-lead" : "chat-para") + '">' + cites(esc(line)) + "</p>");
      }
    });
    closeList();
    return out.join("");
  }

  // "Tokens used" line at the end of an answer: what the model read and wrote, plus embedding the question.
  function chatTokensLine(t) {
    var u = t.usage;
    if (!u || t.pending || t.error || !u.total) return "";
    var n = function (v) { return Number(v || 0).toLocaleString("en-IN"); };
    // rough cost at the Vercel AI Gateway's per-token rates (the server sends dollars and rupees; null when the model has no listed price)
    var rupees = function (v) { return v < 0.01 ? "<₹0.01" : "₹" + v.toFixed(2); };
    var cost = u.usd != null ? ' · <b class="chat-cost">' + bilingual("अनुमानित लागत") + " ≈ " + rupees(u.inr) + "</b>" : "";
    return '<div class="chat-tokens" title="' + esc(u.model || "") + '"><b>' + bilingual("टोकन खर्च") + ":</b> " + n(u.total) + " " + bilingual("कुल") +
      " <span>· " + bilingual("इनपुट") + " " + n(u.input) + " · " + bilingual("आउटपुट") + " " + n(u.output) + (u.embed ? " · " + bilingual("खोज") + " " + n(u.embed) : "") + "</span>" + cost + "</div>";
  }
  /* Left of the gear in the bar: which books the answers come from. */
  function chatScopeHtml() {
    var b = chatState.books;
    if (!b || b.length < 2) return "<div></div>";
    var n = chatSelectedIds().length;
    return '<div class="chat-scope">' + CHAT_ICON_BOOK + "<span>" + (n === b.length ? bilingual("सभी पुस्तकें") : n + "/" + b.length + " " + bilingual("पुस्तकें चुनी गई")) + "</span></div>";
  }

  function chatBubbleInner(t) {
    if (t.error) return '<div class="chat-error">' + esc(t.error) + "</div>";
    if (t.text) return chatFormat(t.text, t.sources);
    return '<span class="chat-typing"><span></span><span></span><span></span></span>';
  }

  function viewChat() {
    var turnsHtml = chatState.turns.map(function (t, i) {
      if (t.role === "user") {
        return '<div class="chat-msg chat-msg-user"><div class="chat-bubble">' + esc(t.text).replace(/\n/g, "<br>") +
          '</div><span class="chat-avatar">' + CHAT_ICON_USER + "</span></div>";
      }
      var hasSrc = t.sources && t.sources.length && !t.pending && !t.error;
      var foot = hasSrc
        ? '<div class="chat-foot"><div class="chat-sources"><span class="chat-sources-label">' + CHAT_ICON_BOOK + bilingual("स्रोत :") + "</span>" +
          t.sources.map(chatSourceChip).join("") + "</div>" +
          '<span class="chat-verified">' + CHAT_ICON_CHECK + bilingual("उत्तर शास्त्रों पर आधारित है") + "</span></div>"
        : "";
      return '<div class="chat-msg chat-msg-bot"><div class="chat-ans"><span class="chat-ans-badge">' + CHAT_ICON_BOOK +
        '</span><div class="chat-ans-body" id="chatBubble-' + i + '">' + chatBubbleInner(t) + "</div>" + foot + chatTokensLine(t) + "</div></div>";
    }).join("");

    var intro = '<div class="chat-msg chat-msg-bot"><div class="chat-ans"><span class="chat-ans-badge">' + CHAT_ICON_BOOK + '</span><div class="chat-ans-body">' +
      '<p class="chat-lead">' + bilingual("नमस्ते!") + '</p><p class="chat-para">' +
      bilingual("गीता प्रेस की पुस्तकोंसे जुड़ा कोई भी प्रश्न पूछें — मैं केवल उन्हीं पुस्तकोंके आधारपर उत्तर दूँगा।") + "</p></div></div></div>";

    return '<main class="content-pad chat-page"><div class="chat-head"><div class="chat-title">' + CHAT_FLOURISH + "<h1>" + bilingual("प्रश्नोत्तर") + "</h1>" + CHAT_FLOURISH + "</div>" +
      '<p class="chat-sub"><i></i>' + bilingual("शास्त्रों और ग्रंथों से उत्तर खोजें") + "<i></i></p></div>" +
      '<div class="chat-shell"><div class="chat-messages" id="chatMessages">' + (turnsHtml || intro) + "</div>" +
      '<div class="chat-composer"><div class="chat-composer-top">' + chatScopeHtml() + chatPickerHtml() + "</div>" + '<form class="chat-input-row" id="chatForm"><label class="chat-input-wrap"><span class="chat-pen">' + CHAT_ICON_PEN + "</span>" +
      '<input type="text" id="chatInput" placeholder="' + bilingual("अपना प्रश्न लिखें...") + '" autocomplete="off"></label>' +
      '<button type="submit" class="chat-send" id="chatSendBtn">' + CHAT_ICON_SEND + "<span>" + bilingual("भेजें") + "</span></button>" +
      "</form></div></div></main>";
  }

  function scrollChatToBottom() {
    var list = document.getElementById("chatMessages");
    if (list) list.scrollTop = list.scrollHeight;
  }

  function wireChatView() {
    scrollChatToBottom();
    focusChatInput();
    chatLoadBooks();
    var tg = document.getElementById("chatBooksToggle");
    if (tg) tg.addEventListener("click", function () { chatState.pickerOpen = !chatState.pickerOpen; rerenderChat(); });
    var setAll = function (on) {
      var off = chatOffSet();
      (chatState.books || []).forEach(function (b) { if (on) delete off[b.bookId]; else off[b.bookId] = 1; });
      chatSaveOff(); rerenderChat();
    };
    var aBtn = document.getElementById("chatBooksAll"), nBtn = document.getElementById("chatBooksNone");
    if (aBtn) aBtn.addEventListener("click", function () { setAll(true); });
    if (nBtn) nBtn.addEventListener("click", function () { setAll(false); });
    Array.prototype.forEach.call(document.querySelectorAll(".chat-book-opt input"), function (cb) {
      cb.addEventListener("change", function () {
        var id = +cb.getAttribute("data-book"), off = chatOffSet();
        if (cb.checked) delete off[id]; else off[id] = 1;
        chatSaveOff(); rerenderChat();
      });
    });
    var form = document.getElementById("chatForm");
    if (!form || form.dataset.wired) return;
    form.dataset.wired = "1";
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (chatState.busy) return;
      var input = document.getElementById("chatInput");
      var q = (input.value || "").trim();
      if (!q) return;
      if (chatState.books && chatSelectedIds().length === 0) { chatState.pickerOpen = true; rerenderChat(); return; }
      input.value = "";
      sendChatMessage(q);
    });
  }

  function rerenderChat() {
    var root = document.getElementById("viewRoot");
    if (!root || location.pathname.replace(/^\/+/, "").split("/")[0] !== "chat") return;
    var cur = document.getElementById("chatInput"), typed = cur ? cur.value : "";
    root.innerHTML = viewChat();
    var inp = document.getElementById("chatInput");
    if (inp && typed) inp.value = typed;
    scrollChatToBottom();
    wireChatView();
  }

  async function sendChatMessage(q) {
    chatState.busy = true;
    chatState.turns.push({ role: "user", text: q });
    var botTurn = { role: "bot", text: "", pending: true, sources: [] };
    chatState.turns.push(botTurn);
    rerenderChat();

    var sendBtn = document.getElementById("chatSendBtn");
    if (sendBtn) sendBtn.disabled = true;

    try {
      var res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify((function () {
          var sel = chatSelectedIds(), body = { message: q, history: chatState.history };
          if (chatState.books && sel.length < chatState.books.length) body.books = sel;     // all selected = no filter
          return body;
        })())
      });
      if (!res.ok || !res.body) throw new Error("सर्वर त्रुटि (" + res.status + ")");

      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buf = "";
      var bubbleEl = document.getElementById("chatBubble-" + (chatState.turns.length - 1));

      while (true) {
        var r = await reader.read();
        if (r.done) break;
        buf += decoder.decode(r.value, { stream: true });
        var parts = buf.split("\n\n");
        buf = parts.pop();
        for (var i = 0; i < parts.length; i++) {
          var block = parts[i];
          var evtMatch = /^event: (.+)$/m.exec(block);
          var dataMatch = /^data: ([\s\S]+)$/m.exec(block);
          if (!evtMatch || !dataMatch) continue;
          var evt = evtMatch[1];
          var data = JSON.parse(dataMatch[1]);
          if (evt === "usage") {
            botTurn.usage = data;
          } else if (evt === "sources") {
            botTurn.sources = data.sources || [];
          } else if (evt === "delta") {
            botTurn.text += data.text;
            botTurn.pending = false;
            if (bubbleEl) { bubbleEl.innerHTML = chatBubbleInner(botTurn); scrollChatToBottom(); }
          } else if (evt === "error") {
            botTurn.error = data.message;
            botTurn.pending = false;
          }
        }
      }
    } catch (err) {
      botTurn.error = err.message || "अनुरोध विफल हुआ।";
    }

    botTurn.pending = false;
    chatState.history.push({ role: "user", content: q });
    if (botTurn.text) chatState.history.push({ role: "assistant", content: botTurn.text });
    chatState.busy = false;
    rerenderChat();
    if (sendBtn) sendBtn.disabled = false;
  }

  function viewStub(hi, en) {
    return '<main class="content-pad"><div class="page-header"><h1>' + bilingual(hi, en) + '</h1></div>' +
      '<div class="empty-state">' + bilingual("यह सुविधा जल्द आ रही है।", "This feature is coming soon.") + '</div></main>';
  }

  function viewSearch(params) {
    return viewLibrary(params);
  }

  /* ---------------- पंचांग पेज ---------------- */
  function panchangDetailRow(icon, label, value) {
    return '<div class="pd-row"><span class="pd-ic">' + icon + '</span><span class="pd-label">' + bilingual(label) + '</span><span class="pd-val">' + esc(value) + '</span></div>';
  }
  /* the vrats and festivals of the selected day, each linking to its page */
  function panchangVratBlock(p) {
    var list = vratsFor(p).slice(0, 8);
    if (!list.length) return "";
    return '<div class="pd-section-title">' + bilingual("व्रत एवं पर्व") + '</div><div class="pd-vrats">' +
      list.map(function (v) { return '<a class="pd-vrat" href="' + vratPath(v) + '"><span aria-hidden="true">' + vratIco(v) + '</span>' + esc(v.name) + '</a>'; }).join("") + '</div>';
  }
  function viewPanchang() {
    var city = getPanchangCity();
    var today = new Date();
    var selDate = new Date(today.getTime() + panchangState.dayOffset * 86400000);
    var p = getPanchang(selDate, city);
    var cityOpts = PANCHANG_CITIES.map(function (c) {
      return '<option value="' + c.key + '"' + (c.key === city.key ? " selected" : "") + '>' + esc(c.hi) + '</option>';
    }).join("");

    var MONTH_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितम्बर", "अक्टूबर", "नवम्बर", "दिसम्बर"];
    var DAY_RANGE = 30;
    var week = [];
    for (var i = -DAY_RANGE; i <= DAY_RANGE; i++) {
      var dt = new Date(today.getTime() + i * 86400000);
      var pw = getPanchang(dt, city);
      var showMonth = i === -DAY_RANGE || dt.getDate() === 1;
      week.push('<button type="button" class="pw-day' + (i === panchangState.dayOffset ? " active" : "") + (i === 0 ? " is-today" : "") + '" data-offset="' + i + '">' +
        (showMonth ? '<div class="pw-month">' + esc(MONTH_HI[dt.getMonth()]) + '</div>' : '') +
        '<div class="pw-weekday">' + esc(pw.weekdayHi.slice(0, 3)) + '</div>' +
        '<div class="pw-date">' + dt.getDate() + '</div>' +
        '<div class="pw-tithi">' + esc(pw.tithiName) + '</div></button>');
    }

    return '<main class="content-pad">' +
      '<div class="panchang-page">' +
      '<div class="page-header"><h1>' + bilingual("पंचांग") + '</h1>' +
      '<select class="pc-city" id="panchangPageCitySelect">' + cityOpts + '</select></div>' +
      '<div class="panchang-week-wrap">' +
      '<button class="row-nav prev" aria-label="पिछला">‹</button>' +
      '<div class="panchang-week-strip" id="panchangWeekStrip">' + week.join("") + '</div>' +
      '<button class="row-nav next" aria-label="अगला">›</button>' +
      '</div>' +
      '<div class="panchang-detail-card">' +
      '<div class="pd-date-head"><h2>' + esc(p.weekdayHi) + ', ' + esc(formatHindiDate(p.date)) + '</h2>' +
      '<div class="pd-sub">' + esc(p.paksha) + ' पक्ष • ' + esc(p.tithiName) + ' • ' + esc(city.hi) + '</div></div>' +
      '<div class="pd-section-title">' + bilingual("पंचांग विवरण") + '</div>' +
      '<div class="pd-rows">' +
      panchangDetailRow("🌙", "तिथि", p.paksha + " " + p.tithiName) +
      panchangDetailRow("✦", "नक्षत्र", p.nakshatraName + " (चरण " + p.nakshatraPada + ")") +
      panchangDetailRow("☯", "योग", p.yogaName) +
      panchangDetailRow("◐", "करण", p.karanName) +
      panchangDetailRow("📆", "वार", p.weekdayHi) +
      panchangDetailRow("🗓", "मास", p.adhika ? "अधिक मास" : p.maas) +
      '</div>' +
      panchangVratBlock(p) +
      '<div class="pd-section-title">' + bilingual("सूर्य एवं मुहूर्त") + '</div>' +
      '<div class="pd-rows">' +
      panchangDetailRow("🌅", "सूर्योदय", p.sunrise) +
      panchangDetailRow("🌇", "सूर्यास्त", p.sunset) +
      panchangDetailRow("🕉", "अभिजीत मुहूर्त", p.abhijit.start + " – " + p.abhijit.end) +
      '</div>' +
      '<div class="pd-section-title">' + bilingual("अशुभ काल") + '</div>' +
      '<div class="pd-rows">' +
      panchangDetailRow("⛔", "राहुकाल", p.rahukal.start + " – " + p.rahukal.end) +
      panchangDetailRow("⚠", "यमगण्ड", p.yamaganda.start + " – " + p.yamaganda.end) +
      panchangDetailRow("⚠", "गुलिक काल", p.gulikakal.start + " – " + p.gulikakal.end) +
      '</div>' +
      '<p class="pd-disclaimer">' + bilingual("यह पंचांग खगोलीय सन्निकटन (approximation) पर आधारित है और केवल सामान्य जानकारी हेतु है। महत्वपूर्ण मुहूर्तों के लिए कृपया किसी प्रामाणिक पंचांग या विद्वान् से परामर्श करें।") + '</p>' +
      '</div></div></main>';
  }

  /* ---------------- सहायता ---------------- */
  var HELP_FAQS = [
    ["स्वाध्याय क्या है?", "स्वाध्याय गीता प्रेस की पुस्तकों का एक डिजिटल पुस्तकालय है, जहाँ आप सैकड़ों धार्मिक ग्रंथ निःशुल्क पढ़ सकते हैं।"],
    ["क्या मुझे पढ़ने के लिए खाता बनाना ज़रूरी है?", "नहीं, आप बिना खाता बनाये भी सभी ग्रंथ पढ़ सकते हैं। आपकी पठन-प्रगति और पसंदीदा सूची इसी ब्राउज़र में सुरक्षित रहती है।"],
    ["मैं अपनी पठन-स्थिति कैसे जारी रखूँ?", "\"अध्ययन\" अनुभागमें आपको वे सभी ग्रंथ मिलेंगे जो आपने पहले पढ़ने शुरू किये हैं — जहाँसे छोड़ा था, वहींसे आगे पढ़ सकते हैं।"],
    ["पंचांग की जानकारी कितनी सटीक है?", "यहाँ दिखाया गया पंचांग खगोलीय सन्निकटन पर आधारित एक अनुमान है — यह सामान्य जानकारी के लिए उपयोगी है, परन्तु महत्वपूर्ण मुहूर्तों हेतु प्रामाणिक पंचांग से पुष्टि करें।"],
    ["मुझे किसी ग्रंथ में त्रुटि मिली, क्या करूँ?", "कृपया \"विषय सुधार\" पृष्ठ से हमें सूचित करें — हम उसे यथाशीघ्र सुधारने का प्रयास करेंगे।"]
  ];
  /* ---------------- vrats & festivals: /vrat (everything) and /vrat/<slug> (one) ---------------- */
  var VRAT_DETAIL = {};
  var VRAT_PARTS = [
    ["intro", "परिचय", "About"], ["poojaVidhan", "पूजा विधान", "How it is observed"],
    ["vratKatha", "व्रत कथा", "The story"], ["historicImportance", "पौराणिक एवं ऐतिहासिक महत्व", "Scriptural & historical significance"]
  ];
  function vratParas(t) { return String(t || "").split(/\n+/).filter(Boolean).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join(""); }
  function vratParts(o) {
    return VRAT_PARTS.map(function (s) {
      return o[s[0]] ? '<section class="vrat-sec"><h3>' + esc(tx(s[1], s[2])) + '</h3>' + vratParas(o[s[0]]) + '</section>' : "";
    }).join("");
  }
  function vratMonthIndex(v) {
    var r = v.rules && v.rules[0], m = r && r.maas && r.maas[0];
    var i = HINDU_MONTHS.indexOf(m);
    return i !== -1 ? i : m === "अधिक" ? 12 : 13;
  }
  function vratDayKey(v) {                      // within a purnimanta month the कृष्ण पक्ष comes first
    var r = v.rules && v.rules[0], t = r && r.tithis && r.tithis[0];
    if (!t) return 999;
    return (t.charAt(0) === "K" ? 0 : 100) + parseInt(t.slice(2), 10);
  }
  /* ---- the list page: a hero with search, "today", then the months from the running one on ----
     Three card shapes: a wide card for today's vrats, an upright tile for the running month, a row for everything else.
     Every group shows its first few and opens to the rest with "देखें सभी". */
  function vratSearchText(v) { return esc((v.name + " " + (v.aliases || []).join(" ") + " " + v.maas + " " + v.tithi).toLowerCase()); }
  /* English / Roman search: the Hindi text transliterated, the slug (which is already an English name), and the
     other spellings people type for the bigger festivals. */
  var VRAT_EN = {
    diwali: "deepavali dipawali lakshmi puja", dussehra: "dasara vijayadashami dashain", "karva-chauth": "karwa chauth karak chaturthi",
    mahashivratri: "maha shivaratri shiv ratri", janmashtami: "krishna janmashtami gokulashtami", holi: "holika dahan", navratri: "navaratri durga puja sharad navratri",
    "raksha-bandhan": "rakhi", "ram-navami": "rama navami", "ganesh-chaturthi": "vinayak chaturthi ganeshotsav", "vinayaka-chaturthi": "ganesh chaturthi",
    "sankashti-chaturthi": "sankashta sankat chauth sakat", "basant-panchami": "vasant panchami saraswati puja", "akshaya-tritiya": "akshay tritiya akha teej",
    "bhai-dooj": "bhaiya dooj bhau beej yama dwitiya", "guru-purnima": "vyasa purnima", "sharad-purnima": "kojagiri kaumudi", "kartik-purnima": "dev deepawali tripurari",
    "mauni-amavasya": "magh amavasya", "nag-panchami": "naga panchami", "anant-chaturdashi": "anant chaudas", "vat-savitri": "vat purnima savitri",
    "govardhan-puja": "annakut", "ahoi-ashtami": "ahoi mata", "dhanteras": "dhanatrayodashi dhan teras", "haritalika": "hartalika teej", "pradosh-vrat": "pradosham",
    "ekadashi-vrat": "ekadasi", "purnima-vrat": "poornima full moon", "amavasya-vrat": "new moon", "somvar-vrat": "monday", "mangalvar-vrat": "tuesday",
    "budhvar-vrat": "wednesday", "brihaspativar-vrat": "thursday guruvar", "shukravar-vrat": "friday", "shanivar-vrat": "saturday", "ravivar-vrat": "sunday", "solah-somvar": "16 monday",
    "jagannath-rath-yatra": "rath yatra", "tulsi-vivah": "tulsi marriage", "satyanarayan-vrat": "satyanarayana katha"
  };
  var VRAT_EN_MONTH = ["chaitra", "vaishakh", "jyeshtha", "ashadh", "shravan", "bhadrapad", "ashwin", "kartik", "margashirsha agahan", "paush", "magh", "phalgun"];
  function vratRomanIndex(v) {
    var m = HINDU_MONTHS.indexOf(v.maas);
    var s = devanagariToRoman([v.name, (v.aliases || []).join(" "), v.maas, v.tithi].join(" ")) + " " + String(v.slug || "").replace(/-/g, " ") + " " + (VRAT_EN[v.slug] || "") + " " + (m === -1 ? "" : VRAT_EN_MONTH[m]);
    return normalizeRoman(s);
  }
  /* every typed word must appear in the index; trailing "a" and inner "a"s are forgiven (same as the library search) */
  function vratRomanHit(hay, qRoman) {
    var skelHay = hay.replace(/a/g, "");
    return qRoman.split(" ").every(function (w) {
      if (hay.indexOf(w) !== -1) return true;
      var bare = w.replace(/a$/, "");
      if (bare.length >= 2 && bare !== w && hay.indexOf(bare) !== -1) return true;
      var skel = w.replace(/a/g, "");
      return skel.length >= 3 && skelHay.indexOf(skel) !== -1;
    });
  }
  function vratSub(v) { return [v.maas, v.tithi].filter(Boolean).join(" · "); }
  function vratNextHtml(v) {
    var nx = vratNext(v) || vratNextFar(v);
    return nx ? '<small class="vc-next">📅 ' + esc(vratNextText(nx)) + '</small>' : "";
  }
  /* the vrat's own picture (assets/vrat/<name>.webp, 96px, each under 15 KB), by the vrat's slug */
  var VRAT_IMG = {
    "achala-saptami": "achala_saptami_saura_saptami_vrat",
    "ahoi-ashtami": "ahoi_ashtami_vrat",
    "ऐन्द्रीपूजन": "aindri_pujan",
    "akshaya-navami": "akshaya_navami",
    "akshaya-tritiya": "akshaya_tritiya_vrat",
    "amavasya-vrat": "amavasya_vrat",
    "अम्बिकाव्रत": "ambikavrat",
    "ananta-tritiya-vrat": "anant_tritiya_ras_kalyanini_vrat",
    "govardhan-puja": "annakut_govardhan_puja",
    "ardra-darshan": "ardra_darshan_margashirsha",
    "आरोग्यव्रत": "arogya_vrat_chaitra",
    "अशोककलिकाप्राशनव्रत": "ashok_kalika_prashan_vrat",
    "ashtaka-shraddha": "ashtaka_shraddha_hemant_shishir",
    "बालेन्दुव्रत": "balenduvrat",
    "bhagavat-daan": "bhagavat_daan_bhadrapad_purnima",
    "bhagavat-katharambh": "bhagavat_katha_shubh_tithiyan",
    "bhai-dooj": "bhai_dooj_yama_dvitiya",
    "भवानीव्रत": "bhavani_vrat",
    "bhishma-ashtami": "bhishmashtami_bhishma_nirvan",
    "बिल्वत्रिरात्रिव्रत": "bilvatriratri_vrat",
    "budhvar-vrat": "budhvar_vrat",
    "चैत्री-अमा": "chaitri_ama_amavasya_vrat",
    "चैत्री-पूर्णिमा": "chaitri_purnima_hanuman_vijayotsav_satyanarayan",
    "चण्डिकानवमी": "chandika_navami",
    "chandrayan-vrat": "chandrayana_shiva_jap_vrat",
    "chaturmas-deeksha": "chaturmas_vrat_diksha",
    "दोलनोत्सव": "dolanotsav",
    "दुर्गन्धि-दुर्भाग्यनाशक-व्रत": "durgandhi_durbhagyanashak_vrat",
    "dwadashi-vishnu": "dwadashi_vishnu_tithi_vishnu_dwadashak_vrat",
    "ganga-dussehra": "ganga_dussehra_parv",
    "guru-purnima": "guru_purnima_vyas_purnima_vrat",
    "हरिपूजा": "haripuja_ashadh",
    "होलामहोत्सव": "holamahotsav_dhuredi_chharandi_navaneshti",
    "holi": "holikotsav_parv",
    "indradhvaj-utsav": "indradhvajotsav",
    "जलधेनुदान-व्रत": "jaladhenu_daan_vrat",
    "कदलीव्रत": "kadali_vrat",
    "कमलसप्तमी": "kamal_saptami",
    "कामदेवव्रत": "kamdev_vrat_trayodashi",
    "kartik-maas-vrat": "kartik_mas_daan_jap_tap",
    "kartik-purnima": "kartik_purnima_ganga_snan",
    "करवीरव्रत": "karvirvrat",
    "karva-chauth": "karwa_chauth_kark_chaturthi_vrat",
    "केदारदर्शन-व्रत": "kedar_darshan_vrat",
    "कोकिलाव्रत": "kokilavrat",
    "कुमारव्रत": "kumarvrat",
    "मदनद्वादशी": "madan_dwadashi",
    "मदनपूजा": "madan_puja_kamdev_puja",
    "मधुसूदनपूजा": "madhusudan_puja_vaishakh_dwadashi",
    "magha-purnima": "magh_purnima_jagran_snan_shiva_pujan",
    "mahalaya-shraddha": "mahalaya_shraddha_pitru_paksha",
    "महिषघ्नीव्रत": "mahishaghni_vrat",
    "मातृकाव्रत": "matrika_vrat",
    "mauni-amavasya": "mauni_amavasya_vrat",
    "मोदनव्रत": "modanvrat",
    "nag-panchami": "nag_panchami_vrat",
    "नामसप्तमी": "namasaptami",
    "nav-samvatsar": "nav_samvatsar_pratipada_vrat",
    "नेत्रव्रत": "netravrat",
    "निम्बसप्तमी": "nimba_saptami",
    "पंचतपव्रत": "panchatap_vrat",
    "पंचरात्र-व्रत": "panchratra_vrat",
    "परशुराम-जयन्ती": "parashuram_jayanti",
    "parayan-vidhan": "parayan_vidhan_ramayan_devibhagwat_kartik",
    "पार्वती-पूजा": "parvati_puja_jyeshtha_tritiya",
    "paush-saptami-khichdi": "paush_shukla_saptami_khichdi_shiva_pujan",
    "payovrat": "payovrat",
    "पितृव्रत": "pitruvrat",
    "punsavan-vrat": "pumsavan_vrat",
    "purnima-vrat": "purnima_vrat_evam_daan",
    "पुत्र-प्राप्तिव्रत": "putra_prapti_vrat_vaishakh",
    "radha-ashtami": "radha_ashtami_vrat",
    "raksha-bandhan": "raksha_bandhan_parv",
    "रम्भाव्रत": "rambhavrat",
    "ravivar-vrat": "ravivar_vrat",
    "rishi-panchami": "rishi_panchami_vrat",
    "sankranti": "sankranti_parv",
    "संतानाष्टमी": "santanashtami_chaitra",
    "santoshi-mata": "santoshi_mata_vrat",
    "सौभाग्यव्रत": "saubhagya_vrat_chaitra",
    "shanivar-vrat": "shanivar_vrat",
    "sharad-purnima": "sharad_purnima_vrat",
    "शर्करासप्तमी": "sharkara_saptami",
    "shashthi-vrat": "shashthi_devsenapujan_vrat",
    "शीतलाष्टमी": "sheetalashtami",
    "श्रीव्रत": "shrivrat_chaitra",
    "शुक्लादेवी-पूजा": "shukladevi_puja_shiv_puja",
    "shukravar-vrat": "shukravar_vrat",
    "sita-navami": "sita_navami_vrat",
    "सूर्यव्रत": "suryavrat_saptami",
    "grahan": "surya_chandra_grahan_vrat",
    "तिलकव्रत": "tilakvrat",
    "tirth-parv": "tirtha_parv_mahbharat_vanparv",
    "तिथीशपूजन-व्रत": "tithish_pujan_vrat",
    "tithi-niyam": "tithi_niyam_punya_tithiyan",
    "tulsi-vivah": "tulsi_vivah_vrat",
    "वह्निव्रत": "vahnivrat",
    "वैशाखी-अष्टमी": "vaishakhi_ashtami_aparajita_puja",
    "वैशाखी-पूर्णिमा": "vaishakh_purnima_satyanarayan_dharmaraj_vrat",
    "वैशाखस्नान-व्रत": "vaishakh_snan_vrat",
    "वामनपूजा": "vaman_puja_ashadh",
    "वारुणीयोग-महावारुणी-महामहावारुणी": "varuni_yog_mahavaruni_mahamahavaruni",
    "vat-savitri": "vat_savitri_vrat",
    "विद्याव्रत": "vidyavrat",
    "vamana-dwadashi": "vijaya_dwadashi_vaman_jayanti",
    "विश्वेदेवपूजन": "vishvedevi_pujan",
    "विवस्वान्व्रत": "vivasvanvrat"
  };
  /* a vrat's icon: its own picture, else the deity picture (assets/deity/<name>.webp) when the vrat belongs to one deity, else its emoji. First match wins. */
  var VRAT_DEITY = [
    [/नृसिंह/, "narasimha"], [/स्कन्द|कार्तिकेय/, "kumaraswamy"], [/जन्माष्टमी|जगन्नाथ/, "krishna"],
    [/^दशहरा|राम\s?नवमी/, "rama"], [/हनुमद्|हनुमान्\s?जयंती|^मंगलवार/, "hanuman"],
    [/गणेश|संकष्ट|विनायक/, "ganesha"], [/दुर्गा/, "durga"], [/शिवरात्रि|प्रदोष|सोमवार|भैरव/, "shiva"],
    [/गौरी|गणगौर|हरितालिका|उमा/, "parvati"], [/लक्ष्मी|दीपावली|धन\s?तेरस/, "lakshmi"],
    [/बसंत\s?पंचमी|बसन्त\s?पंचमी|वसन्त\s?पंचमी|वसंत\s?पंचमी/, "saraswati"],
    [/एकादशी|^श्रीसत्यनारायण|^अनंत चतुर्दशी|^बृहस्पतिवार/, "vishnu"]
  ];
  function vratDeity(v) {
    var nm = v.name || "";
    for (var i = 0; i < VRAT_DEITY.length; i++) if (VRAT_DEITY[i][0].test(nm)) return VRAT_DEITY[i][1];
    return v.icon === "🐘" ? "ganesha" : "";
  }
  function vratIco(v, fallback) {
    var own = VRAT_IMG[v.slug];
    if (own) return '<img class="st-di" src="/assets/vrat/' + own + '.webp" width="96" height="96" alt="" loading="lazy" decoding="async">';
    var d = vratDeity(v);
    return d ? '<img class="st-di" src="/assets/deity/' + d + '.webp" width="96" height="96" alt="" loading="lazy" decoding="async">' : esc(v.icon || fallback || "🙏");
  }
  function vratRow(v) {
    var sub = vratSub(v);
    return '<a class="vrow" href="' + vratPath(v) + '" data-q="' + vratSearchText(v) + '" data-r="' + esc(vratRomanIndex(v)) + '"><span class="vc-ic" aria-hidden="true">' + vratIco(v) + '</span>' +
      '<span class="vc-tx"><b>' + esc(v.name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : "") + vratNextHtml(v) + '</span><i class="vc-go" aria-hidden="true">›</i></a>';
  }
  function vratTile(v) {
    var sub = vratSub(v);
    return '<a class="vtile" href="' + vratPath(v) + '" data-q="' + vratSearchText(v) + '" data-r="' + esc(vratRomanIndex(v)) + '"><span class="vc-ic" aria-hidden="true">' + vratIco(v) + '</span>' +
      '<b>' + esc(v.name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : "") + vratNextHtml(v) + '<i class="vc-go" aria-hidden="true">›</i></a>';
  }
  /* the month a vrat is filed under: of the months it is observed in, the one that comes first from the running month on */
  function vratMonthFrom(v, now) {
    var best = -1, bestD = 99;
    (v.rules || []).forEach(function (r) {
      (r.maas || []).forEach(function (m) {
        var i = HINDU_MONTHS.indexOf(m);
        if (i === -1) return;
        var d = (i - now + 12) % 12;
        if (d < bestD) { bestD = d; best = i; }
      });
    });
    if (best !== -1) return best;
    return (v.rules || []).some(function (r) { return (r.maas || []).indexOf("अधिक") !== -1; }) ? 12 : 13;
  }
  function vratByNext(a, b) {
    var na = vratNext(a), nb = vratNext(b);
    return (na ? na.days : 99999) - (nb ? nb.days : 99999) || vratDayKey(a) - vratDayKey(b) || a.order - b.order;
  }
  /* o = { title, icon, list, shape: "today" | "tile" | "row", limit, cls, aside (html next to the title) } */
  function vratSection(o) {
    if (!o.list.length) return "";
    var card = o.shape === "tile" ? vratTile : vratRow;
    return '<section class="vs vs-' + o.shape + (o.cls ? " " + o.cls : "") + '"' + (o.id ? ' id="' + esc(o.id) + '"' : "") + '><header class="vs-head">' + (o.icon ? '<span class="vs-ic" aria-hidden="true">' + o.icon + '</span>' : "") + '<h2>' + esc(o.title) + '</h2>' +
      '<span class="vs-pill">' + o.list.length + ' ' + esc(tx("व्रत / पर्व", "vrats / festivals")) + '</span>' + (o.aside || "") +
      (o.list.length > o.limit ? '<button type="button" class="vs-all" data-vs-all>' + esc(tx("देखें सभी", "See all")) + ' <i>›</i></button>' : "") + '</header>' +
      '<div class="vs-grid">' + o.list.map(function (v, i) { return i < o.limit ? card(v) : card(v).replace("<a ", '<a data-extra ') ; }).join("") + '</div></section>';
  }
  /* ---- the list page: hero + search, "today" (a slider), four ways to browse, the main deities, and the list itself ----
     The list under them follows the chosen way of browsing: by month (the default), A-Z, by deity or by kind of vrat; a search replaces it
     with the matches from the whole list. */
  var VRAT_POPULAR = [
    ["एकादशी", "एकादशी", "deity/vishnu"], ["प्रदोष", "प्रदोष", "deity/shiva"], ["संकष्टी चतुर्थी", "संकष्ट", "deity/ganesha"],
    ["पूर्णिमा", "पूर्णिमा", "vrat/purnima_vrat_evam_daan"], ["अमावस्या", "अमावस्या", "vrat/amavasya_vrat"],
    ["नवरात्रि", "नवरात्र", "deity/durga"], ["करवा चौथ", "करवा चौथ", "vrat/karwa_chauth_kark_chaturthi_vrat"]
  ];
  /* a vrat belongs to the first deity whose pattern its name matches; chip = shown in the row of main deities */
  var VRAT_GROUPS = [
    { k: "shani", hi: "शनि देव", en: "shani", emoji: "🪐", chip: 1, re: /शनिवार|शनि/ },
    { k: "hanuman", hi: "हनुमान जी", en: "hanuman", img: "deity/hanuman", chip: 1, re: /हनुमद्|हनुमान|^मंगलवार/ },
    { k: "rama", hi: "श्री राम", en: "ram rama sita", img: "deity/rama", chip: 1, re: /राम\s?नवमी|^दशहरा|सीता\s?नवमी/ },
    { k: "krishna", hi: "श्री कृष्ण", en: "krishna", img: "deity/krishna", chip: 1, re: /जन्माष्टमी|जगन्नाथ|राधा|गोवर्धन|अन्नकूट|दोलनोत्सव|^भागवत/ },
    { k: "ganesha", hi: "श्री गणेश", en: "ganesh ganesha ganpati", img: "deity/ganesha", chip: 1, re: /गणेश|संकष्ट|विनायक|वक्रतुण्ड|दूर्वागणपति|मनोरथ चतुर्थी|रथोत्सव चतुर्थी|कृच्छ्रचतुर्थी|अंगारक|माघ शुक्ल चतुर्थी|मोदनव्रत|^बुधवार/ },
    { k: "lakshmi", hi: "माँ लक्ष्मी", en: "lakshmi laxmi", img: "deity/lakshmi", chip: 1, re: /लक्ष्मी|दीपावली|धन\s?तेरस|^श्रीव्रत|^शुक्रवार|अक्षय तृतीया/ },
    { k: "durga", hi: "माँ दुर्गा", en: "durga devi mata", img: "deity/durga", chip: 1, re: /दुर्गा|नवरात्र|चण्डिका|महिषघ्नी|अम्बिका|भवानी|संतोषी|शीतला|गौरी|गणगौर|हरितालिका|उमा|पार्वती|मातृका|कोकिला/ },
    { k: "shiva", hi: "भगवान शिव", en: "shiva shiv mahadev", img: "deity/shiva", chip: 1, re: /शिवरात्रि|प्रदोष|सोमवार|भैरव|शिव|चान्द्रायण|बिल्व|केदार|शुक्लादेवी/ },
    { k: "vishnu", hi: "भगवान विष्णु", en: "vishnu hari narayan", img: "deity/vishnu", chip: 1, re: /एकादशी|सत्यनारायण|अनंत चतुर्दशी|^बृहस्पतिवार|वामन|हरिपूजा|मधुसूदन|विष्णु|पयोव्रत|तुलसी|चातुर्मास|नृसिंह|परशुराम/ },
    { k: "surya", hi: "सूर्य देव", en: "surya sun", emoji: "☀️", re: /सूर्य|रविवार|विवस्वान्|अचला सप्तमी|निम्बसप्तमी|कमलसप्तमी|शर्करासप्तमी|नामसप्तमी|संक्रान्ति/ },
    { k: "other", hi: "अन्य व्रत एवं पर्व", en: "other", emoji: "🙏", re: /./ }
  ];
  function vratGroup(v) {
    if (v._dg) return v._dg;
    var nm = v.name || "";
    for (var i = 0; i < VRAT_GROUPS.length; i++) if (VRAT_GROUPS[i].re.test(nm)) return (v._dg = VRAT_GROUPS[i]);
    return (v._dg = VRAT_GROUPS[VRAT_GROUPS.length - 1]);
  }
  function vratGroupIco(g, size) {
    return g.img ? '<img class="st-di" src="/assets/' + g.img + '.webp" width="' + size + '" height="' + size + '" alt="" loading="lazy" decoding="async">' : '<span class="vd-emoji">' + g.emoji + '</span>';
  }
  function vratHay(v) { return ((v.name || "") + " " + (v.aliases || []).join(" ") + " " + (v.maas || "") + " " + (v.tithi || "") + " " + vratGroup(v).hi).toLowerCase(); }
  function vratMatch(v, q, qRoman) {
    if (vratHay(v).indexOf(q) !== -1) return true;
    if (!qRoman) return false;
    if (!v._ri) v._ri = vratRomanIndex(v) + " " + vratGroup(v).en;
    return vratRomanHit(v._ri, qRoman);
  }
  var vratUI = { mode: "month", deity: "", q: "" };

  function vratHero() {
    return '<header class="vrat-hero"><div class="vrat-hero-in"><span class="vh-lotus" aria-hidden="true">🪷</span>' +
      '<div class="vh-title"><i class="vh-orn" aria-hidden="true"></i><h1>' + esc(tx("व्रत एवं पर्व", "Vrats & Festivals")) + '</h1><i class="vh-orn r" aria-hidden="true"></i></div>' +
      '<p>' + esc(tx("भारतीय सनातन परम्परा के पवित्र व्रत, पर्व और तिथियों का विस्तृत मार्गदर्शन", "A detailed guide to the sacred vrats, festivals and tithis of the Sanatan tradition")) + '</p>' +
      '<form class="vh-search" role="search" id="vratForm"><span aria-hidden="true">🔍</span><input id="vratSearch" type="search" autocomplete="off" placeholder="' + esc(tx("व्रत, पर्व या देवी-देवता का नाम खोजें…", "Search a vrat, festival or deity…")) + '" aria-label="' + esc(tx("खोजें", "Search")) + '">' +
      '<button type="submit">' + esc(tx("खोजें", "Search")) + '</button></form>' +
      '<div class="vh-pop"><span>' + esc(tx("लोकप्रिय खोजें:", "Popular:")) + '</span>' + VRAT_POPULAR.map(function (c) {
        return '<button type="button" class="vh-chip" data-vq="' + esc(c[1]) + '"><img src="/assets/' + c[2] + '.webp" width="22" height="22" alt="" loading="lazy">' + esc(c[0]) + '</button>';
      }).join("") + '<button type="button" class="vh-chip vh-chip-all" data-vgo="az">' + esc(tx("सभी देखें", "See all")) + ' &rarr;</button></div></div></header>';
  }

  /* "today": a slider, 3.5 cards on a desktop and 2.5 on a phone, so the next card is always peeking in */
  function vratTodayBox(p, todays) {
    var cal = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01"/></svg>';
    var head = '<header class="vtb-head"><span class="vtb-ic">' + cal + '</span><h2>' + esc(tx("आज के व्रत एवं पर्व", "Today's vrats & festivals")) + '</h2>' +
      '<span class="vtb-pill">' + esc(tx("आज: ", "Today: ") + p.weekdayHi + ", " + formatHindiDate(p.date)) + '</span>' +
      '<span class="vtb-pill">' + esc((p.adhika ? "अधिक " : "") + p.maas + " " + p.paksha + " पक्ष, " + p.tithiName) + '</span>' +
      '<a class="vtb-link" href="/panchang">' + esc(tx("आज का पंचांग देखें", "Today's panchang")) + ' &rarr;</a></header>';
    var body = todays.length
      ? '<div class="row-scroll-wrap"><button class="row-nav prev" type="button" aria-label="पिछला">‹</button><div class="row-scroll vt-scroll">' + todays.map(vratTodayCard).join("") +
        '</div><button class="row-nav next" type="button" aria-label="अगला">›</button></div>'
      : '<p class="vtb-none">' + esc(tx("आज कोई विशेष व्रत या पर्व नहीं है। नीचे आगामी व्रत देखें।", "No special vrat or festival today. See the coming ones below.")) + '</p>';
    return '<section class="vtb">' + head + body + '</section>';
  }
  function vratTodayCard(v) {
    var m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(v.name || ""), main = m ? m[1] : v.name, par = m ? "(" + m[2] + ")" : vratSub(v);
    return '<a class="vtoday" href="' + vratPath(v) + '"><span class="vt-thumb" aria-hidden="true">' + vratIco(v) + '</span>' +
      '<span class="vt-body"><b>' + esc(main) + '</b>' + (par ? '<small class="vt-par">' + esc(par) + '</small>' : "") +
      (v.intro ? '<span class="vt-intro">' + esc(v.intro) + '</span>' : "") +
      '<span class="vt-btn">' + esc(tx("विस्तार से पढ़ें", "Read more")) + ' &rarr;</span></span></a>';
  }

  var VRAT_BROWSE = [
    ["az", "अक्षरानुक्रम (A–Z)", "Alphabetical (A–Z)", "व्रतों की पूरी सूची हिन्दी वर्णमाला के अनुसार", "The full list in Hindi alphabetical order", '<span class="vb-glyph">अ</span>'],
    ["month", "माह के अनुसार", "By month", "प्रत्येक मास में आने वाले सभी व्रत एवं पर्व", "Every vrat and festival of each month",
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.2h.01M12 17.2h.01M16 17.2h.01"/></svg>'],
    ["deity", "देवता के अनुसार", "By deity", "जिस देवता से संबंधित व्रत देखना चाहते हैं", "The vrats of the deity you worship",
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V6M7.5 7.5c0 3.4 2 5 4.5 5s4.5-1.6 4.5-5M7.5 7.5V3.5M16.5 7.5V3.5M12 6V3"/></svg>'],
    ["type", "व्रत के प्रकार से", "By kind", "नियमित, वार आधारित, पर्व-उत्सव आदि", "Monthly, weekly, festivals and more",
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6.5h6M8 6.5c-2.5 2.3-2.5 7 0 10 1.2 1.6 2.4 2.5 4 2.5s2.8-.9 4-2.5c2.5-3 2.5-7.7 0-10M10 3.5c1-.8 3-.8 4 0v3h-4z"/></svg>']
  ];
  function vratBrowseHtml() {
    return '<div class="vbrowse">' + VRAT_BROWSE.map(function (b) {
      return '<button type="button" class="vb-card" data-vgo="' + b[0] + '"><span class="vb-ic">' + b[5] + '</span>' +
        '<span class="vb-tx"><b>' + esc(tx(b[1], b[2])) + '</b><small>' + esc(tx(b[3], b[4])) + '</small></span><i class="vc-go" aria-hidden="true">›</i></button>';
    }).join("") + '</div>';
  }
  function vratDeitiesHtml() {
    return '<section class="vdeities"><header class="vs-head"><span class="vs-ic" aria-hidden="true">🪷</span><h2>' + esc(tx("प्रमुख देवताओं के व्रत", "Vrats of the main deities")) + '</h2>' +
      '<button type="button" class="vs-all" data-vgo="deity">' + esc(tx("सभी देवता देखें", "All deities")) + ' <i>›</i></button></header>' +
      '<div class="vd-row">' + VRAT_GROUPS.filter(function (g) { return g.chip; }).map(function (g) {
        var n = VRATS.filter(function (v) { return v.kind !== "variant" && v.kind !== "event" && vratGroup(v) === g; }).length;
        return '<button type="button" class="vd-chip" data-vdeity="' + g.k + '" title="' + n + '">' + vratGroupIco(g, 64) + '<b>' + esc(g.hi) + '</b></button>';
      }).join("") +
      '<button type="button" class="vd-chip vd-all" data-vgo="deity"><span class="vd-grid" aria-hidden="true"><i></i><i></i><i></i><i></i></span><b>' + esc(tx("सभी देखें", "See all")) + '</b></button></div></section>';
  }

  /* ---- the list under the browse cards ---- */
  function vratSortKey(v) { var n = String(v.name || "").replace(/^[\s(\[]+/, ""), s = n.replace(/^श्री\s*/, ""); return s.length > 2 ? s : n; }
  function vratMainHtml(p) {
    var show = VRATS.filter(function (v) { return v.kind !== "variant"; }), q = vratUI.q, html = "";
    if (q) {
      var qRoman = normalizeRoman(devanagariToRoman(q));
      var hits = show.filter(function (v) { return vratMatch(v, q, qRoman); }).sort(vratByNext);
      return hits.length ? vratSection({ title: tx("खोज परिणाम", "Search results"), icon: "🔍", list: hits, shape: "row", limit: 9999 })
        : '<p class="vrat-empty">' + esc(tx("कोई प्रविष्टि नहीं मिली।", "Nothing found.")) + '</p>';
    }
    if (vratUI.mode === "az") {
      var all = show.filter(function (v) { return v.kind !== "event"; }).sort(function (a, b) { return vratSortKey(a).localeCompare(vratSortKey(b), "hi"); });
      var by = {}, letters = [];
      all.forEach(function (v) { var l = vratSortKey(v).charAt(0); if (!by[l]) { by[l] = []; letters.push(l); } by[l].push(v); });
      html += '<nav class="va-bar" aria-label="' + esc(tx("अक्षर", "Letters")) + '">' + letters.map(function (l) { return '<button type="button" data-vva="' + esc(l) + '">' + esc(l) + '</button>'; }).join("") + '</nav>';
      letters.forEach(function (l) { html += vratSection({ id: "va-" + l, title: l, icon: "", list: by[l], shape: "row", limit: 9999 }); });
      return html;
    }
    if (vratUI.mode === "deity") {
      var chosen = VRAT_GROUPS.filter(function (g) { return g.k === vratUI.deity; })[0];
      var pool = show.filter(function (v) { return v.kind !== "event"; });
      VRAT_GROUPS.forEach(function (g) {
        if (chosen && g !== chosen) return;
        var list = pool.filter(function (v) { return vratGroup(v) === g; }).sort(vratByNext);
        html += vratSection({ title: g.hi, icon: g.img ? vratGroupIco(g, 34) : g.emoji, list: list, shape: "row", limit: chosen ? 9999 : 6 });
      });
      return html || '<p class="vrat-empty">' + esc(tx("कोई प्रविष्टि नहीं मिली।", "Nothing found.")) + '</p>';
    }
    if (vratUI.mode === "type") {
      function by_(kinds) { return show.filter(function (v) { return kinds.indexOf(v.kind) !== -1; }); }
      html += vratSection({ title: tx("प्रत्येक मास की तिथियों के व्रत", "Monthly tithi vrats"), icon: "🌙", shape: "row", limit: 6, list: by_(["tithi"]).sort(vratByNext) });
      html += vratSection({ title: tx("साप्ताहिक (वार के) व्रत", "Weekly vrats"), icon: "🪷", shape: "row", limit: 7, list: by_(["weekly"]).sort(vratByNext) });
      html += vratSection({ title: tx("पर्व एवं उत्सव", "Festivals"), icon: "🪔", shape: "row", limit: 6, list: by_(["festival"]).sort(vratByNext) });
      html += vratSection({ title: tx("शास्त्रीय सन्दर्भ एवं नियम", "Scriptural references & rules"), icon: "📜", shape: "row", limit: 6, list: by_(["reference", "other"]) });
      html += vratSection({ title: tx("शास्त्रों में वर्णित तिथियाँ एवं घटनाएँ", "Dated events in the scriptures"), icon: "🏹", shape: "row", limit: 6, list: by_(["event"]) });
      return html;
    }
    /* by month (the default): from the running month on */
    var festivals = show.filter(function (v) { return v.kind === "festival"; });
    var now = HINDU_MONTHS.indexOf(p.maas), order = [];
    for (var k = 0; k < 12; k++) order.push(((now === -1 ? 0 : now) + k) % 12);
    if (p.adhika) order.unshift(12); else order.push(12);          // in an adhika month that group is the running one
    order.push(13);
    var curNow = now === -1 ? 0 : now;
    order.forEach(function (mi) {
      var list = festivals.filter(function (v) { return vratMonthFrom(v, curNow) === mi; }).sort(vratByNext);
      var running = mi === (p.adhika ? 12 : now);
      var title = mi < 12 ? HINDU_MONTHS[mi] + tx(" मास", " month") : mi === 12 ? tx("अधिक मास", "Adhika month") : tx("अन्य", "Other");
      html += vratSection({ title: title, icon: running ? "📖" : "🪔", list: list, shape: running ? "tile" : "row", limit: 6, cls: running ? "is-now" : "",
        aside: running ? '<span class="vs-now">' + esc(tx("चल रहा है", "running now")) + '</span>' : "" });
    });
    return html + '<p class="vrat-note">📅 ' + esc(tx("चल रहे मास से आरम्भ करके आगे के मास क्रम से। हर व्रत के नीचे उसकी अगली सम्भावित अंग्रेज़ी तिथि दी गयी है — यह खगोलीय गणना (" + getPanchangCity().hi + ") से निकली अनुमानित तिथि है; पर्व-निर्णय के लिए स्थानीय पंचांग देखें।",
      "Starting from the running month and following the months in order. Under each vrat is its next probable English date, worked out from an astronomical calculation (" + getPanchangCity().key + "); check a local panchang for the final date.")) + '</p>';
  }

  function viewVratList() {
    if (!VRATS.length) {
      loadVrats().then(function () { if (parsePath().path.split("/")[0] === "vrat") render(); });
      return '<section class="vrat-page">' + vratHero() + '<main class="content-pad vrat-wrap vrat-sheet"><p class="vrat-loading">' + esc(tx("लोड हो रहा है…", "Loading…")) + '</p></main></section>';
    }
    var p = getPanchang(new Date(), getPanchangCity());
    vratUI.q = "";
    return '<section class="vrat-page">' + vratHero() + '<main class="content-pad vrat-wrap vrat-sheet">' +
      vratTodayBox(p, vratsFor(p)) +
      '<div class="vs-label"><span aria-hidden="true">📖</span><h2>' + esc(tx("व्रत एवं पर्व ब्राउज़ करें", "Browse vrats & festivals")) + '</h2></div>' + vratBrowseHtml() +
      vratDeitiesHtml() +
      '<div id="vratMain" class="vmain"></div>' +
      '</main></section>';
  }
  function wireVratList() {
    var page = document.querySelector(".vrat-page"), box = document.getElementById("vratSearch"), main = document.getElementById("vratMain");
    if (!page || !box || !main) return;
    var p = getPanchang(new Date(), getPanchangCity()), timer = null;
    function sync() {
      page.querySelectorAll("[data-vgo]").forEach(function (b) { b.classList.toggle("is-on", !vratUI.q && b.getAttribute("data-vgo") === vratUI.mode && !vratUI.deity); });
      page.querySelectorAll("[data-vdeity]").forEach(function (b) { b.classList.toggle("is-on", !vratUI.q && vratUI.mode === "deity" && b.getAttribute("data-vdeity") === vratUI.deity); });
    }
    function draw() { main.innerHTML = vratMainHtml(p); sync(); }
    function toList() { main.scrollIntoView({ behavior: "smooth", block: "start" }); }
    function go(mode, deity) { vratUI.mode = mode; vratUI.deity = deity || ""; vratUI.q = ""; box.value = ""; draw(); toList(); }
    function search(q) { vratUI.q = q.trim().toLowerCase(); draw(); }
    box.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { search(box.value); }, 120); });
    var form = document.getElementById("vratForm");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(timer); search(box.value); if (vratUI.q) toList(); });
    page.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target : null; if (!t) return;
      var chip = t.closest("[data-vq]");
      if (chip) { box.value = chip.getAttribute("data-vq"); search(box.value); toList(); return; }
      var dd = t.closest("[data-vdeity]");
      if (dd) { go("deity", dd.getAttribute("data-vdeity")); return; }
      var g = t.closest("[data-vgo]");
      if (g) { go(g.getAttribute("data-vgo"), ""); return; }
      var va = t.closest("[data-vva]");
      if (va) { var el = document.getElementById("va-" + va.getAttribute("data-vva")); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      var all = t.closest("[data-vs-all]");
      if (all) {
        var sec = all.closest(".vs"), open = sec.classList.toggle("is-open");
        all.innerHTML = esc(open ? tx("कम दिखाएँ", "Show less") : tx("देखें सभी", "See all")) + " <i>" + (open ? "‹" : "›") + "</i>";
      }
    });
    draw();
  }

  function viewVrat(slug) {
    return '<main class="content-pad vrat-wrap"><a class="vrat-back" href="/vrat">← ' + esc(tx("सभी व्रत एवं पर्व", "All vrats & festivals")) + '</a>' +
      '<div id="vratBody" class="vrat-body" data-slug="' + esc(slug) + '"><p class="vrat-loading">' + esc(tx("लोड हो रहा है…", "Loading…")) + '</p></div></main>';
  }
  function vratSourceHtml(s) {
    var head = [s.granth, s.kand, s.adhyay].filter(Boolean).join(" · ");
    var meta = [s.tithi, s.paksh, s.maas, s.nakshatra, s.muhurta].filter(Boolean).join(" · ");
    function row(label, val) { return val ? '<p><b>' + esc(label) + ':</b> ' + esc(val) + '</p>' : ""; }
    return '<article class="vrat-src"><div class="vs-head">' + esc(head) + '</div>' + (meta ? '<div class="vs-meta">' + esc(meta) + '</div>' : "") +
      row(tx("घटना", "Event"), s.ghatna) + (s.vivran ? '<p>' + esc(s.vivran) + '</p>' : "") + row(tx("महत्व", "Significance"), s.mahatva) +
      row(tx("अनुष्ठान", "Observance"), s.anushthan) + row(tx("फल", "Fruit"), s.phal) +
      ((s.tags || []).length ? '<div class="vs-tags">' + s.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' : "") + '</article>';
  }
  function vratNextBlock(v) {
    if (!VRAT_AUTO[v.kind]) return "";
    var list = vratOccurrences(v, v.kind === "festival" ? 2 : 3, 1250);
    if (!list.length) return "";
    return '<p class="vrat-next">📅 <b>' + esc(tx("अगली सम्भावित तिथि: ", "Next probable date: ")) + '</b>' +
      list.map(function (o) { return esc(vratNextText(o)); }).join(' &nbsp;•&nbsp; ') + '</p>';
  }
  function vratDetailHtml(v) {
    var p = getPanchang(new Date(), getPanchangCity());
    var isToday = vratsFor(p).some(function (x) { return x.slug === v.slug; });
    var chips = [v.maas, v.tithi].filter(Boolean).map(function (c) { return '<span class="vrat-chip">' + esc(c) + '</span>'; }).join("");
    var html = '<header class="vrat-head"><span class="vh-ic" aria-hidden="true">' + vratIco(v) + '</span><div><h1>' + esc(v.name) + '</h1>' +
      '<div class="vrat-chips">' + chips + (isToday ? '<span class="vrat-chip is-today">' + esc(tx("आज", "Today")) + '</span>' : "") + '</div>' +
      vratNextBlock(v) +
      ((v.aliases || []).length ? '<p class="vrat-alias">' + esc(tx("अन्य नाम: ", "Also known as: ")) + esc(v.aliases.join(" · ")) + '</p>' : "") + '</div></header>';
    html += vratOwnBooks(v).map(function (b) {
      return '<p class="vrat-book"><a class="btn-primary" href="' + esc(readPath(b)) + '">📖 ' + esc(tx("पूरी पुस्तक पढ़ें: ", "Read the book: ")) + esc(b.title) + '</a></p>';
    }).join("");
    html += vratParts(v);
    (v.extras || []).forEach(function (x) {
      html += '<details class="vrat-more"><summary>' + esc(x.label) + (x.name ? " — " + esc(x.name) : "") + '</summary>' + vratParts(x) + '</details>';
    });
    if ((v.variants || []).length) {
      var monthOf = function (x) { var r = x.rules && x.rules[0], i = r && r.maas ? HINDU_MONTHS.indexOf(r.maas[0]) : -1; return i === -1 ? 99 : i; };
      html += '<section class="vrat-sec"><h3>' + esc(tx("मासानुसार विशेष जानकारी", "Month-wise details")) + '</h3>' + v.variants.slice().sort(function (a, b) { return monthOf(a) - monthOf(b); }).map(function (x) {
        var now = (x.rules || []).some(function (r) { return r.maas && r.maas.indexOf(p.maas) !== -1; });
        return '<details class="vrat-more"' + (now ? " open" : "") + '><summary>' + esc(x.name) + (now ? ' <span class="vrat-chip is-today">' + esc(tx("इस मास", "this month")) + '</span>' : "") + '</summary>' + vratParts(x) + '</details>';
      }).join("") + '</section>';
    }
    if ((v.sources || []).length) {
      html += '<section class="vrat-sec"><h3>' + esc(tx("शास्त्रीय सन्दर्भ", "Scriptural references")) + ' <span class="vrat-count">' + v.sources.length + '</span></h3>' + v.sources.map(vratSourceHtml).join("") + '</section>';
    }
    html += '<section class="row-section"><div class="row-head"><h2>' + esc(tx("सम्बन्धित ग्रंथ", "Related books")) + '</h2></div><div class="special-book-row">' + vratBooks(v).map(specialBookTile).join("") + '</div></section>';
    return html;
  }
  function loadVratDetail(slug) {
    function show(v) {
      var host = document.getElementById("vratBody");
      if (!host || host.getAttribute("data-slug") !== slug) return;
      host.innerHTML = vratDetailHtml(v);
      setMeta(v.name + " — व्रत एवं पर्व | स्वाध्याय", String(v.intro || "").slice(0, 160), vratPath(v));
    }
    if (VRAT_DETAIL[slug]) { show(VRAT_DETAIL[slug]); return; }
    apiGet("/api/vrats/" + encodeURIComponent(slug)).then(function (d) { VRAT_DETAIL[slug] = d.vrat; show(d.vrat); }).catch(function () {
      var host = document.getElementById("vratBody");
      if (host && host.getAttribute("data-slug") === slug) host.innerHTML = '<p class="vrat-loading">' + esc(tx("यह प्रविष्टि नहीं मिली।", "This entry could not be found.")) + ' <a href="/vrat">' + esc(tx("सभी व्रत देखें", "See all")) + '</a></p>';
    });
  }

  function viewHelp() {
    return '<main class="content-pad"><div class="page-header"><h1>' + bilingual("सहायता") + '</h1></div>' +
      '<div class="help-faq-list">' + HELP_FAQS.map(function (f) {
        return '<details class="help-faq-item"><summary>' + esc(f[0]) + '</summary><p>' + esc(f[1]) + '</p></details>';
      }).join("") + '</div>' +
      '<p class="help-contact">' + bilingual("अपना प्रश्न यहाँ नहीं मिला?") + ' <a href="/feedback">' + bilingual("हमें लिखें") + '</a></p>' +
      '</main>';
  }

  /* ---------------- विषय सुधार (content feedback) ---------------- */
  function viewFeedback() {
    return '<main class="content-pad"><div class="page-header"><h1>' + bilingual("विषय सुधार") + '</h1></div>' +
      '<p class="feedback-intro">' + bilingual("किसी ग्रंथ में त्रुटि, अशुद्ध पाठ, या कोई अन्य सुझाव हो तो कृपया नीचे बताएँ। आपका सुझाव इस उपकरण पर सुरक्षित रहता है और हमारी टीम द्वारा देखा जाएगा।") + '</p>' +
      '<form class="feedback-form" id="feedbackForm">' +
      '<label>' + bilingual("ग्रंथ / पृष्ठ का नाम (वैकल्पिक)") + '<input type="text" id="feedbackBook" placeholder="जैसे — श्रीमद्भगवद्गीता साधक संजीवनी"></label>' +
      '<label>' + bilingual("आपका सुझाव") + '<textarea id="feedbackText" rows="5" placeholder="यहाँ लिखें..." required></textarea></label>' +
      '<button type="submit" class="btn-primary">' + bilingual("सुझाव भेजें") + '</button>' +
      '</form>' +
      '<div id="feedbackHistory"></div>' +
      '</main>';
  }
  function getFeedbackList() { return readJSON(LS.feedback, []); }
  function addFeedback(book, text) {
    var list = getFeedbackList();
    list.unshift({ book: book, text: text, ts: Date.now() });
    writeJSON(LS.feedback, list.slice(0, 50));
  }
  function renderFeedbackHistory() {
    var wrap = document.getElementById("feedbackHistory");
    if (!wrap) return;
    var list = getFeedbackList();
    if (!list.length) { wrap.innerHTML = ""; return; }
    wrap.innerHTML = '<div class="page-header"><h2>' + bilingual("आपके पूर्व सुझाव") + '</h2></div>' +
      '<div class="comment-list">' + list.map(function (f) {
        return '<div class="comment-item"><div class="comment-head"><b>' + esc(f.book || "सामान्य सुझाव") + '</b>' +
          '<span class="comment-time">' + timeAgo(f.ts) + '</span></div><p>' + esc(f.text) + '</p></div>';
      }).join("") + '</div>';
  }

  /* ---------------- सेटिंग्स / खाता ---------------- */
  function viewSettings() {
    var user = getCurrentUser();
    var html = '<main class="content-pad"><div class="page-header"><h1>' + bilingual("सेटिंग्स", "Settings") + '</h1></div>';
    if (user) {
      html += '<div class="account-card">' +
        '<div class="account-name">' + esc(user.name) + (user.role === "admin" ? ' <span class="admin-role-badge admin">admin</span>' : '') + '</div>' +
        '<div class="account-email">' + esc(user.email) + '</div>' +
        '<button class="btn-outline" id="logoutBtn">लॉगआउट</button>' +
        (user.role === "admin" ? '<a class="btn-primary admin-settings-link" href="/admin">एडमिन पैनल खोलें</a>' : '') +
        '</div>';
    } else {
      html += '<div class="account-card"><p>अपनी पठन-प्रगति सभी उपकरणों पर सुरक्षित रखने और टिप्पणी करने के लिए साइन इन करें।</p>' +
        '<a class="btn-primary" href="/login">साइन इन करें</a> <a class="btn-outline" href="/signup">खाता बनाएं</a></div>';
    }
    var lang = getTaxLang();
    html += '<div class="account-card taxlang-card">' +
      '<div class="account-name">' + esc(tx("वर्गीकरण की भाषा", "Taxonomy language")) + '</div>' +
      '<p class="muted-note">' + esc(tx("श्रेणियों, फ़िल्टर और लेखक-भूमिकाओं (लेखक, टीकाकार, अनुवादक, प्रकाशक) के नाम किस भाषा में दिखें।",
        "Language for category names, filters and author roles (author, commentator, translator, publisher).")) + '</p>' +
      '<div class="taxlang-options">' +
      '<button type="button" class="btn-outline' + (lang === "hi" ? " active" : "") + '" data-taxlang="hi">हिन्दी</button>' +
      '<button type="button" class="btn-outline' + (lang === "en" ? " active" : "") + '" data-taxlang="en">English</button>' +
      '</div></div>';
    html += '</main>';
    return html;
  }

  /* ---------------- auth pages ---------------- */
  function googleButtonBlock() {
    if (!GOOGLE_CLIENT_ID) return "";
    return '<div id="googleSignInBtn" class="google-signin-btn"></div>' +
      '<div class="auth-divider"><span>' + bilingual("या", "or") + '</span></div>';
  }

  function viewLogin() {
    return '<main class="content-pad auth-page">' +
      '<div class="page-header"><h1>' + bilingual("साइन इन करें", "Sign in") + '</h1></div>' +
      '<div class="auth-error" id="authError"></div>' +
      googleButtonBlock() +
      '<form class="auth-form" id="loginForm">' +
      '<label>ईमेल<input type="text" id="loginEmail" autocomplete="username" required></label>' +
      '<label>पासवर्ड<input type="password" id="loginPassword" autocomplete="current-password" required></label>' +
      '<button type="submit" class="btn-primary">साइन इन करें</button>' +
      '</form>' +
      '<p class="auth-switch">खाता नहीं है? <a href="/signup">खाता बनाएं</a></p>' +
      '</main>';
  }

  function viewSignup() {
    return '<main class="content-pad auth-page">' +
      '<div class="page-header"><h1>' + bilingual("खाता बनाएं", "Create account") + '</h1></div>' +
      '<div class="auth-error" id="authError"></div>' +
      googleButtonBlock() +
      '<form class="auth-form" id="signupForm">' +
      '<label>नाम<input type="text" id="signupName" required></label>' +
      '<label>ईमेल<input type="text" id="signupEmail" autocomplete="username" required></label>' +
      '<label>पासवर्ड<input type="password" id="signupPassword" autocomplete="new-password" required minlength="4"></label>' +
      '<button type="submit" class="btn-primary">खाता बनाएं</button>' +
      '</form>' +
      '<p class="auth-switch">पहले से खाता है? <a href="/login">साइन इन करें</a></p>' +
      '</main>';
  }

  /* ---------------- लेखक (authors) ---------------- */
  /* Author portraits, keyed by the exact name used in the book data. */
  var AUTHOR_PHOTOS = {
    "महर्षि वेदव्यास": "assets/authors/ved-vyas.webp",
    "श्रद्धेय श्रीहनुमानप्रसादजी पोद्दार": "assets/authors/hanumanprasad-poddar.webp",
    "श्रद्धेय स्वामी श्रीरामसुखदासजी महाराज": "assets/authors/ramsukhdas.webp",
    "श्रद्धेय श्रीजयदयालजी गोयन्दका": "assets/authors/jaydayal-goyandka.webp",
    "श्रीगोस्वामी तुलसीदासजी": "assets/authors/tulsidas.webp",
    "स्वामी शरणानन्द जी महाराज": "assets/authors/sharananand.webp",
    "सुदर्शनसिंह ‘चक्र’": "assets/authors/sudarshansingh-chakra.webp"
  };

  function authorAvatarEl(author, size) {
    var name = String(author.name || "").trim();
    var photo = author.photoPath || AUTHOR_PHOTOS[name];
    if (photo) {
      return '<div class="cover cover-' + (size || "md") + ' has-img author-photo"><img src="' + esc(photo) + '" alt="' + esc(name) + '" loading="lazy"></div>';
    }
    var g = PALETTE[hashCode(name) % PALETTE.length];
    return '<div class="cover cover-' + (size || "md") + ' author-photo" style="background:linear-gradient(150deg,' + g[0] + ',' + g[1] + ')">' +
      '<span class="cover-letter">' + esc((name || "?").charAt(0)) + '</span></div>';
  }

  /* Rendered synchronously from the four book fields (see PEOPLE) -- no network call. */
  function viewAuthors() {
    var groups = PERSON_ROLES.map(function (role) {
      var list = PEOPLE.filter(function (p) { return p.roles[role.key].length; }).sort(function (a, b) {
        return b.roles[role.key].length - a.roles[role.key].length || a.name.localeCompare(b.name, "hi");
      });
      if (!list.length) return "";
      return '<section class="authors-group"><h2 class="authors-group-title">' + esc(roleLabel(role, true)) +
        ' <span class="cnt">(' + list.length + ')</span></h2><div class="authors-grid">' +
        list.map(function (p) {
          var n = p.roles[role.key].length;
          return '<a class="author-card" href="' + personPath(p.name) + '">' + authorAvatarEl({ name: p.name }, "md") +
            '<div class="author-card-name">' + esc(p.name) + '</div>' +
            '<div class="author-card-count">' + n + ' ' + booksWord(n) + '</div></a>';
        }).join("") + '</div></section>';
    }).join("");
    return '<main class="content-pad"><div class="page-header"><h1>' + esc(tx("लेखक", "Authors")) + '</h1>' + taxLangToggleHtml() + '</div>' +
      (groups || '<div class="empty-state">' + esc(tx("कोई लेखक नहीं मिला", "No authors found")) + '</div>') + '</main>';
  }

  function resolvePerson(x) {
    if (x === undefined || x === null) return null;
    var decoded;
    try { decoded = decodeURIComponent(x); } catch (e) { decoded = x; }
    return PEOPLE_BY_SLUG[decoded] || PEOPLE_BY_LEGACY_SLUG[decoded] || null;
  }

  function viewAuthor(p) {
    var chips = PERSON_ROLES.filter(function (r) { return p.roles[r.key].length; }).map(function (r) {
      return '<span class="tag">' + esc(roleLabel(r)) + ' · ' + p.roles[r.key].length + ' ' + booksWord(p.roles[r.key].length) + '</span>';
    }).join("");
    var sections = PERSON_ROLES.filter(function (r) { return p.roles[r.key].length; }).map(function (r) {
      return '<div class="page-header"><h2>' + esc(getTaxLang() === "en" ? "As " + r.en.toLowerCase() : r.label + " के रूप में") + ' (' + p.roles[r.key].length + ')</h2></div>' +
        '<div class="book-grid">' + p.roles[r.key].map(bookCard).join("") + '</div>';
    }).join("");
    return '<main class="content-pad author-page">' +
      '<a href="/authors" class="back-link">← ' + esc(tx("सभी लेखक", "All authors")) + '</a>' +
      '<div class="author-detail-head">' + authorAvatarEl({ name: p.name }, "lg") +
      '<div><h1>' + esc(p.name) + '</h1><div class="tag-row">' + chips + '</div></div></div>' +
      sections + '</main>';
  }

  /* ---------------- wiring for login/signup/authors/admin ----------------
     Kept as one function, called from the end of wireView(r), rather than scattered
     through wireView, since every piece here gates on an element that only exists on
     its own route (same `if (el) {...}` idiom the rest of wireView already uses) --
     this just keeps the new auth/author/admin code visually grouped in one place. */
  function wireExtraViews(r) {
    var googleBtnEl = document.getElementById("googleSignInBtn");
    if (googleBtnEl && GOOGLE_CLIENT_ID) {
      // The GSI <script> tag is loaded async/defer (index.html), so it may not have
      // finished executing yet when this first runs right after a render -- poll
      // briefly rather than silently rendering an empty button container.
      (function waitForGoogle(attemptsLeft) {
        if (!document.getElementById("googleSignInBtn")) return; // navigated away already
        if (window.google && window.google.accounts && window.google.accounts.id) {
          google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleCredential });
          google.accounts.id.renderButton(googleBtnEl, { theme: "outline", size: "large", width: 320, locale: "hi" });
        } else if (attemptsLeft > 0) {
          setTimeout(function () { waitForGoogle(attemptsLeft - 1); }, 200);
        }
      })(15);
    }

    var loginForm = document.getElementById("loginForm");
    if (loginForm) {
      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var errEl = document.getElementById("authError");
        errEl.textContent = "";
        apiPost("/api/auth/login", {
          email: document.getElementById("loginEmail").value,
          password: document.getElementById("loginPassword").value
        }).then(function (data) {
          CURRENT_USER = data.user;
          return syncProgressFromServer();
        }).then(function () {
          updateAuthChrome();
          navigate("/");
        }).catch(function (err) { errEl.textContent = err.message; });
      });
    }

    var signupForm = document.getElementById("signupForm");
    if (signupForm) {
      signupForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var errEl = document.getElementById("authError");
        errEl.textContent = "";
        apiPost("/api/auth/signup", {
          name: document.getElementById("signupName").value,
          email: document.getElementById("signupEmail").value,
          password: document.getElementById("signupPassword").value
        }).then(function (data) {
          CURRENT_USER = data.user;
          updateAuthChrome();
          navigate("/");
        }).catch(function (err) { errEl.textContent = err.message; });
      });
    }

    var logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        apiPost("/api/auth/logout", {}).catch(function () {}).then(function () {
          CURRENT_USER = null;
          updateAuthChrome();
          navigate("/");
        });
      });
    }

  }

  /** Google Identity Services callback -- receives a signed Google ID token (JWT) in
   *  response.credential, which the server verifies (server/lib/api.js, handleGoogleAuth)
   *  before creating a session. The token itself is never decoded client-side. */
  function handleGoogleCredential(response) {
    var errEl = document.getElementById("authError");
    apiPost("/api/auth/google", { credential: response.credential }).then(function (data) {
      CURRENT_USER = data.user;
      return syncProgressFromServer();
    }).then(function () {
      updateAuthChrome();
      navigate("/");
    }).catch(function (err) { if (errEl) errEl.textContent = err.message; else toast(err.message); });
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /** Shows/hides the sidebar's admin-only link and updates the profile button's
   *  destination (#/login when signed out, #/settings when signed in). Called once
   *  at boot and again right after login/signup/logout. */
  function updateAuthChrome() {
    var admin = isAdmin();
    document.querySelectorAll(".admin-only").forEach(function (el) { el.classList.toggle("is-hidden", !admin); });
    var profileBtn = document.getElementById("profileBtn");
    if (profileBtn) {
      profileBtn.setAttribute("data-logged-in", isLoggedIn() ? "1" : "0");
      // Google sign-in stores the account photo as avatarUrl; show it in place of the generic icon.
      var url = CURRENT_USER && typeof CURRENT_USER.avatarUrl === "string" && /^https:\/\//.test(CURRENT_USER.avatarUrl) ? CURRENT_USER.avatarUrl : "";
      var shown = profileBtn.getAttribute("data-avatar") || "";
      if (url !== shown) {
        profileBtn.setAttribute("data-avatar", url);
        if (url) {
          // no-referrer: Google's image host refuses some requests that carry another site's referrer
          profileBtn.innerHTML = '<img class="profile-btn-photo" alt="" referrerpolicy="no-referrer" src="' + esc(url) + '">';
          var img = profileBtn.firstChild;
          img.onerror = function () { profileBtn.setAttribute("data-avatar", ""); profileBtn.innerHTML = PROFILE_ICON_HTML; };
        } else {
          profileBtn.innerHTML = PROFILE_ICON_HTML;
        }
      }
    }
  }

  /* ---------------- router (real paths via the History API -- crawlable/SEO-friendly,
     unlike the old #/... hash routes which all collapsed to one URL for search engines) ---------------- */
  function parsePath() {
    var path = location.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
    var params = new URLSearchParams(location.search);
    return { path: path || "", params: params };
  }

  /* Client-side navigation: pushes the real URL, then re-renders -- the SPA equivalent
     of what a hashchange used to trigger automatically. */
  function navigate(path) {
    history.pushState(null, "", path);
    onNavigate();
  }

  /* Old #/library, #/book/12-style links (bookmarked or shared before this app switched
     from hash routing to real paths) still work: on boot, rewrite the hash straight into
     the equivalent real path before the first render. */
  function migrateLegacyHash() {
    var h = location.hash;
    if (!h || h.charAt(0) !== "#") return;
    var p = h.replace(/^#\/?/, "/");
    try { history.replaceState(null, "", (p || "/") + location.search); } catch (e) {}
  }

  /* Intercepts clicks on same-document, absolute-path links (e.g. href="/library") so
     navigation goes through pushState instead of a full page reload. Links to actual
     files -- book content under "Gita Press Books/..." (a relative href, see bookHref())
     external URLs, mailto:, etc. -- are all left alone since none of them start with "/". */
  function wireLinkInterception() {
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest("a[href]") : null;
      if (!a) return;
      if (a.target && a.target !== "" && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      var href = a.getAttribute("href");
      if (!href || href.charAt(0) !== "/") return;
      e.preventDefault();
      if (href !== location.pathname + location.search) navigate(href);
    });
  }

  function setActiveNav(path) {
    var map = { "": "home", "library": "library", "favorites": "favorites", "myreads": "myreads", "notes": "notes", "chat": "chat", "settings": "settings", "panchang": "panchang", "help": "help", "feedback": "feedback", "authors": "authors", "author": "authors", "audio": "audio", "gita": "gita", "sankalp": "home", "vrat": "home", "shalaka": "shalaka", "hanuman": "hanuman", "vangmay": "vangmay", "stotras": "stotras", "stotra": "stotras", "temples": "temples", "admin": "admin", "login": "login", "signup": "login" };
    var key = path.indexOf("audio/stotras") === 0 ? "stotraaudio" : map[path.split("/")[0]] || "";
    document.querySelectorAll("[data-nav]").forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-nav") === key);
    });
    // a sidebar group (e.g. प्रश्नावली) opens by itself when the page you are on is inside it
    document.querySelectorAll(".side-group").forEach(function (g) {
      var inside = !!g.querySelector("[data-nav].active");
      g.classList.toggle("has-active", inside);
      if (inside) setSideGroup(g, true);
    });
  }
  function setSideGroup(g, open) {
    g.classList.toggle("is-open", open);
    var b = g.querySelector(".side-group-btn");
    if (b) b.setAttribute("aria-expanded", open ? "true" : "false");
  }

  /* ---------------- per-page <title> / meta ----------------
     The static index.html carries the site-wide title and meta tags; a book page replaces
     them with "Swadhyay | स्वाध्याय — <book> | <publisher> | <author>" (publisher/author
     parts are left out when the book doesn't name one) and every other page restores the
     defaults captured on first use. */
  var DEFAULT_META = null;

  function metaNode(sel) { return document.querySelector(sel); }
  function setMetaAttr(sel, attr, value) {
    var el = metaNode(sel);
    if (el && value != null) el.setAttribute(attr, value);
  }

  function captureDefaultMeta() {
    if (DEFAULT_META) return;
    function attr(sel, a) { var el = metaNode(sel); return el ? el.getAttribute(a) : null; }
    DEFAULT_META = {
      title: document.title,
      desc: attr('meta[name="description"]', "content"),
      canonical: attr('link[rel="canonical"]', "href"),
      ogTitle: attr('meta[property="og:title"]', "content"),
      ogDesc: attr('meta[property="og:description"]', "content"),
      ogUrl: attr('meta[property="og:url"]', "content"),
      twTitle: attr('meta[name="twitter:title"]', "content"),
      twDesc: attr('meta[name="twitter:description"]', "content")
    };
  }

  function applyMeta(m) {
    document.title = m.title;
    setMetaAttr('meta[name="description"]', "content", m.desc);
    setMetaAttr('link[rel="canonical"]', "href", m.canonical);
    setMetaAttr('meta[property="og:title"]', "content", m.ogTitle);
    setMetaAttr('meta[property="og:description"]', "content", m.ogDesc);
    setMetaAttr('meta[property="og:url"]', "content", m.ogUrl);
    setMetaAttr('meta[name="twitter:title"]', "content", m.twTitle);
    setMetaAttr('meta[name="twitter:description"]', "content", m.twDesc);
  }

  /* Titles/descriptions come from seo-meta.js (shared with the server-side renderer, so a
     page's <title> is the same whether a crawler got it as HTML or the app set it here). */
  function setMeta(title, desc, canonicalPath) {
    captureDefaultMeta();
    var url = location.origin + canonicalPath;
    applyMeta({ title: title, desc: desc, canonical: url, ogTitle: title, ogDesc: desc, ogUrl: url, twTitle: title, twDesc: desc });
  }

  function setPageMeta(book, chapterLabel) {
    setMeta(SwadhyayMeta.bookTitle(book, chapterLabel), SwadhyayMeta.bookDescription(book, chapterLabel),
      /* A chapter URL is its own page (it has its own text on the server); the bare
         /read/<slug> just resumes the book, so it points at the book page. */
      chapterLabel ? readPath(book, reader.idx) : bookPath(book));
  }

  function resetPageMeta() {
    if (!DEFAULT_META) return;
    applyMeta(DEFAULT_META);
  }

  /* Title/meta for every non-book route: library (+ category), authors, one author, and
     the fixed pages (panchang/help/feedback/chat); anything else gets the site default. */
  function applyRouteMeta(seg, r, pageBook, pagePerson) {
    if (pageBook) { setPageMeta(pageBook); return; }
    if (pagePerson) {
      setMeta(SwadhyayMeta.personTitle(pagePerson), SwadhyayMeta.personDescription(pagePerson), personPath(pagePerson.name));
      return;
    }
    if (seg[0] === "library") {
      var cat = r.params.get("cat");
      var cm = cat && cat !== "all" ? CATEGORY_BY_KEY[cat] : null;
      if (cm) {
        var n = BOOKS.filter(function (b) { return b.categoryKeys.indexOf(cat) !== -1; }).length;
        setMeta(SwadhyayMeta.categoryTitle(cm), SwadhyayMeta.categoryDescription(cm, n), "/library?cat=" + encodeURIComponent(cat));
      } else {
        var lr = SwadhyayMeta.STATIC_ROUTES.library;
        setMeta(lr.title, lr.desc, "/library");
      }
      return;
    }
    if (seg[0] === "audiobooks") {
      var ab = (window.SWADHYAY_AUDIOBOOKS || []).filter(function (x) { return x.slug === seg[1]; })[0];
      setMeta("Swadhyay | स्वाध्याय — " + (ab ? ab.title + " | ऑडियो पुस्तक | " + ab.author : "ऑडियो पुस्तकें | Audio Books"),
        ab ? ab.title + " — अध्याय-वार ऑडियो, साथमें पाठ और सारांश।" : "धार्मिक ग्रंथ सुनें और साथमें पढ़ें। Listen to Hindu scriptures with the text.",
        ab ? "/audiobooks/" + ab.slug : "/audiobooks");
      return;
    }
    if (seg[0] === "audio" && seg[1] === "stotras") {
      setMeta("Swadhyay | स्वाध्याय — स्तोत्र ऑडियो | Stotra Audio", "स्तोत्र सुनें और साथमें पढ़ें। Listen to stotras with the text.", "/" + seg.slice(0, 4).join("/"));
      return;
    }
    if (seg[0] === "stotra" && seg[1] !== undefined) {
      var stb = resolveBookParam(seg[1]);
      if (stb && (stb.stotra || stb.stview)) {
        setMeta("Swadhyay | स्वाध्याय — " + stb.title + " | " + (stb.stotra ? "स्तोत्र पाठ एवं अर्थ | " + (stb.author || "Stotra") : "पाठ एवं अर्थ | " + (stb.author || "Upanishad")),
          stb.title + " — मूल पाठ, पद-विच्छेद एवं शब्दार्थ और भावार्थ सहित। " + stb.title + " with word-by-word meaning and translation.", "/stotra/" + encodeURIComponent(stb.slug));
        return;
      }
    }
    if (seg[0] === "vangmay" && seg[1] === "advaita") {
      setMeta("Swadhyay | स्वाध्याय — आदि शंकराचार्य की रचनाएँ | Advaita Vedanta: works attributed to Adi Shankaracharya",
        "आदि शंकराचार्य के भाष्य, प्रकरण-ग्रन्थ और स्तोत्र — सूची और पुस्तकालय में उपलब्ध ग्रंथों के सीधे लिंक। The works attributed to Adi Shankaracharya (bhashyas, prakarana texts, stotras), with direct links to the books in the library.",
        "/vangmay/advaita");
      return;
    }
    if (seg[0] === "temples" && seg[1] && window.SwadhyayTemples) {
      var god = window.SwadhyayTemples.deity(seg[1]), shrine = seg[2] ? window.SwadhyayTemples.temple(seg[1], seg[2]) : null;
      if (shrine) {
        var inTitle = function (parts) { return parts.filter(Boolean).join(", "); };   // not every temple has a district
        setMeta("Swadhyay | स्वाध्याय — " + inTitle([shrine.nameHi || shrine.name, shrine.districtHi || shrine.placeHi]) + " | " + inTitle([shrine.name, shrine.district || shrine.place, shrine.state]),
          [shrine.descriptionHi, shrine.description].filter(Boolean).join(" "), "/temples/" + shrine.god + "/" + shrine.id);
        return;
      }
      if (god) {
        setMeta("Swadhyay | स्वाध्याय — " + god.hi + " मन्दिर | " + god.en + " Temples", god.aboutHi + " — सूची एवं मानचित्र। " + god.aboutEn + ", with a map.", "/temples/" + god.key);
        return;
      }
    }
    var fixed = SwadhyayMeta.STATIC_ROUTES[seg[0]];
    if (fixed && seg.length === 1) { setMeta(fixed.title, fixed.desc, "/" + seg[0]); return; }
    resetPageMeta();
  }
  var lastRenderedPath = null;
  // what the वाङ्मय page needs from the library: the books, their addresses and covers
  // (sub = the second path segment, e.g. "advaita" on /vangmay/advaita)
  // what the stotra pages need from the library: the books, their addresses and covers, and a way to read a book's HTML
  function stotraCtx(book) {
    return { tx: tx, esc: esc, books: BOOKS, bookPath: bookPath, readPath: readPath, coverEl: coverEl, book: book || null,
      isFav: function (b) { return !!b && isFavorite(b.id); }, toggleFav: function (b) { return toggleFavorite(b.id); },
      loadText: function (b) { return fetch(b.contentHref || b.href).then(function (res) { if (!res.ok) throw new Error("fetch failed"); return res.text(); }); } };
  }
  function templesCtx() {
    var p = parsePath();
    return { tx: tx, esc: esc, sub: p.path.split("/")[1] || "", item: p.path.split("/")[2] || "", temple: p.params.get("t") || "", state: p.params.get("state") || "", q: p.params.get("q") || "" };
  }
  function vangmayCtx() { return { tx: tx, esc: esc, books: BOOKS, bookPath: bookPath, readPath: readPath, coverEl: coverEl, sub: parsePath().path.split("/")[1] || "" }; }

  function render() {
    migrateLegacyHash();
    var r = parsePath();
    var root = document.getElementById("viewRoot");
    var body = document.body;
    var top = document.getElementById("subTopbar");

    var seg = r.path.split("/");

    var focusedEl = document.activeElement;
    var focusedId = focusedEl && focusedEl.id && (focusedEl === document.getElementById("librarySearch") || focusedEl === document.getElementById("homeSearch")) ? focusedEl.id : null;
    var focusedSelStart = focusedId ? focusedEl.selectionStart : null;
    var focusedSelEnd = focusedId ? focusedEl.selectionEnd : null;
    var samePath = r.path === lastRenderedPath;

    if (seg[0] === "read" && seg[1] !== undefined) {
      var rBook = resolveBookParam(seg[1]);
      var rCh = seg[2] !== undefined ? parseInt(seg[2], 10) : null;
      if (!rBook) { navigate("/library"); return; }
      if (rBook.stotra || rBook.stview) { try { history.replaceState(null, "", readPath(rBook)); } catch (e) {} render(); return; }   // old /read/<stotra> links land in the stotra viewer
      var rSegDecoded; try { rSegDecoded = decodeURIComponent(seg[1]); } catch (e) { rSegDecoded = seg[1]; }
      if (rSegDecoded !== rBook.slug) { try { history.replaceState(null, "", readPath(rBook, isNaN(rCh) ? null : rCh) + location.search); } catch (e) {} }   // earlier address -> current one
      setPageMeta(rBook);
      openReader(rBook.id, rCh, r.params.get("a"));
      setActiveNav(r.path);
      return;
    }
    closeReader();

    var html = "";
    var pageBook = null, pagePerson = null;
    body.classList.toggle("is-home", seg[0] === "" || seg[0] === "home");

    if (seg[0] === "" || seg[0] === "home") { html = viewHome(); }
    else if (seg[0] === "library") { html = viewLibrary(r.params); }
    else if (seg[0] === "book" && seg[1] !== undefined) {
      var bBook = resolveBookParam(seg[1]);
      if (!bBook) { html = viewHome(); }
      else {
        /* A legacy #/book/12 link lands here with a numeric id in the URL -- swap it for
           the real slug URL (replace, not push, so it doesn't add a back-button entry). */
        var bSegDecoded; try { bSegDecoded = decodeURIComponent(seg[1]); } catch (e) { bSegDecoded = seg[1]; }
        if (bSegDecoded !== bBook.slug) { try { history.replaceState(null, "", bookPath(bBook) + location.search); } catch (e) {} }
        html = viewBook(bBook.id);
        pageBook = bBook;
      }
    }
    else if (seg[0] === "favorites") { html = viewFavorites(); }
    else if (seg[0] === "myreads") { html = viewMyReads(); }
    else if (seg[0] === "notes") { html = viewStub("मेरे ग्रंथ", "My Scriptures"); }
    else if (seg[0] === "chat") { html = viewChat(); }
    else if (seg[0] === "panchang") { html = viewPanchang(); }
    else if (seg[0] === "help") { html = viewHelp(); }
    else if (seg[0] === "feedback") { html = viewFeedback(); }
    else if (seg[0] === "settings") { html = viewSettings(); }
    else if (seg[0] === "subscribe") { html = viewStub("सदस्यता", "Subscribe"); }
    else if (seg[0] === "login") { if (isLoggedIn()) { navigate("/"); return; } html = viewLogin(); }
    else if (seg[0] === "signup") { if (isLoggedIn()) { navigate("/"); return; } html = viewSignup(); }
    else if (seg[0] === "authors") { html = viewAuthors(); }
    else if (seg[0] === "audio" && seg[1] === "stotras") { html = window.SwadhyayStotraAudio ? window.SwadhyayStotraAudio.pageHtml() : viewHome(); }
    else if (seg[0] === "audio") { html = window.SwadhyayAudio ? window.SwadhyayAudio.pageHtml() : viewHome(); }
    else if (seg[0] === "audiobooks") { html = window.SwadhyayAudiobook ? window.SwadhyayAudiobook.pageHtml() : viewHome(); }
    else if (seg[0] === "vrat") { html = seg[1] ? viewVrat(decodeURIComponent(seg[1])) : viewVratList(); }
    else if (seg[0] === "sankalp") { html = window.SwadhyaySankalp ? window.SwadhyaySankalp.pageHtml() : viewHome(); }
    else if (seg[0] === "gita") { html = window.SwadhyayGita ? window.SwadhyayGita.pageHtml() : viewHome(); }
    else if (seg[0] === "gita-pat-test") { html = window.SwadhyayGitaPat ? window.SwadhyayGitaPat.pageHtml(seg[1], tx) : viewHome(); }
    else if (seg[0] === "shalaka") { html = window.SwadhyayShalaka ? window.SwadhyayShalaka.pageHtml() : viewHome(); }
    else if (seg[0] === "hanuman") { html = window.SwadhyayHanuman ? window.SwadhyayHanuman.pageHtml() : viewHome(); }
    else if (seg[0] === "vangmay") { html = window.SwadhyayVangmay ? window.SwadhyayVangmay.pageHtml(vangmayCtx()) : viewHome(); }
    else if (seg[0] === "temples") {
      if (!window.SwadhyayTemples) html = viewHome();
      else {
        // an address that names no deity, or no temple of that deity, falls back to the page above it
        var tUp = seg[1] && !window.SwadhyayTemples.deity(seg[1]) ? "/temples" : seg[2] && !window.SwadhyayTemples.temple(seg[1], seg[2]) ? "/temples/" + seg[1] : "";
        if (tUp) { try { history.replaceState(null, "", tUp); } catch (e) {} r = parsePath(); seg = r.path.split("/"); }
        html = window.SwadhyayTemples.pageHtml(templesCtx());
      }
    }
    else if (seg[0] === "stotras") { html = window.SwadhyayStotra ? window.SwadhyayStotra.hubHtml(stotraCtx()) : viewHome(); }
    else if (seg[0] === "stotra" && seg[1] !== undefined) {
      var sBook = resolveBookParam(seg[1]);
      if (sBook && (sBook.stotra || sBook.stview) && window.SwadhyayStotra) { html = window.SwadhyayStotra.viewerHtml(stotraCtx(sBook)); }
      else { try { history.replaceState(null, "", sBook ? bookPath(sBook) : "/stotras"); } catch (e) {} html = sBook ? viewBook(sBook.id) : (window.SwadhyayStotra ? window.SwadhyayStotra.hubHtml(stotraCtx()) : viewHome()); pageBook = sBook; }
    }
    else if (seg[0] === "author" && seg[1] !== undefined) {
      var aPerson = resolvePerson(seg[1]);
      if (aPerson) {
        /* An earlier Devanagari address -> swap it for the current Roman one. */
        var aSegDecoded; try { aSegDecoded = decodeURIComponent(seg[1]); } catch (e) { aSegDecoded = seg[1]; }
        if (aSegDecoded !== aPerson.slug) { try { history.replaceState(null, "", personPath(aPerson.name) + location.search); } catch (e) {} }
        html = viewAuthor(aPerson); pagePerson = aPerson;
      }
      else {
        /* An old /author/<number> link (from before authors were slugged by name) -- or a
           name that no longer exists -- lands on the full authors list instead. */
        try { history.replaceState(null, "", "/authors"); } catch (e) {}
        html = viewAuthors();
      }
    }
    else if (seg[0] === "admin") {
      /* the admin panel is its own page (/admin/): signed-in admins are sent there, everyone else to the sign-in page */
      if (!isAdmin()) { navigate("/login"); return; }
      if (location.pathname !== "/admin/") { window.location.replace("/admin/"); return; }
      /* Already at /admin/ yet the main app answered: this server does not serve the admin page (restart it / redeploy). Never redirect again. */
      html = '<main class="content-pad"><div class="empty-state">The admin panel files are not available on this server. Restart the server (or redeploy), then open /admin/ again.</div></main>';
    }
    else { html = viewHome(); }

    if (window.SwadhyayTemples) window.SwadhyayTemples.unmount();   // a map on the page being left is released
    root.innerHTML = html;
    applyRouteMeta(seg, r, pageBook, pagePerson);
    setActiveNav(r.path);
    if (!samePath) window.scrollTo(0, 0);
    lastRenderedPath = r.path;
    wireView(r);
    applyHeroBanner();
    if (window.SwadhyayAudio) window.SwadhyayAudio.mount({ tx: tx, toast: toast });
    if (window.SwadhyayAudiobook) window.SwadhyayAudiobook.mount({ tx: tx, toast: toast, navigate: navigate, segs: seg, params: r.params,
      bookCss: SITE_STATE.css && SITE_STATE.css.books,
      bookUrl: function (file) { var b = BOOKS.filter(function (x) { return x.file === file; })[0]; return b ? bookPath(b) : null; } });
    if (window.SwadhyayStotraAudio) window.SwadhyayStotraAudio.mount({ tx: tx, segs: seg });
    if (window.SwadhyayDaily) window.SwadhyayDaily.mount({ tx: tx, toast: toast });
    if (seg[0] === "vrat") { if (seg[1]) loadVratDetail(decodeURIComponent(seg[1])); else wireVratList(); }
    if (window.SwadhyaySankalp && seg[0] === "sankalp") window.SwadhyaySankalp.mount({ tx: tx, toast: toast });
    if (window.SwadhyayGita && seg[0] === "gita") window.SwadhyayGita.mount({ tx: tx, toast: toast });
    if (window.SwadhyayGitaPat && seg[0] === "gita-pat-test") window.SwadhyayGitaPat.mount({ tx: tx, toast: toast });
    if (window.SwadhyayShalaka && seg[0] === "shalaka") window.SwadhyayShalaka.mount({ tx: tx, toast: toast });
    if (window.SwadhyayHanuman && seg[0] === "hanuman") window.SwadhyayHanuman.mount({ tx: tx, toast: toast });
    if (window.SwadhyayVangmay && seg[0] === "vangmay") window.SwadhyayVangmay.mount(vangmayCtx());
    if (window.SwadhyayTemples && seg[0] === "temples") window.SwadhyayTemples.mount(templesCtx());
    if (window.SwadhyayStotra && seg[0] === "stotras") window.SwadhyayStotra.mountHub(stotraCtx());
    if (window.SwadhyayStotra && seg[0] === "stotra" && seg[1] !== undefined) { var sb2 = resolveBookParam(seg[1]); if (sb2 && (sb2.stotra || sb2.stview)) window.SwadhyayStotra.mountViewer(stotraCtx(sb2)); }
    loadQuoteOfTheDay();
    if (seg[0] === "chat") wireChatView();

    if (focusedId) {
      var toFocus = document.getElementById(focusedId);
      if (toFocus) {
        toFocus.focus();
        if (typeof focusedSelStart === "number") {
          try { toFocus.setSelectionRange(focusedSelStart, focusedSelEnd); } catch (e) {}
        }
      }
    }
  }

  function wireView(r) {
    document.querySelectorAll("[data-fav]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        var id = parseInt(btn.getAttribute("data-fav"), 10);
        var nowFav = toggleFavorite(id);
        btn.classList.toggle("active", nowFav);
        if (btn.id === "favBtn") btn.innerHTML = favBtnInner(nowFav);
      });
    });

    document.querySelectorAll(".row-scroll-wrap").forEach(function (wrap) {
      var scroller = wrap.querySelector(".row-scroll");
      var prev = wrap.querySelector(".prev"), next = wrap.querySelector(".next");
      if (prev) prev.addEventListener("click", function () { scroller.scrollBy({ left: -600, behavior: "smooth" }); });
      if (next) next.addEventListener("click", function () { scroller.scrollBy({ left: 600, behavior: "smooth" }); });
    });

    document.querySelectorAll(".cat-tabs-wrap").forEach(function (wrap) {
      var scroller = wrap.querySelector(".cat-tabs");
      var prev = wrap.querySelector(".prev"), next = wrap.querySelector(".next");
      if (prev) prev.addEventListener("click", function () { scroller.scrollBy({ left: -Math.max(240, scroller.clientWidth * 0.7), behavior: "smooth" }); });
      if (next) next.addEventListener("click", function () { scroller.scrollBy({ left: Math.max(240, scroller.clientWidth * 0.7), behavior: "smooth" }); });
      /* each arrow shows only while there is more to see in that direction (and the strip fades out under it) */
      var edges = function () {
        wrap.classList.toggle("at-start", scroller.scrollLeft <= 2);
        wrap.classList.toggle("at-end", scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 2);
      };
      scroller.addEventListener("scroll", edges, { passive: true });
      window.addEventListener("resize", edges);
      edges(); setTimeout(edges, 300);
    });

    fitLibBar();
    if (document.getElementById("libBar")) {
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitLibBar);
      setTimeout(fitLibBar, 300);
    }

    document.querySelectorAll(".hero-chips .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        navigate("/library?cat=all&q=" + encodeURIComponent(chip.getAttribute("data-q")));
      });
    });

    var homeSearch = document.getElementById("homeSearch");
    if (homeSearch) {
      homeSearch.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && homeSearch.value.trim()) {
          navigate("/library?cat=all&q=" + encodeURIComponent(homeSearch.value.trim()));
        }
      });
    }

    var librarySearch = document.getElementById("librarySearch");
    if (librarySearch) {
      var t = null;
      var libSearchClear = document.getElementById("librarySearchClear");
      if (libSearchClear) {
        libSearchClear.addEventListener("click", function () {
          clearTimeout(t);
          librarySearch.value = "";
          libSearchClear.hidden = true;
          navigate(parsePath().params.get("layout") === "new" ? libUrl({ q: null }) : "/library?cat=" + encodeURIComponent(parsePath().params.get("cat") || "all"));
          setTimeout(function () { var el = document.getElementById("librarySearch"); if (el) el.focus(); }, 0);
        });
      }
      /* book titles that match what is typed, listed under the search bar (the page's own list below is filtered as before) */
      var suggestBox = document.getElementById("librarySuggest");
      var showSuggest = function () {
        if (!suggestBox) return;
        var v = librarySearch.value.trim(), ql = v.toLowerCase(), hits = [];
        if (v && document.activeElement === librarySearch) {
          var rank = function (b) { var i = b.title.toLowerCase().indexOf(ql); return i === 0 ? 0 : i > 0 ? 1 : 2; };
          hits = BOOKS.filter(function (b) { return matchesQuery(b, v); })
            .sort(function (a, b) { return rank(a) - rank(b) || a.title.localeCompare(b.title, "hi"); }).slice(0, 8);
        }
        if (!hits.length) { suggestBox.hidden = true; suggestBox.innerHTML = ""; return; }
        suggestBox.innerHTML = hits.map(function (b) {
          return '<a class="lib-sg-item" role="option" href="' + bookPath(b) + '">' + coverEl(b, "sm") +
            '<span class="lib-sg-tx"><span class="lib-sg-ti">' + esc(b.title) + '</span><span class="lib-sg-au">' + esc(b.author || "") + '</span></span></a>';
        }).join("");
        suggestBox.hidden = false;
      };
      if (suggestBox) {
        suggestBox.addEventListener("mousedown", function (e) { e.preventDefault(); });          // a click on a title must not first blur the search box
        librarySearch.addEventListener("focus", showSuggest);
        librarySearch.addEventListener("blur", function () { setTimeout(function () { suggestBox.hidden = true; }, 120); });
        librarySearch.addEventListener("keydown", function (e) { if (e.key === "Escape") suggestBox.hidden = true; });
      }
      librarySearch.addEventListener("input", function () {
        if (libSearchClear) libSearchClear.hidden = !librarySearch.value;
        showSuggest();
        clearTimeout(t);
        t = setTimeout(function () {
          var p = parsePath().params;
          var cat = p.get("cat") || "all";
          if (p.get("layout") === "new") { navigate(libUrl({ q: librarySearch.value || null })); return; }
          navigate("/library?cat=" + encodeURIComponent(cat) + (librarySearch.value ? "&q=" + encodeURIComponent(librarySearch.value) : ""));
        }, 250);
      });
      setTimeout(showSuggest, 0);                                   // the page was just redrawn while typing: bring the list back
    }

    var loadSentinel = document.getElementById("libraryLoadSentinel");
    if (loadSentinel && window.IntersectionObserver) {
      var io = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          io.disconnect();
          libraryState.page++;
          render();
        }
      }, { rootMargin: "600px" });
      io.observe(loadSentinel);
    }

    /* new library layout: dropdowns, sort, grid/list, listen buttons, the filter panel on small screens */
    var lib2Page = document.querySelector(".lib2-page");
    if (lib2Page) {
      document.querySelectorAll("[data-dd-toggle]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-dd-toggle"), dd = btn.closest(".lib2-dd"), menu = dd.querySelector(".lib2-dd-menu");
          var willOpen = menu.hidden;
          document.querySelectorAll(".lib2-dd").forEach(function (o) { o.classList.remove("open"); o.querySelector(".lib2-dd-menu").hidden = true; o.querySelector(".lib2-dd-btn").setAttribute("aria-expanded", "false"); });
          menu.hidden = !willOpen; dd.classList.toggle("open", willOpen); btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
          lib2Open = willOpen ? id : "";
          if (willOpen) { var f = menu.querySelector("[data-dd-find]"); if (f) f.focus(); }
        });
      });
      document.querySelectorAll("[data-dd-opt]").forEach(function (cb) {
        cb.addEventListener("change", function () {
          var id = cb.getAttribute("data-dd-opt");
          var vals = Array.prototype.map.call(document.querySelectorAll('[data-dd-opt="' + id + '"]:checked'), function (c) { return c.value; });
          lib2Open = id;
          navigate(libUrl(id === "cat" ? { cat: vals.join(",") } : { by: vals.join("|") }));
        });
      });
      document.querySelectorAll("[data-dd-clear]").forEach(function (b) {
        b.addEventListener("click", function () { var id = b.getAttribute("data-dd-clear"); lib2Open = id; navigate(libUrl(id === "cat" ? { cat: null } : { by: null })); });
      });
      document.querySelectorAll("[data-dd-close]").forEach(function (b) {
        b.addEventListener("click", function () { lib2Open = ""; document.querySelectorAll(".lib2-dd").forEach(function (o) { o.classList.remove("open"); o.querySelector(".lib2-dd-menu").hidden = true; }); });
      });
      document.querySelectorAll("[data-dd-find]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var v = inp.value.trim().toLowerCase();
          inp.parentNode.querySelectorAll(".lib2-opt").forEach(function (o) { o.hidden = !!v && o.textContent.toLowerCase().indexOf(v) === -1; });
        });
      });
      document.addEventListener("mousedown", function lib2Out(e) {
        if (!document.body.contains(lib2Page)) { document.removeEventListener("mousedown", lib2Out); return; }
        if (e.target.closest && e.target.closest(".lib2-dd")) return;
        if (lib2Open) {
          lib2Open = "";
          document.querySelectorAll(".lib2-dd").forEach(function (o) { o.classList.remove("open"); o.querySelector(".lib2-dd-menu").hidden = true; o.querySelector(".lib2-dd-btn").setAttribute("aria-expanded", "false"); });
        }
      });
      document.querySelectorAll("[data-lib2-filter]").forEach(function (r) {
        r.addEventListener("change", function () { navigate(libUrl({ filter: r.value === "all" ? null : r.value })); });
      });
      var lib2Sort = document.getElementById("lib2Sort");
      if (lib2Sort) lib2Sort.addEventListener("change", function () { navigate(libUrl({ sort: lib2Sort.value === "az" ? null : lib2Sort.value })); });
      document.querySelectorAll("[data-lib2-view]").forEach(function (b) {
        b.addEventListener("click", function () { navigate(libUrl({ view: b.getAttribute("data-lib2-view") === "grid" ? null : "list" })); });
      });
      document.querySelectorAll("[data-lib2-listen]").forEach(function (b) {
        b.addEventListener("click", function () { if (isSubscribed()) { toast("प्लेबैक जल्द उपलब्ध होगा"); } else { showSubscribeModal(); } });
      });
      var lib2Toggle = document.getElementById("lib2PanelToggle");
      if (lib2Toggle) lib2Toggle.addEventListener("click", function () { document.getElementById("lib2Panel").classList.toggle("show"); });
    }
    var startBtn = document.getElementById("startReadingBtn");
    if (startBtn) {
      var startBtnBook = resolveBookParam(r.path.split("/")[1]);
      startBtn.addEventListener("click", function () { if (startBtnBook) recordOpen(startBtnBook.id); });
    }
    var shareBtn = document.getElementById("shareBtn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        var book = resolveBookParam(r.path.split("/")[1]);
        var url = location.href;
        if (navigator.share) navigator.share({ title: book.title, url: url }).catch(function () {});
        else { navigator.clipboard && navigator.clipboard.writeText(url); toast(tx("लिंक कॉपी हो गया", "Link copied")); }
      });
    }
    var listenBtn = document.getElementById("listenBtn");
    if (listenBtn) {
      listenBtn.addEventListener("click", function () {
        if (isSubscribed()) { toast("प्लेबैक जल्द उपलब्ध होगा"); }
        else { showSubscribeModal(); }
      });
    }
    var clearBtn = document.getElementById("clearHistoryBtn");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      if (confirm("क्या आप अपना पठन इतिहास मिटाना चाहते हैं?")) { clearHistory(); render(); }
    });

    var detailTabs = document.getElementById("detailTabs");
    if (detailTabs) {
      var bookId = parseInt(detailTabs.getAttribute("data-book"), 10);
      var book = BOOKS_BY_ID[bookId];
      var panels = document.querySelectorAll(".detail-tab-panel");
      var commentsLoaded = false;
      loadPreface(book);
      detailTabs.querySelectorAll(".detail-tab").forEach(function (tabBtn) {
        tabBtn.addEventListener("click", function () {
          var target = tabBtn.getAttribute("data-tab");
          detailTabs.querySelectorAll(".detail-tab").forEach(function (t) { t.classList.toggle("active", t === tabBtn); });
          panels.forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-panel") === target); });
          if (target === "toc") {
            var tocPanel = document.getElementById("tocPanel");
            if (tocPanel && !tocPanel.hasChildNodes()) loadTOC(book, tocPanel);
          }
          if (target === "comments" && !commentsLoaded) {
            commentsLoaded = true;
            refreshCommentList(book);
          }
        });
      });

      var tocPanelEl = document.getElementById("tocPanel");
      if (tocPanelEl) {
        tocPanelEl.addEventListener("click", function (e) {
          var toggle = e.target.closest(".toc-toggle");
          if (!toggle) return;
          var section = toggle.closest(".toc-section");
          var wasOpen = section.classList.contains("open");
          tocPanelEl.querySelectorAll(".toc-section.open").forEach(function (s) { s.classList.remove("open"); });
          if (!wasOpen) section.classList.add("open");
        });
      }

      var commentForm = document.getElementById("commentForm");
      if (commentForm) {
        commentForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var textarea = document.getElementById("commentText");
          var submitBtn = commentForm.querySelector("button[type=submit]");
          var text = textarea.value;
          if (!text.trim()) return;
          if (submitBtn) submitBtn.disabled = true;
          addComment(book.file, text).then(function () {
            textarea.value = "";
            commentsLoaded = true;
            return refreshCommentList(book);
          }).catch(function (err) {
            toast(err.message || "टिप्पणी भेजने में त्रुटि हुई");
          }).then(function () {
            if (submitBtn) submitBtn.disabled = false;
          });
        });
      }
    }

    /* ---- पंचांग: शहर चयन (home card + full page) ---- */
    document.querySelectorAll("#panchangCitySelect, #panchangPageCitySelect").forEach(function (sel) {
      sel.addEventListener("change", function () { setPanchangCity(sel.value); render(); });
    });

    document.querySelectorAll("button[data-taxlang]").forEach(function (btn) {
      btn.addEventListener("click", function () { setTaxLang(btn.getAttribute("data-taxlang")); render(); });
    });
    document.querySelectorAll("button[data-taxlang-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () { setTaxLang(getTaxLang() === "en" ? "hi" : "en"); render(); });
    });

    document.querySelectorAll(".pw-day").forEach(function (btn) {
      btn.addEventListener("click", function () {
        panchangState.dayOffset = parseInt(btn.getAttribute("data-offset"), 10);
        render();
      });
    });

    var panchangWeekWrap = document.querySelector(".panchang-week-wrap");
    if (panchangWeekWrap) {
      var pwStrip = document.getElementById("panchangWeekStrip");
      var pwPrev = panchangWeekWrap.querySelector(".prev"), pwNext = panchangWeekWrap.querySelector(".next");
      if (pwPrev) pwPrev.addEventListener("click", function () { pwStrip.scrollBy({ left: -300, behavior: "smooth" }); });
      if (pwNext) pwNext.addEventListener("click", function () { pwStrip.scrollBy({ left: 300, behavior: "smooth" }); });
      var pwActive = pwStrip.querySelector(".pw-day.active");
      if (pwActive) pwActive.scrollIntoView({ inline: "center", block: "nearest" });
    }

    /* ---- ग्रंथों से पूछें AI: home card ---- */
    var homeAiForm = document.getElementById("homeAiForm");
    if (homeAiForm) {
      homeAiForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = document.getElementById("homeAiInput");
        var q = (input.value || "").trim();
        askAI(q);
      });
    }
    document.querySelectorAll(".ai-topic-chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll(".ai-topic-chip").forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        var t = chip.getAttribute("data-q");
        var input = document.getElementById("homeAiInput");
        if (t !== "सभी ग्रंथ" && input) { input.placeholder = t + " से संबंधित प्रश्न पूछें…"; input.focus(); }
      });
    });
    /* ---- विषय सुधार फ़ॉर्म ---- */
    var feedbackForm = document.getElementById("feedbackForm");
    if (feedbackForm) {
      renderFeedbackHistory();
      feedbackForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var bookInput = document.getElementById("feedbackBook");
        var textInput = document.getElementById("feedbackText");
        var text = (textInput.value || "").trim();
        if (!text) return;
        addFeedback((bookInput.value || "").trim(), text);
        bookInput.value = ""; textInput.value = "";
        renderFeedbackHistory();
        toast("धन्यवाद! आपका सुझाव प्राप्त हुआ");
      });
    }

    wireExtraViews(r);
  }

  /* Sends a question to the प्रश्नोत्तर (chat) page, prefilling the input rather than
     auto-submitting -- lets the visitor review/edit before it actually goes out. */
  function askAI(q) {
    chatState.pendingInput = q || "";
    if (location.pathname === "/chat") { rerenderChat(); focusChatInput(); }
    else navigate("/chat");
  }
  function focusChatInput() {
    var input = document.getElementById("chatInput");
    if (input && chatState.pendingInput) {
      input.value = chatState.pendingInput;
      chatState.pendingInput = "";
      input.focus();
    }
  }

  function toast(msg) {
    var el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add("show"); }, 10);
    setTimeout(function () { el.remove(); }, 2200);
  }

  function closeSubscribeModal() {
    var overlay = document.getElementById("subscribeModalOverlay");
    if (overlay) overlay.remove();
    document.removeEventListener("keydown", subscribeModalEsc);
  }
  function subscribeModalEsc(e) { if (e.key === "Escape") closeSubscribeModal(); }

  function showSubscribeModal() {
    if (document.getElementById("subscribeModalOverlay")) return;
    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "subscribeModalOverlay";
    overlay.innerHTML =
      '<div class="modal-card subscribe-modal">' +
      '<button class="modal-close" id="subscribeModalClose" aria-label="बंद करें">✕</button>' +
      '<div class="subscribe-modal-icon">🎧</div>' +
      '<h3>' + bilingual("यह सुविधा सदस्यों के लिए है", "This feature is for subscribers") + '</h3>' +
      '<p>' + bilingual("पुस्तकें सुनने के लिए स्वाध्याय सदस्यता लें।", "Subscribe to Swadhyay to listen to books.") + '</p>' +
      '<a href="/subscribe" class="btn-primary" id="subscribeModalCta">' + bilingual("सदस्यता लें", "Subscribe now") + '</a>' +
      '</div>';
    document.body.appendChild(overlay);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSubscribeModal(); });
    var closeBtn = document.getElementById("subscribeModalClose");
    if (closeBtn) closeBtn.addEventListener("click", closeSubscribeModal);
    var cta = document.getElementById("subscribeModalCta");
    if (cta) cta.addEventListener("click", closeSubscribeModal);
    document.addEventListener("keydown", subscribeModalEsc);
  }

  /* ---------------- global chrome wiring ---------------- */
  function initChrome() {
    setTheme(getTheme());

    var sideLang = document.getElementById("sideLangSwitch");
    if (sideLang) sideLang.addEventListener("click", function () {
      setTaxLang(getTaxLang() === "en" ? "hi" : "en");
      render();
    });

    var heroResizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(heroResizeTimer);
      heroResizeTimer = setTimeout(applyHeroBanner, 200);
    });

    var themeSwitch = document.getElementById("themeSwitch");
    if (themeSwitch) {
      themeSwitch.checked = getTheme() === "dark";
      themeSwitch.addEventListener("change", function () { setTheme(themeSwitch.checked ? "dark" : "light"); });
    }
    document.querySelectorAll(".global-search-btn").forEach(function (b) {
      b.addEventListener("click", function () { navigate("/library"); });
    });

    var profileBtn = document.getElementById("profileBtn");
    if (profileBtn) profileBtn.addEventListener("click", function () { navigate(isLoggedIn() ? "/settings" : "/login"); });

    var bellBtn = document.getElementById("notifyBtn");
    if (bellBtn) bellBtn.addEventListener("click", function () { toast("अभी कोई नई सूचना नहीं है"); });

    var sidebar = document.querySelector(".sidebar");
    var scrim = document.getElementById("sidebarScrim");
    function closeSidebarDrawer() {
      if (sidebar) sidebar.classList.remove("open");
      if (scrim) scrim.classList.remove("show");
    }
    var drawerBtn = document.getElementById("appDrawerBtn");
    if (drawerBtn) {
      drawerBtn.addEventListener("click", function () {
        if (sidebar) sidebar.classList.add("open");
        if (scrim) scrim.classList.add("show");
      });
    }
    if (scrim) scrim.addEventListener("click", closeSidebarDrawer);
    document.querySelectorAll(".sidebar [data-nav]").forEach(function (link) {
      link.addEventListener("click", closeSidebarDrawer);
    });
    document.querySelectorAll(".side-group-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var g = btn.closest(".side-group");
        if (g) setSideGroup(g, !g.classList.contains("is-open"));
      });
    });

    window.addEventListener("scroll", updateTopbarSolidity, { passive: true });
    initLibTray();
  }


  /* ---------------- library: search + filters fold into a pull-down tray once scrolled past ----------------
     At the top of the page they sit in the page as before.  When they have scrolled up under the top bar, a filter button appears in the
     bar (desktop and mobile) and pulls them down as a tray; the page keeps its height, so nothing jumps. */
  /* the library bar is one line: show as many category tabs as fit, fold the rest into the "अन्य" menu (on a phone the tabs just scroll) */
  function fitLibBar() {
    var cats = document.getElementById("libCats"), more = document.getElementById("libMore"), menu = document.getElementById("libMoreMenu");
    if (!cats || !more || !menu) return;
    var tabs = [].slice.call(cats.children);
    tabs.forEach(function (t) { t.hidden = false; });
    menu.innerHTML = ""; menu.hidden = true; more.hidden = true;
    var mb = document.getElementById("libMoreBtn"); if (mb) { mb.setAttribute("aria-expanded", "false"); mb.classList.remove("active"); }
    if (cats.scrollWidth <= cats.clientWidth + 1) return;
    more.hidden = false;
    var i = tabs.length;
    while (i > 1 && cats.scrollWidth > cats.clientWidth + 1) { i--; tabs[i].hidden = true; }
    var activeHidden = null;
    tabs.forEach(function (t) {
      if (!t.hidden) return;
      var c = t.cloneNode(true); c.hidden = false; c.className = "lib-more-item" + (t.classList.contains("active") ? " active" : "");
      menu.appendChild(c);
      if (t.classList.contains("active")) activeHidden = t;
    });
    var lb = more.querySelector(".lib-more-lb");
    if (lb) lb.textContent = activeHidden ? activeHidden.querySelector(".cat-nm").textContent : tx("अन्य", "More");
    if (mb && activeHidden) mb.classList.add("active");
  }
  function closeLibMenus() {
    var m = document.getElementById("libMoreMenu"), f = document.getElementById("libFilterMenu"), mb = document.getElementById("libMoreBtn"), fb = document.getElementById("libFilterBtn");
    if (m) m.hidden = true; if (f) f.hidden = true;
    if (mb) mb.setAttribute("aria-expanded", "false"); if (fb) fb.setAttribute("aria-expanded", "false");
  }
  var libTrayTick = false;
  function libTrayEl() { return document.getElementById("libControls"); }
  function setLibTrayOpen(open) {
    var c = libTrayEl(), btn = document.getElementById("libTrayBtn"), scrim = document.getElementById("libTrayScrim");
    if (c) c.classList.toggle("is-open", !!open && c.classList.contains("is-tray"));
    if (btn) btn.setAttribute("aria-expanded", c && c.classList.contains("is-open") ? "true" : "false");
    if (scrim) scrim.classList.toggle("show", !!(c && c.classList.contains("is-open")));
    var isOpen = !!(c && c.classList.contains("is-open"));
    document.documentElement.style.setProperty("--lib-tray-h", isOpen ? c.firstElementChild.offsetHeight + "px" : "0px");
  }
  function updateLibTray() {
    var c = libTrayEl(), body = document.body;
    if (!c) { body.classList.remove("lib-tray-on"); setLibTrayOpen(false); return; }
    var tray = c.firstElementChild;
    var bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h")) || 64;
    var folded = c.classList.contains("is-tray");
    if (!folded) c.style.minHeight = "";
    var h = folded ? (parseFloat(c.style.minHeight) || 0) : c.offsetHeight;
    var gone = c.getBoundingClientRect().top + h <= bar + 4;     // the whole block has scrolled up under the top bar
    if (gone && !folded) { c.style.minHeight = h + "px"; c.classList.add("is-tray"); fitLibBar(); }
    else if (!gone && folded) { c.classList.remove("is-tray", "is-open"); c.style.minHeight = ""; setLibTrayOpen(false); fitLibBar(); }
    body.classList.toggle("lib-tray-on", c.classList.contains("is-tray"));
    if (!c.classList.contains("is-tray")) setLibTrayOpen(false);
  }
  function initLibTray() {
    /* the button and the dimmer are normally in index.html; build them here when an older copy of the page is cached */
    if (!document.getElementById("libTrayBtn")) {
      var bar = document.querySelector(".topbar"), srch = bar && bar.querySelector(".global-search-btn");
      if (bar) {
        var nb = document.createElement("button");
        nb.className = "profile-btn lib-tray-btn"; nb.id = "libTrayBtn"; nb.type = "button"; nb.title = "खोज एवं फ़िल्टर"; nb.setAttribute("aria-label", "खोज एवं फ़िल्टर"); nb.setAttribute("aria-expanded", "false");
        nb.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
        bar.insertBefore(nb, srch || null);
      }
    }
    if (!document.getElementById("libTrayScrim")) {
      var sc = document.createElement("div"); sc.className = "lib-tray-scrim"; sc.id = "libTrayScrim";
      var vr = document.getElementById("viewRoot"); if (vr && vr.parentNode) vr.parentNode.insertBefore(sc, vr);
    }
    var btn = document.getElementById("libTrayBtn");
    if (btn) btn.addEventListener("click", function () {
      var c = libTrayEl(); if (!c) return;
      setLibTrayOpen(!c.classList.contains("is-open"));
      if (c.classList.contains("is-open")) { var si = document.getElementById("librarySearch"); if (si && window.innerWidth > 860) si.focus({ preventScroll: true }); }
    });
    var scrim = document.getElementById("libTrayScrim");
    if (scrim) scrim.addEventListener("click", function () { setLibTrayOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setLibTrayOpen(false); });
    document.addEventListener("click", function (e) {
      var c = libTrayEl();
      if (c && c.classList.contains("is-open") && e.target.closest && e.target.closest("#libControls a")) setLibTrayOpen(false);
    });
    var tick = function () { if (libTrayTick) return; libTrayTick = true; requestAnimationFrame(function () { libTrayTick = false; updateLibTray(); }); };
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    window.addEventListener("resize", fitLibBar);
    /* the "अन्य" menu and the filter menu of the library bar */
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var mb = t.closest("#libMoreBtn"), fb = t.closest("#libFilterBtn");
      if (mb || fb) {
        var menu = document.getElementById(mb ? "libMoreMenu" : "libFilterMenu"), btn = mb || fb, open = menu.hidden;
        closeLibMenus();
        menu.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false");
        return;
      }
      if (!t.closest("#libMoreMenu, #libFilterMenu") || t.closest("a")) closeLibMenus();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeLibMenus(); });
  }

  function updateTopbarSolidity() {
    var topbar = document.querySelector(".topbar");
    if (!topbar) return;
    var solid = !document.body.classList.contains("is-home") || window.scrollY > 50;
    topbar.classList.toggle("scrolled", solid);
  }

  function onNavigate() { libraryState.page = 1; panchangState.dayOffset = 0; render(); updateTopbarSolidity(); updateLibTray(); }

  window.addEventListener("popstate", onNavigate);
  document.addEventListener("DOMContentLoaded", function () {
    seedDemoData();
    initChrome();
    wireLinkInterception();
    setTaxLang(getTaxLang());
    /* Book-meta (categories/tags/author links) and the current session are both fetched
       from the API before the first render, so the home/library pages open already
       showing the real data instead of flashing the single-category fallback and then
       re-rendering. Both calls swallow their own errors (see applyBookMetaOverrides /
       refreshCurrentUser) so a server that isn't running just means the app behaves
       exactly like it did before any of this existed -- it never blocks startup. */
    /* ...but never for long: on a cold serverless start these calls can take several seconds, and the
       whole page used to sit on the loading screen until they came back. The first render now waits at
       most BOOT_WAIT_MS; if the data arrives later the page is drawn again (unless a book is open). */
    var BOOT_WAIT_MS = 1200, firstDone = false;
    function firstRender() { if (firstDone) return; firstDone = true; onNavigate(); }
    Promise.all([
      apiGet("/api/book-meta").then(function (data) { applyCatalogueState(data); renderSiteNotice(); renderCustomCss(); }).catch(function () {}),
      loadVrats(),
      apiGet("/api/auth/config").then(function (data) { GOOGLE_CLIENT_ID = data.googleClientId || null; }).catch(function () {}),
      refreshCurrentUser()
    ]).then(function () {
      updateAuthChrome();
      return syncProgressFromServer();
    }).then(function () {
      if (!firstDone) firstRender();
      else if (!reader.open) { updateAuthChrome(); render(); }
    }, function () { firstRender(); });
    setTimeout(firstRender, BOOT_WAIT_MS);
  });

  /* Server-side hook: server/lib/seo.js defines window.__SWADHYAY_EXPORT__ and runs this
     file in a sandbox to get the catalogue, so the slugs, titles and people the server
     renders are computed by this exact code instead of being re-implemented. A no-op in
     the browser, where the hook doesn't exist. */
  if (typeof window.__SWADHYAY_EXPORT__ === "function") {
    window.__SWADHYAY_EXPORT__({
      BOOKS: BOOKS, PEOPLE: PEOPLE, CATEGORY_META: CATEGORY_META,
      applyCatalogueState: applyCatalogueState, genBlurb: genBlurb, HELP_FAQS: HELP_FAQS, personPath: personPath, bookPath: bookPath, SLUG_ALIASES: SLUG_ALIASES
    });
  }
})();
