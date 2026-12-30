"""Rain, water, thunder and wind, from the physics.

Rain: drop sizes follow Marshall and Palmer (1948), fall speeds Atlas (1973); each drop hits with a force that goes with its
momentum and lasts about its width over its speed, and rings whatever it lands on.
Water: van den Doel's bubble model (2005). Thunder and the river are recordings, in recorded.py.
"""
import numpy as np

from dsp import SR, add, bp, cconv, cfilt, db, fades, noise, pan, ring, rms, rng, secs, slow, t_axis, wrap_add
from kit import loop, many, shot

FALL = lambda d: np.maximum(0.3, 9.65 - 10.3 * np.exp(-0.6 * d))  # m/s for a diameter in mm


def drops(mm_per_hour, area, dur, r, smallest=0.9):
    """(times, diameters) of the drops that land on `area` square metres."""
    lam = 4.1 * mm_per_hour ** -0.21
    d = np.arange(smallest, 6.0, 0.02)
    flux = 8000 * np.exp(-lam * d) * FALL(d) * 0.02 * area  # per second
    n = r.poisson(flux.sum() * dur)
    return r.random(n) * dur, r.choice(d, n, p=flux / flux.sum()) + r.random(n) * 0.02


def shower(dur, mm_per_hour, area, surface, r, variants=26, gust=1.5):
    """Endless rain. `surface(size class 0..2, r)` returns the stereo sound of one drop on that surface."""
    at, d = drops(mm_per_hour, area, dur, r)
    # Gusts thin the rain out and pile it up.
    g = db(slow(dur, r, 0.6, gust))
    keep = r.random(len(at)) < g[np.minimum((at * SR).astype(int), len(g) - 1)] / g.max()
    at, d = at[keep], d[keep]
    push = (d ** 3 * FALL(d)) ** 0.8  # ears, steel and microphones all squash the biggest
    cls, who = np.digitize(d, [1.7, 3.0]), r.integers(0, variants, len(d))
    out = np.zeros((secs(dur), 2))
    for c in range(3):
        for v in range(variants):
            mine = (cls == c) & (who == v)
            train = np.zeros(len(out))
            np.add.at(train, (at[mine] * SR).astype(int) % len(out), push[mine] * r.uniform(0.6, 1.4, mine.sum()))
            out += cconv(train, surface(c, r))
    return out / rms(out)


def on_roof(glass=0.0, headliner=1.0):
    """Drops on a steel roof with damping pads, heard from the seat below."""
    def one(c, r):
        d = [1.3, 2.3, 3.6][c]
        contact = 1000 * d / FALL(d) / 1e6 * 1.0
        n = secs(0.09)
        k = max(3, int(contact * SR * 1.6))
        hit = np.zeros(n)
        hit[:k] = np.hanning(k + 2)[1:-1] / k * 12
        hit[:k] *= r.uniform(0.7, 1.0)
        modes = [(f, r.uniform(0.018, 0.055) * (400 / f) ** 0.25, -9 * np.log2(max(f, 260) / 260) / 2 + r.uniform(-7, 3)) for f in 165 * 2 ** np.sort(r.uniform(0, 3.6, 11))]
        y = ring(hit, modes)
        tick = bp(r.normal(size=n) * np.exp(-np.arange(n) / (0.0011 * SR)), 1800, 7500) * db(-25 + 8 * glass - 5 * headliner)
        if glass:
            y = y * (1 - 0.6 * glass) + glass * ring(hit, [(f, r.uniform(0.008, 0.02), r.uniform(-8, 0)) for f in r.uniform(900, 4200, 7)]) * 1.3
        return pan(fades(y + tick, 0.0002, 0.02), r.uniform(-0.95, 0.95))
    return one


def on_ground(near=1.0, puddles=0.5):
    """Drops on wet paving: a tiny slap, and now and then a bubble that sings."""
    def one(c, r):
        n = secs(0.05)
        tau = [0.0006, 0.0011, 0.002][c]
        y = r.normal(size=n) * np.exp(-np.arange(n) / (tau * SR))
        y = bp(y, [900, 600, 380][c], [13000, 9500, 7000][c], 1)
        if r.random() < puddles:
            y += bubble([0.45, 0.8, 1.5][c] * r.uniform(0.7, 1.5), 0.05, 0.12)[:n] * r.uniform(0.2, 0.7) * np.max(np.abs(y))
        return pan(fades(y, 0.0002, 0.01), r.uniform(-1, 1) * near)
    return one


# ---------------------------------------------------------------- bubbles

