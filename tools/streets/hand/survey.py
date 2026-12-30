"""A surveyor's bench for one street: photographs laid flat on the true walls, a metre grid over them, and the game next to the street. Read docs/SURVEY.md.

  open   "Greek Street" [--from=x,z --to=x,z] [--since 2025-06] [--along=m] [--across=m] [--back=side:s:s:m] [--eye m] [--sparse]   find and fetch the panoramas, fit them to both walls, draw both sides
  sheet  "Greek Street" [key[:x0:x1[:rank[:push]]] ... | north | all] [--px 64] [--top m]   fronts with a metre grid, to read numbers off
  rows   "Greek Street" key [--n 8]                      one front from its best pictures, to pick a rank without a lorry in it
  view   "Greek Street" s:heading:pitch:fov ...          ordinary pictures from s metres along the street
  colour "Greek Street" key x0:x1:y0:y1 [--white key:x0:x1:y0:y1]   what colour a patch is
  start  "Greek Street"                                  a survey file with everything the machine has read already
  write  streets/greek_street.py                         survey file to fronts, and what is wrong with them in words
  twin   "Greek Street" [name=s:heading:pitch:fov ...] [--night | --time 21:30] [--weather rain]   photograph and game from the same eye
"""
import argparse
import concurrent.futures as cf
import glob
import gzip
import json
import math
import os
import re
import subprocess
import sys
import time

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter1d

import ask
from lens import PANOS, STREETS, agree, edges, flat, frame, hexed, image, linear, photo, raw_pose, shrink, small_file


HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../../..'))
FIELDS = 'id,thumb_original_url,computed_geometry,computed_rotation,captured_at,sequence,camera_type,creator'
SIDES = ('north', 'south', 'east', 'west')
SAY = bool(os.environ.get('SAY'))  # every single wall reading, for when a fit looks wrong


def slug(s): return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
def folder(name): d = os.path.join(STREETS, 'hand', slug(name)); os.makedirs(d, exist_ok=True); return d
def node(*a): subprocess.run(['node', *a], cwd=ROOT, check=True)


