"""The Royal Exchange, William Tite, 1844, OSGB w367646970. Plan in metres east and north of 532828, 181148 from the map; the portico stands
10.5 m in front of the mapped wall, from the laser: apex 22 m, balustrade 19.2, attic 25.9 set back 4.7 m, glass roof 30, tower to 51 and the
grasshopper above it. Bays of the sides from the map: a pilaster every 5.39 m. z 0 is the pavement at the west front (15.0 m)."""
from lib import *
from gothic import *
from mass import *
from figures import horse, person, limb, lump, turned as moved, sculpt
from figures import ball as lob

site = Site('royal-exchange', 'Royal Exchange', 532828, 181148, y=15.0, radius=95, replaces=['w367646970', 'w367646971', 'w256568922', 'w256570706', 'w166769128'])
BRONZE = '#33403a'
BEDS = [[(-17.2, -18.4), (-13.6, -18.4), (-13.6, -15.2), (-8.3, -15.2), (-7.5, -14.1), (-8.1, -10.7), (-10.6, -11.2), (-14.6, -12.4), (-15.1, -14.5), (-17.1, -15.7)], [(-20.5, -3.2), (-19.5, -5.4), (-17, -5.5), (-15.4, -7.4), (-8.6, -5.8), (-9.4, -3), (-10.7, -2), (-15.9, -4.4), (-17.2, -1.6)]]      # from 532772, 181139
S, G, I, L_ = 'stone-portland', 'glass-window', 'iron-black', 'lead'
NW, SW, SE, E0, E1, NE = (-43.8, 6.2), (-36.3, -29.6), (38.4, -22.3), (44.1, -14.0), (35.6, 25.2), (28.0, 30.3)
LOW, ZC, ZE, ZB, ZA = -2.5, 14.5, 17.4, 19.2, 25.9
dist = lambda a, b: float(np.hypot(b[0] - a[0], b[1] - a[1]))
P = lambda t, s: (E0[0] - .212 * t - .977 * s, E0[1] + .977 * t - .212 * s)      # along the east front, and in from it


def openings(k, w, z=.7, a=3.1, b=2.0):
    """A shop under an arch and a round-headed window above it."""
    fine = dict(surround=.26, keystone=.36) if k.lod == 0 else {}
    return [Window(0, z, a, 6.35 - z, 'round', reveal=.5, fill='glass-shop', frame='paint', tint='#cfc6a6', bars=(3, 3), bar=.07), Window(0, 8.3, b, 4.5, 'round', reveal=.4, frame='paint', tint='#d9d5c4', bars=(2, 4), bar=.05, **fine)]


def middle(k, w, z=.7, a=3.1, b=2.0):
    """One bay: rusticated below, plain above, a balcony front under the window."""
    bay(k, S, w, (LOW, ZC), openings(k, w, z, a, b), (.9, 6.9), step=.62, wide=.055)
    if k.lod == 2: return
    voussoirs(k, S, 0, 6.35 - a / 2, a / 2, .7, 9, .05)
    k.box(S, (-w / 2, w / 2), (-.22, 0), (6.95, 7.3), skip='back left right'); k.box(S, (-b / 2 - .4, b / 2 + .4), (-.36, 0), (7.95, 8.25), skip='back')
    if not k.lod:
        k.box(S, (-b / 2 - .3, b / 2 + .3), (-.12, 0), (7.3, 7.95), skip='back top bottom'); k.box(S, (-w / 2, w / 2), (-.3, 0), (LOW, .5), skip='back left right bottom') if z > .5 and w > 4 else None


