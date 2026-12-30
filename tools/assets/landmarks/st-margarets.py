"""St Margaret's Church, Westminster, as seen in 2026. OSGB origin on the nave, 4.7 m OD.
Plan from OSM w54486345, turned 2.27 degrees: nave and aisles 41.2 x 21.5 m, the tower 8.2 m
square at the north-west corner, a west porch of three arches. Heights from the 1 m laser:
aisle parapet 10.5, nave parapet 15.6, tower parapet 27.5, corner pinnacles 32.8. Portland facing,
Perpendicular windows, the blue and gilt dials of the tower and its lead lantern.
"""
from lib import *

site = Site('st-margarets', "St Margaret's Church", 530125.6, 179545.4, replaces=['w54486345'], radius=45)
P, B, L, G, D, M = 'stone-portland', 'stone-bath', 'lead', 'glass-window', 'stone-dark', 'iron-black'
LOW, SIDES = -2.4, (-1, 1)
LV = [0]
DICE = random.Random(5)


def bx(k, mat, x, w, y0, y1, z0, z1, skip='bottom', bevel=0.):
    k.box(mat, (x - w / 2, x + w / 2), (y0, y1), (z0, z1), skip=skip, bevel=bevel)



def crown(w, rise):
    a = w / 2; R = (a * a + rise * rise) / (2 * rise) if rise < a else (a * a + rise * rise) / (2 * a)
    return lambda x: sqrt(max(0., R * R - (abs(x) + R - a) ** 2))


def band(k, path, z, h, out, closed=True):
    if k.shows(out): k.sweep(P, path, [(0, z), (out, z + h * .45), (0, z + h)], closed=closed, caps=False)


def gothic(x, z, w, h, rise=None, fill=G, lit=1., reveal=.55, hood=0, **kw):
    return Window(x, z, w, h, 'pointed', rise if rise else .87 * w, reveal=reveal, fill=fill, frame=None, bars=(1, 1), surround=0 if LV[0] else .2, proud=.1, hood=0 if LV[0] else hood, lit=lit * (.6 + .8 * DICE.random()), **kw)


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


def panels(k, x0, x1, z0, z1, n, y=0., head=True, crock=True, t=.08, out=.13):
    """Blind upright panelling between two strings: ribs, pointed heads, crocketed gablets over them."""
    if k.lod == 2: return
    p = (x1 - x0) / n
    if k.lod == 0:
        with k.shade(.62): k.plate(P, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, z0), y=y - k.air)
        if z1 - z0 > p * .9 + .3 and p > t * 4:
            for i in range(n): k.box(P, (x0 + p * i + t * 1.7, x0 + p * (i + 1) - t * 1.7), (y - .03, y), (z0 + .1, z1 - p * .9), skip='back')
    if k.lod:
        if z1 - z0 > 1.5:
            with k.shade(.62): k.plate(P, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, z0), y=y - k.air)
            for i in range(1, n, 2 if n > 4 else 1): k.box(P, (x0 + p * i - t * 1.4, x0 + p * i + t * 1.4), (y - out, y), (z0, z1), skip='back top bottom left right')
        return
    for i in range(n + 1): k.box(P, (x0 + p * i - t, x0 + p * i + t), (y - out, y), (z0, z1), skip='back top bottom')
    if not head: return
    for i in range(n):
        c = x0 + p * (i + .5)
        k.trim(P, [(c + a, z1 - p * 1.05 + b) for a, b in head_curve(p, 'pointed', p * .8, 3)[0]], [(-.06, 0), (-.05, out), (.05, out), (.06, 0)], y, caps=False)
        if crock:
            k.extrude(P, [(c - p * .3, z1 - p * .25), (c + p * .3, z1 - p * .25), (c, z1 + p * .55)], (y - out * 1.25, y))
            k.box(P, (c - .05, c + .05), (y - out * 1.3, y), (z1 + p * .3, z1 + p * .85), skip='back')


