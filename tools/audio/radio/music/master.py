"""Turns the chosen takes into the files the game ships, and measures where people may talk and where the beats are.

  python master.py tracks.json takes/ final/ [--only id,id]

Which take, and any cuts, are in tracks.json: "take", "from", "to", "intro", "outro" (seconds in the take, all optional but the first).
Every record comes out at -16 LUFS with peaks under -1.2 dB, 32 kHz (all that FM carries), AAC-LC by libfdk-aac (./aacenc), and with a row in final/manifest.json.
"""
import argparse, json, pathlib, subprocess, warnings
import numpy as np, scipy.ndimage as nd, scipy.signal as ss, soundfile as sf, soxr, pyloudnorm as pyln
warnings.filterwarnings('ignore')
SR, OUT, LUFS, PEAK, PRIME = 48000, 32000, -16.0, -1.2, 2048
MIX_BARS = 8
dB = lambda v: 20 * np.log10(np.maximum(v, 1e-9))


def envelope(x, win=.05):
    n = int(SR * win); return np.sqrt(np.maximum(nd.uniform_filter1d((x ** 2).mean(1), n), 1e-12))


def even_out(x, amount=.55, most=3.5):
    """Leans the balance gently towards an ordinary record: about 4.2 dB less for every octave above 200 Hz. Never more than a few dB, and never the bass."""
    f, p = ss.welch(x.mean(1), SR, nperseg=8192); g = np.geomspace(60, 15000, 60); lt = np.array([10 * np.log10(p[(f > c / 1.2) & (f < c * 1.2)].mean() + 1e-20) for c in g]); lt = nd.gaussian_filter1d(lt, 3)
    want = np.where(g < 200, lt, -4.2 * np.log2(g / 200)); mid = (g > 250) & (g < 3000); want = np.where(g < 200, lt, want + (lt[mid] - want[mid]).mean())
    fix = np.clip(amount * (want - lt), -most, most); fix[g < 220] = 0; fix = nd.gaussian_filter1d(fix, 3)
    n = 4097; h = ss.firwin2(n, np.concatenate([[0], g / (SR / 2), [1]]), 10 ** (np.concatenate([[0], fix, [fix[-1]]]) / 20))
    return ss.fftconvolve(np.pad(x, ((n // 2, n // 2), (0, 0))), h[:, None], 'valid'), (round(float(fix.min()), 1), round(float(fix.max()), 1))


def limit(x, ceiling=10 ** (PEAK / 20)):
    """Look-ahead limiter on the true peaks: turns down just before a peak and recovers over a tenth of a second."""
    up = np.abs(ss.resample_poly(x, 4, 1, axis=0)).max(1); pk = up[: len(x) * 4].reshape(-1, 4).max(1)
    need = np.minimum(1, ceiling / np.maximum(pk, 1e-9)); look = int(SR * .004); g = nd.minimum_filter1d(need, 2 * look + 1)
    a, out, v = np.exp(-1 / (SR * .09)), np.empty_like(g), 1.0
    for i, t in enumerate(g): v = t if t < v else 1 - (1 - v) * a if 1 - (1 - v) * a < t else t; out[i] = v
    return x * nd.uniform_filter1d(out, look)[:, None], round(float(dB(out.min())), 1)


_beats = _ears = None
def beats(x):
    global _beats
    if _beats is None:
        from beat_this.inference import Audio2Beats
        _beats = Audio2Beats(checkpoint_path='final0', device='cpu', dbn=False)
    return _beats(x.mean(1).astype(np.float32), SR)


def words(x):
    global _ears
    if _ears is None:
        from faster_whisper import WhisperModel
        _ears = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=6)
    segs, _ = _ears.transcribe(soxr.resample(x.mean(1), SR, 16000).astype(np.float32), beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    w = [(a.start, a.end, a.word) for s in segs if s.no_speech_prob < .7 for a in s.words]; runs = []
    for a, b, _ in w:
        if runs and a - runs[-1][1] < 1.6: runs[-1][1] = b
        else: runs.append([a, b])
    return [[round(a, 2), round(b, 2)] for a, b in runs if b - a > .3], ''.join(t for *_, t in w).strip()


def grid(b, d):
    """A straight line through the beats: tempo, the first downbeat, and how far any beat strays from it (ms)."""
    iv = np.median(np.diff(b)); k = np.round((b - b[0]) / iv); p = np.polyfit(k, b, 1)
    for _ in range(3): k = np.round((b - p[1]) / p[0]); ok = np.abs(b - np.polyval(p, k)) < .06; p = np.polyfit(k[ok], b[ok], 1)
    phase = np.round((d - p[1]) / p[0]).astype(int) % 4; ph = np.bincount(phase, minlength=4).argmax()
    return 60 / p[0], p[1] + ph * p[0], float(np.abs(b[ok] - np.polyval(p, k[ok])).max() * 1000), float(np.mean(phase == ph))


def master(t, takes, out):
    x, sr = sf.read(takes / f"{t['take']}.wav", always_2d=True); assert sr == SR
    if 'to' in t: x = x[: int(t['to'] * SR)]
    head = int(t.get('from', 0) * SR); x = x[head:]
    e = dB(envelope(x)); top = np.percentile(e, 95); loud = np.flatnonzero(e > top - 44); a, z = max(0, loud[0] - int(.02 * SR)), min(len(x), loud[-1] + int(.25 * SR)); x = x[a:z]; shift = (head + a) / SR
    row = dict(id=t['id'], station=t['station'], title=t['title'], by=t['by'], file=f"{t['id']}.m4a"); note = {}
    b, d = beats(x)
    if t['station'] == 'flat94':
        bpm, first, stray, sure = grid(b, d); bar = 240 / bpm; first = first % bar; note |= dict(stray=round(stray), downbeats_agree=round(sure, 2))
        x = x[max(0, int((first - .004) * SR)):]; first = min(first, .004); e = dB(envelope(x)); top = np.percentile(e, 95); last = np.flatnonzero(e > top - 14)[-1] / SR
        bars = int((last - first + bar * .3) // bar); end = first + bars * bar; x = x[: int((end + .02) * SR)]
        row |= dict(bpm=round(bpm, 3), beat=round(first, 3), intro=round(first + 8 * bar, 2), outro=round(first + (bars - MIX_BARS) * bar, 3)); note['bars'] = bars
    n = len(x); sung, text = words(x) if 'lyrics' in t else ([], '')
    x = ss.sosfiltfilt(ss.butter(2, 26, 'high', fs=SR, output='sos'), x, axis=0); x, note['eq'] = even_out(x)
    m = pyln.Meter(SR); x = x * 10 ** ((LUFS - m.integrated_loudness(x)) / 20); x, note['limited'] = limit(x); x = x * 10 ** ((LUFS - m.integrated_loudness(x)) / 20); x, _ = limit(x)
    e = dB(envelope(x)); body = np.median(e[int(n * .2): int(n * .8)]); held = n - np.flatnonzero(e > body - 5)[-1]
    fade = np.ones(n); f_in, f_out = int(.004 * SR), int(min(.35 * SR, n * .02)); fade[:f_in] = np.linspace(0, 1, f_in); fade[-f_out:] = np.cos(np.linspace(0, np.pi / 2, f_out)); x = x * fade[:, None]
    if t['station'] != 'flat94':
        end = n / SR; db_ = d[(d > 5.5) & (d < 11)]
        # A last chord that rings can be talked over as soon as it is struck. One that just stops gets its last bars talked over instead.
        ring = (n - held) / SR; outro = ring + .3 if held / SR > 1.6 else (d[d < end - 6.5][-1] if len(d[d < end - 6.5]) else end - 7)
        row |= dict(intro=round(float(db_[0]) if len(db_) else 7.0, 2), outro=round(float(max(outro, end - 12)), 2)); note['rings'] = round(held / SR, 1)
        if len(b) > 8: note['bpm'] = round(60 / float(np.median(np.diff(b))), 1)
    if sung: row['sung'] = sung; row['intro'] = min(row['intro'], round(max(0, sung[0][0] - .25), 2)) if t['station'] == 'flat94' else round(max(0, min(12, sung[0][0] - .25)), 2); row['outro'] = round(max(row['outro'], sung[-1][1] + .2), 3) if t['station'] != 'flat94' else row['outro']; note['words'] = text
    for k in ('intro', 'outro'):
        if k in t: row[k] = round(t[k] - shift, 2)
    y = soxr.resample(x, SR, OUT, quality='VHQ'); pcm = np.clip(np.round(y * 32767 + (np.random.default_rng(1).random(y.shape) - np.random.default_rng(2).random(y.shape))), -32768, 32767).astype('<i2')
    if t.get('mono'): pcm = pcm.mean(1, keepdims=True).astype('<i2')
    adts = subprocess.run(['./aacenc', str(OUT), str(pcm.shape[1]), str(t.get('kbps', 56) * 1000)], input=pcm.tobytes(), capture_output=True, check=True).stdout
    frames, i = 0, 0
    while i + 7 <= len(adts): i += ((adts[i + 3] & 3) << 11) | (adts[i + 4] << 3) | (adts[i + 5] >> 5); frames += 1
    file = out / row['file']; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'aac', '-i', '-', '-c', 'copy', '-map_metadata', '-1', '-fflags', '+bitexact', '-movflags', '+faststart', str(file)], input=adts, check=True)
    row |= dict(seconds=round(len(pcm) / OUT, 3), raw=round(frames * 1024 / OUT, 3))
    sf.write(out / f"{t['id']}.flac", pcm, OUT); note |= dict(lufs=round(m.integrated_loudness(x), 1), peak=round(float(dB(np.abs(ss.resample_poly(x, 4, 1, axis=0)).max())), 1), kb=round(file.stat().st_size / 1000), take=t['take'])
    return row, note


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('tracks'); a.add_argument('takes'); a.add_argument('out'); a.add_argument('--only', default=''); o = a.parse_args()
    out = pathlib.Path(o.out); out.mkdir(exist_ok=True); only = [s for s in o.only.split(',') if s]; list_, notes_ = out / 'manifest.json', out / 'notes.json'
    rows = {r['id']: r for r in json.loads(list_.read_text())['tracks']} if list_.exists() else {}; notes = json.loads(notes_.read_text()) if notes_.exists() else {}
    tracks = json.loads(pathlib.Path(o.tracks).read_text())
    for t in tracks:
        if 'take' not in t or (only and t['id'] not in only): continue
        rows[t['id']], notes[t['id']] = master(t, pathlib.Path(o.takes), out); print(json.dumps(rows[t['id']]), json.dumps(notes[t['id']]), flush=True)
    order = [t['id'] for t in tracks]; keep = [rows[i] for i in order if i in rows]
    list_.write_text('{\n  "prime": %d,\n  "rate": %d,\n  "tracks": [\n    %s\n  ]\n}\n' % (PRIME, OUT, ',\n    '.join(json.dumps(r, ensure_ascii=False) for r in keep))); notes_.write_text(json.dumps(notes, indent=1))
    print(f"{len(keep)} records, {sum(r['seconds'] for r in keep) / 60:.1f} minutes, {sum((out / r['file']).stat().st_size for r in keep) / 1e6:.1f} MB")
