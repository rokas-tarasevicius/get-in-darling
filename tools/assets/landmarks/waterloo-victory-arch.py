"""The Victory Arch, main front of Waterloo station (J. R. Scott, 1922), with the wings on both sides of it. 2024.
OSGB origin 531002, 180004, ground 7.1 m OD. Plan from OSM, half a metre to a metre before the wall of the map, so that it stands clear of it; the station itself stays.
Heights from the laser (parapet 28.0, roof 29.6 m OD), shared out by a photograph square to the front: the way in 7.1 wide, springing 7.8, crown 11.4, arch 10.8 across,
pedestals 7.5, letters 17, cornice 19.3, parapet 20.9, slate storey 22.5. The laser also has the pedestals, which places the arch. Left group 1914, Bellona; right group 1918, Peace; Britannia over the cornice.
The hall behind the arch is the station's own way in (`waterloo-6` in content/stations.json).
"""
from lib import *
from figures import *

site = Site('waterloo-victory-arch', 'Victory Arch, Waterloo station', 531002, 180004, 7.1, radius=45)
P, B, N = 'stone-portland', 'iron-painted', '#1f2b45'
LOW, BASE, TOP, ROOF = -2.6, 8.5, 18.3, 19.6
# left to right for somebody who stands before it, which is from east to west
PLAN = [(28.9, -.2), (19.8, 2.55), (18.15, 2.55), (14.55, -1.1), (-4.9, .5), (-12.3, 6.55), (-15.2, 6.55), (-17.6, 3.9)]
C, R = 10.6, 3.55                                                           # the arch: along the middle wall, and half its width
SPRING, OUT, FAN = 7.8, 5.1, 7.15


def around(x0, x1, holes):
    """The pieces of a course between x0 and x1 that windows leave over."""
    l = [(x0, x1)]
    for a, b in holes: l = [q for p, r in l for q in ((p, min(r, a)), (max(p, b), r)) if q[1] - q[0] > .12]
    return l


def courses(k, w, holes, z0=-.4, z1=BASE - .1, x0=0., out=.09):
    """Channelled stone of the lower floors: long courses with a deep joint between them."""
    n = 13; h = (z1 - z0) / n
    if k.lod == 2: return
    for i in range(n):
        a, b = z0 + i * h, z0 + (i + 1) * h - .07
        for p, q in around(x0, w, [(o.x - o.w / 2 - .02, o.x + o.w / 2 + .02) for o in holes if o.z < b and o.z + o.h > a]): k.box(P, (p, q), (-out, .02), (a, b), skip='back', bevel=.02 if k.lod == 0 else 0)


def pane(x, z, w, h, **kw): return Window(x, z, w, h, reveal=.28, bars=(2, 3), bar=.05, frame='timber', **kw)


def crest(k, x, z):
    """Arms under a broken pediment, over the windows of the first floor."""
    if k.lod == 2: return
    k.box(P, (x - .95, x + .95), (-.22, .02), (z, z + .16), skip='back')
    with k.soot(.85): k.extrude(P, [(x - .4, z + .55), (x - .2, z + .3), (x, z + .2), (x + .2, z + .3), (x + .4, z + .55), (x + .42, z + 1.12), (x - .42, z + 1.12)], (-.26, .02), bevel=.05)
    for s in (-1, 1): k.extrude(P, [(x + s * .98, z + .92), (x + s * .98, z + 1.04), (x + s * .28, z + 1.5), (x + s * .28, z + 1.36)][::s], (-.34, .02))
    for s in (-1, 1): k.box(P, (x + s * .74 - .11, x + s * .74 + .11), (-.18, .02), (z + .16, z + .95), skip='back')


def wing(k, w, bays, pairs=True):
    """A plain bay of the wings: small windows below, a tall one with arms over it, a square one on top."""
    l = []
    for x in bays:
        l += [pane(x, 9.5, 1.35, 3.1, sill=.12, surround=.16), pane(x, 14.4, 1.2, 2.1, sill=.1)]
        l += [Window(x + s * .72, 4.7, .8, 2.0, reveal=.25, bars=(1, 2), bar=.05) for s in ((-1, 1) if pairs else (0,))] + [Window(x + s * .8, .35, .85, .95, reveal=.25, bars=(3, 1), frame='iron-black') for s in (-1, 1)]
    k.wall(P, [(0, LOW), (w, LOW), (w, TOP), (0, TOP)], l); courses(k, w, [o for o in l if o.z < BASE])
    for x in bays: crest(k, x, 12.75)
    if k.lod < 2:
        for x in (.45, w - .45):                                              # quoins of the upper floors
            for i in range(9): k.box(P, (max(0, x - .45), min(w, x + .45)), (-.06, .02), (9.6 + i * .95, 9.6 + i * .95 + .82), skip='back')


