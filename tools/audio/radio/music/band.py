"""The band: plays written music with recorded instruments (kit.py) and with sounds made from arithmetic, and mixes it. The pieces are in pieces/.

Music is written as text: `c4:1 d4:.5 r e4+g4:2!` is a note, how many beats it lasts (and everything after it, until told otherwise), a rest, and a loud chord.
Marks after a note: ! louder, ? softer, ' short. `|` is only there to help the reader. Everything is stereo float at 48 kHz, arrays of (samples, 2).
"""
import os, pathlib, re
import numpy as np, scipy.ndimage as nd, scipy.signal as ss

SR, TAU, KIT = 48000, 2 * np.pi, pathlib.Path(os.environ.get('BAND_KIT', '/tmp/kit'))
dice = np.random.default_rng(94)
amp = lambda db: 10 ** (db / 20)
hz = lambda note: 440 * 2 ** ((np.asarray(note, float) - 69) / 12)
clock = lambda n: np.arange(int(n)) / SR
wide = lambda x: x if x.ndim == 2 else np.repeat(x[:, None], 2, 1)


# ---------- what is written ----------

def midi(s):
    n, i = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)[s[0]], 1
    while s[i] in '#b': n += 1 if s[i] == '#' else -1; i += 1
    return n + 12 * (int(s[i:]) + 1)


def part(text, at=0., vel=.75, up=0):
    """Text into events: [beat, beats, midi note, how hard 0 to 1]."""
    out, long = [], 1.
    for w in text.replace('|', ' ').split():
        name, d, marks = re.fullmatch(r"([a-g][#b\d+a-g-]*|r)(?::([\d./]+))?([!?']*)", w).groups()
        if d: a, _, b = d.partition('/'); long = float(a) / float(b or 1)
        v = vel * 1.22 ** marks.count('!') * .74 ** marks.count('?')
        if name != 'r': out += [[at, long * (.42 if "'" in marks else 1), midi(n) + up, min(1, v)] for n in name.split('+')]
        at += long
    return out


def hits(text, at=0., step=.25, vel=1.):
    """Drums: one letter a step. X hard, x normal, o soft, - a ghost, . nothing."""
    return [[at + i * step, step, 0, vel * dict(X=1, x=.8, o=.55).get(c, .3)] for i, c in enumerate(text.replace('|', '').replace(' ', '')) if c != '.']


move = lambda p, beats=0., up=0, vel=1.: [[a + beats, d, n + up, v * vel] for a, d, n, v in p]
again = lambda p, times, every: [e for i in range(times) for e in move(p, i * every)]
swing = lambda p, how=.2, step=.25: [[a + how * step * (round(a / step) % 2), *e] for a, *e in p]
def loose(p, ms=7, vel=.08, bpm=100): return [[a + dice.normal() * ms / 1000 * bpm / 60 if a > .01 else a, d, n, float(np.clip(v * (1 + dice.normal() * vel), .05, 1))] for a, d, n, v in p]


class Tempo:
    """Beats into seconds. `turns`: [(beat, bpm)], leaning smoothly from one to the next."""
    def __init__(self, bpm, turns=()):
        b, v = zip(*[(0, bpm), *turns]); self.b = np.arange(0, max(b[-1], 1) + 700, 1 / 32); s = 60 / np.interp(self.b, b, v); self.s = np.concatenate([[0], np.cumsum((s[1:] + s[:-1]) / 64)])
    def __call__(self, beat): return np.interp(beat, self.b, self.s)


# ---------- wires and boxes ----------

def biquad(kind, f, q=.707, gain=0.):
    w = TAU * min(f, SR * .46) / SR; a, c, A = np.sin(w) / (2 * q), np.cos(w), 10 ** (gain / 40); r = 2 * np.sqrt(A) * a
    b, d = {'low': ([(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + a, -2 * c, 1 - a]), 'high': ([(1 + c) / 2, -1 - c, (1 + c) / 2], [1 + a, -2 * c, 1 - a]), 'band': ([a, 0, -a], [1 + a, -2 * c, 1 - a]),
            'peak': ([1 + a * A, -2 * c, 1 - a * A], [1 + a / A, -2 * c, 1 - a / A]),
            'lowshelf': ([A * (A + 1 - (A - 1) * c + r), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - r)], [A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r]),
            'highshelf': ([A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)], [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r])}[kind]
    return np.array([[*b, *d]]) / d[0]


