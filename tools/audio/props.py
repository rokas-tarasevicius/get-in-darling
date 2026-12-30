"""Things the rides ask for by name that nothing else stood in for: a cab's window, a toothbrush on a timer, a bell over a shop door, a hoover, the
clunk of a traffic light that changes for nobody, a keyboard on somebody's knees. Which name gets which is in `src/audio/said.ts`.

Every tune here is either old enough to be nobody's (`Pop Goes the Weasel`, Chopin's march, `Hot Cross Buns`) or made up for this.
"""
import numpy as np

from cab import click, tap
from dsp import SR, add, bp, cconv, cfilt, db, fades, hp, lp, noise, pan, peak, rms, rng, room, secs, slow, t_axis, wet, wrap_add
from kit import loop, many, shot

# ---------------------------------------------------------------- windows, doors, furniture


@shot('story/window', group='story', br=64)
def window():
    """A cab's electric window: the motor picks up, drags the glass past the rubber and stops against the end."""
    r = rng('window')
    dur, n = 2.3, secs(2.3)
    t = np.arange(n) / SR
    speed = np.interp(t, [0, 0.03, 0.14, 1.75, 1.84, 1.9], [0, 0.5, 1, 0.9, 0.35, 0]) * (1 + 0.02 * slow(dur, r, 7)[:n])
    ph = 2 * np.pi * np.cumsum(speed) / SR
    on = np.interp(t, [0, 0.02, 1.82, 1.9], [0, 1, 1, 0])
    y = sum(db(g) * np.sin(f * ph + r.random() * 6) for f, g in ((96, -2), (192, 0), (384, -3), (610, -8), (1220, -7), (1235, -10), (2440, -15), (3680, -21))) * on * (0.8 + 0.2 * np.sin(2 * np.pi * 13 * t))
    rubber = bp(r.normal(size=n), 500, 3200, 1) * on * (0.55 + 0.45 * np.abs(slow(dur, r, 26)[:n]))
    y = y / rms(y) + 0.75 * rubber / rms(rubber)
    y = peak(lp(y, 4200, 1), 420, 1.2, 5) * 0.2
    add(y, tap(r, 0.3, [(92, 0.08, 0), (210, 0.06, -2), (560, 0.03, -7), (1500, 0.012, -13)], 0.003, 0.15), secs(1.82), 1.0)
    return fades(y, 0.004, 0.2)


@shot('story/sash', group='story', br=64)
def sash():
    """An upstairs window going up: old paint, a cord in the frame, and a knock at the top."""
    r = rng('sash')
    n = secs(1.5)
    y = np.zeros(n)
    at = 0.05
    while at < 0.95:
        u = (at - 0.05) / 0.9
        add(y, tap(r, 0.06, [(230, 0.03, 0), (520, 0.025, -1), (1130, 0.015, -4), (2300, 0.008, -9)], 0.0014, 0.4, (900, 5000)), secs(at), (0.25 + 0.5 * np.sin(np.pi * u)) * r.uniform(0.5, 1))
        at += r.uniform(0.012, 0.03)
    drag = bp(r.normal(size=n), 260, 2400, 1) * np.interp(np.arange(n) / SR, [0, 0.08, 0.6, 0.93, 1.0], [0, 0.6, 1, 0.8, 0])
    y += 0.09 * drag / rms(drag)
    add(y, tap(r, 0.4, [(118, 0.1, 0), (235, 0.08, -1), (470, 0.05, -4), (1350, 0.02, -10)], 0.002, 0.2), secs(0.97), 2.2)
    return fades(wet(y, room(0.5, 0.4, r, 0.01), 0.1)[:n].mean(1), 0.004, 0.25)


def slip(r, dur, rate, modes, seed_jitter=0.12):
    """Wood or leather that sticks and lets go, over and over. `rate` is [(second, times a second), ...]."""
    y = np.zeros(secs(dur) + secs(0.1))
    at, i = 0.02, 0
    while at < dur - 0.06:
        f = float(np.interp(at, *zip(*rate)))
        g = np.sin(np.pi * np.clip(at / dur, 0.02, 0.98)) ** 0.6
        add(y, tap(r, 0.08, modes, 0.0006, 0.12, (1500, 7000)), secs(at), g * r.uniform(0.6, 1))
        at += (1 / f) * r.uniform(1 - seed_jitter, 1 + seed_jitter)
        i += 1
    return y[:secs(dur)]


@many('shot', 'story/creak', 3, group='story', br=56)
def creak(i):
    """One long creak: a stair, a gate, a heavy man in leather."""
    r = rng(f'creak{i}')
    base = (340, 260, 480)[i]
    rate = (((0, 16), (0.5, 44), (1.3, 21)), ((0, 34), (0.8, 17), (1.6, 29)), ((0, 22), (0.4, 61), (0.9, 38)))[i]
    dur = (1.4, 1.7, 1.0)[i]
    y = slip(r, dur, rate, [(base, 0.03, 0), (base * 2.13, 0.022, 1), (base * 3.4, 0.014, -2), (base * 5.7, 0.008, -7)])
    return fades(wet(y, room(0.35, 0.3, r, 0.006), 0.12)[:secs(dur)].mean(1), 0.003, 0.12)


