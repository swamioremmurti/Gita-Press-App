"""Build "Gita Press Books/Gita Press Books/काशी-दर्शन.html" from the extracted EPUB HTML.

    py -I -X utf8 tools/build_kashi_darshan.py "<path to Extracted Book (10).html>"

The source stylesheet is only a reference; every block gets a class from master.css. The text is not rewritten, except:
  - print lines that the extraction left as separate paragraphs are joined back together;
  - the stray letter "इ" that stands where the book has an ornament becomes "❖";
  - the incomplete विषय-सूची (two entries) is left out, the reader builds its own contents;
  - the cover picture is a blob: address in the source, so there is none.
"""
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', 'काशी-दर्शन.html')

# h3 headings that are sections inside a chapter (everything else is a chapter of its own)
SUB = [
    'काशीका स्वरूप', 'केदारलिङ्ग', 'केदारलिङ्गकी विचित्रता', 'काशी-केदार लिंगकी विलक्षणता',
    'काशीके ५६ विनायक-स्थान', 'अन्य विनायक स्थान', 'काशीके पञ्चामृत-विनायक', 'काशीके अष्ट प्रधान विनायक',
    'काशीकी शिव-आयतन यात्राएँ', 'काशीका शासन-मण्डल', 'विश्वेश्वरका उपलिंग—शरण्येश्वर', 'काशीविश्वनाथ-माहात्म्य',
    'भगवान् विश्वेश्वरका लिंगात्मक विग्रह', 'षट्त्रिंशत् शैवतत्त्वरूप', 'काशीके छत्तीस-शिवलिंग',
    'काशीके ४२ प्रमुख लिंग (काशीखण्ड)', 'काशीके एकादश महारुद्र लिंग', 'काशीके स्वयम्भू शिवलिंग',
    'काशीमें द्वादश ज्योतिर्लिंगोंके शिवलिंग', 'काशीमें नवग्रहोंके शिवलिंग१', 'काशीमें सप्तर्षियोंद्वारा स्थापित शिवलिंग',
    'काशीकी नवगौरी', 'काशीकी नवदुर्गा', 'काशीकी नवचण्डी', 'काशीकी नवशक्ति', 'काशीकी नवमातृका',
    'काशीमें दशमहाविद्याएँ', 'चौसट्ठीदेवी [चतुःषष्टियोगिनी]', 'काशीके अन्य देवी-स्थान',
    'काशीके १० माधव-स्थान', 'काशीके ६ वराह-स्थान', 'काशीके ४ वामन-स्थान', 'अन्य विष्णु-स्थान',
    'काशीमें ओंकाररूप तीन विष्णुविग्रह', 'काशीमें तीन प्राचीन शेषशायी विष्णुविग्रह',
    'वाराणसीके प्रमुख हनुमान-मन्दिर', 'काशीके बारह हनुमान्-मन्दिर',
    'काशीकी नदियाँ', 'देवनदी श्रीगंगाजी—परिचय एवं माहात्म्य', '❖ श्रीगंगाजीके प्रादुर्भावकी तिथि ❖',
    'काशीके कुण्ड-सरोवर-कूप', 'काशीके अन्य प्रमुख कूप-कुण्डादि', 'काशीकी तीर्थ-स्नान यात्राएँ',
    'काशीके प्राचीन स्मृतिशेष वन', 'काशीके प्राचीन महावृक्ष', 'वर्तमान काशीमें हरितक्षेत्र',
    'काशीवास-विधि', 'काशीमें विहित-अविहित', 'काशीके देवविग्रहोंका रहस्य', 'काशीमें गंगाके पार गंगास्नान अनुचित',
    'काशीसे मिट्टी भी बाहर नहीं ले जाना चाहिये', 'काशीमें पाप-पुण्य शीघ्र फलदायी', 'तीर्थयात्रा और पर्यटनका अन्तर न भूलें',
    '❖ लोकप्रसिद्ध चार बाह्य द्वार (प्रवेश-निकास) ❖', '❖ कॉरीडोरके तीन नवीन भव्य द्वार ❖',
    'कॉरीडोरके अन्तर्गत पुनःस्थापित विग्रह', 'कॉरीडोर एवं उसके आसपास काशीखण्डोक्त विग्रह',
    'काशीस्थद्वादशादित्यनामावलिः',
]

# blocks the source marked as verse although they are the next print line of a paragraph
CONT_VERSE = ('१। २१)-से', 'दुकानके सामने', '[बड़ा गणेश]', 'गंगेश्वरमहादेव अब', '[अवसान-भैरव]',
              'मनुष्य ही रहें', 'वरणातटवर्ती-घाट', 'सुन्दरपुर,', 'मणिकर्णिकामें स्नानकर')

# footnotes that do not open with "*": (first words, number of following blocks that belong to the same note)
NOTE_RUNS = (('१. स्वम्भुवोऽस्य', 3), ('१-काशीमें नवग्रहोंके', 0), ('२-काशीखण्ड (९७।', 0),
             ('* (क) वसिष्ठः', 3), ('१-गीताप्रेससे प्रकाशित', 0), ('२-काठकी हवेलीके पीछे भाटकी गली स्थित', 0))


