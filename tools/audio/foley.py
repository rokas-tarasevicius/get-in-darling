"""Small things: interface noises, phones, and what passengers do in the back."""
import numpy as np
from scipy import signal

from cab import beep, click, spread, tap
from dsp import SR, add, bp, cfilt, db, env, fades, hp, lp, noise, pan, peak, ring, rms, rng, room, secs, slow, t_axis, wet, wrap_add
from kit import loop, many, shot


# ---------------------------------------------------------------- the interface: paper, enamel, relays

@many('shot', 'ui/tick', 2, group='ui', br=48)
def ui_tick(i):
    return 0.8 * click(rng(f'ui-tick{i}'), 2300 + 260 * i, 0.05, 820, -3, 1, (0.003, 0.007))


@shot('ui/pick', group='ui', br=48)
def ui_pick():
    r = rng('ui-pick')
    y = np.zeros(secs(0.12))
    add(y, click(r, 1750, 0.07, 560, -2, 2), 0, 1)
    add(y, tap(r, 0.09, [(410, 0.03, 0), (820, 0.02, -4)], 0.001), secs(0.004), 0.5)
    return fades(y, 0.0004, 0.03)


def paper(r, dur, shape, lo=900, hi=9000, grains=260):
    n = secs(dur)
    y = np.zeros(n)
    e = env(dur, shape, 1.0)
    for _ in range(int(grains * dur / 0.3)):
        at = r.random() * dur
        k = secs(r.uniform(0.001, 0.007))
        ev = r.normal(size=k) * np.hanning(k)
        add(y, ev, secs(at), r.random() ** 3 * e[min(n - 1, secs(at))])
    return bp(y, lo, hi, 1) + 0.12 * bp(r.normal(size=n), lo, hi, 1) * e


@shot('ui/open', group='ui', br=56)
def ui_open():
    """A sheet pulled out of a clipboard."""
    r = rng('ui-open')
    y = paper(r, 0.3, ((0, 0), (0.05, 0.6), (0.18, 1), (0.3, 0)), 700, 8000)
    return fades(y, 0.004, 0.06)


@shot('ui/close', group='ui', br=56)
def ui_close():
    r = rng('ui-close')
    y = paper(r, 0.26, ((0, 0.2), (0.1, 1), (0.16, 0.5), (0.26, 0)), 600, 7000)
    add(y, tap(r, 0.1, [(230, 0.03, 0), (480, 0.02, -4)], 0.002), secs(0.12), 0.4 * np.max(np.abs(y)))
    return fades(y, 0.004, 0.05)


@shot('ui/tear', group='ui', br=64)
def ui_tear():
    """The receipt coming off along the teeth."""
    r = rng('ui-tear')
    n = secs(0.34)
    t = np.arange(n) / SR
    teeth = 0.35 + 0.65 * (signal.sawtooth(2 * np.pi * np.cumsum(np.linspace(70, 230, n)) / SR) > -0.2)
    return fades(bp(r.normal(size=n), 1100, 7500, 1) * teeth * env(0.34, ((0, 0), (0.03, 0.7), (0.25, 1), (0.3, 0.9), (0.34, 0)), 1.2), 0.003, 0.03)


@shot('ui/stamp', group='ui', br=56)
def ui_stamp():
    r = rng('ui-stamp')
    y = np.zeros(secs(0.34))
    add(y, tap(r, 0.3, [(84, 0.07, 0), (158, 0.06, 0), (310, 0.04, -4), (720, 0.02, -9), (1500, 0.012, -13)], 0.005, 0.1, (400, 3000), 0.01), secs(0.02), 1)
    add(y, tap(r, 0.1, spread(1250, 4, r), 0.0008), secs(0.105), 0.16)
    return fades(y, 0.002, 0.08)


@shot('ui/plate', group='ui', br=56)
def ui_plate():
    """An enamel street sign set down on another."""
    r = rng('ui-plate')
    y = tap(r, 0.6, [(1180, 0.16, 0), (1910, 0.13, -3), (2870, 0.1, -5), (4320, 0.06, -9), (610, 0.07, -4), (240, 0.05, -4)], 0.0009, 0.16, (1500, 7000), 0.003)
    add(y, tap(r, 0.3, [(1210, 0.12, 0), (1960, 0.09, -3), (3050, 0.06, -6)], 0.0008), secs(0.047), 0.3)
    return fades(y, 0.0004, 0.2)


@shot('ui/slip', group='ui', br=56)
def ui_slip():
    r = rng('ui-slip')
    return fades(paper(r, 0.2, ((0, 0), (0.08, 1), (0.2, 0)), 1200, 9500, 200), 0.006, 0.05)


# ---------------------------------------------------------------- phones

