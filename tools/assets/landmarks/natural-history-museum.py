"""The Natural History Museum (Alfred Waterhouse, 1881): the Romanesque front in buff and blue-grey terracotta on Cromwell Road, its two entrance towers,
two wings of eleven bays and the end pavilions; behind it the later wings in plain masses, and the Portland stone front of the old Geological Museum.
Origin at the foot of the entrance towers, 6.8 m OD, the ground beside the wings; the forecourt lies 1.9 higher and the doors 4.4. Turned 8.3 degrees, plan from the map
(w24436446). Heights from the laser (gable 32.3, tower tops 55, pavilion roofs 48.4, wing roofs 26.7, dormers 23.8, bays 6.455 m) and a photograph square to the front.
"""
from lib import *
from figures import *
from mass import house, panes

site = Site('natural-history-museum', 'Natural History Museum', 526688.7, 179018.3, 6.8, replaces=['w24436446', 'w24436429'], radius=190)
S, D, SL, L, GR, P = 'stone-portland', 'iron-black', 'slate', 'lead', 'stone-granite', 'stone-portland'
BUFF, BLUE, DEEP = '#dcc6a4', '#939a9d', '#b4966c'
YAW = 8.3
WING, BAY = 8.0, 71.0 / 11                                             # the front of the wings lies this far back
LAND, FORE = 4.45, 1.95


def _arches(self, o):
    """Fewer steps round each of the three hundred arches than the kit takes."""
    return arch(o.w, o.h, o.head, o.rise, self.pick(4 if o.w < 1.6 else 7, 2 if o.w < 1.6 else 4, 1), o.x, o.z)


_window = Kit.window


def _glazed(self, mat, o, y=0.):
    """Iron bars as flat strips, a tenth of the kit's price; the frame is lost in the shadow of the reveal anyway."""
    flat = self.lod == 0 and o.frame == 'iron-painted' and (not o.surround or not o.reveal)
    if not flat: _window(self, mat, o, y); return
    keep, o.frame = o.frame, None; _window(self, mat, o, y); o.frame = keep; f = y + o.reveal - .025; spring = o.z + o.h - (o.w / 2 if o.head == 'round' else 0)
    with self.tint(o.tint or '#33302c'):
        for i in range(1, o.bars[0]): self.plate(keep, rect(o.bar * 1.5, o.h - .06, o.x - o.w / 2 + o.w * i / o.bars[0], o.z), y=f)
        for i in range(1, o.bars[1]):
            c = o.z + o.h * i / o.bars[1]
            if c <= spring + .05: self.plate(keep, rect(o.w, o.bar * 1.5, o.x, c), y=f)


Kit._ring = _arches
Kit.window = _glazed


def posts(k, x0, x1, z, h, y=-.3, step=.5, w=.2):
    """A parapet of square posts between a sill and a rail."""
    k.box(S, (x0, x1), (y - .17, y + .17), (z, z + h * .18), skip='bottom left right'); k.box(S, (x0, x1), (y - .19, y + .19), (z + h * .82, z + h), skip='left right')
    n = round((x1 - x0) / step); s = (x1 - x0) / n
    with k.piece() as p: k.box(S, (-w / 2, w / 2), (y - w / 2, y + w / 2), (z + h * .18, z + h * .82), skip='top bottom')
    k.stamp(p, [(x0 + s * (i + .5),) for i in range(n)])


def cutband(k, x0, x1, zs, h, cuts=(), y=0., colour=BLUE):
    """Courses of blue-grey terracotta across a wall, broken round its openings: cuts are (left, right, bottom, top)."""
    if k.lod == 2: return
    if k.lod == 1: zs = zs[1::4]; h *= 1.8
    with k.stain(colour):
        for z in zs:
            x = x0
            for a, b, c, d in sorted(cuts) + [(x1, x1, -1e9, 1e9)]:
                if d <= z or c >= z + h: continue
                if a - x > .12: k.plate(S, rect(a - x, h, (a + x) / 2, z), y=y - k.air)
                x = max(x, b)


def corbels(k, x0, x1, z, step=.75, h=.55, out=.3, y=0.):
    """A row of little arches under a projecting course."""
    k.box(S, (x0, x1), (y - out, y + .02), (z + h, z + h + .32), skip='back' if k.lod < 2 else 'back left right')
    if k.lod: 
        if k.lod == 1:
            with k.shade(.5): k.plate(S, rect(x1 - x0, h, (x0 + x1) / 2, z), y=y - k.air)
        return
    n = max(1, round((x1 - x0) / step)); s = (x1 - x0) / n
    with k.shade(.45): k.plate(S, rect(x1 - x0, h * .9, (x0 + x1) / 2, z + h * .1), y=y - k.air)
    with k.piece() as p: k.box(S, (-s * .24, s * .24), (y - out * .85, y), (z + h * .2, z + h), skip='back top')
    k.stamp(p, [(x0 + s * (i + .5),) for i in range(n)])


def shaft(k, x, z0, z1, r=.13, y=-.1):
    """A terracotta colonnette with ring, base and cushion capital."""
    if k.lod == 2: return
    if k.lod == 1: return
    with k.stain(DEEP): k.lathe(S, [(r * 1.55, z0), (r, z0 + .2), (r, z1 - .34), (r * 1.7, z1 - .05)], x=x, y=y, n=5)


def pair(k, z, h, w, gap, head='round', reveal=.4, bars=(2, 5)):
    """Two arched lights either side of a colonnette: the windows to cut, and the shafts to draw."""
    return [Window(s * gap, z, w, h, head, reveal=k.pick(reveal, 0, 0), bars=bars, tint='#33302c', frame='iron-painted', bar=.04) for s in (-1, 1)]


def great(k, x, z, w, h, y=0., deep=.6):
    """One of the big round arches: a deep order, inside it two lights and a roundel. Returns the hole for the wall."""
    hole = Window(x, z, w, h, 'round', reveal=deep, fill=None)
    zs = z + h - w / 2; g = w * .235; lw = w * .375; lh = h - w * .5 + lw * .12
    lights = [Window(x + s * g, z + .12, lw, lh, 'round', reveal=k.pick(.3, 0, 0), bars=(2, 5), frame='iron-painted', tint='#33302c', bar=.04) for s in (-1, 1)]
    if k.lod == 2:
        k.plate('glass-window', arch(w * .8, h * .92, 'round', x=x, z=z, n=1), y=y - k.air, win=1)
        return None
    eye = [Window(x, zs + w * .1, w * .24, w * .24, 'round', rise=w * .12, reveal=.25, bars=(1, 1), frame=None)] if k.lod == 0 else []
    k.wall(S, arch(w, h, 'round', x=x, z=z, n=k.pick(8, 4, 2)), lights + eye, y=y + deep)
    path = [(x + w / 2, z), *[p for p in arch(w, h, 'round', x=x, z=z, n=k.pick(8, 4, 2)) if p[1] >= zs - 1e-6], (x - w / 2, z)]
    if k.lod == 0:
        with k.stain(DEEP): k.trim(S, path, [(0, 0), (0, .12), (.16, .16), (.3, .06), (.3, 0)], y)
        for s in (-1, 1): shaft(k, x + s * (w / 2 - .13), z, zs, .11, y + .1); shaft(k, x + s * (w / 2 + .42), z, zs, .11, y - .08)
        k.trim(S, [(x + (w / 2 + .3) * cos(t), zs + (w / 2 + .3) * sin(t)) for t in np.linspace(0, pi, 13)], [(0, 0), (0, .22), (.26, .2), (.26, 0)], y)
        shaft(k, x, z + .1, zs - .1, .13, y + deep - .1)
    else: k.trim(S, path[1:-1], [(0, .2), (.4, .2), (.4, 0)], y)
    return hole


