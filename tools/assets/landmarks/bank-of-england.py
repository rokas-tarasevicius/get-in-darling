"""The Bank of England, John Soane's screen wall of 1788 to 1828 and Herbert Baker's building behind it of 1925 to 1939, OSGB r553472.
Plan in metres east and north of 532760, 181150, straight from the map; z 0 is the pavement at the Bank junction (14.3 m), Lothbury lies 2 m
lower. Laser: screen 10.7 to its balustrade, block 24 to its cornice, 28 to the attic, 35 to the edge of the roof, portico 28, the dome at
Lothbury 20 without Ariel. Order of the bays along the wall from street views of August 2023."""
from lib import *
from gothic import *
from mass import *

site = Site('bank-of-england', 'Bank of England', 532732, 181196, y=14.3, radius=110, replaces=['r553472'])
S, G, L_, I = 'stone-portland', 'glass-window', 'lead', 'iron-black'
LOW, Z0, Z1, Z2, Z3 = -4.5, 1.1, 7.7, 9.4, 10.7
SW, SE, NE, NW = (-46.0, -15.6), (49.2, 31.3), (20.4, 99.9), (-103.7, 94.8)
BLOCK = [(-83.9, 86), (-43.6, 4.0), (30.7, 40.6), (12.4, 80.4), (7.2, 81.5), (2.7, 85), (.4, 88.8), (-22.1, 89.7), (-21.6, 102), (-31.7, 102.4), (-32.2, 90), (-55.1, 90.9), (-54.6, 103.2), (-64.6, 103.5), (-65, 93), (-80.5, 91.5)]
dist = lambda a, b: float(np.hypot(b[0] - a[0], b[1] - a[1]))


def cols(k, xs, y=.62, r=.44):
    with k.piece() as p:
        if k.lod == 2: k.box(S, (-r, r), (-r, r), (Z0, Z1), skip='back top bottom')
        elif k.lod: k.lathe(S, [(r * 1.1, Z0), (r * .86, Z1 - .9), (r * 1.35, Z1)], n=4)
        else:      # a plain moulded foot, there are 66 of them
            k.box(S, (-1.38 * r, 1.38 * r), (-1.38 * r, 1.38 * r), (Z0, Z0 + .34 * r), skip='bottom'); k.lathe(S, [(1.34 * r, Z0 + .34 * r), (1.4 * r, Z0 + .52 * r), (1.12 * r, Z0 + .72 * r), (1.2 * r, Z0 + .9 * r), (r * .9, Z0 + r)], n=12)
            k.giant(S, Z1 - Z0, r, 0, 0, Z0, order='corinthian', flutes=10, base=False)
    k.stamp(p, [(x, y) for x in xs])


