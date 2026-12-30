"""Gothic parts shared by several landmarks: traceried windows, string courses, battlements, buttresses, figures.
`from lib import *; from gothic import *`, then call `level(k)` first thing in build(k): helpers without a kit need the level."""
from lib import *

P, G = 'stone-portland', 'glass-window'
SIDES = (-1, 1)
LV = [0]


def level(k): LV[0] = k.lod


def bx(k, mat, x, w, y0, y1, z0, z1, skip='bottom', bevel=0.):
    k.box(mat, (x - w / 2, x + w / 2), (y0, y1), (z0, z1), skip=skip, bevel=bevel)


def band(k, path, z, h, out, closed=True, mat=P):
    """A string course: two sloping faces are enough at this size."""
    if k.shows(out * (1 if k.lod == 0 else .6)): k.sweep(mat, path, [(0, z), (out, z + h * .35), (out, z + h * .6), (0, z + h)] if out > .3 and k.lod == 0 else [(0, z), (out, z + h * .45), (0, z + h)], closed=closed, caps=False)


def crown(w, rise):
    a = w / 2; R = (a * a + rise * rise) / (2 * rise) if rise < a else (a * a + rise * rise) / (2 * a)
    return lambda x: sqrt(max(0., R * R - (abs(x) + R - a) ** 2))


def dark(dice=random.Random(3)):
    """A number for a window that stays unlit, never the same twice."""
    return .4 + .58 * dice.random()


def gothic(x, z, w, h, rise=None, fill=G, lit=1., reveal=.55, hood=0, **kw):
    return Window(x, z, w, h, 'pointed', rise if rise else .87 * w, reveal=reveal, fill=fill, frame=None, bars=(1, 1), surround=0 if LV[0] else .2, proud=.1, hood=0 if LV[0] else hood,
                  lit=dark() if lit == 1 else lit, **kw)


def ring(x, z, r, n=12):
    return [(x + r * cos(2 * pi * i / n), z + r * sin(2 * pi * i / n)) for i in range(n)]


def foil(x, z, r, leaves=4, n=2):
    """Outline of a foiled circle, anticlockwise."""
    q = []
    for i in range(leaves):
        a = 2 * pi * i / leaves + pi / 2; c = r * .52
        for t in np.linspace(-1.75, 1.75, n * 2 if n < 3 else 5):
            q.append((x + c * cos(a) + r * .48 * cos(a + t), z + c * sin(a) + r * .48 * sin(a + t)))
    return q


BAR = [(-.07, 0), (-.05, .13), (.05, .13), (.07, 0)]


def tracery(k, o, lights, tiers=(), kind='perp', mat=P, y=None):
    """Stone bars in an opening made by `gothic`. kind: perp (upright panels) or geo (lights under foiled circles)."""
    if k.lod == 2: return
    y = o.reveal if y is None else y; f = crown(o.w, o.rise); spring = o.z + o.h - o.rise; p = o.w / lights; t = .065 if k.lod == 0 else .1
    for i in range(1, lights):
        x = o.x - o.w / 2 + p * i
        top = spring + f(x - o.x) - .05 if kind == 'perp' else spring + (p * .55 if lights > 2 else p * .35)
        k.box(mat, (x - t, x + t), (y - .15, y), (o.z, top), skip='back top bottom left right' if k.lod else 'back top bottom')
    for z in tiers if k.lod == 0 else tiers[1:2]: k.box(mat, (o.x - o.w / 2, o.x + o.w / 2), (y - .14, y), (z - .07, z + .07), skip='back left right')
    if k.lod: return
    heads = [spring - .15] + [z - p * .75 for z in tiers]
    if kind == 'geo': heads = [spring - .1]
    for z in heads:
        for i in range(lights):
            c = o.x - o.w / 2 + p * (i + .5)
            if kind == 'perp' and z + p * .8 > spring + f(abs(c - o.x) + p / 2) and z >= spring - .2: continue
            k.trim(mat, [(c + a, z + b) for a, b in head_curve(p, 'pointed', p * .72, 3)[0]], BAR, y, caps=False)
    if kind == 'geo':
        r = o.w * (.24 if lights < 4 else .27); c = spring + o.rise - r * 1.42
        k.trim(mat, ring(o.x, c, r, 14), BAR, y, closed=True); k.trim(mat, foil(o.x, c, r * .92, 4 if lights < 4 else 6, 3), [(-.05, 0), (-.05, .1), (.05, .1), (.05, 0)], y, closed=True)


def figure(k, mat, x, y, z, h, r):
    k.lathe(mat, [(r, 0), (r * .8, h * .3), (r * .95, h * .62), (r * .85, h * .76), (r * .32, h * .84), (r * .36, h * .93), (0, h)], x, y, z, n=k.pick(7, 5, 4))


def battlement(k, path, z, h=1.25, closed=False, mat=P, t=.42, gap=1.5):
    """Embattled parapet along a plan path, its wall `t` thick inside the path."""
    p = np.asarray(path, float)
    pts = list(range(len(p))) if closed else list(range(len(p) - 1))
    for i in pts:
        a, b = p[i], p[(i + 1) % len(p)]; w = float(np.hypot(*(b - a)))
        if w < .5: continue
        with k.on(a, b):
            k.box(mat, (0, w), (0, t), (z, z + h * (.55 if k.lod < 2 else .8)), skip='bottom left right')
            if k.lod < 2:
                n = max(1, round(w / gap / (2 if k.lod == 0 else 3))); s = w / n
                for j in range(n): k.box(mat, (s * (j + .24), s * (j + .76)), (0, t), (z + h * .54, z + h), skip='bottom' if k.lod == 0 else 'bottom left right')
            if k.lod == 0: k.box(mat, (0, w), (-.12, .0), (z - .12, z + .06), skip='left right back')


def flyer(k, y0, y1, z0, z1, t, arc, over=.55):
    """A flying buttress in the plane x = 0 rising from (y0, z0) to (y1, z1) in the (x, z) of a turned frame."""
    n = k.pick(6, 3, 1); under = [(y0 + (y1 - y0) * i / n, z0 - over + (z1 - z0) * i / n - arc * (1 - sin(pi / 2 * i / n)) * (1 if arc else 0)) for i in range(n + 1)]
    top = [(y1, z1), (y0, z0)]
    if k.lod == 2: return
    q = under + top
    k.extrude(P, q if area(np.array(q)) > 0 else q[::-1], (-t / 2, t / 2), skip='')




__all__ = [n for n in dir() if not n.startswith('_')]
