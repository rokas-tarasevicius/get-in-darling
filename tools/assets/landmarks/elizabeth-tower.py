"""The Elizabeth Tower, which everyone calls Big Ben, as restored in 2022: honey limestone, Prussian blue dials, gilt and grey iron.

Known sizes: 12.2 m square, dial centre 54.9 m up, dials 6.9 m across, tip 96.3 m. Everything between was measured off photographs
taken square to the west face, scaled by those four. One face is drawn once and stamped four times.

In each face's frame x runs along the wall from the middle, z is up, and y = -a is the plane a metres out from the tower's axis.
"""
from lib import *

site = Site('elizabeth-tower', 'Elizabeth Tower (Big Ben)', e=530271.8, n=179640.9, replaces=['w123557148'], radius=60)
STONE, IRON, GILT = 'stone-bath', 'iron-painted', 'gilt'
BLUE, GREY, DARK = '#173a78', '#a9a6a1', '#2b2f33'
HALF, BAY, RIBS = 6.1, 1.15, [1.15 * (i - 3.5) for i in range(8)]    # corner of the shaft, one of seven bays, the ribs between them
RIB, PANEL = 5.88, 5.5                                                # how far out ribs and the panels between them stand
STRINGS = (8.4, 10.3, 16.65, 19.6, 27.1, 28.9, 36.5, 38.2)            # undersides of the string courses, in pairs with a carved band between
LIT = (1, 2, 4, 5)                                                    # bays with windows
CORNICE, DIAL, DECK = 47.3, 54.95, 59.6
FOOT = site.lowest(site.outline('w123557148')) - 1.5                  # the yard falls away to the south
SIDES = [(0, 0, 0, a) for a in (0, 90, 180, 270)]


def rise(k, mat, path, z0, z1):
    """Upright surface through (x, a) plan points, left to right."""
    k.grid(mat, [[(x, -a, z) for x, a in path] for z in (z0, z1)])


def slab(k, mat, ring, x0, x1, bevel=0.):
    """Plate standing out from the wall like a bracket: a ring of (a, z) points, x0 to x1 thick."""
    with k.at(yaw=90): k.extrude(mat, [(-a, z) for a, z in ring], (-x1, -x0), skip='', bevel=bevel)


def head(k, mat, x0, x1, top, y, deep=.07, cusps=1, kind='pointed', n=2, hollow=0.):
    """Cusped arch head filling the top of a panel from x0 to x1: the bit of Gothic that catches the light. `hollow` darkens the
    panel behind it: a wall is one big face, so it cannot hold a shadow this small by itself."""
    w = x1 - x0; c = (x0 + x1) / 2; curve, r = head_curve(w * .9, kind, None, n, cusps, w * .17); s = top - w * .06 - r
    if hollow:
        with k.soot(hollow): k.plate(mat, [(x0, s - w * .12), (x1, s - w * .12), (x1, top), (x0, top)], y=y - k.air)
    arc = [(c + x, s + z) for x, z in curve[::-1]]; k.plate(mat, [(x1, s), (x1, top), (x0, top), (x0, s)] + arc, y=y - deep)
    k.grid(mat, [[(x, d, z) for x, z in arc] for d in (y, y - deep)])


def lozenge(k, mat, x, z, r, y, deep=.06, boss=True):
    """Square frame set on its corner, with a boss: at this height it reads as a quatrefoil."""
    with k.at(x, y, z):
        k.trim(mat, circle(r, 4), [(-r * .24, 0), (-r * .1, deep), (r * .04, 0)], closed=True)
        if boss: k.lathe(mat, [(0, -r * .4), (r * .4, 0), (0, r * .4)], y=-deep * .4, n=4)


# ------------------------------------------------------------------ the shaft

def half_rib(s, x):
    """Mouldings from the face of a rib down to the panel beside it; s = 1 to its right, -1 to its left."""
    p = [(.17, RIB), (.17, RIB - .1), (.235, RIB - .14), (.235, RIB - .22), (.3, RIB - .27), (.3, PANEL)]
    return [(x + s * d, a) for d, a in p][::s]


def groove(x):
    """The sunk strip down the front of a rib."""
    return [(x + d, RIB - e) for d, e in ((-.075, 0), (-.06, .04), (.06, .04), (.075, 0))]


def corner(k, base):
    """Plan of the left corner of a face up to its first panel: a clasping pier above, a set-back buttress below."""
    if k.lod: return [(-HALF, HALF), *([(-5.65, HALF), (-5.65, 6.85), (-4.65, 6.85), (-4.65, RIB)] if base else [(-4.83, HALF), (-4.83, RIB)]), (RIBS[0] + .17, RIB), (RIBS[0] + .22, PANEL)]
    sunk = lambda x0, x1, a: [(x0, a), (x0 + .03, a - .07), (x1 - .03, a - .07), (x1, a)]
    if base: p = [(-HALF, HALF), *sunk(-6.0, -5.72, HALF), (-5.65, HALF), (-5.65, 6.85), *sunk(-5.55, -5.18, 6.85), *sunk(-5.12, -4.75, 6.85), (-4.65, 6.85), (-4.65, RIB), *sunk(-4.58, -4.26, RIB)]
    else: p = [(-HALF, HALF), *sunk(-5.99, -5.52, HALF), *sunk(-5.41, -4.94, HALF), (-4.83, HALF), (-4.83, RIB), *sunk(-4.74, -4.26, RIB)]
    return p + groove(RIBS[0]) + half_rib(1, RIBS[0])


def string_plan(k, base):
    """What the string courses wrap round: piers and ribs, without the small mouldings."""
    left = [(-HALF, HALF), *([(-5.65, HALF), (-5.65, 6.85), (-4.65, 6.85), (-4.65, RIB)] if base else [(-4.83, HALF), (-4.83, RIB)])]
    mid = [q for i in range(7) for q in ((RIBS[i] + .2, RIB), (RIBS[i] + .2, PANEL + .1), (RIBS[i + 1] - .2, PANEL + .1), (RIBS[i + 1] - .2, RIB))] if k.lod == 0 else []
    side = left + mid + [(-x, a) for x, a in left[:0:-1]]; ring = []
    for t in (0, 90, 180, 270): c, s = cos(radians(t)), sin(radians(t)); ring += [(x * c + a * s, x * s - a * c) for x, a in side]
    return ring


