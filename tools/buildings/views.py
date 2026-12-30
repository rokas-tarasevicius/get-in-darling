"""Photographs of a building with its measured size drawn over them: which panoramas see it best, where exactly each camera stood (told by the skyline), and how
high the roof line is in them. World metres, `y` above datum; elevations and headings in degrees."""
import functools
import glob
import json
import math
import os
import pickle

import numpy as np
import shapely
from PIL import Image, ImageDraw, ImageFont

import city
import lens
from city import CARDS, STREETS, at

NAZ = 720  # directions round the horizon
FONT = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/System/Library/Fonts/Supplemental/Arial Bold.ttf') if os.path.exists(f)), None)
def font(n): return ImageFont.truetype(FONT, n) if FONT else ImageFont.load_default()
COLOURS = ['#ff2bd6', '#00e5ff', '#ffe100', '#7cff3a', '#ff7a1a', '#b48cff', '#ff5a5a', '#3affc0', '#ffffff', '#c8a040', '#60a0ff', '#ff9ec8', '#a0ff90', '#e0e0a0']


@functools.cache
def poses():
    """Cameras that `streets/register` has tied to the walls."""
    p = os.path.join(CARDS, 'poses.pkl'); d = os.path.join(STREETS, 'poses')
    if os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(d): return pickle.load(open(p, 'rb'))
    out = {}
    for f in glob.glob(d + '/*.json'):
        for i, q in (city.load(f) or {}).get('poses', {}).items():
            if q.get('lens', {}).get('type') == 'spherical' and q.get('sure', 0) >= .3: out[int(i)] = dict(x=q['x'], z=q['z'], h=q['h'], R=q['R'], sure=q['sure'])
    pickle.dump(out, open(p + '.new', 'wb')); os.replace(p + '.new', p); return out


@functools.cache
def panoramas():
    L = np.load(os.path.join(STREETS, 'hand', 'panoramas.npz')); have = {int(f[:-4]) for f in os.listdir(lens.PANOS) if f.endswith('.jpg')}; x, z, P = L['x'].copy(), L['z'].copy(), poses(); ids = L['id']; k = {int(i): n for n, i in enumerate(ids)}
    for i, p in P.items():
        if i in k: x[k[i]], z[k[i]] = p['x'], p['z']
    return dict(id=ids, x=x, z=z, at=L['at'], have=np.array([int(i) in have for i in ids]), tied=np.array([int(i) in P for i in ids]))


@functools.cache
def frames(old=False):
    """Ordinary photographs since 2021: where, which way, when. For streets no panorama has been down. `old`: those of 2014 to 2020, for what nobody has photographed since."""
    p, small = os.path.join(STREETS, 'mly_zone1.json.gz'), os.path.join(CARDS, 'frames-old.npz' if old else 'frames.npz')
    if not os.path.exists(small) or os.path.getmtime(small) < os.path.getmtime(p):
        import gzip
        from pyproj import Transformer
        L = [r for r in json.load(gzip.open(p, 'rt')) if not r['is_pano'] and (1.389e12 < r['captured_at'] <= 1.609e12 if old else r['captured_at'] > 1.609e12) and r.get('compass_angle') is not None]; e, n = Transformer.from_crs(4326, 27700, always_xy=True).transform([r['lon'] for r in L], [r['lat'] for r in L]); np.savez(small + '.new.npz', id=np.array([int(r['id']) for r in L]), x=np.array(e) - 530000, z=180000 - np.array(n), at=np.array([r['captured_at'] for r in L]), look=np.array([r['compass_angle'] for r in L])); os.replace(small + '.new.npz', small)
    return dict(np.load(small))


