"""What happens to a take after it is spoken: trim, tidy, phone or radio, level, encode. Mono float arrays throughout."""
import subprocess
from math import gcd
from pathlib import Path

import numpy as np
from scipy.linalg import solve_toeplitz
from scipy.ndimage import minimum_filter1d
from scipy.signal import butter, fftconvolve, hilbert, lfilter, resample_poly, sosfilt, sosfiltfilt

RATE = 48000        # Opus always runs at 48 kHz
BITRATE = '19k'     # with 60 ms packets 2.3 KB a second: 15,000 lines have to fit into 120 MB. Lines made before 25 December 2026 are at 32k and stay
LOUDNESS = -19.0    # LUFS, mono
CEILING = -1.5      # dB true peak
# A whisper that measures as loud as a shout sounds wrong, so the target leans a little with the mood.
LEAN = {'whisper': -3.0, 'asleep': -3.0, 'tired': -1.0, 'sad': -1.0, 'cry': -0.5, 'shout': 1.5, 'angry': 1.0}


def db(x):
    return 20 * np.log10(np.maximum(x, 1e-7))


def resample(x, sr, to):
    if sr == to:
        return x
    g = gcd(int(sr), int(to))
    return resample_poly(x, to // g, sr // g).astype(np.float32)


def frames(x, sr, ms=10):
    """RMS level in dB for each short frame."""
    n = max(1, int(sr * ms / 1000))
    x = x[: len(x) // n * n].reshape(-1, n)
    return db(np.sqrt((x.astype(np.float64) ** 2).mean(1)))


def speech_range(x, sr):
    """First and last sample of the voice, and the level below which a frame counts as quiet."""
    level = frames(x, sr)
    if not len(level):
        return 0, len(x), -60.0
    loud = np.percentile(level, 95)
    quiet = max(loud - 42, min(np.percentile(level, 5) + 8, loud - 20))
    on = np.flatnonzero(level > quiet)
    n = int(sr * 0.01)
    return (on[0] * n, min(len(x), (on[-1] + 1) * n), quiet) if len(on) else (0, len(x), quiet)


def trim(x, sr, cut_off=False):
    """Cuts silence off both ends: (sound, seconds taken off the front). `cut_off`: the next person interrupts, so end on the last sound."""
    a, b, _ = speech_range(x, sr)
    a, b = max(0, a - int(0.03 * sr)), min(len(x), b + int((0.02 if cut_off else 0.10) * sr))
    x = x[a:b].copy()
    up, down = min(len(x), int(0.006 * sr)), min(len(x), int((0.015 if cut_off else 0.05) * sr))
    x[:up] *= np.linspace(0, 1, up)
    x[len(x) - down:] *= np.linspace(1, 0, down) ** 2
    return x, a / sr


def pauses(x, sr):
    """Silences inside a line as (start, length) in seconds."""
    level = frames(x, sr)
    _, _, quiet = speech_range(x, sr)
    out, start = [], None
    for i, still in enumerate([*(level <= quiet), False]):
        if still and start is None:
            start = i
        elif not still and start is not None:
            if i - start >= 20 and start > 0 and i < len(level):
                out.append((start * 0.01, (i - start) * 0.01))
            start = None
    return out


def tighten(x, sr, longest):
    """Shortens any silence inside the line to `longest` seconds: (sound, [(where, seconds removed)]). Timing is comedy; dead air is not."""
    cuts = []
    for start, length in reversed(pauses(x, sr)):
        extra = length - longest
        if extra > 0.05:
            a = int((start + longest / 2) * sr)
            b, f = a + int(extra * sr), int(0.01 * sr)
            fade = np.linspace(0, 1, f)
            x = np.concatenate([x[: a - f], x[a - f: a] * (1 - fade) + x[b - f: b] * fade, x[b:]])
            cuts.insert(0, (a / sr, extra))
    return x, cuts


def loudness(x, sr):
    """Integrated loudness in LUFS (ITU-R BS.1770-4), safe for clips under half a second."""
    y = resample(x, sr, 48000).astype(np.float64)
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], y)
    y = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y)
    size, hop = 19200, 4800
    if len(y) < size:
        y = np.pad(y, (0, size - len(y)))
    total = np.cumsum(np.concatenate([[0], y ** 2]))
    starts = np.arange(0, len(y) - size + 1, hop)
    power = (total[starts + size] - total[starts]) / size
    lufs = -0.691 + 10 * np.log10(np.maximum(power, 1e-12))
    keep = lufs > -70
    if not keep.any():
        return -70.0
    keep &= lufs > -0.691 + 10 * np.log10(power[keep].mean()) - 10
    return float(-0.691 + 10 * np.log10(power[keep].mean()))


