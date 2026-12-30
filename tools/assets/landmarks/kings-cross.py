"""King's Cross station, Lewis Cubitt 1852, the square of 2013 and the western concourse by John McAslan 2012, with the
Great Northern Hotel. OSGB w260720558 and w46821177, June and August 2026 street views, 1 m laser.
South front 67.5 m between the outer faces of the piers. Low arcade 6.7 m high, great wall 7 m behind it, 22.4 m to the
coping, two lunettes of 10.7 m radius struck from z 7.0. Piers 23.1, tower shoulders 22.6, clock stage to 29.2, roof 32,
vane 36.5 m. East range 17.9 m along 246 m of York Way. Two sheds 32 m wide, eaves 12.4, crown 22.4 m.
Concourse: a dome of revolution about (-14.25, 76), glass wall at 62.3 m, rim of the canopy at 69.5 m. Heights by radius
from the laser. Hotel 24.3 m to the parapet. Three light masts of 21 m stand on a line 11.5 m south of the front."""
from lib import *

site = Site('kings-cross', "King's Cross station", 530238, 183000, radius=150, replaces=[
    'w260720558', 'w46821177', 'w96299681', 'w234296717', 'w303377742', 'w429266904', 'w971709482', 'w971709485', 'w971709486', 'w416442547'])
B, S, I, G, L, ST = 'brick-stock', 'stone-bath', 'iron-black', 'glass-window', 'lead', 'steel'
BASE, W, C = -2.6, 67.5, 33.75
WALL, TOP = 7.0, 22.4
HUB = (-14.25, 76)
DOME = [(62.3, 7.0), (58, 7.9), (54, 9.4), (50, 11.3), (46, 13.1), (42, 14.7), (38, 15.9), (34, 16.9), (30, 17.7), (24, 18.4), (16, 19.2), (0, 19.8)]


def arc(r, z0, sill, n):
    a = asin((sill - z0) / r); return [(r * cos(t), z0 + r * sin(t)) for t in np.linspace(a, pi - a, n + 1)]


def lunette(k):
    """One great window: four stepped orders of brick, a grid of heavy and light bars, the lit shed behind."""
    n = k.pick(40, 18, 6); out = 12.8; step = .52
    prof = []
    for i in range(4, 0, -1): prof += [(-step * i, -.4 * i), (-step * i, -.4 * (i - 1))] if i < 4 else [(-step * 4, -2.0), (-step * 4, -1.2)]
    prof = [(-2.08, -2.0), (-2.08, -1.2), (-1.56, -1.2), (-1.56, -.8), (-1.04, -.8), (-1.04, -.4), (-.52, -.4), (-.52, 0), (0, 0)]
    k.trim(B, arc(out, 7, 7.75, n), k.pick(prof, prof, [(-2.08, -2.0), (0, 0)]), WALL, caps=False, angle=30)
    if not k.lod: k.trim(B, arc(out, 7, 7.75, n), [(0, 0), (0, .05), (.3, .05), (.3, 0)], WALL, caps=False)
    r, y = out - 2.08, WALL + 1.95
    k.plate('glass-shop', arc(r, 7, 7.75, n), y=y)
    if k.lod == 2: return
    for x in (-7.3, -3.65, 0, 3.65, 7.3):
        k.box(I, (x - .1, x + .1), (y - .3, y - k.air), (7.75, 7 + sqrt(r * r - x * x)), skip='back top bottom')
    k.trim(I, arc(r, 7, 7.75, n), [(-.26, .05), (-.26, .28), (0, .28)], y, caps=False)
    if k.lod: 
        for z in (10.3, 12.9, 15.5): h = sqrt(r * r - (z - 7) ** 2); k.box(I, (-h, h), (y - .16, y - .05), (z - .05, z + .05), skip='back')
        return
    for i in range(-12, 13):
        x = i * .73 + .365
        if abs(x) < r - .3 and abs((x / 3.65) - round(x / 3.65)) > .06: k.box(I, (x - .022, x + .022), (y - .09, y - .02), (7.75, 7 + sqrt(r * r - x * x)), skip='back top bottom')
    for i in range(1, 9):
        z = 7.75 + i * 1.18; h = sqrt(max(0, r * r - (z - 7) ** 2))
        if h > .5: k.box(I, (-h, h), (y - .12, y - .02), (z - .035, z + .035), skip='back left right')


def slit(k, x, z, w, h, y):
    """A tall louvred opening with a little hood on two corbels and a stone sill."""
    with k.shade(.25): k.plate(I, arch(w, h, n=k.pick(6, 2, 1), x=x, z=z), y=y - k.air)
    if k.lod: return
    k.trim(B, arch(w, h, n=6, x=x, z=z)[2:], [(0, 0), (0, .1), (.22, .1), (.22, 0)], y)
    k.box(S, (x - w * .8, x + w * .8), (y - .16, y), (z - .22, z), bevel=.02, skip='back')
    for j in range(int(h / .28)): k.box(ST, (x - w * .46, x + w * .46), (y - .07, y - .02), (z + .1 + j * .28, z + .2 + j * .28), skip='back left right')


