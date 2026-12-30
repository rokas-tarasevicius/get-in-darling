"""Sounds that the rides ask for by name. `npm run story -- sounds` lists what the writers want; `cues.ts` says which of these it gets.

Most are jokes, so they have to be the thing they are meant to be at once: a bell in a bag, an egg timer, a till.
"""
import numpy as np
from scipy import signal

from bells import bell
from cab import click, spread, tap
from dsp import SR, add, bp, cfilt, db, env, fades, hp, lp, noise, pan, peak, resample, ring, rms, rng, room, secs, slow, t_axis, wet, wrap_add
from foley import paper
from kit import many, shot
from street import glass, strike, walk
from weather import bubble, stream


# ---------------------------------------------------------------- people humming

def hum(notes, r, bright=0.0, gap=0.35, grit=0.0):
    """Somebody humming with their mouth shut. `notes` is [(seconds, Hz at the start, Hz at the end)], 0 Hz for a breath.

    A throat gives a buzz whose harmonics fall away steeply; a closed mouth and a nose let through a strong low band near 270 Hz, a
    hollow near 700, and a little near 1000 and 2300.
    """
    dur = sum(n[0] for n in notes)
    n = secs(dur) + secs(0.1)
    f, a, air = np.zeros(n), np.zeros(n), np.zeros(n)
    at = 0
    for d, f0, f1 in notes:
        k = secs(d)
        u = np.arange(k) / k
        if f0:
            f[at:at + k] = f0 * (f1 / f0) ** (0.5 - 0.5 * np.cos(np.pi * np.clip(u * 1.15, 0, 1)))
            # Each note leans in and lets go: that is how one tells them apart with a shut mouth.
            a[at:at + k] = (1 - gap * np.exp(-u * d / 0.05) - 0.6 * gap * np.exp(-(1 - u) * d / 0.06)) * (0.86 + 0.14 * np.sin(np.pi * u))
        else:
            air[at:at + k] = np.sin(np.pi * u) ** 1.5
        at += k
    f[f == 0] = np.nan
    ok = ~np.isnan(f)
    f = np.interp(np.arange(n), np.flatnonzero(ok), f[ok])
    f = lp(np.pad(f, (secs(0.2), 0), mode='edge'), 9, 2)[secs(0.2):]  # A voice slides, it does not step.
    t = np.arange(n) / SR
    settle = np.clip(np.convolve(np.abs(np.gradient(f)) < 0.004, np.ones(secs(0.25)) / secs(0.25), 'same'), 0, 1)
    f = f * (1 + 0.011 * settle * np.sin(2 * np.pi * 5.1 * t + 0.6 * slow(n / SR, r, 1)[:n]) + 0.005 * slow(n / SR, r, 9)[:n])
    a = lp(np.pad(a, (secs(0.1), 0)), 16, 1)[secs(0.1):]
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.zeros(n)
    for k in range(1, 26):
        h = k * f
        nose = 9 * np.exp(-((h - 265) / 120) ** 2) - 10 * np.exp(-((h - 720) / 190) ** 2) + (4 + 8 * bright) * np.exp(-((h - 1050) / 190) ** 2) + (3 + 9 * bright) * np.exp(-((h - 2300) / 330) ** 2)
        g = -(10.5 - 3.4 * bright) * np.log2(k) + nose
        y += db(np.where(h < 5200, g, -90)) * np.sin(k * ph + r.random() * 6.28 * (k > 2))
    if grit:  # The cords rattle against each other: a voice pretending to be a machine.
        y *= 1 + grit * signal.square(ph / 2 + 0.3, 0.5) * (0.6 + 0.4 * slow(n / SR, r, 12)[:n])
    y = y / rms(y) * a
    breath = bp(r.normal(size=n), 500, 3200, 1)
    y += 0.012 * breath / rms(breath) * a
    nose_in = bp(r.normal(size=n), 700, 4200, 1)
    return y + 0.045 * nose_in / rms(nose_in) * air


@shot('story/hum-tune', group='story', br=72)
def hum_tune():
    """A closing number, hummed by a man making his tea. Ours: nobody has ever sung it on a stage."""
    r = rng('hum-tune')
    c = 130.8  # C below middle C
    n = lambda s: c * 2 ** (s / 12)
    tune = [(0.42, 7, 7), (0.42, 5, 5), (0.42, 4, 4), (1.1, 9, 9), (0.36, 7, 7), (0.36, 4, 4), (0.22, None, None), (0.4, 5, 5), (0.4, 7, 7), (0.4, 9, 9), (0.4, 12, 12), (0.4, 11, 11), (1.4, 7, 7)]
    y = hum([(d, 0 if a is None else n(a), 0 if a is None else n(b)) for d, a, b in tune], r, 1.25)
    return fades(np.tanh(1.4 * y / np.max(np.abs(y))), 0.03, 0.25)


@shot('story/hum-engine', group='story', br=72)
def hum_engine():
    """The cab makes no noise when it is waiting, so you do: up through three gears and settle."""
    r = rng('hum-engine')
    y = hum([(0.5, 78, 82), (1.05, 84, 158), (0.16, 150, 104), (1.05, 104, 172), (0.16, 164, 112), (0.95, 112, 168), (0.5, 168, 96), (1.1, 96, 80)], r, 0.25, 0.12, 0.42)
    return fades(np.tanh(1.7 * y / np.max(np.abs(y))), 0.06, 0.35)


@many('shot', 'story/hum-hymn', 3, group='story', br=72)
def hum_hymn(i):
    """Pearl, timing a bishop by a hymn. Slow, sure of every note. Ours, though it has been to church."""
    r = rng(f'hum-hymn{i}')
    n = lambda s: 220.0 * 2 ** (s / 12)  # A below middle C is where she lives.
    long = 0.62
    lines = [
        [(long, 0), (long, 5), (long, 9), (long, 7), (long * 1.9, 5)],
        [(long, 9), (long, 10), (long, 12), (long, 9), (long, 7), (long * 1.9, 5)],
        [(long, 5), (long, 4), (long, 2), (long, 5), (long, 0), (long * 1.3, None), (long, 5), (long, 9), (long, 7), (long * 2.0, 5)],
    ][i]
    return fades(np.tanh(1.3 * (lambda y: y / np.max(np.abs(y)))(hum([(d, 0 if s is None else n(s), 0 if s is None else n(s)) for d, s in lines], r, 0.7, 0.3))), 0.03, 0.3)


