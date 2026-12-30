"""The old London College of Communication at the Elephant (1962, tower of 16 floors): grey glass with panels in the colours of the rainbow.

Heights by the laser survey: tower 54.0 m above the sea (50.4 over the pavement), workshop block 18.2, hall 14, podium 11 and 13 m. Outlines by the
map (736572378 to 736572384 and 10174369). Faces from panoramas of 29 April 2025 (1052084896833053, 1232794758290700, 1345904646493881) and
Commons "LCC2025"."""
from elephant import *

X0, Z0 = 1884., 990.
site = Site('lcc-elephant', 'London College of Communication, the old buildings', **spot(X0, Z0), y=3.4, radius=60, replaces=['w736572378', 'w736572384', 'w736572383', 'w736572382', 'w736572379', 'r10174369', 'w736572380', 'w736572394', 'w736572385'])
at = At(X0 + 1.3, Z0 + 1.3)    # the laser has the whole college that much further west and north than the map
CON, PALE, GREY, FRAME, DARK = '#969288', '#bdb9ad', '#8a9290', '#c6c6c0', '#25282a'
BASE = -4.0
HUES = ['#3f9e4c', '#7fc13c', '#b9cf34', '#e8c534', '#e89a34', '#e2683f', '#d94a55', '#d2559a', '#3f7fd0', '#3a93d8', '#4d62bd']
RAINBOW = ['#8b5fb4', '#4a6fc4', '#3f8fd4', '#4f86c8', '#4aa857', '#8fc63f', '#d9cf38', '#ecb233', '#e88b38', '#df5b44', '#cf4f8e', '#8b5fb4']


def curtain_face(k, A, B, z0, n, h, cols, seed, colour, spandrel=1.15, piers=0, grey=GREY, group=2, deep=.12):
    """Glass over a band at every floor; colour(u, row) gives a panel its colour, u from 0 to 1 along the wall, row counted from the top."""
    a, b = at(A, B); w = math.dist(a, b); m = w / cols; g = Glass(k, seed, home=False); o = -k.air * 1.08 if k.lod else -.015
    with k.on(a, b):
        for i in range(n):
            z = z0 + i * h; row = n - 1 - i
            runs(g, 0, w, z + spandrel, z + h, 0, max(1, round(w / 4.5)))
            with k.tint(grey): k.plate('paint', [(0, z), (w, z), (w, z + spandrel), (0, z + spandrel)])
            T = {}
            for c in range(0, cols, group): T.setdefault(colour((c + group / 2) / cols, row), []).append((c * m, min(w, (c + group) * m)))
            for t, q in T.items():
                if t:
                    with k.tint(t): k._quads('paint', [[(u, o, z + .06), (v, o, z + .06), (v, o, z + spandrel - .06), (u, o, z + spandrel - .06)] for u, v in q])
            if k.lod == 0:
                with k.tint(FRAME):
                    for q in (.0, spandrel - .04, spandrel + (h - spandrel) * .68): k.box('paint', (0, w), (-.06, 0), (z + q, z + q + .07), skip='back left right')
        if k.lod < 2:
            with k.tint(FRAME):
                s = 1 if k.lod == 0 else 2
                for c in range(0, cols + 1, s): x = min(max(c * m, .05), w - .05); k.box('paint', (x - .04 * s ** .5, x + .04 * s ** .5), (-deep, 0), (z0, z0 + n * h), skip='back top bottom') if k.lod == 0 else k.plate('paint', [(x - .06, z0), (x + .06, z0), (x + .06, z0 + n * h), (x - .06, z0 + n * h)], y=-.1)
        if piers:
            with k.tint(PALE):
                for x in np.linspace(.3, w - .3, piers + 1): k.box('paint', (x - .3, x + .3), (-max(.22, k.air * 2.2), 0), (BASE, z0 + n * h), skip='back bottom top' if k.lod == 2 else 'back bottom')
        g.draw()


