"""Renders the raw leaf atlas with Cycles: bent leaf meshes on twigs under a soft sky, transparent behind (bare twigs come from twigs.py). Three pictures: raw.png the light on them, raw-n.png which way they face,
raw-i.png a number for each leaf.

blender -b --factory-startup -P tools/assets/trees/render.py -- /tmp/raw.png [samples] [percent]
One scene unit is 256 px of the atlas. Cells are [x, y, w, h] in those units from the top left (see CELLS).
"""
import os, sys
import bpy
import numpy as np
from mathutils.geometry import delaunay_2d_cdt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import blade, outline
from cells import CELLS, COLS, ROWS

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT, SPP, PCT = args[0] if args else '/tmp/leaves-raw.png', int(args[1]) if len(args) > 1 else 48, int(args[2]) if len(args) > 2 else 100
TAU = np.pi * 2
WOOD = {'plane': (.17, .150, .105), 'fine': (.105, .078, .060), 'cherry': (.13, .085, .070), 'green': (.16, .165, .075)}


class Batch:
    def __init__(s): s.v, s.f, s.uv, s.c, s.i, s.n = [], [], [], [], [], 0

    def add(s, V, F, UV=None, C=(1, 1, 1), I=0.):
        s.i.append(np.full(len(V), I)); s.v.append(V); s.f.append(np.asarray(F) + s.n); s.uv.append(np.zeros((len(V), 2)) if UV is None else UV); s.c.append(np.broadcast_to(np.asarray(C, float), (len(V), 3))); s.n += len(V)

    def build(s, name, mat):
        if not s.n: return
        V, F, UV, C = np.vstack(s.v), np.vstack(s.f), np.vstack(s.uv), np.vstack(s.c)
        me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f').ravel())
        me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype('i').ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype='i'))
        me.uv_layers.new(name='uv').data.foreach_set('uv', UV[F.ravel()].astype('f').ravel())
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype('f').ravel()); I = np.concatenate(s.i); a = me.color_attributes.new('id', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[I, I, I, np.ones(len(I))].astype('f').ravel())
        me.update(calc_edges=True); me.validate(); me.shade_smooth(); me.materials.append(mat); bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, me))


B = {k: Batch() for k in ('plane', 'lime', 'oak', 'cherry', 'birch', 'ash', 'wood', 'dead-plane', 'dead-lime')}
BASE = {}


def base(kind):
    if kind not in BASE:
        o = outline(kind, .04); g = np.stack(np.meshgrid(np.arange(-.8, .8, .085), np.arange(-.1, 1.05, .085)), -1).reshape(-1, 2) + [.02, 0]
        r = delaunay_2d_cdt([tuple(p) for p in np.vstack([o, g])], [], [list(range(len(o)))], 1, 1e-5); V = np.array([tuple(v) for v in r[0]]); F = []
        for f in r[2]:
            for i in range(1, len(f) - 1): F.append((f[0], f[i], f[i + 1]))
        used = np.unique(np.array(F)); m = np.zeros(len(V), int); m[used] = np.arange(len(used)); BASE[kind] = V[used], m[np.array(F)]
    return BASE[kind]


