"""Build "Gita Press Books/Gita Press Books/पंचांग-पूजन-पद्धति.html" from the extracted EPUB HTML.

    py -I -X utf8 tools/build_panchang_pujan.py "<path to Extracted Book (12).html>"

The source stylesheet is only a reference; every block gets a class from master.css. The text is not rewritten.
The विषय-सूची (one entry) is left out. The source has no drawing of the षोडशमातृका and नवग्रह charts, only their labels.
"""
import collections
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', 'पंचांग-पूजन-पद्धति.html')

SUB = ['पंचांग-पूजन-संकल्प', 'बोधायनीय संक्षिप्त पुण्याहवाचन', 'नवग्रह-पूजन', 'अधिदेवताओंकी* स्थापना',
       'प्रत्यधिदेवताओंका स्थापन*', 'पञ्चलोकपाल*-पूजा', 'दश दिक्पाल-पूजन', 'सांकल्पिक नान्दीमुखश्राद्ध-प्रयोग',
       'पादावनेजन', 'आसनदान', 'अर्चनदान', 'अर्चनदानका संकल्प', 'भोजननिष्क्रयदान', 'सक्षीरयवोदकदान', 'जलधारा',
       'दक्षिणादान', 'कुशकण्डिका१', 'हवन-विधि', 'द्रव्यत्याग', 'वराहुति', 'उत्तरांग होमकृत्य',
       'पुष्पादि चढ़ाने-उतारनेकी विधि', 'पूजनमें कम सामग्रीकी पूर्ति']
GRAHA = re.compile(r'^[१-९]-(सूर्य|चन्द्र|मंगल|बुध|बृहस्पति|शुक्र|शनि|राहु|केतु) \(')
INSTRUCTION = re.compile(r'(करे।|करे\*?$|कहे।|कर दे|चढ़ा दे|चाहिये|कराये|करें।|लेकर कहे)')
HINDI_NOTE = re.compile(r'(करे|कराये|चढ़ाये|दिखाये|करें|छोड़|समर्पित|लगाये| दे।)')
INVOKE = re.compile(r'^([^ॐ]*आवाहन[^ॐ]*—)\s*(ॐ.*)$')
MARK = re.compile(r'^(\*|[०-९]+\s*[-.])')


def plain(h):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', h)).strip()


def inline(h):
    """keep only <br> and <b>; collapse white space"""
    h = re.sub(r'<br\s*/?>', '<br>', h)
    h = re.sub(r'</span>\s*<span', '</span><br><span', h)      # title-page verse: one line per span
    h = re.sub(r'</?(?!br\b|b>|/b>)[a-zA-Z][^>]*>', '', h)
    return re.sub(r'\s+', ' ', h).replace('<br><br>', '<br>').strip()


def lines(h):
    return [x.strip() for x in h.split('<br>') if x.strip()]


def parse(src):
    body = src[src.index('<body'):]
    pat = re.compile(r'<(p|h2|h3)\b([^>]*)>(.*?)</\1>|<section class="(suchi|titlepage)"[^>]*>(.*?)</section>', re.S)
    for m in pat.finditer(body):
        if m.group(1):
            c = re.search(r'class="([^"]*)"', m.group(2))
            yield (c.group(1) if c else m.group(1)), m.group(3)
        else:
            yield m.group(4), m.group(5)


