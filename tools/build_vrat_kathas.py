#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_vrat_kathas.py -- import the two vrat-katha booklets from their Word files:
"बृहस्पतिवार व्रतकथा" and "प्रदोष (त्रयोदशी) व्रत कथा".

  Word                              -> book (master.css classes only)
  title page (up to the page break) -> cover-Shri-Hari / cover-Book-Name / cover-subtitle / cover-Author-Name
  heading 1 or 2                    -> Heading (a reader chapter)
  "पूजा की विधि" (bold line), the story heading inside रविवार  -> Sub-Heading
  Shlok style                       -> Shlok, shloka-end after each verse (not between a verse and its refrain)
  "॥ इतिश्री … कथा॥"                 -> Chapter-End-Text
  numbered list                     -> Normal, numbered १. २. …
  pictures                          -> Image, before the paragraph they sit in (see AFTER)
  other text                        -> Normal;  bold -> span bold

Two repairs to the प्रदोष file, where the Word layout cuts a sentence in two:
  * the heading "बृहस्पतिवार प्रदोष व्रत कथा" stands in the middle of the story's first sentence; it goes
    before that section's opening दोहा and the sentence is joined;
  * "… कन्या का विधिवत" / "विवाह कर दिया।" is one paragraph again.
The section "भक्तजनों से निवेदन" of the प्रदोष file is left out.
Stops if any other wording differs from the Word file.

    python -I -X utf8 tools/build_vrat_kathas.py "<बृहस्पतिवार .docx>" "<प्रदोष .docx>"
