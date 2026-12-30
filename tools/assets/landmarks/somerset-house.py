"""Somerset House, William Chambers, 1776 to 1801, with Robert Smirke's east side and James Pennethorne's New Wing of 1856, OSGB r23096607
and the Strand block w372841787. The frame is turned 26 degrees: x runs east along the Strand, y north, z 0 is the Strand pavement (15.2 m).
The river terrace stands on an arcade 10.7 m high from the Embankment. Laser: Strand block 24 to its attic, ranges 18.5 to their parapets.
Bays and storeys from street views of 2023 and 2025: rusticated ground floor to 6.0, giant order 6.9 to 14.6, cornice 16.2."""
from lib import *
from gothic import *
from mass import *

YAW = 26.
site = Site('somerset-house', 'Somerset House', 530736, 180791, y=15.2, radius=130, replaces=['r23096607', 'w372841787', 'w60368357'])
S, G, L_, I = 'stone-portland', 'glass-window', 'lead', 'iron-black'
EMB, DEEP = -10.7, -13.5
Z1, Z2, Z3, TOP = 6.0, 14.6, 16.2, 19.2
FR = dict(frame='paint', tint='#e9e7df', bar=.05)


def pane(x, z, w, h, head='flat', bars=(2, 3), **kw):
    return Window(x, z, w, h, head, reveal=.3, bars=bars, **{**FR, **kw})


def cap(k, w, x, z, rise=.55, out=.3, tri=True):
    """A pediment or a flat hood over a window w wide."""
    k.box(S, (x - w / 2 - .3, x + w / 2 + .3), (-out, .02), (z, z + .22), skip='back' if not k.lod else 'back left right')
    if tri: k.extrude(S, [(x - w / 2 - .32, z + .22), (x + w / 2 + .32, z + .22), (x, z + .22 + rise)], (-out * .9, .02), skip='back')


def storeys(k, w, court=False, order=False, var=0, arch_w=1.5, base=-3., mid=None):
    """One ordinary bay: an arched window in rustication, a tall one, a square one, an attic."""
    if court: arch_w = 1.4
    low = [pane(0, 1.2, arch_w, 3.7, 'round', bars=(2, 2))]
    up = [pane(0, 7.5, 1.3, 2.75), pane(0, 12.0, 1.25, 1.9)]; attic = [] if order else [pane(0, 17.0, 1.1, 1.35, bars=(2, 2))]
    if court: low, up, attic = ([replace(o, frame=None) for o in q] for q in (low, up, attic))
    bay(k, S, w, (base, Z1), low, () if court else (.4, Z1 - .3), step=.62, block=1.15); bay(k, S, w, (Z1, TOP if not order else Z2 + .2), up + attic, () if order or court else (Z1 + .8, Z2 - .4))
    if k.lod < 2:
        if not court: voussoirs(k, S, 0, 1.2 + 3.7 - arch_w / 2, arch_w / 2, .75, 9)
        if order: cap(k, 1.3, 0, 10.45, tri=var % 2 == 0)
        elif not k.lod: k.box(S, (-.85, .85), (-.12, .02), (7.28, 7.5), skip='back')


def lines(k, L, cornice=True, attic=True, ends=''):
    """String courses, cornice and parapet along a front."""
    sk = 'back left right' if k.lod or not ends else 'back'
    k.box(S, (0, L), (-.14, .1), (Z1 - .1, Z1 + .5), skip=sk)
    if attic == 'top': return
    k.box(S, (0, L), (-.75, .1), (Z3 - .55, Z3), skip=sk)
    if k.lod < 2:
        k.box(S, (0, L), (-.4, .1), (Z3 - .85, Z3 - .55), skip=sk); k.box(S, (0, L), (-.12, .1), (Z2 + .1, Z2 + .45), skip=sk)
    if k.lod == 0:
        n = round(L / .7)
        with k.piece() as p: k.box(S, (-.11, .11), (-.68, -.38), (Z3 - .72, Z3 - .55), skip='back top')
        k.stamp(p, [(L * (i + .5) / n,) for i in range(n)])
    if attic: k.box(S, (0, L), (-.2, .5), (TOP - .3, TOP + .15), skip=sk)