def screen(k, parts):
    """The wall without windows: plain ashlar, blind doors, arches, and columns standing in a recess, under one cornice."""
    x = 0.
    for kind, L in parts:
        with k.at(x):
            for x0, x1 in (((0, L / 2 - 2.0), (L / 2 + 2.0, L)) if kind == 'arch' and L > 6 else ((0, .3), (L - .3, L)) if kind == 'arch' else ((0, L),)): k.box(S, (x0, x1), (-.2, .1), (LOW, Z0), skip='back left right' if kind != 'arch' else 'back')
            if kind == 'cols':
                n = max(2, round(L / (2.35 if k.lod < 2 else 3.6))); g = (L - 1.2) / (n - 1)
                with k.at(L / 2, 1.75): bay(k, S, L, (LOW, Z1), [], (1.7, 7.2), step=.62, wide=.045, deep=True)
                k.floor(S, [(0, -.1), (L, -.1), (L, 1.75), (0, 1.75)], z=Z0); k.box(S, (-.02, .01), (0, 1.76), (Z0, Z1), skip='left back top bottom'); k.box(S, (L - .01, L + .02), (0, 1.76), (Z0, Z1), skip='right back top bottom')
                cols(k, [.6 + g * i for i in range(n)])
            else:
                hole = {'plain': [], 'panel': [Window(0, 1.5, 2.3, 4.9, reveal=.32, fill=S, frame=None, bars=(1, 1), surround=.22 if not k.lod else 0)], 'arch': [Window(0, LOW + .1, 3.5, 6.1 - LOW, 'round', reveal=1.5, fill='stone-dark', frame=None, bars=(1, 1))]}[kind]
                with k.at(L / 2):
                    if k.lod == 2:
                        k.plate(S, rect(L, Z1 - LOW, 0, LOW))
                        for o in hole:
                            with k.shade(.5 if kind == 'panel' else .25): k.plate(S, rect(o.w, o.h, 0, o.z) if o.z > 0 else rect(o.w, o.h + LOW, 0, .1), y=-k.air)
                    else:
                        bay(k, S, L, (LOW, Z1), hole, (1.7, 7.2), step=.62, wide=.045, deep=True)
                        if kind == 'arch': voussoirs(k, S, 0, 6.2 - 1.75, 1.75, .75, 11, .03)
                    if kind != 'plain' and k.lod < 2:      # flat piers frame it
                        for s in (-1, 1): k.box(S, (s * (L / 2 - .5) - .42, s * (L / 2 - .5) + .42), (-.12, .02), (Z0, Z1), skip='back top bottom')
        x += L
    for q in (0, x - .02) if not k.lod else (): k.box(S, (q, q + .02), (0, 1.9), (LOW, Z1), skip='back front top bottom')      # closes the ends against the round corners
    top(k, x); return x


def top(k, L):
    sk = 'back left right'
    k.box(S, (0, L), (-.14, 2), (Z1, Z1 + .62), skip=sk); k.box(S, (0, L), (-.1, 2), (Z1 + .62, Z1 + 1.2), skip=sk); k.box(S, (0, L), (-.72, 2), (Z2 - .5, Z2), skip=sk)
    if not k.lod:
        with k.shade(.5):      # the running key pattern of the frieze
            n = round(L / .8)
            with k.piece() as p: k.plate(S, [(-.2, Z1 + .74), (.2, Z1 + .74), (.2, Z1 + 1.08), (-.2, Z1 + 1.08)], [[(-.08, Z1 + .83), (-.08, Z1 + .99), (.08, Z1 + .99), (.08, Z1 + .83)][::-1]], y=-.1 - k.air)
            k.stamp(p, [(L * (i + .5) / n,) for i in range(n)])
    parapet(k, S, L, Z2, Z3 - Z2, k.pick(4.7, 12, 4.7), .56, .4, y=-.2)


def corner(k, x, y, r, a0, a1, n, crest=3.):
    """A rounded corner: columns in front of a drum, the entablature carried round, a solid crest on it."""
    e = k.pick(.014, .045, 0); m = k.pick(32, 12, 7); ring = [(x + r * cos(2 * pi * i / m), y + r * sin(2 * pi * i / m)) for i in range(m)]; q = lambda d: offset(ring, d)
    k.prism(S, q(-1.2), (LOW, Z1), skip='bottom'); k.prism(S, q(.2), (LOW, Z0), skip='bottom')
    for d, a, b in ((.14, Z1, Z1 + .62), (.1, Z1 + .62, Z1 + 1.2), (.72, Z2 - .5, Z2), (-.3, Z2, Z2 + 1.1), (-.1, Z2 + 1.1, Z2 + 1.35)) if k.lod < 2 else ((.2, Z1 - .13, Z2 - .5), (.85, Z2 - .5, Z2 + .13), (-.2, Z2, Z2 + 1.35)): k.prism(S, q(d), (a - e, b + e), skip='')
    with k.at(x, y):
        with k.piece() as p: cols(k, [0], y=-r + .55)
        k.stamp(p, [(0, 0, 0, a + 90) for a in np.linspace(a0, a1, n)])
        if crest:
            with k.at(yaw=(a0 + a1) / 2 + 90), k.at(0, -r + .5): k.extrude(S, [(-2.6, Z2 + 1.3), (2.6, Z2 + 1.3), (2.2, Z2 + 1.9), (1.3, Z2 + crest - .3), (0, Z2 + crest), (-1.3, Z2 + crest - .3), (-2.2, Z2 + 1.9)], (-.25, .5), skip='')


