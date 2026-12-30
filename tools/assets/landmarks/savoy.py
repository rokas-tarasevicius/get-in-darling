"""The Savoy at the end of Savoy Court: the stainless steel sign of 1929 with Count Peter in gilt on top, the lit
porte-cochere and turning circle, the lit canopies along the court and the tall front of the hotel behind. 2026.
OSGB origin 530530, 180730, 12.46 m OD; the court lies 1.9 m higher. Court from the map: 12.5 m wide, its axis runs
55 degrees south of east. Heights from the 1 m laser (front 32.5 m, ridge 36) and a photograph square to the sign.
"""
from lib import *

site = Site('savoy', 'The Savoy', 530530, 180730, replaces=[[(530504.5, 180714.5), (530514.6, 180716.4), (530524.4, 180718.4), (530529.4, 180709), (530522, 180701.6), (530519, 180701.6), (530513.7, 180693.8), (530503.9, 180710.7)]], radius=90)
P, L, M, G, S = 'stone-portland', 'lead', 'iron-black', 'glass-window', 'steel'
C, SIDES = 1.9, (-1, 1)          # level of the court
FRONT = (-21.4, -16.45, 214.8)    # middle of the sign, turned so that x runs right as you drive in


def glow(k, x, y, z, bevel=0.):
    """A box of opal glass in gilt edges: the Savoy's light."""
    with k.shade(.97): k.box('clock-face', x, y, z, skip='')
    if k.lod == 0:
        for a, b in (z, ):
            for h in (a, b): k.box('gilt', (x[0] - .02, x[1] + .02), (y[0] - .02, y[1] + .02), (h - .025, h + .025))


def letters(k, z, h, w, gap, y):
    """S A V O Y, spaced, in thin bright tubes."""
    t = max(.055, k.air * .7); out = max(.06, k.air * 1.2)
    A = {'S': [(.92, .84), (.66, 1), (.3, 1), (.06, .84), (.1, .62), (.5, .5), (.9, .38), (.94, .16), (.7, 0), (.3, 0), (.05, .16)], 'A': [(0, 0), (.5, 1), (1, 0)], 'V': [(0, 1), (.5, 0), (1, 1)],
         'O': [(.5 + .5 * cos(a), .5 + .5 * sin(a)) for a in np.linspace(0, 2 * pi, k.pick(21, 13, 9))[:-1]]}
    x = -(5 * w + 4 * gap) / 2
    for c in 'SAVOY':
        with k.shade(.97):
            put = lambda q, closed=False: k.trim('clock-face', [(x + a * w, z + b * h) for a, b in q], [(-t, 0), (-t, out), (t, out), (t, 0)], y=y, closed=closed)
            if c == 'Y': put([(0, 1), (.5, .45), (1, 1)]); put([(.5, .45), (.5, 0)])
            else: put(A[c], c == 'O')
            if c == 'A': put([(.2, .32), (.8, .32)])
        x += w + gap


def count_peter(k, z):
    """The gilt figure with lance and shield, 2.5 m high on a small base."""
    with k.shade(.92):
        g = 'gilt'; n = k.pick(10, 6, 4)
        k.box(g, (-.55, .55), (-.35, .35), (z, z + .22), skip='bottom')
        for s in SIDES: k.lathe(g, [(.15, 0), (.1, .1), (.13, .5), (.17, 1)], s * .17, 0, z + .2, n=n)
        k.lathe(g, [(.4, 0), (.3, .35), (.26, .55), (.36, .85), (.3, 1.02), (.1, 1.1), (.09, 1.16)], 0, 0, z + 1.0, n=n)
        k.ball(g, .17, 0, 0, z + 2.3, n=n); k.lathe(g, [(.19, 0), (.17, .12), (0, .25)], 0, 0, z + 2.34, n=n)
        k.tube(g, [(.36, 0, z + 1.9), (.55, -.12, z + 1.6), (.62, -.2, z + 1.95)], .08, n=4); k.tube(g, [(-.36, 0, z + 1.9), (-.55, -.1, z + 1.45)], .08, n=4)
        k.tube(g, [(.62, -.2, z + .2), (.62, -.2, z + 3.4)], .028, n=4); k.extrude(g, [(.62, z + 2.75), (1.0, z + 2.85), (.62, z + 3.2)], (-.21, -.19), skip='')
        k.extrude(g, [(-.98, z + 1.35), (-.68, z + .3), (-.42, z + 1.35), (-.7, z + 1.5)], (-.3, -.2), skip='')
        if k.lod == 0: k.grid(g, [[(-.32, .2, z + 1.9), (0, .3, z + 1.95), (.32, .2, z + 1.9)], [(-.45, .4, z + .4), (0, .52, z + .4), (.45, .4, z + .4)]], angle=80); k.grid(g, [[(.32, .21, z + 1.9), (0, .31, z + 1.95), (-.32, .21, z + 1.9)], [(.45, .41, z + .4), (0, .53, z + .4), (-.45, .41, z + .4)]][::-1] if False else [[(.45, .41, z + .4), (0, .53, z + .4), (-.45, .41, z + .4)], [(.32, .21, z + 1.9), (0, .31, z + 1.95), (-.32, .21, z + 1.9)]], angle=80)