def lesene(k, x0, x1, z0, z1, out=.2, y=0.):
    """A flat buttress strip with its blue courses."""
    k.box(S, (x0, x1), (y - out, y), (z0, z1), skip='back bottom' + (' left right' if k.lod == 2 else ''))
    if k.lod == 0: cutband(k, x0 + .02, x1 - .02, np.arange(z0 + .9, z1 - .4, 1.24), .3, y=y - out)


def beast(k, x, y, z, s=1.):
    """One of the animals sitting on the parapet."""
    if k.lod == 2: return
    if k.lod: k.box(S, (x - .25 * s, x + .25 * s), (y - .3, y + .3), (z, z + 1.35 * s), skip='bottom back'); return
    def parts(): return [ball((0, .1, .5), (.24, .34, .5)), ball((0, -.12, .8), (.2, .24, .4)), ball((0, -.3, 1.2), (.17, .26, .2)), ball((-.16, -.36, .3), (.08, .1, .34)), ball((.16, -.36, .3), (.08, .1, .34)), ball((-.1, -.2, 1.4), (.05, .05, .1)), ball((.1, -.2, 1.4), (.05, .05, .1))]
    with k.at(x, y, z): k.box(S, (-.32, .32), (-.42, .42), (0, .22), skip='bottom'); 
    with k._set(M=k.M @ place(x, y, z + .2, scale=s)): sculpt(k, S, 'beast', parts, fine=.07, tris=(170, 40, 0), smooth=1)


# ------------------------------------------------------------------------------------------------ the wings

def wing_bay(k, i):
    h = BAY / 2
    if k.lod == 2:
        k.plate(S, rect(BAY, 21.6, 0, -1.5)); 
        panes(k, [(0, 1.2, 3.0, 1.9), (0, 4.9, 3.3, 4.8), (0, 12.5, 3.0, 4.4)])
        k.box(S, (-h, h), (-.3, 0), (18.9, 19.4), skip='back left right')
        k.extrude(S, [(-1.9, 19.8), (1.9, 19.8), (1.9, 21.6), (0, 23.8), (-1.9, 21.6)], (.2, 3.2)); return
    base = [Window(s * .85, 1.25, 1.0, 1.95, 'flat', reveal=k.pick(.45, 0, 0), bars=(2, 2), tint='#33302c', frame='iron-painted') for s in (-1, 1)]
    low = pair(k, 4.95, 4.75, 1.34, .9, bars=(2, 6))
    k.wall(S, [(-h, -1.5), (h, -1.5), (h, 11.2), (-h, 11.2)], base + low)
    hole = great(k, 0, 12.5, 3.4, 4.9)
    k.wall(S, [(-h, 11.2), (h, 11.2), (h, 20.2), (-h, 20.2)], [hole])
    cuts = [(-1.75, 1.75, 1.0, 3.4), (-2.15, 2.15, 4.7, 10.9), (-2.3, 2.3, 12.3, 17.8)]
    cutband(k, -h, h, [1.7, 2.9, 5.6, 6.8, 8.0, 9.2, 10.4, 13.1, 14.3, 15.5, 16.7, 17.6], .3, cuts)
    k.box(S, (-h, h), (-.22, 0), (-1.5, .85), skip='back left right bottom'); k.box(S, (-h, h), (-.16, 0), (3.85, 4.25), skip='back left right')
    k.box(S, (-h, h), (-.26, 0), (11.0, 11.45), skip='back left right'); k.box(S, (-h, h), (-.14, 0), (12.05, 12.4), skip='back left right')
    if k.lod == 0:
        with k.stain(DEEP):                                            # the stepped frame round the ground-floor pair, and its frieze
            for s in (-1, 1): k.box(S, (s * 2.02 - .16, s * 2.02 + .16), (-.18, 0), (4.6, 10.55), skip='back bottom')
            k.box(S, (-2.18, 2.18), (-.2, 0), (10.35, 10.75), skip='back')
        with k.shade(.5): k.plate(S, rect(3.7, .34, 0, 9.95), y=-k.air)
        for j in range(9): k.box(S, (-1.7 + j * .425 - .1, -1.7 + j * .425 + .1), (-.12, 0), (9.95, 10.35), skip='back top')
        with k.stain('#8f8272'): k.tube(D, [(h - .06, -.42, 1.0), (h - .06, -.42, 18.6)], .07, n=5)
    for x in (-1.72, 0, 1.72): shaft(k, x, 4.95, 9.05, .13, -.04 if x else .08)
    if k.lod == 0: shaft(k, 0, 1.25, 3.2, .12, .1)
    corbels(k, -h, h, 18.15, h=.6, out=.34)
    k.box(S, (-h, h), (-.34, -.12), (19.4, 20.15), skip='back left right bottom')
    # dormer gable with three lights
    w = 1.95; g = [(-w, 19.8), (w, 19.8), (w, 21.9), (0, 23.75), (-w, 21.9)]
    with k.at(0, .35):
        lights = [Window(s * .92, 20.45, .62, 1.55 if s else 1.85, 'round', reveal=k.pick(.3, 0, 0), bars=(1, 2), frame='iron-painted', tint='#33302c') for s in (-1, 0, 1)]
        k.wall(S, g, lights); k.trim(S, [(w + .1, 21.75), (0, 23.75), (-w - .1, 21.75)], [(-.1, 0), (-.1, .22), (.2, .22), (.2, -.2)], 0)
        cutband(k, -w, w, [20.2, 21.95], .22, [(-1.3, 1.3, 20.4, 21.95), (-w, -1.45, 21.9, 23), (1.45, w, 21.9, 23)])
        for s in (-1, 1): k.quad(SL, *[(s * (w + .12), 0, 21.75), (s * (w + .12), 1.2, 21.75), (0, 2.6, 23.75), (0, 0, 23.75)][::s])
        for s in (-1, 1): k.poly(S, [(s * w, 0, 19.8), (s * w, 1.3, 21.9), (s * w, 0, 21.9)][::s])
        if k.lod == 0: k.lathe(S, [(.12, 23.8), (.2, 24.0), (.06, 24.15), (.16, 24.35), (0, 24.6)], n=6)


def wing(k):
    """Eleven bays, the frame at the left end."""
    n, span = 11, 11 * BAY
    with k.piece() as p: wing_bay(k, 0)
    k.stamp(p, [((i + .5) * BAY,) for i in range(n)])
    for i in range(n + 1):
        x = i * BAY
        if k.lod < 2: lesene(k, max(0, x - .3), min(span, x + .3), 0, 18.15, .16)
        beast(k, min(max(x, .5), span - .5), -.02, 20.15, 1.15)
    ring = [(0, .25), (span, .25), (span, 17), (0, 17)]
    k.roof(ring, 20.15, [(SL, 3.9, 58)], top='lead', gables=(1, 3), gable=S)
    k.box('brick-stock', (0, span), (16.9, 17), (0, 20.2), skip='front left right bottom top')
    if k.lod == 0: k.railing(D, [(0, 4.2), (span, 4.2)], 26.35, .8, spacing=.55, bar=.05)
    elif k.lod == 1:
        with k.shade(.4): k.box(D, (0, span), (4.2, 4.24), (26.7, 26.8), skip='bottom left right')


# ------------------------------------------------------------------------------------------------ entrance

def tower_low(k, w):
    """A tower's face from the ground to the corbels at 19; x from the middle."""
    h = w / 2
    win = pair(k, 5.5, 4.4, 1.35, .88, bars=(2, 5)); hole = great(k, 0, 11.95, 3.9, 5.5)
    k.wall(S, [(-h, -1.5), (h, -1.5), (h, 19.2), (-h, 19.2)], win + ([hole] if hole else []))
    cutband(k, -h, h, [5.2, 6.0, 6.8, 7.6, 8.4, 9.2, 12.9, 14.6, 16.3, 18.2], .32, [(-2.4, 2.4, 5.0, 10.9), (-2.7, 2.7, 11.6, 18.0)])
    k.box(S, (-h, h), (-.4, 0), (10.95, 11.4), skip='back left right' if k.lod == 2 else 'back'); k.box(S, (-h, h), (-.34, 0), (4.4, 4.8), skip='back')
    if k.lod == 2: panes(k, [(o.x, o.z, o.w, o.h) for o in win]); return
    for x in (-1.75, 0, 1.75): shaft(k, x, 5.4, 9.2, .15, -.1 if x else .06)
    if k.lod == 0:
        shaft(k, -2.15, 5.4, 9.2, .15, -.16); shaft(k, 2.15, 5.4, 9.2, .15, -.16)
        with k.stain(DEEP): k.box(S, (-2.5, 2.5), (-.26, 0), (10.35, 10.7), skip='back')
        for j in range(11): k.box(S, (-1.9 + j * .38 - .1, -1.9 + j * .38 + .1), (-.2, 0), (9.98, 10.36), skip='back top')


