"""One The Elephant, Brook Drive and Newington Butts. Squire and Partners, 2016: 37 storeys, 124 m, and a pavilion of four.

Plans by the map: tower w531655892 (24 by 27 m), pavilion r6434672. Fronts laid flat from two panoramas of 29 April 2025 whose
cameras were put right by known corners (3984573608537605 and 3980669962187143): floors 3.16 m, the strips of each front in metres.
Its pale grey stone and the pictures of vegetables in the shop after panoramas of 6 August 2023. Heights by the laser: frame of the south-east corner 122.8 m over the pavement, the middle 117, pavilion 15.6. West and south
fronts repeat the east and north ones, as photographs from Newington Butts and St Mary's Churchyard show.
"""
from elephant import *

X0, Z0 = 1903., 1110.
site = Site('one-the-elephant', 'One The Elephant', **spot(X0, Z0), y=3.2, radius=60, replaces=['w531655892', 'r6434672'])
at = At(X0, Z0)
SE, NE, NW, SW = (np.array(p) for p in at((1904.2, 1132.7), (1902.6, 1105.3), (1879.0, 1106.7), (1880.7, 1134.1)))
WHITE, BRONZE, DARK, STONE = '#b4b2ab', '#7d6238', '#2f3439', '#aeaaa0'
H, Z = 3.16, 3.5        # a floor; the first one starts here


def long_front(k, w, seed):
    """East front, and the west one the other way round: x from the framed corner."""
    g = Glass(k, seed); f = lambda n: Z + n * H
    pier(k, 0, 2.2, DEEP, 119.4, WHITE, .3, thick=.5); strip_glass(k, g, 2.2, 5.0, f(0), f(36), H, cols=3, slab=.3, slab_tint='#8c969b')
    pier(k, 5.0, 5.7, DEEP, 117.2, WHITE, .35, thick=.5)
    balconies(k, g, 5.7, 11.2, f(1), f(36), H, out=1.35, cols=4)
    slits(k, g, 11.2, 12.7, f(1) - .5, f(35), H, BRONZE, (), groove=.5)
    balconies(k, g, 12.7, 19.6, f(1), f(30), H, out=1.35, cols=5)
    slits(k, g, 19.6, w - 1.8, f(1), f(29), H, BRONZE, (20.9, 23.9), groove=.72)
    pier(k, w - 1.8, w, DEEP, 117.6, WHITE, .3, thick=.5)
    # above the second bay: dark wall with bronze fins, and the white framed window over the corner
    pier(k, 12.7, w - 1.8, f(30), 117.6, DARK, .04, thick=.4)
    if k.lod < 2:
        with k.tint(BRONZE):
            for x in np.arange(12.9, 19.6, k.pick(.42, .84, 2)): k.box('paint', (x - .08, x + .08), (-.3, -.04), (f(30), 117.4), skip='back bottom')
    with k.tint(WHITE):
        a, b, lo, hi = 21.3, w - 1.8, f(29) + .3, 112.4
        for x in (a, b - .2): k.box('paint', (x, x + .3), (-.32, 0), (lo, hi), skip='back')
        for z in (rows(lo, hi, H) if k.lod < 2 else []) + [hi - .2]: k.box('paint', (a, b), (-.3, 0), (z, z + .28), skip='back')
    for z in rows(lo, hi, H)[::k.pick(1, 1, 2)]: g.pane(a + .3, b - .2, z + .3, min(z + H * k.pick(1, 1, 2), hi), -k.pick(.06, .1, .26))
    pier(k, 2.2, 5.0, DEEP, f(0), DARK, .02); pier(k, 11.2, 12.7, f(1) - .5, f(1), DARK, .02)
    # shop front at the foot
    k.box('glass-shop', (5.7, w - 1.8), (-.05, .1), (DEEP, f(1) - .5), skip='back bottom top')
    with k.tint(DARK): k.box('paint', (5.7, w - 1.8), (-.4, .1), (f(1) - .5, f(1)), skip='back')
    g.draw()