def side(k, a, b, x0, n, g, flip=False):
    """Cornhill or Threadneedle Street: n bays between pilasters, a plain piece at the west end."""
    with k.on(a, b):
        L = dist(a, b)
        with k.piece() as p: middle(k, g)
        k.stamp(p, [(x0 + g * (i + .5),) for i in range(n)]); x1 = x0 + g * n
        for u, v in ((0, x0), (x1, L)):
            with k.at((u + v) / 2): bay(k, S, v - u, (LOW, ZC), [], (.9, 13), step=.62, wide=.055)
        at_ = [x0 + g * i for i in range(n + 1)]
        with k.piece() as p: pilaster(k, S, (1.7, ZC), base=LOW)
        k.stamp(p, [(x,) for x in at_]); entab(k, S, L, (ZC, ZE), breaks=at_, step=.65); parapet(k, S, L, ZE, ZB - ZE, g, .42, .44, y=.35, at=0)
        if k.lod < 2:
            with k.piece() as p: k.box(S, (-.75, .75), (-.35, .8), (ZE, ZB + .25), skip='bottom')
            k.stamp(p, [(x,) for x in at_])
        for i in range(0, n, 2): k.flood(x0 + g * (i + .5), -2.4, .5, (x0 + g * (i + .5), 0, 9), 3000, 2600)


def corner(k, a, b, heading):
    """A round corner with three windows on each floor."""
    pts = turning(a, b, heading, [0, .085, .305, .39, .61, .695, .915, 1]); fine = turning(a, b, heading, np.linspace(0, 1, k.pick(13, 7, 5)))
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        with k.on(p, q):
            w = dist(p, q)
            with k.at(w / 2):
                if i % 2: middle(k, w, .7, 2.1, 1.5)
                else: bay(k, S, w, (LOW, ZC), [], (.9, 13), step=.62, wide=.055)
    path = [tuple(p) for p in fine]; h = ZE - ZC
    if k.lod < 2:
        k.sweep(S, path, [(-.6, ZC), (.14, ZC), (.14, ZC + h * .33), (.08, ZC + h * .33), (.08, ZC + h * .62), (.38, ZC + h * .62), (.38, ZC + h * .8), (.85, ZC + h * .8), (.85, ZE), (-.6, ZE)], closed=False)
        k.sweep(S, path, [(-.15, ZE), (-.15, ZB), (-.58, ZB), (-.58, ZE)][::-1] if False else [(-.58, ZE), (-.13, ZE), (-.13, ZB), (-.58, ZB)], closed=False)
    else: k.sweep(S, path, [(-.6, ZC), (.1, ZC), (.1, ZC + 2), (.85, ZC + 2), (.85, ZE), (-.13, ZE), (-.13, ZB), (-.6, ZB)], closed=False)


def east(k):
    """The front to Royal Exchange Buildings: four engaged columns in the middle, a carved attic, the tower behind it."""
    with k.on(E0, E1):
        L = dist(E0, E1); t = [1.5, 6.2, 12.1, 17.2, 22.4, 27.5, 33.3, 38.0]
        for u, v in zip([0] + t, t + [L]):
            with k.at((u + v) / 2): middle(k, v - u, 1.3, 2.7, 1.9) if v - u > 4 else bay(k, S, v - u, (LOW, ZC), [], (.9, 13), step=.62, wide=.055)
        with k.piece() as p: pilaster(k, S, (1.7, ZC), base=LOW)
        k.stamp(p, [(x,) for x in t if not 12 < x < 28])
        with k.piece() as p:
            k.box(S, (-.95, .95), (-1.0, 0), (LOW, 1.7), skip='back bottom')
            if k.lod == 2: k.box(S, (-.6, .6), (-.8, 0), (1.7, ZC), skip='back top bottom')
            else: k.giant(S, ZC - 1.7, .62, 0, -.3, 1.7, order='corinthian')
        k.stamp(p, [(x,) for x in t[2:6]]); entab(k, S, L, (ZC, ZE), breaks=t, step=.65)
        for u, v in ((0, 11), (28.6, L)): parapet(k, S, v - u, ZE, ZB - ZE, 5, .42, .44, y=.35, at=u)
        k.box(S, (11, 28.6), (-.35, 1.2), (ZE, 20.6), skip='bottom'); k.box(S, (10.8, 28.8), (-.7, 1.3), (20.2, 20.75), skip='')
        if k.lod < 2:
            for x in (13.6, 19.8, 26): k.extrude(S, circle(1.05, k.pick(16, 8, 6), x, 18.8), (-.6, -.35), skip='back')
            if not k.lod:
                for x in (13.6, 19.8, 26):
                    k.ball(S, .55, x, -.6, 18.8, n=8)
                    for s in (-1, 1): k.tube(S, [(x + s * 1.1, -.5, 19.4), (x + s * 1.9, -.55, 18.4), (x + s * 2.7, -.5, 19.4)], [.16, .26, .16], n=5)
            for x in (11.3, 28.3): figure(k, S, x, -.1, 20.75, 3.4, .5)
        for x in (3.8, 9.1, 14.6, 19.8, 25, 30.4, 35.6): k.flood(x, -2.6, 1.3, (x, 0, 10), 3000, 2600)


