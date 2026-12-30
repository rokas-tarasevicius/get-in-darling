"""Everything else on the road, from outside.

An engine here is what an engine is: a row of small explosions, no two the same, heard through a pipe, a silencer and a lot of
loose metal. Every loop holds whole engine cycles, so it goes round clean and can be played faster or slower.
"""
import numpy as np
from scipy import signal

from dsp import SR, add, bp, cconv, cfilt, db, env, fades, hp, lp, noise, pan, peak, ring, rms, rng, secs, slow, t_axis, wrap_add
from kit import hold, loop, many, shot
from tyres import ROAD_OUT, rolling


def firing(cyl, rpm, dur, r, uneven=0.12, rough=0.05, jitter=0.0):
    """(sample count, sample of each bang, strength of each bang). Uneven cylinders give an engine its burble."""
    cycle = 120 / rpm
    turns = max(1, round(dur / cycle))
    n = int(round(turns * cycle * SR))
    each = 1 + uneven * r.normal(size=cyl)
    off = 0.012 * uneven / 0.12 * r.normal(size=cyl)
    k = np.arange(turns * cyl)
    at = (k + off[k % cyl]) / (turns * cyl) * n + r.normal(size=len(k)) * jitter * SR
    return n, at.astype(int) % n, each[k % cyl] * (1 + rough * r.normal(size=len(k)))


def pulses(n, at, g, shape):
    train = np.zeros(n)
    np.add.at(train, at, g)
    return cconv(train, shape)


def exhaust(cyl, rpm, dur, r, rise=0.0016, pipe=((72, 6, 5), (145, 5, 3), (260, 3, 0)), top=700, uneven=0.12, rough=0.05):
    n, at, g = firing(cyl, rpm, dur, r, uneven, rough)
    k = np.arange(secs(0.03)) / SR
    p = (k / rise) * np.exp(1 - k / rise) - 0.42 * (k / (rise * 3.2)) * np.exp(1 - k / (rise * 3.2))
    y = pulses(n, at, g, p - p.mean())
    shape = [(18, -30), (35, -6)] + [(60, 0), (top, 0), (top * 2, -9), (top * 5, -30), (16000, -70)]
    y = cfilt(y, shape)
    f = np.fft.rfftfreq(n, 1 / SR)
    gain = np.ones(len(f))
    for fc, q, lift in pipe:
        gain += (db(lift)) / (1 + (q * (f / fc - fc / np.maximum(f, 1))) ** 2)
    y = np.fft.irfft(np.fft.rfft(y) * gain, n)
    return y / rms(y), at, g


def clatter(n, at, g, r, parts, len_=0.02, rough=0.35, lag=0.0):
    """The knock of a diesel, the tick of tappets."""
    out = np.zeros(n)
    kinds = 7
    who = r.integers(0, kinds, len(at))
    for i in range(kinds):
        k = secs(len_)
        burst = np.zeros(k)
        m = secs(0.0009)
        burst[:m] = r.normal(size=m)
        ir = ring(burst, [(f * r.uniform(0.96, 1.04), t60 * r.uniform(0.8, 1.2), a + r.uniform(-2, 2)) for f, t60, a in parts])
        m = who == i
        train = np.zeros(n)
        np.add.at(train, (at[m] + int(lag * SR)) % n, g[m] * np.exp(rough * r.normal(size=m.sum())))
        out += cconv(train, fades(ir, 0.0001, 0.004))
    return out / rms(out)


DIESEL = [(640, 0.012, -5), (1150, 0.010, -1), (1720, 0.009, 0), (2350, 0.008, -2), (3100, 0.007, -5), (4400, 0.005, -9)]
TAPPET = [(1900, 0.006, -3), (2900, 0.005, 0), (4300, 0.004, -3), (6100, 0.003, -9)]


def whirr(n, pts, r, wob=1.5):
    dur = n / SR
    k = np.fft.rfftfreq(n, 1 / SR)
    from dsp import curve
    mag = db(curve(k, pts))
    mag[0] = 0
    x = np.fft.irfft(mag * (r.normal(size=len(k)) + 1j * r.normal(size=len(k))), n)
    return x / rms(x)


def tone_cycles(n, f, r, wob=0.0):
    """A steady tone that fits the loop."""
    t = np.arange(n) / n
    k = max(1, round(f * n / SR))
    return np.sin(2 * np.pi * k * t + r.random() * 6.28)


