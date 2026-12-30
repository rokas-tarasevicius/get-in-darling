"""Elephant & Castle Underground station, the Northern line's entrance of 2003 with its teal glass over a wide canopy, and the dark box of the new
ticket hall beside it.

Laid flat from a panorama of 29 April 2025 whose camera was put right by known corners (1052084896833053): canopy from 3.6 to 5.0 m, five rows of
glass above it to 11.35 m, panes 3.8 m wide on the west and 2.65 m on the north; the box 23.3 m high, its glazed bay in the north-west in three
storeys of 4.3 m from 8.5 m up, on columns. Outline of the canopy by the map (w80631765)."""
from elephant import *

X0, Z0 = 1975., 995.
site = Site('elephant-northern-line', 'Elephant & Castle Underground station, Northern line', **spot(X0, Z0), y=3.4, radius=34, replaces=['w80631765'])
at = At(X0, Z0)
TEAL, TEAL2, DARK, BLACK, SLATE = '#5d807b', '#6b8f89', '#2b2f33', '#17191b', '#3b4349'
RIM = ((1978.7, 979.), (1976.5, 979.2), (1972.9, 980.2), (1971.1, 981.1), (1969.6, 982.2), (1967.6, 984.2), (1966.1, 986.1), (1965.3, 987.6), (1964.7, 989.2), (1964.3, 991.4), (1964.3, 1010.2))
BASE = -4.0


def glass_wall(k, w, z0, z1, cols, rows, lit=0):
    """Smooth coloured glass in level strips with thin dark joints."""
    h = (z1 - z0) / rows
    if k.lod == 2:
        with k.tint(TEAL): k.plate('iron-painted', [(0, z0), (w, z0), (w, z1), (0, z1)])
        return
    for r in range(rows):
        with k.tint(TEAL2 if r % 2 else TEAL): k.plate('iron-painted', [(0, z0 + r * h), (w, z0 + r * h), (w, z0 + (r + 1) * h), (0, z0 + (r + 1) * h)])
    with k.tint(DARK):
        for r in range(rows + 1): z = z0 + r * h; k.box('paint', (0, w), (-.1, 0), (max(z0, z - .04), min(z1, z + .04) + .001), skip='back')
        for i in range(cols + 1): x = min(max(w * i / cols, .05), w - .05); k.box('paint', (x - .03, x + .03), (-.06, 0), (z0, z1), skip='back top bottom')