def tube(P, r0, r1, C, n=6):
    P = np.asarray(P, float); k = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    A = np.cross(T, [0, 0, 1.]); A /= np.linalg.norm(A, axis=1)[:, None] + 1e-9; N = np.cross(A, T); a = np.arange(n) / n * TAU; r = np.linspace(r0, r1, k)
    V = (P[:, None] + (A[:, None] * np.cos(a)[None, :, None] + N[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]).reshape(-1, 3); F = []
    for i in range(k - 1):
        for j in range(n): p, q = i * n + j, i * n + (j + 1) % n; F += [(p, q, q + n), (p, q + n, p + n)]
    B['wood'].add(V, F, None, C)


def leaf(kind, pos, ang, size, rng, pitch=.45, roll=.45, tint=(1, 1, 1), stalk=0., box=None, skin=None, droop=.5, fold=.28):
    """Blade with its stalk joint at `pos`, pointing along `ang` in the card plane."""
    V, F = base(kind); x, y = V.T; r = np.hypot(x, y); ph = rng.uniform(0, 9)
    z = fold * rng.uniform(.3, 1.3) * np.abs(x) - .5 * x * x - droop * rng.uniform(.2, 1.4) * y * y * .5 + .03 * np.sin(r * 8 + ph + 3 * np.arctan2(x, y + .01)) * r * r
    P = np.c_[x, y, z] * size; b, a = rng.normal(0, roll), rng.normal(-.12, pitch); a = np.clip(a, -1.1, 1.0); b = np.clip(b, -1.1, 1.1)
    P = P @ np.array([[np.cos(b), 0, -np.sin(b)], [0, 1, 0], [np.sin(b), 0, np.cos(b)]]); P = P @ np.array([[1, 0, 0], [0, np.cos(a), np.sin(a)], [0, -np.sin(a), np.cos(a)]])
    d, e = np.array([np.cos(ang), np.sin(ang), 0]), np.array([np.sin(ang), -np.cos(ang), 0]); W = P[:, :1] * e + P[:, 1:2] * d + P[:, 2:] * [0, 0, 1] + pos
    if box is not None and (W[:, 0].min() < box[0] or W[:, 0].max() > box[2] or W[:, 1].min() < box[1] or W[:, 1].max() > box[3]): return False
    t = np.asarray(tint) * np.exp(rng.normal(0, .15)) * np.exp(rng.normal(0, [.09, .03, .1])); B[skin or kind].add(W, F, np.c_[(x + .8) / 1.6, (y + .3) / 1.6], t, rng.uniform(.1, 1))
    return True


def cellbox(name, m=.03): x, y, w, h = CELLS[name]; return np.array([x + m, ROWS - y - h + m * .3, x + w - m, ROWS - y - m])


def curve(p, ang, L, bend, n, rng, zig=0., dz=0., wig=.05):
    """Twig path in the card plane; returns points and headings."""
    P, A = [np.array(p, float)], [ang]
    for i in range(n):
        ang += bend / n + rng.normal(0, wig) + (zig if i % 2 else -zig); P.append(P[-1] + np.array([np.cos(ang), np.sin(ang), dz / n]) * [L / n, L / n, 1]); A.append(ang)
    return np.array(P), A


def field(rng, n=7):
    """Soft noise over a cell, 0 to 1: where leaves stand close and where the sky shows."""
    g = rng.random((n + 2, n + 2))

    def at(u, v):
        x, y = np.clip(u, 0, 1) * n, np.clip(v, 0, 1) * n; i, j = int(x), int(y); a, b = x - i, y - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        return (g[j, i] * (1 - a) + g[j, i + 1] * a) * (1 - b) + (g[j + 1, i] * (1 - a) + g[j + 1, i + 1] * a) * b
    return at


def spray(name, kind, size, pairs, rng, wood='green', width=.5, stalk=.42, gap=.6, up=1.0, depth=.34, top=.84, twiggy=.012, holes=.36, tilt=.62, green=True):
    """A leafy shoot rising from the bottom middle of the cell. `holes`: share of it left open, in patches, for the sky."""
    x0, y0, x1, y1 = b = cellbox(name); W, H = x1 - x0, y1 - y0; put = 0; open_ = field(rng)
    M, A = curve([(x0 + x1) / 2, y0, 0], np.pi / 2 + rng.normal(0, .05), H * top, rng.normal(0, .25), 12, rng, .03); tube(M, twiggy * W, twiggy * W * .35, WOOD[wood])

    def along(P, An, start):
        nonlocal put
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s, sg = start * L[-1], rng.choice([-1, 1])
        while s < L[-1] * 1.001:
            q = np.array([np.interp(s, L, P[:, k]) for k in range(3)]); an = np.interp(s, L, An); e = s / L[-1]
            aa = an + sg * rng.uniform(.55, 1.25) * (1.1 - .75 * e); z = size * size * rng.uniform(.6, 1.15) ** 2; sz = np.sqrt(z); st = stalk * sz * rng.uniform(.6, 1.2); zz = q[2] + rng.uniform(.0, depth)
            c = np.array([q[0] + np.cos(aa) * st, q[1] + np.sin(aa) * st, zz])
            if open_((c[0] - x0) / W, (c[1] - y0) / H) > holes and leaf(kind, c, aa + rng.normal(0, .5), sz, rng, box=b, pitch=tilt, roll=tilt):
                put += 1
                if size > .06: tube([q, (q + c) / 2 + [0, 0, .02], c], size * .018, size * .013, WOOD['green'], 4)
            s += size * gap * rng.uniform(.6, 1.35); sg = -sg
        leaf(kind, P[-1] + [0, 0, depth * .6], An[-1] + rng.normal(0, .2), size, rng, box=b, pitch=tilt, roll=tilt)
    for i in range(pairs * 2):
        t = (i + .6) / (pairs * 2); j = int(t * 11.99); q, an = M[j] + (M[j + 1] - M[j]) * (t * 11.99 - j), A[j]; sg = 1 if i % 2 else -1
        reach = W * width * (1.02 - .62 * abs(t - .32) ** 1.1 * 1.35) * rng.uniform(.62, 1.1); P, An = curve(q, an + sg * (1.18 - .55 * t) * up, reach, -sg * .35 + rng.normal(0, .2), 7, rng, .05, rng.uniform(-.1, .16)); tube(P, twiggy * W * .5, twiggy * W * .2, WOOD[wood], 5); along(P, An, .12)
        if t < .75:
            k = 3; P2, A2 = curve(P[k], An[k] + sg * -.75, reach * .5, sg * .2, 5, rng, .04, rng.uniform(-.1, .12)); tube(P2, twiggy * W * .3, twiggy * W * .15, WOOD[wood], 5); along(P2, A2, .3)
    along(M, A, .2); print(name, 'leaves', put)


def pinnate(name, rng):
    """Compound leaves of ash and robinia: leaflets in pairs along a midrib, seven leaves to a shoot."""
    x0, y0, x1, y1 = b = cellbox(name); W, H = x1 - x0, y1 - y0; M, A = curve([(x0 + x1) / 2, y0, 0], np.pi / 2, H * .55, .1, 8, rng, .04); tube(M, .014, .008, WOOD['fine'])
    for i in range(17):
        t = (i + .5) / 17; j = int(t * 7.9); sg = 1 if i % 2 else -1; P, An = curve(M[j] + [0, 0, rng.uniform(0, .2)], A[j] + sg * (1.35 - 1.15 * t) + rng.normal(0, .12), W * rng.uniform(.38, .5), -sg * .3 + rng.normal(0, .3), 9, rng, 0, rng.uniform(-.05, .1)); tube(P, .006, .004, WOOD['green'], 4)
        for k in range(2, 9):
            for s2 in (-1, 1): leaf('ash', P[k] + [0, 0, .01], An[k] + s2 * rng.uniform(.85, 1.15), rng.uniform(.115, .15), rng, .35, .35, box=b)
        leaf('ash', P[-1], An[-1], .15, rng, .3, .3, box=b)


def clump(name, kind, size, n, rng, open_=.3):
    """Far foliage: a loose heap of small leaves in lobes, each with a light top and a dark foot, broken at the rim and with sky between."""
    x0, y0, x1, y1 = b = cellbox(name); c, R = np.array([(x0 + x1) / 2, (y0 + y1) / 2]), (x1 - x0) / 2; gap = field(rng, 12)
    blobs = [(c + R * .60 * np.array([np.cos(a), np.sin(a)]) * rng.uniform(.7, 1.12), R * rng.uniform(.26, .42), rng.uniform(0, .3)) for a in np.arange(9) / 9 * TAU + rng.uniform(0, 1)] + [(c + R * rng.normal(0, .16, 2), R * rng.uniform(.34, .46), .3) for _ in range(4)]; w = np.array([r * r for _, r, _z in blobs]); w /= w.sum()
    for i in range(n):
        p, r, lift = blobs[rng.choice(len(blobs), p=w)]; a, s = rng.uniform(0, TAU), rng.uniform(0, 1) ** .55; h = np.sqrt(max(0, 1 - s * s)) * r; q = np.array([p[0] + np.cos(a) * s * r, p[1] + np.sin(a) * s * r])
        if gap((q[0] - x0) / (x1 - x0), (q[1] - y0) / (y1 - y0)) < open_ * (.75 + .6 * s): continue
        leaf(kind, np.array([q[0], q[1], lift + h * rng.uniform(.3, 1)]), rng.uniform(0, TAU), size * rng.uniform(.7, 1.25), rng, box=b, pitch=.6, roll=.6, tint=np.ones(3) * (.72 + .5 * (np.sin(a) * s * .5 + .5)))


def blossom(name, rng, flowers=330):
    x0, y0, x1, y1 = b = cellbox(name); G = (x1 - x0) / 1.94; W, H = x1 - x0, y1 - y0; nodes = []
    M, A = curve([(x0 + x1) / 2, y0, 0], np.pi / 2, H * .84, rng.normal(0, .2), 12, rng, .04); tube(M, .012 * W, .005 * W, WOOD['cherry']); nodes += [M[i] for i in range(2, 13)]
    for i in range(14):
        t = (i + .5) / 14; j = int(t * 11.9); sg = 1 if i % 2 else -1; L = W * .44 * (1.0 - .55 * abs(t - .35) * 1.3) * rng.uniform(.85, 1.05); P, An = curve(M[j], A[j] + sg * (1.1 - .5 * t), L, -sg * .3, 7, rng, .05, rng.uniform(-.1, .15)); tube(P, .006 * W, .003 * W, WOOD['cherry'], 5); nodes += [P[k] for k in range(2, 8)]
    u = np.linspace(0, 1, 5); half = np.array([.05, .30, .43, .38, .16]); pet = np.vstack([np.c_[half, u], np.c_[[0], [.86]], np.c_[-half[::-1], u[::-1]]]); mid = np.c_[np.zeros(4), [.2, .45, .65, .8]]; pv = np.vstack([pet, mid]); o = len(pet); idx = [(i, min(3, max(0, int(pet[i, 1] * 4))), i + 1) for i in range(o - 1)]
    F = np.array([(a, c, o + m) for a, m, c in idx])
    for i in range(flowers):
        q = nodes[rng.integers(len(nodes))]; a, s = rng.uniform(0, TAU), rng.uniform(.03, .16) * G; c = q + np.array([np.cos(a) * s, np.sin(a) * s - .03 * G, rng.uniform(.05, .3) * G]); R = rng.uniform(.048, .068) * W / 1.94
        if c[0] - R < x0 or c[0] + R > x1 or c[1] - R < y0 + .05 or c[1] + R > y1: continue
        tube([q, (q + c) / 2 + [0, -.01 * G, .03 * G], c], .0035 * G, .003 * G, WOOD['green'], 4); tx, ty = rng.normal(0, .5, 2); N = np.array([tx, ty, 1]) / np.sqrt(1 + tx * tx + ty * ty); X = np.cross([0, 1, 0], N); X /= np.linalg.norm(X); Y = np.cross(N, X); pk = rng.uniform(.0, 1)
        for layer, (cnt, sc, cup) in enumerate(((6, 1.0, .25), (5, .72, .55), (4, .42, .9))):
            for k in range(cnt):
                th = (k + layer * .5 + rng.normal(0, .1)) / cnt * TAU; d, e = np.array([np.cos(th), np.sin(th)]), np.array([-np.sin(th), np.cos(th)]); l = pv[:, 1] * sc * R; w = pv[:, 0] * sc * R * 1.1; h = (pv[:, 1] ** 1.6 * cup + np.abs(pv[:, 0]) * .35) * sc * R + layer * R * .06
                xy = l[:, None] * d + w[:, None] * e; V = c + xy[:, :1] * X + xy[:, 1:] * Y + h[:, None] * N; g = np.clip(pv[:, 1:] * 1.25, 0, 1)
                B['wood'].add(V, F, None, (np.array([.70, .30, .36]) * (1 - g) + np.array([.84, .66 - .09 * pk, .70 - .07 * pk]) * g) * np.exp(rng.normal(0, .05)), .3 + .7 * pk)
    for i in range(26): q = nodes[rng.integers(len(nodes))]; leaf('cherry', q + [0, 0, .12 * G], rng.uniform(0, TAU), rng.uniform(.14, .2) * G, rng, box=b, tint=(1.5, .75, .7))


def fur(V, F, C, P, An, L, count, b, rng, col, wide=.0042, lean=(.35, 1.15)):
    """Needles along a twig."""
    for i in range(int(count)):
        t = (i + rng.random()) / count * (len(P) - 1.001); j = int(t); q = P[j] + (P[j + 1] - P[j]) * (t - j); sg = 1 if i % 2 else -1; a = An[j] + sg * rng.uniform(*lean); l = L * rng.uniform(.7, 1.15); d = np.array([np.cos(a), np.sin(a), rng.uniform(-.35, .5)]); e = np.array([-np.sin(a), np.cos(a), 0]) * wide; r = q + d * l
        if r[0] < b[0] or r[0] > b[2] or r[1] > b[3] or r[1] < b[1]: continue
        n = len(V); V.extend([q - e, q + e, q + d * l * .6 + e * .8, r, q + d * l * .6 - e * .8]); F.extend([(n, n + 1, n + 2), (n, n + 2, n + 4), (n + 4, n + 2, n + 3)]); c = np.array(col) * np.exp(rng.normal(0, .25)) * (1 + .5 * (rng.random() < .15)); C.extend([c * .7, c * .7, c, c * 1.4, c])


def needles(name, rng):
    """Yew and cypress: flat feathers that hang over each other, with sky between them."""
    x0, y0, x1, y1 = b = cellbox(name); W, H = x1 - x0, y1 - y0; V, F, C = [], [], []; col = (.070, .108, .055)
    M, A = curve([(x0 + x1) / 2, y0, 0], np.pi / 2, H * .72, .1, 12, rng, .05); tube(M, .010, .004, WOOD['fine'])
    for i in range(11):
        t = (i + .4) / 11; j = int(t * 11.9); sg = 1 if i % 2 else -1; L = W * .5 * (1.05 - .5 * t) * rng.uniform(.55, 1.1); P, An = curve(M[j], A[j] + sg * rng.uniform(.5, 1.2), L, -sg * .4 + rng.normal(0, .4), 8, rng, .02, rng.uniform(-.2, .3)); tube(P, .005, .0025, WOOD['fine'], 4); z = rng.uniform(.65, 1.3)
        fur(V, F, C, P, An, .030, 110 * L / W * 2, b, rng, np.array(col) * z, .0036, (.3, .8))
        for k in range(1, 8):
            for s2 in (-1, 1):
                if rng.random() < .22: continue
                l2 = L * .46 * (1 - k / 10) * rng.uniform(.5, 1.25); Q, An2 = curve(P[k], An[k] + s2 * rng.uniform(.5, .9), l2, 0, 4, rng, .02, rng.uniform(-.08, .12)); fur(V, F, C, Q, An2, .024, 200 * l2 / W * 1.8, b, rng, np.array(col) * z * rng.uniform(.8, 1.25), .0034, (.3, .8))
    B['wood'].add(np.array(V), np.array(F), None, np.array(C), .5)


def pine(name, rng):
    """Pine: bottle brushes of long needles at the ends of crooked twigs."""
    x0, y0, x1, y1 = b = cellbox(name); W, H = x1 - x0, y1 - y0; V, F, C = [], [], []
    M, A = curve([(x0 + x1) / 2, y0, 0], np.pi / 2, H * .5, .2, 8, rng, .06); tube(M, .014, .008, WOOD['fine'])
    for i in range(13):
        t = (i + .5) / 13; j = int(t * 7.9); sg = 1 if i % 2 else -1; L = W * rng.uniform(.24, .46); P, An = curve(M[j], A[j] + sg * (1.35 - 1.1 * t) * rng.uniform(.7, 1.1), L, sg * -.5, 7, rng, .05, rng.uniform(-.1, .25)); tube(P, .007, .005, WOOD['fine'], 5)
        fur(V, F, C, P[3:], An[3:], .115, 170, b, rng, np.array((.062, .092, .060)) * rng.uniform(.75, 1.2), .0034, (.15, 1.3))
    B['wood'].add(np.array(V), np.array(F), None, np.array(C), .5)


def ball(c, r, rng, col=(.20, .135, .07)):
    """Bristly seed ball of a plane tree."""
    n = 700; i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i; D = np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]; E = np.cross(D, [.3, .5, .8]); E /= np.linalg.norm(E, axis=1)[:, None]; G = np.cross(D, E); k = r * rng.uniform(.82, 1.12, n)[:, None]
    V = np.vstack([c + D * r * .55 + E * r * .12, c + D * r * .55 - E * r * .06 + G * r * .1, c + D * r * .55 - E * r * .06 - G * r * .1, c + D * k]); a = np.arange(n); F = np.vstack([np.c_[a, a + n, a + 3 * n], np.c_[a + n, a + 2 * n, a + 3 * n], np.c_[a + 2 * n, a, a + 3 * n]]); t = np.exp(rng.normal(0, .25, n))[:, None]; B['wood'].add(V, F, None, np.vstack([np.ones((3 * n, 1)) * .55, t * 1.35]) * np.array(col))


