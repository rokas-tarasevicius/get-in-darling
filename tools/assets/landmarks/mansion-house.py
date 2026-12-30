"""The Mansion House, George Dance the elder, 1739 to 1752, OSGB w33695114. The frame is turned with the house (18 degrees clockwise): x runs
east, y north towards the junction. Plan from the map, heights from the laser: cornice 17.1, apex 20.8, attic balustrade 23.2; the wall of the
front stands 6.4 m behind the columns, the stairs lie in front of its wings. Bays from photographs of 2024 and 2026."""
from lib import *
from gothic import *
from mass import *

site = Site('mansion-house', 'Mansion House', 532672, 181069, y=13.2, radius=60, replaces=['w33695114'])
S, G, I, L_ = 'stone-portland', 'glass-window', 'iron-black', 'lead'
X0, X1, Y0, Y1 = -16.0, 14.0, -32.6, 26.5
LOW, ZF, ZC, ZE, ZA, ZB = -2.6, 4.4, 14.7, 17.1, 22.0, 23.2
BLUE = '#2c5f9e'


def hood(k, w, z, kind):
    """A window's own cornice on brackets, with a pointed or a curved pediment over it."""
    if k.lod: return
    k.box(S, (-w / 2 - .42, w / 2 + .42), (-.42, .02), (z + .3, z + .52), skip='back'); k.box(S, (-w / 2 - .22, w / 2 + .22), (-.16, .02), (z, z + .3), skip='back top')
    a = w / 2 + .42; top = [(0, z + 1.05)] if kind == 'point' else [(p, z + .52 + q) for p, q in head_curve(2 * a, 'segment', .55, 6)[0]][1:-1]
    k.extrude(S, [(-a, z + .52), (a, z + .52)] + top, (-.4, .02), skip='back')
    for s in (-1, 1): k.box(S, (s * (w / 2 + .3) - .1, s * (w / 2 + .3) + .1), (-.3, .02), (z - .35, z + .3), skip='back top')


def openings(k, kind='win'):
    f = dict(surround=.2) if k.lod == 0 else {}
    base = Window(0, .9, 1.5, 2.1, 'round', reveal=.45, frame='paint', tint=BLUE, bars=(4, 4), bar=.045)
    if kind == 'blind': return [base, Window(0, 5.7, 1.5, 3.0, 'round', reveal=.35, fill=S, frame=None, bars=(1, 1), **f), Window(0, 11.1, 1.6, 2.3, reveal=.12, fill=S, frame=None, bars=(1, 1), **f)]
    return [base, Window(0, 5.6, 1.5, 3.0, reveal=.3, frame='paint', tint='#e8e4d8', bars=(3, 5), bar=.04, **f), Window(0, 10.9, 1.5, 2.6, reveal=.3, frame='paint', tint='#e8e4d8', bars=(3, 4), bar=.04, **f)]


def wall(k, w, kind='win', top='point'):
    """One bay: rock-faced blocks below, two windows above. Its middle is at x 0."""
    if kind == 'none': bay(k, S, w, (LOW, ZC), [], (.3, 4.1), step=.62, wide=.07, block=1.15)
    else: bay(k, S, w, (LOW, ZC), openings(k, kind), (.3, 4.1), step=.62, wide=.07, block=1.15)
    if k.lod == 2: return
    k.box(S, (-w / 2, w / 2), (-.2, 0), (4.1, ZF), skip='back left right'); k.box(S, (-w / 2, w / 2), (-.12, 0), (5.15, 5.4), skip='back left right')
    if kind != 'none': hood(k, 1.5, 8.85, top)


def attic(k, L, n, y=.7, blank=()):
    """The storey above the cornice with its balustrade."""
    L -= 2 * y; b = L / n; o = [Window(0, 18.7, 1.4, 1.7, reveal=.25, frame='paint', tint='#e8e4d8', bars=(3, 3), bar=.04, surround=.16 if not k.lod else 0)]
    with k.at(y, y):
        with k.piece() as p: k.wall(S, [(-b / 2, ZE - .3), (b / 2, ZE - .3), (b / 2, ZA), (-b / 2, ZA)], o) if k.lod == 0 else k.plate(S, [(-b / 2, ZE - .3), (b / 2, ZE - .3), (b / 2, ZA), (-b / 2, ZA)])
        k.stamp(p, [(b * (i + .5),) for i in range(n)])
        if k.lod: panes(k, [(b * (i + .5), 18.7, 1.4, 1.7) for i in range(0, n, k.pick(1, 1, 2))])
        else:
            with k.piece() as p: k.box(S, (-.5, .5), (-.14, 0), (ZE, 21.3), skip='back bottom')
            k.stamp(p, [(min(max(b * i, .5), L - .5),) for i in range(n + 1)])
        k.box(S, (0, L), (-.5, .6), (21.45, ZA), skip='back left right'); parapet(k, S, L, ZA, ZB - ZA, b, .42, .36, y=0)


