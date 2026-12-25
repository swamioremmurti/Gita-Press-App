"""Build "Gita Press Books/Gita Press Books/छान्दोग्योपनिषद् (शांकरभाष्य).html" from the extracted EPUB HTML.

    py -I -X utf8 tools/build_chandogya.py "<path to Extracted Book (19).html>"

Classes follow the other Upanishads with Shankara bhashya (tools/build_shankara_upanishads.py). The विषय-सूची is left out.

The extract keeps the print's page breaks: where a sentence ran over a page, its first part is followed by the other
language's text and by the page's footnotes, and only then by the rest of the sentence. Every such place was found by hand
and is repaired by the tables below. A block is named by its number in the list `old_blocks` returns.
"""
import collections
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'छान्दोग्योपनिषद् (शांकरभाष्य)'
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', NAME + '.html')
DIGIT = '०१२३४५६७८९'

# [first part, the rest, ...]: one paragraph, at the first part's place
JOIN = [(717, 719), (718, 720), (756, 758), (1085, 1088), (1086, 1089), (1473, 1476), (1474, 1477), (1489, 1494),
        (1490, 1495), (1498, 1501), (1499, 1502), (1668, 1671), (1669, 1672), (2200, 2201), (2275, 2277, 2278),
        (2276, 2279), (2430, 2432), (2431, 2434), (2491, 2493), (2492, 2494), (2622, 2623, 2624), (2655, 2659),
        (2656, 2660), (2738, 2743), (2739, 2744), (3090, 3093), (3091, 3094), (3566, 3569), (3567, 3570), (3643, 3647),
        (3644, 3648), (3666, 3670), (3667, 3671), (3908, 3913), (3909, 3914), (4089, 4093), (4090, 4094)]
# a chapter-end line printed in pieces
COLOPHON = [(729, 730), (1274, 1275), (1864, 1865), (2341, 2342), (2932, 2931, 2933), (2999, 3000), (3304, 3303, 3305)]
# margin headings printed in pieces, or standing as ordinary text: (goes before block, parts)
TITLE = [(2655, (2658, 2657)), (2738, (2740, 2742, 2741)), (3643, (3646, 3645)), (3666, (3669, 3668)),
         (4089, (4092, 4091)), (156, (156,)), (3442, (3442,)), (4424, (4424,))]
# the page's own footnotes, typed among the text with plain figures for marks: (paragraph with the mark, marks, notes)
# each note is a list of blocks (a note that runs over the page is in two). The mark of the note at 1176 is lost in the extract.
INLINE = [(182, '१२', [[185], [186]]), (460, '१', [[464]]), (1082, '१', [[1087]]), (1112, '१', [[1115, 1114]]),
          (1175, '', [[1176]]), (1367, '१', [[1370]]), (1469, '१', [[1475]]), (1490, '१२३', [[1491], [1492], [1493, 1500]]),
          (1666, '१', [[1670]]), (1807, '१२', [[1811]]), (3091, '१', [[3092]]), (3909, '१२', [[3911], [3912, 3910]]),
          (3932, '१', [[3933]]), (4645, '१', [[4648]])]
FOOTNOTE_TAIL = {56: 3568}              # the EPUB footnote (in order of appearance) whose end is typed as a paragraph
SHLOK_IN_PREFACE = {21, 25}
STRIP_END = {55: ' 8', 2624: 'े'}
SKIP_NAMES = ('विषय-सूची',)


def clean(h):
    h = re.sub(r'<a class="fnref"[^>]*>\s*<sup>(.*?)</sup>\s*</a>', '\x01\\1\x02', h, flags=re.S)
    h = re.sub(r'</span>\s*<span', '</span><br><span', h)
    h = re.sub(r'<br\s*/?>', '\x05', h)
    h = re.sub(r'<[^>]+>', '', h)
    h = re.sub(r'\s+', ' ', h).strip()
    return h.replace('\x05', '<br>')


def plain(h):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', h)).strip()