def shaft_face(k):
    y = -PANEL; tops = [z + .3 for z in STRINGS]
    for base, z0, z1 in ((True, FOOT, 17.0), (False, 16.6, CORNICE + .2)):
        left = corner(k, base); rise(k, STONE, left, z0, z1); rise(k, STONE, [(-x, a) for x, a in left[::-1]], z0, z1)
    for x in RIBS[1:-1]: rise(k, STONE, half_rib(-1, x) + groove(x) + half_rib(1, x) if k.lod == 0 else [(x - .22, PANEL), (x - .17, RIB), (x + .17, RIB), (x + .22, PANEL)], FOOT, CORNICE + .2)
    edge = .3 if k.lod == 0 else .22; w = BAY - 2 * edge
    storeys = [(FOOT, 1.0, STRINGS[0]), *((tops[i], tops[i], STRINGS[i + 1]) for i in (1, 3, 5)), (tops[7], tops[7], CORNICE + .2)]
    for n, (z0, sill, z1) in enumerate(storeys):    # storeys with windows
        roof = z1 - (.9 if n < 4 else 2.5); mid = sill + (roof - sill) * .47
        for i in range(7):
            with k.at(RIBS[i] + edge, y):
                if i in LIT:
                    top = k.pick('pointed', 'flat', 'flat'); lights = [Window(w / 2, sill + .35, .33, mid - sill - .47, top, reveal=.16, bars=(1, 1), frame=None), Window(w / 2, mid, .33, roof - mid, top, cusps=1, reveal=.16, bars=(1, 1), frame=None)]
                    k.wall(STONE, [(0, z0), (w, z0), (w, z1), (0, z1)], lights)
                else: k.wall(STONE, [(0, z0), (w, z0), (w, z1), (0, z1)])
                if n: k.quad(STONE, (0, -.32, sill), (w, -.32, sill), (w, 0, sill + .34), (0, 0, sill + .34))    # weathered sill, washed clean
                if k.lod: continue
                head(k, STONE, 0, w, z1 - .06, 0, hollow=.55)
                if n == 4:    # a tall leafy finial climbs up under the corbels
                    k.box(STONE, (w / 2 - .03, w / 2 + .03), (-.07, 0), (roof + .1, z1 - .75), skip='back top bottom')
                    for j in range(4): lozenge(k, STONE, w / 2, roof + .35 + j * .42, .17, 0, .08, False)
                if i in LIT:
                    for q in lights: k.trim(STONE, [(w / 2 + .2, q.z), (w / 2 + .2, q.z + q.h - .3), (w / 2, q.z + q.h + .1), (w / 2 - .2, q.z + q.h - .3), (w / 2 - .2, q.z)], [(0, 0), (0, .06), (.06, 0)], caps=False)
                else:
                    k.box(STONE, (w / 2 - .035, w / 2 + .035), (-.09, 0), (sill + .3, z1 - .5), skip='back top bottom')
                    for c in (0, w / 2): head(k, STONE, c + .02, c + w / 2 - .02, z1 - .62, 0, .05, 0); head(k, STONE, c + .02, c + w / 2 - .02, mid, 0, .05, 0)
                    lozenge(k, STONE, w / 2, mid + .35, .23, 0, .1)
    for n in range(4):    # the carved bands between each pair of string courses
        z0, z1 = tops[2 * n], STRINGS[2 * n + 1]
        for i in range(7):
            with k.at(RIBS[i] + edge, y):
                with k.soot(.62): k.wall(STONE, [(0, z0), (w, z0), (w, z1), (0, z1)])
                if k.lod: continue
                if n == 0: lozenge(k, STONE, w / 2, (z0 + z1) / 2 - .1, .27, 0, .1)
                else:
                    c = (z0 + z1) / 2; h = z1 - z0
                    with k.soot(.8):
                        k.extrude(STONE, [(.03, c - h * .32), (.03, c - h * .22), (w - .03, c + h * .12), (w - .03, c + h * .02)], (-.07, 0)); k.extrude(STONE, [(w / 2 - .15, c + h * .2), (w / 2 - .15, c), (w / 2, c - .16), (w / 2 + .15, c), (w / 2 + .15, c + h * .2)], (-.12, 0), bevel=.03)
                        if h > 2: k.extrude(STONE, [(.03, c - h * .16), (.03, c - h * .09), (w - .03, c + h * .25), (w - .03, c + h * .18)], (-.06, 0))
                head(k, STONE, 0, w, z1 - .05, 0)
    if k.lod: return
    # Cusped rows across the sunk panels of the piers, arched stops up the ribs, carved bosses under the two boldest strings.
    rows = [z for a, b in ((1.0, 8.4), (10.7, 16.6), (20, 27.1), (29.3, 36.5), (38.6, 46.9)) for z in (b - .12, b - 1.3, a + (b - a) * .46)] + [z - .1 for z in STRINGS[1::2]]
    for z in rows:
        for s in (1, -1):
            for x0, x1, a in ((-5.52, -5.2, 6.78), (-5.09, -4.78, 6.78), (-4.55, -4.29, 5.81)) if z < 16.6 else ((-5.96, -5.55, 6.03), (-5.38, -4.97, 6.03), (-4.71, -4.29, 5.81)): head(k, STONE, *sorted((x0 * s, x1 * s)), z, -a, .06, 0, 'round', hollow=.42)
    spots = [z for a, b in ((1.6, 8.2), (10.9, 16.4), (17.4, 19.5), (20.6, 27), (29.7, 36.3), (39, 45)) for z in np.arange(a + .75, b, .93)]
    for near in (True, False):
        with k.piece() as stop:
            with k.soot(.2): k.plate(STONE, [(-.07, -.2), (.07, -.2), (.07, -.07), (0, 0), (-.07, -.07)], y=-.002)
            if near: k.quad(STONE, (-.08, -.012, 0), (.08, -.012, 0), (.08, -.002, .11), (-.08, -.002, .11))
        k.stamp(stop, [(x, -RIB, z) for x in RIBS for z in spots if (z < 17) == near])
    with k.piece() as boss: k.lathe(STONE, [(0, -.13), (.12, -.05), (.11, .06), (0, .12)], n=5, angle=80)
    k.stamp(boss, [(x, -a, z + .05) for z in STRINGS[2:4] for x, a in [(x, 6.03) for x in RIBS[1:-1]] + [(s * 5.5, 6.98 if z < 17 else 6.25) for s in (1, -1)]])


def buttress_tops(k):
    """Below the third string course each corner has a pair of buttresses that end in weathered slopes, gables and finials."""
    for s in (1, -1):
        x0, x1 = sorted((-5.65 * s, -4.65 * s)); c = (x0 + x1) / 2
        slab(k, STONE, [(5.7, 16.6), (6.85, 16.6), (6.85, 17.0), (6.45, 17.5), (6.45, 17.9), (6.12, 18.7), (5.7, 18.7)], x0, x1)
        if k.lod < 2:
            k.extrude(STONE, [(x0 - .06, 16.45), (x1 + .06, 16.45), (c, 18.15)], (-6.98, -6.5))
            k.trim(STONE, [(x1 + .12, 16.4), (c, 18.25), (x0 - .12, 16.4)], [(0, 0), (0, .1), (.1, .1), (.1, -.35)], -6.98)
        if k.lod == 0:
            lozenge(k, STONE, c, 17.0, .24, -6.98, .05)
            for d in (1, -1): k.crockets(STONE, (c + d * .62, -6.9, 16.6), (c + d * .06, -6.9, 18.2), .36, .13, (d, 0))
        k.lathe(STONE, [(.1, 18.1), (.09, 18.5), (.2, 18.62), (.08, 18.75), (.07, 18.95), (.17, 19.02), (0, 19.3)], c, -6.85, n=k.pick(8, 4, 4))


def corbels(k):
    """Under the clock stage the ribs lean out as corbels and carry a row of little cusped arches."""
    if k.lod == 2: return
    prof = [(5.4, 44.7), (RIB, 44.7), (5.96, 45.2), (6.08, 45.65), (6.12, 45.75), (6.12, 45.95), (6.24, 46.2), (6.28, 46.45), (6.4, 46.6), (6.4, CORNICE + .1), (5.4, CORNICE + .1)]
    with k.piece() as p: slab(k, STONE, prof if k.lod == 0 else [prof[1], prof[3], prof[8], prof[9], (RIB - .1, prof[9][1])], -.15, .15)
    k.stamp(p, [(x, 0, 0) for x in RIBS])
    if k.lod == 0:
        with k.piece() as p:
            head(k, STONE, .15, BAY - .15, CORNICE + .1, -6.2, .16, 2, 'round')
            with k.soot(.45): k.poly(STONE, [(.15, -PANEL, CORNICE - .05), (BAY - .15, -PANEL, CORNICE - .05), (BAY - .15, -6.3, CORNICE - .05), (.15, -6.3, CORNICE - .05)][::1])
            k.box(STONE, (-.11, .11), (-6.46, -6.38), (46.75, 47.2), skip='back top')
        k.stamp(p, [(x, 0, 0) for x in RIBS[:-1]])


# ------------------------------------------------------------------ the clock stage

