"""Panoramas on walls. World metres: x east, y up, z south. A shot is a dict with x, z, h (eye above the pavement) and R, which turns a world direction into
the camera's right, down and forward: the convention of `poses/` in `register`."""
import functools
import math
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

STREETS = os.environ.get('STREETS', 'data/work/streets')
PANOS = os.path.join(STREETS, 'hand', 'panoramas')


def raw_pose(m):
    """Position and rotation as Mapillary computed them."""
    from pyproj import Transformer
    lon, lat = m['computed_geometry']['coordinates']
    e, n = Transformer.from_crs(4326, 27700, always_xy=True).transform(lon, lat)
    v = np.array(m['computed_rotation'], float); t = np.linalg.norm(v); k = v / t if t else v
    X = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); r = np.eye(3) + math.sin(t) * X + (1 - math.cos(t)) * X @ X
    a = math.radians((lon + 2) * math.sin(math.radians(lat))); c, s = math.cos(a), math.sin(a)  # true north against grid north
    return e - 530000, 180000 - n, r @ np.array([[c, 0., -s], [-s, 0., -c], [0., 1., 0.]])


@functools.lru_cache(5)
def picture(i):
    return np.asarray(Image.open(os.path.join(PANOS, f'{i}.jpg')).convert('RGB'))


@functools.lru_cache(5)
def full_grey(i):
    """Full size without colour, for counting bricks. A third of the memory and half the time of the picture itself."""
    im = Image.open(os.path.join(PANOS, f'{i}.jpg')); im.draft('L', im.size); return np.asarray(im.convert('L'))


def small_file(i): return os.path.join(PANOS, f'{i}.small.npy')


def shrink(i):
    """A small grey copy on disk, for finding depths: all workers read the same one instead of unpacking the picture again and again. `open` removes them when it is done."""
    if not os.path.exists(small_file(i)):
        im = Image.open(os.path.join(PANOS, f'{i}.jpg')); im.draft('L', (im.width // 2, im.height // 2)); tmp = f'{small_file(i)}.{os.getpid()}.npy'; np.save(tmp, np.asarray(im.convert('L').resize((1920, 960), Image.BOX))); os.replace(tmp, small_file(i))


@functools.lru_cache(400)
def grey(i):
    if not os.path.exists(small_file(i)): shrink(i)
    return np.load(small_file(i), mmap_mode='r')


def look(I, R, x, y, z):
    """The picture in these world directions."""
    hh, ww = I.shape[:2]; R = np.asarray(R, np.float32); x, y, z = (np.asarray(q, np.float32) for q in (x, y, z)); X, Y, Z = (R[k, 0] * x + R[k, 1] * y + R[k, 2] * z for k in range(3))
    if I.shape == (960, 1920):  # the small copy: the nearest pixel will do
        return I[np.clip(((.5 - np.arctan2(-Y, np.sqrt(X * X + Z * Z)) / np.float32(math.pi)) * hh).astype(np.int32), 0, hh - 1), ((np.arctan2(X, Z) / np.float32(2 * math.pi) + .5) * ww).astype(np.int32) % ww].astype(np.float32)
    u = ((np.arctan2(X, Z) / (2 * math.pi) + .5) % 1) * ww - .5; v = (.5 - np.arctan2(-Y, np.hypot(X, Z)) / math.pi) * hh - .5
    v0, u0 = np.floor(v).astype(int), np.floor(u).astype(int); fv, fu = v - v0, u - u0
    if I.ndim == 3: fv, fu = fv[..., None], fu[..., None]
    at = lambda p, q: I[np.clip(p, 0, hh - 1), q % ww].astype(np.float32)
    return (at(v0, u0) * (1 - fu) + at(v0, u0 + 1) * fu) * (1 - fv) + (at(v0 + 1, u0) * (1 - fu) + at(v0 + 1, u0 + 1) * fu) * fv


def frame(f):
    """Left end, direction along the wall and direction towards the street."""
    a, b = np.array(f['a'], float), np.array(f['b'], float); t = (b - a) / np.hypot(*(b - a)); return a, t, np.array([-t[1], t[0]])


def flat(shot, f, px, x0, x1, y0, y1, push=0., small=False, colour=True):
    """The wall of a front laid flat, `px` pixels a metre. `push`: metres the real wall stands behind the one on the map."""
    if 'lens' in shot: v = through(grey_of(shot) if small else _file(shot['file']), shot['lens'], *_wall(shot, f, px, x0, x1, y0, y1, push)).astype(np.float32); return v if small or colour else v.mean(2)
    a, t, n = frame(f); w, h = max(1, round((x1 - x0) * px)), max(1, round((y1 - y0) * px))
    U, V = np.meshgrid(x0 + (np.arange(w) + .5) / px, y1 - (np.arange(h) + .5) / px); p = a - n * push - np.array([shot['x'], shot['z']])
    return look((grey if small else picture if colour else full_grey)(shot['id']), shot['R'], p[0] + U * t[0], V - shot['h'], p[1] + U * t[1])


def photo(shot, heading, pitch, fov, w=1100, h=1100):
    """An ordinary picture out of a panorama. Heading in degrees, 0 north, clockwise; `fov` is the vertical one."""
    f = .5 * h / math.tan(math.radians(fov) / 2); U, V = np.meshgrid(np.arange(w) + .5 - w / 2, h / 2 - np.arange(h) - .5); a, b = math.radians(heading), math.radians(pitch)
    fw = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)]); r = np.array([math.cos(a), 0, math.sin(a)]); up = np.cross(r, fw); D = [fw[k] * f + r[k] * U + up[k] * V for k in range(3)]
    return image(look(picture(shot['id']), shot['R'], *D))


