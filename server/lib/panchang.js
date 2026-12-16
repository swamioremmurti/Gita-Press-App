// Tithi / festival date calculator for the chat ("when is Diwali?", "next ekadashi", "upcoming festivals", "today's tithi").
//
// This is a server-side port of the panchang code in swadhyay-app.js (the Sun/Moon formulas, the lunar month, the moonrise /
// pradosh / midnight states and the vrat rule matching), so the chat gives the same dates as the Panchang and Vrat pages.
// It is an approximation (Delhi, abbreviated Meeus formulas): a date can differ by a day from a printed panchang.
// The vrats come from the database (admin edits included) through vrats.listVrats().
const vratsDb = require('./vrats');
// the catalogue shipped with the app: used when the database list cannot be read
const bundled = require('./vrat-catalogue.json');

const CITY = { key: 'delhi', hi: 'दिल्ली', lat: 28.6139, lon: 77.2090, tz: 5.5 };
const TITHI_NAMES = ['प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी'];
const WEEKDAY_HI = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'];
const HINDU_MONTHS = ['चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद', 'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'];
const DATE_MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर'];
const VRAT_AUTO = { festival: 1, tithi: 1, weekly: 1 };

const rad = Math.PI / 180;
const normDeg = (d) => { d %= 360; return d < 0 ? d + 360 : d; };
const sinDeg = (d) => Math.sin(d * rad), cosDeg = (d) => Math.cos(d * rad), tanDeg = (d) => Math.tan(d * rad);
const acosDeg = (x) => Math.acos(Math.max(-1, Math.min(1, x))) / rad;
const atanDeg = (x) => Math.atan(x) / rad;