# ---------------------------------------------------------------- the bell of Merle's pub

BRASS = [(0.5, 5.0, -8), (0.98, 3.2, -4), (1.19, 2.6, -3), (1.0 * 1.52, 1.9, -9), (2.0, 2.4, 0), (2.02, 2.2, -3), (3.03, 1.3, -5), (4.2, 0.8, -8), (5.45, 0.5, -11), (6.8, 0.35, -14)]


@shot('story/bell-bag', group='story', br=72)
def bell_bag():
    """Loud, and in a holdall. It could not be anything else, which is the joke."""
    r = rng('bell-bag')
    dur = 2.6
    y = bell(980, dur, r, [(m, t * 0.55, g) for m, t, g in BRASS], 0.6, 0.8)
    second = bell(980, dur, r, [(m, t * 0.35, g) for m, t, g in BRASS], 0.6, 0.6)
    add(y, second[:secs(dur - 0.27)], secs(0.27), 0.28)  # The clapper falls back.
    y = lp(y, 2600, 1) / np.max(np.abs(y))
    y += 0.5 * np.pad(tap(r, 0.4, [(96, 0.1, 0), (183, 0.08, -2), (340, 0.05, -6)], 0.005, 0.1, (300, 2500), 0.012), (0, len(y) - secs(0.4)))
    cloth = paper(r, 0.6, ((0, 0.3), (0.1, 1), (0.6, 0)), 350, 3800, 160)
    add(y, cloth / np.max(np.abs(cloth)), 0, 0.09)
    return fades(y, 0.001, 1.0)


@shot('story/bell-orders', group='story', br=80)
def bell_orders():
    """Last orders: the same bell where it belongs, rung by somebody who means it."""
    r = rng('bell-orders')
    dur = 5.2
    y = np.zeros(secs(dur))
    at = 0.02
    for i in range(9):
        add(y, bell(980, 3.4, r, BRASS, 0.6, 1.0), secs(at), (1.0 if i % 2 == 0 else 0.72) * r.uniform(0.9, 1.05))
        at += 0.17 if i % 2 == 0 else 0.23
    return fades(wet(y, room(1.0, 0.9, r, 0.01), 0.18)[:secs(dur)].mean(1), 0.0008, 1.6)


@shot('story/bell-cracked', group='story', br=72)
def bell_cracked():
    """The same bell after you drove like that."""
    r = rng('bell-cracked')
    dur = 1.9
    y = np.zeros(secs(dur))
    for at, g in ((0.02, 1), (0.52, 0.8)):
        t = t_axis(dur - at)
        k = sum(db(a) * np.sin(2 * np.pi * f * t + r.random() * 6) * 10 ** (-3 * t / d) for f, d, a in ((451, 0.6, -2), (467, 0.5, -3), (893, 0.5, 0), (921, 0.42, -1), (1163, 0.35, -3), (1207, 0.33, -4), (1890, 0.25, -5), (1962, 0.22, -6), (2790, 0.14, -9), (4020, 0.09, -12)))
        # The two sides of the crack buzz against each other while it is loud enough.
        buzz = bp(np.maximum(0, np.sin(2 * np.pi * 451 * t)) ** 6 * r.normal(size=len(t)), 1300, 7500, 1) * 10 ** (-3 * t / 0.28)
        add(y, k + 1.5 * buzz, secs(at), g)
        add(y, tap(r, 0.1, [(700, 0.03, 0), (1500, 0.02, -2), (3100, 0.012, -5)], 0.0006, 0.4, (1500, 8000), 0.003), secs(at), 1.2 * g)
    return fades(np.tanh(y * 0.7), 0.0006, 0.3)


# ---------------------------------------------------------------- the getaway

@shot('story/egg-timer', group='story', br=56)
def egg_timer():
    """Clockwork, wound tight, on a dashboard."""
    r = rng('egg-timer')
    dur = 7.6
    y = np.zeros(secs(dur))
    at, k = 0.03, 0
    while at < dur - 0.1:
        f = (3150, 2720)[k % 2]
        add(y, tap(r, 0.05, [(f, 0.011, 0), (f * 1.63, 0.008, -3), (f * 0.41, 0.014, -5), (640, 0.016, -7)], 0.0003, 0.18, (3000, 10000), 0.001), secs(at), (1, 0.72)[k % 2] * r.uniform(0.9, 1.05))
        at += (0.098, 0.112)[k % 2] * r.uniform(0.995, 1.005)
        k += 1
    whir = bp(r.normal(size=len(y)), 1800, 6000, 1) * (1 + 0.6 * np.sin(2 * np.pi * 9.5 * np.arange(len(y)) / SR))
    return fades(y + 0.012 * whir / rms(whir) * np.max(np.abs(y)), 0.002, 0.2)


@shot('story/egg-ring', group='story', br=64)
def egg_ring():
    """Time."""
    r = rng('egg-ring')
    dur = 2.5
    y = np.zeros(secs(dur))
    at = 0.02
    rate = 27.0
    while at < 1.95:
        u = at / 1.95
        for f, a, d in ((2380, 0, 0.32), (3950, -4, 0.22), (6120, -8, 0.13), (1290, -9, 0.12)):
            t = t_axis(0.3)
            add(y, db(a) * np.sin(2 * np.pi * f * t + r.random() * 0.5) * 10 ** (-3 * t / d), secs(at), 0.35 * (1 - 0.45 * u) * r.uniform(0.85, 1))
        add(y, tap(r, 0.03, [(1500, 0.008, 0), (2900, 0.006, -2)], 0.0003, 0.2, (2500, 9000), 0.001), secs(at), 0.25)
        at += 1 / (rate * (1 - 0.42 * u) * r.uniform(0.97, 1.03))
    return fades(np.tanh(y * 0.8), 0.001, 0.4)