def dial(k):
    """Opal glass behind blue iron: a minute ladder, Roman numerals, a double ring and gilt glazing bars in the middle."""
    R = 3.46; n = k.pick(60, 30, 16); y = -6.6
    with k.at(0, y, DIAL):
        k.plate('clock-face', circle(3.56, n, turn=3 if n == 60 else 0))
        ring = lambda r, w, d: k.trim(IRON, circle(r, n, turn=3 if n == 60 else 0), [(-w / 2, 0), (-w / 2, d), (w / 2, d), (w / 2, 0)] if k.lod == 0 and w > .065 else [(-w / 2, d), (w / 2, d)], closed=True, angle=30)
        with k.tint(BLUE):
            for r, w, d in k.pick(((3.44, .08, .1), (3.23, .05, .06), (2.88, .05, .06), (2.67, .075, .08), (1.95, .07, .07), (1.81, .045, .05)), ((3.42, .12, .05), (3.05, .1, .04), (2.67, .09, .04), (1.9, .13, .04)), ((3.2, .4, .12), (1.9, .16, .12))): ring(r, w, d)
            if k.lod == 2: return
            if k.lod == 0:
                with k.piece() as p: k.box(IRON, (-.022, .022), (-.055, 0), (2.84, 3.3), skip='back top bottom')
                k.stamp(p, [place(roll=6 * i) for i in range(60) if i % 5])
            with k.piece() as p:    # at the five-minute marks a cross with leafy ends runs right across the ladder
                k.box(IRON, (-.035, .035), (-.08, 0), (2.67, 3.44), skip='back top bottom')
                if k.lod == 0:
                    k.plate(IRON, [(.05, 2.99), (.12, 2.95), (.21, 3.0), (.17, 3.05), (.21, 3.1), (.12, 3.15), (.05, 3.11), (0, 3.25), (-.05, 3.11), (-.12, 3.15), (-.21, 3.1), (-.17, 3.05), (-.21, 3.0), (-.12, 2.95), (-.05, 2.99), (0, 2.85)], y=-.084)
                    for r in (2.77, 3.34): k.plate(IRON, circle(.07, 4, 0, r), y=-.084)
            k.stamp(p, [place(roll=30 * i) for i in range(12)])
            for i, t in enumerate('XII I II III IV V VI VII VIII IX X XI'.split()):
                with k.at(2.31 * sin(i * pi / 6), 0, 2.31 * cos(i * pi / 6), roll=30 * i):
                    if k.lod == 0: k.numeral(IRON, t, .6, .06, weight=.125)
                    else: k.quad(IRON, *[(x * .08 * min(3, len(t)), -.05, z) for x, z in ((-1, -.31), (1, -.31), (1, .31), (-1, .31))])
        if k.lod: return
        bar = [(-.014, 0), (0, .03), (.014, 0)]
        with k.piece() as p:    # petals of the middle glazing
            for a, b in (((0, .3), (.2, .72)), ((.2, .72), (0, 1.18)), ((0, 1.18), (.3, 1.5)), ((.3, 1.5), (.245, 1.86))):
                for s in (1, -1): k.trim(GILT, [(a[0] * s, a[1]), (b[0] * s, b[1])], bar, caps=False)
            k.trim(GILT, [(0, 1.18), (0, 1.86)], bar, caps=False)
        k.stamp(p, [place(roll=30 * i) for i in range(12)])


def hand(kind, L):
    """Outlines of the two hands, pointing up. The minute hand is a plain blade with a tail like an axe, the hour hand has two round
    lobes below its point and a broad leaf for a tail."""
    if kind == 'minute': half = [(0, -.82), (.13, -.84), (.29, -.93), (.25, -.7), (.13, -.42), (.17, -.1), (.16, .3), (.08, L - .12), (0, L)]
    else: half = [(0, -.95), (.15, -.93), (.25, -.78), (.21, -.6), (.1, -.48), (.17, -.1), (.17, .15), (.1, .4), (.1, .88), (.17, .93), (.31, 1.0), (.33, 1.14), (.22, 1.26), (.1, 1.27), (.08, 1.5), (0, L)]
    return half + [(-x, z) for x, z in half[-2:0:-1]]


def blackletter(k, words, width, z, h, y):
    """An inscription too high to read: the upright strokes of each letter, tied top or bottom."""
    strokes = {'I': 1, 'M': 3, ' ': 0}; n = [strokes.get(c, 2) for c in words]; step = width / sum(m + .7 for m in n); x = -width / 2; q = []
    for i, m in enumerate(n):
        for j in range(m): q.append((x + step * (j + .1), x + step * (j + .72), z, z + h))
        if m > 1: q.append((x + step * .72, x + step * (m - .9), *((z + h * .84, z + h) if i % 3 else (z, z + h * .16))))
        x += step * (m + .7)
    for x0, x1, z0, z1 in q: k.box(GILT, (x0, x1), (y - .035, y), (z0, z1), skip='back top bottom')