function toJulianDay(y, m, d, hourUTC) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + hourUTC / 24 + B - 1524.5;
}
function sunLongitudeAt(T) {
  const L0 = normDeg(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = normDeg(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinDeg(M) + (0.019993 - 0.000101 * T) * sinDeg(2 * M) + 0.000289 * sinDeg(3 * M);
  return { longitude: normDeg(L0 + C), meanAnomaly: M };
}
function moonLongitudeAt(T, sunM) {
  const Lp = normDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T * T * T / 538841);
  const D = normDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T * T * T / 545868);
  const Mm = normDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T * T * T / 69699);
  const F = normDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - T * T * T / 3526000);
  const corr = 6.289 * sinDeg(Mm) + 1.274 * sinDeg(2 * D - Mm) + 0.658 * sinDeg(2 * D) + 0.214 * sinDeg(2 * Mm) - 0.186 * sinDeg(sunM) - 0.114 * sinDeg(2 * F);
  return normDeg(Lp + corr);
}
function lahiriAyanamsa(dateUTC) {
  return 23.853 + ((dateUTC.getTime() - Date.UTC(2000, 0, 1, 12)) / (365.25 * 86400000)) * 0.013970;
}
function dayOfYearUTC(y, m, d) { return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1; }
function sunEventLocalHour(y, m, d, lat, lon, tz, isRise) {
  const N = dayOfYearUTC(y, m, d), lngHour = lon / 15, t = N + ((isRise ? 6 : 18) - lngHour) / 24;
  const M = 0.9856 * t - 3.289;
  const L = normDeg(M + 1.916 * sinDeg(M) + 0.020 * sinDeg(2 * M) + 282.634);
  let RA = normDeg(atanDeg(0.91764 * tanDeg(L)));
  RA += (Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90);
  RA /= 15;
  const sinDec = 0.39782 * sinDeg(L), cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (cosDeg(90.833) - sinDec * sinDeg(lat)) / (cosDec * cosDeg(lat));
  if (cosH > 1 || cosH < -1) return null;
  const H = (isRise ? 360 - acosDeg(cosH) : acosDeg(cosH)) / 15;
  const Tt = H + RA - 0.06571 * t - 6.622;
  const UT = ((Tt - lngHour) % 24 + 24) % 24;
  return (UT + tz + 24) % 24;
}
function elongationAt(JD) {
  const T = (JD - 2451545.0) / 36525, s = sunLongitudeAt(T);
  return normDeg(moonLongitudeAt(T, s.meanAnomaly) - s.longitude);
}
function newMoonNear(jd) {
  for (let i = 0; i < 12; i++) {
    let e = elongationAt(jd);
    if (e > 180) e -= 360;
    jd -= e / 12.19;
    if (Math.abs(e) < 0.001) break;
  }
  return jd;
}
function sunRashiAt(JD) {
  const T = (JD - 2451545.0) / 36525, ay = lahiriAyanamsa(new Date((JD - 2440587.5) * 86400000));
  return Math.floor(normDeg(sunLongitudeAt(T).longitude - ay) / 30);
}
function lunarMonthAt(JD, elongation) {
  const prevNM = newMoonNear(JD - elongation / 12.19), nextNM = newMoonNear(prevNM + 29.53), r1 = sunRashiAt(prevNM);
  return { amanta: (r1 + 1) % 12, adhika: r1 === sunRashiAt(nextNM) };
}
function moonriseLocalHour(y, m, d, lat, lon, tz) {
  let jd = toJulianDay(y, m, d, 20 - tz);
  const eps = 23.4393, rate = 360.98564736629;
  for (let i = 0; i < 6; i++) {
    const T = (jd - 2451545.0) / 36525, lam = moonLongitudeAt(T, sunLongitudeAt(T).meanAnomaly);
    const sinDec = sinDeg(eps) * sinDeg(lam), cosDec = Math.sqrt(1 - sinDec * sinDec);
    const ra = normDeg(Math.atan2(cosDeg(eps) * sinDeg(lam), cosDeg(lam)) / rad);
    const cosH = (sinDeg(0.125) - sinDeg(lat) * sinDec) / (cosDeg(lat) * cosDec);
    if (cosH > 1 || cosH < -1) return null;
    let diff = normDeg(ra - acosDeg(cosH) - (280.46061837 + rate * (jd - 2451545.0) + lon));
    if (diff > 180) diff -= 360;
    jd += diff / rate;
  }
  return (jd - toJulianDay(y, m, d, 0)) * 24 + tz;
}
function lunarStateAt(y, m, d, hourLocal, tz) {
  const jd = toJulianDay(y, m, d, hourLocal - tz), T = (jd - 2451545.0) / 36525, sun = sunLongitudeAt(T);
  const ang = normDeg(moonLongitudeAt(T, sun.meanAnomaly) - sun.longitude), idx = Math.floor(ang / 12);
  const pk = idx < 15 ? 'शुक्ल' : 'कृष्ण', lm = lunarMonthAt(jd, ang);
  return { paksha: pk, tithiNum: (idx % 15) + 1, adhika: lm.adhika, maas: lm.adhika ? 'अधिक' : HINDU_MONTHS[pk === 'शुक्ल' ? lm.amanta : (lm.amanta + 1) % 12] };
}
function tithiNameOf(paksha, n) { return n === 15 ? (paksha === 'शुक्ल' ? 'पूर्णिमा' : 'अमावस्या') : TITHI_NAMES[n - 1]; }

// the panchang of a day (tithi at local noon), as the app's getPanchang gives it; `date` is a local-calendar Date (y, m, d)
function getPanchang(date, city) {
  city = city || CITY;
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const st = lunarStateAt(y, m, d, 12, city.tz);
  return { date, city, weekdayHi: WEEKDAY_HI[date.getDay()], paksha: st.paksha, tithiNum: st.tithiNum, tithiName: tithiNameOf(st.paksha, st.tithiNum), maas: st.maas, adhika: st.adhika };
}

