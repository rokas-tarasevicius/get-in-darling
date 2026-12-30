"""Draws sounds so they can be judged by eye.

    python3 tools/audio/look.py out.png rain/roof-mid /some/file.ogg@12+5   names from the manifest or files, @start+length in seconds

Each row: waveform, spectrogram on a log-frequency axis (120 dB range is 90 here), third-octave levels, and the numbers.
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import matplotlib  # noqa: E402

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from scipy import signal  # noqa: E402

import dsp  # noqa: E402


def load(spec):
    spec, _, win = spec.partition('@')
    a, _, b = win.partition('+')
    p = pathlib.Path(spec)
    if not p.exists():
        p = HERE.parent.parent / 'public/audio/sfx' / (spec.replace('/', '-') + '.webm')
    return dsp.read(p, float(a) if a else None, float(b) if b else None), p.stem + (f' @{win}' if win else '')


def spectrogram(ax, x, lo=20, hi=20000, rows=220):
    m = x if x.ndim == 1 else x.mean(1)
    n = 4096 if len(m) > 3 * dsp.SR else 2048 if len(m) > dsp.SR * 0.6 else 1024
    if len(m) < n:
        m = np.concatenate([m, np.zeros(n - len(m))])
    f, t, s = signal.stft(m, dsp.SR, nperseg=n, noverlap=n - max(32, len(m) // 900), boundary=None, padded=False) if len(m) > n * 1.2 else signal.stft(m, dsp.SR, nperseg=512, noverlap=496)
    p = dsp.todb(np.abs(s))
    grid = np.geomspace(lo, hi, rows)
    img = np.stack([np.interp(grid, f, p[:, i]) for i in range(p.shape[1])], 1)
    top = max(-20, img.max())
    ax.imshow(img, origin='lower', aspect='auto', extent=[0, len(m) / dsp.SR, 0, rows], vmin=top - 80, vmax=top, cmap='magma')
    ticks = [30, 60, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
    ax.set_yticks([np.interp(np.log(k), np.log(grid), np.arange(rows)) for k in ticks], [str(k) if k < 1000 else f'{k // 1000}k' for k in ticks], fontsize=6)


def numbers(x):
    q = np.sort(np.abs(x if x.ndim == 1 else x.mean(1)))
    fr = np.lib.stride_tricks.sliding_window_view(x if x.ndim == 1 else x.mean(1), min(len(x), 2400))[::1200]
    e = dsp.todb(np.sqrt(np.mean(fr ** 2, 1)))
    return f'{len(x) / dsp.SR:.2f}s  I {dsp.lufs(x):.1f}  M {dsp.momentary(x):.1f} LUFS  TP {dsp.true_peak(x):.1f}\ncrest {dsp.todb(q[-1]) - dsp.todb(dsp.rms(x)):.0f} dB  floor {np.percentile(e, 5):.0f}  loud {np.percentile(e, 95):.0f} dBFS\ncentroid {dsp.centroid(x):.0f} Hz'


def sheet(out, specs):
    fig, axs = plt.subplots(len(specs), 3, figsize=(16, 2.1 * len(specs)), width_ratios=[1, 2.6, 1.1], squeeze=False)
    for row, s in zip(axs, specs):
        x, title = load(s)
        m = x if x.ndim == 1 else x.mean(1)
        k = max(1, len(m) // 1200)
        b = m[:len(m) // k * k].reshape(-1, k)
        row[0].fill_between(np.arange(len(b)) * k / dsp.SR, b.min(1), b.max(1), lw=0)
        row[0].set_ylim(-1, 1)
        row[0].set_title(title, fontsize=8, loc='left')
        row[0].text(0.01, 0.02, numbers(x), transform=row[0].transAxes, fontsize=6.5, va='bottom')
        spectrogram(row[1], x)
        f, l = dsp.third_octaves(m)
        row[2].step(np.log2(f), l - l.max(), where='mid')
        row[2].set_xticks(np.log2([31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]), ['31', '63', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'], fontsize=6)
        row[2].set_ylim(-60, 3)
        row[2].grid(alpha=0.3)
        for a in row:
            a.tick_params(labelsize=6)
    fig.tight_layout(pad=0.4)
    fig.savefig(out, dpi=80)


if __name__ == '__main__':
    sheet(sys.argv[1], sys.argv[2:])
