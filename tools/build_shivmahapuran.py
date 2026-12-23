"""Build "Gita Press Books/Gita Press Books/श्रीशिवमहापुराण.html" from the two extracted EPUB parts.

    py -I -X utf8 tools/build_shivmahapuran.py "<part 1.html>" "<part 2.html>"

Both exports of the sanskrit-Hindi edition stop short (सतीखण्ड after अध्याय 27 श्लोक 45; वायवीयसंहिता after पूर्वखण्ड
अध्याय 31 श्लोक 77). The missing portions are filled with
  - the Sanskrit of sa.wikisource.org (CC BY-SA 4.0), saved in tools/data/shivpuran-wikisource/, and
  - the Hindi of the library's संक्षिप्त शिवपुराण (running prose, not numbered verse by verse).
A note in the book marks where each such portion starts. Source styles are only a reference; classes are master.css.
"""
import collections
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOKS = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books')
OUT = os.path.join(BOOKS, 'श्रीशिवमहापुराण.html')
ABRIDGED = os.path.join(BOOKS, 'संक्षिप्त शिवपुराण.html')
WIKI = os.path.join(ROOT, 'tools', 'data', 'shivpuran-wikisource')

DEV = str.maketrans('0123456789', '०१२३४५६७८९')
ASC = str.maketrans('०१२३४५६७८९', '0123456789')
STRONG = re.compile(r'(?:^|[\s\[(‘’“—-])(है|हैं|और|में|नहीं|हुए|हुआ|हुई|लिये|गया|गये|करते|होता|होते|दिया|किया|करके|सकते|अपने|रहे|कहा|बोले|उन्होंने|आपने|मैंने|आप|यह|वह|सब)(?=[\s,;।॥!?’”\])—-]|$)')
WEAK = re.compile(r'(?:^|[\s\[(‘’“—-])(की|के|को|ने|का|से|हे|जो|तो|ही|भी|था|थे|थी|इस|उस)(?=[\s,;।॥!?’”\])—-]|$)')

HINDIISH = re.compile(r'(पश्चात्|करे|दिया|लगे|इस|उस|कर |ऐसा|तब |[ािीुूेैोौ]ं |ँ|ड़|ढ़|—)')

# postpositions and endings printed joined to the word, which only Hindi has (not the ों of ओंकार)
JOINED = re.compile(r'(ों(का|के|की|को|से|में|ने)(?!र)|के साथ|के लिये|नामक |होने |करने |करके|वाले|वाली|लगा|लगी|हूँ|करे।)')


def plain(h):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', h.replace('<br>', ' '))).strip()


def is_hindi(t):
    return bool(STRONG.search(t) or JOINED.search(t)) or len(WEAK.findall(t)) >= 2


def is_sanskrit(t):
    """a short line with nothing Hindi in it: half a verse that the export set in the translation's place"""
    return (len(t) < 130 and 'ों' not in t and not t.startswith(('(', 'इति।', '“अथ'))
            and not STRONG.search(t) and not WEAK.search(t) and not HINDIISH.search(t + ' '))


def inline(h, joiner):
    """keep <br> and bold; one <br> or space between the pada spans"""
    h = re.sub(r'</span>\s*(<br\s*/?>)?\s*(?=<span class="pada")', '</span>' + joiner, h)
    h = re.sub(r'<br\s*/?>', '<br>', h)
    h = re.sub(r'<(b|strong)>(.*?)</\1>', '\x01\\2\x02', h, flags=re.S)
    h = re.sub(r'<(?!br>)[^>]+>', '', h)
    h = re.sub(r'\s+', ' ', h).strip()
    return h.replace('\x01', '<span class="bold">').replace('\x02', '</span>')


def numbered(t, n):
    """put the verse number after the closing ॥"""
    if not n or re.search(r'[॥।]\s*[०-९][०-९\s\-—–/]*॥?$', t):
        return t
    t = t.rstrip()
    if t.endswith('॥'):
        t = t[:-1].rstrip()
    return '%s॥ %s॥' % (t, n)


def blocks(src):
    body = src[src.index('<body'):]
    for m in re.finditer(r'<(p|h2|h3)\b([^>]*)>(.*?)</\1>', body, re.S):
        c = re.search(r'class="([^"]*)"', m.group(2))
        lg = re.search(r' lang="([^"]*)"', m.group(2))
        yield [(c.group(1) if c else m.group(1)), (lg.group(1) if lg else ''), m.group(3), None]


