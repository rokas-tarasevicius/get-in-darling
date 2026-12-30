"""The cab itself: switches, relay, wipers, doors, handbrake, meter, printer, card reader, horn, and what happens when it hits things.

Knocks are built the way they happen: a short push, a set of ringing parts, and the box round them. Plastic rings short and dull,
sheet steel longer, glass high.
"""
import numpy as np
from scipy import signal

from dsp import SR, add, bp, cfilt, db, env, fades, hp, lp, noise, pan, peak, ring, rms, rng, room, secs, slow, t_axis, wet, wrap_add
from kit import hold, loop, many, shot


def tap(r, dur, parts, push=0.0012, hiss=0.0, hiss_band=(1500, 8000), hiss_t=0.004):
    """One knock. `parts` is [(Hz, seconds to die, dB)]."""
    n = secs(dur)
    p = np.zeros(n)
    k = max(3, secs(push))
    p[:k] = np.hanning(k + 2)[1:-1]
    y = ring(p, [(f * r.uniform(0.985, 1.015), t * r.uniform(0.9, 1.1), g + r.uniform(-1, 1)) for f, t, g in parts])
    y /= np.max(np.abs(y)) + 1e-9
    if hiss:
        y += hiss * bp(r.normal(size=n) * np.exp(-np.arange(n) / (hiss_t * SR)), *hiss_band, 1)
    return y


def spread(f, n, r, jitter=0.12, lo=-14, t=(0.01, 0.03)):
    """A handful of parts round a pitch, for a small stiff object."""
    return [(f * (1 + 0.62 * i) * r.uniform(1 - jitter, 1 + jitter), r.uniform(*t) / (1 + 0.25 * i), lo * i / n * 1.4) for i in range(n)]


def click(r, f, dur=0.06, body=420, body_db=-9, bounce=2, t=(0.006, 0.014)):
    """A switch or relay: metal meets metal two or three times inside a plastic box."""
    y = np.zeros(secs(dur))
    at, g = 0.0, 1.0
    for _ in range(bounce):
        add(y, tap(r, min(0.04, dur), spread(f, 6, r, t=t), 0.0003, 0.25, (2500, 9000), 0.0012), secs(at), g)
        at += r.uniform(0.0016, 0.0045)
        g *= r.uniform(0.3, 0.55)
    y += db(body_db) * tap(r, dur, [(body, 0.03, 0), (body * 1.9, 0.02, -4), (body * 3.1, 0.014, -8)], 0.0009)
    return fades(y, 0.0002, 0.012)


@many('shot', 'cab/tick', 3, group='cab', br=64)
def ind_tick(i):
    """Indicator relay closing."""
    return click(rng(f'tick{i}'), 2150, 0.07, 540, -7, 2)


@many('shot', 'cab/tock', 3, group='cab', br=64)
def ind_tock(i):
    """Indicator relay letting go: lower and softer."""
    return 0.8 * click(rng(f'tock{i}'), 1560, 0.07, 430, -5, 2)


@shot('cab/switch-on', group='cab')
def switch_on():
    """The hire light: a proper rocker switch, with a relay behind the dash."""
    r = rng('switch-on')
    y = np.zeros(secs(0.22))
    add(y, tap(r, 0.12, [(310, 0.035, 0), (680, 0.03, -2), (1240, 0.02, -4), (2350, 0.012, -7), (3900, 0.008, -12)], 0.0016, 0.18, (2000, 8000), 0.0025), 0, 0.5)
    add(y, click(r, 1720, 0.09, 380, -4, 3), secs(0.021), 1.0)
    add(y, click(r, 2600, 0.05, 700, -10, 2), secs(0.058), 0.28)
    return fades(y, 0.0004, 0.05)


