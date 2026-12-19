"""Yadavachala Mahatmya (Word file) -> assets/temples/melukote/yadavachala.json, shown on the Melukote temple page.

    py -I tools/build_yadavachala.py [docx]

The text is copied as it is. The two lines that only point to outside sources are left out (no source links on temple pages).
"""
import io, json, os, re, sys, zipfile
from xml.etree import ElementTree as E

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "database", "temples", "Yadavachala_Mahatmya_Hindi_Arth.docx")
OUT = os.path.join(ROOT, "assets", "temples", "melukote", "yadavachala.json")
KML = os.path.join(ROOT, "database", "temples", "Yadavachala_Place_Map.kml")
MEANINGS = os.path.join(ROOT, "database", "temples", "Yadavachala_Mahatmya_Hindi_Arth_Detailed.docx")
K = "{http://www.opengis.net/kml/2.2}"
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def text_of(p):
    return "".join((x.text or "") if x.tag == W + "t" else "\n" if x.tag == W + "br" else " " if x.tag == W + "tab" else ""
                   for x in p.iter()).strip()


body = E.fromstring(zipfile.ZipFile(SRC).read("word/document.xml")).find(W + "body")
doc = {"title": "", "subtitle": [], "readingNote": [], "summary": [], "versesNote": [], "groups": [], "colophon": "",
       "placesNote": "", "places": [], "travelTitle": "", "travelIntro": "", "travel": [], "sourceNote": ""}
part, verses, shlok = "", [], None

for block in body:
    if block.tag == W + "tbl":
        rows = [[" ".join(text_of(p) for p in c.findall(W + "p")) for c in r.findall(W + "tc")] for r in block.findall(W + "tr")]
        doc["places"] = rows[1:]
        continue
    if block.tag != W + "p":
        continue
    text = text_of(block)
    if not text:
        continue
    style = block.find(W + "pPr/" + W + "pStyle")
    style = style.get(W + "val") if style is not None else ""
    if style == "Title":
        doc["title"] = text
    elif style == "Heading1":
        part = ("reading" if "कैसे पढ़ें" in text else "summary" if "आशय" in text else "verses" if "मूल संस्कृत" in text
                else "places" if "स्थान" in text and "यात्रा" not in text and "स्रोत" not in text
                else "travel" if "यात्रा" in text else "source" if "स्रोत" in text else None)
        assert part, text
        if part == "travel":
            doc["travelTitle"] = text
    elif style == "Heading2":
        found = re.search(r"श्लोक\s*([०-९]+)\s*[–-]\s*([०-९]+)", text)
        doc["summary"].append({"title": text, "from": int(found[1].translate(DIGITS)), "to": int(found[2].translate(DIGITS)), "text": ""})
    elif style == "Shlok":
        lines = [line.strip() for line in text.split("\n") if line.strip()]
        if text.startswith("इति श्रीपाञ्चरात्रे"):
            doc["colophon"] = " ".join(lines)
            continue
        number = re.search(r"॥\s*([०-९]+)\s*॥\s*$", lines[-1])
        assert number, text
        rest = lines[-1][:number.start()].strip()
        lines = lines[:-1] + ([rest] if rest else [])
        lines[-1] += " ॥ " + number[1] + " ॥"
        shlok = {"n": int(number[1].translate(DIGITS)), "lines": lines, "meaning": ""}
        verses.append(shlok)
    elif not part:
        doc["subtitle"].append(text)
    elif part == "reading":
        doc["readingNote"].append(text)
    elif part == "summary":
        item = doc["summary"][-1]
        item["text"] = (item["text"] + "\n" + text).strip()
    elif part == "verses":
        if text.startswith("भावार्थ:"):
            assert shlok and not shlok["meaning"], text
            shlok["meaning"] = text
        else:
            doc["versesNote"].append(text)
    elif part == "places":
        doc["placesNote"] = text
    elif part == "travel":
        if re.match(r"[०-९]+\.", text):
            doc["travel"].append(text)
        elif not text.startswith("समय-सूचना स्रोत"):
            doc["travelIntro"] = text
    elif part == "source" and not text.startswith("पाठ की मेलुकोटे से पारंपरिक पहचान के संदर्भ"):
        doc["sourceNote"] = (doc["sourceNote"] + " " + text).strip()

assert [v["n"] for v in verses] == list(range(1, len(verses) + 1)), "verse numbers are not in order"
assert all(v["meaning"] for v in verses), "a verse has no meaning"
for item in doc["summary"]:
    doc["groups"].append({"title": item["title"], "verses": verses[item["from"] - 1:item["to"]]})
assert sum(len(g["verses"]) for g in doc["groups"]) == len(verses), "a verse is outside the eight parts"

# the Hindi meanings come from the fuller, later document; its verses must be the same ones
def numbered_verses(path):
    found, current = {}, None
    for p in E.fromstring(zipfile.ZipFile(path).read("word/document.xml")).find(W + "body"):
        if p.tag != W + "p" or not text_of(p):
            continue
        style = p.find(W + "pPr/" + W + "pStyle")
        if style is not None and style.get(W + "val") == "Shlok":
            number = re.search(r"॥\s*([०-९]+)\s*॥\s*$", text_of(p))
            current = int(number[1].translate(DIGITS)) if number else None
            if current:
                assert current not in found, current
                found[current] = {"text": "".join(text_of(p).split()), "meaning": []}
        elif style is not None and style.get(W + "val").startswith("Heading"):
            current = None
        elif current:
            found[current]["meaning"].append(text_of(p))
    return found


fuller = numbered_verses(MEANINGS)
assert sorted(fuller) == [v["n"] for v in verses], "the two documents number the verses differently"
for v in verses:
    new = fuller[v["n"]]
    assert new["text"] == "".join("".join(v["lines"]).split()), "verse %d differs between the documents" % v["n"]
    assert new["meaning"], "no meaning for verse %d" % v["n"]
    text = "\n".join(new["meaning"])
    v["meaning"] = re.sub(r"^भावार्थ\s*[:：]\s*", "", text)

# the places map: name, how sure the identification is, verse numbers and the point (source links are left out)
points = []
for mark in E.parse(KML).getroot().iter(K + "Placemark"):
    lines = [line.strip() for line in mark.findtext(K + "description").split("\n") if line.strip()]
    verses_line = next(line for line in lines if line.startswith("Text verses:"))
    lon, lat = [float(v) for v in mark.findtext(K + "Point/" + K + "coordinates").strip().split(",")[:2]]
    assert 6 < lat < 37 and 68 < lon < 98, lines
    points.append({"name": mark.findtext(K + "name"), "note": lines[0], "verses": verses_line.split(":", 1)[1].strip(), "lat": lat, "lon": lon})
doc["map"] = points

# the document's notes on how it is laid out are not shown on the page
del doc["readingNote"], doc["versesNote"]
# the part-by-part summary and the note on the source are not shown either (the part titles head the verse folds)
del doc["summary"], doc["sourceNote"]

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with io.open(OUT, "w", encoding="utf-8", newline="\n") as f:
    json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
print("verses", len(verses), "parts", len(doc["groups"]), "places", len(doc["places"]), "travel", len(doc["travel"]), "map points", len(points), os.path.getsize(OUT), "bytes")