@many('shot', 'story/chair', 3, group='story', br=56)
def chair(i):
    """Four legs over a wooden floor."""
    r = rng(f'chair{i}')
    dur = (0.75, 0.55, 0.95)[i]
    f0 = (128, 171, 104)[i]
    y = slip(r, dur - 0.12, ((0, f0 * 0.8), (dur * 0.4, f0 * 1.25), (dur, f0 * 0.7)), [(410, 0.018, 0), (760, 0.016, 1), (1460, 0.01, -2), (2650, 0.006, -7)], 0.05)
    y = np.pad(y, (0, secs(0.12)))
    y = y / np.max(np.abs(y))
    add(y, tap(r, 0.25, [(150, 0.05, 0), (330, 0.04, -2), (900, 0.02, -8)], 0.0015, 0.15), secs(dur - 0.2), 0.7)
    return fades(wet(y, room(0.4, 0.35, r, 0.008), 0.12)[:secs(dur)].mean(1), 0.003, 0.08)


@many('shot', 'story/mug', 3, group='story', br=56)
def mug(i):
    """A mug put down on a wooden counter."""
    r = rng(f'mug{i}')
    f = (1180, 1320, 1040)[i]
    y = np.zeros(secs(0.42))
    pot = [(f, 0.07, -2), (f * 1.62, 0.05, -5), (f * 2.71, 0.03, -9), (205, 0.05, 0), (118, 0.07, -2), (410, 0.03, -5)]
    add(y, tap(r, 0.35, pot, 0.0008, 0.12), secs(0.004), 1)
    add(y, tap(r, 0.3, pot, 0.0008, 0.12), secs(0.004 + (0.052, 0.038, 0.066)[i]), 0.35)
    return fades(y, 0.0008, 0.12)


# ---------------------------------------------------------------- bells

def ding(f, dur, bright=0.0):
    t = t_axis(dur)
    return sum(db(g) * np.sin(2 * np.pi * f * m * t + m) * 10 ** (-3 * t / d) for m, g, d in ((1, 0, dur * 1.1), (1.004, -6, dur), (2.71, -8 + bright, dur * 0.5), (5.2, -15 + bright, dur * 0.25), (8.1, -23 + bright, dur * 0.12))) * np.minimum(1, t / 0.0006)


@shot('story/shop-bell', group='story', br=56)
def shop_bell():
    """The one on a spring over the door."""
    r = rng('shop-bell')
    y = np.zeros(secs(2.0))
    at, gap, g = 0.01, 0.075, 1.0
    while g > 0.05:
        add(y, ding(2090 * r.uniform(0.997, 1.003), 0.9, 4), secs(at), g * r.uniform(0.75, 1))
        at += gap * r.uniform(0.85, 1.15)
        gap *= 1.05
        g *= 0.78
    return fades(y, 0.0006, 0.5)


@shot('story/small-bell', group='story', br=48)
def small_bell():
    """One ding, from something no bigger than an egg cup."""
    return fades(ding(2960, 1.3), 0.0006, 0.4)


# ---------------------------------------------------------------- machines

@loop('story/toothbrush', group='story', br=56)
def toothbrush():
    """Two minutes, on a timer, in somebody's mouth. Exactly two seconds of it, so it can go round."""
    r = rng('toothbrush')
    dur, n = 2.0, secs(2.0)
    t = np.arange(n) / SR
    wob = 1.6 * np.sin(2 * np.pi * 1.5 * t) + 0.9 * np.sin(2 * np.pi * 4 * t + 1)
    ph = 2 * np.pi * 248 * t + wob
    y = sum(db(g) * np.sin(k * ph + k * k) for k, g in ((1, -1), (2, 0), (3, -4), (4, -5), (5, -9), (6, -8), (8, -14), (11, -18), (15, -24)))
    mouth = 0.62 + 0.38 * np.sin(2 * np.pi * 1.5 * t + 0.6) * np.cos(2 * np.pi * 0.5 * t)
    foam = noise(dur, ((300, -14), (900, -2), (2600, 0), (6000, -6), (12000, -18)), r) * np.abs(np.sin(ph / 2)) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t))
    return y / rms(y) * mouth + 0.32 * foam


def suck(r, n, dur, f):
    """A vacuum cleaner's motor and its air. `f` is turns a second, all along."""
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = sum(db(g) * np.sin(k * ph + r.random() * 6) for k, g in ((1, 0), (2, -4), (3, -9), (6, -11), (7, -6), (14, -15)))
    air = noise(dur, ((90, -14), (300, -3), (900, 0), (2400, -4), (6000, -11), (14000, -24)), r)[:n]
    return y / rms(y) * 0.55 + air


@loop('story/hoover', group='story', br=64)
def hoover():
    """Terry, at four in the morning."""
    r = rng('hoover')
    dur, n = 4.0, secs(4.0)
    t = np.arange(n) / SR
    x = suck(r, n, dur, np.full(n, 291.0))
    for at in (0.7, 1.9, 2.2, 3.4):  # What it finds on the carpet.
        wrap_add(x, tap(r, 0.12, [(700, 0.02, 0), (1500, 0.015, -1), (3200, 0.01, -4)], 0.0006, 0.3), secs(at), 3.0)
    return x * (1 + 0.09 * np.sin(2 * np.pi * 0.5 * t) + 0.05 * np.sin(2 * np.pi * 1.25 * t))