@loop('traffic/petrol', group='traffic', br=64)
def petrol():
    """An ordinary car at 1800 rpm. Mostly you hear its tyres."""
    r = rng('petrol')
    y, at, g = exhaust(4, 1800, 5, r, 0.0013, ((95, 5, 4), (190, 5, 4), (420, 3, 0)), 900, 0.14)
    m = clatter(len(y), at, g, r, TAPPET, 0.01)
    return y + 0.13 * m + 0.4 * whirr(len(y), ((60, -20), (200, -4), (700, 0), (2000, -6), (6000, -22)), r)


@loop('traffic/petrol-idle', group='traffic', br=48)
def petrol_idle():
    r = rng('petrol-idle')
    y, at, g = exhaust(4, 800, 6, r, 0.0021, ((54, 5, 5), (108, 5, 3), (240, 3, 0)), 520, 0.2, 0.09)
    m = clatter(len(y), at, g, r, TAPPET, 0.01)
    return y + 0.07 * m + 0.35 * whirr(len(y), ((60, -14), (180, 0), (600, -4), (2000, -12), (6000, -26)), r)


@many('shot', 'traffic/starter', 2, group='traffic', br=56)
def starter(i):
    """A car waking itself up when the lights change: half a turn of the starter, and it catches."""
    r = rng(f'starter{i}')
    y = np.zeros(secs(0.95))
    k = secs(0.26 + 0.05 * i)
    t = np.arange(k) / SR
    whine = sum(np.sin(2 * np.pi * np.cumsum(f * (0.8 + 0.2 * t / t[-1])) / SR + f) * a for f, a in ((310, 0.5), (620, 0.4), (1240, 0.3), (2170, 0.16)))
    chug = 0.65 + 0.35 * np.sin(2 * np.pi * 13 * t)
    add(y, fades((whine + 0.5 * bp(r.normal(size=k), 400, 2600, 1)) * chug, 0.006, 0.04), 0, 0.3)
    n = len(y) - secs(0.24)
    t = np.arange(n) / SR
    rpm = 820 + 700 * np.exp(-((t - 0.12) / 0.16) ** 2)
    ph = np.cumsum(rpm / 30) / SR  # Two bangs a turn.
    bang = np.exp(-((ph % 1) * 5) ** 1.2) * np.minimum(1, t / 0.05)
    add(y, cfilt(bang - bang.mean(), ((25, -20), (50, 0), (300, 0), (900, -9), (3000, -30))), secs(0.24), 0.8)
    return fades(y, 0.004, 0.3)


@loop('traffic/diesel', group='traffic', br=72)
def diesel():
    """A van at 1900 rpm."""
    r = rng('diesel')
    y, at, g = exhaust(4, 1900, 5, r, 0.0015, ((80, 5, 5), (160, 5, 4), (330, 3, 1)), 800, 0.16, 0.08)
    k = clatter(len(y), at, g, r, DIESEL)
    return y + 0.55 * k + 0.35 * whirr(len(y), ((60, -18), (250, -2), (900, 0), (2600, -5), (8000, -24)), r) + 0.03 * tone_cycles(len(y), 3900, r)


@loop('traffic/diesel-idle', group='traffic', br=64)
def diesel_idle():
    r = rng('diesel-idle')
    y, at, g = exhaust(4, 830, 6, r, 0.0022, ((55, 5, 5), (110, 5, 4), (220, 3, 1)), 480, 0.2, 0.1)
    k = clatter(len(y), at, g, r, DIESEL, rough=0.16)
    return y + 0.75 * k + 0.25 * whirr(len(y), ((60, -14), (200, 0), (800, -3), (2600, -9), (8000, -28)), r)


@loop('traffic/old-cab', group='traffic', br=72)
def old_cab():
    """The diesel cab London grew up with: a slow, square, rattling idle you can pick out a street away."""
    r = rng('old-cab')
    y, at, g = exhaust(4, 780, 7, r, 0.0024, ((52, 6, 6), (104, 5, 5), (208, 4, 3), (312, 3, 1)), 460, 0.3, 0.12)
    n = len(y)
    k = clatter(n, at, g, r, [(520, 0.018, -4), (980, 0.014, 0), (1480, 0.012, 1), (2100, 0.010, 0), (2900, 0.008, -4), (4200, 0.006, -10)], 0.03, 0.2)
    second = clatter(n, at, g * 0.6, r, DIESEL, 0.02, 0.25, 0.0085)
    shake = clatter(n, at[::4], g[::4], r, [(310, 0.05, 0), (470, 0.04, -2), (860, 0.02, -8)], 0.07, 0.3, 0.004)
    return y + 0.95 * k + 0.4 * second + 0.3 * shake + 0.2 * whirr(n, ((60, -14), (200, 0), (800, -4), (2600, -10), (8000, -30)), r)


