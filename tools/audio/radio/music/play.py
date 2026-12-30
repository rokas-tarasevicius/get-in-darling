"""Plays the pieces, and presses them.

  python play.py see-your-house,white-van /tmp/band            a WAV of each, and what a pair of ears would notice (BAND_KIT says where kit.py put the instruments)
  python play.py --press /tmp/band public/audio/radio          every WAV there is becomes a record: Opus in WebM, and a row in manifest.json
"""
import importlib, json, pathlib, subprocess, sys, time, wave
HERE = pathlib.Path(__file__).parent; sys.path.insert(0, str(HERE / 'pieces'))
from band import *
KBPS = 48  # with nothing above 12 kHz, which is about where the cab's radio stops: better spent below it


def write(path, x):
    with wave.open(str(path), 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x + dice.triangular(-1, 0, 1, x.shape) / 32768, -1, 1) * 32767).astype('<i2').tobytes())
def read(path):
    with wave.open(str(path)) as w: return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768


def sung(m, *stems):
    """Where somebody is singing, so that nobody talks over it: [[from, to]]."""
    if not stems: return []
    x = sum(np.abs(m.stems[k]).max(1) for k in stems if k in m.stems); on = nd.maximum_filter1d(x, int(.25 * SR))[::480] > .02 * x.max(); e = np.flatnonzero(np.diff(np.concatenate([[0], on, [0]]))).reshape(-1, 2) / 100; out = []
    for a, b in e:
        if out and a - out[-1][1] < 1.6: out[-1][1] = float(b)
        elif b - a > .3: out.append([float(a), float(b)])
    return [[round(a, 2), round(b, 2)] for a, b in out]


def play(name, out):
    books = [importlib.import_module(f.stem) for f in sorted((HERE / 'pieces').glob('*.py'))]; f = name.replace('-', '_'); t = time.time(); m, about = next(getattr(b, f) for b in books if hasattr(b, f))(); x = master(m.sum(), how=about.pop('lean', .6)); row = {}
    if 'beats' in about:  # for mixing: it starts on the one, and ends as the next one does
        end = float(m.T(about['beats'])); bar = 240 / about['bpm']; x = x[: int((end + .02) * SR)]; row = dict(bpm=about['bpm'], beat=0., intro=round(8 * bar, 2), outro=round(end - 8 * bar, 3))
        x[-int(.012 * SR):] *= np.linspace(1, 0, int(.012 * SR))[:, None]
    else: x = tidy(x); row = {k: round(float(m.T(v)), 2) for k, v in about.items() if k in ('intro', 'outro', 'speak')}
    s = sung(m, *about.get('sung', ())); write(out / f'{name}.wav', x); (out / f'{name}.json').write_text(json.dumps(row | dict(seconds=round(len(x) / SR, 3)) | (dict(sung=s) if s else {})))
    report(x, name); print(f'   {time.time() - t:.0f} s to play. Stems:', ' '.join(f'{k} {loudness(v):.0f}' for k, v in m.stems.items()), flush=True)


def press(wavs, to):
    """Every WAV there is becomes a file, and a row in the list the game reads. Rows without a new WAV stay as they are."""
    lst = to / 'manifest.json'; old = json.loads(lst.read_text()) if lst.exists() else {}; new = {}
    for part_, facts in (('tracks', ('id', 'station', 'title', 'by')), ('stings', ('id', 'station'))):
        rows, asked = {r['id']: r for r in old.get(part_, [])}, json.loads((HERE / f'{part_}.json').read_text())
        for t in asked:
            f = wavs / f"{t['id']}.wav"
            if not f.exists() or not f.with_suffix('.json').exists(): continue
            dest = to / f"{t['id']}.webm"; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-c:a', 'libopus', '-b:a', f"{t.get('kbps', KBPS)}k", '-vbr', 'on', '-application', 'audio', '-cutoff', '12000', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'webm', str(dest)], check=True)
            rows[t['id']] = {k: t[k] for k in facts} | dict(file=dest.name) | json.loads(f.with_suffix('.json').read_text())
        new[part_] = [rows[t['id']] for t in asked if t['id'] in rows]
    lst.write_text('{\n' + ',\n'.join(f'  "{k}": [\n    ' + ',\n    '.join(json.dumps(r, ensure_ascii=False) for r in v) + '\n  ]' for k, v in new.items()) + '\n}\n'); every = new['tracks'] + new['stings']
    print(f"{len(new['tracks'])} records and {len(new['stings'])} stings, {sum(r['seconds'] for r in every) / 60:.1f} minutes, {sum((to / r['file']).stat().st_size for r in every) / 1e6:.1f} MB")


if __name__ == '__main__':
    if sys.argv[1] == '--press': press(pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3]))
    else:
        out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp/band'); out.mkdir(exist_ok=True, parents=True)
        for name in sys.argv[1].split(','): play(name, out)
