"""The city's own noises: sirens, the far-off roar, things in the sky, crossings, roadworks, stations."""
import numpy as np
from scipy import signal

from dsp import SR, add, bp, cconv, cfilt, db, env, fades, hp, lp, noise, pan, peak, ring, rms, rng, room, secs, slow, t_axis, wet, wrap_add
from kit import loop, many, shot


# ---------------------------------------------------------------- sirens

def siren(f, r, odd=1.0):
    """An electronic siren: a hard-edged wave pushed through a hundred-watt horn. `f` is the pitch at every sample, one whole loop."""
    turns = np.sum(f) / SR
    f = f * round(turns) / turns  # whole waves, so it goes round clean
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.zeros(len(f))
    for k in range(1, 14):
        g = 1 / k if k % 2 else (1 - odd) / k
        if g:
            y += g * np.sin(k * ph) * np.clip((7600 - k * f) / 1500, 0, 1)
    y = np.tanh(1.6 * y)
    return cfilt(y, ((60, -60), (250, -28), (480, -8), (750, 0), (1000, 3), (1500, 1), (1950, 3), (2600, -1), (3800, -8), (5500, -20), (9000, -44)))


@loop('siren/wail', group='siren', br=80)
def wail():
    n = secs(4.6)
    u = np.arange(n) / n
    up = 0.5 - 0.5 * np.cos(2 * np.pi * u)
    return siren(610 * (1500 / 610) ** (up ** 0.85), rng('wail'))


@loop('siren/yelp', group='siren', br=80)
def yelp():
    n = secs(3.6)
    u = (np.arange(n) / n * 11) % 1
    up = np.where(u < 0.42, u / 0.42, 1 - (u - 0.42) / 0.58)
    k = np.hanning(secs(0.02))
    up = cconv(up, k / k.sum())
    return siren(650 * (1480 / 650) ** up, rng('yelp'))


@loop('siren/two-tone', group='siren', br=80)
def two_tone():
    """The old nee-naw. Fire engines and nostalgic ambulances."""
    n = secs(4.4)
    u = (np.arange(n) / n * 4) % 1
    f = np.where(u < 0.5, 932.0, 740.0)
    k = np.hanning(secs(0.012))
    return siren(cconv(f, k / k.sum()), rng('two-tone'))