def rustic(k, x0, x1, y, z0, z1, h=.62, d=.09):
    """Channelled brickwork: raised bands with dark joints."""
    if k.lod == 2: return
    for j in range(round((z1 - z0) / h)): k.box(B, (x0, x1), (y - d, y + .02), (z0 + j * h + .06, z0 + (j + 1) * h - .02), bevel=.02, skip='back')


def front(k):
    # The arcade: three segmental openings each side of the tower and one through its foot.
    holes = [Window(C + s * x, -.05, 5.0, 5.75, 'segment', 1.35, reveal=1.1, fill='glass-shop', bars=(5, 2), frame=I, bar=.07) for s in (-1, 1) for x in (7.8, 15.2, 22.6)]
    ring = [(4.2, BASE), (W - 4.2, BASE), (W - 4.2, 6.75), (4.2, 6.75)]
    k.wall(B, ring, holes)
    if k.lod < 2:
        for o in holes:
            with k.tint('#1c2748'): k.box('paint', (o.x - 2.4, o.x + 2.4), (.86, .98), (3.05, 3.75), skip='back')
            if not k.lod:
                k.text('clock-face', 'Entrance', o.x - 1.15, 3.28, .2, .02, .85); k.text('clock-face', 'Exit only', o.x + 1.2, 3.28, .2, .02, .85)
                k.trim(B, arch(5.0, 5.75, 'segment', 1.35, 10, o.x, -.05)[2:], [(0, 0), (0, .06), (.45, .06), (.45, 0)])
    k.box(L, (4, W - 4), (-.02, WALL + .1), (6.4, 6.8), skip='bottom front back')
    for z, h, d in ((6.55, .32, .3), (7.05, .2, .16)): k.box(S, (4.2, W - 4.2), (-d, .3), (z, z + h), bevel=.03, skip='bottom' if k.lod else '')
    k.box(B, (4.2, W - 4.2), (0, .3), (6.8, 7.1), skip='bottom')
    # The great wall with its two holes.
    n = k.pick(40, 18, 6)
    with k.at(C, WALL + 2.1, yaw=180): k.plate(B, rect(W - 8.4, TOP - 11, 0, 11))
    k.plate(B, [(4, 6.6), (W - 4, 6.6), (W - 4, TOP), (4, TOP)], [[(C + s * 16.9 + x, z) for x, z in arc(12.8, 7, 7.75, n)] for s in (-1, 1)], y=WALL)
    k.box(B, (4, W - 4), (WALL + .002, WALL + 1.1), (20.2, TOP), skip='bottom front')
    k.box(S, (4.2, W - 4.2), (WALL - .22, WALL + 1.2), (TOP, TOP + .22), bevel=.03)
    if k.lod < 2:
        k.box(S, (4.2, W - 4.2), (WALL - .16, WALL), (TOP - 1.35, TOP - 1.12), skip='back'); k.box(S, (4.2, W - 4.2), (WALL - .28, WALL + 2), (7.4, 7.72), skip='back')
    for s in (-1, 1):
        with k.at(C + s * 16.9): lunette(k)
    for s in (-1, 1):
        with k.at(C + s * (C - 2.1)): pier(k, s)
    with k.at(C): tower(k)


def pier(k, s):
    w = 2.35
    k.box(B, (-w, w), (-.35, WALL + 1.6), (BASE, 20.9), skip='bottom top')
    k.box(B, (-w - .1, w + .1), (-.45, WALL + 1.7), (20.9, 22.6), bevel=.03, skip='')
    k.box(S, (-w - .28, w + .28), (-.63, WALL + 1.9), (20.75, 21.05), bevel=.04)
    k.box(S, (-w - .02, w + .02), (-.37, WALL + 1.6), (22.55, 23.15), bevel=.05)
    k.box(S, (-w - .3, w + .3), (-.66, WALL + .5), (7.35, 7.75), bevel=.05); 
    if k.lod < 2: k.box(B, (-w - .12, w + .12), (-.48, WALL), (6.7, 7.35), skip='back')
    slit(k, 0, 10.6, .72, 3.7, -.35)
    rustic(k, -w - .08, w + .08, -.35, 0, 6.6)
    with k.shade(.2): k.plate(I, arch(1.9, 2.5, n=k.pick(8, 3, 1), z=3.6), y=-.35 - .09 - k.air)
    k.tube('paint', [(0, 2, 23), (0, 2, 29)], [.07, .04])
    if not k.lod:
        with k.tint('#b3202c' if s > 0 else '#24377a'):
            P = [[(0, 2 - .12 * sin(i * .9) - i * .02, z), ] for i in range(1) for z in ()]
            for f in (False, True): k.grid('paint', [[(.05 + i * .28, 2 - .1 * sin(i * 1.1), z - i * .05) for i in range(7)] for z in (27.7, 28.75)], flip=f, angle=80)