@shot('cab/switch-off', group='cab')
def switch_off():
    r = rng('switch-off')
    y = np.zeros(secs(0.2))
    add(y, tap(r, 0.12, [(270, 0.035, 0), (590, 0.03, -2), (1080, 0.02, -5), (2100, 0.012, -9)], 0.0018, 0.12, (1800, 7000), 0.0025), 0, 0.6)
    add(y, click(r, 1420, 0.09, 340, -3, 3), secs(0.017), 0.9)
    return fades(y, 0.0004, 0.05)


@many('shot', 'cab/button', 2, group='cab')
def button(i):
    r = rng(f'button{i}')
    y = np.zeros(secs(0.16))
    add(y, click(r, 1900 + 200 * i, 0.06, 620, -5, 1, (0.004, 0.009)), 0, 1)
    add(y, click(r, 1500 + 160 * i, 0.06, 520, -4, 1, (0.004, 0.009)), secs(0.085), 0.55)
    return y


@many('shot', 'cab/intercom', 2, group='cab')
def intercom(i):
    """The passenger intercom coming on and going off: a click and the breath of the speaker."""
    r = rng(f'intercom{i}')
    n = secs(0.3)
    t = np.arange(n) / SR
    y = np.zeros(n)
    add(y, bp(click(r, 1300, 0.08, 350, -2, 2), 250, 4200, 1), 0, 1.0)
    air = bp(r.normal(size=n), 500, 3600, 1) * (np.exp(-t / 0.07) if i else np.minimum(1, t / 0.02) * np.exp(-t / 0.09))
    return fades(y + 0.05 * air / rms(air), 0.0004, 0.08)


# ---------------------------------------------------------------- meter, printer, card

def beep(f, dur, r, shape=0.25, a=0.004, b=0.012):
    """A small piezo sounder in a plastic case, not a lab tone."""
    t = t_axis(dur)
    ph = 2 * np.pi * f * t
    y = np.sin(ph) + shape * np.sin(2 * ph + 0.4) + 0.5 * shape * np.sin(3 * ph + 1.1)
    return fades(y, a, b)


@many('shot', 'meter/tick', 3, group='meter')
def meter_tick(i):
    """Another twenty pence. Soft, dry, slightly smug."""
    r = rng(f'meter-tick{i}')
    y = np.zeros(secs(0.13))
    add(y, click(r, 2480, 0.05, 900, -4, 1, (0.004, 0.008)), 0, 1.0)
    add(y, tap(r, 0.09, [(760, 0.028, 0), (1510, 0.02, -5), (2270, 0.012, -9)], 0.0008), secs(0.012), 0.5)
    return fades(y, 0.0003, 0.03)


@shot('meter/start', group='meter')
def meter_start():
    r = rng('meter-start')
    y = np.zeros(secs(0.62))
    add(y, click(r, 1700, 0.09, 460, -3, 2), 0, 0.9)
    add(y, beep(1318, 0.09, r), secs(0.12), 0.30)
    add(y, beep(1760, 0.16, r, b=0.05), secs(0.23), 0.30)
    add(y, click(r, 2300, 0.05, 700, -6, 2), secs(0.24), 0.25)
    return fades(y, 0.0004, 0.1)


@shot('meter/stop', group='meter')
def meter_stop():
    r = rng('meter-stop')
    y = np.zeros(secs(0.6))
    add(y, click(r, 1500, 0.09, 420, -3, 2), 0, 0.9)
    add(y, beep(1760, 0.09, r), secs(0.12), 0.28)
    add(y, beep(1175, 0.2, r, b=0.07), secs(0.23), 0.30)
    return fades(y, 0.0004, 0.1)