def short_front(k, w, seed):
    """North front, and the south one the other way round: x from the east corner."""
    g = Glass(k, seed); f = lambda n: Z + n * H
    pier(k, 0, 1.6, DEEP, 117.6, WHITE, .3, thick=.5); strip_glass(k, g, 1.6, 3.3, f(0), f(35), H, cols=2, slab=.3, slab_tint='#8c969b')
    balconies(k, g, 3.3, 11.9, f(1), f(35), H, out=1.7, cols=6)
    slits(k, g, 11.9, 14.4, f(1), f(33), H, BRONZE, (13.6,), groove=.62)
    balconies(k, g, 14.4, w - 1.6, f(1), f(29), H, out=1.7, cols=5)
    pier(k, w - 1.6, w, DEEP, 117., WHITE, .3, thick=.5)
    pier(k, 14.4, w - 1.6, f(29), 114.6, DARK, .04, thick=.4); pier(k, 9.5, 14.4, f(33), 118., BRONZE, .06, thick=.4)
    if k.lod < 2:
        with k.tint(BRONZE):
            for x in np.arange(14.6, w - 1.6, k.pick(.42, .84, 2)): k.box('paint', (x - .08, x + .08), (-.3, -.04), (f(29) + .3, 114.4), skip='back')
    pier(k, 1.6, 3.3, DEEP, f(0), DARK, .02)
    k.box('glass-shop', (3.3, w - 1.6), (-.05, .1), (DEEP, f(1) - .5), skip='back bottom top')
    with k.tint(DARK): k.box('paint', (3.3, w - 1.6), (-.4, .1), (f(1) - .5, f(1)), skip='back')
    g.draw()


def tower(k):
    L = float(np.hypot(*(NE - SE))); W = float(np.hypot(*(NW - NE)))
    with k.on(SE, NE): long_front(k, L, 1)
    with k.on(NE, NW): short_front(k, W, 2)
    with k.on(NW, SW): mirrored(k, L, long_front, 3)
    with k.on(SW, SE): mirrored(k, W, short_front, 4)
    ring = [tuple(p) for p in (SE, NE, NW, SW)]
    with k.tint(DARK):
        k.floor('lead', offset(ring, -.05), z=116.75); k.prism('paint', offset(ring, -.45), (90., 117.05), skip='bottom')
        k.prism('paint', offset(ring, -5.), (116.8, 119.6), skip='bottom')
    yaw = degrees(atan2(*(NE - SE)[::-1])) - 90
    with k.at(*SE, yaw=yaw):    # open frames over the south-east corner and the north-east one
        frame_box(k, -7.2, -.2, .2, 7.2, 116.8, 122.8); frame_box(k, -11., -.2, L - 8., L - .2, 116.8, 120.6)
        with k.tint(WHITE): k.box('paint', (-6.8, -.6), (.6, 6.6), (116.8, 119.2), skip='bottom')


def mirrored(k, w, draw, seed):
    with k.at(w, mirror=True): draw(k, w, seed)


