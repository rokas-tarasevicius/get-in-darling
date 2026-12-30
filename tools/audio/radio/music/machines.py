"""Drum machines, synthesisers and one imaginary singer, all from arithmetic. Everything takes MIDI notes and seconds and gives back samples, mono unless it says otherwise."""
from band import *

noise = lambda n: dice.uniform(-1, 1, int(n))
fall = lambda t, s: np.exp(-t / s)
spin = lambda f, n=None, start=0.: start + np.cumsum(np.broadcast_to(np.asarray(f, float), (n or len(f),))) / SR


# ---------- drums ----------

def kick(low=48, punch=150, long=.26, click=.3, hard=1.7):
    t = clock((long * 2.4) * SR); f = low + punch * fall(t, .013) + .42 * punch * fall(t, .05); x = np.sin(TAU * spin(f)) * np.where(t < .035, 1, fall(t - .035, long * .42))
    return drive(x + click * eq(noise(len(t)), ('high', 1800), ('low', 9000)) * fall(t, .0028), hard) * shape(len(t), .0004, down=.03)


def snare(tone=188, snap=.1, body=.055, crisp=1., wood=.0):
    t = clock(.34 * SR); b = .8 * np.sin(TAU * spin(tone * (1 + .35 * fall(t, .012)))) * fall(t, body) + .42 * np.sin(TAU * spin(tone * 1.78 * (1 + .2 * fall(t, .01)))) * fall(t, body * .7)
    n = eq(noise(len(t)), ('high', 1300, .6), ('peak', 4200, .8, 4), ('low', 12500)) * (.75 * fall(t, snap) + .5 * fall(t, .016)) * crisp; w = wood * (np.sin(TAU * 820 * t) + .6 * np.sin(TAU * 1730 * t)) * fall(t, .011)
    return drive(b + .75 * n + w, 1.5) * shape(len(t), .0003, down=.03)


def clap(long=.09, spread=.0095):
    t = clock(.36 * SR); e = sum(np.where(t >= i * spread, fall(np.maximum(0, t - i * spread), .006 if i < 3 else long), 0) * (1 if i < 3 else .8) for i in range(4)); return .8 * eq(noise(len(t)), ('band', 1250, .9), ('high', 500)) * e * 2.2 + .22 * eq(noise(len(t)), ('high', 3200)) * e


def hat(long=.032, metal=.6, dull=0):
    t = clock(max(.08, long * 5) * SR); m = sum(np.sign(np.sin(TAU * f * 1.72 * t + i)) for i, f in enumerate((205.3, 304.4, 369.6, 522.7, 800, 1053.7))) / 6
    return eq(metal * m + (1 - metal) * noise(len(t)), ('high', 7000, .9), ('high', 5600), ('low', 15500 - dull)) * fall(t, long) * shape(len(t), .0006, down=.01) * 1.6


def rim(): t = clock(.09 * SR); return (.7 * np.sin(TAU * 1720 * t) + .9 * np.sin(TAU * 480 * t) + .3 * noise(len(t)) * fall(t, .002)) * fall(t, .012)


def riser(seconds, top=9000, low=300): x = noise(seconds * SR); t = np.linspace(0, 1, len(x)); return sweep(x, low * (top / low) ** t, 1.4, 'band') * t ** 1.6


def crash(seconds=2.6): t = clock(seconds * SR); return eq(np.stack([noise(len(t)), noise(len(t))], 1), ('high', 3800, .6), ('low', 13000)) * (.6 * fall(t, seconds * .28) + .4 * fall(t, .05))[:, None]


# ---------- waves ----------

def saw(f, start=0.):
    """A saw without the harshness of a digital one. `f`: hertz, one value a sample."""
    d = f / SR; p = (start + np.cumsum(d)) % 1; y = 2 * p - 1; a, b = p < d, p > 1 - d; u = p[a] / d[a]; y[a] -= u + u - u * u - 1; u = (p[b] - 1) / d[b]; y[b] -= u * u + u + u + 1
    return y


def square(f, start=0., width=.5): return .5 * (saw(f, start) - saw(f, start + width))