def flags(k, z):
    colours = [('#1c7a4a', '#1c7a4a', '#1c7a4a'), ('#1b2a6b', '#1b2a6b', '#1b2a6b'), ('#1c2a63', '#c9c7c2', '#b5202b'), ('#b5303a', '#e8e6e0', '#28356e'), ('#e9e7e1', '#8fb4d8', '#e9e7e1'), ('#c3202e', '#efece5', '#c3202e')]
    for i, c in enumerate(colours):
        x = (-3.5, -2.6, -1.7, 1.7, 2.6, 3.5)[i]
        with k.at(x, 1.2, z, roll=(-8, -4, 0, 0, 4, 8)[i] * -1):
            k.tube(S, [(0, 0, 0), (0, 0, 3.6)], .035, n=4); k.lod < 2 and k.ball('gilt', .07, 0, 0, 3.65, n=5)
            for j, t in enumerate(c):
                with k.tint(t):
                    P0 = [[(.04 + (j + u) * .12, -.05 * sin(6 * u + j) - .03, 1.6 + .25 * j + v * (1.7 - .22 * j)) for u in (0, .5, 1)] for v in (0, .5, 1)]
                    k.grid('paint', P0, angle=80); k.grid('paint', [[(a, b + .01, c_) for a, b, c_ in r[::-1]] for r in P0], angle=80)


def sign(k):
    """The steel panel, a flat gable in outline, lit steps at both ends and below."""
    w = 5.3; z0, z1, z2 = C + 4.95, C + 6.7, C + 7.5
    k.extrude(S, [(-w, z0), (w, z0), (w, z1), (0, z2), (-w, z1)], (0, .9), skip='bottom')
    if k.lod < 2:
        k.trim(S, [(w, z1), (0, z2), (-w, z1)], [(-.05, -.9), (-.05, .1), (.12, .1), (.12, -.9)])
        with k.shade(.55): [k.box(S, (x - .01, x + .01), (-.012, 0), (z0, z1), skip='back top bottom') for x in np.arange(-4.4, 4.5, 1.1)]
    letters(k, z0 + .55, .95, .74, .74, 0)
    count_peter(k, z2 - .08); flags(k, z1)
    glow(k, (-4.1, 4.1), (-.25, .3), (z0 - .32, z0 - .12)); k.box(M, (-w, w), (-.15, .9), (z0 - .12, z0), skip='top')
    for s in SIDES:
        for i, (a, b, d) in enumerate(((3.9, 5.6, 0), (4.5, 6.2, -1.1))):      # stepped light boxes
            z = z0 - .1 - i * .95; q = (s * a, s * b) if s > 0 else (s * b, s * a)
            for j in range(2): glow(k, q, (d - .35, d + .8), (z - .42 * j - .36, z - .42 * j - .02))
            k.box(M, (q[0] - .05, q[1] + .05), (d - .42, d + .85), (z - .02, z + .1)); k.box(M, (q[0] - .05, q[1] + .05), (d - .42, d + .85), (z - .92, z - .8))


