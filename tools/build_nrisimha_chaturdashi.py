#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_nrisimha_chaturdashi.py -- import "नृसिंह चतुर्दशी" (a कल्याण सेवा ट्रस्ट original) from its Word file.

  Word                                   -> book (master.css classes only)
  Title, picture, invocation             -> title page, closed by the trust's logo and name
  heading 1 + the first heading 2        -> one two-line Heading
  heading 2                              -> Heading (a reader chapter); "प्रतिवर्ष सङ्कल्प" -> Sub-Heading
  Shlok style / "ShlokChar" lines        -> Shlok, one paragraph a line;  shloka-end between two verses
  long mantras, viniyoga, the माला मन्त्र -> Shlok (worked out as Gadya first, so broken lines can be joined)
  "… उवाच / ऊचुः", short mantra labels    -> Uvaacha
  right-aligned lines and "(source)"     -> Shlok-Right
  "इति … सम्पूर्णम् / समाप्तः"               -> Chapter-End-Text
  unstyled text                          -> Normal;  bold -> span bold;  inline "ShlokChar" -> span inline_shlok
Stops if any wording differs from the Word file.

    python -I -X utf8 tools/build_nrisimha_chaturdashi.py "C:\\Users\\me\\Desktop\\नृसिंह चतुर्दशी.docx"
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
NAME = "नृसिंह चतुर्दशी"
BOOKS = ROOT / "Gita Press Books" / "Gita Press Books"
OUT = BOOKS / (NAME + ".html")
ART = "image/nrisimha-chaturdashi-1.webp"
LOGO = "image/nrisimha-chaturdashi-logo.png"
TRUST = "कल्याण सेवा ट्रस्ट"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"

HEAD = """<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%s</title>
<link rel="stylesheet" href="../../master.css">
<style>
body {
  max-width: 800px;
  margin: 2rem auto;
  padding: 0 1rem;
}
</style>
</head>

<body>
""" % NAME


def write(path, data):
    for _ in range(10):
        try:
            path.write_bytes(data)
            return
        except OSError:
            time.sleep(1.5)
    raise SystemExit("could not write %s" % path)


def read_docx(path):
    """[(style, alignment, [line, ...])]; a line is [(text, bold, italic, character style), ...]."""
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
        pictures = [z.read(n) for n in z.namelist() if n.startswith("word/media/")]
    out = []
    for p in root.find(W + "body").iter(W + "p"):
        st = p.find(W + "pPr/" + W + "pStyle")
        jc = p.find(W + "pPr/" + W + "jc")
        lines, drawing = [[]], False
        for r in p.iter(W + "r"):
            rpr = r.find(W + "rPr")
            has = lambda t: rpr is not None and rpr.find(W + t) is not None
            cs = rpr.find(W + "rStyle").get(W + "val") if has("rStyle") else ""
            for c in r:
                if c.tag == W + "t" and c.text:
                    lines[-1].append((c.text, has("b"), has("i"), cs))
                elif c.tag == W + "tab":
                    lines[-1].append((" ", False, False, cs))
                elif c.tag == W + "br" and c.get(W + "type") != "page":
                    lines.append([])
                elif c.tag == W + "drawing":
                    drawing = True
                elif c.tag in (W + "footnoteReference", W + "sym"):
                    raise SystemExit("the file now holds footnotes or symbols; extend the script")
        out.append((st.get(W + "val") if st is not None else "", jc.get(W + "val") if jc is not None else "",
                    [l for l in lines if "".join(t[0] for t in l).strip()], drawing))
    if len(pictures) != 1:
        raise SystemExit("expected one picture, found %d" % len(pictures))
    return out, pictures[0]


def text_of(line):
    return " ".join("".join(t[0] for t in line).split())


def esc(s):
    return html.escape(s, quote=False)