def garland(k):
    """The wide hollow band of the arch with eight ovals, one for each front of the war, in leaves."""
    n = k.pick(40, 20, 12); a = np.linspace(0, pi, n + 1); ring = lambda r, y: [(C + r * cos(t), y, SPRING + r * sin(t)) for t in a[::-1]]
    with k.soot(.8): k.grid(P, [ring(R + .02, .5), ring(R + .45, .3), ring(OUT - .1, .02), ring(OUT, .0)], angle=60)
    if k.lod == 2: return
    k.trim(P, [(C + (OUT + .02) * cos(t), SPRING + (OUT + .02) * sin(t)) for t in a], [(-.04, 0), (-.04, .2), (.12, .26), (.26, .2), (.32, .1), (.42, .1), (.42, 0)] if k.lod == 0 else [(-.04, 0), (-.02, .22), (.42, .1), (.42, 0)])
    dice = random.Random(3)
    for i in range(9):
        t = pi * (i + .5) / 9; r = (R + OUT) / 2 + .1; x, z = C + r * cos(t), SPRING + r * sin(t)
        with k.at(x, .32 - (r - R) * .18, z, tilt=90), k.shade(.9): k.lathe(P, [(.47, -.1), (.47, .1), (.4, .16), (.36, .1), (.2, .17), (0, .2)], n=k.pick(18, 9, 5))
        if k.lod == 0:
            for j in range(14):
                u = t + (dice.random() - .5) * pi / 9; q = R + .35 + dice.random() * 1.1; k.ball(P, .1 + .08 * dice.random(), C + q * cos(u), .28 - (q - R) * .2, SPRING + q * sin(u), n=5)


def clock(k):
    """The clock in its sun, on the beam over the way in."""
    z = 8.35; m = '#a7a294'
    with k.at(C, .2, z):
        with k.tint(m), k.shade(.85):
            if k.lod < 2:
                for i in range(k.pick(44, 22, 0)):
                    n = k.pick(44, 22, 1); a = 2 * pi * i / n; r = (1.62, 1.28)[i % 2] * (1.15 if abs(cos(a)) > .75 else 1); w = .075 * (2 if k.lod else 1)
                    k.extrude(B, [(.7 * cos(a) - w * sin(a), .7 * sin(a) + w * cos(a)), (.7 * cos(a) + w * sin(a), .7 * sin(a) - w * cos(a)), (r * cos(a), r * sin(a))], (-.06, .06), skip='')
            else: k.extrude(B, circle(1.3, 8), (-.05, .05), skip='')
        with k.at(tilt=90), k.tint('#23262c'): k.lathe(B, [(.86, 0), (.9, .16), (.8, .24), (.69, .24), (.67, .17)], n=k.pick(36, 18, 8))
        with k.shade(1): k.plate('clock-face', circle(.69, k.pick(32, 18, 8)), y=-.18)
        if k.lod < 2:
            with k.tint('#1a1c20'):
                for h in range(12): a = radians(90 - 30 * h); k.box(B, (.54 * cos(a) - .025, .54 * cos(a) + .025), (-.2, -.185), (.54 * sin(a) - .07, .54 * sin(a) + .07), skip='back')
        k.hands('waterloo', .36, .54, y=-.2, gap=.03)