def porch(k):
    """Under the sign: black and silver bands, four pairs of doors, the lit ceiling, the glass fountain."""
    deep, w, top = 13.2, 7.6, C + 4.9
    with k.shade(.35): k.box(M, (-w, w), (.6, deep + 1), (top, top + .5), skip='top');
    k.floor(L, [(-w, .8), (-w, deep + 3), (w, deep + 3), (w, .8)][::-1], z=C + 5.45);
    with k.at(0, deep):
        with k.shade(.35): k.wall(M, [(-w, -2), (w, -2), (w, top), (-w, top)])
        for i in range(7):      # banded half columns
            x = -6.6 + 2.2 * i
            for z in np.arange(C, C + 3.9, .56 if k.lod == 0 else 1.12):
                with k.shade(.8): k.box(S if k.lod else 'marble', (x - .42, x + .42), (-.35, 0), (z + .28, z + .54 if k.lod == 0 else z + .8), skip='back')
        for i in range(6):
            x = -5.5 + 2.2 * i
            with k.shade(.9): k.plate('glass-shop', rect(1.25, 2.9, x, C + .1), y=-.06 - k.air)
            if k.lod == 0:
                k.box('timber', (x - .03, x + .03), (-.14, -.06), (C, C + 3), skip='back');
                with k.shade(.9): k.text(S, 'SAVOY', x, C + 3.25, .2, y=-.05)
    # ceiling: two squares of light with a star in each
    for x in (-3.3, 3.3):
        for a, b, c, d in ((-2.6, 2.6, .0, .22), (-2.6, 2.6, 5.2, 5.42), (-2.6, -2.38, 0, 5.4), (2.38, 2.6, 0, 5.4), (-2.6, 2.6, 2.6, 2.76), (-.08, .08, 0, 5.4)):
            with k.shade(.97): k.box('clock-face', (x + a, x + b), (3.2 + c, 3.2 + d), (top - .14, top - .02), skip='top')
        with k.shade(.97): k.lathe('clock-face', [(0, -.75), (.32, -.4), (.55, -.25), (.55, 0)], x, 5.9, top, n=k.pick(8, 6, 4))
    # fountain
    k.lathe('stone-granite', [(2.2, C - .6), (2.2, C + .16), (1.8, C + .2)], 0, 6, n=k.pick(28, 14, 8));
    with k.shade(.25): k.lathe('marble', [(1.65, C), (1.65, C + .62), (1.5, C + .66), (.5, C + .5)], 0, 6, n=8)
    with k.shade(.97):
        for i in range(k.pick(9, 5, 2)):
            with k.at(0, 6, C + .55, yaw=i * 360 / k.pick(9, 5, 2)): k.extrude('marble', [(.05, 0), (.45, 0), (.62, .5), (.5, .8), (.66, 1.1), (.4, 1.35), (.05, 1.5)], (-.03, .03), skip='')
    # palms by the doors and the theatre's red sign on the right
    with k.at(w - .1, 2, yaw=-90):
        with k.tint('#7b1115'), k.shade(.8): k.box('paint', (-9, 0), (-.1, .1), (C + 3, C + 4.4), skip='back')
    if k.lod == 0:
        with k.tint('#2d4a2a'):
            for x in (-3.3, 3.3):
                k.tube('timber', [(x, deep - 1.4, C + .5), (x, deep - 1.4, C + 2.3)], .09, n=6)
                for a in np.arange(9) * 2 * pi / 9:
                    e = (x + .9 * cos(a), deep - 1.4 + .9 * sin(a), C + 2.6); k.tube('paint', [(x, deep - 1.4, C + 2.3), (x + .5 * cos(a), deep - 1.4 + .5 * sin(a), C + 2.9), e], [.05, .06, .01], n=3)
        for x in (-3.3, 3.3): k.lathe(M, [(.32, C - .1), (.36, C + .75), (.3, C + .75)], x, deep - 1.4, n=10)


def canopies(k):
    """Lit canopies along both sides of the court, box hedges below them."""
    for a, b in (((-29.6, 5.6), (-18.3, -10.7)), ((-32.8, -9.2), (-36.6, -3.6)), ((-26.2, -18.6), (-32.8, -9.2))):
        w = float(np.hypot(*np.subtract(b, a)))
        with k.on(a, b):        # the wall is y 0, the court in front of it
            k.box(M, (0, w), (-2.1, 0), (C + 4.35, C + 4.5), skip='back'); glow(k, (0, w), (-2.12, -1.7), (C + 4.02, C + 4.34)); k.box(M, (0, w), (-2.15, 0), (C + 3.9, C + 4.02), skip='back')
            with k.tint('#2f4a2b'): k.box('paint', (.6, w - .6), (-2.1, -1.5), (C + .35, C + 1.05), skip='bottom')
            with k.tint('#1d1e20'): k.box('paint', (.5, w - .5), (-2.15, -1.45), (C - .4, C + .36), skip='bottom')