@shot('story/phone-buzz', group='story', br=64)
def phone_buzz():
    """Two buzzes on a leather seat."""
    r = rng('buzz')
    y = np.zeros(secs(1.45))
    for at in (0.0, 0.72):
        t = t_axis(0.46)
        f = 168 * (1 - 0.35 * np.exp(-t / 0.03))
        ph = 2 * np.pi * np.cumsum(f) / SR
        motor = np.tanh(1.8 * (np.sin(ph) + 0.6 * np.sin(2 * ph + 1) + 0.3 * np.sin(3 * ph))) * env(0.46, ((0, 0), (0.03, 1), (0.41, 1), (0.46, 0)), 1)
        rattle = bp(np.maximum(0, np.sin(ph)) ** 8 * r.normal(size=len(t)), 700, 4200, 1)
        add(y, 0.7 * lp(motor, 900, 1) + 0.6 * rattle * env(0.46, ((0, 0), (0.05, 1), (0.42, 1), (0.46, 0)), 1), secs(at), 1)
    return fades(y, 0.002, 0.05)


@shot('story/phone-ring', group='story', br=64)
def phone_ring():
    """A made-up ringtone: marimba, four bars of nobody's tune."""
    r = rng('ring')
    notes = [(0, 72), (0.16, 76), (0.32, 79), (0.48, 84), (0.72, 81), (0.88, 79), (1.12, 76), (1.28, 74), (1.6, 72), (1.76, 76), (1.92, 79), (2.08, 86), (2.32, 84), (2.56, 79)]
    y = np.zeros(secs(3.4))
    for at, m in notes:
        f = 440 * 2 ** ((m - 69) / 12)
        t = t_axis(0.5)
        add(y, (np.sin(2 * np.pi * f * t) + 0.28 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t / 0.03) + 0.1 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t / 0.01)) * np.exp(-t / 0.13), secs(at), r.uniform(0.85, 1))
    return fades(bp(y, 520, 7000, 1), 0.002, 0.2)


@shot('story/old-phone', group='story', br=64)
def old_phone():
    """A bell telephone: ring ring."""
    y = np.zeros(secs(2.6))
    r = rng('old-phone')
    for burst in (0, 0.6):
        for k in range(16):
            for f, p in ((1180, 0), (1435, 0.5)):
                t = t_axis(0.16)
                add(y, sum(db(g) * np.sin(2 * np.pi * f * m * t + r.random()) * 10 ** (-3 * t / d) for m, g, d in ((1, 0, 0.5), (2.71, -7, 0.3), (5.1, -14, 0.2))), secs(burst + (k + p) * 0.025), 0.3)
    return fades(np.tanh(y * 0.8), 0.001, 0.6)


@shot('story/hang-up', group='story', br=48)
def hang_up():
    r = rng('hang-up')
    y = np.zeros(secs(1.5))
    add(y, bp(click(r, 1500, 0.08, 420, -2, 2), 320, 3400, 1), 0, 1.0)
    for i in range(3):
        t = t_axis(0.22)
        add(y, fades(np.sin(2 * np.pi * 400 * t) + 0.25 * np.sin(2 * np.pi * 800 * t), 0.006, 0.006), secs(0.22 + 0.42 * i), 0.3)
    return fades(bp(y, 300, 3400, 1), 0.001, 0.05)


@shot('story/message', group='story', br=56)
def message():
    y = np.zeros(secs(0.75))
    for at, f in ((0, 1319), (0.11, 1760)):
        t = t_axis(0.6)
        add(y, (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.04)) * np.exp(-t / 0.14), secs(at), 0.8)
    return fades(y, 0.001, 0.1)


# ---------------------------------------------------------------- in the back

@shot('story/camera', group='story', br=56)
def camera():
    r = rng('camera')
    y = np.zeros(secs(0.3))
    add(y, click(r, 2600, 0.05, 900, -6, 2), 0, 0.8)
    k = secs(0.05)
    add(y, bp(r.normal(size=k), 1200, 6000, 1) * np.hanning(k), secs(0.02), 0.08)
    add(y, click(r, 1900, 0.07, 620, -4, 3), secs(0.075), 1)
    return fades(y, 0.0004, 0.05)


@shot('story/zip', group='story', br=64)
def zip_():
    r = rng('zip')
    dur = 0.62
    y = np.zeros(secs(dur))
    at, rate = 0.0, 120
    while at < dur - 0.03:
        u = at / dur
        add(y, ring(np.r_[1.0, np.zeros(secs(0.008))], [(r.uniform(2600, 3300) * (1 + 0.25 * u), 0.006, 0), (r.uniform(5200, 6400), 0.004, -3), (1300, 0.007, -8)]), secs(at), (0.5 + 0.5 * np.sin(np.pi * u)) * r.uniform(0.6, 1))
        at += 1 / (rate + 190 * u)
    return fades(y, 0.004, 0.02)


@shot('story/clink', group='story', br=64)
def clink():
    """Two glasses."""
    r = rng('clink')
    y = np.zeros(secs(1.1))
    for at, f, g in ((0, 2140, 1), (0.0015, 2470, 0.8), (0.21, 2140, 0.16)):
        add(y, tap(r, 0.9, [(f, 0.7, 0), (f * 2.32, 0.4, -5), (f * 3.98, 0.22, -9), (f * 0.51, 0.1, -12)], 0.0003, 0.1, (3000, 9000), 0.002), secs(at), g)
    return fades(y, 0.0004, 0.3)


