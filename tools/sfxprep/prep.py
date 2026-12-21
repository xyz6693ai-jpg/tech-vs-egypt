"""python tools/sfxprep/prep.py INPUT [--approved 01 02 ...]
Requires ffmpeg and numpy. First inspect cards and listen to the source videos.
Stop on any mismatch. Only pass numbers cleared for voice, music and noise.
"""
import argparse
import subprocess
from pathlib import Path
import numpy as np

here = Path(__file__).resolve().parent
out = here.parents[1] / 'audio/sfx'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--approved', nargs='+', default=[])
args = parser.parse_args()
rate = 44100
pcm = ['-ar', str(rate), '-ac', '1', '-f', 'f32le']
ff = ['ffmpeg', '-nostdin', '-loglevel', 'error', '-y']


def process(path, number, key, limit):
    raw = subprocess.check_output(ff + ['-i', str(path), '-vn', *pcm, '-'])
    x = np.frombuffer(raw, dtype='<f4')[rate // 2 if number >= 5 else 0:]
    # Keep the main transient when a quiet lead-in would consume the entire cap.
    if number in (2, 13, 26):
        onset = np.flatnonzero(abs(x) > 0.1 * abs(x).max())
        if onset.size:
            x = x[max(0, onset[0] - rate // 40):]
    active = np.flatnonzero(abs(x) >= 10 ** (-45 / 20))
    if not active.size:
        raise ValueError(f'{path}: no sound')
    x = x[active[0]:active[-1]+1].copy()
    cap = round(limit * rate)
    tail = 50 if len(x) > cap else 10
    x = x[:cap]
    for samples, ms in [(x, 10), (x[::-1], tail)]:
        n = min(len(x)//2, round(rate * ms / 1000))
        samples[:n] *= np.linspace(0, 1, n)
    # Short transients can be shorter than the LUFS measurement window.
    db = -25 if 11 <= number <= 27 or 37 <= number <= 40 else -20
    if number in (7, 8, 33, 36, 44):
        db = -17
    x *= min(0.88 / abs(x).max(), 10 ** (db / 20) / np.sqrt(np.mean(x*x)))
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run(ff + pcm + ['-i', '-', '-b:a', '96k', str(out / (key+'.mp3'))],
                   input=x.tobytes(), check=True)
    print(path.name, key, round(len(x)/rate, 4))


for row in (here / 'list.tsv').read_text().splitlines():
    num, key, limit, event = row.split('\t')
    files = [p for p in args.source.iterdir() if p.stem == num and p.suffix.lower() in ('', '.mp4')]
    if len(files) != 1:
        raise ValueError(f'{num}: expected one video')
    if not args.approved and int(num) >= 5:
        cards = args.source / 'cards'
        cards.mkdir(exist_ok=True)
        subprocess.run(ff + ['-ss', '0.25', '-i', str(files[0]), '-frames:v', '1',
                             '-s', '320x180', str(cards / (num+'.png'))], check=True)
    if num in args.approved:
        process(files[0], int(num), key, float(limit))