@shot('meter/print', group='meter', br=80)
def meter_print():
    """A dot-matrix receipt: head across, paper up, eight lines, then the tear."""
    r = rng('meter-print')
    out = np.zeros(secs(2.75))
    at = 0.05
    add(out, click(r, 1500, 0.08, 400, -3, 2), 0, 0.35)
    case = [(330, 0.02, -4), (720, 0.016, -2), (1350, 0.012, 0), (2240, 0.01, -2), (3400, 0.007, -5), (5200, 0.005, -9)]
    for line in range(8):
        chars = [22, 14, 24, 18, 24, 10, 24, 16][line]
        n = secs(chars * 0.0084)
        pins = np.zeros(n + secs(0.03))
        for c in range(chars):
            for col in range(5):
                j = secs(c * 0.0084 + col * 0.00138) + r.integers(0, 5)
                pins[j] += r.integers(1, 8) / 7 * r.uniform(0.7, 1.1)
        y = ring(pins, case)
        carriage = bp(r.normal(size=len(y)), 300, 1200, 1) * 0.02 * (1 + np.sin(2 * np.pi * 118 * np.arange(len(y)) / SR))
        y = y / np.max(np.abs(y)) * 0.5 + carriage
        add(out, fades(y, 0.002, 0.006), secs(at), 1.0)
        at += n / SR + 0.012
        k = secs(0.05)
        feed = np.zeros(k)
        for s in range(5):
            add(feed, tap(r, 0.012, [(540, 0.01, 0), (1270, 0.007, -3), (2500, 0.005, -8)], 0.0004), secs(s * 0.0085), 0.32)
        add(out, feed, secs(at), 0.7)
        at += 0.056
    at += 0.16
    k = secs(0.3)
    t = np.arange(k) / SR
    rip = hp(r.normal(size=k), 1100, 2) * (np.minimum(1, t / 0.03) * np.exp(-np.maximum(0, t - 0.13) / 0.03)) * (0.45 + 0.55 * (signal.sawtooth(2 * np.pi * np.cumsum(np.linspace(90, 210, k)) / SR) > 0))
    add(out, lp(rip, 7500, 1), secs(at), 0.13)
    return fades(out[:secs(at + 0.34)], 0.0005, 0.05)


@shot('card/beep', group='meter')
def card_beep():
    """Contactless card read."""
    r = rng('card-beep')
    return np.concatenate([beep(2050, 0.17, r, 0.18, b=0.03), np.zeros(secs(0.03))])


@shot('card/ok', group='meter')
def card_ok():
    r = rng('card-ok')
    y = np.zeros(secs(0.5))
    add(y, beep(1568, 0.11, r, 0.15, b=0.03), 0, 0.8)
    add(y, beep(2093, 0.24, r, 0.15, b=0.12), secs(0.13), 0.8)
    return fades(y, 0.001, 0.05)


@shot('card/no', group='meter')
def card_no():
    r = rng('card-no')
    y = np.zeros(secs(0.72))
    for i in range(3):
        add(y, beep(698, 0.13, r, 0.4, b=0.03), secs(0.2 * i), 0.8)
    return fades(y, 0.001, 0.04)


# ---------------------------------------------------------------- wipers

def wipe(r, dur, back):
    """One stroke: the motor leans in, rubber drags through water, the arm knocks as it turns."""
    n = secs(dur)
    t = np.arange(n) / SR
    u = t / dur
    v = np.sin(np.pi * u) ** 0.8
    rub = bp(r.normal(size=n), 340, 3800, 1) * v ** 1.4
    rub = peak(rub, 760 if back else 910, 2.5, 7)
    squeegee = lp(r.normal(size=n), 260, 1) * v * 1.6
    chatter = 1 + 0.35 * np.sin(2 * np.pi * (31 + 9 * u) * t) * np.clip((u - 0.62) * 4, 0, 1)
    motor = sum(np.sin(2 * np.pi * np.cumsum(f * (0.86 + 0.14 * v)) / SR + k) * g for k, (f, g) in enumerate(((97, 0.5), (194, 0.34), (291, 0.2), (582, 0.12), (873, 0.05))))
    y = 0.34 * rub / rms(rub) * chatter + 0.2 * squeegee / rms(squeegee) + 0.55 * motor * (0.55 + 0.45 * v)
    knock = tap(r, 0.12, [(88, 0.07, 0), (171, 0.05, -2), (420, 0.03, -8), (1050, 0.015, -12)], 0.004, 0.05)
    add(y, knock, n - secs(0.075), 1.5 if back else 1.15)
    return y


