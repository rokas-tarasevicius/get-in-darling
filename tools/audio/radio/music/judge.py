"""Nobody on this job can hear, so this is the ear: it scores every take so the best can be picked and the broken ones thrown out.

  python judge.py takes/ tracks.json scores.json [--only id,id]

Per take: loudness, peaks, holes and clipping; tempo and how steady it is (beat_this); Audiobox Aesthetics (Meta, CC-BY) for production quality and
enjoyment; CLAP (LAION, Apache-2.0) for "does it sound like what was asked for"; Whisper (MIT) for the sung words. The models are only used to judge; nothing of theirs ships.
"""
import argparse, json, pathlib, time, warnings
import numpy as np, soundfile as sf, scipy.signal as ss, pyloudnorm as pyln, torch
warnings.filterwarnings('ignore')
torch.set_num_threads(6)

GENRES = {
    'contraflow': '1970s funk library music with brass', 'temporary-lights': 'bossa nova easy listening', 'man-from-the-council': 'spy jazz', 'ring-road': '1970s car chase funk with organ',
    'see-your-house': 'UK garage 2-step with female vocals', 'twenty-one-floors': 'atmospheric jungle drum and bass', 'nans-kettle': 'speed garage house music', 'clothes-horse': 'ragga jungle with breakbeats and dub', 'white-van': 'dark dubstep',
    'last-bus-home': 'slow soul ballad with female vocals', 'leave-the-light-on': 'neo-soul slow jam with male falsetto', 'not-about-denise': 'tenor saxophone jazz ballad', 'wet-pavement': 'film noir jazz with muted trumpet', 'half-past-something': 'soul jazz organ trio blues',
    'quartet-in-g': 'classical string quartet', 'nocturne': 'romantic solo piano nocturne', 'harpsichord-concerto': 'baroque harpsichord concerto', 'second-staircase-waltz': 'orchestral Viennese waltz', 'before-breakfast': 'pastoral orchestral music with oboe',
    'low-water': 'acoustic chamber folk with guitar and clarinet', 'clay-pipe': 'whimsical toy piano and pizzicato music', 'queenhithe': 'traditional folk air with fiddle and concertina', 'tundes-tune': 'kalimba and kora downtempo electronica', 'what-the-river-gave-back': 'slow piano and strings cinematic music',
}
GOOD, BAD = ['a beautiful professional studio recording', 'music with a memorable melody'], ['a distorted glitchy noisy recording', 'random noise and artifacts', 'an out of tune amateur recording']