@shot('story/falling-over', group='story', br=72)
def falling_over():
    """Inside, in the dark: a long-case clock goes, then whatever was on it, then one last thing makes up its mind."""
    r = rng('falling-over')
    dur = 3.9
    y = np.zeros(secs(dur))
    k = secs(0.55)
    creak = bp(signal.sawtooth(2 * np.pi * np.cumsum(np.linspace(38, 71, k)) / SR), 420, 2400, 1) * np.linspace(0, 1, k) ** 2
    add(y, creak / np.max(np.abs(creak)), 0.0, 0.16)
    wood = [(47, 0.22, 2), (71, 0.2, 2), (103, 0.16, 1), (158, 0.12, 0), (241, 0.09, -3), (387, 0.07, -6), (640, 0.04, -10), (1120, 0.025, -14)]
    add(y, tap(r, 0.9, wood, 0.011, 0.2, (200, 2600), 0.02), secs(0.56), 1.0)
    add(y, tap(r, 0.6, [(f * 1.3, t, g) for f, t, g in wood], 0.008, 0.2, (300, 3000), 0.015), secs(0.7), 0.55)
    for m in range(1, 6):  # The strike goes off as it lands.
        t = t_axis(1.6)
        add(y, np.sin(2 * np.pi * (408, 871, 1490, 2230, 3110)[m - 1] * t) * 10 ** (-3 * t / (1.5 / m)) * db(-3 * m), secs(0.565), 0.2)
    for _ in range(26):
        at = 0.6 + r.gamma(1.5, 0.12)
        add(y, tap(r, 0.12, spread(r.uniform(420, 1900), 4, r, t=(0.02, 0.05)), 0.0008, 0.15), secs(at), 0.28 * r.random() ** 1.3)
    for _ in range(16):
        add(y, strike(r, 0.2, glass(r, r.uniform(2600, 6000), 0.07)), secs(0.66 + r.gamma(1.6, 0.13)), 0.12 * r.random())
    at, rate = 1.75, 5.2  # A brass bowl spinning down on a wooden floor.
    while at < 3.55:
        u = (at - 1.75) / 1.8
        add(y, tap(r, 0.1, [(690, 0.05, 0), (1370, 0.045, -2), (2260, 0.03, -5), (330, 0.03, -6)], 0.0008), secs(at), 0.17 * (1 - 0.35 * u))
        at += 1 / (rate + 22 * u ** 2.2)
    return fades(np.tanh(y * 1.2), 0.004, 0.25)


@shot('story/till', group='story', br=64)
def till():
    """An old brass till: the key, the bell, the drawer, the change."""
    r = rng('till')
    y = np.zeros(secs(1.9))
    add(y, click(r, 1300, 0.09, 330, 1, 3, (0.01, 0.02)), 0, 0.8)
    add(y, tap(r, 0.2, [(140, 0.06, 0), (270, 0.05, -1), (610, 0.03, -5)], 0.003), secs(0.012), 0.6)
    t = t_axis(1.6)
    add(y, sum(db(g) * np.sin(2 * np.pi * f * t) * 10 ** (-3 * t / d) for f, g, d in ((2640, 0, 1.5), (2652, -6, 1.4), (5320, -9, 0.6), (7930, -14, 0.3))) * np.minimum(1, t / 0.0008), secs(0.075), 0.42)
    k = secs(0.2)
    slide = bp(r.normal(size=k), 260, 2400, 1) * np.linspace(0.3, 1, k)
    add(y, slide / np.max(np.abs(slide)), secs(0.1), 0.25)
    add(y, tap(r, 0.4, [(98, 0.12, 0), (187, 0.1, 0), (342, 0.07, -3), (720, 0.04, -7), (1480, 0.025, -10)], 0.004, 0.1), secs(0.3), 0.85)
    for _ in range(38):
        f = r.uniform(3400, 8200)
        add(y, strike(r, 0.12, [(f, 0.05, 0), (f * 1.31, 0.04, -3)], 0.0002), secs(0.3 + r.gamma(1.4, 0.055)), 0.16 * r.random() ** 1.5)
    return fades(y, 0.0005, 0.4)


@shot('story/washing-up', group='story', br=72)
def washing_up():
    """Glasses, a sink, somebody with all night."""
    r = rng('washing-up')
    dur = 7.0
    n = secs(dur)
    slosh = np.zeros(n)
    for _ in range(9):
        at, d = r.uniform(0.1, dur - 1.2), r.uniform(0.45, 1.0)
        k = secs(d)
        s = stream(d, 420, 1.0, 9, r, 1.3).mean(1)[:k]
        add(slosh, s * np.sin(np.linspace(0, np.pi, len(s))) ** 1.3, secs(at), r.uniform(0.4, 1))
    drip = np.zeros(n)
    for at in np.arange(0.4, dur - 0.3, 0.83):
        add(drip, fades(bubble(r.uniform(1.5, 2.6), 0.12, 0.13), 0.001, 0.02), secs(at + r.uniform(-0.1, 0.1)), 0.35)
    y = 0.22 * slosh / rms(slosh) * 0.12 + 0.12 * drip
    at = 0.5
    while at < dur - 0.7:
        add(y, strike(r, 0.6, glass(r, r.uniform(1700, 2900), r.uniform(0.18, 0.4)), hiss=0.03), secs(at), r.uniform(0.15, 0.6))
        if r.random() < 0.55:
            add(y, tap(r, 0.12, [(260, 0.03, 0), (610, 0.03, -2), (1450, 0.02, -5)], 0.0015), secs(at + r.uniform(0.02, 0.05)), 0.25)
        at += r.choice([0.22, 0.45, 0.8, 1.2]) * r.uniform(0.8, 1.2)
    y += 0.006 * noise(dur, ((120, -8), (300, 0), (1200, -4), (4000, -14)), r)
    return fades(y, 0.25, 0.8)


@shot('story/pulls-up', group='story', br=72)
def pulls_up():
    """A car comes to a stop behind you, a door goes, and here he is."""
    from engines import petrol, petrol_idle
    from tyres import ROAD_OUT
    r = rng('pulls-up')
    dur = 5.4
    n = secs(dur)
    t = np.arange(n) / SR
    v = np.interp(t, [0, 0.4, 2.5, 3.0], [9, 8.5, 1.2, 0])
    rate = np.interp(t, [0, 1.0, 2.2, 3.1, 5.4], [1.0, 0.85, 0.62, 0.46, 0.46])
    loop_ = np.tile(petrol(), 3)
    eng = np.interp(np.cumsum(rate), np.arange(len(loop_)), loop_) * np.where(t < 3.35, 1, np.exp(-(t - 3.35) / 0.05))
    roll = noise(dur, ROAD_OUT, r)[:n] * (v / 9) ** 1.1
    near = np.interp(t, [0, 2.6, 5.4], [0.16, 1, 1])
    y = (0.5 * eng / rms(eng) + 0.8 * roll) * near * 0.16
    k = secs(0.5)
    rub = bp(r.normal(size=k), 260, 1500, 1) * np.sin(np.linspace(0, np.pi, k)) ** 2
    add(y, rub / np.max(np.abs(rub)), secs(2.45), 0.05)
    for i in range(6):
        add(y, tap(r, 0.05, [(1200 + 40 * i, 0.016, 0), (2100, 0.011, -3), (430, 0.03, -5)], 0.0005, 0.2), secs(3.02 + 0.034 * i), 0.09)
    from cab import door_open, door_shut
    o, s = door_open(0), door_shut(1)
    add(y, o / np.max(np.abs(o)), secs(3.75), 0.4)
    add(y, s / np.max(np.abs(s)), secs(4.6), 0.8)
    return fades(lp(y, 6500, 1), 0.25, 0.2)