@shot('story/hoover-off', group='story', br=64)
def hoover_off():
    """And then somebody pulls the plug."""
    r = rng('hoover-off')
    dur, n = 2.8, secs(2.8)
    t = np.arange(n) / SR
    run = np.where(t < 0.7, 1, np.exp(-(t - 0.7) / 0.62))
    x = suck(r, n, dur, 291 * run) * np.where(t < 0.7, 1, run ** 1.5)
    add(x, click(r, 1800, 0.03, 500, -4, 1), secs(0.69), 2.0)
    return fades(x, 0.12, 0.3)


@shot('story/sizzle', group='story', br=64)
def sizzle():
    """An egg going in a pan."""
    r = rng('sizzle')
    dur, n = 3.4, secs(3.4)
    t = np.arange(n) / SR
    fat = bp(r.normal(size=n), 2600, 11000, 1) * (0.4 + 0.6 * np.exp(-t / 0.5)) * (1 + 0.5 * slow(dur, r, 18)[:n])
    y = 0.2 * fat / rms(fat)
    for at in np.sort(r.uniform(0.03, 3.1, 190)):
        add(y, click(r, r.uniform(1800, 6500), 0.016, r.uniform(600, 2000), -5, 1), secs(at), r.uniform(0.1, 0.9) ** 2 * (1.3 if at < 0.5 else 0.7))
    return fades(hp(y, 500, 1), 0.02, 0.8)


@shot('story/spray', group='story', br=56)
def spray():
    """One squirt of paint."""
    r = rng('spray')
    n = secs(1.0)
    t = np.arange(n) / SR
    y = peak(bp(r.normal(size=n), 1700, 14000, 1), 6200, 0.8, 6) * np.interp(t, [0, 0.015, 0.05, 0.6, 0.68, 0.75], [0, 1.2, 1, 0.92, 0.5, 0])
    add(y, click(r, 2400, 0.03, 700, -6, 1), secs(0.004), 1.5)
    return fades(y, 0.001, 0.1)


@shot('story/spray-rattle', group='story', br=56)
def spray_rattle():
    """The pea in the can."""
    r = rng('spray-rattle')
    y = np.zeros(secs(1.6))
    at = 0.02
    while at < 1.25:
        add(y, tap(r, 0.12, [(1350, 0.05, 0), (2280, 0.04, -1), (3650, 0.03, -4), (5400, 0.02, -8), (620, 0.03, -6)], 0.0004, 0.12), secs(at), r.uniform(0.55, 1))
        at += r.uniform(0.066, 0.092)
    return fades(y, 0.001, 0.2)


@shot('story/hooves', group='story', br=56)
def hooves():
    """A horse at a walk, on a road."""
    r = rng('hooves')
    y = np.zeros(secs(3.9))
    for k in range(13):
        f = (760, 640, 720, 600)[k % 4]
        at = 0.02 + k * 0.285 + (0.03 if k % 2 else 0) + r.uniform(-0.008, 0.008)
        add(y, tap(r, 0.22, [(f, 0.05, 0), (f * 1.51, 0.035, -4), (f * 2.4, 0.02, -9), (170, 0.05, -5)], 0.0009, 0.16, (1800, 7000)), secs(at), (1, 0.75, 0.9, 0.7)[k % 4])
        add(y, tap(r, 0.12, [(f * 1.2, 0.02, 0), (2900, 0.01, -5)], 0.0006, 0.3), secs(at + 0.036), 0.25)  # The toe, after the heel.
    return fades(wet(y, room(0.7, 0.6, r, 0.02), 0.14)[:len(y)].mean(1), 0.001, 0.4)


# ---------------------------------------------------------------- traffic lights, and the people who talk to them

def relay(r, low=1.0):
    """The box beside a traffic light changing its mind: a coil pulls an iron arm over, inside a steel cupboard on a pavement."""
    y = np.zeros(secs(0.5))
    box = [(92 * low, 0.07, -2), (171 * low, 0.06, 0), (318 * low, 0.045, -1), (560 * low, 0.03, -4), (1240 * low, 0.014, -7), (2650 * low, 0.007, -11)]
    add(y, tap(r, 0.4, box, 0.0009, 0.1, (1800, 7000)), secs(0.002), 1.0)
    add(y, click(r, 1900 * low, 0.05, 500, -7, 2), secs(0.0025), 0.55)
    add(y, tap(r, 0.3, box, 0.0009, 0.08, (1800, 7000)), secs(0.021), 0.3)
    return y


@many('shot', 'story/relay', 2, group='story', br=56)
def one_relay(i):
    """One clunk, across an empty road."""
    r = rng(f'relay{i}')
    y = np.pad(relay(r, (1.0, 0.86)[i]), (0, secs(0.7)))
    return fades(wet(y, room(1.1, 0.9, r, 0.03, early=((0.034, 0.3), (0.061, 0.2))), 0.16)[:len(y)].mean(1), 0.0006, 0.5)


def relays(name, dur, times):
    """Many of them, each further off than the last: quieter, duller, and more of the street than of the thing itself."""
    r = rng(name)
    out = np.zeros((secs(dur), 2))
    for at, far in times:
        y = lp(relay(r, r.uniform(0.84, 1.05)), 7500 / (1 + 5 * far) + 450, 1)
        add(out, pan(y, r.uniform(-0.35, 0.35) * (1 - 0.4 * far)), secs(at), 1 / (1 + 6 * far))
    return fades(wet(out, room(1.8, 1.6, r, 0.05, early=((0.05, 0.25), (0.12, 0.2))), 0.34)[:secs(dur)], 0.0006, 0.9)