def station(k):
    W, C, N = (1964.6, 1010.2), (1964.6, 991.5), (1977., 991.5)
    with k.label('glass'):
        with k.on(*at(C, (1964.6, 1006.2))): glass_wall(k, 14.7, 5.0, 11.35, 4, 5)
        with k.on(*at((1964.6, 1006.2), W)): glass_wall(k, 4.0, 5.0, 8.8, 1, 3)
        with k.on(*at(N, C)): glass_wall(k, 12.4, 5.0, 11.35, 5, 5)
        with k.on(*at(W, (1980.2, 1010.2))), k.tint(DARK): k.plate('paint', [(0, BASE), (15.6, BASE), (15.6, 8.8), (0, 8.8)])
        for p, q in (((1964.6, 1006.2), (1981, 1006.2)),):
            with k.on(*at(p, q)), k.tint(SLATE): k.plate('paint', [(0, 8.8), (16.4, 8.8), (16.4, 11.35), (0, 11.35)])
        k.floor('lead', ccw(at(C, N, (1981, 991.5), (1981, 1006.2), (1964.6, 1006.2))), z=11.2); k.floor('lead', ccw(at((1964.6, 1006.2), (1981, 1006.2), (1981, 1010.2), W)), z=8.75)
        with k.tint(DARK): k.sweep('paint', at(N, C, (1964.6, 1006.2)), [(0, 11.2), (.22, 11.2), (.22, 11.5), (0, 11.5)], 0, closed=False) if k.lod < 2 else None
    with k.label('canopy'):
        rim = list(RIM); inner = [(1978.7, 1010.2)]
        ring = ccw(at(*rim, *inner)); k.floor('lead', ring, z=k.pick(4.98, 4.98, 4.8))
        with k.tint('#8f9698'): k.floor('paint', ring, z=3.55, down=True)
        path = at(*rim[::1])
        for (p, q) in zip(rim, rim[1:]):
            with k.on(*at(p, q)):
                w = math.dist(p, q)
                with k.tint(BLACK): k.box('paint', (0, w), (-.03, .3), (3.5, 3.95), skip='back left right')
                with k.tint(TEAL2): k.plate('iron-painted', [(0, 3.95), (w, 3.95), (w, 4.85), (0, 4.85)])
                with k.tint(DARK):
                    k.box('paint', (0, w), (-.06, .2), (4.85, 5.02), skip='back left right')
                    if k.lod == 0:
                        for i in range(1, int(w / 2.1) + 1): x = min(w - .02, 2.1 * i); k.box('paint', (x - .025, x + .025), (-.04, 0), (3.95, 4.85), skip='back top bottom')
        if k.lod == 0:    # the lamps along its edge
            with k.tint('#fff1d6'):
                for (p, q) in zip(rim, rim[1:]):
                    with k.on(*at(p, q)): w = math.dist(p, q); [k.box('screen', (x - .22, x + .22), (.05, .16), (3.47, 3.5), skip='back top') for x in np.arange(.8, w, 1.6)]
    with k.label('hall'):
        with k.on(*at(N, C)):    # the ticket hall lies open to the square
            with k.tint(BLACK):
                k.plate('paint', [(0, BASE), (12.4, BASE), (12.4, 3.6), (0, 3.6)], y=5.0)
                with k.shade(.7): k.box('paint', (-.2, 0), (0, 5.), (BASE, 3.6), skip='top bottom'); k.box('paint', (12.4, 12.6), (0, 5.), (BASE, 3.6), skip='top bottom')
            k.plate('glass-shop', [(.3, .1), (12.1, .1), (12.1, 3.0), (.3, 3.0)], y=5. - max(.06, k.air * 1.2))
            k.floor('paving', [(0, 0), (12.4, 0), (12.4, 5), (0, 5)], z=.03)
            if k.lod == 0:
                with k.tint('#9aa1a5'):
                    for x in np.arange(1.3, 11.6, .95): k.box('paint', (x, x + .25), (2.6, 4.2), (0, 1.05), skip='bottom')    # the gates
                with k.tint('#c9a227'): [k.box('paint', (x - .35, x + .02), (3.3, 3.36), (.35, 1.0), skip='') for x in np.arange(2.25, 11.6, .95)]
            with k.tint('#9aa1a5'):
                for x in (3.1, 6.2, 9.3): k.box('steel', (x - .12, x + .12), (-1.2, -.96), (BASE, 3.6), skip='top bottom')
        with k.on(*at(C, W)):    # along the road: teal glass, posters, cash machines, the way in to the lifts
            w = 18.7
            with k.tint(TEAL): k.plate('iron-painted', [(0, .25), (w, .25), (w, 3.6), (0, 3.6)])
            with k.tint(BLACK):
                k.box('paint', (0, w), (-.05, .1), (BASE, .3), skip='back left right')
                for x in np.arange(0, w + .1, 3.74): k.box('paint', (max(0, x - .06), min(w, x + .06)), (-.1, 0), (.3, 3.6), skip='back top bottom')
                if k.lod < 2: [k.box('paint', (a, b), (-.08, 0), (.3, 2.6), skip='back bottom') for a, b in ((7.7, 11.0), (12.0, 14.2))]
            if k.lod == 0:
                for a, t in ((.9, '#e9e7df'), (2.3, '#d9dce0'), (4.6, '#e9e7df')):
                    with k.tint(t): k.box('paint', (a, a + 1.0), (-.07, 0), (.9, 2.4), skip='back')
                for x in (12.5, 13.5):
                    with k.tint('#2f8a4b'): k.box('screen', (x - .3, x + .3), (-.12, -.08), (2.1, 2.35), skip='back')
                    with k.tint('#8d9499'): k.box('paint', (x - .3, x + .3), (-.14, -.08), (.9, 1.9), skip='back')
            k.plate('glass-shop', [(7.9, .1), (10.8, .1), (10.8, 2.5), (7.9, 2.5)], y=-.08 - max(.02, k.air * .4))
    with k.label('signs'):
        with k.on(*at(N, C)): roundel(k, 11.7, 9.6, .62, y=-.12, words='UNDERGROUND')
        with k.on(*at(C, W)): roundel(k, 12.4, 10.3, .62, y=-.12, words='UNDERGROUND')
        if k.lod == 0:
            for (p, q), x in (((RIM[-2], RIM[-1]), 9.),):
                with k.on(*at(p, q)), k.tint('#f3f3f0'): k.text('screen', 'ELEPHANT & CASTLE STATION', x, 3.62, .24, proud=.01, y=-.04)
            with k.on(*at(RIM[2], RIM[5])), k.tint('#f3f3f0'): k.text('screen', 'ELEPHANT & CASTLE STATION', 3.3, 3.62, .22, proud=.01, y=-.5)