def eq(x, *bands):
    """eq(x, ('high', 80), ('peak', 2000, 1, -3))"""
    return ss.sosfilt(np.concatenate([biquad(*b) for b in bands]), x, axis=0)


def sweep(x, cut, q=.8, kind='low', block=48):
    """A filter whose frequency moves: `cut` has one value a sample."""
    out, z = np.empty_like(x), None
    for i in range(0, len(x), block):
        s = biquad(kind, float(cut[min(i, len(cut) - 1)]), q)
        if z is None: z = np.zeros((1, 2) + x.shape[1:])
        out[i:i + block], z = ss.sosfilt(s, x[i:i + block], axis=0, zi=z)
    return out


def squeeze(x, over=-18., ratio=4., attack=.005, release=.12, key=None, most=30.):
    """A compressor. With `key` it ducks to something else, such as the kick."""
    n = 48; k = np.abs(wide(x if key is None else key)).max(1); m = len(x) // n + 1; k = np.pad(k, (0, max(0, m * n - len(k))))[:m * n].reshape(m, n).max(1)
    want = np.minimum(most, np.maximum(0, 20 * np.log10(k + 1e-9) - over) * (1 - 1 / ratio)); g, v, a, r = np.empty(m), 0., np.exp(-n / SR / attack), np.exp(-n / SR / release)
    for i, w in enumerate(want): v = w + (v - w) * (a if w > v else r); g[i] = v
    return x * (amp(-np.interp(np.arange(len(x)), np.arange(m) * n, g)) if x.ndim == 1 else amp(-np.interp(np.arange(len(x)), np.arange(m) * n, g))[:, None])


drive = lambda x, much=1.5: np.tanh(x * much) / np.tanh(much)


def room(seconds=1.6, bright=5200, before=.012, seed=3):
    """The sound of a space, for `wet`: scattered first echoes, then a thick tail that loses its top first."""
    r, n = np.random.default_rng(seed), int(seconds * 1.25 * SR); t = clock(n); x = np.zeros((n, 2)); edges = [90, 250, 700, 1800, 4200, 9000]
    for lo, hi, long in zip([30, *edges], [*edges, 17000], [1.05, 1.1, 1., .95, .72, .45, .25]):
        y = ss.sosfilt(ss.butter(2, [lo, min(hi, 20000)], 'band', fs=SR, output='sos'), r.normal(size=(n, 2)), axis=0); x += y * np.exp(-6.91 * t / (seconds * long))[:, None]
    x *= np.minimum(1, t / .02)[:, None]; x /= np.sqrt((x ** 2).sum(0).mean())
    for k in range(14): i = int((.006 + .065 * r.random() ** 1.4) * SR); x[i, k % 2] += .3 * (1 - i / SR / .09) * (1 if r.random() < .5 else -1)
    return np.pad(eq(x, ('low', bright, .6)), ((int(before * SR), 0), (0, 0)))


def wet(x, ir): return ss.fftconvolve(wide(x), ir, axes=0)[:len(x)]


def echo(x, seconds, back=.45, tone=2600, cross=True, times=9):
    """Tape echo: each time round it is duller, and on the other side."""
    y, out, d = wide(x).copy(), np.zeros((len(x), 2)), int(seconds * SR)
    for _ in range(times):
        y = np.pad(y, ((d, 0), (0, 0)))[:len(x)] * back; y = eq(y, ('low', tone, .6), ('high', 180, .6)); y = y[:, ::-1] if cross else y; out += y
    return out


def sway(x, rate=.8, deep=.0022, base=.009, mix=.5):
    """Chorus: a copy whose distance keeps changing, differently on each side."""
    x = wide(x); i = np.arange(len(x)); out = x * (1 - mix * .4)
    for c, ph in ((0, 0.), (1, np.pi / 2)): d = (base + deep * np.sin(TAU * rate * i / SR + ph)) * SR; out[:, c] += mix * np.interp(i - d, i, x[:, c], left=0)
    return out


narrow = lambda x, w: np.stack([(x[:, 0] * (1 + w) + x[:, 1] * (1 - w)) / 2, (x[:, 1] * (1 + w) + x[:, 0] * (1 - w)) / 2], 1)  # 1 leaves it alone, 0 is mono
pan = lambda x, p: wide(x) * np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * 1.4142


