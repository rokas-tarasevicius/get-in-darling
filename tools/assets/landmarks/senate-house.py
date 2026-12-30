"""Senate House, Charles Holden 1937, OSGB r11948662. Frame 35.7 degrees anticlockwise from east: x across the spine, y along
it. Heights from the laser: ranges round the courts 17.2, cross wings 24.4, spine 27.5, tower shoulders 30.3 and 33.3, shaft
44, 55 and 58.6, top 60.7, cap 62.9 m. Tower axis x 4.6, y 5.6. Portland stone on Cornish granite, storeys of 3.5 m."""
from lib import *

site = Site('senate-house', 'Senate House', 529923, 181890, radius=100, replaces=['r11948662', 'w97237908'])
S, P_, G, I, L = 'stone-portland', 'stone-granite', 'glass-window', 'iron-black', 'lead'
CX, CY, BASE = 4.6, 5.6, -6.2
WH = '#d9d9d2'


def win(k, x, z, w, h, bars=(3, 4), sill=.0): return Window(x, z, w, h, reveal=.28, bars=bars, frame='paint', tint=WH, sill=k.pick(sill, 0, 0), bar=.04)


def balcony(k, x, z, w):
    if k.lod == 2: return
    k.box(S, (x - w / 2, x + w / 2), (-.75, 0), (z - .3, z), bevel=.03, skip='back')
    if not k.lod: k.railing(I, [(x - w / 2 + .06, 0), (x - w / 2 + .06, -.7), (x + w / 2 - .06, -.7), (x + w / 2 - .06, 0)], z, .95, spacing=.24, spikes=False)


def range_(k, ring, h, skip=(), rows=None, front=()):
    """A wing round part of a plan: granite foot, storeys of windows, a plain cornice and flat roof."""
    rows = rows or [(1.2, 1.7, 1.5), (4.9, 3.1, 1.45), (9.5, 2.5, 1.3), (13.4, 2.0, 1.3), (17.6, 2.0, 1.2), (21.0, 1.8, 1.2)]
    use = [r for r in rows if r[0] + r[1] < h - .9]
    for i, w in k.edges(ring):
        if i in skip: k.wall(S, [(0, BASE), (w, BASE), (w, h), (0, h)]); continue
        n = max(1, round(w / k.pick(4.0, 4.4, 4.4))); b = w / n
        if k.lod == 2:
            k.plate(S, rect(w, h - BASE, w / 2, BASE)); k._quads(G, [[(b * (j + .5) + s * r[2] / 2, -.12, r[0] + t * r[1]) for s, t in ((-1, 0), (1, 0), (1, 1), (-1, 1))] for j in range(0, n) for r in use[1::2]], win=400); continue
        if k.lod:
            k.plate(S, rect(w, h - BASE, w / 2, BASE)); k._quads(G, [[(b * (j + .5) + s * r[2] / 2, -k.air, r[0] + t * r[1]) for s, t in ((-1, 0), (1, 0), (1, 1), (-1, 1))] for j in range(n) for r in use], win=400); k.box(P_, (0, w), (-.22, 0), (BASE, .75), skip='back bottom'); k.box(S, (0, w), (-.3, 0), (4.0, 4.45), skip='back'); continue
        for odd in (0, 1):
            at = [(b * (j + .5),) for j in range(n) if j % 2 == odd]
            if not at: continue
            with k.piece() as p:
                k.wall(S, [(-b / 2, BASE), (b / 2, BASE), (b / 2, h), (-b / 2, h)], [win(k, 0, z, ww, hh, (2, 4) if hh > 3 else (2, 3)) for z, hh, ww in use])
                if odd: balcony(k, 0, 4.85, 2.1); balcony(k, 0, 9.45, 1.9)
                k.box(P_, (-b / 2, b / 2), (-.22, 0), (BASE, .75), skip='back bottom left right'); k.box(S, (-b / 2, b / 2), (-.3, 0), (4.0, 4.45), skip='back left right'); k.box(S, (-b / 2, b / 2), (-.1, 0), (3.55, 3.7), skip='back left right')
            k.stamp(p, at)
    k.sweep(S, ring, [(0, -1.0), (.16, -.95), (.16, -.6), (.42, -.5), (.42, -.05), (0, 0)], h, closed=True); k.floor(L, ring, z=h - .05)


