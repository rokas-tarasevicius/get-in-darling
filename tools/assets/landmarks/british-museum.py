"""The British Museum, Robert Smirke 1823 to 1852, OSGB r177044, with the railings on Great Russell Street (1852) and the King
Edward VII galleries on Montague Place (1914). Frame: x along the south front, 36.4 degrees from east, y north-west.
All 48 column centres are the map's: pitch 4.85 m, centre line x 11.15. Heights from the laser: floor 1.9, architrave 15.6,
wing cornice 20.1, pediment apex 26.1, houses 16.3, north front 23.4, reading room 37.9 m. Column 13.7 m by 1.52 m.
Railing on the line y -67, granite piers 5.3 m high, read off June 2026 street views. Datum 26.18 OD in the forecourt."""
from lib import *

site = Site('british-museum', 'British Museum', 530085, 181660, radius=200, replaces=['r177044'])
S, B, I, G, P_ = 'stone-portland', 'stone-bath', 'iron-black', 'glass-window', 'stone-dark'
Z0, FL, AR, TOP, C = -6.6, 1.9, 15.6, 20.1, 11.15
ROW = [(-44.8, y) for y in (-23.6, -27.7)] + [(x, -32.0) for x in (-44.75, -39.9, -35.1, -30.4, -25.6, -20.8)] + [(-20.8, y) for y in (-27.1, -22.3, -17.5, -12.7, -7.85)] + [(x, -7.9) for x in (-15.8, -10.9)]
ROW = ROW + [(2 * C - x, y) for x, y in ROW] + [(x, y) for x in (-5.9, -1.0, 3.9, 8.7, 13.6, 18.4, 23.3, 28.1) for y in (-12.7, -7.9)]


def mirror(pts): return [*pts, *[(2 * C - x, y) for x, y in pts[::-1]]]


# Face of the architrave, from the back of the west wing round to the back of the east one.
LINE = mirror([(-45.65, -14), (-45.65, -32.85), (-19.95, -32.85), (-19.95, -8.75), (-6.75, -8.75), (-6.75, -13.55)])
FOOT = mirror([(-46.3, -14), (-46.3, -33.6), (-19.2, -33.6), (-19.2, -9.5), (-7.5, -9.5), (-7.5, -14.3)])


def wall_windows(k, w, xs, big=True):
    ws = [Window(x, 4.4, 1.9, 4.7, reveal=.35, bars=(3, 5), frame='paint', tint='#6d6a60', surround=k.pick(.42, 0, 0), proud=.14, sill=k.pick(.3, 0, 0)) for x in xs]
    k.wall(S, [(0, Z0), (w, Z0), (w, AR + 2), (0, AR + 2)], ws)
    if k.lod < 2:
        for x in xs: k.box(S, (x - 1.75, x + 1.75), (-.42, 0), (9.65, 10.05), bevel=.05, skip='back')
        k.box(S, (0, w), (-.12, 0), (3.6, 3.95), skip='back left right')


def ionic(k, h, r, flutes=0):
    """A lighter Ionic column than the kit's: the volutes are plain scrolls, which is all you see across the forecourt."""
    k.column(S, h - .9 * r, r, order='plain', flutes=k.pick(flutes, 0, 0))
    if k.lod == 2: return
    if k.lod: k.box(S, (-r * 1.5, r * 1.5), (-r * 1.05, r * 1.05), (h - .95 * r, h - .05), skip='top'); return
    t = r * .84
    with k.at(z=h - .95 * r):
        for x in (-1, 1): k.extrude(S, circle(t * .62, k.pick(12, 5, 4), x * t * 1.08, t * .42), (-t * 1.16, t * 1.16), skip='')
        k.box(S, (-t * 1.05, t * 1.05), (-t * 1.1, t * 1.1), (t * .45, t * .98), skip='left right')
        k.box(S, (-t * 1.35, t * 1.35), (-t * 1.25, t * 1.25), (t * .95, .95 * r))
        if not k.lod:
            for x in (-1, 1):
                for f in (0, 180):
                    with k.at(yaw=f): k.trim(S, circle(t * .4, 10, x * t * 1.08, t * .42), [(0, 0), (0, .05), (.09, .05), (.09, 0)], -t * 1.16, closed=True, caps=False)