def tower(k):
    SW, SE, NE, NW = (1855.4, 975.2), (1880.6, 972.9), (1878.7, 952.8), (1853.5, 955.1); z0 = 7.5; n = 14; h = 2.99
    rng = np.random.default_rng(5)
    def swath(first, last, lean):
        def f(u, row):
            c = 2.2 + lean * u; v = rng.random()
            if abs(row - c) > 3.6 or v < .3: return None
            return HUES[int(np.clip(round(first + (last - first) * u + rng.normal(0, .55)), 0, len(HUES) - 1))]
        return f
    with k.label('tower'):
        curtain_face(k, SE, NE, z0, n, h, 16, 11, swath(0, 9, 5.)); curtain_face(k, NE, NW, z0, n, h, 20, 12, swath(9, 10, 3.))
        curtain_face(k, NW, SW, z0, n, h, 16, 13, swath(9, 1, 4.)); curtain_face(k, SW, SE, z0, n, h, 20, 14, swath(1, 9, 5.))
        ring = ccw(at(SW, SE, NE, NW)); top = z0 + n * h
        with k.tint(GREY): k.prism('paint', offset(ring, .04), (top, 50.4), skip='bottom top'); k.floor('lead', ring, z=50.35)
        with k.tint(CON): k.prism('paint', ring, (BASE, z0), skip='bottom top')
        slab_box(k, *(sorted(v) for v in zip(*at((1862.8, 954.4), (1870.2, 948.2)))), (BASE, 50.0), CON)
        slab_box(k, *(sorted(v) for v in zip(*at((1851.7, 954.5), (1855.3, 958.9)))), (BASE, 47.6), CON)
        with k.tint('#7d8485'): k.prism('paint', ccw(at((1859, 968.5), (1874, 967.2), (1873.4, 960), (1858.4, 961.3))), (50.35, 52.2), skip='bottom')
        if True:
            with k.tint('#c9cbc9'):
                for x, z, t in ((1856.5, 957.2, 3.2), (1862, 973, 2.6), (1877.2, 955.2, 3.4), (1879, 971.2, 2.8), (1868, 954.6, 4.4)): c = at((x, z))[0]; k.tube('paint', [(*c, 50.3), (*c, 50.4 + t)], .06, n=k.pick(6, 3, 3)); k.box('paint', (c[0] - .17, c[0] + .17), (c[1] - .12, c[1] + .12), (50.4 + t - 1.9, 50.4 + t - .1), skip='bottom')


def bands(k, A, B, z0, zs, seed, pattern, h=2.0, board=None):
    """Concrete with long windows: `pattern` is [(width, coloured?)] along the wall, one row of windows at each z in `zs`."""
    a, b = at(A, B); w = math.dist(a, b); f = w / sum(p[0] for p in pattern); g = Glass(k, seed, home=False); top = zs[-1] + h + 1.0; rng = np.random.default_rng(seed)
    with k.on(a, b):
        H = []; x = 0
        for p, c in pattern: H.append((x + .28, x + p * f - .28, c)); x += p * f
        edges = [BASE] + [v for z in zs for v in (z, z + h)] + [top]
        for j, z in enumerate(zs):
            openings(k, g, w, (BASE if j == 0 else zs[j - 1] + h + .5), (top if j == len(zs) - 1 else z + h + .5), [(u, v, z, z + h) for u, v, _ in H], CON, .3, soffit='#7f7d76')
            for u, v, c in H:
                if c:    # a pink or violet panel under a narrow window
                    with k.tint(['#a8487a', '#8a58a0', '#b85a72', '#9a4a88'][rng.integers(4)]): k.box('paint', (u, v), (-max(.03, k.air * 1.1), 0), (z - .75, z), skip='back' if k.lod == 0 else 'back left right top bottom')
                elif k.lod == 0:
                    n = max(2, round((v - u) / 1.25))
                    with k.tint('#8d9294'):
                        for i in range(1, n): q = u + (v - u) * i / n; k.box('paint', (q - .035, q + .035), (.2, .3), (z, z + h), skip='back top bottom')
                        k.box('paint', (u, v), (.2, .3), (z + h * .66, z + h * .66 + .06), skip='back left right')
        if board:
            u, v, z = board; x0, x1 = u * f, v * f
            with k.tint('#17181a'): k.box('paint', (x0, x1), (-.14, 0), (z, z + 1.7), skip='back')
            if k.lod == 0:
                with k.tint('#f4f4f2'): k.text('paint', 'ual:', x0 + 1.9, z + .5, 1.15, proud=.02, y=-.14); k.text('paint', 'london college', x0 + 6.2, z + .98, .5, proud=.02, y=-.14); k.text('paint', 'of communication', x0 + 6.2, z + .36, .5, proud=.02, y=-.14)
        g.draw()