def notes_to(line, T, n, glide=.012):
    """A bass line as one long curve of hertz, one of loudness and one of time since each note began, so that notes can slide."""
    f, g, since = np.zeros(n), np.zeros(n), np.full(n, 9.); line = sorted(line); last = None
    for i, (a, d, k, v) in enumerate(line):
        i0, i1 = int(T(a) * SR), min(n, int(T(a + d) * SR)); m = i1 - i0
        if m <= 0: continue
        t = clock(m); touch = last is not None and abs(last[0] - a) < .02; f[i0:] = hz(k) if not touch else 0
        f[i0:i1] = hz(k + ((last[1] - k) * np.exp(-t / glide) if touch else 0)); f[i1:] = hz(k); e = np.minimum(1, t / (.004 if not touch else .0005)); r = min(m, int(.014 * SR)); more = i + 1 < len(line) and abs(line[i + 1][0] - a - d) < .02
        if not more: e[m - r:] *= np.linspace(1, 0, r)
        g[i0:i1] = e * v; since[i0:] = np.minimum(9, clock(n - i0)) if not touch else since[i0 - 1] + clock(n - i0); last = (a + d, k)
    f[f == 0] = 50; return f, g, since


def sub(line, T, n, warm=.35, glide=.012, hard=1.4):
    """Mostly the bottom, with just enough above it to be heard on a small speaker."""
    f, g, since = notes_to(line, T, n, glide); p = TAU * spin(f); x = np.sin(p) + warm * .5 * np.sin(2 * p) + warm * .28 * np.sin(3 * p + .4); return drive(x * g * (.82 + .3 * fall(since, .05)), hard)


def warp(line, T, n, cut=(260, 2400), wob=.22, glide=.05, q=2.2):
    """The bass of 1997: a square that opens like a mouth on every note, and bends into the next one."""
    f, g, since = notes_to(line, T, n, glide); x = .6 * square(f * (1 + .012 * np.sin(TAU * 5.2 * clock(n))), 0, .5) + .5 * saw(f * 1.006, .3); m = fall(since, wob) * (1 - fall(since, .02)); y = sweep(x, cut[0] + (cut[1] - cut[0]) * m * 1.6, q)
    return drive(.75 * y * g + .8 * np.sin(TAU * spin(f)) * g, 1.5)


def reese(line, T, n, cut=700, move=300, rate=.25, glide=.03):
    """Three saws that cannot agree. The note underneath stays still and in the middle."""
    f, g, since = notes_to(line, T, n, glide); t = clock(n); out = np.zeros((n, 2))
    for c, (a, b) in enumerate(((.994, 1.007), (1.0055, .993))): out[:, c] = sweep(.5 * (saw(f * a, .1 + c * .4) + saw(f * b, .6)) * g, cut + move * np.sin(TAU * rate * t + c * .5), 1.1)
    return drive(eq(out, ('high', 95)), 1.6) + .75 * (np.sin(TAU * spin(f)) * g)[:, None]


def wobble(line, T, n, speeds, low=110, high=1500, glide=.02):
    """`speeds`: [(beat, wobbles a beat)]."""
    f, g, since = notes_to(line, T, n, glide); t = clock(n); b = np.interp(t, T(np.arange(0, 1200, .25)), np.arange(0, 1200, .25)); edge, rate = np.array([s[0] for s in speeds], float), np.array([s[1] for s in speeds], float); i = np.clip(np.searchsorted(edge, b + 1e-6, 'right') - 1, 0, len(edge) - 1)
    m = (.5 - .5 * np.cos(TAU * (b - edge[i]) * rate[i])) ** 1.5; x = .7 * square(f, 0, .5) + .5 * saw(f * 1.004, .2); y = sweep(x, low + (high - low) * m, 1.8) * g; return drive(.62 * y + .95 * np.sin(TAU * spin(f)) * g, 1.5)


# ---------- keys ----------

