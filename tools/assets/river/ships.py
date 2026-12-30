"""The ships that lie in the river for good. Main sizes from Wikipedia and the ships' own pages, places from OpenStreetMap, shapes and paint from photographs on
Wikimedia Commons (looked at, never copied)."""
from boatkit import *

DARK, MID, SEA, PALE = '#4e5862', '#7e8a90', '#9fb2ac', '#c2cdc8'    # Admiralty disruptive scheme of 1942, as she wears it now


def lerp(a, b, t): return a + (b - a) * t


def curve(t, pts):
    """Smooth line through (t, value) points."""
    for (a, u), (b, v) in zip(pts, pts[1:]):
        if t <= b: s = max(0., min(1., (t - a) / (b - a))); return lerp(u, v, s * s * (3 - 2 * s))
    return pts[-1][1]


@model('belfast', 187, (60_000, 22_000, 5_000))
def belfast(k):
    """HMS Belfast, cruiser of 1938: 187 m long, 21 m across, twelve six-inch guns in four turrets, bridge like a block of flats, two funnels, two tripod masts."""
    deckz = lambda y: curve(y, [(-93.5, 4.6), (-24.01, 4.5)]) if y < -24 else curve(y, [(-24, 7.0), (30, 7.1), (70, 8.3), (93.5, 9.9)])
    wl = lambda y: curve(y, [(-92, .5), (-84, 4.6), (-60, 8.6), (-20, 10.2), (15, 10.2), (45, 7.8), (70, 4.0), (86, 1.0), (91, .05)]); dk = lambda y: curve(y, [(-93.5, 3.4), (-86, 6.6), (-60, 9.3), (-20, 10.4), (20, 10.3), (50, 8.9), (75, 6.0), (88, 2.9), (93.5, .25)])
    # paint: slanted edges (y at the water, y at the rail) and, between two of them, colours from the water up: (share of the height left, right, colour)
    cols = [(-93.5, -93.5), (-78, -72), (-61, -66), (-46, -38), (-30, -36), (-24, -24), (-12, -4), (6, -2), (17, 25), (33, 28), (44, 52), (60, 57), (76, 80), (90.2, 93.5)]
    paint = [[(1, 1, MID)], [(.5, .35, DARK), (1, 1, PALE)], [(1, 1, SEA)], [(.35, .6, SEA), (1, 1, MID)], [(1, 1, DARK)], [(1, 1, PALE)], [(.45, .3, MID), (1, 1, PALE)], [(1, 1, SEA)], [(.3, .55, MID), (1, 1, DARK)], [(.55, .5, SEA), (1, 1, MID)], [(.24, .2, MID), (.62, .66, PALE), (1, 1, SEA)], [(.2, .3, SEA), (.66, .6, PALE), (1, 1, SEA)], [(.3, .72, DARK), (.6, .78, SEA), (1, 1, DARK)]]
    step = k.pick(3.2, 5.5, 14)
    for (a, b), (c, d), bands in zip(cols, cols[1:], paint):
        n = max(1, round((c - a) / step)); lo = [0.] * (n + 1)
        def P(i, v):
            t = i / n; y = lerp(lerp(a, c, t), lerp(b, d, t), v); h = deckz(min(y, -24.01) if d <= -23.9 and a < -24 else y); z = v * h; u = v ** 1.5; return lerp(wl(min(y, 91)), dk(y), u), y, z
        for l, r, colour in bands:
            hi = [lerp(l, r, i / n) for i in range(n + 1)]; m = k.pick(3, 2, 1) if max(hi) - min(lo) > .4 else 1
            with k.tint(colour):
                for s in (1, -1): k.grid('matt', [[(lambda x, y, z: (s * x, y, z))(*P(i, lerp(lo[i], hi[i], j / m))) for i in range(n + 1)] for j in range(m + 1)], flip=s < 0, angle=30)
            lo = hi
    ys = np.linspace(-93.5, 90, k.pick(60, 34, 14)); below = lambda y: wl(max(-92, min(91, y)))
    with k.tint('#15171a'):    # boot-topping
        for s in (1, -1): k.grid('matt', [[(s * below(y) * .8, y, -1.2) for y in ys], [(s * (below(y) + .02), y, .45) for y in ys]], flip=s < 0, angle=40)
    with k.tint('#6d7a80'):
        for a, b in ((-93.5, -24), (-24, 93.5)):
            y = [q for q in np.linspace(a, b, k.pick(30, 18, 8))]; hz = lambda q: deckz(q - .01 if b < 0 else q); k.poly('deck', [(dk(q), q, hz(q)) for q in y] + [(-dk(q), q, hz(q)) for q in y[::-1]]) if False else [k.quad('deck', (-dk(p), p, hz(p)), (dk(p), p, hz(p)), (dk(q), q, hz(q)), (-dk(q), q, hz(q))) for p, q in zip(y, y[1:])]
        with k.tint(MID): k.quad('matt', (-10.35, -24, 4.5), (10.35, -24, 4.5), (10.35, -24, 7.0), (-10.35, -24, 7.0))
        k.poly('matt', [(3.4, -93.5, 4.6), (-3.4, -93.5, 4.6), (-.6, -92.4, 0), (.6, -92.4, 0)])
    # portholes
    if k.lod == 0:
        for s in (1, -1):
            for z, y0, y1 in ((3.9, -20, 74), (5.7, -14, 60), (2.8, -78, -28)):
                for y in np.arange(y0, y1, 3.1): x = lerp(wl(y), dk(y), (z / deckz(y)) ** 1.5) + .03; k._quads('glass', [[(s * x, y - .17 * s, z - .17), (s * x, y + .17 * s, z - .17), (s * x, y + .17 * s, z + .17), (s * x, y - .17 * s, z + .17)]], win=k.fresh())

    def block(x, y, z, colour=SEA, lean=0., windows=None, chamfer=0., round_=0):
        """A piece of superstructure, x is its half width; the front may be rounded."""
        a, b = y; half = [(x, a), (x, b - (chamfer or 0))] + ([(x * cos(t), b - chamfer + chamfer * sin(t)) for t in np.linspace(0, pi / 2, round_ + 2)[1:-1]] if round_ else []) + ([(x * .45, b)] if chamfer and not round_ else [(.01, b)] if round_ else [])
        k.house(half, z[0], z[1], lean=lean, wall='matt', colour=colour, glass=windows, bars=1.1)
        with k.tint('#66727a'): k.floor('deck', k.plan(half), z=z[1])

    def turret(y, z, aft, up=16):
        """Triple six-inch: a low faceted house, three barrels."""
        with k.at(0, y, z, yaw=180 if aft else 0):
            with k.tint(MID): k.lathe('matt', [(3.6, -1.2), (3.6, .05)], n=k.pick(20, 12, 8))
            hull = [(-3.7, -3.4), (-3.0, -4.6), (3.0, -4.6), (3.7, -3.4), (3.7, 1.6), (2.7, 3.5), (-2.7, 3.5), (-3.7, 1.6)]
            with k.tint(PALE if not aft else MID): k.prism('matt', hull, (.05, 1.5)); k.loft('matt', [[(a, b, 1.5) for a, b in hull], [(a * .93, b * .9 - .1, 2.45) for a, b in hull]], angle=20)
            t = radians(up)
            for x in (-1.95, 0, 1.95):
                with k.tint('#8d989c'): k.tube('matt', [(x, 3.1, 1.35), (x, 3.1 + 2.4 * cos(t), 1.35 + 2.4 * sin(t)), (x, 3.1 + 7.6 * cos(t), 1.35 + 7.6 * sin(t))], [.3, .24, .15], n=k.pick(9, 5, 3))

    turret(57, 8.0, False, 14); turret(45.6, 10.6, False, 20); turret(-49.5, 7.6, True, 12); turret(-60.5, 4.7, True, 8)
    block(5.2, (39.5, 50.5), (7.4, 10.5), DARK, chamfer=3.5, round_=2); block(5.4, (-54, -41), (4.5, 7.5), SEA)
    # the bridge: four storeys with a round face
    block(8.2, (14, 39), (7.1, 10.4), DARK, chamfer=5, round_=3); block(7.2, (16, 37.5), (10.4, 13.0), PALE, chamfer=5.5, round_=3); block(6.6, (18, 36.4), (13.0, 15.4), SEA, chamfer=5.5, round_=3, windows=(13.7, 14.6)); block(5.8, (20, 35), (15.4, 17.6), PALE, chamfer=5, round_=3); block(3.4, (21, 28), (17.6, 20.0), SEA)
    with k.tint(PALE): k.lathe('matt', [(1.9, 0), (2.1, 1.7), (1.6, 2.6), (0, 2.7)], 0, 30, 17.6, n=k.pick(16, 10, 6)); k.box('matt', (-2.9, 2.9), (29.3, 30.4), (19.1, 19.7))
    for s in (1, -1):
        with k.tint(MID): k.lathe('matt', [(1.5, 0), (1.6, 1.4), (1.1, 2.1), (0, 2.2)], s * 6.3, 24, 13.0, n=k.pick(14, 8, 5)); k.lathe('matt', [(1.5, 0), (1.6, 1.4), (1.1, 2.1), (0, 2.2)], s * 6.6, -31, 7.4, n=k.pick(14, 8, 5))
    # hangar, midships, catapult deck with the boats and the crane, after house
    block(7.4, (0, 14), (7.1, 12.4), SEA); block(4.6, (-22, 0), (7.1, 9.4), MID); block(6.4, (-41, -25.5), (4.5, 9.6), PALE); block(4.4, (-39, -27), (9.6, 12.0), SEA); block(2.4, (-37, -32), (12.0, 13.9), PALE)
    with k.tint(PALE): k.lathe('matt', [(1.9, 0), (2.1, 1.7), (1.6, 2.6), (0, 2.7)], 0, -35, 13.9, n=k.pick(16, 10, 6))
    for y in (7.5, -13.5):    # funnels
        n = k.pick(24, 14, 8); ring = lambda r, z, dy=0.: [(2.35 * r * cos(2 * pi * i / n), y + dy + 3.0 * r * sin(2 * pi * i / n), z) for i in range(n)]
        with k.tint(PALE): k.loft('matt', [ring(1, 7), ring(1, 18.4, -.5)], caps=False, angle=70)
        with k.tint('#23272b'): k.loft('matt', [ring(1.0, 18.4, -.5), ring(1.08, 18.6, -.5), ring(1.06, 19.6, -.6), ring(.9, 19.7, -.6), ring(.86, 18.8, -.6)], angle=50)
        for s in (1, -1):
            with k.tint(PALE): k.tube('matt', [(s * 2.2, y + 1.4, 9), (s * 2.2, y + 1.2, 18.8)], .22, n=k.pick(6, 4, 3))
    for y in (5.5, -1.5, -8.5, -17.5):    # twin four-inch
        for s in (1, -1):
            with k.at(s * 8.2, y, 7.1 if abs(y) < 23 else 4.5, yaw=-s * 62):
                with k.tint(MID): k.box('matt', (-1.4, 1.4), (-1.5, 1.1), (.3, 2.2), bevel=.1); [k.tube('matt', [(x, 1, 1.5), (x, 5.2, 3.4)], [.16, .1], n=k.pick(6, 4, 3)) for x in (-.4, .4)]
    for s in (1, -1):
        for y in (-5, 2, 9) if k.lod < 2 else (2,):    # boats in their davits
            with k.tint('#8f999c'): k.loft('matt', [[(s * 9.4 + .35 * cos(t), y + 3.2 * sin(t), 9.2) for t in np.linspace(0, 2 * pi, 11)[:-1]], [(s * 9.4 + 1.05 * cos(t), y + 4 * sin(t), 10.4) for t in np.linspace(0, 2 * pi, 11)[:-1]]], angle=60)
        with k.tint(MID): k.tube('matt', [(s * 5, -19, 7), (s * 5, -19, 12.5), (s * 7.5, -9, 15.8)], [.35, .3, .14], n=k.pick(8, 5, 3))
    # tripod masts with their yards and lanterns
    for y, top, foot, rake in ((16.5, 39.5, 10.4, -1), (-23.5, 33.5, 7, 1)):
        with k.tint('#8a979d'):
            k.tube('matt', [(0, y, foot), (0, y, top - 7)], [.42, .3], n=k.pick(9, 5, 3)); [k.tube('matt', [(s * 3.1, y + rake * 4.4, foot), (0, y + .1 * rake, top - 14)], [.3, .22], n=k.pick(7, 4, 3)) for s in (1, -1)]; k.tube('matt', [(0, y, top - 7), (0, y, top)], [.2, .07], n=k.pick(6, 4, 3))
            for z, w in ((top - 14, 2.1), (top - 10.5, 1.5)): k.box('matt', (-w, w), (y - w, y + w), (z, z + .3)); k.rail([(-w, y - w), (w, y - w), (w, y + w), (-w, y + w)], z + .3, 1, 'steel', closed=True) if k.lod == 0 else None
            for z, w in ((top - 11.5, 6.2), (top - 6.5, 4.2)): k.tube('matt', [(-w, y, z), (0, y, z + .2), (w, y, z)], [.07, .14, .07], n=k.pick(5, 3, 3))
            k.lathe('matt', [(1.0, 0), (1.15, .8), (.7, 1.5), (0, 1.6)], 0, y, top - 10.2, n=k.pick(12, 7, 5)); k.box('matt', (-1.9, 1.9), (y - .5, y - .2), (top - 8.4, top - 6.9)) if k.lod < 2 else None
        k.lamp(0, y, top + .1, '#ff2a14', .16)
        if k.lod == 0:
            for s in (1, -1): k.tube('rope', [(s * 5.8, y, top - 11.5), (s * 8.4, y - 6 * rake, 7.2)], .03, n=3, caps=False)
    if k.lod < 2: k.tube('rope', [(0, 16.5, 38), (0, -23.5, 32)], .03, n=3, caps=False); k.tube('rope', [(0, 16.5, 34), (0, 92, 11)], .03, n=3, caps=False)
    rim = lambda a, b, n: [(dk(y) - .15, y, deckz(y)) for y in np.linspace(a, b, n)]
    for a, b in ((-93, -24.5), (-23.5, 92.5)):
        for s in (1, -1): k.rail([(s * x, y, z) for x, y, z in rim(a, b, 12)], 0, 1.05, 'steel', post=3.4)
    with k.tint('#dfe3e0'): k.tube('gloss', [(0, -92.6, 4.6), (0, -93.6, 10.5)], .07, n=5); k.tube('gloss', [(0, 92.8, 9.9), (0, 93.6, 14)], .06, n=5)
    for y, z, c in ((-94.3, 9.2, '#e8e6e0'), (94.2, 13, '#22336e')):
        with k.tint(c): k.quad('cloth', (0, y, z), (0, y - 2, z - .2), (0, y - 2, z + .9), (0, y, z + 1.1)); k.quad('cloth', (0, y, z + 1.1), (0, y - 2, z + .9), (0, y - 2, z - .2), (0, y, z))
    for s in (1, -1):    # anchor cables down to the river
        if k.lod < 2: k.tube('steel', [(s * 1.7, 86, 6.6), (s * 5, 92, -.3)], .12, n=4)
    for y in (-88, -80, -70, -33, -20, -2, 66, 74, 80): k.crowd([(dk(y) - .9, y, 0)[:2], (dk(y) - .9, y + 5)], 1.6, deckz(y + (0 if y < -24 else 2)) + .02, chance=.7); k.crowd([(-dk(y) + .9, y + 5), (-dk(y) + .9, y)], 1.8, deckz(y + (0 if y < -24 else 2)) + .02, chance=.6)
    for y in range(-88, 90, 11): k.lamp(0, y, deckz(y) + 3.2, '#ffe2b0', .1) if not -45 < y < 60 else None
    k.box('strip', (8.25, 8.3), (16, 34), (9.9, 10.0)); k.box('strip', (-8.3, -8.25), (16, 34), (9.9, 10.0)); k.box('strip', (6.42, 6.47), (-40, -26), (8.9, 9.0)); k.box('strip', (-6.47, -6.42), (-40, -26), (8.9, 9.0))