def walls(k):
    P = 8.6
    with k.on(SW, SE):      # Threadneedle Street: the middle stands 1.4 m forward
        L = dist(SW, SE); m0, m1 = 40.4, 64.6
        screen(k, [('plain', 5.0), ('panel', P), ('cols', 16.8), ('panel', m0 - 30.4)])
        with k.at(m0, -1.4):
            screen(k, [('cols', 5.4), ('arch', 13.4 / 3), ('arch', 13.4 / 3), ('arch', 13.4 / 3), ('cols', 5.4)]); cols(k, [5.4 + 13.4 / 3 * i for i in range(4)], y=-.1) if k.lod < 2 else None
            for x in (0, m1 - m0): k.box(S, (x - .01, x + .01), (0, 1.4), (LOW, Z3 - .1), skip='back')
        with k.at(m1): screen(k, [('panel', 10), ('cols', 16.8), ('panel', P), ('plain', L - m1 - 10 - 16.8 - P)])
        for x in (6, 16, 25, 36, 45, 52, 60, 70, 80, 90, 101): k.flood(x, -2.8, .4, (x, .2, 7.5), 3000, 2600)
    with k.on((50.4, 36), NE):
        L = dist((50.4, 36), NE); e = (L - 18.8) / 2; screen(k, [('plain', e - 14), ('panel', 7), ('arch', 7), ('cols', 18.8), ('arch', 7), ('panel', 7), ('plain', e - 14)])
        for x in np.linspace(5, L - 5, 5): k.flood(x, -2.4, .4, (x, .2, 7.5), 3000, 2400)
    with k.on((14.8, 102.8), (-97.3, 106.5)):
        L = 112.2; screen(k, [('panel', 9), ('cols', 11.8), ('arch', 9), ('plain', 13), ('panel', 9), ('cols', 9.4), ('panel', 9), ('plain', 13), ('arch', 9), ('cols', 11.8), ('panel', L - 104)])
        for x in np.linspace(8, L - 8, 5): k.flood(x, -2.4, -1.4, (x, .2, 7), 3000, 2400)
    with k.on(NW, (-51.8, -12.2)):
        L = dist(NW, (-51.8, -12.2)); screen(k, [('arch', 8), ('plain', 27), ('panel', 8), ('cols', 7.1), ('panel', 8), ('plain', 34), ('panel', 9), ('plain', L - 101.1)])
        for x in np.linspace(10, L - 6, 6): k.flood(x, -2.2, -.4, (x, .2, 7), 3000, 2400)
    corner(k, -47.4, -11.8, 4.1, 205, 290, 4, 3.4); corner(k, 46.8, 34.2, 4.1, -65, 25, 4); corner(k, 16.2, 98.4, 4.2, 25, 95, 4)
    corner(k, -99.6, 100.0, 7.1, 82, 208, 8, 2.6)      # the Tivoli corner
    for x, y in ((-99.6, 100.0),):
        if k.lod < 2:
            with k.piece() as p: k.lathe(S, [(.3, Z2 + 1.35), (.12, Z2 + 1.6), (.36, Z2 + 2.2), (.3, Z2 + 2.6), (.1, Z2 + 2.8), (0, Z2 + 3.2)], n=k.pick(8, 5, 4))
            k.stamp(p, [(x + 6.8 * cos(radians(a)), y + 6.8 * sin(radians(a))) for a in np.linspace(82, 208, k.pick(8, 5, 4))])


