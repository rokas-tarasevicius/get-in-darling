"""Reads a whole shift that `shift.mjs` has recorded and lists what a player would notice: silences, clicks, clipping, words under the noise,
the radio talking over somebody, loops that can be heard to go round, and bangs out of nowhere.

    python3 tools/audio/listen.py data/work/mix/jan-night [more ...]

Every finding comes with its second and with what was started around then, so it can be looked up in the list of events.
"""
import collections
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import numpy as np  # noqa: E402
from scipy import signal  # noqa: E402

import dsp  # noqa: E402
from measure import clicks  # noqa: E402

PHASES = ['title', 'driving', 'hut', 'cruise-end', 'run-end', 'year-end']
# Things that are sharp by nature: the click meter hears them and is right to.
SHARP = ('wiper/', 'cab/t', 'cab/s', 'cab/b', 'bump/', 'meter/', 'crash/', 'door/', 'rain/drip', 'card/', 'cab/handbrake', 'ui/', 'splash', 'pedal/', 'firework/', 'street/poles', 'street/cutlery', 'street/heels', 'story/')


def runs(mask, t, least):
    """(start, length) of every stretch of at least `least` seconds."""
    out, at = [], None
    for i, m in enumerate(list(mask) + [False]):
        if m and at is None:
            at = i
        if not m and at is not None:
            a, b = t[at], t[min(i, len(t) - 1)]
            if b - a >= least:
                out.append((float(a), float(b - a)))
            at = None
    return out


def mmss(s):
    return f'{int(s // 60)}:{s % 60:04.1f}'


def around(events, t, before=0.25, after=0.12, kinds=('shot', 'cue', 'line', 'menu', 'radio', 'phase', 'jump'), most=34):
    return ', '.join(dict.fromkeys(f'{e[2][:most]}' for e in events if e[1] in kinds and t - before <= e[0] <= t + after)) or '-'


def on_at(events, t):
    """The loops that are going at a moment, the loudest when they started first."""
    on = {}
    for e in events:
        if e[0] > t:
            break
        if e[1] == 'loop':
            on.setdefault(e[2], []).append(e[3])
        elif e[1] == 'loop off' and on.get(e[2]):
            on[e[2]].pop()
    return [k for k, v in sorted(on.items(), key=lambda q: -max(q[1], default=-99)) if v]


