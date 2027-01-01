"""A Kaggle (T4 x2) notebook that records every chapter summary still queued in queued_batch*.json.
    python -I -X utf8 tools/audio_books/build_summaries_kaggle.py kg
Output: tools/audio_books/summaries_kaggle_<NAME>.ipynb. A run leaves <NAME>_NN.zip in /kaggle/working, one per lot,
in the layout splice_summaries.py reads; the two GPUs work on different lots at the same time."""
import base64, glob, json, lzma, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_summaries_colab as C

NAME = sys.argv[1] if len(sys.argv) > 1 else "kg"
PER_LOT = 90

RUN = '''import json, os, subprocess, time
from concurrent.futures import ThreadPoolExecutor
start = time.time()
count = len(json.load(open("/tmp/lots.json", encoding="utf-8")))
def run(gpu):                                     # each GPU takes every second lot
    codes = []
    for n in range(gpu, count, 2):
        codes.append(subprocess.call(["/tmp/maya/bin/python", "-u", "/tmp/lot.py", str(n)],
                                     env=dict(os.environ, CUDA_VISIBLE_DEVICES=str(gpu))))
        print(f"lot {n} ended with {codes[-1]} after {(time.time() - start) / 60:.1f} minutes", flush=True)
    return codes
with ThreadPoolExecutor(2) as ex:
    codes = sum(ex.map(run, (0, 1)), [])
assert not any(codes), "a lot failed"
print("ALL LOTS DONE")
'''


def main():
    queued = {tuple(x) for f in glob.glob(os.path.join(HERE, "queued_batch*.json")) for x in json.load(open(f, encoding="utf-8"))}
    todo = [c for c in C.pending() if (c["key"], c["n"]) in queued]
    if len(sys.argv) > 2 and sys.argv[2].endswith('.json'):     # only these [key, chapter, ...] rows, to redo some
        only = {(x[0], x[1]) for x in json.load(open(sys.argv[2], encoding='utf-8'))}
        todo = [c for c in todo if (c['key'], c['n']) in only]
    elif len(sys.argv) > 2:                  # a smaller run, for what is left of a weekly quota
        todo = todo[:int(sys.argv[2])]
    lots = [todo[i:i + PER_LOT] for i in range(0, len(todo), PER_LOT)]
    base = json.load(open(os.path.join(C.B.ROOT, "anany_kaggle.ipynb"), encoding="utf-8"))
    setup = "".join(base["cells"][3]["source"])
    packed = base64.b64encode(lzma.compress(json.dumps(lots, ensure_ascii=False).encode(), preset=9)).decode()
    write = f'import base64, lzma\nopen("/tmp/lots.json", "wb").write(lzma.decompress(base64.b64decode("{packed}")))\n'
    script = C.SCRIPT.replace("{NAME}", NAME).replace("/content/out", "/tmp/out").replace("/content/", "/kaggle/working/")
    for code in (script, RUN, write):
        compile(code, "cell", "exec")
    cells = [("markdown", "# Audio books: rewritten chapter summaries\n\nGPU T4 x2, Internet on."), ("code", setup), ("code", write),
             ("code", "%%writefile /tmp/lot.py\n" + script), ("code", RUN)]
    nb = {"nbformat": 4, "nbformat_minor": 5, "cells": [], "metadata": base["metadata"]}
    for i, (kind, s) in enumerate(cells):
        c = {"cell_type": kind, "id": f"cell{i}", "metadata": {}, "source": s.strip("\n").splitlines(True)}
        if kind == "code":
            c.update(execution_count=None, outputs=[])
        nb["cells"].append(c)
    name = os.path.join(HERE, f"summaries_kaggle_{NAME}.ipynb")
    json.dump(nb, open(name, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    chars = sum(len(s) for c in todo for s in c["lines"])
    print(len(queued), "queued,", len(todo), "in the notebook,", len(lots), "lots, about", round(chars / 12.4 / 3600, 1),
          "hours of audio,", os.path.getsize(name), "bytes")


if __name__ == "__main__":
    main()
