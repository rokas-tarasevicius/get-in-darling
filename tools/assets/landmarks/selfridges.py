"""Selfridges, Swales, Burnham and Atkinson, 1909 to 1928, OSGB w39814415: 155 m of Oxford Street between two solid corner blocks,
giant Ionic columns three storeys high, bronze windows, the Queen of Time over the middle door. Heights from the laser and June 2025
street views: shop windows to 6.9, column foot 8.3, capital 20.6, entablature 24.0, attic 26.6, balustrade 27.9 m. 21 bays of 6.7 m.
The concrete Food Hall block of the 1970s stands behind on Duke Street and Orchard Street."""
from lib import *

site = Site('selfridges', 'Selfridges', 528275, 181146, radius=115, replaces=['w39814415'])
S, I, G, SH, C = 'stone-portland', 'iron-black', 'glass-window', 'glass-shop', 'concrete'
BASE, Z1, Z2, Z3, Z4 = -4.6, 8.3, 20.6, 24.0, 26.6
A, B_, C_, D = np.array((-62.4, -75.2)), np.array((89.2, -42.4)), np.array((47.9, 76.5)), np.array((-92.9, 24.2))
BR = '#2d2a26'


def bay(k, w, shop=0, door=False):
    """One bay between column centres."""
    r = .8
    k.box(S, (-w / 2, -w / 2 + .95), (-.5, .6), (BASE, 6.9), skip='bottom top back'); k.box(S, (w / 2 - .95, w / 2), (-.5, .6), (BASE, 6.9), skip='bottom top back')
    k.box('stone-granite', (-w / 2, w / 2), (-.55, .6), (BASE, .5), skip='bottom back left right') if not door else None
    k.plate(SH, rect(w - 1.9, 4.9, 0, 0 if door else .5), y=.35)
    with k.tint(BR):
        k.box('paint', (-w / 2 + .95, w / 2 - .95), (.05, .36), (4.6, 6.9), skip='back top')
        if k.lod < 2:
            for x in ((-1.2, 0, 1.2) if door else ()): k.box('paint', (x - .06, x + .06), (.2, .36), (0, 4.6), skip='back top bottom')
            for s in (-1, 1): k.box('paint', (s * (w / 2 - 1.02) - .08, s * (w / 2 - 1.02) + .08), (.1, .36), (.4, 4.7), skip='back top bottom')
    if k.lod < 2:
        k.box(S, (-w / 2, -w / 2 + 1.05), (-.6, .2), (6.1, 6.5), bevel=.03, skip='back'); k.box(S, (w / 2 - 1.05, w / 2), (-.6, .2), (6.1, 6.5), bevel=.03, skip='back')
    # Behind the columns: bronze and glass, three storeys.
    k.box(S, (-w / 2, -w / 2 + .75), (.5, 1.6), (Z1, Z2), skip='back top bottom'); k.box(S, (w / 2 - .75, w / 2), (.5, 1.6), (Z1, Z2), skip='back top bottom')
    x0, x1 = -w / 2 + .75, w / 2 - .75; fl = (Z2 - Z1) / 3
    for j in range(3):
        z = Z1 + j * fl; k.plate(G, rect(x1 - x0, fl - 1.2, 0, z + 1.1), y=1.3, win=j * 131 + shop * 17 + 5)
        with k.tint(BR):
            k.box('paint', (x0, x1), (.95, 1.35), (z, z + 1.1), skip='back left right')
            if k.lod < 2:
                for s in (-1, 1): k.box('paint', (s * (x1 - x0) * .2 - .1, s * (x1 - x0) * .2 + .1), (.9, 1.32), (z, z + fl), skip='back top bottom')
            if not k.lod:
                k.box('paint', (x0, x1), (1.18, 1.3), (z + 1.1 + (fl - 1.2) * .66, z + 1.17 + (fl - 1.2) * .66), skip='back left right')
                for x in np.linspace(x0 + .35, x1 - .35, 9): k.box('paint', (x - .14, x + .14), (.88, .96), (z + .25, z + .85), skip='back')
    # Entablature, attic with its windows, and the balustrade.
    k.plate(G, rect(w * .5, 1.35, 0, 24.7), y=.35, win=700 + shop)
    k.box(S, (-w / 2, -w * .25), (.2, 1), (Z3, Z4), skip='back top bottom'); k.box(S, (w * .25, w / 2), (.2, 1), (Z3, Z4), skip='back top bottom'); k.box(S, (-w * .25, w * .25), (.2, 1), (Z3, 24.7), skip='back left right bottom'); k.box(S, (-w * .25, w * .25), (.2, 1), (26.05, Z4), skip='back left right top')
    with k.at(-w / 2): k.giant(S, Z2 - Z1, .84, 0, .25, Z1, flutes=11)


