"""The small noises of a street: glass, scaffolding, shutters, cages, suitcases, heels, a fountain, parrots.

Each is built from the thing itself. Steel tubes ring at the notes of a free bar, glass rings high and short, wheels knock at every joint.
"""
import numpy as np

from cab import tap
from dsp import SR, add, bp, cfilt, db, env, fades, hp, lp, noise, pan, ring, rms, rng, room, secs, slow, t_axis, wet, wrap_add
from kit import loop, many, shot
from weather import stream


def walk(y, p0, p1, near=0.5, dip=0.5):
    """Something small going past: from one side to the other, loudest on the way."""
    u = np.arange(len(y)) / len(y)
    g = (1 / (1 + ((u - near) / dip) ** 2)) * np.minimum(1, np.minimum(u, 1 - u) * 9)
    a = (p0 + (p1 - p0) * u + 1) * np.pi / 4
    return np.stack([y * g * np.cos(a), y * g * np.sin(a)], 1)


def strike(r, dur, parts, push=0.0004, hiss=0.1, band=(2500, 11000)):
    return tap(r, dur, parts, push, hiss, band, 0.0016)


def glass(r, f, t=0.09):
    """A bottle, a tumbler or a bit of either."""
    return [(f, t, 0), (f * r.uniform(1.52, 1.62), t * 0.8, -3), (f * r.uniform(2.3, 2.5), t * 0.6, -6), (f * r.uniform(3.2, 3.5), t * 0.4, -11)]


# ---------------------------------------------------------------- water

@loop('water/fountain', group='river', br=80)
def fountain():
    """Trafalgar Square on a quiet morning."""
    r = rng('fountain')
    drops = stream(10, 1500, 0.4, 10, r, 2.2, 0.08, 0.85, 0.08)
    wash = noise(10, ((90, -22), (250, -10), (600, -3), (1500, 0), (3500, -3), (7000, -10), (14000, -26)), r, 2, 1) * db(1.5 * slow(10, r, 3))[:, None]
    low = noise(10, ((60, -8), (140, 0), (320, -3), (900, -20)), r, 2, 0.8)
    return 0.75 * drops + 1.1 * wash + 0.35 * low


# ---------------------------------------------------------------- plates, bottles

@many('shot', 'street/cutlery', 4, group='street', br=64)
def cutlery(i):
    """A fork, a plate, a glass put down. Somebody else's dinner."""
    r = rng(f'cutlery{i}')
    y = np.zeros(secs(1.5))
    at = 0.02
    while at < 1.15:
        k = r.random()
        if k < 0.45:
            f = r.uniform(1900, 3400)  # china
            ev = strike(r, 0.25, [(f, 0.12, 0), (f * 1.83, 0.09, -4), (f * 2.77, 0.06, -8), (r.uniform(500, 800), 0.03, -8)], hiss=0.06)
        elif k < 0.8:
            f = r.uniform(3300, 6200)  # steel
            ev = strike(r, 0.2, [(f, 0.09, 0), (f * 1.41, 0.07, -3), (f * 2.02, 0.05, -7)], 0.0003)
        else:
            ev = strike(r, 0.4, glass(r, r.uniform(2100, 3000), 0.25), hiss=0.04)
        add(y, ev, secs(at), r.uniform(0.25, 1))
        at += r.choice([0.05, 0.09, 0.2, 0.34]) * r.uniform(0.8, 1.3)
    return fades(y, 0.0005, 0.2)


@many('shot', 'street/bottles', 3, group='street', br=80)
def bottles(i):
    """The empties going into the bin behind a bar: the real sound of midnight in Soho."""
    r = rng(f'bottles{i}')
    dur = 2.9
    y = np.zeros((secs(dur), 2))
    n = [130, 190, 260][i]
    for _ in range(n):
        at = 0.06 + r.beta(1.5, 2.6) * (dur - 0.9)
        whole = r.random() < 0.45
        f = r.uniform(1500, 3200) if whole else r.uniform(3200, 8800)
        ev = strike(r, 0.24, glass(r, f, r.uniform(0.05, 0.12) if whole else r.uniform(0.02, 0.07)), 0.0003, 0.16)
        add(y, pan(ev, r.uniform(-0.45, 0.45)), secs(at), r.random() ** 1.7 + 0.08)
    for at in np.sort(r.random(6)) * 1.4 + 0.1:  # The bin itself.
        add(y, pan(tap(r, 0.35, [(92, 0.12, 0), (171, 0.1, -1), (298, 0.07, -4), (560, 0.05, -8)], 0.004), 0), secs(at), 0.42 * r.uniform(0.4, 1))
    crush = bp(r.normal(size=len(y)), 2200, 9500, 1) * env(dur, ((0, 0), (0.15, 0.5), (0.7, 1), (1.5, 0.35), (dur, 0)), 1.5)
    y += 0.12 * (crush / np.max(np.abs(crush)))[:, None] * np.max(np.abs(y))
    return fades(wet(np.tanh(y * 0.6), room(0.5, 0.45, r, 0.006), 0.12)[:secs(dur)], 0.001, 0.4)


