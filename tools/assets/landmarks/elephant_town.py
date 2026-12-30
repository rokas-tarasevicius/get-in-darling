"""Not a landmark itself: shared by elephant-town-centre-north.py and -south.py. The new town centre of Elephant and Castle on the site of the shopping centre: Allies and Morrison for Get Living, 2021 to 2026.
Lumina House (34 and 28 storeys), Viola House (21), a tower of 17, Trocadero House (24 and 22), on podiums of tall windows.

Plans by the map as of November 2026 (w1500853969, w1500853965, w1500853970 and their parts); storeys by the map, counted again on photographs.
Fronts laid flat from panoramas of 29 April 2025 whose cameras were put right by known corners (1226888111823171 and 1914728372635622 for
the south, 1052084896833053 and 1345904646493881 for the north): six bays of 3.6 to 3.7 m to a side, floors of 3.1 m, one or two columns of
loggias, an open crown, podium 12.3 m in the south and 21.5 m in the north with two dark floors above it. The tall tower comes to 115 m, 2 m
under the roof of One The Elephant (37 storeys, 117 m), and stands so on photographs from Newington Causeway. The west face of the
28 storeys is 22.5 m by its six bays, where the map has 28.
"""
from elephant import *

X0, Z0 = 2010., 1070.
at = At(X0, Z0)
DEEP = -4.4
STONE, SHADE, BLACK, GLASSY, WHITE, BRONZE = '#b4aa9a', '#a1988a', '#26292c', '#33383c', '#cfcbc2', '#5b5046'
H = 3.1
seed = iter(range(50, 9999))


def face(k, A, B, z0, z1, cols, loggia=(), tall=0., blank=(), wall=STONE):
    """One side of a tower, left to right from outside: windows with dark splayed frames, loggias in some bays, the open crown on top."""
    a, b = at(A, B); w = float(np.hypot(b[0] - a[0], b[1] - a[1])); g = Glass(k, next(seed)); bay = w / cols
    n = int(round((z1 - z0 - tall) / H)); top = n - 1
    with k.on(a, b):
        kw = dict(win=(min(2.55, bay * .69), 2.22), sill=.44, reveal=.42, frame='#23272a', bronze='#2c2f31')
        if tall:
            punched(k, g, w, z0, z0 + tall, cols, tall, wall, open_=lambda c, r: c in loggia, skip=lambda c, r: c in blank, **{**kw, 'win': (kw['win'][0], tall - .95), 'sill': .35})
        with k.at(0, 0, 0): punched(k, g, w, z0 + tall, z1 - H, cols, H, wall, open_=lambda c, r: c in loggia, **kw)
        crown(k, w, z1 - H, z1, cols, wall)
        if k.lod == 0:    # joints between the panels: a dark line up each pier
            with k.shade(.55), k.tint(wall):
                for i in range(1, cols): x = bay * i; k.box('paint', (x - .035, x + .035), (-.012, 0), (z0, z1), skip='back top bottom')
        g.draw()


def crown(k, w, z0, z1, cols, wall):
    """The last storey is a row of openings with the sky, or a dark plant room, behind."""
    bay = w / cols; pw = bay * .31
    with k.tint(wall):
        if k.lod == 2:
            k.box('paint', (0, w), (0, .5), (z0, z1), skip='bottom')
            with k.shade(.25): [k.plate('paint', [(bay * i + pw / 2, z0 + .5), (bay * (i + 1) - pw / 2, z0 + .5), (bay * (i + 1) - pw / 2, z1 - .7), (bay * i + pw / 2, z1 - .7)], y=-k.air) for i in range(cols)]
            return
        k.box('paint', (0, w), (0, .5), (z1 - .7, z1), skip=''); k.box('paint', (0, w), (0, .5), (z0, z0 + .45), skip='bottom')
        for i in range(cols + 1): x = bay * i; k.box('paint', (max(0, x - pw / 2), min(w, x + pw / 2)), (0, .5), (z0 + .45, z1 - .7), skip='top bottom')