def image(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def edges(a): return a - gaussian_filter(a, 6)


def agree(a, b):
    a, b = a - a.mean(), b - b.mean(); return float((a * b).sum() / math.sqrt((a * a).sum() * (b * b).sum() + 1e-6))


def linear(c): c = np.asarray(c, float) / 255; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def hexed(l): l = np.clip(np.asarray(l, float), 0, 1); s = np.where(l <= .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055); return '#%02x%02x%02x' % tuple(int(round(255 * v)) for v in s)


# ------------------------------------------------------------------------------------------------- ordinary photographs, beside the panoramas
# A shot with `lens` is one: `file` is where its picture lies, below $STREETS.

SMALL = None  # folder of the small grey copies while a street is being opened


def kind(name, f, k1, k2, w, h):
    """A lens as Mapillary writes it down: focal length in parts of the longer side, and two numbers for how it bends. `edge` is as far out as it can be trusted: beyond, the
    formula folds back into the picture."""
    q = np.linspace(0, 1.5 if name == 'fisheye' else 3.2, 640); far = q * (1 + q * q * (k1 + k2 * q * q)); bad = np.flatnonzero(np.diff(far) < .12 * (q[1] - q[0])); return dict(kind=name, f=float(f), k1=float(k1), k2=float(k2), w=int(w), h=int(h), edge=float(q[bad[0]] if len(bad) else q[-1]))


def pixels(L, X, Y, Z):
    """Where a direction lies in the picture, 0 to 1 across and down, and whether the lens sees there at all."""
    m = max(L['w'], L['h'])
    if L['kind'] == 'fisheye': r = np.hypot(X, Y); q = np.arctan2(r, Z); s = q * (1 + q * q * (L['k1'] + L['k2'] * q * q)) / np.maximum(r, 1e-6); a, b = X * s, Y * s
    else: z = np.maximum(Z, 1e-4); a, b = X / z, Y / z; q = np.hypot(a, b); q = np.where(Z > .02, q, 99.); s = 1 + np.minimum(q, 9.) ** 2 * (L['k1'] + L['k2'] * np.minimum(q, 9.) ** 2); a, b = a * s, b * s
    return .5 + (L['f'] * a + L.get('cx', 0.)) * m / L['w'], .5 + (L['f'] * b + L.get('cy', 0.)) * m / L['h'], q < L['edge']


def through(I, L, X, Y, Z):
    """The picture in these directions; black where it has nothing."""
    import cv2
    h, w = I.shape[:2]; col, row, ok = pixels(L, X, Y, Z); col, row = np.where(ok, col * w - .5, -9.), np.where(ok, row * h - .5, -9.); return cv2.remap(np.ascontiguousarray(I), col.astype(np.float32), row.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def small_of(p):
    f = os.path.join(SMALL, p['id'] + '.npy')
    if not os.path.exists(f): im = Image.open(os.path.join(STREETS, p['file'])); im.draft('L', (im.width // 2, im.height // 2)); im = im.convert('L'); im.thumbnail((1440, 1440), Image.BOX); np.save(f + '.tmp.npy', np.asarray(im)); os.replace(f + '.tmp.npy', f)


@functools.lru_cache(500)
def _small(f): return np.load(f, mmap_mode='r')


def grey_of(p): return _small(os.path.join(SMALL, p['id'] + '.npy'))


@functools.lru_cache(3)
def _file(f): return np.asarray(Image.open(os.path.join(STREETS, f)).convert('RGB'))


def _wall(shot, f, px, x0, x1, y0, y1, push):
    a, t, n = frame(f); w, h = max(1, round((x1 - x0) * px)), max(1, round((y1 - y0) * px)); U, V = np.meshgrid(x0 + (np.arange(w) + .5) / px, y1 - (np.arange(h) + .5) / px); p = a - n * push - np.array([shot['x'], shot['z']]); x, y, z = p[0] + U * t[0], V - shot['h'], p[1] + U * t[1]; R = np.array(shot['R']); return [R[k, 0] * x + R[k, 1] * y + R[k, 2] * z for k in range(3)]


def inside(shot, f, px, x0, x1, y0, y1, push=0.):
    col, row, ok = pixels(shot['lens'], *_wall(shot, f, px, x0, x1, y0, y1, push)); return ok & (col > .004) & (col < .996) & (row > .004) & (row < .996)