def lines(k, L):
    """What runs the length of a front."""
    for z0, z1, d in ((6.9, 7.5, .5), (7.5, 7.85, .95), (7.85, Z1, .75), (Z2, 21.6, .55), (21.6, 22.9, .45), (22.9, 23.3, .9), (23.3, Z3, 1.45), (Z4, 26.95, .5), (27.65, 27.95, .15)): k.box(S, (0, L), (-d, 1.6), (z0, z1), skip='back left right' if k.lod else 'back')
    if not k.lod:
        n = round(L / .62)
        with k.piece() as p: k.box(S, (-.16, .16), (-1.2, -.8), (22.95, 23.3), skip='back top')
        k.stamp(p, [(L * (i + .5) / n,) for i in range(n)])
    if k.lod == 2: k.box(S, (0, L), (.1, .5), (26.9, 27.7), skip='back'); return
    n = round(L / k.pick(.42, 1.2, 1))
    with k.piece() as p: k.lathe(S, [(.09, 26.95), (.15, 27.15), (.08, 27.5), (.12, 27.65)] if not k.lod else [(.2, 26.95), (.2, 27.65)], n=k.pick(6, 4, 4))
    k.stamp(p, [(L * (i + .5) / n, .05) for i in range(n)])


def corner(k, x0, x1):
    """The solid blocks at the ends: smooth stone, one tall window, a wreath."""
    k.box(S, (x0, x1), (-.95, 1.5), (BASE, 7.0), skip='bottom back'); k.box(S, (x0, x1), (-.6, 1.5), (Z1 - .4, Z2), skip='back top'); w = x1 - x0; c = (x0 + x1) / 2
    k.plate(SH, rect(w * .5, 4.6, c, .5), y=-.95 - k.air); k.plate(G, rect(1.5, 3.4, c, 10.6), y=-.6 - k.air, win=44); k.box(S, (x0, x1), (.0, 1), (Z3, Z4), skip='back top bottom')
    if k.lod < 2:
        k.trim(S, [(c - .75, 10.6), (c + .75, 10.6), (c + .75, 14), (c - .75, 14)], [(0, 0), (0, .16), (.35, .16), (.35, 0)], -.6, closed=True); k.trim(S, circle(.9, 16, c, 16.6), [(0, 0), (.1, .25), (.25, 0)], -.6, closed=True)
        for j in range(9): k.box('stone-dark', (x0, x1), (-.98 if j < 0 else -.955, -.94), (.9 + j * .66, .93 + j * .66), skip='back') if not k.lod else None


def facade(k, L, n, corners=(7.2, 7.2), entrance=None, doors=()):
    a, b = corners; w = (L - a - b) / n; lines(k, L)
    if a: corner(k, 0, a)
    if b: corner(k, L - b, L)
    normal = [i for i in range(n) if i not in (entrance or ()) and i not in doors]
    for var in range(3):
        at = [(a + w * (i + .5),) for i in normal if i % 3 == var]
        if at:
            with k.piece() as p: bay(k, w, var)
            k.stamp(p, at)
    for i in doors:
        with k.at(a + w * (i + .5)): bay(k, w, i, True)
    with k.at(L - b): k.giant(S, Z2 - Z1, .84, 0, .25, Z1, flutes=11)
    return a, w