def surround(k):
    """The gilded square round the dial, the inscription under it, shields and cresting over it, colonnettes either side."""
    f = -6.72; lo, hi = DIAL - 3.87, DIAL + 3.87; n = k.pick(60, 30, 16)
    rim = [(x, DIAL + z) for x, z in circle(3.52, n, turn=3 if n == 60 else 0)]; square = [(-3.78, lo), (3.78, lo), (3.78, hi), (-3.78, hi)]
    k.plate(STONE, [(-3.95, 50.4), (3.95, 50.4), (3.95, DECK + .2), (-3.95, DECK + .2)], [square], f)
    with k.shade(.9): k.plate(STONE, square, [rim], f + .05)
    def line(path, *bands):    # one moulding in several materials: each band is a material and its (across, proud) points
        for mat, prof in bands: k.trim(mat, path, prof, f, closed=True)
    line(rim, *k.pick([(STONE, [(0, -.14), (.02, .04), (.09, .02), (.17, .08)]), (GILT, [(.17, .08), (.18, .11), (.24, .1), (.26, -.05)])], [(STONE, [(0, -.12), (.12, .07)]), (GILT, [(.12, .09), (.24, .09), (.26, -.05)])], [(GILT, [(0, -.12), (0, .12), (.24, .12)])]))
    line(square, *k.pick([(GILT, [(-.13, -.05), (-.12, .05), (-.07, .05), (-.06, .01)]), (STONE, [(-.06, .01), (.0, .02), (.07, .1), (.12, .1)]), (GILT, [(.12, .1), (.13, .12), (.17, .12), (.18, 0)])], [(GILT, [(-.18, -.05), (-.1, .05), (.08, .08), (.1, 0)])], [(GILT, [(-.18, .12), (.08, .12)])]))
    if k.lod < 2:    # tracery in the corners: a quatrefoil with a gilt beast on blue, and two leaves to either side
        for sx in (1, -1):
            for sz in (1, -1):
                with k.at(3.05 * sx, f + .05, DIAL + 3.05 * sz):
                    k.trim(GILT, circle(.46, k.pick(12, 6, 4)), [(-.06, .0), (-.02, .08), (.03, .08), (.06, 0)] if k.lod == 0 else [(-.06, .06), (.05, .06)], closed=True)
                    if k.lod: k.lathe(GILT, [(0, -.24), (.24, 0), (0, .24)], n=5); continue
                    with k.tint('#2f55a8'), k.soot(.5): k.plate('paint', circle(.41, 12), y=-.006)
                    for a in range(4):    # the cusps between the four lobes
                        t = a * pi / 2; k.extrude(STONE, [(.43 * cos(t - .5), .43 * sin(t - .5)), (.43 * cos(t + .5), .43 * sin(t + .5)), (.2 * cos(t), .2 * sin(t))], (-.05, 0))
                    k.lathe(GILT, [(0, -.29), (.17, -.2), (.25, .02), (.17, .19), (0, .28)], y=-.03, n=7, angle=80)
                    for u, v, r in ((-.71, .27, .2), (.27, -.71, .2), (-1.12, .39, .13), (.39, -1.12, .13), (-1.42, .47, .08), (.47, -1.42, .08)):
                        k.trim(GILT, circle(r, 8 if r > .15 else 6, u * sx, v * sz), [(-.035, .0), (0, .06), (.03, .0)], closed=True)
                        if r > .1: k.lathe(STONE, [(0, -r * .7), (r * .55, 0), (0, r * .7)], u * sx, 0, v * sz, n=5)
    # Inscription: DOMINE SALVAM FAC REGINAM NOSTRAM VICTORIAM PRIMAM
    k.box(STONE, (-4.1, 4.1), (f - .1, f), (50.4, 51.0), skip='back')
    if k.lod == 0:
        blackletter(k, 'DOMINE SALVAM FAC REGINAM NOSTRAM VICTORIAM PRIMAM', 7.7, 50.56, .3, f - .1)
        for z in (50.46, 50.92): k.box(GILT, (-4.0, 4.0), (f - .13, f - .1), (z, z + .035), skip='back left right')
    else: k.plate(GILT, rect(7.8, .3, 0, 50.55), y=f - .1 - k.air)
    # Frieze with six shields of St George.
    k.box(STONE, (-3.98, 3.98), (f - .06, f), (hi + .16, hi + .24), skip='back'); step = 1.208
    if k.lod < 2:
        with k.piece() as p:
            shape = [(-.2, .3), (-.2, -.08), (0, -.32), (.2, -.08), (.2, .3)]
            with k.tint('#ece7da'): k.extrude('paint', shape, (f - .09, f)) if k.lod == 0 else k.plate('paint', shape, y=f - .09)
            with k.tint('#b01e24'): k.box('paint', (-.045, .045), (f - .1, f - .09), (-.26, .295), skip='back'); k.box('paint', (-.195, .195), (f - .101, f - .09), (.02, .11), skip='back')
        k.stamp(p, [(step * (i - 2.5), 0, 59.42) for i in range(6)])
    if k.lod == 0:
        with k.piece() as p: k.lathe(GILT, [(0, -.12), (.11, 0), (0, .12)], y=f - .03, n=6)
        k.stamp(p, [(step * (i - 3) + d, 0, 59.4) for i in range(7) for d in (-.12, .12)])
    # Pierced cresting: six little gables with lozenges, each with a finial.
    zig = [q for i in range(6) for q in ((step * (i - 3), 60.55), (step * (i - 2.5), 61.05))] + [(step * 3, 60.55)]
    holes = [[(step * (i - 2.5) + x, 60.35 + z) for x, z in circle(.27, 4, turn=0)] for i in range(6)] + [rect(.13, .5, step * (i - 3) + d, 59.95) for i in range(7) for d in (-.24, 0, .24) if abs(step * (i - 3) + d) < 3.6] if k.lod == 0 else []
    k.extrude(STONE, [(-step * 3, 59.75), (step * 3, 59.75), *zig[::-1]], (f - .02, f + .16), holes, skip='' if k.lod == 0 else 'back')
    if k.lod < 2: k.trim(GILT, zig[::-1], [(0, -.2), (0, .1), (.09, .08), (.09, -.2)], f)
    if k.lod == 0:
        k.box(GILT, (-3.7, 3.7), (f - .07, f), (59.78, 59.86), skip='back left right')
        with k.piece() as p: lozenge(k, GILT, 0, 0, .27, 0, .07)
        k.stamp(p, [(step * (i - 2.5), f, 60.35) for i in range(6)])
        with k.piece() as p: k.lathe(STONE, [(.085, 0), (.075, .28), (.13, .38)], n=6); k.lathe(GILT, [(.13, .38), (.08, .55), (0, .74)], n=6)
        k.stamp(p, [(step * (i - 2.5), f + .06, 61.05) for i in range(6)])
    for s in (-1, 1):    # colonnettes, chequered gilt and stone, with crowned tops
        x, y, r = 4.2 * s, f - .02, .235
        if k.lod == 0:
            rows, m = np.linspace(50.9, 61.4, 53), 8
            for mat, odd in ((GILT, 0), (STONE, 1)):
                q = []
                for a in range(m):
                    t0, t1 = [2 * pi * (a + d) / m + pi / m for d in (0, 1)]
                    if sin((t0 + t1) / 2) > .75: continue    # against the wall
                    p0, p1 = [(x + r * cos(t), y + r * sin(t)) for t in (t0, t1)]
                    q += [[(*p0, rows[j]), (*p1, rows[j]), (*p1, rows[j + 1]), (*p0, rows[j + 1])] for j in range(52) if (a + j) % 2 == odd]
                k._quads(mat, q)
            for z in (50.75, 53.35, 55.95, 58.55, 59.75, 61.3): k.lathe(GILT, [(r, 0), (r * 1.38, .08), (r, .2)], x, y, z, n=8)
            k.lathe(GILT, [(0, 50.25), (r * .7, 50.4), (r * 1.25, 50.65), (r * 1.25, 50.78)], x, y, n=8)
            k.lathe(GILT, [(r, 61.5), (r * 1.7, 61.78), (r * 1.7, 61.9), (r * 1.15, 61.95), (r * 1.25, 62.1), (r * .5, 62.32), (r * .5, 62.42), (0, 62.7)], x, y, n=8)
            for a in range(8): k.lathe(GILT, [(.06, 0), (0, .2)], x + r * 1.55 * cos(a * pi / 4), y + r * 1.55 * sin(a * pi / 4), 61.88, n=4)
        else: k.lathe(GILT, [(r, 50.4), (r, 61.5), (r * 1.7, 61.8), (0, 62.7)], x, y, n=4)


def clock_stage(k):
    """Everything on one face between the cornice and the belfry, apart from the dial itself."""
    if k.lod == 2:
        k.quad(STONE, (-6.3, -6.3, 47.9), (6.3, -6.3, 47.9), (6.3, -6.3, DECK), (-6.3, -6.3, DECK)); k.box(STONE, (-4.1, 4.1), (-6.72, -6.3), (50.4, 51), skip='back'); return
    sunk = lambda x0, x1, a: [(x0, a), (x0 + .04, a - .08), (x1 - .04, a - .08), (x1, a)]
    left = [(-6.3, 6.3), (-5.72, 6.3), (-5.72, 6.12), *(sunk(-5.62, -5.1, 6.12) + sunk(-5.0, -4.48, 6.12) if k.lod == 0 else [])]
    for end, z0, z1 in ([(-4.4, 6.12), (-4.4, 5.6)], 47.9, 50.5), ([(-3.9, 6.12)], 50.5, DECK):
        for p in (left + end, [(-x, a) for x, a in (left + end)[::-1]]): rise(k, STONE, p, z0, z1)
    # The arcade of brackets that carries the dial.
    w, x0 = 8.8 / 7, -4.4
    for i in range(7):
        with k.at(x0 + w * i, -5.75):
            ring = [(0, 47.9), (w, 47.9), (w, 50.5), (0, 50.5)]
            if i % 2 == 0: k.wall(STONE, ring, [Window(w / 2 + d, 48.95, .3, 1.15, 'pointed', cusps=1, reveal=.12, bars=(1, 1), frame=None) for d in (-.2, .2)])
            else:
                k.wall(STONE, ring)
                if k.lod == 0:
                    for c in (w / 2 - .4, w / 2): head(k, STONE, c + .02, c + .38, 50.1, 0, .06)
            if k.lod == 0:
                k.box(STONE, (.14, w - .14), (-.32, 0), (48.2, 48.72), bevel=.02, skip='back bottom left right')
                for j, c in enumerate((w / 2 - .24, w / 2 + .24)):
                    if j: [k.box(STONE, (c + d - .025, c + d + .025), (-.36, -.32), (48.28, 48.62), skip='back top bottom') for d in (-.14, -.05, .04, .13)]
                    else: lozenge(k, STONE, c, 48.45, .17, -.32, .05)
    prof = [(5.7, 48.75), (5.95, 48.85), (6.12, 49.1), (6.1, 49.35), (6.22, 49.5), (6.38, 49.75), (6.42, 50.0), (6.72, 50.25), (6.76, 50.45), (5.7, 50.45)]
    with k.piece() as p: slab(k, STONE, prof if k.lod == 0 else prof[::3] + prof[-1:], -.13, .13)
    k.stamp(p, [(x0 + w * i, 0, 0) for i in range(8)])
    if k.lod == 0:
        with k.piece() as p: head(k, STONE, .12, w - .12, 50.45, -6.35, .12, 2, 'round')
        k.stamp(p, [(x0 + w * i, 0, 0) for i in range(7)])
    k.poly(STONE, [(-4.4, -5.6, 50.45), (4.4, -5.6, 50.45), (4.4, -6.72, 50.45), (-4.4, -6.72, 50.45)])
    for s in (1, -1): k.quad(STONE, *[(s * 3.95, a, z) for a, z in ((-6.72, 50.45), (-6.1, 50.45), (-6.1, DECK + .2), (-6.72, DECK + .2))][::s])
    k.poly(STONE, [(-3.95, -6.72, DECK + .2), (3.95, -6.72, DECK + .2), (3.95, -5.4, DECK + .2), (-3.95, -5.4, DECK + .2)])
    # Strings and pierced parapet on the piers.
    for s in (1, -1):
        path = [(-6.3 * s, 6.3), (-5.72 * s, 6.3), (-5.72 * s, 6.12), (-4.45 * s, 6.12)][::s]; plan = [(x, -a) for x, a in path]
        k.sweep(STONE, plan, [(0, 0), (.1, .06), (.13, .2), (.13, .34), (0, .5)], 50.45, False); k.sweep(STONE, plan, [(0, 0), (.1, .05), (.24, .22), (.24, .36), (.06, .5), (0, .5)], DECK - .5, False)
        if k.lod == 0:
            for z in (53.6, 56.3):
                for c in (-5.36, -4.74):
                    with k.soot(.4): k.plate(STONE, rect(.44, .92, c * s, z - .47), y=-6.04 - k.air)
                    lozenge(k, STONE, c * s, z + .2, .23, -6.04, .09); lozenge(k, STONE, c * s, z - .22, .23, -6.04, .09)
            for x0_, x1_ in ((-5.58, -5.14), (-4.96, -4.52)):
                for z in (58.95, 50.3, 53.1, 55.8): head(k, STONE, *sorted((x0_ * s, x1_ * s)), z, -6.04, .07, hollow=.5)
            ring = [(-6.3 * s, DECK), (-4.45 * s, DECK), (-4.45 * s, DECK + .7), (-6.3 * s, DECK + .7)]
            k.extrude(STONE, ring, (-6.3, -6.14), [arch(.17, .42, 'pointed', None, 2, s * (-6.08 + .235 * i), DECK + .12) for i in range(7)], skip='')
        else: k.box(STONE, sorted((-6.3 * s, -4.45 * s)), (-6.3, -6.14), (DECK, DECK + .7))