# ---------------------------------------------------------------- handbags, scissors, coins, pens

@shot('story/snap', group='story', br=56)
def snap():
    """A handbag with an opinion."""
    r = rng('snap')
    y = np.zeros(secs(0.42))
    add(y, tap(r, 0.12, [(760, 0.03, -2), (1650, 0.024, 0), (2900, 0.018, -1), (4700, 0.011, -5)], 0.0005, 0.28, (2500, 10000), 0.0016), secs(0.004), 0.5)
    add(y, tap(r, 0.2, [(230, 0.05, -3), (890, 0.035, 0), (1840, 0.026, 0), (3200, 0.018, -2), (5400, 0.01, -6)], 0.0006, 0.3, (2500, 10000), 0.0018), secs(0.026), 1)
    k = secs(0.2)
    add(y, bp(r.normal(size=k), 300, 2600, 1) * np.exp(-np.arange(k) / (0.05 * SR)), secs(0.03), 0.05)
    return fades(y, 0.0005, 0.08)


@shot('story/scissors', group='story', br=56)
def scissors():
    """Small ones, through thread and lining."""
    r = rng('scissors')
    y = np.zeros(secs(2.0))
    for at in (0.05, 0.42, 0.74, 1.2, 1.5):
        d = r.uniform(0.09, 0.14)
        k = secs(d)
        u = np.arange(k) / k
        shear = bp(r.normal(size=k), 2400, 9500, 1) * (0.3 + 0.7 * u ** 2) * (1 + 0.5 * np.sin(2 * np.pi * 95 * np.arange(k) / SR))
        add(y, shear / np.max(np.abs(shear)), secs(at), 0.45)
        add(y, tap(r, 0.12, [(3300, 0.05, 0), (5650, 0.035, -2), (8100, 0.02, -6), (1500, 0.02, -8)], 0.0003, 0.2, (3000, 11000), 0.001), secs(at + d), 0.8 * r.uniform(0.8, 1))
        add(y, paper(r, 0.12, ((0, 0), (0.03, 1), (0.12, 0)), 700, 5000, 120), secs(at + 0.02), 0.12)
    return fades(y, 0.002, 0.15)


@shot('story/heavy-coins', group='story', br=64)
def heavy_coins():
    """Half-crowns. Nobody has taken them since 1970."""
    r = rng('heavy-coins')
    y = np.zeros(secs(2.7))
    for i, at in enumerate((0.02, 0.44, 0.83, 1.17, 1.46)):
        f = (3050, 3380, 2820, 3190, 2950)[i]
        ev = tap(r, 0.9, [(f, 0.34, 0), (f * 1.012, 0.3, -5), (f * 2.09, 0.22, -3), (f * 3.55, 0.12, -8), (f * 0.34, 0.02, -7), (260, 0.03, -6)], 0.0004, 0.12, (3000, 9000), 0.0012)
        add(y, ev, secs(at), 0.9)
        lag, g = 0.11, 0.4  # It rocks, and settles on the one below.
        when = at
        while lag > 0.012:
            when += lag
            add(y, ev[:secs(0.25)] * np.exp(-np.arange(secs(0.25)) / (0.05 * SR)), secs(when), g)
            lag *= 0.68
            g *= 0.74
    return fades(y, 0.0005, 0.5)


@shot('story/coat-clinks', group='story', br=56)
def coat_clinks():
    """Money sewn into a hem: every step she takes."""
    r = rng('coat-clinks')
    y = np.zeros(secs(1.5))
    cloth = paper(r, 1.3, ((0, 0), (0.25, 0.8), (0.6, 0.4), (0.9, 1), (1.3, 0)), 200, 2200, 200)
    add(y, cloth / np.max(np.abs(cloth)), 0, 0.22)
    for at in (0.2, 0.26, 0.33, 0.78, 0.86, 0.9, 1.0):
        f = r.uniform(2700, 4300)
        add(y, tap(r, 0.12, [(f, 0.045, 0), (f * 1.36, 0.035, -3), (f * 0.4, 0.02, -5)], 0.0006), secs(at), r.uniform(0.25, 0.8))
    return fades(lp(y, 5200, 1), 0.02, 0.2)


@shot('story/writing', group='story', br=56)
def writing():
    """A signature."""
    r = rng('writing')
    dur = 2.0
    y = np.zeros(secs(dur))
    at = 0.05
    while at < dur - 0.25:
        d = r.uniform(0.05, 0.17)
        k = secs(d)
        u = np.arange(k) / k
        c = r.uniform(1700, 3300)
        s = bp(r.normal(size=k), c * 0.55, c * 2.4, 1) * np.sin(np.pi * u) ** 0.7 * (1 + 0.35 * np.sin(2 * np.pi * r.uniform(60, 140) * np.arange(k) / SR))
        add(y, s / np.max(np.abs(s)), secs(at), r.uniform(0.4, 1))
        if r.random() < 0.3:
            add(y, tap(r, 0.05, [(420, 0.02, 0), (1100, 0.012, -4)], 0.0008), secs(at), 0.5)
            at += 0.07
        at += d * r.uniform(0.95, 1.25)
    return fades(y, 0.004, 0.1)


# ---------------------------------------------------------------- things they are bound to ask for