def workshop(k):
    NE, SE, S2, S1, SW, W1, NW = (1924.6, 990.1), (1927.2, 1032.2), (1921.6, 1032.6), (1921.4, 1028.8), (1866.8, 1031.9), (1865.2, 1008.6), (1863.7, 994.5)
    zs = (.9, 4.5, 8.1, 11.7)
    def rainbow(u, row):
        i = int(u * 24); gap = (i * 7 + row * 5) % 9 in (3, 7) or (row == 2 and .25 < u < .4)
        return None if gap or row == 3 else RAINBOW[min(11, int(u * 12))]
    with k.label('workshop'):
        curtain_face(k, NE, NW, 0., 4, 3.65, 48, 21, rainbow, spandrel=1.05, piers=8, grey='#b5b6b0')
        a, b = at(NE, NW)
        with k.on(a, b), k.tint(PALE): k.box('paint', (0, math.dist(a, b)), (-max(.22, k.air * 2.2), 0), (14.5, 15.3), skip='bottom'); k.plate('paint', [(0, BASE), (math.dist(a, b), BASE), (math.dist(a, b), 0), (0, 0)])
        ribbon = [(1.6, 0), (9.6, 0), (3., 1), (9.6, 0), (3., 1), (9.6, 0), (3., 1), (2.8, 0)]
        bands(k, SE, NE, 0., zs, 22, ribbon[:1] + ribbon[1:7][::-1] + ribbon[7:], board=(31.6, 41.2, 6.6)); bands(k, SW, S1, 0., zs, 23, [(9., 0)] * 6); bands(k, NW, W1, 0., zs, 24, [(6., 0), (6, 0)]); bands(k, W1, SW, 0., zs, 25, [(9., 0)] * 2 + [(6, 0)])
        with k.tint(CON):
            for p, q in ((S2, SE), (S1, S2)):
                with k.on(*at(p, q)): k.plate('paint', [(0, BASE), (math.dist(p, q), BASE), (math.dist(p, q), 14.7), (0, 14.7)])
        k.floor('lead', ccw(at(NE, SE, S2, S1, SW, W1, NW)), z=14.62)
        for ring, z in (((1889.4, 1004.8), (1890.4, 1020.9), (1914.8, 1019.5), (1913.9, 1003.3)), 18.8), (((1870.8, 1005.8), (1871.6, 1021.7), (1878.3, 1021.4), (1877.5, 1005.5)), 18.8), (((1877.6, 1006), (1878.2, 1020.6), (1890, 1020), (1889.4, 1005.4)), 16.6):
            r = ccw(at(*ring)); g = Glass(k, 30, home=False)
            with k.tint(CON): k.prism('paint', r, (14.6, z), skip='bottom top')
            k.floor('lead', r, z=z - .02)
            for i, w in k.edges(r):
                if w > 12 and z > 18: g.pane(.8, w - .8, 16.0, 17.7, -k.air * 1.08); g.draw(); g.P, g.U = [], []
        r = ccw(at((1873., 1036.2), (1921.6, 1032.6), (1921.4, 1028.8), (1872.7, 1031.6)))
        with k.tint(CON): k.prism('paint', r, (BASE, 4.4), skip='bottom')