def true_peak(x):
    return float(db(np.abs(resample_poly(x, 4, 1)).max())) if len(x) else -120.0


def limit(x, sr, ceiling=CEILING):
    """Look-ahead limiter: turns down the few loud moments instead of clipping them."""
    top = 10 ** (ceiling / 20) * 0.97
    peak = np.abs(resample_poly(x, 4, 1))[: len(x) * 4].reshape(-1, 4).max(1)
    need = np.minimum(1, top / np.maximum(peak, 1e-9))
    if need.min() >= 1:
        return x
    n = max(3, int(0.004 * sr))
    low, bell = minimum_filter1d(need, 2 * n + 1, mode='nearest'), np.hanning(2 * n + 3)[1:-1]
    soft = fftconvolve(np.pad(low, (n, n), mode='edge'), bell / bell.sum(), 'valid')
    return (x * np.minimum(soft, need)).astype(np.float32)


def level(x, sr, mood='neutral'):
    """Brings a line to the loudness every line shares."""
    for _ in range(2):
        gain = LOUDNESS + LEAN.get(mood, 0) - loudness(x, sr)
        x = limit((x * 10 ** (np.clip(gain, -30, 40) / 20)).astype(np.float32), sr)
    return x


def pitch(x, sr):
    """Hz for every 10 ms, 0 where there is no voice. Normalised autocorrelation."""
    y, n, hop = resample(x, sr, 8000), 320, 80
    if len(y) < n + hop:
        return np.zeros(1)
    window = np.hanning(n)
    f = np.lib.stride_tricks.sliding_window_view(y, n)[::hop]
    f = (f - f.mean(1, keepdims=True)) * window
    ac = np.fft.irfft(np.abs(np.fft.rfft(f, 1024)) ** 2)[:, :n]
    shape = np.fft.irfft(np.abs(np.fft.rfft(window, 1024)) ** 2)[:n]
    ac = ac / np.maximum(ac[:, :1], 1e-9) / np.maximum(shape / shape[0], 0.05)
    lo, hi = 8000 // 450, 8000 // 60
    part = ac[:, lo:hi]
    best = part.max(1)
    first = (part > 0.9 * best[:, None]).argmax(1)
    loud = 10 * np.log10((f ** 2).mean(1) + 1e-10)
    return np.where((best > 0.5) & (first > 0) & (loud > loud.max() - 35), 8000 / (first + lo), 0)


def prosody(x, sr):
    """Signs of life: middle pitch in Hz, how far it moves in semitones, and the share of the sound that is voiced (a whisper has none)."""
    f, level = pitch(x, sr), frames(x, sr)
    v = f[f > 0]
    if len(v) < 8:
        return {'hz': 0.0, 'span': 0.0, 'voiced': round(len(v) / max(1, len(f)), 2)}
    st = 12 * np.log2(v / np.median(v))
    st = st[np.abs(st) < 14]
    return {'hz': round(float(np.median(v)), 1), 'span': round(float(np.percentile(st, 92) - np.percentile(st, 8)), 1), 'voiced': round(min(1.0, len(v) / max(1, int((level > level.max() - 35).sum()))), 2)}


