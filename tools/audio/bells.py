"""Bells. A bell is a handful of tones that nearly, but not quite, agree, each dying at its own speed.

English church bells are tuned so that five of them make a chord with a minor third in it: hum, prime, tierce, quint, nominal.
Above those come the rim tones, which make the strike. Each tone is really two a hair apart, which is the slow wavering.
The Great Bell and the quarter bells follow the tones measured from the 1945 New Year broadcast (public domain, see sources.json).
"""
import numpy as np

from dsp import SR, bp, db, fades, hp, lp, pan, rms, rng, room, secs, t_axis, wet
from kit import shot

# Tone: (times the nominal, seconds to -60 dB for a bell with a 1 kHz nominal, dB at the strike)
ENGLISH = [(0.25, 17.0, -9), (0.5, 9.0, -4), (0.6, 7.5, -2.5), (0.75, 3.6, -13), (1.0, 4.6, 0), (1.26, 2.4, -14), (1.335, 2.2, -15), (1.505, 2.6, -4), (2.05, 1.6, -4), (2.68, 1.1, -6), (3.36, 0.8, -9), (4.08, 0.6, -12), (4.85, 0.45, -15), (5.6, 0.35, -18)]


def bell(nominal, dur, r, tones=ENGLISH, wobble=0.55, hard=1.0, detune=0.0):
    """One stroke. Big bells ring longer: the time to die goes roughly with one over the root of the pitch."""
    t = t_axis(dur)
    y = np.zeros(len(t))
    slowdown = (1000 / nominal) ** 0.55
    for m, t60, g in tones:
        f = nominal * m * (1 + detune * r.normal())
        if f > 15000:
            continue
        g += r.uniform(-1.5, 1.5) - (1 - hard) * 9 * max(0, np.log2(max(m, 0.5)))
        split = wobble * r.uniform(0.5, 1.5) * (0.35 if m < 0.4 else 1) * (nominal * m / 1000) ** 0.4
        bal = r.uniform(0.78, 0.92)  # one of the pair is always the louder, so it wavers and never goes out
        d = 10 ** (-3 * t / (t60 * slowdown))
        rise = np.minimum(1, t / (0.0008 + 0.012 * (m < 0.4) + 0.004 * (m < 0.8)))
        y += db(g) * d * rise * (bal * np.sin(2 * np.pi * (f - split / 2) * t + r.random() * 6) + (1 - bal) * np.sin(2 * np.pi * (f + split / 2) * t + r.random() * 6))
    # The clapper: iron on bronze.
    k = secs(0.05)
    knock = bp(r.normal(size=k) * np.exp(-np.arange(k) / (0.0035 * SR)), 1100, 6500, 1)
    y[:k] += knock / np.max(np.abs(knock)) * 0.5 * hard * np.max(np.abs(y))
    return y


# The Great Bell, measured stroke by stroke: (times its nominal, seconds to -60 dB, dB at the strike). It is cracked, was turned an
# eighth and is hit with a lighter hammer, and it shows: the loudest tone is the one half as high again, not the nominal.
GREAT = [(0.291, 60, -26), (0.467, 48, -13), (0.602, 42, -11), (0.723, 26, -29), (0.854, 17, -23), (1.0, 28, -4.5), (1.152, 10, -8.5), (1.358, 14, -18), (1.486, 15.5, -5), (1.501, 15.7, 0), (1.796, 13, -20), (2.035, 8.3, -14), (2.103, 12, -25), (2.501, 11, -25), (2.633, 13, -13.5), (2.653, 13, -13), (3.002, 8.8, -25), (3.268, 14, -16), (3.281, 14, -16), (3.914, 9, -17), (3.954, 7.7, -20), (4.578, 8.4, -15), (5.253, 6.7, -14), (5.94, 6, -20), (6.63, 5, -22), (7.34, 4, -25), (8.07, 3.5, -25), (8.9, 3, -28), (9.7, 2.6, -30)]
NOMINAL = {'great': 333.0, 'b': 505.1, 'e': 678.3, 'fs': 770.5, 'gs': 869.6}


def tower(y, r, t60=1.7, mix=0.22):
    """The bell chamber and the square below."""
    h = room(2.4, t60, r, 0.012, ((50, 0), (400, 0), (2000, -5), (6000, -16)), 2, ((0.045, 0.1), (0.11, 0.07), (0.23, 0.04)))
    return wet(pan(y, 0), h, mix)


@shot('bell/clock', group='bells', br=64, sr=32000)
def clock():
    """An ordinary parish clock striking: a hammer on a still bell, thinner than a swung one."""
    r = rng('clock')
    return fades(tower(bell(920, 5.2, r, wobble=0.4, hard=0.75), r)[:secs(5.2)], 0.0005, 2.0)


@shot('bell/tom', group='bells', br=64, sr=32000)
def tom():
    """St Paul's: Great Tom striking the hour, five tons in A flat."""
    r = rng('tom')
    return fades(tower(bell(415, 9, r, wobble=0.35, hard=0.8), r, 2.4, 0.3)[:secs(9)], 0.0005, 4.0)


@shot('bell/great', group='ben', br=64, sr=32000)
def great():
    """Big Ben."""
    r = rng('great')
    dur = 13
    t = t_axis(dur)
    y = np.zeros(len(t))
    for m, t60, g in GREAT:
        rise = np.minimum(1, t / (0.004 + 0.05 * (m < 0.7)))
        y += db(g) * 10 ** (-3 * t / t60) * rise * np.sin(2 * np.pi * NOMINAL['great'] * m * t + r.random() * 6.28)
    # Two hundredweight of hammer.
    k = secs(0.09)
    thud = lp(bp(r.normal(size=k) * np.exp(-np.arange(k) / (0.011 * SR)), 260, 2600, 1), 2200, 1)
    y[:k] += thud / np.max(np.abs(thud)) * 1.1
    return fades(tower(y, r, 2.6, 0.2)[:secs(dur)], 0.001, 7.0)


@shot('bell/quarter-low', group='ben', br=72, sr=32000)
def quarter_low():
    """The fourth quarter bell, B."""
    r = rng('quarter-b')
    return fades(tower(bell(NOMINAL['b'], 6.5, r, wobble=0.35, hard=0.7), r, 2.2, 0.2)[:secs(6.5)], 0.0008, 3.2)


@shot('bell/quarter-high', group='ben', br=72, sr=32000)
def quarter_high():
    """The third, E. The first and second are this one, higher."""
    r = rng('quarter-e')
    return fades(tower(bell(NOMINAL['e'], 5.8, r, wobble=0.4, hard=0.7), r, 2.2, 0.2)[:secs(5.8)], 0.0008, 2.8)