def tower_mid(k, w):
    """19 to 37.3: a pair of lights, five little arches, the triple belfry."""
    h = w / 2; two = pair(k, 20.6, 2.9, 1.3, .88, bars=(2, 3))
    five = [Window((j - 2) * 1.12, 25.0, .7, 1.85, 'round', reveal=k.pick(.4, 0, 0), bars=(1, 2), frame='iron-painted', tint='#33302c') for j in range(5)]
    bell = [Window((j - 1) * 1.95, 29.3, 1.2, 4.75, 'round', reveal=.5, bars=(2, 5), frame='iron-painted', tint='#33302c') for j in range(3)]
    k.wall(S, [(-h, 19.0), (h, 19.0), (h, 37.3), (-h, 37.3)], two + five + bell)
    if k.lod == 2: panes(k, [(0, 20.6, 2.9, 2.7), (0, 25, 5.2, 1.7), (0, 29.3, 5.0, 4.4)])
    cutband(k, -h, h, [20.3, 21.4, 22.5, 25.3, 26.4, 29.9, 31.2, 32.5, 33.8, 35.1], .3, [(-1.8, 1.8, 20.4, 24.0), (-2.9, 2.9, 24.9, 27.2), (-3.0, 3.0, 29.0, 34.8)])
    corbels(k, -h, h, 18.95, h=.6); k.box(S, (-h, h), (-.24, 0), (24.15, 24.55), skip='back'); k.box(S, (-h, h), (-.4, 0), (28.0, 28.5), skip='back')
    corbels(k, -h, h, 35.9, h=.8, out=.45)
    for j in range(6): shaft(k, (j - 2.5) * 1.12, 25.0, 26.55, .12, -.02)
    for j in range(4): shaft(k, (j - 1.5) * 1.95, 29.3, 33.5, .17, -.04)
    shaft(k, 0, 20.6, 22.9, .14, .02)
    if k.lod == 0:
        for j in range(3): k.trim(S, [((j - 1) * 1.95 + .72 * cos(t), 33.45 + .72 * sin(t)) for t in np.linspace(0, pi, 9)], [(0, 0), (0, .16), (.2, .16), (.2, 0)], 0)
        with k.shade(.55): k.plate(S, rect(w - 3.4, .4, 0, 27.5), y=-k.air)
        with k.stain(DEEP): k.box(S, (-h + 1.7, h - 1.7), (-.14, 0), (35.25, 35.5), skip='back')


def crown(k):
    """37.3 up: corner turrets, the octagon with its arcades and gablets, the slate spire. Centred on the tower."""
    k.floor(L, rect(9.6, 9.6, 0, -4.8), z=37.5) if k.lod < 2 else None
    for s in (-1, 1):
        for t in (-1, 1):
            with k.at(s * 3.85, t * 3.85):
                k.box(S, (-1.0, 1.0), (-1.0, 1.0), (37.3, 41.2), skip='bottom')
                if k.lod == 0:
                    for a in range(4):
                        with k.at(yaw=90 * a), k.shade(.18):
                            for x in ((-.45, .45) if k.lod == 0 else (0,)): k.plate(S, arch(.5 if k.lod == 0 else 1.3, 2.0, 'round', x=x, z=38.5, n=3), y=-1.0 - k.air)
                    k.box(S, (-1.15, 1.15), (-1.15, 1.15), (41.0, 41.35), skip='')
                k.lathe(S, [(1.5, 41.3), (.55, 42.7), (.1, 43.9), (.16, 44.0), (0, 44.4)][:k.pick(5, 5, 3)], n=4, turn=45)
    q = 3.95; n = 8                                                    # apothem of the octagon
    with k.piece() as p:
        w = 2 * q * tan(pi / 8); h = w / 2
        with k.at(0, -q):
            two = [Window(s * .62, 41.6, .72, 3.5, 'round', reveal=k.pick(.35, 0, 0), bars=(1, 3), frame='iron-painted', tint='#33302c') for s in (-1, 1)]
            k.wall(S, [(-h, 37.3), (h, 37.3), (h, 46.0), (-h, 46.0)], two)
            if k.lod == 2: panes(k, [(0, 41.6, 1.9, 3.3)])
            cutband(k, -h, h, [39.9, 42.4, 43.4, 45.35], .26, [(-1.2, 1.2, 41, 45.3)])
            for x in (-1.12, 0, 1.12): shaft(k, x, 41.5, 44.7, .11, -.06)
            if k.lod == 0: k.extrude(S, [(-.9, 38.2), (.9, 38.2), (.9, 39.4), (0, 40.6), (-.9, 39.4)], (-.25, 0)); corbels(k, -h, h, 40.6, step=.4, h=.3, out=.2)
            if k.lod < 2: k.box(S, (-h * 1.04, h * 1.04), (-.3, 0), (45.75, 46.15), skip='back left right')
            if k.lod == 0: k.extrude(S, [(-h, 46.1), (h, 46.1), (h * .2, 47.1), (-h * .2, 47.1)], (-.22, .1))
            with k.at(h, 0): k.lathe(S, [(.42, 45.9), (.42, 46.9), (.1, 48.6), (0, 48.9)] if k.lod < 2 else [(.4, 46), (0, 48.9)], n=k.pick(6, 4, 3))
    k.stamp(p, [(0, 0, 0, 45 * a) for a in range(8)])
    c = 1 / cos(pi / 8); prof = [(3.7, 46.1), (2.85, 47.4), (2.2, 48.9), (1.55, 51.0), (.95, 53.2), (.36, 55.0)]
    if k.lod == 2: k.lathe(SL, [(a * c, b) for a, b in (prof[0], prof[2], prof[5])], n=8, turn=22.5)
    else:
        for (a, b), (e, f), col in zip(prof[:-1], prof[1:], ('#ffffff', '#c9cfcf', '#ffffff', '#c9cfcf', '#ffffff')):
            with k.stain(col): k.lathe(SL, [(a * c, b), (e * c, f)], n=8, turn=22.5)
    k.lathe(L, [(.36, 55.0), (.5, 55.2), (.2, 55.5), (.12, 57.2), (0, 57.3)], n=6); k.lathe('gilt', [(0, 57.0), (.24, 57.25), (0, 57.5)], n=6) if k.lod < 2 else None
    k.lathe('gilt', [(.05, 57.4), (.05, 58.5), (0, 58.6)], n=4) if k.lod == 0 else None