def dial(k):
    n = k.pick(48, 24, 12)
    k.trim(S, circle(1.5, n), [(0, 0), (0, .22), (.12, .26), (.24, .16), (.24, 0)], closed=True)
    k.plate('clock-face', circle(1.5, n), y=-.08 if k.lod < 2 else -.16)
    if k.lod == 2: return
    for i in range(12):
        t = radians(i * 30)
        with k.at(1.13 * sin(t), -.08, 1.13 * cos(t), roll=i * 30):
            if k.lod: k.box(I, (-.05, .05), (-.05, 0), (-.16, .16), skip='back')
            else: k.numeral(I, ('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')[i], .4, .02, weight=.15)
    if not k.lod: k.trim(I, circle(.84, 40), [(0, 0), (0, .02), (.03, .02), (.03, 0)], -.08, closed=True); k.trim(I, circle(1.4, 40), [(0, 0), (0, .02), (.03, .02), (.03, 0)], -.08, closed=True)


def tower(k):
    k.box(B, (-3.8, 3.8), (-.1, WALL + 1), (BASE, 22.3), skip='bottom top')
    k.box(B, (-2.55, 2.55), (-.55, 1), (BASE, 22.3), skip='bottom top back')
    for w, y in ((3.8, -.1), (2.55, -.55)):
        k.box(S, (-w - .2, w + .2), (y - .22, WALL + 1.2), (22.25, 22.6), bevel=.04)
        k.box(S, (-w - .26, w + .26), (y - .28, WALL), (7.25, 7.6), bevel=.04)
    if k.lod < 2: rustic(k, -3.85, 3.85, -.1, 0, 6.6); rustic(k, -2.6, -1.15, -.55, 0, 6.6); rustic(k, 1.15, 2.6, -.55, 0, 6.6)
    with k.shade(.2): k.plate(I, arch(2.1, 5.3, 'round', n=k.pick(8, 3, 1), z=-.1), y=-.55 - k.air)
    slit(k, 0, 11.2, .78, 4.2, -.55)
    if not k.lod: k.box(I, (-.05, .05), (-.57, -.5), (17.6, 19.2), skip='back')
    # Shoulders curl in from the shaft to the clock stage.
    c = 3.1
    with k.at(0, c):
        for a, d in ((0, 3.4), (90, 3.55), (180, 3.6), (270, 3.55)):
            with k.at(yaw=a):
                curl = [(-2.95, 22.6), (2.95, 22.6), (2.6, 23.35), (2.42, 24.1), (-2.42, 24.1), (-2.6, 23.35)]
                k.extrude(S, curl, (-d + .55, 0), skip='back')
        k.box(B, (-2.4, 2.4), (-2.4, 2.4), (22.5, 29.0), skip='bottom top')
        k.box(S, (-2.52, 2.52), (-2.52, 2.52), (24.05, 24.35), bevel=.04)
        for a in (0, 90, 180, 270):
            with k.at(yaw=a), k.at(0, -2.4, 26.6):
                dial(k)
                k.hands('sewn'[a // 90], .72, 1.18, I, y=-.1, gap=.06)
            with k.at(yaw=a), k.at(0, -2.4):
                if not k.lod:
                    for x in np.linspace(-2.7, 2.7, 9): k.box(S, (x - .14, x + .14), (-.75, .05), (28.95, 29.45), bevel=.03, skip='back')
        k.lathe(S, [(2.45 * sqrt(2), 28.65), (2.6 * sqrt(2), 28.95), (2.6 * sqrt(2), 29.2)], n=4, turn=45)
        k.box(S, (-3.2, 3.2), (-3.2, 3.2), (29.42, 29.85), bevel=.05)
        k.lathe('slate', [(3.5 * sqrt(2), 29.85), (3.5 * sqrt(2), 30.0), (.35, 31.9), (0, 31.95)], n=4, turn=45)
        k.tube(I, [(0, 0, 31.8), (0, 0, 36.4)], k.pick(.05, .06, .09))
        if k.lod < 2:
            k.lathe(I, [(.42, 31.9), (.1, 32.5), (.32, 33.0), (.07, 33.5)], n=8)
            for a in (0, 90): 
                with k.at(yaw=a): k.box(I, (-.75, .75), (-.03, .03), (34.6, 34.67))
            k.box('gilt', (-.8, .8), (-.03, .03), (36.0, 36.12)); k.extrude('gilt', [(.4, 35.8), (.95, 36.06), (.4, 36.3)], (-.03, .03), skip='')
            if not k.lod:
                for a, t in ((0, 'E'), (180, 'W')): 
                    with k.at(yaw=a): k.text('gilt', t if a == 0 else 'W', .95 if a == 0 else .95, 34.4, .42, .04)


def canopy(k):
    """Dark steel and glass over the doors, on tapered arms, and the black louvred box at the east end."""
    x0, x1 = 1.2, 53.5
    with k.tint('#3b4248'):
        k.box('iron-painted', (x0, x1), (-5.0, .3), (4.28, 4.36))
        k.box('iron-painted', (x0 - .05, x1 + .05), (-5.15, -4.95), (4.1, 4.5), bevel=.03)
        n = 14
        for i in range(n + 1):
            x = x0 + .3 + (x1 - x0 - .6) * i / n
            if k.lod < 2: k.extrude_arm(x) if hasattr(k, 'extrude_arm') else k.box('iron-painted', (x - .07, x + .07), (-4.95, .2), (4.0, 4.28), skip='top')
            if i % 2 == 0: k.box('iron-painted', (x - .14, x + .14), (-1.1, -.8), (-.6, 4.1), skip='top bottom')
            if i % 2 == 0 and k.lod < 2: k.box('iron-painted', (x - .08, x + .08), (-3.6, .1), (4.36, 4.62), skip='bottom')
    with k.tint('#23262a'):
        k.box('iron-painted', (54.6, W + .6), (-5.4, -.5), (-.8, 3.3), skip='bottom')
        if k.lod < 2:
            for a, b in (((54.6, -5.4), (W + .6, -5.4)), ((W + .6, -5.4), (W + .6, -.5)), ((54.6, -.5), (54.6, -5.4))):
                with k.piece() as p: k.box('iron-painted', (-.05, .05), (-.12, 0), (-.8, 3.2), skip='back bottom')
                k.stamp(p, k.along([a, b], k.pick(.22, 1.2, 2), closed=False))
    with k.at(60, -.5): k.flood(0, -7, .3, (0, 0, 6), 3000, 100)


def east(k):
    """The offices beside the arrival shed: an arch for cabs to the square and three storeys along York Way."""
    ring = [(67.97, 6), (79.75, 6), (79.75, 8.4), (83.2, 254.5), (71.4, 254.7)]
    A, D, E, F = (67.6, 8.55), (79.7, 8.39), (83.17, 254.51), (70.9, 254.7); z1 = 17.5
    row = lambda x: [Window(x, 14.15, 1.5, 1.95, reveal=.18, bars=(3, 4), sill=.12, frame='paint', tint='#e9e7df', trim=S)]
    wide = 12.1; o = Window(6.15, -.05, 6.3, 8.2, 'round', reveal=.9, fill='glass-shop', frame=I, bars=(4, 1), bar=.07)
    with k.on(A, D):
        k.wall(B, [(0, BASE), (wide, BASE), (wide, z1), (0, z1)], [o, *(q for x in (3.2, 6.15, 9.1) for q in row(x))])
        if k.lod < 2:
            with k.soot(.55):
                k.box(I, (3.0, 9.3), (.55, .7), (4.75, 5.15), skip='back')
                if not k.lod:
                    for t in np.linspace(0, pi, 17): k.tube(I, [(6.15 + .5 * cos(t), .6, 5.1 + .5 * sin(t)), (6.15 + 3.1 * cos(t), .6, 5.1 + 3.1 * sin(t))], .035, n=4)
                    for r in (1.1, 1.8, 2.5): k.trim(I, [(6.15 + r * cos(t), 5.1 + r * sin(t)) for t in np.linspace(0, pi, 20)], [(0, 0), (0, .08), (.06, .08), (.06, 0)], .66, caps=False)
            for a in np.linspace(0, pi, 14)[:-1]:    # voussoirs, alternately long and short
                b = a + pi / 13 * .86; r0, r1 = 3.2, 4.25 + .45 * (round(a * 13 / pi) % 2)
                k.extrude(B, [(6.15 + r * cos(t), 5.05 + r * sin(t)) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))], (-.12, 0), bevel=.02)
            for x0, x1 in ((0, 2.9), (9.4, wide)): rustic(k, x0, x1, 0, 0, 5.2)
            rustic(k, 0, .9, 0, 5.2, 12.6); rustic(k, wide - .9, wide, 0, 5.2, 17.0)
        k.box(S, (0, wide + .5), (-.55, .1), (13.0, 13.4), bevel=.05); k.box(B, (0, wide + .2), (-.25, .1), (12.65, 13.0), skip='back')
    L_ = hypot(E[0] - D[0], E[1] - D[1])
    with k.on(D, E):
        n = 64; b = L_ / n
        ws = [Window(0, 5.1, 1.55, 2.1, 'round', reveal=.2, bars=(3, 3), frame='paint', tint='#d9d6cc', sill=.1, trim=S), Window(0, 9.2, 1.7, 2.7, 'segment', .3, reveal=.2, bars=(3, 5), sill=.12, frame='paint', tint='#d9d6cc', trim=S), Window(0, 14.15, 1.5, 1.95, 'segment', .2, reveal=.18, bars=(3, 4), sill=.1, frame='paint', tint='#d9d6cc', trim=S)]
        if k.lod:
            k.plate(B, rect(L_, z1 - BASE, L_ / 2, BASE))
            with k.shade(.5):
                for z, h in ((5.2, 2.0), (9.2, 2.6), (14.2, 1.9))[k.lod - 1:]: k._quads(G, [[(b * (i + .5) + s0, -k.air, z + t0) for s0, t0 in ((-.8, 0), (.8, 0), (.8, h), (-.8, h))] for i in range(0, n, k.lod)], win=600)
        else:
            with k.piece() as p:
                k.wall(B, [(-b / 2, BASE), (b / 2, BASE), (b / 2, z1), (-b / 2, z1)], ws)
                k.box(B, (-b / 2, -b / 2 + .55), (-.14, .0), (BASE, 12.6), skip='back bottom top')
                k.box(B, (-b / 2, b / 2), (-.14, .0), (8.0, 8.3), skip='back left right')
                if not k.lod:
                    for x in (-1.2, 0, 1.2): k.box(S, (x - .12, x + .12), (-.4, 0), (12.7, 13.0), skip='back')
            k.stamp(p, [(b * (i + .5),) for i in range(n)])
        k.box(S, (-.5, L_), (-.5, .1), (13.0, 13.35), bevel=.04)
    k.on
    for a, c in ((A, D), (D, E), (E, F)):
        with k.on(a, c):
            w = hypot(c[0] - a[0], c[1] - a[1]); k.box(S, (-.1, w + .1), (-.25, .5), (z1, z1 + .4), bevel=.04)
            if c is F: k.plate(B, rect(w, z1 - BASE, w / 2, BASE))
    k.floor(L, [A, D, E, F], z=z1 + .15); k.quad(B, (*F, 10), (*A, 10), (*A, z1), (*F, z1))
    k.railing(ST, [(A[0] + 2, A[1] + .8), (D[0] - .8, D[1] + .8), (E[0] - .8, E[1] - 1)], z1 + .4, 1.1, spacing=1.6, spikes=False)