def entrance(k, w):
    """Three bays set back behind free columns, the bronze canopy, and the clock with the Queen of Time."""
    W = 3 * w
    with k.shade(.55): k.plate(G, rect(W, Z2 - Z1, 0, Z1), y=4.2, win=12)
    k.box(S, (-W / 2, -W / 2 + .8), (0, 4.4), (Z1 - .5, Z2), skip='back bottom top'); k.box(S, (W / 2 - .8, W / 2), (0, 4.4), (Z1 - .5, Z2), skip='back bottom top'); k.box(S, (-W / 2, W / 2), (0, 4.4), (Z1 - .6, Z1), skip='bottom')
    for x in (-1.5, -.5, .5, 1.5): k.giant(S, Z2 - Z1, .84, x * w, .25, Z1, flutes=11)
    for x in (-1.5, -.5, .5, 1.5): k.box(S, (x * w - .8, x * w + .8), (-.7, 2.4), (BASE, 6.9), bevel=.04, skip='bottom top')
    k.plate(SH, rect(W - 1.4, 5.2, 0, 0), y=2.4)
    with k.tint(BR):
        for x in np.linspace(-W / 2 + .9, W / 2 - .9, k.pick(17, 9, 4)): k.box('paint', (x - .06, x + .06), (2.2, 2.42), (0, 5.2), skip='back top bottom')
        k.box('paint', (-W / 2 + .4, W / 2 - .4), (-4.6, 0), (5.35, 5.75), bevel=.03); k.box('paint', (-W / 2 + .3, W / 2 - .3), (-4.75, -4.55), (5.2, 6.15), bevel=.03)
    n = k.pick(40, 14, 6)
    with k.piece() as p: k.ball('clock-face', k.pick(.09, .14, .25), n=k.pick(6, 4, 3))
    k.stamp(p, [(-W / 2 + .6 + (W - 1.2) * i / (n - 1), -4.82, z) for i in range(n) for z in (5.35, 6.0)])
    if k.lod < 2: k.stamp(p, [(-W / 2 + 1 + (W - 2) * i / 13, y, 5.3) for i in range(14) for y in (-3.8, -2.6, -1.4)])
    # The clock: a stone prow, two dials, the bronze queen in blue and gold under a pair of globes.
    k.loft(S, [[(-1.1, 0, 6.9), (-1.1, -.9, 6.9), (1.1, -.9, 6.9), (1.1, 0, 6.9)], [(-2.6, 0, 9.2), (-2.6, -2.6, 9.2), (2.6, -2.6, 9.2), (2.6, 0, 9.2)], [(-2.6, 0, 9.9), (-2.6, -2.6, 9.9), (2.6, -2.6, 9.9), (2.6, 0, 9.9)]])
    with k.tint('#1a2230'): k.lathe('paint', [(1.05, 9.9), (.75, 10.6), (.62, 11.8), (.8, 12.7), (.42, 13.2)], 0, -1.5, n=k.pick(14, 7, 5))
    k.lathe('gilt', [(.85, 10.4), (.9, 10.55), (.78, 10.7)], 0, -1.5, n=k.pick(12, 6, 4)); k.ball('gilt', .33, 0, -1.55, 13.55, n=k.pick(10, 6, 4)); k.tube('gilt', [(-.35, -1.6, 12.8), (-1.0, -2.0, 12.2), (-1.15, -2.2, 12.9)], .13, n=k.pick(6, 4, 3)); k.tube('gilt', [(.35, -1.6, 12.8), (1.0, -2.0, 12.4), (1.15, -2.1, 11.4)], .13, n=k.pick(6, 4, 3))
    for s in (-1, 1):
        if k.lod < 2: k.grid('gilt', [[(s * .4, -1.1, z), (s * 1.3, -.9, z + .7), (s * 2.0, -.8, z + 1.5)] for z in (11.6, 12.6, 13.2)]); k.grid('gilt', [[(s * .4, -1.08, z), (s * 1.3, -.88, z + .7), (s * 2.0, -.78, z + 1.5)] for z in (11.6, 12.6, 13.2)], flip=True)
    c = 16.2
    with k.tint('#1a2230'): k.box('paint', (-.25, .25), (-1.7, 0), (13.4, 14.8)); k.lathe('paint', [(.6, 14.5), (1.8, 14.9), (1.9, 15.3)], 0, -1.5, n=k.pick(16, 8, 5)); k.lathe('paint', [(1.9, 17.4), (1.5, 18.1), (.5, 18.6), (.2, 19.5), (0, 19.6)], 0, -1.5, n=k.pick(16, 8, 5)); k.box('paint', (-1.6, 1.6), (-2.6, -.4), (14.8, 17.6), bevel=.1)
    for f, y in ((0, -2.62), (180, -.38)):
        with k.at(0, y, c, yaw=f):
            k.plate('clock-face', circle(1.32, k.pick(36, 16, 8)), y=-k.air); k.trim('gilt', circle(1.32, k.pick(36, 16, 8)), [(0, 0), (0, .14), (.22, .1), (.22, 0)], closed=True)
            if k.lod < 2:
                for i in range(12):
                    with k.at(1.05 * sin(radians(30 * i)), 0, 1.05 * cos(radians(30 * i)), roll=30 * i): k.box(I, (-.05, .05), (-.05, 0), (-.14, .14), skip='back')
            k.hands('queen' if not f else 'back', .68, 1.06, I, y=-.06, gap=.05)
    for s in (-1, 1): k.ball('clock-face', .34, s * 2.2, -2.2, 10.7, n=k.pick(10, 5, 4)); k.lathe('gilt', [(.3, 9.9), (.1, 10.1), (.16, 10.4)], s * 2.2, -2.2, n=6)


