"""The new London College of Communication, University of the Arts, over the ticket hall of the Northern line: outside finished, doors to open in September 2027.

Laid flat from a panorama of 29 April 2025 whose camera was put right by known corners (1052084896833053), and geograph 8334978 of 2026:
53 m to the top, double storeys of 8 m from 7 m up, windows 1.1 m wide every 2.13 m with pale sides and mint glass above and below a clear
band, a wide window near the corner, the crown open to a terrace in the north-west with the four white signs of "ual:" in its left corner.
Outline by the map (w1500853964). From 37 m along the south-west front the building steps down to 39 m."""
from elephant import *

X0, Z0 = 2040., 995.
site = Site('ual-elephant', 'London College of Communication', **spot(X0, Z0), y=3.0, radius=70, replaces=['w1500853964'])
at = At(X0, Z0)
WALL, PALE, MINT, DARK = '#474645', '#c9c4b6', '#9fc4b0', '#26282a'
N, K, Q, S, E, NE = (2018., 958.1), (2000.4, 974.5), (2043.3, 1030.), (2063.9, 1037.1), (2086.1, 966.6), (2059.9, 958.1)
ROWS = [(7, 15), (15, 23), (23, 31), (31, 39), (39, 47), (47, 53)]
BASE = -4.6
D = np.array([Q[0] - K[0], Q[1] - K[1]]) / 70.15; IN = np.array([D[1], -D[0]])    # along the south-west front, and into the building


def along(s, d=0.): return tuple(np.array(K) + D * s + IN * d)


def glazing(k, g):
    def fill(a, b, lo, hi, y):
        h = hi - lo; w = b - a; cuts = (0, .37, .60, 1.) if h > 5 else (0, .42, 1.)
        for i, (u, v) in enumerate(zip(cuts, cuts[1:])):
            u, v = lo + u * h, lo + v * h
            if i % 2 == 0:
                with k.tint(MINT): k.plate('iron-painted', [(a, u), (b, u), (b, v), (a, v)], y=y)
                g.pane(a + .08, b - .08, u + .1 if i else u + .5, v - (.9 if i else .1), y - max(.02, k.air * 1.08)) if h > 5 else None
            else: g.pane(a, b, u, v, y)
        if k.lod == 0:
            with k.tint(DARK):
                for f in cuts[1:-1]: k.box('paint', (a, b), (y - .07, y), (lo + f * h - .05, lo + f * h + .05), skip='back left right')
                if w > 2: k.box('paint', (a + w / 2 - .03, a + w / 2 + .03), (y - .07, y), (lo, hi), skip='back top bottom')
    return fill


def front(k, A, B, seed, rows=ROWS, wide=lambda r: None, skip=lambda r, x: False, blank=()):
    a, b = at(A, B); w = float(np.hypot(b[0] - a[0], b[1] - a[1])); g = Glass(k, seed, home=False)
    with k.on(a, b):
        n = int((w - .9) / 2.13); m = (w - n * 2.13) / 2
        for r, (z0, z1) in enumerate(rows):
            wd = wide(r); lo, hi = z0 + .45, z1 - (.75 if z1 - z0 > 7 else .95); H = []
            for i in range(n):
                x = m + 2.13 * (i + .5)
                if skip(r, x) or (wd and wd[0] - .9 < x < wd[1] + .9): continue
                H.append((x - .68, x + .68, lo, hi))
            if wd: H = sorted(H + [(wd[0], wd[1], lo, hi)])
            openings(k, g, w, z0, z1, [] if r in blank else H, WALL, .8, PALE, fill=glazing(k, g))
        if k.lod == 0:
            with k.shade(.6), k.tint(WALL): [k.box('paint', (0, w), (-.012, 0), (z0 - .03, z0 + .03), skip='back left right') for z0, _ in rows]
        g.draw()


def foot(k, A, B, z, seed, every=6.4):
    """Two dark floors with tall shop glass between piers."""
    a, b = at(A, B); w = float(np.hypot(b[0] - a[0], b[1] - a[1])); n = max(1, round(w / every)); bay = w / n; g = Glass(k, seed, home=False)
    with k.on(a, b), k.tint(DARK):
        if k.lod == 2: k.plate('paint', [(0, BASE), (w, BASE), (w, z), (0, z)]); g.pane(.6, w - .6, .4, z - 1.4, -k.air); g.draw(); return
        k.box('paint', (0, w), (0, .8), (z - 1.2, z), skip='back'); k.plate('paint', [(.8, BASE), (w - .8, BASE), (w - .8, z - 1.2), (.8, z - 1.2)], y=.8)
        for i in range(n + 1): x = i * bay; k.box('paint', (0, .82) if i == 0 else (w - .82, w) if i == n else (x - .4, x + .4), (0, .8), (BASE, z - 1.2), skip='back top bottom')
        for i in range(n): u, v = i * bay + (.82 if i == 0 else .4), (i + 1) * bay - (.82 if i == n - 1 else .4); k.plate('glass-shop', [(u, .15), (v, .15), (v, 3.6), (u, 3.6)], y=.8 - max(.05, k.air)); g.pane(u, v, 3.9, z - 1.4, .8 - max(.05, k.air))
        g.draw()