def rhodes(note, s, v):
    """An electric piano: a tine and a tone bar in front of a pickup, harder when it is hit harder."""
    f, n = hz(note), int((s + .22) * SR); t = clock(n); d = 2.6 * 2 ** ((52 - note) / 22); soft = 2 ** ((60 - note) / 30)
    x = np.sin(TAU * f * t + (.25 + 1.5 * v ** 2) * soft * fall(t, d * .22) * np.sin(TAU * f * t)) + .5 * np.sin(TAU * f * 1.0007 * t) + .09 * v * np.sin(TAU * f * 2.001 * t) * fall(t, d * .5); bell = .24 * v ** 1.6 * np.sin(TAU * f * 7.06 * t) * fall(t, .055) * soft
    x = (x * .62 + bell) * fall(t, d); x = x + .22 * (x ** 2 - (x ** 2).mean() * 0) ; return eq(x, ('high', 45), ('low', 6500)) * shape(n, .002, down=.2) + .05 * v * eq(noise(n), ('band', 900, .7)) * fall(t, .004)


def organ(note, s, v, bars=(.55, .35, 1., .5, .28, .12, .0, .1), click=.18, down=.03, pluck=0.):
    """Drawbars, 16 foot first."""
    f, n = hz(note), int((s + down) * SR); t = clock(n); x = sum(g * np.sin(TAU * f * r * t + r) for g, r in zip(bars, (.5, 1.4983, 1, 2, 2.9966, 4, 5.04, 6)) if g and f * r < 15000)
    x = x / sum(bars) * 1.6; x = x * (.25 + .75 * fall(t, pluck)) if pluck else x; return (x + click * eq(noise(n), ('band', 2600, .8)) * fall(t, .003)) * shape(n, .003, down=down)


def leslie(x, slow_fast):
    """A turning speaker. `slow_fast`: revolutions a second, one value a sample."""
    p = TAU * np.cumsum(slow_fast) / SR; lo, hi = eq(x, ('low', 750, .6)), eq(x, ('high', 750, .6)); i = np.arange(len(x)); out = np.zeros((len(x), 2))
    for c, a in ((0, 0.), (1, 2.1)): d = (.0011 + .00042 * np.sin(p * 1.07 + a)) * SR; out[:, c] = np.interp(i - d, i, hi) * (.72 + .28 * np.cos(p * 1.07 + a)) + lo * (.88 + .12 * np.cos(p * .91 + a))
    return out


def pad(note, s, v, bright=1500, up=.5, down=.9):
    """Strings from a machine. Stereo."""
    n = int((s + down) * SR); t = clock(n); f = hz(note); out = np.zeros((n, 2))
    for i, c in enumerate((-9, -4, 3, 8)): out[:, i % 2] += saw(np.full(n, f * 2 ** (c / 1200)) * (1 + .0012 * np.sin(TAU * (.3 + .13 * i) * t + i)), i * .27)
    return eq(out * .35, ('low', bright, .6), ('low', bright * 1.8), ('high', 130)) * shape(n, up, down=down)[:, None]


def stab(notes, s, v, cut=2600, q=1.2, fallaway=.13):
    """A chord off an old record: detuned saws through a filter that shuts."""
    n = int((s + .06) * SR); t = clock(n); x = sum(saw(np.full(n, hz(k) * d), i * .31) for k in notes for i, d in enumerate((.996, 1.004))) / len(notes) / 1.6; return sweep(x, 180 + cut * (.35 + .65 * v) * fall(t, fallaway), q) * shape(n, .002, fall=.25, hold=.35, down=.05)


def pluck(note, s, v, stiff=.996, tone=.5, seed=None):
    """A plucked string: a burst of noise going round and round, a little duller every time (Karplus and Strong, 1983)."""
    f = hz(note); n = int(s * SR); period = SR / f - tone / 2; m = int(period); x = np.zeros(n); b = eq(noise(m), ('low', 900 + 6500 * v, .6)); b -= b.mean(); x[:min(m, n)] = b[:n]; frac = period - m; c = (1 - frac) / (1 + frac)
    a = np.zeros(m + 3); a[0] = 1; a[1] = c; d = np.zeros(m + 3); g = stiff ** (110 / f) if f > 110 else stiff  # allpass tuning folded into the loop
    d[m] = g * (1 - tone / 2) * c; d[m + 1] = g * ((1 - tone / 2) + tone / 2 * c); d[m + 2] = g * tone / 2; return ss.lfilter([1, c], a - d, x) * shape(n, .0006, down=.06)