def tower(k):
    """Frame at the middle of the front face, 9.7 wide and 9.4 deep."""
    w, d = 9.7, 9.4
    if k.lod == 2:
        for z0, z1, o in ((-1.5, 11.0, .5), (11.0, 37.3, .25)): k.box(S, (-w / 2 - o, w / 2 + o), (-o, d + o), (z0, z1), skip='bottom')
        for x, y, yaw in ((0, -.25, 0), (w / 2 + .25, d / 2, 90), (-w / 2 - .25, d / 2, 270)):
            with k.at(x, y, yaw=yaw): panes(k, [(0, 12, 3.2, 5.0), (0, 20.6, 2.9, 2.7), (0, 25, 5.2, 1.7), (0, 29.3, 5.0, 4.4)] + ([(0, 5.5, 2.9, 4.2)] if y < 0 else []), y=-.3 if y < 0 else 0); k.box(S, (-w / 2 - .4, w / 2 + .4), (-.5, 0), (35.9, 37.3), skip='back left right bottom')
        with k.at(0, d / 2):
            for s in (-1, 1):
                for t in (-1, 1): k.box(S, (s * 3.85 - 1.1, s * 3.85 + 1.1), (t * 3.85 - 1.1, t * 3.85 + 1.1), (37.3, 41.3), skip='bottom top'); k.lathe(S, [(1.55, 41.3), (0, 44.2)], x=s * 3.85, y=t * 3.85, n=4, turn=45)
            c = 1 / cos(pi / 8); k.lathe(S, [(3.95 * c, 37.3), (3.95 * c, 46.1)], n=8, turn=22.5); k.lathe(SL, [(4.0 * c, 46.1), (2.2 * c, 48.9), (.4 * c, 55.0), (0, 57.4)], n=8, turn=22.5)
            for a in range(8):
                with k.at(yaw=45 * a): panes(k, [(0, 41.6, 1.9, 3.3)], y=-3.95)
        return
    with k.piece() as low: tower_low(k, w)
    with k.piece() as mid: tower_mid(k, w)
    c = d / 2; faces = [(0, 0, 0, 0), (w / 2, c, 0, 90), (0, d, 0, 180), (-w / 2, c, 0, 270)]
    k.stamp(low, [faces[0], faces[1], faces[3]]); k.stamp(mid, faces)
    for s in (-1, 1):
        for a, b in ((0, 1), (1, 0)):                                   # the clasping buttresses, with their set-offs
            y0 = 0 if a == 0 else d
            for z0, z1, o in ((-1.5, 11.0, .55), (11.0, 24.2, .42), (24.2, 37.3, .3)):
                x = s * (w / 2); x0, x1 = sorted((x + s * o, x - s * 1.45)); y1, y2 = sorted((y0 - o if a == 0 else y0 + o, y0 + 1.45 if a == 0 else y0 - 1.45))
                k.box(S, (x0, x1), (y1, y2), (z0, z1), skip='bottom')
                if k.lod == 0 or (k.lod == 1 and a == 0):
                    for face, (xx, yy, yaw, ww) in {'f': ((x0 + x1) / 2, y1, 0, x1 - x0), 's': (max(x0, x1) if s > 0 else min(x0, x1), (y1 + y2) / 2, 90 * s, y2 - y1)}.items():
                        if a and face == 'f': continue
                        with k.at(xx, yy, yaw=yaw): cutband(k, -ww / 2, ww / 2, np.arange(max(z0, 4.4) + .75, z1 - .4, 1.18), .32)
    with k.at(0, c): crown(k)


def portal(k):
    """The great doorway between the towers: seven orders stepping in from r 5.6 to 2.7, doors, the arcade above them."""
    zs = 10.95; N = k.pick(18, 9, 4); r0 = 5.6; m = k.pick(7, 4, 2)
    radii = np.linspace(r0, 2.75, m + 1); depth = np.linspace(0, 4.6, m + 1)
    path = lambda r: [(r, LAND - .1), *[(r * cos(t), zs + r * sin(t)) for t in np.linspace(0, pi, N)], (-r, LAND - .1)]
    H = 6.15
    k.plate(S, [(H, LAND - 1), (H, 19.2), (-H, 19.2), (-H, LAND - 1), (-r0, LAND - 1), *path(r0)[::-1], (r0, LAND - 1)][::1])
    for i in range(m):
        a, b = path(radii[i]), path(radii[i + 1]); y0, y1 = depth[i], depth[i + 1]
        with k.stain(BLUE if i % 2 and k.lod < 2 else BUFF): k.grid(S, [[(x, y0, z) for x, z in a], [(x, y1, z) for x, z in a]], flip=False, angle=30)
        k.grid(S, [[(x, y1, z) for x, z in a], [(x, y1, z) for x, z in b]], angle=30)
        if k.lod == 0:
            arc = path(radii[i])[1:-1]
            with k.stain(DEEP): k.trim(S, arc, [(-.2, -.14), (-.14, .02), (0, .08), (.06, 0)] if i else [(-.02, 0), (0, .16), (.3, .2), (.42, 0)], y0)
            for s in (-1, 1):
                k.lathe(S, [(.24, LAND + 1.2), (.24, LAND + 1.35), (.15, LAND + 1.5), (.15, zs - .75), (.2, zs - .7), (.28, zs - .3), (.28, zs)], x=s * (radii[i + 1] + .17), y=y1 - .2, n=6)
    y = depth[-1]; r = radii[-1]; back = [(-r, LAND - .1), (r, LAND - .1), *[(r * cos(t), zs + r * sin(t)) for t in np.linspace(0, pi, N)]]
    doors = [Window(s * 1.25, LAND, 1.8, 4.1, 'round', reveal=.5, fill='glass-shop', bars=(2, 3), frame='iron-painted', tint='#2b2622', surround=.25, trim=S) for s in (-1, 1)]
    five = [Window((j - 2) * .84, 10.4, .55, (1.5, 2.0, 2.3, 2.0, 1.5)[j], 'round', reveal=k.pick(.3, 0, 0), bars=(1, 2), frame='iron-painted', tint='#2b2622') for j in range(5)]
    k.wall(S, back, doors + five, y=y)
    if k.lod == 0:
        k.box(S, (-r, r), (y - .2, y), (9.7, 10.1), skip='back left right')
        with k.stain(DEEP): k.plate(S, rect(4.6, .8, 0, 8.9), y=y - .02)
    for s in (-1, 1):                                                   # plinth of the splay
        k.box(S, (s * r0 - .1, s * H + .1) if s > 0 else (-H - .1, -r0 + .1), (-.12, .05), (LAND - .3, LAND + 1.2), skip='back')
    k.floor(GR, [(-H, -.2), (H, -.2), (H, 5), (-H, 5)], z=LAND)