def bubble(radius_mm, dur, rise=0.1):
    """One bubble ringing under water: about 3 kHz for a millimetre, rising as it nears the surface."""
    a = radius_mm / 1000
    f0, damp = 3.0 / a, 0.13 / a + 0.0072 * a ** -1.5
    t = t_axis(dur)
    s = rise * damp
    y = np.sin(2 * np.pi * f0 * (t + s * t * t / 2)) * np.exp(-damp * t)
    y[f0 * (1 + s * t) > SR * 0.4] = 0
    return y


def stream(dur, rate, small, big, r, lean=1.6, rise=0.08, spread=0.8, keep=0.12):
    """Running water: `rate` bubbles a second between two sizes in mm, mostly small."""
    out = np.zeros((secs(dur), 2))
    for _ in range(r.poisson(rate * dur)):
        a = small * (big / small) ** (r.random() ** lean)
        amp = (a / big) ** 0.6 * r.random() ** 2
        ev = bubble(a, min(keep * 4, 0.02 + a * 0.02), rise * (r.random() < 0.6))
        wrap_add(out, pan(fades(ev, 0.0008, 0.004), r.uniform(-spread, spread)), r.integers(0, len(out)), amp)
    return out / rms(out)


# ---------------------------------------------------------------- rain sounds

@loop('rain/roof-light', group='rain', br=80)
def roof_light():
    r = rng('roof-light')
    x = shower(14, 1.6, 5.4, on_roof(0.25), r, gust=2.2) + 0.1 * noise(14, ((60, -20), (300, 0), (900, -6), (3000, -18), (9000, -34)), r, 2)
    return cfilt(x, ((40, -26), (110, -6), (250, 0), (1000, 0), (4000, -2), (12000, -8)))


@loop('rain/roof-mid', group='rain', br=80)
def roof_mid():
    r = rng('roof-mid')
    x = shower(11, 9, 5.4, on_roof(0.2), r, gust=1.8) + 0.16 * noise(11, ((60, -16), (300, 0), (900, -5), (3000, -16), (9000, -32)), r, 2)
    return cfilt(x, ((40, -22), (90, -5), (250, 0), (1200, 0), (4000, -3), (12000, -10)))


@loop('rain/roof-heavy', group='rain', br=80)
def roof_heavy():
    r = rng('roof-heavy')
    x = shower(10, 48, 5.4, on_roof(0.15), r, gust=1.6) + 0.22 * noise(10, ((60, -10), (240, 0), (900, -5), (3000, -14), (9000, -30)), r, 2)
    return cfilt(x, ((40, -16), (90, -2), (250, 0), (1200, 0), (4000, -4), (12000, -12)))


@loop('rain/glass', group='rain', br=80)
def rain_glass():
    """Drops on the windscreen, from the driver's seat."""
    r = rng('rain-glass')
    return cfilt(shower(9, 7, 1.3, on_roof(0.95, 0.2), r, gust=2.5), ((90, -20), (400, -4), (1200, 0), (5000, -2), (12000, -9)))


@loop('rain/street-light', group='rain', br=88)
def street_light():
    r = rng('street-light')
    near = shower(12, 1.8, 9, on_ground(1.0, 0.35), r, gust=2)
    far = noise(12, ((60, -26), (200, -9), (600, -2), (1500, 0), (3000, -3), (6000, -9), (12000, -17), (18000, -30)), r, 2)
    return cfilt(near * 0.5 + far * 0.7, ((60, 0), (1500, 0), (4000, -2.5), (8000, -7), (16000, -15)))


@loop('rain/street-heavy', group='rain', br=88)
def street_heavy():
    r = rng('street-heavy')
    near = shower(11, 30, 7, on_ground(1.0, 0.6), r, gust=1.6)
    far = noise(11, ((60, -16), (150, -6), (350, -1), (900, 0), (1800, -2.5), (3500, -7), (7000, -13), (12000, -20), (18000, -32)), r, 2)
    return cfilt(near * 0.4 + far * 0.95, ((60, 0), (2500, 0), (6000, -2), (12000, -7), (18000, -14)))


@loop('rain/gutter', group='rain', br=64)
def gutter():
    """A downpipe running into a drain at the kerb."""
    r = rng('gutter')
    x = stream(9, 760, 0.7, 11, r, 1.15, 0.06, 0.35)
    hiss = noise(9, ((150, -14), (500, -2), (1400, 0), (4000, -8), (12000, -22)), r, 2, 0.3) * db(slow(9, r, 3, 2))[:, None]
    pipe = cfilt(x, ((100, -8), (180, 4), (260, -2), (420, 5), (640, -3), (900, 2), (3000, -4), (9000, -12)))
    return (pipe + 0.35 * hiss).mean(1)