def source(path):
    """the part's blocks, with each verse number attached to the block before it"""
    out = []
    for b in blocks(io.open(path, encoding='utf-8').read()):
        if b[0] == 'vnum' and out:
            out[-1][3] = plain(b[2])
        else:
            out.append(b)
    return out


# ---------------------------------------------------------------- the source parts

class Book:
    def __init__(self):
        self.out = []                       # [class, html]; class 'raw' is written as is
        self.in_chapters = False

    def add(self, k, h):
        if k == 'Sub-Heading' and 'ध्यायः' in h:
            if self.in_chapters:             # a break before each अध्याय keeps the stored chapters small
                self.out.append(['raw', '<hr>'])
            self.in_chapters = True
        self.out.append([k, h])

    def last(self):
        return self.out[-1] if self.out else ['', '']

    def heading(self, name, invocation):
        self.add('raw', '<hr>')
        self.in_chapters = False
        self.add('Heading', name)
        if invocation:
            self.add('Shlok', invocation)


def convert(book, B, start):
    """B[start:] of one part; the caller has placed any gap filler around it"""
    invocation = None
    after_head = False
    prev_sanskrit_num = None
    footnote = False
    for i in range(start, len(B)):
        kind, lang, raw, num = B[i]
        text = inline(raw, ' ')
        bare = plain(text)
        if not bare:
            continue
        verse_text = inline(raw, '<br>')

        if bare.startswith('॥ ॐ श्रीसाम्बशिवाय'):
            invocation = verse_text
            continue
        if kind in ('h2', 'h3'):
            footnote = False
            if 'ध्यायः' in bare:
                book.add('Sub-Heading', text)
                after_head = True
            elif re.search(r'संहिता|खण्डः|^माहात्म्य', bare) and not re.match(r'[\[(]', bare):
                book.heading(text, invocation)
                invocation = None
            elif bare == 'निवेदन':
                book.heading(text, None)
            elif bare != 'श्रीशिवमहापुराण' and not re.match(r'[\[(]', bare):
                book.add('Sub-Heading-3', text)
            continue
        if invocation:
            book.add('Shlok', invocation)
            invocation = None

        summary, after_head = after_head, False
        if summary and kind in ('shloka', 'p') and not num and not bare.endswith('॥'):
            book.add('Sub-Heading-2', text)
            continue

        if kind == 'speaker':
            book.add('Uvaacha', text)
        elif kind == 'colophon':
            if 'प्रथम-खण्ड' in bare and 'सम्पूर्ण' in bare:
                continue                    # end of volume 1: the two volumes are one book here
            book.add('Chapter-End-Text', numbered(text, num))
        elif kind == 'artha':
            book.add(*(('Shlok', numbered(verse_text, num)) if is_sanskrit(bare) else ('Normal', text)))
        elif kind == 'by':
            if bare.startswith('('):
                book.add('Shlok-Right', text)
            elif bare.startswith('—'):
                book.add('TXT-Right', text)
            elif book.last()[0] in ('Shlok', 'Normal') and not is_hindi(bare):   # second half of a long verse line
                book.last()[0] = 'Shlok'
                book.last()[1] += '<br>' + numbered(verse_text, num)
            else:
                book.add('Shlok', numbered(verse_text, num))
        elif kind == 'note':
            if footnote and not re.match(r'(\*|[०-९]+\s*[-.])', bare):
                book.last()[1] += '<br>' + numbered(verse_text, num)
            else:
                book.add('Footnotes', numbered(verse_text, num))
        elif kind in ('shloka', 'p', 'subhead', 'split', 'sub-label', 'pretitle'):
            if bare.startswith('*'):
                book.add('Footnotes', numbered(text, num))
            elif footnote and kind == 'p' and re.match(r'(‘|तथा—|इस मन्त्रसे|इत्यादि)', bare):
                book.add('Footnotes', text)
            elif kind == 'shloka' and re.match(r'इति\s*(श्री)?.*ऽध्याय', bare):
                book.add('Chapter-End-Text', numbered(text, num))
            elif kind == 'shloka' and 'समाप्तेय' in bare:
                book.add('Chapter-End-Text', text)
            elif not is_sanskrit(bare) and ((num and num == prev_sanskrit_num) or is_hindi(bare)):
                book.add('Normal', numbered(text, num))
                prev_sanskrit_num = None
            else:
                book.add('Shlok', numbered(verse_text, num))
                prev_sanskrit_num = num
        else:
            raise SystemExit('unknown block %s: %s' % (kind, bare[:60]))
        footnote = book.last()[0] == 'Footnotes'


# ---------------------------------------------------------------- Sanskrit from Wikisource