def sheds(k):
    y0, y1 = 11.9, 256
    for c in (17.8, 50.4):
        n = k.pick(24, 12, 6); R, zc = 18.0, 4.4; half = 15.9
        a = acos(half / R); prof = [(c + R * cos(t), zc + R * sin(t)) for t in np.linspace(a, pi - a, n + 1)]
        ring = [(c - half, 11), (c + half, 11), *prof]
        k.extrude(L, ring, (y0, y1), skip='')
        with k.at(0, y1 + max(.1, k.air * 1.2)), k.at(2 * c, yaw=180): k.plate('glass-shop', [(c - half + 1.4, 12), (c + half - 1.4, 12), *[(c + (x - c) * .92, z * .95) for x, z in prof]], y=0)
        if k.lod == 0:    # glazed strips and ribs of the arrival and departure roofs
            for t0, t1 in ((.62, 1.25), (1.9, 2.52)):
                P = [[(c + (R + .1) * cos(t), y, zc + (R + .1) * sin(t)) for y in (y1 - 1, y0 + 1)] for t in np.linspace(t0, t1, 7)]
                k.grid('glass-curtain', P, flip=True)
    k.prism(B, [(1, 11.2), (67.2, 10), (70.7, 256), (4.7, 257)], (BASE, 11.8), skip='bottom')