def basics(x, sr):
    quiet = np.flatnonzero(np.abs(x).max(1) > 10 ** (-46 / 20)); x = x[quiet[0]:quiet[-1] + sr // 4]
    m = pyln.Meter(sr); mono = x.mean(1)
    up = ss.resample_poly(x, 4, 1, axis=0)
    env = np.sqrt(ss.fftconvolve(mono ** 2, np.ones(sr // 20) / (sr // 20), 'same') + 1e-12); db = 20 * np.log10(env)
    # A hole is a third of a second of nothing in the middle of a piece. Shorter gaps are just rhythm.
    body = db[int(sr * 1.5): -int(sr * 6)] if len(db) > sr * 12 else db
    edge = np.flatnonzero(np.diff(np.concatenate([[0], (body < -55).astype(int), [0]])))
    holes = int(np.sum((edge[1::2] - edge[::2]) > sr * .33))
    f, p = ss.welch(mono, sr, nperseg=8192); p = p + 1e-20
    band = lambda lo, hi: 10 * np.log10(p[(f >= lo) & (f < hi)].sum())
    cum = np.cumsum(p) / p.sum()
    l, r = x[:, 0], x[:, 1]
    hf = 10 * np.log10(p) ; top = f[np.where(hf > hf.max() - 80)[0].max()]
    return dict(lufs=round(m.integrated_loudness(x), 1), peak=round(20 * np.log10(np.abs(up).max() + 1e-9), 1), crest=round(20 * np.log10(np.abs(x).max() / (np.sqrt((x ** 2).mean()) + 1e-9)), 1), holes=holes,
                clipped=int((np.abs(x) > 0.999).sum()), sub=round(band(20, 60) - band(60, 250), 1), low=round(band(60, 250) - band(250, 4000), 1), high=round(band(4000, 14000) - band(250, 4000), 1), centroid=int((f * p).sum() / p.sum()), top=int(top),
                width=round(float(1 - np.corrcoef(l, r)[0, 1]), 2), tail=round(float(db[-int(sr * .3):].mean()), 0), head=round(float(db[: int(sr * .3)].mean()), 0), seconds=round(len(x) / sr, 1))


class Ears:
    def __init__(self):
        from audiobox_aesthetics.infer import initialize_predictor
        from transformers import ClapModel, ClapProcessor
        from beat_this.inference import Audio2Beats
        self.aes = initialize_predictor()
        self.clap, self.proc = ClapModel.from_pretrained('laion/clap-htsat-unfused').eval(), ClapProcessor.from_pretrained('laion/clap-htsat-unfused')
        self.beats = Audio2Beats(checkpoint_path='final0', device='cpu', dbn=False)
        self.whisper = None

    def aesthetics(self, x, sr):
        t = torch.from_numpy(x.T.astype(np.float32)); n = sr * 10
        r = self.aes.forward([{'path': t[:, i:i + n], 'sample_rate': sr} for i in range(0, max(1, t.shape[1] - n // 2), n)])
        return {k: round(float(np.mean([w[k] for w in r])), 2) for k in ('PQ', 'CE', 'CU', 'PC')} | {'PQmin': round(min(w['PQ'] for w in r), 2)}

    def genre(self, x, sr, tid):
        y = ss.resample_poly(x.mean(1), 48000, sr) if sr != 48000 else x.mean(1)
        names = list(GENRES); texts = [GENRES[n] for n in names] + GOOD + BAD
        segs = [y[i:i + 480000] for i in range(0, max(1, len(y) - 240000), 480000)]
        with torch.no_grad():
            inp = self.proc(text=texts, audio=segs, sampling_rate=48000, return_tensors='pt', padding=True)
            o = self.clap(**inp); n = torch.nn.functional.normalize; s = (n(o.audio_embeds, dim=-1) @ n(o.text_embeds, dim=-1).T).mean(0).numpy()
        rank = int(np.sum(s[:len(names)] > s[names.index(tid)])) + 1 if tid in names else 0
        best = names[int(np.argmax(s[:len(names)]))]
        return dict(clap=round(float(s[names.index(tid)]), 3) if tid in names else None, clap_rank=rank, sounds_like=best, good=round(float(s[len(names):len(names) + 2].mean() - s[-3:].mean()), 3))

    def tempo(self, x, sr):
        b, d = self.beats(x.mean(1).astype(np.float32), sr)
        if len(b) < 8: return dict(bpm=None, wobble=None, beats=len(b))
        iv = np.diff(b); med = np.median(iv); ok = iv[np.abs(iv - med) < med * .3]
        i = np.arange(len(b)); k = np.polyfit(i, b, 1); res = b - np.polyval(k, i)
        return dict(bpm=round(60 / np.median(ok), 2), wobble=round(float(ok.std() * 1000), 1), drift=round(float(np.abs(res).max() * 1000)), beats=len(b), bars=len(d), beats_per_bar=round(len(b) / max(1, len(d)), 2))

    def words(self, x, sr):
        if self.whisper is None:
            from faster_whisper import WhisperModel
            self.whisper = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=6)
        segs, _ = self.whisper.transcribe(ss.resample_poly(x.mean(1), 1, sr // 16000).astype(np.float32), beam_size=5, vad_filter=False, condition_on_previous_text=False)
        segs = list(segs)
        return ' / '.join(s.text.strip() for s in segs if s.no_speech_prob < .6), round(float(np.mean([s.no_speech_prob for s in segs])) if segs else 1, 2)


def score(r):
    """One number for sorting: quality and enjoyment first, then fit, minus faults."""
    return round(r['PQ'] + r['CE'] + .5 * r['CU'] + 6 * (r['clap'] or 0) + 2 * r['good'] - .25 * min(8, r['clap_rank'] - 1) - 1.5 * r['holes'] - (1 if r['clipped'] > 200 else 0) - .02 * min(60, r['wobble'] or 0), 2)


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('takes'); a.add_argument('tracks'); a.add_argument('out'); a.add_argument('--only', default=''); a.add_argument('--words', action='store_true'); a.add_argument('--watch', action='store_true', help='keep going, scoring takes as they arrive'); o = a.parse_args()
    only = [s for s in o.only.split(',') if s]; out = pathlib.Path(o.out); done = json.loads(out.read_text()) if out.exists() else {}; ears = None
    while True:
        tracks = {t['id']: t for t in json.loads(pathlib.Path(o.tracks).read_text())}
        for w in sorted(pathlib.Path(o.takes).glob('*.wav')):
            tid = w.name.split('.')[0]
            if w.stem in done or tid not in tracks or (only and tid not in only) or time.time() - w.stat().st_mtime < 3: continue
            ears = ears or Ears(); x, sr = sf.read(w, always_2d=True)
            r = basics(x, sr) | ears.tempo(x, sr) | ears.aesthetics(x, sr) | ears.genre(x, sr, tid)
            if 'lyrics' in tracks[tid] or o.words: r['words'], r['no_speech'] = ears.words(x, sr)
            r['score'] = score(r); done[w.stem] = r; out.write_text(json.dumps(done, indent=1))
            print(w.stem, r['score'], json.dumps(r), flush=True)
        if not o.watch: break
        time.sleep(20)