def great(k):
    """The tall window of the Egyptian Hall that breaks through the cornice, a Venetian window and a half-round one below it."""
    n = k.pick(14, 7, 3)
    if k.lod == 2:
        k.plate(S, rect(4.4, ZC - LOW, 0, LOW)); k.plate(S, rect(4.4, 3.6, 0, ZC), y=-.12); k.plate(G, arch(2.9, 9.0, 'round', None, n, 0, 10.4), y=-.25, win=5); k.plate(G, rect(1.4, 3.6, 0, 5.4), y=-.1, win=9); return
    big = Window(0, 10.4, 2.9, 9.2, 'round', reveal=.5, frame='paint', tint='#c9c6bc', bars=(6, 12), bar=.05, lit=.35)
    with k.at(0, -.14): k.wall(S, [(-2.2, 9.6), (2.2, 9.6), (2.2, 21.3), (-2.2, 21.3)], [big])
    k.trim(S, [(1.45, 10.4), (1.45, 18.15)] + [(a, 18.15 + b) for a, b in head_curve(2.9, 'round', 1.45, n)[0]] + [(-1.45, 10.4)], [(0, 0), (0, .3), (.7, .24), (.7, 0)], -.14)
    k.wall(S, [(-2.2, LOW), (2.2, LOW), (2.2, 9.6), (-2.2, 9.6)], [Window(0, .9, 3.3, 2.6, 'round', rise=1.65, reveal=.5, frame='paint', tint=BLUE, bars=(8, 3), bar=.06), Window(0, 5.4, 1.35, 3.7, 'round', reveal=.35, frame='paint', tint='#e8e4d8', bars=(3, 5), bar=.04), *(Window(s * 1.35, 5.4, .6, 2.7, reveal=.35, frame='paint', tint='#e8e4d8', bars=(2, 4), bar=.04) for s in (-1, 1))])
    k.box(S, (-2.2, 2.2), (-.3, 0), (9.45, 9.85), skip='back')


def flank(k, great_=True):
    """Walbrook (x from the junction) or, plainer, the lane on the other side. Two pavilions with pilasters, a plain middle between them."""
    L = Y1 - Y0; A = [(3.4, 4.2, 'blind'), (9.6, 4.4, 'great')]; pil = [.75, 2.0 - .1, 5.55, 6.85, 12.35, 13.65]; e = 14.4
    for mirror in (0, 1):
        with k.at(L if mirror else 0, -.5, mirror=bool(mirror)):
            for x, w, kind in A:
                with k.at(x):
                    if kind == 'great' and great_: great(k)
                    else: wall(k, w, 'blind' if kind == 'blind' else 'win')
            for u, v in ((0, 1.3), (5.5, 7.4), (11.8, e)):
                with k.at((u + v) / 2): wall(k, v - u, 'none')
            k.box(S, (0, .02), (0, .52), (LOW, ZC + .1), skip='back front right top bottom')      # closes the corner, the pavilion stands forward
            with k.piece() as p: pilaster(k, S, (ZF, ZC), 1.0, .32)
            k.stamp(p, [(x,) for x in pil])
            for u, v in ((0, 8.1), (11.1, e)) if great_ else ((0, e),):
                with k.at(u): entab(k, S, v - u, (ZC, ZE), out=.75, step=.5, deep=1.4, ends=True)
            k.box(S, (e - .02, e), (0, .52), (LOW, ZE - .1), skip='back front left bottom')
    n = 7; b = (L - 2 * e) / n
    for i in range(n):
        with k.at(e + b * (i + .5)): wall(k, b, 'blind' if i in (0, n - 1) else 'win', 'point' if i % 2 == 0 else 'round')
    with k.at(e): entab(k, S, L - 2 * e, (ZC, ZE), out=.75, step=.5)
    attic(k, L, 14)