@model('wellington', 81, (36_000, 11_000, 2_200))
def wellington(k):
    """HMS Wellington, sloop of 1934 and for seventy-five years a livery hall: all white, cream funnel, a tall pole abaft it, the after deck under one long glazed roof."""
    st = [(-40, 2.2, 3.4, 3.9), (-37, 3.6, 4.5, 3.8), (-24, 5.0, 5.4, 3.5), (-6, 5.4, 5.55, 3.5), (9, 5.3, 5.5, 3.7), (9.6, 5.25, 5.5, 5.4), (22, 4.0, 4.9, 5.9), (32, 1.9, 3.3, 6.7, .3), (38, .5, 1.5, 7.4, 1.0), (40, .03, .2, 7.8, 1.6)]
    st = k.shell(st, [('gloss', '#7a2a22', .25), ('gloss', '#e9e8e2', None)], deck='#9b8d74', bottom=-1.2)
    for s in (1, -1): k.rail([(s * (b - .1), y + l, h) for y, a, b, h, l in st[5:]], 0, 1.0, 'steel', post=2.4); k.tube('gloss', [(s * (b + .03), y + l, h - .05) for y, a, b, h, l in st], .07, n=k.pick(5, 3, 3))
    if k.lod < 2:
        for s in (1, -1):
            for y in np.arange(-34, 30, 2.3): x = 5.0 if abs(y) < 14 else 5.0 - (abs(y) - 14) * .115; k._quads('glass', [[(s * (x + .43), y - .2 * s, 2.3), (s * (x + .43), y + .2 * s, 2.3), (s * (x + .45), y + .2 * s, 2.7), (s * (x + .45), y - .2 * s, 2.7)]], win=k.fresh())
    k.house([(4.7, -37.5), (5.0, -34), (5.0, -7)], 3.6, 6.0, colour='#e9e8e2', glass=(4.2, 5.5), bars=2.2);
    with k.tint('#d9dcd8'): k.poly('gloss', [(-5.2, -38, 6.0), (5.2, -38, 6.0), (5.2, -6.6, 6.0), (-5.2, -6.6, 6.0)]); n = 6; [k.grid('gloss', [[(5.2 * (1 - 2 * i / n), y, 6.0 + .7 * (1 - (1 - 2 * i / n) ** 2)) for i in range(n + 1)] for y in (-38, -6.6)], flip=True, angle=60)]
    k.house([(3.6, -6), (3.6, 9)], 3.5, 6.1, colour='#e9e8e2', glass=(4.5, 5.3), bars=2.4, roof='#d4d3cb'); k.house([(4.0, 10), (4.0, 19.5), (2.6, 21.5)], 5.6, 8.2, colour='#e9e8e2', glass=(6.7, 7.5), bars=1.8, roof='#cfcec6'); k.house([(3.0, 12.6), (3.0, 19), (1.8, 20.8)], 8.3, 10.5, colour='#e9e8e2', glass=(9.2, 10.0), bars=1.1, roof='#cfcec6', over=.5); k.house([(1.4, 14.5), (1.4, 17.8)], 10.6, 12.2, colour='#e9e8e2')
    with k.tint('#d9cf9d'): k.lathe('gloss', [(1.55, 5.8), (1.5, 12.2), (1.62, 12.3), (1.6, 12.7)], 0, 5.6, 0, n=k.pick(20, 12, 7))
    with k.tint('#2a2b2c'): k.lathe('matt', [(1.62, 12.7), (1.3, 12.75), (1.2, 11.9)], 0, 5.6, 0, n=k.pick(20, 12, 7))
    with k.tint('#e9e8e2'):
        for y, z0, top in ((12.4, 10, 25), (-14, 6, 31)): k.tube('gloss', [(0, y, z0), (0, y, top)], [.2, .07], n=k.pick(8, 5, 3)); k.tube('gloss', [(-2.6, y, top * .72), (2.6, y, top * .72)], .05, n=4)
        k.lathe('gloss', [(1.5, 0), (1.5, 1.1), (1.1, 1.8), (0, 1.9)], 0, 26.5, 6.3, n=k.pick(12, 8, 5)); k.tube('gloss', [(0, 27.5, 7.3), (0, 32.5, 8.6)], [.2, .1], n=k.pick(7, 4, 3))
    if k.lod < 2:
        for y, top in ((12.4, 24), (-14, 30)):
            for s in (1, -1): k.tube('rope', [(0, y, top * .95), (s * 5.2, y - 3, 4)], .025, n=3, caps=False)
        for s in (1, -1): k.raft(s * 3.9, 24.5, 5.95)
    k.crowd([(4.9, 11), (4.7, 20)], 2.4, 5.5, chance=.5); k.person(-2, 24, 5.95, yaw=60); k.lamp(0, 12.4, 25.1, '#ff2a14', .1); k.lamp(0, -14, 31.1, '#ff2a14', .1)
    for y in (-30, -20, -10, 0): k.box('strip', (-3, 3), (y - 1, y + 1), (5.86, 5.9))
    with k.tint('#26325c'): k.box('gloss', (5.52, 5.56), (-4.5, 3.5), (2.6, 3.2)); k.box('gloss', (-5.56, -5.52), (-4.5, 3.5), (2.6, 3.2))