@many('shot', 'wiper/out', 2, group='wiper', br=64)
def wiper_out(i):
    return fades(wipe(rng(f'wiper-out{i}'), 0.66, False), 0.02, 0.06)


@many('shot', 'wiper/back', 2, group='wiper', br=64)
def wiper_back(i):
    return fades(wipe(rng(f'wiper-back{i}'), 0.66, True), 0.02, 0.06)


@shot('wiper/squeak', group='wiper', br=64)
def wiper_squeak():
    """Rubber on glass that is nearly dry. Used rarely and low."""
    r = rng('wiper-squeak')
    dur = 0.5
    t = t_axis(dur)
    f = 610 + 160 * np.sin(np.pi * t / dur) + 12 * lp(r.normal(size=len(t)), 30) * 8
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.22 * np.sin(3 * ph)) * np.sin(np.pi * t / dur) ** 1.5 * (0.7 + 0.3 * np.sin(2 * np.pi * 37 * t))
    return fades(y + 0.25 * bp(r.normal(size=len(t)), 600, 3000, 1) * np.sin(np.pi * t / dur), 0.02, 0.05)


# ---------------------------------------------------------------- doors, belts, brake, seat

STEEL = [(63, 0.13, 1), (92, 0.12, 2), (134, 0.10, 0), (205, 0.075, -4), (318, 0.06, -7), (510, 0.045, -10), (840, 0.03, -14), (1390, 0.022, -18)]


@many('shot', 'door/shut', 3, group='door', br=80)
def door_shut(i):
    """The big back door of a cab: air, latch, latch again, then the whole side of the thing."""
    r = rng(f'door-shut{i}')
    y = np.zeros(secs(0.85))
    k = secs(0.12)
    air = lp(r.normal(size=k), 500, 1) * np.linspace(0, 1, k) ** 2
    add(y, air / np.max(np.abs(air)), 0, 0.1)
    add(y, tap(r, 0.1, [(1480, 0.02, 0), (2300, 0.014, -3), (3600, 0.01, -7), (820, 0.03, -2)], 0.0008, 0.3, (1500, 8000), 0.003), secs(0.112), 0.36)
    add(y, tap(r, 0.6, STEEL, 0.006, 0.05, (200, 2000), 0.012), secs(0.121), 1.0)
    add(y, tap(r, 0.12, [(1130, 0.03, 0), (1900, 0.02, -3), (3050, 0.012, -8)], 0.0008, 0.2, (1500, 7000), 0.003), secs(0.139), 0.3)
    for _ in range(5):
        add(y, tap(r, 0.05, spread(r.uniform(900, 2600), 3, r), 0.0005), secs(0.14 + abs(r.normal(0, 0.05))), 0.05 * r.random())
    return fades(wet(y, room(0.25, 0.16, r, 0.004), 0.16)[:secs(0.95)].mean(1), 0.002, 0.15)


@many('shot', 'door/open', 2, group='door', br=80)
def door_open(i):
    r = rng(f'door-open{i}')
    y = np.zeros(secs(0.75))
    add(y, tap(r, 0.12, [(620, 0.03, 0), (1240, 0.022, -2), (2100, 0.016, -5), (3300, 0.01, -9)], 0.001, 0.22, (1500, 7500), 0.003), 0, 0.7)
    add(y, tap(r, 0.12, [(480, 0.04, 0), (960, 0.03, -2), (1720, 0.018, -5), (130, 0.05, -4)], 0.0015, 0.2, (1200, 7000), 0.004), secs(0.052 + 0.01 * i), 1.0)
    k = secs(0.24)
    seal = bp(r.normal(size=k), 250, 2600, 1) * np.sin(np.linspace(0, np.pi, k)) ** 2
    add(y, seal / np.max(np.abs(seal)), secs(0.06), 0.11)
    add(y, tap(r, 0.2, [(74, 0.09, 0), (141, 0.07, -3), (300, 0.04, -9)], 0.006), secs(0.4), 0.28)
    return fades(y, 0.0005, 0.1)


