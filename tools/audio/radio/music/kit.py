"""Fetches the instruments the band plays: the first few seconds of a few notes each from two CC0 libraries by Versilian Studios
(github.com/sgossner/VCSL and github.com/sgossner/VSCO-2-CE), and works out what pitch every one of them really is.

  python kit.py /tmp/kit [instrument ...]        only what is not there yet; says how much it downloaded

Each instrument becomes <name>.npz: int16 stereo at 48 kHz, end to end, and a table of where each recording is, its MIDI note (with cents) and its layer.
"""
import concurrent.futures as cf, json, pathlib, re, subprocess, sys, urllib.parse
import numpy as np, scipy.signal as ss

SR = 48000
RAW = {'v': 'https://raw.githubusercontent.com/sgossner/VCSL/master/', 'o': 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/'}
API = {'v': 'https://api.github.com/repos/sgossner/VCSL/git/trees/master?recursive=1', 'o': 'https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/master?recursive=1'}
I, S, M = 'Idiophones/Struck Idiophones/', 'Membranophones/Struck Membranophones/', 'Chordophones/Zithers/'
# name: (library, folder, which files, seconds of each, pitched?)
KIT = {
    'hat': ('v', I + 'Hi-Hat Cymbal', r'(HitC_v[234]|Close|HitLoose|HitO)_rr1', 1.6, 0), 'snare': ('v', S + 'Snare Drum, Modern 1', r'(HitSN_v[3579]|HitNS_v6|stick_v1|taps_v4)_rr\d', .6, 0),
    'snare2': ('v', S + 'Snare Drum, Modern 2', r'(HitSN_v[2345]|Xstick_v2)_rr\d', .6, 0), 'bassdrum': ('v', S + 'Bass Drum 1', r'hit_v[2357]_rr1', 1.0, 0),
    'cymbal': ('v', I + 'Suspended Cymbal 1', r'(hit_stick_(mp|pp|f)1|hit_bell_(mf|pp)1|hit_(pp|mp)1|cresc_2s)', 5, 0), 'claps': ('v', I + 'Claps', r'.', .4, 0), 'shaker': ('v', I + 'Shaker, Small', r'(Double|Faster)', .3, 0),
    'conga': ('v', S + 'Conga', r'(Conga|Quinto|Tumba)_Hit(N|FM1?)_v[23]_rr1', .7, 0), 'bongo': ('v', S + 'Bongos', r'Hit(1|Muted\d)_v[23]_rr1', .6, 0), 'cajon': ('v', I + 'Cajon', r'(hit1_(f|mp)|hit2_mp|hit3_(mp|p))_rr\d', .6, 0),
    'tambourine': ('v', I + 'Tambourine 1', r'.', .8, 0), 'triangle': ('v', I + 'Triangles', r'^[^/]*(hit|Hit)', 1.5, 0), 'claves': ('v', I + 'Claves', r'^[^/]*$', .3, 0), 'cowbell': ('v', I + 'Cowbells', r'.', .5, 0),
    'cabasa': ('v', I + 'Cabasa', r'.', .4, 0), 'woodblock': ('v', I + 'Woodblock', r'.', .4, 0), 'tom': ('v', S + 'Tom 1/Stick', r'.', 1, 0), 'tom2': ('v', S + 'Tom 2/Stick', r'.', 1, 0),
    'fmpiano': ('v', 'Electrophones/TX81Z/FM Piano', r'(C|E|G#)[1-6]_vl2', 3.2, 1), 'melodica': ('v', 'Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Normal', r'.', 3.5, 1),
    'recorder': ('v', 'Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/SusVib', r'(A|C|D|F#|G)\d_', 4, 1), 'flute': ('o', 'Woodwinds/Flute/susvib', r'_1\.wav', 4.5, 1),
    'kalimba': ('v', 'Idiophones/Plucked Idiophones/Kalimba, Kenya', r'_k(1|8|12|15|7|2|6|13|5|14|4)_', 2.6, 1), 'folkharp': ('v', 'Chordophones/Composite Chordophones/Folk Harp', r'(C|E|G#)[1-5]_v3', 3.6, 1),
    'harp': ('o', 'Strings/Harp', r'.', 3.6, 1), 'piano': ('v', M + 'Grand Piano, Kawai - Legacy/Sustains', r'_v2_', 5, 1), 'piano3': ('v', M + 'Grand Piano, Kawai - Legacy/Sustains', r'(C2|F2|A2|C3|E3|G3|B3|D4|F4|A4|C5|G5|C6)_v3_', 5, 1),
    'harpsichord': ('v', M + 'Harpsichord, Flemish/Sustains/Low', r'(C|E|G#)\d_', 3, 1), 'glock': ('v', I + 'Glockenspiel', r'soft', 2.6, 1), 'vibes': ('v', I + 'Vibraphone/Soft Mallets', r'_v2_', 4, 1),
    'violins': ('o', 'Strings/Violin Section/susVib', r'_v2', 3.4, 1), 'violas': ('o', 'Strings/Viola Section/susvib', r'(C2|E2|G2|B2|D3|F3|A3|C4|E4)_v1', 3.4, 1), 'cellos': ('o', 'Strings/Cello Section/susvib', r'(C1|E1|G1|B1|D2|F2|A2|C3|E3|G3|B3)_v1', 3.4, 1),
    'basses': ('o', 'Strings/Solo Contrabass/SusVib', r'(E1|G0|A#0|C1|D1|F#1|A1|C#2)_v1', 3.2, 1), 'violinspic': ('o', 'Strings/Violin Section/Spic', r'_v2_rr1', .8, 1), 'violaspic': ('o', 'Strings/Viola Section/spic', r'_v2_rr1', .8, 1), 'cellospic': ('o', 'Strings/Cello Section/spic', r'_v2_RR1', 1, 1),
    'violinpizz': ('o', 'Strings/Violin Section/Pizz', r'_v2_rr1', 1.2, 1), 'violapizz': ('o', 'Strings/Viola Section/pizz', r'_v2_rr1', 1.2, 1), 'cellopizz': ('o', 'Strings/Cello Section/pizzT', r'_v2_RR1', 1.6, 1), 'basspizz': ('o', 'Strings/Solo Contrabass/Pizz', r'_v1_rr1', 2.2, 1),
    'violin': ('o', 'Strings/Solo Violin/Arco Vib', r'(G3|A3|C4|E4|G4|A4|C5|E5|G5|A5|C6|E6)_p', 3.6, 1), 'oboe': ('o', 'Woodwinds/Oboe/Vib', r'_v1_', 3.4, 1), 'clarinet': ('o', 'Woodwinds/Clarinet/susLong', r'_v2_', 3.4, 1),
    'bassoon': ('o', 'Woodwinds/Bassoon/vib', r'_v1_1', 3, 1), 'bassoonstac': ('o', 'Woodwinds/Bassoon/stac', r'_v2_rr1', .7, 1), 'horn': ('o', 'Brass/F Horn/sus', r'(A#1|A2|C3|D2|D4|F2|F4|G1)_v1', 3.4, 1),
    'trombone': ('o', 'Brass/Tenor Trombone/sus', r'(A#1|C#3|D#1|D2|D#3|F1|F2|F3)_v2', 3, 1), 'muted': ('o', 'Brass/Trumpet/harmonM-sus', r'_v1_', 3.4, 1), 'trumpetstac': ('o', 'Brass/Trumpet/stac', r'_v3_rr1', .7, 1),
    'tenor': ('v', 'Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato', r'(A#2|C3|D3|E3|F#3|A#3|C4|D4|E4|G4|A#4|E2|C2)_', 3.6, 1), 'bones': ('o', 'Brass/Tenor Trombone/stac', r'_v3_rr1', .7, 1), 'timpani': ('v', S + 'Timpani 1/Hit', r'.', 3, 1),
}
NAMES = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
got = 0


def fetch(url, first=None):
    """The first `first` bytes. GitHub's file server honours ranges."""
    global got
    d = subprocess.run(['curl', '-sfL', '--retry', '4', '-m', '120', *(['-r', f'0-{first - 1}'] if first else []), url], capture_output=True, check=True).stdout; got += len(d); return d


def wav(d):
    """A WAV file, or the front half of one, as floats and its rate."""
    i, fmt = 12, None
    while i + 8 <= len(d):
        k, n = d[i:i + 4], int.from_bytes(d[i + 4:i + 8], 'little')
        if k == b'fmt ': ch, sr, bits = int.from_bytes(d[i + 10:i + 12], 'little'), int.from_bytes(d[i + 12:i + 16], 'little'), int.from_bytes(d[i + 22:i + 24], 'little'); fmt = 1
        if k == b'data' and fmt:
            b, w = d[i + 8:i + 8 + n], bits // 8; b = b[:len(b) // (w * ch) * w * ch]
            if w == 3: a = np.frombuffer(b, np.uint8).reshape(-1, 3); x = (a[:, 0].astype(np.int32) << 8 | a[:, 1].astype(np.int32) << 16 | a[:, 2].astype(np.int32) << 24) / 2 ** 31
            elif w == 4: x = np.frombuffer(b, '<f4').astype(np.float64)
            else: x = np.frombuffer(b, '<i2') / 32768
            return x.reshape(-1, ch).astype(np.float64), sr
        i += 8 + n + (n & 1)
    raise ValueError('no sound in it')


def pitch(x, name):
    """MIDI note, with cents: the letter is on the label, the octave is not to be trusted, and players are never quite in tune."""
    m = x.mean(1); e = np.convolve(m ** 2, np.ones(480) / 480, 'same'); a = int(np.argmax(e > e.max() * .1)) + int(.08 * SR); y = m[a:a + int(.5 * SR)]
    if len(y) < 4000: y = m[a - int(.06 * SR):]
    y = y * np.hanning(len(y)); n = 1 << 17; s = np.abs(np.fft.rfft(y, n)); f = np.arange(len(s)) * SR / n
    want = NAMES[re.findall(r'(?<![A-Za-z])([A-G]#?)-?\d', name)[-1]]; best = (-1, 0)
    for k in range(want + 12, 109, 12):
        # The right octave has its own bottom note, and its overtones; an octave too low has gaps, an octave too high leaves loud things unexplained.
        f0 = 440 * 2 ** ((k - 69) / 12); h = np.arange(1, 9) * f0; h = h[h < 12000]; near = lambda c: s[(f > c * .975) & (f < c * 1.025)].max(initial=0)
        own = np.array([near(c) for c in h]); score = np.sqrt(own[:6]).sum() - .9 * np.sqrt([near(c) for c in (h[:6] - f0 / 2)]).sum() + 1.2 * np.sqrt(own[0])
        if score > best[0]: best = (score, k)
    k = best[1]; f0 = 440 * 2 ** ((k - 69) / 12); w = (f > f0 * .965) & (f < f0 * 1.035); top = f[w][np.argmax(s[w])]
    return k + 12 * np.log2(top / f0)


def instrument(name, out):
    lib, folder, which, seconds, pitched = KIT[name]; tree = json.loads(TREES[lib].read_text())['tree']
    files = [t['path'] for t in tree if t['path'].startswith(folder + '/') and t['path'].lower().endswith('.wav') and re.search(which, t['path'][len(folder) + 1:])]
    h = fetch(RAW[lib] + urllib.parse.quote(files[0]), 4096); i = h.index(b'fmt ') + 8; second = int.from_bytes(h[i + 8:i + 12], 'little')  # bytes a second, so nothing is fetched that will not be used
    def one(p):
        x, sr = wav(fetch(RAW[lib] + urllib.parse.quote(p), int((seconds + .15) * second) + 4096))
        x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
        if sr != SR: g = np.gcd(SR, sr); x = ss.resample_poly(x, SR // g, sr // g, axis=0)
        x = x - x.mean(0); e = np.abs(x).max(1); start = max(0, int(np.argmax(e > e.max() * .02)) - 96); x = x[start:start + int(seconds * SR)]; note = pitch(x, pathlib.Path(p).stem) if pitched else 0
        peak = np.abs(x).max(); return p, (x / peak * 32000).astype(np.int16), float(note), float(peak)
    with cf.ThreadPoolExecutor(6) as ex: rows = [r for r in ex.map(one, files)]
    ends = np.cumsum([len(r[1]) for r in rows]); np.savez_compressed(out / f'{name}.npz', x=np.concatenate([r[1] for r in rows]), ends=ends, notes=[r[2] for r in rows], peaks=[r[3] for r in rows], names=[pathlib.Path(r[0]).stem for r in rows])
    print(f'{name}: {len(rows)} recordings, {ends[-1] / SR:.0f} s' + (', notes ' + ' '.join(f'{r[2]:.2f}' for r in sorted(rows, key=lambda r: r[2])) if pitched else ''), flush=True)


if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); TREES = {k: out / f'tree-{k}.json' for k in API}
    for k, f in TREES.items():
        if not f.exists(): f.write_bytes(fetch(API[k]))
    for name in sys.argv[2:] or KIT:
        if not (out / f'{name}.npz').exists(): instrument(name, out)
    print(f'{got / 1e6:.1f} MB downloaded')