PHOTOS = os.path.join(CARDS, 'photos')
def flat_photo(i):
    """An ordinary photograph with its camera, from Mapillary, once. Signed addresses are never kept."""
    import urllib.request
    import ask  # a machine without the key asks through one that has it
    os.makedirs(PHOTOS, exist_ok=True); j, p = os.path.join(PHOTOS, f'{i}.json'), os.path.join(PHOTOS, f'{i}.jpg')
    if os.path.exists(j): m = city.load(j)
    else:
        key = open(os.environ['MAPILLARY_KEY_FILE']).read().strip(); q = urllib.request.Request(f'{ask.GRAPH}/{i}?fields=id,thumb_2048_url,computed_geometry,computed_rotation,captured_at,camera_type,camera_parameters,creator', headers={'Authorization': 'OAuth ' + key, 'User-Agent': 'Mozilla/5.0'})
        try: m = json.load(urllib.request.urlopen(q, timeout=30)); url = m.pop('thumb_2048_url', None); ok = url and m.get('computed_rotation') and m.get('camera_type') in ('perspective', 'fisheye', 'brown') and m.get('camera_parameters'); m = m if ok else {}
        except OSError: return None
        if m: b = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read(); open(p + '.new', 'wb').write(b); os.replace(p + '.new', p)
        city.save(j, m)
    return m or None


@functools.lru_cache(4)
def frame_picture(i): return np.asarray(Image.open(os.path.join(PHOTOS, f'{i}.jpg')).convert('RGB'))


def look(s, x, y, z):
    """The colours a camera saw in these world directions; black where it did not look."""
    if 'lens' not in s: return lens.look(lens.picture(s['id']), s['R'], x, y, z)
    I = frame_picture(s['id']); h, w = I.shape[:2]; R = np.asarray(s['R']); X, Y, Z = (R[k, 0] * x + R[k, 1] * y + R[k, 2] * z for k in range(3)); kind, q = s['lens']; f, k1, k2 = q[0], q[1] if len(q) > 1 else 0, q[2] if len(q) > 2 else 0
    if kind == 'brown': f, k1, k2, c = q[0], q[4] if len(q) > 4 else 0, q[5] if len(q) > 5 else 0, (q[2], q[3]) if len(q) > 3 else (0, 0)
    else: c = (0, 0)
    r = np.hypot(X, Y); ok = Z > .05 * np.sqrt(X * X + Y * Y + Z * Z)
    if kind == 'fisheye': t = np.arctan2(r, Z); d = np.where(r > 1e-9, t * (1 + k1 * t ** 2 + k2 * t ** 4) / np.maximum(r, 1e-9), 1 / np.maximum(Z, 1e-9)); a, b = X * d, Y * d; ok &= t < 1.35
    else: a, b = X / np.maximum(Z, 1e-6), Y / np.maximum(Z, 1e-6); r2 = a * a + b * b; ok &= r2 < 4; d = 1 + k1 * r2 + k2 * r2 * r2; a, b = a * d, b * d
    m = max(w, h); u, v = f * a * m + w / 2 - .5 + c[0] * m, f * b * m + h / 2 - .5 + c[1] * m; ok &= (u > 0) & (u < w - 1) & (v > 0) & (v < h - 1); u, v = np.where(ok, u, 0), np.where(ok, v, 0); u0, v0 = u.astype(int), v.astype(int); u1, v1 = np.minimum(u0 + 1, w - 1), np.minimum(v0 + 1, h - 1); fu, fv = (u - u0)[..., None], (v - v0)[..., None]; J = I.astype(np.float32); return np.where(ok[..., None], (J[v0, u0] * (1 - fu) + J[v0, u1] * fu) * (1 - fv) + (J[v1, u0] * (1 - fu) + J[v1, u1] * fu) * fv, 0)


@functools.cache
def surface():
    """Roofs and trees every two metres: what may stand against the sky."""
    p = os.path.join(CARDS, 'surface.npy')
    if os.path.exists(p): return np.load(p, mmap_mode='r')
    from bake.heights import mosaic
    top, _ = city.raster(); out = top.copy(); h, w = top.shape
    for r in range(0, h, 250):
        d = mosaic('dsm_last', city.X0, city.Z0 + r * 2, city.X1, city.Z0 + min(h, r + 250) * 2); d = np.nan_to_num(d, nan=-99.); n = d.shape[0] // 2; out[r:r + n] = np.maximum(out[r:r + n], d[:n * 2, :w * 2].reshape(n, 2, w, 2).max((1, 3)))
    np.save(p + '.new.npy', out); os.replace(p + '.new.npy', p); return out


