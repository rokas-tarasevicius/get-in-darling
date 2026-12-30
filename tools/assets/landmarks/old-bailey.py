"""The Old Bailey, E. W. Mountford, 1907, with the extension of 1972 to its south, OSGB r19248252. The frame is turned -8 degrees: x east,
y north along the street called Old Bailey, z 0 the pavement at the corner of Newgate Street (14.8 m). Plan and dome heights from the map's
3D parts and the laser: cornice 17.5, square base of the dome 28, colonnade 38, dome 50, Lady Justice's crown 64.7 m. Bays from a
photograph of 2009 and street views of June 2025: rusticated base to 6.6 with arches, giant order from 7.6 to 15.4."""
from lib import *
from gothic import *
from mass import *

YAW = -8.
site = Site('old-bailey', 'Old Bailey', 531850, 181340, y=14.8, radius=95, replaces=['r19248252'])
RING = turned(site.outline('r19248252'), YAW)
S, G, I, L_ = 'stone-portland', 'glass-window', 'iron-black', 'lead'
LOW, Z1, Z2, Z3, Z4 = -6., 6.6, 15.5, 17.6, 19.0
DX, DY = -44.3, 9.2


def base_bay(k, w, door=False):
    """The dark rusticated ground storey: an arch with a square window, a carved keystone, a half-moon light."""
    with k.soot(.55), k.stain('#8d857a'):
        o = Window(0, .9, 1.9, 4.6, 'round', reveal=.5, fill=S, frame=None, bars=(1, 1))
        bay(k, S, w, (LOW, Z1), [o] if k.lod < 2 else [], (.3, Z1 - .2), step=.58, wide=.09, deep=True, block=1.25); voussoirs(k, S, 0, 4.55, .95, .95, 9, .1)
        yy = .5 if k.lod < 2 else 0
        k.plate(G, rect(1.35, 1.9, 0, 1.1) if not door else rect(1.6, 3.0, 0, .1), y=yy - k.air, win=31); k.plate(G, [(p, 4.6 + q) for p, q in head_curve(1.75, 'round', .87, k.pick(8, 4, 2))[0]], y=yy - k.air, win=32)
        if k.lod == 0: k.extrude(S, [(-.35, 3.2), (.35, 3.2), (.55, 4.4), (-.55, 4.4)], (.1, .5), skip='back'); k.box(S, (-.8, .8), (.25, .5), (4.1, 4.5), bevel=.05, skip='back'); k.box(S, (-.32, .32), (-.35, .1), (5.4, Z1 + .1), bevel=.06, skip='back')


def upper_bay(k, w, col=None, wide=1.35):
    """Two floors of tall windows framed in banded stone, between giant pilasters or columns."""
    bay(k, S, w, (Z1, Z2), [Window(0, 8.1, wide, 2.9, reveal=.35, frame='paint', tint='#23272a', bars=(2, 4), bar=.05), Window(0, 12.3, wide, 2.2, reveal=.35, frame='paint', tint='#23272a', bars=(2, 3), bar=.05)], (7.5, 15.2), step=.55, wide=.045, deep=True)
    if k.lod: return
    for s in (-1, 1):
        for z in np.arange(8.1, 14.4, .72): k.box(S, (s * (wide / 2 + .22) - .2, s * (wide / 2 + .22) + .2), (-.16, .02), (z, z + .42), skip='back')
    k.box(S, (-wide / 2 - .45, wide / 2 + .45), (-.28, .02), (11.05, 11.4), skip='back'); k.box(S, (-.2, .2), (-.3, .02), (10.6, 11.3), skip='back'); k.box(S, (-wide / 2 - .3, wide / 2 + .3), (-.2, .02), (14.5, 14.75), skip='back')


