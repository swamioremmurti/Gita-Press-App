// No code in book text.
//
// A book is text and markup. Anything that could run or load a program -- <script>, "onclick"-style attributes,
// javascript: links, frames, plug-ins, forms, redirects -- is refused when the server stores book text, and removed
// before the reader shows it. Both sides use the same lists below (an allow list: what is not named here is not kept).
//
//   problems(html, { document })   server and browser: what in this HTML source is not allowed ([] = clean).
//                                  document: true for the <head> part of a whole book file (<html> <meta> <link> allowed).
//   clean(doc)                     browser: removes the same things from a parsed (DOMParser) document.
(function (root) {
  'use strict';

  function set(words) {
    var o = Object.create(null);
    words.split(/\s+/).forEach(function (w) { if (w) o[w] = true; });
    return o;
  }

  var TAGS = set(
    'a abbr address article aside b bdi bdo big blockquote br caption center cite code col colgroup dd del details dfn div dl dt em link ' +
    'figcaption figure font footer h1 h2 h3 h4 h5 h6 header hr i img ins kbd li main mark nav ol p pre q rp rt ruby s samp section small span ' +
    'strike strong style sub summary sup table tbody td tfoot th thead time title tr tt u ul var wbr ' +
    /* drawings (inline SVG): shapes, text and paint only -- no animation, no embedded HTML */
    'svg g defs desc path line rect circle ellipse polygon polyline text tspan textpath image use symbol marker lineargradient radialgradient ' +
    'stop clippath mask pattern');
  var DOCUMENT_TAGS = set('html head body meta');

  /* removed together with everything inside them (any other unknown tag is removed but its text is kept) */
  var DROP_WHOLE = set(
    'script noscript iframe frame frameset noframes object embed applet portal fencedframe form input textarea select option button dialog template ' +
    'slot base xmp plaintext noembed math foreignobject animate animatemotion animatetransform set handler listener audio video source track canvas');

  var ATTRS = set(
    'class id style title lang dir xml:lang xml:space role tabindex translate hidden name rel target ' +
    'href src alt width height loading decoding open reversed start type value ' +
    'align valign border cellpadding cellspacing bgcolor color face size colspan rowspan span headers scope nowrap datetime cite epub:type ' +
    'xmlns version viewbox preserveaspectratio x y x1 y1 x2 y2 cx cy fx fy r rx ry d points dx dy rotate transform textlength lengthadjust ' +
    'fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit stroke-opacity ' +
    'opacity font-size font-family font-weight font-style text-anchor dominant-baseline alignment-baseline baseline-shift letter-spacing word-spacing ' +
    'text-decoration display visibility overflow vector-effect paint-order shape-rendering text-rendering ' +
    'marker-start marker-mid marker-end markerwidth markerheight markerunits refx refy orient offset stop-color stop-opacity ' +
    'gradientunits gradienttransform spreadmethod patternunits patterncontentunits patterntransform clip-path clip-rule clippathunits mask maskunits ' +
    'startoffset xlink:href xlink:title');
  var DOCUMENT_ATTRS = set('charset content http-equiv');
  var ATTR_PREFIXES = /^(data-|aria-|xmlns:|inkscape:|sodipodi:)/;
  var URL_ATTRS = set('href src xlink:href cite');
  var PICTURE_TAGS = set('img image');

  /** Is this address harmless? `value` is the attribute text with character references already decoded. */
  function safeUrl(value, tag, attr) {
    var v = String(value).replace(/[\u0000- ]+/g, '');          // browsers ignore these inside "java\tscript:"
    var head = v.split(/[\/?#]/)[0];
    if (head.indexOf('&') !== -1) return false;                      // an unread character reference could be hiding the ':'
    var m = head.match(/^([a-z][a-z0-9+.\-]*):/i);
    if (!m) return head.indexOf(':') === -1;                         // a relative address or "#place"
    var scheme = m[1].toLowerCase();
    if (scheme === 'http' || scheme === 'https') return true;
    if (PICTURE_TAGS[tag] && attr !== 'cite') {
      if (scheme === 'blob') return true;
      return scheme === 'data' && /^data:image\/(png|jpe?g|gif|webp|bmp|avif|svg\+xml)[;,]/i.test(v);
    }
    return (tag === 'a') && (scheme === 'mailto' || scheme === 'tel');
  }

  /** Why an attribute is not allowed, or '' if it is. */
  function attrProblem(tag, name, value, isDocument) {
    if (/^on/.test(name)) return '"' + name + '" attribute (runs code) on <' + tag + '>';
    var known = ATTRS[name] || ATTR_PREFIXES.test(name) || (isDocument && DOCUMENT_ATTRS[name]);
    if (!known) return '"' + name + '" attribute on <' + tag + '>';
    if (value.indexOf('<') !== -1) return '"<" inside the "' + name + '" attribute of <' + tag + '>';
    if (URL_ATTRS[name] && !safeUrl(value, tag, name)) return 'unsafe address in "' + name + '" of <' + tag + '>';
    return '';
  }

  /* <meta> may describe the page but not redirect it; <link> may only name a stylesheet that is part of this site (some books
     carry that line in their text) */
  function headProblem(tag, attrs) {
    if (tag === 'meta') {
      if ('http-equiv' in attrs && String(attrs['http-equiv']).trim().toLowerCase() !== 'content-type') return '<meta http-equiv> (can redirect the page)';
    }
    if (tag === 'link') {
      var href = String(attrs.href || '').replace(/[\u0000- ]+/g, '');
      if (String(attrs.rel || '').trim().toLowerCase() !== 'stylesheet') return '<link> that is not a stylesheet';
      if (/^([a-z][a-z0-9+.\-]*:|[\/\\]{2})/i.test(href) || href.indexOf('&') !== -1 || href.indexOf('\\') !== -1) return 'stylesheet from outside this site';
    }
    return '';
  }

  /* ------------------------------------------------------------------ HTML source (no DOM needed) */

  function decodeRefs(s) {
    return String(s).replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi, function (m, hex, dec) {
      var n = parseInt(hex || dec, hex ? 16 : 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '�';
    }).replace(/&amp;/gi, '&');
  }

  var SPACE = /[\t\n\f\r ]/;

  /* Reads the tag that starts at s[i] the way a browser's tokenizer does. Returns null if it is never closed. */
  function readTag(s, i) {
    var n = s.length, j = i;
    while (j < n && !/[\t\n\f\r \/>]/.test(s[j])) j++;
    var name = s.slice(i, j).toLowerCase(), attrs = [];
    for (;;) {
      while (j < n && (SPACE.test(s[j]) || s[j] === '/')) j++;
      if (j >= n) return null;
      if (s[j] === '>') return { name: name, attrs: attrs, end: j + 1 };
      var a = j++;                                                   // the first character belongs to the name even if it is "="
      while (j < n && !/[\t\n\f\r \/>=]/.test(s[j])) j++;
      var an = s.slice(a, j).toLowerCase(), value = '';
      while (j < n && SPACE.test(s[j])) j++;
      if (s[j] === '=') {
        j++;
        while (j < n && SPACE.test(s[j])) j++;
        if (s[j] === '"' || s[j] === "'") {
          var close = s.indexOf(s[j], j + 1);
          if (close < 0) return null;
          value = s.slice(j + 1, close);
          j = close + 1;
        } else {
          var v = j;
          while (j < n && !/[\t\n\f\r >]/.test(s[j])) j++;
          value = s.slice(v, j);
        }
      }
      attrs.push([an, value]);
    }
  }

  function problems(html, options) {
    var isDocument = !!(options && options.document);
    var s = String(html == null ? '' : html), found = [], seen = Object.create(null);
    function add(what) { if (!seen[what]) { seen[what] = true; found.push(what); } }
    if (s.indexOf('\u0000') !== -1) add('a NUL character');
    var at = 0, lt;
    while ((lt = s.indexOf('<', at)) !== -1) {
      var c = s.charAt(lt + 1), end;
      if (c === '!') {
        if (s.substr(lt, 4) === '<!--') {
          if (s.substr(lt, 5) === '<!-->') end = lt + 5;
          else if (s.substr(lt, 6) === '<!--->') end = lt + 6;
          else {
            var re = /--!?>/g;
            re.lastIndex = lt + 4;
            var m = re.exec(s);
            if (!m) { add('a comment that is never closed'); break; }
            end = m.index + m[0].length;
          }
        } else if (isDocument && /^<!doctype[\t\n\f\r ]/i.test(s.substr(lt, 10))) {
          end = s.indexOf('>', lt) + 1;
          if (!end) { add('a tag that is never closed'); break; }
        } else { add('"<!" markup that is not a comment'); end = lt + 2; }
      } else if (c === '?') {
        end = s.indexOf('>', lt) + 1;
        if (!end) { add('a tag that is never closed'); break; }
        if (!(isDocument && /^<\?xml[\t\n\f\r ]/i.test(s.substr(lt, 6)) && s.slice(lt + 1, end).indexOf('<') === -1)) add('"<?" markup');
      } else if (c === '/') {
        var d = s.charAt(lt + 2);
        if (/[a-z]/i.test(d)) {
          var closing = readTag(s, lt + 2);
          if (!closing) { add('a tag that is never closed'); break; }
          end = closing.end;
        } else {
          end = s.indexOf('>', lt + 2) + 1;
          if (!end) { add('a tag that is never closed'); break; }
        }
      } else if (/[a-z]/i.test(c)) {
        var tag = readTag(s, lt + 1);
        if (!tag) { add('a tag that is never closed'); break; }
        end = tag.end;
        var name = tag.name, ok = TAGS[name] || (isDocument && DOCUMENT_TAGS[name]), values = {};
        if (!ok) add('<' + name.slice(0, 30) + '> tag');
        tag.attrs.forEach(function (p) {
          var value = decodeRefs(p[1]);
          if (!(p[0] in values)) values[p[0]] = value;
          var why = attrProblem(name.slice(0, 30), p[0].slice(0, 40), value, isDocument);
          if (why) add(why);
        });
        if (ok) { var h = headProblem(name, values); if (h) add(h); }
        if (name === 'style' || name === 'title') {          // their text is read differently by the browser: allow no "<" in it at all
          var stop = new RegExp('</' + name + '(?=[\\t\\n\\f\\r />])', 'ig');
          stop.lastIndex = end;
          var z = stop.exec(s);
          if (!z) { add('<' + name + '> that is never closed'); break; }
          if (s.slice(end, z.index).indexOf('<') !== -1) add('"<" inside <' + name + '>');
          end = z.index;
        }
      } else end = lt + 1;                                    // a plain "<" in the text
      at = end;
    }
    return found;
  }

  /* ------------------------------------------------------------------ parsed document (browser) */

  function clean(doc) {
    if (!doc || !doc.documentElement) return doc;
    var gone = [], walker = doc.createTreeWalker(doc, 0x80 | 0x40 | 0x08);        // comments, processing instructions, CDATA
    var node;
    while ((node = walker.nextNode())) gone.push(node);
    gone.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    Array.prototype.slice.call(doc.getElementsByTagName('*')).forEach(function (el) {
      if (!el.parentNode) return;
      var tag = String(el.localName).toLowerCase();
      var isHeadTag = tag === 'meta' || tag === 'link';
      var values = {};
      Array.prototype.slice.call(el.attributes).forEach(function (a) { values[a.name.toLowerCase()] = a.value; });
      if (tag !== 'html' && tag !== 'head' && tag !== 'body') {
        if (isHeadTag ? !!headProblem(tag, values) : !!DROP_WHOLE[tag]) { el.parentNode.removeChild(el); return; }
        if (!isHeadTag && !TAGS[tag]) {
          while (el.firstChild) el.parentNode.insertBefore(el.firstChild, el);
          el.parentNode.removeChild(el);
          return;
        }
        if ((tag === 'style' || tag === 'title') && el.textContent.indexOf('<') !== -1) { el.parentNode.removeChild(el); return; }
      }
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        if (attrProblem(tag, a.name.toLowerCase(), a.value, true)) el.removeAttributeNode(a);
      });
    });
    return doc;
  }

  /** One sentence for an error message. */
  function describe(list) {
    return list.slice(0, 5).join('; ') + (list.length > 5 ? '; and ' + (list.length - 5) + ' more' : '');
  }

  var api = { problems: problems, clean: clean, describe: describe, safeUrl: safeUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SwadhyayCodeGuard = api;
})(typeof window !== 'undefined' ? window : this);
