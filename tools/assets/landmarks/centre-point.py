"""Centre Point, Richard Seifert and George Marsh, 1966, OSGB w41117907, with its link building over St Giles High Street, the
flats behind and Stanton Williams's glass station entrances of 2017. Bowed plan 42 by 17 m. Precast units: 18 bays on each
bow, five across each end, 33 storeys of 3.16 m from z 8.9 to 113.2, plant to 115.4 m (laser). Every unit folds out half a metre
at its edges, so the face is a net of points. June 2026 street views."""
from lib import *

site = Site('centre-point', 'Centre Point', 529869.4, 181353.5, radius=110, replaces=['w41117907', 'w41117906', 'w628699078'])
C, G, GC, I, A = 'stucco', 'glass-window', 'glass-curtain', 'iron-black', 'aluminium'
Z0, FL, N = 8.9, 3.16, 33; Z1 = Z0 + FL * N
W0, W1, E0, E1 = np.array((-12.0, 17.0)), np.array((-1.9, -20.6)), np.array((12.1, -16.6)), np.array((1.6, 20.9))


def bow(a, b, out, n):
    """Points along a bowed side from a to b."""
    d = b - a; o = np.array((d[1], -d[0])) / np.linalg.norm(d); return [a + d * t + o * out * 4 * t * (1 - t) for t in np.linspace(0, 1, n + 1)]


def outline(n=18, m=4):
    # West bow, south end, east bow, north end, anticlockwise.
    return bow(W0, W1, 1.75, n)[:-1] + bow(W1, E0, .7, m)[:-1] + bow(E0, E1, 1.75, n)[:-1] + bow(E1, W0, .7, m)[:-1]


def unit_(k, b):
    """One precast unit, one storey: a folded spandrel, half a fin each side, the window behind."""
    h, s, m = b / 2, .78, .66
    for x0, x1, y0, y1 in ((-h, 0, -m, -.16), (0, h, -.16, -m)):
        k._quads(C, [[(x0, y0, 0), (x1, y1, 0), (x1, y1, s), (x0, y0, s)], [(x0, y0, s), (x1, y1, s), (x1, .16, s + .16), (x0, .16, s + .16)], [(x0, .2, -.3), (x1, .2, -.3), (x1, y1, 0), (x0, y0, 0)]])
    for sg in (-1, 1):
        x = sg * h; q = [(x, -m, s), (x - sg * .27, -.34, s + .25), (x - sg * .27, -.34, FL - .55), (x, -m, FL)]
        k.quad(C, *(q if sg > 0 else q[::-1])[::-1]); r = [(x - sg * .27, -.34, s + .1), (x - sg * .33, .16, s + .1), (x - sg * .33, .16, FL - .3), (x - sg * .27, -.34, FL - .45)]; k.quad(C, *(r if sg > 0 else r[::-1])[::-1])
    k.plate(G, rect(b - .5, FL - s + .1, 0, s), y=.15, win=0 or k._ids + 1)
    for x in (-.32 * b, 0): k.box(A, (x - .03, x + .03), (.07, .15), (s + .1, FL - .2), skip='back top bottom')
    k.box(A, (-h + .2, h - .2), (.08, .15), (s + 1.35, s + 1.42), skip='back left right')