def block(k):
    """Baker's seven floors behind: windows in plain stone, a cornice, an attic set back, a steep roof with dormers."""
    k.prism(S, offset(BLOCK, -.9), (8.8, 23.9), skip='bottom'); k.prism(L_, offset([(-46.0, -15.6), (49.2, 31.3), (50.4, 36), (20.4, 99.9), (14.8, 102.8), (-97.3, 106.5), (-103.7, 94.8), (-51.8, -12.2)], -1.9), (LOW, 9.0), skip='bottom')
    wins = [Window(0, z, 1.45, h, reveal=.28, frame='paint', tint='#2b3133', bars=(2, 3), bar=.06, surround=.2 if k.lod == 0 and h > 2.3 else 0) for z, h in ((11.6, 2.1), (15.4, 2.7), (19.9, 2.1))]
    for i, (a, b) in enumerate(zip(BLOCK, BLOCK[1:] + BLOCK[:1])):
        L = dist(a, b)
        with k.on(a, b): front(k, S, L, (8.8, 24), max(1, round(L / 4.1)), wins[::2] if k.lod == 2 and L > 3 else wins if L > 3 else [], every=7, plain=k.lod > 0 or L < 3 or i > 2)
    for z, h, o in ((14.4, .3, .15), (18.7, .45, .3), (23.3, .7, .75)): k.prism(S, offset(BLOCK, o), (z, z + h), skip='') if o > .5 or not k.lod else None
    inn = offset(BLOCK, -1.9); edges_ = list(zip(inn.tolist(), inn.tolist()[1:] + inn.tolist()[:1]))
    for i in (0, 1, 2):
        a, b = BLOCK[i], BLOCK[i + 1]
        with k.on(a, b): parapet(k, S, dist(a, b), 24, 1.1, k.pick(4.1, 16, 4), .6, .36, y=.35)
    k.prism(S, inn, (23.9, 27.9), skip='bottom'); k.prism(S, offset(inn, .35), (27.7, 28.1), skip='')
    k.roof(offset(inn, -.25).tolist(), 28.0, [('slate', 4.2, 59)], top='lead')
    for q in ([(-73, 78), (-40, 14), (-28, 20), (-58, 81)], [(-26, 21), (16, 41), (10, 52), (-30, 33)]): k.prism(L_, ccw(q), (34.5, 38.5), skip='bottom')
    for i, (a, b) in enumerate(edges_[:3]):
        L = dist(a, b); n = round(L / (4.1 if k.lod == 0 else 8.2)); at_ = [(L * (j + .5) / n,) for j in range(n)]
        with k.on(a, b):
            panes(k, [(x[0], 25.0, 1.3, 1.9) for x in at_[::k.pick(1, 1, 4)]])
            if k.lod < 2:
                with k.piece() as p:
                    if k.lod: k.box(S, (-.85, .85), (.55, 2.8), (28.5, 30.6), skip='back bottom'); panes(k, [(0, 28.8, 1.3, 1.6)], y=.55)
                    else: k.dormer(S, L_, 1.7, 2.1, 2.2, 0, .55, 28.5, kind='flat')
                k.stamp(p, at_)
            else: panes(k, [(x[0], 28.7, 1.3, 1.7) for x in at_[::4]], y=.4)


