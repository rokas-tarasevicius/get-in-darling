"""Metro Central Heights, Newington Causeway: Erno Goldfinger's Alexander Fleming House of 1959 to 1967, homes since 1997, white and blue. And
the white tower Vantage beside it.

Heights from the laser survey, by the metre: roofs 30.0 m (west), 40.1 (south), 58.1 (tower) and 30.8 m (east) above the sea, parapets 1 to 2 m
more, service shafts to 64.2 (tower), 46 (south) and 36.6 m (east). Outlines by the map (451796437 to 451796440, 498555916, 498555917), the shafts
by the laser, which also has all of them 1.5 m further west than the map. Storeys of 3.15 m and bays of 4.6 m, 14 along the west block; the glass boxes sit where geograph 8280803 and Fred Romero's
photographs show them."""
from elephant import *

X0, Z0 = 2044., 862.
site = Site('metro-central-heights', 'Metro Central Heights', **spot(X0, Z0), y=3.0, radius=80, replaces=['w451796437', 'w451796438', 'w451796439', 'w451796440', 'w498555916', 'w498555917'])
at = At(X0, Z0)
WHITE, BLUE, BEIGE, FRAME, SHADE = '#c0baab', '#6b8ea5', '#bba780', '#cfccc3', '#918d83'
BASE = -4.2; REC = .5


class Lit(Glass):
    def run(self, x0, x1, z0, z1, y, cells):
        """One sheet of glass over many rooms of one floor, a room for each of `cells`."""
        c = self.rng.integers(0, 60, 2) * (4.5, 3.6) + (self.shift + .04, .04)
        self.P += [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]; self.U += [c, c + (cells * 4.5 - .08, 0), c + (cells * 4.5 - .08, 2.6), c + (0, 2.6)]