@loop('traffic/bus', group='traffic', br=80)
def bus():
    """A double decker pulling: four big cylinders at 1300 rpm, a turbo, and a cooling fan the size of a dustbin lid."""
    r = rng('bus')
    y, at, g = exhaust(4, 1300, 6, r, 0.0024, ((62, 5, 7), (124, 5, 4), (250, 4, 3)), 420, 0.13, 0.06)
    n = len(y)
    k = clatter(n, at, g, r, [(420, 0.02, -2), (760, 0.016, 0), (1250, 0.012, -1), (1900, 0.01, -5), (2800, 0.008, -10)], 0.03)
    fan = whirr(n, ((50, -10), (140, 0), (420, 1), (1100, -2), (2400, -9), (6000, -24)), r)
    blades = sum(tone_cycles(n, 26.4 * 9 * h, r) * a for h, a in ((1, 0.5), (2, 0.25), (3, 0.12)))
    turbo = 0.05 * tone_cycles(n, 5200, r) + 0.035 * tone_cycles(n, 5236, r)
    return y * 1.1 + 0.4 * k + 0.62 * fan + 0.22 * blades + turbo


@loop('traffic/lorry', group='traffic', br=80)
def lorry():
    r = rng('lorry')
    y, at, g = exhaust(6, 1250, 6, r, 0.0022, ((66, 5, 6), (132, 5, 5), (260, 4, 3)), 480, 0.12, 0.06)
    n = len(y)
    k = clatter(n, at, g, r, [(360, 0.025, -1), (700, 0.018, 0), (1180, 0.013, 0), (1850, 0.01, -3), (2700, 0.008, -8)], 0.03)
    return y * 1.1 + 0.6 * k + 0.5 * whirr(n, ((50, -10), (160, 0), (600, 0), (1500, -4), (4000, -16), (9000, -30)), r) + 0.05 * tone_cycles(n, 4700, r)


@loop('traffic/moped', group='traffic', br=72)
def moped():
    """A delivery rider's 125, held flat out by a belt that never lets it rest: one cylinder at 6600 rpm."""
    r = rng('moped')
    y, at, g = exhaust(1, 6600, 5, r, 0.0007, ((165, 4, 4), (330, 3, 7), (480, 3, 6), (1240, 3, 2)), 3200, 0, 0.13)
    n = len(y)
    belt = whirr(n, ((150, -20), (600, -4), (1500, -1), (3200, 0), (6000, -6), (12000, -16)), r)
    ticks = clatter(n, at, g, r, TAPPET, 0.01)
    return y + 0.3 * belt + 0.25 * ticks


@loop('traffic/moped-idle', group='traffic', br=64)
def moped_idle():
    r = rng('moped-idle')
    y, at, g = exhaust(1, 1750, 6, r, 0.0011, ((120, 4, 5), (240, 4, 5), (480, 3, 3), (980, 3, 0)), 1500, 0, 0.2)
    n = len(y)
    return y + 0.22 * clatter(n, at, g, r, TAPPET, 0.01) + 0.12 * whirr(n, ((150, -16), (600, 0), (1500, -3), (3500, -10), (9000, -26)), r)


@loop('traffic/motorbike', group='traffic', br=72)
def motorbike():
    r = rng('motorbike')
    y, at, g = exhaust(2, 4200, 5, r, 0.0009, ((125, 4, 6), (255, 4, 5), (520, 3, 4)), 1700, 0.25, 0.08)
    n = len(y)
    return y + 0.25 * clatter(n, at, g, r, TAPPET, 0.01) + 0.2 * whirr(n, ((150, -16), (600, 0), (1800, -2), (4500, -8), (9000, -22)), r)


# ---------------------------------------------------------------- electric

@loop('traffic/electric', group='traffic', br=64)
def electric():
    """Any electric car at 10 m/s: motor orders and the hum the law asks for."""
    r = rng('electric')
    dur = 6
    n = secs(dur)
    y = np.zeros(n)
    for f, a in ((176, -4), (264, -6), (352, 0), (376, -3), (704, -8), (1128, -7), (1504, -10), (2256, -18)):
        y += db(a) * tone_cycles(n, f, r) * (1 + 0.3 * slow(dur, r, 2.5))
    return y / rms(y) + 0.5 * noise(dur, ((120, -16), (300, 0), (900, -4), (2500, -16), (7000, -34)), r)