// ---- vrat rules (same logic as the app) ----
function vratStateHit(r, q) {
  if (r.maas && r.maas.length && r.maas.indexOf(q.maas) === -1) return false;
  if (r.tithis && r.tithis.length && r.tithis.indexOf((q.paksha === 'शुक्ल' ? 'S:' : 'K:') + q.tithiNum) === -1) return false;
  return true;
}
const STATES = new Map();
function vratStateAt(kind, date, city) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate(), key = kind + '|' + y + '-' + m + '-' + d;
  if (STATES.has(key)) return STATES.get(key);
  let h;
  if (kind === 'moonrise') h = moonriseLocalHour(y, m, d, city.lat, city.lon, city.tz) || 21;
  else if (kind === 'pradosh') { h = sunEventLocalHour(y, m, d, city.lat, city.lon, city.tz, false); h = (h == null ? 18 : h) + 0.75; }
  else if (kind === 'sunrise') { h = sunEventLocalHour(y, m, d, city.lat, city.lon, city.tz, true); if (h == null) h = 6; }
  else if (kind === 'noon') h = 12;
  else h = 23.9;
  const s = lunarStateAt(y, m, d, h, city.tz);
  if (STATES.size > 20000) STATES.clear();
  STATES.set(key, s);
  return s;
}
function vratNoonHitOne(r, p, dedupe) {
  const c = p.city, day = (n) => new Date(p.date.getFullYear(), p.date.getMonth(), p.date.getDate() + n);
  const noon = (n) => vratStateHit(r, n === 0 ? p : vratStateAt('noon', day(n), c));
  const at = (kind, n) => vratStateHit(r, vratStateAt(kind, day(n), c));
  if (noon(0)) return dedupe ? !noon(-1) : true;
  if (noon(1)) return false;
  if (at('pradosh', 0) || at('night', 0)) return true;
  return !noon(-1) && !at('pradosh', -1) && !at('night', -1) && at('sunrise', 0);
}
function vratAtHitOne(r, p, dedupe) {
  const day = (n) => new Date(p.date.getFullYear(), p.date.getMonth(), p.date.getDate() + n);
  const at = (kind, n) => vratStateHit(r, vratStateAt(kind, day(n), p.city));
  const kind = r.at;
  if (at(kind, 0)) return dedupe ? !at(kind, -1) : true;
  if (kind === 'moonrise') return at('night', 0) && !at(kind, 1);
  return !at(kind, -1) && (at('sunrise', 0) || at('noon', 0) || (kind === 'pradosh' ? at('night', -1) : at('pradosh', 0)));
}
const eachTithi = (fn) => (r, p) => {
  const t = r.tithis || [];
  for (let i = 0; i < t.length; i++) if (fn({ maas: r.maas, tithis: [t[i]], at: r.at }, p, t.length === 1)) return true;
  return false;
};
const noonHit = eachTithi(vratNoonHitOne), atHit = eachTithi(vratAtHitOne);
function vratRuleHit(r, p, wd) {
  const hasM = r.maas && r.maas.length, hasT = r.tithis && r.tithis.length;
  if (!hasM && !hasT && r.vaar == null) return false;
  if (r.vaar != null && r.vaar !== wd) return false;
  if (!hasT) return vratStateHit(r, p);
  return r.at ? atHit(r, p) : noonHit(r, p);
}

// ---- days from today (India time) ----
function istToday() {
  const t = new Date(Date.now() + 5.5 * 3600 * 1000);
  return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
}
const DAYS = { key: '', list: [] };
function dayAt(base, i) {
  const key = base.getFullYear() + '-' + base.getMonth() + '-' + base.getDate();
  if (DAYS.key !== key) { DAYS.key = key; DAYS.list = []; }
  return DAYS.list[i] || (DAYS.list[i] = getPanchang(new Date(base.getFullYear(), base.getMonth(), base.getDate() + i), CITY));
}
function hitOn(v, base, i) {
  const p = dayAt(base, i), wd = p.date.getDay();
  return v.rules.some((r) => vratRuleHit(r, p, wd));
}
// the days (up to `count`) on which a vrat starts, from day `from` to day `to` counted from `base`: [{ i, p }]
function occurrences(v, base, count, from, to) {
  const out = [];
  let prev = from > 0 ? hitOn(v, base, from - 1) : false;
  for (let i = from; i <= to && out.length < count; i++) {
    const hit = hitOn(v, base, i);
    if (hit && !prev) out.push({ i, p: dayAt(base, i) });
    prev = hit;
  }
  return out;
}