def columns(k, xs, y=-.75, r=.5, far=False):
    with k.piece() as p:
        if k.lod == 2: k.box(S, (-r, r), (-r, r), (Z1 + .5, Z2), skip='back top bottom')
        elif k.lod == 1: k.lathe(S, [(r, Z1 + .5), (r * .84, Z2 - .95), (r * 1.4, Z2)], n=6)
        elif far: k.column(S, Z2 - Z1 - 1.4, r, 0, 0, Z1 + .5, order='plain', base=k.lod == 0); k.lathe(S, [(r * .84, Z2 - .95), (r * 1.25, Z2 - .1), (r * 1.4, Z2)], n=k.pick(8, 4, 4))
        else: k.giant(S, Z2 - Z1 - .5, r, 0, 0, Z1 + .5, order='corinthian')
    k.stamp(p, [(x, y) for x in xs])


def portico(k, L, n, attic=3.4, pediment=True, deep=1.7, statues=0, doors=False, far=False):
    """A projecting centre: arches below, a row of free Corinthian columns, an attic, and a pediment on it."""
    w = L / n
    for i in range(n):
        with k.at(w * (i + .5)):
            bay(k, S, w, (-3, Z1), [pane(0, 1.2 if not doors else 0, 1.7, 3.8 if not doors else 5.0, 'round', bars=(2, 2))], () if far else (.4, Z1 - .3), step=.62, block=1.15); voussoirs(k, S, 0, 4.15, .85, .8, 9)
    k.box(S, (0, L), (-.2, deep), (Z1, Z1 + .5), skip='back bottom')
    with k.at(0, deep):
        for i in range(n):
            with k.at(w * (i + .5)): bay(k, S, w, (Z1, Z2 + .2), [replace(o, frame=None if far else 'paint') for o in (pane(0, 7.5, 1.35, 2.75), pane(0, 12.0, 1.25, 1.9))]); cap(k, 1.35, 0, 10.45) if k.lod < (1 if far else 2) else None
    for s, x in ((-1, 0), (1, L)): k.box(S, (x - (.9 if s > 0 else 0), x + (.9 if s < 0 else 0)), (.0, deep + .1), (Z1, Z2 + .1), skip='back')
    columns(k, [.55, *([1.75] if n < 5 else []), *[w * i for i in range(1, n)], *([L - 1.75] if n < 5 else []), L - .55], y=.42, far=far)
    if k.lod == 0 and not far: parapet(k, S, L - 2.4, Z1 + .5, 1.0, w, .34, y=.42, at=1.2)
    k.box(S, (-.05, L + .05), (-.12, deep + .4), (Z2 + .05, Z3 - .5), skip='back'); k.box(S, (-.7, L + .7), (-.85, deep + .4), (Z3 - .5, Z3), skip='back')
    if k.lod == 0 and not far:
        m = round(L / .7)
        with k.piece() as p: k.box(S, (-.11, .11), (-.72, -.1), (Z3 - .7, Z3 - .5), skip='back top')
        k.stamp(p, [(L * (i + .5) / m,) for i in range(m)])
    if attic:
        z = Z3 + attic; k.box(S, (.4, L - .4), (.35, deep + 3), (Z3, z), skip='bottom'); k.box(S, (.0, L), (-.05, deep + 3), (z, z + .4))
        with k.at(0, .35): panes(k, [(w * (i + .5), Z3 + .9, 1.1, 1.5) for i in range(n)])
        if pediment:
            with k.at(L / 2): k.pediment(S, L, 2.9, z + .4, .6, .5, y=.1, deep=.3)
            k.poly(S, [(L, .3, z + .4), (L, 5, z + .4), (L / 2, 5, z + 3.3), (L / 2, .3, z + 3.3)]); k.poly(S, [(0, 5, z + .4), (0, .3, z + .4), (L / 2, .3, z + 3.3), (L / 2, 5, z + 3.3)]); k.poly(S, [(L, 5, z + .4), (0, 5, z + .4), (L / 2, 5, z + 3.3)])
        if statues and k.lod < 2:
            for x in np.linspace(1.2, L - 1.2, statues): figure(k, S, x, -.1, Z3, attic * .82, .38)
            figure(k, S, L / 2, .6, z + 3.2 if pediment else z + .4, 1.9, .45)


