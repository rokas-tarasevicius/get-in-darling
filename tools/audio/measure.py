"""Judges rendered scenes by the numbers, and draws them.

    python3 tools/audio/measure.py data/work/audio/scenes [scene ...]     a table, then sheets next to the files
    python3 tools/audio/measure.py --speech voices-dir bed-dir            how well the words stand clear of everything else
    python3 tools/audio/measure.py --quiet normal-dir quiet-dir           compare the loudest events and range in both mixes

What it cannot tell you: whether any of it is pleasant, or sounds like the thing it is meant to be. For that, compare the sheets
with recordings (`look.py`), and then use ears.
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import numpy as np  # noqa: E402
from scipy import signal  # noqa: E402

import dsp  # noqa: E402

PEAK = -1.0  # dBTP
# Parked at dawn the city should be distant. The stopped clock calls for an actual hush.
# Check these in both directions, so a missing ambience also fails the test.
LEVELS = {'river-fog': (-32, -20), 'new-year': (-65, -33)}


def wav(path):
    from scipy.io import wavfile
    sr, x = wavfile.read(path)
    assert sr == dsp.SR
    return x.astype(float)


def spread(x):
    """Loudness range, EBU Tech 3342: how far the quiet parts are from the loud ones, in LU."""
    l = dsp.blocks(x, 3.0, 1.0)
    l = l[l > -70]
    g = 10 * np.log10(np.mean(10 ** (l / 10))) - 20
    l = l[l > g]
    return float(np.percentile(l, 95) - np.percentile(l, 10)) if len(l) else 0.0


BARK = np.array([20, 100, 200, 300, 400, 510, 630, 770, 920, 1080, 1270, 1480, 1720, 2000, 2320, 2700, 3150, 3700, 4400, 5300, 6400, 7700, 9500, 12000, 15500])


def sharpness(x, at_lufs=None):
    """Roughly Zwicker's sharpness in acum, every half second. A hoover is about 1.5, a coffee grinder 2, cutlery over 2.5: under 2 is easy on the ears."""
    m = x if x.ndim == 1 else x.mean(1)
    f, t, p = signal.stft(m, dsp.SR, nperseg=8192, noverlap=0)
    p = np.abs(p) ** 2
    n = max(1, int(0.5 * dsp.SR / 8192))
    # Played so that -18 LUFS is about 65 phon: specific loudness goes with the fourth root of what is in each band.
    e = np.stack([p[(f >= a) & (f < b)].sum(0) for a, b in zip(BARK[:-1], BARK[1:])])
    e = e[:, :e.shape[1] // n * n].reshape(len(e), -1, n).mean(2)
    quiet = 10 ** ((np.array([40, 25, 18, 13, 10, 8, 7, 6, 5, 5, 4, 4, 3, 2, 1, 0, -2, -4, -4, -2, 3, 8, 12, 18]) - 83) / 10)
    s = np.maximum(0, (e + quiet[:, None]) ** 0.23 - quiet[:, None] ** 0.23)
    z = np.arange(24) + 0.5
    g = np.where(z < 16, 1, 0.066 * np.exp(0.171 * z))
    return 0.11 * (s * (g * z)[:, None]).sum(0) / (s.sum(0) + 1e-9)


def clicks(x):
    """Jumps that no real sound makes: one sample of step with nothing around it. (seconds, dB over what is around it)."""
    m = x if x.ndim == 1 else x.mean(1)
    d = np.abs(signal.sosfilt(signal.butter(4, 14000, 'highpass', fs=dsp.SR, output='sos'), m))
    n = 96
    b = d[:len(d) // n * n].reshape(-1, n)
    top, body = b.max(1), np.sort(b, 1)[:, n // 2] + 1e-7
    around = signal.medfilt(body, 21) + 1e-7
    r = dsp.todb(top / around)
    i = np.flatnonzero((r > 38) & (top > 0.004))
    return [(float(k * n / dsp.SR), float(r[k])) for k in i]


def read(folder, name):
    x = wav(folder / f'{name}.wav')
    j = folder / f'{name}.json'
    return x, json.loads(j.read_text()) if j.exists() else {'track': [], 'notes': {}}


def facts(x, m=None):
    if m is None:
        m = dsp.blocks(x, 0.4, 0.1)
    s = sharpness(x)
    c = np.corrcoef(x[:, 0], x[:, 1])[0, 1]
    f, p = signal.welch(x.mean(1), dsp.SR, nperseg=16384)
    low = 10 * np.log10(p[(f > 20) & (f < 80)].sum() / p[(f >= 80)].sum())
    return {'I': dsp.gated(m), 'M': float(m.max()), 'range': spread(x), 'peak': dsp.true_peak(x), 'sample': float(dsp.todb(np.abs(x).max())), 'floor': float(np.percentile(m, 3)), 'sharp': float(np.median(s)), 'sharp95': float(np.percentile(s, 95)), 'wide': float(1 - c), 'low': float(low), 'clicks': clicks(x)}


def table(folder, names):
    rows, bad, programme = {}, 0, []
    print(f"{'':22}{'LUFS':>7}{'loudest':>9}{'range':>7}{'peak':>7}{'floor':>7}{'sharp':>7}{'(95%)':>7}{'width':>7}{'bass':>7}  clicks")
    for n in names:
        x, _ = read(folder, n)
        m = dsp.blocks(x)
        programme.append(m)
        r = rows[n] = facts(x, m)
        lo, hi = LEVELS.get(n, (-23, -13))
        why = [w for w, no in (('loudness', not lo <= r['I'] <= hi), ('peak', r['peak'] > PEAK), ('sharp', r['sharp95'] > 2.2), ('not a number', not np.all(np.isfinite(x)))) if no]
        bad += bool(why)
        print(f"{n:22}{r['I']:7.1f}{r['M']:9.1f}{r['range']:7.1f}{r['peak']:7.1f}{r['floor']:7.1f}{r['sharp']:7.2f}{r['sharp95']:7.2f}{r['wide']:7.2f}{r['low']:7.1f}  {len(r['clicks'])}  {'  <- ' + ', '.join(why) if why else ''}")
    print(f"{'programme':22}{dsp.gated(np.concatenate(programme)):7.1f}{max(r['M'] for r in rows.values()):9.1f}{'':7}{max(r['peak'] for r in rows.values()):7.1f}")
    return rows, bad


def draw(folder, name):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt

    from look import spectrogram
    x, j = read(folder, name)
    dur = len(x) / dsp.SR
    t = np.asarray(j['track'], float)
    fig, ax = plt.subplots(4, 1, figsize=(20, 11), height_ratios=[3.2, 1.3, 0.9, 0.9])
    spectrogram(ax[0], x)
    r = facts(x)
    ax[0].set_title(f"{name}   {r['I']:.1f} LUFS   range {r['range']:.1f}   peak {r['peak']:.1f} dBTP   sharpness {r['sharp']:.2f} ({r['sharp95']:.2f})", loc='left', fontsize=10)
    m, s = dsp.blocks(x, 0.4, 0.05), dsp.blocks(x, 3, 0.1)
    ax[1].plot(0.2 + np.arange(len(m)) * 0.05, m, lw=0.8)
    ax[1].plot(1.5 + np.arange(len(s)) * 0.1, s, lw=1.6)
    ax[1].axhline(-18, c='g', lw=0.6)
    ax[1].set_ylim(-55, -5)
    ax[1].set_ylabel('LUFS', fontsize=8)
    k = 480
    b = np.abs(x[:len(x) // k * k]).max(1).reshape(-1, k).max(1)
    ax[2].plot(np.arange(len(b)) * k / dsp.SR, dsp.todb(b), lw=0.5)
    ax[2].axhline(-1, c='r', lw=0.6)
    ax[2].set_ylim(-50, 1)
    ax[2].set_ylabel('peak', fontsize=8)
    if len(t):
        ax[3].plot(t[:, 0], t[:, 3] * 2.237, label='mph')
        ax[3].plot(t[:, 0], t[:, 5] * 20, label='slip x20', lw=0.8)
        ax[3].plot(t[:, 0], t[:, 6] * 20, label='narrow x20', lw=0.8)
        ax[3].plot(t[:, 0], t[:, 8] * 20, label='roof x20', lw=0.8)
        ax[3].plot(t[:, 0], t[:, 12] * 20, label='speech x20', lw=0.8)
        ax[3].legend(fontsize=6, ncol=5, loc='upper right')
    for a in ax:
        a.set_xlim(0, dur)
        a.tick_params(labelsize=7)
        a.grid(alpha=0.25)
    fig.tight_layout(pad=0.5)
    out = folder / f'{name}.png'
    fig.savefig(out, dpi=70)
    plt.close(fig)
    return out


# How much each octave matters for understanding English (ANSI S3.5).
OCTAVES, WEIGHT = (250, 500, 1000, 2000, 4000, 8000), (0.0617, 0.1671, 0.2373, 0.2648, 0.2142, 0.0549)


def speech(voices, bed, names):
    """An octave-weighted estimate of masking. A score near 1 is encouraging but cannot certify intelligibility."""
    if not names:
        raise ValueError('No matching speech and background recordings')
    for n in names:
        v, b = wav(voices / f'{n}.wav'), wav(bed / f'{n}.wav')
        if v.shape != b.shape:
            raise ValueError(f'{n}: the recordings have different lengths or channel counts')
        # Use each tenth of a second once. A 400 ms sliding window would include the
        # unducked street up to 300 ms before the first consonant of every line.
        on = dsp.blocks(v, 0.1, 0.1) > -40
        if not on.any():
            raise ValueError(f'{n}: no speech detected')
        when = np.repeat(on, dsp.SR // 10)
        when = np.pad(when, (0, max(0, len(v) - len(when))))[:len(v)]
        total = 0
        parts = []
        for f, w in zip(OCTAVES, WEIGHT):
            sos = signal.butter(3, [f / np.sqrt(2), min(f * np.sqrt(2), 20000)], 'bandpass', fs=dsp.SR, output='sos')
            a, c = (signal.sosfilt(sos, q, axis=0)[when] for q in (v, b))
            snr = 10 * np.log10((np.mean(a ** 2) + 1e-12) / (np.mean(c ** 2) + 1e-12))
            parts.append(snr)
            total += w * np.clip((snr + 15) / 30, 0, 1)
        def level(power, mask):
            return -0.691 + 10 * np.log10(np.mean(power[mask]) + 1e-12) if mask.any() else np.nan
        voice, other = (np.sum(dsp._k(q) ** 2, 1) for q in (v, b))
        print(f"{n:22} words {level(voice, when):6.1f} LUFS, the rest under them {level(other, when):6.1f}, between them {level(other, ~when):6.1f}   clear {total:.2f}   " + ' '.join(f'{f}:{s:+.0f}' for f, s in zip(OCTAVES, parts)))


def quiet(normal, late, names):
    """Use the crash and the river to check that night mode reduces sudden jumps as well as volume."""
    bad = False
    for name in names:
        def compare(folder):
            x = wav(folder / f'{name}.wav')
            return len(x), dsp.blocks(x).max(), spread(x), dsp.true_peak(x)
        n, loud, wide, _ = compare(normal)
        k, soft, narrow, peak = compare(late)
        ok = k == n and soft < loud and narrow < wide and peak <= PEAK
        print(f"{name:22} loudest 400 ms {loud:.1f} to {soft:.1f} LUFS, range {wide:.1f} to {narrow:.1f} LU, peak {peak:.1f} dBTP" + ('' if ok else '  <- check night mix'))
        bad |= not ok
    return bad


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == '--quiet':
        sys.exit(int(quiet(pathlib.Path(a[1]), pathlib.Path(a[2]), a[3:] or ['bad-driving', 'fleet'])))
    if a and a[0] == '--speech':
        v, b = pathlib.Path(a[1]), pathlib.Path(a[2])
        speech(v, b, a[3:] or sorted(p.stem for p in v.glob('*.wav') if (b / p.name).exists()))
        sys.exit()
    folder = pathlib.Path(a[0] if a else 'data/work/audio/scenes')
    names = a[1:] or sorted(p.stem for p in folder.glob('*.wav'))
    rows, bad = table(folder, names)
    (folder / 'facts.json').write_text(json.dumps(rows, indent=1))
    for n in names:
        draw(folder, n)
    sys.exit(1 if bad else 0)