def west(k):
    """The portico: eight columns, two deep at the sides, twelve steps, the arched doors behind."""
    with k.on(NW, SW):
        L = dist(NW, SW); m = L / 2; W = 29.6; x0 = m - W / 2
        with k.at(x0, -10.5):
            temple(k, S, W, 8, (1.9, ZC), ent=ZE - ZC, rise=4.5, r=.64, deep=13., inner=2, out=.95); g = (W - 1.28) / 7
            with k.piece() as p:
                if k.lod == 2: k.box(S, (-.6, .6), (-.6, .6), (1.9, ZC), skip='back top bottom')
                else: k.giant(S, ZC - 1.9, .64, 0, 0, 1.9, order='corinthian')
            k.stamp(p, [(.64 + g * i, y) for i in (2, 5) for y in ((4.33, 8.4) if k.lod < 2 else (4.33,))])
            if not k.lod: k.text('gilt', 'ANNO XIII ELIZABETHAE R CONDITVM  ANNO VIII VICTORIAE R RESTAVRATVM', W / 2, ZC + 1.12, .62, .03, -.61)
        k.box('stone-granite', (x0 - .7, x0 + W + .7), (-11.9, .1), (LOW, 1.9), skip='back bottom')
        if k.lod < 2: k.steps('stone-granite', W + 1.4, k.pick(12, 5, 2), m, -11.9, 1.9, rise=k.pick(.158, .38, .9), going=k.pick(.34, .82, 2))
        else: k.box('stone-granite', (x0 - .7, x0 + W + .7), (-14, -11.9), (LOW, .9), skip='back bottom')
        k.box('stone-granite', (x0 - .7, x0 + W + .7), (-16.2, -11.8), (LOW, -.03), skip='back bottom')
        doors = [Window(0, 1.9, 4.3, 10.2, 'round', reveal=2.2, fill='stone-dark', frame=None, bars=(1, 1), surround=.45 if not k.lod else 0, keystone=.6 if not k.lod else 0)] + [Window(x, 1.9, 3.3, 8.7, 'round', reveal=.8, frame='paint', tint='#3a3d38', bars=(3, 6), bar=.07, surround=.4 if not k.lod else 0) for x in (-8.3, 8.3)]
        with k.at(m): bay(k, S, L - 8, (LOW, ZC), doors, (2.6, 8), step=.62, wide=.05, deep=True)
        with k.at(m):
            with k.piece() as p: pilaster(k, S, (1.9, ZC), 1.2, .3)
            k.stamp(p, [(x,) for x in (-12.6, -4.3, 4.3, 12.6)])
            if k.lod < 2: k.box('iron-black', (-1.5, 1.5), (2.0, 2.15), (1.9, 6.4), skip='back')
        for x in (2, L - 2):      # the wings, with a carved shield
            with k.at(x): bay(k, S, 4, (LOW, ZC), [], (.9, 13), step=.62, wide=.055); k.box(S, (-.9, .9), (-.3, 0), (8.6, 11.6), skip='back') if k.lod < 2 else None; k.ball(S, .75, 0, -.25, 10.2, n=8, squash=1.3) if not k.lod else None
        with k.piece() as p: pilaster(k, S, (1.7, ZC), base=LOW)
        k.stamp(p, [(x,) for x in (.75, 3.4, L - 3.4, L - .75)])
        for u, v in ((0, 4), (L - 4, L)):
            with k.at(u): entab(k, S, v - u, (ZC, ZE), breaks=(.75, 3.25) if u == 0 else (.6, 3.25), step=.65); parapet(k, S, v - u, ZE, ZB - ZE, 4, .42, .44, y=.35)
        k.box(S, (4, L - 4), (.2, 1.4), (ZC, ZB), skip='bottom front')
        for i in range(8): k.flood(x0 + .64 + g * i, -11.6, 2.0, (x0 + .64 + g * i, -10.6, 12), 2900, 4200)
        for i in (1, 3, 5): k.flood(x0 + .64 + g * (i + .5), -6.5, 2.2, (x0 + .64 + g * (i + .5), 0, 9), 2800, 5200)
        for x in np.linspace(5, L - 5, 5): k.flood(x, -13.4, ZE + .2, (x, -10.6, 20), 2900, 1500) if False else k.flood(x, -15.5, .4, (x, -10.6, 18.5), 2900, 5200)