def front(k):
    """The north front: six fluted columns on a basement, the stairs to either side, the pediment with London trampling Envy."""
    c = 15.1; g = 3.76; W = 5 * g + 1.24      # x runs from east to west here
    for i in range(-4, 5):
        x = c + i * g
        if abs(i) == 4: continue
        with k.at(x):
            if i == 0:
                bay(k, S, g, (LOW, ZC), [Window(0, ZF, 1.9, 4.6, 'round', reveal=.8, fill='stone-dark', frame='timber', bars=(2, 1), bar=.08), Window(0, 10.9, 1.5, 2.6, reveal=.3, frame='paint', tint='#e8e4d8', bars=(3, 4), bar=.04)], (.3, 4.1), step=.62, wide=.07, block=1.15); hood(k, 2.0, 9.2, 'round')
            else: wall(k, g, 'win', 'round' if i % 2 else 'point')
    for s in (-1, 1):
        x = c + s * 14.05
        with k.at(x): wall(k, 30 / 2 - 3.5 * g + (.1 if s < 0 else -.1), 'none')
    at_ = [c + s * x for s in (-1, 1) for x in (9.4, 13.0, 14.35)]
    with k.piece() as p: pilaster(k, S, (ZF, ZC), 1.0, .32)
    k.stamp(p, [(x,) for x in at_]); entab(k, S, X1 - X0, (ZC, ZE), out=.75, step=.5, ends=True); attic(k, X1 - X0, 8)
    with k.at(c - W / 2, -5.75):
        temple(k, S, W, 6, (ZF, ZC), ent=ZE - ZC, rise=3.75, r=.62, deep=6.2, inner=0, flutes=12, out=.75)
        # the basement under the columns, arches with blue grilles, a door in the middle
        with k.at(W / 2, -.95): bay(k, S, W + .5, (LOW, ZF), [Window((i - 2) * g, .7 if i != 2 else -.4, 1.7, 2.3 if i != 2 else 3.2, 'round', reveal=.6, fill=G if i != 2 else 'stone-dark', frame='paint', tint=BLUE, bars=(5, 4), bar=.05) for i in range(5)], (.3, 4.0), step=.62, wide=.07, deep=True, block=1.15)
        k.box(S, (-.25, W + .25), (-.95, 6), (LOW, ZF), skip='front back bottom'); k.box(S, (-.32, W + .32), (-1.1, -.95), (4.1, ZF), skip='back bottom'); parapet(k, S, W - 1.6, ZF, 1.0, g, .36, .3, y=-.45, at=.8) if False else None
        for i in range(6): k.flood(.62 + g * i, -.75, ZF + .1, (.62 + g * i, 0, 12), 2900, 2600)
        for i in range(5): k.flood(.62 + g * (i + .5), 3, ZF + .1, (.62 + g * (i + .5), 6, 11), 2700, 1500)
    # stairs come down outwards from the platform along the wings
    n = k.pick(26, 9, 4)
    for s in (-1, 1):
        with k.at(c + s * (W / 2 + .25), 0, mirror=s < 0):
            run = 6.0
            for i in range(n): k.box('stone-granite' if False else S, (run * i / n, run * (i + 1) / n), (-4.1, -1.5), (LOW, ZF * (1 - (i + .5) / n)), skip='back bottom left' if i else 'back bottom')
            for y in (-4.4, -1.5):
                k.extrude(S, [(0, LOW), (run + .3, LOW), (run + .3, .35), (0, ZF + .25)], (y, y + .3), skip='')
                if k.lod < 2:
                    k.extrude(S, [(0, ZF + 1.0), (run + .3, 1.1), (run + .3, 1.35), (0, ZF + 1.25)], (y, y + .3), skip='')
                    if not k.lod:
                        with k.piece() as p: k.lathe(S, [(.07, 0), (.13, .25), (.06, .55), (.09, .8)], n=4)
                        k.stamp(p, [(run * (j + .5) / 16, y + .15, .25 + ZF - (ZF - .1) * (j + .5) / 16) for j in range(16)])
                k.box(S, (run + .2, run + 1.0), (y - .2, y + .5), (LOW, 1.6), skip='bottom')
            if k.lod < 2:      # a lamp on the pier, blue gates before the area
                with k.tint(BLUE): k.railing('iron-painted', [(run + 1.0, -4.2), (run - 6, -5.6)] if False else [(run + .9, -4.6), (.4, -4.75)], .1, 2.0)
                k.lathe('gilt', [(.18, 1.6), (.1, 1.9), (.28, 2.3), (.34, 2.9), (.1, 3.2), (0, 3.4)], run + .6, -4.25, n=6)


def build(k):
    level(k)
    with k.at(yaw=-18), k.stain('#e9e0d2'):
        with k.label('front'), k.on((X1, Y1), (X0, Y1)): front(k)
        with k.label('west'), k.on((X0, Y1), (X0, Y0)): flank(k)
        with k.label('east'), k.at(mirror=False), k.on((X1, Y0), (X1, Y1)): flank(k, False)
        with k.label('south'), k.on((X0, Y0), (X1, Y0)):
            L = X1 - X0; n = 7
            for i in range(n):
                with k.at(L * (i + .5) / n): wall(k, L / n, 'win', 'round' if i % 2 else 'point')
            entab(k, S, L, (ZC, ZE), out=.75, step=.5, ends=True); attic(k, L, n)
        with k.label('roof'):
            k.box(L_, (X0 + 1.2, X1 - 1.2), (Y0 + 1.2, Y1 - 1.2), (16, 22.3), skip='bottom')
            for y in (12.5, -21): k.box(S, (X0 + 1.6, X1 - 1.6), (y - 5, y + 5), (22.2, 24.2), skip='bottom')
            for x, y in ((-10, 2), (9, -6), (9, 18), (-11, -28)): stack(k, S, x, y, 22, 2.6, 1.0, 3.6)
            k.box('steel', (-7, 6), (-9, 5), (22.2, 22.8), skip='bottom'); k.box('glass-curtain', (-6.8, 5.8), (-8.8, 4.8), (22.8, 23.0), skip='bottom')
        k.lathe('paint', [(.09, 20.5), (.04, 31)], -1, 27.6, n=k.pick(8, 5, 3))


export(site, build, 'The lane at the east side is walked by few; its front repeats the one on Walbrook, without the great windows. [exempt laser: the scan stands 2 m west of the map]')