def shot(i, key=None, plain=False):
    """One panorama, or with `plain` an ordinary photograph, with the best pose known: x, z, y of the eye, R."""
    if plain:
        m = flat_photo(i)
        if not m: return None
        x, z, R = lens.raw_pose(m); s = dict(id=str(i), x=float(x), z=float(z), h=2.0, R=R, tied=False, lens=(m['camera_type'], m['camera_parameters']), by=(m.get('creator') or {}).get('username', '?'), at=m.get('captured_at', 0)); s['y'] = float(at(city.raster()[1], s['x'], s['z'])) + s['h']; return s
    m = city.load(os.path.join(lens.PANOS, f'{i}.json'))
    if not m or not os.path.exists(os.path.join(lens.PANOS, f'{i}.jpg')):
        import survey
        m = survey.fetch(i, key or open(os.environ['MAPILLARY_KEY_FILE']).read().strip())
        if not m: return None
    p = poses().get(int(i)); _, ground = city.raster()
    if p: s = dict(id=str(i), x=p['x'], z=p['z'], h=p['h'], R=np.array(p['R']), tied=True)
    else: x, z, R = lens.raw_pose(m); s = dict(id=str(i), x=float(x), z=float(z), h=2.1, R=R, tied=False)
    s['y'] = float(at(ground, s['x'], s['z'])) + s['h']; s['by'] = (m.get('creator') or {}).get('username', '?'); s['at'] = m.get('captured_at', 0); return s


def turned(R, a):
    """The camera turned by `a` degrees clockwise about the upright."""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return np.asarray(R) @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def sky(s):
    """Where the sky begins, in each direction: elevation in degrees, nan where it cannot be told. Each column is cut where it has most sky above and least below."""
    el = np.arange(84, -4.01, -.25); az = np.radians(np.arange(NAZ) * 360 / NAZ); E, A = np.meshgrid(np.radians(el), az, indexing='ij'); I = look(s, np.sin(A) * np.cos(E), np.sin(E), -np.cos(A) * np.cos(E)); L = I @ np.array([.3, .59, .11]); warm = I[..., 0] - I[..., 2]
    rough = np.zeros_like(L); rough[2:] = np.abs(L[2:] - L[:-2]); rough = np.maximum(rough, np.abs(L - np.roll(L, 2, 1))); bright = max(70., .42 * np.percentile(L[el > 0], 97)); blank = L <= .5; like = (rough < 13) & (warm < 16) & (L > bright); c = np.cumsum(np.where(blank, 0., np.where(like, 1., -1.6)), 0); k = c.argmax(0); out = el[k].astype(float); out[(c.max(0) < 10) | (k < 6)] = np.nan; out[blank[np.minimum(k + 3, len(el) - 1), np.arange(NAZ)]] = np.nan; out[out < -1] = np.nan; return out


def horizon(x, z, y, reach=700):
    """What the heights say the skyline is from there."""
    top = surface(); r = np.concatenate([np.arange(5, 80, 2.), np.arange(80, 240, 4.), np.arange(240, reach, 10.)]); a = np.radians(np.arange(NAZ) * 360 / NAZ); X = np.asarray(x)[..., None, None] + np.sin(a)[:, None] * r; Z = np.asarray(z)[..., None, None] - np.cos(a)[:, None] * r; return np.degrees(np.arctan2(at(top, X, Z) - y, r).max(-1))


