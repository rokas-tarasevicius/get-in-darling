"""Perronet House, Princess Street: flats of 1970 by Roger Walters, eight floors of brown concrete and white-edged windows on a deck, with the
Elephant Arcade under its lettering at the junction.

Heights by the laser survey: roof 33 m above the sea (29.4 over the pavement), deck 10, stair tower 38. Outlines by the map (966535946 and
66084647), moved 2 m west to where the laser has them. Faces: Commons "London - Perronet House", "PerronetHouse", "Perronet House, London SE1", panorama 1063963292318579 of 29 April 2025."""
from elephant import *

X0, Z0 = 1866., 870.
site = Site('perronet-house', 'Perronet House', **spot(X0, Z0), y=3.6, radius=48, replaces=['w966535946', [[1860.9 + 530000, 180000 - 909.], [1895.4 + 530000, 180000 - 905.], [1891.4 + 530000, 180000 - 858.6], [1879.8 + 530000, 180000 - 859.3], [1868.6 + 530000, 180000 - 845.6], [1871.4 + 530000, 180000 - 863.7]]])
at = At(X0, Z0)
CON, DARK, WHITE, BLUE, BRICK, ORANGE = '#61564a', '#453d35', '#b4b3ad', '#48637c', '#a8977a', '#8f5a35'
BASE = -3.6; H = 2.62; Z = 6.6; N = 8; TOP = 29.4
S1, E1, E2, E3, E4, N1, N2, W1, W2, W3, W4 = (1858.6, 906.7), (1872.5, 905.3), (1869.2, 864.3), (1866.5, 845.9), (1865.9, 838.9), (1866.1, 831.0), (1851.4, 832.3), (1853.2, 844.5), (1853.9, 862.1), (1855.8, 882.6), (1858.6, 906.7)


