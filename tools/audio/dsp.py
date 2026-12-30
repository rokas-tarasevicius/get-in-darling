"""Shared sound-making and measuring tools. 48 kHz float arrays: (n,) mono or (n, 2) stereo.

Loops are built on a circle: noise comes from an inverse FFT, filters multiply the spectrum and events wrap round the end,
so the last sample runs into the first one with nothing to hide.
"""
import subprocess
import zlib

import numpy as np
from scipy import signal

SR = 48000


def rng(name):
    """The same name always gives the same sound."""
    return np.random.default_rng(zlib.crc32(name.encode()))


def db(x):
    return 10 ** (np.asarray(x, float) / 20)


def todb(x):
    return 20 * np.log10(np.maximum(np.abs(x), 1e-12))


def secs(t):
    return int(round(t * SR))


def t_axis(dur):
    return np.arange(secs(dur)) / SR


def curve(f, pts):
    """Level in dB at each frequency, straight lines on a log-frequency axis. `pts` is [(Hz, dB), ...]. Past the last point it goes on falling."""
    fx, gx = np.log2(np.asarray([p[0] for p in pts], float)), np.asarray([p[1] for p in pts], float)
    x = np.log2(np.maximum(f, 1.0))
    y = np.interp(x, fx, gx)
    if len(fx) > 1 and gx[-1] < gx[-2]:
        y = y + np.clip((gx[-1] - gx[-2]) / max(fx[-1] - fx[-2], 0.1), -48.0, -6.0) * np.maximum(0, x - fx[-1])
    return y


# ---------------------------------------------------------------- noise and filters on a circle

def noise(dur, pts, r, ch=1, width=1.0):
    """Endless noise with the given spectrum (dB per root hertz), RMS 1. `width` 0 is mono, 1 is fully spread."""
    n = secs(dur)
    f = np.fft.rfftfreq(n, 1 / SR)
    mag = db(curve(f, pts))
    mag[0] = 0

    def one():
        return np.fft.irfft(mag * (r.normal(size=len(f)) + 1j * r.normal(size=len(f))), n)

    if ch == 1:
        x = one()
    else:
        mid, side = one(), one()
        x = np.stack([mid * np.sqrt(1 - width / 2) + side * np.sqrt(width / 2), mid * np.sqrt(1 - width / 2) - side * np.sqrt(width / 2)], 1)
    return x / rms(x)


def slow(dur, r, rate, depth=1.0, floor=None):
    """Endless slow random curve, roughly -1 to 1, with nothing faster than `rate` Hz."""
    n = secs(dur)
    k = max(1, int(rate * dur))
    spec = np.zeros(n // 2 + 1, complex)
    amp = 1 / np.sqrt(np.arange(1, k + 1))
    spec[1:k + 1] = amp * np.exp(2j * np.pi * r.random(k))
    x = np.fft.irfft(spec, n)
    x = x / (np.max(np.abs(x)) + 1e-12) * depth
    return x if floor is None else np.maximum(x, floor)


def cfilt(x, pts):
    """Zero-phase filter on a circle: keeps loops loops."""
    n = len(x)
    g = db(curve(np.fft.rfftfreq(n, 1 / SR), pts))
    if x.ndim == 1:
        return np.fft.irfft(np.fft.rfft(x) * g, n)
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c]) * g, n) for c in range(x.shape[1])], 1)


def cconv(x, h):
    """Convolution on a circle with a short response."""
    n = len(x)
    if h.ndim == 1 and x.ndim == 1:
        return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h, n), n)
    xs = x if x.ndim == 2 else np.stack([x, x], 1)
    hs = h if h.ndim == 2 else np.stack([h, h], 1)
    return np.stack([np.fft.irfft(np.fft.rfft(xs[:, c]) * np.fft.rfft(hs[:, c], n), n) for c in range(2)], 1)


def wrap_add(buf, ev, at, gain=1.0):
    """Adds an event to a loop, carrying what sticks out past the end round to the start."""
    n = len(buf)
    at = int(at) % n
    k = len(ev)
    while k > 0:
        m = min(k, n - at)
        buf[at:at + m] += gain * ev[:m]
        ev, k, at = ev[m:], k - m, 0


def add(buf, ev, at, gain=1.0):
    """Adds an event to a one-shot, cut off at the end."""
    at = int(at)
    if at >= len(buf):
        return
    m = min(len(ev), len(buf) - at)
    buf[at:at + m] += gain * ev[:m]