def settle(s, spread=11.):
    """Puts a camera where the skyline it saw is the skyline that stands there. Adds `agree`, the share of the horizon that fits to a degree and a half."""
    S = sky(s); s['sky'] = S; ok = np.isfinite(S)
    if ok.sum() < (90 if 'lens' not in s else 60): s['agree'] = 0.; return s
    best = zero = None; w = 3. if s['tied'] else spread
    def cost(H, T): k = np.isfinite(T); D = T[k] - H[..., k]; return np.where(D > 0, np.minimum(D, 1.8), np.minimum(-D, 4.)).mean(-1)  # trees in leaf stand above what the laser saw in December; sky where a house should be weighs double
    for step in (w / 2, w / 5, w / 12):
        c = best[1:] if best else (0., 0., 0.); g = [k * step for k in (-2, -1, 0, 1, 2)]; dx, dz = (q.ravel() for q in np.meshgrid([c[0] + a for a in g], [c[1] + a for a in g])); H = horizon(s['x'] + dx, s['z'] + dz, s['y'])
        for t in np.arange(-6, 6.1, 1) if not best else np.arange(c[2] - 1, c[2] + 1.1, .5):
            e = cost(H, np.roll(S, int(round(t * NAZ / 360)))) + .012 * abs(t) + .008 * np.hypot(dx, dz); n = int(e.argmin())
            if zero is None and t == 0: zero = float(e[12])
            if best is None or e[n] < best[0]: best = (float(e[n]), float(dx[n]), float(dz[n]), float(t))
    zero = float(cost(horizon(s['x'], s['z'], s['y']), S)); fits = lambda T, x, z: float((np.abs(horizon(x, z, s['y'])[np.isfinite(T)] - T[np.isfinite(T)]) < 1.5).mean()); e, a, b, t = best; T = np.roll(S, int(round(t * NAZ / 360)))
    if e > zero - .07: s['agree'] = round(fits(S, s['x'], s['z']), 2); return s  # nothing plain enough to move the camera for
    s['x'] += a; s['z'] += b; s['R'] = turned(s['R'], t); s['sky'] = T; s['moved'] = [round(a, 1), round(b, 1), round(t, 1)]; s['agree'] = round(fits(T, s['x'], s['z']), 2); return s


def nudge(s, tops):
    """Turns a camera a little so that the building itself stands where the sky leaves it out, if that is plain to see."""
    S = s.get('sky')
    if S is None: return s
    p = np.concatenate([np.asarray(q.exterior.coords) for q, _ in tops]); a = np.degrees(np.arctan2(p[:, 0] - s['x'], -(p[:, 1] - s['z']))); mid = math.degrees(math.atan2(np.sin(np.radians(a)).mean(), np.cos(np.radians(a)).mean())); half = np.abs((a - mid + 180) % 360 - 180).max(); H = horizon(s['x'], s['z'], s['y'])
    if half > 40: return s
    az = np.arange(NAZ) * 360 / NAZ
    for q, top in tops:
        d = shapely.distance(shapely.Point(s['x'], s['z']), q); c = np.asarray(q.exterior.coords); b = np.degrees(np.arctan2(c[:, 0] - s['x'], -(c[:, 1] - s['z']))); r = (b - mid + 180) % 360 - 180; k = np.abs((az - mid + 180) % 360 - 180 - (r.max() + r.min()) / 2) <= (r.max() - r.min()) / 2; H = np.where(k, np.maximum(H, math.degrees(math.atan2(top - s['y'], max(3, d + 3)))), H)
    k = np.abs((az - mid + 180) % 360 - 180) < half + 9; cost = {}
    for t in np.arange(-7, 7.01, .5):
        T = np.roll(S, int(round(t * NAZ / 360)))[k]; ok = np.isfinite(T)
        if ok.sum() > .6 * k.sum(): cost[t] = np.minimum(np.abs(H[k][ok] - T[ok]), 7).mean() + .03 * abs(t)
    if 0. not in cost: return s
    t = min(cost, key=cost.get)
    if cost[t] < .72 * cost[0.] and cost[t] < 3.2: s['R'] = turned(s['R'], t); s['sky'] = np.roll(S, int(round(t * NAZ / 360))); s['nudged'] = float(t)
    return s


def choose(o, shape, tops, n=3, old=False):
    """The pictures that show most of a building from different sides: [(id, share, plain)]. `tops`: [(outline, top above datum)]."""
    got, bear = [], []
    for plain in ('old',) if old else (False, True):
        if plain and len(got) >= 3: break
        for i, share, b in _choose(o, shape, tops, n * 2, plain):
            if len(got) < n and all(abs((b - q + 180) % 360 - 180) > (40 if len(got) < 2 else 22) for q in bear): got.append((i, share, bool(plain))); bear.append(b)
    return got