@shot('story/footsteps', group='story', br=56)
def footsteps():
    """Shoes on paving, coming or going."""
    r = rng('footsteps')
    y = np.zeros(secs(3.4))
    for i in range(6):
        at, g = 0.05 + 0.54 * i, 1 - 0.09 * i
        add(y, tap(r, 0.16, [(118, 0.05, 0), (236, 0.035, -1), (640, 0.02, -4), (1350, 0.012, -8)], 0.003, 0.24, (600, 4500), 0.008), secs(at), g)
        k = secs(0.09)
        scuff = bp(r.normal(size=k), 700, 4800, 1) * np.sin(np.linspace(0, np.pi, k)) ** 2
        add(y, scuff / np.max(np.abs(scuff)), secs(at + 0.09), 0.16 * g)
    return fades(y, 0.002, 0.2)


@shot('story/whistle', group='story', br=56)
def whistle():
    """Two fingers: over here."""
    r = rng('whistle')
    t = t_axis(1.0)
    f = np.interp(t, [0, 0.05, 0.2, 0.3, 0.34, 0.55, 0.85, 1.0], [1500, 1900, 2050, 1950, 1700, 2900, 1800, 1650]) * (1 + 0.006 * lp(r.normal(size=len(t)), 30) * 9)
    a = np.interp(t, [0, 0.03, 0.26, 0.31, 0.36, 0.45, 0.8, 1.0], [0, 1, 1, 0.12, 0.8, 1, 0.8, 0])
    ph = 2 * np.pi * np.cumsum(f) / SR
    wind = np.sin(ph) * bp(r.normal(size=len(t)), 20, 220, 1)
    return fades((np.sin(ph) + 0.12 * np.sin(2 * ph) + 0.25 * wind / rms(wind)) * a, 0.003, 0.08)


@shot('story/whip', group='story', br=56)
def whip():
    """Professional equipment."""
    r = rng('whip')
    y = np.zeros(secs(0.8))
    k = secs(0.24)
    u = np.arange(k) / k
    swish = bp(r.normal(size=k), 500, 5200, 1) * u ** 3
    add(y, swish / np.max(np.abs(swish)), 0, 0.28)
    c = np.zeros(secs(0.05))
    c[:18] = signal.windows.gaussian(18, 3) * np.r_[np.ones(9), -0.8 * np.ones(9)]
    add(y, c + 0.5 * bp(r.normal(size=len(c)), 1500, 12000, 1) * np.exp(-np.arange(len(c)) / (0.003 * SR)), secs(0.24), 1)
    return fades(wet(y, room(0.5, 0.45, r, 0.004), 0.3)[:secs(0.8)].mean(1), 0.004, 0.2)


@shot('story/sleigh-bells', group='story', br=64)
def sleigh_bells():
    """Two Santas in the back, not speaking."""
    r = rng('sleigh')
    y = np.zeros(secs(2.6))
    for beat in range(9):
        for _ in range(13):
            f = r.choice([2950, 3420, 3880, 4460, 5230]) * r.uniform(0.985, 1.015)
            add(y, tap(r, 0.3, [(f, 0.16, 0), (f * 1.52, 0.1, -4), (f * 2.31, 0.06, -9)], 0.0002), secs(0.03 + 0.24 * beat + abs(r.normal(0, 0.018))), (1 if beat % 2 == 0 else 0.6) * r.random())
    return fades(y, 0.002, 0.4)


@shot('story/party-horn', group='story', br=56)
def party_horn():
    """The kind that unrolls."""
    r = rng('party-horn')
    dur = 0.95
    t = t_axis(dur)
    f = np.interp(t, [0, 0.08, 0.6, 0.95], [310, 402, 396, 330]) * (1 + 0.02 * slow(dur, r, 14)[:len(t)])
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.tanh(3 * sum(np.sin(k * ph + 0.5 * k) / k ** 0.6 for k in range(1, 24)))
    y = peak(peak(bp(y, 380, 5200, 1), 1150, 2.2, 8), 2700, 2, 5) * env(dur, ((0, 0), (0.05, 1), (0.7, 0.9), (0.95, 0)), 1)
    add(y, paper(r, 0.3, ((0, 0), (0.06, 1), (0.3, 0)), 900, 7000, 200), 0, 0.5)
    return fades(y, 0.005, 0.1)


@shot('story/balloon', group='story', br=56)
def balloon():
    r = rng('balloon')
    y = np.zeros(secs(0.7))
    b = np.zeros(secs(0.05))
    b[:40] = np.hanning(80)[40:]
    add(y, np.convolve(b, [1, -0.97])[:len(b)] * 9 + bp(r.normal(size=len(b)), 300, 7000, 1) * np.exp(-np.arange(len(b)) / (0.004 * SR)), secs(0.004), 1)
    return fades(wet(y, room(0.45, 0.4, r, 0.002), 0.35)[:secs(0.7)].mean(1), 0.0005, 0.2)


@shot('story/suitcase', group='story', br=64)
def suitcase():
    """Mags's wheelie case, over the kerb and in."""
    from street import suitcase as wheels
    r = rng('story-suitcase')
    y = wheels(0).mean(1)[secs(1.0):secs(2.6)].copy()
    y = y / np.max(np.abs(y)) * 0.5
    y = np.concatenate([fades(y, 0.1, 0.06), np.zeros(secs(0.9))])
    add(y, tap(r, 0.4, [(88, 0.1, 0), (164, 0.08, 0), (330, 0.05, -4), (720, 0.03, -8)], 0.006, 0.12, (300, 3000), 0.012), secs(1.68), 1)
    add(y, click(r, 1700, 0.08, 480, -3, 3), secs(2.06), 0.5)
    return fades(y, 0.02, 0.2)


@shot('story/claws', group='story', br=56)
def claws():
    """A lobster on a leather seat, taking an interest."""
    r = rng('claws')
    y = np.zeros(secs(1.7))
    for at in (0.05, 0.13, 0.2, 0.52, 0.6, 1.02, 1.09, 1.15, 1.21):
        add(y, tap(r, 0.05, [(r.uniform(1500, 2100), 0.01, 0), (r.uniform(2900, 3700), 0.007, -2), (r.uniform(500, 700), 0.014, -5)], 0.0006, 0.15, (2000, 8000), 0.0015), secs(at), r.uniform(0.35, 1))
    k = secs(0.3)
    add(y, bp(r.normal(size=k) * (r.random(k) < 0.02), 1200, 6000, 1) * np.hanning(k), secs(0.7), 3)
    return fades(y, 0.002, 0.1)