# ---------------------------------------------------------------- filters for one-shots

def _sos(kind, f, order):
    return signal.butter(order, np.clip(np.asarray(f, float), 5, SR / 2 - 200), kind, fs=SR, output='sos')


def lp(x, f, order=2):
    return signal.sosfilt(_sos('lowpass', f, order), x, axis=0)


def hp(x, f, order=2):
    return signal.sosfilt(_sos('highpass', f, order), x, axis=0)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(_sos('bandpass', [lo, hi], order), x, axis=0)


def peak(x, f, q, gain):
    """One bell of an equaliser."""
    a = 10 ** (gain / 40)
    w = 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * a, -2 * np.cos(w), 1 - al * a])
    c = np.array([1 + al / a, -2 * np.cos(w), 1 - al / a])
    return signal.lfilter(b / c[0], c / c[0], x, axis=0)


def ring(x, modes):
    """Plays `x` through a set of ringing modes: [(Hz, seconds to -60 dB, level dB)]. This is what gives a knock its material."""
    y = np.zeros(len(x))
    for f, t60, g in modes:
        rr = 10 ** (-3 / (t60 * SR))
        w = 2 * np.pi * f / SR
        # Zeros at 0 Hz and at the top: a knock never leaves the cone pushed out.
        y += db(g) * signal.lfilter([1 - rr, 0, rr - 1], [1, -2 * rr * np.cos(w), rr * rr], x)
    return y


def damped(dur, modes, r=None):
    """Sum of ringing sines from rest, for a clean strike."""
    t = t_axis(dur)
    y = np.zeros(len(t))
    for m in modes:
        f, t60, g = m[:3]
        ph = m[3] if len(m) > 3 else (r.random() * 2 * np.pi if r is not None else 0.0)
        y += db(g) * np.sin(2 * np.pi * f * t + ph) * 10 ** (-3 * t / t60)
    return y


def env(dur, pts, curve_=2.0):
    """Envelope through (seconds, level) points, bent like real decays."""
    t = t_axis(dur)
    ts, vs = zip(*pts)
    return np.interp(t, ts, vs) ** curve_


def fades(x, a=0.002, b=0.015):
    """Takes the edge off both ends."""
    x = np.array(x, float)
    na, nb = max(1, secs(a)), max(1, secs(b))
    ra, rb = np.sin(np.linspace(0, np.pi / 2, na)) ** 2, np.cos(np.linspace(0, np.pi / 2, nb)) ** 2
    if x.ndim == 2:
        ra, rb = ra[:, None], rb[:, None]
    x[:na] *= ra
    x[-nb:] *= rb
    return x


def pan(x, p):
    """-1 left to 1 right, constant power."""
    a = (np.asarray(p, float) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1)


def room(dur, t60, r, pre=0.0, pts=((60, 0), (500, 0), (4000, -6), (12000, -20)), ch=2, early=()):
    """A small made-up reverb tail, with optional early echoes [(seconds, level)]."""
    n = secs(dur)
    t = np.arange(n) / SR
    out = np.stack([signal.sosfilt(_sos('highpass', 40, 1), r.normal(size=n)) for _ in range(ch)], 1)
    h = np.zeros((n, ch))
    f_lo, f_hi = 500, 3000
    for c in range(ch):
        lo = lp(out[:, c], f_lo, 1) * 10 ** (-3 * t / t60)
        mid = bp(out[:, c], f_lo, f_hi, 1) * 10 ** (-3 * t / (t60 * 0.8))
        hi = hp(out[:, c], f_hi, 1) * 10 ** (-3 * t / (t60 * 0.45))
        h[:, c] = lo + mid + hi
    h = cfilt(h, pts)
    h *= np.minimum(1, t / 0.004)[:, None]
    h /= np.sqrt(np.sum(h ** 2, 0)) + 1e-12
    p = secs(pre)
    if p:
        h = np.concatenate([np.zeros((p, ch)), h[:-p]])
    for at, g in early:
        for c in range(ch):
            h[min(n - 1, secs(at * (1 + 0.07 * c))), c] += g
    return h if ch == 2 else h[:, 0]


def wet(x, h, mix):
    """Adds a reverb to a one-shot and lets it ring out."""
    xs = x if x.ndim == 2 else np.stack([x, x], 1)
    hs = h if h.ndim == 2 else np.stack([h, h], 1)
    y = np.stack([signal.fftconvolve(xs[:, c], hs[:, c]) for c in range(2)], 1) * mix
    y[:len(xs)] += xs
    return y