def _choose(o, shape, tops, n, plain):
    P = frames(plain == 'old') if plain else panoramas(); _, ground = city.raster(); c = max(tops, key=lambda t: t[1] * min(1, t[0].area / 60))[0].centroid; H = max(t for _, t in tops); g = float(at(ground, o['x'], o['z'])); h = H - g; half = math.sqrt(shape.area) / 2; d = np.hypot(P['x'] - c.x, P['z'] - c.y); reach = min(420, 60 + 5 * h) + half; k = np.where((d < reach) & (d > max(7, (.9 if plain else .28) * h)))[0]; to = np.degrees(np.arctan2(c.x - P['x'], -(c.y - P['z'])))
    if plain: k = k[np.abs((to[k] - P['look'][k] + 180) % 360 - 180) < 24]
    if not len(k): return []
    new = (P['at'][k] - 1.5e12) / 3.15e10 + (0 if plain else 2 * P['have'][k] + 1.5 * P['tied'][k]); cell = {}
    for q, a in sorted(zip(k, new), key=lambda t: -t[1]): cell.setdefault((int(P['x'][q] // 9), int(P['z'][q] // 9), int(P['look'][q] // 45) if plain else 0), q)
    k = np.array(list(cell.values())); k = k[~shapely.contains_xy(shape.buffer(3), P['x'][k], P['z'][k])]
    if len(k) > 700: k = k[np.argsort(-P['at'][k])[:700]]
    if not len(k): return []
    ex, ez = P['x'][k], P['z'][k]; ey = at(ground, ex, ez) + 2.2; d = np.hypot(ex - c.x, ez - c.y); up = []; rim = shape.exterior if shape.geom_type == 'Polygon' else shape.convex_hull.exterior
    for tx, tz in [(c.x, c.y), *[(q.x, q.y) for q in rim.interpolate(np.array([.05, .2, .35, .5, .65, .8]), normalized=True)]]:
        s, dd = city.skyline(ex, ez, ey, np.full(len(k), tx), np.full(len(k), tz), far=half * .9 + 4 if (tx, tz) == (c.x, c.y) else 5, top=surface()); e1 = np.arctan2(H - ey, np.maximum(dd - half * .5, 4)); e0 = np.maximum(np.arctan(s), np.arctan2(g - ey, dd)); up.append(np.clip(e1 - e0, 0, None) / np.maximum(.02, e1 - np.arctan2(g - ey, dd)))
    seen = np.mean(np.sort(up, 0)[3:], 0); steep = np.degrees(np.arctan2(H - ey, np.maximum(4, d - half))); big = np.degrees(np.arctan2(H - ey, d)); age = 2027 - (1970 + P['at'][k] / 3.15576e10); score = seen * np.clip(big / 30, .1, 1) * (np.clip((26 - big) / 8, .05, 1) if plain else np.clip((78 - steep) / 25, .05, 1)) * np.exp(-np.clip(age, 0, 12) * (.35 if o['year'] and o['year'] > 2019 or {'no-laser', 'new', 'site'} & set(o['words']) else .07)) * (1 if plain else np.where(P['tied'][k], 1.2, 1) * np.where(P['have'][k], 1.1, 1)); bear = np.degrees(np.arctan2(ex - c.x, -(ez - c.y))); got = []
    for q in np.argsort(-score):
        if score[q] < .004 or score[q] < .12 * score.max(): break
        if all(abs((bear[q] - bear[r] + 180) % 360 - 180) > 20 for r in got): got.append(q)
        if len(got) == n: break
    return [(int(P['id'][k[q]]), round(float(seen[q]), 2), float(bear[q])) for q in got]


def aim(s, tops, w=600, h=600):
    """Heading, pitch and field that hold the building with some air round it."""
    p = np.concatenate([np.c_[np.asarray(q.exterior.coords)[:-1], np.full(len(q.exterior.coords) - 1, t)] for q, t in tops]); a = np.degrees(np.arctan2(p[:, 0] - s['x'], -(p[:, 1] - s['z']))); mid = math.degrees(math.atan2(np.mean(np.sin(np.radians(a))), np.mean(np.cos(np.radians(a))))); rel = (a - mid + 180) % 360 - 180; lo, hi = np.clip([rel.min(), rel.max()], -55, 55); d = np.hypot(p[:, 0] - s['x'], p[:, 1] - s['z']); el = np.degrees(np.arctan2(p[:, 2] - s['y'], np.maximum(d, 3))); top = min(80, el.max()); foot = -4.; pitch = (top + foot) / 2; fov = max(24, min(100, max((top - foot) * 1.18, (hi - lo) * 1.15 * math.cos(math.radians(max(0, pitch * .6))) * 1.0) + 4)); return dict(look=round(mid + (lo + hi) / 2, 2), pitch=round(pitch, 2), fov=round(fov, 1), size=[w, h])


def project(s, e, x, y, z):
    """World points to pixels of the ordinary picture `e` out of a panorama; nan behind the camera."""
    w, h = e['size']; f = .5 * h / math.tan(math.radians(e['fov']) / 2); a, b = math.radians(e['look']), math.radians(e['pitch']); X, Y, Z = (np.asarray(q, float) for q in (x, y, z)); X, Y, Z = X - s['x'], Y - s['y'], Z - s['z']; fw = (math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)); r = (math.cos(a), 0, math.sin(a)); up = np.cross(r, fw); d = X * fw[0] + Y * fw[1] + Z * fw[2]; ok = d > .5; d = np.where(ok, d, 1); u = w / 2 + f * (X * r[0] + Z * r[2]) / d; v = h / 2 - f * (X * up[0] + Y * up[1] + Z * up[2]) / d; return np.where(ok, u, np.nan), np.where(ok, v, np.nan)


def shows(im, s, e, parts, ground):
    """How much of the building a photograph really shows, 0 to 1: leaves, darkness and whatever stands in front are not on any map."""
    m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m); H = max(t for *_, t in parts)
    for _, n, a, b, y0, y1 in walls_of(s, parts, ground):
        y0 = max(y0, ground + .3 * H); u, v = project(s, e, [a[0], b[0], b[0], a[0]], [y1, y1, y0, y0], [a[1], b[1], b[1], a[1]])
        if y1 > y0 and np.isfinite(u).all(): d.polygon(list(zip(u, v)), fill=255)
    k = np.asarray(m) > 0; p = np.asarray(im).astype(float)[k]
    if len(p) < 400: return .1
    L = p @ np.array([.3, .59, .11]); leaf = (p[:, 1] > p[:, 0] + 4) & (p[:, 1] > p[:, 2] + 10); empty = float((L < 6).mean()); q = 1 - .9 * float(leaf.mean()) - .7 * float((L < 32).mean()) - .5 * empty; S = s.get('sky')
    if S is not None:  # does the sky begin where the roof ends?
        a = np.concatenate([np.asarray(o.exterior.coords) for _, o, _, _ in parts]); az = np.degrees(np.arctan2(a[:, 0] - s['x'], -(a[:, 1] - s['z']))); mid = math.degrees(math.atan2(np.sin(np.radians(az)).mean(), np.cos(np.radians(az)).mean())); half = np.abs((az - mid + 180) % 360 - 180).max(); g = np.arange(NAZ) * 360 / NAZ; k = np.abs((g - mid + 180) % 360 - 180) < half; top = math.degrees(math.atan2(ground + H - s['y'], max(6, float(np.hypot(a[:, 0] - s['x'], a[:, 1] - s['z']).min()) + 2))); T = S[k & np.isfinite(S)]
        if len(T) > 3: off = np.percentile(T, 70) - top; q *= 1.15 if abs(off) < 3 else .8 if abs(off) < 9 else .55 if off > 0 else .7
    return float(np.clip(q, .02, 1.2))


def picture(s, e):
    w, h = e['size']; f = .5 * h / math.tan(math.radians(e['fov']) / 2); U, V = np.meshgrid(np.arange(w) + .5 - w / 2, h / 2 - np.arange(h) - .5); a, b = math.radians(e['look']), math.radians(e['pitch']); fw = np.array([math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)]); r = np.array([math.cos(a), 0, math.sin(a)]); up = np.cross(r, fw); return Image.fromarray(np.clip(look(s, *[fw[k] * f + r[k] * U + up[k] * V for k in range(3)]), 0, 255).astype(np.uint8))


