"""Tyres: what each surface does to them, from outside and through the floor.

Outside, rolling noise peaks near 1 kHz (close-proximity trailer measurements at 50 km/h). Inside, the body keeps the bottom:
boom at 40 to 125 Hz, the ringing air in the tyre near 210 Hz, and little above 1 kHz.
"""
import numpy as np

from dsp import SR, add, bp, cconv, cfilt, db, fades, noise, pan, ring, rms, rng, secs, slow, t_axis, wrap_add
from kit import loop, many, shot
from weather import bubble

ROAD_OUT = ((25, -24), (50, -18), (100, -14), (200, -9), (315, -6), (500, -4), (800, -0.5), (1000, 0), (1250, -1.5), (1600, -3.5), (2000, -6.5), (2500, -10.5), (3150, -13.5), (4000, -17), (6000, -23), (9000, -32), (16000, -48))
ROAD_IN = ((22, -8), (38, -2), (50, -5), (70, -7), (85, -4), (100, -8), (125, -7), (160, -13), (195, -10), (215, -6), (235, -11), (315, -17), (500, -21), (800, -25), (1250, -30), (2500, -40), (5000, -52), (12000, -70))


def rolling(dur, pts, r, turn=6.0, depth=0.8, ch=2):
    """Noise with the slight once-a-turn beat of a wheel in it, and the road changing under it."""
    x = noise(dur, pts, r, ch, 0.8)
    t = np.arange(len(x)) / SR
    turns = round(turn * dur)
    g = depth * np.sin(2 * np.pi * turns * t / dur + 1) + 0.5 * depth * np.sin(4 * np.pi * turns * t / dur) + 1.6 * slow(dur, r, 2.5)
    return x * db(g)[:, None] if ch == 2 else x * db(g)


@loop('tyre/road-out', group='cab', br=80)
def road_out():
    return rolling(9, ROAD_OUT, rng('road-out'))


@loop('tyre/road-in', group='cab', br=56)
def road_in():
    r = rng('road-in')
    x = rolling(9, ROAD_IN, r, depth=1.1)
    return x


@loop('tyre/wet', group='cab', br=88)
def wet_road():
    """Water squeezed out of the tread and thrown at the arches."""
    r = rng('wet-road')
    dur = 9
    x = noise(dur, ((80, -34), (300, -20), (700, -11), (1500, -4), (3000, 0), (5000, -1), (8000, -5), (12000, -12), (18000, -26)), r, 2, 1.0)
    tear = 1 + 0.45 * slow(dur, r, 40) + 0.25 * slow(dur, r, 9)
    spit = np.zeros((secs(dur), 2))
    for _ in range(900):
        n = secs(r.uniform(0.002, 0.008))
        wrap_add(spit, pan(bp(r.normal(size=n) * np.hanning(n), 1500, 9000, 1), r.uniform(-1, 1)), r.integers(0, len(spit)), r.random() ** 3)
    return x * tear[:, None] + 0.35 * spit / rms(spit)