def pavilion(k):
    """Four storeys of pale stone frames round a pavement cafe: 4.55 m bays, a dark window and a bronze panel in each."""
    P = at((1880.8, 1106.6), (1902.6, 1105.3), (1903.4, 1119.2), (1929.6, 1118.3), (1927.7, 1082.0), (1879.6, 1084.4)); TOP = 15.7; g_all = []
    for i, w in k.edges(P):
        if i in (0, 1):    # against the tower
            with k.tint(STONE): k.box('paint', (0, w), (0, .2), (8, TOP), skip='back bottom')
            continue
        n = max(1, round(w / 4.55)); b = w / n; g = Glass(k, 10 + i); y = .45
        g_all.append(g)
        with k.tint(STONE):
            k.box('paint', (0, w), (0, .5), (14.6, TOP), skip='back bottom'); k.box('paint', (0, w), (-.06, .5), (5.7, 6.05), skip='back')
            for j in range(n + 1):    # double piers with a groove between
                x = b * j; a, c = max(0, x - .95), min(w, x + .95)
                if k.lod == 2: k.box('paint', (a, c), (0, y), (DEEP, 14.6), skip='back top bottom'); continue
                for u, v in ((a, min(c, x - .09)), (max(a, x + .09), c)):
                    if v - u > .1: k.box('paint', (u, v), (0, y), (6.05, 14.6), skip='back top bottom')
                k.box('paint', (max(0, x - .5), min(w, x + .5)), (0, y + 1.), (DEEP, 5.7), skip='top bottom' if j in (0, n) else 'back top bottom')
                with k.shade(.35): k.box('paint', (max(0, x - .1), min(w, x + .1)), (.12, y), (6.05, 14.6), skip='back top bottom left right') if 0 < j < n else None
            for z in (8.75, 11.7): k.box('paint', (0, w), (.12, y), (z, z + .45), skip='back left right')
        for j in range(n):
            a, c = b * j + .95, b * (j + 1) - .95
            for r, z in enumerate((6.05, 9.2, 12.15)):
                hi = (8.75, 11.7, 14.6)[r]; m = a + (c - a) * .36; left = (r == 2) ^ (i % 2 == 0)
                (u, v), (s, t) = ((m, c), (a, m)) if left else ((a, c - (m - a)), (c - (m - a), c))
                g.pane(u, v, z, hi, y); 
                with k.tint(BRONZE): k._quads('paint', [[(s, y - .06, z), (t, y - .06, z), (t, y - .06, hi), (s, y - .06, hi)]])
                if k.lod == 0:
                    with k.tint('#24282b'):
                        k.box('paint', ((u + v) / 2 - .04, (u + v) / 2 + .04), (y - .07, y), (z, hi), skip='back top bottom'); k.box('paint', (u, v), (y - .12, y - .07), (z + 1.0, z + 1.06), skip='back')
            u, v = (1.3 if j == 0 else b * j + .5), (w - 1.3 if j == n - 1 else b * (j + 1) - .5); k.plate('glass-shop', [(u, .1), (v, .1), (v, 5.2), (u, 5.2)], y=1.3)
            if k.lod < 2 and i == 3 and 3 <= j <= 6:    # vegetables, larger than life
                rng = random.Random(j); n_ = k.pick(9, 4, 1)
                for a_ in range(n_):
                    for b_ in range(k.pick(5, 2, 1)):
                        with k.tint(rng.choice(('#d9711e', '#5d2c6e', '#4f7a2a', '#c93a2a', '#e0a82e', '#3c5a22', '#7c3f8a'))): p_, q_ = u + (v - u) * a_ / n_, u + (v - u) * (a_ + 1) / n_; t_ = 2.7 / k.pick(5, 2, 1); k.plate('paint', [(p_, .15 + t_ * b_), (q_, .15 + t_ * b_), (q_, .15 + t_ * (b_ + 1)), (p_, .15 + t_ * (b_ + 1))], y=1.3 - k.air - .02)
            if k.lod < 2:
                with k.tint('#24282b'):
                    k.box('paint', (u, v), (1.15, 1.3), (3.0, 3.15), skip='back')
                    for q in (1, 2): x = b * j + .5 + (b - 1) * q / 3; k.box('paint', (x - .04, x + .04), (1.2, 1.3), (.1, 5.2), skip='back top bottom')
        with k.shade(.3): k.box('concrete', (1.3, w - 1.3), (1.2, 1.35), (DEEP, .12), skip='back')
        with k.tint(DARK): k.quad('paint', (0, 1.4, 5.7), (w, 1.4, 5.7), (w, .1, 5.7), (0, .1, 5.7)); k.quad('paint', (0, 1.4, 5.1), (w, 1.4, 5.1), (w, 1.4, 5.7), (0, 1.4, 5.7))
        g.draw()
        if i == 3 and k.lod == 0:    # the cafe on the corner towards the junction
            with k.tint('#f3f1ea'): k.text('paint', 'PRET A MANGER', b * .5, 4.15, .42, proud=.04, y=1.25)
    r = ccw(P)
    k.floor('lead', offset(r, .05), z=TOP - .5); k.floor('concrete', offset(r, .02), z=TOP - .9, down=True)
    with k.tint(STONE): k.prism('paint', offset(r, -.02), (TOP - .5, TOP), holes=[offset(r, -.5)], skip='bottom')
    if k.lod < 2:
        with k.tint('#8fa0a5'): k.sweep('paint', offset(r, -1.2), [(0, 0), (0, 1.0), (-.03, 1.0), (-.03, 0)], TOP - .5, caps=False)


def build(k):
    with k.label('tower'): tower(k)
    with k.label('pavilion'): pavilion(k)


export(site, build)