def loops(x, sr, seconds=40.0):
    """Windows in which the sound repeats itself after the same time again and again: (second, period, how alike 0 to 1)."""
    hop, m = 960, x.mean(1)
    f, _, p = signal.stft(m, sr, nperseg=2048, noverlap=2048 - hop, boundary=None, padded=False)
    edges = np.geomspace(150, 12000, 25)
    e = np.stack([np.log10(np.abs(p[(f >= a) & (f < b)]) ** 2 + 1e-12).mean(0) for a, b in zip(edges[:-1], edges[1:])])
    rate, n, found = sr / hop, int(seconds * sr / hop), []
    for k in range(0, e.shape[1] - n, n // 2):
        w = signal.detrend(e[:, k:k + n], axis=1)
        w -= w.mean(0)  # what every band does together is loudness, not a pattern
        s = np.fft.rfft(w, 2 * n, axis=1)
        a = np.fft.irfft(np.abs(s) ** 2, axis=1)[:, :n].sum(0)
        a = a / a[0] * n / (n - np.arange(n))
        lo, hi = int(1.6 * rate), int(0.6 * n)
        top, how = signal.find_peaks(a[lo:hi], prominence=0.13, height=0.15)
        if len(top):
            i = int(np.argmax(how['prominences']))
            found.append((k / rate, (lo + top[i]) / rate, float(how['prominences'][i])))
    return found


def main(path):
    import scipy.io.wavfile as w
    sr, raw = w.read(f'{path}.wav')
    x, j = raw.astype(np.float32) / 32768, json.loads(pathlib.Path(f'{path}.json').read_text())
    c, ev = np.array(j['track'], float), j['events']
    col = {n: c[:, i] for i, n in enumerate(j['notes']['columns'])}
    t, talking, paused = col['t'], col['talking'] > 0, col['paused'] > 0
    print(f"\n=== {path}  {mmss(len(x) / sr)}  {json.dumps(j['want'])}")
    m = dsp.blocks(x, 0.4, 0.1)
    print(f'  loudness {dsp.gated(m):.1f} LUFS, loudest 400 ms {m.max():.1f} at {mmss(m.argmax() * 0.1)}, highest sample {dsp.todb(np.abs(x).max()):.2f} dBFS')
    s = dsp.blocks(x, 3.0, 1.0)
    for i, name in enumerate(PHASES):
        on = np.interp(np.arange(len(s)) + 1.5, t, (col['phase'] == i) * 1.0) > 0.9
        if on.any():
            print(f'  {name}: {int(on.sum())} s, three-second loudness from {np.percentile(s[on], 5):.1f} to {np.percentile(s[on], 95):.1f}, middle {np.median(s[on]):.1f}')
    top = np.abs(x).max(1).reshape(-1, sr // 100).max(1) if len(x) % (sr // 100) == 0 else np.abs(x[:len(x) // (sr // 100) * (sr // 100)]).max(1).reshape(-1, sr // 100).max(1)
    hot = runs(top > 0.80, np.arange(len(top)) / 100, 0.03)
    print(f'  pressed against the limiter {len(hot)} times, {sum(b for _, b in hot):.1f} s:', '; '.join(f'{mmss(a)} for {b:.2f} s ({around(ev, a)})' for a, b in sorted(hot, key=lambda q: -q[1])[:8]))
    q = runs((col['all'] < -52) & ~paused, t, 1.0)
    print(f'  silences of a second or more: {len(q)}', '; '.join(f'{mmss(a)} for {b:.1f} s ({around(ev, a, 1.5, 0.2)})' for a, b in q[:12]))
    for a, b in runs(paused, t, 0.1):
        k = (t > a + 0.6) & (t < a + b)
        print(f'  menu at {mmss(a)}: {col["all"][k].max():.0f} dB at most while it is open, {np.median(col["all"][(t > a + b + 1) & (t < a + b + 4)]):.0f} dB after')

    # --- words against everything else
    lines = [e for e in ev if e[1] == 'line']
    print(f"  {len(lines)} lines, {sum('NOT RECORDED' in e[2] for e in lines)} not recorded")
    if talking.any():
        loud = talking & (col['voices'] > -40)
        d = col['voices'][loud] - col['world'][loud]
        r = col['voices'][loud] - col['radio'][loud]
        print(f'  words over the world: middle {np.median(d):+.1f} dB, worst twentieth {np.percentile(d, 5):+.1f} dB; over the radio alone: middle {np.median(r):+.1f}, worst twentieth {np.percentile(r, 5):+.1f}')
        bad = []
        for e, nx in zip(lines, lines[1:] + [[t[-1]]]):
            k = (t >= e[0]) & (t < nx[0]) & loud
            if k.sum() > 15:
                bad.append((float(np.median(col['voices'][k] - col['world'][k])), e))
        for v, e in sorted(bad, key=lambda q: q[0])[:6]:
            if v < 6:
                print(f'    {mmss(e[0])} only {v:+.1f} dB: {e[2][:70]}   ({around(ev, e[0], 0, 4, ("shot", "cue", "radio"))[:140]})')

    # --- the radio
    air = col['radio'] > -45
    both = runs(talking & (col['dj'] > 0) & (col['radio'] > -42), t, 0.4)
    print(f'  radio heard {int(air.mean() * 100)}% of the time; somebody on it while a passenger spoke: {len(both)} times, {sum(b for _, b in both):.0f} s', '; '.join(f'{mmss(a)} {b:.1f} s' for a, b in both[:8]))
    for name, k in (('alone', ~talking & (col['line'] == 0)), ('under words', talking)):
        k = k & air & (col['phase'] == 1)
        if k.any():
            print(f'    {name}: radio {np.median(col["radio"][k]):.1f} dB, all the rest {np.median(10 * np.log10(np.maximum(1e-9, 10 ** (col["world"][k] / 10) - 10 ** (col["radio"][k] / 10)))):.1f} dB')
    on, state = [], False
    for e in ev:
        if e[1] == 'radio':
            state = not e[2].startswith('off')
            on.append((e[0], state))
    is_on = np.zeros(len(t), bool)
    for (a, st), (b, _) in zip(on, on[1:] + [(t[-1] + 1, 0)]):
        is_on[(t >= a) & (t < b)] = st
    gap = runs(is_on & (col['radio'] < -58) & ~paused, t, 2.0)
    print(f'  radio on but silent for two seconds or more: {len(gap)}', '; '.join(f'{mmss(a)} for {b:.1f} s ({around(ev, a, 2, 1, ("radio", "phase", "line"))[:80]})' for a, b in gap[:12]))
    songs = [e for e in ev if e[1] == 'radio' and '·' in e[2]]
    print('  records:', '; '.join(f'{k} x{v}' for k, v in collections.Counter(e[2].split(': ', 1)[1].split(' ·')[0] for e in songs).most_common(12)))

    # --- clicks, bangs, loops
    cl = []
    for a, r in clicks(x):
        w_ = around(ev, a, 0.3, 0.05, ('shot',))
        # A diesel that ticks over knocks, and so do setts and a chain.
        if not any(n.startswith(SHARP) for n in w_.split(', ')) and not any(k in on_at(ev, a) for k in ('diesel', 'freewheel', 'old-cab', 'setts', 'moped', 'lorry', 'pedal', 'clacker')):
            cl.append((a, r, w_))
    print(f'  clicks with nothing sharp to explain them: {len(cl)}', '; '.join(f'{mmss(a)} {r:.0f} dB ({w_[:60]})' for a, r, w_ in cl[:14]))
    b = dsp.blocks(x, 0.1, 0.05)
    base = signal.medfilt(b, 41)
    quiet = np.interp(np.arange(len(b)) * 0.05 + 0.05, t, np.convolve(talking, np.ones(9), 'same') > 0) < 0.5  # a voice that starts is no bang
    jump = np.flatnonzero((b - np.roll(base, 20) > 12) & (b > -16) & quiet)
    seen, last = [], -9.0
    for k in jump:
        if k * 0.05 - last > 1.5:
            seen.append((k * 0.05, b[k], b[k] - base[k - 20]))
            last = k * 0.05
    print(f'  sudden and loud: {len(seen)}', '; '.join(f'{mmss(a)} {v:.0f} LUFS, {u:+.0f} ({around(ev, a, 0.4, 0.15)[:70]})' for a, v, u in sorted(seen, key=lambda q: -q[1])[:12]))
    lp = loops(x, sr)
    print(f'  windows that repeat themselves: {len(lp)}', '; '.join(f'{mmss(a)} every {p:.2f} s ({v:.2f}) with {around(ev, a + 20, 1.1, 1.1, ('loudest',), 90)}' for a, p, v in sorted(lp, key=lambda q: -q[2])[:12]))
    begun = [e for e in ev if e[1] == 'loop' and e[2].startswith('traffic/')]
    ended = collections.defaultdict(list)
    for e in ev:
        if e[1] == 'loop off':
            ended[e[2]].append(e[0])
    brief = sum(any(0 < o - e[0] < 0.34 for o in ended[e[2]]) for e in begun)
    print(f'  engines and tyres started {len(begun) / len(t) * 1800:.0f} a minute, {brief / len(t) * 1800:.0f} of them gone within a third of a second')
    no = collections.Counter(e[2] for e in ev if e[1] == 'not')
    print(f'  asked for and not played: {sum(no.values())}', dict(no.most_common(14)))
    print('  most one-shots at once', int(col['playing'].max()), ' unknown names', j['notes']['unknown'], ' trouble', [e[2][:300] for e in ev if e[1] == 'trouble'][:4], ' lifted', j['notes']['lifted'])


for p in sys.argv[1:]:
    main(p)