@shot('siren/bull', group='siren', br=80)
def bull():
    """The rude noise a fire engine makes at people who will not move."""
    n = secs(0.95)
    t = np.arange(n) / SR
    f = 168 * (1 + 0.03 * np.sin(2 * np.pi * 31 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.tanh(2.5 * sum(np.sin(k * ph + 0.3 * k) / k ** 0.7 for k in range(1, 22)))
    y = peak(peak(hp(lp(y, 3600, 2), 230, 2), 620, 1.5, 6), 1400, 2, 5)
    return fades(y, 0.012, 0.06)


# ---------------------------------------------------------------- far away

FAR = ((22, -6), (40, -1), (63, 0), (100, -3), (160, -6), (250, -9), (400, -11), (630, -11.5), (1000, -13), (1600, -18), (2500, -26), (4000, -36), (8000, -54), (14000, -76))


@loop('city/far', group='bed', br=64, sr=32000)
def far():
    """Every road you cannot see. London is never quieter than this."""
    r = rng('far')
    dur = 24
    lowband = noise(dur, ((22, -6), (40, -1), (63, 0), (100, -3), (160, -6), (250, -11), (400, -22), (1000, -50), (9000, -90)), r, 2, 1)
    mid = noise(dur, ((150, -50), (250, -20), (400, -12), (630, -11.5), (1000, -13), (1600, -18), (2500, -26), (4000, -36), (8000, -56), (14000, -80)), r, 2, 1)
    out = lowband * db(2.2 * slow(dur, r, 0.7))[:, None]
    for c in range(2):
        out[:, c] += mid[:, c] * 0.42 * db(3.5 * slow(dur, r, 0.45))
    # Now and then something bigger goes by, three streets off.
    n = secs(dur)
    for at, g, p, f in ((3.1, 0.5, -0.7, 190), (11.4, 0.7, 0.5, 130), (17.9, 0.45, -0.1, 260)):
        k = secs(5.0)
        sh = np.sin(np.linspace(0, np.pi, k)) ** 3
        wrap_add(out, pan(bp(r.normal(size=k), f * 0.55, f * 2.2, 1) * sh, p) / 0.35, secs(at), g)
    return out


@loop('city/near', group='bed', br=72, sr=44100)
def near():
    """Two busy streets away by day: rolling tyres, engines smeared together, nothing you can point at."""
    r = rng('near')
    dur = 20
    out = np.zeros((secs(dur), 2))
    for _ in range(64):
        k = secs(r.uniform(3.5, 7))
        sh = np.sin(np.linspace(0, np.pi, k)) ** 2
        c = r.uniform(450, 900)
        ev = bp(r.normal(size=k), c * 0.45, c * 1.8, 2) * sh + 1.3 * bp(r.normal(size=k), 60, 190, 1) * sh ** 1.5
        p = np.linspace(-0.9, 0.9, k) * r.choice([-1, 1]) * r.uniform(0.3, 1)
        wrap_add(out, pan(ev, p), r.integers(0, len(out)), r.uniform(0.35, 1))
    out = cfilt(out, ((30, -8), (70, 0), (1200, 0), (2500, -6), (5000, -18), (10000, -34)))
    return out / rms(out) + 0.7 * noise(dur, FAR, r, 2, 1)


@shot('sky/jet', group='sky', br=40, sr=24000, rate=24000)
def jet():
    """A late one into Heathrow, three thousand feet over the river. The slow comb in it is its own echo off the street."""
    r = rng('jet')
    dur = 30
    n = secs(dur)
    t = np.arange(n) / SR
    x = noise(dur, ((25, -12), (50, -2), (90, 0), (200, -3), (450, -7), (900, -15), (2000, -30), (5000, -60)), r, 2, 0.6)
    whine = np.sin(2 * np.pi * np.cumsum(760 - 260 / (1 + np.exp(-(t - 15) / 2.2))) / SR) * 0.05
    u = (t - 15) / 7
    lag = (0.0012 + 0.0055 / (1 + u * u)) * SR
    i = np.arange(n) - lag
    out = np.stack([x[:, c] + 0.6 * np.interp(i, np.arange(n), x[:, c]) for c in range(2)], 1)
    level = 1 / (1 + ((t - 14.5) / np.where(t < 14.5, 5.0, 7.5)) ** 2)
    return fades((out + whine[:, None]) * (level * db(1.6 * slow(dur, r, 1.2)))[:, None], 3.0, 5.0)


@loop('sky/helicopter', group='sky', br=64, sr=32000)
def helicopter():
    """The police one: four blades at 26 beats a second, a ducted tail with a whirr in it."""
    r = rng('helicopter')
    dur = 6
    n = secs(dur)
    beats = round(26.3 * dur)
    slap = np.zeros(n)
    k = np.arange(secs(0.03)) / SR
    shape = np.exp(-((k - 0.004) / 0.0013) ** 2) - 0.75 * np.exp(-((k - 0.0085) / 0.0026) ** 2)
    each = [1.0, 0.86, 0.95, 0.8]
    for b in range(beats):
        wrap_add(slap, shape, b / beats * n, each[b % 4] * r.uniform(0.92, 1.08))
    slap = cfilt(slap, ((12, -20), (24, -2), (60, 0), (150, -1), (320, -6), (700, -16), (1500, -30), (5000, -60)))
    gate = 0.45 + 0.55 * cconv(np.bincount((np.arange(beats) / beats * n).astype(int), minlength=n).astype(float), np.hanning(secs(0.022)))
    wash = noise(dur, ((80, -8), (250, 0), (700, -3), (1600, -9), (4000, -22), (9000, -44)), r) * gate
    t = np.arange(n) / n
    tail = sum(db(a) * np.sin(2 * np.pi * round(f * dur) * t + r.random() * 6) for f, a in ((119.4, -6), (179.1, -4), (238.8, -7), (597, 0), (656.7, -3), (537.3, -4), (1194, -10)))
    return slap / rms(slap) + 0.75 * wash + 0.32 * tail / rms(tail) * (1 + 0.2 * slow(dur, r, 4))


# ---------------------------------------------------------------- crossings and roadworks

@loop('street/crossing', group='street', br=48)
def crossing():
    """The bleep of a green man."""
    r = rng('crossing')
    dur = 2.0
    out = np.zeros(secs(dur))
    for i in range(16):
        t = t_axis(0.062)
        y = np.sin(2 * np.pi * 1880 * t) + 0.22 * np.sin(2 * np.pi * 3760 * t + 1) + 0.1 * np.sin(2 * np.pi * 5640 * t)
        wrap_add(out, fades(y, 0.004, 0.012), secs(i * dur / 16), 1.0)
    return peak(out, 1880, 1, 0)


@loop('street/reverse', group='street', br=48)
def reverse():
    """The hushing kind of reversing alarm, which is what London lorries have now."""
    r = rng('reverse')
    dur = 4.0
    out = np.zeros(secs(dur))
    for i in range(4):
        k = secs(0.42)
        y = bp(r.normal(size=k), 700, 4200, 1)
        wrap_add(out, fades(y, 0.008, 0.03), secs(i))
    return out


@loop('street/drill', group='street', br=72)
def drill():
    """A breaker on concrete, 24 blows a second, with rests."""
    r = rng('drill')
    dur = 12
    n = secs(dur)
    out = np.zeros(n)
    on = ((0.3, 3.2), (4.4, 7.9), (9.0, 10.6))
    for a, b in on:
        at = a
        while at < b:
            k = np.zeros(secs(0.12))
            k[:12] = np.hanning(12)
            steel = r.uniform(0.985, 1.015)
            y = ring(k, [(1480 * steel, 0.05, 0), (2310 * steel, 0.04, -1), (3720 * steel, 0.03, -4), (5300, 0.015, -9), (640, 0.03, -2), (210, 0.05, 0), (96, 0.06, 1)])
            y += 0.4 * np.max(np.abs(y)) * bp(r.normal(size=len(k)) * np.exp(-np.arange(len(k)) / (0.006 * SR)), 300, 5000, 1)
            wrap_add(out, y / np.max(np.abs(y)), secs(at), r.uniform(0.75, 1.0))
            at += 1 / 24 * r.uniform(0.985, 1.015) * (1.5 if at < a + 0.12 else 1)
    comp = noise(dur, ((50, -4), (110, 0), (300, -6), (900, -12), (3000, -24), (9000, -44)), r) * (1 + 0.3 * np.sin(2 * np.pi * round(31 * dur) * np.arange(n) / n))
    return out / rms(out) + 0.28 * comp


@loop('street/generator', group='street', br=48, sr=32000)
def generator():
    r = rng('generator')
    from engines import DIESEL, clatter, exhaust
    y, at, g = exhaust(3, 1500, 6, r, 0.0018, ((75, 4, 4), (150, 4, 3), (300, 3, 0)), 600, 0.12, 0.05)
    return y + 0.45 * clatter(len(y), at, g, r, DIESEL, rough=0.15)


# ---------------------------------------------------------------- stations

HALL = room(3.4, 3.2, rng('hall'), 0.02, ((60, -4), (200, 0), (1500, 0), (4000, -7), (10000, -24)), 2, ((0.041, 0.12), (0.073, 0.09), (0.12, 0.06)))


def chime_note(f, dur, t60=1.6):
    t = t_axis(dur)
    return (np.sin(2 * np.pi * f * t) + 0.32 * np.sin(2 * np.pi * 2 * f * t + 0.3) + 0.12 * np.sin(2 * np.pi * 3.01 * f * t) + 0.06 * np.sin(2 * np.pi * 5.4 * f * t)) * 10 ** (-3 * t / t60) * np.minimum(1, t / 0.004)


@many('shot', 'station/chime', 2, group='station', br=64)
def station_chime(i):
    """Bing bong, down a hall the size of a cathedral."""
    r = rng(f'chime{i}')
    y = np.zeros(secs(2.4))
    for at, f in (((0, 784), (0.62, 622)), ((0, 587), (0.34, 740), (0.68, 880)))[i]:
        add(y, chime_note(f, 1.6), secs(at), 0.8)
    y = bp(y, 320, 4200, 1)
    return fades(wet(y, HALL, 0.55)[:secs(4.6)], 0.002, 1.2)


@shot('station/train', group='station', br=64)
def train_over():
    """A train going over the arches above your head."""
    r = rng('train')
    dur = 13
    n = secs(dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    speed, bogie = 11.0, 14.2
    at = 1.6
    k = np.zeros(secs(0.5))
    m = secs(0.007)
    k[:m] = np.hanning(m)
    joint = ring(k, [(37, 0.4, 2), (54, 0.32, 3), (81, 0.24, 2), (118, 0.18, 0), (196, 0.12, -4), (355, 0.08, -8), (720, 0.05, -12), (1500, 0.03, -17)])
    joint /= np.max(np.abs(joint))
    for car in range(8):
        for off in (0, 2.6, bogie, bogie + 2.6):
            when = at + (car * 20 + off) / speed
            d = 1 / (1 + ((when - 6.4) / 3.2) ** 2)
            add(out, pan(joint * r.uniform(0.8, 1.1), np.clip((when - 6.4) / 6, -0.8, 0.8)), secs(when), 0.25 + 0.85 * d)
    lvl = 1 / (1 + ((t - 6.4) / 2.7) ** 2)
    roll = noise(dur, ((25, -4), (55, 0), (120, -3), (300, -9), (700, -13), (1600, -20), (4000, -32), (9000, -50)), r, 2, 0.9) * lvl[:, None]
    squeal = bp(r.normal(size=n), 2100, 2900, 2) * lvl ** 3 * 0.05
    y = out / np.max(np.abs(out)) + roll * 0.32 + squeal[:, None]
    return fades(wet(y, room(1.6, 1.5, r, 0.01), 0.35)[:n], 0.8, 2.0)


@loop('station/tube', group='station', br=48, sr=24000, rate=24000)
def tube():
    """A Tube train under the road, felt more than heard, and the warm fan that never stops."""
    r = rng('tube')
    dur = 22
    n = secs(dur)
    t = np.arange(n) / SR
    fan = noise(dur, ((40, -10), (90, 0), (180, -2), (420, -8), (900, -16), (2500, -34), (6000, -60)), r, 2, 0.7)
    lvl = np.exp(-((t - 11) / 3.6) ** 2)
    low = noise(dur, ((18, -4), (32, 0), (55, -2), (90, -9), (200, -24), (800, -60)), r, 2, 0.4) * lvl[:, None]
    k = np.zeros(secs(0.35))
    k[:200] = np.hanning(200)
    thud = ring(k, [(28, 0.25, 0), (43, 0.2, 0), (64, 0.12, -5)])
    beat = np.zeros((n, 2))
    for i in range(34):
        when = 4 + i * 0.41 + (0.13 if i % 2 else 0)
        wrap_add(beat, pan(thud / np.max(np.abs(thud)), 0), secs(when), np.exp(-((when - 11) / 3.6) ** 2))
    return 0.45 * fan + 1.6 * low + 0.9 * beat


# ---------------------------------------------------------------- the river

@shot('river/horn', group='river', br=48, sr=32000)
def ship_horn():
    """Something large, downriver, in the fog."""
    r = rng('ship')
    dur = 7.5
    t = t_axis(dur)
    y = np.zeros(len(t))
    for f, a in ((98.6, 1.0), (124.1, 0.75)):
        ph = 2 * np.pi * np.cumsum(f * (1 - 0.02 * np.exp(-t / 0.25))) / SR
        y += a * sum(np.sin(k * ph + r.random() * 6) * db(-3.2 * np.log2(k) - max(0, k - 7) * 1.6) for k in range(1, 18))
    y *= np.minimum(1, t / 0.35) * np.where(t < 3.4, 1, np.exp(-(t - 3.4) / 0.16))
    y += 0.06 * rms(y) * bp(r.normal(size=len(t)), 200, 900, 1) * (t < 3.4)
    h = room(4.2, 4.6, r, 0.12, ((40, 0), (200, 0), (700, -8), (2000, -22), (6000, -50)), 2, ((0.4, 0.25), (0.71, 0.14), (1.24, 0.1)))
    return fades(wet(lp(y, 900, 1), h, 0.9)[:secs(dur)], 0.05, 2.0)


@loop('river/boat', group='river', br=56, sr=32000)
def boat():
    """A tug with a string of rubbish barges."""
    r = rng('boat')
    from engines import clatter, exhaust
    y, at, g = exhaust(6, 420, 8, r, 0.006, ((42, 6, 7), (84, 5, 4), (170, 4, 2)), 260, 0.2, 0.1)
    n = len(y)
    k = clatter(n, at, g, r, [(260, 0.04, 0), (520, 0.025, -3), (980, 0.015, -8)], 0.05, 0.25)
    wash = noise(n / SR, ((80, -10), (250, -2), (700, 0), (1800, -5), (5000, -18)), r)[:n]
    return y + 0.3 * k + 0.35 * wash
