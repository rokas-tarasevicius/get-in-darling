"""The map as the baker needs it: what the ground is made of at every spot, how high it lies, where the kerbs and markings run. All in world metres (x east, z south)."""
import functools
import json
import os
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(os.environ.get('STREETS', '.')); WORK = ROOT / 'floor'; OUT = Path(os.environ.get('FLOOR_OUT', WORK)); MAP = WORK / 'map'; HAND = ROOT / 'hand'; PANOS = HAND / 'panoramas'
TILE, BLOCK, PIXELS, GUTTER = 256, 32, 1008, 8
PPM = PIXELS / BLOCK          # pixels a metre in the finished picture
COARSE = 4; LOW = PPM / COARSE  # everything is decided at a quarter of that, 13 cm a pixel
ROAD = (0, 1, 2, 4)           # GroundMat: asphalt, bus lane, cycle lane, setts


def read(p): return json.loads(Path(p).read_bytes())


def write(p, data):
    p = Path(p); p.parent.mkdir(parents=True, exist_ok=True); t = p.with_name(f'.{p.name}.{os.getpid()}'); t.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n'); t.replace(p)


@functools.lru_cache(maxsize=5)
def tile(name):
    if not (MAP / (name + '.json')).exists(): return None
    j = read(MAP / (name + '.json')); raw = np.fromfile(MAP / (name + '.bin'), 'u1'); n, m = j['corners'], j['faces']; a, b, c = 12 * n, 12 * n + 12 * m, 13 * n + 12 * m
    at = raw[:a].view('f4').reshape(-1, 3); face = raw[a:b].view('u4').reshape(-1, 3); mat = raw[b:c]; height = np.frombuffer(raw[c:].tobytes(), 'f4').reshape(257, 257)
    corner = at[face]; mid = corner.mean(axis=1); i, k = map(int, name.split('_')); x, z = np.clip(mid[:, 0] - i * TILE, 0, 256), np.clip(mid[:, 2] - k * TILE, 0, 256)
    normal = np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0]); flat = np.abs(normal[:, 1]) > .5 * np.linalg.norm(normal, axis=1).clip(1e-9)
    rise = mid[:, 1] - height[np.rint(z).astype(int), np.rint(x).astype(int)]
    return dict(corner=corner[flat], mat=mat[face[:, 0]][flat], rise=rise[flat], height=height, kerbs=[np.array(k).reshape(-1, 3) for k in j['kerbs']], marks=j['marks'])