def corners(k):
    """Free-standing pinnacles with flying arches, and gargoyles, at the four corners of the clock stage."""
    with k.at(yaw=45):
        d = 6.02 * sqrt(2)
        if k.lod == 2: k.lathe(STONE, [(.3, DECK - .4), (.26, 62.2), (0, 63.8)], 0, -d, n=4); return
        with k.at(0, -d, 0):
            k.lathe(STONE, [(.34, DECK - .5), (.34, DECK + .5), (.27, DECK + .62), (.25, 61.9), (.33, 62.0), (.33, 62.12), (.24, 62.2), (.05, 63.45), (.13, 63.52), (.05, 63.6), (0, 63.85)], n=k.pick(8, 4, 4))
            if k.lod == 0:
                for a in range(8): k.crockets(STONE, (.22 * cos(a * pi / 4), .22 * sin(a * pi / 4), 62.3), (.06 * cos(a * pi / 4), .06 * sin(a * pi / 4), 63.4), .3, .09, (cos(a * pi / 4), sin(a * pi / 4)))
        top = [(d - .1, 61.2), (d - .1, 61.6), (d - .55, 61.95), (d - 1.05, 62.35), (7.3, 62.6), (7.3, 62.2), (d - 1.05, 61.95), (d - .7, 61.62), (d - .42, 61.0)]
        slab(k, STONE, top[::-1], -.09, .09)
        for z, q, r in ((DECK - .3, 6.3 * sqrt(2), 1.25), (CORNICE + .5, 6.4 * sqrt(2), .8)):    # gargoyles leaning out of the cornices
            slab(k, STONE, [(q - .3, z - .22), (q + r * .55, z - .06), (q + r * .72, z - .12), (q + r, z - .02), (q + r, z + .1), (q + r * .8, z + .3), (q + r * .6, z + .2), (q - .3, z + .2)], -.13, .13, .04)


# ------------------------------------------------------------------ belfry, roofs, lantern

def belfry(k):
    a = 5.46
    if k.lod == 2:
        k.quad(STONE, (-a, -a, DECK), (a, -a, DECK), (a, -a, 60.6), (-a, -a, 60.6)); k.quad(STONE, (-a, -a, 63.4), (a, -a, 63.4), (a, -a, 64.2), (-a, -a, 64.2))
        for x0, x1 in ((-a, -4.1), (4.1, a)): k.quad(STONE, (x0, -a, 60.6), (x1, -a, 60.6), (x1, -a, 63.4), (x0, -a, 63.4))
        with k.soot(.35): k.quad(STONE, (-4.1, -a, 60.6), (4.1, -a, 60.6), (4.1, -a, 63.4), (-4.1, -a, 63.4))
        return
    w = 8.05 / 7; k.wall(STONE, [(-4.03, DECK), (4.03, DECK), (4.03, 64.2), (-4.03, 64.2)], [Window(w * (i - 3), DECK + .55, .93, 63.98 - DECK - .55, 'pointed', reveal=.16, fill=None) for i in range(7)], -a)
    for i in range(7):    # an inner order, set back: a cusped light with two eyelets over it
        with k.at(w * (i - 3), -a + .16):
            outer, r = head_curve(.93, 'pointed', None, k.pick(6, 2, 1)); s = 63.98 - r
            open_ = [arch(.7, 62.95 - DECK - .6, k.pick('ogee', 'pointed', 'flat'), k.pick(.62, .5, 0), k.pick(3, 1, 1), 0, DECK + .6)]
            if k.lod == 0: open_ += [[(d * x, z) for x, z in ((.06, 63.0), (.3, 62.95), (.3, 63.25), (.06, 63.72))][::d] for d in (1, -1)]
            k.plate(STONE, [(-.465, DECK + .55), (.465, DECK + .55)] + [(x, s + z) for x, z in outer], open_)
            for q in open_: q = ccw(q, -1); k.grid(STONE, [np.insert(q, 1, .35, axis=1), np.insert(q, 1, 0, axis=1)], closed=True, level=True)
    for s in (1, -1):
        path = [(-a, a), (-a + .3, a), (-a + .3, a - .08), *([(-4.86, a - .08), (-4.82, a - .16), (-4.36, a - .16), (-4.32, a - .08)] if k.lod == 0 else []), (-4.2, a - .08), (-4.2, a), (-4.03, a)]
        rise(k, STONE, path if s > 0 else [(-x, q) for x, q in path[::-1]], DECK, 64.2)
        if k.lod == 0:
            for z in (64.1, 62.9): head(k, STONE, *sorted((-4.8 * s, -4.38 * s)), z, -a + .16, .07)
            lozenge(k, STONE, -4.59 * s, 63.4, .19, -a + .16, .08)


def crest(k, half, z, h, step):
    """Iron cresting: a rail with gilt leaves, on all four sides."""
    ring = rect(2 * half, 2 * half, 0, -half)
    with k.tint(GREY): k.sweep(IRON, ring, [(-.025, 0), (.025, 0), (.025, .05), (-.025, .05), (-.025, 0)], z + h * .42)
    if k.lod: return
    with k.piece() as p:
        with k.tint(GREY): k.lathe(IRON, [(.02, 0), (.02, h * .62)], n=3)
        for u, r in ((h * .58, h * .16), (h * .24, h * .1)): k.lathe(GILT, [(0, u), (r, u + r * 1.2), (0, u + r * 2.7)], n=3)
    k.stamp(p, k.along(ring, step, True, z))