def head_down(s):
    """A few poses have their camera hanging upside down while the photograph stands upright: such a pose is wrong altogether."""
    return float(np.asarray(s['R'])[1, 1]) > .3


def apart(a, b, e, parts, ground):
    """How far the walls in the photograph and in the game are from each other in colour, lightness counted half: 7 is usual, above 16 one of the two shows something else. None where leaves or too little wall."""
    d = shift(a, b, e, parts, ground); return d and abs(d[0]) / 2.2 + math.hypot(d[1], d[2])


def shift(a, b, e, parts, ground):
    """By how much the game's walls are lighter, redder and yellower than the photograph's (CIE Lab)."""
    m = Image.new('L', a.size, 0); d = ImageDraw.Draw(m)
    for _, _, p, q, y0, y1 in walls_of(e, parts, ground):
        y0 = max(y0, ground + 4.5); u, v = project(e, e, [p[0], q[0], q[0], p[0]], [y1, y1, y0, y0], [p[1], q[1], q[1], p[1]])
        if y1 > y0 and np.isfinite(u).all(): d.polygon(list(zip(u, v)), fill=255)
    k = np.asarray(m) > 0; out = []
    if k.sum() < 9000: return None
    for im in (a, b):
        c = np.asarray(im.convert('RGB'), float)[k][::5] / 255; n = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92); x = n @ np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]).T / np.array([.9505, 1, 1.089]); f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116); out.append(np.c_[116 * f[:, 1] - 16, 500 * (f[:, 0] - f[:, 1]), 200 * (f[:, 1] - f[:, 2])])
    A, B = out; leaves = (A[:, 1] < -6) & (A[:, 2] > 8)
    return None if leaves.mean() > .35 else (float(np.median(B[:, 0]) - np.median(A[~leaves, 0])), *(float(v) for v in B[:, 1:].mean(0) - A[~leaves, 1:].mean(0)))


