"""The city as the bake left it, by whole buildings: what stands where, how high, from which source. World metres: x east, z south, y above datum."""
import functools
import glob
import json
import math
import os
import pickle
import sys

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Point, Polygon

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../..')); STREETS = os.environ.get('STREETS', 'data/work/streets'); CARDS = os.path.join(STREETS, 'cards')
os.environ.setdefault('BL_WORK', os.path.abspath(os.path.join(STREETS, '../map-work'))); sys.path[:0] = [p for p in (HERE, os.path.join(ROOT, 'tools/map'), os.path.join(ROOT, 'tools/streets/hand')) if p not in sys.path]
CELL = 2; X0, Z0, X1, Z1 = -5200, -3700, 4500, 3300  # of the height raster


def load(p, other=None):
    try: return json.load(open(p))
    except (OSError, ValueError): return other


def save(p, v): t = f'{p}.{os.getpid()}'; json.dump(v, open(t, 'w'), ensure_ascii=False, separators=(',', ':'), default=lambda o: o.item()); os.replace(t, p)  # numbers of numpy too


def num(v, other=None):
    try: return float(str(v).split(';')[0].split()[0].replace(',', '.').rstrip('m'))
    except (ValueError, IndexError, TypeError): return other


@functools.cache
def records():
    r = pickle.load(open(os.path.join(os.environ['BL_WORK'], 'buildings_zone1.pkl'), 'rb')); return r


@functools.cache
def laser_surveys():
    out = []
    for f in load(os.path.join(CARDS, 'sources/laser.json'), []): out.append((f['flown'], shapely.make_valid(shapely.transform(shapely.geometry.shape(f['shape']), lambda p: np.c_[p[:, 0] - 530000, 180000 - p[:, 1]]))))
    return sorted(out, key=lambda q: q[0], reverse=True)


def flown(x, z): return next((d for d, s in laser_surveys() if s.covers(Point(x, z))), '2018-01-24')


def wholes():
    """Pieces that belong to one mapped building and touch each other, biggest first. A name for it: 'b' and the number of its biggest piece."""
    p = os.path.join(CARDS, 'wholes.pkl'); src = os.path.join(os.environ['BL_WORK'], 'buildings_zone1.pkl')
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(src): return pickle.load(open(p, 'rb'))
    R = records(); by = {}
    for k, r in enumerate(R): by.setdefault(str(r['tags'].get('_whole', r['id'])), []).append(k)
    out = {}
    for w, ks in by.items():
        if len(ks) == 1: groups = [ks]
        else:
            t = STRtree([R[k]['poly'] for k in ks]); mum = list(range(len(ks)))
            def top(i):
                while mum[i] != i: mum[i] = mum[mum[i]]; i = mum[i]
                return i
            for i, j in zip(*t.query([R[k]['poly'].buffer(.4) for k in ks], predicate='intersects')): mum[top(i)] = top(j)
            g = {}
            for i, k in enumerate(ks): g.setdefault(top(i), []).append(k)
            groups = list(g.values())
        for g in groups: g.sort(key=lambda k: -R[k]['poly'].area); out['b%d' % R[g[0]]['bid']] = dict(whole=w, pieces=g)
    pickle.dump(out, open(p + '.new', 'wb')); os.replace(p + '.new', p); return out


@functools.cache
def raster():
    """Roof heights above datum, and the ground, every two metres."""
    p = os.path.join(CARDS, 'raster.npz'); src = os.path.join(os.environ['BL_WORK'], 'buildings_zone1.pkl')
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(src): d = np.load(p); return d['top'], d['ground']
    from rasterio.features import rasterize
    from rasterio.transform import Affine
    from bake.heights import Levels
    R = records(); w, h = (X1 - X0) // CELL, (Z1 - Z0) // CELL; o = sorted(range(len(R)), key=lambda k: R[k]['ridge']); top = rasterize([(R[k]['poly'], (R[k]['ridge'] + R[k]['eaves']) / 2) for k in o], out_shape=(h, w), transform=Affine(CELL, 0, X0, 0, CELL, Z0), fill=-99., dtype=np.float32)
    terr = Levels('zone1').street; gx, gz = np.meshgrid(X0 + (np.arange(w) + .5) * CELL, Z0 + (np.arange(h) + .5) * CELL); g = np.concatenate([terr(gx[i:i + 200], gz[i:i + 200]) for i in range(0, h, 200)]).astype(np.float32); top = np.maximum(top, g); np.savez(p + '.new.npz', top=top, ground=g); os.replace(p + '.new.npz', p); return top, g