def shield(k, mat, h):
    ring = [(-.19, h * .52), (-.19, h * .1), (0, -h * .12), (.19, h * .1), (.19, h * .52)]
    if k.lod: k.plate(mat, ring, y=-.1)
    else: k.extrude(mat, ring, (-.1, .06), bevel=.02)


def iron_cornice(k, half, z, h, shields):
    """Painted iron cornice: gilt leaves in a hollow, shields hung on it, bosses at the corners."""
    ring = rect(2 * half, 2 * half, 0, -half)
    with k.tint(GREY): k.sweep(IRON, ring, k.pick([(-.45, 0), (-.05, .02), (-.02, .1), (-.1, .2), (-.1, h * .62), (.04, h * .7), (.12, h * .78), (.12, h * .92), (.05, h), (-.5, h)], [(-.45, 0), (-.05, .02), (-.1, h * .6), (.12, h * .8), (.05, h), (-.5, h)], [(-.45, 0), (.05, h * .6), (.05, h), (-.5, h)]), z)
    if k.lod == 2: return
    if k.lod == 1:
        k.sweep(GILT, ring, [(-.07, h * .24), (-.03, h * .4), (-.07, h * .56)], z)
    else:
        k.sweep(GILT, ring, [(-.075, h * .2), (-.075, h * .62)], z, caps=False)
        with k.piece() as p: k.mesh(GILT, [(-.17, 0, 0), (.17, 0, .04), (.07, 0, .3), (-.07, 0, .26), (0, -.12, .13), (.12, -.06, .2), (-.13, -.06, .08)], [(0, 6, 4, 3), (0, 1, 4, 6), (1, 5, 4), (1, 2, 5), (5, 2, 4), (2, 3, 4)], 60)
        k.stamp(p, k.along(ring, .33, True, z + h * .24, out=-.09))
    places = k.along(ring, 2 * half / shields, True, z + h * .16); gold, red = ((4, 5), 3) if shields == 8 else ((2, 3), None)
    corners = [place(yaw=a + 45) @ place(0, -(half + .02) * sqrt(2), z + h * .16) for a in (0, 90, 180, 270)]
    for colour, boss, at in (('#1f6b46', GILT, [m for i, m in enumerate(places) if i % shields not in (*gold, red)]), (None, None, [m for i, m in enumerate(places) if i % shields in gold]), ('#8f2230', STONE, [m for i, m in enumerate(places) if i % shields == red] + corners)):
        with k.piece() as p:
            with k.tint(colour or GREY): shield(k, 'paint' if colour else GILT, h)
            if boss and k.lod == 0: k.lathe(boss, [(0, h * .1), (.1, h * .24), (0, h * .38)], y=-.1, n=5)
        k.stamp(p, at)


def standard(k, x, y, z, h, wings):
    """Iron rod with gilt leaves at a roof corner, braced by a shorter gilt post outside it."""
    if k.lod == 2: return
    with k.tint(GREY): k.lathe(IRON, [(.055, 0), (.05, h * .35), (.03, h * .4), (.025, h * .95), (0, h)], x, y, z, n=k.pick(6, 3, 3))
    k.lathe(GILT, [(.07, 0), (.07, h * .3), (.12, h * .33), (.05, h * .36)], x, y, z, n=k.pick(6, 4, 4))
    with k.at(x, y, z + h * .68, yaw=45):
        for r in (0, 90):
            with k.at(yaw=r): k.extrude(GILT, [(-wings, .1), (-wings * .5, -.04), (0, .03), (wings * .5, -.04), (wings, .1), (wings * .55, .16), (0, .12), (-wings * .55, .16)], (-.02, .02), skip='')
    if k.lod == 0: k.lathe(GILT, [(0, h * .86), (.09, h * .89), (.03, h * .92), (.07, h * .95), (0, h)], x, y, z, n=6)


LOWER = [(64.75, 5.62), (65.4, 5.42), (66.4, 5.02), (67.5, 4.57), (68.6, 4.16), (69.7, 3.78), (70.8, 3.5), (71.6, 3.34), (72.2, 3.26)]
UPPER = [(77.6, 2.78), (78.3, 2.52), (79.4, 2.2), (80.8, 1.84), (82.3, 1.53), (84.0, 1.18), (85.6, .88), (87.2, .62), (88.8, .4), (90.2, .28)]