def niche(k, x, z, w, h, y=0., statue=True):
    """Canopied niche with a figure."""
    if k.lod == 2: return
    with k.shade(.32): k.plate(P, arch(w, h, 'pointed', n=3, x=x, z=z), y=y - k.air)
    if k.lod:
        return
    k.extrude(P, [(x - w * .62, z + h * .8), (x + w * .62, z + h * .8), (x, z + h * 1.32)], (y - .3, y))
    for s in SIDES: k.box(P, (x + s * w * .6 - .06, x + s * w * .6 + .06), (y - .24, y), (z - .1, z + h * .95), skip='back')
    bx(k, P, x, w * 1.05, y - .36, y, z - .32, z, skip='back')
    if statue: figure(k, P, x, y - .16, z, h * .8, w * .3)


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



def louvres(k, o, z0, z1, y):
    p = .62; n = int((z1 - z0) / p)
    with k.shade(.75):
        for i in range(n): k.quad(P, *[(o.x + s * o.w / 2 * .98, y - d, z0 + p * i + h) for s, d, h in ((-1, .3, .05), (1, .3, .05), (1, .02, .42), (-1, .02, .42))])


def build(k):
    LV[0] = k.lod
    yaw = 2.27
    with k.at(0, 0, yaw=yaw):
        # nave and aisles: x -20.7..20.5, y -10.8..10.8
        for y0, y1, z in ((-10.7, -4.6, 9.6), (4.6, 10.8, 9.6)):
            k.floor(L, [(-20.7, y0), (20.7, y0), (20.7, y1), (-20.7, y1)], z=z)
        for s in SIDES:
            with k.at(yaw=0 if s < 0 else 180):
                with k.piece() as bay:
                    o = gothic(0, 3, 3.3, 5.4, rise=1.6, reveal=.4, lit=.3); k.wall(P, [(-2.95, LOW), (2.95, LOW), (2.95, 9.4), (-2.95, 9.4)], [o]); tracery(k, o, 3, (), 'perp')
                    c = gothic(0, 10.7, 3.1, 3, rise=1.2, reveal=.35, lit=.3); k.wall(P, [(-2.95, 9), (2.95, 9), (2.95, 14.6), (-2.95, 14.6)], [c], y=6.1); tracery(k, c, 3, (), 'perp', y=6.45)
                    bx(k, P, -2.95, .8, -.9, 0, LOW, 7.8, skip='bottom back')
                k.stamp(bay, [(-17.7 + 5.9 * i, -10.7, 0) for i in range(7)])
                band(k, [(-20.7, -10.7), (20.7, -10.7)], 9.1, .35, .25, closed=False); battlement(k, [(-20.7, -10.7), (20.7, -10.7)], 9.4, 1.1); battlement(k, [(-20.7, -4.6), (20.7, -4.6)], 14.5, 1.1)
        k.floor(L, [(-20.7, -4.7), (20.7, -4.7), (20.7, 4.7), (-20.7, 4.7)], z=14.9)
        for x, yaw2 in ((-20.7, -90), (20.7, 90)):
            with k.at(x, 0, yaw=yaw2):
                o = gothic(0, 5.4, 6.4, 8, rise=3, reveal=.5, lit=.2); sides = [gothic(d, 3, 3.2, 5.2, rise=1.6, reveal=.4, lit=.4) for d in (-7.7, 7.7)]
                k.wall(P, [(-10.75, LOW), (10.75, LOW), (10.75, 9.5), (4.7, 9.5), (4.7, 14.6), (0, 16.2), (-4.7, 14.6), (-4.7, 9.5), (-10.75, 9.5)], [o, *sides])
                tracery(k, o, 5, (9.2,), 'perp'); [tracery(k, q, 3, (), 'perp') for q in sides]
                k.trim(P, [(4.7, 14.6), (0, 16.2), (-4.7, 14.6)], [(-.05, -.5), (-.05, .2), (.7, .2), (.7, -.5), (-.05, -.5)])
                if k.lod < 2:
                    for d in (-10.4, -4.7, 4.7, 10.4): bx(k, P, d, .9, -.8, .2, LOW, 10 if abs(d) > 5 else 15, skip='bottom'); k.pinnacle(P, .75, 3.2, d, -.2, 10 if abs(d) > 5 else 15)
        # west porch with three open arches
        with k.at(-24.9, 0, yaw=-90):
            k.wall(P, [(-4.2, LOW), (4.2, LOW), (4.2, 5.4), (-4.2, 5.4)], [Window(d, -.2, 1.9, 4, 'pointed', 1.2, reveal=.5, fill=None, frame=None, bars=(1, 1), surround=.16, proud=.08) for d in (-2.6, 0, 2.6)])
            with k.shade(.35): k.plate(P, rect(8.3, 5.2, 0, -.5), y=2.6)
            for d in SIDES: k.box(P, (d * 4.2 - .15, d * 4.2 + .15), (0, 4.4), (LOW, 5.4), skip='bottom')
            k.floor(L, [(-4.2, 0), (4.2, 0), (4.2, 4.4), (-4.2, 4.4)], z=5.4); battlement(k, [(-4.2, 0), (4.2, 0)], 5.3, 1, gap=.8)
    # the tower, turned the same way, against the north-west corner
    with k.at(-19.2, 14.2, yaw=yaw):
        h = 4.1; sq = rect(2 * h, 2 * h, 0, -h)
        for i, w in k.edges(sq):
            os = [Window(w / 2, 3.6, 1.7, 2.1, 'pointed', 1, reveal=.4, fill=M, frame=None, bars=(1, 1), surround=.2, sooty=.4), Window(w / 2, 9, 1.4, 1.9, 'pointed', .9, reveal=.4, fill=M, frame=None, bars=(1, 1), surround=.18, sooty=.4),
                  gothic(w / 2, 17.8, 2.6, 6, rise=1.7, fill=M, reveal=.5, sooty=.3)]
            k.wall(P, [(0, LOW), (w, LOW), (w, 26), (0, 26)], os); tracery(k, os[2], 3, (20.6,), 'perp')
            if k.lod == 0: louvres(k, os[2], 17.9, 22.2, .5)
            if k.lod < 2:
                with k.tint('#2f6fa8'), k.shade(.9): k.plate('paint', ring(w / 2, 14.3, .95, k.pick(20, 10, 8)), y=-.06)
                with k.shade(.95): k.trim('gilt', ring(w / 2, 14.3, .92, k.pick(20, 10, 8)), [(-.05, 0), (-.05, .1), (.07, .1), (.07, 0)], closed=True)
                for x in (.75, w - .75): bx(k, P, x, 1.5, -.35, .1, LOW, 25.6, skip='bottom back')
        for z in (3, 7.7, 12.4, 16.6): band(k, offset(sq, .3), z, .35, .22)
        band(k, offset(sq, .3), 25.5, .5, .4); battlement(k, offset(sq, .3), 26, 1.5, closed=True, gap=.9); k.floor(L, sq, z=26)
        for a in SIDES:
            for b in SIDES: bx(k, P, a * 3.85, 1.2, b * 3.85 - .6, b * 3.85 + .6, 25.9, 28.4); k.lathe(P, [(.62, 28.3), (.12, 32.1), (.24, 32.4), (0, 32.8)], a * 3.85, b * 3.85, n=4)
        k.lathe(L, [(1.1, 26), (1.1, 28.6), (1.35, 28.8), (.5, 30), (.1, 31)], n=k.pick(8, 6, 4)); k.tube(P if False else 'iron-black', [(0, 0, 30.8), (0, 0, 38)], .07, n=4)
    if k.lod: return
    for x, y, aim in ((-40, -4, (-21, 0, 8)), (-24, 30, (-19, 14, 18)), (-34, 14, (-19, 14, 18)), (0, 26, (0, 11, 6)), (14, 26, (14, 11, 6))): k.flood(x, y, .5, aim, 3400, 15000)


export(site, build, 'Church and tower. 2026.')