NUMBER = [re.compile(r'(?:[०-९0-9]+\.)+[०-९]+,\s*[०-९]+\.?\s*([०-९]+)\s*[।॥\]]*$'),     # ७.१,३१.७८
          re.compile(r'(?:[0-9]+\.){3}([०-९]+)\s*[।॥\]\s]*$'),                          # 2.2.27.१०
          re.compile(r'[।॥\]][।॥\]\s]*([०-९]+)\s*[।॥\]\s]*$'),                          # ।। ५ ।।
          re.compile(r'(?<=[^\s०-९])([०-९]+)\s*[।॥]+$')]


def wiki_chapter(part, chapter):
    """([(kind, text, number)], colophon) -- kind is Shlok or Uvaacha"""
    s = io.open(os.path.join(WIKI, '%s-%02d.txt' % (part, chapter)), encoding='utf-8').read()
    s = re.sub(r'<ref[^>]*>.*?</ref>|\[\[File:[^\]]*\]\]|\[http[^\]]*\]', ' ', s, flags=re.S)
    lines, colophon = [], []
    for line in re.sub(r'<[^>]+>', '\n', s).split('\n'):
        line = re.sub(r"'''|\s+", ' ', line).strip()
        if not line or re.match(r'अध्याय\s*[०-९]+$', line) or not re.search(r'[ऀ-ॣॱ-ॿ]', line):
            continue
        if colophon or re.search(r'^[।॥\s]*इति(\s|श्री).*(ध्याय|संहिता)|^[।॥\s]*समाप्तो', line):
            colophon.append(line)
            continue
        num = None
        for p in NUMBER:
            m = p.search(line)
            if m:
                num, line = m.group(1), line[:m.start(1)]
                break
        body = re.sub(r'(?:[०-९0-9]+\.)+[०-९,]*\s*$', '', line)
        body = re.sub(r'^[।॥|\s\]]+|[।॥|\s\]]+$', '', body)
        if not body:
            if num and lines:                # the number stands on a line of its own
                lines[-1][1] = num
            continue
        speaker = 'उवाच' in body and len(body) < 40 and not num
        lines.append([body, num, speaker])
    items, held = [], []

    def flush():
        if held:
            n = next((x[1] for x in reversed(held) if x[1]), None)
            text = ' ।<br>'.join(x[0] for x in held)
            items.append(('Shlok', text + (' ॥ %s॥' % n if n else ' ॥'), n))
            del held[:]

    for k, (body, num, speaker) in enumerate(lines):
        if speaker:
            flush()
            items.append(('Uvaacha', body, None))
            continue
        held.append((body, num))
        if num and not (k + 1 < len(lines) and lines[k + 1][1] == num):
            flush()
    flush()
    end = ''
    if colophon:
        end = re.sub(r'(?:[।॥\s]+[०-९]*)+$', '', re.sub(r'^[।॥\s]+', '', ' '.join(colophon)))
        end += ' ॥ %s॥' % str(chapter).translate(DEV)
    return items, end


# ---------------------------------------------------------------- Hindi from the abridged edition

def abridged():
    s = io.open(ABRIDGED, encoding='utf-8').read()
    return [(m.group(1).split()[0], m.group(2))
            for m in re.finditer(r'<p[^>]*class="([^"]*)"[^>]*>(.*?)</p>', s, re.S)]


KEEP = {'Normal': 'Normal', 'Shlok': 'Shlok', 'Uvach': 'Uvaacha', 'Footnotes': 'Footnotes',
        'Footnotes-Bold': 'Footnotes-Bold', 'Footnotes-Right': 'Footnotes-Right', 'TXT-Right': 'Shlok-Right',
        'Sub-Heading': 'Sub-Heading', 'Sub-Head': 'Sub-Heading-3', 'Chapter-End-Text': 'Chapter-End-Text'}
DROP = ('Image', 'Page-Break', 'Foot')
MARKER = re.compile(r'\(अध्याय\s*([०-९]+)(?:\s*[-—–]\s*([०-९]+))?\)')


def find(A, start):
    return next(i for i, (c, h) in enumerate(A) if plain(h).startswith(start))


def clean(c, h):
    t = inline(h.replace('&nbsp;', ' '), ' ')
    if not plain(t):
        return None
    if c not in KEEP:
        raise SystemExit('unknown class in the abridged book: %s %s' % (c, plain(t)[:50]))
    if c == 'TXT-Right' and not plain(t).startswith('('):
        return ['TXT-Right', t]
    return [KEEP[c], t]