# ---------------------------------------------------------------- a dog called Taxi

def throat(r, f, a, dur, mouth, breath=0.3, rough=0.25):
    """A dog's voice: a rough buzz down a throat 22 cm long. `f` and `a` are pitch and loudness at every sample; `mouth` 0 shut to 1 open."""
    n = len(f)
    f = f * (1 + 0.03 * lp(r.normal(size=n), 90) * 14)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = sum(np.sin(k * ph + 0.4 * k) * k ** -0.75 * np.clip((9000 - k * f) / 2500, 0, 1) for k in range(1, 34))
    y = y * (1 + rough * np.sin(ph / 2)) + breath * 4 * bp(r.normal(size=n), 400, 6000, 1)
    out = np.zeros(n)
    for m, (shut, wide, q, g) in enumerate(((300, 720, 5, 0), (1050, 1500, 6, -3), (1900, 2350, 6, -7), (2750, 3300, 6, -12))):  # Open the mouth and every resonance climbs.
        low, high = bp(y, shut / (1 + 0.5 / q), shut * (1 + 0.5 / q), 1), bp(y, wide / (1 + 0.5 / q), wide * (1 + 0.5 / q), 1)
        out += db(g) * (low * (1 - mouth) + high * mouth)
    return out * a


@shot('story/bark', group='story', br=72)
def bark():
    """One, enormous."""
    r = rng('bark')
    dur = 0.34
    t = t_axis(dur)
    u = t / dur
    f = np.interp(u, [0, 0.12, 0.4, 0.75, 1], [120, 205, 238, 165, 105])
    a = np.interp(u, [0, 0.05, 0.3, 0.6, 0.85, 1], [0, 0.8, 1, 0.55, 0.12, 0])
    y = throat(r, f, a, dur, np.interp(u, [0, 0.2, 0.55, 1], [0.1, 1, 0.8, 0.1]), 0.35, 0.35)
    y = np.tanh(2.6 * y / np.max(np.abs(y)))
    chest = np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, 0.3, 1], [70, 96, 62])) / SR) * a
    out = np.zeros(secs(1.1))
    add(out, y + 0.35 * chest, 0)
    return fades(wet(out, room(0.35, 0.28, r, 0.003), 0.35)[:len(out)].mean(1), 0.002, 0.3)


@shot('story/whimper', group='story', br=56)
def whimper():
    """It is the bangs."""
    r = rng('whimper')
    y = np.zeros(secs(2.6))
    for at, d, top in ((0.05, 0.42, 1180), (0.62, 0.3, 1010), (1.05, 0.75, 1290), (2.0, 0.36, 960)):
        t = t_axis(d)
        u = t / d
        f = top * (0.74 + 0.26 * np.sin(np.pi * np.clip(u * 1.1, 0, 1)) ** 0.8) * (1 + 0.02 * np.sin(2 * np.pi * 9.5 * t)) * (1 + 0.01 * lp(r.normal(size=len(t)), 60) * 15)
        ph = 2 * np.pi * np.cumsum(f) / SR
        v = np.sin(ph) + 0.22 * np.sin(2 * ph + 0.5) + 0.1 * np.sin(3 * ph + 1) + 0.18 * np.sin(ph) * bp(r.normal(size=len(t)), 30, 300, 1)
        add(y, v * np.sin(np.pi * u) ** 0.8 * (0.8 + 0.2 * np.sin(2 * np.pi * 9.5 * t)), secs(at), 0.7 + 0.3 * r.random())
        puff = bp(r.normal(size=secs(0.16)), 700, 5000, 1) * np.hanning(secs(0.16))
        add(y, puff / np.max(np.abs(puff)), secs(at + d + 0.02), 0.07)
    return fades(y, 0.004, 0.1)


@shot('story/dog-sigh', group='story', br=56)
def dog_sigh():
    """Down goes the whole dog."""
    r = rng('dog-sigh')
    n = secs(2.2)
    u = np.arange(n) / n
    intake = bp(r.normal(size=n), 500, 2600, 1) * np.interp(u, [0, 0.05, 0.26, 0.32, 1], [0, 0.5, 0.75, 0, 0])
    out = peak(bp(r.normal(size=n), 260, 3000, 1), 850, 1.5, 6) * np.interp(u, [0, 0.36, 0.42, 0.6, 0.95, 1], [0, 0, 1, 0.55, 0.04, 0])
    f = np.interp(u, [0, 0.38, 0.9, 1], [150, 150, 92, 88])
    groan = lp(signal.sawtooth(2 * np.pi * np.cumsum(f) / SR), 420, 1) * np.interp(u, [0, 0.38, 0.46, 0.75, 0.85, 1], [0, 0, 0.5, 0.35, 0, 0])
    y = 0.5 * intake / rms(intake) * 0.12 + out / rms(out) * 0.16 + 0.35 * groan
    add(y, tap(r, 0.3, [(74, 0.08, 0), (141, 0.06, -3), (300, 0.03, -9)], 0.012, 0.1, (200, 1500), 0.02), secs(1.78), 0.35)
    return fades(y, 0.02, 0.2)


@shot('story/tail', group='story', br=80)
def tail():
    """Left door, right door, left door, right door."""
    r = rng('tail')
    y = np.zeros((secs(3.2), 2))
    for k in range(17):
        at = 0.05 + 0.172 * k * (1 + 0.02 * r.normal())
        side = -0.8 if k % 2 else 0.8
        ev = tap(r, 0.25, [(94 if k % 2 else 108, 0.07, 0), (188, 0.055, 0), (330, 0.04, -3), (690, 0.025, -8)], 0.005, 0.16, (300, 2600), 0.01)
        add(y, pan(ev, side), secs(at), (0.6 + 0.4 * np.sin(np.pi * k / 17)) * r.uniform(0.85, 1.05))
        k2 = secs(0.1)
        add(y, pan(bp(r.normal(size=k2) * np.hanning(k2), 400, 2400, 1), side * 0.3), secs(at - 0.05), 0.05)
    return fades(y, 0.002, 0.2)


# ---------------------------------------------------------------- one ride each