def crown(k, L, z0=Z2, balustrade=True, ends=0.):
    a, b = -ends, L + ends
    k.box(S, (a, b), (-.35, .2), (z0, z0 + .9), skip='back'); k.box(S, (a - ends * .6, b + ends * .6), (-1.25, .2), (z0 + 1.45, Z3), skip='back'); k.box(S, (a, b), (-.7, .2), (z0 + .9, z0 + 1.45), skip='back' if not k.lod else 'back left right')
    if k.lod == 0:
        n = round((b - a) / .6)
        with k.piece() as p: k.box(S, (-.14, .14), (-1.12, -.65), (z0 + 1.2, z0 + 1.45), skip='back top')
        k.stamp(p, [(a + (b - a) * (i + .5) / n,) for i in range(n)])
    if balustrade: parapet(k, S, b - a, Z3, Z4 - Z3, 4.2, .42, y=-.1, at=a)
    k.box(S, (a, b), (-.55, .2), (Z1 - .15, Z1 + .75), skip='back')


def order(k, xs, y=-.45, r=.52, flat=False):
    with k.piece() as p:
        if k.lod == 2 or flat: k.box(S, (-r, r), (-.22 if flat else -r, .3 if flat else r), (Z1 + .75, Z2), skip='back top bottom')
        else: k.giant(S, Z2 - Z1 - .75, r, 0, 0, Z1 + .75, order='ionic')
        if flat and k.lod < 2: k.box(S, (-r - .12, r + .12), (-.36, .3), (Z2 - .6, Z2), skip='back')
    k.stamp(p, [(x, 0 if flat else y) for x in xs])


def north(k):
    """Newgate Street: eleven bays on a slow curve, columns in front of the middle seven."""
    P = [(-10.9, 37.2), (-14.8, 37.6), (-24.1, 39.5), (-30.8, 40.0), (-41.0, 39.8), (-50.2, 38.5), (-54.1, 38.4)]; kinds = [('e', 1), ('w', 2), ('c', 2), ('c', 3), ('c', 2), ('e', 1)]
    for (a, b), (kind, n) in zip(zip(P, P[1:]), kinds):
        with k.on(a, b):
            L = float(np.hypot(b[0] - a[0], b[1] - a[1])); w = L / n
            for i in range(n):
                with k.at(w * (i + .5)): base_bay(k, w); upper_bay(k, w)
            if kind == 'c': order(k, [w * i for i in range(n)] + ([L] if b[0] < -45 else []))
            else: order(k, [.5, L - .5] if n == 1 else [w * i for i in range(n + 1)], flat=True)
            crown(k, L)