def plain(h):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', h)).strip()


def ornament(h):
    h = re.sub(r'—इ\s+(.*?)\s+इ—', r'❖ \1 ❖', h)
    h = re.sub(r'^— (❖ .* ❖) —$', r'\1', h)      # the dashes around it wrap badly on a phone
    return re.sub(r'^((?:<b>)?)इ\s+', r'\1❖ ', h)


def inline(h):
    """keep only <br> and <b>; collapse white space"""
    h = re.sub(r'<br\s*/?>', '<br>', h)
    h = re.sub(r'</?(?!br\b|b>|/b>)[a-zA-Z][^>]*>', '', h)
    return re.sub(r'\s+', ' ', h).strip()


def lines(h):
    return [x.strip() for x in h.split('<br>') if x.strip()]


def parse(src):
    body = src[src.index('<body'):]
    pat = re.compile(r'<(p|h2|h3)\b([^>]*)>(.*?)</\1>|<ul class="ghat">(.*?)</ul>|<table class="ytab">(.*?)</table>'
                     r'|<aside\b[^>]*>(.*?)</aside>|<section class="(suchi|cover|titlepage)"[^>]*>(.*?)</section>', re.S)
    for m in pat.finditer(body):
        if m.group(1):
            c = re.search(r'class="([^"]*)"', m.group(2))
            yield (c.group(1) if c else m.group(1)), m.group(3)
        elif m.group(4) is not None:
            yield 'ghat', m.group(4)
        elif m.group(5) is not None:
            yield 'ytab', m.group(5)
        elif m.group(6) is not None:
            yield 'aside', m.group(6)
        else:
            yield m.group(7), m.group(8)


def build(src):
    """-> list of [kind, html] ; kind is the master.css class, or 'raw' for tables and <hr>"""
    out = []
    add = lambda k, h: out.append([k, h])
    run = 0          # blocks still to be added to the open footnote
    stats = {'joined': 0, 'ornaments': 0}
    for tag, raw in parse(src):
        if tag in ('cover', 'suchi'):
            continue
        if tag == 'titlepage':
            t = [plain(x) for x in re.findall(r'<p class="[^"]*">(.*?)</p>', raw, re.S)]
            assert len(t) == 9, t
            add('cover-Shri-Hari', t[0])
            add('cover-Book-Name', t[1])
            add('cover-Tvamev-mata', t[2] + ' ' + t[3])
            add('Shlok', t[4].rstrip('-') + t[5])
            add('Shlok', t[6] + ' ' + t[7])
            add('cover-Publisher-Note', t[8])
            add('raw', '<hr>')
            continue
        if tag == 'ghat':
            items = [inline(x) for x in re.findall(r'<li>(.*?)</li>', raw, re.S)]
            rows = []
            for i in range(0, len(items), 2):
                pair = items[i:i + 2] + [''] * (2 - len(items[i:i + 2]))
                rows.append('<tr>' + ''.join('<td class="Samagri-Table-Cell">%s</td>' % c for c in pair) + '</tr>')
            add('raw', '<table class="Samagri-Table">\n' + '\n'.join(rows) + '\n</table>')
            continue
        if tag == 'ytab':
            rows = []
            for tr in re.findall(r'<tr>(.*?)</tr>', raw, re.S):
                cells = re.findall(r'<td( class="k")?>(.*?)</td>', tr, re.S)
                rows.append('<tr>' + ''.join('<td class="Samagri-Table-Cell">%s</td>'
                                             % (('<b>%s</b>' % inline(c)) if k else inline(c)) for k, c in cells) + '</tr>')
            add('raw', '<table class="Samagri-Table">\n' + '\n'.join(rows) + '\n</table>')
            continue
        if tag == 'aside':
            add('Footnotes', inline(raw.replace('<p>', '').replace('</p>', '')))
            continue

        if tag == 'split':
            sp = dict(re.findall(r'<span class="([lr])">(.*?)</span>', raw, re.S))
            text = inline(sp['l']) + ' ' + inline(sp['r'])
        else:
            text = inline(raw)
        if re.search(r'(—इ\s|^(<b>)?इ\s)', text) or any(re.match(r'—इ\s|इ\s', x) for x in lines(text)):
            stats['ornaments'] += 1
        text = ornament(text)
        bare = plain(text)
        if not bare:
            continue

        if run:
            out[-1][1] += '<br>' + text
            run -= 1
            continue
        note = next((n for first, n in NOTE_RUNS if bare.startswith(first)), None)
        if note is not None:
            add('Footnotes', text)
            run = note
            continue

        if tag in ('h2', 'h3'):
            if bare == 'काशी-दर्शन' or bare == 'परिशिष्ट':
                add('raw', '<hr>')
                add('Main-Heading', text)
            elif bare[0] in '([':
                add('Inner-Heading', text)
            elif bare in SUB:
                add('Sub-Heading', text)
            else:
                add('Heading', text)
            continue
        if tag == 'shrihari':
            add('raw', '<hr>')
            add('center-tight', '<b>%s</b>' % text)
            continue
        if tag == 'shloka':
            if bare.startswith(CONT_VERSE):
                tag, text = 'p', re.sub(r'\s*<br>\s*', ' ', re.sub(r'\s*<br>\s*इ\s*$', '', text))
                bare = plain(text)
            elif bare.startswith('काशीका तीर्थदर्शन'):
                a = lines(text)
                add('Sub-Heading', a[0])
                add('Inner-Heading', a[1])
                continue
            elif bare.startswith('[तीर्थ, हृद') or bare.startswith('[ब्रह्मस्तवः]'):
                for x in lines(text):
                    add('Inner-Heading', x)
                continue
            else:
                parts = lines(text)
                if parts[0].startswith('❖'):
                    add('Inner-Heading', parts.pop(0))
                    if parts and parts[0].startswith('['):
                        add('Inner-Heading', parts.pop(0))
                if parts and parts[-1] == 'इ':
                    parts.pop()
                if parts:
                    add('Shlok', '<br>'.join(parts))
                continue
        if tag == 'by':
            if bare.startswith('❖'):
                add('Inner-Heading', text)
            elif bare.startswith(('(', '[')):
                add('Shlok-Right', text)
            else:
                add('TXT-Right', text)
            continue
        if tag in ('sub-label', 'subhead', 'leadin'):
            add('Inner-Heading', text)
            continue
        if tag == 'anuvad' and bare.startswith('दश विनायक'):
            add('Inner-Heading', text)
            continue
        if tag == 'speaker':
            add('center bold italik', text)
            continue
        if tag == 'colophon':
            add('Chapter-End-Text', text)
            continue
        if tag == 'kd2':
            add('center-tight', text)
            continue
        if tag == 'note':
            if bare.startswith('*'):
                add('Footnotes', text)
                continue
            if bare.startswith('‘को नहिं'):
                add('Shlok', text)
                continue
            if bare.startswith('[') and bare.endswith(']'):
                add('center-tight', text)
                continue
            if re.match(r'\(काशीखण्ड[^()]*\)$', bare):
                add('Shlok-Right', text)
                continue
        # an ordinary paragraph
        if bare.startswith('❖') and len(bare) < 90:
            add('Inner-Heading', text)
            continue
        if out and out[-1][0] == 'Normal' and continues(plain(out[-1][1]), text):
            prev = out[-1][1]
            glue = '' if plain(prev).endswith('-') or bare.startswith('-') else ' '
            out[-1][1] = prev + glue + text
            stats['joined'] += 1
            continue
        if bare.startswith('—प्रेमप्रकाश'):
            add('TXT-Right', text)
            continue
        add('Normal', text)
    return out, stats