@shot('story/relays-away', group='story', br=64)
def relays_away():
    """Green, green, green, all the way up the hill."""
    return relays('relays-away', 5.0, [(0.02 + 3.6 * (1 - 0.8 ** k) / (1 - 0.8 ** 8), k / 8) for k in range(9)])


@shot('story/relays-city', group='story', br=64)
def relays_city():
    """Forty-two of them, spreading out through streets with nobody in them, quicker and further off."""
    r = rng('relays-city-when')
    return relays('relays-city', 5.4, [(0.02 + 4.2 * (k / 41) ** 0.55 + r.uniform(-0.03, 0.03) * (k > 0), min(1.0, 0.03 * k)) for k in range(42)])


@shot('story/relays-all', group='story', br=64)
def relays_all():
    """Every one along the river, nearly at once."""
    r = rng('relays-all-when')
    return relays('relays-all', 3.4, [(0.02 + abs(r.normal(0, 0.55)), r.uniform(0.05, 1)) for _ in range(46)])


def mains(r, dur):
    """An old transformer: a hundred hertz and what sits on top of it. Goes round clean in whole seconds."""
    t = t_axis(dur)
    y = sum(db(g) * np.sin(2 * np.pi * f * t + r.random() * 6) for f, g in ((50, -9), (100, 0), (150, -13), (200, -5), (300, -7), (400, -14), (500, -12), (700, -17), (900, -20), (1100, -24)))
    return y / rms(y) * (1 + 0.07 * np.sin(2 * np.pi * t * 1.0) + 0.05 * np.sin(2 * np.pi * t / dur)) + 0.05 * noise(dur, ((200, -6), (1500, 0), (5000, -8), (12000, -24)), r)


@loop('story/light-hum', group='story', br=48)
def light_hum():
    """A traffic light, humming to itself."""
    return mains(rng('light-hum'), 4.0)


@loop('story/light-beep', group='story', br=48)
def light_beep():
    """The same, and a crossing at night with nobody on it: once a second."""
    r = rng('light-beep')
    y = mains(r, 4.0) * 0.6
    for k in range(4):
        t = t_axis(0.11)
        wrap_add(y, fades(np.sin(2 * np.pi * 1880 * t) + 0.2 * np.sin(2 * np.pi * 3760 * t + 1), 0.004, 0.02), secs(0.3 + k), 0.9)
    return y


@shot('story/venetia-beep', group='story', br=64)
def venetia_beep():
    """A woman of seventy-two being the green man, very well. Two octaves under the real one, with her lips where the real one is."""
    r = rng('venetia-beep')
    y = np.zeros(secs(3.4))
    for k in range(17):
        d = r.uniform(0.082, 0.098)
        n = secs(d)
        t = np.arange(n) / SR
        f = 470 * (1 + 0.02 * np.sin(np.pi * t / d) - 0.05 * np.exp(-t / 0.008)) * r.uniform(0.985, 1.012) * (1 - 0.0016 * k)
        ph = 2 * np.pi * np.cumsum(f) / SR
        v = sum(db(-6.5 * np.log2(h) + 15 * np.exp(-((h * 470 - 1880) / 420) ** 2) + 7 * np.exp(-((h * 470 - 470) / 200) ** 2) - (9 if h in (2, 3) else 0)) * np.sin(h * ph + h) for h in range(1, 14))
        breath = bp(r.normal(size=n), 1500, 7000, 1)
        e = np.minimum(1, t / 0.008) * np.clip((d - t) / 0.014, 0, 1)
        add(y, (v / rms(v) + 0.09 * breath / rms(breath)) * e, secs(0.05 + k * 0.176 + r.uniform(-0.006, 0.006)), 1 - 0.018 * k)
        add(y, tap(r, 0.03, [(900, 0.01, 0), (2100, 0.006, -4)], 0.002, 0.3), secs(0.046 + k * 0.176), 0.35)  # Her lips.
    return fades(y, 0.004, 0.2)


# ---------------------------------------------------------------- cars in the rain, and a cab on a tape

def by(name, dur, near, speed, rpm):
    """Somebody else's car on a wet road: `near` and `speed` are curves over the time it takes, `rpm` its engine."""
    r = rng(name)
    n = secs(dur)
    t = np.arange(n) / SR
    close, v, turn = (np.interp(t, *zip(*q)) for q in (near, speed, rpm))
    water = noise(dur, ((120, -12), (400, -5), (1300, 0), (3500, -2), (8000, -9), (15000, -22)), r)[:n]
    dull = lp(water, 900, 1)
    tyres = (water * close ** 2 + 1.4 * dull * close) * v ** 1.6
    ph = 2 * np.pi * np.cumsum(turn / 60 * 2) / SR
    engine = lp(sum(db(g) * np.sin(k * ph + k) for k, g in ((1, 0), (2, -2), (3, -7), (4, -6), (6, -11), (8, -15))) * (1 + 0.12 * slow(dur, r, 9)[:n]), 700, 1)
    return 0.8 * tyres / rms(water) + 0.17 * engine * close * (0.5 + 0.5 * np.interp(turn, [700, 2600], [0, 1]))


