"""Build "Gita Press Books/Gita Press Books/श्रीकृष्णलीलाका चिन्तन.html" from the extracted EPUB HTML.

    py -I -X utf8 tools/build_krishna_leela.py "<path to Extracted Book (18).html>"

The source stylesheet is only a reference; every block gets a class from master.css. The विषय-सूची is left out.
Two kinds of font-conversion damage are repaired:
  - the "× × ×" separators came out as the letters "म म म" (a child's real stammer, "म म मम", is left alone);
  - a few vowel signs are out of order or doubled (FIX and the nasal-before-vowel rule).
Footnotes are placed right after the block that carries their mark, so the reader can link them.
"""
import collections
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'श्रीकृष्णलीलाका चिन्तन'
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', NAME + '.html')

FIX = [('जिहिें', 'जिहिं'), ('निर्भीेक', 'निर्भीक'), ('गोपशिश्ुओंकी', 'गोपशिशुओंकी'), ('पे्रम', 'प्रेम'),
       ('पहंँुचे', 'पहुँचे'), ('ढँूढ़', 'ढूँढ़'), ('घँुघराली', 'घुँघराली')]
MARK = '× × ×'
# three म (a fourth only when it stands alone), or two standing alone, or the run "ममम" by itself
SEP = re.compile(r'(?<![ऀ-ॿ])(?:म म म(?: म(?= |<|$))?|म म(?= (?!म)|<|$)|ममम(?=$|<))')
STAMMER = re.compile(r'म म(?: म)? मम(?=[ ’])')
fixed = collections.Counter()


def clean(h):
    """keep <br>, bold and the footnote marks; white space collapsed, known damage repaired"""
    h = re.sub(r'<a[^>]*class="noteref"[^>]*>(.*?)</a>', '\x01\\1\x02', h, flags=re.S)
    h = re.sub(r'<(b|strong)>(.*?)</\1>', '\x03\\2\x04', h, flags=re.S)
    h = re.sub(r'<br\s*/?>', '\x05', h)
    h = re.sub(r'<[^>]+>', '', h)
    h = re.sub(r'\s+', ' ', h).strip()
    for a, b in FIX:
        if a in h:
            h = h.replace(a, b)
            fixed[a] += 1
    return (h.replace('\x01', '<sup>').replace('\x02', '</sup>').replace('\x03', '<span class="bold">')
            .replace('\x04', '</span>').replace('\x05', '<br>'))


def plain(h):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', h)).strip()


def pieces(h):
    """the block cut at its separators: ['text', MARK, 'text', ...]"""
    keep = []

    def hold(m):
        keep.append(m.group(0))
        return '\x07%d\x07' % (len(keep) - 1)
    h = STAMMER.sub(hold, h)
    parts = SEP.split(h)
    fixed['म म म → × × ×'] += len(parts) - 1
    out = []
    for i, p in enumerate(parts):
        if i:
            out.append(MARK)
        p = re.sub('\x07(\\d+)\x07', lambda m: keep[int(m.group(1))], p)
        p = re.sub(r'^(<br>| )+|(<br>| )+$', '', p)
        if not plain(p):
            continue
        if len(out) > 1 and out[-1] == MARK and plain(p).startswith(('।', 'इत्यधिभूतम्')):   # an omission inside a quotation
            out.pop()
            out[-1] += ' %s %s' % (MARK, p)
        else:
            out.append(p)
    return out