def turn(x, sr, semitones):
    """The whole voice lower or higher, throat and all, like a tape at another speed, but at the same tempo."""
    r = 2 ** (semitones / 12)
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', 'pipe:0', '-af', f'asetrate={round(sr * r)},aresample={sr},atempo={1 / r:.5f}', '-f', 'f32le', 'pipe:1'],
                                        input=np.asarray(x, '<f4').tobytes(), capture_output=True, check=True).stdout, '<f4').copy()


def breathe(x, sr, seed=0, order=26):
    """The same words, whispered: keeps the shape of the mouth (LPC) and swaps the buzz of the throat for breath."""
    y = lfilter([1, -0.9], [1], resample(x, sr, 24000).astype(np.float64))
    n, hop, rng = 720, 180, np.random.default_rng(seed)
    window, noise = np.hanning(n + 1)[:-1], rng.normal(0, 1, len(y) + n)
    out, weight = np.zeros(len(y) + n), np.full(len(y) + n, 1e-6)
    for i in range(0, len(y) - n, hop):
        f = y[i: i + n] * window
        r = np.correlate(f, f, 'full')[n - 1: n + order]
        weight[i: i + n] += window ** 2
        if r[0] < 1e-7:
            continue
        r[0] *= 1.0005
        a = np.concatenate([[1], -solve_toeplitz(r[:-1], r[1:])])
        power = np.sqrt(max(float(r[0] + (a[1:] * r[1:]).sum()), 1e-12) / (window ** 2).sum())
        out[i: i + n] += lfilter([power], a * 0.985 ** np.arange(order + 1), noise[i: i + n]) * window
    z = lfilter([1], [1, -0.55], (out / np.maximum(weight, 0.3))[: len(y)])
    z = sosfilt(butter(2, 300, 'highpass', fs=24000, output='sos'), z)
    return resample((z / max(np.abs(z).max(), 1e-6) * 0.5).astype(np.float32), 24000, sr)


def treble(x, sr, low=5000, high=8000):
    """How much air there is in a voice: the level from 5 to 8 kHz against the body of it, in dB. Clear speech has -15 to -30; under that it is behind a blanket."""
    n = 2048
    f = np.lib.stride_tricks.sliding_window_view(np.pad(x, (0, max(0, n - len(x)))), n)[::1024] * np.hanning(n)
    power, hz = np.abs(np.fft.rfft(f)) ** 2, np.fft.rfftfreq(n, 1 / sr)
    loud = power.sum(1)
    power = power[loud >= np.percentile(loud, 40)].mean(0)
    band = lambda a, b: 10 * np.log10(power[(hz >= a) & (hz < b)].mean() + 1e-14)
    return float(band(low, high) - band(300, 2500))


def brighten(x, sr, wanted=-24.0):
    """Gives a muffled clip its treble back, so that the actor, who copies the blanket along with the voice, speaks clearly. What is missing is made from the
    band below it, moved up: crude to listen to, but the actor only takes the hint. A clip that is clear already is left alone."""
    if treble(x, sr) > -31:
        return x
    y, t = x.astype(np.float64), np.arange(len(x)) / sr
    cut = lambda z, a, b: sosfiltfilt(butter(4, [a, min(b, sr / 2 * 0.98)], 'bandpass', fs=sr, output='sos'), z)
    for low, high, less in ((3500, 5000, 3.0), (5000, 8000, 0.0), (8000, 11000, -5.0)):
        want, have = wanted + less, treble(y.astype(np.float32), sr, low, high)
        if have > want - 3:
            continue
        width = high - low
        body = np.real(hilbert(cut(y, low - width, low)) * np.exp(2j * np.pi * width * t))
        part = cut(body, low, high)
        gain = want - (treble((y - cut(y, low, high) + part).astype(np.float32), sr, low, high))
        y = y + part * 10 ** (np.clip(gain, -20, 40) / 20)
    return y.astype(np.float32)