def redness(a, b, s, e, parts, ground):
    """The share of brick red in the walls above the shops, in the photograph `a` and in the game's picture `b` from the same eye; None where too little wall shows. Sky, leaves, glass and deep shade are left out."""
    m = Image.new('L', a.size, 0); d = ImageDraw.Draw(m); out = []
    for _, _, p, q, y0, y1 in walls_of(s, parts, ground):
        y0 = max(y0, ground + 4.5); u, v = project(s, e, [p[0], q[0], q[0], p[0]], [y1, y1, y0, y0], [p[1], q[1], q[1], p[1]])
        if y1 > y0 and np.isfinite(u).all(): d.polygon(list(zip(u, v)), fill=255)
    k = np.asarray(m) > 0
    for im in (a, b):
        c = np.asarray(im.convert('RGB'), float)[k][::3]; n = c / 255; n = np.where(n > .04045, ((n + .055) / 1.055) ** 2.4, n / 12.92); x = n @ np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]).T / np.array([.9505, 1, 1.089]); f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116); L, A, B = 116 * f[:, 1] - 16, 500 * (f[:, 0] - f[:, 1]), 200 * (f[:, 1] - f[:, 2])
        ok = (L > 22) & (L < 93) & (B > -5) & ~((c[:, 1] > c[:, 0] + 4) & (c[:, 1] > c[:, 2] + 10))
        if ok.sum() < 400 or ok.sum() < .25 * len(c): return None
        out.append(float(((A > 9) & (B > 6))[ok].mean()))
    return out


def walls_of(s, parts, ground):
    """The walls that face the camera, far ones first: [(distance, letter number, a, b, foot, top)]."""
    out = []
    for n, (k, q, base, top) in enumerate(parts):
        r = np.asarray(shapely.geometry.polygon.orient(q, 1.).exterior.coords)
        for a, b in zip(r, r[1:]):
            m = (a + b) / 2; L = math.hypot(*(b - a))
            if L < .3 or (b[1] - a[1]) * (s['x'] - m[0]) - (b[0] - a[0]) * (s['z'] - m[1]) <= 0: continue
            out.append((math.hypot(m[0] - s['x'], m[1] - s['z']), n, a, b, ground + base, ground + top))
    return sorted(out, key=lambda w: -w[0])


