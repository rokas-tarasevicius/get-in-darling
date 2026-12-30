"""Liberty, Edwin T. Hall and his son, 1924: the Tudor shop on Great Marlborough Street built from the timbers of two warships,
OSGB w48180840, and its bridge over Kingly Street with the clock of Saint George. Frame along the long front: x runs from the
Carnaby Street corner (left as you face it) to Kingly Street, 76.4 m. Heights from the laser and two photographs: shopfronts 5.0,
jetties 5.0, 8.7 and 12.2, eaves 15.4, gables 21 to 22, ridge 22.5, chimneys 26 m."""
from lib import *

site = Site('liberty', 'Liberty', 529150, 181065, radius=62, replaces=['w48180840'])
W_, P_, G, SH, S, R = 'stucco', 'paint', 'glass-window', 'glass-shop', 'stone-portland', 'tile-red'
DARK = '#2a2521'
BASE = -2.4
E, W = np.array((39.7, 40.0)), np.array((-29.6, 7.0))


def beam(k, x, y, z, skip='back'):
    with k.tint(DARK): k.box(P_, x, y, z, bevel=.015, skip=skip)


def casement(k, x, z, w, h, y, out=0., lit=0):
    """Leaded lights in an oak frame; `out` makes an oriel on brackets."""
    if out:
        with k.tint(DARK):
            k.box(P_, (x - w / 2 - .12, x + w / 2 + .12), (y - out - .06, y), (z - .5, z - .02), bevel=.03, skip='back'); k.box(P_, (x - w / 2 - .16, x + w / 2 + .16), (y - out - .14, y), (z + h, z + h + .22), bevel=.03, skip='back')
            for s in (-1, 1): k.box(P_, (x + s * w / 2 - .07, x + s * w / 2 + .07), (y - out, y), (z - .1, z + h), skip='back top bottom')
            if k.lod < 2: k.extrude(P_, [(x - w * .36, z - .95), (x + w * .36, z - .95), (x + w / 2, z - .5), (x - w / 2, z - .5)], (y - out * .55, y), skip='back')
        y -= out
    a = k.air
    k.plate(G, rect(w, h, x, z), y=y - a, win=lit or k.random.randint(1, 900))
    if k.lod: return
    n = max(1, round(w / .62)); m = 2 if h > 1.3 else 1
    with k.tint(DARK):
        k.trim(P_, [(x - w / 2, z), (x + w / 2, z), (x + w / 2, z + h), (x - w / 2, z + h)], [(-.02, 0), (-.02, .09), (.12, .09), (.12, 0)], y, closed=True)
        for i in range(1, n): c = x - w / 2 + w * i / n; k.box(P_, (c - .045, c + .045), (y - .08, y - a), (z, z + h), skip='back top bottom')
        for i in range(1, m): k.box(P_, (x - w / 2, x + w / 2), (y - .08, y - a), (z + h * .62, z + h * .62 + .09), skip='back left right')
    with k.tint('#8f8c82'):
        q = [(c, z, .007, h) for c in np.arange(x - w / 2 + .155, x + w / 2, .155)] ; k._quads(P_, [[(c - t, y - a - .006, z), (c + t, y - a - .006, z), (c + t, y - a - .006, z + h), (c - t, y - a - .006, z + h)] for c, _, t, _ in q])
        k._quads(P_, [[(x - w / 2, y - a - .006, c), (x + w / 2, y - a - .006, c), (x + w / 2, y - a - .006, c + .014), (x - w / 2, y - a - .006, c + .014)] for c in np.arange(z + .22, z + h, .22)])