def west(k):
    """The old booking offices between the shed and the concourse. Their south end stands behind the way in from the square."""
    a, b = (-14.7, 11.1), (.6, 10.3)
    ws = [Window(0, z, 1.35, h, head, .2 if head != 'round' else None, reveal=.18, bars=(3, 4), sill=.12, frame='paint', tint='#d9d6cc', trim=S) for z, h, head in ((8.6, 2.5, 'segment'), (12.6, 1.9, 'segment'))]
    ring = [a, b, (4.0, 253), (-11.5, 257), (-14.4, 62)]
    k.prism(B, ring, (BASE, 15.6), skip='bottom top front'); k.floor(L, ring, z=15.4)
    with k.on(a, b):
        w = 15.32
        k.wall(B, [(0, BASE), (w, BASE), (w, 15.6), (0, 15.6)], [replace(q, x=x) for x in (2.4, 5.9, 9.4, 12.9) for q in ws], y=-.06)
        k.box(S, (0, w), (-.4, .2), (15.5, 15.95), bevel=.05); k.box(S, (0, w), (-.22, 0), (7.6, 7.9), skip='back')
        for x in (3, 8, 12): k.chimney(B, 1.6, .8, 2.6, x, 1.8, 15.4, pots=4)
        # Glass and steel in the gap to the front pier.
        k.box('glass-shop', (0, w - .3), (-.5, -.3), (-.6, 3.6), skip='back bottom')
    k.box(L, (-13.8, 3.2), (62, 145), (15, 20.2), skip='bottom')