def range_front(k, L, n, order=False, court=False, attic=True, far=False, flat=False):
    """n plain bays."""
    w = L / n
    if k.lod == 2 or flat or k.lod and (court or far):
        k.plate(S, [(0, -3), (L, -3), (L, TOP), (0, TOP)]); e = 1 if k.lod < 2 else 3 if n < 12 else 6
        panes(k, [(w * (i + .5), z, 1.45, h) for i in range(0, n, e) for z, h in ((1.2, 3.6), (7.5, 2.7), (12, 1.9), (17, 1.3))]); lines(k, L); return
    with k.piece() as p: storeys(k, w, court or far, order)
    k.stamp(p, [(w * (i + .5),) for i in range(n)]); lines(k, L, attic=attic)


def strand(k):
    """Nine bays on the Strand: three open arches into the vestibule, half columns between tall windows, an attic with statues over the middle."""
    a, b = (47.2, 87.9), (6.3, 87.9); L = 40.9; n = 9; w = L / n
    with k.on(a, b):
        for i in range(n):
            with k.at(w * (i + .5)):
                if 3 <= i <= 5:
                    ring = [(-w / 2, -3), (w / 2, -3), (w / 2, Z1), (-w / 2, Z1)]; hole = Window(0, -.05, 2.75, 5.1, 'round', reveal=1.3, fill=None)
                    if k.lod == 2: k.plate(S, ring, [arch(2.75, 5.1, 'round', None, 2, 0, -.05)])
                    else: k.wall(S, ring, [hole])
                    voussoirs(k, S, 0, 3.65, 1.4, .95, 9)
                    if k.lod == 0:
                        with k.tint('#1d2c49'):
                            with k.piece() as p: k.box('iron-painted', (-.02, .02), (-.02, .02), (0, 2.9), skip='bottom')
                            k.stamp(p, [(-1.3 + .15 * j, 1.0) for j in range(18)]); [k.box('iron-painted', (-1.37, 1.37), (.97, 1.03), (z, z + .06)) for z in (.25, 1.5, 2.6)]
                else:
                    bay(k, S, w, (-3, Z1), [Window(0, .9, 2.5, 4.2, 'round', reveal=.35, fill='stone-portland', frame=None, bars=(1, 1))], (.4, Z1 - .3), step=.62, deep=True, block=1.2); voussoirs(k, S, 0, 3.85, 1.27, .9, 9)
                    with k.at(0, .35 if k.lod < 2 else 0): k.plate(G, rect(1.35, 2.6, 0, 1.3), y=-k.air, win=i * 9 + 4); cap(k, 1.35, 0, 4.0) if k.lod == 0 else None
                bay(k, S, w, (Z1, Z2 + .2), [pane(0, 7.7, 1.5, 3.0), pane(0, 12.1, 1.4, 1.7)], deep=True)
                if k.lod < 2: cap(k, 1.5, 0, 10.9, tri=i % 2 == 1)
                if k.lod == 0: parapet(k, S, 2.0, Z1 + .5, .95, 2.2, .3, .24, y=-.15, at=-1.0)
        with k.piece() as p: k.giant(S, Z2 - Z1 - .5, .52, 0, 0, Z1 + .5, order='corinthian', half=False)
        k.stamp(p, [(w * i if 0 < i < n else .5 if not i else L - .5, -.25) for i in range(n + 1)])
        k.box(S, (0, L), (-.8, .2), (Z1 - .1, Z1 + .5), skip='back'); k.box(S, (0, L), (-.85, .4), (Z2 + .05, Z2 + 1.0), skip='back'); k.box(S, (-.3, L + .3), (-1.6, .4), (Z2 + 1.0, Z2 + 1.55), skip='back')
        if k.lod == 0:
            m = round(L / .55)
            with k.piece() as p: k.box(S, (-.13, .13), (-1.45, -.8), (Z2 + .78, Z2 + 1.0), skip='back top')
            k.stamp(p, [(L * (i + .5) / m,) for i in range(m)])
        z = Z2 + 1.55
        for x0, x1 in ((0, 3 * w), (6 * w, L)):
            parapet(k, S, x1 - x0 - .4, z, 1.25, w, .45, y=-.5, at=x0 + .2)
        k.box(S, (3 * w - .4, 6 * w + .4), (-.3, 6), (z, z + 4.2), skip='bottom'); k.box(S, (3 * w - .7, 6 * w + .7), (-.65, 6), (z + 4.2, z + 4.75), skip='')
        with k.at(0, -.3): panes(k, [(w * (i + .5), z + 1.1, 1.5, 1.7) for i in (3, 4, 5)])
        if k.lod < 2:
            for i in (3, 4, 5, 6): k.box(S, (w * i - .7 + .3 * (i == 3) - .3 * (i == 6), w * i + .7 + .3 * (i == 3) - .3 * (i == 6)), (-1.2, -.3), (z, z + .6), skip='back bottom'); figure(k, S, w * i, -.75, z + .6, 2.7, .42)
            k.extrude(S, [(w * 4.5 - 2.6, z + 4.75), (w * 4.5 + 2.6, z + 4.75), (w * 4.5 + 1.6, z + 6.0), (w * 4.5 + .6, z + 7.2), (w * 4.5 - .6, z + 7.2), (w * 4.5 - 1.6, z + 6.0)], (-.3, .5), skip=''); [figure(k, S, w * 4.5 + s * 1.9, .1, z + 4.75, 2.1, .5) for s in (-1, 1)]
        for i in range(0, 10, 3): k.flood(max(.8, min(L - .8, w * i)), -1.2, Z1 + .7, (w * i, .1, 13), 3000, 3600)
    # The vestibule: columns, a dark vault, light from the courtyard at its end.
    x0, x1 = 47.2 - 6 * w, 47.2 - 3 * w
    k.floor('paving', [(x0, 60), (x1, 60), (x1, 88), (x0, 88)], z=.03)
    with k.shade(.5):
        k.quad(S, (x0, 86.6, 0), (x0, 68, 0), (x0, 68, 6), (x0, 86.6, 6)); k.quad(S, (x1, 68, 0), (x1, 86.6, 0), (x1, 86.6, 6), (x1, 68, 6)); k.floor(S, [(x0, 68), (x1, 68), (x1, 86.6), (x0, 86.6)], z=5.9, down=True)
        if k.lod < 2:
            with k.piece() as p: k.column(S, 5.8, .34, order='doric')
            k.stamp(p, [(x0 + w * q + d, y) for q in (1, 2) for y in (71, 75, 79, 83) for d in (-.5, .5)])
    if k.lod == 0: k.ball('clock-face', .28, (x0 + x1) / 2, 80, 4.6, n=8); k.tube(I, [((x0 + x1) / 2, 80, 4.8), ((x0 + x1) / 2, 80, 5.9)], .03, n=3)