# ---------------------------------------------------------------- steel

def tube(r, metres, t60=0.7, hard=1.0):
    """A scaffolding pole: a free bar, so its notes go as 1, 2.76, 5.4, 8.9, 13.3 and on."""
    f1 = 285 / metres ** 2
    out = []
    for k, m in enumerate((1, 2.757, 5.404, 8.933, 13.344, 18.638, 24.814, 31.873, 39.81, 48.63, 58.34, 68.92, 80.4, 92.7)):
        f = f1 * m * r.uniform(0.995, 1.005)
        if 140 < f < 9000:
            out.append((f, t60 * (900 / f) ** 0.35 * r.uniform(0.7, 1.2), -0.6 * k * (2 - hard) + r.uniform(-4, 2)))
    return out


@many('shot', 'street/poles', 4, group='street', br=72)
def poles(i):
    """Scaffolders. One throws, one catches."""
    r = rng(f'poles{i}')
    dur = 2.2
    y = np.zeros((secs(dur), 2))
    l = r.uniform(1.8, 3.4)
    for at, g, t in ([(0.03, 1, 0.9)], [(0.02, 0.8, 0.35), (0.3, 1, 0.8)], [(0.02, 0.6, 0.25), (0.13, 0.5, 0.2), (0.52, 1, 0.9)], [(0.02, 1, 0.3), (0.21, 0.7, 0.3), (0.37, 0.8, 0.3), (0.6, 0.5, 0.7)])[i]:
        ev = tap(r, 1.5, tube(r, l * r.uniform(0.9, 1.1), t), 0.0005, 0.12, (1500, 7000), 0.002)
        add(y, pan(ev, r.uniform(-0.3, 0.3)), secs(at), g)
        add(y, pan(tap(r, 0.2, [(150, 0.05, 0), (310, 0.04, -3), (700, 0.02, -8)], 0.002), 0), secs(at), 0.35 * g)
    return fades(wet(y, room(0.7, 0.6, r, 0.02), 0.2)[:secs(dur)], 0.0005, 0.6)


@many('shot', 'street/shutter', 2, group='street', br=80)
def shutter(i):
    """A shop opening, or shutting: two hundredweight of slats going over a roller."""
    r = rng(f'shutter{i}')
    dur = 2.7
    y = np.zeros(secs(dur + 0.4))
    at, k = 0.05, 0
    while at < dur - 0.3:
        u = at / dur
        rate = (30 - 13 * u) if i == 0 else (17 + 16 * u)
        ev = tap(r, 0.11, [(r.uniform(330, 380), 0.05, -3), (r.uniform(680, 760), 0.045, 0), (r.uniform(1250, 1450), 0.035, -1), (r.uniform(2300, 2700), 0.025, -4), (r.uniform(3900, 4600), 0.015, -9)], 0.0008, 0.25, (900, 7000), 0.004)
        add(y, ev, secs(at), r.uniform(0.5, 1) * (1 if k % 4 else 1.35))
        at += 1 / (rate * r.uniform(0.88, 1.12))
        k += 1
    n = len(y)
    y += 0.25 * np.max(np.abs(y)) * bp(r.normal(size=n), 180, 1600, 1) * env(n / SR, ((0, 0), (0.1, 0.7), (dur - 0.3, 1), (dur, 0)), 1) / 3
    add(y, tap(r, 0.4, [(78, 0.15, 0), (133, 0.12, 0), (246, 0.09, -2), (520, 0.06, -5), (1100, 0.04, -8), (2300, 0.02, -12)], 0.004, 0.2, (500, 5000), 0.01), secs(dur - 0.22), 2.2)
    return fades(wet(y, room(0.8, 0.7, r, 0.015), 0.22)[:n], 0.002, 0.3)


@many('shot', 'street/cage', 2, group='street', br=72)
def cage(i):
    """A roll cage of milk or beer over paving stones."""
    r = rng(f'cage{i}')
    dur = 4.2
    y = np.zeros(secs(dur))
    step = 0.4 / (1.25 + 0.2 * i)
    at = 0.05
    while at < dur - 0.2:
        for lag in (0, 0.47 * step):  # Front wheels, back wheels.
            add(y, tap(r, 0.2, [(118, 0.07, -2), (236, 0.06, 0), (415, 0.05, 0), (890, 0.035, -3), (1750, 0.03, -5)], 0.0016, 0.2, (800, 6000), 0.004), secs(at + lag), r.uniform(0.5, 1))
            for _ in range(int(r.integers(3, 9))):
                f = r.uniform(1300, 5600)
                add(y, tap(r, 0.12, [(f, 0.06, 0), (f * 1.34, 0.05, -2), (f * 1.9, 0.03, -6)], 0.0003), secs(at + lag + abs(r.normal(0, 0.03))), 0.32 * r.random() ** 1.5)
        at += step * r.uniform(0.93, 1.07)
    y += 0.3 * bp(r.normal(size=len(y)), 160, 900, 1)
    return walk(y, *((-0.7, 0.4), (0.7, -0.4))[i])


# ---------------------------------------------------------------- feet and wheels