def flats(k, A, B, z0, n, h, bays, seed, boxes=(), rails=(), shop=False, foot=True):
    """A concrete frame with glass set back in it: `n` storeys of h from z0. boxes: (row from the top, first bay, last bay), counted from 1, bays
    from A; rails: (row, first, last) of open balconies."""
    a, b = at(A, B); w = math.dist(a, b); m = w / bays; g = Lit(k, seed); top = z0 + n * h
    with k.on(a, b):
        r = 0. if k.lod == 2 else REC
        for i in range(n):
            z = z0 + i * h; row = n - i
            if k.lod == 2:
                with k.tint(WHITE): k.plate('paint', [(0, z), (w, z), (w, z + h), (0, z + h)])
                g.run(.3, w - .3, z + 1.25, z + h - .25, -k.air * 1.08, bays)
                with k.tint(BLUE): k.plate('paint', [(.3, z + .5), (w - .3, z + .5), (w - .3, z + 1.25), (.3, z + 1.25)], y=-k.air * 1.08)
                continue
            if k.lod == 1: g.run(0, w, z + 1.15, z + h, r, bays)
            else: [g.pane(j * m + .1, (j + 1) * m - .1, z + 1.15, z + h, r) for j in range(bays)]
            with k.tint(BLUE): k.plate('paint', [(0, z + .42), (w, z + .42), (w, z + 1.15), (0, z + 1.15)], y=r - max(.03, k.air))
            with k.tint(WHITE): k.box('paint', (0, w), (0, r + .05), (z - .06, z + .42), skip='back left right')
            if k.lod == 0:
                with k.tint(FRAME):
                    for u, v, d in ((1.13, 1.22, .1), (2.18, 2.25, .07), (h - .1, h - .06, .07)): k.box('paint', (0, w), (r - d, r), (z + u, z + v), skip='back left right')
        with k.tint(WHITE):
            ps = range(bays + 1) if k.lod < 2 else range(0, bays + 1)
            for j in ps:
                x = min(max(j * m, .24), w - .24)
                if k.lod == 2: k.plate('paint', [(x - .3, z0), (x + .3, z0), (x + .3, top), (x - .3, top)], y=-k.air * 2.2) if bays < 6 or j % 2 == 0 else None
                else: k.box('paint', (x - .24, x + .24), (-.1, r + .05), (z0, top), skip='back bottom top')
            k.box('paint', (0, w), (-.1 if k.lod < 2 else -k.air * 2.2, r + .3), (top - .06, top + .42), skip='back')
        if k.lod < 2:
            with k.tint(FRAME):
                for j in range(bays):
                    for f in (.25, .5, .75) if k.lod == 0 else (.5,):
                        x = (j + f) * m; t = .035 if k.lod == 0 else .06
                        k.box('paint', (x - t, x + t), (r - .07, r), (z0 + .42, top), skip='back top bottom') if k.lod == 0 else k.plate('paint', [(x - t, z0), (x + t, z0), (x + t, top), (x - t, top)], y=r - .07)
        for row, p, q in boxes:
            if k.lod == 2 and p == q: continue
            z = top - row * h; u, v = (p - 1) * m + .12, q * m - .12; o = 1.25; lo, hi = z + .1, z + h + .12
            with k.tint(FRAME):
                if k.lod == 2: k.box('paint', (u, v), (-o, 0), (lo, hi), skip='back bottom'); g.run(u + .2, v - .2, lo + .9, hi - .3, -o - k.air * 1.08, q - p + 1); continue
                k.box('paint', (u, v), (-o, r), (lo, lo + .28), skip='back'); k.box('paint', (u, v), (-o, r), (hi - .22, hi), skip='back')
                for x in np.linspace(u, v - .12, 4 * (q - p + 1) + 1 if k.lod == 0 else (q - p + 1) + 1): k.box('paint', (x, x + .12), (-o, -o + .12), (lo + .28, hi - .22), skip='back top bottom')
                if k.lod == 0: k.box('paint', (u, v), (-o + .01, -o + .08), (lo + 1.05, lo + 1.13), skip='back left right'); k.box('paint', (u, v), (-o + .01, -o + .08), (hi - .95, hi - .88), skip='back left right')
            for j in range(p, q + 1): g.pane((j - 1) * m + .2, j * m - .2, lo + .28, hi - .22, -o + .1)
            for x, s in ((u + .03, 1), (v - .03, -1)): k.quad('glass-curtain', *[(x, y_, z_) for y_, z_ in (((r, lo + .28), (-o + .1, lo + .28), (-o + .1, hi - .22), (r, hi - .22)) if s > 0 else ((-o + .1, lo + .28), (r, lo + .28), (r, hi - .22), (-o + .1, hi - .22)))])
        if k.lod == 0:
            with k.tint('#565c60'):
                for row, p, q in rails:
                    z = top - row * h; u, v = (p - 1) * m + .25, q * m - .25
                    k.box('paint', (u, v), (-.06, -.01), (z + 1.42, z + 1.48), skip=''); k.box('paint', (u, v), (-.05, -.02), (z + .5, z + .54), skip='')
                    for x in np.arange(u, v, .16): k.box('paint', (x - .011, x + .011), (-.045, -.02), (z + .54, z + 1.42), skip='back top bottom')
        g.draw()
        if shop:    # a tall ground floor behind pillars, with a ledge on top
            with k.tint(SHADE): k.box('paint', (0, w), (0, 1.8), (z0 - .55, z0 - .06), skip='back')
            with k.tint('#24282b'): k.plate('paint', [(0, BASE), (w, BASE), (w, z0 - .5), (0, z0 - .5)], y=1.8)
            for j in range(bays): k.plate('glass-shop', [(j * m + .5, .2), ((j + 1) * m - .5, .2), ((j + 1) * m - .5, 3.2), (j * m + .5, 3.2)], y=1.8 - max(.05, k.air))
            with k.tint(WHITE):
                for j in range(bays + 1): x = min(max(j * m, .3), w - .3); k.box('paint', (x - .3, x + .3), (0, .7), (BASE, z0 - .5), skip='back bottom top' if k.lod == 2 else 'bottom top')
        elif foot:
            with k.tint(WHITE): k.plate('paint', [(0, BASE), (w, BASE), (w, z0), (0, z0)])


def blank_bay(k, A, B, z0, n, h, seed):
    """The strip between a shaft and the corner: beige panels above a low window, floor by floor."""
    a, b = at(A, B); w = math.dist(a, b); g = Lit(k, seed); top = z0 + n * h
    with k.on(a, b):
        with k.tint(WHITE): k.plate('paint', [(0, BASE), (w, BASE), (w, top + .42), (0, top + .42)])
        for i in range(n):
            z = z0 + i * h
            if (n - i) % 3 == 0: g.pane(.5, w - .5, z + 1., z + h - .3, -k.air * 1.08); continue
            with k.tint(BEIGE): k.box('paint', (.5, w - .5), (-max(.05, k.air * 1.08), 0), (z + .25, z + h - .25 + (.5 if (n - i) % 3 == 2 else 0)), skip='back' if k.lod == 0 else 'back left right top bottom')
        g.draw()