def front(k, A, B, seed, bay=6.85):
    """Floors in pairs: one runs flush with a white band under all its windows, the next steps in and out with every room."""
    a, b = at(A, B); w = math.dist(a, b); n = max(1, round(w / bay)); m = w / n; g = Glass(k, seed); r = .9 if k.lod < 2 else 0.
    with k.on(a, b):
        with k.tint(CON):
            k.box('paint', (0, w), (-.35, .2), (Z + N * H, TOP + .5), skip=''); k.plate('paint', [(0, BASE), (w, BASE), (w, Z), (0, Z)])
        for i in range(N):
            z = Z + i * H; flush = (N - i) % 2 == 0
            if k.lod == 2:
                with k.tint(DARK): k.plate('paint', [(0, z), (w, z), (w, z + H), (0, z + H)])
                runs(g, .2, w - .2, z + .95, z + H - .3, -k.air * 1.08, 2 * n)
                with k.tint(WHITE): k.plate('paint', [(.2, z + .45), (w - .2, z + .45), (w - .2, z + .9), (.2, z + .9)], y=-k.air * 1.08) if flush else None
                continue
            with k.tint(CON): k.box('paint', (0, w), (-.14, r), (z - .16, z + .2), skip='back left right')
            for j in range(n):
                for s in range(2):
                    x0, x1 = (j + s / 2) * m + (.17 if s == 0 else 0), (j + (s + 1) / 2) * m - (.17 if s else 0); out = flush or (s + j + i // 2) % 2 == 0; y = 0. if out else r
                    if flush and s: continue
                    if flush: x1 = (j + 1) * m - .17
                    c = 2 if flush else 1
                    for q in range(c): g.pane(x0 + (x1 - x0) * q / c, x0 + (x1 - x0) * (q + 1) / c, z + .85, z + H - .16, y)
                    with k.tint(WHITE if out else DARK): k.plate('paint', [(x0, z + .2), (x1, z + .2), (x1, z + .85), (x0, z + .85)], y=y)
                    if not out:
                        with k.tint(DARK): k.box('paint', (x0 - .02, x0), (0, r), (z + .2, z + H - .16), skip='back front left top bottom'); k.box('paint', (x1, x1 + .02), (0, r), (z + .2, z + H - .16), skip='back front right top bottom')
                        with k.tint('#8d9294'): k.box('paint', (x0, x1), (-.05, 0), (z + 1.12, z + 1.18), skip='') if k.lod == 0 else None
                        if k.lod == 0:
                            with k.tint('#8d9294'): [k.box('paint', (q - .012, q + .012), (-.035, -.012), (z + .2, z + 1.12), skip='back top bottom') for q in np.arange(x0 + .1, x1, .14)]
                    if k.lod == 0:
                        with k.tint(BLUE):
                            cnt = 6 * c // 2 if flush else 3
                            for q in range(cnt + 1): u = min(max(x0 + (x1 - x0) * q / cnt, x0 + .035), x1 - .035); k.box('paint', (u - .035, u + .035), (y - .07, y), (z + .85, z + H - .16), skip='back top bottom')
                            k.box('paint', (x0, x1), (y - .07, y), (z + .83, z + .9), skip='back left right'); k.box('paint', (x0, x1), (y - .05, y), (z + 1.85, z + 1.9), skip='back left right')
        if k.lod < 2:
            with k.tint(CON): [k.box('paint', (c - .17, c + .17), (-.1, r), (Z, Z + N * H), skip='back top bottom') for c in (min(max(j * m, .17 + k.air * 1.3), w - .17 - k.air * 1.3) for j in range(n + 1))]
        g.draw()


def balcony(k, z, w=5.4, out=2.5):
    """Heavy concrete tubs with cut corners, one every second floor."""
    ring = [(0, 0), (.9, -out), (w - .9, -out), (w, 0)]; path = ring
    with k.tint('#8c867a'):
        k.prism('paint', ring, (z - .3, z), skip='')
        for a, b in zip(path, path[1:]):
            with k.on(a, b): W = math.dist(a, b); k.box('paint', (0, W), (0, .16), (z - .3, z + 1.5), skip='bottom')
    if k.lod == 0:
        with k.shade(.35), k.tint('#8c867a'):
            with k.on(path[1], path[2]): [k.box('paint', (x - .05, x + .05), (-.012, 0), (z + .1, z + 1.3), skip='back top bottom') for x in np.arange(.4, w - 1.9, .45)]


def arcade(k):
    """The shops at the junction: ribbed brown concrete over glass, a deck with its own parapet behind."""
    A, B, C, D = (1859., 908.8), (1891., 906.0), (1893.2, 903.4), (1889.7, 859.4); I, J, K, L = (1877.8, 860.0), (1881.4, 904.4), (1872.5, 905.3), (1859., 906.6); z1 = 3.15; z2 = 6.35
    with k.label('arcade'):
        for i, (p, q) in enumerate(((A, B), (B, C), (C, D))):
            a, b = at(p, q); w = math.dist(a, b); y = 1.1
            with k.on(a, b):
                with k.tint(CON): k.box('paint', (0, w), (0, .4), (z1, z2), skip='bottom'); k.floor('paint', [(0, 0), (w, 0), (w, 1.3), (0, 1.3)], z=z1, down=True)
                if k.lod < 2:
                    with k.shade(.55), k.tint(CON): [k.box('paint', (x - .05, x + .05), (-.012 if k.lod == 0 else -.045, 0), (z1 + .1, z2 - .25), skip='back top bottom left right') for x in np.arange(.25, w - .1, k.pick(.28, 1.1, 1))]
                with k.tint(ORANGE): k.plate('paint', [(0, BASE), (w, BASE), (w, z1), (0, z1)], y=y)
                n = max(1, round(w / 5.2)); m = w / n
                for j in range(n):
                    if i != 1: k.plate('glass-shop', [(j * m + .45, .75), ((j + 1) * m - .45, .75), ((j + 1) * m - .45, 2.75), (j * m + .45, 2.75)], y=y - max(.05, k.air * 1.08))
                    if k.lod < 2:
                        with k.tint(CON): k.box('paint', (j * m, j * m + .45), (.5, y), (BASE, z1), skip='back top bottom')
                        with k.tint(DARK): k.box('paint', (j * m + .45, (j + 1) * m - .45), (y - .12, y), (2.75, z1), skip='back top')
                if i == 2:
                    with k.tint('#e9e2cf'):
                        if k.lod == 0: k.text('paint', 'ELEPHANT  ARCADE', 13., 4.35, .95, proud=.08, y=0)
                        elif k.lod == 1: k.plate('paint', [(7.5, 4.5), (18.5, 4.5), (18.5, 4.62), (7.5, 4.62)], y=-.05)
        k.floor('paving', ccw(at(A, B, C, D, I, J, K, L)), z=z2 - .3)
        with k.tint('#5a5046'):    # the parapet of the deck behind, leaning back
            P = [(1873., 904.), (1887.4, 902.9), (1889., 901.2), (1885.8, 861.)]
            for p, q in zip(P, P[1:]):
                a, b = at(p, q); w = math.dist(a, b)
                with k.on(a, b): k.quad('paint', (0, 0, z2 - .3), (w, 0, z2 - .3), (w, .5, 8.0), (0, .5, 8.0)); k.box('paint', (0, w), (.5, .75), (z2 - .3, 8.1), skip='bottom front'); k.box('paint', (0, w), (.44, .75), (7.9, 8.12), skip='bottom')
        with k.tint(CON):
            for p, q in ((D, I), (I, J), (J, K), (L, A)):
                with k.on(*at(p, q)): k.plate('paint', [(0, BASE), (math.dist(p, q), BASE), (math.dist(p, q), z2), (0, z2)])


def build(k):
    with k.label('east'): front(k, E1, E2, 11); front(k, E2, E3, 12, 6.2); front(k, E3, E4, 13, 7.); front(k, E4, N1, 14, 7.9)
    with k.label('west'): front(k, W3, S1, 21, 6.); front(k, W2, W3, 22); front(k, W1, W2, 23); front(k, N2, W1, 24, 6.2)
    with k.label('ends'):
        for p, q in ((S1, E1), (N1, N2)):
            a, b = at(p, q); w = math.dist(a, b)
            with k.on(a, b):
                with k.stain(BRICK): k.plate('brick-stock', [(0, BASE), (w, BASE), (w, TOP - 1.6), (0, TOP - 1.6)])
                with k.tint(CON): k.box('paint', (0, w), (-.12, .2), (TOP - 1.7, TOP + .5), skip='bottom'); [k.box('paint', (0, w), (-.05 - k.air, 0), (Z + i * H - .16, Z + i * H + .12), skip='back left right') for i in range(0, N, 1 if k.lod < 2 else 2)]
                for i in range(4):
                    with k.at(.8, 0, 0): balcony(k, Z + (2 * i + .6) * H)
                    g = Glass(k, 30 + i); g.pane(1.2, 5.6, Z + (2 * i + .6) * H + .1, Z + (2 * i + .6) * H + 2.1, -k.air * 1.08); g.draw()
    with k.label('roof'):
        k.floor('lead', ccw(at(S1, E1, E2, E3, E4, N1, N2, W1, W2, W3)), z=TOP)
        ring = ccw(at((1851.2, 845.6), (1851.6, 851.6), (1858.8, 856.4), (1860.2, 852), (1859.6, 845.)))
        with k.stain(BRICK): k.prism('brick-stock', ring, (BASE, 34.6), skip='bottom')
        with k.tint('#7b756a'): k.prism('paint', ccw(at((1861, 880), (1866, 879.6), (1865.4, 872), (1860.4, 872.4))), (TOP, TOP + 2.2), skip='bottom')
    arcade(k)


export(site, build, note='The west side is drawn from the pattern of the photographed east side.')