def west(k):
    """The street called Old Bailey: a gabled bay either side of the dome, the great door between them, plain ends."""
    a, b = (-54.15, 38.4), (-55.7, -28.0); full = float(np.hypot(b[0] - a[0], b[1] - a[1]))
    with k.on(a, b):
        Y = lambda y: (38.4 - y) / 66.4 * full
        def run(y0, y1, n, flat=True):
            x0, x1 = Y(y0), Y(y1); w = (x1 - x0) / n
            for i in range(n):
                with k.at(x0 + w * (i + .5)): base_bay(k, w); upper_bay(k, w)
            order(k, [x0 + w * i for i in range(n + 1)], flat=True)
            with k.at(x0): crown(k, x1 - x0)
        run(38.4, 26.0, 3); run(-8.2, -28, 5)
        for y0, y1 in ((26.0, 17.4), (.8, -8.2)):      # bays with a pediment on coupled columns
            x0, x1 = Y(y0), Y(y1); L = x1 - x0; m = (x0 + x1) / 2
            with k.at(m): base_bay(k, L); upper_bay(k, L, wide=2.0)
            k.box(S, (x0 + .2, x1 - .2), (-1.15, .1), (LOW, Z1 + .6), skip='back bottom') if False else None
            for s in (-1, 1):
                with k.soot(.55), k.stain('#8d857a'): k.box(S, (m + s * 3.2 - 1.15, m + s * 3.2 + 1.15), (-1.2, .1), (LOW, Z1), bevel=.05, skip='back bottom')
            order(k, [m - 3.75, m - 2.6, m + 2.6, m + 3.75], y=-.62)
            k.box(S, (x0 + .1, x1 - .1), (-1.4, .1), (Z1 - .1, Z1 + .75), skip='back'); k.box(S, (x0 + .2, x1 - .2), (-1.3, .3), (Z2, Z2 + 1.45), skip='back'); k.box(S, (x0 - .5, x1 + .5), (-2.1, .3), (Z2 + 1.45, Z3), skip='back')
            k.extrude(S, [(x0 - .3, Z3), (x1 + .3, Z3), (m, Z3 + 2.9)], (-1.3, 7), skip='back')
            k.trim(S, [(x1 + .5, Z3), (m, Z3 + 3.15), (x0 - .5, Z3)], [(-.4, -7), (-.4, .1), (0, .8), (.12, .8), (.12, -7)], -1.3)
        # the middle: three tall recesses behind columns over the great door
        x0, x1 = Y(17.4), Y(.8); L = x1 - x0; m = (x0 + x1) / 2; w = L / 5
        for i in range(5):
            with k.at(x0 + w * (i + .5)): base_bay(k, w, door=i == 2) if i != 2 else None
        with k.at(m), k.soot(.6), k.stain('#8d857a'):
            hole = Window(0, LOW + .1, 2.5, 5.2 - LOW, 'round', reveal=1.2, fill='timber', frame=None, bars=(1, 1))
            if k.lod == 2: k.plate(S, [(-w / 2, LOW), (w / 2, LOW), (w / 2, Z1), (-w / 2, Z1)]); k.plate('timber', arch(2.5, 5.2, 'round', None, 2, 0, 0), y=-k.air)
            else: k.wall(S, [(-w / 2, LOW), (w / 2, LOW), (w / 2, Z1), (-w / 2, Z1)], [hole]); voussoirs(k, S, 0, 4.05, 1.25, 1.1, 9, .16)
        if k.lod < 2:
            k.extrude(S, [(m - 2.6, Z1 - .5), (m + 2.6, Z1 - .5)] + [(m + p, Z1 - .5 + q) for p, q in head_curve(5.2, 'segment', 1.3, 8)[0]][1:-1], (-1.0, .1), skip='back')
            for s, h in ((-1.6, 1.5), (0, 2.1), (1.6, 1.5)): figure(k, S, m + s, -.7, Z1 + .4 + (.5 if not s else 0), h, .5)
        with k.at(0, 1.5):
            for i in range(5):
                with k.at(x0 + w * (i + .5)): upper_bay(k, w)
        for x in (x0, x1): k.box(S, (x - .02 - (.6 if x == x1 else 0), x + .02 + (.6 if x == x0 else 0)), (0, 1.6), (Z1, Z2), skip='back')
        k.floor(S, [(x0, 0), (x1, 0), (x1, 1.5), (x0, 1.5)], z=Z1 + .75); order(k, [x0 + w * i for i in range(1, 5)] + [x0 + .55, x1 - .55], y=.2)
        with k.at(x0): crown(k, L)
        for x in (Y(34), Y(30), Y(21.7), Y(14), Y(4), Y(-3.7), Y(-12), Y(-18), Y(-24)): k.flood(x, -2.6, 1.3, (x, -.2, 11), 3000, 3200)