// ---- reading a question ----
const clean = (s) => String(s || '').replace(/[‌‍]/g, '').replace(/ँ/g, 'ं').toLowerCase();
const GENERIC_WORDS = /(व्रत|पर्व|पूजन|पूजा|उत्सव|महोत्सव|कथा|विधि|माहात्म्य|सामान्य|एवं|प्रत्येक|शुक्ल|कृष्ण|पक्ष|मास|दान|स्नान)/g;
// everyday names that differ from the catalogue's names: words in the question -> vrat slugs
const SYNONYMS = [
  [/होली|holi\b|holika|होलिका|धुलेंडी/, ['holi', 'होलामहोत्सव']],
  [/दिवाली|दीवाली|दीपावली|diwali|deepawali|deepavali|dipawali|दीपोत्सव/, ['diwali']],
  [/शिवरात्रि|शिवरात्री|shivratri|shivaratri/, ['mahashivratri']],
  [/जन्माष्टमी|janmashtami|krishna janm/, ['janmashtami']],
  [/राखी|rakhi|raksha ?bandhan|रक्षाबंधन/, ['raksha-bandhan']],
  [/दशहरा|दशहरे|dussehra|dasara|dashera|vijayadashami|विजयादशमी/, ['dussehra']],
  [/नवरात्र|navratri|navaratri|नवरात्रि/, ['navratri']],
  [/गणेश ?चतुर्थी|ganesh ?chaturthi|ganesh ?utsav/, ['ganesh-chaturthi']],
  [/करवा ?चौथ|karva|karwa/, ['karva-chauth']],
  [/धनतेरस|dhanteras|dhanvantari/, ['dhanteras']],
  [/भैया ?दूज|भाई ?दूज|bhai ?dooj|bhaiya ?dooj|yama ?dwitiya/, ['bhai-dooj']],
  [/गोवर्धन|अन्नकूट|govardhan|annakut/, ['govardhan-puja']],
  [/राम ?नवमी|ram ?navami|ramnavami/, ['ram-navami']],
  [/हनुमान ?जयंती|हनुमान ?जयन्ती|hanuman ?jayanti/, ['हनुमद्व्रत', 'चैत्री-पूर्णिमा']],
  [/अक्षय ?तृतीया|akshaya ?tritiya|akha ?teej/, ['akshaya-tritiya']],
  [/बसंत ?पंचमी|वसंत ?पंचमी|basant ?panchami|vasant ?panchami|saraswati ?puja/, ['basant-panchami']],
  [/गुरु ?पूर्णिमा|व्यास ?पूर्णिमा|guru ?purnima|vyas ?purnima/, ['guru-purnima']],
  [/नाग ?पंचमी|nag ?panchami/, ['nag-panchami']],
  [/तुलसी ?विवाह|tulsi ?vivah/, ['tulsi-vivah']],
  [/देव ?उठनी|देवोत्थान|dev ?uthani|devutthani|prabodhini/, ['devutthani-ekadashi']],
  [/देव ?शयनी|devshayani|devshayana/, ['devshayani-ekadashi']],
  [/निर्जला|nirjala|bhimseni/, ['nirjala-ekadashi']],
  [/शरद ?पूर्णिमा|sharad ?purnima|kojagari/, ['sharad-purnima']],
  [/कार्तिक ?पूर्णिमा|kartik ?purnima|dev ?diwali|देव ?दीपावली/, ['kartik-purnima']],
  [/मौनी ?अमावस्या|mauni ?amavasya/, ['mauni-amavasya']],
  [/सीता ?नवमी|sita ?navami/, ['sita-navami']],
  [/राधा ?अष्टमी|radha ?ashtami/, ['radha-ashtami']],
  [/अनंत ?चतुर्दशी|anant ?chaturdashi|ananta/, ['anant-chaturdashi']],
  [/वट ?सावित्री|vat ?savitri/, ['vat-savitri']],
  [/गंगा ?दशहरा|ganga ?dussehra|ganga ?dashera/, ['ganga-dussehra']],
  [/अहोई|ahoi/, ['ahoi-ashtami']],
  [/भैरव ?अष्टमी|bhairav ?ashtami|kalashtami/, ['bhairav-ashtami']],
  [/संकष्टी|sankashti|sakat ?chauth/, ['sankashti-chaturthi']],
  [/प्रदोष|pradosh/, ['pradosh-vrat']],
  [/पितृ ?पक्ष|श्राद्ध|pitru ?paksha|shraddh|shradh|mahalaya/, ['mahalaya-shraddha']],
  [/रथ ?यात्रा|rath ?yatra|jagannath/, ['जगन्नाथ-रथयात्रा']],
  [/नववर्ष|नव ?संवत्सर|गुड़ी ?पड़वा|gudi ?padwa|ugadi|hindu new year/, ['nav-samvatsar']],
  [/भीष्म ?अष्टमी|bhishma ?ashtami/, ['bhishma-ashtami']]
];
const ROMAN_TITHI = [[/ekadashi|ekadasi/, 'एकादशी'], [/purnima|poornima|pournami/, 'पूर्णिमा'], [/amavasya|amavas|amavasi/, 'अमावस्या'], [/chaturthi/, 'चतुर्थी'], [/ashtami/, 'अष्टमी']];