def strand_back(k):
    """The courtyard side of the Strand block: a centre with columns and two short wings."""
    with k.on((20.3, 68), (32.9, 68)):
        w = 4.2
        for i in range(3):
            with k.at(w * (i + .5)):
                ring = [(-w / 2, -1), (w / 2, -1), (w / 2, Z1), (-w / 2, Z1)]
                if k.lod == 2: k.plate(S, ring, [arch(2.75, 5.1, 'round', None, 2, 0, -.05)])
                else: k.wall(S, ring, [Window(0, -.05, 2.75, 5.1, 'round', reveal=1.0, fill=None)])
                bay(k, S, w, (Z1, TOP), [pane(0, 7.5, 1.4, 2.8), pane(0, 12, 1.3, 1.9)])
        lines(k, 12.6); columns(k, [0.4, 4.2, 8.4, 12.2])
    for a, b, n in (((7, 55.6), (20.1, 55.8), 3), ((32.8, 56), (47.2, 55.7), 3), ((20.1, 55.8), (20.3, 68), 3), ((32.9, 68), (32.8, 56), 3)):
        with k.on(a, b): range_front(k, float(np.hypot(b[0] - a[0], b[1] - a[1])), n, court=True)


def court(k):
    """The courtyard fronts, plain, and its floor with the fountain."""
    q = [((-5.6, 44.6), (-5.6, -30.6), 20), ((-5, -34.6), (58.4, -34.2), 17), ((58.5, -34.2), (58.6, 44.6), 20)]
    for i, (a, b, n) in enumerate(q):
        with k.on(b, a): range_front(k, float(np.hypot(b[0] - a[0], b[1] - a[1])), n, court=True, flat=i != 1)
    k.floor('paving', [(-6, -35), (59, -35), (59, 57), (-6, 57)], z=0)
    k.box('stone-granite', (12, 41), (-20, 27), (-.5, .15), skip='bottom')