def old_blocks(body):
    """the numbering the tables use: {number: end position of the block}"""
    return [m.end() for m in re.finditer(r'<(p|h2|h3)(?: class="([^"]*)")?[^>]*>(.*?)</\1>', body, re.S)]


def build(src):
    body = src[src.index('<body'):]
    blank = lambda m: ' ' * len(m.group(0))
    asides = []                                      # [section position, id, html]
    for sec in re.finditer(r'<section class="footnotes"[^>]*>(.*?)</section>', body, re.S):
        for nid, h in re.findall(r'<aside id="([^"]*)"[^>]*>(.*?)</aside>', sec.group(1), re.S):
            h = re.sub(r'<a class="fnback"[^>]*>(.*?)</a>\s*', '\\1-', h, flags=re.S)
            asides.append([sec.start(), nid, '<br>'.join(clean(x) for x in re.findall(r'<p\b[^>]*>(.*?)</p>', h, re.S))])
    masked = re.sub(r'<aside.*?</aside>', blank, body, flags=re.S)
    ends = old_blocks(masked)

    masked = re.sub(r'<svg.*?</svg>', blank, masked, flags=re.S)
    masked = re.sub(r'<nav\b.*?</nav>', blank, masked, flags=re.S)
    B = []                                           # [position, tag, class, inner html]
    at = {}
    for m in re.finditer(r'<(p|h2|h3)\b([^>]*)>(.*?)</\1>', masked, re.S):
        c = re.search(r'class="([^"]*)"', m.group(2))
        at[m.end()] = len(B)
        B.append([m.start(), m.group(1), c.group(1) if c else '', clean(m.group(3))])
    new = lambda old: at[ends[old]]

    for old, tail in STRIP_END.items():
        b = B[new(old)]
        assert b[3].endswith(tail), (old, b[3][-30:])
        b[3] = b[3][:-len(tail)].rstrip()

    dead = set()

    def join(parts):
        text = B[new(parts[0])][3]
        for p in parts[1:]:
            i = new(p)
            assert i not in dead, p
            dead.add(i)
            text += ('' if text.endswith('-') else ' ') + B[i][3]
        return text

    before = collections.defaultdict(list)           # new index -> [(class, html)] written ahead of the block
    after = collections.defaultdict(list)            # ... and behind it
    for host, parts in TITLE:
        text = plain(B[new(parts[0])][3])
        for p in parts[1:]:
            text += ('' if text.endswith('-') else ' ') + plain(B[new(p)][3])
        for p in parts:
            dead.add(new(p))
        before[new(host)].append(('Sub-Heading-2', text))
    for old, asd in FOOTNOTE_TAIL.items():
        i = new(asd)
        asides[old][2] += ' ' + B[i][3]
        dead.add(i)
    for host, marks, notes in INLINE:
        texts = []
        for n in notes:
            texts.append(re.sub(r'^([०-९]+)\s*[-.]\s*', '\\1-', join(n)))
            dead.add(new(n[0]))
        h = new(host)
        for d in marks:
            B[h][3], k = re.subn(r'(?<![०-९ (\x01])%s(?![०-९।॥\x02])' % d, '<sup>%s</sup>' % d, B[h][3])
            if not k:
                print('   mark %s not found in block %d' % (d, host))
        after[h] += [('Footnotes', t) for t in texts]
    for parts in JOIN:
        B[new(parts[0])][3] = join(parts)
    for parts in COLOPHON:
        B[new(parts[0])][3] = join(parts)
        B[new(parts[0])][2] = 'colophon'

    titles = {new(p[0]) for _, p in TITLE}
    shlok_pre = {new(i) for i in SHLOK_IN_PREFACE}

    # EPUB footnotes: a mark points at the note with that id in the next footnotes section
    def note_for(pos, nid):
        for a in asides:
            if a[1] == nid and a[0] > pos and a[2] is not None:
                text, a[2] = a[2], None
                return text
        raise SystemExit('no note for ' + nid)

    ids = [(m.start(), m.group(1)) for m in re.finditer(r'<a class="fnref"[^>]*href="#([^"]*)"', masked)]
    marked = collections.defaultdict(list)
    for pos, nid in ids:
        i = max(k for k, b in enumerate(B) if b[0] <= pos)
        marked[i].append(note_for(pos, nid))
    # a paragraph that was joined to an earlier one takes its notes with it
    owner = {}
    for parts in JOIN + COLOPHON:
        for p in parts[1:]:
            owner[new(p)] = new(parts[0])
    for i in sorted(marked):
        h = owner.get(i, i)
        after[h] += [('Footnotes', t) for t in marked[i]]

    out = []
    add = lambda k, h: out.append((k, h))
    title = {}
    for i, (pos, tag, cls, text) in enumerate(B):
        if cls == 'book':
            start = i
    t = lambda c: next(b[3] for b in B if b[2] == c)
    add('cover-Shri-Hari', '॥ ॐ ॥')
    add('cover-Book-Name', t('book'))
    add('cover-Sub-Title', t('sub'))
    add('Shlok', t('tverse'))
    add('cover-Publisher-Note', t('publisher'))
    add('cover-Publisher-Note', 'गीताप्रेस के मूल ग्रंथ — सरल एवं सुगम पठन के लिए नवीन प्रस्तुति।')

    def heading(k, text):
        if not (out and out[-1][0] in ('Main-Heading', 'Heading')) or k == 'Main-Heading':
            add('raw', '<hr>')
        add(k, text)

    started = False
    KIND = {'skt': 'Bhashya-Sanskrit', 'hin': 'Normal', 'artha': 'Normal', 'shloka': 'Shlok', 'note': 'Sub-Heading-2',
            'colophon': 'Chapter-End-Text', 'signoff': 'TXT-Right'}
    for i, (pos, tag, cls, text) in enumerate(B):
        for k, h in before.get(i, []):
            add(k, h)
        started = started or (tag == 'h2' and plain(text) == 'प्रस्तावना')
        if started and i not in dead and i not in titles and plain(text) and cls != 'shrihari':
            if tag == 'h2':
                if plain(text) in SKIP_NAMES:
                    continue
                heading('Main-Heading' if plain(text) == 'छान्दोग्योपनिषद्' else 'Heading', plain(text))
            elif tag == 'h3':
                heading('Sub-Heading', plain(text))
            elif i in shlok_pre:
                add('Shlok', text)
            elif text.startswith('मन्त्रार्थ, शाङ्करभाष्य'):
                head, verse = text.split('<br>', 1)
                add('Normal center-tight', head)
                add('Shlok', verse)
            elif cls == '':
                add('Normal', text)
            else:
                add(KIND[cls], text)
        for k, h in after.get(i, []):
            add(k, h)

    left = [a for a in asides if a[2] is not None]
    if left:
        raise SystemExit('notes without a mark: %d' % len(left))
    return out


def main():
    src = io.open(sys.argv[1], encoding='utf-8').read()
    out = build(src)

    def mark(h):
        return re.sub('\x01(.*?)\x02', '<sup>\\1</sup>', h)
    body = ['\n%s\n' % h if k == 'raw' else '<p class="%s">%s</p>' % (k, mark(h)) for k, h in out]
    html = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' % NAME) + '\n'.join(body) + '\n</body>\n</html>\n'
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(html)

    def letters(h):
        return collections.Counter(re.sub(r'[^ऀ-ॿ]', '', re.sub(r'<[^>]+>', '', h)))
    b = src[src.index('<body'):]
    b = re.sub(r'<nav\b.*?</nav>|<svg.*?</svg>', '', b, flags=re.S)
    a, o = letters(b), letters(''.join(h for _, h in out))
    print('letters: source', sum(a.values()), 'output', sum(o.values()))
    print('missing', dict(a - o))
    print('extra', dict(o - a))
    print(collections.Counter(k for k, _ in out).most_common())


main()