def _squash(x, sr, ratio, threshold=-26):
    """Compressor with a 5 ms attack and 80 ms release."""
    env = np.abs(x).astype(np.float64)
    fast = lfilter([1 - np.exp(-1 / (0.005 * sr))], [1, -np.exp(-1 / (0.005 * sr))], env)
    slow = lfilter([1 - np.exp(-1 / (0.08 * sr))], [1, -np.exp(-1 / (0.08 * sr))], env)
    over = np.maximum(db(np.maximum(fast, slow) * 1.4) - threshold, 0)
    return (x * 10 ** (-over * (1 - 1 / ratio) / 20)).astype(np.float32)


def phone(x, sr, seed=0):
    """A mobile call: 300 to 3400 Hz, eight-bit, squashed, with a breath of line noise."""
    x = level(x, sr)
    low = resample(sosfiltfilt(butter(4, [300, 3400], 'bandpass', fs=sr, output='sos'), x).astype(np.float32), sr, 8000)
    low = _squash(low, 8000, 4) * 2.2
    low = low + np.random.default_rng(seed).normal(0, 0.0012, len(low))
    mu = np.sign(low) * np.log1p(255 * np.minimum(np.abs(low), 1)) / np.log(256)
    mu = np.round(mu * 127) / 127
    low = np.sign(mu) * (np.expm1(np.abs(mu) * np.log(256))) / 255
    return resample(np.tanh(low * 1.3).astype(np.float32), 8000, sr)[: len(x)]


def radio(x, sr, seed=0):
    """A voice on the cab's radio: broadcast compression, then a small speaker in a door panel."""
    x = level(x, sr)
    y = _squash(_squash(x, sr, 3), sr, 4, -20) * 2.5
    y = np.tanh(y * 1.4)
    y = sosfilt(butter(2, [170, 6200], 'bandpass', fs=sr, output='sos'), y)
    y = y + 0.5 * sosfilt(butter(2, [900, 2600], 'bandpass', fs=sr, output='sos'), y)
    n, rng = int(0.05 * sr), np.random.default_rng(7)
    room = rng.normal(0, 1, n) * np.exp(-np.arange(n) / (0.011 * sr))
    room[0] = 0
    wet = np.convolve(y, room / np.sqrt((room ** 2).sum()), 'full')[: len(y)]
    return (0.9 * y + 0.22 * wet).astype(np.float32)


def outside(x, sr, seed=0):
    """Somebody on the pavement, talking through the cab's window: duller, further off, with a little street in it."""
    x = level(x, sr)
    y = sosfilt(butter(1, 1500, 'lowpass', fs=sr, output='sos'), x) * 0.75 + sosfilt(butter(2, 5200, 'lowpass', fs=sr, output='sos'), x) * 0.35
    y = sosfilt(butter(2, 140, 'highpass', fs=sr, output='sos'), y)
    for ms, gain in ((23, 0.16), (41, 0.11), (67, 0.07)):
        d = int(sr * ms / 1000)
        y[d:] += gain * y[:-d]
    return y.astype(np.float32)


EFFECTS = {'phone': phone, 'radio': radio, 'outside': outside}


def encode(x, sr, path: Path):
    """Opus in WebM. decodeAudioData reads it in Chrome, Firefox and Safari from iOS 15.4 on, and it starts on time to the sample.
    Not AAC: Safari 27.0 refuses some valid .m4a files. Not Ogg: Safari before 18.4 cannot read it."""
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + '.part')
    pcm = (np.clip(resample(x, sr, RATE), -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0', '-c:a', 'libopus', '-b:a', BITRATE, '-vbr', 'on',
                    '-application', 'voip', '-frame_duration', '60', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'webm', str(part)], input=pcm, check=True)
    part.replace(path)


def decode(path, sr=RATE):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', 'pipe:1'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype='<f4').copy()