# ---------- the singer ----------

MOUTH = {'i': (320, 2700, 3300), 'I': (430, 2300, 3050), 'e': (600, 2150, 2950), 'a': (880, 1300, 2800), 'A': (740, 1350, 2780), 'o': (560, 900, 2700), 'u': (370, 980, 2650), 'E': (520, 1600, 2600), 'm': (280, 1000, 2300)}


def vox(sounds, note, s, v=.8, size=1.12, breath=.12, scoop=1.4, shake=.25, down=.03):
    """Sings vowels, sliding from one to the next: vox('ia', 72, .4) is "ya". A leading s, h or k is a consonant. `size` above 1 is a record played too fast, which is how garage likes them."""
    first = sounds[0] if sounds[0] in 'shk' else ''; v_ = [MOUTH[c] for c in sounds[len(first):]]; n = int((s + down) * SR); t = clock(n); m = 1 + n // 96; u = np.linspace(0, 1, m); at = np.clip((u * (s + down) / min(.16, s * .6) if len(v_) == 2 else u * (len(v_) - .001)), 0, len(v_) - 1)
    F = np.stack([np.interp(at, range(len(v_)), [x[i] for x in v_]) for i in range(3)], 1) * size; f = hz(note + np.where(t < .2, -scoop * fall(t, .035), 0) + shake * np.sin(TAU * 5.6 * t) * np.clip((t - .18) / .25, 0, 1)); ph = TAU * spin(f); slow = np.arange(m) * 96
    out = np.zeros(n); fc = np.interp(slow, np.arange(n), f)
    for k in range(1, 46):
        w = fc * k
        if w.min() > 15000: break
        g = sum(b / np.sqrt(1 + ((w - F[:, i]) / (bw * size)) ** 2) for i, (b, bw) in enumerate(((1, 60), (.62, 75), (.3, 110)))) * k ** -.75 + .02 / k; out += np.interp(np.arange(n), slow, g) * np.sin(k * ph + .7 * k * k)
    air = eq(noise(n), ('high', 2500), ('low', 11000)) * (.5 + .5 * np.sin(ph)) * breath; x = (out / 1.6 + air) * shape(n, .012, down=down)
    if first:
        c = int({'s': .085, 'h': .05, 'k': .03}[first] * SR); z = eq(noise(c), ('high', 5200 if first == 's' else 1500), ('low', 12500)) * np.hanning(c) * (.5 if first == 's' else .35); x = np.concatenate([z, np.zeros(max(0, n - c // 2))])[: n + c // 2] + np.concatenate([np.zeros(c // 2), x])
    return x * v


# ---------- things that go off ----------

def siren(seconds, low=620, high=1250, rate=2.2): t = clock(seconds * SR); return .5 * square(low + (high - low) * (.5 + .5 * ss.sawtooth(TAU * rate * t, .5))) * shape(len(t), .02, down=.08)


def kettle(seconds, bottom=1500, top=2750):
    """It starts as a hiss, finds its note, and will not be ignored."""
    n = int(seconds * SR); t = np.linspace(0, 1, n); f = bottom + (top - bottom) * t ** 1.4 + 26 * np.sin(TAU * 7 * clock(n)) * t; p = TAU * spin(f); w = np.sin(p) + .28 * np.sin(2 * p) + .4 * np.sin(p * 1.335)
    return (.5 * w * np.clip((t - .25) / .5, 0, 1) ** 1.3 + .35 * sweep(noise(n), f * 1.1, 1.5, 'band') * (.3 + .7 * t)) * shape(n, .05, down=.03) * t ** .7


def tapestop(x, seconds=.9):
    """Somebody's hand on the record."""
    n = int(seconds * SR); step = np.linspace(1, 0, n) ** .8; at = np.cumsum(step); at = at[at < len(x) - 2]; i = at.astype(int); f = (at - i)[:, None]; return wide(x)[i] * (1 - f) + wide(x)[i + 1] * f