@shot('door/lock', group='door')
def door_lock():
    """The doors lock themselves above walking pace. Every London cab does it."""
    r = rng('door-lock')
    y = np.zeros(secs(0.32))
    for at, g in ((0, 1.0), (0.011, 0.7), (0.026, 0.45)):
        add(y, tap(r, 0.16, [(145, 0.05, -1), (330, 0.04, 0), (760, 0.028, -3), (1500, 0.018, -7), (2600, 0.01, -12)], 0.0022, 0.1, (900, 5000), 0.003), secs(at), g)
    return fades(y, 0.0005, 0.08)


@shot('door/unlock', group='door')
def door_unlock():
    r = rng('door-unlock')
    y = np.zeros(secs(0.3))
    for at, g in ((0, 1.0), (0.017, 0.6)):
        add(y, tap(r, 0.16, [(172, 0.045, -1), (395, 0.036, 0), (900, 0.024, -3), (1750, 0.015, -7), (3000, 0.009, -12)], 0.0019, 0.1, (900, 5500), 0.003), secs(at), g)
    return fades(y, 0.0005, 0.08)


@shot('cab/handbrake-on', group='cab')
def handbrake_on():
    """Nine teeth, pulled by somebody who has done it before."""
    r = rng('handbrake-on')
    y = np.zeros(secs(0.62))
    at = 0.01
    for i in range(9):
        add(y, tap(r, 0.07, [(1150 + 42 * i, 0.018, 0), (2050 + 60 * i, 0.012, -2), (3400, 0.008, -7), (430, 0.03, -5)], 0.0005, 0.22, (2000, 9000), 0.0014), secs(at), 0.5 + 0.055 * i)
        at += 0.031 + 0.0035 * i + r.uniform(-0.002, 0.002)
    add(y, tap(r, 0.2, [(96, 0.08, 0), (187, 0.06, -3), (420, 0.04, -9)], 0.005), secs(at - 0.03), 0.5)
    return fades(y, 0.0005, 0.12)


@shot('cab/handbrake-off', group='cab')
def handbrake_off():
    r = rng('handbrake-off')
    y = np.zeros(secs(0.42))
    add(y, click(r, 1850, 0.05, 600, -5, 1), 0, 0.5)
    k = secs(0.09)
    slide = bp(r.normal(size=k), 700, 4000, 1) * np.linspace(0.2, 1, k)
    add(y, slide / np.max(np.abs(slide)), secs(0.03), 0.12)
    add(y, tap(r, 0.25, [(82, 0.09, 0), (160, 0.07, -1), (355, 0.045, -5), (900, 0.02, -10), (1700, 0.013, -14)], 0.004, 0.08), secs(0.118), 1.0)
    return fades(y, 0.0005, 0.1)


@shot('cab/belt', group='cab')
def belt():
    r = rng('belt')
    y = np.zeros(secs(0.55))
    k = secs(0.3)
    zip_ = bp(r.normal(size=k), 900, 5200, 1) * np.sin(np.linspace(0, np.pi, k)) * (0.6 + 0.4 * np.sin(2 * np.pi * 63 * np.arange(k) / SR))
    add(y, zip_ / np.max(np.abs(zip_)), 0, 0.13)
    add(y, tap(r, 0.12, [(980, 0.025, 0), (2150, 0.018, -1), (3700, 0.012, -5), (310, 0.04, -4)], 0.0007, 0.3, (2000, 9000), 0.002), secs(0.33), 1.0)
    add(y, tap(r, 0.1, [(1500, 0.02, 0), (2900, 0.013, -2)], 0.0005, 0.2), secs(0.341), 0.5)
    return fades(y, 0.004, 0.08)