def river(k):
    """The south front above the terrace: eighteen bays and three projecting blocks with columns, the green dome over the middle."""
    y = -51.4
    for x0, x1, n in ((-11.8, 16.7, 9), (35.8, 64.3, 9)):
        with k.on((x0, y), (x1, y)): range_front(k, x1 - x0, n, far=True)
    with k.on((16.7, -52.6), (35.8, -52.6)): portico(k, 19.1, 5, attic=3.4, pediment=False, far=True)
    for x0, x1 in ((-23.2, -11.8), (64.3, 76.5)):
        with k.on((x0, -52.7), (x1, -52.7)): portico(k, x1 - x0, 3, attic=2.8, pediment=False, far=True)
    with k.on((-60.7, -48.6), (-50.1, -48.6)): range_front(k, 10.6, 3, far=True)
    with k.on((-50.1, -52.7), (-38.1, -52.7)): portico(k, 12, 3, attic=2.8, pediment=False, far=True)
    with k.on((-38.1, -51.5), (-23.2, -51.5)): range_front(k, 14.9, 5, far=True)
    with k.at(26.2, -46):      # the dome on its drum
        k.box(S, (-5.4, 5.4), (-4, 4), (Z3 + 3.4, Z3 + 5.2), skip='bottom'); k.pediment(S, 10.8, 2.0, Z3 + 5.2, .4, .4, y=-4.0) if k.lod < 2 else None
        k.lathe(S, [(4.0, 21), (4.0, 23.0), (4.3, 23.1), (4.3, 23.5)], n=k.pick(28, 14, 8)); k.dome('copper-green', 3.95, 3.3, z=23.4); k.lathe('copper-green', [(.7, 26.5), (.6, 27.2), (0, 27.8)], n=k.pick(10, 6, 4))
    with k.on((76.6, -50.5), (76.6, 44)): range_front(k, 94.5, 28, court=True, flat=True)