"""
import html
import io
import re
import sys
import time
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ROOT / "Gita Press Books" / "Gita Press Books"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

GURU = {"name": "बृहस्पतिवार व्रतकथा", "image": "image/brihaspativar-vratkatha-%d.webp",
        "alts": {1: "श्री लक्ष्मी-नारायण", 2: "श्री लक्ष्मी-नारायण"}, "pictures": 8}
PRADOSH = {"name": "प्रदोष (त्रयोदशी) व्रत कथा", "image": "image/pradosh-vratkatha-%d.webp", "alts": {}, "pictures": 0}
# this picture sits in the middle of a very long paragraph and shows how it ends: it follows the paragraph
AFTER = {("बृहस्पतिवार व्रतकथा", 7)}
THURSDAY = "बृहस्पतिवार प्रदोष व्रत कथा"
STORY_IN_SUNDAY = "प्रदोष (त्रयोदशी) व्रत कथा"
REFRAIN = "ॐ हर हर हर महादेव"
LEFT_OUT = "भक्तजनों से निवेदन"   # the seller's appeal for money orders: left out at the user's request
VERSE_END = re.compile(r"॥(\s*\([^)]*\))?\s*$")
DIGITS = str.maketrans("0123456789", "०१२३४५६७८९")


def write(path, data):
    for _ in range(10):
        try:
            path.write_bytes(data)
            return
        except OSError:
            time.sleep(1.5)
    raise SystemExit("could not write %s" % path)


def esc(s):
    return html.escape(s, quote=False)


def read_docx(path):
    """[{style, number, runs: [(text, bold)], pictures: [bytes]}] in the order of the file."""
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
        rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("word/_rels/document.xml.rels"))}
        out = []
        for p in root.find(W + "body").iter(W + "p"):
            st = p.find(W + "pPr/" + W + "pStyle")
            num = p.find(W + "pPr/" + W + "numPr/" + W + "numId")
            runs, pictures = [], []
            for r in p.iter(W + "r"):
                b = r.find(W + "rPr/" + W + "b")
                bold = b is not None and b.get(W + "val") not in ("0", "false")
                for c in r:
                    if c.tag == W + "t" and c.text:
                        runs.append((c.text, bold))
                    elif c.tag == W + "tab" or (c.tag == W + "br" and c.get(W + "type") != "page"):
                        runs.append((" ", bold))
                    elif c.tag == W + "drawing":
                        pictures += [z.read("word/" + rels[x.get(R + "embed")]) for x in c.iter(A + "blip")]
                    elif c.tag in (W + "footnoteReference", W + "sym"):
                        raise SystemExit("the file now holds footnotes or symbols; extend the script")
            out.append({"style": st.get(W + "val") if st is not None else "",
                        "number": num.get(W + "val") if num is not None else "",
                        "runs": runs, "pictures": pictures,
                        "page": any(c.get(W + "type") == "page" for c in p.iter(W + "br"))})
    return out


def text_of(p):
    return " ".join("".join(t for t, _ in p["runs"]).split())


def rich(p):
    parts = []
    for text, bold in p["runs"]:
        if parts and parts[-1][0] == bold:
            parts[-1][1] += text
        else:
            parts.append([bold, text])
    s = "".join('<span class="bold">%s</span>' % esc(t) if b and t.strip() else esc(t) for b, t in parts)
    return " ".join(s.split())


def repair_pradosh(paras):
    texts = [text_of(p) for p in paras]
    head = texts.index(THURSDAY)
    before = head - 1
    while not texts[before]:
        before -= 1
    assert texts[before].endswith("अपना विनाश देख") and texts[head + 1].startswith("वृत्रासुर अत्यन्त क्रोधित")
    paras[before]["runs"] += [(" ", False)] + paras[head + 1]["runs"]
    doha = next(i for i, t in enumerate(texts) if t.startswith("शत्रु विनाशक भक्ति प्रिय"))
    heading = paras[head]
    del paras[head:head + 2]
    paras.insert(doha, heading)

    texts = [text_of(p) for p in paras]
    cut = next(i for i, t in enumerate(texts) if t.endswith("कन्या का विधिवत"))
    assert texts[cut + 1].startswith("विवाह कर दिया")
    paras[cut]["runs"] += [(" ", False)] + paras[cut + 1]["runs"]
    del paras[cut + 1]

    texts = [text_of(p) for p in paras]
    start = texts.index(LEFT_OUT)
    end = next(i for i in range(start + 1, len(paras)) if paras[i]["style"] in ("Heading1", "Heading2"))
    del paras[start:end]
    return paras


def build(book, docx):
    name = book["name"]
    paras = read_docx(docx)
    if text_of(next(p for p in paras if p["style"] == "Title")) != name:
        raise SystemExit("%s is not the Word file of %s" % (docx, name))
    if book is PRADOSH:
        paras = repair_pradosh(paras)
    defined = set(re.findall(r"\.([A-Za-z_][\w-]*)", (ROOT / "master.css").read_text(encoding="utf-8"))) | {"page"}

    chapters = [[]]            # each a list of [class, inner html, id]
    wanted, pictures, numbers = [], [], {}
    title_page, n_heading, narrator = True, 0, False

    def add(cls, inner, ident=""):
        chapters[-1].append([cls, inner, ident])

    def picture(data):
        pictures.append(data)
        n = len(pictures)
        add("Image", '<img src="%s" alt="%s" style="width:100%%;max-width:440px;height:auto">'
            % (book["image"] % n, book["alts"].get(n, name)))
        return n

    for p in paras:
        t = text_of(p)
        later = []
        for data in p["pictures"]:
            if (name, len(pictures) + 1) in AFTER:
                later.append(data)
            else:
                picture(data)
        if not t:
            for data in later:
                picture(data)
            continue
        wanted.append(t)
        style = p["style"]

        if title_page and style not in ("Heading1", "Heading2"):
            if style == "Title":
                add("cover-Book-Name", esc(t))
            elif t.startswith("॥"):
                add("cover-Shri-Hari", esc(t))
            elif t == "कथावाचक:" or narrator:
                narrator = True
                add("cover-Author-Name", esc(t))
            else:
                add("cover-subtitle", esc(t))
            continue

        if style in ("Heading1", "Heading2"):
            if book is PRADOSH and t == STORY_IN_SUNDAY and n_heading > 1:
                add("Sub-Heading", esc(t))
                continue
            title_page = False
            n_heading += 1
            chapters.append([])
            add("Heading", esc(t), "Chapter_%d" % n_heading)
        elif t == "पूजा की विधि":
            add("Sub-Heading", esc(t))
        elif style == "Shlok":
            add("Shlok", esc(t))
        elif t.startswith("॥ इतिश्री"):
            add("Chapter-End-Text", esc(t))
        elif p["number"]:
            numbers[p["number"]] = numbers.get(p["number"], 0) + 1
            add("Normal", "%s. %s" % (str(numbers[p["number"]]).translate(DIGITS), rich(p)))
        else:
            add("Normal", rich(p))
        for data in later:
            picture(data)

    if len(pictures) != book["pictures"]:
        raise SystemExit("%s: expected %d pictures, found %d" % (name, book["pictures"], len(pictures)))

    # a little room between one verse and the next, and before the text that follows a verse
    for ch in chapters:
        for i, (a, b) in enumerate(zip(ch, ch[1:])):
            if a[0] != "Shlok" or not VERSE_END.search(a[1]):
                continue
            if b[0] == "Normal" or (b[0].startswith("Shlok") and not b[1].startswith(REFRAIN)):
                # in the आरती of जय जगदीश each "॥ ॐ॥" closes a verse; in the others each "॥" does
                a[0] = "Shlok shloka-end"

    rows_of = []
    for number, ch in enumerate(chapters, 1):
        rows = []
        for cls, inner, ident in ch:
            if not set(cls.split()) <= defined:
                raise SystemExit("master.css has no class " + cls)
            rows.append('\t\t\t<p%s class="%s">%s</p>' % (' id="%s"' % ident if ident else "", cls, inner))
        rows_of.append('<section class="page" data-page="%d">\n%s\n</section>\n' % (number, "\n".join(rows)))
    head = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n<style>\nbody {\n  max-width: 800px;\n'
            '  margin: 2rem auto;\n  padding: 0 1rem;\n}\n</style>\n</head>\n\n<body>\n') % name
    out = head + "\n<hr>\n\n".join(rows_of) + "\n</body>\n</html>\n"

    # nothing lost, added or changed: the book's letters are the Word file's (the list numbers aside)
    def letters(s):
        return re.sub(r"\s+", "", s)
    body = re.sub(r'(<p class="Normal">)[०-९]+\. ', r"\1", out.split("<body>", 1)[1]) if numbers else out.split("<body>", 1)[1]
    got = letters(html.unescape(re.sub(r"<[^>]*>", "", body)))
    src = letters("".join(wanted))
    if got != src:
        i = next((k for k, (x, y) in enumerate(zip(got, src)) if x != y), min(len(got), len(src)))
        raise SystemExit("the wording differs from the Word file near: %s | %s" % (src[i - 40:i + 40], got[i - 40:i + 40]))

    sizes = []
    for n, data in enumerate(pictures, 1):
        im = Image.open(io.BytesIO(data)).convert("RGB")
        for q in (84, 78, 70, 62, 54):
            buf = io.BytesIO()
            im.save(buf, "WEBP", quality=q, method=6)
            if buf.tell() <= 150 * 1024:
                break
        write(BOOKS / (book["image"] % n), buf.getvalue())
        sizes.append(buf.tell() // 1024)
    target = BOOKS / (name + ".html")
    write(target, out.encode("utf-8"))
    counts = {}
    for ch in chapters:
        for c, _i, _d in ch:
            counts[c] = counts.get(c, 0) + 1
    print("wrote %s | %.1f KB | pages %d | pictures %s KB" % (target.name, len(out.encode("utf-8")) / 1024, len(chapters), sizes))
    print(counts)


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    build(GURU, sys.argv[1])
    build(PRADOSH, sys.argv[2])


if __name__ == "__main__":
    main()