def hotel(k):
    r = site.outline('w46821177'); z1 = 22.9; q = 0
    wn = lambda z, h, w=1.15: Window(0, z, w, h, reveal=.17, bars=(2, 2), sill=k.pick(.16, 0, 0), surround=q, proud=.09, trim='stucco', frame='paint', tint='#e8e6df')
    rows = [wn(6.9, 2.5, 1.3), wn(10.7, 2.1), wn(14.0, 1.95), wn(17.1, 1.7), wn(19.95, 1.45)]
    for i, w in k.edges(r):
        a = r[i]; b = r[(i + 1) % len(r)]; mid = (a + b) / 2; inner = hypot(mid[0] - HUB[0], mid[1] - HUB[1]) < 62.8
        north = abs(mid[0] + 77) < 3.6 and 25 < mid[1] < 35; n = max(1, round(w / 2.75)); bw = w / n; street = not inner and w > 5
        if k.lod:
            k.plate(B, rect(w, z1 - BASE, w / 2, BASE)); k.box('stucco', (0, w), (-.12, 0), (5.2, 5.9), skip='back left right')
            if w > 5:
                k._quads(G, [[(bw * (j + .5) + s * o.w / 2, -k.air, o.z + t * o.h) for s, t in ((-1, 0), (1, 0), (1, 1), (-1, 1))] for j in range(n) for o in rows[::k.lod]], win=700)
                if not north: k._quads('glass-shop', [[(bw * (j + .5) + s * .75, -k.air, t * 4) for s, t in ((-1, 0), (1, 0), (1, 1), (-1, 1))] for j in range(n)])
            continue
        with k.piece() as p:
            ground = [Window(0, .02, 1.5, 4.3, 'round', reveal=.35, fill='glass-shop', frame=I, bars=(3, 5), surround=k.pick(.16, 0, 0), trim='stucco')] if street and not north else []
            k.wall(B, [(-bw / 2, BASE), (bw / 2, BASE), (bw / 2, z1), (-bw / 2, z1)], ground + ([] if w < 2 or inner else rows))
            if street:
                for o in rows: k.trim('stucco', [(-o.w / 2, o.z), (o.w / 2, o.z), (o.w / 2, o.z + o.h), (-o.w / 2, o.z + o.h)], [(0, 0), (0, .09), (.24, .09), (.24, 0)], closed=True)
            for z, h, d in ((-.6, 1.4, .1), (5.35, .5, .16), (10.1, .18, .1), (13.45, .14, .08))[:k.pick(4, 2, 0)]: k.box('stucco', (-bw / 2, bw / 2), (-d, .0), (z, z + h), skip='back left right')
            if not k.lod:
                for x in (-.7, 0, .7): k.box('stucco', (x - .1, x + .1), (-.5, 0), (22.2, 22.75), skip='back')
        k.stamp(p, [(bw * (j + .5),) for j in range(n)])
        if street:    # quoins
            for x in (.35, w - .35):
                for j in range(30 if not k.lod else 1): h = .72 if not k.lod else 21.6; k.box('stucco', (max(0, x - .35 - .12 * (j % 2)), min(w, x + .35 + .12 * (j % 2))), (-.1, .0), (.8 + j * h, .8 + (j + 1) * h - .05), skip='back' + (' top bottom' if k.lod else ''))
        if north:    # the passage cut through to the station: two square openings in a rendered base
            k.box('stucco', (0, w), (-.16, 0), (BASE, 5.9), skip='back left right')
            for x, x1, h in ((1.0, 3.7, 4.5), (5.1, 7.6, 4.4)):
                if x1 > w: continue
                with k.shade(.22): k.plate(I, rect(x1 - x, h, (x + x1) / 2, 0), y=-.16 - k.air)
                if x1 - x > 1: k.trim('stone-portland', [(x1, 0), (x1, h), (x, h), (x, 0)], [(0, 0), (0, .08), (.5, .08), (.5, 0)], -.16)
    k.moulding('stucco', r, 22.7, .85, .75)
    k.prism('stucco', r, (23.4, 24.35)); k.prism('slate', offset(r, -1.2), (24.2, 25.1))
    for t in (.2, .42, .62, .84):
        q = np.array([(-72, 34), (-60, 22), (-46, 12), (-34, 7)]); s = t * 3; j = int(s); c = q[j] + (q[j + 1] - q[j]) * (s - j)
        k.chimney(B, 2.6, .9, 3.6, *c, 24.2, pots=6)
    # The canted bays in white stone in the middle of each street front, one window wide with columns between.
    for a, b in (((-73.61, 25.44), (-66.26, 17.08)), ((-54.69, 8.33), (-44.76, 3.19))):
        with k.on(a, b), k.at(hypot(b[0] - a[0], b[1] - a[1]) / 2):
            for z, h in ((5.9, 4.0), (10.3, 3.2), (13.8, 2.9), (17.0, 2.5)):
                k.prism('stucco', [(-1.7, .1), (-1.5, -.75), (1.5, -.75), (1.7, .1)], (z, z + h), skip='')
                if k.lod < 2:
                    for x in (-1.08, 0, 1.08): k.plate(G, rect(.42 if x else 1.15, h * .62, x, z + h * .18), y=-.75 - k.air, win=300)
                    k.box('stucco', (-1.85, 1.85), (-.95, .05), (z + h - .3, z + h), bevel=.04)
                if not k.lod:
                    for x in (-1.4, -.76, .76, 1.4): k.tube('stucco', [(x, -.86, z + h * .13), (x, -.86, z + h * .87)], .1, n=6, caps=False)
    with k.on((-66.26, 17.08), (-54.69, 8.33)):
        with k.shade(1): k.text('stucco', 'GREAT NORTHERN HOTEL', 7.25, 18.95, .75, .16, -.18)