def arch_front(k, w):
    """The middle wall."""
    way = Window(C, LOW, 2 * OUT, SPRING + OUT - LOW, 'round', OUT, reveal=.0 if k.lod == 2 else .02, fill=None, frame=None)
    l = [pane(C + s * 7.0, z, 1.25, h, sill=.1) for s in (-1, 1) for z, h in ((10.6, 2.0), (14.0, 2.2))]
    k.wall(P, [(0, LOW), (w, LOW), (w, TOP), (0, TOP)], [way] + l); garland(k)
    if k.lod < 2:                                                            # raised blocks between arch, windows and corners
        for i in range(7):
            z = 9.7 + i * 1.06; h = .74; r = OUT + .75; dz = max(0, z - SPRING); edge = sqrt(max(0, r * r - dz * dz)) if dz < r else 0
            for s in (-1, 1):
                for a, b in ((max(edge, .6 if z > 15 else 0), 6.15), (7.85, min(9.1, (C if s < 0 else w - C) - .2))):
                    if b - a > .3 and z < 16.2 and not (z > 14.2 and a < 2): k.box(P, tuple(sorted((C + s * a, C + s * b))), (-.14, .02), (z, z + h), skip='back', bevel=.02 if k.lod == 0 else 0)
    # beam, letters and fanlight
    with k.tint(N): k.box(B, (C - R, C + R), (.36, .55), (6.45, FAN)); k.trim(B, [(C + (R - .28) * cos(t), SPRING + (R - .28) * sin(t)) for t in np.linspace(0, pi, k.pick(33, 17, 9))], [(-.24, 0), (-.24, .06), (.28, .06), (.28, 0)], y=.46)
    if k.lod == 0:
        for t, x in (('WATERLOO', -2.35), ('STATION', 2.35)): k.text('clock-face', t, C + x, 6.63, .34, .02, .36)
    k.plate('glass-window', [(C - R + .1, FAN), (C + R - .1, FAN)] + [(C + (R - .1) * cos(t), SPRING + (R - .1) * sin(t)) for t in np.linspace(.03, pi - .03, k.pick(25, 13, 7))], y=.5, win=-1)
    if k.lod < 2:
        with k.tint('#34383f'):
            for i in range(-6, 7): x = i * .48; k.box(B, (C + x - .03, C + x + .03), (.42, .5), (FAN, SPRING + sqrt(max(.01, (R - .5) ** 2 - x * x))), skip='back top bottom')
            for z in (8.4, 9.4, 10.2): k.box(B, (C - sqrt((R - .5) ** 2 - (z - SPRING) ** 2), C + sqrt((R - .5) ** 2 - (z - SPRING) ** 2)), (.43, .5), (z, z + .05), skip='back left right')
    clock(k)
    # piers of the arch in bands, and the two pedestals
    for s in (-1, 1):
        a, b = R, 5.2; side = lambda p, q: tuple(sorted((C + s * p, C + s * q)))
        k.box(P, side(a, b), (-1.5, .75), (LOW, SPRING - .75), skip='bottom'); k.box(P, side(a - .05, b), (-1.6, .7), (SPRING - .75, SPRING - .45), skip=''); k.box(P, side(a - .12, b), (-1.72, .7), (SPRING - .45, SPRING), skip='', bevel=.05)
        if k.lod < 2:
            for i in range(10): k.box(P, side(a - .07, b), (-1.58, .7), (-.3 + i * .73, .3 + i * .73), skip='', bevel=.03 if k.lod == 0 else 0)
        p0, p1 = 5.15, 9.45; m = C + s * (p0 + p1) / 2
        k.box(P, side(p0, p1), (-2.6, .1), (LOW, 6.5), skip='back bottom', bevel=.03); k.box(P, side(p0 - .1, p1 + .1), (-2.72, .1), (LOW, 1.0), skip='back bottom', bevel=.04); k.box(P, side(p0 - .06, p1 + .06), (-2.66, .1), (1.0, 1.2), skip='back', bevel=.04)
        k.box(P, side(p0 - .08, p1 + .08), (-2.7, .1), (6.5, 6.9), skip='back bottom'); k.box(P, side(p0 - .3, p1 + .3), (-2.95, .1), (6.9, 7.2), skip='back', bevel=.06); k.box(P, side(p0 - .18, p1 + .18), (-2.8, .1), (7.2, 7.5), skip='back', bevel=.04)
        with k.at(m, -2.6):                                                  # the iron grille
            with k.shade(.25): k.plate('iron-black', rect(1.4, 3.3, 0, 2.4), y=-k.air)
            if k.lod < 2:
                k.trim(P, rect(1.4, 3.3, 0, 2.4), [(0, 0), (0, .1), (.2, .1), (.2, 0)], closed=True)
                with k.tint(N):
                    for x in (-.62, .62): k.box(B, (x - .04, x + .04), (-.07, -.02), (2.4, 5.7), skip='back')
                    for z in (2.45, 3.45, 4.65, 5.6): k.box(B, (-.66, .66), (-.07, -.02), (z - .04, z + .04), skip='back')
                    for z0, z1 in ((2.45, 3.45), (3.45, 4.65), (4.65, 5.6)):
                        for q in (-1, 1): k.extrude(B, [(-.6 * q - .04, z0), (-.6 * q + .04, z0), (.6 * q + .04, z1), (.6 * q - .04, z1)], (-.06, -.02))
        with k.at(m, -1.35, 7.5): group(k, s)
        with k.at(m, -3.55): lamp(k)
    head(k)