def setts(dur, speed, r, inside):
    """Granite setts: every stone is a small kerb. Rows are about 11 cm apart and never quite level."""
    n = secs(dur)
    out = np.zeros((n, 2))
    rows = int(dur * speed / 0.112)
    level = r.normal(size=(2, rows)) * 0.5 + 1.0
    level = np.abs(level) * (1 + 1.4 * (r.random((2, rows)) < 0.07))
    gap = np.cumsum(r.uniform(0.7, 1.3, (2, rows)), 1)
    gap = gap / gap[:, -1:] * dur
    for side in range(2):
        for axle in range(2):
            train = np.zeros(n)
            np.add.at(train, ((gap[side] + axle * 2.985 / speed) * SR).astype(int) % n, level[side])
            k = secs(0.16)
            hit = np.hanning(secs(0.0011)) if not inside else np.hanning(secs(0.006))
            h = np.zeros(k)
            h[:len(hit)] = hit / hit.sum() * 30
            if inside:
                m = [(31, 0.16, 2), (47, 0.13, 4), (72, 0.1, 2), (96, 0.09, 0), (128, 0.07, -4), (188, 0.06, -8), (212, 0.09, -7), (330, 0.04, -14), (520, 0.03, -19), (900, 0.02, -25)]
            else:
                m = [(74, 0.08, -19), (118, 0.06, -15), (190, 0.05, -10), (300, 0.04, -5), (440, 0.03, -1), (620, 0.024, 2), (860, 0.018, 3), (1150, 0.014, 2), (1700, 0.01, -3), (2600, 0.007, -9)]
            ir = ring(h, [(f * r.uniform(0.94, 1.06), t60, g) for f, t60, g in m])
            y = cconv(train, fades(ir, 0.0001, 0.03))
            out += pan(y, (-0.55, 0.55)[side]) * (1.0 if axle == 0 else 0.8)
    out /= rms(out)
    bed = rolling(dur, ROAD_IN if inside else ROAD_OUT, r, turn=speed / 2.23)
    rattle = np.zeros((n, 2))
    if inside:
        # Something in every cab rattles: the partition, a seat hinge, the coin tray.
        for _ in range(int(26 * dur)):
            f = r.choice([1750, 2300, 2900, 3700])
            ev = ring(np.r_[1.0, np.zeros(secs(0.03))], [(f * r.uniform(0.98, 1.02), 0.02, 0), (f * 1.62, 0.012, -5)])
            wrap_add(rattle, pan(ev, r.uniform(-0.6, 0.6)), r.integers(0, n), r.random() ** 3)
        rattle = 0.07 * rattle / rms(rattle)
    return out + 0.35 * bed + rattle


@loop('tyre/setts-out', group='cab', br=80)
def setts_out():
    return setts(8, 6.0, rng('setts-out'), False)


@loop('tyre/setts-in', group='cab', br=72)
def setts_in():
    return setts(8, 6.0, rng('setts-in'), True)


@loop('tyre/snow', group='cab', br=80)
def snow():
    """Packed snow giving way: thousands of tiny breaks in bunches, one bunch for each block of tread."""
    r = rng('tyre-snow')
    dur = 9
    n = secs(dur)
    out = np.zeros((n, 2))
    blocks = 0.5 + 0.5 * np.sin(2 * np.pi * round(23 * dur) * np.arange(n) / n + 2.5 * slow(dur, r, 6))
    blocks = blocks ** 1.5 * db(4 * slow(dur, r, 3))
    for s in range(2):
        for f, w in (((180, 700), 1.0), ((500, 1700), 0.8), ((1400, 5200), 0.4)):
            train = np.zeros(n)
            at = r.integers(0, n, int(dur * 5200))
            at = at[r.random(len(at)) < blocks[at] / blocks.max()]
            np.add.at(train, at, r.pareto(2.2, len(at)).clip(0, 9) * r.choice([-1, 1], len(at)))
            k = np.zeros(secs(0.02))
            k[0] = 1
            y = cconv(train, bp(k, *f, 1) * np.exp(-np.arange(len(k)) / (0.0025 * SR)))
            out += w * pan(y / rms(y), (-0.6, 0.6)[s])
    low = noise(dur, ((25, -4), (60, 0), (140, -4), (300, -14), (900, -34)), r, 2) * db(slow(dur, r, 4, 3))[:, None]
    return cfilt(out / rms(out) + 0.8 * low, ((30, -4), (80, 0), (2500, -2), (6000, -10), (14000, -26)))


@loop('tyre/loose', group='cab', br=80)
def loose():
    """Gravel: stones ground together and flicked at the sills."""
    r = rng('tyre-loose')
    dur = 9
    n = secs(dur)
    out = np.zeros((n, 2))
    for _ in range(int(dur * 420)):
        f = r.uniform(900, 4200)
        ev = ring(np.r_[np.hanning(9), np.zeros(secs(0.012))], [(f, 0.012, 0), (f * 1.7, 0.008, -5), (f * 0.42, 0.014, -4)])
        wrap_add(out, pan(ev, r.uniform(-0.9, 0.9)), r.integers(0, n), r.random() ** 4)
    bed = noise(dur, ((40, -12), (90, -6), (250, -4), (700, 0), (1800, -2), (4000, -7), (9000, -18)), r, 2) * db(3 * slow(dur, r, 14))[:, None]
    return out / rms(out) + 0.9 * bed