@shot('story/rain-car', group='story', br=64)
def rain_car():
    """From behind, past, and gone."""
    return fades(by('rain-car', 6.0, [(0, 0.05), (1.6, 0.3), (2.7, 1), (3.6, 0.42), (6, 0.04)], [(0, 1), (6, 1)], [(0, 1700), (2.7, 1650), (2.9, 1560), (6, 1500)]), 0.5, 1.2)


@shot('story/rain-car-stops', group='story', br=64)
def rain_car_stops():
    """It comes past and pulls up at the light, a good way ahead, and waits there with its engine running."""
    return fades(by('rain-car-stops', 7.5, [(0, 0.1), (0.9, 0.9), (1.7, 0.5), (3.6, 0.26), (7.5, 0.25)], [(0, 0.9), (1.4, 0.8), (3.6, 0.02), (3.8, 0), (7.5, 0)], [(0, 1500), (1.5, 1300), (3.4, 850), (3.9, 780), (7.5, 780)]), 0.3, 1.8)


@shot('story/rain-car-goes', group='story', br=64)
def rain_car_goes():
    """And off again."""
    return fades(by('rain-car-goes', 6.0, [(0, 0.27), (2.5, 0.2), (6, 0.03)], [(0, 0), (0.5, 0.05), (2.8, 0.8), (6, 1)], [(0, 800), (0.4, 1500), (1.5, 2700), (1.75, 1700), (3.4, 2600), (3.7, 1800), (6, 2100)]), 0.15, 1.4)


@loop('story/dave-cab', group='story', br=24, rate=24000)
def dave_cab():
    """The inside of a diesel cab at four in the morning, on a machine that was left running. Half a minute before it comes round."""
    r = rng('dave-cab')
    dur = 32.0
    n = secs(dur)
    t = np.arange(n) / SR
    # Up a street, slower for a corner, a light, and off again. The two ends meet.
    v = np.interp(t, [0, 5, 8, 10, 14, 17, 21, 24, 27, 32], [0.75, 0.8, 0.4, 0.55, 0.85, 0.3, 0.0, 0.0, 0.5, 0.75])
    rpm = np.interp(t, [0, 5, 8, 8.4, 12, 14, 17, 21, 24, 25.6, 26, 28, 28.4, 32], [1500, 1550, 1100, 1350, 1750, 1600, 1000, 790, 790, 1800, 1250, 1900, 1350, 1500])
    turns = np.sum(rpm / 60) / SR
    ph = 2 * np.pi * np.cumsum(rpm / 60 * (round(turns) / turns)) / SR
    beat = sum(db(g) * np.sin(2 * k * ph + k * 1.7) for k, g in ((0.5, -8), (1, 0), (1.5, -11), (2, -3), (3, -7), (4, -9), (6, -13), (8, -16)))
    knock = bp(r.normal(size=n), 500, 2600, 1) * np.clip(np.sin(2 * ph), 0, 1) ** 9
    road = noise(dur, ((60, 0), (180, -2), (500, -8), (1600, -17), (5000, -32)), r)
    body = noise(dur, ((50, 0), (90, -3), (200, -16)), r)
    y = beat / rms(beat) * (0.75 + 0.25 * v) + 0.55 * knock / rms(knock) * (1 - 0.35 * v) + 1.1 * road * v + 0.6 * body * (0.4 + 0.6 * v)
    for on, off in ((7.2, 10.2), (15.2, 21.6)):
        k = on
        while k < off:
            wrap_add(y, click(r, 1900, 0.05, 460, -5, 2), secs(k), 2.2)
            wrap_add(y, click(r, 1500, 0.05, 400, -5, 2), secs(k + 0.36), 1.9)
            k += 0.72
    return np.tanh(0.45 * cfilt(y, ((60, -24), (160, -8), (320, 0), (1200, 2), (2600, 0), (3400, -12), (5200, -40))))


# ---------------------------------------------------------------- Iggy, and other people's music

A4 = 440.0
NAMES = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}


def hz(n):
    """'C4', 'F#3', 'Bb5'."""
    k = NAMES[n[0]] + n.count('#') - n[1:].count('b') + 12 * (int(n[-1]) - 4)
    return A4 * 2 ** (k / 12)


def reed(f, dur, g, r):
    """A cheap keyboard's idea of a piano: two sines that disagree, bent by a third that dies away."""
    t = t_axis(dur + 0.16)
    e = np.exp(-t / 0.55) * np.minimum(1, t / 0.003) * np.clip((dur + 0.14 - t) / 0.14, 0, 1) ** 1.5
    bend = 1.5 * np.exp(-t / 0.13) * min(1, 700 / f)
    return g * e * (np.sin(2 * np.pi * f * t + bend * np.sin(4 * np.pi * f * t)) + 0.5 * np.sin(2 * np.pi * f * 1.004 * t) + 0.16 * np.sin(2 * np.pi * f * 7 * t) * np.exp(-t / 0.03))


