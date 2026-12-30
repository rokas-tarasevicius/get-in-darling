"""Sounds nobody should fake: people, birds, foxes, thunder. All public domain, CC0 or CC BY, listed in sources.json.

`fetch.py` puts the originals in data/raw/audio. Without them these are skipped and the finished files in the repo stay as they are.
Each one is cut out, cleaned of the hiss and hum it was recorded with, and where it loops, folded over itself.
"""
import pathlib

import numpy as np
from scipy import signal

from dsp import SR, add, bp, cfilt, db, fades, hp, loopify, lp, noise, pan, peak, read, resample, ring, rms, rng, room, secs, slow, t_axis, todb, wet
from kit import SOUNDS, loop, many, shot

RAW = pathlib.Path(__file__).resolve().parent.parent.parent / 'data/raw/audio'


def cut(name, a, b, ch=1):
    x = read(RAW / name, a, b - a + 0.1)
    n = secs(b - a)
    x = x[:n] if len(x) >= n else np.pad(x, [(0, n - len(x))] + [(0, 0)] * (x.ndim - 1))
    return x if x.ndim == ch else (x.mean(1) if ch == 1 else np.stack([x, x], 1))


def clean(x, quiet, depth=16.0, over=1.6):
    """Turns down whatever is no louder than the `quiet` stretch, band by band: hiss, hum, the road behind."""
    n, hop = 2048, 512
    w = dict(fs=SR, window='hann', nperseg=n, noverlap=n - hop, axis=0)
    _, _, q = signal.stft(quiet, **w)
    floor = np.sqrt(np.mean(np.abs(q) ** 2, -1, keepdims=True)) * over
    _, _, s = signal.stft(x, **w)
    m = np.abs(s)
    g = np.clip((m - floor) / (m + 1e-12), 0, 1) ** 0.7
    # Smooth the mask in both directions so it does not twinkle.
    g = signal.fftconvolve(np.pad(g, ((2, 2), (4, 4)), mode='edge'), np.ones((5, 9)) / 45, 'valid') if g.ndim == 2 else g
    low = db(-depth)
    _, y = signal.istft(s * (low + (1 - low) * g), fs=SR, window='hann', nperseg=n, noverlap=n - hop)
    return y[:len(x)] if len(y) >= len(x) else np.pad(y, (0, len(x) - len(y)))


def two_ears(name, a, b, gap, fade, shift_to=None):
    """Turns one microphone into two ears: the same crowd a while later on the other side."""
    n = b - a
    return np.stack([loopify(cut(name, a, b), fade), loopify(cut(name, a + gap, a + gap + n), fade)], 1)


