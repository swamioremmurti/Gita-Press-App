#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_gita_mool.py -- import "श्रीमद्भगवद्गीता (मूल)" from the Gita Press export into the library.

  * the पादानुक्रमणिका (the whole last page) is left out, and the "हरिः ॐ तत्सत् ..." refrain after each अध्याय;
  * the export's scripts and comments (a hotlink reporter to gitaseva.org) are removed -- no code may be in book text;
  * the "प्रथम पृष्ठ" label is dropped, title-page classes become cover-*, the गीता सेवा ट्रस्ट line becomes the publisher note;
  * Chapter-Heading -> Heading, TXT -> Normal, Shlok-Black -> Shlok, Text-Bold -> bold, para-style-override-4 -> center-tight;
  * any other class master.css does not define is removed (a span left with no class is unwrapped);
  * the "(श्लोक-N)" line above each verse is replaced by the number at the verse's end ("॥ N॥");
  * the script stops unless the 18 अध्याय hold 47, 72, ... 78 shlokas, numbered in order, 700 in all, each with verse lines.

    python tools/build_gita_mool.py "C:\\Users\\me\\Downloads\\श्रीमद्भगवद्गीता (मूल) प्रथम पृष्ठ.html"

Run tools/fix_visarga_colon.py --only "श्रीमद्भगवद्गीता (मूल).html" afterwards.
"""
import html
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAME = "श्रीमद्भगवद्गीता (मूल)"
OUT = ROOT / "Gita Press Books" / "Gita Press Books" / (NAME + ".html")
NOTE = "गीताप्रेस के मूल ग्रंथ — सरल एवं सुगम पठन के लिए नवीन प्रस्तुति।"
INDEX_TITLE = "पादानुक्रमणिका"
PER_CHAPTER = [47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 34, 27, 20, 24, 28, 78]
RENAME = {
    "Titel-Page---Shri-Hari": "cover-Shri-Hari",
    "Title-Page---Book-Name": "cover-Book-Name",
    "Title-page---sub-title": "cover-sub-title",
    "TXT": "Normal",
    "Shlok-Black": "Shlok",
    "Text-Bold": "bold",
    "Chapter-Heading": "Heading",                # the reader starts a chapter only at "Heading"
    "para-style-override-4": "center-tight",
    "char-style-override-4": "bold",
}


def text_of(markup):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", markup)).split())


def check_shlokas(body):
    """Return the number of shlokas after checking every अध्याय's numbering and verse lines."""
    chapter, counts, current = 0, [], None
    for m in re.finditer(r'<p\b[^>]*class="([^"]*)"[^>]*>(.*?)</p>', body, re.S):
        classes, text = m.group(1).split(), text_of(m.group(2))
        if "Heading" in classes and re.search(r"ऽध्याय|माध्याय", text):
            chapter += 1
            counts.append(0)
            current = None
        elif "Shlok-Number" in classes:
            number = int(re.search(r"[०-९]+", text).group())
            if number != counts[-1] + 1:
                raise SystemExit("अध्याय %d: श्लोक %d follows %d" % (chapter, number, counts[-1]))
            counts[-1] = number
            current = [chapter, number, ""]
        elif "Shlok" in classes and "Italik" not in classes and current:
            current[2] += text
        elif "Chapter-End" in classes:
            current = None
    if counts != PER_CHAPTER:
        raise SystemExit("shlokas per अध्याय differ: %s" % counts)
    # each number must have verse text closing with ॥
    parts = re.split(r'(<p [^>]*class="Shlok-Number"[^>]*>.*?</p>)', body, flags=re.S)
    if len(parts) != 1401:
        raise SystemExit("expected 700 श्लोक lines, found %d" % (len(parts) // 2))
    for i in range(1, len(parts), 2):
        block = re.split(r'<p [^>]*class="(?:Heading|Chapter-)', parts[i + 1])[0]
        verse = "".join(text_of(x) for x in re.findall(r'<p [^>]*class="Shlok(?: [^"]*)?"[^>]*>(.*?)</p>', block, re.S))
        if "॥" not in verse:
            raise SystemExit("no complete verse after %s (no. %d): %r" % (text_of(parts[i]), (i + 1) // 2, verse[:80]))
    return sum(counts)


def number_at_verse_end(body):
    """(asked for on 2026-12-20) Drop the "(श्लोक-N)" lines and print N where the verse ends: "... ॥ N॥"."""
    parts = re.split(r'(<p [^>]*class="Shlok-Number"[^>]*>.*?</p>\n?)', body, flags=re.S)
    for i in range(1, len(parts), 2):
        number = re.search(r"[०-९]+", text_of(parts[i])).group()
        block = parts[i + 1]
        stop = re.search(r'<p [^>]*class="(?:Heading|Chapter-)', block)
        lines = [m for m in re.finditer(r'<p [^>]*class="Shlok(?: [^"]*)?"[^>]*>.*?</p>', block[:stop.start() if stop else len(block)], re.S)
                 if "Italik" not in m.group().split(">")[0]]
        if not lines or not text_of(lines[-1].group()).endswith("॥"):
            raise SystemExit("श्लोक %s: the verse does not end with ॥" % number)
        end = block.rindex("॥", lines[-1].start(), lines[-1].end()) + 1
        parts[i + 1] = block[:end] + "\u00a0" + number + "॥" + block[end:]     # no break between ॥ and the number
        parts[i] = ""
    return "".join(parts)


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    source = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
    css = (ROOT / "master.css").read_text(encoding="utf-8")
    defined = set(re.findall(r"\.([A-Za-z_][\w-]*)", css))

    pages = re.findall(r'<section class="epub-page" data-page="(\d+)">(.*?)</section>', source, re.S)
    index_pages = [i for i, (_, inner) in enumerate(pages) if re.search(r'class="Chapter-Heading">[^<]*' + INDEX_TITLE, inner)]
    if index_pages != [len(pages) - 1]:
        raise SystemExit("the %s is not the last page alone: %s of %d" % (INDEX_TITLE, index_pages, len(pages)))
    pages = pages[:-1]

    def fix_tag(m):
        tag, before, classes, after = m.group(1), m.group(2), m.group(3).split(), m.group(4)
        kept = [c for c in (RENAME.get(c, c) for c in classes) if c in defined]
        attr = 'class="%s"' % " ".join(kept) if kept else ""
        return "<%s%s%s%s>" % (tag, before, attr, after)

    out_pages = []
    for number, inner in pages:
        inner = re.sub(r"<script\b.*?</script>|<!--.*?-->", "", inner, flags=re.S)
        inner = re.sub(r"</?div\b[^>]*>", "", inner)
        inner = re.sub(r'[ \t]*<p [^>]*class="First-End-Page-text[^"]*"[^>]*>(?:(?!</p>).)*?</p>[ \t]*\n?', "", inner, flags=re.S)
        inner = re.sub(r'<p class="Title-Page---Gita-Seva-Trust"[^>]*>(?:(?!</p>).)*</p>',
                       '<p class="cover-Publisher-Note">%s</p>' % NOTE, inner, flags=re.S)
        inner = re.sub(r' xml:lang="[^"]*"', "", inner)
        inner = re.sub(r"<(p|span)\b([^>]*?)class=\"([^\"]*)\"([^>]*)>", fix_tag, inner)
        inner = re.sub(r" +>", ">", inner)
        inner = re.sub(r"<span></span>", "", inner)
        previous = None
        while previous != inner:                      # unwrap the spans that carry nothing
            previous = inner
            inner = re.sub(r"<span>((?:(?!</?span\b).)*?)</span>", r"\1", inner, flags=re.S)
        inner = "\n".join(line.strip() for line in inner.splitlines() if line.strip())
        out_pages.append('<section class="page" data-page="%s">\n%s\n</section>' % (number, inner))

    body = "\n\n<hr>\n\n".join(out_pages)
    body, fixed = re.subn(r"\(श्लोक-3९\)", "(श्लोक-३९)", body)      # अध्याय 10: typed with an English 3 in the export
    if fixed != 1:
        raise SystemExit("expected the one mistyped (श्लोक-3९), found %d" % fixed)
    body, fixed = re.subn(r"धार्तराष्ट्रान्न:", "धार्तराष्ट्रान्नः", body)   # 1.36: the one visarga fix_visarga_colon.py leaves alone
    if fixed != 1:
        raise SystemExit("expected one धार्तराष्ट्रान्न:, found %d" % fixed)
    body = re.sub(r"toc_marker-(\d+(?:-\d+)*)", lambda m: "Chapter_" + m.group(1).replace("-", "_"), body)

    if re.search(r"सेवा\s*ट्रस्ट|Gita Seva|gitaseva|<script", body) or INDEX_TITLE in body:
        raise SystemExit("something that should have gone is still there")
    # the refrain printed after each अध्याय is left out (asked for on 2026-12-20)
    body, refrains = re.subn(r'<p [^>]*>(?:<span[^>]*>)?\s*(?:हरि[:ः] ॐ तत्सत्\s*){3}(?:</span>)?</p>\n?', "", body)
    if refrains != 18 or "ॐ तत्सत् हरि" in body:
        raise SystemExit("expected the refrain 18 times, removed %d" % refrains)
    # करन्यास and हृदयादिन्यास (both headings and their text) are set as shlok (asked for on 2026-12-20)
    body, nyasa = re.subn(r'<p class="(?:Uwach|bold)">(?=(?:<span[^>]*>)?\s*(?:अथ (?:करन्यास|हृदयादिन्यास)|ॐ अस्य श्रीमद्भगवद्गीता|नैनं छिन्दन्ति))', '<p class="Shlok">', body)
    if nyasa != 4:
        raise SystemExit("expected the four न्यास paragraphs, found %d" % nyasa)
    # the speaker lines (class Uwach: "... उवाच") are set as Shlok Italik (asked for on 2026-12-20)
    body, speakers = re.subn(r'<p class="Uwach[^"]*">', '<p class="Shlok Italik">', body)
    if speakers != 59:
        raise SystemExit("expected 59 speaker lines, found %d" % speakers)
    body, fixed = re.subn("इत्यड्\\.गुष्ठाभ्यां", "इत्यङ्गुष्ठाभ्यां", body)     # करन्यास: broken conjunct in the export
    if fixed != 1:
        raise SystemExit("expected one इत्यड्.गुष्ठाभ्यां, found %d" % fixed)
    total = check_shlokas(body)
    body = number_at_verse_end(body)

    page = ('<!DOCTYPE html>\n<html lang="hi">\n<head>\n<meta charset="UTF-8">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>%s</title>\n'
            '<link rel="stylesheet" href="../../master.css">\n</head>\n<body>\n%s\n</body>\n</html>\n') % (NAME, body)
    for _ in range(8):
        try:
            OUT.write_bytes(page.encode("utf-8"))
            break
        except OSError:
            time.sleep(1.5)
    else:
        raise SystemExit("could not write %s" % OUT)
    print("wrote %s | %.1f KB | pages %d | shlokas %d" % (OUT.name, len(page.encode("utf-8")) / 1024, len(out_pages), total))


if __name__ == "__main__":
    main()