def shape(n, up=.004, fall=0., hold=1., down=.05, seconds=None):
    """An envelope: up, then falling towards `hold` with time constant `fall`, then away over the last `down` seconds."""
    t = clock(n); e = hold + (1 - hold) * np.exp(-t / fall) if fall else np.ones(len(t)); e *= np.minimum(1, t / max(up, 1e-4)); k = min(len(t), int(down * SR)); e[len(t) - k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return e


# ---------- instruments ----------

class Recorded:
    """An instrument out of the kit. `held`: bowed or blown, so it can go on for ever."""
    shelf = {}
    def __new__(cls, name, held=False):
        if name not in cls.shelf: cls.shelf[name] = super().__new__(cls)
        return cls.shelf[name]
    def __init__(self, name, held=False):
        if hasattr(self, 'takes'): return
        d = np.load(KIT / f'{name}.npz'); a = np.concatenate([[0], d['ends'][:-1]]); self.takes = [d['x'][i:j].astype(np.float32) / 32768 for i, j in zip(a, d['ends'])]; self.notes, self.names, self.held = d['notes'], [str(n) for n in d['names']], held
        if self.notes.max() > 0:  # every note as loud as the next
            for i, x in enumerate(self.takes): body = eq(x[: int(1.2 * SR)], ('high', 60)); self.takes[i] = x * (.12 / np.sqrt((body[int(.02 * SR):] ** 2).mean() + 1e-9))
        self.long = {}
    def named(self, *words): return [x for x, n in zip(self.takes, self.names) if any(re.search(w, n) for w in words)]
    def round(self, i):
        """Goes round the steady part of a note again and again, joined where the wave fits itself best."""
        if i in self.long: return self.long[i]
        x = self.takes[i]; n = len(x); f = int(.22 * SR); a = max(f + 10, int(n * .36)); e = np.sqrt(nd.uniform_filter1d((x ** 2).mean(1), int(.25 * SR)) + 1e-9); x = x.copy(); x[a - f:] *= np.clip(e[a] / e[a - f:], .4, 2.5)[:, None]
        m = x.mean(1); w = 6000; lo, hi = a + int(.55 * SR), n - int(.12 * SR) - w; r = m[a:a + w]; s = m[lo:hi + w]; c = ss.fftconvolve(s, r[::-1], 'valid') / np.sqrt(ss.fftconvolve(s ** 2, np.ones(w), 'valid').clip(1e-9)); b = lo + int(np.argmax(c))
        t = np.linspace(0, np.pi / 2, f)[:, None]; join = x[b - f:b] * np.cos(t) ** 2 + x[a - f:a] * np.sin(t) ** 2; self.long[i] = np.concatenate([x[:b - f], join, *([x[a:b - f], join] * int(np.ceil(14 * SR / (b - a))))]); return self.long[i]
    def tone(self, note, n, skip=0., bend=None):
        """`n` samples of a note. `bend`: semitones away from it, one value a sample."""
        i = int(np.argmin(np.abs(self.notes - note) + .02 * (self.notes < note))); x = self.takes[i]; step = 2 ** ((note - self.notes[i] + (0 if bend is None else np.asarray(bend))) / 12); at = skip * SR + (np.arange(n) * step if np.ndim(step) == 0 else np.cumsum(step))
        if self.held and at[-1] > len(x) - .1 * SR: x = self.round(i)
        k = at.astype(int); ok = k < len(x) - 3; k, f = k[ok] + 1, (at[ok] - at[ok].astype(int)).astype(np.float32)[:, None]; a, b, c, d = x[k - 1], x[k], x[k + 1], x[np.minimum(k + 2, len(x) - 1)]
        out = np.zeros((n, 2), np.float32); out[ok] = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); return out