def names(x0, z0, x1, z1): return [f'{i}_{j}' for i in range(int(x0 // TILE), int(np.ceil(x1 / TILE))) for j in range(int(z0 // TILE), int(np.ceil(z1 / TILE)))]


class Patch:
    """A rectangle of the map on the global grid of pixels: `kind` the material (255 nothing), `road` the carriageway, `stacked` where one road crosses over another, `over` where it runs on a bridge above anything else."""
    def __init__(self, x0, z0, x1, z1, ppm=LOW, deck=False):
        self.ppm = ppm; self.c0, self.r0 = int(np.floor(x0 * ppm)), int(np.floor(z0 * ppm)); self.w, self.h = int(np.ceil(x1 * ppm)) - self.c0, int(np.ceil(z1 * ppm)) - self.r0; self.box = (x0, z0, x1, z1)
        low, high = np.full((self.h, self.w), 255, 'u1'), np.full((self.h, self.w), 255, 'u1'); self.kerbs, self.marks = [], []
        for name in names(x0, z0, x1, z1):
            t = tile(name)
            if not t: continue
            up = np.argsort(t['rise'], kind='stable')
            for pic, on in ((low, t['rise'] < 1.6), (high, up[t['rise'][up] >= 1.6])):  # a deck is drawn after what holds it up
                q = np.rint((t['corner'][on][:, :, ::2] * ppm - (self.c0, self.r0)) * 16 - 8).astype('i4'); m = t['mat'][on]; near = (q.max(axis=1) > 0).all(axis=1) & (q[:, :, 0].min(axis=1) < self.w * 16) & (q[:, :, 1].min(axis=1) < self.h * 16)
                for tri, k in zip(q[near], m[near]): cv2.fillConvexPoly(pic, tri, int(k), cv2.LINE_8, 4)
            self.kerbs += t['kerbs']; self.marks += t['marks']
        is_road = lambda a: np.isin(a, ROAD); self.stacked = is_road(low) & (high < 255); self.over = is_road(high) & ~is_road(low); self.kind = np.where(high < 255, high, low) if deck else np.where((low < 255) & ~self.over, low, high)
        self.road = is_road(self.kind) & ~self.stacked


def print_of(box):
    """A short number for the road inside a box: another one means that the map has changed there."""
    import zlib
    return zlib.crc32(np.packbits(Patch(*box, 2.).road).tobytes())


def ground(x, z):
    """Road height from the map's grid of one metre, smooth, for arrays of any shape inside about one tile's reach."""
    x, z = np.asarray(x, 'f4'), np.asarray(z, 'f4'); out = np.zeros(x.shape, 'f4'); i, j = np.floor(x / TILE).astype(int), np.floor(z / TILE).astype(int)
    for a in np.unique(i):
        for b in np.unique(j):
            on = (i == a) & (j == b)
            if on.any() and (t := tile(f'{a}_{b}')): out[on] = cv2.remap(t['height'], np.float32(x[on] - a * TILE).reshape(-1, 1), np.float32(z[on] - b * TILE).reshape(-1, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).ravel()
    return out


def deck(x, z, reach=14.):
    """How a bridge slopes round a spot, metres up for each metre east and south, if there is a road up there and none below it. Its own plane: the ground falls away into the river."""
    p = Patch(x - .5, z - .5, x + .5, z + .5, 4.)
    if not p.over.any(): return None
    at = [t['corner'][(t['rise'] >= 1.6) & np.isin(t['mat'], ROAD)].reshape(-1, 3) for n in names(x - reach, z - reach, x + reach, z + reach) if (t := tile(n))]; c = np.concatenate(at) if at else np.zeros((0, 3)); c = np.unique(c[np.hypot(c[:, 0] - x, c[:, 2] - z) < reach], axis=0)
    if len(c) < 6: return 0., 0.
    a, *_ = np.linalg.lstsq(np.column_stack((c[:, 0] - x, c[:, 2] - z, np.ones(len(c)))), c[:, 1], rcond=None); return tuple(float(np.clip(v, -.12, .12)) for v in a[:2])


def slug(s):
    import re
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


@functools.lru_cache(maxsize=1)
def order():
    """Registered streets, most seen first: every front's length times its weight, of all fronts in the street on the bench."""
    weight = {q[0]: q[4] * q[5] for q in read(ROOT / 'queue/walls.json')}; out = []
    for p in sorted(HAND.glob('*/street.json')):
        try: st = read(p)
        except (OSError, ValueError): continue  # being written this moment
        seen = sum(weight.get(f"{f['tile']}/{f['key'].replace('/', '_')}", 0.) for f in st['fronts']); n = sum((PANOS / (s['id'] + '.jpg')).exists() for s in st['shots'])
        if n > 3: out.append((seen, p.parent.name, st['length'], n))
    return sorted(out, reverse=True)


def ranks():
    """The same list as another computer that bakes last wrote it down, where there is one: it may know more streets than this one."""
    p = WORK / 'order.json'; return [tuple(o) for o in read(p)] if p.exists() else order()


def bench(street):
    """The surveyors' bench of a street: its line, its cameras."""
    p = HAND / street / 'street.json'; return read(p if p.exists() else WORK / 'bench' / street / 'street.json')


if __name__ == '__main__':
    for w, k, l, n in order(): print(f'{w:8.0f}  {k:34} {l:5} m  {n} pictures')