def at(a, x, z): return a[np.clip(((np.asarray(z) - Z0) / CELL).astype(int), 0, a.shape[0] - 1), np.clip(((np.asarray(x) - X0) / CELL).astype(int), 0, a.shape[1] - 1)]


def skyline(ex, ez, ey, x, z, near=6., far=8., steps=90, top=None):
    """From an eye towards points: the steepest slope of anything that stands between, leaving out the last `far` metres. Arrays go together."""
    top = raster()[0] if top is None else top; ex, ez, ey, x, z = np.broadcast_arrays(*(np.asarray(v, float) for v in (ex, ez, ey, x, z))); d = np.hypot(x - ex, z - ez); u = np.linspace(0, 1, steps); r = near + (np.maximum(d - far, near + .1) - near)[..., None] * u
    X, Z = ex[..., None] + (x - ex)[..., None] / d[..., None] * r, ez[..., None] + (z - ez)[..., None] / d[..., None] * r; return ((at(top, X, Z) - ey[..., None]) / r).max(-1), d


def laser(poly, pad=3, product='dsm_last'):
    """The laser's heights in the box round an outline: x and z of the first cell, and the picture."""
    from bake.heights import mosaic
    a, b, c, d = poly.bounds; x0, z0, x1, z1 = int(math.floor(a)) - pad, int(math.floor(b)) - pad, int(math.ceil(c)) + pad, int(math.ceil(d)) + pad; return x0, z0, mosaic(product, x0, z0, x1, z1)


@functools.cache
def eyes():
    """Where a player drives, and how often: [[x, z, weight]], from the queue of walls laid on the nearest street."""
    p = os.path.join(CARDS, 'eyes.json'); q = os.path.join(STREETS, 'queue/walls.json')
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(q): return np.array(load(p))
    from shapely.geometry import LineString
    R = pickle.load(open(os.path.join(os.environ['BL_WORK'], 'roads_zone1.pkl'), 'rb')); c = [LineString(l) for l, e in zip(R['centre'], R['edges']) if e.cab and not e.tunnel]; t = STRtree(c); w = load(q); pts = shapely.points([[x[2], x[3]] for x in w]); i, k = t.query_nearest(pts, max_distance=30, all_matches=False); cell = {}
    for a, b in zip(i, k): s = c[b].project(pts[a]); m = c[b].interpolate(s); key = (round(m.x / 24), round(m.y / 24)); o = cell.setdefault(key, [0, 0, 0.]); v = w[a][5]; o[0] += m.x * v; o[1] += m.y * v; o[2] += v
    out = [[round(a / v, 1), round(b / v, 1), round(v, 3)] for a, b, v in cell.values() if v > 0]; save(p, out); return np.array(out)


def tops_from_fronts():
    """Wall tops read from photographs, by the building's number: [(top above the pavement, edges)]."""
    out = {}
    for d in (os.path.join(STREETS, 'read/hand'), os.path.join(ROOT, 'public/map/fronts')):
        for f in glob.glob(d + '/*.json'):
            for q in (load(f) or {}).get('fronts', []) if not f.endswith('index.json') else []:
                if q.get('sure', 0) >= .4 and q.get('houses'): out.setdefault(q['building'], {}).update({e: max(h['top'] for h in q['houses']) for e in q['edges']})
    return out


def modelled():
    """What a model made by hand stands for: outlines in world metres."""
    out = []
    for d in {os.path.join(ROOT, 'public/models/landmarks'), *glob.glob(os.path.join(ROOT, '../*/public/models/landmarks'))}:
        for f in glob.glob(d + '/*.json'):
            for r in (load(f) or {}).get('replaces', []) or []:
                try: out.append((os.path.basename(f)[:-5], shapely.make_valid(Polygon([(e - 530000, 180000 - n) for e, n in r]))))
                except (TypeError, ValueError): pass
    return out