def centre(k):
    """Everything between the towers above the portal, up to the gable."""
    H = 6.2; portal(k)
    row = [Window(x, 20.75, .95, 2.45, 'round', reveal=k.pick(.4, 0, 0), bars=(1, 3), frame='iron-painted', tint='#33302c') for x in (-4.75, -3.25, -1.5, 0, 1.5, 3.25, 4.75)]
    main = [Window(0, 25.3, 1.3, 3.9, 'round', reveal=.45, bars=(2, 4), frame='iron-painted', tint='#33302c')] + [Window(s * 1.45, 25.3, .85, 2.7, 'round', reveal=k.pick(.45, 0, 0), bars=(1, 3), frame='iron-painted', tint='#33302c') for s in (-1, 1)]
    side = [Window(s * (4.15 + d), 25.6, .6, 1.9, 'round', reveal=k.pick(.35, 0, 0), bars=(1, 2), frame='iron-painted', tint='#33302c') for s in (-1, 1) for d in (-.42, .42)]
    g = [(-H, 19.0), (H, 19.0), (H, 28.4), (0, 32.3), (-H, 28.4)]
    k.wall(S, g, row + main + side)
    if k.lod == 2: panes(k, [(0, 20.8, 10, 2.0), (0, 25.3, 3.6, 3)])
    cutband(k, -H, H, [20.4, 21.6, 22.8, 25.0, 26.1, 27.2, 28.2], .3, [(-5.4, 5.4, 20.6, 23.4), (-2.6, 2.6, 24.9, 30.0), (-5.1, -3.2, 25.4, 27.7), (3.2, 5.1, 25.4, 27.7)])
    corbels(k, -H, H, 18.95, h=.65); k.box(S, (-H, H), (-.3, 0), (24.1, 24.55), skip='back left right')
    if k.lod < 2:
        arc = [(2.45 * cos(t), 27.7 + 2.45 * sin(t)) for t in np.linspace(0, pi, k.pick(15, 7, 3))]
        k.trim(S, arc, [(0, 0), (0, .2), (.35, .24), (.35, 0)], 0)
        posts(k, -2.7, 2.7, 24.55, .85, y=-.5, step=.36, w=.17); k.box(S, (-2.8, 2.8), (-.7, 0), (24.3, 24.6), skip='back')
        for x in (-4.0, -2.35, -.75, .75, 2.35, 4.0): shaft(k, x, 20.75, 22.75, .13, -.02)
        k.trim(S, [(H + .1, 28.3), (0, 32.35), (-H - .1, 28.3)], [(-.6, 0), (-.5, .22), (0, .35), (.3, .4), (.3, -.4)], 0)
        if k.lod == 0:
            for s in (-1, 1):
                for i in range(11): t = (i + .7) / 11.4; x, z = s * H * (1 - t), 28.3 + 4.05 * t; k.box(S, (x - .13, x + .13), (-.2, 0), (z - .95, z - .5), skip='back')
    else: k.trim(S, [(H, 28.4), (0, 32.35), (-H, 28.4)], [(-.3, .3), (.2, .3)], 0, caps=False)
    for s in (-1, 1): k.quad(SL, *[(s * H, 0, 28.4), (s * H, 9, 28.4), (0, 9, 32.3), (0, 0, 32.3)][::s])
    k.poly(S, [(H, 9, 19), (-H, 9, 19), (-H, 9, 28.4), (0, 9, 32.3), (H, 9, 28.4)])
    k.box(L, (-.5, .5), (3.4, 4.4), (31.6, 32.9), skip='bottom'); k.lathe(L, [(.09, 32.8), (.05, 44.5), (0, 44.6)], x=0, y=3.9, n=k.pick(8, 5, 3))
    if k.lod < 2:                                                       # the flag
        for c, z0, z1 in (('#1c2d5e', 0, 1), ('#f0efec', .36, .64), ('#b3202c', .42, .58)):
            with k.tint(c): 
                f = lambda u, v, o=(0 if c == '#1c2d5e' else .02): (.08 + 2.7 * u, 3.9 + .22 * sin(6 * u) * u + o, 42.6 + 1.5 * (z0 + (z1 - z0) * v) - .5 * u * u)
                k.skin('paint', f, k.pick(8, 3, 1), 1); k.skin('paint', lambda u, v: f(1 - u, v, -.02 if c != '#1c2d5e' else 0), k.pick(8, 3, 1), 1)


def stairs(k):
    """The wide stair from the forecourt, its curved foot, and the terraces with their walls either side."""
    n = k.pick(17, 6, 3); rise = (LAND - FORE) / n
    a0 = np.radians(np.linspace(196, 344, k.pick(21, 7, 6)))
    # an outline growing outwards: steps between the terrace walls, bowed towards the visitor
    for i in range(n):
        z1 = LAND - rise * i; o = i * (9.6 / n); w = 9.2 + 7.2 * (i / n) ** 1.2
        front = [(w * cos(t) * 1.02, -7.0 - o + (w * sin(t) + w) * .12 - 1.2) for t in a0]
        ring = [(-w, .3), *front, (w, .3)]
        with k.stain('#c9c4ba'): k.prism(GR, ring, (z1 - rise - (.02 if i < n - 1 else 1.3), z1), skip='bottom')
    for s in (-1, 1):
        wall = [(s * x, y) for x, y in ((9.2, -7.4), (16.6, -14.2), (21.5, -13.0), (27.5, -10.2), (31.0, -5.5), (31.6, .9))]
        with k.stain('#e6dcc6'):
            ring = ccw([*wall, (s * 16, .9), (s * 9.2, .3)]); k.prism(S, ring, (.4, 4.0), skip='bottom')
            k.prism('grass', offset(ring, -.45), (3.9, 4.12), skip='bottom')
            k.moulding(S, offset(ring, .0), 3.95, .3, .12, 'coping') if k.lod < 2 else None
        if k.lod < 2: palm(k, s * 19.5, -7.2, 4.1)


def palm(k, x, y, z):
    """One of the two fan palms beside the stairs, over grey shrubs."""
    rng = random.Random(3 if x > 0 else 4)
    with k.at(x, y, z):
        with k.stain('#6a5a48'): k.lathe('timber', [(.42, 0), (.34, 1.0), (.4, 2.4), (.2, 2.9)], n=k.pick(8, 5, 3))
        for i in range(k.pick(64, 10, 0)):
            a = rng.uniform(0, 2 * pi); e = rng.uniform(-.35, 1.25); l = rng.uniform(2.2, 3.0); c = np.array([cos(a), sin(a), 0]); u = np.array([-sin(a), cos(a), 0])
            p0 = np.array([0, 0, 2.6]); p1 = p0 + c * l * .55 * cos(e) + np.array([0, 0, l * .55 * sin(e)]); p2 = p1 + c * l * .5 * cos(e - .7) + np.array([0, 0, l * .5 * sin(e - .7)]); w = .28 * k.pick(1, 1.8, 1)
            with k.tint(rng.choice(('#4d6238', '#5d7143', '#3f5530'))):
                for f in (1, -1): k.quad('paint', *[p0 - u * .04, p0 + u * .04, p1 + u * w, p1 - u * w][::f]); k.quad('paint', *[p1 - u * w, p1 + u * w, p2 + u * .05, p2 - u * .05][::f])
        for i in range(k.pick(9, 0, 0)):
            a = rng.uniform(0, 2 * pi); r = rng.uniform(1.2, 3.2)
            with k.tint(rng.choice(('#6d7a62', '#586a4c', '#7c876f'))): k.ball('paint', rng.uniform(.7, 1.1), r * cos(a) * 1.5, r * sin(a) * .8, .35, n=k.pick(8, 5, 4), squash=.8)


# ------------------------------------------------------------------------------------------------ end pavilions

def pavilion_face(k, w):
    h = w / 2; xs = (-4.35, 0, 4.35)
    base = [Window(x + s * .72, 1.2, .95, 2.0, 'flat', reveal=k.pick(.45, 0, 0), bars=(2, 2), frame='iron-painted', tint='#33302c') for x in xs for s in (-1, 1)]
    low = [Window(x + s * .78, 5.3, 1.15, 4.5, 'round', reveal=.45, bars=(2, 6), frame='iron-painted', tint='#33302c', bar=.04) for x in xs for s in (-1, 1)]
    holes = [great(k, x, 12.6, 3.0, 4.9) for x in xs]
    small = [Window(x + d * .82, 19.7, .56, 1.75, 'round', reveal=k.pick(.35, 0, 0), bars=(1, 2), frame='iron-painted', tint='#33302c') for x in xs for d in (-1, 0, 1)]
    k.wall(S, [(-h, -1.5), (h, -1.5), (h, 11.2), (-h, 11.2)], base + low); k.wall(S, [(-h, 11.2), (h, 11.2), (h, 25.4), (-h, 25.4)], [q for q in holes if q] + small)
    if k.lod == 2: panes(k, [(x, z, a, b) for x in xs for z, a, b in ((1.2, 2.3, 1.9), (5.3, 2.7, 4.2), (19.7, 2.2, 1.6))]); return
    cuts = [q for x in xs for q in ((x - 1.4, x + 1.4, 1.0, 3.4), (x - 1.75, x + 1.75, 5.1, 10.7), (x - 2.0, x + 2.0, 12.3, 17.9), (x - 1.3, x + 1.3, 19.5, 21.7))]
    cutband(k, -h, h, [1.7, 2.9, 5.9, 7.1, 8.3, 9.5, 13.1, 14.3, 15.5, 16.7, 20.1, 21.3, 22.5], .3, cuts)
    for z, t, o in ((-1.5, 2.3, .25), (3.9, .4, .2), (10.95, .5, .3), (12.05, .3, .15), (18.2, .5, .28)): k.box(S, (-h, h), (-o, 0), (z, z + t), skip='back left right')
    if k.lod == 0:
        for x in xs:
            shaft(k, x, 5.3, 9.2, .14, .08); shaft(k, x - 1.5, 5.3, 9.2, .14, -.05); shaft(k, x + 1.5, 5.3, 9.2, .14, -.05)
            with k.stain(DEEP): k.box(S, (x - 1.8, x + 1.8), (-.2, 0), (10.25, 10.6), skip='back')
            for d in (-1.5, -.5, .5, 1.5): shaft(k, x + d * .82, 19.7, 21.2, .1, -.02)