def lamp(k):
    """The stone standard with two lanterns before each pedestal, from the old London and South Western."""
    k.box(P, (-.62, .62), (-.45, .45), (LOW, 1.05), skip='bottom', bevel=.05); k.lathe(P, [(.46, 1.05), (.4, 1.3), (.3, 3.0), (.34, 3.1), (.34, 3.25), (0, 3.7)], n=4)
    for s in (-1, 1):
        with k.tint(N): k.box(B, (min(0, s * .72), max(0, s * .72)), (-.05, .05), (2.5, 2.6)); k.lathe(B, [(.05, 1.95), (.2, 2.05), (.2, 2.09)], x=s * .74, n=6); k.lathe(B, [(.34, 2.72), (.22, 2.92), (.06, 3.1), (.05, 3.25), (0, 3.3)], x=s * .74, n=6)
        with k.shade(1): k.lathe('clock-face', [(.18, 2.09), (.27, 2.72)], x=s * .74, n=6)


def head(k):
    """Liberty's head on the crown of the arch, between palms."""
    if k.lod == 2: k.box(P, (C - .5, C + .5), (-.5, .05), (12.9, 14.3), skip='back'); return
    def parts(): return [ball((0, -.2, .55), (.34, .34, .46)), ball((0, -.1, .8), (.46, .3, .34)), ball((-.4, -.05, .45), (.18, .2, .42)), ball((.4, -.05, .45), (.18, .2, .42)), ball((0, 0, .05), (.42, .25, .3))] + [q for s in (-1, 1) for i in range(5) for q in limb([(s * .2, 0, .1 + i * .1), (s * (.7 + .12 * i), -.05, .1 + i * .22)], (.12, .06), n=6)]
    with k.at(C, -.12, 13.15), k.shade(.85): sculpt(k, P, 'liberty', parts, fine=.045, tris=(1800, 300, 40), smooth=1)


def group(k, s):
    """The two memorial groups, five figures each, 3.5 m high. Left: Bellona with sword and torch over the stricken. Right: Peace enthroned among the living."""
    def war():
        q = turned(person(1.8, robe=True, arms=((-.35, -.35, 2.35), (.75, -.35, 1.35)), helmet=True), at=(.1, .25, 1.0), scale=1.35) + limb([(-.38, -.25, 4.15), (-.5, -.35, 5.0)], (.06, .03), n=6)
        q += turned(person(1.8, sit=1, arms=((-.1, -.5, 1.5), (.2, -.5, 1.45))), at=(-1.6, -.1, .1), yaw=25, scale=1.3) + turned(person(1.7, sit=1, arms=(None, (.1, -.45, 1.55))), at=(1.65, 0, .1), yaw=-30, scale=1.25)
        q += turned(person(1.7, robe=False, arms=((-.6, -.3, 1.2), None)), at=(-.95, .35, .55), yaw=15, scale=1.2)
        q += limb([(-1.5, -.75, .35), (-.4, -.95, .45), (.7, -.8, .4), (1.4, -.7, .25)], (.2, .34, .3, .14)) + [ball((-1.75, -.75, .45), (.2, .2, .2))]
        return q + [ball((0, 0, .2), (2.35, 1.05, .45)), ball((0, .4, 1.0), (1.9, .6, 1.15)), ball((-1.2, .1, .8), (.8, .7, .8)), ball((1.3, .1, .8), (.8, .7, .85))]
    def peace():
        q = turned(person(1.8, sit=1, arms=((-.55, -.4, 2.05), (.5, -.45, 1.3))), at=(0, .25, 1.05), scale=1.45) + limb([(-.8, -.35, 3.95), (-.85, -.35, 4.35)], (.1, .05), n=6)
        for x, y, z, t, h in ((-1.5, -.15, .15, 20, 1.3), (1.55, -.1, .15, -25, 1.3)): q += turned(person(1.75, sit=1, arms=((-.2, -.5, 1.4), (.3, -.45, 1.3))), at=(x, y, z), yaw=t, scale=h)
        q += turned(person(1.75, robe=True, arms=(None, (.35, -.4, 1.6))), at=(-.95, .4, .5), yaw=10, scale=1.15) + turned(person(1.75, robe=True, arms=((-.35, -.4, 1.7), None)), at=(1.0, .4, .5), yaw=-10, scale=1.1)
        return q + [ball((0, 0, .2), (2.35, 1.05, .45)), ball((0, .4, 1.0), (1.8, .6, 1.2)), ball((-1.2, .1, .7), (.8, .7, .75)), ball((1.2, .1, .7), (.8, .7, .75))]
    with k.shade(.62): sculpt(k, P, 'war' if s < 0 else 'peace', war if s < 0 else peace, fine=.05, tris=(9000, 1500, 220), smooth=1)


