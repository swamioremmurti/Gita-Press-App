#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_manas_mool.py -- import "श्रीरामचरितमानस (मूल)" from the Gita Press export into the library.
The सटीक edition (श्रीरामचरितमानस.html) is a separate book and is not touched.

  * the export's scripts and comments are removed, and the "प्रथम पृष्ठ" / "अंतिम पृष्ठ" labels;
  * title-page classes become cover-*, the गीता सेवा ट्रस्ट line becomes the publisher note;
  * the export's classes are mapped to master.css ones (RENAME below);
  * each Main-Heading (the काण्ड names, आरती ...) is a reader chapter ("Heading"); the "... (प्रथम सोपान)" line above a
    काण्ड name is an ordinary title line;
  * a "मासपारायण, N दिन" Sub-Heading is added where each of the 30 days begins (as the सटीक edition has), so a काण्ड
    is read a day at a time instead of as one very long page;
  * the रामशलाका grid, a picture in the export (the file was not supplied), is the सटीक edition's table.

    python tools/build_manas_mool.py "C:\\Users\\me\\Downloads\\श्रीरामचरितमानस (मूल) प्रथम पृष्ठ.html"

Run tools/fix_visarga_colon.py --only "श्रीरामचरितमानस (मूल).html" --apply afterwards.
"""
import html
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOKS = ROOT / "Gita Press Books" / "Gita Press Books"
NAME = "श्रीरामचरितमानस (मूल)"
OUT = BOOKS / (NAME + ".html")
TIKA = BOOKS / "श्रीरामचरितमानस.html"
NOTE = "गीताप्रेस के मूल ग्रंथ — सरल एवं सुगम पठन के लिए नवीन प्रस्तुति।"
RENAME = {
    "Titel-Page---Shri-Hari": "cover-Shri-Hari",
    "Title-page---sub-title": "cover-sub-title",
    "Main-Heading---Book-Name-etc-": "cover-Book-Name",
    "Title-Page---Gita-Seva-Trust": "cover-Publisher-Note",
    "TitlePage-Shlok": "Shlok",
    "TXT": "Normal", "TXT-1": "Normal",
    "ath": "Uvaacha", "om": "Uvaacha", "eti": "Uvaacha",
    "shri": "Shrihari", "Vishram": "Shrihari",
    "SHLOK-Number": "Shlok-Number", "Doha-Number": "Shlok-Number", "Sortha-Number": "Shlok-Number", "Chand-Number-copy": "Shlok-Number",
    "Sortha": "Doha",
    "Shlok-Color-2": "Shlok", "SHLOK-Black": "Shlok", "SHLOK-Black-1": "Shlok",
    "Main-Heading": "Heading", "Heading": "Numbers",
    "para-style-override-4": "center-tight",
    "char-style-override-4": "bold", "char-style-override-20": "bold",
}
DAYS = ("पहला दूसरा तीसरा चौथा पाँचवाँ छठा सातवाँ आठवाँ नवाँ दसवाँ ग्यारहवाँ बारहवाँ तेरहवाँ चौदहवाँ पंद्रहवाँ सोलहवाँ सत्रहवाँ अठारहवाँ "
        "उन्नीसवाँ बीसवाँ इक्कीसवाँ बाईसवाँ तेईसवाँ चौबीसवाँ पचीसवाँ छब्बीसवाँ सत्ताईसवाँ अट्ठाईसवाँ उनतीसवाँ तीसवाँ").split()
VERSE_OR_LABEL = {"Shlok", "Doha", "Shlok-Color--1", "Shlok-Number"}


def text_of(markup):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", "", markup)).split())


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    source = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
    css = (ROOT / "master.css").read_text(encoding="utf-8")
    defined = set(re.findall(r"\.([A-Za-z_][\w-]*)", css))
    tables = re.findall(r'<table class="Shalaka-Table".*?</table>', TIKA.read_text(encoding="utf-8"), re.S)
    if len(tables) != 1:
        raise SystemExit("the रामशलाका table was not found once in the सटीक edition")

    pages = re.findall(r'<section class="epub-page" data-page="(\d+)">(.*?)</section>', source, re.S)
    if len(pages) != source.count("<section"):
        raise SystemExit("not every page was read")

    def fix_tag(m):
        tag, before, classes, after = m.group(1), m.group(2), m.group(3).split(), m.group(4)
        kept = [c for c in (RENAME.get(c, c) for c in classes) if c in defined]
        attr = 'class="%s"' % " ".join(kept) if kept else ""
        return "<%s%s%s%s>" % (tag, before, attr, after)

    out_pages, pictures, pending, days = [], 0, 1, []
    for number, inner in pages:
        inner = re.sub(r"<script\b.*?</script>|<!--.*?-->", "", inner, flags=re.S)
        inner = re.sub(r"</?div\b[^>]*>", "", inner)
        inner = re.sub(r'<p [^>]*class="First-End-Page-text[^"]*"[^>]*>(?:(?!</p>).)*?</p>', "", inner, flags=re.S)
        inner, n = re.subn(r'<p [^>]*>(?:(?!</p>).)*?<img [^>]*>(?:(?!</p>).)*?</p>', lambda m: tables[0], inner, flags=re.S)
        pictures += n
        inner = re.sub(r'(<p [^>]*class="Title-Page---Gita-Seva-Trust"[^>]*>)(?:(?!</p>).)*</p>',
                       lambda m: m.group(1) + NOTE + "</p>", inner, flags=re.S)
        inner = re.sub(r' xml:lang="[^"]*"', "", inner)
        inner = re.sub(r"<(p|span)\b([^>]*?)class=\"([^\"]*)\"([^>]*)>", fix_tag, inner)
        inner = re.sub(r" +>", ">", inner)
        previous = None
        while previous != inner:                      # empty spans, then spans that carry nothing
            previous = inner
            inner = re.sub(r"<span(?: class=\"[^\"]*\")?></span>", "", inner)
            inner = re.sub(r"<span>((?:(?!</?span\b).)*?)</span>", r"\1", inner, flags=re.S)
        inner = re.sub(r"<p\b[^>]*>(?:\s|&nbsp;)*</p>", "", inner)          # spacer lines
        lines = []
        for line in (x.strip() for x in inner.splitlines()):
            if not line:
                continue
            m = re.match(r'<p\b[^>]*class="([^"]*)"[^>]*>(.*?)</p>$', line)
            if m:
                classes, text = m.group(1).split(), text_of(m.group(2))
                if pending and classes[0] in VERSE_OR_LABEL and (days or classes[0] == "Shlok-Number"):
                    lines.append('<p class="Sub-Heading">मासपारायण, %s दिन</p>' % DAYS[pending - 1])
                    days.append(pending)
                    pending = 0
                rest = re.match(r"मासपारायण,? (\S+) विश्राम", text.replace("\u200d", "").replace("\u200c", ""))
                if rest:
                    n = DAYS.index(rest.group(1)) + 1
                    if not days or n != days[-1]:
                        raise SystemExit("विश्राम %d does not close day %s" % (n, days[-1:]))
                    pending = n + 1 if n < 30 else 0
            lines.append(line)
        if lines:
            out_pages.append('<section class="page" data-page="%s">\n%s\n</section>' % (number, "\n".join(lines)))

    body = "\n\n<hr>\n\n".join(out_pages)
    body = re.sub(r"toc_marker-(\d+(?:-\d+)*)", lambda m: "Chapter_" + m.group(1).replace("-", "_"), body)
    for wrong, right in (("दोहा-१ २(ख)", "दोहा-१२ (ख)"), ("शलोक-२", "श्लोक-२")):      # two labels mistyped in the export
        if body.count(wrong) != 1:
            raise SystemExit("expected one %s, found %d" % (wrong, body.count(wrong)))
        body = body.replace(wrong, right)
    if days != list(range(1, 31)):
        raise SystemExit("मासपारायण days found: %s" % days)
    if pictures != 1:
        raise SystemExit("expected one picture (रामशलाका), found %d" % pictures)
    if re.search(r"सेवा\s*ट्रस्ट|Gita Seva|gitaseva|<script|<img|प्रथम पृष्ठ|अंतिम पृष्ठ", body):
        raise SystemExit("something that should have gone is still there")

    # the title-page picture supplied on 2026-12-21, below the book's name
    body, placed = re.subn(r'(<p class="cover-Book-Name">.*?</p>)',
                           r'\1\n<p class="center"><img class="title-picture" src="image/ramcharitmanas-mul-title.webp" alt="श्रीरामचरितमानस"></p>', body)
    if placed != 1:
        raise SystemExit("expected one book name on the title page, found %d" % placed)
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
    print("wrote %s | %.1f KB | pages %d" % (OUT.name, len(page.encode("utf-8")) / 1024, len(out_pages)))


if __name__ == "__main__":
    main()