@shot('story/tray', group='story', br=64)
def tray():
    """A canteen tray leaving a coat: cloth, a corner, then a sheet of tin remembering its shape."""
    r = rng('tray')
    dur = 2.4
    y = np.zeros(secs(dur))
    cloth = paper(r, 0.9, ((0, 0), (0.3, 1), (0.9, 0)), 250, 2600, 220)
    add(y, cloth / np.max(np.abs(cloth)), 0, 0.2)
    tin = [(143, 0.5, 0), (211, 0.6, 1), (307, 0.55, 0), (421, 0.5, -1), (598, 0.45, -2), (843, 0.4, -4), (1190, 0.3, -6), (1740, 0.2, -9), (2600, 0.12, -12)]
    add(y, tap(r, 0.8, [(f, t * 0.35, g) for f, t, g in tin], 0.0015, 0.15), secs(0.62), 0.5)
    n = secs(1.4)
    t = np.arange(n) / SR
    flex = 1 + 0.11 * np.sin(2 * np.pi * 5.6 * t) * np.exp(-t / 0.5)  # It wobbles.
    ph = 2 * np.pi * np.cumsum(flex) / SR
    ring_ = sum(db(g) * np.sin(f * ph + r.random() * 6) * 10 ** (-3 * t / (1.7 * d)) for f, d, g in tin)
    add(y, ring_ * np.minimum(1, t / 0.004), secs(0.92), 0.32)
    add(y, tap(r, 0.3, [(180, 0.06, 0), (420, 0.04, -2), (1100, 0.02, -6)], 0.0015, 0.2), secs(0.92), 0.6)
    return fades(y, 0.01, 0.4)


@shot('story/clonk', group='story', br=56)
def clonk():
    """The same tray, still in the coat."""
    r = rng('clonk')
    y = np.zeros(secs(0.8))
    add(y, tap(r, 0.6, [(143, 0.16, 0), (211, 0.18, 1), (307, 0.15, 0), (421, 0.12, -2), (598, 0.09, -4), (1190, 0.05, -9)], 0.003), secs(0.01), 1)
    add(y, paper(r, 0.4, ((0, 1), (0.4, 0)), 250, 2000, 160), 0, 0.12)
    return fades(lp(y, 2400, 1), 0.001, 0.25)


@shot('story/carriage-clock', group='story', br=64)
def carriage_clock():
    """It does that when it is upset."""
    r = rng('carriage-clock')
    y = np.zeros(secs(3.6))
    for k, at in enumerate((0.02, 0.46, 0.93, 1.37)):
        t = t_axis(2.1)
        y_ = sum(db(g) * np.sin(2 * np.pi * f * t + r.random()) * 10 ** (-3 * t / d) for f, d, g in ((1760, 2.4, 0), (1766, 2.2, -5), (4790, 0.9, -6), (9310, 0.3, -13), (3080, 0.5, -14)))
        add(y, y_ * np.minimum(1, t / 0.0006), secs(at), (1, 0.85, 1, 0.7)[k])
        add(y, click(r, 2600, 0.04, 900, -6, 1), secs(at), 0.3)
    return fades(y, 0.0005, 1.0)


@shot('story/doorbell', group='story', br=56)
def doorbell():
    """Ding, dong. Ruth's."""
    y = np.zeros(secs(2.6))
    for at, f, g in ((0.01, 659.3, 1), (0.62, 523.3, 0.95)):
        t = t_axis(1.9)
        add(y, sum(db(a) * np.sin(2 * np.pi * f * m * t) * 10 ** (-3 * t / d) for m, a, d in ((1, 0, 1.9), (2.756, -9, 0.7), (5.404, -17, 0.3), (1.003, -8, 1.6))) * np.minimum(1, t / 0.001), secs(at), g)
    return fades(lp(y, 4200, 1), 0.0008, 0.7)


