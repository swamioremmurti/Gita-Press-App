"""Score each summary recording: the share of its lyric lines that start where the audio has a pause ending."""
import zipfile, json, subprocess, re, sys, hashlib, collections
# run after splice_summaries.py:  python -I -X utf8 tools/audio_books/check_align.py <batch name> ...   (a good recording scores 1.0)
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, 'tools/audio_books'); import splice_summaries as P
D = P.audio_dirs()
def items(name):
    for i in range(10):
        try: z = zipfile.ZipFile(f'C:/Users/megha/Downloads/{name}_{i:02d}.zip')
        except FileNotFoundError: continue
        x = json.loads(z.read(f'{name}_{i:02d}.json'))
        for k, ch in x['lines'].items():
            for n, lines in ch.items():
                yield (name, i, k, int(n), lines, hashlib.md5(z.read(f'{k}/ch{int(n):02d}_summary.mp3')).hexdigest())
def score(it):
    name, i, k, n, lines, h = it
    path = f'{D[k]}/ch{n:02d}_summary_v2.mp3'
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'silencedetect=noise=-45dB:d=0.22', '-f', 'null', '-'], capture_output=True, text=True, errors='replace').stderr
    ends = [float(v) for v in re.findall(r'silence_end: ([\d.]+)', e)]
    starts = [l[0] for l in lines[1:]]
    return sum(any(abs(s - v) < 0.2 for v in ends) for s in starts) / len(starts)
for name in sys.argv[1:]:
    its = list(items(name))
    with ThreadPoolExecutor(8) as ex: sc = list(ex.map(score, its))
    dup = [c for c in collections.Counter(x[5] for x in its).values() if c > 1]
    bad = [(x[2], x[3], x[1], round(s, 2)) for x, s in zip(its, sc) if s < 0.9]
    hist = collections.Counter(min(int(s * 10), 10) for s in sc)
    print(name, len(its), 'identical groups', len(dup), 'misaligned', len(bad), sorted(hist.items()))
    json.dump(bad, open(f'{P.ROOT}/tools/audio_books/misaligned_{name}.json', 'w'))
    print(bad[:10])
