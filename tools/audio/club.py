"""What is playing behind the doors. Four loops of our own, eight bars each, mixed for a big room.

From the street you mostly get the bottom two octaves through a wall. The engine opens the filter as the cab passes the door.
"""
import numpy as np

from dsp import SR, bp, cconv, cfilt, db, fades, hp, lp, noise, rms, rng, room, secs, t_axis, wrap_add
from kit import loop

NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}


def hz(name):
    return 440 * 2 ** ((NOTE[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


class Track:
    """A bar counter over a loop of samples."""

    def __init__(self, bpm, bars, seed, swing=0.0):
        self.beat = 60 / bpm
        self.bars = bars
        self.n = secs(self.beat * 4 * bars)
        self.swing = swing
        self.r = rng(seed)
        self.parts = {}

    def put(self, part, ev, bar, step, gain=1.0):
        """`step` counts sixteenths. Off-beat ones lean back by the swing."""
        late = self.swing * self.beat / 4 if step % 2 == 1 else 0
        buf = self.parts.setdefault(part, np.zeros(self.n))
        wrap_add(buf, ev, secs((bar * 16 + step) * self.beat / 4 + late), gain)

    def pattern(self, part, make, steps, bars=None, gain=1.0, human=0.06):
        """`steps` is a string of sixteen: x loud, o soft, . nothing."""
        for bar in bars if bars is not None else range(self.bars):
            for i, c in enumerate(steps):
                if c != '.':
                    self.put(part, make(), bar, i, gain * (1 if c == 'x' else 0.55) * self.r.uniform(1 - human, 1 + human))

    def duck(self, kicks, depth, back=0.16):
        """The pumping that makes a dance record breathe."""
        g = np.ones(self.n)
        t = t_axis(back * 2)
        dip = 1 - depth * np.exp(-t / (back / 2.2))
        for bar in range(self.bars):
            for i, c in enumerate(kicks):
                if c == 'x':
                    at = secs((bar * 16 + i) * self.beat / 4) % self.n
                    m = min(len(dip), self.n - at)
                    g[at:at + m] = np.minimum(g[at:at + m], dip[:m])
        return g


def kick(dur=0.42, top=170, bottom=47, punch=0.034, click=0.3, body=0.17):
    t = t_axis(dur)
    f = bottom + (top - bottom) * np.exp(-t / punch) + 900 * np.exp(-t / 0.0028)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / body)
    y += click * np.exp(-t / 0.0016) * np.sin(2 * np.pi * 3100 * t)
    return fades(np.tanh(1.7 * y), 0.0004, 0.05)


def clap(r, dur=0.24):
    n = secs(dur)
    t = np.arange(n) / SR
    g = sum(np.exp(-np.maximum(0, t - d) / 0.0065) * (t >= d) for d in (0, 0.011, 0.021)) + 0.7 * np.exp(-np.maximum(0, t - 0.03) / 0.06) * (t >= 0.03)
    return fades(bp(r.normal(size=n), 850, 3900, 1) * g, 0.0004, 0.05) * 0.55


def hat(r, dur=0.05, lo=6500):
    n = secs(dur * 4)
    t = np.arange(n) / SR
    metal = sum(np.sign(np.sin(2 * np.pi * f * t + r.random() * 6)) for f in (2489, 3177, 4211, 5333, 6011, 7333))
    return fades(hp(0.4 * metal + r.normal(size=n) * 1.6, lo, 2) * np.exp(-t / dur), 0.0003, 0.01) * 0.16


def snare(r, dur=0.2):
    n = secs(dur)
    t = np.arange(n) / SR
    y = 0.75 * np.sin(2 * np.pi * np.cumsum(188 + 70 * np.exp(-t / 0.012)) / SR) * np.exp(-t / 0.05) + bp(r.normal(size=n), 900, 8500, 1) * np.exp(-t / 0.055) * 0.8
    return fades(np.tanh(1.5 * y), 0.0004, 0.03)


def bass(f, dur, cut=420, drive=1.6, sub=0.8, slide=None):
    t = t_axis(dur)
    ff = np.full(len(t), f) if slide is None else f + (slide - f) * np.clip((t - dur * 0.45) / (dur * 0.4), 0, 1)
    ph = np.cumsum(ff) / SR
    saw = sum(np.sin(2 * np.pi * k * ph) / k for k in range(1, int(min(40, 5000 / f))))
    y = lp(saw, cut, 2) * 0.7 + sub * np.sin(2 * np.pi * ph)
    return fades(np.tanh(drive * y), 0.004, 0.02) * 0.6


def stab(notes, dur, cut=2400, r=None, decay=0.16):
    t = t_axis(dur)
    y = np.zeros(len(t))
    for f in notes:
        for det in (-0.006, 0.0, 0.007):
            ph = np.cumsum(np.full(len(t), f * (1 + det))) / SR + r.random()
            y += sum(np.sin(2 * np.pi * k * ph) / k for k in range(1, int(min(24, 7000 / f))))
    y = lp(y, cut, 1) * np.exp(-t / decay)
    return fades(np.tanh(y / len(notes) * 0.7), 0.002, 0.03) * 0.5


def organ(notes, dur, decay=0.22):
    t = t_axis(dur)
    y = sum(sum(a * np.sin(2 * np.pi * f * h * t) for h, a in ((0.5, 0.6), (1, 1), (2, 0.55), (3, 0.3), (4, 0.18), (6, 0.08))) for f in notes)
    return fades(np.tanh(y / len(notes)) * np.exp(-t / decay), 0.002, 0.03) * 0.55


def shaker(r):
    n = secs(0.07)
    return fades(bp(r.normal(size=n) * np.hanning(n), 4500, 12000, 1), 0.002, 0.01) * 0.3


def conga(f, r):
    t = t_axis(0.26)
    return fades(np.sin(2 * np.pi * np.cumsum(f * (1 + 0.35 * np.exp(-t / 0.012))) / SR) * np.exp(-t / 0.07) + 0.15 * bp(r.normal(size=len(t)), 800, 3000, 1) * np.exp(-t / 0.008), 0.0005, 0.03) * 0.6


def mixdown(track, levels, ducked, kicks, depth, seed):
    g = track.duck(kicks, depth)
    out = np.zeros(track.n)
    send = np.zeros(track.n)
    for part, (gain, wet_) in levels.items():
        x = track.parts[part]
        x = x * (g if part in ducked else 1) * db(gain) / (np.max(np.abs(x)) + 1e-9)
        out += x
        send += wet_ * x
    # The room itself: the loudest thing in any club.
    h = room(1.3, 1.15, rng(seed + 'room'), 0.012, ((40, 0), (120, 0), (700, -5), (3000, -11), (9000, -24)), 1)
    out = out + cconv(send, h)
    out = out / rms(out) * 0.24
    return cfilt(np.tanh(out * 1.35), ((20, -30), (34, -3), (55, 1), (120, 0), (9000, 0), (16000, -8)))


@loop('club/house', group='club', br=80)
def house():
    """124 beats a minute. Minor ninths, an organ, no surprises: every basement in Soho."""
    k = Track(124, 8, 'house', 0.10)
    r = k.r
    k.pattern('kick', lambda: kick(), 'x...x...x...x...')
    k.pattern('clap', lambda: clap(r), '....x.......x...')
    k.pattern('hat', lambda: hat(r, 0.05), '..x...x...x...x.')
    k.pattern('tick', lambda: hat(r, 0.014, 8500), 'o.oo.ooo.ooo.oo.', gain=0.6)
    k.pattern('shake', lambda: shaker(r), 'oxooOxooox.oxoxo'.replace('O', 'o'), gain=0.7)
    roots = ['A1', 'A1', 'F1', 'F1', 'D1', 'D1', 'E1', 'E1']
    chords = {'A1': ['A3', 'C4', 'E4', 'G4', 'B4'], 'F1': ['A3', 'C4', 'E4', 'G4'], 'D1': ['A3', 'C4', 'F4', 'E4'], 'E1': ['G3', 'B3', 'D4', 'F#4']}
    for bar, root in enumerate(roots):
        f = hz(root)
        for step, mul, d in ((2, 2, 0.17), (3, 2, 0.1), (6, 2, 0.2), (9, 3, 0.12), (10, 2, 0.17), (14, 2, 0.13), (15, 4, 0.08)):
            k.put('bass', bass(f * mul, d, 520), bar, step, 1.0)
        for step in ((0, 3, 6, 10) if bar % 2 == 0 else (0, 3, 7, 12)):
            k.put('keys', organ([hz(c) for c in chords[root]], 0.42), bar, step, r.uniform(0.75, 1))
    return mixdown(k, {'kick': (0, 0.05), 'bass': (-3.5, 0.05), 'keys': (-9, 0.5), 'clap': (-9, 0.5), 'hat': (-15, 0.1), 'tick': (-21, 0.05), 'shake': (-22, 0.05)}, {'bass', 'keys', 'shake'}, 'x...x...x...x...', 0.65, 'house')


@loop('club/garage', group='club', br=80)
def garage():
    """132, two-step, a bassline with its own opinions: south of the river."""
    k = Track(132, 8, 'garage', 0.32)
    r = k.r
    k.pattern('kick', lambda: kick(0.3, 190, 52, 0.028, 0.4, 0.11), 'x.........x.....')
    k.pattern('kick', lambda: kick(0.3, 190, 52, 0.028, 0.4, 0.11), '.......x........', bars=[1, 3, 5, 7], gain=0.8)
    k.pattern('snare', lambda: snare(r), '....x.......x...')
    k.pattern('snare', lambda: snare(r, 0.09), '...............o', bars=[1, 3, 5, 7], gain=0.5)
    k.pattern('hat', lambda: hat(r, 0.03), '..xo..x.o.x..ox.')
    k.pattern('tick', lambda: hat(r, 0.012, 9000), 'ooooxoooooxooooo', gain=0.6)
    line = ['G1', 'G1', 'D#1', 'D#1', 'C1', 'C1', 'D1', 'F1']
    for bar, root in enumerate(line):
        f = hz(root) * 2
        for step, d, to in ((0, 0.24, None), (3, 0.13, None), (6, 0.3, f * 1.5), (10, 0.12, None), (11, 0.24, f * 0.75), (14, 0.16, None)):
            k.put('bass', bass(f, d, 300, 2.2, 1.0, to), bar, step, 1.0)
        for step in (2, 5, 10):
            k.put('keys', stab([f * 4, f * 4 * 1.189, f * 4 * 1.498, f * 4 * 1.782], 0.3, 2800, r, 0.09), bar, step, r.uniform(0.7, 1))
    return mixdown(k, {'kick': (0, 0.05), 'bass': (-2.5, 0.04), 'snare': (-6, 0.35), 'keys': (-11, 0.5), 'hat': (-15, 0.1), 'tick': (-22, 0.05)}, {'bass', 'keys'}, 'x.........x.....', 0.45, 'garage')


@loop('club/jungle', group='club', br=80)
def jungle():
    """174, chopped drums over a very slow, very low bass."""
    k = Track(174, 8, 'jungle', 0.06)
    r = k.r
    for bar in range(8):
        k.pattern('kick', lambda: kick(0.2, 210, 58, 0.02, 0.5, 0.07), ['x.........x.....', 'x.x.......x.....', 'x.........xx....', 'x.x......x......'][bar % 4], bars=[bar])
        k.pattern('snare', lambda: snare(r, 0.16), ['....x..o.o..x...', '....x..o.o..x..o', '....x..o.o..x...', '....x.xo..x.x.oo'][bar % 4], bars=[bar])
    k.pattern('hat', lambda: hat(r, 0.026, 6000), 'x.x.x.x.x.x.x.x.', gain=0.9)
    k.pattern('tick', lambda: hat(r, 0.014, 8000), '.o.o.o.o.o.o.o.o', gain=0.6)
    for bar, root in ((0, 'F1'), (2, 'G#1'), (4, 'D#1'), (6, 'C#1')):
        f = hz(root)
        k.put('bass', bass(f, k.beat * 5.2, 150, 1.3, 1.2), bar, 0, 1)
        k.put('bass', bass(f * 1.335, k.beat * 1.3, 180, 1.4, 1.1, f), bar + 1, 10, 0.9)
        t = t_axis(k.beat * 8)
        pad = sum(np.sin(2 * np.pi * f * 4 * m * t + r.random() * 6) * (0.6 + 0.4 * np.sin(2 * np.pi * (0.3 + 0.1 * i) * t)) for i, m in enumerate((1, 1.189, 1.498, 1.782, 2.0)))
        k.put('pad', fades(lp(pad, 1800, 1), 0.2, 0.3), bar, 0, 1)
    return mixdown(k, {'kick': (-1, 0.05), 'snare': (-2.5, 0.25), 'bass': (-1, 0.02), 'hat': (-14, 0.1), 'tick': (-19, 0.05), 'pad': (-15, 0.5)}, {'pad'}, 'x.........x.....', 0.3, 'jungle')


@loop('club/afro', group='club', br=72)
def afro():
    """104, log drum and congas: the one people are still dancing to at the bus stop."""
    k = Track(104, 8, 'afro', 0.14)
    r = k.r
    k.pattern('kick', lambda: kick(0.34, 150, 50, 0.03, 0.2, 0.12), 'x..x..x.x..x..x.', gain=1)
    k.pattern('snare', lambda: snare(r, 0.13), '...x..x....x..x.', gain=0.6)
    k.pattern('shake', lambda: shaker(r), 'xoxoxoxoxoxoxoxo', gain=0.8)
    k.pattern('conga', lambda: conga(r.choice([196, 262]), r), '..x.oo.x..x.o.x.', gain=0.8)
    roots = ['B1', 'G1', 'D2', 'A1'] * 2
    for bar, root in enumerate(roots):
        f = hz(root)
        for step, m, d in ((0, 1, 0.3), (3, 1, 0.16), (5, 1.5, 0.14), (8, 1, 0.26), (11, 2, 0.12), (12, 1.5, 0.2), (14, 1, 0.16)):
            t = t_axis(d + 0.12)
            log = np.sin(2 * np.pi * np.cumsum(f * m * (1 + 0.9 * np.exp(-t / 0.01))) / SR) * np.exp(-t / (d * 0.8))
            k.put('bass', fades(np.tanh(2.0 * log), 0.001, 0.04), bar, step, 0.9)
        for step in (0, 6, 12):
            k.put('keys', stab([f * 4, f * 5.04, f * 5.99], 0.5, 1700, r, 0.2), bar, step, r.uniform(0.7, 1))
    return mixdown(k, {'kick': (0, 0.04), 'bass': (-2, 0.04), 'snare': (-9, 0.3), 'conga': (-11, 0.3), 'shake': (-19, 0.05), 'keys': (-12, 0.5)}, {'keys'}, 'x..x..x.x..x..x.', 0.3, 'afro')
