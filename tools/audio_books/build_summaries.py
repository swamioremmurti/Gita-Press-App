"""A notebook that records only chapter summaries, for books whose chapters are already recorded.
    python tools/audio_books/build_summaries.py 4 5      (the lot numbers whose books need summaries)
Output: tools/audio_books/summaries_<lots>.ipynb. Its summaries.zip holds <key>/chNN_summary.mp3 and <key>/summaries.json
(chapter number -> lyric lines), to be merged into the book's recordings and lines file."""
import base64, json, os, sys, zlib
import build_batch as B

SCRIPT = r'''import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from maya3 import Maya3TTS
BOOKS = [b for b in json.load(open("/tmp/books.json", encoding="utf-8")) if b["gpu"] == int(sys.argv[1])]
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

order = sorted({s for b in BOOKS for lines in b["summaries"].values() for s in lines}, key=lambda s: -len(s))
with ThreadPoolExecutor(max_workers=SEATS) as ex:
    done = dict(zip(order, ex.map(narrate, order)))
tts.close()

gap = lambda s: np.zeros(int(RATE * s), dtype=np.float32)
for book in BOOKS:
    out = f"/kaggle/working/out/{book['key']}"
    os.makedirs(out, exist_ok=True)
    result, odd = {}, []
    for n, texts in book["summaries"].items():
        clips, lines, t = [], [], 0
        for i, text in enumerate(texts):
            audio, pace = done[text]
            if pace is not None:
                odd.append([int(n), pace, text[:60]])
            lines.append([round(t / RATE, 2), text, int(i < 3)])
            pause = gap(0.6 if i < 2 else 0.3)
            clips += [audio, pause]
            t += len(audio) + len(pause)
        wav = f"/tmp/clip{sys.argv[1]}.wav"
        sf.write(wav, np.concatenate(clips), RATE)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-b:a", "64k", f"{out}/ch{int(n):02d}_summary.mp3"], check=True)
        result[n] = lines
    json.dump(result, open(f"{out}/summaries.json", "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(odd, open(f"{out}/check.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{book['key']}: finished, {len(result)} summaries, {len(odd)} clips to check {odd[:5]}", flush=True)
'''

RUN = '''import os, subprocess, zipfile
from concurrent.futures import ThreadPoolExecutor
def run(gpu):
    return subprocess.call(["/tmp/maya/bin/python", "-u", "/tmp/book.py", str(gpu)], env=dict(os.environ, CUDA_VISIBLE_DEVICES=str(gpu)))
with ThreadPoolExecutor(2) as ex:
    codes = list(ex.map(run, (0, 1)))
assert not any(codes), codes
with zipfile.ZipFile("/kaggle/working/summaries.zip", "w") as z:
    for d, _, files in os.walk("/kaggle/working/out"):
        for f in files:
            z.write(os.path.join(d, f), os.path.relpath(os.path.join(d, f), "/kaggle/working/out"))
'''

def main(lots):
    base = json.load(open(os.path.join(B.ROOT, "anany_kaggle.ipynb"), encoding="utf-8"))
    setup_m = "".join(base["cells"][3]["source"])
    summaries = json.load(open(os.path.join(B.HERE, "summaries.json"), encoding="utf-8"))
    books, load = [], [0, 0]
    for n in lots:
        for b in B.BATCHES[n - B.FIRST_BATCH]:
            chapters = B.jobs_for(b, [], summaries)
            have = {str(i): c["summary"] for i, c in enumerate(chapters) if c["summary"]}
            if have:
                gpu = load.index(min(load))
                load[gpu] += sum(len(s) for lines in have.values() for s in lines)
                books.append({"key": b["key"], "gpu": gpu, "summaries": have})
    packed = base64.b64encode(zlib.compress(json.dumps(books, ensure_ascii=False).encode(), 9)).decode()
    write = f'import base64, zlib\nopen("/tmp/books.json", "wb").write(zlib.decompress(base64.b64decode("{packed}")))\n'
    for code in (SCRIPT, RUN, write):
        compile(code, "cell", "exec")
    title = "# Audio books: chapter summaries only\n\nGPU T4 x2, Internet on."
    cells = [("markdown", title), ("code", setup_m), ("code", write), ("code", "%%writefile /tmp/book.py\n" + SCRIPT), ("code", RUN)]
    nb = {"nbformat": 4, "nbformat_minor": 5, "metadata": base["metadata"], "cells": []}
    for i, (kind, s) in enumerate(cells):
        c = {"cell_type": kind, "id": f"cell{i}", "metadata": {}, "source": s.strip("\n").splitlines(True)}
        if kind == "code":
            c.update(execution_count=None, outputs=[])
        nb["cells"].append(c)
    name = os.path.join(B.HERE, "summaries_" + "_".join(map(str, lots)) + ".ipynb")
    json.dump(nb, open(name, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(books), "books,", sum(len(b["summaries"]) for b in books), "summaries,", load, "chars per GPU,", os.path.getsize(name), "bytes")

if __name__ == "__main__":
    main([int(x) for x in sys.argv[1:]])
