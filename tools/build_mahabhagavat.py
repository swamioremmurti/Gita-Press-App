"""Build "Gita Press Books/Gita Press Books/महाभागवत (देवीपुराण).html" from the extracted EPUB HTML.

    py -I -X utf8 tools/build_mahabhagavat.py "<path to Extracted Book (20).html>"

The source stylesheet is only a reference; every block gets a class from master.css. The विषय-सूची and the running titles
at the head of the first chapter are left out. Much of the Hindi stands outside any paragraph tag, so the whole tree is
read. The extract's font conversion slips in some words (अगिन for अग्नि, भक्तच्या for भक्त्या ...) are repaired.
"""
import collections
import io
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'महाभागवत (देवीपुराण)'
OUT = os.path.join(ROOT, 'Gita Press Books', 'Gita Press Books', NAME + '.html')

# (pattern, replacement)
FIX = [
    # ग्नि typed as गिन (भगिनी, भागिनौ, योगिनी, वेगिनी, सङ्गिनी, नागिनी are real words)
    (r'(?<!भ)(?<!भा)(?<!ङ्)(?<!यो)(?<!वे)(?<!ना(?=गिनी))गिन', 'ग्नि'),
    (r'(?<=ङ्ग)च्(?=य)', '्'), (r'(?<=द्र)च्(?=य)', '्'), (r'(?<=न्ध्र)च्', '्'), (r'(?<=द्व)च्(?=य)', '्'),
    (r'(?<=ह्म)च्(?=य)', '्'), (r'(?<=क्त)च्(?=य)', '्'), ('बहुसाहस्रच्य', 'बहुसाहस्र'),
    ('श्ुा', 'शु'), ('श्ूा', 'शू'), ('श्र्ाी', 'श्री'), ('तताे', 'ततो'), ('ँू', 'ूँ'), (r'(?<=[ओोे])ंे', 'ं'),
    (' ंसिह', ' सिंह'), ('न्यस्[ \x05]ंमिश्च', 'न्यस्मिंश्च'), ('रि[ \x05]ंद', 'रिंद'), ('वीर[ \x05]ैश्च', 'वीरैश्च'),
    ('चत्वारि ंश', 'चत्वारिंश'), ('हुर्इं', 'हुईं'), ('मूर्धिन', 'मूर्ध्नि'),
]
fixed = collections.Counter()


class Node:
    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.kids = tag, attrs, []