def build(src):
    body = src[src.index('<body'):]
    body = re.sub(r'<svg.*?</svg>', '', body, flags=re.S)
    body = re.sub(r'<section class="suchi".*?</section>', '', body, flags=re.S)
    title = re.search(r'<section class="titlepage"[^>]*>(.*?)</section>', body, re.S)
    t = collections.defaultdict(list)
    for c, h in re.findall(r'<p class="([^"]*)"[^>]*>(.*?)</p>', title.group(1), re.S):
        t[c].append(h)
    out = []
    add = lambda k, h: out.append([k, h])

    add('cover-Shri-Hari', clean(t['pretitle'][0]))
    add('cover-Book-Name', clean(t['book'][0]))
    add('cover-Sub-Title', clean(t['pretitle'][1]))
    add('Shlok', clean(re.sub(r'</span>\s*<span', '</span><br><span', t['dedication'][0])))
    add('cover-Publisher-Note', clean(t['pretitle'][2]))
    add('cover-Publisher-Note', 'गीताप्रेस के मूल ग्रंथ — सरल एवं सुगम पठन के लिए नवीन प्रस्तुति।')

    notes = {}                                  # id -> footnote html
    for nid_block in re.finditer(r'<div class="notes">(.*?)</div>', body, re.S):
        for nid, h in re.findall(r'<aside[^>]*id="([^"]*)"[^>]*>(.*?)</aside>', nid_block.group(1), re.S):
            h = re.sub(r'<a class="fnback"[^>]*>(.*?)</a>\s*', '\\1-', h, flags=re.S)
            paras = [clean(re.sub(r'</span>\s*<span', '</span><br><span', x))
                     for x in re.findall(r'<p\b[^>]*>(.*?)</p>', h, re.S)]
            notes.setdefault((nid_block.start(), nid), '<br>'.join(paras))

    rest = body[title.end():]
    base = title.end()
    pending = []                                # footnotes whose mark has been written, waiting for the citation line
    waiting = []                                # marks seen, note not yet placed: their ids
    blocks = []                                 # (start, tag, class, inner)
    for m in re.finditer(r'<(p|h2|h3)\b([^>]*)>(.*?)</\1>|<div class="notes">.*?</div>|<aside.*?</aside>', rest, re.S):
        if not m.group(1):
            continue
        c = re.search(r'class="([^"]*)"', m.group(2))
        blocks.append((base + m.start(), m.group(1), c.group(1) if c else '', m.group(3)))

    keys = sorted(notes)

    def note_for(pos, nid):
        """the note with this id in the first notes box after pos (ids restart on every page)"""
        for k in keys:
            if k[1] == nid and k[0] > pos:
                return notes.pop(k)
        raise SystemExit('no note for mark ' + nid)

    started = False
    for n, (pos, tag, cls, raw) in enumerate(blocks):
        marks = re.findall(r'class="noteref"[^>]*href="#([^"]*)"', raw)
        if tag == 'p' and cls == 'shloka':
            text = clean(re.sub(r'</span>\s*<span', '</span><br><span', raw))
            kind = 'Shlok'
        else:
            text = clean(raw)
            kind = {'': 'Normal', 'artha': 'Normal', 'speaker-hi': 'Normal', 'colophon': 'Normal',
                    'shrihari': 'Shrihari', 'by': 'Shlok-Right'}.get(cls)
        if not plain(text):
            continue
        if tag in ('h2', 'h3'):
            if plain(text) == NAME:
                add('raw', '<hr>')
                add('Main-Heading', text)
                started = True
            else:
                if not (out and out[-1][0] == 'Main-Heading'):
                    add('raw', '<hr>')
                add('Heading', text)
        elif kind is None:
            raise SystemExit('unknown class %s: %s' % (cls, plain(text)[:60]))
        elif kind == 'Shlok-Right':
            add('Shlok-Right' if plain(text).startswith('(') else 'TXT-Right', text)
        elif not started and plain(text).startswith(('महाशिवरात्रि,', 'श्रीकृष्ण-संवत्')):
            left, right = re.split(r'(?<=,) |(?<=५१९६) ', text, maxsplit=1)
            add('Normal', left)
            add('TXT-Right', right)
        else:
            for piece in pieces(text):
                add('center-tight' if piece == MARK else kind, piece)
        for nid in marks:
            pending.append(note_for(pos, nid))
        # the note goes after this block, but after the verse's citation line if one follows
        follows = blocks[n + 1][2] if n + 1 < len(blocks) else ''
        if pending and follows != 'by' and not (cls == 'shloka' and follows == 'shloka' and marks == []):
            for note in pending:
                add('Footnotes', note)
            del pending[:]
    for note in pending:
        add('Footnotes', note)
    if notes:
        raise SystemExit('notes without a mark: %s' % list(notes)[:5])

    # the quoted half-verses the source set as one-cell tables
    return out


def main():
    src = io.open(sys.argv[1], encoding='utf-8').read()
    src2 = re.sub(r'<table class="idx">\s*<tbody><tr><td>(.*?)</td></tr>\s*</tbody></table>',
                  '<p class="shloka"><span class="pada">\\1</span></p>', src, flags=re.S)
    out = build(src2)
    body = ['\n%s\n' % h if k == 'raw' else '<p class="%s">%s</p>' % (k, h) for k, h in out]
    html = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' % NAME) + '\n'.join(body) + '\n</body>\n</html>\n'
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(html)

    def letters(h):
        return collections.Counter(re.sub(r'[^ऀ-ॿ]', '', re.sub(r'<[^>]+>', '', h)))
    b = src[src.index('<body'):]
    b = re.sub(r'<section class="suchi".*?</section>|<svg.*?</svg>', '', b, flags=re.S)
    a, o = letters(b), letters(''.join(h for _, h in out))
    print('letters: source', sum(a.values()), 'output', sum(o.values()))
    print('missing', dict(a - o))
    print('extra', dict(o - a))
    print('fixed', dict(fixed))
    print(collections.Counter(k for k, _ in out).most_common())


main()