def tower(k):
    ring = outline()
    if k.lod == 2: ring = outline(6, 2)
    n = len(ring)
    if k.lod == 0:
        for i in range(n):
            a, b = ring[i], ring[(i + 1) % n]; w = float(np.linalg.norm(b - a))
            with k.on(a, b), k.at(w / 2):
                for j in range(N):
                    with k.at(z=Z0 + j * FL): unit_(k, w)
    else:
        k.prism(GC if k.lod == 2 else C, offset(ring, -.1), (Z0, Z1), skip='bottom top')
        z = np.arange(0, N, k.pick(1, 1, 3))
        for j in z: k.sweep(C, ring, [(0, 0), (.42, 0), (.42, .95), (0, 1.05)] if k.lod == 1 else [(0, 0), (.4, 0), (.4, 1.6), (0, 1.6)], Z0 + j * FL)
        if k.lod == 1:
            for i in range(n):
                a, b = ring[i], ring[(i + 1) % n]; w = float(np.linalg.norm(b - a))
                with k.on(a, b):
                    k.box(C, (-.2, .2), (-.62, 0), (Z0, Z1), skip='back bottom')
                    k._quads(G, [[(.35, .02, Z0 + j * FL + 1), (w - .35, .02, Z0 + j * FL + 1), (w - .35, .02, Z0 + j * FL + FL - .1), (.35, .02, Z0 + j * FL + FL - .1)] for j in range(N)], win=1)
    k.prism(C, offset(ring, -.25), (Z0 - .5, Z0 + .3), skip='top'); k.prism(C, offset(ring, .1), (Z1 - .15, Z1 + .65), skip='bottom'); k.prism('lead', offset(ring, -2), (Z1 + .5, Z1 + 2.2), skip='bottom')
    if k.lod < 2:    # the points hang below the lowest storey
        for i in range(n):
            a, b = ring[i], ring[(i + 1) % n]; w = float(np.linalg.norm(b - a))
            with k.on(a, b): k.poly(C, [(0, -.62, Z0), (0, .2, Z0 - .5), (w / 2, .2, Z0 - .5), (w / 2, -.16, Z0)]); k.poly(C, [(w / 2, -.16, Z0), (w / 2, .2, Z0 - .5), (w, .2, Z0 - .5), (w, -.62, Z0)])
    # Faceted legs, and the lobby set back between them.
    for a, b in ((W0, W1), (E0, E1)):
        p = bow(a, b, 1.1, 4)
        for i in range(5):
            d = unit(b - a); o = np.array((-d[1], d[0])); q = p[i] + o * 1.1 + d * (1.6 if i == 0 else -1.6 if i == 4 else 0)
            f = lambda s, t, z: [(*(q + d * x + o * y), z) for x, y in ((-s, -t), (s, -t), (s * 1.25, 0), (s, t), (-s, t), (-s * 1.25, 0))]
            k.loft(C, [f(.62, .8, -2), f(.62, .8, .8), f(.5, .7, 3.4), f(1.55, 1.25, 8.6)], caps=False, angle=10)
    inner = offset(ring, -3.2); k.prism('glass-shop', inner, (-2, 8.6), skip='top bottom')
    if k.lod < 2:
        with k.piece() as p: k.box(I, (-.05, .05), (-.12, .02), (-.5, 8.5), skip='back top bottom')
        k.stamp(p, k.along(inner, 2.2)); k.sweep(I, inner, [(0, 3.2), (.14, 3.2), (.14, 3.6), (0, 3.6)])
    with k.shade(.9): k.floor(C, ring, z=Z0 - .5, down=True)


def link(k):
    """The low block along New Oxford Street: shops, a concrete tray, a long glass case with gardens on its roof."""
    a, b, c, d = (3.0, 20.4), (10.2, -1.0), (41.5, 7.4), (51.6, 34.2); r = [a, b, c, d]
    k.prism('glass-shop', offset(r, -.9), (-2.5, 5.6), skip='top bottom'); k.prism('concrete', r, (5.5, 7.1), skip='', bevel=.05); k.prism(GC, offset(r, -.35), (7.0, 15.0), skip='bottom'); k.prism('concrete', offset(r, -.2), (14.9, 15.7), skip='')
    if k.lod < 2:
        for ring, z0, z1, s in ((offset(r, -.9), -.5, 5.6, 3.4), (offset(r, -.35), 7.1, 14.9, 2.3)):
            with k.piece() as p: k.box(A if z0 > 0 else I, (-.05, .05), (-.16, .02), (z0, z1), skip='back top bottom')
            k.stamp(p, k.along(ring, s * k.pick(1, 1, 1)))
        k.sweep(A, offset(r, -.35), [(0, 10.7), (.12, 10.7), (.12, 10.85), (0, 10.85)])
    if not k.lod:
        rr = random.Random(3)
        for _ in range(16):
            t, s = rr.uniform(.08, .95), rr.uniform(.3, .7); q = np.array(a) * (1 - t) * (1 - s) + np.array(d) * t * (1 - s) + np.array(b) * (1 - t) * s + np.array(c) * t * s
            k.ball('grass', rr.uniform(.6, 1.3), *q, 16.4, n=7, squash=.9)