def flag(k, x, design):
    k.tube('paint', [(x, .8, 27.8), (x, .8, 36)], [.09, .04], n=k.pick(6, 4, 3))
    if k.lod == 2: return
    P = lambda u, v: (x + .1 + u * 3.6, .8 - .28 * sin(u * 5) * u, 33.0 + v * 2.0 - .35 * u)
    for f in (False, True):
        for c, u0, u1, v0, v1, o in design:
            with k.tint(c): k.grid('paint', [[(lambda q: (q[0], q[1] + (o if f else -o) * .012, q[2]))(P(u, v)) for u in np.linspace(u0, u1, 7)] for v in (v0, v1)], flip=f, angle=80)


YELLOW = [('#f2c500', 0, 1, 0, 1, 0)]
UNION = [('#1b2a63', 0, 1, 0, 1, 0), ('#ece9e2', .4, .6, 0, 1, 1), ('#ece9e2', 0, 1, .34, .66, 1), ('#b3202c', .44, .56, 0, 1, 2), ('#b3202c', 0, 1, .41, .59, 2)]


def foodhall(k, a, b, canopy):
    """The precast block behind: ribbed bays of brown glass over a deep white canopy."""
    with k.on(a, b):
        L = float(np.hypot(*(np.array(b) - a))); n = round(L / 3.1); w = L / n
        k.plate(SH, rect(L, 4.4, L / 2, 0), y=1.4); k.box(C, (0, L), (-.2, 1.6), (BASE, .3), skip='bottom back'); k.box(S, (0, L), (-2.2 if canopy else -.3, 1.5), (4.4, 6.3), bevel=.05, skip='back'); k.plate(C, rect(L, 21, L / 2, 6.2), y=.4)
        if canopy and not k.lod: k.text(I, 'THE FOOD HALL', L * .35, 4.9, 1.1, .1, -2.22); k.text(I, 'SELFRIDGES', L * .7, 4.95, .8, .1, -2.22)
        for j in range(6):
            z = 6.8 + j * 3.3; k._quads(G, [[(w * i + .35, .4 - k.air, z + 1), (w * (i + 1) - .35, .4 - k.air, z + 1), (w * (i + 1) - .35, .4 - k.air, z + 2.9), (w * i + .35, .4 - k.air, z + 2.9)] for i in range(0, n, k.pick(1, 1, 2))], win=j + 3)
            if k.lod < 2: k.box(C, (0, L), (-.35, .4), (z - .1, z + .85), bevel=.06, skip='back')
        if k.lod < 2:
            with k.piece() as p: k.box(C, (-.2, .2), (-.5, .4), (6.3, 27), skip='back bottom')
            k.stamp(p, [(w * i,) for i in range(n + 1)])


def build(k):
    d1, d2 = unit(C_ - B_), unit(D - A); m1, m2 = B_ + d1 * 62, A + d2 * 52
    r = [A, B_, C_, D]; k.prism('lead', offset(r, -1.7), (22, 27.4), skip='bottom'); k.prism('lead', offset(r, -16), (27, 31.5), skip='bottom')
    k.prism(C, offset(r, -5.5), (BASE, 23), skip='bottom')
    with k.label('oxford'), k.on(A, B_):
        L = float(np.hypot(*(B_ - A))); a, w = facade(k, L, 21, entrance=(9, 10, 11), doors=(3, 17))
        with k.at(a + w * 10.5): entrance(k, w)
        for i, x in enumerate(np.linspace(10, L - 10, 13)): flag(k, x, UNION if i in (3, 9) else YELLOW)
        for i in range(0, 22, 2): x = a + w * i; k.flood(x, -2.0, 8.7, (x, .1, 17), 2900, 4600)
        k.flood(a + w * 10.5, -7, 7, (a + w * 10.5, -1.5, 15), 3100, 5200)
        for i in (2, 6, 14, 18): x = a + w * (i + .5); k.flood(x, -2.2, 24.2, (x, .5, 28.5), 2900, 1500)
    with k.label('duke'), k.on(B_, m1): facade(k, 62, 7, corners=(7.2, 5.4), doors=(3,)); [k.flood(x, -2.0, 8.7, (x, .1, 17), 2900, 4600) for x in (13, 27, 41, 55)]
    with k.label('orchard'), k.on(m2, A): facade(k, 52, 6, corners=(5.2, 7.2), doors=(2,)); [k.flood(x, -2.0, 8.7, (x, .1, 17), 2900, 4600) for x in (10, 24, 38)]
    with k.label('food'): foodhall(k, m1, C_, True); foodhall(k, D, m2, False)
    with k.on(C_, (-13.4, 56.8)): k.box('brick-glazed', (0, 64.6), (0, 6), (BASE, 26), skip='bottom')
    with k.on((-13.4, 56.8), D): k.box('brick-glazed', (0, 85.9), (0, 6), (BASE, 26), skip='bottom')


export(site, build, 'Window displays are left blank. [exempt laser: the light wells are filled in]')