def pipe(f, dur, g, r):
    """Two ranks of organ pipes that take a moment to speak."""
    t = t_axis(dur + 0.25)
    e = np.minimum(1, t / 0.05) * np.clip((dur + 0.2 - t) / 0.2, 0, 1)
    return g * e * sum(db(a) * np.sin(2 * np.pi * f * m * t + r.random() * 6) for m, a in ((0.5, -5), (1, 0), (2, -3), (3, -11), (4, -9), (6, -17), (8, -19)))


def horn(f, dur, g, r):
    """Cornets and tubas, a long way off."""
    t = t_axis(dur + 0.08)
    e = np.minimum(1, t / 0.03) * np.clip((dur + 0.06 - t) / 0.08, 0, 1)
    return g * e * sum(k ** -1.15 * np.sin(2 * np.pi * f * k * t + 0.02 * k * np.sin(2 * np.pi * 5.2 * t)) for k in range(1, 9))


def tune(parts, bpm, dur, voice, r, wrap=False):
    """`parts`: 'C4 1, E4+G4 .5, - 1' and so on, in beats. A minus is a rest; `!` after a note plays it short; `>` plays it louder."""
    y = np.zeros(secs(dur))
    for line, g in parts:
        at = 0.0
        for step in line.split(','):
            what, beats = step.split()
            long = float(beats) * 60 / bpm
            if what != '-':
                short, loud = '!' in what, '>' in what
                for n in what.replace('!', '').replace('>', '').split('+'):
                    (wrap_add if wrap else add)(y, voice(hz(n), long * (0.35 if short else 0.92), g * (1.5 if loud else 1) * r.uniform(0.92, 1.05), r), secs(at + 0.01 + r.uniform(0, 0.008)))
            at += long
    return y


def speaker(y, r, box=0.1):
    """Out of the two little speakers on the thing itself."""
    y = peak(peak(lp(hp(y, 210, 2), 5400, 2), 900, 0.8, 4), 2700, 1.3, 3)
    y = np.tanh(1.7 * y / np.max(np.abs(y))) / 1.7
    return wet(y, room(0.18, 0.14, r, 0.002), box)[:len(y)].mean(1)


IGGY = {
    # name: (beats a minute, seconds, [(line, loudness)])
    'chase': (168, 3.7, [('E5! .25,D#5! .25,E5! .25,F5! .25,E5! .25,D#5! .25,E5! .25,B4! .25,C5! .25,B4! .25,C5! .25,D5! .25,C5! .25,B4! .25,A4! .25,G#4! .25,A4! .25,B4! .25,C5! .25,D5! .25,E5! .25,F5! .25,E5! .25,D#5! .25,E5!> .5,B4! .5,E5!> .5,- .5', 0.8),
                          ('A2! .5,E3+A3+C4! .5,E2! .5,E3+G#3+D4! .5,A2! .5,E3+A3+C4! .5,E2! .5,E3+G#3+D4! .5,A2! .5,E3+A3+C4! .5,B2! .5,F3+A3+D#4! .5,E2!> .5,- .5,E2+E3!> .5,- .5', 0.5)]),
    'waltz': (156, 5.2, [('G4 2,E5 1,D5 2,C5 1,B4 1.5,C5 .5,D5 1,G4 3,- .1', 0.8), ('C3! 1,E3+G3! 1,E3+G3! 1,C3! 1,E3+G3! 1,E3+G3! 1,G2! 1,F3+B3! 1,F3+B3! 1,G2! 1,F3+B3! 1,F3+B3! 1', 0.42)]),
    'round': (176, 5.4, [('E5 1,F5 .5,E5 .5,D#5 1,E5 2,G5 1,A5 .5,G5 .5,F#5 .5,G5 .5,E5 1,C5 2,D5 1,E5 .5,F5 .5,E5 .5,D5 .5,C5 1', 0.62), ('C6 .5,G5 .5,C6 .5,G5 .5,C6 .5,G5 .5,C6 .5,G5 .5,C6 .5,G5 .5,C6 .5,G5 .5,B5 .5,G5 .5,B5 .5,G5 .5,B5 .5,G5 .5,B5 .5,G5 .5,B5 .5,G5 .5,B5 .5,G5 .5', 0.2), ('C3! 1,E3+G3! 1,E3+G3! 1,C3! 1,E3+G3! 1,E3+G3! 1,G2! 1,F3+B3! 1,F3+B3! 1,G2! 1,F3+B3! 1,F3+B3! 1,C3! 1', 0.4)]),
    'gallery': (126, 6.2, [('G4 1,E5 2,E5 1,E5 1,D5 1,C5 1,A4 2,C5 1,G4 3', 0.8), ('- 1,C3! 1,E3+G3! 1,E3+G3! 1,G2! 1,E3+G3! 1,E3+G3! 1,F2! 1,A3+C4! 1,A3+C4! 1,C3! 1,E3+G3! 1,- 1', 0.42)]),
    'weasel': (132, 5.0, [('C5! 1,C5! .5,D5! 1,D5! .5,E5! .5,G5! .5,E5! .5,C5 1.5,A5!> 1.5,D5! 1,F5! .5,E5 1.5,C5 1.2', 0.85), ('C3! 1.5,G2! 1.5,C3! 1.5,G2! 1.5,F2!> 1.5,G2! 1.5,C3! 1.5,C2! 1', 0.5)]),
    'pop': (132, 2.6, [('A5!> 1.5,D5! 1,F5! .5,E5 1.5,C5 1.2', 0.85), ('F2!> 1.5,G2! 1.5,C3! 1.5,C2! 1', 0.5)]),
    'march': (54, 4.9, [('Bb3+Db4+F4 1,Bb3+Db4+F4 .75,Bb3+Db4+F4 .25,Bb3+Db4+F4 2', 0.7), ('Bb1+F2 1,Bb1+Gb2 .75,Bb1+Gb2 .25,Bb1+F2 2', 0.7)]),
    'ballad': (66, 6.3, [('E5 .75,D5 .25,C5 1,B4 .5,A4 1.5,G4 .5,A4 .5,B4 1.6', 0.7), ('A3+C4+E4 2,F3+A3+C4 2,G3+B3+D4 2.4', 0.35), ('A2 2,F2 2,G2 2.4', 0.4)]),
    'soft-shoe': (118, 4.8, [('E5! .67,G5! .33,E5! .67,G5! .33,D5! .67,G5! .33,D5! .67,G5! .33,C5! .67,E5! .33,A4! .67,D5! .33,C5! 1,- 1', 0.7), ('C3! 1,E3+A3! 1,B2! 1,F3+A3! 1,A2! 1,F3+B3! 1,C3! 1,E3+A3+D4! 1', 0.42)]),
    'note': (150, 3.4, [('G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4! .5,G4> 1', 0.9)]),
    'rude': (150, 2.2, [('F#4! .5,F4! .5,C#5!> .5,C4> 2', 0.9), ('F#3! .5,F3! .5,G3!> .5,C2 2', 0.6)]),
    'mash': (90, 1.9, [('C3+Db3+E3+F#3+G3+Ab3+B3+C4+D4+Eb4+F4+Gb4+A4+Bb4+C5 1.6', 0.5)]),
    'wrong': (90, 1.3, [('F#4> 1', 0.9), ('G4 1', 0.5)]),
}