# ---------------------------------------------------------------- tyres of other people's cars

@loop('traffic/tyres', group='traffic', br=80)
def tyres_out():
    return rolling(8, ROAD_OUT, rng('tyres-out'), 6, 1.0, 1)


@loop('traffic/tyres-wet', group='traffic', br=80)
def tyres_wet():
    r = rng('tyres-wet')
    dur = 8
    x = noise(dur, ((80, -22), (300, -12), (800, -4), (1600, -1), (3000, 0), (5000, -2.5), (8000, -8), (12000, -16), (18000, -30)), r)
    return x * (1 + 0.3 * slow(dur, r, 40) + 0.2 * slow(dur, r, 6))


# ---------------------------------------------------------------- two wheels and no engine

@loop('traffic/freewheel', group='traffic', br=72)
def freewheel():
    """A bicycle coasting at 5 m/s: 30 pawls a turn, uneven, and a chain that has not been oiled."""
    r = rng('freewheel')
    turns, dur = 14, 14 / 2.38
    n = secs(dur)
    out = np.zeros(n)
    teeth = 30
    lift = 1 + 0.35 * np.sin(2 * np.pi * np.arange(teeth) / teeth) + 0.18 * r.normal(size=teeth)
    kinds = []
    for _ in range(6):
        ev = np.zeros(secs(0.014))
        ev[0] = 1
        kinds.append(ring(ev, [(r.uniform(2500, 2900), 0.007, -3), (r.uniform(4100, 4700), 0.005, 0), (r.uniform(6300, 7200), 0.004, -3), (r.uniform(1150, 1400), 0.008, -8)]))
    for k in range(turns * teeth):
        wrap_add(out, kinds[r.integers(6)], (k + 0.05 * r.normal()) / (turns * teeth) * n, max(0.1, lift[k % teeth]) * r.uniform(0.85, 1.15))
    tyre = noise(dur, ((120, -10), (300, 0), (900, -4), (2500, -12), (8000, -30)), r)
    return out / rms(out) + 0.35 * tyre


@loop('traffic/pedal', group='traffic', br=56)
def pedal():
    """The same bicycle being ridden: chain, tyres, breath of the road."""
    r = rng('pedal')
    dur = 6
    n = secs(dur)
    out = np.zeros(n)
    for k in range(int(dur * 26)):
        ev = np.zeros(secs(0.01))
        ev[0] = 1
        wrap_add(out, ring(ev, [(r.uniform(1700, 2300), 0.006, 0), (r.uniform(3300, 4200), 0.004, -4)]), (k + 0.2 * r.normal()) / (dur * 26) * n, r.random() ** 1.5)
    stroke = 0.75 + 0.25 * np.sin(2 * np.pi * 9 * np.arange(n) / n)
    return 0.55 * out / rms(out) + noise(dur, ((120, -8), (260, 0), (900, -5), (2500, -14), (8000, -32)), r) * stroke


@loop('traffic/ebike', group='traffic', br=56)
def ebike():
    """A hire bike with its hub motor pushing."""
    r = rng('ebike')
    dur = 6
    n = secs(dur)
    y = sum(db(a) * tone_cycles(n, f, r) * (1 + 0.35 * slow(dur, r, 3)) for f, a in ((212, -6), (424, 0), (636, -5), (848, -9), (1272, -14)))
    return y / rms(y) + 0.9 * noise(dur, ((100, -10), (240, 0), (800, -6), (2400, -15), (8000, -34)), r)


@loop('traffic/clacker', group='traffic', br=64)
def clacker():
    """A hire bike nobody has paid for: the locked motor clacks all the way down the street. Londoners know."""
    r = rng('clacker')
    dur = 6
    n = secs(dur)
    out = np.zeros(n)
    hits = int(dur * 8.5)
    for k in range(hits):
        ev = np.zeros(secs(0.07))
        ev[:8] = np.hanning(8)
        y = ring(ev, [(1180 * r.uniform(0.98, 1.02), 0.028, 0), (1960, 0.02, -2), (3150, 0.012, -5), (520, 0.03, -5)])
        wrap_add(out, fades(y, 0.0001, 0.01), (k + 0.02 * r.normal()) / hits * n, r.uniform(0.75, 1.1))
    return out / rms(out) + 0.12 * noise(dur, ((100, -10), (240, 0), (800, -6), (2400, -15), (8000, -34)), r)