@loop('tyre/soft', group='cab', br=64)
def soft():
    """Grass and mud."""
    r = rng('tyre-soft')
    x = noise(8, ((25, -2), (50, 0), (120, -4), (300, -9), (800, -14), (2000, -20), (5000, -30), (12000, -46)), r, 2)
    return x * db(4 * slow(8, r, 5))[:, None]


@loop('tyre/leaves', group='cab', br=64)
def leaves():
    """Wet and dry plane leaves under the wheels."""
    r = rng('tyre-leaves')
    dur = 8
    n = secs(dur)
    out = np.zeros((n, 2))
    for _ in range(int(dur * 260)):
        k = secs(r.uniform(0.004, 0.03))
        ev = r.normal(size=k) * (r.random(k) < 0.25) * np.hanning(k)
        wrap_add(out, pan(bp(ev, r.uniform(1200, 2600), r.uniform(5000, 10000), 1), r.uniform(-0.9, 0.9)), r.integers(0, n), r.random() ** 2)
    return cfilt(out, ((300, -30), (900, -8), (2500, 0), (7000, -3), (14000, -16)))


# ---------------------------------------------------------------- things under the wheels

BODY = [(38, 0.30, 0), (54, 0.26, 2), (71, 0.22, 1), (97, 0.18, -2), (131, 0.14, -4), (186, 0.12, -8), (212, 0.16, -8), (290, 0.09, -13), (430, 0.07, -18)]


def thump(r, hard, dur=0.7, rattles=1.0):
    """A wheel dropping off or on to something, heard through the body."""
    n = secs(dur)
    push = np.zeros(n)
    k = secs(0.016 - 0.009 * hard)
    push[:k] = np.hanning(k) / k * 60
    y = ring(push, [(f * r.uniform(0.93, 1.07), t60 * r.uniform(0.8, 1.2), g + r.uniform(-2, 2) - (6 * (1 - hard) if f > 120 else 0)) for f, t60, g in BODY])
    slap = np.zeros(n)
    m = secs(0.05)
    slap[:m] = bp(r.normal(size=m) * np.exp(-np.arange(m) / ((0.012 - 0.006 * hard) * SR)), 140, 500 + 1000 * hard, 1)
    y = y / np.max(np.abs(y)) + slap / np.max(np.abs(slap)) * (0.22 + 0.2 * hard)
    # Dampers and bushes.
    clank = ring(push, [(f, r.uniform(0.02, 0.05), r.uniform(-6, 0)) for f in r.uniform(420, 1900, 5)])
    y += clank / np.max(np.abs(clank)) * 0.16 * hard
    # Loose things in the cab answer a moment later.
    for _ in range(int(r.integers(4, 9) * rattles)):
        f = r.uniform(1300, 4200)
        ev = ring(np.r_[1.0, np.zeros(secs(0.03))], [(f, 0.022, 0), (f * 1.51, 0.014, -4)])
        add(y, ev / np.max(np.abs(ev)), secs(r.uniform(0.015, 0.2)), 0.055 * hard * r.random())
    return fades(y, 0.0005, 0.12)


@many('shot', 'bump/hard', 4, group='cab', br=64)
def bump_hard(i):
    """Up a kerb: front wheel, then the rear a moment later. The engine plays one per axle."""
    r = rng(f'bump-hard{i}')
    x = thump(r, 1.0, 0.75, 1.6)
    return pan(x, 0) + 0.06 * noise(0.75, ((60, 0), (400, -10), (2000, -30)), r, 2) * np.exp(-t_axis(0.75) / 0.09)[:, None]


