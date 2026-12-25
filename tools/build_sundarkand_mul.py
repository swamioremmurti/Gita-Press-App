"""Build "Gita Press Books/Gita Press Books/सुन्दरकाण्ड (मूल).html" from the extracted EPUB HTML.

    py -I -X utf8 tools/build_sundarkand_mul.py "<path to Extracted Book (17).html>"

Styled like श्रीरामचरितमानस (मूल): one half-line per paragraph, चौपाई / दोहा / छन्द in their own master.css classes.
The export has a few words broken by its font conversion; they are corrected from the library's copies (FIX, and the
two mechanical cases). The website's sale line, the publisher's address line and the विषय-सूची are left out.
"""
import collections
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'सुन्दरकाण्ड (मूल)'
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', NAME + '.html')

FIX = [('ब्रह्माश भुफणीन्द्र', 'ब्रह्माशम्भुफणीन्द्र'), ('रामा यं जगदीश्वरं', 'रामाख्यं जगदीश्वरं'),
       ('बि याता', 'बिख्याता'), ('तात मातुम्हा', 'तात मातु हा'), ('कपि कुल मनावा', 'कपि कुल मन भावा'),
       ('द्वौ ाई', 'द्वौ भाई'), ('तेज स हारो', 'तेज सम्हारो')]
fixed = collections.Counter()


def clean(t):
    t = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', t)).strip()
    for a, b in FIX:
        if a in t:
            t = t.replace(a, b)
            fixed[a] += 1
    t, n = re.subn('इंर्', 'ईं', t)                                # गोसाइंर् -> गोसाईं
    fixed['इंर् → ईं'] += n
    t, n = re.subn('ं([ािीुूृेैोौ])', '\\1ं', t)                      # anusvara printed before its vowel sign
    fixed['anusvara order'] += n
    return t


def build(src):
    out = []
    add = lambda k, h: out.append([k, h])

    def heading(t):
        add('raw', '<hr>')
        add('Heading', t)

    body = src[src.index('<body'):]
    start = body.index('<p class="shrihari">॥ ॐ', body.index('</ol>'))

    add('cover-Shri-Hari', '॥ श्रीहरिः॥')
    add('cover-Sub-Heading', 'श्रीमद्गोस्वामी तुलसीदासजीविरचित')
    add('cover-Sub-Title', 'श्रीरामचरितमानस')
    add('cover-Book-Name', NAME)
    add('cover-Sub-Title', '(बृहदाकार टाइप)')
    add('cover-Sub-Title', 'श्रीहनुमानचालीसासहित')
    add('cover-Publisher-Note', 'गीताप्रेस, गोरखपुर')
    add('cover-Publisher-Note', 'गीताप्रेस के मूल ग्रंथ — सरल एवं सुगम पठन के लिए नवीन प्रस्तुति।')
    add('raw', '<hr>')

    # mode: None = चौपाई unless a line says otherwise; 'verse' = श्लोक / स्तुति / आरती; 'chhand' until the next दोहा
    mode = None
    for m in re.finditer(r'<(p|h2|h3)\b([^>]*)>(.*?)</\1>', body[start:], re.S):
        tag, attrs, raw = m.groups()
        cls = (re.search(r'class="([^"]*)"', attrs) or [None, tag])[1]
        spans = [clean(x) for x in re.findall(r'<span class="pada">(.*?)</span>', raw, re.S)] or [clean(raw)]

        if tag != 'p':
            heading(spans[0])
            mode = None
            continue
        if cls == 'shrihari':
            add('Shrihari', spans[0])
            continue
        if cls == 'colophon':
            add('ChapterEnd1', spans[0])
            continue

        if spans[0].startswith('कलियुगके समस्त पापोंका'):
            add('Normal center-tight', ' '.join(spans))
            continue
        line_kind = None                     # set by a prefix, holds for the rest of this block
        for t in spans:
            if t in ('॥ इति॥', '॥ सियावर रामचन्द्रकी जय॥') or t.startswith('इति श्रीमद्रामचरितमानसे') \
                    or t == '(सुन्दरकाण्ड समाप्त)':
                add('ChapterEnd1', t)
                mode = None
            elif t.startswith('*'):
                add('Shrihari', t)
            elif t in ('श्रीरामचरितमानस', 'पञ्चम सोपान', 'किष्किन्धाकाण्ड'):
                add('Numbers', t)
            elif t == 'सुन्दरकाण्ड':
                heading(t)
            elif t == 'श्रीजानकीवल्लभो विजयते':
                add('Shrihari', t)
            elif t == 'श्लोक':
                add('Uvaacha', t)
                mode = 'verse'
            elif t in ('दोहा', 'चौपाई'):
                add('Uvaacha', t)
                mode = None
            elif t in ('श्रीहनुमत्-स्तवन', 'श्रीराम-स्तुति') or re.match(r'श्रीहनुमान.{0,3}जीकी आरती$|श्रीरामायणजीकी आरती$', t):
                heading(t)
                mode = 'verse'
            else:
                if re.match(r'(दो|सो)०—', t):
                    line_kind = 'Doha'
                    if mode == 'chhand':
                        mode = None
                elif re.match(r'(छं|छ)०—', t):
                    line_kind, mode = 'Shlok', 'chhand'
                if mode == 'verse' and t.startswith('जामवंत के बचन'):
                    mode = None
                if line_kind:
                    add(line_kind, t)
                elif mode:
                    add('Shlok', t)
                elif t.startswith(('प्रनवउँ पवनकुमार', 'जासु हृदय आगार', 'श्रीगुरु चरन', 'बरनउँ रघुबर',
                                   'बुद्धिहीन तनु', 'बल बुधि बिद्या')):
                    add('Doha', t)           # सोरठा / दोहा printed without its label
                else:
                    add('Shlok-Color--1', t)
    return out


def main():
    src = io.open(sys.argv[1], encoding='utf-8').read()
    out = build(src)
    body = ['\n%s\n' % h if k == 'raw' else '<p class="%s">%s</p>' % (k, h) for k, h in out]
    html = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' % NAME) + '\n'.join(body) + '\n</body>\n</html>\n'
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(html)

    letters = lambda h: collections.Counter(re.sub(r'[^ऀ-ॿ]', '', re.sub(r'<[^>]+>', '', h)))
    b = src[src.index('<body'):]
    a, o = letters(b[b.index('<p class="shrihari">॥ ॐ', b.index('</ol>')):]), letters(''.join(h for _, h in out[8:]))
    print('letters after the front pages: source', sum(a.values()), 'output', sum(o.values()))
    print('missing', dict(a - o))
    print('extra', dict(o - a))
    print('fixed', dict(fixed))
    print(collections.Counter(k for k, _ in out).most_common())


main()