def portico(k):
    """The middle on Threadneedle Street: six statues between arched windows, an open loggia of coupled columns, a pediment with the Old Lady."""
    d = (.897, .442); A = (-13.6, 4.9); W = 22.6; B = (A[0] + d[0] * W, A[1] + d[1] * W)
    with k.on(A, B):
        k.box(S, (0, W), (6.6, 17), (8.8, 25.4), skip='bottom'); k.box(S, (0, W), (.6, 7), (8.8, 17.2), skip='bottom')
        for x0, x1 in ((0, 1.9), (W - 1.9, W)): k.box(S, (x0, x1), (.3, 7), (17.2, 24), skip='bottom')
        g = W / 7; hole = [Window((i - 3) * g, 13.6, 1.35, 2.2, 'round', reveal=.4, frame='paint', tint='#2b3133', bars=(3, 3), bar=.05) for i in (1, 2, 4, 5)] + [Window((i - 3) * g, 10.4, 1.5, 1.5, reveal=.4, frame=None, bars=(1, 1)) for i in (1, 2, 4, 5)] + [Window(0, 10.2, 2.5, 6.0, 'round', reveal=2.0, fill='stone-dark', frame=None, bars=(1, 1))]
        with k.at(W / 2): bay(k, S, W, (8.8, 17), hole, (10.6, 16.6), step=.6, wide=.05, deep=True)
        if k.lod < 2:
            for i in range(6): x = g * (i + 1) - (.35 if i < 3 else -.35) * (i in (2, 3)); k.box(S, (x - .55, x + .55), (-.95, .02), (10.2, 11.9), skip='back bottom'); figure(k, S, x, -.5, 11.9, 3.6, .46); k.box(S, (x - .5, x + .5), (-.8, .02), (15.5, 16.0), skip='back')
        k.box(S, (-.2, W + .2), (-.55, 7), (16.6, 17.3), skip='back'); parapet(k, S, W - 3, 17.3, .95, g, .34, .3, y=-.1, at=1.5)
        r = .44; xs = [x + s * .62 for x in np.linspace(2.4, W - 2.4, 6) for s in (-1, 1)]
        with k.piece() as p:
            if k.lod == 2: k.box(S, (-r, r), (-r, r), (17.3, 23.7), skip='back top bottom')
            else: k.giant(S, 6.4, r, 0, 0, 17.3, order='corinthian')
        k.stamp(p, [(x, .75) for x in (xs if k.lod < 2 else xs[::2])])
        with k.at(0, 6.6 - k.air): panes(k, [(g * (i + .5), 18.2, 1.4, 3.2) for i in range(7)])
        k.box(S, (-.1, W + .1), (.15, 17), (23.7, 24.9), skip='back'); k.box(S, (-.8, W + .8), (-.7, 17), (24.9, 25.4), skip='back')
        with k.at(W / 2):
            k.pediment(S, W + .8, 3.3, 25.4, .45, .5, y=.15, deep=.4)
            if k.lod < 2: figure(k, S, 0, .3, 25.5, 2.6, .5); [k.lathe(S, [(.75, 0), (.75, .1), (.5, .18)], n=10) if False else k.extrude(S, circle(.62, 12, s * 4.6, 26.5), (.35, .56), skip='back') for s in (-1, 1)]
        k.poly(S, [(W + .6, .2, 25.4), (W + .6, 8, 25.4), (W / 2, 8, 28.7), (W / 2, .2, 28.7)]); k.poly(S, [(-.6, 8, 25.4), (-.6, .2, 25.4), (W / 2, .2, 28.7), (W / 2, 8, 28.7)]); k.poly(S, [(W + .6, 8, 25.4), (-.6, 8, 25.4), (W / 2, 8, 28.7)])
        for x0, x1 in ((-.2, 1.6), (W - 1.6, W + .2)): k.box(S, (x0, x1), (.4, 9), (25.4, 26.6), skip='bottom')
        k.box(S, (.1, W - .1), (8, 17), (25.4, 26.7), skip='bottom')
        with k.tint('#e8e8e4'): k.lathe('paint', [(.12, 27), (.05, 46)], W / 2, 9, n=k.pick(8, 5, 3))
        # its flanks: an aedicule with an arched window, a cornice, joints
        for a, b in (((0, 17), (0, .3)), ((W, .3), (W, 17))):
            with k.on(a, b):
                k.plate(S, rect(16.7, 16.6, 8.35, 8.8), y=-.02)
                if k.lod < 2:
                    k.plate(G, arch(1.3, 2.9, 'round', None, 6, 9, 18.6), y=-.02 - k.air, win=5); k.plate(G, rect(1.2, 1.4, 9, 13), y=-.02 - k.air, win=8)
                    for s in (-1, 1): k.box(S, (9 + s * 1.15 - .2, 9 + s * 1.15 + .2), (-.4, 0), (18.4, 21.6), skip='back bottom')
                    k.box(S, (7.3, 10.7), (-.5, 0), (18.0, 18.4), skip='back'); k.extrude(S, [(7.3, 21.6), (10.7, 21.6)] + [(9 + p, 21.6 + q) for p, q in head_curve(3.4, 'segment', .8, 6)[0]][1:-1], (-.5, 0), skip='back')
                k.box(S, (0, 16.7), (-.3, 0), (16.6, 17.3), skip='back'); k.box(S, (0, 16.7), (-.8, 0), (24.9, 25.4), skip='back')
        for i in range(6): k.flood(g * (i + 1), -3.0, 10.9, (g * (i + 1), 1.5, 21), 2900, 3600)