def flats(k):
    r = [(41.8, 7.5), (59.9, -39.7), (62.4, -47), (67.5, -49.9), (78.8, -49.3), (74.7, -38.9), (55.9, 17.2), (51.6, 34.2), (42.5, 30)]; h = 30.9; n0 = 9
    k.prism(C, r, (-2.5, h), skip='bottom' + (' ' if k.lod else ''))
    for i, w in k.edges(r):
        if w < 4: continue
        n = max(1, round(w / 3.3)); b = w / n
        if k.lod == 2:
            for j in range(1, n0, 2): k.quad(G, (.4, -.13, 4 + j * 3), (w - .4, -.13, 4 + j * 3), (w - .4, -.13, 5.7 + j * 3), (.4, -.13, 5.7 + j * 3))
            continue
        with k.piece() as p:
            for j in range(n0):
                z = 4 + j * 2.95; k.plate(G, rect(b - .75, 1.75, 0, z + .75), y=-k.air, win=j * 7 + 3)
                if not k.lod: k.box(C, (-b / 2, b / 2), (-.32, 0), (z, z + .55), skip='back left right'); k.box(A, (-.04, .04), (-.08, 0), (z + .75, z + 2.5), skip='back')
            k.box(C, (-b / 2, -b / 2 + .3), (-.45, 0), (0, h), skip='back bottom'); k.plate('glass-shop', rect(b - .5, 3.0, .1, .1), y=-k.air)
        k.stamp(p, [(b * (j + .5),) for j in range(n)])


def station(k):
    """Two leaning glass wedges over the escalators, facing each other across the plaza."""
    d = unit(np.array((-4.4 + 22.3, -32.6 - 14.4)));  # down the row, north to south
    P = lambda s, t: tuple(np.array((-27.9, 13.2)) + np.array((11.2, -48.0)) / 49.3 * s + np.array((8.9, 2.0)) / 9.12 * t)
    for s0, s1, h0, h1 in ((0, 14.5, 3.6, 9.0), (48.5, 26.5, 13.5, 3.4)):
        q = [P(s0, .2), P(s1, .2), P(s1, 9), P(s0, 9)]; h = [h0, h1, h1, h0]
        if s0 > s1: q, h = [q[1], q[0], q[3], q[2]], [h1, h0, h0, h1]
        lo, hi = [(*p, -1.5) for p in q], [(*p, z) for p, z in zip(q, h)]
        for i in range(4):
            j = (i + 1) % 4; L = hypot(q[j][0] - q[i][0], q[j][1] - q[i][1]); k.curtain((lo[i], lo[j], hi[j], hi[i]), max(2, round(L / 1.9)), 3, metal=ST, mullion=(.07, .2), transom=(.05, .08))
        k.poly(GC, hi)
        if k.lod < 2:
            for i in range(4): k.tube(ST, [hi[i], hi[(i + 1) % 4]], .12, n=4)
    k.flood(*P(7, 4), .3, (*P(7, 4), 6), 3500, 600)


ST = 'steel'


def build(k):
    for n, f in (('tower', tower), ('link', link), ('flats', flats), ('station', station)):
        with k.label(n): f(k)
    for a, b, o in ((W0, W1, -1), (E0, E1, -1)):
        d = unit(b - a); w = np.array((d[1], -d[0]))
        for t in (.2, .5, .8): p = a + (b - a) * t; k.flood(*(p + w * 5), 1, (*(p + w * 1.2), 22), 3400, 5200); k.flood(*(p + w * .8), 1.0, (*(p - w * 1.5), 8.5), 3000, 700)


export(site, build, 'With the link building, the flats behind it and the two glass station entrances. The name in lights on the roof is not lit any more.')