def newwing(k):
    """Pennethorne's front to Waterloo Bridge: two ends that come forward, a recessed court, a portico with a pediment in its middle."""
    for a, b, n in (((-59.1, 25.4), (-59.1, 7.9), 6), ((-59.1, -6.3), (-59.1, -24.4), 6)):
        with k.on(a, b): range_front(k, a[1] - b[1], n)
    with k.on((-63.2, 7.6), (-63.2, -6.0)): portico(k, 13.6, 3, attic=3.2, pediment=True, deep=2.6, statues=4)
    for y0, y1 in ((7.6, 7.7), (-6.0, -6.1)): k.box(S, (-63.1, -59), (min(y0, y1), max(y0, y1)), (-3, Z3), skip='bottom')
    k.box(S, (-60.1, -59), (-6, 7.6), (Z1, Z3), skip='bottom')
    for ys, inner in (((47.2, 25.0), 'n'), ((-24.7, -45.5), 's')):
        x = -76.0 if inner == 'n' else -73.6; L = ys[0] - ys[1]
        with k.on((x, ys[0]), (x, ys[1])):
            # one window, a centre of four half columns, one window
            e = 4.6; m = L - 2 * e
            for x0, x1, var in ((0, e, 1), (L - e, L, 1)):
                with k.at((x0 + x1) / 2): bay(k, S, e, (-3, Z1), [pane(0, 1.2, 1.5, 3.7, 'round', bars=(2, 2))], (.4, Z1 - .3), step=.62, block=1.15); bay(k, S, e, (Z1, TOP), [pane(0, 7.5, 1.3, 2.75), pane(0, 12, 1.25, 1.9), pane(0, 17, 1.1, 1.35)], (Z1 + .8, Z2 - .4)); cap(k, 1.3, 0, 10.45) if k.lod < 2 else None
            lines(k, L)
            with k.at(e, -.6): portico(k, m, 3, attic=2.8, pediment=False, deep=.9)
        side = ((x, 25.05), (-59.1, 25.05)) if inner == 'n' else ((-59.1, -24.7), (x, -24.7))
        with k.on(*side): range_front(k, abs(-59.1 - x), 4)
    with k.on((-59.1, 47.2), (-76, 47.2)): range_front(k, 16.9, 5, court=True)
    with k.on((-73.6, -45.5), (-60.8, -45.5)): range_front(k, 12.8, 4, court=True)
    # The forecourt lies level with the bridge, behind a balustrade, lamps and iron gates.
    k.floor('paving', [(-78, -46), (-59, -46), (-59, 47), (-78, 47)], z=-.45); k.box(S, (-78.6, -77.9), (-48.4, 47), (DEEP, -.45), skip='')
    for y0, y1 in () if k.lod == 2 else ((47, 25.2), (25, 4.2), (-2.6, -24.6), (-24.8, -48)):
        with k.on((-78.2, y0), (-78.2, y1)):
            k.box(S, (0, y0 - y1), (-.25, .25), (-3, -.45), skip='bottom'); parapet(k, S, y0 - y1, -.45, 1.15, 3.4, .33)
    if k.lod < 2:
        k.railing(I, [(-78.2, 4.2), (-78.2, -2.6)], -.45, 2.2, spacing=.17, bar=.03)
        for y in (4.4, -2.8, 24.6, -24.2):
            k.box(S, (-78.7, -77.7), (y - .5, y + .5), (-3, 1.0), bevel=.04, skip='bottom'); k.lathe(I, [(.42, 1.0), (.42, 1.2), (.2, 1.5), (.3, 1.9), (.1, 2.2), (.07, 3.6), (.2, 3.8)], -78.2, y, n=k.pick(10, 5, 4)); k.ball('clock-face', .3, -78.2, y, 4.1, n=k.pick(10, 6, 4))