def groups(A, a, b, first):
    """A[a:b] cut into [(first chapter, last chapter, [paragraphs])] by the (अध्याय N) markers"""
    out, held, top, nxt = [], [], None, first
    for c, h in A[a:b]:
        if c in DROP:
            continue
        p = clean(c, h)
        if not p:
            continue
        if top and not p[0].startswith('Footnotes'):
            out.append((nxt, top, held))
            held, top, nxt = [], None, top + 1
        held.append(p)
        m = MARKER.search(plain(p[1]))
        if m and p[0] == 'Normal':
            top = int((m.group(2) or m.group(1)).translate(ASC))
    if top:
        out.append((nxt, top, held))
    elif held:
        raise SystemExit('text after the last marker: ' + plain(held[0][1])[:60])
    return out


ORDINAL = {}                                 # chapter number -> "अथ …ऽध्यायः", taken from the पार्वतीखण्ड of part 1
NOTE = ('यहाँसे %s संस्कृत श्लोक विकिस्रोत (sa.wikisource.org, CC BY-SA 4.0) से तथा हिन्दी भावार्थ गीताप्रेसके '
        '‘संक्षिप्त शिवपुराण’ से लिया गया है।')
STATS = []


def note(book, what):
    book.add('Normal center Italik', '[' + NOTE % what + ']')


def letters(h):
    return len(re.findall(r'[ऄ-ह]', plain(h)))


def sanskrit(book, part, chapter, after=None):
    items, end = wiki_chapter(part, chapter)
    if after:
        cut = max(i for i, x in enumerate(items) if x[2] and int(x[2].translate(ASC)) == after) + 1
        items = items[cut:]
    nums = [int(x[2].translate(ASC)) for x in items if x[2]]
    odd = sum(1 for p, q in zip(nums, nums[1:]) if q != p + 1)
    for kind, text, _ in items:
        book.add(kind, text)
    if end:
        book.add('Chapter-End-Text', end)
    STATS.append((part, chapter, len(nums), odd, bool(end)))
    return sum(letters(x[1]) for x in items)


def filled(book, part, gs, lo_expected, hi_expected):
    """whole missing chapters: the Sanskrit of each, then the Hindi of its marker group"""
    if gs[0][0] != lo_expected or gs[-1][1] != hi_expected:
        raise SystemExit('%s: markers run %d-%d, expected %d-%d' % (part, gs[0][0], gs[-1][1], lo_expected, hi_expected))
    for lo, hi, paras in gs:
        heads = [p for p in paras if p[0] == 'Sub-Heading']
        rest = [p for p in paras if p[0] != 'Sub-Heading']
        sa = 0
        for n in range(lo, hi + 1):
            book.add('Sub-Heading', ORDINAL[n])
            if n == lo and heads:
                book.add('Sub-Heading-2', heads[0][1])
            sa += sanskrit(book, part, n)
        span = str(lo).translate(DEV) + ('—' + str(hi).translate(DEV) if hi > lo else '')
        book.add('Sub-Heading-3', 'भावार्थ (अध्याय %s)' % span)
        for p in heads[1:]:
            rest.insert(0, ['Sub-Heading-3', p[1]])
        for c, h in rest:
            book.add(c, h)
        STATS.append((part, 'ratio', lo, hi, round(sum(letters(h) for c, h in rest if c == 'Normal') / max(sa, 1), 2)))


# ----------------------------------------------------------------