class Mix:
    def __init__(self, beats, tempo, tail=3.): self.T = tempo if callable(tempo) else Tempo(tempo); self.n = int((self.T(beats) + tail) * SR); self.stems = {}; self.score = []
    def __getitem__(self, k): return self.stems.setdefault(k, np.zeros((self.n, 2)))
    def __setitem__(self, k, x): self.stems[k] = x
    def add(self, k, x, seconds, gain=1.):
        i = int(round(seconds * SR)); x = wide(x)
        if i < 0: x, i = x[-i:], 0
        x = x[:max(0, self.n - i)]; self[k][i:i + len(x)] += x * gain
    def drum(self, k, takes, p, gain=1., curve=1.3, tone=0.):
        """Plays a pattern on one sound, or in turn on several."""
        takes = takes if isinstance(takes, list) else [takes]
        for i, (a, _, _, v) in enumerate(sorted(p)): x = takes[i % len(takes)]; self.add(k, eq(x, ('highshelf', 4000, .7, tone * (v - 1))) if tone else x, self.T(a), gain * v ** curve)
    def struck(self, k, make, p, gain=1., curve=1.5):
        """Notes that are hit and die away. `make(note, seconds, vel)`."""
        self.score += [(k, *e) for e in p]
        for a, d, n, v in p: t = self.T(a); self.add(k, make(n, self.T(a + d) - t, v), t, gain * v ** curve)
    def ring(self, k, name, p, gain=1., down=.18, dark=4.5, curve=1.4, most=6., over=0., up=.0015):
        """A plucked or hammered instrument from the kit. Softer notes are duller as well as quieter. `over`: seconds it rings on after the note is let go."""
        inst = Recorded(name); self.score += [(k, *e) for e in p]
        for a, d, n, v in p:
            t = self.T(a); s = min(most, self.T(a + d) - t + over + down); x = inst.tone(n, int(s * SR)); x = eq(x * shape(len(x), up, down=down)[:, None], ('low', min(18000, 700 * 2 ** (dark * v + (n - 48) / 30)), .6)); self.add(k, x, t, gain * v ** curve)
    def sing(self, k, name, p, gain=1., tie=.07, dark=3.2, curve=1.2, swell=.12, slide=0., up=.03, down=.16, skip=.09, wander=4.):
        """One long line on a bowed or blown instrument: notes that touch are joined up, long ones grow and fade, and nobody is ever exactly in tune."""
        inst = Recorded(name, True); p = sorted(p); last = None; drift = 0.; self.score += [(k, *e) for e in p]
        for i, (a, d, n, v) in enumerate(p):
            t0, t1 = self.T(a), self.T(a + d); joined = any(abs(q[0] + q[1] - a) < .03 for q in p[max(0, i - 6):i]); goes = any(abs(q[0] - a - d) < .03 for q in p[i + 1:i + 7]); s = t1 - t0 + (tie if goes else down); m = int(s * SR); t = clock(m); drift = .6 * drift + dice.normal() * wander / 100 * .6
            bend = np.full(m, drift) + (.0 if last is None or not joined or not slide else (last - n) * slide * np.exp(-t / .035)); last = n
            x = inst.tone(n, m, skip if joined else 0, bend); e = np.minimum(1, t / (tie if joined else up)) * (1 + swell * np.sin(np.pi * np.clip(t / max(.5, t1 - t0), 0, 1)) * min(1, t1 - t0)); f = min(m, int((tie if goes else down) * SR)); e[m - f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** (1 if goes else 2)
            self.add(k, eq(x * e[:, None], ('low', min(18000, 1500 * 2 ** (dark * v)), .6)), t0, gain * v ** curve)
    def ride(self, k, points):
        """Moves a fader: [(beat, dB)]."""
        b, v = zip(*points); self[k] = self[k] * amp(np.interp(clock(self.n), self.T(np.array(b, float)), v))[:, None]
    def level(self, **want):
        """Sets how loud each part is on its own, in LUFS. That is the balance of the record."""
        for k, l in want.items(): self[k] = self[k] * amp(l - loudness(self[k]))
    def sum(self, *names): return sum(self[k] for k in (names or self.stems))


# ---------- the ears we have ----------

def rubs(m, bar=4, least=.45):
    """Wrong notes, probably: every place two notes a semitone apart sound together for longer than `least` seconds. Some are meant; read the list."""
    name = lambda n: 'C C# D Eb E F F# G Ab A Bb B'.split()[int(round(n)) % 12] + str(int(round(n)) // 12 - 1); seen = {}; e = sorted((float(m.T(a)), float(m.T(a + d)), int(round(n)), k, a, v) for k, a, d, n, v in m.score)
    for i, (s, t, n, k, a, v) in enumerate(e):
        for s2, t2, n2, k2, a2, v2 in e[i + 1:]:
            if s2 >= t: break
            if abs(n - n2) in (1, 11, 13, 23, 25) and min(t, t2) - s2 > least: seen.setdefault((k, k2, name(n), name(n2)), []).append((round(a2 / bar + 1, 2), round(min(t, t2) - s2, 1), abs(n - n2)))
    for (k, k2, x, y), w in sorted(seen.items(), key=lambda q: q[1][0]): print(f'   {k} {x} with {k2} {y} ({w[0][2]}): bar ' + ', '.join(f'{b} {s}s' for b, s, _ in w[:7]))



def loudness(x):
    """LUFS, as broadcasters measure it."""
    y = ss.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], wide(x), axis=0); y = ss.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=0)
    c = np.cumsum(np.concatenate([[0], (y ** 2).sum(1)])); a = np.arange(0, max(1, len(y) - 19200), 4800); p = (c[np.minimum(a + 19200, len(y))] - c[a]) / 19200; l = -.691 + 10 * np.log10(p + 1e-12)
    ok = l > -70
    if not ok.any(): return -70.
    return float(-.691 + 10 * np.log10(p[ok & (l > -.691 + 10 * np.log10(p[ok].mean()) - 10)].mean()))