def box(k):
    """The box of the new ticket hall: dark ribbed metal, a bay of glass with white fins at its corner."""
    a, b, c, d = (1981., 985.), (1981., 1021.2), (1994.5, 1021.2), (1990.5, 982.5)
    with k.label('box'):
        ring = ccw(at(a, b, c, (1999.5, 990.), d))
        with k.tint(SLATE): k.prism('paint', ring, (8.3, 23.3), skip='bottom top')
        k.floor('lead', ring, z=23.28)
        with k.tint(DARK): k.floor('paint', ring, z=8.32, down=True); k.prism('paint', offset(ring, -1.2), (BASE, 8.4), skip='top bottom')
        with k.on(*at(a, b)):
            with k.tint('#2c3236'):
                if k.lod == 0: [k.box('paint', (x - .05, x + .05), (-.07, 0), (8.3, 23.3), skip='back top bottom') for x in np.arange(.6, 36., .6)]
                for z in (12.2, 16.4, 20.): k.box('paint', (0, 36.2), (-.05, 0), (z, z + .1), skip='back') if k.lod < 2 else None
            with k.tint('#5a4f43'): k.plate('paint', [(13.5, 11.4), (24, 11.4), (24, 22.0), (13.5, 22.0)], y=-max(.09, k.air * 1.1))
        # the bay, facing north-west
        g = Glass(k, 41, home=False); e, f = (1985.6, 977.6), a
        for p, q in ((d, e), (e, f)):
            with k.on(*at(p, q)):
                w = math.dist(p, q)
                for r in range(3):
                    z = 8.5 + 4.3 * r; g2 = Glass(k, 50 + r, home=False); g2.pane(0, w, z + .35, z + 4.1, .0); g2.draw()
                    with k.tint('#3a4247'): k.box('paint', (0, w), (-.08, .3), (z - .2, z + .35), skip='back')
                with k.tint('#3a4247'): k.box('paint', (0, w), (-.08, .3), (21.2, 22.6), skip='back')
                with k.tint('#e4e5e1'):
                    for x in np.linspace(.12, w - .12, max(3, round(w / 1.5) + 1)): k.box('paint', (x - .09, x + .09), (-.55, 0), (8.3, 22.0), skip='back' if k.lod < 2 else 'back top bottom')
        with k.tint(DARK): k.floor('paint', ccw(at(d, e, f)), z=8.3, down=True)
        k.floor('lead', ccw(at(d, e, f)), z=22.58)
        for p in (e, (1983.2, 981.3), (1988., 980.)):
            x, y = at(p)[0]
            with k.tint('#c9ccca'): k.prism('paint', circle(.28, k.pick(12, 8, 4), x, y - .6), (BASE, 8.4), skip='top bottom')


def build(k): station(k); box(k)


export(site, build, note='The box of the new ticket hall is not on the map: it stands where photographs have it. [exempt laser: rebuilt since the survey]')
