"""Makes the sounds.

    python3 tools/audio/build.py               everything
    python3 tools/audio/build.py rain thunder  only names that start like this
    python3 tools/audio/build.py --encode      only encode again, from the uncompressed copies

Writes public/audio/sfx/*.webm and src/audio/sfx.json. Uncompressed copies for looking at go to data/work/audio.
Files are Opus in WebM, like the voices. `decodeAudioData` reads it in Chrome, Firefox and every Safari since 15.4, and it starts on
time to the sample. Not AAC: Safari 27.0 and 27.1 refuse some good .m4a files (WebKit 183474728, put right in 27.2).
"""
import importlib
import json
import os
import pathlib
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE))
import numpy as np  # noqa: E402

import dsp  # noqa: E402
import kit  # noqa: E402

OUT, WORK, MANIFEST = ROOT / 'public/audio/sfx', ROOT / 'data/work/audio', ROOT / 'src/audio/sfx.json'
MODULES = [m for m in ('weather', 'cab', 'tyres', 'engines', 'signals', 'bells', 'club', 'foley', 'street', 'story', 'props', 'recorded', 'winter') if (HERE / f'{m}.py').exists()]
PAD = 0.1  # seconds of the loop repeated at each end, so the join is right whatever delay a decoder adds
PEAK = -1.5  # dBFS

for m in MODULES:
    importlib.import_module(m)


def encode(wav, out, kbps):
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-i', str(wav), '-ar', '48000', '-c:a', 'libopus', '-b:a', f'{kbps}k', '-vbr', 'on', '-application', 'audio',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'webm', str(out)], check=True)


def one(name, again=True):
    t0 = time.time()
    s = kit.SOUNDS[name]
    base = name.replace('/', '-')
    wav, f = WORK / f'{base}.wav', f'{base}.webm'
    kbps = round((0.86 if s['kind'] == 'loop' else 0.75) * s.get('br', 64))  # Opus thins out steady noise when it is short of bits, and loops are heard for hours
    WORK.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    if not again:
        encode(wav, OUT / f, kbps)
        return name, None, (OUT / f).stat().st_size, time.time() - t0, s['kind']
    x = s['fn']()
    start = end = None
    if s['kind'] == 'hold':
        x, start, end = x
    x = np.asarray(x, float)
    if s.get('mono') and x.ndim == 2:
        x = x.mean(1)
    assert np.all(np.isfinite(x)), f'{name}: not a number'
    x = x * (dsp.db(PEAK) / np.max(np.abs(x)))
    loud = dsp.lufs(x, loop=True) if s['kind'] == 'loop' else dsp.lufs(x[dsp.secs(start):dsp.secs(end)], loop=True) if s['kind'] == 'hold' else dsp.momentary(x)
    dur = len(x) / dsp.SR
    y = x
    if s['kind'] == 'loop':
        p = dsp.secs(PAD)
        y = np.concatenate([x[-p:], x, x[:p]])
        start, end = PAD, PAD + dur
    dsp.write(wav, y)
    encode(wav, OUT / f, kbps)
    row = {'f': f, 'd': round(dur, 3), 'c': y.ndim, 'v': round(loud, 1), 'g': s.get('group', name.split('/')[0])}
    if start is not None:
        row['l'] = [round(start, 5), round(end, 5)]
    if s.get('rate'):
        row['r'] = s['rate']
    return name, row, (OUT / f).stat().st_size, time.time() - t0, s['kind']


def fresh(name):
    return one(name, False)


if __name__ == '__main__':
    os.nice(10)
    args = [a for a in sys.argv[1:] if a != '--encode']
    want = [n for n in kit.SOUNDS if not args or any(n.startswith(a) for a in args)]
    old = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    with ProcessPoolExecutor(int(os.environ.get('JOBS', 3))) as ex:
        for name, row, size, took, kind in ex.map(fresh if '--encode' in sys.argv else one, want):
            old[name] = row or {**old[name], 'f': name.replace('/', '-') + '.webm'}
            print(f"{name:26} {kind:5} {old[name]['d']:7.2f}s {size / 1024:7.1f} KB  {old[name]['v']:6.1f} LUFS  ({took:.1f}s)", flush=True)
    # A missing local source skips its registration. Never prune somebody else's finished
    # WebMs during a partial rebuild or on a machine without the original recordings.
    old = {k: old[k] for k in sorted(old) if (OUT / old[k]['f']).exists()}
    MANIFEST.write_text('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in old.items()) + '\n}\n')
    print(f"{len(old)} sounds, {sum((OUT / r['f']).stat().st_size for r in old.values()) / 1e6:.2f} MB, {sum(r['d'] for r in old.values()):.0f} s")