def level_out(x, seconds=3.0, amount=0.7):
    """Rides the fader slowly so that a loop has no loud half. Works round the join."""
    m = x if x.ndim == 1 else x.mean(1)
    k = np.hanning(secs(seconds))
    k /= k.sum()
    n = len(m)
    e = np.sqrt(np.maximum(np.fft.irfft(np.fft.rfft(m ** 2) * np.fft.rfft(np.roll(np.pad(k, (0, n - len(k))), -len(k) // 2)), n), 1e-12))
    g = (np.mean(e) / e) ** amount
    return x * (g if x.ndim == 1 else g[:, None])


HERE = RAW.exists()


def if_here(*names):
    """Leaves a sound out of the build when its recording has not been fetched."""
    ok = all((RAW / n).exists() for n in names)

    def wrap(reg):
        return reg if ok else (lambda fn: fn)
    return wrap


# ---------------------------------------------------------------- people

CAFE, DINER, FEST, MARKET, LAUGH, GROUP = 'Cafe_ambiance.ogg', 'Restaurant_ambience.ogg', 'Festival_concert_people_crowd.ogg', 'Le_marche_daligre.ogg', 'Laughter(s).ogg', 'Small_group_laughter.ogg'


@if_here(CAFE)(loop('crowd/pub', group='crowd', br=88))
def crowd_pub():
    """A full room of people all talking at once, on the pavement with their pints."""
    x = level_out(two_ears(CAFE, 62, 86, 240, 2.0))
    return cfilt(x, ((40, -40), (110, -14), (180, -2), (300, -3), (700, 0), (1500, 2), (3500, 2), (7000, 0), (12000, -8)))


@if_here(DINER)(loop('crowd/few', group='crowd', br=80))
def crowd_few():
    """A couple of tables outside: you can nearly make out the words."""
    x = level_out(two_ears(DINER, 20, 38, 19, 1.5), 2.5, 0.8)
    return cfilt(x, ((40, -40), (120, -12), (200, 0), (900, 1), (3000, 2), (8000, -2), (13000, -12)))


@if_here(FEST)(loop('crowd/big', group='crowd', br=72))
def crowd_big():
    """Hundreds of people in one place."""
    x = level_out(two_ears(FEST, 3, 25, 24, 2.0))
    return cfilt(x, ((40, -46), (110, -22), (200, -7), (450, 0), (1200, 3), (3000, 5), (6000, 2), (11000, -8)))


@if_here(MARKET)(loop('crowd/market', group='crowd', br=80))
def crowd_market():
    x = level_out(two_ears(MARKET, 92, 111, 19.5, 1.8), 2.0, 0.85)
    return cfilt(x, ((40, -40), (130, -18), (250, -3), (700, 0), (3000, 3), (7000, -3), (12000, -16)))


@if_here(CAFE, FEST)(loop('station/concourse', group='station', br=72))
def concourse():
    """A big station: a crowd, but mostly the roof."""
    r = rng('concourse')
    n = 20
    a = level_out(two_ears(FEST, 6, 6 + n + 2, 23, 2.0))
    b = level_out(two_ears(CAFE, 400, 400 + n + 2, 180, 2.0))
    x = cfilt(a / rms(a), ((60, -30), (200, -8), (700, 0), (3000, 0), (8000, -10))) + 0.6 * b / rms(b)
    h = room(3.0, 2.8, r, 0.03, ((80, -6), (300, 0), (1500, 0), (4000, -8), (10000, -24)), 2, ((0.05, 0.1), (0.09, 0.08)))
    from dsp import cconv
    y = cconv(x, h)
    cases = np.zeros_like(y)
    # Wheeled suitcases over tile joints, now and then.
    from dsp import wrap_add
    for at, p in ((3.0, -0.6), (11.5, 0.5)):
        for k in range(26):
            c = np.zeros(secs(0.05))
            c[:30] = np.hanning(30)
            wrap_add(cases, pan(ring(c, [(310, 0.03, 0), (740, 0.02, -3), (1650, 0.012, -8)]), p + 0.03 * k * (-1 if p > 0 else 1)), secs(at + k * 0.115), np.sin(np.pi * (k + 1) / 27))
    return y / rms(y) + 0.3 * x / rms(x) + 0.22 * cconv(cases, h * 0.5) / (rms(cases) + 1e-9) * 0.5


LAUGHS = [(0.6, 2.5), (9.9, 10.7), (31.5, 32.9), (36.9, 39.0), (42.6, 43.95), (55.3, 57.95)]


@if_here(LAUGH)(many('shot', 'crowd/laugh', len(LAUGHS), group='crowd', br=64))
def laugh(i):
    a, b = LAUGHS[i]
    x = clean(cut(LAUGH, a, b), cut(LAUGH, 25.0, 26.1))
    return fades(hp(x, 170, 2), 0.01, 0.12)


@if_here(GROUP)(shot('crowd/roar', group='crowd', br=80))
def group_laugh():
    """A whole table goes."""
    return fades(hp(cut(GROUP, 0.62, 5.2, 2), 110, 2), 0.02, 0.9)


HURRAY, CLAP = 'Hurray.ogg', 'Applause_i.ogg'


@if_here(HURRAY)(shot('crowd/cheer', group='crowd', br=80))
def cheer():
    r = rng('cheer')
    x = hp(cut(HURRAY, 0.1, 3.5), 200, 2)
    y = np.zeros((secs(4.2), 2))
    for k in range(5):  # One small group becomes a bigger one.
        add(y, pan(resample(x, r.uniform(0.9, 1.12)), r.uniform(-0.8, 0.8)), secs(0.25 * r.random()), r.uniform(0.5, 1))
    return fades(y, 0.02, 0.6)


@if_here(CLAP)(shot('crowd/applause', group='crowd', br=80))
def applause():
    x = cut(CLAP, 0.6, 11.0)
    r = rng('applause')
    y = np.zeros((len(x) + secs(0.1), 2))
    for k, p in enumerate((-0.7, 0.0, 0.7)):
        add(y, pan(np.roll(x, secs(0.013 * k)), p), secs(0.03 * k), r.uniform(0.7, 1))
    return fades(hp(y, 180, 2), 0.05, 1.5)


ONE, AHH = 'Clapping_hurray.ogg', 'UncleSigmund_-_ahhh_(cc0)_(freesound).mp3'


@if_here(ONE)(shot('story/claps', group='story', br=72))
def claps():
    """One man clapping, close by, and meaning it."""
    return fades(hp(cut(ONE, 0.28, 4.1), 160, 2), 0.004, 0.25)


@if_here(ONE)(shot('story/claps-polite', group='story', br=64))
def claps_polite():
    return fades(lp(hp(cut(ONE, 1.02, 2.95), 200, 2), 3800, 1), 0.004, 0.2)


@if_here(ONE, HURRAY)(shot('crowd/queue', group='crowd', br=80))
def bus_queue():
    """First one of them, then the whole queue, and somebody's mum."""
    r = rng('queue')
    x = hp(cut(ONE, 0.28, 5.6), 170, 2)
    y = np.zeros((secs(5.6), 2))
    for k in range(13):
        c = resample(x, r.uniform(0.86, 1.16))
        add(y, pan(lp(c, r.uniform(3500, 9000), 1), r.uniform(-0.8, 0.8)), secs(0.05 + 0.13 * k * r.uniform(0.6, 1.4)), r.uniform(0.3, 0.8))
    for k in range(3):
        add(y, pan(resample(hp(cut(HURRAY, 0.1, 3.5), 200, 2), r.uniform(0.92, 1.1)), r.uniform(-0.7, 0.7)), secs(1.5 + 0.4 * k), 0.45)
    return fades(y, 0.02, 1.4)


@if_here(AHH)(shot('story/scream', group='story', br=64))
def scream():
    return fades(hp(cut(AHH, 0.0, 2.5), 250, 2), 0.004, 0.25)


# ---------------------------------------------------------------- birds, foxes

GULL1, GULL2 = 'Gull_1.ogg', 'Gull_2.ogg'
GULLS = [(GULL1, 0.02, 3.15), (GULL1, 6.25, 7.3), (GULL1, 7.85, 9.25), (GULL1, 10.75, 13.6), (GULL2, 0.55, 3.8)]


@if_here(GULL1, GULL2)(many('shot', 'bird/gull', len(GULLS), group='birds', br=64, sr=32000))
def gull(i):
    f, a, b = GULLS[i]
    quiet = cut(GULL1, 3.4, 4.7) if f == GULL1 else cut(GULL2, 4.0, 4.35)
    return fades(clean(hp(cut(f, a, b), 620, 4), hp(quiet, 620, 4), 22), 0.012, 0.09)


BLACKBIRD, THRUSH, SMALL, DOVE, OWL = 'Turdus_merula_2.ogg', 'Bird_singing.ogg', 'Bird_sings_in_the_morning_with_cars_in_the_background.ogg', 'Dove_cooing.ogg', 'Joseph_SARDIN_-_Chouette_hulotte_2.ogg'
PHRASES = [(1.3, 3.5), (6.7, 9.25), (13.7, 16.05), (21.55, 23.65)]


@if_here(BLACKBIRD)(many('shot', 'bird/blackbird', len(PHRASES), group='birds', br=64, sr=32000))
def blackbird(i):
    a, b = PHRASES[i]
    return fades(clean(hp(cut(BLACKBIRD, a, b), 1100, 3), hp(cut(BLACKBIRD, 10, 13), 1100, 3)), 0.02, 0.15)


SONGS = [(14.4, 17.6), (31.0, 34.1), (50.0, 52.6)]


@if_here(THRUSH)(many('shot', 'bird/thrush', len(SONGS), group='birds', br=64, sr=32000))
def thrush(i):
    a, b = SONGS[i]
    return fades(clean(hp(cut(THRUSH, a, b), 1200, 4), hp(cut(THRUSH, 19, 24), 1200, 4)), 0.02, 0.15)


ROBINS = [(21.4, 24.5), (32.0, 36.1), (39.8, 44.7)]


@if_here(SMALL)(many('shot', 'bird/robin', len(ROBINS), group='birds', br=56, sr=32000))
def robin(i):
    """The one that sings all night under the street lamps."""
    a, b = ROBINS[i]
    x = cut(SMALL, a, b)
    return fades(clean(hp(x, 3000, 5), hp(cut(SMALL, 16.5, 20.5), 3000, 5), 24, 2.0), 0.05, 0.25)


@if_here(DOVE)(many('shot', 'bird/coo', 3, group='birds', br=48, sr=24000))
def coo(i):
    a, b = ((0.95, 3.1), (3.2, 5.3), (5.45, 7.4))[i]
    x = bp(cut(DOVE, a, b), 250, 3200, 2)
    return fades(resample(x, (0.86, 0.82, 0.9)[i]), 0.02, 0.1)


@if_here(OWL)(many('shot', 'bird/owl', 2, group='birds', br=48, sr=24000))
def owl(i):
    a, b = ((0.08, 1.7), (5.1, 7.6))[i]
    return fades(hp(cut(OWL, a, b), 300, 2), 0.02, 0.3)


@many('shot', 'bird/wings', 3, group='birds', br=64)
def wings(i):
    """Pigeons deciding, all at once, to be somewhere else."""
    r = rng(f'wings{i}')
    dur = 1.7
    y = np.zeros((secs(dur), 2))
    for b in range(5 + 3 * i):
        rate, start, p = r.uniform(7.5, 10.5), r.gamma(2, 0.05), r.uniform(-0.7, 0.7)
        at, k = start, 0
        while at < dur - 0.15:
            n = secs(0.07)
            t = np.arange(n) / SR
            flap = bp(r.normal(size=n), 260, 3600, 1) * np.sin(np.pi * t / 0.07) ** 2 * np.exp(-t / 0.03)
            if k < 5:  # The first strokes clap.
                flap[:secs(0.004)] += 3.0 * bp(r.normal(size=secs(0.004)), 900, 6500, 1) * (1 - k / 5)
            add(y, pan(flap, p + (0.5 if p > 0 else -0.5) * at / dur), secs(at), np.exp(-(at - start) / 0.55) * r.uniform(0.6, 1))
            at += 1 / rate * r.uniform(0.93, 1.07)
            k += 1
    return fades(y, 0.002, 0.3)


FOX, WHINE = 'NPS_red_fox.mp3', 'Potential-Sources-of-High-Frequency-and-Biphonic-Vocalization-in-the-Dhole-(Cuon-alpinus)-pone.0146330.s003.oga'
YOWLS = [(0.6, 1.95), (2.33, 3.2), (4.2, 5.1), (7.6, 8.55)]


@if_here(FOX)(many('shot', 'fox/yowl', len(YOWLS), group='fox', br=56, sr=32000))
def fox_yowl(i):
    a, b = YOWLS[i]
    return fades(hp(cut(FOX, a, b), 350, 3), 0.01, 0.15)


@if_here(WHINE)(many('shot', 'fox/scream', 2, group='fox', br=56, sr=32000))
def fox_scream(i):
    """Four in the morning in the breeding season. The whine of a real fox, driven until it breaks, as a vixen's does."""
    r = rng(f'scream{i}')
    x = hp(cut(WHINE, 0.03, 1.7), 420, 3)
    x = resample(x / np.max(np.abs(x)), (1.0, 1.13)[i])
    t = np.arange(len(x)) / SR
    u = t / t[-1]
    rasp = 1 + (0.55 * np.clip((u - 0.12) * 3, 0, 1)) * signal.sawtooth(2 * np.pi * np.cumsum(74 + 16 * np.sin(2 * np.pi * 2.1 * t) + 9 * lp(r.normal(size=len(t)), 12) * 12) / SR)
    hoarse = bp(r.normal(size=len(x)), 900, 5200, 1) * np.sqrt(lp(x ** 2, 40) .clip(0)) * 0.55
    y = np.tanh(2.6 * (x * rasp + hoarse))
    y = peak(peak(y, 1250, 1.6, 6), 2700, 2.0, 5)
    return fades(lp(hp(y, 450, 2), 7500, 2) * np.sin(np.pi * np.clip(u, 0, 1)) ** 0.35, 0.03, 0.12)


# ---------------------------------------------------------------- thunder

STORM = 'Storm_thunderbolts.ogg'


def real_thunder(a, b, under, r, weight, squash=1.6):
    """A real clap, with the bottom octave the little recorder could not hear put back from the physics."""
    x = clean(cut(STORM, a, b), cut(STORM, 28, 33), 20, 2.2)
    x = hp(x, 28, 2)
    x = cfilt(np.pad(x, (0, secs(0.5))), ((25, 6), (70, 7), (130, 3), (300, 0), (3000, 0), (12000, -3)))[:len(x)]
    x /= np.max(np.abs(x))
    e = np.sqrt(lp(x ** 2, 2.5).clip(0))
    low = noise(len(x) / SR, ((18, -8), (30, 0), (55, 0), (90, -9), (180, -26), (600, -60)), r)[:len(x)]
    y = x + weight * low * e
    y = np.tanh(squash * y / np.max(np.abs(y))) / np.tanh(squash)
    late = np.roll(y, secs(0.011))
    late[:secs(0.011)] = 0
    return fades(np.stack([y, 0.72 * y + 0.4 * lp(late, 2200)], 1), 0.003, min(4.0, (b - a) * 0.4))


@if_here(STORM)(many('shot', 'thunder/near', 2, group='storm', br=80))
def near(i):
    return real_thunder(*((67.86, 80.5), (88.3, 101))[i], 0, rng(f'near{i}'), 0.9, 2.0)


@if_here(STORM)(many('shot', 'thunder/mid', 3, group='storm', br=64, sr=32000))
def mid(i):
    return real_thunder(*((5.0, 17.5), (35.0, 45.5), (110.8, 121))[i], 0, rng(f'mid{i}'), 1.0)


@if_here(STORM)(many('shot', 'thunder/far', 3, group='storm', br=40, sr=24000, rate=24000))
def far(i):
    x = real_thunder(*((52.6, 63.5), (157.6, 168.5), (271.8, 284))[i], 0, rng(f'far{i}'), 1.2)
    return fades(lp(x, (900, 700, 520)[i], 1), 0.05, 4)


# ---------------------------------------------------------------- fireworks

STREET, SKY = 'Silvester_fireworks_from_the_street_01.ogg', 'Fireworks_piece.ogg'


@if_here(STREET)(many('shot', 'firework/near', 4, group='firework', br=72))
def firework_near(i):
    a, b = ((24.84, 26.4), (26.5, 28.5), (0.75, 2.2), (55.3, 56.6))[i]
    x = cut(STREET, a, b, 1)
    return fades(hp(x, 32, 2), 0.002, 0.35)


@if_here(SKY)(many('shot', 'firework/far', 4, group='firework', br=56, sr=32000))
def firework_far(i):
    a, b = ((18.8, 21.6), (43.2, 46.2), (47.8, 49.0), (50.2, 51.8))[i]
    return fades(clean(cut(SKY, a, b), cut(SKY, 41.2, 42.3), 14), 0.004, 0.4)


@if_here(STREET)(shot('firework/crackle', group='firework', br=80))
def crackle():
    return fades(hp(cut(STREET, 41.3, 46.5), 300, 2), 0.2, 1.2)


# ---------------------------------------------------------------- river, buses

WAVES, BUS, DOORS = 'WWS_Smallwaves.ogg', 'WWS_CityBusMANSG220engine.ogg', 'WWS_CityBusMANSG220dooropeningclosing.ogg'


@if_here(WAVES)(loop('river/lap', group='river', br=72))
def lap():
    """Small waves against stone."""
    x = two_ears(WAVES, 6, 28, 25, 1.5)
    x = np.stack([clean(hp(np.concatenate([x[-SR:, c], x[:, c], x[:SR, c]]), 130, 2), hp(cut(WAVES, 6, 28), 130, 2) * 0.35, 12)[SR:-SR] for c in range(2)], 1)
    return cfilt(x, ((60, -30), (140, -4), (300, 0), (2500, 2), (6000, 3), (12000, -8)))


@if_here(BUS)(loop('traffic/bus-idle', group='traffic', br=80))
def bus_idle():
    return cfilt(loopify(cut(BUS, 11.5, 19.5), 1.0), ((25, -20), (45, -2), (70, 0), (6000, 0), (12000, -6)))


@if_here(DOORS)(shot('traffic/doors', group='traffic', br=72))
def bus_doors():
    """Folding doors on air."""
    return fades(lp(cut(DOORS, 6.05, 9.3), 5500, 1), 0.01, 0.7)


# ---------------------------------------------------------------- church

TOWER = 'AllSaintsChurchKirkbymoorsideCarrlion.ogg'


@if_here(TOWER)(loop('bell/ring', group='bells', br=64, sr=32000))
def bell_ring():
    """Real ringers in a real English tower, ringing changes."""
    return loopify(hp(cut(TOWER, 50, 88), 235, 4)[secs(2):], 1.2)


# ---------------------------------------------------------------- in the back of the cab

def bit(source, a, b, lo=90, quiet=None, tail=0.08, top=None):
    x = cut(source, a, b)
    if quiet:
        x = clean(x, cut(source, *quiet), 18)
    x = hp(x, lo, 2)
    return fades(lp(x, top, 2) if top else x, 0.006, tail)


KNOCK, CAN, WRAP, LIGHTER, BAG, COUGH, SNEEZE, YAWN, BURP, BABY, TEA, WINE, SNORE, CORK, PEN, PAGE, COINS = (
    'Knocking_on_wood_or_door.ogg', 'Opening_a_can.ogg', 'Food_wrapper_crumpling.ogg', 'Cheap_cigarette_lighter.ogg', 'Plastic_bag.ogg', 'Man_coughing.ogg', 'Sneezing.ogg', 'Yawning_1.ogg', 'Burp.ogg', 'Baby_long_wanting_cry.ogg',
    'Boiling_water_being_poured_into_a_mug_for_tea.ogg', 'Pouring_wine.ogg', 'Joseph_Sardin_-_Ronflements.oga', 'WWS_Sparklingwineopeningpouringandmakingatoast.ogg', 'Retractable_pen_clickin.ogg', 'Turning_a_page.ogg', 'Shaking_coins_in_palm.ogg')


@if_here(KNOCK)(many('shot', 'story/knock', 3, group='story', br=56, sr=32000))
def knock(i):
    a, b = ((0.18, 1.4), (2.2, 3.5), (4.38, 5.6))[i]
    return bit(KNOCK, a, b, 60)


@if_here(COINS)(shot('story/coins', group='story', br=64))
def coins():
    return bit(COINS, 0.05, 2.1, 700, (3.45, 3.6), 0.2, 13000)


BITS = {
    'story/can': (CAN, 2.2, 2.75, 200, (3.2, 4.2), 0.08, None), 'story/crisps': (WRAP, 2.6, 5.0, 400, (18, 19.5), 0.3, None), 'story/lighter': (LIGHTER, 0.05, 0.6, 250, None, 0.2, None), 'story/bag': (BAG, 1.55, 3.7, 220, None, 0.2, 14000),
    'story/cough': (COUGH, 0.0, 1.45, 90, None, 0.2, None), 'story/sneeze': (SNEEZE, 2.12, 3.1, 150, None, 0.2, None), 'story/yawn': (YAWN, 0.95, 2.75, 170, (4.6, 5.6), 0.3, None), 'story/burp': (BURP, 0.15, 0.85, 90, (1.2, 1.7), 0.15, None),
    'story/baby': (BABY, 9.4, 13.5, 260, None, 0.3, None), 'story/tea': (TEA, 1.6, 9.9, 90, (11.5, 13), 0.6, None), 'story/pour': (WINE, 4.7, 9.5, 180, (1, 4), 0.4, None), 'story/snore-1': (SNORE, 4.1, 6.3, 60, None, 0.4, None), 'story/snore-2': (SNORE, 8.3, 10.6, 60, None, 0.4, None),
    'story/cork': (CORK, 7.45, 10.6, 90, None, 0.8, None), 'story/toast': (CORK, 25.65, 27.4, 250, (20, 24), 0.4, None), 'story/pen': (PEN, 2.35, 2.75, 120, None, 0.08, None), 'story/page': (PAGE, 0.95, 2.7, 150, None, 0.2, None),
}
for _name, _a in BITS.items():
    if_here(_a[0])(shot(_name, group='story', br=56))(lambda a=_a: bit(*a))