def continues(a, b_html):
    """is paragraph b the next print line of paragraph a?"""
    b = plain(b_html)
    if b.startswith('(म०नं'):
        return True
    if b.startswith('गिरे थे।]'):
        return True
    if b.startswith(('इन स्थानोंपर', 'इनका दर्शन-पूजन करनेसे मनुष्यका संसारभय')):
        return False
    if b_html.startswith('<b>') or re.match(r'([०-९]+\s*[-.)—]|\([०-९]+\)|स्थान|❖|विशेष)', b):
        return False
    if re.search(r'[।॥!?:’”\]\)]$', a):
        return False
    if a.endswith('—'):
        # "१५-राजपुत्रविनायक […]—" followed by where it stands
        return bool(re.match(r'[०-९]+-', a)) and len(a) < 80
    if a.endswith((',', '-')):
        return True
    return len(a) >= 30


def main():
    src = io.open(sys.argv[1], encoding='utf-8').read()
    out, stats = build(src)
    body = []
    for kind, h in out:
        if kind == 'raw':
            body.append('\n%s\n' % h if h == '<hr>' else h)
        else:
            body.append('<p class="%s">%s</p>' % (kind, h))
    html = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>काशी-दर्शन</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' + '\n'.join(body) + '\n</body>\n</html>\n')
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(html)

    # every Devanagari letter of the source must still be there (contents page and ornament letters aside)
    def letters(h):
        h = re.sub(r'<(head|style)\b.*?</\1>|<section class="suchi".*?</section>', '', h, flags=re.S)
        h = re.sub(r'<[^>]+>', '', h)
        return re.sub(r'[^ऀ-ॿ]', '', h)

    import collections
    a, b = collections.Counter(letters(src)), collections.Counter(letters(html))
    print('source letters', sum(a.values()), 'output', sum(b.values()))
    print('missing', dict(a - b))
    print('extra', dict(b - a))
    print('lines joined', stats['joined'], 'ornament blocks', stats['ornaments'])
    print(collections.Counter(k for k, _ in out).most_common())


main()
