"""Sculpture for the landmarks: lumps and limbs melted into one skin. `from figures import *`."""
import bpy
import numpy as np
from math import cos, pi, radians, sin, sqrt
from mathutils import Euler

_kept = {}


def ball(c, r, turn=(0, 0, 0)):
    """An ellipsoid at c with radii r, turned (degrees about x, y, z)."""
    r = (r, r, r) if np.ndim(r) == 0 else r; n, m = 14, 9
    p = [(cos(2 * pi * i / n) * sin(pi * j / m), sin(2 * pi * i / n) * sin(pi * j / m), cos(pi * j / m)) for j in range(1, m) for i in range(n)] + [(0, 0, 1), (0, 0, -1)]
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m - 2) for i in range(n)]
    t, b = len(p) - 2, len(p) - 1; f += [(t, i, (i + 1) % n) for i in range(n)] + [(b, (m - 2) * n + (i + 1) % n, (m - 2) * n + i) for i in range(n)]
    R = np.array(Euler([radians(a) for a in turn]).to_matrix()); return (np.array(p) * r) @ R.T + np.array(c, float), f


def limb(pts, radii, n=10):
    """A tapering tube with round ends through pts."""
    pts = np.array(pts, float); radii = [radii] * len(pts) if np.ndim(radii) == 0 else radii; out = []
    for p, r in zip(pts, radii): out.append(ball(p, r))
    v, f = [], []
    for a, b, ra, rb in zip(pts, pts[1:], radii, radii[1:]):
        d = b - a; L = np.linalg.norm(d)
        if L < 1e-6: continue
        d = d / L; s = np.cross(d, (0, 0, 1.) if abs(d[2]) < .9 else (1., 0, 0)); s /= np.linalg.norm(s); t = np.cross(d, s); o = len(v)
        for c, r in ((a, ra), (b, rb)): v += [c + r * (cos(2 * pi * i / n) * s + sin(2 * pi * i / n) * t) for i in range(n)]
        f += [(o + i, o + (i + 1) % n, o + n + (i + 1) % n, o + n + i) for i in range(n)] + [tuple(o + i for i in reversed(range(n))), tuple(o + n + i for i in range(n))]
    return [*out, (np.array(v), f)]


def lump(*parts):
    """Flattens balls and limbs into one list."""
    q = []
    for p in parts: q += lump(*p) if isinstance(p, list) else [p]
    return q


def turned(parts, at=(0, 0, 0), yaw=0, scale=1., mirror=False):
    a = radians(yaw); R = np.array([[cos(a), -sin(a), 0], [sin(a), cos(a), 0], [0, 0, 1]]) * scale
    if mirror: R = R @ np.diag((-1, 1, 1))
    return [(v @ R.T + np.array(at, float), [tuple(reversed(q)) for q in f] if mirror else f) for v, f in lump(parts)]


def sculpt(k, mat, name, parts, fine=.04, tris=(8000, 1800, 260), smooth=3):
    """Melts the parts together and draws them in the current frame. The same name is worked out once a level."""
    key = (name, k.lod)
    if key not in _kept:
        parts = lump(parts() if callable(parts) else parts); v, f = [], []
        for p, q in parts: o = len(v); v += [tuple(x) for x in p]; f += [tuple(i + o for i in t) for t in q]
        me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = fine * (1, 1.6, 3)[k.lod]
        s = ob.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = max(1, smooth - k.lod)
        bpy.context.view_layer.update(); n = len(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) * 2
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1., tris[k.lod] / max(1, n)); bpy.context.view_layer.update()
        me2 = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); _kept[key] = ([tuple(x.co) for x in me2.vertices], [tuple(q.vertices) for q in me2.polygons])
        bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    k.mesh(mat, *_kept[key], angle=80)


# ---------------------------------------------------------------- people and animals, facing -y, standing on z = 0