class Tree(HTMLParser):
    VOID = {'br', 'hr', 'img', 'meta', 'link', 'input', 'circle', 'path', 'line'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('root', {})
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        n = Node(tag, dict(attrs))
        self.stack[-1].kids.append(n)
        if tag not in self.VOID:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        self.stack[-1].kids.append(Node(tag, dict(attrs)))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                return

    def handle_data(self, data):
        self.stack[-1].kids.append(data)


def inner(node):
    """the text of a block, keeping line breaks (\\x05), footnote marks (\\x01..\\x02) and bold (\\x03..\\x04)"""
    out = []
    for k in node.kids:
        if isinstance(k, str):
            out.append(k.replace('<', '&lt;'))
        elif k.tag == 'br':
            out.append('\x05')
        elif k.tag == 'a' and k.attrs.get('class') == 'fnref':
            out.append('\x01' + re.sub('[\x01\x02]', '', inner(k)) + '\x02')
        elif k.tag in ('strong', 'b'):
            out.append('\x03' + inner(k) + '\x04')
        elif k.tag == 'span' and (k.attrs.get('class') == 'pada' or node.attrs.get('class') == 'dedication'):
            out.append(inner(k) + '\x05')
        else:
            out.append(inner(k))
    return ''.join(out)


def norm(t):
    t = re.sub(r'[ \t\r\n\xa0]+', ' ', t).strip()
    t = re.sub(r'^(\x05| )+|(\x05| )+$', '', t)
    for a, b in FIX:
        t, n = re.subn(a, b, t)
        fixed[b] += n
    return t


def read(root):
    """[class, text] blocks in reading order, and the footnotes [number of blocks before, id, text]"""
    blocks, notes = [], []

    def walk(node):
        loose = []

        def flush():
            if loose:
                t = norm(''.join(loose))
                del loose[:]
                if t:
                    blocks.append(['loose', t])
        for k in node.kids:
            if isinstance(k, str):
                loose.append(k)
                continue
            c = k.attrs.get('class', '')
            if k.tag in ('strong', 'b', 'a', 'span', 'br', 'sup'):     # text that stands outside a paragraph
                box = Node('box', {})
                box.kids = [k]
                loose.append(inner(box))
                continue
            flush()
            if k.tag == 'section' and c == 'footnotes':
                for a in k.kids:
                    if isinstance(a, Node) and a.tag == 'aside':
                        ps = [norm(inner(p)) for p in a.kids if isinstance(p, Node) and p.tag == 'p']
                        notes.append([len(blocks), a.attrs['id'], re.sub(r'^([०-९]+)\.\s*', '\\1-', '<br>'.join(ps))])
            elif k.tag in ('nav', 'svg', 'img'):
                pass
            elif k.tag == 'div' and c == 'verse':
                blocks.extend(['shloka', norm(inner(p))] for p in k.kids if isinstance(p, Node))
            elif k.tag in ('p', 'h1', 'h2', 'h3'):
                blocks.append([c or k.tag, norm(inner(k))])
            else:
                walk(k)
        flush()

    def body(n):
        for k in n.kids:
            if isinstance(k, Node):
                found = k if k.tag == 'body' else body(k)
                if found:
                    return found
    walk(body(root))
    return blocks, notes


def html(t):
    return (t.replace('\x01', '<sup>').replace('\x02', '</sup>').replace('\x03', '<span class="bold">')
            .replace('\x04', '</span>').replace('\x05', '<br>'))


def build(blocks, notes):
    out = []
    add = lambda k, t: out.append((k, html(t)))
    KIND = {'shloka': 'Shlok', 'nverse': 'Shlok', 'dedication': 'Shlok', 'p': 'Normal', 'loose': 'Normal', 'speaker': 'Uvaacha',
            'chdesc': 'Normal center Italik', 'colophon': 'Chapter-End-Text', 'cite': 'Shlok-Right', 'signoff': 'TXT-Right',
            'shrihari': 'cover-Shri-Hari', 'book': 'cover-Book-Name', 'sub': 'cover-Sub-Title', 'publisher': 'cover-Publisher-Note'}
    head = []                       # the invocation printed above the first chapter
    started = False
    for i, (c, t) in enumerate(blocks):
        if c == 'h1':
            if t == 'विषय-सूची':
                continue
            started = True
            out.append(('raw', '<hr>'))
            add('Heading', t)
            if t == 'पहला अध्याय' and head:
                add('Shrihari', '\x05'.join(head))
        elif c == 'shrihari' and blocks[i + 1][0] == 'shloka':     # the opening prayer: a page of its own, listed as देवी स्तुति
            out.append(('raw', '<hr>'))
            add('Heading', 'देवी स्तुति')
            add('Shrihari', t)
        elif c == 'shrihari' and started:                          # the invocation above the first chapter
            if blocks[i + 1][0] != 'h1':
                head.append(t)
        elif c == 'shrihari' and blocks[i + 1][0] == 'h1':          # the mark at the head of a printed page
            continue
        elif c == 'ttl':
            continue
        else:
            add(KIND[c], t)
            if c == 'publisher':
                add('cover-Publisher-Note', 'गीताप्रेस के मूल ग्रंथ — सरल एवं सुगम पठन के लिए नवीन प्रस्तुति।')
        for mark in re.findall('\x01(.*?)\x02', t):
            number = str('०१२३४५६७८९'.find(mark[0])) if len(mark) == 1 else ''.join(str('०१२३४५६७८९'.index(d)) for d in mark)
            for note in notes:
                if note[1] == 'fn' + number and note[0] > i and note[2] is not None:
                    add('Footnotes', note[2])
                    note[2] = None
                    break
            else:
                raise SystemExit('no note for mark %s at block %d' % (mark, i))
    left = [n for n in notes if n[2] is not None]
    if left:
        raise SystemExit('notes without a mark: %d' % len(left))
    return out


def main():
    src = io.open(sys.argv[1], encoding='utf-8').read()
    tree = Tree()
    tree.feed(src)
    blocks, notes = read(tree.root)
    out = build(blocks, notes)
    body = ['\n%s\n' % h if k == 'raw' else '<p class="%s">%s</p>' % (k, h) for k, h in out]
    doc = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
           '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
           '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n' % NAME) + '\n'.join(body) + '\n</body>\n</html>\n'
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(doc)

    def letters(h):
        return collections.Counter(re.sub(r'[^ऀ-ॿ]', '', re.sub(r'<[^>]+>', '', h)))
    b = src[src.index('<body'):]
    b = re.sub(r'<nav\b.*?</nav>|<svg.*?</svg>', '', b, flags=re.S)
    a, o = letters(b), letters(''.join(h for k, h in out if k != 'raw'))
    print('letters: source', sum(a.values()), 'output', sum(o.values()))
    print('missing', dict(a - o))
    print('extra', dict(o - a))
    print('fixed', dict(fixed))
    print(collections.Counter(k for k, _ in out).most_common())


main()