@model('tattershall', 64, (36_000, 11_000, 2_200))
def tattershall(k):
    """PS Tattershall Castle, Humber ferry of 1934, a pub since 1982: grey hull with a red line, sponsons where the paddles turned, dark blue houses, a raked funnel in navy, white and red."""
    st = [(-31, 1.6, 2.9, 3.0), (-28.5, 3.4, 4.3, 2.7), (-14, 4.9, 5.1, 2.3), (12, 4.9, 5.1, 2.4), (22, 3.6, 4.4, 2.9), (28.5, 1.4, 2.6, 3.5, .1), (31.5, .04, .25, 3.9, .25)]
    st = k.shell(st, [('gloss', '#1f2226', .2), ('gloss', '#7c858b', .62), ('gloss', '#b5281f', .86), ('gloss', '#7c858b', None)], deck='#7a6b52', bottom=-1.0)
    for s in (1, -1):    # sponsons
        with k.tint('#7c858b'): k.prism('gloss', [(s * 5.0, -14), (s * 8.2, -8), (s * 8.8, -3), (s * 8.8, 3), (s * 8.2, 8), (s * 5.0, 14)][::s], (1.35, 2.55), skip='')
        with k.tint('#e6e6e0'): k.prism('gloss', [(s * 5.0, -9), (s * 8.0, -6.6), (s * 8.4, 0), (s * 8.0, 6.6), (s * 5.0, 9)][::s], (2.55, 4.75))
        for y in np.arange(-5.4, 5.5, 1.8): k._quads('glass', [[(s * 8.36, y - .55 * s, 3.1), (s * 8.36, y + .55 * s, 3.1), (s * 8.3, y + .55 * s, 4.2), (s * 8.3, y - .55 * s, 4.2)]], win=k.fresh())
        k.rail([(s * (b - .1), y + l, h) for y, a, b, h, l in st[1:]], 0, 1.0, 'chrome', post=2); k.rail([(s * 5, 14, 2.5), (s * 8.1, 8, 2.55), (s * 8.7, 3, 2.55), (s * 8.7, -3, 2.55), (s * 8.1, -8, 2.55), (s * 5, -14, 2.4)], 2.2, 1.0, 'chrome', post=2)
        with k.tint('#e8e6de'): k.box('gloss', (s * 5.12 - .02, s * 5.12 + .02), (10.5, 20.5), (1.35, 1.95)) if False else None
    k.house([(4.4, -25), (4.8, -10)], 2.4, 4.7, colour='#e4e3db', glass=(3.1, 4.2), bars=1.9, roof='#23305a', over=.25); k.house([(4.7, -9), (4.7, 12)], 2.4, 4.7, colour='#23305a', glass=(3.1, 4.2), bars=2.0, roof='#6f6554', over=.2); k.house([(2.7, 3), (2.7, 9.4), (1.8, 10.6)], 4.85, 7.1, colour='#23305a', glass=(5.7, 6.7), bars=1.2, roof='#e4e3db', over=.4); k.house([(1.9, -7), (1.9, -3.4)], 4.85, 6.8, colour='#23305a', roof='#23305a')
    f = lambda z0, z1, r0=1.35, r1=1.35: [[(r * cos(2 * pi * i / n), 0.2 - z * .16 + r * 1.25 * sin(2 * pi * i / n), 4.8 + z) for i in range(n)] for z, r in ((z0, r0), (z1, r1))]; n = k.pick(20, 12, 7)
    for z0, z1, c in ((0, 4.6, '#1f2c5a'), (4.6, 5.5, '#e8e6de'), (5.5, 6.1, '#1f2c5a'), (6.1, 6.6, '#e8e6de'), (6.6, 8.4, '#a02a20')):
        with k.tint(c): k.loft('gloss', f(z0, z1), caps=z1 > 8, angle=70)
    with k.tint('#7d2119'): k.tube('gloss', [(0, 22.5, 3), (0, 21.5, 17)], [.16, .06], n=k.pick(8, 5, 3))
    with k.tint('#e8e6de'):
        for y in (-22, -17, -12):    # white umbrellas and an awning on the after deck
            if k.lod < 2: k.lathe('cloth', [(2.1, 7.0), (0, 7.9)], 0, y, 0, n=8); k.tube('gloss', [(0, y, 4.8), (0, y, 7.6)], .05, n=5)
        k.poly('cloth', [(-4.2, 13, 5.2), (4.2, 13, 5.2), (3.6, 19.6, 5.4), (-3.6, 19.6, 5.4)])
        for s in (1, -1): [k.tube('gloss', [(s * 3.8, y, 2.6), (s * 3.8, y, 5.25)], .05, n=4) for y in (13.2, 19.2)] if k.lod < 2 else None
    for y in np.arange(-23, -10, 2.0):
        for x in (-2.8, 2.8): k.bench(x, float(y), 4.82, 1.8, yaw=0 if int(y) % 2 else 180, colour='#6a4a2c')
    for y in (14.5, 17, 24): k.bench(-1.4, y, 2.75 if y < 20 else 3.2, 1.8, colour='#6a4a2c'); k.bench(1.4, y, 2.75 if y < 20 else 3.2, 1.8, yaw=180, colour='#6a4a2c')
    k.crowd([(4.5, -24), (4.6, -10)], 1.3, 4.82, chance=.8); k.crowd([(-4.6, -10), (-4.5, -24)], 1.3, 4.82, chance=.8); k.crowd([(4.3, 14), (3.6, 24)], 1.5, 2.7, chance=.8)
    for s in (1, -1): k.box('strip', (s * 4.0 - .1, s * 4.0 + .1), (-24, 11), (4.5, 4.54)); [k.lamp(s * 4.9, y, 5.9, '#ffd9a0', .07) for y in range(-24, 25, 3)]
    k.lamp(0, 21.5, 17.1, '#ffd9a0', .1)
    if k.lod < 2:    # strings of bulbs from the mast
        for i in range(7): t = i / 6; k.lamp(0, lerp(21.6, 3, t), lerp(15.5, 8, t) - 1.2 * sin(pi * t), '#ffd9a0', .06); k.lamp(0, lerp(21.6, 31, t), lerp(15.5, 5, t) - .8 * sin(pi * t), '#ffd9a0', .06)
    with k.tint('#e8e6de'): k.box('gloss', (4.72, 4.76), (-6, 6), (4.28, 4.62)); k.box('gloss', (-4.76, -4.72), (-6, 6), (4.28, 4.62))