def horse(rear=0., lead=1, neck=0., bend=0.):
    """About 2.5 m to the poll. rear tips it back on its haunches (degrees); lead picks the raised foreleg (0 for none); neck arches it down."""
    body = [ball((0, 0, 1.5), (.37, .92, .43)), ball((0, -.68, 1.52), (.36, .4, .47)), ball((0, .68, 1.57), (.41, .48, .46)), ball((0, .1, 1.35), (.33, .6, .32))]
    body += limb([(0, -.72, 1.66), (bend * .3, -1.06, 2.02), (bend * .7, -1.24, 2.34 - neck * .1)], (.38, .29, .2)) + [ball((bend * .3, -.92, 2.16), (.075, .32, .42), (35, 0, 0)), ball((bend * .5, -1.1, 2.42 - neck * .1), (.07, .2, .22), (30, 0, 0))]
    body += limb([(bend * .8, -1.28, 2.4 - neck * .1), (bend * 1.2, -1.5, 2.2 - neck * .2), (bend * 1.4, -1.7, 1.95 - neck * .25)], (.2, .16, .115)) + [ball((bend * .85, -1.36, 2.22 - neck * .12), (.13, .2, .17))] + [ball((bend * .8 + s * .09, -1.18, 2.64 - neck * .1), (.04, .045, .12)) for s in (-1, 1)]
    body += limb([(0, 1.12, 1.78), (0, 1.38, 1.6), (.05, 1.45, 1.1), (.08, 1.36, .7)], (.1, .13, .14, .05))
    fore, hind = [], []
    for s in (-1, 1):
        x = s * .2; up = rear > 5 or s == lead
        body += [ball((x, -.66, 1.3), (.17, .24, .38))]
        fore += limb([(x, -.72, 1.25), (x, -1.12 - .12 * (s == lead), 1.2 + .1 * (s == lead)), (x, -1.16, .82), (x, -1.0, .66)], (.14, .095, .068, .075)) if up else limb([(x, -.72, 1.2), (x, -.76, .72), (x, -.76, .3), (x, -.82, .07)], (.14, .085, .062, .095))
        d = .16 * s * (1 if lead else 0)
        hind += [ball((s * .22, .72, 1.3), (.2, .34, .42))] + limb([(s * .22, .74 + d * .5, 1.08), (s * .22, .7 + d, .86), (s * .22, .96 + d, .6), (s * .22, .88 + d, .28), (s * .22, .82 + d, .07)], (.2, .12, .085, .065, .095))
    parts = lump(body, fore)
    if rear:
        a = radians(-rear); c, q = cos(a), sin(a); hip = np.array((0, .72, 1.3)); R = np.array([[1, 0, 0], [0, c, -q], [0, q, c]]); parts = [((v - hip) @ R.T + hip, f) for v, f in parts]
    return parts + lump(hind)


def person(h=1.8, robe=True, arms=(None, None), sit=0., turn=0, helmet=False):
    """A standing or seated figure h high. arms are end points for the right and left hand at h = 1.8, or None to hang."""
    s = h / 1.8; q = []
    if sit:
        q += limb([(-.12, .05, .72), (-.15, -.42, .68), (-.15, -.44, .08)], (.17, .13, .1)) + limb([(.12, .05, .72), (.15, -.46, .7), (.16, -.42, .08)], (.17, .13, .1)); z = .72
        if robe: q += [ball((0, -.25, .55), (.3, .34, .3)), ball((0, -.36, .25), (.29, .2, .3))]
    elif robe: q += limb([(0, 0, .02), (0, 0, .5), (0, .02, .95)], (.25, .23, .19)); z = .95
    else:
        for d in (-1, 1): q += limb([(d * .1, 0, .95), (d * .12, -.03 * d, .5), (d * .13, .02, .08)], (.13, .09, .075)) + [ball((d * .13, -.07, .05), (.06, .14, .05))]
        z = .95
    z -= .95; q += [ball((0, 0, 1.0 + z), (.19, .15, .18)), ball((0, 0, 1.3 + z), (.21, .15, .25)), ball((0, -.01, 1.5 + z), (.065, .065, .1)), ball((0, -.02, 1.67 + z), (.095, .11, .13))]
    if helmet: q += [ball((0, 0, 1.76 + z), (.12, .15, .09)), ball((0, .06, 1.85 + z), (.03, .16, .07))]
    for d, a in zip((-1, 1), arms):
        a = a or (d * .3, -.04, .85); e = (d * (.26 + .04), (a[1] * .4), (1.42 + z + a[2]) / 2 - (.08 if a[2] < 1.4 else 0)); q += limb([(d * .2, 0, 1.42 + z), ((e[0] + a[0]) / 2, e[1], e[2]), a], (.085, .065, .05))
    return turned(q, scale=s, yaw=turn)


def wing(side, span=1.6, rise=1.8, z=1.45):
    """One raised wing from the shoulder of a 1.8 m figure."""
    q = limb([(side * .08, .14, z), (side * span * .35, .3, z + rise * .35), (side * span * .62, .36, z + rise)], (.1, .085, .03))
    q += [ball((side * span * (.2 + .13 * i), .24 + .04 * i, z + rise * (.12 + .22 * i)), (.34 - .03 * i, .05, .42), (0, side * (32 + 6 * i), 0)) for i in range(4)]
    for i in range(11):
        t = i / 10; a = np.array((side * span * (.12 + .5 * t), .2 + .16 * t, z + rise * (.05 + .9 * t))); b = a + np.array((side * span * (.32 + .1 * t), .05, -.42 + .62 * t)) * (1 + .15 * t)
        q += limb([a, (a + b) / 2, b], (.1, .1, .05), n=6)
    return q


def weather(k, **by):
    """Last thing in build(k): how dark each material stands in London air, by its name with _ for -: weather(k, stone_portland=.7)."""
    for part in k.parts.values():
        for c in part:
            f = by.get(c['mat'].replace('-', '_'))
            if f: c['c'][:, 3] *= f