@shot('story/club-door', group='story', br=88)
def club_door():
    """The door opens, and there it all is; the door shuts, and there it is not."""
    from club import garage
    r = rng('club-door')
    dur = 5.0
    n = secs(dur)
    x = garage()
    x = np.tile(x, 1 + n // len(x))[:n]
    t = np.arange(n) / SR
    wide = np.interp(t, [0, 0.55, 0.95, 2.6, 2.95], [0, 0, 1, 1, 0])
    thud = lp(x, 105, 2)
    y = 0.75 * thud * (1 - 0.35 * wide) + (x + 0.2 * hp(x, 2500, 1)) * wide ** 1.6
    crowd = noise(dur, ((150, -20), (400, -2), (900, 0), (2200, -4), (5000, -14)), r)[:n] * (1 + 0.5 * slow(dur, r, 5)[:n])
    y += 0.12 * crowd * wide
    y = y / np.max(np.abs(y))
    add(y, tap(r, 0.2, [(620, 0.03, 0), (1240, 0.022, -2), (2300, 0.014, -6), (190, 0.05, -2)], 0.0012, 0.2), secs(0.42), 0.32)
    add(y, tap(r, 0.5, [(66, 0.12, 0), (118, 0.1, 1), (204, 0.08, -1), (430, 0.04, -6), (980, 0.02, -11)], 0.006, 0.12, (300, 2500), 0.012), secs(2.93), 0.75)
    return fades(wet(y, room(0.8, 0.7, r, 0.015), 0.16)[:n].mean(1), 0.03, 0.9)


@shot('story/tiny-feet', group='story', br=56)
def tiny_feet():
    """Class Two's stick insects, all of them, all six."""
    r = rng('tiny-feet')
    y = np.zeros(secs(2.4))
    for _ in range(340):
        at = r.beta(1.6, 1.5) * 2.1
        f = r.uniform(3800, 9500)
        add(y, tap(r, 0.012, [(f, 0.004, 0), (f * 0.52, 0.005, -4), (1900, 0.007, -9)], 0.0002), secs(at), r.random() ** 2.5)
    return fades(y, 0.05, 0.3)


@shot('story/hearse', group='story', br=64)
def hearse():
    """A hearse pulling away. Nobody has ever heard one hurry."""
    from engines import petrol
    from tyres import ROAD_OUT
    r = rng('hearse')
    dur = 6.0
    n = secs(dur)
    t = np.arange(n) / SR
    loop_ = np.tile(petrol(), 3)
    rate = np.interp(t, [0, 0.7, 2.6, 3.0, 6.0], [0.46, 0.5, 0.74, 0.6, 0.8])
    eng = np.interp(np.cumsum(rate), np.arange(len(loop_)), loop_)
    v = np.interp(t, [0, 0.6, 6.0], [0, 0.4, 6.5])
    y = lp(0.5 * eng / rms(eng), 1500, 1) + 0.9 * noise(dur, ROAD_OUT, r)[:n] * (v / 9) ** 1.1
    k = secs(1.6)
    grit = bp(r.normal(size=k) * (r.random(k) < 0.01), 900, 5000, 1) * np.linspace(1, 0.3, k)
    add(y, grit / np.max(np.abs(grit)), secs(0.6), 1.1)
    return fades(y * np.interp(t, [0, 1.6, 6.0], [1, 1, 0.12]), 0.15, 0.8)


@shot('story/typing', group='story', br=56)
def typing():
    """Being a man called Graham, at ninety words a minute."""
    r = rng('typing')
    y = np.zeros(secs(3.2))
    at = 0.03
    while at < 2.8:
        space = r.random() < 0.16
        f = r.uniform(1300, 1700) if space else r.uniform(2200, 3300)
        g = r.uniform(0.55, 1)
        add(y, tap(r, 0.05, [(f, 0.009, 0), (f * 1.7, 0.006, -3), (f * 0.35, 0.013, -4), (5200, 0.004, -9)], 0.0005, 0.2, (2500, 9000), 0.0012), secs(at), g)
        add(y, tap(r, 0.04, [(f * 1.2, 0.006, 0), (f * 2.1, 0.004, -4)], 0.0004), secs(at + r.uniform(0.045, 0.07)), 0.35 * g)
        at += r.uniform(0.055, 0.12) if r.random() < 0.93 else 0.32
    return fades(y, 0.001, 0.15)


@shot('story/water-steps', group='story', br=80)
def water_steps():
    """Out of a letterbox and down to the basement."""
    r = rng('water-steps')
    dur = 5.0
    n = secs(dur)
    fall = stream(dur, 1100, 0.6, 13, r, 1.5, 0.08, 0.6, 0.1)[:n]
    wash = noise(dur, ((120, -20), (350, -6), (900, 0), (2600, -2), (6000, -9), (13000, -24)), r, 2)[:n]
    steps_ = np.zeros(n)
    for k in range(6):  # Each step is a little lower and a little later.
        s = lp(bp(r.normal(size=n), 300 + 90 * k, 1500 + 300 * k, 1) ** 2, 9, 1)
        steps_ += s / np.max(s) * 0.4
    y = (0.6 * fall + 0.8 * wash) * (0.55 + 0.45 * np.clip(steps_, 0, 1.2))[:, None]
    return fades(y, 0.35, 1.2)


def running(r, dur, rate, parts, scuff, away=True, jitter=0.03):
    y = np.zeros(secs(dur + 0.3))
    at, k = 0.04, 0
    while at < dur:
        u = at / dur
        g = (1 / (1 + 2.6 * u) if away else 1 / (1 + 2.2 * (1 - u))) * r.uniform(0.85, 1.05)
        ev = tap(r, 0.16, [(f * (1, 1.06)[k % 2], t, a) for f, t, a in parts], 0.0022, 0.22, (700, 5000), 0.006)
        m = secs(0.06)
        ev[:m] += scuff * bp(r.normal(size=m), 700, 5200, 1) * np.hanning(m)
        add(y, lp(ev, 9000 * g + 1500, 1), secs(at), g)
        at += r.uniform(1 - jitter, 1 + jitter) / rate
        k += 1
    return y


@shot('story/shoes-hurrying', group='story', br=56)
def shoes_hurrying():
    """Sensible ones."""
    r = rng('shoes-hurrying')
    return fades(running(r, 3.2, 3.1, [(190, 0.035, -2), (720, 0.022, 0), (1500, 0.014, -2), (2900, 0.008, -7)], 0.12), 0.002, 0.3)


@shot('story/boots-running', group='story', br=56)
def boots_running():
    r = rng('boots-running')
    return fades(running(r, 3.4, 2.7, [(82, 0.06, 0), (161, 0.05, 0), (420, 0.03, -3), (1150, 0.014, -8)], 0.25), 0.002, 0.3)


@shot('story/children-running', group='story', br=72)
def children_running():
    """Thirty of them. And the fireman."""
    r = rng('children-running')
    y = np.zeros((secs(3.8), 2))
    for k in range(22):
        small = running(r, r.uniform(2.6, 3.3), r.uniform(3.2, 4.6), [(230, 0.03, 0), (560, 0.022, -1), (1500, 0.012, -5)], 0.3, away=False, jitter=0.08)
        add(y, pan(small, r.uniform(-0.85, 0.85)), secs(r.uniform(0, 0.4)), r.uniform(0.2, 0.55))
    boots = running(r, 3.2, 2.5, [(82, 0.06, 0), (161, 0.05, 0), (420, 0.03, -3)], 0.2, away=False)
    add(y, pan(boots, 0.25), secs(0.25), 0.7)
    return fades(np.tanh(y), 0.05, 0.25)


# ---------------------------------------------------------------- the interface asks too

@shot('ui/chalk', group='ui', br=48)
def ui_chalk():
    """One stroke on the board."""
    r = rng('ui-chalk')
    n = secs(0.26)
    u = np.arange(n) / n
    y = bp(r.normal(size=n), 1500, 6800, 1) * np.sin(np.pi * u) ** 0.6 * (0.75 + 0.25 * signal.sawtooth(2 * np.pi * 88 * np.arange(n) / SR))
    y = y / np.max(np.abs(y)) * 0.55
    add(y, tap(r, 0.08, [(360, 0.02, 0), (820, 0.014, -3), (1900, 0.009, -6)], 0.0009), 0, 0.8)
    return fades(y, 0.0008, 0.05)


@many('shot', 'ui/ratchet', 2, group='ui', br=48)
def ui_ratchet(i):
    """One notch of a big brass dial."""
    r = rng(f'ui-ratchet{i}')
    y = np.zeros(secs(0.09))
    add(y, tap(r, 0.06, [(1450 + 130 * i, 0.012, 0), (2500, 0.009, -2), (4100, 0.006, -6), (380, 0.02, -4)], 0.0004, 0.15, (2000, 9000), 0.0012), 0, 0.6)
    add(y, tap(r, 0.07, [(1120, 0.014, 0), (2050, 0.01, -2), (300, 0.025, -3)], 0.0006, 0.1), secs(0.013), 1)
    return fades(y, 0.0004, 0.02)