def britannia(k):
    def parts():
        q = turned(person(1.8, sit=1, arms=((-.55, -.2, 2.3), (.6, -.4, 1.15)), helmet=True), at=(0, 0, .7), scale=1.6) + limb([(-.88, -.32, 4.3), (-.9, -.32, 4.75)], (.12, .05), n=6) + limb([(1.0, -.6, .6), (.95, -.55, 3.6)], .05, n=5) + limb([(.7, -.55, 3.35), (.95, -.55, 3.2), (1.2, -.55, 3.35)], .05, n=5)
        for s in (-1, 1): q += turned(person(1.7, sit=1, arms=((-.35, -.4, 1.1), (.35, -.4, 1.1))), at=(s * 1.75, .05, 0), yaw=-s * 35, scale=1.1)
        return q + [ball((0, .1, .4), (1.3, .7, .75)), ball((1.05, -.3, 1.2), (.12, .5, .55)), ball((0, .1, .1), (2.3, .7, .3))]
    with k.shade(.66): sculpt(k, P, 'britannia', parts, fine=.05, tris=(8000, 1400, 220), smooth=1)


def columns_front(k, w):
    """The first bay of the long range: two giant columns before tall windows, on a balcony."""
    c = w / 2; l = [Window(c, 10.4, 2.0, 6.2, reveal=.5, bars=(4, 6), bar=.05)] + [pane(x, z, .8, 2.2) for x in (1.35, w - 1.35) for z in (10.6, 14.3)]
    l += [Window(x, 4.7, .95, 2.2, reveal=.25, bars=(2, 3), bar=.05) for x in (1.35, c - 1.15, c + 1.15, w - 1.35)] + [Window(x, .4, 1.1, 1.1, reveal=.25, bars=(3, 1), frame='iron-black') for x in (1.9, c, w - 1.9)]
    k.wall(P, [(0, LOW), (w, LOW), (w, TOP), (0, TOP)], l); courses(k, w, [o for o in l if o.z < BASE])
    for s in (-1, 1): k.box(P, (c + s * 1.65 - .5, c + s * 1.65 + .5), (-.95, .05), (9.4, 10.0), skip='back'); k.column(P, 7.7, .44, c + s * 1.65, -.45, 10.0, 'ionic')
    k.box(P, (c - 2.5, c + 2.5), (-.95, .05), (17.7, TOP), skip='back'); k.box(P, (c - 2.7, c + 2.7), (-1.15, .05), (9.15, 9.4), skip='back', bevel=.04)
    if k.lod < 2:
        for s in (-1, 1): k.box(P, (c + s * 1.9 - .2, c + s * 1.9 + .2), (-.8, .05), (8.3, 9.15), skip='back top')