def attic(k):
    """The storey of 1991 set back on the roof, its flat roof, and the glass over the courtyard."""
    q = offset([NW, SW, SE, E0, E1, NE], -4.7).tolist(); ring = [q[0], q[1], q[2], P(3.5, 4.7), P(9.5, 4.7), P(11.5, 9.6), P(28.5, 9.6), P(30.5, 4.7), P(35.5, 4.7), q[5]]
    k.prism(L_, offset([NW, SW, SE, E0, E1, NE], -.5), (13.0, ZE - .4), skip='bottom')
    k.prism(S, ring, (16.8, 25.2), skip='bottom top'); k.prism(S, offset(ring, .35), (25.2, 25.65), skip=''); k.prism('concrete', offset(ring, -.05), (25.65, ZA), skip='bottom')
    for i, (a, b) in enumerate(zip(ring, ring[1:] + ring[:1])):
        L = dist(a, b); n = max(1, round(L / 5.39))
        with k.on(a, b):
            if k.lod < 2 and L > 4:
                with k.piece() as p: k.box(S, (-.65, .65), (-.28, 0), (17, 25.2), skip='back bottom top')
                k.stamp(p, [(min(max(L * j / n, .65), L - .65),) for j in range(n + 1)])
            if not (i == 0 and False): panes(k, [(L * (j + .5) / n, 21.4, 1.2, 2.2) for j in range(0, n, k.pick(1, 1, 3))])
    with k.at(yaw=12):      # a barrel of glass with rounded ends
        x0, x1, y0, y1 = -23.5, 26, -9, 4.6; r, m = (y1 - y0) / 2, (y0 + y1) / 2; k.box('steel', (x0, x1), (y0, y1), (ZA - .1, ZA + .5), skip='bottom top')
        rise = lambda u: min(1, sqrt(max(0, 1 - (max(0, .13 - min(u, 1 - u)) / .13) ** 2)))
        f = lambda u, v: (x0 + (x1 - x0) * u, m - r * cos(pi * v) * (.55 + .45 * rise(u)), ZA + .5 + 3.8 * sin(pi * v) * rise(u))
        k.skin('glass-curtain', f, k.pick(22, 12, 6), k.pick(10, 6, 4), angle=60)
        if not k.lod:
            for u in np.linspace(.06, .94, 15): k.tube('steel', [(a, b, c + .06) for a, b, c in (f(u, v) for v in np.linspace(0, 1, 9))], .1, n=4)
            for v in (.36, .64): k.tube('steel', [(a, b, c + .06) for a, b, c in (f(u, v) for u in np.linspace(.06, .94, 9))], .16, n=4)