def terrace(k):
    """The arcade that carried the terrace out of the river: dark rusticated arches, the great arch in the middle, two watergates."""
    y = -68.4; x0, x1 = -62.6, 76.4
    k.floor('paving', [(x0, y), (x1, y), (x1, -48), (x0, -48)], z=-.5)
    k.box(S, (x0, x0 + .5), (y, -48.4), (DEEP, -.5), skip='bottom'); k.box(S, (x1 - .5, x1), (y, -48.4), (DEEP, -.5), skip='bottom')
    with k.soot(.78), k.on((x0, y), (x1, y)):
        L = x1 - x0; P = lambda x: x - x0
        def arches(a, b, n):
            w = (b - a) / n
            with k.piece() as p:
                ring = [(-w / 2, DEEP), (w / 2, DEEP), (w / 2, -1.5), (-w / 2, -1.5)]; r = 1.95
                if k.lod == 2:
                    k.plate(S, ring)
                    with k.shade(.35): k.plate(S, arch(2 * r, 7.6, 'round', None, 2, 0, EMB + .2), y=-k.air)
                else:
                    k.wall(S, ring, [Window(0, DEEP + .1, 2 * r, 8.0 + (EMB - DEEP), 'round', reveal=1.9, fill='stone-dark', frame=None, bars=(1, 1))]); voussoirs(k, S, 0, EMB + 8.1 - r, r, 1.0, 9, .16)
                    for s in (-1, 1):
                        k.box(S, (s * w / 2 - (0 if s < 0 else w / 2 - r - .05), s * w / 2 + (0 if s > 0 else w / 2 - r - .05)), (-.18, .02), (EMB + 5.85, EMB + 6.25), skip='back')
                        if not k.lod:
                            for j in range(6): k.box(S, (s * w / 2 - (0 if s < 0 else w / 2 - r - .02), s * w / 2 + (0 if s > 0 else w / 2 - r - .02)), (-.1, .02), (EMB + .2 + j * .94, EMB + .92 + j * .94), bevel=.05, skip='back')
                    with k.at(0, 1.9): k.plate(G, rect(1.7, 1.9, 0, EMB + 4.4), y=-k.air, win=12); k.plate('glass-shop', arch(1.8, 2.5, 'round', None, k.pick(6, 3, 1), 0, EMB + .5), y=-k.air)
            k.stamp(p, [(P(a + w * (i + .5)),) for i in range(n)])
        arches(-62.6, -30, 6); arches(-30 + 5.4, 14.9, 7); arches(37.5, 64.2, 5)
        for g in (-27.3, 67.4):      # watergates: four banded columns
            c = P(g); half = 2.7 if g < 0 else 3.2
            k.plate(S, [(c - half, DEEP), (c + half, DEEP), (c + half, -1.5), (c - half, -1.5)])
            with k.shade(.3): k.plate(S, arch(2.4, 6.4, 'round', None, k.pick(8, 4, 2), c, EMB), y=-k.air)
            for s in (-2.2, -1.5, 1.5, 2.2) if k.lod < 2 else (): k.column(S, 6.6, .42, c + s, -.75, EMB + 1, order='doric')
            if k.lod < 2: k.box(S, (c - 2.8, c + 2.8), (-1.4, 0), (EMB - 1, EMB + 1), skip='back bottom'); k.box(S, (c - 2.8, c + 2.8), (-1.4, 0), (EMB + 7.6, EMB + 8.6), bevel=.05, skip='back'); k.box(S, (c - 1.4, c + 1.4), (-1.0, .1), (-1.5, 1.4), bevel=.05, skip='')
        c = P(26.2); r = 5.6      # the great arch
        big = [(c + a, EMB + .9 + b) for a, b in head_curve(2 * r, 'segment', 4.1, k.pick(14, 6, 3))[0]]
        k.plate(S, [(P(14.9), DEEP), (c - r, DEEP), *big[::-1], (c + r, DEEP), (P(37.5), DEEP), (P(37.5), -1.5), (P(14.9), -1.5)])
        with k.shade(.25): k.plate('stone-dark', rect(12, 7, c, DEEP), y=5); k.grid(S, [[(x, yy, z) for x, z in big[::-1]] for yy in (0, 5)], flip=False); k.grid(S, [[(x, yy, z) for x, z in big] for yy in (0, 5)])
        if k.lod < 2:
            for i in range(k.pick(13, 7, 0)):
                m = k.pick(13, 7, 1); t0, t1 = (i + .08) / m, (i + .92) / m; R = (r * r + 4.1 ** 2) / (2 * 4.1); A = asin(r / R); f = lambda t, d: (c + (R + d) * sin(A - 2 * A * t), EMB + .9 + 4.1 - R + (R + d) * cos(A - 2 * A * t))
                k.extrude(S, [f(t0, 0), f(t0, 1.3), f(t1, 1.3), f(t1, 0)], (-.18, .02), skip='back')
            for s in (-1, 1):
                with k.shade(.55): k.plate(S, arch(1.5, 3.4, 'round', None, k.pick(6, 3, 1), c + s * 8.6, EMB + 2.4), y=-k.air)
            k.plate(G, [(c - 3.4, EMB + 6.6), (c + 3.4, EMB + 6.6), *[(c + a, EMB + 6.6 + b) for a, b in head_curve(6.8, 'segment', 1.8, k.pick(8, 4, 2))[0]]], y=-k.air, win=9)
        k.box(S, (0, L), (-.55, .6), (-1.5, -.7), skip='back left right'); k.box(S, (0, L), (-.25, .4), (-.75, -.45), skip='back left right bottom')
        parapet(k, S, L, -.45, 1.2, 6.2, .62)
        for x in (6, 17, 28, 52, 62, 73, 83, 95, 107, 118, 131): k.flood(x, -3.2, EMB + .5, (x, 0, EMB + 7), 3000, 3200)