def studs(k, x0, x1, z0, z1, y, gaps=(), pitch=.62, brace=False):
    """Close studding: white panels between oak posts, with a rail top and bottom."""
    k.plate(W_, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, z0), y=y)
    if k.lod == 2 and x1 - x0 < 6: return
    n = max(1, round((x1 - x0) / pitch)); d = k.pick(.05, .045, .13)
    if k.lod == 2: n = max(1, n // 4)
    with k.tint(DARK):
        t = k.pick(.095, .1, .5)
        for i in range(n + 1):
            x = min(x1 - t, max(x0 + t, x0 + (x1 - x0) * i / n))
            hit = [(a, b) for l, r, a, b in gaps if l - .05 < x < r + .05]; zs = [z0]
            for a, b in sorted(hit): zs += [a, b]
            zs.append(z1)
            for a, b in zip(zs[::2], zs[1::2]):
                if b - a > .15: k.box(P_, (x - t, x + t), (y - d, y), (a, b), skip='back top bottom')
        for z in (z0, z1 - .2): k.box(P_, (x0, x1), (y - d - .03, y), (z, z + .22), skip='back')
        if brace and k.lod < 2:
            for s in (-1, 1):
                c = x0 if s < 0 else x1; q = [(c - s * .1, z1 - .2), (c - s * .1, z1 - 1.0), (c - s * .55, z0 + 1.0), (c - s * 1.3, z0 + .2), (c - s * 1.65, z0 + .2), (c - s * .9, z0 + 1.2), (c - s * .4, z1 - .2)]
                k.extrude(P_, q, (y - d - .01, y), skip='back')


def storey(k, x0, x1, z0, z1, y, wins, **kw):
    """wins: (x, z, w, h, out)"""
    studs(k, x0, x1, z0, z1, y, [(x - w / 2, x + w / 2, z - (.5 if o else .1), z + h + .1) for x, z, w, h, o in wins], **kw)
    for x, z, w, h, o in wins: casement(k, x, z, w, h, y, o)


def jetty(k, x0, x1, z, y, out=.35):
    beam(k, (x0, x1), (y - out, y + .1), (z - .1, z + .28))
    if not k.lod:
        for i in range(round((x1 - x0) / .62)): c = x0 + .31 + i * .62; beam(k, (c - .08, c + .08), (y - out - .06, y), (z - .24, z - .08))


def gable(k, x0, x1, z, y, h, deep=9., win=(2.0, 1.1)):
    """A steep gable with curved braces, barge boards and a tiled roof running back."""
    c, w = (x0 + x1) / 2, x1 - x0; tri = [(x0, z), (x1, z), (c, z + h)]
    k.extrude(W_, tri, (y, y + .3), skip='back')
    with k.tint(DARK):
        k.box(P_, (x0, x1), (y - .1, y), (z, z + .25), skip='back')
        if k.lod < 2:
            k.box(P_, (x0 + w * .2, x1 - w * .2), (y - .08, y), (z + h * .42, z + h * .42 + .18), skip='back')
            for i in range(-5, 6):
                x = c + i * w * .085; t = h * (1 - abs(i) * .17) - .25
                if t > .3 and abs(x - c) > win[0] / 2: k.box(P_, (x - .07, x + .07), (y - .06, y), (z + .2, z + min(t, h * .42)), skip='back top bottom')
            for s in (-1, 1): k.trim(P_, [(c + s * w * .23, z + h * .42), (c + s * w * .19, z + h * .6), (c, z + h * .92)] if s > 0 else [(c, z + h * .92), (c + s * w * .19, z + h * .6), (c + s * w * .23, z + h * .42)], [(-.07, 0), (-.07, .07), (.07, .07), (.07, 0)], y, caps=False)
            k.box(P_, (c - .07, c + .07), (y - .07, y), (z + h * .42, z + h), skip='back top bottom')
        k.trim(P_, [(x1 + .45, z - .6 * h / w * 1.2), (c, z + h + .25), (x0 - .45, z - .6 * h / w * 1.2)], [(-.28, -.05), (-.28, .5), (.08, .5), (.08, -.05)], y)
    if k.lod < 2: casement(k, c, z + .5, win[0], win[1], y)
    with k.soot(.42): k.trim(R, [(x1 + .5, z - .5 * h / w * 1.2), (c, z + h + .3), (x0 - .5, z - .5 * h / w * 1.2)], [(0, -deep), (0, .42), (.12, .42), (.12, -deep)], y)
    if not k.lod: k.lathe('iron-black', [(.05, 0), (.03, .5), (.08, .6), (0, 1.1)], c, y - .3, z + h + .3, n=5)


def roofing(k, *q):
    """Brown clay tiles, dark with a century of soot."""
    with k.soot(.42): k.quad(R, *q)


def shopfront(k, x0, x1, y, top=5.0, balcony=True):
    k.box(S, (x0, x1), (y - .05, y + .5), (BASE, .55), skip='back bottom')
    n = max(1, round((x1 - x0) / 3.1)); w = (x1 - x0) / n
    k.plate(SH, rect(x1 - x0, top - .55, (x0 + x1) / 2, .55), y=y + .25)
    for i in range(n + 1):
        x = x0 + w * i; beam(k, (max(x0, x - .17), min(x1, x + .17)), (y - .06, y + .3), (.5, top), skip='back top bottom')
    beam(k, (x0, x1), (y - .02, y + .3), (3.45, 3.68)); beam(k, (x0, x1), (y - .28, y + .3), (top - .45, top + .02))
    if not k.lod:
        with k.tint(DARK):
            for i in range(n * 5 + 1): x = x0 + (x1 - x0) * i / (n * 5); k.box(P_, (x - .025, x + .025), (y + .18, y + .24), (3.68, top - .4), skip='back top bottom')
            for z in (3.95, 4.22): k.box(P_, (x0, x1), (y + .18, y + .24), (z, z + .03), skip='back left right')
    if balcony:
        beam(k, (x0, x1), (y - .75, y + .2), (top, top + .16)); beam(k, (x0, x1), (y - .78, y - .6), (top + .95, top + 1.1))
        if k.lod < 2:
            m = round((x1 - x0) / k.pick(.34, .9, 2))
            with k.piece() as p:
                with k.tint(DARK): k.lathe(P_, [(.05, 0), (.1, .22), (.05, .45), (.09, .6), (.05, .8)] if not k.lod else [(.09, 0), (.09, .8)], n=k.pick(6, 3, 3))
            k.stamp(p, [(x0 + (x1 - x0) * (i + .5) / m, y - .69, top + .15) for i in range(m)])
            with k.tint(DARK):
                for i in range(n + 1): x = min(x1 - .1, max(x0 + .1, x0 + w * i)); k.box(P_, (x - .1, x + .1), (y - .8, y - .58), (top + .1, top + 1.3), bevel=.02)


def front(k):
    """Great Marlborough Street, left to right."""
    F2, F3, F4 = 8.7, 12.2, 15.5; wide = lambda c, z, out=0.: (c, z, 2.7, 1.7, out)
    # 1  Carnaby corner gable
    shopfront(k, 0, 9.4, 0, balcony=False); jetty(k, 0, 9.4, 5.0, 0); storey(k, 0, 9.4, 5.2, F2, -.3, [wide(4.7, 6.3, .55), (1.4, 6.3, 1.1, 1.6, 0), (8, 6.3, 1.1, 1.6, 0)], brace=True)
    jetty(k, 0, 9.4, F2, -.3); storey(k, 0, 9.4, F2 + .2, F3, -.55, [wide(4.7, 9.9), (1.4, 9.9, 1.0, 1.6, 0), (8, 9.9, 1.0, 1.6, 0)]); storey(k, 0, 9.4, F3, F4, -.55, [(4.7, 13.0, 2.3, 1.6, .7)], brace=True); gable(k, 0, 9.4, F4, -.8, 6.4, 12)
    # 2  the open gallery between the gables
    shopfront(k, 9.4, 13.4, .2, balcony=False); storey(k, 9.4, 13.4, 5.2, F3 + 2.2, 1.6, [(11.4, 6.2, 2.4, 1.9, 0), (11.4, 9.9, 2.4, 1.7, 0)]); roofing(k, (9.3, -.7, 7.9), (13.5, -.7, 7.9), (13.5, 1.7, 9.1), (9.3, 1.7, 9.1))
    for x in (9.8, 11.4, 13): beam(k, (x - .1, x + .1), (-.55, -.35), (5, 8), skip='top bottom')
    roofing(k, (9.2, 1.2, 14.2), (13.6, 1.2, 14.2), (13.6, 9, 20.5), (9.2, 9, 20.5))
    # 3  second gable
    shopfront(k, 13.4, 22.4, 0, balcony=False); jetty(k, 13.4, 22.4, 5.0, 0); storey(k, 13.4, 22.4, 5.2, F2, -.3, [(15.6, 6.2, 2.4, 1.9, 0), (20, 6.2, 2.4, 1.9, 0)]); storey(k, 13.4, 22.4, F2, F3 - .6, -.3, [(15.6, 9.6, 1.5, 1.6, 0), (20.2, 9.6, 1.5, 1.6, 0)]); jetty(k, 13.4, 22.4, F3 - .7, -.3); storey(k, 13.4, 22.4, F3 - .5, F4 - .8, -.55, [(17.9, 12.3, 2.3, 1.8, .7)], brace=True); gable(k, 13.4, 22.4, F4 - .8, -.8, 6.2, 12)
    # 4  the long middle with two dormers
    shopfront(k, 22.4, 39.6, .1); storey(k, 22.4, 39.6, 5.1, F2, .7, [(x, 6.0, 2.6, 1.9, 0) for x in (24.6, 31, 37.4)]); jetty(k, 22.4, 39.6, F2, .7); storey(k, 22.4, 39.6, F2 + .1, F3, .4, [(24.4, 9.7, 1.3, 1.6, 0), (26.8, 9.7, 1.3, 1.6, 0), (31, 9.5, 2.8, 2.0, 0), (35.4, 9.7, 1.3, 1.6, 0), (37.8, 9.7, 1.3, 1.6, 0)])
    jetty(k, 22.4, 39.6, F3, .4); storey(k, 22.4, 39.6, F3 + .1, F4 + .2, .15, [(25, 13.2, 1.2, 1.7, 0), (28.6, 13.2, 1.2, 1.7, 0), (33.4, 13.2, 1.2, 1.7, 0), (37, 13.2, 1.2, 1.7, 0)])
    roofing(k, (22.3, -.3, 15.5), (39.7, -.3, 15.5), (39.7, 8, 22.2), (22.3, 8, 22.2))
    for x in (27, 35): gable(k, x - 2.5, x + 2.5, 15.9, .2, 3.4, 5, (2.6, .9))
    # 5  the entrance: two stone towers, a timber middle and a great gable
    for s, a, b in ((-1, 39.6, 43.0), (1, 48.8, 52.4)):
        k.prism(S, [(a, 2), (a, -.35), (a + .5, -.75), (b - .5, -.75), (b, -.35), (b, 2)], (BASE, 11.9), skip='bottom')
        for z, h in ((1.6, 1.4), (5.3, 1.7), (9.0, 1.5)): casement(k, (a + b) / 2, z, 1.6, h, -.75)
        if k.lod < 2: k.box(S, (a - .08, b + .08), (-.9, 0), (4.3, 4.6), bevel=.05, skip='back'); k.box(S, (a - .08, b + .08), (-.95, 0), (11.6, 12.0), bevel=.05, skip='back')
    with k.shade(.5): k.plate(SH, rect(5.8, 4.2, 45.9, .4), y=.6)
    k.box(S, (43, 48.8), (-.1, .8), (BASE, .35), skip='bottom')
    for x in (43.2, 44.6, 47.2, 48.6): beam(k, (x - .13, x + .13), (.2, .6), (.3, 4.2), skip='back top bottom')
    roofing(k, (42.7, -1.6, 4.1), (49.1, -1.6, 4.1), (49.1, .4, 5.3), (42.7, .4, 5.3)); beam(k, (42.8, 49), (-1.6, .4), (3.95, 4.12), skip='')
    storey(k, 43, 48.8, 5.2, 7.7, .4, [(45.9, 5.6, 2.9, 1.7, 0), (43.7, 5.6, .8, 1.7, 0), (48.1, 5.6, .8, 1.7, 0)])
    beam(k, (43, 48.8), (.15, .5), (7.7, 8.9))
    if not k.lod:
        with k.shade(1): k.text('clock-face', 'LIBERTY', 45.9, 7.9, .75, .08, .14)
    storey(k, 43, 48.8, 8.9, 12, .4, [(45.9, 9.5, 4.8, 1.9, 0)])
    jetty(k, 39.6, 52.4, 12.0, -.6); storey(k, 39.6, 52.4, 12.2, 15.6, -.85, [(43, 13, 2.2, 1.7, .6), (49, 13, 2.2, 1.7, .6)]); gable(k, 39.6, 52.4, 15.6, -1.1, 7.0, 13, (3.0, 1.2))
    # 6  Cafe front with its balustrade
    shopfront(k, 52.4, 61.2, .1); storey(k, 52.4, 61.2, 5.1, F2, .7, [(54.6, 6.0, 2.4, 1.9, 0), (59, 6.0, 2.4, 1.9, 0)]); storey(k, 52.4, 61.2, F2, F3, .7, [(56.8, 9.8, 2.6, 1.7, .5), (53.8, 9.8, .9, 1.6, 0), (59.8, 9.8, .9, 1.6, 0)]); storey(k, 52.4, 61.2, F3, 14.6, .5, [(54.6, 12.9, 1.8, 1.2, 0), (59, 12.9, 1.8, 1.2, 0)]); roofing(k, (52.3, 0, 14.5), (61.3, 0, 14.5), (61.3, 8, 21.5), (52.3, 8, 21.5))
    # 7  two gables with stacked oriels, then the Kingly Street corner
    for a, b, h in ((61.2, 68.2, 5.0), (68.2, 73.6, 4.2)):
        c = (a + b) / 2; shopfront(k, a, b, 0, balcony=False); jetty(k, a, b, 5.0, 0); storey(k, a, b, 5.2, F2, -.3, [(c, 6.2, 2.5, 1.9, .5)]); jetty(k, a, b, F2, -.3); storey(k, a, b, F2 + .2, F3, -.5, [(c, 9.7, 2.5, 1.8, .6)]); storey(k, a, b, F3, F4, -.5, [(c, 13, 2.5, 1.7, .6 if b < 70 else 0)], brace=True); gable(k, a, b, F4, -.75, h + 1, 12, (1.8, .9))
    shopfront(k, 73.6, 76.6, .9); storey(k, 73.6, 76.6, 5.1, 13.6, 1.6, [(75.1, 6.2, 1.8, 1.7, 0), (75.1, 9.8, 1.8, 1.7, 0)])
    for x, y in ((24, 6.5), (43, 9), (59, 7), (8, 9)):    # moulded brick chimneys
        for i in range(4):
            with k.at(x + i * .85, y, 0): k.lathe('brick-red', [(.42, 17), (.42, 24.2), (.62, 24.6), (.62, 24.9), (.45, 25.1), (.55, 25.6), (.3, 25.7)], n=k.pick(8, 6, 4))
        k.box('brick-red', (x - .6, x + 3.2), (y - .6, y + .6), (15, 21.8), skip='bottom')


def side(k, w, gables, bridge=False):
    """An end wall: gables in a row with oriels."""
    x = 0.
    for i, g in enumerate(gables):
        a, b = x, x + g; c = (a + b) / 2; x = b; q = min(2.6, g * .42)
        shopfront(k, a, b, 0, balcony=False); jetty(k, a, b, 5.0, 0); storey(k, a, b, 5.2, 8.7, -.3, [(c, 6.2, q, 1.9, .5)], brace=g > 7); jetty(k, a, b, 8.7, -.3); storey(k, a, b, 8.9, 12.2, -.5, [(c, 9.8, q, 1.8, 0)]); storey(k, a, b, 12.2, 15.5, -.5, [(c, 13, q, 1.7, 0 if i else .6)], brace=True); gable(k, a, b, 15.5, -.75, g * .68, 10, (min(2, g * .3), 1.0))


def build(k):
    r = site.outline('w48180840')
    k.prism(W_, offset(r, -1.9), (BASE, 15.3), skip='bottom'); k.prism('lead', offset(r, -5), (15, 19.4), skip='bottom'); 
    with k.label('front'), k.on(E, W): front(k)
    with k.label('east'), k.on((47.0, 24.9), (39.7, 40)): side(k, 16.8, (6.4, 10.3))
    with k.on((37, 11.8), (47.5, 17.5)): shopfront(k, 0, 11.9, 0, balcony=False); storey(k, 0, 11.9, 5.0, 8.7, 0, [(3, 6, 2, 1.7, 0), (8.5, 6, 2, 1.7, 0)]); storey(k, 0, 11.9, 8.7, 15.4, 0, [(3, 9.8, 2, 1.7, 0), (8.5, 9.8, 2, 1.7, 0), (3, 13, 2, 1.5, 0), (8.5, 13, 2, 1.5, 0)])
    with k.on((47.5, 17.5), (47.0, 24.9)): storey(k, 0, 7.4, .3, 15.4, 0, [(3.7, 6, 2, 1.7, 0), (3.7, 9.8, 2, 1.7, 0)])
    with k.label('kingly'), k.on((-30.3, 3.6), (-12.4, -21.9)):
        side(k, 31, (9.0, 7.4)); shopfront(k, 16.4, 31, 0, balcony=False)
        for z0, z1 in ((5.0, 8.7), (8.7, 12.2), (12.2, 15.4)): storey(k, 16.4, 31, z0, z1, 0, [(x, z0 + 1.0, 2.2, 1.7, 0) for x in (19.4, 24, 28.6)])
        roofing(k, (16, -.4, 15.4), (31.2, -.4, 15.4), (31.2, 7, 20.4), (16, 7, 20.4))
    with k.on((-12.4, -21.9), (37, 11.8)):    # the back, white glazed brick
        k.plate('brick-glazed', rect(59.8, 15.4 - BASE, 29.9, BASE), y=.3)
        if k.lod < 2:
            for i in range(14):
                for z in (1.2, 5.6, 9.4, 12.6): casement(k, 3 + i * 4.1, z, 2.0, 1.8, .3)
    # The bridge: a stone arch over Kingly Street, the clock with Saint George and the dragon, a timber storey and a gable.
    a, b = np.array((-29.6, 6.6)), np.array((-37.6, .2)); w = float(np.hypot(*(b - a)))
    with k.label('bridge'), k.on(a, b):
        for y, f in ((0, 0), (3.6, 180)):
            with (k.at(0, 0) if not f else k.at(w, y, yaw=180)):
                arch_ = [(w - .5, BASE), (w - .5, 3.6), *[(w / 2 + (w / 2 - .5) * cos(t), 3.6 + 2.2 * sin(t)) for t in np.linspace(0, pi, k.pick(16, 8, 4))[1:-1]], (.5, 3.6), (.5, BASE)]
                k.plate(S, [(0, BASE), (.5, BASE), *arch_[::-1][1:-1], (w - .5, BASE), (w, BASE), (w, 13.4), (0, 13.4)])
                for z in (6.6, 13.2): k.box(S, (0, w), (-.25, 0), (z, z + .3), bevel=.04, skip='back')
                casement(k, w / 2, 11.4, 3.6, 1.4, 0, .5)
                for s in (-1, 1): casement(k, w / 2 + s * 3.4, 8.2, 1.1, 1.6, 0)
                if not f:
                    k.box(S, (w / 2 - 1.4, w / 2 + 1.4), (-.5, 0), (6.9, 10.8), bevel=.06, skip='back')
                    with k.tint('#27426f'): k.extrude(P_, circle(.98, k.pick(28, 12, 8), w / 2, 8.2), (-.58, -.4))
                    k.trim('gilt', circle(.98, k.pick(28, 12, 8), w / 2, 8.2), [(0, 0), (0, .12), (.14, .12), (.14, 0)], -.5, closed=True)
                    for i in range(12):
                        t = radians(30 * i); k.box('gilt', (w / 2 + .76 * sin(t) - .05, w / 2 + .76 * sin(t) + .05), (-.62 - k.air, -.57), (8.2 + .76 * cos(t) - .1, 8.2 + .76 * cos(t) + .1), skip='back')
                    with k.at(w / 2, 0, 8.2): k.hands('kingly', .5, .78, 'gilt', y=-.64, gap=.05)
                    with k.shade(.3): k.plate('iron-black', arch(2.0, 1.2, n=k.pick(8, 4, 2), x=w / 2, z=9.4), y=-.5 - k.air)
                    if k.lod < 2:
                        for s, c in ((-1, 'gilt'), (1, 'copper-green')): k.ball(c, .26, w / 2 + s * .4, -.6, 9.75, n=6); k.tube(c, [(w / 2 + s * .65, -.6, 9.45), (w / 2 + s * .4, -.62, 9.8), (w / 2 + s * .12, -.66, 10.05)], .08, n=5)
                storey(k, 0, w, 13.4, 16.2, 0, [(w / 2, 14.2, 3.4, 1.3, 0)], brace=True)
        gable(k, 1.2, w - 1.2, 16.2, -.25, 5.2, 4.2, (1.8, .9)); k.box(S, (0, w), (0, 3.6), (13, 13.5), skip=''); k.box(S, (0, .5), (0, 3.6), (BASE, 13), skip='bottom'); k.box(S, (w - .5, w), (0, 3.6), (BASE, 13), skip='bottom')
        with k.shade(.5): k.floor(S, [(.4, 0), (w - .4, 0), (w - .4, 3.6), (.4, 3.6)], z=5.9, down=True)
        k.flood(w / 2, -2.4, 6, (w / 2, 0, 10), 2900, 700)
    with k.on(E, W):
        k.flood(41.3, -2.6, 4.9, (41.3, -.6, 11), 2900, 900); k.flood(50.6, -2.6, 4.9, (50.6, -.6, 11), 2900, 900); k.flood(45.9, -2.8, 5.6, (45.9, 0, 13), 2900, 900)
        for x in (4.7, 17.9, 64.7, 70.9): k.flood(x, -3.4, 5.3, (x, -.4, 13), 2900, 1300)
        for x in (26, 31, 36, 56.8): k.flood(x, -2.2, 5.6, (x, .6, 12), 2900, 900)


export(site, build, 'The Tudor building and the bridge with the clock. The stone half on Regent Street stays with the street builder.')