def dark_floors(k, A, B, z0, z1, cols, seed_=0, balcony=()):
    """Two set-back floors of black metal under a tower: great piers, a beam, windows and a few balconies in the shade."""
    a, b = at(A, B); w = float(np.hypot(b[0] - a[0], b[1] - a[1])); g = Glass(k, next(seed)); n = max(1, cols // 2); bay = w / n; h = (z1 - z0 - .7) / 2; d = 1.3
    with k.on(a, b), k.tint(BLACK):
        if k.lod == 2:
            k.plate('paint', [(0, z0), (w, z0), (w, z1), (0, z1)]); [g.pane(bay * (i + .16), bay * (i + .84), z0 + .3, z1 - 1.2, -k.air) for i in range(n)]; g.draw(); return
        k.box('paint', (0, w), (0, .9), (z1 - .7, z1), skip='back')
        with k.shade(.55): k.plate('paint', [(d, z0), (w - d, z0), (w - d, z1), (d, z1)], y=d)
        for i in range(n + 1): x = bay * i; k.box('paint', (0, d) if i == 0 else (w - d, w) if i == n else (x - .42, x + .42), (0, d), (z0, z1 - .7), skip='back top bottom')
        for r in range(2):
            z = z0 + r * h
            if r: k.box('paint', (d, w - d), (.8, d), (z - .18, z + .12), skip='back')
            for i in range(n):
                for c in (.3, .7):
                    x = min(w - d - .95, max(d + .95, bay * (i + c))); g.pane(x - .85, x + .85, z + .25, z + h - .45, d - k.pick(.03, .05, .13))
                    if k.lod == 0: k.box('paint', (x - .03, x + .03), (d - .1, d - .03), (z + .25, z + h - .45), skip='back top bottom')
            if k.lod == 0 and r == 0:
                with k.tint('#7d8488'): k.box('paint', (d, w - d), (.1, .14), (z + 1.0, z + 1.06), skip=''); k.box('paint', (d, w - d), (.1, .14), (z + .55, z + .58), skip='')
        g.draw()


def tall_podium(k, A, B, z0, z1, cols, louvre=(), foot=3.9, white=False, shops=True):
    """South block: a dark clerestory over shop fronts of two bays each, then one row of windows 5.4 m tall between stone piers."""
    a, b = at(A, B); w = float(np.hypot(b[0] - a[0], b[1] - a[1])); bay = w / cols; g = Glass(k, next(seed), home=False); band = 5.35; y = .55
    with k.on(a, b):
        if k.lod == 2:
            with k.tint(STONE): k.plate('paint', [(0, DEEP), (w, DEEP), (w, z1), (0, z1)])
            for i in range(0, cols, 2):
                u, v = bay * i, min(w, bay * (i + 2))
                with k.tint(BLACK): k.plate('paint', [(u + .5, 0), (v - .5, 0), (v - .5, band), (u + .5, band)], y=-k.air)
                if not {i, i + 1} & set(louvre): g.pane(u + .8, v - .8, band + .75, z1 - .75, -k.air)
            g.draw(); return
        with k.tint(STONE):
            k.box('paint', (0, w), (-.12, y), (z1 - .75, z1), skip=''); k.box('paint', (0, w), (-.06, y + .5), (band, band + .75), skip='back')
            for i in range(cols + 1):
                x = bay * i; s = .42
                k.box('paint', (max(0, x - s), min(w, x + s)), (0, y), (band + .75, z1 - .75), skip='back top bottom')
                if i % 2 == 0 or i == cols: k.box('paint', (max(0, x - .5), min(w, x + .5)), (0, y + .5), (DEEP, band), skip='back top bottom')
        for i in range(cols):
            u, v = bay * i + .42, bay * (i + 1) - .42; lo, hi = band + .75, z1 - .75
            if i in louvre:
                with k.tint('#aca392'): k.plate('paint', [(u, lo), (v, lo), (v, hi), (u, hi)], y=.3)
                if k.lod == 0:
                    with k.shade(.5), k.tint('#aca392'): [k.box('paint', (u + .12, v - .12), (.26, .3), (z, z + .07), skip='back left right') for z in np.arange(lo + .3, hi - .2, .21)]
                continue
            g.pane(u, v, lo, hi, y - .02)
            if k.lod < 2:
                with k.tint(BLACK):
                    for q in ((1, 2) if k.lod == 0 else ()): x = u + (v - u) * q / 3; k.box('paint', (x - .035, x + .035), (y - .12, y - .02), (lo, hi), skip='back top bottom')
                    for x in (u, v - .1): k.box('paint', (x, x + .1), (y - .3, y - .02), (lo, hi), skip='back top bottom')
        for i in range(0, cols, 2):
            u, v = bay * i + .5, min(w, bay * (i + 2)) - .5
            k.plate('glass-shop', [(u, .1), (v, .1), (v, foot - .35), (u, foot - .35)], y=y + .45)
            with k.tint(BLACK):
                k.box('paint', (u, v), (y + .1, y + .5), (foot - .35, foot), skip='back'); k.plate('paint', [(u, foot), (v, foot), (v, band), (u, band)], y=y + .4)
                k.box('paint', (u, v), (y + .3, y + .5), (DEEP, .12), skip='back')
                if k.lod == 0: [k.box('paint', (x - .04, x + .04), (y + .3, y + .45), (.12, foot - .35), skip='back top bottom') for x in np.linspace(u, v, 5)[1:-1]]
        g.draw()


def white_podium(k, A, B, z1, cols):
    """North block: a dark ground floor, then three storeys of narrow windows in pairs between white uprights."""
    a, b = at(A, B); w = float(np.hypot(b[0] - a[0], b[1] - a[1])); bay = w / cols; g = Glass(k, next(seed), home=False); z0 = 8.7; h = (z1 - z0) / 3
    with k.on(a, b):
        if k.lod == 2:
            with k.tint(WHITE): k.plate('paint', [(0, z0), (w, z0), (w, z1), (0, z1)])
            with k.tint(BLACK): k.plate('paint', [(0, DEEP), (w, DEEP), (w, z0), (0, z0)])
            for i in range(cols): [g.pane(bay * (i + .16), bay * (i + .84), z0 + r * h + .7, z0 + (r + 1) * h - .1, -k.air) for r in range(3)]
            g.draw(); return
        with k.tint(WHITE):
            k.box('paint', (0, w), (0, .5), (z1 - .5, z1), skip='')
            for r in range(3): k.box('paint', (0, w), (0, .45), (z0 + r * h - .1, z0 + r * h + .7), skip='back' if r else 'back')
            for i in range(cols + 1):
                x = bay * i; k.box('paint', (max(0, x - .34), min(w, x + .34)), (-.04, .45), (z0, z1), skip='back top bottom')
                if k.lod < 2 and i < cols: k.box('paint', (x + bay / 2 - .13, x + bay / 2 + .13), (.02, .45), (z0, z1 - .5), skip='back top bottom')
        for r in range(3):
            for i in range(cols):
                x = bay * i; [g.pane(u, v, z0 + r * h + .7, z0 + (r + 1) * h - (.1 if r < 2 else .5), .42) for u, v in ((x + .34, x + bay / 2 - .13), (x + bay / 2 + .13, x + bay - .34))]
        # the foot: shop glass between dark piers, a clerestory above
        n = max(1, cols // 2); b2 = w / n
        with k.tint(BLACK):
            k.plate('paint', [(0, 4.2), (w, 4.2), (w, z0), (0, z0)], y=.7); k.box('paint', (0, w), (.1, .7), (4.0, 4.6), skip='back')
            for i in range(n + 1): x = b2 * i; k.box('paint', (max(0, x - .4), min(w, x + .4)), (0, .9), (DEEP, z0 - .1), skip='back top bottom')
        for i in range(n): u, v = b2 * i + .4, b2 * (i + 1) - .4; k.plate('glass-shop', [(u, .1), (v, .1), (v, 4.0), (u, 4.0)], y=.7); g.pane(u + .2, v - .2, 5.0, z0 - .5, .66)
        with k.shade(.4): k.box('concrete', (0, w), (.6, .8), (DEEP, .12), skip='back')
        g.draw()


def roof(k, ring, z, plant=None, high=2.6, crown_=True):
    r = ccw(at(*ring)); k.floor('lead', r, z=z)
    if crown_ and k.lod < 2:
        with k.tint(BLACK), k.shade(.6): k.prism('paint', offset(r, -2.4), (z, z + 2.6), skip='bottom')
    if plant:
        with k.tint('#5a5f63'): k.prism('paint', offset(r, -plant), (z, z + high), skip='bottom')


def cap(k, ring, z, kerb=.55):
    r = ccw(at(*ring)); k.floor('lead', offset(r, -.02), z=z - kerb)


def south_block(k):
    P0, P1 = 12.3, 12.3
    v, c, t, n = 72.0, 59.6, 78.8, 72.6
    with k.label('viola'):
        face(k, (1992.8, 1081.2), (1986.3, 1102.3), P0, v, 6, (3,), tall=3.9); face(k, (1986.3, 1102.3), (1989.2, 1103.2), P0, v, 1, tall=3.9)
        face(k, (1989.2, 1103.2), (2007., 1108.6), c, v, 5, (2,)); face(k, (2007., 1108.6), (2010.4, 1097.5), c, v, 3, (1,)); face(k, (2010.4, 1097.5), (2013.5, 1087.5), P0, v, 3, (1,), tall=3.9)
        face(k, (2013.5, 1087.5), (1992.8, 1081.2), P0, v, 6, (3,), tall=3.9)
        roof(k, ((1986.3, 1102.3), (1989.2, 1103.2), (2007., 1108.6), (2010.4, 1097.5), (2013.5, 1087.5), (1992.8, 1081.2)), v - H + .1, plant=5.5, high=4.4)
    with k.label('seventeen'):
        face(k, (1986.3, 1112.2), (2007., 1118.7), P0, c, 6, (2,), tall=3.9, blank=(5,)); face(k, (2007., 1118.7), (2013.5, 1098.5), P0, c, 6, (2, 4), tall=3.9)
        face(k, (1989.2, 1103.2), (1986.3, 1112.2), P0, c, 3, (), tall=3.9); face(k, (2013.5, 1098.5), (2010.4, 1097.5), P0, c, 1, tall=3.9)
        roof(k, ((1986.3, 1112.2), (2007., 1118.7), (2013.5, 1098.5), (2010.4, 1097.5), (2007., 1108.6), (1989.2, 1103.2)), c - H + .1)
    with k.label('trocadero'):
        lo = 16.8
        for A, B, m in (((2028.4, 1125.5), (2049.1, 1132.)  , 6), ((2049.1, 1132.), (2055.6, 1111.8), 6), ((2031.3, 1116.5), (2028.4, 1125.5), 3)): dark_floors(k, A, B, 10.4, lo, m)
        face(k, (2028.4, 1125.5), (2049.1, 1132.), lo, t, 6, (2,)); face(k, (2049.1, 1132.), (2055.6, 1111.8), lo, t, 6, (3,))
        face(k, (2055.6, 1111.8), (2052.5, 1110.8), 10.6, t, 1); face(k, (2031.3, 1116.5), (2028.4, 1125.5), lo, t, 3, (0,))
        face(k, (2052.5, 1110.8), (2034.8, 1105.2), n, t, 5, (2,)); face(k, (2034.8, 1105.2), (2031.3, 1116.5), n, t, 3, ())
        roof(k, ((2031.3, 1116.5), (2028.4, 1125.5), (2049.1, 1132.), (2055.6, 1111.8), (2052.5, 1110.8), (2034.8, 1105.2)), t - H + .1, plant=5.5, high=4.6)
    with k.label('north-east'):
        face(k, (2034.9, 1094.5), (2028.4, 1115.6), 10.6, n, 6, (3,)); face(k, (2028.4, 1115.6), (2031.3, 1116.5), 10.6, n, 1)
        face(k, (2052.5, 1110.8), (2055.6, 1100.8), 10.6, n, 3, (1,)); face(k, (2055.6, 1100.8), (2034.9, 1094.5), 10.6, n, 6, (2,))
        roof(k, ((2028.4, 1115.6), (2031.3, 1116.5), (2034.8, 1105.2), (2052.5, 1110.8), (2055.6, 1100.8), (2034.9, 1094.5)), n - H + .1)
    with k.label('podium'):
        out = ((1986.3, 1112.2), (2049.1, 1132.), (2057., 1096.2), (1992.8, 1081.2))
        tall_podium(k, (1986.3, 1112.2), (2049.1, 1132.), 0, P1, 18, louvre=(0, 1, 2, 3, 16, 17)); tall_podium(k, (1992.8, 1081.2), (1986.3, 1112.2), 0, P1, 8, louvre=(5, 6, 7))
        tall_podium(k, (2049.1, 1132.), (2057., 1096.2), 0, 10.6, 10, louvre=(0, 1, 2)); tall_podium(k, (2057., 1096.2), (1992.8, 1081.2), 0, P1, 18)
        cap(k, out, P1)
        if k.lod < 2:    # the rail of the garden on top
            with k.tint('#8a9195'): k.sweep('paint', offset(ccw(at(*out)), -.5), [(0, 0), (0, 1.0), (-.04, 1.0), (-.04, 0)], P1 - .02, caps=False)


def north_block(k):
    P, D = 21.5, 28.0; lo, hi = D + 21 * H, D + 28 * H
    A = (1971.4, 1021.3); W = (1970.4, 1043.9)    # west face of the 28 storeys: six bays
    a28 = ((1993.6, 1022.2), A, W, (1980.1, 1044.2), (1982.5, 1036.5), (1992.8, 1039.7)); a34 = ((1982.5, 1036.5), (1975.3, 1059.4), (1996.6, 1066.1), (2003.9, 1043.2))
    with k.label('lumina-28'):
        face(k, (1993.6, 1022.2), A, D, lo, 6, (3,)); face(k, A, W, D, lo, 6, (2, 4)); face(k, W, (1980.1, 1044.2), D, lo, 3, (1,)); face(k, (1992.8, 1039.7), (1993.6, 1022.2), D, lo, 5, (2,))
        roof(k, a28, lo - H + .1)
    with k.label('lumina-34'):
        face(k, (1980.1, 1044.2), (1975.3, 1059.4), D, hi, 4, (1,)); face(k, (1975.3, 1059.4), (1996.6, 1066.1), D, hi, 6, (2, 4)); face(k, (1996.6, 1066.1), (2003.9, 1043.2), D, hi, 6, (3,))
        face(k, (2003.9, 1043.2), (1992.8, 1039.7), D, hi, 3, (1,)); face(k, (1992.8, 1039.7), (1982.5, 1036.5), lo, hi, 3, ()); face(k, (1982.5, 1036.5), (1980.1, 1044.2), lo, hi, 2, ())
        roof(k, a34, hi - H + .1, plant=4.5, high=5.2)
    with k.label('lumina-podium'):
        E = ((2012.3, 1056.9), (2017.8, 1039.4), (2024.4, 1019.3), (2000.3, 1024.5), (1993.3, 1028.1)); low = 14.0
        for p, q, m in (((1993.6, 1022.2), A, 6), (A, W, 6), (W, (1980.1, 1044.2), 3), ((1980.1, 1044.2), (1975.3, 1059.4), 4), ((1975.3, 1059.4), (1996.6, 1066.1), 6), ((1996.6, 1066.1), (1999.4, 1057.4), 3)):
            white_podium(k, p, q, P, m); dark_floors(k, p, q, P, D, m)
        dark_floors(k, (1999.4, 1057.4), (2003.9, 1043.2), P, D, 4); dark_floors(k, (2003.9, 1043.2), (1992.8, 1039.7), P, D, 3); dark_floors(k, (1992.8, 1039.7), (1993.6, 1022.2), P, D, 5)
        for p, q, m in (((1999.4, 1057.4), (2012.3, 1056.9), 4), ((2012.3, 1056.9), (2024.4, 1019.3), 11), ((2024.4, 1019.3), (2000.3, 1024.5), 7), ((2000.3, 1024.5), (1993.3, 1028.1), 2)): tall_podium(k, p, q, 0, low, m)
        for p, q, m in (((1999.4, 1057.4), (2003.9, 1043.2), 4), ((2003.9, 1043.2), (1992.8, 1039.7), 3), ((1992.8, 1039.7), (1993.6, 1022.2), 5)):
            with k.on(*at(p, q)): 
                w = float(np.hypot(q[0] - p[0], q[1] - p[1])); g = Glass(k, next(seed)); punched(k, g, w, low - .6, P, m, (P - low + .6) / 2, WHITE, win=(1.5, 2.6), sill=.6); g.draw()
        cap(k, (*E, (1992.8, 1039.7), (2003.9, 1043.2), (1999.4, 1057.4)), low); k.floor('lead', ccw(at(*a28)), z=P); k.floor('lead', ccw(at(*a34)), z=P)
        # the low glazed link in the north, against the station
        q = at((1979.1, 1009.7), (1971.9, 1009.4), (1971.4, 1021.3), (1978.6, 1021.6)); r = ccw(q)
        with k.tint('#4a4d50'): k.prism('paint', r, (4.4, 19.0), skip='bottom')
        with k.tint(BLACK): k.prism('paint', offset(r, -.05), (DEEP, 4.4), skip='bottom top')
        with k.tint('#3d4043'):
            for i, w in k.edges(q):
                if k.lod == 0: [k.box('paint', (x - .04, x + .04), (-.06, 0), (4.6, 18.8), skip='back top bottom') for x in np.arange(.6, w, .6)]


def pavilion(k):
    """The four storeys between the two blocks and the railway: still a building site behind its boards, frame and floors up (map, November 2026)."""
    q = at((2037.2, 1074.5), (2057., 1079.8), (2066.1, 1045.7), (2046.3, 1040.4)); r = ccw(q)
    for i, w in k.edges(q):
        n = max(2, round(w / 5)); g = Glass(k, next(seed))
        punched(k, g, w, 0, 16.8, n, 4.2, SHADE, win=(w / n - .9, 3.1), sill=.6, reveal=.5); g.draw()
        with k.tint(SHADE): k.box('paint', (0, w), (0, .4), (DEEP, .02), skip='back bottom'); k.box('paint', (0, w), (0, .35), (16.8, 17.5), skip='bottom')
    k.floor('lead', r, z=16.9)


def fresh():
    global seed; seed = iter(range(50, 9999))