def limit(x, ceiling=-1.2):
    up = np.abs(ss.resample_poly(x, 4, 1, axis=0)).max(1)[: len(x) * 4].reshape(-1, 4).max(1); n = 12; m = len(x) // n + 1; k = np.pad(up, (0, m * n - len(x))).reshape(m, n).max(1); need = np.minimum(1, amp(ceiling) / np.maximum(k, 1e-9)); need = nd.minimum_filter1d(need, 33)
    v, a, g = 1., np.exp(-n / SR / .08), np.empty(m)
    for i, w in enumerate(need): v = w if w < v else min(w, 1 - (1 - v) * a); g[i] = v
    return x * np.interp(np.arange(len(x)), (np.arange(m) + .5) * n, nd.uniform_filter1d(g, 17))[:, None]


USUAL = (np.array([40, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 14000]), np.array([4, 8, 7, 4, 1.5, 0, -2.5, -5.5, -9.5, -15.]))  # an ordinary record, octave by octave


def octaves(x):
    f, p = ss.welch(wide(x).mean(1), SR, nperseg=8192); l = np.array([10 * np.log10(p[(f > v / 1.41) & (f < v * 1.41)].sum() + 1e-15) for v in USUAL[0]]); return l - l[4:7].mean()


def lean(x, how=.6, most=6.):
    """Leans the balance towards an ordinary record, never all the way, and leaves the bass to the person who wrote it."""
    fix = np.clip(how * (USUAL[1] - USUAL[1][4:7].mean() - octaves(x)), -most, most); fix[:3] = np.clip(fix[:3], -2.5, 1); fix[1:-1] = .25 * fix[:-2] + .5 * fix[1:-1] + .25 * fix[2:]
    f = np.geomspace(20, SR / 2, 200); g = np.interp(np.log(f), np.log(USUAL[0]), fix); h = ss.firwin2(2047, np.concatenate([[0], f / (SR / 2)])[:-1].tolist() + [1.], amp(np.concatenate([[g[0]], g])))
    return ss.fftconvolve(np.pad(x, ((1023, 1023), (0, 0))), h[:, None], 'valid', axes=0)


def tidy(x, quiet=-46):
    """Cuts the silence off the end, with a fade nobody will notice."""
    e = 10 * np.log10(np.maximum(nd.uniform_filter1d((x ** 2).mean(1), 4800), 1e-12)); z = min(len(x), int(np.flatnonzero(e > np.percentile(e, 95) + quiet)[-1] + .3 * SR)); x = x[:z].copy(); f = int(min(1.2, z / SR * .1) * SR); x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))[:, None]; return x


def master(x, glue=-20., loud=-16., how=.6):
    """The last box before the record: gentle glue, balance, a touch of tape, level."""
    x = eq(x, ('high', 27, .7)); x = x * amp(-18 - loudness(x)); mid, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2; side = eq(side, ('high', 130, .6)); x = np.stack([mid + side, mid - side], 1)  # the bass stays in the middle
    x = lean(x, how); x = squeeze(x, glue, 2., .02, .16, most=5); x = .8 * x + .2 * drive(x * 1.6, 1.2) / 1.6
    for _ in range(3): x = limit(x * amp(loud - loudness(x)))
    return x


def report(x, name=''):
    """What a pair of ears would notice first: how loud, how squashed, how wide, and the balance against an ordinary record."""
    l = octaves(x); u = USUAL[1] - USUAL[1][4:7].mean(); pk = 20 * np.log10(np.abs(ss.resample_poly(x, 4, 1, axis=0)).max()); s, m = x[:, 0] - x[:, 1], x.sum(1)
    print(f'{name:22s} {len(x) / SR:5.1f}s {loudness(x):6.1f} LUFS peak {pk:4.1f} crest {pk - 10 * np.log10((x ** 2).mean()):4.1f} side {10 * np.log10((s ** 2).mean() / (m ** 2).mean()):5.1f} | ' + ' '.join(f'{int(v)}:{a:+.0f}({a - b:+.0f})' for v, a, b in zip(USUAL[0], l, u)), flush=True)