def rich(line):
    """A prose line with its bold words and inline Sanskrit."""
    parts = []
    for text, bold, _italic, cs in line:
        key = "inline_shlok" if cs == "ShlokChar" else ("bold" if bold else "")
        if parts and parts[-1][0] == key:
            parts[-1][1] += text
        else:
            parts.append([key, text])
    s = "".join('<span class="%s">%s</span>' % (k, esc(t)) if k and t.strip() else esc(t) for k, t in parts)
    return " ".join(s.split())


SPEAKER = re.compile(r"(उवाच|ऊचुः)\s*[।—–\-:]?$")
LABELS = {"विनियोगः", "अथ न्यासः", "अथ ध्यानम्", "श्रीशनैश्चरकृत नृसिंहाष्टक प्रारम्भः"}
COLOPHON = re.compile(r"^इति .*(सम्पूर्ण|समाप्त|कवचम्)|^श्रीनृसिंहार्पणमस्तु")
VERSE_END = re.compile(r"॥(\s*[०-९]+\s*॥?)?\s*[”\"]?$")


def is_label(t, verse_style):
    if SPEAKER.search(t) and len(t) < 40:
        return True
    if t in LABELS or t == "नवीन व्रत ग्रहण हेतु:":
        return True
    if verse_style:                       # a short verse line is never a label
        return False
    bare = re.sub(r"\s*[—–\-]$", "", t)
    return len(bare) < 30 and (" " not in bare or bare == "गन्धम् (चन्दनम्)") and bare.endswith(("म्", "म्)", "मन्त्रः", "ान्", "ाम्"))


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    paras, picture = read_docx(sys.argv[1])
    defined = set(re.findall(r"\.([A-Za-z_][\w-]*)", (ROOT / "master.css").read_text(encoding="utf-8"))) | {"page"}

    chapters = [[]]          # each a list of [class, inner html]
    wanted = []              # the Word file's wording, in order
    title_page, heading1, mala, n_heading = True, None, False, 0

    def add(cls, inner, ident=""):
        chapters[-1].append([cls, inner, ident])

    for style, jc, lines, drawing in paras:
        wanted += [text_of(l) for l in lines]
        if drawing:
            add("Image", '<img src="%s" alt="श्री लक्ष्मीनृसिंह" style="width:100%%;max-width:520px;height:auto">' % ART)
        if not lines:
            continue
        first = text_of(lines[0])

        if style == "Title":
            add("cover-Book-Name", esc(first))
            continue
        if style == "Heading1":
            # the title page is complete: the trust signs it, then the first chapter opens
            add("Image", '<img src="%s" alt="%s" style="display:block;width:100px;max-width:100%%;height:auto;margin:1em auto">' % (LOGO, TRUST))
            add("cover-Publisher-Note", TRUST)
            title_page, heading1 = False, first
            chapters.append([])
            continue
        if style == "Heading2":
            if first.startswith("प्रतिवर्ष सङ्कल्प"):
                add("Sub-Heading", esc(first))
                continue
            n_heading += 1
            mala = "मालामन्त्र" in first
            if heading1:
                add("Heading", "%s <br>%s" % (esc(heading1), esc(first)), "Chapter_%d" % n_heading)
                heading1 = None
            else:
                chapters.append([])
                add("Heading", esc(first), "Chapter_%d" % n_heading)
            continue
        if title_page:
            add("cover-Shri-Hari", esc(first))
            continue

        verse_para = style == "Shlok" or any(t[3] == "ShlokChar" for l in lines[1:] for t in l)
        whole = " ".join(text_of(l) for l in lines)
        prose_mantra = style == "Shlok" and (mala or max(len(text_of(l)) for l in lines) > 100 or whole.startswith(("अस्य ", "ॐ केशवाय", "ॐ दामोदराय")))
        gadya = []

        def flush():
            if not gadya:
                return
            body = "<br>".join(gadya)
            prev = chapters[-1][-1]
            # a mantra the Word file breaks in mid sentence is one paragraph again
            if prev[0] == "Gadya" and (not re.search(r"[।॥]$", prev[1]) or body.startswith("ॐ दामोदराय")):
                prev[1] += " " + body
            elif body.startswith("अस्य श्रीलक्ष्मीनृसिंहद्वादशनाम"):
                add("Shlok", body)      # the user wants this viniyoga set as a verse (2026-12-01)
            else:
                add("Gadya", body)
            del gadya[:]

        for line in lines:
            t = text_of(line)
            if re.fullmatch(r"\(.*\)", t) and (jc == "right" or style == "Shlok"):
                flush()
                add("Shlok-Right", esc(t))
            elif is_label(t, style == "Shlok"):
                flush()
                add("Uvaacha", esc(t))
            elif COLOPHON.search(t):
                flush()
                add("Chapter-End-Text", esc(t))
            elif prose_mantra:
                gadya.append(esc(t))
            elif verse_para:
                add("Shlok", esc(t))
            elif jc == "right":
                add("Shlok-Right", esc(t))
            elif jc == "center":
                add("Normal center", rich(line))
            elif t in ("श्रीगणेशाय नमः।",):
                add("Shlok", esc(t))
            elif t == "प्रदोषव्यापिनी ग्राह्या":
                add("Normal center", esc(t))
            else:
                add("Normal", rich(line))
        flush()

    # the user wants every prose mantra / viniyoga set as a verse too (2026-12-02): Gadya is only a working label above
    for ch in chapters:
        for item in ch:
            if item[0] == "Gadya":
                item[0] = "Shlok"

    # a little room between one verse and the next, and before the text that follows a verse
    for ch in chapters:
        for a, b in zip(ch, ch[1:]):
            if a[0] == "Shlok" and (b[0] == "Normal" or (b[0] == "Shlok" and VERSE_END.search(a[1]))):
                a[0] = "Shlok shloka-end"

    pages = []
    for number, ch in enumerate(chapters, 1):
        rows = []
        for cls, inner, ident in ch:
            if not set(cls.split()) <= defined:
                raise SystemExit("master.css has no class " + cls)
            rows.append('\t\t\t<p%s class="%s">%s</p>' % (' id="%s"' % ident if ident else "", cls, inner))
        pages.append('<section class="page" data-page="%d">\n%s\n</section>\n' % (number, "\n".join(rows)))
    out = HEAD + "\n<hr>\n\n".join(pages) + "\n</body>\n</html>\n"

    # nothing lost, added or changed: the book's letters are the Word file's, the trust's name aside
    def letters(s):
        return re.sub(r"\s+", "", s)
    body = out.split("<body>", 1)[1].replace('class="cover-Publisher-Note">%s<' % TRUST, 'class="cover-Publisher-Note"><')
    got = letters(html.unescape(re.sub(r"<[^>]*>", "", body)))
    src = letters("".join(wanted))
    if got != src:
        i = next((k for k, (x, y) in enumerate(zip(got, src)) if x != y), min(len(got), len(src)))
        raise SystemExit("the wording differs from the Word file near: %s | %s" % (src[i - 40:i + 40], got[i - 40:i + 40]))

    # the picture, as a web image under 300 KB
    im = Image.open(io.BytesIO(picture)).convert("L")
    for q in (86, 80, 72, 64, 56):
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6)
        if buf.tell() <= 300 * 1024:
            break
    write(BOOKS / ART, buf.getvalue())
    write(BOOKS / LOGO, (BOOKS / "image" / "chaanaky-neeti-1.png").read_bytes())
    write(OUT, out.encode("utf-8"))
    print("wrote", OUT.name, "| %.1f KB | pages %d | picture %dx%d %.0f KB" % (len(out.encode("utf-8")) / 1024, len(pages), im.width, im.height, buf.tell() / 1024))
    counts = {}
    for ch in chapters:
        for c, _i, _d in ch:
            counts[c] = counts.get(c, 0) + 1
    print(counts)


if __name__ == "__main__":
    main()