def resample(x, ratio):
    """Plays `x` at `ratio` times the speed."""
    from fractions import Fraction
    q = Fraction(ratio).limit_denominator(400)
    return signal.resample_poly(x, q.denominator, q.numerator, axis=0)


def loopify(x, fade):
    """Makes a loop out of a recording by folding its tail over its head, constant power."""
    k = secs(fade)
    n = len(x) - k
    a = np.sin(np.linspace(0, np.pi / 2, k))
    b = np.cos(np.linspace(0, np.pi / 2, k))
    if x.ndim == 2:
        a, b = a[:, None], b[:, None]
    y = np.array(x[:n], float)
    y[:k] = x[:k] * a + x[n:n + k] * b
    return y


# ---------------------------------------------------------------- measuring

def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, float) ** 2))) + 1e-20


def _k(x):
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
    b2, a2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]
    return signal.lfilter(b2, a2, signal.lfilter(b1, a1, x, axis=0), axis=0)


def blocks(x, win=0.4, hop=0.1, loop=False):
    """BS.1770 loudness of each block, in LUFS. Mono counts as it will play: the same in both ears."""
    x = np.asarray(x, float)
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    if loop:
        x = np.concatenate([x[-secs(0.5):], x, x[:secs(win)]])
    p = np.sum(_k(x) ** 2, 1)
    if loop:
        p = p[secs(0.5):]
    w, h = secs(win), secs(hop)
    if len(p) < w:
        p = np.concatenate([p, np.zeros(w - len(p))])
    c = np.concatenate([[0], np.cumsum(p)])
    i = np.arange(0, len(p) - w + 1, h)
    return -0.691 + 10 * np.log10((c[i + w] - c[i]) / w + 1e-12)


def lufs(x, loop=False):
    """Integrated loudness with both gates."""
    return gated(blocks(x, loop=loop))


def gated(l):
    """Apply both BS.1770 gates once to the 400 ms blocks of a whole programme."""
    l = l[l > -70]
    if not len(l):
        return -99.0
    e = 10 ** ((l + 0.691) / 10)
    g = -0.691 + 10 * np.log10(np.mean(e)) - 10
    return float(-0.691 + 10 * np.log10(np.mean(e[l > g])))


def momentary(x):
    """Loudest 400 ms."""
    return float(np.max(blocks(x, hop=0.02)))


def true_peak(x):
    """Peak between the samples as well as on them, dBTP."""
    y = signal.resample_poly(x, 4, 1, axis=0)
    return float(todb(np.max(np.abs(y))))


def third_octaves(x, lo=25, hi=16000):
    """(centre frequencies, level in dB of each third-octave band)."""
    if x.ndim == 2:
        x = x.mean(1)
    f, p = signal.welch(x, SR, nperseg=min(len(x), 16384))
    c = 1000 * 2.0 ** (np.arange(-16, 14) / 3)
    c = c[(c >= lo) & (c <= hi)]
    out = [10 * np.log10(np.sum(p[(f >= k * 2 ** (-1 / 6)) & (f < k * 2 ** (1 / 6))]) * (f[1] - f[0]) + 1e-15) for k in c]
    return c, np.asarray(out)


def centroid(x):
    f, p = signal.welch(x if x.ndim == 1 else x.mean(1), SR, nperseg=4096)
    return float(np.sum(f * p) / (np.sum(p) + 1e-20))


# ---------------------------------------------------------------- files

def read(path, start=None, dur=None, ch=None):
    """Any audio file as 48 kHz floats."""
    cmd = ['ffmpeg', '-v', 'error', '-nostdin'] + (['-ss', str(start)] if start else []) + (['-t', str(dur)] if dur else []) + ['-i', str(path), '-ar', str(SR)]
    probe = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=channels', '-of', 'csv=p=0', str(path)], capture_output=True, text=True)
    n = ch or int((probe.stdout.strip() or '1').split('\n')[0].strip(',') or 1)
    raw = subprocess.run(cmd + ['-ac', str(n), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    return x if n == 1 else x.reshape(-1, n)


def write(path, x, sr=SR):
    """32-bit float WAV, for looking at."""
    from scipy.io import wavfile
    wavfile.write(str(path), sr, np.asarray(x, np.float32))