def tower(k):
    """Tite's tower at the east end: Gresham in a niche, four dials, an open belfry, a stone dome and the grasshopper."""
    x, y = P(20, 6.6)
    with k.at(x, y, yaw=102.3):
        h = 3.6; k.box(S, (-h, h), (-h, h), (16.8, 25), skip='bottom'); k.box(S, (-h - .5, h + .5), (-h - .5, h + .5), (24.9, 25.6))
        with k.at(0, -h):
            with k.shade(.4): k.plate('stone-dark', arch(2.0, 5.2, 'round', None, k.pick(10, 5, 2), 0, 18.7), y=-k.air)
            if k.lod < 2:
                k.trim(S, [(1.0, 18.7), (1.0, 22.9)] + [(a, 22.9 + b) for a, b in head_curve(2.0, 'round', 1.0, k.pick(10, 5, 2))[0]] + [(-1.0, 18.7)], [(0, 0), (0, .18), (.35, .14), (.35, 0)], 0)
                k.box(S, (-1.1, 1.1), (-.7, 0), (18.1, 18.7), skip='back'); figure(k, S, 0, -.3, 18.7, 3.9, .55)
            for s in (-1, 1):
                r = [(s * 3.5, 17.3), (s * 7.6, 17.3), (s * 7.8, 18.4), (s * 7.0, 19.2), (s * 5.4, 19.8), (s * 4.5, 21.2), (s * 4.2, 23.4), (s * 3.5, 23.8)]
                k.extrude(S, r if s > 0 else r[::-1], (-.1, .9), skip='')
        h = 3.05; k.box(S, (-h, h), (-h, h), (25, 32.6), skip='bottom')
        for a in range(4):
            with k.at(yaw=a * 90), k.at(0, -h):
                for s in (-1, 1): k.box(S, (s * 2.55 - .55, s * 2.55 + .55), (-.3, 0), (25.6, 31.2), skip='back bottom top')
                if k.lod < 2:
                    k.extrude(S, circle(1.62, k.pick(28, 14, 8), 0, 28.7), (-.22, 0), skip='back'); k.extrude(I, circle(1.38, k.pick(28, 14, 8), 0, 28.7), (-.26, -.2), skip='back')
                    k.box(S, (-3.35, 3.35), (-.5, 0), (31.2, 31.7), skip='back'); k.extrude(S, [(-2.2, 31.7), (2.2, 31.7)] + [(p, 31.7 + q) for p, q in head_curve(4.4, 'segment', 1.15, k.pick(10, 5, 2))[0]][1:-1], (-.5, .02), skip='back')
                    with k.at(0, -.26, 28.7):
                        if not k.lod:
                            with k.piece() as p: k.box('gilt', (-.045, .045), (-.02, 0), (.98, 1.24), skip='back')
                            k.stamp(p, [place(roll=j * 30) for j in range(12)]); k.trim('gilt', circle(1.38, 28), [(0, 0), (0, .04), (.07, .04), (.07, 0)], 0, closed=True)
                        k.hands(f'exchange-{"enws"[a]}', .75, 1.15, 'gilt')
                else: k.plate(I, circle(1.38, 8, 0, 28.7), y=-k.air)
        k.box(S, (-h - .55, h + .55), (-h - .55, h + .55), (32.4, 33.0)); k.box(S, (-2.9, 2.9), (-2.9, 2.9), (33.0, 34.4), skip='bottom')
        c = 2.05; k.prism(S, [(-c, -c + .6), (-c + .6, -c), (c - .6, -c), (c, -c + .6), (c, c - .6), (c - .6, c), (-c + .6, c), (-c, c - .6)], (34.4, 40.6), skip='bottom')
        for a in range(4):
            with k.at(yaw=a * 90):
                with k.shade(.22): k.plate('stone-dark', arch(1.3, 5.2, 'round', None, k.pick(8, 4, 2), 0, 34.5), y=-c - k.air)
                for s in (-1, 1):
                    if k.lod == 2: k.box(S, (s * 1.25 - .25, s * 1.25 + .25), (-c - .5, -c), (34.4, 40), skip='back top bottom')
                    else: k.giant(S, 5.6, .27, s * 1.25, -c - .32, 34.4, order='corinthian')
                    k.box(S, (s * 1.25 - .42, s * 1.25 + .42), (-c - .7, -c + .3), (40, 41.0), skip='bottom' if k.lod else '')
        k.box(S, (-c - .3, c + .3), (-c - .3, c + .3), (40.0, 41.0)); k.box(S, (-c - .7, c + .7), (-c - .7, c + .7), (41.0, 41.5))
        n = k.pick(16, 8, 6); k.lathe(S, [(2.15, 41.5), (2.15, 42), (1.9, 42.1), (1.9, 44.1), (2.35, 44.25), (2.4, 44.6), (2.1, 44.7)], n=n, angle=20)
        if k.lod < 2:
            for a in range(8):
                with k.at(yaw=a * 45), k.shade(.25): k.plate('stone-dark', circle(.42, k.pick(10, 6, 4), 0, 43.1), y=-1.9 - k.air)
        k.dome(S, 2.15, 2.5, z=44.7); k.lathe('copper-green', [(.75, 47.0), (.6, 47.4), (.3, 47.8), (.2, 49.2), (.1, 51.0), (0, 51.1)], n=k.pick(10, 6, 4)); k.ball('gilt', .3, 0, 0, 51.2, n=k.pick(10, 6, 4))
        if k.lod == 2: k.box('gilt', (-.1, .1), (-1.1, 1.1), (51.2, 53.3), skip='bottom')
        else:      # the grasshopper of the Greshams turns with the wind, here to the west
            k.tube('gilt', [(0, 0, 51.4), (0, 0, 52.6)], .05, n=4); k.tube('gilt', [(0, -1.2, 52.9), (0, -.7, 52.95), (0, .3, 52.8), (0, 1.1, 52.75)], [.1, .26, .22, .05], n=6)
            for s in (-1, 1): k.tube('gilt', [(s * .15, .1, 52.8), (s * .3, .55, 53.6), (s * .3, .95, 52.4)], [.07, .06, .04], n=4)
        for x, y in ((-3.3, -5.2), (3.3, -5.2), (-5.2, 0), (5.2, 0)): k.flood(x, y, 21.0, (x * .3, y * .3, 31), 3000, 3000)
        for a in range(4):
            with k.at(yaw=a * 90): k.flood(0, -3.4, 33.2, (0, -1.5, 39), 2800, 1800)