def block(k, x0, x1, y0, y1, z0, z1, cham=0., cap=.35):
    """One stage of the tower: a box with cut corners and a shallow double cornice."""
    c = cham; r = [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)] if c else [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    k.prism(S, r, (z0, z1), skip='bottom')
    if cap: k.sweep(S, r, [(0, -1.2), (.12, -1.15), (.12, -.7), (cap, -.6), (cap, -.1), (0, 0)] if k.lod < 2 else [(0, -1.2), (cap, -.6), (0, 0)], z1)
    if k.lod < 2: k.box(S, (x0 + .5, x1 - .5), (y0 + .5, y1 - .5), (z1 - .1, z1 + .5), skip='bottom')


def slits(k, a, b, cols, z0, z1, w=.8, h=1.75, step=3.5):
    """Rows of narrow windows on a face from a to b, at these distances either side of its middle."""
    L = hypot(b[0] - a[0], b[1] - a[1]); n = int((z1 - z0) / step + .01)
    with k.on(a, b), k.at(L / 2):
        if k.lod == 2:
            with k.shade(.3):
                for x in sorted({round(c / 2.6) * 2.6 for c in cols}):
                    for s in (-1, 1):
                        if x: k.box(G, (s * x - .55, s * x + .55), (-.13, 0), (z0, z0 + max(1.2, n * step - 1.6)), skip='back')
            return
        with k.piece() as p:
            for x in cols:
                for s in (-1, 1) if x else (1,):
                    with k.shade(.42): k.plate(G, rect(w, h, s * x, 0), y=-k.air, win=int(x * 40) + s + 200)
                    if not k.lod:    # the opening is a dark recess: jambs, a sill, one bar
                        k.trim(S, [(s * x - w / 2, 0), (s * x + w / 2, 0), (s * x + w / 2, h), (s * x - w / 2, h)], [(0, 0), (0, .09), (.09, .09), (.09, 0)], closed=True)
                        with k.tint(WH): k.box('paint', (s * x - .02, s * x + .02), (-.045, -.014), (0, h), skip='back top bottom'); k.box('paint', (s * x - w / 2, s * x + w / 2), (-.045, -.014), (h * .5, h * .5 + .04), skip='back left right')
        k.stamp(p, [(0, 0, z0 + j * step) for j in range(n)])


def tower(k):
    W, E = CX - 7.0, CX + 7.0
    f = lambda y: (CY - y, CY + y)
    # Shoulders, shaft and top, each narrower along the spine. The faces to Malet Street and Russell Square are 24 m wide.
    block(k, W + .6, E - .6, *f(26), BASE, 27.6, 0, .4); block(k, W + .4, E - .4, *f(20.5), 20, 30.4, 1.0); block(k, W + .2, E - .2, *f(17.2), 25, 33.6, 1.0)
    block(k, W - .4, E + .4, *f(13.4), BASE, 44.4, 1.3); block(k, W + .2, E - .2, *f(12.2), 40, 55.2, 1.3); block(k, W + .4, E - .4, *f(10.4), 50, 58.8, 1.2); block(k, W + 1.0, E - 1.0, *f(9.0), 55, 61.0, 1.0); block(k, W + 3, E - 3, *f(4.4), 60, 63.0, .6)
    k.tube(I, [(CX, CY, 63), (CX, CY, 70)], [.09, .04])
    for s in (-1, 1):
        x = W if s < 0 else E; face = lambda d, y: ((x + s * d, CY + y), (x + s * d, CY - y)) if s < 0 else ((x + s * d, CY - y), (x + s * d, CY + y))
        # The central pier runs unbroken from the door to the top.
        a, b = face(1.35, 3.3)
        with k.on(a, b):
            k.box(S, (0, 6.6), (0, 3), (BASE, 52), bevel=.08, skip='bottom'); k.box(S, (.5, 6.1), (.5, 3), (51, 57.6), bevel=.08, skip='bottom')
            if k.lod < 2:
                for z in (9.5, 28.2, 33.4): k.box(S, (-.1, 6.7), (-.14, 1), (z, z + .5), bevel=.03, skip='back')
        slits(k, *face(.4, 13.4), (4.4, 5.6, 6.8, 10.2, 11.3), 10.3, 44); slits(k, *face(-.2, 12.2), (4.4, 5.6, 6.8, 9.9), 45.4, 54.6); slits(k, *face(-.4, 10.4), (4.4, 5.6, 6.8), 55.7, 58.3, h=1.5); slits(k, *face(-1.0, 9.0), (4.6, 5.8, 7.0), 59.2 - .1, 61, h=1.0, step=1.8)
        slits(k, *face(-.6, 24), (14.9, 16.4, 20.5, 22), 6.5, 27.3)
        with k.on(*face(.4, 13.4)), k.at(13.4):
            for y in (5.2, 8.0, 10.8):    # tall lights of the great halls
                for q in (-1, 1):
                    if k.lod < 2: k.window(S, win(k, q * y, 2.6, 1.5, 5.4, (3, 8)), y=-.02) if False else None
                    k.plate(G, rect(1.5, 5.4, q * y, 2.6), y=-k.air, win=555)
                    if not k.lod:
                        k.trim(S, [(q * y - .75, 2.6), (q * y + .75, 2.6), (q * y + .75, 8), (q * y - .75, 8)], [(0, 0), (0, .16), (.2, .16), (.2, 0)], closed=True)
                        with k.tint(WH):
                            for t in (-.25, .25): k.box('paint', (q * y + t - .025, q * y + t + .025), (-.06, 0), (2.6, 8), skip='back top bottom')
                            for t in range(1, 8): k.box('paint', (q * y - .75, q * y + .75), (-.06, 0), (2.6 + t * .675, 2.64 + t * .675), skip='back left right top bottom')
        # The porch with three openings.
        a, b = face(3.4, 5.2)
        with k.on(a, b):
            k.box(S, (0, 10.4), (0, 5), (BASE, 6.4), bevel=.06, skip='bottom'); k.box(P_, (-.1, 10.5), (-.12, 5), (BASE, .7), bevel=.04, skip='bottom'); k.box(S, (-.25, 10.65), (-.35, 5), (5.8, 6.5), bevel=.05)
            for x in (2.5, 5.2, 7.9):
                with k.shade(.25): k.plate('glass-shop', rect(1.7, 4.0, x, .3), y=-k.air * 1.5)
                if k.lod < 2: k.box('gilt', (x - .85, x + .85), (-.08, 0), (4.35, 4.75), skip='back')
        with k.on(*face(0, 26)):
            for y in (12, 40): k.flood(y, -9, .5, (y, 0, 26), 3200, 5200)
            for y in (18, 34): k.flood(y, -3.5, 28.3, (y, .5, 45), 3200, 2600)


def build(k):
    with k.at(yaw=35.7):
        with k.label('tower'): tower(k)
        with k.label('south'):
            range_(k, [(-32.8, -62.3), (42.2, -62.3), (42.2, -51.7), (-32.8, -51.7)], 17.3, skip=()); range_(k, [(-32.8, -52), (-22.5, -52), (-22.5, -23.6), (-32.8, -23.6)], 17.3, skip=(0, 2)); range_(k, [(32, -52), (42.2, -52), (42.2, -23.6), (32, -23.6)], 17.3, skip=(0, 2))
            range_(k, [(-32.9, -23.6), (42.2, -23.6), (42.2, -12.6), (-32.9, -12.6)], 24.6); range_(k, [(-1.6, -56), (10.8, -56), (10.8, -20), (-1.6, -20)], 27.4, skip=(0, 2))
        with k.label('north'):
            range_(k, [(-32.8, 23.9), (42.3, 23.9), (42.3, 35.1), (-32.8, 35.1)], 24.4); range_(k, [(-32.8, 35), (-22.4, 35), (-22.4, 74.5), (-32.8, 74.5)], 17.1, skip=(0,)); range_(k, [(-22.6, 63.3), (0, 63.3), (0, 74.5), (-22.6, 74.5)], 17.1, skip=(1, 3)); range_(k, [(-1.1, 30), (10.4, 30), (10.4, 79.9), (-1.1, 79.9)], 27.5, skip=(0,))


export(site, build, 'Stewart House and the SOAS buildings next door stay with the street builder. [exempt laser: the light wells inside are filled in]')