def build(k):
    level(k)
    with k.at(yaw=YAW):
        with k.label('masses'):
            for x, y, e, r, ax, hip in (((-23, 76), (-50, -36), TOP - .2, 21.2, 'x', (5, 5)), ((-26, -6.4), (-36, 44.55), TOP - .2, 21.6, 'y', (5, 5)), ((59.4, 76), (-36, 44.55), TOP - .2, 21.4, 'y', (5, 5)), ((-58.4, -39.4), (-44, 50), TOP - .2, 21.6, 'y', (6, 6)),
                                       ((-75.3, -58), (25.8, 46.5), TOP - .2, 21.4, 'x', (5, 0)), ((-72.6, -58), (-45, -25.4), TOP - .2, 21.4, 'x', (5, 0)), ((-58, -22), (-50.1, -36), TOP - .2, 21.2, 'x', (5, 0)), ((7, 46.6), (68.8, 87.4), TOP + .6, 24.4, 'x', (7, 7)), ((7, 19.4), (56.4, 69), TOP - .2, 22, 'y', (4, 0)), ((33.6, 46.6), (56.4, 69), TOP - .2, 22, 'y', (4, 0))):
                if y[1] > 80:
                    c0, c1 = 47.2 - 6 * 40.9 / 9, 47.2 - 3 * 40.9 / 9
                    k.box(S, (x[0], c0 - .02), y, (-3, e), skip='bottom'); k.box(S, (c1 + .02, x[1]), y, (-3, e), skip='bottom'); k.box(S, (c0, c1), y, (6.1, e), skip=''); house(k, S, L_, x, y, e, e, r, ax, hip, over=.3, walls=False)
                else: house(k, S, L_, x, y, -3, e, r, ax, hip, over=.4)
            for x, y in ((12, 80), (41, 80), (18, 72), (36, 72), (-16, 20), (-16, -10), (67, 20), (67, -10), (5, -43), (48, -43), (-49, 30), (-49, -20)) if k.lod < 2 else (): stack(k, S, x, y, 19.5, 3.4, 1.1, 4.6)
        for x0, x1, y0, y1, z1 in ((46.5, 47.2, 87.2, 87.9, Z2), (6.3, 7.1, 87.2, 87.9, Z2), (46.5, 47.2, 55.7, 56.6, TOP), (75.6, 76.5, -52.7, -50, Z3), (-6.5, -5.6, 44, 44.6, TOP), (58.5, 59.5, 44, 44.6, TOP), *(((7, 7.8, 55.75, 57, TOP), (7.1, 20, 56.4, 57, TOP)) if k.lod < 2 else ())): k.box(S, (x0, x1), (y0, y1), (-3, z1), skip='bottom')
        with k.label('strand'): strand(k); strand_back(k)
        with k.label('court'): court(k)
        with k.label('river'): river(k)
        with k.label('new wing'): newwing(k)
        with k.label('terrace'): terrace(k)
        for y in (20, 12, -12, -20): k.flood(-62, y, -.2, (-59.2, y, 9), 3100, 3200)
        for y in (36, -35): k.flood(-77.4, y, -.2, (-75, y, 10), 3100, 4200)
        k.flood(-67, 4, -.2, (-63, 2.5, 10), 3100, 4200); k.flood(-67, -2.5, -.2, (-63, -1, 10), 3100, 4200)


export(site, build, 'Fountain jets and the statue of George III are left out. [exempt normals: gaps at the inner corners of the courtyard, which no road sees] [exempt laser: a courtyard of trees and marquees] [exempt ground: the terrace stands in the old river bed]')
