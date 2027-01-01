"""Put downloaded summary recordings (lot_<n>.zip from summaries_colab.ipynb) into the books on this computer.
    python -I -X utf8 tools/audio_books/splice_summaries.py C:/Users/<you>/Downloads
Writes <audioDir>/chNN_summary_v2.mp3 (a new name, as the live copy of the old one is cached for a year) and replaces that chapter's summary lines in the book's lines file."""
import glob, json, os, re, sys, zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))


def audio_dirs():
    """lines file key -> audio folder, from the catalogue builder"""
    src = open(os.path.join(ROOT, "tools", "build_audiobook.js"), encoding="utf-8").read()
    out = {}
    for block in re.split(r"\bslug:", src)[1:]:
        lines = re.search(r"lines:\s*'audio-player/(\w+)_lines\.js'", block)
        folder = re.search(r"audioDir:\s*'(assets/audio/\w+)'", block)
        if lines and folder:
            out[lines[1]] = folder[1]
    return out


def main(downloads, name="lot"):
    dirs, books, count, seconds, odd, check = audio_dirs(), {}, 0, [], [], []
    for path in sorted(glob.glob(os.path.join(downloads, name + "_[0-9][0-9].zip"))):
        with zipfile.ZipFile(path) as z:
            lot = json.loads(z.read(os.path.basename(path)[:-4] + ".json"))
            check += lot["check"]
            for key, chapters in lot["lines"].items():
                assert re.fullmatch(r"\w+", key) and key in dirs, key
                file = os.path.join(ROOT, "audio-player", key + "_lines.js")
                if key not in books:
                    books[key] = json.loads(open(file, encoding="utf-8").read().split("=", 1)[1].strip().rstrip(";"))
                for n, lines in chapters.items():
                    data = z.read(f"{key}/ch{int(n):02d}_summary.mp3")
                    long = len(data) / 8000                     # 64 kbit/s
                    if not 45 <= long <= 180:
                        odd.append((key, int(n), round(long)))
                    seconds.append(long)
                    os.makedirs(os.path.join(ROOT, dirs[key]), exist_ok=True)
                    with open(os.path.join(ROOT, dirs[key], f"ch{int(n):02d}_summary_v2.mp3"), "wb") as f:
                        f.write(data)
                    books[key][int(n)]["summary"] = lines
                    count += 1
    for key, chapters in books.items():
        with open(os.path.join(ROOT, "audio-player", key + "_lines.js"), "w", encoding="utf-8", newline="\n") as f:
            f.write("window.BOOK=" + json.dumps(chapters, ensure_ascii=False, separators=(",", ":")) + ";\n")
    if seconds:
        print(count, "summaries in", len(books), "books,", round(sum(seconds) / 3600, 1), "hours; shortest", round(min(seconds)),
              "s, longest", round(max(seconds)), "s")
    print("outside 45-180 s:", odd[:20])
    print("odd pace:", len(check), check[:10])


if __name__ == "__main__":
    main(*sys.argv[1:3])