def cella(k):
    """The walls behind the columns."""
    west = [(-40.2, -14), (-40.2, -27.4), (-24.7, -27.4), (-24.7, -2.4), (C - .01, -2.4)]
    xs = [[], [3.0, 7.75, 12.5], [3.4, 8.3, 13.1, 18.0], [4.05, 8.85, 13.7, 21.0, 26.0, 30.8]]
    for flip in (False, True):
        ring = [(2 * C - x, y) for x, y in west][::-1] if flip else west; sets = xs[::-1] if flip else xs
        for a, b, s in zip(ring, ring[1:], sets):
            with k.on(a, b): w = hypot(b[0] - a[0], b[1] - a[1]); wall_windows(k, w, [w - x for x in s] if flip else s)
    with k.at(C, -2.4):    # the great door
        with k.shade(.3): k.plate('glass-shop', rect(3.3, 6.6, 0, FL), y=-k.air)
        k.trim(S, [(1.65, FL), (1.65, FL + 6.6), (-1.65, FL + 6.6), (-1.65, FL)], [(0, 0), (0, .2), (.75, .3), (.75, 0)])
        k.box(S, (-2.9, 2.9), (-.7, 0), (FL + 7.5, FL + 8.1), bevel=.06, skip='back')


def tympanum(k):
    """Westmacott's Progress of Civilisation: fifteen figures, tallest in the middle, lying down at the ends."""
    if k.lod == 2: return
    r = random.Random(4); w = 15.6
    for i in range(-8, 9):
        x = i * 1.8 + r.uniform(-.25, .25); room = (w - abs(x)) * .285; h = min(3.5, room * .93) if i else 3.9
        if h < .55: continue
        with k.at(x, -.35, .1):
            if h > 1.7:
                k.lathe(S, [(.42, 0), (.5, h * .1), (.3, h * .48), (.42, h * .72), (.17, h * .84)], n=k.pick(9, 5, 3)); k.ball(S, h * .085, 0, -.05, h * .92, n=k.pick(8, 5, 3))
                if not k.lod:
                    s = r.choice((-1, 1)); k.tube(S, [(s * .3, 0, h * .7), (s * .62, -.15, h * .55), (s * .5, -.3, h * .42)], .1, n=5); k.tube(S, [(-s * .3, 0, h * .7), (-s * .65, 0, h * .8), (-s * .85, 0, h * 1.0)], .09, n=5)
            else:
                s = 1 if x < 0 else -1; k.tube(S, [(-s * 1.0, 0, .2), (-s * .3, 0, .32), (s * .35, 0, h * .55), (s * .5, 0, h * .8)], [.12, .24, .3, .16], n=k.pick(7, 4, 3)); k.ball(S, .19, s * .55, 0, h * .92, n=k.pick(7, 4, 3))
    