const DATE_WORD = /(कब|तारीख|तिथि|दिनांक|अगला|अगली|अगले|आगामी|आने वाला|आने वाली|आने वाले|कितने दिन|\bdate\b|\bwhen\b|\bnext\b|upcoming|\bkab\b|\bkaun\b|कौन ?सा|कौन ?सी|which|कितनी|\bagla\b|\bagli\b)/i;
const LIST_WORD = /(त्योहार|त्यौहार|tyohar|tyouhar|festival|पर्व|उत्सव|व्रत|vrat|एकादशी|ekadashi|पूर्णिमा|amavasya|अमावस्या|purnima)/i;
const TODAY_TITHI = /(आज|today|aaj).{0,25}(तिथि|tithi|पंचांग|panchang|त्योहार|tyohar|festival|व्रत|vrat|पर्व)|(तिथि|tithi|पंचांग|panchang).{0,15}(आज|today|aaj)|आज क्या है|what.?s today/i;
const FUTURE_WORD = /(कब|\bkab\b|\bwhen\b|\bnext\b|अगला|अगली|अगले|आगामी|upcoming|आने वाल|\bagla\b|\bagli\b)/i;

let catCache = { at: 0, list: [] };
async function catalogue() {
  if (Date.now() - catCache.at < 10 * 60 * 1000 && catCache.list.length) return catCache.list;
  let all = [];
  try { all = await vratsDb.listVrats(); } catch (e) { console.error('[panchang] vrat list from the database failed, using the bundled catalogue:', e && e.message); }
  if (!Array.isArray(all) || !all.length) all = bundled.vrats.map((v, i) => ({ slug: v.slug, name: v.name, aliases: v.aliases || [], kind: v.kind, rules: v.rules || [], priority: Number(v.priority), order: Number(v.order != null ? v.order : i) }));
  const list = all.filter((v) => VRAT_AUTO[v.kind] && Array.isArray(v.rules) && v.rules.length);
  catCache = { at: Date.now(), list };
  return list;
}
function nameKeys(v) {
  const keys = [];
  const parts = [v.name].concat(v.aliases || []).join('/').split(/[\/()\-—,،।]|\sएवं\s/);
  for (let p of parts) {
    p = clean(p).replace(GENERIC_WORDS, ' ').replace(/\s+/g, ' ').trim();
    if (p.length >= 4) keys.push(p);
  }
  return keys;
}
function matchVrats(message, list) {
  const m = clean(message), found = new Set();
  for (const [re, slugs] of SYNONYMS) if (re.test(m)) slugs.forEach((s) => found.add(s));
  const hit = list.filter((v) => found.has(v.slug));
  if (hit.length) return hit;
  // a tithi word (ekadashi, purnima ...) alone: every vrat of that tithi
  for (const [re, name] of ROMAN_TITHI) {
    if (re.test(m)) return list.filter((v) => clean(v.name).indexOf(name) !== -1 || String(v.slug).indexOf(name === 'एकादशी' ? 'ekadashi' : '#') !== -1);
  }
  const byName = list.filter((v) => nameKeys(v).some((k) => m.indexOf(k) !== -1));
  if (byName.length) return byName;
  const words = m.split(/[^a-z]+/).filter((w) => w.length >= 5);
  return words.length ? list.filter((v) => words.some((w) => String(v.slug).split('-').indexOf(w) !== -1)) : [];
}

const fmtDate = (d) => d.getDate() + ' ' + DATE_MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ' (' + WEEKDAY_HI[d.getDay()] + ')';
const whenText = (p) => (p.adhika ? 'अधिक मास' : p.maas) + ' ' + p.paksha + ' पक्ष ' + p.tithiName;
const inDays = (i) => (i === 0 ? 'आज' : i === 1 ? 'कल' : i + ' दिन में');

/**
 * If the message asks for a festival / tithi date, returns { title, label, text } (a context block for the chat) or null.
 * The answer depends on today's date, so the chat must not cache it (see `volatile`).
 */