@many('shot', 'rain/drip', 5, group='rain')
def drip(i):
    """After the rain, off an awning into a puddle."""
    r = rng(f'drip{i}')
    y = np.zeros(secs(0.32))
    add(y, bp(r.normal(size=secs(0.004)) * np.hanning(secs(0.004)), 1500, 9000), 0, 0.35)
    add(y, fades(bubble(r.uniform(1.4, 3.4), 0.2, 0.14), 0.001, 0.02), secs(r.uniform(0.008, 0.024)), 1.0)
    if r.random() < 0.6:
        add(y, fades(bubble(r.uniform(0.8, 1.6), 0.1, 0.12), 0.001, 0.02), secs(r.uniform(0.04, 0.09)), 0.35)
    return fades(y, 0.0005, 0.05)


@many('shot', 'rain/blow', 3, group='rain', br=80)
def tree_drops(i):
    """A gust shakes the wet plane trees over the roof."""
    r = rng(f'treedrops{i}')
    n = secs(1.6)
    out = np.zeros((n, 2))
    one = on_roof(0.2)
    shape = [(0, 0), (0.12, 1), (0.35, 0.55), (0.9, 0.18), (1.5, 0)]
    t = r.random(150) * 1.45
    for at in t[r.random(150) < np.interp(t, *zip(*shape))]:
        add(out, one(int(r.integers(1, 3)), r), secs(at), r.uniform(0.3, 1.0))
    return fades(out, 0.001, 0.1)


# ---------------------------------------------------------------- wind

@loop('wind/rush', group='wind', br=64)
def wind_rush():
    """Air over the body: what speed sounds like. The engine closes and opens it with a filter."""
    r = rng('wind-rush')
    x = noise(10, ((25, -2), (60, 0), (150, -3), (400, -9), (1000, -15), (3000, -23), (8000, -33), (16000, -46)), r, 2, 0.9)
    return x * db(slow(10, r, 4, 1.4))[:, None]


@loop('wind/street', group='wind', br=64)
def wind_street():
    """Gusts round corners and over parapets."""
    r = rng('wind-street')
    dur = 18
    body = noise(dur, ((30, -8), (90, -1), (220, 0), (500, -4), (1100, -12), (3000, -26), (9000, -44)), r, 2, 1.0)
    g = slow(dur, r, 0.5, 1.0)
    out = body * db(5 * g)[:, None]
    # Edges that whistle: narrow bands that climb with the gust.
    t = np.arange(secs(dur)) / SR
    for k, f in enumerate((270, 410, 640)):
        n = noise(dur, ((100, 0), (1000, 0), (8000, -20)), r)
        wob = slow(dur, r, 0.7, 1.0)
        ph = 2 * np.pi * np.cumsum(f * (1 + 0.16 * g + 0.06 * wob)) / SR
        ph += 2 * np.pi * np.round(ph[-1] / (2 * np.pi)) * t / dur - ph[-1] * t / dur
        env = cfilt(n, ((3, 0), (9, 0), (14, -40), (30, -90)))
        env2 = cfilt(noise(dur, ((100, 0), (1000, 0)), r), ((3, 0), (9, 0), (14, -40), (30, -90)))
        tone = env / rms(env) * np.sin(ph) + env2 / rms(env2) * np.cos(ph)
        out += pan(tone * db(9 * np.minimum(g, 0.75) - 12 - 3 * k), [-0.5, 0.6, 0.1][k]) * 0.8
    return out


@loop('wind/leaves', group='wind', br=80)
def wind_leaves():
    """Plane trees in leaf."""
    r = rng('wind-leaves')
    dur = 14
    out = np.zeros((secs(dur), 2))
    for p in (-0.8, -0.3, 0.25, 0.8):
        g = slow(dur, r, 0.8, 1.0)
        x = noise(dur, ((200, -26), (700, -10), (1800, -2), (3500, 0), (7000, -4), (12000, -12), (18000, -26)), r)
        flutter = 1 + 0.5 * slow(dur, r, 14, 1.0)
        out += pan(x * flutter * db(8 * g - 3), p)
    return out


@loop('snow/hush', group='wind', br=48, sr=24000, rate=24000)
def snow_hush():
    """What is left of a city under snow: a soft, close, woolly quiet."""
    r = rng('snow-hush')
    x = noise(12, ((30, -6), (70, 0), (150, -4), (400, -14), (900, -24), (3000, -42), (9000, -70)), r, 2, 1.0)
    return x * db(slow(12, r, 0.4, 2.0))[:, None]