def south(k):
    with k.label('columns'):
        with k.piece() as p: ionic(k, AR - FL, .76, 9)
        k.stamp(p, [(x, y, FL, 90 if abs(x - C) > 31 and -30 < y < -9 and abs(abs(x - C) - 31.95) > 1 and abs(abs(x - C) - 55.9) < 1 else 0) for x, y in ROW])
    with k.label('walls'): cella(k)
    # Platform, steps and the entablature that ties it all together.
    k.prism(P_ if False else S, FOOT + [(70, 5), (-48, 5)], (Z0, FL), skip='bottom')
    if k.lod < 2:
        k.sweep(S, FOOT, [(0, FL - .3), (.12, FL - .25), (.12, FL - .02), (0, FL)], closed=False, caps=False); k.sweep(S, FOOT, [(0, Z0), (.25, Z0), (.25, .35), (0, .5)], closed=False, caps=False)
    with k.at(C, -14.25): k.steps(P_, 32.6, k.pick(13, 6, 2), z=FL, rise=FL / k.pick(13, 6, 2) * 1.12, going=4.3 / k.pick(13, 6, 2))
    for s in (-1, 1): k.box(S, (C + s * 16.4 - (.0 if s > 0 else 2.2), C + s * 16.4 + (2.2 if s > 0 else 0)), (-18.6, -14), (Z0, FL), skip='bottom back')
    ring = LINE + [(58, 3), (-35, 3)]
    k.prism(S, ring, (AR, TOP - .3), skip='')
    k.sweep(S, LINE, k.pick([(0, 0), (.0, .62), (.05, .64), (.05, 1.2), (.1, 1.22), (.1, 1.62), (.24, 1.75), (.24, 1.85), (0, 1.9)], [(0, 0), (.08, 1.3), (.22, 1.8), (0, 1.9)], [(0, 0), (.2, 1.8), (0, 1.9)]), AR, closed=False)
    k.sweep(S, LINE, k.pick([(0, 0), (.12, .05), (.2, .2), (.5, .45), (.95, .5), (.95, .85), (1.1, 1.05), (1.12, 1.2), (0, 1.3)], [(0, 0), (.3, .3), (.95, .5), (1.1, 1.2), (0, 1.3)], [(0, 0), (1.0, .5), (1.1, 1.2), (0, 1.3)]), TOP - 1.3, closed=False)
    if not k.lod:
        with k.piece() as p: k.box(S, (-.13, .13), (-.2, 0), (0, .3), skip='back top')
        k.stamp(p, k.along(LINE, .46, closed=False, z=TOP - 1.25, out=.18))
    k.prism(S, offset(LINE + [(58, 3), (-35, 3)], -1.2), (TOP - .4, TOP + .65), skip='bottom')
    # The portico's pediment and the roof behind it.
    with k.at(C, -13.55, TOP - .12):
        with k.piece() as p: tympanum(k)
        with k.soot(.62): k.pediment(S, 35.8, 5.35, 0, 1.1, .95, deep=.9)
        k.extrude(S, [(-18.6, 0), (18.6, 0), (0, 5.75)], (.95, 13.5), skip='bottom')
        k.box(S, (-17.9, 17.9), (0, 1), (-.1, .06), skip='bottom')
        k.stamp(p, [(0, .55, .1)])
        k.tube('paint', [(0, 6, 5), (0, 6, 14)], [.09, .05])


def bulk(k):
    """Everything behind: galleries, the glass roof of the Great Court, the reading room."""
    k.prism(S, [(-69.9, -2.4), (67.7, -2.4), (67.7, 135.6), (-69.4, 135.6)], (Z0, 18.9), holes=[[(-25, 18), (47.6, 18), (47.6, 115), (-25, 115)]])
    k.prism('slate', [(-66, 2), (64, 2), (64, 14), (-66, 14)], (18.8, 21.2)); k.prism('lead', [(-64, 20), (-30, 20), (-30, 130), (-64, 130)], (18.8, 20.4)); k.prism('lead', [(51, 20), (63, 20), (63, 130), (51, 130)], (18.8, 20.4))
    ring = [(-25, 18), (47.6, 18), (47.6, 115), (-25, 115)]; k.roof(ring, 19.2, [('glass-curtain', 17, 14)], top='glass-curtain')
    k.lathe(S, [(20.5, 18), (20.5, 26.5), (20.9, 26.8), (20.9, 27.3)], 11.1, 69, n=k.pick(40, 20, 10)); k.lathe('copper-green', [(20, 27.3), (18.6, 30), (15.5, 33), (10.5, 35.7), (5, 37.2), (3, 37.4), (3, 38.6), (0, 39.4)], 11.1, 69, n=k.pick(40, 20, 10), angle=30)
    for ring, h in (([(-87.1, 19), (-87.1, -19.8), (-46, -19.8), (-46, 5), (-69.9, 5), (-69.9, 19)], 18.6), ([(61.3, -13.6), (61.3, -20), (84, -20), (84, -15.2), (106.5, -15.2), (106.5, 24), (67.7, 24), (67.7, -13.6)], 18.2), ([(-95.6, 30), (-69.5, 30), (-69.5, 107), (-95.6, 107)], 15.5), ([(-84, 132.6), (-5.5, 132.6), (-5.5, 156), (-84, 156)], 21.5), ([(24.6, 135.6), (66, 135.6), (66, 160), (24.6, 160)], 20)):
        k.prism(S, ring, (Z0, h), skip='bottom'); k.moulding(S, ring, h - .7, .8, .5)
        if k.lod < 2:
            for i, w in k.edges(ring):
                if w < 9: continue
                n = max(1, round(w / 4.4))
                with k.piece() as p:
                    for z, h1 in ((3.2, 2.6), (8.4, 3.1), (13.6, 2.0)):
                        if z + h1 > h - 1.2: continue
                        k.plate(G, rect(1.5, h1, 0, z), y=-k.air * 3, win=k.random.randint(1, 900)); k.lod or h == 21.5 or h == 20 or k.trim(S, [(-.75, z), (.75, z), (.75, z + h1), (-.75, z + h1)], [(0, 0), (0, .16), (.24, .16), (.24, 0)], closed=True)
                k.stamp(p, [(w * (j + .5) / n,) for j in range(n)])