def font(n):
    for f in ('/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, n)
    return ImageFont.load_default(n)


class Street:
    """The street as `open` left it: its line, its fronts and its fitted panoramas."""
    def __init__(self, name):
        p = os.path.join(folder(name), 'street.json')
        if not os.path.exists(p): sys.exit(f'No survey of {name} yet. First: survey open "{name}"')
        self.d = json.load(open(p)); self.dir = folder(name); self.fronts = self.d['fronts']; self.shots = self.d['shots'] + self.d.get('squared', [])

    @classmethod
    def fitted(cls, fronts, shots):
        """For measuring a fit before publishing anything to a surveyor's folder."""
        st = cls.__new__(cls)
        st.fronts, st.shots = fronts, shots
        return st

    def front(self, key):
        for f in self.fronts:
            if f['key'] == key or f['key'].endswith(key): return f
        sys.exit(f'No front {key} in this street. The list is in {self.dir}/fronts.txt')

    def side(self, w): l = [f for f in self.fronts if f['side'] == w]; return sorted(l, key=lambda f: f['s'], reverse=bool(l) and l[0]['offset'] > 0)

    def best(self, f, x0, x1, n=1, push=None):
        """Pictures that look most squarely at this stretch of a front, best first: (score, shot, metres to the wall, metres to the side)."""
        a, t, out = frame(f); m = a + t * (x0 + x1) / 2; push = f.get('push', 0) if push is None else push; c = []
        for p in self.shots:
            if p.get('front', f.get('key')) != f.get('key'): continue
            q = np.array([p['x'], p['z']]) - m; d = float(q @ out) + push
            if 2.2 < d < (24 if 'front' in p else 18): c.append((abs(float(q @ t)) + abs(d - 7) * .25 + p.get('late', 0), p, d, float(q @ t)))
        return sorted(c, key=lambda r: r[0])[:n]


# ------------------------------------------------------------------------------------------------------------------------------ open

def everywhere():
    """All panoramas of Zone 1 as small arrays. Unpacking the whole listing takes most of a minute, so it is done once for everybody."""
    p, small = os.path.join(STREETS, 'mly_zone1.json.gz'), os.path.join(STREETS, 'hand', 'panoramas.npz')
    if not os.path.exists(p): sys.exit(f'{p} is missing: set STREETS to your streets folder')
    if not os.path.exists(small) or os.path.getmtime(small) < os.path.getmtime(p):
        from pyproj import Transformer
        R = [r for r in json.load(gzip.open(p, 'rt')) if r.get('is_pano')]; e, n = Transformer.from_crs(4326, 27700, always_xy=True).transform([r['lon'] for r in R], [r['lat'] for r in R]); tmp = f'{small}.{os.getpid()}.npz'
        np.savez(tmp, id=np.array([int(r['id']) for r in R]), x=np.array(e) - 530000, z=180000 - np.array(n), at=np.array([r['captured_at'] for r in R]), run=np.array([str(r.get('sequence_id') or '') for r in R])); os.replace(tmp, small)
    return np.load(small)


def listing(axis, since, reach=17, exclude=(), count=3, grouped=False):
    """The panoramas along the street, from as few camera runs as it takes to see every part of it three times: newest first, then the longest."""
    L = everywhere(); A = np.array(axis); lo, hi = A.min(0) - 40, A.max(0) + 40; t0 = time.mktime(time.strptime(since + '-01', '%Y-%m-%d')) * 1000; x, z = L['x'], L['z']; near = np.where((L['at'] >= t0) & (x > lo[0]) & (x < hi[0]) & (z > lo[1]) & (z < hi[1]))[0]; runs = {}
    ids, at, run = L['id'][near], L['at'][near], L['run'][near]
    for i, t, r, a, b in zip(ids, at, run, x[near], z[near]):
        if r in exclude: continue
        s, off = along(axis, (a, b))
        if abs(off) < reach and -12 < s < length(axis) + 12: runs.setdefault(str(r), []).append((str(i), s, float(t)))
    selected = {}
    newest = max((q[2] for l in runs.values() for q in l), default=0); parts = {r: {int(q[1] // 10) for q in l} for r, l in runs.items()}; seen, o = {}, []
    for r in sorted(runs, key=lambda r: (int((newest - max(q[2] for q in runs[r])) / 1.6e10), -len(parts[r]))):  # half a year counts as equally new
        new = [k for k in parts[r] if seen.get(k, 0) < count]
        # A camera crossing the street at right angles may stay in just one
        # ten-metre section. Keep the first such run if that section is empty.
        crossing = len(parts[r]) == 1 and new and new[0] not in seen
        if crossing or len(new) >= max(2, .3 * len(parts[r])):
            selected[r] = [i for i, _, _ in runs[r]]
            o.extend(runs[r])
            for k in parts[r]: seen[k] = seen.get(k, 0) + 1
    if grouped: return selected
    return [(i, s) for i, s, _ in o]


def length(axis): return sum(math.dist(a, b) for a, b in zip(axis, axis[1:]))


def along(axis, p):
    """Metres along the line, and to the right of it."""
    closed = math.dist(axis[0], axis[-1]) < .01
    s, best, d = 0., (0., 0.), 1e9
    for k, (a, b) in enumerate(zip(axis, axis[1:])):
        L = math.dist(a, b)
        if L < .01: continue
        t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); u = (p[0] - a[0]) * t[0] + (p[1] - a[1]) * t[1]; u = max(-1e9 if not closed and k == 0 else 0, min(1e9 if not closed and k == len(axis) - 2 else L, u)); e = math.hypot(p[0] - a[0] - t[0] * u, p[1] - a[1] - t[1] * u)
        if e < d: d, best = e, (s + u, (p[1] - a[1]) * t[0] - (p[0] - a[0]) * t[1])
        s += L
    return best


def tangent(axis, s, w=6.):
    """Direction of the street round s, smoothed: road lines have kinks that nobody walks."""
    circumference = length(axis) if math.dist(axis[0], axis[-1]) < .01 else 0
    if circumference: w = min(w, circumference / 4)
    def at(q):
        if circumference: q %= circumference
        for k, (a, b) in enumerate(zip(axis, axis[1:])):
            L = math.dist(a, b)
            if q <= L or k == len(axis) - 2: return np.array(a) + (np.array(b) - np.array(a)) * q / max(L, .01)
            q -= L
    v = at(s + w) - at(s - w); return v / np.hypot(*v)


def fetch(i, key):
    """Facts and picture of one panorama. Signed addresses are never kept or printed."""
    j, p = os.path.join(PANOS, f'{i}.json'), os.path.join(PANOS, f'{i}.jpg')
    if os.path.exists(j) and os.path.exists(p): return json.load(open(j))
    got = ask.picture(i, FIELDS, key, lambda m: m.get('computed_rotation'))
    if not got: return None
    for path, data in ((p, got[1]), (j, json.dumps(got[0]).encode())): open(path + '.tmp', 'wb').write(data); os.replace(path + '.tmp', path)
    return got[0]


def depth(job, px=16):
    """At which depth do neighbouring pictures of one camera run agree about a wall? Only edges count, above the shops, where nobody walks through the picture.
    Long fronts are looked at piece by piece. Returns the depth, how well they agree, how much better than at any other depth, and how many pairs."""
    f, shots, ks, *res = job; px = res[0] if res else px; L = f['length']; a, t, out = frame(f); top = min(11.5, max(6., f['height'] - .8)); low = 4.5 if top > 7.5 else 3.; tot, cnt, dist = np.zeros(len(ks)), np.zeros(len(ks)), []
    sparse = len(res) > 1 and res[1]
    # On wide carriageways the next panorama can be 12–16 m away.
    reach, far_limit = (9., 25.) if sparse else (4.5, 18.)
    for m in ([L / 2] if L < 11 else np.linspace(4.5, L - 4.5, max(2, round((L - 9) / 6) + 1))):
        half = min(L / 2, 4.5) + .8; c = [(float(q @ t), float(q @ out), p) for p in shots for q in [np.array([p['x'], p['z']]) - a - t * m] if abs(q @ t) < half + reach and -2 < q @ out < far_limit]; c = sorted(sorted(c, key=lambda r: abs(r[0]))[:6], key=lambda r: r[0]); dist += [r[1] for r in c]
        # A single view, or two at the same station, give no depth. A pair
        # outside the baseline limit need not be projected at every depth.
        limit = 1.55 if sparse else .8
        pairs = [(i, j) for i in range(len(c)) for j in range(i + 1, len(c))
                 if c[j][0] - c[i][0] > 2.2 and abs(c[i][0] + c[j][0]) / 2 < half]
        if not pairs: continue
        for n, k in enumerate(ks):
            use = [(i, j) for i, j in pairs if min(c[i][1], c[j][1]) + k > 1.8
                   and c[j][0] - c[i][0] < max(6.5, limit * (c[i][1] + k))]
            im = {i: edges(flat(c[i][2], f, px, m - half, m + half, low, top, k, True))
                  for i in {index for pair in use for index in pair}}
            for i, j in use:
                tot[n] += agree(im[i], im[j])
                cnt[n] += 1
    if cnt.max() < 1: return None
    r = np.where(cnt >= cnt.max() * .5, tot / np.maximum(cnt, 1), -1); k = int(np.argmax(r)); far = float(np.median(dist)) + ks[k]; a, b, c = (r[k - 1], r[k], r[k + 1]) if 0 < k < len(ks) - 1 else (0, 1, 0); exact = ks[k] + (.5 * (a - c) / (a - 2 * b + c) * (ks[1] - ks[0]) if a > 0 and c > 0 and a - 2 * b + c < -1e-6 else 0)
    # Distant walls have broader peaks. With sparse views, require a real
    # alternative and reject maxima at the end of the search interval.
    width = max(.7, .02 * far * far)
    if sparse:
        if k == 0 or k == len(ks)-1: return None
        width = min(width, .35 * np.ptp(ks))
    other = r[np.abs(ks - ks[k]) > width]
    if sparse and not (other > -1).any(): return None
    return float(exact), float(r[k]), float(r[k] - np.max(other, initial=-1)), int(cnt.max())


def curves(seen, runs, long):
    """The offset of every camera run from our map, and how much wider the street really is than on it, both as smooth curves along the street. A run that drifts
    to the right makes the right wall come nearer and the left one go away; a street that is too narrow on the map puts both further off. Where only one wall was seen the drift is blamed and
    not the width, because our map is seldom that wrong. Wild readings are voted down."""
    N = max(4, int(long / 14) + 1); xs = np.linspace(0, long, N); B = lambda s: np.array([max(0., 1 - abs(s - x) / (xs[1] - xs[0])) for x in xs]) if 0 <= s <= long else np.eye(N)[0 if s < 0 else -1]; M = len(runs) * N + N; rows, y, w = [], [], []
    for r, s, right, k, c in seen: v = np.zeros(M); q = runs.index(r) * N; v[q:q + N] = B(s) * (-1 if right else 1); v[-N:] = B(s); rows.append(v); y.append(k); w.append(c)
    stiff = []
    for q, a in [(r * N, 1.2) for r in range(len(runs))] + [(M - N, 1.2)]:
        for i in range(1, N - 1): v = np.zeros(M); v[q + i - 1:q + i + 2] = (a, -2 * a, a); stiff.append(v)
        for i in range(N - 1): v = np.zeros(M); v[q + i:q + i + 2] = (-.25 * a, .25 * a); stiff.append(v)
    stiff += [np.eye(M)[M - N + i] * .35 for i in range(N)]; R, S, y, w = np.array(rows), np.array(stiff), np.array(y), np.array(w); x = np.zeros(M); g = np.ones(len(y))
    for wild in np.geomspace(5, .5, 40): W = np.sqrt(w * g)[:, None]; x = np.linalg.lstsq(np.vstack([R * W, S]), np.concatenate([y * W[:, 0], np.zeros(len(S))]), rcond=None)[0]; g = 1 / (1 + ((R @ x - y) / wild) ** 2) ** 2  # listens to everybody at first
    return xs, {r: x[i * N:(i + 1) * N] for i, r in enumerate(runs)}, x[-N:], float(np.median(np.abs(R @ x - y)[g > .4])) if (g > .4).any() else 9., int((g > .4).sum())


def register(axis, shots, fronts, pool, checks=None, sparse=False):
    """Fits the runs to the walls and moves every shot to where it really stood. Says how well that went."""
    long = length(axis); runs = sorted({p['run'] for p in shots}); by = {r: [p for p in shots if p['run'] == r] for r in runs}; ks = np.arange(-8, 8.1, .5); jobs = [(f, by[r], ks, 10, sparse) for r in runs for f in fronts if f['length'] > 3.4]; [f.update(push=0.) for f in fronts]; seen, good = [], {r: 0 for r in runs}
    for (f, l, *_), v in zip(jobs, pool.map(depth, jobs, chunksize=2)):
        if v and v[1] > .09 and v[2] > .035: seen.append((l[0]['run'], f['s'], f['offset'] > 0, v[0], min(1, v[2] / .12) * min(1, v[3] / 3))); good[l[0]['run']] += v[2] > .06
        if SAY and v: print(f"    {l[0]['run'][:3]} {'right' if f['offset'] > 0 else 'left'} s {f['s']:.0f} {f['key']}: wall {v[0]:+.1f}, agree {v[1]:.2f}, better by {v[2]:.2f}, {v[3]} pairs")
    runs = [r for r in runs if good[r] >= (max(3, len(fronts) // 12) if len(fronts) > 5 else 1 + (len(fronts) > 2))]; seen = [q for q in seen if q[0] in runs]
    if not runs: print('  No camera run could be tied to the walls: the pictures stay where Mapillary put them. Check the first strip with care.'); return shots, None
    xs, D, wide, err, kept = curves(seen, runs, long); o = []
    if checks is not None:
        for r in runs:
            errors = [[], []]
            for run, s, right, k, weight in seen:
                if run != r: continue
                predicted = np.interp(s, xs, wide + (-1 if right else 1) * D[r])
                errors[int(right)].append(round(abs(float(predicted) - k), 3))
            checks[r] = dict(walls=errors)
    for p in shots:
        if p['run'] not in runs: continue
        s, _ = along(axis, (p['x'], p['z'])); t = tangent(axis, s); n = np.array([-t[1], t[0]]); at = lambda q: float(np.interp(q, xs, D[p['run']])); th = math.atan((at(s + 4) - at(s - 4)) / 8); c, k = math.cos(th), math.sin(th); T = np.array([[c, 0, -k], [0, 1, 0], [k, 0, c]]).T  # world as it is to world as recorded
        x = np.array([p['x'], p['z']]) + n * at(s); o.append({**p, 'x': float(x[0]), 'z': float(x[1]), 'R': (np.array(p['R']) @ T).tolist()})
    for f in fronts: f['push'] = round(float(np.interp(f['s'], xs, wide)), 2)
    fine = np.arange(-2.4, 2.41, .3); near, own = [], {}
    for f in fronts:  # every wall by itself, in the two runs that looked at it best
        a, t, out = frame(f); m = a + t * f['length'] / 2; good = sorted(runs, key=lambda r: min((abs(float((np.array([p['x'], p['z']]) - m) @ t)) for p in o if p['run'] == r and 1.5 < float((np.array([p['x'], p['z']]) - m) @ out) < (25 if sparse else 16)), default=99)); near += [(f, [p for p in o if p['run'] == r], fine + f['push'], 14, sparse) for r in good[:2] if f['length'] > 3.4]
    for (f, *_), v in zip(near, pool.map(depth, near, chunksize=2)):
        if v and v[1] > .15 and v[2] > .05: own.setdefault(f['key'], []).append((v[1], v[0]))
    for f in fronts:
        if f['key'] in own: f['push'] = round(max(own[f['key']])[1], 2); f['sure'] = round(max(own[f['key']])[0], 2)
    for w in SIDES:  # what could not be seen well stands in line with its neighbours, and nobody stands far out of line
        l = sorted((f for f in fronts if f['side'] == w and f.get('sure')), key=lambda f: f['s']); l = [f for i, f in enumerate(l) if len(l) < 4 or abs(f['push'] - np.median([g['push'] for g in l[max(0, i - 2):i + 3]])) < 1.4 or f.pop('sure', 0) < 0]
        if l: [f.update(push=round(float(np.interp(f['s'], [g['s'] for g in l], [g['push'] for g in l])), 2)) for f in fronts if f['side'] == w and not f.get('sure')]
    print(f'  {kept} of {len(seen)} wall readings agree with the curve, half of them within {err:.2f} m; the street is {2 * float(np.mean(wide)):.1f} m wider than on our map'); [print(f'  run {r[:6]}: moved {" ".join(f"{v:+.1f}" for v in D[r][::max(1, len(xs) // 8)])} m to the right, every {xs[1] * max(1, len(xs) // 8):.0f} m') for r in runs]; return o, xs


COURSE = .0755  # metres from one course of London brick to the next, joint and all


def bricks(job):
    """The spacing of the brick courses in a wall, from the strongest regular rhythm up it: the one ruler that hangs on every old house. None where there is no brick to be seen."""
    f, shots, *bands = job; px, per = 200, np.arange(.055, .1, .0005); got = []
    for p in shots:
        for y0 in bands or (4.5, 6.6):
            if y0 + 2.4 > f['height'] + 1: continue
            I = flat(p, f, px, max(0, f['length'] / 2 - 4), min(f['length'], f['length'] / 2 + 4), y0, y0 + 2.4, f['push'], colour=False); w = int(.3 * px); y = np.arange(I.shape[0]) / px; wave = np.exp(-2j * np.pi * y[None] / per[:, None]) * np.hanning(len(y)); V = I[:, :I.shape[1] // w * w].reshape(len(y), -1, w).mean(2); V = V - gaussian_filter1d(V, .09 * px, axis=0); A = np.abs(wave @ (V / (V.std(0) + 1e-6)))
            for c in range(A.shape[1] - 2): a = A[:, c:c + 3].sum(1); k = int(np.argmax(a)); got.append((float(a[k] / max(1e-8, np.median(a))), float(per[k])))
    got = sorted(g for g in got if .058 < g[1] < .096)[::-1][:8]; return float(np.median([g[1] for g in got])) if len(got) > 3 and got[3][0] > 3.6 else None


def scale(st, pool, reach=9.5):
    """Every old wall carries its own ruler. Says so where the bricks of a whole stretch are too big or too small: there the wall is nearer or further off than the fit thinks."""
    jobs = [(f, [p for _, p, d, o in st.best(f, 0, f['length'], 6) if abs(o) < (7. if reach > 9.5 else 4.) and d < reach][:3]) for f in st.fronts if f['length'] > 3.4]
    for (f, _), v in zip(jobs, pool.map(bricks, jobs, chunksize=max(2, len(jobs) // 16))): f['course'] = v and round(v * 1000, 1)
    l = [(f['s'], f['course'] / 1000 / COURSE, f) for f in st.fronts if f.get('course')]; print(f"  Courses of brick on {len(l)} fronts, 75 mm is right: " + ', '.join(f"{w} {np.median([f['course'] for _, _, f in l if f['side'] == w]):.0f}" for w in SIDES if any(f['side'] == w for _, _, f in l)))
    for w in SIDES:
        m = [q for q in l if q[2]['side'] == w]; odd = [(s, float(np.median([r for q, r, _ in m if abs(q - s) < 30]))) for s, _, _ in m if sum(abs(q - s) < 30 for q, _, _ in m) > 2]; odd = sorted(o for o in odd if not .93 < o[1] < 1.07)
        if odd: s0, s1, q = odd[0][0], odd[-1][0], float(np.median([o[1] for o in odd])); d = float(np.median([st.best(f, 0, f['length'])[0][2] for s, _, f in m if s0 <= s <= s1])); print(f"  Look: on the {w} side from s {s0:.0f} to {s1:.0f} the bricks come out {abs(q - 1) * 100:.0f} % too {'big' if q > 1 else 'small'}. Open again with --back={w}:{max(0, s0 - 8):.0f}:{s1 + 8:.0f}:{d * (1 / q - 1):+.1f}")


SLIDE = np.arange(-6, 6.05, .2)


def seams(job):
    """How strongly the wall changes, from one colour to another, `SLIDE` metres beside each end of a front on the map. Where houses meet it changes most."""
    f, shots = job; L, px = f['length'], 12; top = max(6.5, min(12., f['height'] - 1)); o = []
    for p in shots:
        c = np.log(np.clip(np.mean(flat(p, f, px, -8, L + 8, 4.8, top, f['push'], True), 0), 6, 255)); w = int(1.4 * px); s = np.concatenate([[0], np.cumsum(c)]); e = np.zeros(len(c)); e[w:len(c) - w] = np.abs((s[2 * w:len(c)] - 2 * s[w:len(c) - w] + s[:len(c) - 2 * w]) / w); e /= e[w:-w].mean() + 1e-6
        way = -1 if f['offset'] > 0 else 1; x = np.arange(len(c)) / px - 8; o.append(np.interp(way * SLIDE, x, e) + np.interp(L + way * SLIDE, x, e))
    return np.mean(o, 0) if o else None


def slide(axis, shots, fronts, pool, checks=None, sparse=False):
    """Our map and the pictures also disagree along the street, by a little more here and a little less there. One curve for every run, from the seams of all houses on both sides together."""
    long = length(axis); nodes = np.linspace(0, long, max(3, int(long / 16) + 1)); say = []
    for r in sorted({p['run'] for p in shots}):
        mine = [p for p in shots if p['run'] == r]; jobs = []
        for f in fronts:
            if f['length'] < 3.4: continue
            a, t, out = frame(f); m = a + t * f['length'] / 2; c = sorted(((abs(float((np.array([p['x'], p['z']]) - m) @ t)), p) for p in mine if 2 < float((np.array([p['x'], p['z']]) - m) @ out) + f['push'] < (25 if sparse else 15)), key=lambda q: q[0])[:3]; c = [p for d, p in c if d < (10 if sparse else 6)]
            if c: jobs.append((f, c))
        readings = [(f, v) for (f, _), v in zip(jobs, pool.map(seams, jobs, chunksize=2)) if v is not None]
        got = [(f['s'], v) for f, v in readings]
        if len(got) < 6: continue
        S = np.array([sum(v * math.exp(-((s - x) / 24) ** 2) for s, v in got) / (sum(math.exp(-((s - x) / 24) ** 2) for s, _ in got) + .8) for x in nodes]); S -= S.mean(1, keepdims=True); S -= .012 * SLIDE ** 2; cost = 1.1 * np.abs(SLIDE[:, None] - SLIDE[None]); best, back = S[0], []  # the best path through all of it that does not jump
        for v in S[1:]: q = best[None] - cost; back.append(np.argmax(q, 1)); best = q.max(1) + v
        path = [int(np.argmax(best))]; [path.append(int(b[path[-1]])) for b in back[::-1]]; d = SLIDE[path[::-1]]; say.append(f"  run {r[:6]}: houses stand {' '.join(f'{v:+.1f}' for v in d[::max(1, len(d) // 8)])} m further along than on our map")
        if checks is not None:
            # Compare the whole path against alternate offsets, separately on each side.
            for side in (False, True):
                votes = [np.interp(SLIDE + np.interp(f['s'], nodes, d), SLIDE, v)
                         for f, v in readings if (f['offset'] > 0) == side]
                if not votes: continue
                profile = np.mean(votes, axis=0)
                near = np.abs(SLIDE) <= 1.6
                checks[r].setdefault('seams', []).append(dict(
                    count=len(votes), residual=round(float(SLIDE[near][profile[near].argmax()]), 2),
                    contrast=round(float(np.interp(0., SLIDE, profile) / max(1e-6, np.mean(profile))), 3)))
        for p in mine: s, _ = along(axis, (p['x'], p['z'])); t, v = tangent(axis, s), float(np.interp(s, nodes, d)); p['x'] -= float(t[0]) * v; p['z'] -= float(t[1]) * v
    print('\n'.join(say))


def camera_poses(M, eye_height=None):
    """Start from the poses of `register` or the raw panorama track."""
    shots, corrected = [], {}
    for q in M:
        s = q['sequence']
        if s not in corrected:
            p = os.path.join(STREETS, 'poses', s + '.json'); corrected[s] = json.load(open(p))['poses'] if os.path.exists(p) else {}
        c = corrected[s].get(q['id']); x, z, R = raw_pose(q); eye = eye_height
        if c and c['sure'] >= .35: x, z, R, eye = c['x'], c['z'], np.array(c['R']), eye_height or c['h']
        shots.append(dict(id=q['id'], run=s, x=float(x), z=float(z), h=float(eye or 1.85), R=np.array(R).tolist(), day=time.strftime('%Y-%m-%d', time.gmtime(q['captured_at'] / 1000)), by=(q.get('creator') or {}).get('username', '')))
    newest = max((p['day'] for p in shots), default=''); [p.update(late=1.2) for p in shots if p['day'][:7] < newest[:7]]
    return shots


def cmd_open(a):
    d = folder(a.street); os.makedirs(PANOS, exist_ok=True); ends = [x for x in (a.start, a.to) if x]; node('tools/run.mjs', 'tools/streets/hand/street.ts', os.path.abspath(f'{d}/map.json'), a.street, *ends); m = json.load(open(f'{d}/map.json')); axis = m['axis']
    if ends and len(ends) != 2: sys.exit('--from and --to go together')
    if not axis: sys.exit(f'No street called {a.street} between these two places')
    ids = listing(axis, a.since); key = ''; k = os.environ.get('MAPILLARY_KEY_FILE'); key = open(k).read().strip() if k and os.path.exists(k) else ''
    missing = [i for i, _ in ids if not os.path.exists(f'{PANOS}/{i}.jpg')]; print(f'  {len(ids)} panoramas since {a.since}, {len(missing)} to fetch')
    if not ids: sys.exit('Nobody has been here with a panorama camera since then. Try an earlier --since')
    if missing and not key: sys.exit('Set MAPILLARY_KEY_FILE to the file with the key')
    with cf.ThreadPoolExecutor(16 if 'MAPILLARY_GRAPH' in os.environ else 4) as ex: M = [q for q in ex.map(lambda i: fetch(i[0], key), ids) if q]
    shots = camera_poses(M, a.eye)
    if a.along:
        for p in shots: t = tangent(axis, along(axis, (p['x'], p['z']))[0]); p['x'] += float(t[0]) * a.along; p['z'] += float(t[1]) * a.along
    if a.across:  # a whole run that the satellites put on the wrong side of the road: the fit looks no further than 8 m
        for p in shots: t = tangent(axis, along(axis, (p['x'], p['z']))[0], 40.); p['x'] -= float(t[1]) * a.across; p['z'] += float(t[0]) * a.across
    with cf.ProcessPoolExecutor(a.jobs) as pool:
        list(pool.map(shrink, [p['id'] for p in shots], chunksize=4))
        originals = shots
        shots, ok = register(axis, shots, m['fronts'], pool, sparse=a.sparse)
        for b in a.back: w, s0, s1, v = b.split(':'); [f.update(push=round(f['push'] + float(v), 2)) for f in m['fronts'] if f['side'] == w and float(s0) <= f['s'] <= float(s1)]
        if ok is not None: slide(axis, shots, m['fronts'], pool, sparse=a.sparse)
    for p in shots: p['s'] = round(along(axis, (p['x'], p['z']))[0], 1)
    with cf.ProcessPoolExecutor(a.jobs) as pool: scale(Street.fitted(m['fronts'], shots), pool, reach=16 if a.sparse else 9.5)
    # A short crossing run may be the only view of a junction. Keep its original
    # pose outside the fitted coverage, without using it to fit or slide the walls.
    if ok is not None:
        fitted = {p['run'] for p in shots}
        positions = sorted(p['s'] for p in shots)
        for p in originals:
            if p['run'] in fitted: continue
            s = round(along(axis, (p['x'], p['z']))[0], 1)
            if min(abs(s - x) for x in positions) > 12:
                shots.append({**p, 's': s, 'unfitted': True, 'late': p.get('late', 0) + 3})
        print(f"  Kept {len(shots) - len(positions)} unfitted views in gaps over 12 m")
    json.dump({**m, 'shots': shots}, open(f'{d}/street.json', 'w')); st = Street(a.street)
    for p in originals:
        if os.path.exists(small_file(p['id'])): os.remove(small_file(p['id']))
    out = open(f'{d}/fronts.txt', 'w')
    for w in SIDES:
        l = st.side(w)
        if not l: continue
        out.write(f'\n{w} side, left to right as you look at it\n'); part, wide, page = [], 0, 1
        for f in l: r = machine(f); out.write(f"  {f['key']:<16} s {f['s']:>5.0f}  {f['length']:>5.1f} m  {f['height']:>4.1f} m high  bricks {f.get('course') or '-':>5}  wall {f['push']:+.1f} m{'' if f.get('sure') else ' (not seen well)'}  {'machine read ' + str(r['sure']) if r else 'no reading':<18} {', '.join(f['shops'])[:60]}\n")
        for k, f in enumerate(l):
            part.append(f); wide += f['length'] + 3
            if wide > 62 or k == len(l) - 1: strip(st, part, f'{d}/{w}-{page}.jpg'); part, wide, page = [], 0, page + 1
    out.close(); print(open(f'{d}/fronts.txt').read()); print(f'Everything is in {d}')


def machine(f):
    """What the machine read off this front, or None."""
    for p in (f"{STREETS}/read/{f['tile']}/{f['building']}_{f['edges'][0]}/front.json",):
        if os.path.exists(p): return json.load(open(p))
    return None


# ------------------------------------------------------------------------------------------------------------------------- pictures

def join(ims, gap=8):
    s = Image.new('RGB', (sum(i.width + gap for i in ims), max(i.height for i in ims)), (20, 20, 20)); x = 0
    for i in ims: s.paste(i, (x, s.height - i.height)); x += i.width + gap
    return s


def strip(st, l, path, px=30):
    ims = []
    for f in l:
        c = st.best(f, 0, f['length'])
        if not c: continue
        _, p, d, o = c[0]; e, H = 1.5, max(q['height'] for q in l) + 3; im = image(flat(p, f, px, -e, f['length'] + e, -1, H, f['push'])); g = ImageDraw.Draw(im)
        for x in (0, f['length']): g.line([((x + e) * px, 0), ((x + e) * px, im.height)], fill=(255, 0, 0))
        g.line([(0, im.height - px), (im.width, im.height - px)], fill=(0, 255, 255)); g.text((e * px + 4, 4), f"{(f['shops'] or [''])[0][:18]}\n{f['key']}\ns {f['s']:.0f}", fill=(255, 0, 0), font=font(14)); ims.append(im)
    if ims: join(ims, 6).save(path, quality=88); print(' ', path)


def grid(im, x0, y1, px, title):
    g, fo = ImageDraw.Draw(im, 'RGBA'), font(max(12, int(px / 5))); W, H = im.size
    for k in range(math.ceil(x0), math.floor(x0 + W / px) + 1): x = (k - x0) * px; g.line([(x, 0), (x, H)], fill=(255, 0, 0, 130)); g.text((x + 2, H - 18), str(k), fill=(255, 0, 0), font=fo); g.text((x + 2, 2), str(k), fill=(255, 0, 0), font=fo)
    for k in range(math.ceil(y1 - H / px), math.floor(y1) + 1): y = (y1 - k) * px; g.line([(0, y), (W, y)], fill=(0, 220, 255, 130)); g.text((2, y - 15), str(k), fill=(0, 0, 255), font=fo)
    g.text((40, 18), title, fill=(255, 0, 255), font=fo); return im


def cmd_sheet(a):
    st = Street(a.street); os.makedirs(f'{st.dir}/sheets', exist_ok=True); keys = a.what or ['all']; batch, wide = [], 0
    if keys[0] in SIDES + ('all',): items = [(f, -1.5, f['length'] + 1.5, 0, None) for w in SIDES if keys[0] in (w, 'all') for f in st.side(w)]
    else:
        items = []
        for k in keys: q = k.split(':'); f = st.front(q[0]); items.append((f, float(q[1]) if len(q) > 2 else -1.5, float(q[2]) if len(q) > 2 else f['length'] + 1.5, int(q[3]) if len(q) > 3 and q[3] else 0, float(q[4]) if len(q) > 4 else None))
    def out():
        if batch: n = f"{st.dir}/sheets/{batch[0][0]['side']}-{batch[0][0]['s']:03.0f}{'-r' + str(batch[0][1]) if batch[0][1] else ''}.jpg"; join([b[2] for b in batch]).save(n, quality=90); print(n, ' '.join(b[0]['key'] for b in batch)); batch.clear()
    for f, x0, x1, rank, push in items:
        c = st.best(f, x0, x1, 12, push); w = (x1 - x0) * a.px
        if not c: print('  nobody looked at', f['key']); continue
        _, p, d, o = c[min(rank, len(c) - 1)]; top = a.top or f['height'] + 3
        if batch and wide + w > 1900: out(); wide = 0
        batch.append((f, rank, grid(image(flat(p, f, a.px, x0, x1, -.5, top, f['push'] if push is None else push)), x0, top, a.px, f"{f['key']}  d {d:.1f}  {p['day']}  rank {rank}"))); wide += w + 8
    out()


def cmd_rows(a):
    st = Street(a.street); f = st.front(a.key); L = f['length']; ims = [grid(image(flat(p, f, 26, -1, L + 1, -.5, f['height'] + 3, f['push'])), -1, f['height'] + 3, 26, f"rank {r}  d {d:.1f}  {p['day']} {p['run'][:3]}") for r, (_, p, d, o) in enumerate(st.best(f, 0, L, a.n))]
    n = max(1, 1900 // (ims[0].width + 8)); rows = [join(ims[i:i + n]) for i in range(0, len(ims), n)]; s = Image.new('RGB', (max(r.width for r in rows), sum(r.height + 8 for r in rows))); y = 0
    for r in rows: s.paste(r, (0, y)); y += r.height + 8
    p = f"{st.dir}/rows-{f['key'].replace('/', '_')}.jpg"; s.save(p, quality=88); print(p)


def nearest(st, s):
    # A crossing can supply the closest chainage but be a whole street away.
    def distance(p):
        _, offset = along(st.d['axis'], (p['x'], p['z']))
        return math.hypot(p['s'] - s, offset) + p.get('late', 0)
    return min(st.shots, key=distance)


def cmd_view(a):
    st = Street(a.street)
    for v in a.what: s, h, p, f = (float(q) for q in v.split(':')); q = nearest(st, s); n = f"{st.dir}/view-{s:.0f}-{h:.0f}.jpg"; photo(q, h, p, f, 1400, 1000).save(n, quality=90); print(n, q['day'], 'photograph by', q['by'])


def cmd_colour(a):
    """White paint on the same side of the street stands in the same light as the wall next to it, so it says how bright and how blue a picture is. The road does not: tried."""
    st = Street(a.street); WHITE = np.array([.80, .80, .77]); box = lambda s: [float(q) for q in s.split(':')]
    def patch(p, f, b): return np.median(linear(flat(p, f, 30, b[0], b[1], b[2], b[3], f['push']).reshape(-1, 3)), 0)
    f, b = st.front(a.key), box(a.box); w = None
    if a.white: k, r = a.white.split(':', 1); w = (st.front(k), box(r))
    if w and w[0]['side'] != f['side']: print('That white is on the other side of the street, in other light. Take one on the', f['side'], 'side.')
    seen, by = [], []
    for _, p, d, o in st.best(f, b[0], b[1], 8):
        c = patch(p, f, b); seen.append(c); line = f"  {p['day']} {p['run'][:3]}  as it looks {hexed(c)}"
        if w:
            q = linear(flat(p, w[0], 30, w[1][0], w[1][1], w[1][2], w[1][3], w[0]['push']).reshape(-1, 3)); v = np.median(q, 0); l = np.percentile(q.mean(1), (20, 80)); line += f'   the white {hexed(v)}'
            if l[1] > 1.35 * l[0] or v.max() > 1.25 * v.min() or v.mean() < .12: line += '   is not plain white there: something stands in front of it, or the box is off'
            elif v.mean() > .93: line += '   is burnt out'
            else: by.append(c / v * WHITE); line += f'   by the white {hexed(by[-1])}'
        print(line)
    if w and not by: print('No picture shows that white well. Try another patch of it.'); return
    m = np.median(by or seen, 0); print('Take', hexed(m), f'({len(by)} pictures)' if by else '(no white to go by: only trust pictures under an even grey sky)')


# -------------------------------------------------------------------------------------------------------------------- survey files

def cmd_start(a):
    st = Street(a.street); p = os.path.join(HERE, 'streets', slug(a.street).replace('-', '_') + '.py')
    if os.path.exists(p) and not a.force: sys.exit(f'{p} is there already. --force writes it anew')
    from short import spell
    o = [f'"""{a.street}. Measured off panoramas of {min(q["day"] for q in st.shots)[:7]} to {max(q["day"] for q in st.shots)[:7]}. x from the left end of the real front, y from the pavement, both as read off the grid."""', 'from short import *', 'FRONTS = []', '']
    for w in SIDES:
        l = st.side(w)
        if l: o += [f'# {w} side, left to right as you look at it', '']
        for f in l:
            c = st.best(f, 0, f['length']); r = machine(f); o += [f"# {f['key']}  s {f['s']:.0f}  {f['length']} m on the map  {', '.join(f['shops'])}{'' if r else '  (the machine read nothing here)'}", spell(f, r, round(c[0][2], 1) if c else 7.), '']
    open(p, 'w').write('\n'.join(o)); print(p)


def cmd_write(a):
    import importlib.util
    fronts = []
    for p in a.files:
        p = p if os.path.exists(p) else os.path.join(HERE, p); parts = sorted(glob.glob(p + '/*.py')) if os.path.isdir(p) else [p]
        for q in parts:
            sys.path.insert(0, HERE); sys.path.insert(0, os.path.dirname(os.path.abspath(q))); m = importlib.util.module_from_spec(importlib.util.spec_from_file_location('survey_' + os.path.basename(q)[:-3], q)); m.__spec__.loader.exec_module(m)
            from short import true_heights
            fronts += [true_heights(f, getattr(m, 'HEIGHTS_DONE', ())) for f in m.FRONTS]
    tmp = os.path.join(STREETS, 'hand'); os.makedirs(tmp, exist_ok=True); tmp = os.path.abspath(f'{tmp}/write-{os.getpid()}.json'); json.dump(fronts, open(tmp, 'w'), ensure_ascii=False)
    try: node('tools/run.mjs', 'tools/streets/hand/pack.ts', tmp, *([os.path.abspath(f'{STREETS}/read/hand')] if os.path.isdir(f'{STREETS}/read') else []))
    finally: os.remove(tmp)


# ----------------------------------------------------------------------------------------------------------------------------- twin

def cmd_twin(a):
    st = Street(a.street); long = length(st.d['axis']); deg = lambda s: math.degrees(math.atan2(tangent(st.d['axis'], s)[0], -tangent(st.d['axis'], s)[1])) % 360; what = a.what or [f'{n}{s:03.0f}={s:.0f}:{(deg(s) + t) % 360:.0f}:9:66' for s in np.arange(8, max(9, long - 4), 30) for n, t in (('up', 0), ('down', 180))]; o = f'{st.dir}/twin'; os.makedirs(o, exist_ok=True); jobs, shots = [], []
    for v in what: name, r = v.split('=') if '=' in v else (re.sub(r'\W', '-', v), v); s, h, pi, fv = (float(q) for q in r.split(':')); p = nearest(st, s); shots.append((name, p, h, pi, fv)); hour = '22:30' if a.night else a.time; jobs.append(dict(out=os.path.abspath(f'{o}/{name}-game.png'), q=dict(shot='brewer-day', x=round(p['x'], 2), z=round(p['z'], 2), look=h, pitch=pi, fov=fv, eye=p['h'], time=hour, month=int(p['day'][5:7]), day=int(p['day'][8:]), weather=a.weather, life=0, parked=0, dpr=1)))
    j = os.path.abspath(f'{o}/jobs.json'); json.dump(jobs, open(j, 'w')); node('tools/streets/hand/twin.mjs', j)
    for (name, p, h, pi, fv), q in zip(shots, jobs):
        s = join([photo(p, h, pi, fv), Image.open(q['out']).convert('RGB')]); g = ImageDraw.Draw(s); g.text((10, 8), f"photograph {p['day']} by {p['by']}, Mapillary, CC BY-SA 4.0", fill=(255, 60, 0), font=font(20)); g.text((1120, 8), f"game {q['q']['time']} {a.weather}", fill=(255, 60, 0), font=font(20)); s.save(f'{o}/{name}{"-night" if a.night else ""}.jpg', quality=90); os.remove(q['out']); print(f'{o}/{name}{"-night" if a.night else ""}.jpg')


def main():
    P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); S = P.add_subparsers(dest='cmd', required=True)
    p = S.add_parser('open'); p.add_argument('street'); p.add_argument('--from', dest='start'); p.add_argument('--to'); p.add_argument('--since', default='2025-06'); p.add_argument('--along', type=float, default=0); p.add_argument('--across', type=float, default=0); p.add_argument('--eye', type=float); p.add_argument('--back', action='append', default=[]); p.add_argument('--jobs', type=int, default=4); p.add_argument('--sparse', action='store_true')
    p = S.add_parser('sheet'); p.add_argument('street'); p.add_argument('what', nargs='*'); p.add_argument('--px', type=int, default=64); p.add_argument('--top', type=float)
    p = S.add_parser('rows'); p.add_argument('street'); p.add_argument('key'); p.add_argument('--n', type=int, default=8)
    p = S.add_parser('view'); p.add_argument('street'); p.add_argument('what', nargs='+')
    p = S.add_parser('colour'); p.add_argument('street'); p.add_argument('key'); p.add_argument('box'); p.add_argument('--white')
    p = S.add_parser('start'); p.add_argument('street'); p.add_argument('--force', action='store_true')
    p = S.add_parser('write'); p.add_argument('files', nargs='+')
    p = S.add_parser('twin'); p.add_argument('street'); p.add_argument('what', nargs='*'); p.add_argument('--night', action='store_true'); p.add_argument('--time', default='13:00'); p.add_argument('--weather', default='cloudy')
    a = P.parse_args(); globals()['cmd_' + a.cmd](a)


if __name__ == '__main__': main()