def forecourt(k):
    """Chantrey's Duke of Wellington without stirrups, the London Troops Memorial with its two soldiers, James Greathead, the flower beds."""
    with k.at(-84, -22.6, site.ground(-84, -22.6), yaw=-78):
        with k.stain('#d3b2a2'):
            for w, d, a, b in ((1.45, 2.5, -1.5, .4), (1.2, 2.2, .4, .95), (1.0, 1.95, .95, 1.25), (1.02, 1.95, 3.85, 4.02), (1.12, 2.05, 4.02, 4.25)): k.box('stone-granite', (-w, w), (-d, d), (a, b), skip='bottom', bevel=.04)
            q = lambda w, d, z: [(-w, -d, z), (w, -d, z), (w, d, z), (-w, d, z)]
            k.loft('stone-granite', [q(.92, 1.86, 1.25), q(.8, 1.74, 3.85)], caps=False)
        with k.tint(BRONZE), k.shade(.9), k.at(0, 0, 4.25):
            sculpt(k, 'iron-painted', 'duke', lambda: lump(moved(horse(lead=0, neck=.5), scale=1.24), limb([(-.38, -.1, 2.1), (-.56, -.42, 1.6), (-.56, -.28, 1.0)], (.19, .14, .1)), limb([(.38, -.1, 2.1), (.56, -.42, 1.6), (.56, -.28, 1.0)], (.19, .14, .1)), lob((0, .05, 2.45), (.28, .23, .28)), lob((0, .1, 2.88), (.31, .25, .4)), lob((0, .28, 2.5), (.36, .2, .6)), lob((0, 0, 3.42), (.14, .17, .19)), limb([(-.32, .05, 3.05), (-.46, -.1, 2.68), (-.18, -.45, 2.5)], (.11, .09, .07)), limb([(.32, .05, 3.05), (.46, -.1, 2.68), (.18, -.45, 2.5)], (.11, .09, .07))), fine=.045, tris=(6000, 1000, 160))
            k.box('iron-painted', (-.8, .8), (-1.6, 1.6), (-.02, .1), skip='bottom')
    with k.at(-59.9, -16.0, site.ground(-59.9, -16), yaw=-78):
        k.prism('stone-granite', [(-2.5, -.5), (-1.9, -1.1), (1.9, -1.1), (2.5, -.5), (2.5, .5), (1.9, 1.1), (-1.9, 1.1), (-2.5, .5)], (-1.5, 1.25)); k.box(S, (-2.3, 2.3), (-.8, .8), (1.25, 2.1), skip='bottom'); k.box(S, (-.92, .92), (-.95, .95), (1.25, 5.9), skip='bottom'); k.box(S, (-1.1, 1.1), (-1.1, 1.1), (5.6, 6.05)); k.box(S, (-.8, .8), (-.8, .8), (6.05, 6.4), skip='bottom')
        if not k.lod:
            with k.shade(.62):
                for i in range(9): k.plate(S, rect(1.1 - .1 * (i % 2), .07, 0, 2.6 + .19 * i), y=-.95 - k.air)
            k.extrude(S, circle(.42, 10, 0, 5.0), (-1.05, -.95), skip='back')
        sculpt(k, S, 'lion', lambda: moved(lump(lob((0, .1, 6.95), (.36, .5, .62), (-20, 0, 0)), lob((0, -.18, 7.45), (.36, .36, .42)), lob((0, -.42, 7.55), (.2, .26, .22)), *(limb([(s * .2, -.2, 6.95), (s * .2, -.42, 6.45)], (.14, .12)) for s in (-1, 1)), *(lob((s * .3, .2, 6.6), (.2, .42, .26)) for s in (-1, 1)), lob((0, -.52, 6.8), (.3, .07, .38)))), fine=.05, tris=(1500, 240, 40))
        with k.tint(BRONZE), k.shade(.9):
            for s in (-1, 1):
                with k.at(s * 1.55, 0, 2.1, yaw=s * 12): sculpt(k, 'iron-painted', 'tommy', lambda: person(2.3, robe=False, helmet=True, arms=((-.14, -.28, .95), (.16, -.26, 1.05))) + limb([(-.02, -.34, 0), (0, -.32, 1.5)], .045, n=6) + [lob((0, .02, 1.15), (.3, .22, .5))], fine=.035, tris=(1800, 300, 40))
    with k.at(-52, -35.7, site.ground(-52, -35.7), yaw=3):
        k.prism('stone-granite', [(2.0 * cos(a), .75 * sin(a)) for a in np.linspace(0, 2 * pi, k.pick(20, 10, 6), endpoint=False)], (-1.5, 3.1)); k.box(S, (-.6, .6), (-.6, .6), (3.0, 3.5), skip='bottom')
        with k.tint(BRONZE), k.shade(.9), k.at(0, 0, 3.5): sculpt(k, 'iron-painted', 'greathead', lambda: person(2.3, robe=False, arms=((-.2, -.35, 1.15), (.2, -.35, 1.1))) + [lob((0, .02, 1.2), (.3, .22, .55)), lob((0, 0, 2.28), (.2, .24, .05)), lob((0, .02, 2.36), (.12, .14, .12))], fine=.035, tris=(1800, 300, 40))
    dice = random.Random(5)
    for q in BEDS:
        q = ccw([(x - 56, y - 9) for x, y in q]); z = min(site.ground(*p) for p in q); k.prism('stone-granite', q, (z - 1.5, z + .75), skip='bottom'); r = offset(q, -.3)
        with k.stain('#6f7d55'): k.floor('grass', r, z=z + .75 + k.air)
        if k.lod < 2:      # box and small shrubs
            x0, y0, x1, y1 = r[:, 0].min(), r[:, 1].min(), r[:, 0].max(), r[:, 1].max(); n = 0
            while n < k.pick(26, 12, 0):
                x, y = dice.uniform(x0, x1), dice.uniform(y0, y1); hit = False
                for (a, b), (c, d) in zip(offset(q, -.6).tolist(), np.roll(offset(q, -.6), -1, 0).tolist()): hit ^= (b > y) != (d > y) and x < (c - a) * (y - b) / (d - b) + a
                if hit:
                    n += 1
                    with k.stain(dice.choice(['#4f6b3a', '#5b7440', '#41592f'])): k.ball('grass', dice.uniform(.35, .6), x, y, z + .95, n=k.pick(7, 5, 4), squash=dice.uniform(.8, 1.2))


def build(k):
    level(k)
    with k.label('forecourt'): forecourt(k)
    with k.label('sides'): side(k, SW, SE, 3.3, 13, 5.385); side(k, NE, NW, 2.4, 13, 5.385)
    with k.label('corners'): corner(k, SE, E0, 5.6); corner(k, E1, NE, 102.2)
    with k.label('east'): east(k)
    with k.label('west'): west(k)
    with k.label('attic'): attic(k)
    with k.label('tower'): tower(k)


export(site, build, 'With the statues and flower beds before it, 2026. The courtyard is glazed over and seen by nobody from a road. [exempt normals: the bronzes are melted skins]')