@model('tugold', 41, (30_000, 9_000, 1_600))
def tugold(k):
    """The old tug at Temple Pier that answers the cab: a riveted steam tug, black and buff, tall funnel, brass whistle."""
    st = [(-20, 1.6, 2.8, 2.1), (-17.5, 3.0, 3.7, 1.8), (-6, 3.8, 4.0, 1.75), (6, 3.7, 4.0, 2.3), (14, 2.2, 3.1, 3.1, .1), (18.6, .5, 1.3, 3.7, .3), (20, .04, .25, 3.9, .4)]
    st = k.shell(st, [('gloss', '#7a2a1c', .3), ('gloss', '#17181a', -.3), ('gloss', '#d8b56a', -.18), ('gloss', '#17181a', None)], deck='#6b5a44', bulwark=.12, deck_drop=.9, bottom=-1.1)
    for s in (1, -1): k.tube('wood', [(s * (b + .1), y + l, h - .8) for y, a, b, h, l in st], .13, n=k.pick(6, 4, 3))
    k.tyres([(4.05, -14, 1.5), (4.1, 6, 1.7)], 2.8, .42); k.tyres([(-4.1, 6, 1.7), (-4.05, -14, 1.5)], 2.8, .42)
    k.house([(2.5, -7.5), (2.6, 7.4), (1.7, 9)], 1.1, 3.5, colour='#7a4a28', glass=(2.0, 2.9), bars=2.1, roof='#d8d3c2', over=.35); k.house([(1.7, 4.2), (1.7, 7.4), (1.0, 8.5)], 3.6, 6.2, colour='#7a4a28', glass=(4.7, 5.8), bars=.9, roof='#d8d3c2', over=.3)
    n = k.pick(20, 12, 7); f = lambda z0, z1: [[(1.05 * cos(2 * pi * i / n), 1.2 - (z - 3.5) * .05 + 1.05 * sin(2 * pi * i / n), z) for i in range(n)] for z in (z0, z1)]
    for z0, z1, c in ((3.5, 7.6, '#17181a'), (7.6, 9.0, '#a3221c'), (9.0, 9.9, '#17181a')):
        with k.tint(c): k.loft('gloss', f(z0, z1), caps=z1 > 9.5, angle=70)
    with k.tint('#c99a3a'): k.tube('chrome', [(0, 2.35, 6.0), (0, 2.3, 9.2)], .07, n=6); k.ball('chrome', .16, 0, 2.3, 9.3, n=6)
    with k.tint('#7a5a38'): k.tube('wood', [(0, 3.4, 6.2), (0, 3.2, 13.6)], [.14, .06], n=k.pick(7, 4, 3)); k.tube('wood', [(-1.4, 3.3, 10.6), (1.4, 3.3, 10.6)], .05, n=4)
    with k.tint('#2a2b2d'): k.tube('gloss', [(-1.2, -9.4, 1.0), (-1.2, -9.4, 2.4), (1.2, -9.4, 2.4), (1.2, -9.4, 1.0)], .12, n=6); k.box('gloss', (-.6, .6), (12, 13.4), (2.2, 3.0), bevel=.05); k.tube('gloss', [(0, -11, 1), (0, -11, 1.9)], .24, n=8)
    for x, y, z in ((.5, 5.6, 3.75), (-1.4, -12, 1.0), (1.8, -15, 1.05), (-1.9, 11, 2.0)): k.person(x, y, z, yaw=random.Random(int(y * 7)).uniform(0, 360), crew=True)
    for s in (1, -1): k.ring(s * 2.75, 2, 3.0); k.box('strip', (s * 2.2 - .1, s * 2.2 + .1), (-7, 7), (3.3, 3.34))
    k.nav(1.75, 6.4, 6.0, (0, 3.2, 13.7, '#fff6e6', .1), (0, -19.9, 2.4, '#fff6e6', .08))