def house(k, x0, x1):
    """The officers' houses either side of the forecourt: three storeys between giant pilasters, a pediment to the street."""
    y0, y1 = -57.6, -22.8; ring = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; h = 13.4
    k.prism(S, ring, (h, 15.2), skip='bottom'); k.moulding(S, ring, h - .1, 1.25, .75); 
    for i, w in k.edges(ring):
        n = 3 if w < 20 else 7; bw = w / n
        rows = [Window(0, .6, 1.35, 2.6, reveal=.22, bars=(2, 3), frame='paint', tint='#e6e3d8', surround=k.pick(.2, 0, 0)), Window(0, 5.1, 1.35, 2.9, reveal=.22, bars=(2, 3), frame='paint', tint='#e6e3d8', surround=k.pick(.24, 0, 0), sill=k.pick(.2, 0, 0)), Window(0, 10.0, 1.3, 1.7, reveal=.2, bars=(3, 2), frame='paint', tint='#e6e3d8', surround=k.pick(.2, 0, 0))]
        if k.lod == 2:
            k.plate(S, rect(w, h - Z0, w / 2, Z0)); k._quads(G, [[(bw * (j + .5) + s * .7, -.12, o.z + t * o.h) for s, t in ((-1, 0), (1, 0), (1, 1), (-1, 1))] for j in range(0, n, 1) for o in rows[1:]], win=500); continue
        with k.piece() as p:
            k.wall(S, [(-bw / 2, Z0), (bw / 2, Z0), (bw / 2, h), (-bw / 2, h)], rows)
            k.box(S, (-1.05, 1.05), (-.3, 0), (8.35, 8.65), bevel=.03, skip='back'); k.box(S, (-bw / 2, bw / 2), (-.16, 0), (3.95, 4.35), skip='back left right')
        k.stamp(p, [(bw * (j + .5),) for j in range(n)])
        for j in range(n + 1): x = min(max(bw * j, .5), w - .5); k.box(S, (x - .48, x + .48), (-.24, 0), (4.35, h - .1), bevel=.03, skip='back bottom top')
    with k.at((x0 + x1) / 2, y0, 14.55): k.pediment(S, x1 - x0, 2.5, 0, .7, .6, deep=.25); k.extrude('slate', [(-7.9, 0), (7.9, 0), (0, 2.6)], (.2, y1 - y0 - .3), skip='bottom')
    for y in (-50, -40, -30): k.chimney(S, 1.2, 2.4, 2.8, (x0 + x1) / 2 + 2, y, 15.2, pots=4)