def shaft(k, x, z, top, seed, slots=None, n=0, h=3.15, z0=0., mast=False):
    """A plain white service tower over a plan box in game metres; `slots` is the side with the ladder of narrow windows."""
    ring = ccw(at((x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])))
    with k.tint(WHITE): k.prism('paint', ring, (BASE, top))
    if slots:
        A, B = dict(w=((x[0], z[0]), (x[0], z[1])), e=((x[1], z[1]), (x[1], z[0])))[slots]; a, b = at(A, B); w = math.dist(a, b); g = Lit(k, seed, home=False)
        with k.on(a, b):
            u, v = .45, w * .56; o = -max(.02, k.air * 1.08)
            if k.lod == 2: g.pane(u, v, z0, z0 + n * h, o)
            else:
                for i in range(n): g.pane(u, v, z0 + i * h + .35, z0 + (i + 1) * h - .35, o)
                with k.tint(WHITE):
                    for q in np.linspace(u, v, 6): k.box('paint', (q - .07, q + .07), (o - .12, 0), (z0, z0 + n * h), skip='back top bottom') if k.lod == 0 else k.plate('paint', [(q - .08, z0), (q + .08, z0), (q + .08, z0 + n * h), (q - .08, z0 + n * h)], y=o - .05)
                    if k.lod == 0: [k.box('paint', (u, v), (o - .05, 0), (z0 + i * h + q, z0 + i * h + q + .05), skip='back left right') for i in range(n) for q in (1.1, 2.0)]
            g.draw()
    if k.lod == 0:    # faint lines of the boards the concrete was cast in
        with k.shade(.8), k.tint(WHITE):
            for (p, q) in zip(ring, np.roll(ring, -1, 0)):
                with k.on(tuple(p), tuple(q)): [k.box('paint', (0, math.dist(p, q)), (-.012, 0), (t, t + .05), skip='back left right') for t in np.arange(z0 + h, top - 1, h)]
    if mast:
        c = at(((x[0] + 1.2), (z[0] + z[1]) / 2))[0]
        with k.tint('#e8e6e0'): k.tube('paint', [(*c, top), (*c, top + 7.5)], .11, n=k.pick(8, 5, 3))


def lid(k, ring, z, rim, skip=()):
    """Roof with its parapet, set back a little so that a shadow lies under it."""
    r = ccw(at(*ring)); k.floor('lead', r, z=z)
    with k.tint(WHITE):
        for i, w in k.edges(offset(r, -.35)):
            if i in skip: continue
            k.box('paint', (0, w), (0, .3), (z + .45, rim), skip='bottom' if k.lod < 2 else 'bottom left right')
            if k.lod < 2: k.box('paint', (.1, w - .1), (.12, .25), (z - .1, z + .46), skip='bottom top left right')


def hut(k, x, z, lo, hi, glass=None, seed=0):
    ring = ccw(at((x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1])))
    with k.tint(WHITE): k.prism('paint', ring, (lo, hi), skip='bottom')
    if glass:
        g = Lit(k, seed)
        for i, w in k.edges(ring):
            if w > 8 and k.lod < 2: [g.pane(q, q + 3.2, lo + 1., hi - .5, -k.air * 1.08) for q in np.arange(.6, w - 3.4, 4.5)]; g.draw(); g.P, g.U = [], []
    k.floor('lead', offset(ring, -.05), z=hi + .02) if k.lod == 0 else None