def pavilion_attic(k, w):
    """Five lights in a gable that carries a chimney, over the great corbels."""
    h = w / 2; corbels(k, -h, h, 23.0, h=.95, out=.5, step=.7)
    if k.lod == 0: posts(k, -h, h, 24.27, .95)
    else: k.box(S, (-h, h), (-.4, -.2), (24.2, 25.2), skip='bottom left right')
    with k.at(0, .7):
        five = [Window((j - 2) * 1.35, 26.1, .85, 3.2 + (.5 if j == 2 else 0), 'round', reveal=k.pick(.4, 0, 0), bars=(1, 4), frame='iron-painted', tint='#33302c') for j in range(5)]
        top = [Window(s * .8, 31.6, .55, 1.6, 'round', reveal=k.pick(.3, 0, 0), bars=(1, 2), frame='iron-painted', tint='#33302c') for s in (-1, 0, 1)]
        q = h - 1.2; g = [(-q, 24.2), (q, 24.2), (q, 30.6), (4.1, 30.6), (4.1, 31.2), (.9, 35.6), (-.9, 35.6), (-4.1, 31.2), (-4.1, 30.6), (-q, 30.6)]
        k.wall(S, g, five + top)
        if k.lod == 2: panes(k, [(0, 26.1, 6.2, 3.0)])
        cutband(k, -q, q, [25.4, 26.6, 27.8, 29.0, 30.1], .28, [(-3.4, 3.4, 25.9, 30.0)])
        k.box(S, (-q, q), (-.25, 0), (30.5, 30.9), skip='back')
        if k.lod < 2:
            for s in (-1, 1): k.trim(S, [(s * 4.3, 31.0), (s * .9, 35.7)][::-s], [(-.3, 0), (-.3, .3), (.2, .3), (.2, -.4)], 0)
            for j in range(6): shaft(k, (j - 2.5) * 1.35, 26.1, 29.0, .12, -.03)
        for s in (-1, 1): k.quad(SL, *[(s * 4.2, 0, 31.1), (s * 4.2, 1.2, 31.1), (s * .9, 3.2, 35.6), (s * .9, 0, 35.6)][::s])
        k.box(S, (-.95, .95), (-.1, 1.5), (35.4, 41.2), skip='bottom'); k.box(S, (-1.15, 1.15), (-.3, 1.7), (41.0, 41.5), skip=''); k.box(S, (-.8, .8), (0, 1.4), (41.5, 42.6), skip='bottom')
        if k.lod < 2: cutband(k, -.95, .95, [36.4, 37.6, 38.8, 40.0], .3, y=-.1)


def pavilion_back(k, w):
    """The north side, over the roofs."""
    h = w / 2; k.box(S, (-h, h), (-.4, 0), (24.0, 25.2), skip='back bottom left right'); q = h - 1.2
    with k.at(0, .7):
        k.plate(S, [(-q, 24.2), (q, 24.2), (q, 30.6), (4.1, 30.6), (.9, 35.6), (-.9, 35.6), (-4.1, 30.6), (-q, 30.6)]); panes(k, [((j - 2) * 1.35, 26.1, .85, 3.2) for j in range(5)])
        for s in (-1, 1): k.quad(SL, *[(s * 4.2, 0, 31.1), (s * 4.2, 1.2, 31.1), (s * .9, 3.2, 35.6), (s * .9, 0, 35.6)][::s])
        k.box(S, (-.95, .95), (0, 1.5), (35.4, 41.5), skip='bottom'); k.box(S, (-.8, .8), (.1, 1.4), (41.5, 42.6), skip='bottom')


def pavilion(k, outer):
    """Frame at its centre; the street front and the `outer` side are seen down to the ground."""
    w = 16.7; h = w / 2
    if k.lod == 2:
        k.box(S, (-h - .3, h + .3), (-h - .3, h + .3), (-1.5, 24.8), skip='bottom'); k.box(S, (-h + .5, h - .5), (-h + .5, h - .5), (24.8, 30.7), skip='bottom')
        for a in (0, 90, 180, 270):
            with k.at(yaw=a), k.at(0, -h - .3):
                if a in (0, outer * 90 % 360): panes(k, [(x, z, u, v) for x in (-4.35, 0, 4.35) for z, u, v in ((1.2, 2.3, 1.9), (5.3, 2.7, 4.2), (12.8, 2.6, 4.3), (19.7, 2.2, 1.6))])
                k.box(S, (-h - .7, h + .7), (-.4, 0), (23.2, 25.1), skip='back left right bottom')
                panes(k, [(0, 26.1, 6.2, 3.2)], y=.75); k.extrude(S, [(-4.3, 30.6), (4.3, 30.6), (.95, 35.6), (-.95, 35.6)], (.7, 3.4)); k.box(S, (-1, 1), (.7, 2.2), (35.4, 42.6), skip='bottom')
        for s in (-1, 1):
            for t in (-1, 1): k.box(S, (s * 7.6 - 1.2, s * 7.6 + 1.2), (t * 7.6 - 1.2, t * 7.6 + 1.2), (24.8, 30.6), skip='bottom top'); k.lathe(S, [(1.72, 30.6), (0, 34.6)], x=s * 7.6, y=t * 7.6, n=4, turn=45)
        k.loft(SL, [[(-7.1, -7.1, 30.6), (7.1, -7.1, 30.6), (7.1, 7.1, 30.6), (-7.1, 7.1, 30.6)], [(-1.9, -3.4, 48.3), (1.9, -3.4, 48.3), (1.9, 3.4, 48.3), (-1.9, 3.4, 48.3)]]); return
    with k.piece() as p: pavilion_face(k, w)
    with k.piece() as q: pavilion_attic(k, w)
    k.stamp(p, [(0, -h, 0, 0), (outer * h, 0, 0, 90 * outer)]); k.stamp(q, [(0, -h, 0, 0), (h, 0, 0, 90), (-h, 0, 0, 270)])
    with k.at(0, h, yaw=180): pavilion_back(k, w)
    for x0, x1, y in ((-h, h, h), ): k.quad(S, (x1, y, -1), (x0, y, -1), (x0, y, 25), (x1, y, 25))
    k.quad(S, *[(-outer * h, h, -1), (-outer * h, -h, -1), (-outer * h, -h, 25), (-outer * h, h, 25)][::outer])
    for s in (-1, 1):
        for t in (-1, 1):
            with k.at(s * (h - .75), t * (h - .75)):
                for z0, z1, r in ((-1.5, 11.0, 1.2), (11.0, 23.2, 1.08), (23.2, 30.4, 1.15)) if k.lod < 2 else ((-1.5, 30.4, 1.15),):
                    k.box(S, (-r, r), (-r, r), (z0, z1), skip='bottom')
                    if k.lod == 0:
                        for a in (0, 1, 2, 3):
                            if (a == 2 or a == 2 - outer) and z1 < 24: continue
                            with k.at(yaw=90 * a): cutband(k, -r, r, np.arange(max(z0, 0) + 1.0, z1 - .4, 1.2), .3, y=-r)
                if k.lod < 2:
                    k.box(S, (-1.3, 1.3), (-1.3, 1.3), (30.2, 30.6), skip='')
                    for a in range(k.pick(4, 0, 0)):
                        with k.at(yaw=90 * a), k.shade(.2):
                            for x in (-.45, .45): k.plate(S, arch(.5, 2.2, 'round', x=x, z=26.4, n=3), y=-1.15 - k.air)
                k.lathe(S, [(1.72, 30.6), (.7, 32.6), (.1, 34.2), (.16, 34.4), (0, 34.8)][:k.pick(5, 5, 3)], n=4, turn=45)
    k.floor(L, [(-h, -h), (h, -h), (h, h), (-h, h)], z=24.6) if k.lod < 2 else None
    a, b, c = [(-7.1, -7.1), (7.1, -7.1), (7.1, 7.1), (-7.1, 7.1)], [(-6.2, -6.2), (6.2, -6.2), (6.2, 6.2), (-6.2, 6.2)], [(-1.9, -3.4), (1.9, -3.4), (1.9, 3.4), (-1.9, 3.4)]
    k.loft(SL, [[(x, y, 30.6) for x, y in a], [(x, y, 32.6) for x, y in b], [(x, y, 48.0) for x, y in c]], caps=False); k.prism(L, offset(c, .2), (47.9, 48.35), skip='bottom')
    if k.lod < 2:
        with k.stain('#d5dada'):
            for z in (36, 40, 44)[:k.pick(3, 0, 0)]:
                t = (z - 32.6) / 15.4; r = [(x + (u - x) * t, y + (v - y) * t) for (x, y), (u, v) in zip(b, c)]; k.sweep(SL, r, [(.0, 0), (.06, .02), (-.1, .6)], z)
        if k.lod == 0: k.railing(D, c, 48.3, 1.3, closed=True, spacing=.4, bar=.06)