def balls(name, rng):
    x, y, w, h = CELLS[name]
    for i in range(4):
        cx, top = x + (i + .5) * w / 4, ROWS - y - .02; yy = top; p = [np.array([cx, top, 0])]; k = [3, 2, 4, 1][i]; drop = [.27, .36, .215, .6][i]
        for j in range(k): yy -= drop * rng.uniform(.85, 1.08); q = np.array([cx + rng.normal(0, .018), yy, rng.normal(0, .02)]); tube([p[-1], (p[-1] + q) / 2 + [rng.normal(0, .012), 0, 0], q], .0058, .0052, (.15, .115, .065), 5); p.append(q)
        for q in p[1:]: ball(q, .058 * rng.uniform(.92, 1.12), rng)


def carpet(name, rng):
    """Leaves on the ground, seen from above: single ones all over the cell, a few on top of each other. The shader brings the colour and takes them away one by one."""
    x0, y0, x1, y1 = b = cellbox(name); tints = ((1, 1, 1), (1.6, 1.6, 1.6), (1.25, 1.25, 1.25), (.75, .75, .75))
    for i in range(150):
        q = rng.uniform((x0, y0), (x1, y1)); leaf('plane', np.array([q[0], q[1], .02 + .0004 * i]), rng.uniform(0, TAU), rng.uniform(.055, .09), rng, .2, .2, tints[rng.integers(4)], box=b, skin='dead-plane', droop=.2, fold=.25)