@shot('cab/seat', group='cab', br=64)
def seat():
    """The folding seat snapping back up."""
    r = rng('seat')
    y = np.zeros(secs(0.7))
    k = secs(0.2)
    creak = bp(r.normal(size=k), 300, 1500, 1) * np.linspace(0, 1, k)
    add(y, creak / np.max(np.abs(creak)), 0, 0.07)
    add(y, tap(r, 0.4, [(108, 0.12, 0), (176, 0.1, 0), (287, 0.07, -3), (610, 0.05, -7), (1320, 0.03, -10), (2280, 0.02, -14)], 0.005, 0.08), secs(0.2), 1.0)
    add(y, tap(r, 0.3, [(118, 0.09, 0), (301, 0.05, -4), (640, 0.03, -8)], 0.005), secs(0.283), 0.3)
    return fades(y, 0.003, 0.15)


@many('shot', 'cab/creak', 3, group='cab')
def creak(i):
    """Trim complaining as the body rolls."""
    r = rng(f'creak{i}')
    dur = 0.35 + 0.1 * i
    n = secs(dur)
    y = np.zeros(n)
    at, rate = 0.0, r.uniform(95, 150)
    while at < dur - 0.03:
        u = at / dur
        add(y, ring(np.r_[1.0, np.zeros(secs(0.016))], [(r.uniform(560, 640), 0.018, 0), (1310, 0.012, -3), (2150, 0.008, -9)]), secs(at), np.sin(np.pi * u) ** 1.3 * r.uniform(0.5, 1))
        at += 1 / (rate * (1 - 0.45 * u) * r.uniform(0.85, 1.15))
    return fades(y, 0.004, 0.04)


# ---------------------------------------------------------------- brakes

@loop('cab/brake-rub', group='cab', br=64)
def brake_rub():
    """Pads on discs at the very end of a stop."""
    r = rng('brake-rub')
    dur = 6
    x = noise(dur, ((60, -14), (180, -4), (420, 0), (900, -3), (1900, -10), (4000, -20), (9000, -38)), r)
    x = cfilt(x, ((200, 0), (330, 5), (420, 0), (700, 0), (880, 6), (1050, 0), (4000, 0)))
    t = np.arange(len(x)) / SR
    return x * (1 + 0.55 * np.sin(2 * np.pi * 12 * t / dur * 1.0) ** 3 + 0.4 * slow(dur, r, 20))