def rounds(k):
    """The bow with columns on Princes Street, and the dome with its little temple and Ariel above the Tivoli corner."""
    with k.at(-66.0, 36.2):
        n = k.pick(28, 8, 5); k.lathe(S, [(5.4, 8.8), (5.4, 15.6), (5.75, 15.8), (5.75, 16.4), (4.4, 16.5), (4.4, 22.2), (5.5, 22.2), (5.5, 23.1), (6.0, 23.3), (6.0, 23.8), (5.3, 23.8), (5.3, 24.9), (4.9, 24.9), (4.9, 24.0), (0, 24.0)], n=n)
        with k.piece() as p:
            if k.lod == 2: k.box(S, (-.35, .35), (-5.3, -4.6), (16.4, 22.2), skip='back top bottom')
            else: k.giant(S, 5.8, .36, 0, -5.0, 16.4, order='corinthian')
        k.stamp(p, [(0, 0, 0, a) for a in range(-140, 30, k.pick(20, 30, 40))])
        with k.piece() as p: k.plate(G, arch(1.0, 3.6, 'round', None, k.pick(6, 3, 1), 0, 17.2), y=-4.42 - k.air, win=17); k.plate(G, arch(1.1, 2.4, 'round', None, k.pick(6, 3, 1), 0, 11.4), y=-5.42 - k.air, win=44)
        k.stamp(p, [(0, 0, 0, a) for a in range(-130, 30, k.pick(20, 20, 80))])
    with k.at(-89.8, 94.0):
        n = k.pick(28, 8, 5); k.lathe(S, [(7.3, 8.8), (7.3, 12.2), (7.8, 12.4), (7.8, 13.0), (6.7, 13.0)], n=n); k.dome('copper-green', 6.7, 3.4, z=13.0, ribs=0); k.lathe(S, [(2.6, 15.2), (2.6, 16.8), (1.7, 16.8), (1.7, 19.6), (2.5, 19.7), (2.6, 20.3)], n=k.pick(20, 10, 6))
        with k.piece() as p:
            if k.lod < 2: k.lathe(S, [(.2, 16.8), (.17, 19.6)], 0, -2.2, n=k.pick(8, 4, 3))
            with k.shade(.3): k.plate('stone-dark', arch(.7, 2.1, 'round', None, k.pick(6, 2, 1), 0, 17), y=-1.72 - k.air)
        k.stamp(p, [(0, 0, 0, a) for a in range(0, 360, 45)])
        k.dome('stone-portland', 2.2, 1.9, z=20.2); k.lathe('gilt', [(.3, 21.9), (.12, 22.3), (.28, 22.8), (.22, 23.6), (.1, 24.0), (.16, 24.2), (0, 24.45)], n=k.pick(8, 5, 4))
        if k.lod < 2: k.tube('gilt', [(0, 0, 23.7), (.5, .2, 24.3), (.9, .2, 24.6)], [.1, .07, .04], n=4); k.tube('gilt', [(0, 0, 22.8), (-.6, 0, 22.5), (-1.0, 0, 22.9)], [.14, .1, .05], n=4)


def build(k):
    level(k)
    with k.at(28, -46):
        with k.label('screen'): walls(k)
        with k.label('block'): block(k)
        with k.label('portico'): portico(k)
        with k.label('rounds'): rounds(k)


export(site, build, 'Lothbury Court and the garden court are filled in: no road sees them. [exempt laser: courts are closed and the scan stands 2 m east of the map] [exempt ground: Lothbury lies 2 m lower]')