def build(k):
    h = 3.15; P = lambda a, b, f: (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
    zat = lambda a, b, z: P(a, b, (z - a[1]) / (b[1] - a[1]))
    with k.label('west'):    # 8 floors: 14 bays along Newington Causeway
        SW, SE, NE, NW = (2012.3, 890.8), (2025.5, 890.3), (2023.6, 825.2), (2009.9, 825.8); z0 = 4.95
        flats(k, NW, SW, z0, 7, h, 14, 11, [(3, 2, 2), (3, 5, 5), (3, 8, 8), (3, 11, 11), (3, 14, 14), (6, 2, 5), (6, 8, 11), (6, 13, 14)], [(3, 3, 4), (3, 6, 7), (3, 9, 10), (3, 12, 13)], shop=True)
        flats(k, SW, SE, z0, 7, h, 3, 12, [(3, 2, 2), (6, 1, 3)], shop=True)
        flats(k, SE, NE, z0, 7, h, 14, 13, [(3, 4, 4), (3, 10, 10), (6, 3, 6), (6, 9, 12)], shop=False); flats(k, NE, NW, z0, 7, h, 3, 14, [(3, 2, 2), (6, 1, 3)], shop=True)
        lid(k, (SW, SE, NE, NW), 27.0, 28.3); hut(k, (2014.6, 2022.6), (870, 881.4), 27, 30.9); hut(k, (2014.6, 2022.8), (829, 836.4), 27, 29.9)
    with k.label('tower'):    # 18 floors
        SW, SE, NE, NW = (2035.1, 840.3), (2050.1, 839.8), (2048.9, 793.4), (2033.9, 793.8); z0 = 4.95; n = 16; hh = 50.1 / 16
        a, b = zat(NW, SW, 829.8), zat(NW, SW, 835.4); c, d = zat(SE, NE, 836.), zat(SE, NE, 826.2)
        flats(k, NW, a, z0, n, hh, 8, 21, [(5, 2, 5), (10, 2, 2), (10, 5, 5), (10, 8, 8), (13, 2, 5), (13, 7, 8)], [(10, 3, 4), (10, 6, 7)]); blank_bay(k, b, SW, z0, n, hh, 22)
        flats(k, SW, SE, z0, n, hh, 3, 23, [(3, 2, 3), (6, 1, 1), (7, 1, 1), (9, 1, 3), (12, 2, 2), (14, 1, 3)])
        blank_bay(k, SE, c, z0, n, hh, 24); flats(k, d, NE, z0, n, hh, 7, 25, [(5, 3, 6), (10, 2, 2), (10, 5, 5), (13, 3, 6)]); flats(k, NE, NW, z0, n, hh, 3, 26, [(3, 1, 2), (9, 1, 3), (14, 1, 3)])
        shaft(k, (2033.0, 2042.4), (829.8, 835.4), 61.2, 27, 'w', 17, hh, z0, mast=True); shaft(k, (2042.2, 2053.2), (826.2, 836.), 61.2, 28, 'e', 17, hh, z0)
        lid(k, (SW, SE, NE, NW), 55.1, 57.2); hut(k, (2039.4, 2049.), (799.4, 808.), 55.1, 58.3)
    with k.label('south'):    # 12 floors: the block at the junction
        SW, SE, NE, NW = (2038.2, 921.7), (2052.4, 921.1), (2051.0, 874.8), (2036.6, 875.3); z0 = 4.95; n = 10; hh = 3.2
        a, b = zat(NW, SW, 880.2), zat(NW, SW, 885.6); c, d = zat(SE, NE, 919.6), zat(SE, NE, 905.4)
        blank_bay(k, NW, a, z0, n, hh, 31); flats(k, b, SW, z0, n, hh, 8, 32, [(3, 2, 2), (3, 5, 5), (3, 8, 8), (6, 2, 5), (9, 2, 2), (9, 5, 7)], [(3, 3, 4), (3, 6, 7)], shop=True)
        flats(k, SW, SE, z0, n, hh, 3, 33, [(3, 2, 2), (6, 1, 3), (9, 2, 3)], shop=True); flats(k, d, NE, z0, n, hh, 7, 34, [(3, 2, 2), (3, 5, 5), (6, 3, 6)]); flats(k, NE, NW, z0, n, hh, 3, 35, [(3, 2, 2), (6, 1, 3)])
        shaft(k, (2036.0, 2046.2), (880.2, 885.6), 43.0, 36, 'w', 11, hh, z0); shaft(k, (2041.0, 2053.8), (905.4, 916.), 43.0, 37, 'e', 11, hh, z0)
        with k.tint(WHITE):
            with k.on(*at(SE, d)): k.plate('paint', [(0, BASE), (16, BASE), (16, 37.4), (0, 37.4)], y=.02)
        lid(k, (SW, SE, NE, NW), 37.0, 38.3); hut(k, (2041.2, 2046.2), (886, 905.6), 37, 42.7, True, 38); hut(k, (2046.1, 2048.6), (887, 905.6), 37, 40.)
    with k.label('east'):    # 8 floors beside the railway, its foot a metre lower
        SW, SE, NE, NW = (2061.8, 875.2), (2075.2, 874.7), (2074.0, 823.9), (2060.2, 824.3); z0 = 2.6
        c, d = zat(SE, NE, 869.8), zat(SE, NE, 864.)
        flats(k, NW, SW, z0, 8, h, 11, 41, [(3, 2, 2), (3, 5, 5), (3, 8, 8), (6, 2, 5), (6, 8, 10)]); flats(k, SW, SE, z0, 8, h, 3, 42, [(3, 2, 2), (6, 1, 3)])
        blank_bay(k, SE, c, z0, 8, h, 43); flats(k, d, NE, z0, 8, h, 9, 44, [(3, 2, 2), (4, 2, 2), (3, 5, 5), (3, 8, 8), (6, 1, 4), (6, 7, 9)]); flats(k, NE, NW, z0, 8, h, 3, 45, [(3, 2, 2), (6, 1, 3)])
        shaft(k, (2067., 2077.), (864., 869.8), 33.5, 46, 'e', 9, h, z0); lid(k, (SW, SE, NE, NW), 27.8, 29.0); hut(k, (2061.4, 2068), (829, 835), 27.8, 30.3)
    with k.label('links'):    # glazed bridges between the blocks
        with k.tint(WHITE): k.box('paint', *(sorted(v) for v in zip(*at((2024.6, 829.9), (2034.6, 832.4)))), (24., 27.2), skip='left right')
        for s in (829.9, 832.4):
            a, b = at((2024.6, s), (2034.6, s)); a, b = (a, b) if s > 831 else (b, a)
            with k.on(a, b): k.plate('glass-curtain', [(.4, 24.9), (9.4, 24.9), (9.4, 26.7), (.4, 26.7)], y=-k.air * 1.08)
    vantage(k)


def vantage(k):
    """13 floors of white flats from 2007: broad piers, and windows from floor to ceiling, three panes wide."""
    SW, SE, NE, NW = (2073.3, 930.8), (2089.6, 930.5), (2089.2, 912.2), (2072.9, 912.5); hh = 3.42; z0 = 3.2; n = 12; W = '#c6c2b6'
    with k.label('vantage'):
        for s, (p, q) in enumerate(((SW, SE), (SE, NE), (NE, NW), (NW, SW))):
            a, b = at(p, q); w = math.dist(a, b); g = Lit(k, 60 + s); f = w / 16.3
            with k.on(a, b):
                H = [(.55, 3.95), (4.6, 7.15), (8., 10.4), (11.7, 15.2)]
                if k.lod == 2:
                    with k.tint(W): k.plate('paint', [(0, BASE), (w, BASE), (w, z0 + n * hh), (0, z0 + n * hh)])
                    for u, v in H: [g.pane(u * f, v * f, z0 + i * hh + .5, z0 + i * hh + 2.9, -k.air * 1.08) for i in range(n)]
                    g.draw(); continue
                for i in range(n):
                    z = z0 + i * hh
                    openings(k, g, w, z, z + hh, [(u * f, v * f, z + .42, z + hh - .5) for u, v in H], W, .32, side='#cfccc3', soffit='#cfccc3')
                    if k.lod == 0:
                        with k.tint('#eeece6'):
                            for u, v in H:
                                for c in ((u + v) / 2,) if v - u < 2.8 else (u + (v - u) * .33, u + (v - u) * .67): k.box('paint', (c * f - .04, c * f + .04), (.24, .32), (z + .42, z + hh - .5), skip='back top bottom')
                                k.box('paint', (u * f, v * f), (.24, .32), (z + 1.15, z + 1.22), skip='back left right')
                with k.tint(W):
                    k.plate('paint', [(0, BASE), (w, BASE), (w, z0), (0, z0)])
                    for c in (4.28, 7.58, 11.05): k.box('paint', (c * f - .28, c * f + .28), (-.22, 0), (BASE, z0 + n * hh), skip='back bottom')
                g.draw()
        r = ccw(at(SW, SE, NE, NW))
        with k.tint(W): k.prism('paint', offset(r, .55), (z0 + n * hh, z0 + n * hh + .5), skip=''); k.prism('paint', offset(r, -2.6), (z0 + n * hh + .5, 46.6), skip='bottom')
    with k.label('vantage'):    # three floors behind it
        r = ccw(at((2072.0, 893.2), (2072.9, 912.4), (2089.2, 912.0), (2088.9, 892.6))); g = Lit(k, 66)
        with k.tint(W): k.prism('paint', r, (BASE, 8.9))
        for i, w in k.edges(r):
            if k.lod == 2 and w < 17: continue
            for z in (.6, 3.4, 6.2): [g.pane(x, x + 2.4, z, z + 1.7, -k.air * 1.08) for x in np.arange(.9, w - 2.4, 3.6)]
            g.draw(); g.P, g.U = [], []


export(site, build, note='Metro Central Heights and Vantage. The east side and the links between the blocks are drawn from the laser survey and the pattern of the photographed sides.')