def ring_at(r, z, deg):
    return np.array([HUB[0] + r * cos(radians(deg)), HUB[1] + r * sin(radians(deg)), z])


def concourse(k):
    a0, a1 = 104, 270
    k.lathe('aluminium', k.pick(DOME, DOME, DOME[::3] + DOME[-1:]), *HUB, n=k.pick(56, 28, 9), arc=(a0, a1), angle=60)
    high = lambda r: float(np.interp(r, [q[0] for q in DOME][::-1], [q[1] for q in DOME][::-1]))
    if k.lod == 0:    # the diagrid: panels meet on two families of spirals
        q = []
        rr = np.linspace(62.2, 20, 15)
        for s in (-1, 1):
            for i in range(66):
                b = a0 + (a1 - a0) * i / 65
                for j in range(14):
                    t0, t1 = b + s * j * 1.28, b + s * (j + 1) * 1.28
                    if min(t0, t1) < a0 or max(t0, t1) > a1: continue
                    p, e = ring_at(rr[j], high(rr[j]) + .05, t0), ring_at(rr[j + 1], high(rr[j + 1]) + .05, t1); d = unit(np.cross(unit(e - p), (0, 0, 1))) * .05
                    q.append([p + d, e + d, e - d, p - d][::1] if np.cross(d, e - p)[2] < 0 else [p - d, e - d, e + d, p + d])
        q = np.array(q); up = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])[:, 2] < 0; q[up] = q[up][:, ::-1]
        with k.tint('#8f979b'): k._quads('paint', q)
    # Where the canopy hangs free: along Pancras Road, and over the way in between hotel and offices.
    for b0, b1, west_ in ((104, 211.3, True), (257.4, 270, False)):
        n = max(2, round((b1 - b0) / 3.1)); n = max(2, n // k.pick(1, 1, 3))
        with k.tint('#d3e6dd'):
            top = [(69.5, 7.55), (66, 6.95), (62.3, 7.02)]
            k.lathe('paint', top, *HUB, n=n * k.pick(2, 1, 1), arc=(b0, b1), angle=60)
        with k.tint('#e3f3ec'), k.shade(1):
            k.lathe('paint', [(q, z - .08) for q, z in top[::-1]], *HUB, n=n * k.pick(2, 1, 1), arc=(b0, b1), angle=60)
        with k.tint('#eef0ee'):
            t = np.linspace(b0, b1, n + 1); rim = [ring_at(69.5, 7.5, a) for a in np.linspace(b0, b1, n * k.pick(2, 1, 1) + 1)]
            k.tube('paint', rim, k.pick(.13, .15, .2), n=k.pick(6, 4, 4))
            if k.lod < 2:
                low = [ring_at(65.6, 5.35, a) for a in (t[:-1] + t[1:]) / 2]
                k.tube('paint', low, .1, n=k.pick(5, 3, 3)); k.tube('paint', [ring_at(62.6, 6.75, a) for a in t], .1, n=k.pick(5, 3, 3))
                for a in t: k.tube('paint', [ring_at(69.4, 7.4, a), ring_at(66, 6.8, a), ring_at(62.4, 6.85, a)], .07, n=k.pick(5, 3, 3))
                for p, a, b in zip(low, t, t[1:]):
                    for r, z in ((69.4, 7.4), (62.6, 6.8)):
                        for c in (a, b): k.tube('paint', [p, ring_at(r, z, c)], .065, n=k.pick(5, 3, 3))
        # The glass wall below, with the blue band.
        m = n * k.pick(2, 1, 1); seg = [ring_at(62.0, 0, a)[:2] for a in np.linspace(b0, b1, m + 1)]
        for i, (p, e) in enumerate(zip(seg, seg[1:])):
            with k.on(p, e):
                w = float(np.hypot(*(e - p))) + .01; door = west_ and 10 < 100 * i / m < 95
                k.plate('glass-shop' if not west_ or door else 'glass-curtain', [(0, BASE), (w, BASE), (w, 3.1), (0, 3.1)])
                k.plate('glass-shop' if i % 3 else 'glass-curtain', rect(w, 3.2, w / 2, 3.95), y=0)
                with k.tint('#1d2a55'): k.box('paint', (0, w), (-.18, .02), (3.05, 3.98), skip='back left right')
                if k.lod < 2:
                    k.box(ST, (-.06, .06), (-.12, 0), (-.5, 7.0), skip='back top bottom')
                    if not k.lod: k.box(ST, (w / 2 - .04, w / 2 + .04), (-.09, 0), (-.5, 3.05), skip='back top bottom'); k.box(ST, (0, w), (-.08, 0), (2.25, 2.33), skip='back left right')
                    if (west_ and i % 9 == 4) or (not west_ and i == m // 2): k.text('clock-face', "King's Cross", w / 2, 3.33, .34, .02, -.18)
        for a in t[1::3] if west_ else (): p = ring_at(64.6, 4.2, a); c = ring_at(80, 0, a) - p; k.flood(*ring_at(64.8, .6, a), ring_at(65.8, 7, a), 3300, 900)
    k.flood(*ring_at(65.5, .6, 263), ring_at(66, 7, 263), 3300, 1200)
    a = radians(a0); close = [(HUB[0] + r * cos(a), HUB[1] + r * sin(a), z) for r, z in [(62.3, BASE), (12, BASE), *[(q, z) for q, z in DOME[::-1] if q > 12], ]]
    k.poly('glass-curtain', close[::-1])
    # Behind: the suburban platforms, low and plain.
    k.prism(B, [(-49.4, 135.8), (-15, 145), (-11.5, 256), (-17.2, 258.2), (-47.1, 143.9)], (BASE, 5.6), skip='bottom')


def square(k):
    """What stands on the square: two vent drums in steel fins, the way down to the Underground, light masts."""
    for id, h, n in (('w96299681', 9.0, 96), ('w234296717', 7.0, 90)):
        r = site.outline(id)
        with k.tint('#4a4c4e'):
            k.prism('iron-painted', r, (BASE, h - .1), skip='bottom'); k.sweep('iron-painted', r, [(0, 0), (.2, 0), (.2, .35), (0, .35)], h - .3)
            if k.lod < 2:
                with k.piece() as p: k.box('iron-painted', (-.05, .05), (-.2, 0), (-.8, h - .3), skip='back top bottom')
                k.stamp(p, k.along(r, k.pick(.36, 1.4, 3))) 
    r = site.outline('w303377742')
    with k.tint('#55585a'):
        k.prism('iron-painted', offset(r, .35), (3.85, 4.5), skip='')
        for i, w in k.edges(r):
            k.plate('glass-shop', [(0, BASE), (w, BASE), (w, 3.9), (0, 3.9)])
            if k.lod < 2:
                k.box('iron-painted', (-.1, 1.0), (-.12, .1), (-.8, 3.9), skip='top bottom'); k.box('iron-painted', (0, w), (-.08, .02), (-.6, .25), skip='back')
                for x in np.arange(2.2, w - .5, 1.25): k.box('iron-painted', (x - .04, x + .04), (-.1, 0), (0, 3.9), skip='back top bottom')
        k.prism('iron-painted', site.outline('w971709482'), (4.05, 4.4), skip='')
        k.prism('iron-painted', [(-12.5, -5), (.3, -5.4), (.5, 3.2), (-12.2, 3.6)], (3.4, 3.75), skip='')
        for x, y in ((-11.5, -4.2), (-.6, -4.6), (-11.4, 2.6), (12, -49.6), (17, -46), (21, -44.5), (26, -44.4))[::k.pick(1, 1, 9)]: k.tube('iron-painted', [(x, y, -1.5), (x, y, 4.1 if y < -10 else 3.5)], .1)
    k.tube(ST, [(-20, -66, -1), (-20, -66, 4.4)], .06) if False else None
    for x, y in ((60, -12), (34, -11.5), (8, -10.8)): k.tube(ST, [(x, y, -1.5), (x, y, 11), (x, y, 11.05), (x, y, 20.6)], [.24, .24, .19, .19]); k.lathe(ST, [(.3, -.3), (.3, .9)], x, y)
    r = site.outline('w416442547'); 
    with k.tint('#1f3d78'): k.prism('paint', offset(r, -.4), (BASE, 2.75), skip='bottom')
    with k.tint('#e9ebec'): k.prism('paint', offset(r, .3), (2.7, 3.5), skip='')


def build(k):
    with k.at(.5, 3.95, yaw=-1.06):
        with k.label('front'): front(k)
        with k.label('canopy'): canopy(k)
        for s in (-1, 1):
            for x in (6.5, 27): k.flood(C + s * x, 4.4, 7.4, (C + s * (x + (2 if x < 20 else -2)), 7.6, 17), 2900, 3400)
            k.flood(C + s * (C - 2.1), -5, 4.6, (C + s * (C - 2.1), 0, 15), 2900, 3800)
        k.flood(C, -4.6, 4.6, (C, 0, 14), 2900, 4200); k.flood(C, .2, 22.9, (C, 1.5, 27.5), 2900, 900)
        for s in (-1, 1): k.flood(C + s * 16.9, WALL - .3, 7.9, (C + s * 16.9, WALL + .8, 18.5), 2900, 1500)
    for n, f in (('east', east), ('sheds', sheds), ('west', west), ('hotel', hotel), ('concourse', concourse), ('square', square)):
        with k.label(n): f(k)
    k.flood(73, 1.5, .4, (73.6, 8.4, 9), 2900, 3000)
    for p, q in (((-68, 12), (-60.5, 13)), ((-54, 2), (-49, 6.5)), ((-81, 25), (-77, 31)), ((-37, -4.5), (-36, 1))): k.flood(p[0], p[1], .5, (*q, 12), 2900, 3200)


export(site, build, 'As it stands in summer 2026. The hotel, the vent drums, the Underground entrance and the light masts of the square are part of the model.')