def pier(k, x, y, words=True):
    with k.at(x, y):
        k.prism(P_, rect(3.5, 3.5, 0, -1.75), (Z0, .9), skip='bottom'); k.loft(P_, [[(a * s, b * s, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, z in ((1.75, .9), (1.45, 1.2), (1.38, 1.3), (1.32, 4.35))], caps=False)
        k.lathe(P_, [(q * sqrt(2), z) for q, z in ((1.32, 4.35), (1.42, 4.42), (1.42, 4.6), (1.72, 4.85), (1.85, 4.9), (1.85, 5.1), (1.25, 5.3), (0, 5.3))], n=4, turn=45)
        if k.lod: return
        for z in (1.95, 2.55, 3.15, 3.75): k.box('stone-dark', (-1.345, 1.345), (-1.345, 1.345), (z, z + .025), skip='top bottom')
        if words:
            with k.at(y=-1.36):
                k.text(I, 'The British', 0, 3.45, .3, .04); k.text(I, 'Museum', 0, 3.05, .3, .04); k.box(I, (-.5, .5), (-.07, 0), (1.5, 2.75), skip='back')
                with k.tint('#3d4a55'): k.box('paint', (-.42, .42), (-.09, -.05), (1.58, 2.67), skip='back')


def spears(k, a, b, z0, h, urns=0.):
    """Smirke's railing: stout round bars with knops and spearheads, two rails, urn-topped standards."""
    L = hypot(b[0] - a[0], b[1] - a[1])
    with k.on(a, b):
        for z, t in ((.12, .09), (h * .42, .07), (h * .84, .09)): k.box(I, (0, L), (-.04, .04), (z0 + z, z0 + z + t), skip='left right')
        if k.lod == 2: return
        n = round(L / k.pick(.33, 1.8, 1))
        with k.piece() as p:
            q = k.pick(1.15, 1.7, 1)
            k.lathe(I, [(.032 * q, 0), (.032 * q, h * .8), (.075, h * .84), (.05, h * .92), (0, h)] if not k.lod else [(.05, 0), (.05, h * .9), (0, h)], n=k.pick(4, 3, 3), turn=0)
        k.stamp(p, [(L * (j + .5) / n, 0, z0) for j in range(n)])
        if urns:
            m = max(1, round(L / urns))
            with k.piece() as p: k.lathe(I, [(.34, 0), (.34, .12), (.16, .3), (.24, .5), (.12, .7), (.12, h * .92), (.2, h * .97), (.12, h * 1.02), (.33, h * 1.1), (.36, h * 1.14), (.1, h * 1.16)], n=k.pick(10, 5, 4))
            k.stamp(p, [(L * j / m, 0, z0) for j in range(1, m)])


def street(k):
    y = -67.0; W, E = -75.6, 2 * C + 75.6; a, b = C - 8.1, C + 8.1
    for x in (W, a, b, E): pier(k, x, y, x in (a, b))
    for x0, x1 in ((W + 1.7, a - 1.7), (b + 1.7, E - 1.7), (W - 7.5, W - 1.7)):
        k.box(P_, (x0, x1), (y - .32, y + .32), (Z0, .52), bevel=.04, skip='bottom'); k.box(P_, (x0, x1), (y - .38, y + .38), (.42, .62), bevel=.03) if k.lod < 2 else None
        spears(k, (x0, y), (x1, y), .62, 3.25, 7.3)
    k.box(P_, (E + 1.7, E + 6), (y - .32, y + .32), (Z0, .6), skip='bottom'); spears(k, (E + 1.7, y), (E + 6, y), .6, 3.25)
    # The gates: fixed panels by the piers, a post each side, the middle pair open.
    for s in (-1, 1):
        with k.at(C, y, mirror=s < 0):
            for x in (6.4, 3.4): k.lathe(I, [(.3, -.6), (.3, .2), (.17, .5), (.17, 3.5), (.27, 3.7), (.15, 3.9), (.24, 4.15), (0, 4.6)], x, 0, n=k.pick(10, 6, 4))
            spears(k, (3.5, 0), (6.3, 0), -.3, 3.6); spears(k, (3.4, 0), (2.9, 3.2), -.3, 3.6)
            if k.lod < 2:
                for p, q in (((3.5, 0), (6.3, 0)), ((3.4, 0), (2.9, 3.2))):
                    with k.on(p, q):
                        w = hypot(q[0] - p[0], q[1] - p[1])
                        with k.soot(.8): k.box(I, (0, w), (-.03, .03), (-.25, .35), skip=''); k.box(I, (0, w), (-.03, .03), (3.0, 3.35), skip='')
                        if not k.lod:
                            for j in range(9): k.lathe('gilt', [(.0, 0), (.05, .08), (0, .22)], w * (j + .5) / 9, 0, 1.75, n=5)
    # Lamp clusters on the forecourt walls.
    for s in (-1, 1):
        with k.at(C + s * 10.6, -20.5):
            k.box(S, (-.9, .9), (-.9, .9), (Z0, 1.3), bevel=.04, skip='bottom')
            k.lathe(I, [(.4, 1.3), (.16, 1.8), (.12, 4.4), (.3, 4.6), (.05, 5.0)], n=k.pick(10, 6, 4))
            for t in range(4):
                x, y1 = .85 * cos(t * pi / 2 + .5), .85 * sin(t * pi / 2 + .5)
                if k.lod < 2: k.tube(I, [(0, 0, 4.0), (x, y1, 4.0), (x, y1, 4.3)], .05, n=4)
                k.ball('clock-face', .24, x, y1, 4.55, n=k.pick(10, 5, 4))
            k.ball('clock-face', .28, 0, 0, 5.3, n=k.pick(10, 5, 4))


def north(k):
    """John James Burnet's front to Montague Place: twenty engaged Ionic columns over a plain base."""
    a, b = (59.8, 177.7), (-38.6, 177.7); w = 98.4; n = 21; p_ = (w - 3) / n
    k.prism(S, [(-38.6, 158), (59.8, 158), (59.8, 176.3), (-38.6, 176.3)], (Z0, 23.6), skip='bottom'); k.prism('lead', [(-36, 160), (57, 160), (57, 174), (-36, 174)], (23.5, 26))
    for x0, x1 in ((59.8, 69.2), (-48.1, -38.6)): k.prism(S, [(x0, 160), (x1, 160), (x1, 178.2), (x0, 178.2)], (Z0, 21.5), skip='bottom')
    with k.on(a, b):
        k.box(S, (0, w), (-.4, 1.4), (Z0, 4.5), bevel=.05, skip='bottom'); k.box(S, (0, w), (-.45, 1.6), (15.8, 17.2), skip=''); k.box(S, (0, w), (-.35, 1.6), (17.2, 18.4)); k.box(S, (0, w), (-1.2, 1.6), (18.4, 19.3), bevel=.08); k.box(S, (0, w), (-.1, 1.6), (19.2, 23.4), bevel=.05)
        if k.lod < 2: k.box(S, (0, w), (-.35, 1.6), (22.9, 23.4), bevel=.05)
        with k.piece() as q:
            for z, h in ((6.0, 4.9), (12.2, 2.3)):
                k.plate(G, rect(2.2, h, 0, z), y=1.35 - k.air * 3, win=k.random.randint(1, 900))
                if k.lod < 2: k.trim(S, [(-1.1, z), (1.1, z), (1.1, z + h), (-1.1, z + h)], [(0, 0), (0, .2), (.3, .2), (.3, 0)], 1.35, closed=True)
                if not k.lod:
                    with k.tint('#514f49'):
                        for x in (-.37, .37): k.box('paint', (x - .04, x + .04), (1.25, 1.33), (z, z + h), skip='back')
                        for j in range(1, int(h / 1.2)): k.box('paint', (-1.1, 1.1), (1.26, 1.33), (z + j * 1.2, z + j * 1.2 + .05), skip='back left right top bottom') if h > 3 else None
            k.plate(G, rect(1.9, 1.3, 0, 1.6), y=-.4 - k.air, win=333)
        k.stamp(q, [(1.5 + p_ * (j + .5),) for j in range(n)])
        with k.piece() as q: ionic(k, 11.3, .68)
        k.stamp(q, [(1.5 + p_ * j, .55, 4.5) for j in range(1, n)])
        with k.at(w / 2 + .02): k.plate(I, rect(3, 4.2, 0, .2), y=-.42 - k.air); k.box(S, (-2.4, 2.4), (-1.2, -.3), (4.6, 5.1), bevel=.05)
        for x in np.linspace(6, w - 6, 6): k.flood(x, -5.5, .8, (x, 0, 13), 3000, 2600)


def build(k):
    with k.at(yaw=36.4):
        for n, f in (('south', south), ('bulk', bulk), ('street', street), ('north', north)):
            with k.label(n): f(k)
        with k.label('houses'): house(k, -77.3, -61.5); house(k, 83.8, 99.4)
        for x in (-14, 36.3): k.flood(x, -17, .3, (x, -8, 14), 2700, 2600)
        for x in (-3.4, 6.3, 16, 25.7): k.flood(x, -21, .4, (x, -12, 15), 2700, 3300)
        k.flood(C, -33, .5, (C, -13, 22.5), 2700, 7000)
        for s in (-1, 1):
            for x in (24.5, 34.2, 43.9): k.flood(C + s * x + s * 5, -42, .4, (C + s * x + s * 5, -32, 14), 2700, 3300)
            k.flood(C + s * 21.5, -24.5, .4, (C + s * 31, -24.5, 13), 2700, 2400)


export(site, build, 'South front, forecourt railings, houses and north front. Side galleries are plain. [exempt laser: the glass roof of the Great Court reads as a pit from the air]')