# ------------------------------------------------------------------------------------------------ what lies behind, and the later wings

def plainface(k, w, z0, z1, mat, floors, bay=4.2, stain=None, wh=.55, y=0.):
    """A plain storeyed wall for the parts nobody comes close to."""
    n = max(1, round(w / bay / k.pick(1, 2, 1))); b = w / n; f = (z1 - z0) / floors
    with (k.stain(stain) if stain else k._set()):
        k.plate(mat, [(0, -1.6), (w, -1.6), (w, z1), (0, z1)], y=y)
    if k.lod == 0 or (k.lod == 1 and stain):
        for i in range(floors):
            for j in range(n): k.plate('glass-window', rect(b * .5, f * wh, b * (j + .5), z0 + f * i + f * .22), y=y - k.air, win=1)


def behind(k):
    # the great hall and the galleries, seen from the air only
    k.prism('brick-stock', [(-13.6, 9.2), (13.6, 9.2), (13.6, 60), (-13.6, 60)], (-1.6, 23.6)); k.roof([(-13.6, 9.2), (13.6, 9.2), (13.6, 60), (-13.6, 60)], 23.6, [(SL, None, 15)], gables=(0, 2), gable='brick-stock')
    for x0, x1 in ((-87, -13.6), (13.6, 87)):
        k.prism('brick-stock', [(x0, 25), (x1, 25), (x1, 92), (x0, 92)], (-1.6, 12.4)); 
        if k.lod < 2:
            for j in range(k.pick(4, 2, 1)): m = k.pick(4, 2, 1); a = x0 + (x1 - x0) * (j + .1) / m; b = x0 + (x1 - x0) * (j + .9) / m; k.roof([(a, 27), (b, 27), (b, 84), (a, 84)], 12.4, [(SL, None, 28)], gables=(0, 2))
    # the west range beside the wildlife garden, the north block
    ring = [(-102.6, 22), (-79, 22), (-79, 121), (-102.4, 121)]
    with k.on((-102.4, 121), (-102.6, 22)): plainface(k, 99, 1, 28.6, 'brick-stock', 5, 5.8)
    with k.on((-79, 22), (-79, 121)): plainface(k, 99, 1, 28.6, 'brick-stock', 5, 5.8)
    with k.on((-79, 121), (-102.4, 121)): plainface(k, 23.4, 1, 28.6, 'brick-stock', 5, 5.8)
    k.roof(ring, 28.6, [(SL, 4.0, 45)], top='lead')
    k.prism('brick-stock', [(-79, 92), (52, 92), (52, 121), (-79, 121)], (-1.6, 19), skip='bottom')
    k.prism('brick-stock', [(-41, 88), (-27, 88), (-27, 126), (-41, 126)], (-1.6, 32), skip='bottom'); k.prism('brick-stock', [(30, 88), (44, 88), (44, 121), (30, 121)], (-1.6, 32.5), skip='bottom')
    # palaeontology, 1977: dark glass between white concrete fins
    x0, x1, y0 = 104.4, 153.0, 28.2
    k.box('concrete', (x0, x1 + 4), (y0 + .3, 50), (-1.5, 20.6), skip='bottom')
    with k.on((x0, y0 + .3), (x1, y0 + .3)):
        w = x1 - x0; k.plate('glass-curtain', [(0, .8), (w, .8), (w, 18.6), (0, 18.6)], y=-.05 - k.air)
        with k.stain('#e8e4da'):
            k.box('concrete', (0, w), (-1.0, 0), (18.4, 21.0), skip='back'); k.box('concrete', (0, w), (-.9, 0), (3.6, 4.2), skip='back')
            for i in range(0, 13, k.pick(1, 2, 3)): k.box('concrete', (w * i / 12 - .22, w * i / 12 + .22), (-.8, 0), (-1.5, 18.5), skip='back top bottom')
        if k.lod < 2:
            for z in (8.6, 13.0): k.box('iron-black', (0, w), (-.2, 0), (z, z + .5), skip='back left right')
    c = (159.6, 21.8)                                                   # its round stair tower at the corner of the garden
    k.lathe('glass-curtain', [(6.0, -1.5), (6.0, 26.6), (0, 26.6)], x=c[0], y=c[1], n=k.pick(16, 10, 8))
    with k.stain('#dcd6c8'):
        for a in range(0, 360, k.pick(30, 30, 90)):
            with k.at(c[0], c[1], yaw=a): k.box('concrete', (-.4, .4), (-6.5, -5.6), (-1.5, 25.2), skip='bottom back')
        k.lathe('concrete', [(6.55, 25.0), (6.55, 27.2), (5.9, 27.2)], x=c[0], y=c[1], n=k.pick(16, 10, 8))
    # the Geological Museum, 1935, in Portland stone on Exhibition Road
    G = [(157.0, 28.4), (171.8, 28.1), (172.2, 95), (102, 95), (102, 62), (157, 62)]
    k.prism(P, G, (-1.5, 21.6), skip='bottom'); k.prism(P, [(84, 62), (168, 62), (168, 95), (84, 95)], (-1.6, 27.4), skip='bottom')
    k.prism(L, [(158, 30), (170, 30), (170, 94), (158, 94)], (21.6, 23.6), skip='bottom')
    with k.on((171.8, 28.1), (172.2, 95)):
        w = 66.9; m = w / 2; por = 9.5
        for a, b in ((0, m - por), (m + por, w)):
            k.box(P, (a, b), (-.9, 0), (20.6, 21.7), skip='back')
            k.box(P, (a, b), (-.5, 0), (19.9, 20.6), skip='back'); k.box(P, (a, b), (-.35, 0), (-1.5, 1.6), skip='back bottom'); k.box(P, (a, b), (-.3, 0), (6.6, 7.0), skip='back')
            n = k.pick(5, 4, 3); s = (b - a) / n
            for j in range(n):
                x = a + s * (j + .5)
                k.window(P, Window(x, 8.2, 1.9, 6.6, reveal=0, bars=(2, 4), frame='iron-painted', tint='#22241f', surround=k.pick(.4, 0, 0), proud=.18), y=-1.4 * k.air); k.window(P, Window(x, 16.2, 1.9, 2.4, reveal=0, bars=(1, 1), frame=None, tint='#22241f', surround=k.pick(.3, 0, 0)), y=-1.4 * k.air)
                k.window(P, Window(x, 2.4, 1.7, 2.9, reveal=0, bars=(1, 1), frame=None, tint='#22241f', surround=k.pick(.25, 0, 0)), y=-1.4 * k.air)
                if k.lod < 2: k.box(P, (x - 1.7, x + 1.7), (-.5, 0), (15.1, 15.45), skip='back')
        with k.shade(.62): k.plate(P, rect(2 * por, 18.6, m, .4), y=-.02 - k.air)
        for j in range(5): k.window(P, Window(m + (j - 2) * 3.6, 7.5 if j != 2 else 1.4, 1.9, 9.5 if j != 2 else 5.2, reveal=0, bars=(2, 4), frame='iron-painted', tint='#22241f', surround=k.pick(.3, 0, 0)), y=-.05 - 2.4 * k.air)
        for j in range(4): k.giant(P, 15.6, .82, x=m + (j - 1.5) * 3.6, y=-1.5, z=3.4, order='corinthian')
        for s in (-1, 1): k.box(P, (m + s * (por - .2) - 1.3, m + s * (por - .2) + 1.3), (-2.6, 0), (-1.5, 19.0), skip='back bottom')
        k.box(P, (m - por - 1.2, m + por + 1.2), (-2.7, 0), (19.0, 20.6), skip='back'); k.box(P, (m - por - 1.8, m + por + 1.8), (-3.3, 0), (20.6, 21.7), skip='back'); k.box(P, (m - por - 1.0, m + por + 1.0), (-2.4, 1), (21.7, 23.6), skip='back bottom')
        k.steps(GR, 2 * por - 3, 8, x=m, y=-2.4, z=1.4)
        k.box(P, (m - por + 1, m + por - 1), (-2.4, 0), (-1.5, 1.4), skip='back bottom')