def tiles(k, prof, step, course):
    """Concave four-sided roof of grey cast-iron tiles: `course` high, each lapping over the one below, with rolls over the joints
    every `step`, and gilt leaves up its corners."""
    zs, hs = [q[0] for q in prof], [q[1] for q in prof]; size = .27 if hs[0] > 4 else .2
    with k.tint(GREY):
        if k.lod: k.lathe(IRON, [(h * sqrt(2), z) for z, h in (prof[::2] + ([prof[-1]] if len(prof) % 2 == 0 else []) if k.lod == 1 else [prof[0], prof[len(prof) // 2], prof[-1]])], n=4, turn=45, angle=20)
        else:
            run = np.concatenate([[0], np.cumsum(np.hypot(np.diff(zs), np.diff(hs)))]); n = round(run[-1] / course); at = [(float(np.interp(t, run, zs)), float(np.interp(t, run, hs))) for t in np.linspace(0, run[-1], n + 1)]
            for i, ((z0, h0), (z1, h1)) in enumerate(zip(at, at[1:])):
                k.lathe(IRON, [((h0 + .035) * sqrt(2), z0), (h1 * sqrt(2), z1)], n=4, turn=45)
                if i:
                    with k.soot(.35): k.lathe(IRON, [((h0 - .01) * sqrt(2), z0), ((h0 + .035) * sqrt(2), z0)], n=4, turn=45)
            with k.piece() as q:
                for i in range(-int(hs[0] / step), int(hs[0] / step) + 1):
                    x = i * step; pts = [(z, h) for z, h in prof if h > abs(x) + .05]
                    if len(pts) > 1: k.grid(IRON, [[(x - .03, -h + .005, z), (x, -h - .085, z), (x + .03, -h + .005, z)] for z, h in pts], angle=80)
            k.stamp(q, SIDES)
    if k.lod < 2:
        with k.piece() as q:
            for (z0, h0), (z1, h1) in zip(prof, prof[1:]): k.crockets(GILT, (h0, -h0, z0), (h1, -h1, z1), .6, size if h0 > 1 else .13, (1, -1))
        k.stamp(q, SIDES)


def lucarne(k, w, h):
    """Gabled window on the lower roof: gilt posts, a wide pierced gable with gilt leaves, black inside. Its foot is at the frame's origin."""
    t, e = .62, .2; tip, eave = h + t, h - .1
    with k.tint(GREY):
        for s in (1, -1): k.quad(IRON, *[(s * w / 2, a, b) for a, b in ((0, 0), (.9, 0), (.9, h), (0, h))][::s]); k.quad(IRON, *[(s * x, a, b) for x, a, b in ((0, -.1, tip), (w / 2 + e, -.1, eave), (w / 2 + e, 1.0, eave), (0, 1.0, tip))][::s])
        k.plate(IRON, [(-w / 2 - e, eave), (w / 2 + e, eave), (0, tip)], y=-.1)
    with k.soot(.12):
        k.quad('iron-black', (-w / 2, .05, 0), (w / 2, .05, 0), (w / 2, .05, h), (-w / 2, .05, h)); k.quad('iron-black', (-w / 2 - e, -.1, eave), (-w / 2 - e, .1, eave), (w / 2 + e, .1, eave), (w / 2 + e, -.1, eave))
        k.plate('iron-black', [(-.25, eave + .1), (.25, eave + .1), (0, tip - .2)], y=-.1 - k.air)
    if k.lod: k.trim(GILT, [(w / 2 + e, eave), (0, tip), (-w / 2 - e, eave)], [(-.05, .13), (.05, .13)], 0, caps=False); return
    for s in (1, -1):
        k.box(GILT, sorted((s * (w / 2 - .04), s * (w / 2 + .04))), (-.06, .03), (-.16, h), skip='back top'); a, b = (s * (w / 2 + e), -.1, eave), (0, -.1, tip)
        for q in (.3, .62): k.lathe(GILT, [(0, -.06), (.055, .02), (0, .11)], *(np.array(a) * (1 - q) + np.array(b) * q + (s * .035, 0, .04)), n=4)
    k.trim(GILT, [(w / 2 + e, eave), (0, tip), (-w / 2 - e, eave)], [(-.045, 0), (-.045, .045), (.02, .045), (.02, 0)], -.1, caps=False)
    k.lathe(GILT, [(.03, tip), (.03, tip + .1), (.1, tip + .2), (.03, tip + .29), (0, tip + .42)], 0, -.1, n=4)


def gablet(k, w, h):
    """Little three-cornered air hole on the upper roof, black in a gilt frame."""
    with k.soot(.12): k.plate('iron-black', [(-w / 2, 0), (w / 2, 0), (0, h)], y=-.02)
    with k.tint(GREY):
        for s in (1, -1): k.quad(IRON, *[(s * x, a, b) for x, a, b in ((0, -.05, h + .04), (w / 2 + .05, -.05, 0), (w / 2 + .05, .5, 0), (0, .5, h + .04))][::s])
    k.trim(GILT, [(w / 2 + .02, -.02), (0, h), (-w / 2 - .02, -.02)], [(-.03, 0), (-.03, .07), (.05, .07), (.05, 0)], -.02, caps=False)
    if k.lod: return
    for s in (1, -1): k.lathe(GILT, [(0, -.05), (.05, .02), (0, .1)], s * (w * .27 + .05), -.06, h * .48, n=4)
    k.lathe(GILT, [(.03, h), (.07, h + .12), (0, h + .3)], 0, -.05, n=4)


def on_roof(prof, z):
    return float(np.interp(z, [q[0] for q in prof], [q[1] for q in prof]))


def lantern(k):
    """The Ayrton Light's gilded arcade, on its corbelled gallery."""
    z0, z1, a = 72.75, 76.65, 2.88
    ring = lambda h: rect(2 * h, 2 * h, 0, -h)
    with k.tint(DARK): k.sweep(IRON, ring(3.26), k.pick([(-.3, 0), (0, 0), (.06, .1), (.2, .22), (.26, .4), (.26, .52), (-.5, .56)], [(-.3, 0), (0, 0), (.26, .4), (.26, .52), (-.5, .56)], [(0, 0), (.26, .3), (.26, .56), (-.5, .56)]), 72.2)
    if k.lod == 0:
        with k.piece() as p: k.mesh(GILT, [(-.14, 0, .2), (0, 0, -.12), (.14, 0, .2), (0, -.13, .06), (0, -.03, .3)], [(0, 1, 3), (1, 2, 3), (3, 2, 4), (0, 3, 4)], 60)
        k.stamp(p, k.along(ring(3.5), .33, True, 72.45))
        with k.tint(DARK):
            for u in (.35, .72, 1.0): k.sweep(IRON, ring(3.44), [(-.016, 0), (.016, 0), (.016, .032), (-.016, .032), (-.016, 0)], z0 + u)
            with k.piece() as p: k.lathe(IRON, [(.02, 0), (.02, 1.05), (.04, 1.1), (0, 1.22)], n=4)
            k.stamp(p, k.along(ring(3.44), .8, True, z0, ends=True))
    if k.lod == 2:
        with k.piece() as p:
            k.plate('glass-window', rect(5.4, 2.4, 0, z0), y=.12 - a, win=-1); k.quad(GILT, (-a, -a, 75.0), (a, -a, 75.0), (a, -a, z1), (-a, -a, z1))
            for x in (-2.6, -1.29, -.43, .43, 1.29, 2.6): k.plate(GILT, rect(.56 if abs(x) > 2 else .14, 75 - z0, x, z0), y=-a)
        k.stamp(p, SIDES); return
    with k.piece() as face:
        w = .86; posts = [w * (i - 2.5) for i in range(6)]
        prof = [(.075, 0), (.045, .16), (.045, 2.1), (.08, 2.2), (.05, 2.3), (.05, 3.5), (.08, 3.6), (0, 3.9)]
        with k.piece() as p: k.lathe(GILT, prof if k.lod == 0 else [(.07, 0), (.07, 3.8)], n=k.pick(6, 3, 3), angle=50)
        k.stamp(p, [(x, -a - .05, z0) for x in posts + [-2.62, 2.62]])
        for i in range(5):    # dark netting by day; when either House sits after dark the light is on, so its number is 0: the first to be lit
            k.window(GILT, Window(w * (i - 2), z0, w, z1 - z0, bars=(1, 1), frame=None, reveal=.16, jamb='iron-black', lit=0), -a)
            with k.at(w * (i - 2), -a):
                k.extrude(GILT, [(w / 2, 74.7), (w / 2, z1), (-w / 2, z1), (-w / 2, 74.7)] + [(x, 74.7 + z) for x, z in head_curve(w * .9, 'pointed', .55, k.pick(3, 2, 1), k.pick(1, 0, 0), .12)[0][::-1]], (0, .1), [arch(.27, 1.12, 'pointed', None, 2, d, 75.36, 0) for d in (-.185, .185)] if k.lod == 0 else [], skip='')
                if k.lod == 0: k.trim(GILT, [(w / 2 - .06, 74.7), (0, 75.75), (-w / 2 + .06, 74.7)], [(-.03, 0), (-.03, .08), (.03, .08), (.03, 0)])
        for s in (1, -1):    # solid ends
            k.extrude(GILT, rect(.71, z1 - z0, s * 2.51, z0), (-a, .12 - a))
            if k.lod == 0:
                for c in (2.27, 2.62):
                    k.box('iron-black', tuple(sorted((s * c + .02 * s, s * c + .2 * s))), (-a - .012, -a), (z0 + .3, 74.6), skip='back'); head(k, GILT, *sorted((s * c, s * c + .25 * s)), z1 - .2, -a, .05)
    k.stamp(face, SIDES)
    with k.piece() as post:    # gilt posts at the gallery corners, tied back to the arcade
        c = 3.42; k.lathe(GILT, [(.09, 72.3), (.09, 74.3), (.12, 74.36), (.06, 74.5), (.06, 75.6), (.1, 75.7), (0, 76.5)], c, -c, n=k.pick(6, 3, 3))
        if k.lod == 0: k.tube(GILT, [(c - .5 * t, -c + .5 * t, 74.4 + .8 * t ** .5) for t in (0, .1, .3, .6, 1)], .03, 4)
    k.stamp(post, SIDES)


def finial(k):
    """Gilt collar, coronet, a spray of flowers on scrolls, an open orb and the cross."""
    k.lathe(GILT, [(.28 * 1.414, 90.2), (.25 * 1.414, 90.9)], n=4, turn=45)
    with k.tint(GREY): k.lathe(IRON, [(.25 * 1.414, 90.9), (.34 * 1.414, 91.1), (.6 * 1.414, 91.45), (.62 * 1.414, 91.7), (0, 91.7)], n=4, turn=45)
    k.lathe(GILT, [(.09, 91.6), (.08, 92.4), (.16, 92.5), (.07, 92.62), (.05, 93.9), (.12, 94.0), (.04, 94.12), (.035, 94.9)], n=k.pick(8, 4, 4))
    if k.lod < 2:
        k.sweep(GILT, rect(1.24, 1.24, 0, -.62), [(0, 0), (.05, .02), (.05, .12), (0, .14)], 91.55)
    if k.lod == 0:
        with k.piece() as p: k.lathe(GILT, [(.05, 0), (.06, .12), (.02, .2), (.05, .26), (0, .36)], n=4)
        k.stamp(p, k.along(rect(1.24, 1.24, 0, -.62), .31, True, 91.68, ends=True))
    with k.piece() as p:
        for lift, out, up in ((92.7, .95, .5), (93.0, .62, .95)):
            t = np.linspace(0, 1, k.pick(7, 4, 2)); pts = [(0, -(.05 + out * sin(q * 1.9) / sin(1.9 if out > .8 else 1.57)), lift + up * (sin(q * 2.6) * .8 + q * .15)) for q in t]
            k.tube(GILT, pts, .022 if k.lod == 0 else .04, 4 if k.lod == 0 else 3); k.ball(GILT, .1, *pts[-1], n=k.pick(6, 4, 4))
    k.stamp(p, [(0, 0, 0, a) for a in (0, 45, 90, 135, 180, 225, 270, 315)][::k.pick(1, 2, 2)])
    if k.lod == 0:
        for a in (0, 60, 120): k.tube(GILT, [(.25 * cos(t) * cos(radians(a)), .25 * cos(t) * sin(radians(a)), 95.2 + .27 * sin(t)) for t in np.arange(12) * pi / 6], .022, 4, closed=True)
        k.tube(GILT, [(.25 * cos(t), .25 * sin(t), 95.2) for t in np.arange(12) * pi / 6], .025, 4, closed=True); k.ball(GILT, .09, z=95.2)
    else: k.ball(GILT, .24, z=95.2, n=4)
    for x, z in ((.05, (95.4, 96.3)), (.2, (95.85, 95.97))): k.box(GILT, (-x, x), (-.035, .035), z, skip='')


# ------------------------------------------------------------------ all together

def build(k):
    with k.at(yaw=site.yaw('w123557148')):
        if k.lod < 2:
            with k.label('shaft'):
                with k.piece() as p: shaft_face(k)
                k.stamp(p, SIDES)
            with k.label('corbels, buttresses'):
                with k.piece() as p: buttress_tops(k); corbels(k)
                k.stamp(p, SIDES)
            with k.label('strings'):
                for i, z in enumerate(STRINGS):
                    with k.soot(.5): k.sweep(STONE, string_plan(k, i < 3), [(-.05, -.12), (.17, .07)], z, caps=False)
                    k.sweep(STONE, string_plan(k, i < 3), [(.17, .07), (.17, .17), (-.05, .42)], z)
                k.sweep(STONE, string_plan(k, True), [(.16, FOOT), (.16, .75), (.1, .85), (.1, 1.0), (-.05, 1.2)], 0)
        else:
            with k.label('shaft'):    # far off the recesses are only a darker stripe and the string courses a line
                with k.piece() as p:
                    for half, z0, z1 in ((6.45, FOOT, 17), (5.95, 18.6, CORNICE)):
                        edges = [-half, *(x + d for x in RIBS for d in (-.2, .2)), half]; edges = [edges[0], *edges[2:-2], edges[-1]]
                        for i, (x0, x1) in enumerate(zip(edges, edges[1:])):
                            with k.shade(.56) if i % 2 else k.at(): k.plate(STONE, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y=-half)
                    for half, a, b in ((6.45, 1.5, 7.6), (6.45, 10.9, 15.8), (5.95, 20.2, 26.6), (5.95, 29.6, 36), (5.95, 39, 45.2)):
                        for i in LIT: k.plate('glass-window', rect(.34, b - a, RIBS[i] + BAY / 2, a), y=-half - k.air)
                k.stamp(p, SIDES); k.lathe(STONE, [(6.45 * 1.414, 17), (5.95 * 1.414, 18.6)], n=4, turn=45)
                for z in STRINGS: k.sweep(STONE, rect(12.9, 12.9, 0, -6.45) if z < 17 else rect(11.9, 11.9, 0, -5.95), [(0, 0), (.25, .15), (0, .4)], z)
        with k.label('clock stage'):
            square = rect(2 * HALF, 2 * HALF, 0, -HALF)
            k.sweep(STONE, square, k.pick([(-.4, -.05), (.2, 0), (.24, .08), (.16, .16), (.14, .34), (.22, .46), (.38, .52), (.46, .6), (.46, .72), (.2, .95)], [(-.4, -.05), (.24, 0), (.46, .55), (.46, .72), (.2, .95)], [(-.15, 0), (.46, .5), (.46, .72), (.2, .95)]), CORNICE)
            if k.lod == 0:
                with k.piece() as p: k.mesh(STONE, [(0, -.12, 0), *((r * cos(a), y, r * sin(a)) for a, r, y in ((i * pi / 5, .19 if i % 2 else .13, .02) for i in range(10)))], [(0, i + 1, (i + 1) % 10 + 1) for i in range(10)], 20)    # a rose over every rib
                k.stamp(p, k.along(square, BAY, True, CORNICE + .27, out=.14))
            for name, part in (('clock stage', clock_stage), ('surround', surround), ('dial', dial), ('belfry', belfry), ('pinnacles', corners)):
                with k.label(name):
                    with k.piece() as p: part(k)
                    k.stamp(p, SIDES)
            k.floor('lead', rect(12.5, 12.5, 0, -6.25), [rect(8, 8, 0, -4)], z=DECK - .02)
            with k.soot(.18): k.prism('stone-dark', rect(8.6, 8.6, 0, -4.3), (DECK, 64.3), skip='top bottom')
            for name, a in zip('snew', (0, 180, 90, 270)):
                with k.at(yaw=a), k.at(0, -6.66, DIAL), k.tint(BLUE): k.hands(name, 1.82, 3.35, IRON, gap=.1, style=hand)
        with k.label('roofs'):
            iron_cornice(k, 5.75, 63.95, .8, 8); iron_cornice(k, 3.12, 76.65, .95, 6); tiles(k, LOWER, .62, .74); tiles(k, UPPER, .47, .56)
            with k.label('cresting'): crest(k, 5.72, 64.75, .85, .3); crest(k, 3.1, 77.6, .8, .27)
            with k.label('lantern'): lantern(k)
            for c, z, h, wings in ((5.62, 64.7, 4.6, .42), (3.0, 77.55, 4.3, .3)): [standard(k, x * c, y * c, z, h, wings) for x in (1, -1) for y in (1, -1)]
            if k.lod < 2:
                with k.label('lucarnes'):
                    for prof, rows, part in ((LOWER, ((66.3, (-3.22, -1.1, 1.1, 3.22)), (68.4, (-2.1, 0, 2.1))), lambda: lucarne(k, .56, .68)), (UPPER, ((79.0, (-1.25, 0, 1.25)), (81.5, (-.68, .68)), (84.3, (0,)), (87.1, (0,))), lambda: gablet(k, .48, .46))):
                        with k.piece() as p: part()
                        k.stamp(p, [place(yaw=a) @ place(x, -on_roof(prof, z) - .1, z, 0, 1 if z < 86 else .75) for a in (0, 90, 180, 270) for z, xs in rows for x in xs])
            with k.label('finial'): finial(k)
        # Floodlights: gold from below, one near and one far where there is room (south is the roof of the Palace, east a low
        # building, north a strip above the street), then a bright ledge under the gilt cornice.
        for a, spots in {0: [(-13, 22.3, 34, 11000)], 90: [(-15, 5.9, 12, 9000), (-26, 5.9, 33, 70000)], 180: [(-14, 3.8, 10, 9000), (-17, 3.8, 33, 45000)], 270: [(-15, .5, 6.5, 9000), (-26, .5, 30, 80000)]}.items():
            with k.at(yaw=a):
                for y, z, up, lumens in spots: k.flood(0, y, z, (0, -6, up), 2200, lumens)
                for x in (-2.9, 2.9): k.flood(x, -6.35, 60.0, (x * .9, -5.6, 65), 2800, 2200)


export(site, build, 'Published heights: dial centre 54.9 m, tip 96.3 m. The 1 m survey shows the tower wrapped in scaffolding up to 65 m.')