def build(k):
    with k.label('base'):
        for i, (p, q) in enumerate(((N, K), (K, Q), (Q, S), (S, E), (E, NE), (NE, N))): foot(k, p, q, 7., 200 + i)
    P37, I37, IQ = along(37), along(37, 12), along(70.15, 12)
    low = ROWS[:4]; high = ROWS[4:]
    with k.label('north-west'):
        w = math.dist(N, K); wideA = (w - 8.4, w - 4.9)
        front(k, N, K, 210, ROWS[:5], wide=lambda r: None if r in (0, 2) else wideA, skip=lambda r, x: x > w - 4.2 and r != 2 or r == 0 and not 3 < x < 6)
        a, b = at(N, K)
        with k.on(a, b):    # the crown: a screen with six slots, and the sign
            z0, z1 = ROWS[5]; H = [(x - .5, x + .5, z0 + .9, z1 - .9) for x in np.linspace(9.2, w - 2.6, 6)]
            if k.lod == 2:
                with k.tint(WALL): k.box('paint', (0, w), (0, .5), (z0, z1), skip='bottom')
                with k.shade(.35), k.tint(WALL): [k.plate('paint', [(u, lo), (v, lo), (v, hi), (u, hi)], y=-k.air) for u, v, lo, hi in H]
            else:
                e = [0.] + [v for h in H for v in h[:2]] + [w]
                with k.tint(WALL): [k.box('paint', (u, v), (0, .5), (z0, z1), skip='bottom') for u, v in zip(e[::2], e[1::2])]; [k.box('paint', (u, v), (0, .5), zz, skip='left right') for u, v, lo, hi in H for zz in ((z0, lo), (hi, z1))]
            with k.tint('#f3f2ee'):
                if k.lod == 2: k.plate('paint', [(1.4, z0 + 1.6), (6.6, z0 + 1.6), (6.6, z1 - 1.4), (1.4, z1 - 1.4)], y=-k.air * 1.2)
                else: k.text('paint', 'ual:', 4.0, z0 + 1.6, 3.7, proud=.3, y=0)
    with k.label('south-west'):
        front(k, K, Q, 220, low, wide=lambda r: (.7, 3.6) if r == 2 else None)
        front(k, K, P37, 230, ROWS[4:5], wide=lambda r: (21., 24.), skip=lambda r, x: 24 < x < 27.2)
        front(k, K, P37, 231, ROWS[5:], wide=lambda r: (.6, 3.4))
        front(k, P37, I37, 232, high, blank=(0, 1)); front(k, I37, IQ, 233, high)
    with k.label('south'): front(k, Q, S, 240, low); front(k, IQ, S, 241, high, blank=(0,))
    with k.label('east'): front(k, S, E, 250)
    with k.label('north'): front(k, E, NE, 260); front(k, NE, N, 270)
    with k.label('roof'):
        t = 6.
        u = np.array(K) - np.array(N); u = u / np.linalg.norm(u); v = np.array([-u[1], u[0]]) * (1 if np.dot([-u[1], u[0]], np.array(E) - np.array(N)) > 0 else -1)
        N2, K2 = tuple(np.array(N) + v * t + (t * .9, 0)), tuple(np.array(K) + D * t * 1.02)
        k.floor('lead', ccw(at(*[N, K, K2, N2])), z=ROWS[4][1] + .02)
        with k.on(*at(N2, K2)): w = math.dist(N2, K2); k.plate('glass-curtain', [(0, 47), (w, 47), (w, 52.2), (0, 52.2)]); [k.box('aluminium', (x - .05, x + .05), (-.12, 0), (47, 52.2), skip='back top bottom') for x in (np.arange(1, w, 2.) if k.lod == 0 else ())]
        with k.tint(WALL):    # the backs of the walls round the terrace
            for p, q in ((N, N2), (K2, K)):
                with k.on(*at(p, q)): k.plate('paint', [(0, 47), (math.dist(p, q), 47), (math.dist(p, q), 53), (0, 53)], y=-.3)
        top = ccw(at(K2, P37, I37, IQ, S, E, NE, N2)); k.floor('lead', top, z=52.2)
        with k.tint(DARK): k.prism('paint', ccw(at((2046, 972), (2036, 992), (2062, 1010), (2072, 974))), (52.2, 56.0), skip='bottom')
        k.floor('lead', ccw(at(P37, Q, IQ, I37)), z=38.4)
        with k.on(*at(along(37.3, .3), along(69.8, .3))):
            with k.tint('#7e868a'): k.box('paint', (0, 32.5), (0, .05), (39., 40.1), skip='bottom')


export(site, build, note='The south and east sides are drawn from the pattern of the photographed ones. The board fence round the site is left out. [exempt laser: rebuilt since the survey]')