def over(im, s, e, parts, ground, ruler=True):
    """The parts as wires on the photograph, near ones in front of far ones, with a ruler up the nearest corner. `parts`: [(letter, outline, base, top)] above the pavement."""
    if not parts: return im
    big = 2; net = Image.new('RGBA', (im.width * big, im.height * big), (0, 0, 0, 0)); d = ImageDraw.Draw(net); small = font(13); label = {}
    for dist, n, a, b, y0, y1 in walls_of(s, parts, ground):
        m = max(2, int(math.hypot(*(b - a)) // 6) + 1); t = np.linspace(0, 1, m)[:, None]; p = a + (b - a) * t; u, v = project(s, e, np.r_[p[:, 0], p[::-1, 0]], np.r_[np.full(m, y1), np.full(m, y0)], np.r_[p[:, 1], p[::-1, 1]])
        if not np.isfinite(u).all() or np.abs(np.r_[u, v]).max() > 6e3: continue
        q = [(x * big, y * big) for x, y in zip(u, v)]; c = COLOURS[n % len(COLOURS)]; d.polygon(q, fill=(0, 0, 0, 0)); d.line([*q, q[0]], fill='#000000', width=big * 2 + 2); d.line([*q, q[0]], fill=c, width=big + 1); i = int(v[:m].argmin())
        if n not in label or v[i] < label[n][1]: label[n] = (u[i], v[i])
    net = net.resize(im.size, Image.LANCZOS); im = im.convert('RGBA'); im.alpha_composite(net); im = im.convert('RGB'); d = ImageDraw.Draw(im)
    if ruler:
        k, q, base, top = max(parts, key=lambda p: p[3]); r = np.asarray(q.exterior.coords)[:-1]; i = int(np.hypot(r[:, 0] - s['x'], r[:, 1] - s['z']).argmin()); step = 10 if top > 34 else 5 if top > 14 else 2; hs = np.arange(0, top + .1, step); u, v = project(s, e, np.full(len(hs), r[i, 0]), ground + hs, np.full(len(hs), r[i, 1]))
        for a, b, t in zip(u, v, hs):
            if math.isfinite(a) and 0 < b < im.height: d.line([a - 7, b, a + 7, b], fill='#000000', width=4); d.line([a - 7, b, a + 7, b], fill='#ffffff', width=2); d.text((a + 10, b - 8), f'{t:g}', fill='#ffffff', font=small, stroke_width=2, stroke_fill='#000000')
    used = []
    for n, (x, y) in sorted(label.items(), key=lambda t: -parts[t[0]][3]):
        t = f'{parts[n][0]} {parts[n][3]:g}'; w = d.textlength(t, small); x, y = min(max(2, x - w / 2), im.width - w - 4), min(max(2, y - 19), im.height - 18)
        while any(abs(x - a) < w + 6 and abs(y - b) < 17 for a, b in used) and y < im.height - 30: y += 17
        used.append((x, y)); d.rectangle([x - 2, y - 1, x + w + 2, y + 15], fill='#000000'); d.text((x, y), t, fill=COLOURS[n % len(COLOURS)], font=small)
    return im


def roofline(s, parts, ground):
    """How high the sky says the building is: for every direction that hits it, the height at which the sky begins. (metres, spread, how many) or None."""
    if s.get('agree', 0) < .3: return None
    got, want = [], []; tree = [(q, top) for _, q, _, top in parts]
    for n in np.where(np.isfinite(s['sky']))[0]:
        a = math.radians(n * 360 / NAZ); l = shapely.LineString([(s['x'], s['z']), (s['x'] + math.sin(a) * 600, s['z'] - math.cos(a) * 600)]); best = None
        for q, top in tree:
            x = l.intersection(q)
            if x.is_empty: continue
            d = shapely.distance(shapely.Point(s['x'], s['z']), x); e = math.degrees(math.atan2(ground + top - s['y'], max(d, 2)))
            if best is None or e > best[0]: best = (e, d, top)
        if not best or s['sky'][n] < best[0] - 25: continue
        # something else in front that is higher tells us nothing
        r = np.arange(6, max(7, best[1] - 3), 2.); o = np.degrees(np.arctan2(at(surface(), s['x'] + math.sin(a) * r, s['z'] - math.cos(a) * r) - s['y'], r)).max() if len(r) else -9
        if o > best[0] - .8: continue
        got.append(s['y'] - ground + math.tan(math.radians(min(85, s['sky'][n]))) * best[1]); want.append(best[2])
    if len(got) < 5: return None
    e = np.array(got) - np.array(want); return round(float(np.median(e)), 1), round(float(np.percentile(np.abs(e - np.median(e)), 60)), 1), len(got)
