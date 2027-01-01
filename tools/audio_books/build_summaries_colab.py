"""A Colab (one T4) notebook that re-records only the chapter summaries that have been rewritten.
    python -I -X utf8 tools/audio_books/build_summaries_colab.py
Picks every chapter whose text in summaries.json is long (750+ characters) while the recorded summary in
audio-player/<key>_lines.js is still the short one. Output: tools/audio_books/summaries_colab.ipynb. The notebook
makes <NAME>_<n>.zip (<key>/chNN_summary.mp3 and <NAME>_<n>.json with the lyric lines) and downloads each as it finishes."""
import base64, glob, json, lzma, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_batch as B
import splice_summaries

PER_LOT = 100
DONE_SECONDS = 50                                        # a summary longer than this is not redone
NAME = sys.argv[1] if len(sys.argv) > 1 else "fix"      # zip names: <NAME>_00.zip ..., new for each run so that downloads do not collide
WRITER = re.compile("लेखक(?![\u093e-\u094c\u0902\u0901])")   # the saint is named instead of लेखक

SCRIPT = r'''import json, os, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from maya3 import Maya3TTS
N = int(sys.argv[1])
LOT = json.load(open("/tmp/lots.json", encoding="utf-8"))[N]
RATE, SEATS = 24000, 16
tts = Maya3TTS.from_pretrained("maya-research/maya2-native", max_seats=SEATS)

def narrate(text):
    tries = []
    for seed in (7, 8, 9):                  # a clip far too short or long for its text is retried
        a = tts.generate(text, lang="hi", voice="Siddhant", normalize=True, seed=seed)
        pace = len(text) / (len(a) / RATE)
        tries.append((abs(pace - 13.5), seed, pace, a))
        if 8 <= pace <= 22 or len(text) < 30:
            return a, None
    _, _, pace, a = min(tries, key=lambda t: t[:2])
    return a, round(pace, 1)

order = sorted({s for c in LOT for s in c["lines"]}, key=lambda s: -len(s))
with ThreadPoolExecutor(max_workers=SEATS) as ex:
    done = dict(zip(order, ex.map(narrate, order)))
tts.close()

gap = lambda s: np.zeros(int(RATE * s), dtype=np.float32)
result, odd, files = {}, [], []
for c in LOT:
    clips, lines, t = [], [], 0
    for i, text in enumerate(c["lines"]):
        audio, pace = done[text]
        if pace is not None:
            odd.append([c["key"], c["n"], pace, text[:60]])
        lines.append([round(t / RATE, 2), text, int(i < 3)])
        pause = gap(0.6 if i < 2 else 0.3)
        clips += [audio, pause]
        t += len(audio) + len(pause)
    name = f"{c['key']}/ch{c['n']:02d}_summary.mp3"
    os.makedirs(f"/content/out/{c['key']}", exist_ok=True)
    sf.write(f"/tmp/clip{N:02d}.wav", np.concatenate(clips), RATE)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"/tmp/clip{N:02d}.wav", "-b:a", "64k", f"/content/out/{name}"], check=True)
    result.setdefault(c["key"], {})[str(c["n"])] = lines
    files.append(name)
with zipfile.ZipFile(f"/content/{NAME}_{N:02d}.zip", "w") as z:
    for name in files:
        z.write(f"/content/out/{name}", name)
    z.writestr(f"{NAME}_{N:02d}.json", json.dumps({"lines": result, "check": odd}, ensure_ascii=False))
print(f"lot {N}: {len(files)} summaries, {len(odd)} clips to check {odd[:5]}", flush=True)
'''

RUN = '''import json, os, subprocess, time
from google.colab import files
start = time.time()
for n in range(len(json.load(open("/tmp/lots.json", encoding="utf-8")))):
    if not os.path.exists(f"/content/{NAME}_{n:02d}.zip"):
        subprocess.check_call(["/tmp/maya/bin/python", "-u", "/tmp/lot.py", str(n)])
        print(f"lot {n} ready after {(time.time() - start) / 60:.1f} minutes", flush=True)
        files.download(f"/content/{NAME}_{n:02d}.zip")
print("ALL LOTS DONE")
'''