def gates(k):
    """The boundary on Cromwell Road: stone piers with terracotta panels, iron railings with gilt buds, lanterns on the gate piers."""
    y = -29.7; z = 1.9
    big = (-11.2, -5.4, 5.4, 11.2); small = [s * x for s in (-1, 1) for x in np.arange(19.6, 104, 8.4)]
    with k.piece() as p:                                                # a pier of the long fence
        with k.stain('#dcd5c6'):
            k.lod < 1 and k.box(P, (-.62, .62), (-.62, .62), (-2.9, .45), skip='bottom'); k.box(P, (-.5, .5), (-.5, .5), (.45 if k.lod < 1 else -2.9, 2.55), skip='bottom'); k.lod < 2 and k.box(P, (-.62, .62), (-.62, .62), (2.55, 2.8), skip=''); k.lod < 1 and k.lathe(P, [(.8, 2.8), (.2, 3.25), (0, 3.3)], n=4, turn=45)
        if k.lod == 0:
            with k.stain(DEEP):
                for a in range(4):
                    with k.at(yaw=90 * a): k.plate(S, rect(.62, .62, 0, .75), y=-.5 - k.air); k.plate(S, rect(.62, .7, 0, 1.6), y=-.5 - k.air)
    k.stamp(p, [(x, y, z) for x in small[::k.pick(1, 1, 3)]])
    with k.piece() as p:
        with k.stain('#dcd5c6'):
            k.box(P, (-.85, .85), (-.85, .85), (-2.9, .6), skip='bottom'); k.box(P, (-.7, .7), (-.7, .7), (.6, 3.3), skip='bottom'); k.box(P, (-.86, .86), (-.86, .86), (3.3, 3.6), skip=''); k.lathe(P, [(1.05, 3.6), (.5, 4.15), (0, 4.2)], n=4, turn=45)
        if k.lod == 0:
            with k.stain(DEEP):
                for a in range(4):
                    with k.at(yaw=90 * a): k.plate(S, rect(.92, .95, 0, .95), y=-.7 - k.air); k.plate(S, rect(.92, .95, 0, 2.15), y=-.7 - k.air)
        k.lod < 1 and k.lathe(D, [(.4, 4.1), (.16, 4.4), (.1, 5.0), (.26, 5.15), (.3, 5.2)], n=k.pick(8, 5, 4))
        with k.tint('#ffe2b4'): k.lathe('screen', [(.26, 5.2), (.4, 6.0)], n=k.pick(6, 4, 4))
        k.lod < 2 and k.lathe(D, [(.46, 6.0), (.2, 6.35), (.07, 6.5), (.1, 6.7), (0, 6.9)], n=k.pick(6, 4, 4))
    k.stamp(p, [(x, y, z) for x in big])
    if k.lod == 2: return
    cuts = sorted([(x, .62) for x in small] + [(x, .85) for x in big])
    for (a, ra), (b, rb) in zip(cuts, cuts[1:]):
        lo, hi = a + ra, b - rb; gate = abs(a) < 12 and abs(b) < 12
        if not gate and k.lod < 2: k.box(P, (lo, hi), (y - .22, y + .22), (z - 2.9, z + .42), skip='bottom left right')
        z0 = z + (.05 if gate else .42); hh = 2.5 if gate else 1.75
        with k.tint('#3a1712'):
            if k.lod == 2: continue
            for c in (.06, hh * .5, hh * .82)[:k.pick(3, 0, 0)]: k.box('iron-painted', (lo, hi), (y - .03, y + .03), (z0 + c, z0 + c + .06), skip='left right')
            if k.lod == 0:
                n = max(2, round((hi - lo) / .3)); s = (hi - lo) / n
                with k.piece() as q: k.box('iron-painted', (-.017, .017), (y - .017, y + .017), (z0, z0 + hh), skip='top bottom'); 
                k.stamp(q, [(lo + s * (i + .5),) for i in range(n)])
                with k.piece() as q: k.lathe('gilt', [(.02, z0 + hh - .02), (.06, z0 + hh + .06), (0, z0 + hh + .22)], y=y, n=4)
                k.stamp(q, [(lo + s * (i + .5),) for i in range(0, n, 2)])
            else:
                with k.shade(.5): k.quad('iron-painted', (lo, y, z0 + hh * .5), (hi, y, z0 + hh * .5), (hi, y, z0 + hh * .6), (lo, y, z0 + hh * .6)); k.quad('iron-painted', (hi, y, z0 + hh * .5), (lo, y, z0 + hh * .5), (lo, y, z0 + hh * .6), (hi, y, z0 + hh * .6))


def build(k):
    with k.at(0, 0, yaw=YAW):
        with k.stain(BUFF):
            with k.label('towers'):
                with k.piece() as p: tower(k)
                k.stamp(p, [(-11.0, 0), (11.0, 0)])
            with k.label('centre'), k.at(0, .75): centre(k)
            with k.label('wings'):
                with k.piece() as p: wing(k)
                k.stamp(p, [(-16.1 - 71.0, WING), (16.1, WING)])
            with k.label('pavilions'):
                for s in (-1, 1):
                    with k.at(s * 95.55, 13.75): pavilion(k, s)
        with k.label('stairs'): stairs(k)
        with k.label('behind'): behind(k)
        with k.label('gates'): gates(k)
        if k.lod == 0:
            W = '#ffc98a'
            for s in (-1, 1):
                k.flood(s * 11, -9, 4.8, (s * 11, 0, 12), 2700, 9000, W); k.flood(s * 11, -11, 4.8, (s * 11, 0, 26), 2700, 20000, W); k.flood(s * 20, -10, 4.8, (s * 13, 2, 36), 2700, 28000, W)
                k.flood(s * 11, 1.0 - 4, 38.2, (s * 11, 5, 45), 2700, 6000, W); k.flood(s * 3, -6, 4.9, (0, 0, 14), 2700, 9000, W)
                for i in range(6): x = s * (16.1 + 71 * (i + .5) / 6); k.flood(x, WING - 6, .5, (x, WING, 9), 2700, 5000, W)
                for x in (90, 101): k.flood(s * x, -3, .5, (s * x, 5.4, 15), 2700, 10000, W)
            k.flood(0, -12, 4.8, (0, 0, 24), 2700, 18000, W); k.flood(0, 1.5, 4.8, (0, 5, 9), 2700, 3500, W)


export(site, build, 'Terracotta courses in buff and blue-grey; the later wings are plain masses. The front is floodlit warm after dark. [exempt laser: the galleries and courts behind the front are drawn as plain blocks]')