def hotel(k):
    """The front above the court: five storeys, a loggia of two more under green tiles."""
    a, b = np.array((-.9, -21.1)), np.array((-16.3, -36.)); n = np.array((-.69, .72));
    with k.on(a + n * 2.2, b + n * 2.2):
        w = 21.4; bays = [w - 2.9 - 3.3 * i for i in range(6)]
        rows = [(8.6, 2.3), (12.4, 2.4), (17.2, 2.4), (20.95, 2.2), (24.2, 2.3), (27.7, 1.9)]
        os = [Window(x, z - (.6 if z == 12.4 else 0) * 0, 1.25, h, 'segment' if z > 27 else 'flat', frame='paint', tint='#ecebe4', bars=(2, 3), reveal=.25, surround=.13 if z > 12 else 0) for x in bays for z, h in [(9.8, 2.3), (13.4, 2.4), (17.3, 2.4), (21.1, 2.1), (24.5, 2.1), (27.9, 1.6)]]
        k.wall(P, [(0, 6), (w, 6), (w, 32), (0, 32)], os)
        k.quad(P, (w, 0, 6), (w, 8, 6), (w, 8, 32), (w, 0, 32)); k.quad(P, (0, 8, 6), (0, 0, 6), (0, 0, 32), (0, 8, 32))
        for z, h, o in ((20.4, .35, .14), (23.5, .5, .3)): k.moulding(P, [(0, 8), (0, 0), (w, 0), (w, 8)], z, h, o, 'string', closed=False)
        k.moulding(P, [(0, 8), (0, 0), (w, 0), (w, 8)], 31.5, .95, .75, 'cornice', closed=False)
        if k.lod < 2:
            for x in bays:
                for z in (15.95, 19.85): k.box(P, (x - .95, x + .95), (-.3, 0), (z, z + .16), skip='back')
                k.trim(P, [(x + p, 26.75 + q) for p, q in head_curve(1.7, 'segment', .3, 4)[0]], [(0, 0), (0, .3), (.14, .3), (.14, 0)])
                k.trim(P, [(x + p, 28.5 + q) for p, q in head_curve(2.7, 'round', n=k.pick(7, 3, 1))[0]], [(0, 0), (0, .3), (.2, .36), (.26, 0)])
            for i in range(7): k.column(P, 5.6, .26, w - 1.25 - 3.3 * i, -.12, 24, order='corinthian' if k.lod == 0 else 'plain')
            k.column(P, 5.6, .26, w - .4, -.12, 24, order='corinthian' if k.lod == 0 else 'plain')
        if k.lod == 0:      # putti and swags between the arches
            for x in bays:
                for s in SIDES:
                    k.ball(P, .3, x + s * 1.35, -.12, 30.5, n=6); k.ball(P, .15, x + s * 1.25, -.2, 30.95, n=5); k.tube(P, [(x + s * 1.1, -.16, 30.4), (x + s * .6, -.2, 30.9), (x + s * .3, -.14, 30.6)], .11, n=4)
                k.box(P, (x - .22, x + .22), (-.25, 0), (30.1, 30.9), skip='back')
        with k.tint('#2c5a4b'):
            q = [(w, 0, 32.4), (0, 0, 32.4), (1.2, 4.2, 37), (w - 3.2, 4.2, 37)]
            k.poly('paint', [(0, .3, 32.4), (w, .3, 32.4), (w - 3, 4, 37), (0, 4, 37)]); k.poly('paint', [(w, .3, 32.4), (w, 8, 32.4), (w - 3, 8, 37), (w - 3, 4, 37)]); k.floor('paint', [(0, 4), (w - 3, 4), (w - 3, 8), (0, 8)], z=37)
            if k.lod == 0:
                with k.shade(.55):
                    for t in np.linspace(.04, .98, 16): k.box('paint', (0, w - 3 * t), (.3 + 3.7 * t - .06, .3 + 3.7 * t + .06), (32.4 + 4.6 * t - .03, 32.4 + 4.6 * t + .05), skip='back bottom')
        for x in bays: k.dormer(P, L, 1.5, 1.35, 2.4, x, .9, 33, win=Window(0, .2, .8, 1, frame='paint', tint='#ecebe4', bars=(2, 2), reveal=.08), kind='round')
        k.chimney(P, 1.1, 1.4, 4, w - 8.6, 3.2, 35.4, pots=0)
        if k.lod == 0:
            for x in (4, 10.5, 17): k.flood(x, -3.2, 8, (x, 0, 18), 3000, 6500)


def build(k):
    with k.at(*FRONT[:2], yaw=FRONT[2]):
        with k.label('sign'): sign(k)
        with k.label('porch'): porch(k)
        if k.lod == 0:
            k.flood(0, -5, C + 5, (0, .5, C + 8.8), 3000, 3500)
            for x in (-3, 3): k.flood(x, 4.5, C + 4.6, (x, 7.5, C), 2900, 2500)
    with k.label('canopies'): canopies(k)
    with k.label('hotel'): hotel(k)


export(site, build, 'Sign, porte-cochere, canopies and the hotel front over the court. The Strand fronts are measured ones and stay. 2026. [exempt laser: the court was roofed with scaffolding when the survey flew, and only part of the hotel is drawn here] [exempt normals: seen only from the court] [exempt floating: hung on walls that the street brings]')