# ---------------------------------------------------------------- air, brakes, hydraulics

def hiss(r, dur, attack, decay, lo, hi, thud=0.0, ch=1):
    n = secs(dur)
    t = np.arange(n) / SR
    y = bp(r.normal(size=n), lo, hi, 1) * np.minimum(1, t / attack) * np.exp(-np.maximum(0, t - attack) / decay)
    y = y / np.max(np.abs(y))
    if thud:
        k = np.zeros(n)
        k[:secs(0.004)] = np.hanning(secs(0.004))
        th = ring(k, [(130, 0.06, 0), (270, 0.05, -2), (640, 0.03, -6), (1300, 0.02, -10)])
        y += thud * th / np.max(np.abs(th))
    return y


@many('shot', 'traffic/air', 4, group='traffic', br=72)
def air_brake(i):
    """Air brakes letting go."""
    r = rng(f'air{i}')
    y = np.zeros(secs([1.0, 0.6, 1.4, 0.8][i]))
    if i == 0:
        add(y, hiss(r, 0.95, 0.004, 0.16, 900, 9500, 0.35), 0, 1)
    elif i == 1:
        add(y, hiss(r, 0.5, 0.003, 0.07, 1200, 11000, 0.5), 0, 1)
    elif i == 2:
        add(y, hiss(r, 0.3, 0.003, 0.05, 1400, 11000, 0.3), 0, 0.8)
        add(y, hiss(r, 1.1, 0.02, 0.26, 700, 8000), secs(0.16), 0.9)
    else:
        add(y, hiss(r, 0.2, 0.002, 0.03, 1800, 11000, 0.2), 0, 0.7)
        add(y, hiss(r, 0.6, 0.003, 0.12, 1000, 9500, 0.3), secs(0.13), 1)
    return fades(lp(y, 9000, 1), 0.001, 0.12)


@many('shot', 'traffic/squeal', 3, group='traffic', br=64)
def bus_squeal(i):
    """A bus stopping: drums that sing as it comes to rest."""
    r = rng(f'squeal{i}')
    dur = [1.5, 1.1, 1.8][i]
    t = t_axis(dur)
    f = [1010, 1340, 870][i] * (1 - 0.05 * (t / dur) ** 2) * (1 + 0.004 * np.sin(2 * np.pi * 6.3 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    flutter = 0.72 + 0.28 * np.sin(2 * np.pi * np.cumsum(np.linspace(23, 9, len(t))) / SR)
    y = (np.sin(ph) + 0.34 * np.sin(2 * ph + 1) + 0.16 * np.sin(3 * ph) + 0.35 * np.sin(1.504 * ph + 2)) * flutter
    y = y * env(dur, ((0, 0), (0.12 * dur, 0.6), (0.7 * dur, 1), (0.93 * dur, 0.5), (dur, 0)), 1.4)
    grind = bp(r.normal(size=len(t)), 250, 1600, 1) * env(dur, ((0, 0), (0.2 * dur, 0.7), (0.85 * dur, 1), (dur, 0)), 1)
    return fades(y + 0.55 * grind / np.max(np.abs(grind)), 0.02, 0.06)


@loop('traffic/crusher', group='traffic', br=64)
def crusher():
    """A bin lorry eating somebody's sofa at six in the morning."""
    r = rng('crusher')
    dur = 9
    n = secs(dur)
    t = np.arange(n) / SR
    strain = 0.5 - 0.5 * np.cos(2 * np.pi * t / dur * 2)
    f = 1.0 - 0.14 * strain
    ph = np.cumsum(f)
    ph = ph / ph[-1]
    pump = sum(db(a) * np.sin(2 * np.pi * round(fr * dur * 0.93) * ph + r.random() * 6) for fr, a in ((172, 0), (344, -3), (516, -5), (688, -9), (1204, -12), (1720, -18)))
    y = pump / rms(pump) * (0.55 + 0.6 * strain)
    for at in np.sort(r.random(26)) * dur:
        k = np.zeros(secs(0.4))
        m = secs(0.005)
        k[:m] = np.hanning(m)
        base = r.uniform(90, 420)
        ev = ring(k, [(base, 0.2, 0), (base * 2.3, 0.14, -3), (base * 3.9, 0.08, -6), (base * 6.2, 0.05, -10)])
        wrap_add(y, ev / np.max(np.abs(ev)), secs(at), 2.2 * r.random() ** 2)
    return y + 0.3 * noise(dur, ((60, -6), (200, 0), (900, -5), (3000, -16), (9000, -34)), r)