def dome(k):
    """Stone drum on a square base, coupled columns on its diagonals, green dome, lantern, the gilt lady with sword and scales."""
    with k.at(DX, DY):
        r = 8.3; ring = [(r, -5.2), (r, 5.2), (5.2, r), (-5.2, r), (-r, 5.2), (-r, -5.2), (-5.2, -r), (5.2, -r)]
        k.prism(S, ring, (LOW, 26.9), skip='bottom'); k.prism(S, offset(ring, .55), (26.9, 27.6), skip=''); k.prism(S, offset(ring, -.4), (27.6, 28.6), skip='bottom')
        if k.lod < 2: k.prism(S, offset(ring, .22), (21.6, 22.3), skip='')
        n = k.pick(40, 16, 8)
        k.lathe(S, [(5.35, 28), (5.35, 36)], n=n)
        # openings between the columns
        with k.piece() as p:
            with k.shade(.32): k.plate(G, arch(1.5, 4.8, 'round', None, k.pick(8, 3, 1), 0, 29.6), y=-5.36 - k.air, win=61)
        k.stamp(p, [(0, 0, 0, a) for a in (0, 90, 180, 270)] + ([(0, 0, 0, a + d) for a in (0, 90, 180, 270) for d in (-22, 22)] if k.lod < 2 else []))
        with k.piece() as p:
            if k.lod == 2: k.box(S, (-.42, .42), (-.42, .42), (28.6, 36), skip='top bottom back')
            else: k.giant(S, 7.4, .42, 0, 0, 28.6, order='ionic')
        ring16 = [a for a in range(0, 360, 15) if a % 90 not in (0,)] if k.lod < 2 else range(15, 360, 30)
        k.stamp(p, [place(6.55 * cos(radians(a)), 6.55 * sin(radians(a)), 0, a + 90) for a in ring16])
        with k.piece() as p: k.box(S, (-1.35, 1.35), (-8.0, -5.2), (28.4, 29.3), skip='back bottom'); k.box(S, (-1.45, 1.45), (-8.15, -5.2), (36, 38.2), skip='back'); [k.lathe(S, [(.42, 29.3), (.36, 36)], s * .85, -7.4, n=k.pick(12, 6, 4)) for s in (-1, 1)]
        k.stamp(p, [(0, 0, 0, a) for a in (45, 135, 225, 315)])
        for z0, z1, q in ((36, 37.2, 6.95), (37.2, 37.8, 7.6), (37.8, 38.6, 6.9)): k.prism(S, circle(q, n), (z0, z1), skip='')
        if k.lod == 0:
            with k.piece() as p: k.lathe(S, [(.07, 38.6), (.12, 38.9), (.05, 39.3), (.09, 39.45)], n=4)
            k.stamp(p, [(6.6 * cos(a), 6.6 * sin(a)) for a in np.linspace(0, 2 * pi, 84, endpoint=False)]); k.lathe(S, [(6.45, 39.45), (6.75, 39.45), (6.75, 39.7), (6.45, 39.7)], n=n)
        elif k.lod == 1: k.lathe(S, [(6.6, 38.6), (6.7, 39.7), (6.4, 39.7)], n=n)
        k.lathe(S, [(5.6, 38.6), (5.6, 42.2), (6.0, 42.5), (6.0, 43.0), (5.3, 43.2)], n=n)
        with k.piece() as p:
            with k.shade(.35): k.plate(G, rect(.8, 1.3, 0, 40), y=-5.62 - k.air, win=62)
            if k.lod < 2: k.box(S, (.95, 1.55), (-6.5, -5.5), (38.6, 41.2), skip='back bottom', bevel=.1)
        k.stamp(p, [(0, 0, 0, a) for a in range(0, 360, k.pick(30, 30, 90))])
        k.dome('copper-green', 5.25, 7.2, z=43.1, ribs=k.pick(16, 8, 0), rib=(.26, .12))
        k.lathe(S, [(1.75, 49.6), (1.9, 50.1), (1.9, 50.6), (1.3, 50.7), (1.25, 54.2), (1.75, 54.5), (1.75, 54.9), (1.0, 55.1), (.75, 56.4), (1.0, 56.8), (.6, 57.6), (.45, 58.7)], n=k.pick(16, 8, 5))
        if k.lod < 2:
            with k.piece() as p: k.box(S, (-.2, .2), (-1.75, -1.2), (50.6, 54.3), skip='bottom'); k.lathe(S, [(.18, 54.9), (.22, 55.4), (0, 56.1)], 0, -1.5, n=4)
            k.stamp(p, [(0, 0, 0, a) for a in range(0, 360, 45)])
            with k.piece() as p, k.shade(.25): k.plate('stone-dark', arch(.5, 2.8, 'round', None, 3, 0, 51), y=-1.27 - k.air)
            k.stamp(p, [(0, 0, 0, a + 22.5) for a in range(0, 360, 45)])
        # Justice looks west, the sword in her right hand to the north, the scales to the south.
        g = 'gilt'; m = k.pick(12, 7, 5); k.ball(g, .75, 0, 0, 59.3, n=m)
        k.lathe(g, [(.5, 60.0), (.42, 60.9), (.34, 61.9), (.4, 62.5), (.36, 63.0), (.14, 63.25), (.2, 63.45), (.2, 63.75), (.1, 63.9), (0, 63.95)], n=m)
        k.tube(g, [(0, .3, 62.95), (0, 1.0, 63.05), (0, 1.75, 63.1)], [.14, .1, .07], n=k.pick(6, 4, 3)); k.tube(g, [(0, -.3, 62.95), (0, -1.0, 63.05), (0, -1.75, 63.1)], [.14, .1, .07], n=k.pick(6, 4, 3))
        k.box(g, (-.03, .03), (1.72, 1.82), (62.8, 65.2)); k.box(g, (-.05, .05), (1.5, 2.04), (63.25, 63.35))
        if k.lod < 2:
            k.box(g, (-.03, .03), (-2.3, -1.2), (62.95, 63.02))
            for y in (-2.25, -1.25): k.tube(g, [(0, y, 63), (0, y, 62.2)], .015, n=3); k.lathe(g, [(0, 62.08), (.24, 62.2), (.22, 62.2)], 0, y, n=k.pick(8, 5, 4))
            with k.piece() as p: k.lathe(g, [(.03, 0), (0, .35)], n=3)
            k.stamp(p, [place(.1 * cos(a), .1 * sin(a), 63.8, degrees(a) + 90, 1, 25) for a in np.linspace(0, 2 * pi, 7, endpoint=False)])
        for a in (45, 135, 225, 315): k.flood(7.4 * cos(radians(a)), 7.4 * sin(radians(a)), 39.9, (2.5 * cos(radians(a)), 2.5 * sin(radians(a)), 50), 3200, 2600)
        for a in (0, 90, 180, 270): k.flood(9.6 * cos(radians(a)), 9.6 * sin(radians(a)), 23.4, (5 * cos(radians(a)), 5 * sin(radians(a)), 33), 3000, 4200)
        k.flood(-3.6, 0, 50, (0, 0, 61), 3300, 3000)


