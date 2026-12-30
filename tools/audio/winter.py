"""Edit our Sound originals. Keep the uncut WAVs locally in data/work/sound-originals."""
from pathlib import Path

import numpy as np
from scipy import signal

from dsp import fades, hp, loopify, read, resample, secs
from kit import hold, loop, many, shot

RAW = Path(__file__).resolve().parents[2] / 'data/work/sound-originals'


def cut(name, start, end, low):
    x = read(RAW / (name + '.wav'), ch=1)[secs(start):secs(end)]
    return hp(x, low, 3)


if (RAW / 'tug.wav').exists():
    @hold('horn/tug', group='cab', br=96)
    def tug():
        # Bring the horn down from its measured 315.9 Hz to Eb3. Find a matching
        # stretch by phase, including the 60 ms before the seam that heal() uses.
        x = resample(cut('tug', .37, 3.68, 80), 155.5635 / 315.9)
        start, n, a, b = secs(1.36), secs(.08), secs(4.5), secs(6)
        ref = x[start-n:start]
        y = x[a-n:b]
        dot = signal.correlate(y, ref, mode='valid', method='fft')
        energy = np.cumsum(np.r_[0., y**2])
        end = a + np.argmin(energy[n:] - energy[:-n] - 2*dot)
        return fades(x[:end+secs(.08)], .003, .05), 1.36, end / 48000


if (RAW / 'bridge.wav').exists():
    @shot('street/bridge-lock', group='bridge', br=76)
    def lock():
        return fades(cut('bridge', .6, 1.88, 42), .003, .36)

    @loop('street/bridge-lift', group='bridge', br=88)
    def lift():
        # Leave the unlocking clang out of the turning machinery.
        return loopify(cut('bridge', 1.65, 7.25, 32), .38)


if (RAW / 'warning.wav').exists():
    @shot('street/bridge-bell', group='bridge', br=80)
    def warning():
        return fades(cut('warning', .227, 2.95, 170), .003, .22)


if (RAW / 'visitors.wav').exists():
    @shot('story/visitors', group='story', br=84)
    def visitors():
        return fades(cut('visitors', .18, 1.97, 190), .002, .27)


if (RAW / 'drops.wav').exists():
    @many('shot', 'rain/tunnel', 3, group='rain', br=80)
    def tunnel(i):
        start = [.435, 2.135, 3.885][i]
        return fades(cut('drops', start, start+.52, 55), .002, .15)


if (RAW / 'breath.wav').exists():
    @shot('cab/breath', group='cab', br=76)
    def breath():
        return fades(cut('breath', .69, 1.16, 125), .003, .06)