def build(src):
    out = []
    add = lambda k, h: out.append([k, h])
    last = lambda: out[-1] if out else ['', '']

    def footnote_open():
        """is the block before this one a footnote that goes on (it ends with a dash)?"""
        return last()[0] == 'Footnotes' and plain(last()[1]).endswith('—')

    def verse(text):
        group = []

        def flush():
            if group:
                add('Shlok', '<br>'.join(group))
                del group[:]

        for seg in lines(text):
            bare = plain(seg)
            if GRAHA.match(bare):
                flush()
                add('Inner-Heading', seg)
                continue
            if bare == 'षोडशमातृका-चक्र':
                flush()
                add('Inner-Heading', seg)
                continue
            if bare == 'पूर्व':
                flush()
                add('center-tight', seg)
                continue
            m = INVOKE.match(seg)
            if m:
                flush()
                add('Normal', m.group(1))
                seg = m.group(2)
                bare = plain(seg)
            if not bare.startswith('ॐ') and INSTRUCTION.search(re.sub(r'\([^()]*\)', '', bare)):
                flush()
                add('Normal', seg)
                continue
            # a stage direction closing the mantra line: "… समर्पयामि। (दूधसे स्नान कराये)।"
            m = re.match(r'^(.*?[।॥])\s*(\([^()]*\)\s*।?)$', seg)
            if m and HINDI_NOTE.search(m.group(2)):
                group.append(m.group(1))
                flush()
                add('center-tight', m.group(2))
                continue
            group.append(seg)
        flush()

    for tag, raw in parse(src):
        if tag == 'suchi':
            continue
        if tag == 'titlepage':
            t = {}
            for c, h in re.findall(r'<p class="([^"]*)"[^>]*>(.*?)</p>', raw, re.S):
                t.setdefault(c, []).append(inline(h))
            add('cover-Shri-Hari', t['sub'][0])
            add('cover-Book-Name', t['book'][0])
            add('cover-Sub-Title', t['pretitle'][0])
            add('cover-Tvamev-mata', t['pretitle'][1])
            add('Shlok', t['dedication'][0])
            add('cover-Publisher-Note', t['publisher'][0])
            add('raw', '<hr>')
            continue
        text = inline(raw)
        bare = plain(text)
        if not bare:
            continue
        numbered_note = re.match(r'[१-९]\. ', bare) and 'ॐ' not in bare

        if tag in ('h2', 'h3'):
            if bare == 'पंचांग-पूजन-पद्धति' or bare == 'परिशिष्ट':
                add('raw', '<hr>')
                add('Main-Heading', text)
            elif GRAHA.match(bare):
                add('Inner-Heading', text)
            elif bare == 'पश्चिम':
                add('center-tight', text)
            else:
                add('Sub-Heading' if bare in SUB else 'Heading', text)
        elif tag == 'sub-label':
            add('Heading', text)
        elif tag == 'subhead':
            add('Inner-Heading' if len(bare) < 30 else 'TXT-Bold', text)
        elif tag == 'by':
            add('Shlok-Right' if bare.startswith('(') else 'TXT-Right', text)
        elif tag == 'anuvad':
            add('Footnotes', text)
        elif tag == 'note':
            if last()[0] == 'Footnotes' and not MARK.match(bare):
                out[-1][1] += '<br>' + text
            else:
                add('Footnotes', text)
        elif tag == 'shloka':
            if footnote_open():
                out[-1][1] += '<br>' + text
            elif numbered_note:
                add('Footnotes', text)
            else:
                verse(text)
        else:
            if numbered_note:
                add('Footnotes', text)
            elif bare.startswith('स्थानमें पहले रोली') and last()[0] == 'Normal':
                out[-1][1] += ' ' + text          # print line broken off by the export
            else:
                add('Normal', text)
    return out


def main():
    src = io.open(sys.argv[1], encoding='utf-8').read()
    out = build(src)
    body = []
    for kind, h in out:
        if kind == 'raw':
            body.append('\n%s\n' % h)
        else:
            body.append('<p class="%s">%s</p>' % (kind, h))
    html = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>पंचांग-पूजन-पद्धति</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' + '\n'.join(body) + '\n</body>\n</html>\n')
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(html)

    def letters(h):
        h = re.sub(r'<(head|style)\b.*?</\1>|<section class="suchi".*?</section>', '', h, flags=re.S)
        return re.sub(r'[^ऀ-ॿ]', '', re.sub(r'<[^>]+>', '', h))

    a, b = collections.Counter(letters(src)), collections.Counter(letters(html))
    print('source letters', sum(a.values()), 'output', sum(b.values()))
    print('missing', dict(a - b))
    print('extra', dict(b - a))
    print(collections.Counter(k for k, _ in out).most_common())


main()