def extension(k):
    """McMorran and Whitby's extension of 1972, taller than the old court: a plain ashlar wall with tall round-headed recesses, a row of slots and a gallery of arches under the coping."""
    a, b = (-55.7, -28.0), (-56.5, -78.9); L = 51.; top = 28.2; n = 6; w = L / n
    with k.on(a, b):
        ring = [(-w / 2, LOW), (w / 2, LOW), (w / 2, top - .5), (-w / 2, top - .5)]; tall = Window(0, .6, 1.5, 16.4, 'round', reveal=.6, fill=None, frame=None, bars=(1, 1)); ups = [Window(s * w / 4, 22.3, 1.9, 4.7, 'round', reveal=.55, fill=None, frame=None, bars=(1, 1)) for s in (-1, 1)]
        with k.piece() as p:
            if k.lod < 2: bay(k, S, w, (LOW, top - .5), [tall, *ups], (1.2, 21.5), step=.9, wide=.03, deep=True, block=1.7)
            else:
                k.plate(S, ring)
                with k.shade(.4): [k.plate(S, arch(o.w, o.h, 'round', None, 2, o.x, o.z), y=-k.air) for o in (tall, *ups)]
            if k.lod < 2:
                for o in (tall, *ups): k.plate(S, rect(o.w + .3, o.h + .2, o.x, o.z - .1), y=o.reveal)
                for z, h in ((1.4, 3.0), (6.6, 2.6), (11.4, 2.6)): k.box(S, (-.75, .75), (.2, .6), (z - .5, z), skip='back left right'); k.plate(G, rect(1.0, h, 0, z), y=.6 - k.air, win=int(z * 7))
                for o in ups: k.plate(G, rect(1.3, 3.0, o.x, o.z + .5), y=.55 - k.air, win=int(o.x * 9 + 60))
                with k.shade(.25): [k.plate('stone-dark', rect(.3, .95, (i - 3.5) * w / 8, 19.6), y=-k.air) for i in range(8)]
                for s in (-1, 1): k.box(S, (s * 1.1 - .22, s * 1.1 + .22), (-.28, .02), (LOW, 16.2), skip='back bottom')
        k.stamp(p, [(w * (i + .5),) for i in range(n)])
        k.box(S, (0, L), (-.22, .5), (21.35, 21.75), skip='back'); k.box(S, (-.1, L + .1), (-.3, .8), (top - .5, top), skip='bottom')
    k.box(S, (-55.1, -27.0), (-78.7, -26.4), (LOW, 27.6), skip='bottom'); k.box(S, (-55.7, -54), (-26.8, -26.4), (LOW, top), skip='bottom'); k.box(S, (-56.3, -55), (-78.85, -78.2), (LOW, top), skip='bottom'); k.box(S, (-28, -18.8), (-78.6, -28), (LOW, 23), skip='bottom')
    house(k, S, L_, (-54.6, -27.2), (-71, -27), 27.6, 27.7, 34.2, 'y', (0, 0), slates='#c9c6bb')