async function answerFor(message) {
  const m = clean(message);
  const asksToday = TODAY_TITHI.test(message);
  const dateish = DATE_WORD.test(message);
  if (!asksToday && !(dateish && (LIST_WORD.test(message) || SYNONYMS.some(([re]) => re.test(m)))) && !SYNONYMS.some(([re]) => re.test(m) && /(कब|kab|when|date|तारीख|next|अगला|अगली)/i.test(message))) return null;

  const base = istToday();
  const header = 'आज: ' + fmtDate(base) + ' — ' + whenText(dayAt(base, 0)) + '। (गणना: दिल्ली के अनुसार, ऐप के पंचांग-कैलकुलेटर से; पंचांगों में एक दिन तक का अन्तर सम्भव है।)';
  const lines = [header];
  const year = (message.match(/\b(20[2-4]\d)\b/) || [])[1];
  const list = await catalogue();

  if (asksToday && !FUTURE_WORD.test(message)) {
    const wd = base.getDay(), p0 = dayAt(base, 0);
    const today = list.filter((v) => v.kind !== 'weekly' && v.priority < 40 && v.rules.some((r) => vratRuleHit(r, p0, wd)));
    if (today.length) { lines.push('आज के व्रत / पर्व:'); today.slice(0, 8).forEach((v) => lines.push('• ' + v.name)); }
    else lines.push('आज कोई प्रमुख व्रत / पर्व सूची में नहीं है।');
    return { title: 'पंचांग-कैलकुलेटर', label: 'आज की तिथि', text: lines.join('\n') };
  }

  let matched = matchVrats(message, list);
  if (matched.some((v) => v.priority < 40)) matched = matched.filter((v) => v.priority < 40);   // the general "ekadashi vrat — vidhi" entries only repeat the specific ones
  if (matched.length && matched.length <= 40) {
    let from = 0, to = 430;
    if (year) {
      const y = +year, start = Math.round((new Date(y, 0, 1) - base) / 86400000), end = Math.round((new Date(y, 11, 31) - base) / 86400000);
      if (end >= 0 && end <= 1300) { from = Math.max(0, start); to = end; }
    }
    const rows = [];
    for (const v of matched) {
      const occ = occurrences(v, base, year ? 3 : (matched.length > 3 ? 2 : 3), from, to);
      occ.forEach((o) => rows.push({ v, o }));
    }
    rows.sort((a, b) => a.o.i - b.o.i);
    if (!rows.length && !year) {   // e.g. an adhika-month vrat: look further ahead
      for (const v of matched.slice(0, 6)) occurrences(v, base, 1, 431, 1250).forEach((o) => rows.push({ v, o }));
      rows.sort((a, b) => a.o.i - b.o.i);
    }
    if (rows.length) {
      lines.push('आगामी तिथियाँ:');
      rows.slice(0, matched.length > 3 && !year ? 5 : 12).forEach(({ v, o }) => lines.push('• ' + v.name + ' — ' + fmtDate(o.p.date) + ', ' + whenText(o.p) + ' (' + inDays(o.i) + ')'));
      return { title: 'पंचांग-कैलकुलेटर', label: 'त्योहार/व्रत की आगामी तिथियाँ', text: lines.join('\n') };
    }
  }

  // "next festival", "upcoming festivals this month": the big festivals in the coming weeks
  if (LIST_WORD.test(message) || dateish) {
    const span = /(साल|वर्ष|year)/i.test(message) ? 365 : /(महीने|माह|month)/i.test(message) ? 35 : 60;
    const big = list.filter((v) => v.kind === 'festival' && v.priority <= 20);
    const rows = [];
    for (const v of big) occurrences(v, base, 1, 0, span).forEach((o) => rows.push({ v, o }));
    rows.sort((a, b) => a.o.i - b.o.i);
    if (rows.length) {
      lines.push('आने वाले प्रमुख त्योहार / व्रत:');
      rows.slice(0, 12).forEach(({ v, o }) => lines.push('• ' + v.name + ' — ' + fmtDate(o.p.date) + ', ' + whenText(o.p) + ' (' + inDays(o.i) + ')'));
      return { title: 'पंचांग-कैलकुलेटर', label: 'आने वाले त्योहार', text: lines.join('\n') };
    }
  }
  return null;
}

module.exports = { answerFor, getPanchang, istToday, _internal: { occurrences, matchVrats, catalogue, dayAt } };