@many('shot', 'cab/brake-sing', 2, group='cab')
def brake_sing(i):
    """A last thin note from the brakes, kept well down."""
    r = rng(f'brake-sing{i}')
    dur = 0.9
    t = t_axis(dur)
    f = (1420, 1690)[i] * (1 - 0.018 * t / dur) + 3 * np.sin(2 * np.pi * 5 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = (np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.3 * np.sin(ph * 1.006 + 1)) * env(dur, ((0, 0), (0.25, 0.75), (0.7, 0.9), (0.9, 0)), 1.5) * (1 + 0.15 * np.sin(2 * np.pi * 27 * t))
    return fades(y + 0.06 * bp(r.normal(size=len(t)), 500, 3000, 1) * env(dur, ((0, 0), (0.4, 1), (0.9, 0)), 1), 0.02, 0.06)


# ---------------------------------------------------------------- the electric motor

@loop('cab/hum-out', group='cab', br=64)
def hum_out():
    """The warning hum electric cabs have to make below 12 mph: a soft open fifth that moves a little."""
    r = rng('hum-out')
    dur = 6
    n = secs(dur)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for f, g in ((146.67, -1), (220, 0), (293.33, -3), (440, -4), (586.67, -9), (880, -11), (1173.33, -17), (1760, -23)):
        for det, a in ((-1, 0.22), (0, 1), (1, 0.22)):
            k = round((f + det * 0.5) * dur) / dur
            y += db(g) * a * np.sin(2 * np.pi * k * t + r.random() * 6.28) * (1 + 0.25 * slow(dur, r, 1.2))
    air = noise(dur, ((120, -20), (400, -4), (800, 0), (1600, -8), (4000, -24)), r) * (1 + 0.3 * slow(dur, r, 2))
    return y / rms(y) + 0.3 * air


# ---------------------------------------------------------------- horns

def disc_horn(f, dur, held, r, bright=0.0, ring_=(1900, 2700), rise=0.02):
    """A car horn: a steel diaphragm slapped by its own coil, so every harmonic up to its ring is nearly as loud as the note.
    `held` is the length of the part that goes round: the note is nudged so that it holds a whole number of waves."""
    t = t_axis(dur)
    f = round(f * held) / held
    f_t = f * (1 - 0.035 * np.exp(-t / 0.022)) * (1 + 0.0012 * np.sin(2 * np.pi * round(5 * held) / held * t))
    ph = 2 * np.pi * np.cumsum(f_t) / SR
    y = np.zeros(len(t))
    for k in range(1, int(9000 / f)):
        h = k * f
        g = -1.8 * np.log2(k) - (5.5 + bright * -2) * max(0, np.log2(h / 3000)) * 1.8 - 6 * np.exp(-((h - 1450) / 420) ** 2) + 5 * np.exp(-((h - ring_[0]) / 420) ** 2) + 4 * np.exp(-((h - ring_[1]) / 380) ** 2) + r.uniform(-1.5, 1.5)
        y += db(g) * np.sin(k * ph + r.random() * 6.28) * np.minimum(1, t / (rise * (1 + 0.05 * k)))
    return y / rms(y)


def horn_pair(name, lo, hi, bright=0.0, air=0.03, bal=0.95):
    """Starts, holds, stops. The held part is a whole number of waves of both notes, so it goes round without a seam."""
    r = rng(name)
    s, held = 0.35, 0.8
    dur = s + held + 0.2
    y = disc_horn(lo, dur, held, r, bright, (2100 * r.uniform(0.92, 1.08), 3100 * r.uniform(0.94, 1.06))) + bal * disc_horn(hi, dur, held, r, bright, (2350 * r.uniform(0.92, 1.08), 3350 * r.uniform(0.94, 1.06)))
    breath = noise(held, ((150, -20), (600, 0), (4000, 0), (9000, -20)), r)
    y = y + air * 3 * rms(y) * np.tile(breath, 3)[:len(y)]
    return hp(np.tanh(y * 0.8), 180, 1), s, s + held


@hold('horn/cab', group='cab', br=80)
def horn_cab():
    return horn_pair('horn-cab', 408, 508)


@hold('horn/car-1', group='horns', br=72)
def horn_car1():
    return horn_pair('horn-car1', 420, 500, bright=0.4)


@hold('horn/car-2', group='horns', br=72)
def horn_car2():
    """A cheap one, one note."""
    return horn_pair('horn-car2', 436, 438.5, bright=0.6, bal=0.4)


@hold('horn/car-3', group='horns', br=72)
def horn_car3():
    return horn_pair('horn-car3', 349, 440, bright=0.0)


@hold('horn/van', group='horns', br=72)
def horn_van():
    return horn_pair('horn-van', 330, 415, bright=-0.3)


@hold('horn/bus', group='horns', br=72)
def horn_bus():
    return horn_pair('horn-bus', 293, 369, bright=-0.6)


@hold('horn/lorry', group='horns', br=72)
def horn_lorry():
    """Air horn: two trumpets and a lot of breath."""
    return horn_pair('horn-lorry', 185, 233, bright=-0.8, air=0.08)


@hold('horn/moped', group='horns', br=72)
def horn_moped():
    return horn_pair('horn-moped', 505, 507, bright=0.8, bal=0.3)


# ---------------------------------------------------------------- hitting things

def crumple(r, dur, heavy, glass=0.0, plastic=0.0):
    """Sheet steel folding: one big push, then dozens of small ones as it creases."""
    n = secs(dur)
    out = np.zeros((n, 2))
    add(out, pan(tap(r, min(dur, 0.9), [(41, 0.3, 2), (58, 0.26, 3), (83, 0.2, 2), (121, 0.16, 0), (190, 0.12, -3), (330, 0.09, -7)], 0.012), 0), 0, 1.0 * heavy)
    burst = np.stack([bp(r.normal(size=n), 180, 5200, 1) for _ in range(2)], 1) * np.exp(-np.arange(n) / ((0.03 + 0.05 * heavy) * SR))[:, None]
    out += 0.55 * burst / np.max(np.abs(burst))
    for _ in range(int(26 + 60 * heavy)):
        at = r.gamma(1.3, 0.055 + 0.06 * heavy)
        f = r.uniform(260, 2400) * (0.6 if plastic else 1)
        t60 = (0.03 if plastic else 0.11) * r.uniform(0.5, 1.6)
        ev = tap(r, 0.25, [(f, t60, 0), (f * 1.47, t60 * 0.8, -2), (f * 2.09, t60 * 0.6, -4), (f * 2.9, t60 * 0.5, -7)], 0.0008, 0.3, (1000, 7000), 0.003)
        add(out, pan(ev, r.uniform(-0.8, 0.8)), secs(at), 0.3 * r.random() ** 1.6 * np.exp(-at / 0.25))
    if glass:
        for _ in range(int(120 * glass)):
            at = 0.03 + r.gamma(1.6, 0.16)
            f = r.uniform(2600, 7800)
            ev = tap(r, 0.12, [(f, r.uniform(0.03, 0.1), 0), (f * 1.33, 0.05, -4), (f * 1.9, 0.03, -8)], 0.0002)
            add(out, pan(ev, r.uniform(-1, 1)), secs(at), 0.11 * r.random() ** 2 * np.exp(-at / 0.5))
    out = np.tanh(out * 1.5)
    return fades(out, 0.0003, 0.3)


@many('shot', 'crash/hard', 3, group='crash', br=96)
def crash_hard(i):
    return crumple(rng(f'crash-hard{i}'), 1.9, 1.0, glass=[0.4, 1.0, 0.15][i])


@many('shot', 'crash/mid', 3, group='crash', br=80)
def crash_mid(i):
    return crumple(rng(f'crash-mid{i}'), 1.1, 0.5, plastic=1.0 if i == 1 else 0)


@many('shot', 'crash/tap', 3, group='crash', br=72)
def crash_tap(i):
    """Bumper against something that was there all along."""
    r = rng(f'crash-tap{i}')
    y = tap(r, 0.5, [(72, 0.12, 0), (118, 0.1, 1), (205, 0.07, -1), (390, 0.05, -4), (720, 0.035, -7), (1450, 0.02, -12)], 0.006, 0.16, (400, 3500), 0.012)
    add(y, tap(r, 0.2, spread(640 + 150 * i, 4, r, t=(0.02, 0.05)), 0.001, 0.1), secs(0.03 + 0.012 * i), 0.24)
    return fades(y, 0.0005, 0.12)


@loop('crash/scrape', group='crash', br=96)
def scrape():
    """Paint coming off along a wall."""
    r = rng('scrape')
    dur = 5
    n = secs(dur)
    x = noise(dur, ((90, -12), (250, -5), (600, -2), (1300, 0), (2600, -3), (5000, -8), (9000, -18), (16000, -34)), r, 2, 1)
    x = cfilt(x, ((300, 0), (640, 6), (820, 0), (1180, 7), (1420, 0), (2050, 5), (2400, 0), (9000, 0)))
    g = db(7 * slow(dur, r, 24) + 4 * slow(dur, r, 5))
    for _ in range(70):
        at = r.integers(0, n)
        f = r.uniform(300, 1600)
        ev = tap(r, 0.09, [(f, 0.05, 0), (f * 1.6, 0.035, -4), (f * 2.4, 0.02, -8)], 0.001)
        wrap_add(x, pan(ev, r.uniform(-0.5, 0.5)), at, 1.6 * r.random())
    return x * g[:, None]