def material(name, kind=None, dead=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new
    out, col, dif, mix, trn = N('ShaderNodeOutputMaterial'), N('ShaderNodeVertexColor'), N('ShaderNodeBsdfDiffuse'), N('ShaderNodeMixShader'), N('ShaderNodeBsdfTranslucent'); col.layer_name = 'col'; c = col.outputs[0]
    if kind:
        a = blade(kind, seed=len(name) * 7, dead=dead); h, w, _ = a.shape; im = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True); im.pixels.foreach_set(np.dstack([a, np.ones((h, w))]).astype('f').ravel()); im.pack()
        tx, mul = N('ShaderNodeTexImage'), N('ShaderNodeMix'); tx.image = im; tx.interpolation = 'Cubic'; mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.clamp_result = False; mul.inputs[0].default_value = 1; L(tx.outputs[0], mul.inputs[6]); L(c, mul.inputs[7]); c = mul.outputs[2]
        if not dead:  # the underside is paler and greyer
            pale, geo = N('ShaderNodeMix'), N('ShaderNodeNewGeometry'); pale.data_type = 'RGBA'; pale.blend_type = 'MULTIPLY'; pale.clamp_result = False; L(geo.outputs['Backfacing'], pale.inputs[0]); L(c, pale.inputs[6]); pale.inputs[7].default_value = (1.75, 1.5, 2.1, 1); c = pale.outputs[2]
    L(c, dif.inputs[0]); L(c, trn.inputs[0]); mix.inputs[0].default_value = .22 if kind and not dead else 0; L(dif.outputs[0], mix.inputs[1]); L(trn.outputs[0], mix.inputs[2]); L(mix.outputs[0], out.inputs[0]); return m