def build(k):
    level(k)
    with k.at(yaw=YAW):
        with k.label('masses'):
            k.box(S, (-53.5, -18.7), (-28, 26.0), (LOW, Z3 - .2), skip='bottom') if k.lod == 2 else None
            if k.lod < 2:
                k.box(S, (-52.4, -18.7), (.9, 17.3), (LOW, Z3 - .1), skip='bottom'); k.box(S, (-53.6, -18.7), (-28, .9), (LOW, Z3 - .1), skip='bottom'); k.box(S, (-53.5, -18.7), (17.3, 30), (LOW, Z3 - .1), skip='bottom')
            k.prism(S, [(-53.6, 26), (-18.4, 26), (-18.4, 29.8), (-12.7, 31), (-11.3, 36.6), (-14.9, 37.0), (-24.2, 38.9), (-30.8, 39.4), (-41, 39.2), (-50.1, 37.9), (-53.6, 37.9)], (LOW, Z3 - .1), skip='bottom')
            for x, y, e, r, ax in (((-43, -25), (24, 36), 19, 22, 'x'), ((-45, -26), (-21, -6), 19, 22, 'y'), ((-39, -26), (15, 24), 17.5, 19.5, 'y'), ((-39, -26), (-6, 3), 17.5, 19.5, 'y')): house(k, S, L_, x, y, Z3 - .2, e, r, ax, (3, 3))
            for x, y in ((-20, 24), (-20, -10), (-20, 8)): stack(k, S, x, y, Z3 - .2, 1.2, 3, 5)
        with k.label('north'): north(k)
        with k.label('west'): west(k)
        with k.label('dome'): dome(k)
        with k.label('extension'): extension(k)
        # the plain backs to the yards
        for a, b, n in (((-18.2, -23.9), (-18.1, 29), 14), ((-16.9, 30.1), (-10.7, 37), 2)):
            with k.on(a, b): L = float(np.hypot(b[0] - a[0], b[1] - a[1])); front(k, 'brick-glazed', L, (LOW, Z3 - .3), n, [Window(0, z, 1.3, 2.1, reveal=.25, frame=None, bars=(1, 1)) for z in (2, 6.4, 10.6, 14)], plain=k.lod > 0)
        for x in (-49, -37, -27, -17): k.flood(x, 43.6, 1.9, (x, 39.5, 11), 3000, 3400)


export(site, build, "Pomeroy's figures over the door are three blocked-out shapes. [exempt laser: the scan stands 1.75 m east of the map here] [exempt ground: Old Bailey falls 6 m to Ludgate Hill]")