def units():
    """audio folder and label (लेख or पत्र) of each book, from the catalogue builder"""
    src = open(os.path.join(B.ROOT, "tools", "build_audiobook.js"), encoding="utf-8").read()
    out = {}
    for block in re.split(r"\bslug:", src)[1:]:
        m = re.search(r"audioDir:\s*'assets/audio/(\w+)'", block)
        if m:
            u = re.search(r"unit:\s*'([^']+)'", block)
            out[m[1]] = u[1] if u else "लेख"
    return out


def recorded_seconds(key, n, dirs):
    """length of the chapter's current summary recording (64 kbit/s), 0 if there is none"""
    for end in ("_v2.mp3", ".mp3"):
        path = os.path.join(B.ROOT, dirs.get(key, ""), f"ch{n:02d}_summary{end}")
        if key in dirs and os.path.exists(path):
            return os.path.getsize(path) / 8000
    return 0


def pending():
    summaries = json.load(open(os.path.join(HERE, "summaries.json"), encoding="utf-8"))
    unit, todo, dirs = units(), [], splice_summaries.audio_dirs()
    for key, texts in summaries.items():
        path = os.path.join(B.ROOT, "audio-player", key + "_lines.js")
        if not os.path.exists(path):
            continue
        chapters = json.loads(open(path, encoding="utf-8").read().split("=", 1)[1].strip().rstrip(";"))
        if len(chapters) != len(texts):
            continue
        for n, (ch, text) in enumerate(zip(chapters, texts)):
            if ch["title"].strip() == "गजलगीता":        # no summary for it on the site
                continue
            said = " ".join(x[1] for x in ch["summary"])
            if len(text) >= 750 and (recorded_seconds(key, n, dirs) <= DONE_SECONDS or (WRITER.search(said) and not WRITER.search(text))):
                lines = [unit.get(key, "लेख") + " सार।", B.clean(ch["title"]).rstrip("।") + "।"]
                lines += [x for x in re.split(r"(?<=[।?!])\s+", B.clean(text)) if x]
                todo.append({"key": key, "n": n, "lines": lines})
    return todo


def main():
    queued = {tuple(x) for f in glob.glob(os.path.join(HERE, "queued_*.json"))      # sent to another run, not yet added to the books
              if not f.endswith(f"queued_{NAME}.json") for x in json.load(open(f, encoding="utf-8"))}
    todo = [c for c in pending() if (c["key"], c["n"]) not in queued]
    json.dump([[c["key"], c["n"]] for c in todo], open(os.path.join(HERE, f"queued_{NAME}.json"), "w", encoding="utf-8"))
    lots = [todo[i:i + PER_LOT] for i in range(0, len(todo), PER_LOT)]
    base = json.load(open(os.path.join(B.ROOT, "anany_kaggle.ipynb"), encoding="utf-8"))
    setup = "".join(base["cells"][3]["source"])
    packed = base64.b64encode(lzma.compress(json.dumps(lots, ensure_ascii=False).encode(), preset=9)).decode()
    write = f'import base64, lzma\nopen("/tmp/lots.json", "wb").write(lzma.decompress(base64.b64decode("{packed}")))\n'
    script, run = (x.replace("{NAME}", NAME) for x in (SCRIPT, RUN))
    for code in (script, run, write):
        compile(code, "cell", "exec")
    cells = [("markdown", "# Audio books: rewritten chapter summaries\n\nRuntime: T4 GPU."), ("code", setup), ("code", write),
             ("code", "%%writefile /tmp/lot.py\n" + script), ("code", run)]
    nb = {"nbformat": 4, "nbformat_minor": 5, "cells": [],
          "metadata": {"accelerator": "GPU", "colab": {"gpuType": "T4"}, "kernelspec": {"name": "python3", "display_name": "Python 3"}}}
    for i, (kind, s) in enumerate(cells):
        c = {"cell_type": kind, "id": f"cell{i}", "metadata": {}, "source": s.strip("\n").splitlines(True)}
        if kind == "code":
            c.update(execution_count=None, outputs=[])
        nb["cells"].append(c)
    name = os.path.join(HERE, f"summaries_colab_{NAME}.ipynb")
    json.dump(nb, open(name, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    chars = sum(len(s) for c in todo for s in c["lines"])
    print(len(todo), "summaries in", len(lots), "lots,", len({c["key"] for c in todo}), "books,", chars, "chars, about",
          round(chars / 12.4 / 3600, 1), "hours of audio,", os.path.getsize(name), "bytes")


if __name__ == "__main__":
    main()