def build(k):
    p = [np.array(q) for q in PLAN]; L = [float(np.hypot(*(b - a))) for a, b in zip(p, p[1:])]
    for i, (a, b) in enumerate(zip(p, p[1:])):
        with k.on(a, b):
            w = L[i]
            if i == 0: columns_front(k, w)
            elif i == 2: wing(k, w, [w / 2])
            elif i == 3: arch_front(k, w)
            elif i == 4: wing(k, w, [w * .55])
            else:
                with k.label('return'): k.wall(P, [(0, LOW), (w, LOW), (w, TOP), (0, TOP)]); courses(k, w, [])
    # string over the lower floors, not across the arch
    for path in ([p[0], p[1], p[2], p[3]], [p[4], p[5], p[6], p[7]]): k.moulding(P, path, BASE, .7, .28, 'string', closed=False)
    # frieze, cornice on brackets, parapet
    k.moulding(P, PLAN, 16.6, .24, .12, 'string', closed=False)
    k.moulding(P, PLAN, TOP, 1.0, .85, 'cornice', closed=False)
    if k.lod < 2:
        with k.piece() as q: k.box(P, (-.13, .13), (-.62, 0), (0, .24), skip='back top')
        with k.soot(.75): k.stamp(q, k.along(PLAN, .62 if k.lod == 0 else 1.24, False, TOP + .02))
    back = [np.array(q) for q in ((-20.3, -3.6), (-10.4, -13.6), (28.9, -16.2))]
    k.floor('lead', [tuple(q) for q in p + back], z=ROOF - .02)
    inner = [tuple(q) for q in p]; m = mitres(np.array(inner), False); line = [tuple(np.array(q) - n * .35) for q, n in zip(inner, m)]
    for a, b in ((0, 3), (3, 4), (4, 7)):
        path = line[a:b + 1]
        if (a, b) != (3, 4): k.balustrade(P, path, ROOF - .22, 1.3, closed=False, pier=2.4, spacing=.32); continue
        e, f = np.array(path[0]), np.array(path[1]); d = unit(f - e); c0, c1 = e + d * (C - 3.9), e + d * (C + 3.9); k.balustrade(P, [tuple(e), tuple(c0)], ROOF - .22, 1.3, closed=False, pier=2.7, spacing=.32); k.balustrade(P, [tuple(c1), tuple(f)], ROOF - .22, 1.3, closed=False, pier=2.7, spacing=.32)
    with k.on(p[3], p[4]):
        w = L[3]; k.box(P, (C - 3.9, C - 2.4), (.1, .8), (ROOF - .3, 21.0), skip='bottom'); k.box(P, (C + 2.4, C + 3.9), (.1, .8), (ROOF - .3, 21.0), skip='bottom'); k.box(P, (C - 2.4, C + 2.4), (.0, 1.3), (ROOF - .3, 20.1), skip='bottom'); k.box(P, (C - 2.4, C + 2.4), (1.0, 1.4), (20.1, 21.5), skip='bottom')
        with k.at(C, .5, 20.1): britannia(k)
        with k.shade(.8), k.tint('#20242c'): k.text(B, 'WATERLOO STATION', C, 17.05, .85, .07)
        if k.lod:
            with k.tint('#20242c'), k.shade(.55): k.box(B, (C - 4.4, C + 4.4), (-k.air - .02, .0), (17.2, 17.75), skip='back')
        for s in (-1, 1): k.tube('steel', [(C + s * 3.9, 2.2, ROOF), (C + s * 3.9, 2.2, 27.0)], .05)
    # slate storey set back behind the parapet, and the walls that look over the lower roofs
    q = [tuple(np.array(a) - n * 2.6) for a, n in zip(inner[:7], m)]
    k.prism('slate', q + [(-10.2, -12.6), (28.6, -15.2)], (ROOF - .1, 22.5))
    for a, b in ((p[7], back[0]), (back[0], back[1]), (back[1], back[2]), (back[2], p[0])):
        with k.on(a, b): w = float(np.hypot(*(b - a))); k.wall('brick-stock', [(0, 3.), (w, 3.), (w, ROOF), (0, ROOF)])
    # white floodlight from the pedestals and the ground, as the station has it at night
    with k.on(p[3], p[4]):
        for x in (C - 7.3, C + 7.3): k.flood(x, -5.2, .4, (x, 0, 13), 4000, 6200)
        for x in (C - 4.6, C + 4.6): k.flood(x, -4.6, .4, (C, 0, 14), 4000, 6200)
        k.flood(C, -7.5, .4, (C, 0, 16), 4000, 8000)
    for i in (0, 4):
        with k.on(p[i], p[i + 1]):
            for u in (.25, .75): k.flood(L[i] * u, -4.5, 1.6, (L[i] * u, 0, 12), 4000, 3800)
    weather(k, stone_portland=.8)


export(site, build, note='The front of Waterloo station by J. R. Scott, 1922, memorial to the railwaymen of the First World War. It stands before the wall of the map. [exempt normals: the hall behind the arch and the lower rooms are the station of the map, only the front is modelled]')