@many('shot', 'bump/soft', 5, group='cab', br=64)
def bump_soft(i):
    """Drain covers, patches, joints in a bridge."""
    r = rng(f'bump-soft{i}')
    x = thump(r, 0.35 + 0.1 * i, 0.5, 0.7)
    if i % 2:
        y = np.zeros(len(x))
        add(y, x, 0, 0.8)
        add(y, thump(r, 0.4, 0.4, 0.2), secs(0.052), 0.6)
        x = y
    return fades(x, 0.0005, 0.1)


@many('shot', 'splash', 4, group='cab', br=80)
def splash(i):
    """Through standing water at the kerb."""
    r = rng(f'splash{i}')
    n = secs(1.5)
    t = np.arange(n) / SR
    big = [0.6, 0.8, 1.0, 0.7][i]
    sheet = np.stack([bp(r.normal(size=n), 350, 7500, 1) for _ in range(2)], 1) * (np.minimum(1, t / 0.035) * np.exp(-np.maximum(0, t - 0.06) / (0.13 + 0.12 * big)))[:, None]
    low = np.stack([bp(r.normal(size=n), 45, 260, 1) for _ in range(2)], 1) * (np.minimum(1, t / 0.015) * np.exp(-t / 0.1))[:, None]
    out = sheet / rms(sheet) + 0.9 * low / rms(low)
    # What went up comes down.
    for _ in range(int(150 * big)):
        at = 0.18 + r.gamma(2.2, 0.17)
        if r.random() < 0.55:
            ev = fades(bubble(r.uniform(0.5, 2.6), 0.05, 0.12), 0.0006, 0.01)
        else:
            m = secs(0.004)
            ev = bp(r.normal(size=m) * np.hanning(m), 1500, 9000, 1) * 2
        add(out, pan(ev, r.uniform(-1, 1)), secs(at), 0.5 * r.random() ** 2)
    return fades(out, 0.002, 0.3)


# ---------------------------------------------------------------- sliding

@loop('skid/dry', group='cab', br=80)
def skid_dry():
    """Four tyres singing against each other: tread blocks sticking and slipping near 800 to 1100 Hz, never steady."""
    r = rng('skid-dry')
    dur = 7
    n = secs(dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for v, (f0, p, a) in enumerate(((735, -0.5, 0.8), (892, 0.35, 1.0), (1010, -0.1, 0.8), (1175, 0.6, 0.4))):
        wob = 0.075 * slow(dur, r, 6) + 0.03 * slow(dur, r, 34)
        ph = 2 * np.pi * np.cumsum(f0 * (1 + wob)) / SR
        ph -= (ph[-1] - 2 * np.pi * np.round(ph[-1] / (2 * np.pi))) * t / dur
        amp = np.clip(0.55 + 0.6 * slow(dur, r, 7) + 0.22 * slow(dur, r, 60), 0.05, None)
        tone = np.sin(ph) + 0.42 * np.sin(2 * ph + 0.7) + 0.2 * np.sin(3 * ph + 1.9) + 0.09 * np.sin(4 * ph)
        out += pan(tone * amp, p) * a
    scrub = noise(dur, ((60, -12), (140, -5), (320, -4), (700, 0), (1500, -3), (3200, -9), (7000, -20), (14000, -36)), r, 2, 1) * db(3 * slow(dur, r, 18))[:, None]
    return cfilt(out / rms(out) + 0.75 * scrub, ((60, -4), (200, 0), (1800, 0), (3500, -5), (8000, -16)))


@loop('skid/wet', group='cab', br=72)
def skid_wet():
    """The same slide with water under it: no song, all hiss."""
    r = rng('skid-wet')
    x = noise(7, ((60, -16), (150, -9), (500, -6), (1200, -1), (2600, 0), (5000, -4), (9000, -12), (16000, -28)), r, 2, 1)
    return x * db(3 * slow(7, r, 16) + 2 * slow(7, r, 60))[:, None]