def podium(k):
    """Two floors round the tower: glass and coloured panels upstairs, a dark recess below."""
    def patches(u, row): return {1: '#4a7fd0', 2: '#d9566a', 4: '#e08a3a', 7: '#4a7fd0', 8: '#d9566a', 13: '#cf4f4a', 19: '#4a7fd0'}.get(int(u * 21))
    def side(A, B, top, seed, cols):
        a, b = at(A, B); w = math.dist(a, b)
        curtain_face(k, A, B, 3.3, 1, top - 3.3 - .9, cols, seed, patches, spandrel=1.3, grey='#a9aca6')
        with k.on(a, b):
            with k.tint(PALE): k.box('paint', (0, w), (-max(.15, k.air * 2), 0), (top - .9, top + .1), skip='back' if k.lod < 2 else 'back left right bottom')
            slab_box(k, (0, w), (0, 1.6), (2.95, 3.3), CON, skip='back top')
            with k.tint(DARK): k.plate('paint', [(1.6, BASE), (w - 1.6, BASE), (w - 1.6, 3.), (1.6, 3.)], y=1.6)
            k.plate('glass-shop', [(1.7, .3), (w - 1.7, .3), (w - 1.7, 2.8), (1.7, 2.8)], y=1.6 - max(.05, k.air))
            with k.tint(CON): [k.box('paint', e, (0, 1.6), (BASE, 3.), skip='back bottom top') for e in ((0, .3), (w - .3, w))]
            with k.tint(CON): [k.box('paint', (x - .2, x + .2), (.1, .6), (BASE, 3.), skip='bottom top' if k.lod < 2 else 'bottom top back') for x in np.linspace(.4, w - .4, max(2, round(w / 7.)))]
    P = dict(a=(1826.2, 950.8), b=(1829.6, 990.8), c=(1882.8, 987.3), d=(1878.9, 946.6), e=(1852., 948.7), f=(1855., 989.1))
    with k.label('podium'):
        side(P['e'], P['a'], 9.6, 41, 20); side(P['a'], P['b'], 9.6, 42, 32); side(P['c'], (1880.6, 972.9), 7.4, 43, 12); side((1878.7, 952.8), P['d'], 7.4, 44, 5); side(P['d'], P['e'], 7.4, 45, 22)
        k.floor('lead', ccw(at(P['a'], P['b'], P['f'], P['e'])), z=9.55); k.floor('lead', ccw(at(P['e'], P['f'], P['c'], P['d'])), z=7.35)
        with k.tint(CON):
            with k.on(*at(P['f'], P['e'])): k.plate('paint', [(0, 7.3), (40.5, 7.3), (40.5, 9.7), (0, 9.7)])
    with k.label('hall'):    # the long hall between tower and workshops, with the black porch at its end
        r = ccw(at((1829.6, 990.8), (1829.8, 996.4), (1863.7, 994.5), (1900., 991.9), (1899.6, 986.1))); g = Glass(k, 50, home=False)
        with k.stain('#c08a78'): k.prism('brick-red', r, (BASE, 10.9), skip='bottom top')
        k.floor('lead', r, z=10.9)
        with k.on(*at((1899.6, 986.1), (1829.6, 990.8))):
            for x in np.arange(2, 66, 5.5): g.pane(x, x + 3.6, 1., 3.4, -k.air * 1.08); g.pane(x, x + 3.6, 8.4, 9.9, -k.air * 1.08)
            g.draw()
        with k.on(*at((1910.6, 985.4), (1901., 986.0))):
            with k.tint('#1d1f21'):
                k.box('paint', (0, 9.6), (-1.2, 4.6), (8.6, 9.6), skip='bottom' if k.lod == 2 else ''); k.box('paint', (0, .7), (-1.2, 4.6), (BASE, 8.6), skip='bottom top'); k.box('paint', (8.9, 9.6), (-1.2, 4.6), (BASE, 8.6), skip='bottom top')
            k.plate('glass-curtain', [(.7, .1), (8.9, .1), (8.9, 8.6), (.7, 8.6)], y=2.4)
            if k.lod == 0:
                with k.tint('#1d1f21'): [k.box('paint', (x - .05, x + .05), (2.25, 2.4), (0, 8.6), skip='back top bottom') for x in (2.4, 4.0, 5.6, 7.2)]; [k.box('paint', (.7, 8.9), (2.25, 2.4), (z, z + .1), skip='back left right') for z in (2.7, 5.6)]


def build(k): tower(k); workshop(k); podium(k)


export(site, build, note='The coloured panels follow the photographs in hue and slant, not panel by panel. South and west sides are drawn from the pattern of the others. [exempt laser: the tower is a tenth of the plan, so the mark at 90 percent falls on its edge; roof heights agree]')
