"""Cut the प्रवचन date lines out of recorded books (the user wants no audio for them).

A changed chapter is written beside the old one as chNN_v2.mp3 (R2 and browsers cache the old name),
and its lyric times move up. Safe to run again: a date line already cut is no longer in paragraphs.json.
Run from the website root:  python -X utf8 tools/audio_books/drop_dates.py [--check]
"""
import glob, json, os, re, shutil, subprocess, sys

DATE = re.compile(r"^\W{0,3}(प्रवचन\s*([—–-]|,?\s*(तिथि|दिनांक|मिति))|दिनांक\s*[०-९])")
# a date and a verse chanted in one clip: seconds to trim off its start (in the pause after the date)
TRIM = {("dukhon_ka_nash", "ch02/ch02_p001.mp3"): 4.45, ("janm_maran", "ch06/ch06_p001.mp3"): 4.30}
MIXED = TRIM.keys() | {("avagaman_mukti", "ch18/ch18_p001.mp3"), ("bhagavatprapti_kaise", "ch12/ch12_p001.mp3")}
RATE, GAP = 24000, 0.5

def is_date(text):
    return bool(DATE.match(text)) and len(text) < 200 and bool(re.search("[०-९]", text))

def decode(path):
    return subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-"],
                          capture_output=True, check=True).stdout

def encode(pcm, path):
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "64k", path],
                   input=pcm, check=True)

def at(seconds):
    return int(round(seconds * RATE)) * 2

check = "--check" in sys.argv
site = open("tools/build_audiobook.js", encoding="utf-8").read()
lines_of = {d: l for l, d in re.findall(r"lines: '([^']+)',\s*audioDir: '([^']+)'", site)}
total = 0
for manifest in sorted(glob.glob("assets/audio/*/paragraphs.json")):
    folder = os.path.dirname(manifest).replace("\\", "/")
    key = os.path.basename(folder)
    units = json.load(open(manifest, encoding="utf-8"))
    bad = [u for u in units if ((is_date(u["text"]) and (key, u["file"]) not in MIXED) or (key, u["file"]) in TRIM)
           and not u.get("trimmed")]
    if not bad:
        continue
    if folder not in lines_of:
        print(key, "not in the site's list, left alone")
        continue
    source = open(lines_of[folder], encoding="utf-8").read()
    book = json.loads(source.split("=", 1)[1].strip().rstrip(";"))
    dropped = set()
    for name in sorted({u["file"].split("/")[0] for u in bad}):
        n = int(name[2:])
        chapter = [u for u in units if u["file"].startswith(name + "/")]
        old = f"{folder}/{name}_v2.mp3" if os.path.exists(f"{folder}/{name}_v2.mp3") else f"{folder}/{name}.mp3"
        pcm = decode(old)
        length = sum(u["seconds"] + GAP for u in chapter)
        assert abs(len(pcm) / 2 / RATE - length) < 0.5, (key, name, len(pcm) / 2 / RATE, length)
        cuts, start = [], 0.0       # (from, to) in the old chapter
        for u in chapter:
            if u in bad:
                trim = TRIM.get((key, u["file"]))
                cuts.append((start, start + (trim or u["seconds"] + GAP), u))
            start += u["seconds"] + GAP
        full = book[n]["full"]
        for a, b, u in cuts:
            assert any(abs(x[0] - a) < 0.3 for x in full), (key, name, "no lyric line at", a, u["text"][:60])
        total += len(cuts)
        if check:
            continue
        kept, last = [], 0.0
        for a, b, _ in cuts:
            kept.append(pcm[at(last):at(a)])
            last = b
        kept.append(pcm[at(last):])
        encode(b"".join(kept), f"{folder}/{name}_v2.new.mp3")
        os.replace(f"{folder}/{name}_v2.new.mp3", f"{folder}/{name}_v2.mp3")
        lyric, removed = [], 0.0
        todo = list(cuts)
        for t, text, para in full:
            while todo and t >= todo[0][1] - 0.15:
                a, b, _ = todo.pop(0)
                removed += b - a
            if todo and t >= todo[0][0] - 0.15:
                a, b, u = todo[0]
                if (key, u["file"]) not in TRIM:
                    continue                                        # the date line itself
                verse = re.sub(r"^.*?(गोरखपुर)\s*", "", text)        # trimmed clip: keep the verse, not the date
                lyric.append([round(a - removed, 2), verse, para])
                continue
            lyric.append([round(max(0.0, t - removed), 2), text, para])
        book[n]["full"] = lyric
        for a, b, u in cuts:
            trim = TRIM.get((key, u["file"]))
            if trim:                                                # the paragraph's own clip, under a new name too
                new = u["file"].replace(".mp3", "_v2.mp3")
                encode(decode(f"{folder}/{u['file']}")[at(trim):], f"{folder}/{new}")
                u["file"], u["seconds"], u["trimmed"] = new, round(u["seconds"] - trim, 2), True
                u["text"] = re.sub(r"^.*?(गोरखपुर)\s*", "", u["text"])
                u["lines"] = [[max(0.0, round(t - trim, 2)), re.sub(r"^.*?(गोरखपुर)\s*", "", x)] for t, x in u["lines"]]
            else:
                dropped.add(u["file"])
    if check:
        print(key, len(bad))
        continue
    backup = f"{folder}/before_dates"
    os.makedirs(backup, exist_ok=True)
    for path in (manifest, lines_of[folder]):
        if not os.path.exists(f"{backup}/{os.path.basename(path)}"):
            shutil.copy(path, f"{backup}/{os.path.basename(path)}")
    with open(manifest, "w", encoding="utf-8") as f:
        json.dump([u for u in units if u["file"] not in dropped], f, ensure_ascii=False, indent=1)
    out = "window.BOOK=" + json.dumps(book, ensure_ascii=False, separators=(",", ":")) + ";\n"
    for path in {lines_of[folder], f"{folder}/{key}_lines.js"}:
        if os.path.exists(path):
            open(path, "w", encoding="utf-8", newline="\n").write(out)
    print(key, len(bad), "cut")
print("date lines:", total)