@many('shot', 'street/suitcase', 2, group='street', br=72)
def suitcase(i):
    """Little hard wheels, all the way to Paddington."""
    r = rng(f'suitcase{i}')
    dur = 4.4
    n = secs(dur)
    t = np.arange(n) / SR
    speed, slab = 1.35 + 0.15 * i, 0.6
    roll = bp(r.normal(size=n), 260, 2600, 1) * (1 + 0.35 * np.sin(2 * np.pi * 11 * t)) * db(2.5 * slow(dur, r, 9))
    y = 0.55 * roll / rms(roll) * 0.09
    at = 0.1
    while at < dur - 0.1:
        for lag, g in ((0, 1), (0.018, 0.7), (0.11, 0.6)):
            add(y, tap(r, 0.1, [(420, 0.03, 0), (910, 0.024, -1), (1650, 0.016, -4), (190, 0.04, -3)], 0.0012, 0.2, (900, 6000), 0.003), secs(at + lag), 0.8 * g * r.uniform(0.6, 1))
        at += slab / speed * r.uniform(0.98, 1.02)
    return walk(y, *((-0.8, 0.5), (0.8, -0.5))[i])


@many('shot', 'street/heels', 3, group='street', br=64)
def heels(i):
    """Somebody walking home. Heel, toe."""
    r = rng(f'heels{i}')
    dur = 4.6
    y = np.zeros(secs(dur))
    step = [0.5, 0.56, 0.47][i]
    at = 0.06
    foot = 0
    while at < dur - 0.3:
        g = r.uniform(0.75, 1) * (1 if foot else 0.88)
        f = (1.0, 1.07)[foot] * r.uniform(0.98, 1.02)
        add(y, tap(r, 0.12, [(205 * f, 0.03, -4), (980 * f, 0.02, 0), (1720 * f, 0.016, 0), (2900 * f, 0.011, -3), (4600 * f, 0.007, -8)], 0.0006, 0.16, (1500, 8000), 0.002), secs(at), g)
        add(y, bp(r.normal(size=secs(0.05)) * np.hanning(secs(0.05)), 500, 3800, 1), secs(at + 0.085), 0.09 * g)
        at += step * r.uniform(0.97, 1.03)
        foot ^= 1
    y = walk(y, *((-0.6, 0.5), (0.7, -0.2), (0.2, -0.8))[i])
    return fades(wet(y, room(0.9, 0.8, r, 0.022, early=((0.031, 0.18), (0.052, 0.12))), 0.24)[:secs(dur)], 0.001, 0.5)


@shot('street/alarm', group='street', br=56)
def alarm():
    """Nobody has ever gone to see."""
    dur = 9.0
    t = t_axis(dur)
    y = np.zeros(len(t))
    at = 0.0
    parts = [(1.5, lambda u: 900 + 700 * ((u * 6) % 1)), (1.5, lambda u: np.where((u * 8) % 2 < 1, 1180, 880)), (1.5, lambda u: 1500 - 600 * ((u * 3) % 1))] * 2
    ph = 0.0
    for d, f in parts:
        n = secs(d)
        fr = np.asarray(f(np.arange(n) / SR), float) * np.ones(n)
        p = ph + 2 * np.pi * np.cumsum(fr) / SR
        add(y, np.tanh(2.2 * np.sin(p)) + 0.3 * np.sin(2 * p), secs(at))
        ph = p[-1]
        at += d
    return fades(bp(y, 700, 3800, 1), 0.02, 0.4)


# ---------------------------------------------------------------- parrots

@many('shot', 'bird/parakeet', 4, group='birds', br=56)
def parakeet(i):
    """Ring-necked, green, from nobody knows where. Hyde Park belongs to them."""
    r = rng(f'parakeet{i}')
    y = np.zeros(secs([0.34, 0.6, 0.3, 0.75][i]))
    for at in ([0.01], [0.01, 0.3], [0.01], [0.01, 0.24, 0.46])[i]:
        d = r.uniform(0.12, 0.17)
        t = t_axis(d)
        u = t / d
        f = r.uniform(1450, 1750) * (0.86 + 0.5 * np.sin(np.pi * np.clip(u * 1.25, 0, 1)) ** 1.4 - 0.12 * u) * (1 + 0.012 * lp(r.normal(size=len(t)), 160) * 20)
        ph = 2 * np.pi * np.cumsum(f) / SR
        rough = 1 + 0.5 * np.sin(2 * np.pi * np.cumsum(np.full(len(t), r.uniform(150, 210))) / SR)
        ev = (0.45 * np.sin(ph) + np.sin(2 * ph + 0.7) + 0.75 * np.sin(3 * ph + 1.3) + 0.35 * np.sin(4 * ph) + 0.14 * np.sin(5 * ph)) * rough
        ev += 0.35 * bp(r.normal(size=len(t)), 2200, 6500, 1)
        add(y, np.tanh(1.3 * ev) * np.sin(np.pi * np.clip(u, 0, 1)) ** 0.5, secs(at), r.uniform(0.75, 1))
    return fades(hp(y, 900, 2), 0.004, 0.05)