def main():
    one, two = source(sys.argv[1]), source(sys.argv[2])
    A = abridged()
    book = Book()

    title = {}
    for k, lang, raw, num in two:
        title.setdefault(k, raw)
    book.add('cover-Shri-Hari', '॥ श्रीहरिः ॥')
    book.add('cover-Book-Name', 'श्रीशिवमहापुराण')
    book.add('cover-Sub-Title', 'महर्षि वेदव्यासप्रणीत')
    book.add('cover-Sub-Title', '[सचित्र, मूल संस्कृत श्लोक—हिन्दी व्याख्यासहित]')
    book.add('Shlok', inline(title['dedication'], '<br>'))
    book.add('cover-Publisher-Note', 'गीताप्रेस, गोरखपुर')

    # part 1
    start = next(i for i, b in enumerate(one) if b[0] == 'h3' and plain(b[2]) == 'निवेदन')
    sect = None
    for k, lang, raw, num in one:
        if k == 'h3':
            t = plain(raw)
            if 'ध्यायः' in t and sect and 'पार्वती' in sect:
                ORDINAL[len(ORDINAL) + 1] = t
            elif re.search(r'संहिता|खण्डः', t):
                sect = t
    if len(ORDINAL) != 55:
        raise SystemExit('expected 55 पार्वतीखण्ड headings, got %d' % len(ORDINAL))

    parvati = next(i for i, b in enumerate(one) if b[0] == 'h3' and 'पार्वतीखण्ड' in plain(b[2]))
    cut = parvati                            # the invocation and running title before it belong to पार्वतीखण्ड
    while plain(one[cut - 1][2]).startswith(('॥ ॐ श्रीसाम्बशिवाय', 'श्रीशिवमहापुराण', '(')):
        cut -= 1
    convert(book, one[:cut], start)

    note(book, 'सतीखण्डके अन्ततक')
    sanskrit(book, 'sati', 27, after=45)
    a, b = find(A, 'दक्षकी यह बात सुनकर दधीचिने'), find(A, '॥ रुद्रसंहिताका सतीखण्ड')
    end27 = next(i for i in range(a, b) if 'अध्याय २७' in plain(A[i][1]))
    book.add('Sub-Heading-3', 'भावार्थ')
    for c, h in A[a:end27 + 1]:
        if c not in DROP and clean(c, h):
            book.add(*clean(c, h))
    filled(book, 'sati', groups(A, end27 + 1, b, 28), 28, 43)

    convert(book, one, cut)

    # part 2
    start = next(i for i, b in enumerate(two) if b[0] == 'h3' and 'शतरुद्रसंहिता' in plain(b[2])
                 and any('ध्यायः' in plain(x[2]) for x in two[i + 1:i + 3]))
    inv = next((inline(x[2], '<br>') for x in two[start - 6:start] if plain(x[2]).startswith('॥ ॐ श्रीसाम्ब')), None)
    book.heading(plain(two[start][2]), inv)
    convert(book, two, start + 1)

    note(book, 'ग्रन्थके अन्ततक')
    sanskrit(book, 'purva', 31, after=77)
    a = find(A, 'भगवान् शिव तो अनायास ही समस्त पशुओंको')
    u = next(i for i, (c, h) in enumerate(A) if c == 'Heading' and 'उत्तरखण्ड' in plain(h))
    end31 = next(i for i in range(a, u) if '३०-३१' in plain(A[i][1]))
    book.add('Sub-Heading-3', 'भावार्थ')
    for c, h in A[a:end31 + 1]:
        if c not in DROP and clean(c, h):
            book.add(*clean(c, h))
    pend = next(i for i in range(end31, u) if 'पूर्वखण्ड सम्पूर्ण' in plain(A[i][1]))
    filled(book, 'purva', groups(A, end31 + 1, pend, 32), 32, 35)

    book.heading('सप्तम्याः वायवीयसंहिताया उत्तरखण्डः', None)
    note(book, 'यह सम्पूर्ण उत्तरखण्ड: इसके')
    uend = find(A, '॥ वायवीयसंहिता सम्पूर्ण')
    filled(book, 'uttara', groups(A, u + 1, uend, 1), 1, 41)
    book.add('Chapter-End-Text', '॥ वायवीयसंहिता सम्पूर्ण॥')
    book.add('Chapter-End-Text', '॥ श्रीशिवमहापुराण सम्पूर्ण॥')

    body = ['\n%s\n' % h if k == 'raw' else '<p class="%s">%s</p>' % (k, h) for k, h in book.out]
    html = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>श्रीशिवमहापुराण</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' + '\n'.join(body) + '\n</body>\n</html>\n')
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(html)

    print(collections.Counter(k for k, _ in book.out).most_common())
    sect, count = None, collections.OrderedDict()
    for k, h in book.out:
        if k == 'Heading':
            sect = plain(h)
            count[sect] = 0
        elif k == 'Sub-Heading':
            count[sect] += 1
    print('\n'.join('%4d  %s' % (v, s) for s, v in count.items()))
    print('अध्याय', sum(count.values()))
    ratios = [s for s in STATS if s[1] == 'ratio']
    chs = [s for s in STATS if s[1] != 'ratio']
    print('Wikisource chapters', len(chs), 'verses', sum(s[2] for s in chs),
          '| numbering breaks', sum(s[3] for s in chs), '| without colophon', [(s[0], s[1]) for s in chs if not s[4]])
    print('most breaks', sorted(((s[3], s[0], s[1]) for s in chs), reverse=True)[:8])
    r = sorted((s[4], s[0], s[2], s[3]) for s in ratios)
    print('Hindi/Sanskrit per group, lowest', r[:6], 'highest', r[-4:])


main()