def iggy(name):
    def play():
        r = rng(f'iggy-{name}')
        bpm, dur, parts = IGGY[name]
        return fades(speaker(tune(parts, bpm, dur, reed, r), r), 0.002, 0.25)
    play.__module__ = __name__
    return play


# One by one, because the list of rights reads their names here.
shot('story/keys-chase', group='story', br=46)(iggy('chase'))
shot('story/keys-waltz', group='story', br=46)(iggy('waltz'))
shot('story/keys-round', group='story', br=46)(iggy('round'))
shot('story/keys-gallery', group='story', br=46)(iggy('gallery'))
shot('story/keys-weasel', group='story', br=46)(iggy('weasel'))
shot('story/keys-pop', group='story', br=46)(iggy('pop'))
shot('story/keys-march', group='story', br=46)(iggy('march'))
shot('story/keys-ballad', group='story', br=46)(iggy('ballad'))
shot('story/keys-soft-shoe', group='story', br=46)(iggy('soft-shoe'))
shot('story/keys-note', group='story', br=46)(iggy('note'))
shot('story/keys-rude', group='story', br=46)(iggy('rude'))
shot('story/keys-mash', group='story', br=46)(iggy('mash'))
shot('story/keys-wrong', group='story', br=46)(iggy('wrong'))


@shot('story/organ', group='story', br=58)
def organ():
    """A church organ playing something you nearly know."""
    r = rng('organ')
    y = tune([('G4 1,A4 1,B4 1,D5 1,C5 1.5,B4 .5,A4 1,G4 1,F#4 1,G4 2.4', 0.5), ('B3+D4 2,G3+D4 2,E4+G4 2,D4+F#4 1,B3+E4 1,A3+D4 1,B3+D4 2.4', 0.3), ('G2 2,B2 2,C3 2,D3 1,E3 1,D3 1,G2 2.4', 0.5)], 96, 8.6, pipe, r)
    return fades(wet(y / np.max(np.abs(y)), room(2.6, 2.4, r, 0.03), 0.4)[:secs(8.6)], 0.03, 1.8)


@shot('story/choir', group='story', br=64)
def choir():
    """Two hundred people on one long chord, because somebody has parked."""
    r = rng('choir')
    dur, n = 4.6, secs(4.6)
    t = np.arange(n) / SR
    y = np.zeros((n, 2))
    for note, g in (('C3', 0.8), ('G3', 0.8), ('C4', 1), ('E4', 1), ('G4', 1), ('C5', 0.9), ('E5', 0.7), ('G5', 0.4)):
        for _ in range(5):  # Nobody is quite with anybody else.
            f = hz(note) * (1 + r.normal(0, 0.004)) * (1 + 0.006 * np.sin(2 * np.pi * r.uniform(4.6, 6) * t + r.random() * 6))
            ph = 2 * np.pi * np.cumsum(f) / SR
            late = r.uniform(0, 0.12)
            e = np.clip((t - late) / 0.28, 0, 1) ** 1.4 * np.clip((dur - 1.1 - t) / 0.3, 0, 1)
            y += pan(g * e * sum(np.sin(k * ph + r.random() * 6) / k for k in range(1, 15) if k * hz(note) < 5200), r.uniform(-0.8, 0.8))
    for f0, q, g in ((760, 1.1, 9), (1180, 1.4, 7), (2750, 1.6, 6)):  # They are all singing "ah".
        y = peak(y, f0, q, g)
    y = lp(hp(y, 130, 1), 5200, 1)
    return fades(wet(y / np.max(np.abs(y)), room(2.4, 2.3, r, 0.02), 0.35)[:n], 0.01, 0.9)