def plain(which):
    """Glows with its own direction or its own number: read back as data."""
    m = bpy.data.materials.new(which); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new; out, em = N('ShaderNodeOutputMaterial'), N('ShaderNodeEmission'); L(em.outputs[0], out.inputs[0])
    if which == 'i': c = N('ShaderNodeVertexColor'); c.layer_name = 'id'; L(c.outputs[0], em.inputs[0]); return m
    g, a = N('ShaderNodeNewGeometry'), N('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = a.inputs[2].default_value = (.5, .5, .5); L(g.outputs['Normal'], a.inputs[0]); L(a.outputs[0], em.inputs[0]); return m


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r = lambda n: np.random.default_rng(n)
    spray('planeA', 'plane', .150, 13, r(11), wood='plane', gap=.34, holes=.2, twiggy=.006); spray('planeB', 'plane', .086, 18, r(29), wood='plane', up=1.12, gap=.34, twiggy=.004, holes=.22); spray('planeS', 'plane', .155, 6, r(41), wood='plane', gap=.55, depth=.2, holes=.3)
    spray('limeA', 'lime', .062, 11, r(5), stalk=.5, gap=.34, depth=.2, twiggy=.005, holes=.22); spray('limeB', 'lime', .036, 16, r(8), stalk=.5, gap=.3, depth=.2, twiggy=.004, holes=.2); spray('limeS', 'lime', .125, 6, r(15), stalk=.5, gap=.55, depth=.2, holes=.3)
    pinnate('ash', r(31)); spray('oak', 'oak', .145, 7, r(7), stalk=.08, gap=.42, wood='fine', depth=.2, holes=.32); spray('birch', 'birch', .098, 8, r(3), stalk=.4, gap=.62, wood='fine', depth=.2, holes=.33); spray('cherry', 'cherry', .150, 7, r(17), stalk=.16, gap=.42, wood='cherry', depth=.2, holes=.3); blossom('blossom', r(23))
    clump('clump', 'plane', .040, 3000, r(2)); clump('clumpB', 'lime', .034, 4300, r(52)); needles('needles', r(4)); pine('pine', r(10)); balls('balls', r(6)); carpet('carpet', r(9)); spray('buds', 'plane', .034, 10, r(61), wood='plane', gap=1.5, stalk=.5, depth=.2, holes=.2, twiggy=.005)
    for k, b in B.items(): b.build(k, material(k, None if k == 'wood' else k.replace('dead-', ''), k.startswith('dead')))
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = COLS; co = bpy.data.objects.new('cam', cam); co.location = (COLS / 2, ROWS / 2, 20); s.collection.objects.link(co); s.camera = co
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; t = w.node_tree; N, L = t.nodes.new, t.links.new; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); g, d, mr = N('ShaderNodeNewGeometry'), N('ShaderNodeVectorMath'), N('ShaderNodeMapRange'); d.operation = 'DOT_PRODUCT'; d.inputs[1].default_value = (.32, -.62, -.72)
    L(g.outputs['Incoming'], d.inputs[0]); L(d.outputs['Value'], mr.inputs[0]); mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[3].default_value, mr.inputs[4].default_value = -.4, 1, .55, 1.75; L(mr.outputs[0], bg.inputs[1]); bg.inputs[0].default_value = (1, 1, 1, 1)
    s.render.engine = 'CYCLES'; s.cycles.use_denoising = False; s.cycles.max_bounces = 3; s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; s.cycles.use_adaptive_sampling = False; s.render.threads_mode = 'FIXED'; s.render.threads = 6
    s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = COLS * 256, ROWS * 256, PCT; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    for tag, samples, width, view in (('', SPP, 1.15, 'Standard'), ('-n', 8, .8, 'Raw'), ('-i', 8, .5, 'Raw')):
        if tag:
            m = plain(tag[1:])
            for o in s.collection.objects:
                if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(m)
        s.cycles.samples, s.cycles.filter_width, s.view_settings.view_transform, s.render.filepath = samples, width, view, OUT.replace('.png', tag + '.png'); bpy.ops.render.render(write_still=True)


main()