@shot('story/keys', group='story', br=64)
def keys():
    r = rng('keys')
    y = np.zeros(secs(0.9))
    for _ in range(34):
        f = r.uniform(3200, 8200)
        add(y, tap(r, 0.12, [(f, 0.07, 0), (f * 1.37, 0.05, -3), (f * 1.81, 0.03, -7)], 0.0002), secs(r.beta(1.6, 3) * 0.75), r.random() ** 2)
    return fades(y, 0.002, 0.15)


@shot('story/kettle', group='story', br=64)
def kettle():
    """Coming to the boil, then the switch."""
    r = rng('kettle')
    dur = 5.2
    n = secs(dur)
    t = np.arange(n) / SR
    rise = np.clip(t / 4.3, 0, 1) ** 1.4 * np.where(t < 4.45, 1, np.exp(-(t - 4.45) / 0.35))
    roar = noise(dur, ((60, -14), (180, -2), (420, 0), (900, -4), (2200, -13), (6000, -30)), r) * rise
    bub = np.zeros(n)
    from weather import bubble
    for _ in range(620):
        at = r.beta(4, 1.6) * 4.7
        add(bub, fades(bubble(r.uniform(3, 11), 0.06, 0.05), 0.001, 0.01), secs(at), r.random() ** 2 * (at / 4.7) ** 2)
    y = roar + 0.8 * bub / rms(bub) * rise
    add(y, click(r, 1300, 0.09, 380, 0, 2), secs(4.42), 3.2)
    return fades(y, 0.4, 0.4)


@shot('story/heartbeat', group='story', br=40, sr=24000)
def heartbeat():
    r = rng('heart')
    y = np.zeros(secs(3.4))
    for k in range(4):
        for off, f, g in ((0, 48, 1), (0.31, 62, 0.62)):
            add(y, tap(r, 0.25, [(f, 0.16, 0), (f * 1.7, 0.1, -5), (f * 3.1, 0.05, -14)], 0.014), secs(k * 0.84 + off), g)
    return fades(y, 0.002, 0.2)


# ---------------------------------------------------------------- the street

@many('shot', 'traffic/bell', 2, group='traffic', br=64)
def bike_bell(i):
    """A thumb bell: ding-ding."""
    r = rng(f'bike-bell{i}')
    y = np.zeros(secs(1.5))
    f = (2093, 1865)[i]
    for at, g in ((0, 1), (0.135, 0.85)):
        t = t_axis(1.3)
        add(y, sum(db(a) * np.sin(2 * np.pi * f * m * (1 + 0.0009 * s) * t + r.random() * 6) * 10 ** (-3 * t / d) for m, a, d in ((1, 0, 1.6), (2.74, -6, 0.7), (5.2, -13, 0.35), (1.5, -12, 0.9)) for s in (-1, 1)), secs(at), g)
    return fades(y, 0.0006, 0.5)


@many('shot', 'traffic/whoosh', 2, group='traffic', br=64)
def whoosh(i):
    """Something going by much too close."""
    r = rng(f'whoosh{i}')
    dur = 0.75
    n = secs(dur)
    t = np.arange(n) / SR
    g = 1 / (1 + ((t - 0.3) / np.where(t < 0.3, 0.07, 0.11)) ** 2)
    x = np.stack([bp(r.normal(size=n), 90, 700, 1) + 0.7 * bp(r.normal(size=n), 500, 3600, 1) * g for _ in range(2)], 1)
    p = np.clip((t - 0.3) / 0.22, -1, 1) * (0.8 if i else -0.8)
    a = (p + 1) * np.pi / 4
    return fades(x * g[:, None] * np.stack([np.cos(a), np.sin(a)], 1), 0.03, 0.15)


@shot('street/ice-cream', group='street', br=64, sr=32000)
def ice_cream():
    """Greensleeves through a horn loudspeaker, a shade out of tune, two streets away in July."""
    r = rng('ice-cream')
    beat = 0.21
    # (note, sixths of a bar) in A minor; the tune is older than copyright.
    tune = [(69, 2), (72, 4), (74, 2), (76, 3), (77, 1), (76, 2), (74, 4), (71, 2), (67, 3), (69, 1), (71, 2), (72, 4), (69, 2), (69, 3), (68, 1), (69, 2), (71, 4), (68, 2), (64, 4)]
    y = np.zeros(secs(sum(n for _, n in tune) * beat + 2.0))
    at = 0.0
    for m, n in tune:
        f = 440 * 2 ** ((m + 12 - 69) / 12) * 1.006
        t = t_axis(1.5)
        add(y, (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2 * f * t + 0.4) + 0.32 * np.sin(2 * np.pi * 3.01 * f * t) + 0.14 * np.sin(2 * np.pi * 5.43 * f * t) * np.exp(-t / 0.05)) * np.exp(-t / 0.42) * np.minimum(1, t / 0.002), secs(at), r.uniform(0.85, 1))
        at += n * beat
    y = np.tanh(1.5 * y / np.max(np.abs(y)) * 1.6)
    return fades(peak(bp(y, 480, 3600, 2), 1500, 1.5, 5), 0.002, 0.6)