@loop('story/brass-band', group='story', br=40)
def brass_band():
    """A brass band the other side of the park. Eight bars, and round again."""
    r = rng('brass-band')
    dur = 16 * 60 / 108
    y = tune([('G4 .75,G4 .25,C5 1,C5 .5,D5 .5,E5 1.5,C5 .5,F5 .75,E5 .25,D5 1,D5 1,G4 1,B4 .75,B4 .25,D5 1,F5 .5,E5 .5,D5 1.5,B4 .5,C5 .75,E5 .25,D5 .5,B4 .5,C5 1.6,- .4', 0.6),
              ('E4! 1,E4+G4! 1,E4! 1,E4+G4! 1,F4! 1,F4+A4! 1,F4! 1,F4+B4! 1,F4! 1,F4+G4! 1,F4! 1,F4+G4! 1,E4! 1,F4+G4! 1,E4 1.6,- .4', 0.3),
              ('C2! 1,G2! 1,C2! 1,G2! 1,D2! 1,A2! 1,G2! 1,D2! 1,G2! 1,D2! 1,G2! 1,D2! 1,C2! 1,G2! 1,C2 1.6,- .4', 0.75)], 108, dur, horn, r, wrap=True)
    y = y / np.max(np.abs(y))
    for k in range(16):  # The big drum gets here best.
        wrap_add(y, tap(r, 0.5, [(62, 0.16, 0), (101, 0.1, -4)], 0.006, 0.05, (300, 1500)), secs(k * 60 / 108), 0.5 if k % 2 == 0 else 0.22)
    h = room(1.4, 1.2, r, 0.03, ch=1)
    y = cfilt(y, ((60, 0), (500, 0), (1100, -5), (2300, -15), (5000, -34)))
    z = cconv(y, h)
    return y / rms(y) + 0.9 * z / rms(z)


@loop('story/hold-music', group='story', br=34)
def hold_music():
    """You are number fourteen in the queue."""
    r = rng('hold-music')
    dur = 32 * 60 / 126
    y = tune([('E5! .5,G5 1,E5! .5,D5 1,C5 1,D5! .5,F5 1,D5! .5,C5 1,A4 1,C5! .5,E5 1,C5! .5,B4 1,A4 1,G4 1,A4! .5,B4! .5,D5 1.5,- .5,E5! .5,G5 1,E5! .5,D5 1,C5 1,D5! .5,F5 1,A5! .5,G5 1,F5 1,E5! .5,D5 1,C5! .5,B4 1,D5 1,C5 3,- 1', 0.6),
              ('C4+E4+B4 1.5,C4+E4+B4 2.5,D4+F4+A4 1.5,D4+F4+A4 2.5,A3+C4+G4 1.5,A3+C4+G4 2.5,G3+B3+F4 1.5,G3+B3+F4 2.5,C4+E4+B4 1.5,C4+E4+B4 2.5,D4+F4+A4 1.5,D4+F4+A4 2.5,G3+B3+F4 1.5,G3+B3+F4 2.5,C4+E4+G4 1.5,C4+E4+G4 2.5', 0.28)], 126, dur, reed, r, wrap=True)
    y = cfilt(y / np.max(np.abs(y)), ((150, -50), (320, -14), (600, 0), (1500, 3), (2900, 1), (3600, -16), (5000, -45)))
    y = np.tanh(2.4 * y / np.max(np.abs(y)))
    return y + 0.012 * noise(dur, ((300, 0), (3400, 0), (4200, -40)), r)


@shot('story/recorder', group='story', br=44)
def recorder():
    """Somebody learning the recorder on a pavement. It is `Hot Cross Buns`."""
    r = rng('recorder')
    y = np.zeros(secs(6.6))
    at = 0.03
    for n, beats, squeak in (('B4', 1, 0), ('A4', 1, 0), ('G4', 2, 0), ('B4', 1, 0), ('A4', 1, 1), ('G4', 2, 0), ('G4', 0.5, 0), ('G4', 0.5, 0), ('G4', 0.5, 0), ('A4', 0.5, 1), ('B4', 1.2, 0)):
        d = beats * 0.52 * r.uniform(0.94, 1.12)
        t = t_axis(d * 0.9)
        f = 2 * hz(n) * (1 + r.uniform(-0.012, 0.016)) * (1 - 0.05 * np.exp(-t / 0.02)) * (1 + 0.004 * np.sin(2 * np.pi * r.uniform(3, 5) * t))
        if squeak:
            f = np.where(t > d * 0.45, f * 2.02, f)
        ph = 2 * np.pi * np.cumsum(f) / SR
        e = np.minimum(1, t / 0.02) * np.clip((d * 0.9 - t) / 0.03, 0, 1)
        blow = bp(r.normal(size=len(t)), 1500, 6000, 1)
        add(y, e * (np.sin(ph) + 0.12 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph) + 0.09 * blow / rms(blow)), secs(at), 1.25 if squeak else 1)
        at += d
    return fades(wet(y, room(0.6, 0.5, r, 0.02), 0.12)[:len(y)].mean(1), 0.004, 0.3)
