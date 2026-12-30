"""Signwriting: words as flat meshes, cut from Archivo (OFL), and liveries painted by cutting panels along straight lines."""
from functools import lru_cache
import json
import subprocess
import urllib.request
import numpy as np
from mesh import Mesh, here, scratch, shape

FONT = 'https://raw.githubusercontent.com/google/fonts/main/ofl/archivo/Archivo%5Bwdth%2Cwght%5D.ttf'
@lru_cache
def font(weight, width):
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    path = scratch / 'cache/Archivo.ttf'
    if not path.exists(): path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(urllib.request.urlopen(FONT).read())
    return instantiateVariableFont(TTFont(path), dict(wght=weight, wdth=width))

@lru_cache
def outline(text, weight, width, steps, gap):
    """Closed loops in units of the capital height, centred, with y up."""
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = font(weight, width); glyphs, names, cap = f.getGlyphSet(), f.getBestCmap(), f['OS/2'].sCapHeight; x, loops = 0, []
    for ch in text:
        pen = DecomposingRecordingPen(glyphs); g = glyphs[names[ord(ch)]]; g.draw(pen); loop = []
        for op, pts in pen.value:
            if op == 'moveTo': loop = [pts[0]]
            elif op == 'lineTo': loop.append(pts[0])
            elif op == 'qCurveTo':
                pts = list(pts)
                for k, c in enumerate(pts[:-1]):
                    a, b, c = np.array(loop[-1]), np.array(pts[k + 1] if k == len(pts) - 2 else (np.array(c) + pts[k + 1]) / 2), np.array(c)
                    loop += [tuple(a * (1 - t) ** 2 + 2 * c * t * (1 - t) + b * t * t) for t in np.linspace(0, 1, steps + 1)[1:]]
            elif op == 'closePath' and len(loop) > 2: loops.append((np.array(loop, float) + (x, 0)) / cap)
        x += g.width + gap * cap
    return [l - ((x - gap * cap) / cap / 2, .5) for l in loops]

@lru_cache
def words(text, weight=700, width=100, steps=2, gap=0.):
    """Points and triangles of a word one unit tall, facing +z."""
    loops = outline(text, weight, width, steps, gap); area = lambda l: ((l[:, 0] * np.roll(l[:, 1], -1) - np.roll(l[:, 0], -1) * l[:, 1]).sum()) / 2
    outer, holes = [l for l in loops if area(l) < 0], [l for l in loops if area(l) > 0]
    def inside(pt, l): x, y = l.T; x2, y2 = np.roll(l, -1, 0).T; k = (y > pt[1]) != (y2 > pt[1]); return (k & (pt[0] < (x2 - x) * (pt[1] - y) / np.where(k, y2 - y, 1) + x)).sum() % 2
    jobs = []
    for o in outer: h = [i for i in holes if inside(i[0], o)]; at = np.cumsum([len(o)] + [len(i) for i in h])[:-1].tolist(); jobs.append(dict(v=np.vstack([o, *h]).ravel().round(5).tolist(), h=at))
    out = json.loads(subprocess.run(['node', str(here / 'earcut.mjs')], input=json.dumps(jobs).encode(), stdout=subprocess.PIPE, check=True).stdout); p, f, n = [], [], 0
    for j, t in zip(jobs, out): v = np.array(j['v']).reshape(-1, 2); p.append(v); f.append(np.array(t).reshape(-1, 3) + n); n += len(v)
    p, f = np.vstack(p), np.vstack(f); a, b, c = p[f].transpose(1, 0, 2); u, w = b - a, c - a; back = u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0] < 0; f[back] = f[back][:, ::-1]
    return p, f

def write(text, height, at, face='z', mirror=False, stretch=1., **style):
    """A word standing on a flat panel. face: the way it looks, one of x, -x, z, -z, y (roof, read from behind), -y (bonnet, read from ahead).
    mirror: reads right in a driving mirror."""
    p, f = words(text, **style); x, y = p[:, 0] * height * stretch * (-1 if mirror else 1), p[:, 1] * height; sign = -1 if face[0] == '-' else 1
    right = sign * np.array(dict(z=(1, 0, 0), x=(0, 0, -1), y=(1, 0, 0))[face[-1]]); up = np.array((0, 0, -sign) if face[-1] == 'y' else (0, 1, 0))
    n = np.cross(right, up); q = np.outer(x, right) + np.outer(y, up) + np.array(at); return Mesh(q, np.tile(n, (len(q), 1)), f[:, ::-1] if mirror else f)

def lay(text, onto, axis, lift=.005):
    """Press a word against a curved panel along an axis, just proud of it. What overhangs the edge is trimmed."""
    text = text.dice(.06); p = text.p.copy(); i, j = [k for k in range(3) if k != axis]; side = np.sign(text.n[0, axis]); miss = np.zeros(len(p), bool)
    for k, v in enumerate(p):
        h = onto.hit(axis, v[i], v[j], side < 0); miss[k] = h is None
        if not miss[k]: p[k, axis] = h + side * lift
    return Mesh(p, text.n, text.f[~miss[text.f].any(1)]).smooth(60)

def painted(g, mesh, colour, cuts=(), part='Body', fixed=True, keep=1.):
    """Cut a panel along (way, positions) and hand every piece to the finish colour(middles) names."""
    for way, at in cuts: mesh = mesh.slice(way, at)
    names = np.asarray(colour(mesh.c), object)
    for m in dict.fromkeys(names): g.put(part, m, mesh.only(names == m), fixed=fixed, keep=keep)

def chevrons(g, half, low, high, z, top, a='RedPaint', b='Fluor', size=.24, slope=.9):
    """Red and yellow stripes rising to the middle of a flat back, plain above `top`."""
    for s in (-1, 1):
        x = (-half, 0) if s < 0 else (0, half); panel = shape(0, lambda m: m.grid(a, [[(x[0], y, z), (x[1], y, z)] for y in (low, high)]))
        painted(g, panel, lambda c: np.where(c[:, 1] > top, b, np.where(np.floor((c[:, 1] + np.abs(c[:, 0]) * slope) / size) % 2 == 0, a, b)), [(1, top), ((s * slope, 1, 0), np.arange(int(-2 / size), int(6 / size)) * size)])

def battenburg(c, along, up, start, size, bottom, tall, a, b, base, rows=2, end=1e9):
    """Two rows of blocks: finish a and b by turns, base outside them."""
    col, row = np.floor((c[:, along] - start) / size).astype(int), np.floor((c[:, up] - bottom) / tall).astype(int)
    return np.where((row < 0) | (row >= rows) | (col < 0) | (c[:, along] > end), base, np.where((col + row) % 2 == 0, a, b))
