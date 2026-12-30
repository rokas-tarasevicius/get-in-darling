"""St Mary le Strand, James Gibbs, 1714 to 1724, OSGB w25904245, on its island in the Strand. The frame is turned with the church: x runs
from the west porch to the apse, y north. From a frontal photograph of 2008 scaled by the 13.7 m of the plan: lower cornice 7.7, upper
cornice 14.9, balustrade 16.1, clock stage to 20, belfry to 25.6, third stage 31.7, lantern 36, dome 37.8, cross 40.1 m."""
from lib import *
from gothic import *
from mass import *

site = Site('st-mary-le-strand', 'St Mary le Strand', 530775.5, 180932.3, y=15.3, radius=45, replaces=['w25904245'])
YAW = site.yaw('w25904245')
R = turned(site.outline('w25904245'), YAW); X0, X1, Y0, Y1 = R[:, 0].min(), R[:, 0].max(), R[:, 1].min(), R[:, 1].max(); CY = (Y0 + Y1) / 2; W = 6.35
S, G, I, L_ = 'stone-portland', 'glass-window', 'iron-black', 'lead'
WX, EX = X0 + 4.3, X1 - 4.6      # the west wall and where the apse begins
Z1, Z2, Z3 = 7.7, 14.9, 16.1


def course(k, L, z, h, out, dent=True, ends=True):
    e = out if ends else 0; k.box(S, (-e, L + e), (-out, .1), (z - h * .4, z), skip='back'); k.box(S, (0, L), (-out * .45, .1), (z - h, z - h * .4), skip='back left right')
    if dent and k.lod == 0:
        n = round(L / .45)
        with k.piece() as p: k.box(S, (-.1, .1), (-out * .85, -out * .4), (z - h * .58, z - h * .4), skip='back top')
        k.stamp(p, [(L * (i + .5) / n,) for i in range(n)])


def lower(k, w, blind=True):
    """The ground storey: a niche or a window between half columns."""
    if k.lod == 2:
        with k.shade(.55): k.plate(S, arch(1.5, 3.7, 'round', None, 2, 0, 1.7), y=-k.air)
        return
    with k.shade(.5): k.plate(S if blind else G, arch(1.5, 3.7, 'round', None, k.pick(8, 4, 2), 0, 1.7), y=-k.air)
    k.trim(S, [(.75, 1.7), (.75, 4.65)] + [(a, 4.65 + b) for a, b in head_curve(1.5, 'round', .75, k.pick(8, 4, 2))[0]] + [(-.75, 1.7)], [(0, 0), (0, .16), (.26, .12), (.26, 0)], 0); k.box(S, (-1.1, 1.1), (-.22, .02), (1.35, 1.65), skip='back')
    if blind and not k.lod:
        k.box(S, (-.85, .85), (-.14, .02), (5.7, 6.4), skip='back')


def upper(k, w, i):
    """The upper storey: a round-headed window with columns of its own and a pediment, pointed and curved by turns."""
    k.plate(G, arch(1.45, 3.5, 'round', None, k.pick(8, 4, 2), 0, 9.0), y=-k.air, win=i * 13 + 5)
    if k.lod == 2: return
    k.trim(S, [(.72, 9), (.72, 11.77)] + [(a, 11.77 + b) for a, b in head_curve(1.45, 'round', .725, k.pick(8, 4, 2))[0]] + [(-.72, 9)], [(0, 0), (0, .18), (.24, .14), (.24, 0)], 0); k.box(S, (-1.3, 1.3), (-.3, .02), (8.65, 8.95), skip='back')
    for s in (-1, 1): k.box(S, (s * 1.12 - .16, s * 1.12 + .16), (-.26, .02), (8.95, 12.6), skip='back bottom')
    k.box(S, (-1.45, 1.45), (-.42, .02), (12.6, 12.85), skip='back')
    k.extrude(S, [(-1.45, 12.85), (1.45, 12.85), (0, 13.75)] if i % 2 else [(-1.45, 12.85), (1.45, 12.85)] + [(a, 12.85 + b) for a, b in head_curve(2.9, 'segment', .75, 6)[0]][1:-1], (-.36, .02), skip='back')
    if not k.lod:
        for z in (9.9, 10.8, 11.7): k.box(I, (-.7, .7), (-.03, -.012), (z, z + .05), skip='back left right')
        for x in (-.24, .24): k.box(I, (x - .025, x + .025), (-.03, -.012), (9, 12.2), skip='back top bottom')


def side(k, L, n):
    w = L / n; k.plate(S, [(0, -2.6), (L, -2.6), (L, Z2), (0, Z2)])
    for i in range(n):
        with k.at(w * (i + .5)): lower(k, w); upper(k, w, i)
    with k.piece() as p:
        for z0, z1 in ((.9, 6.5), (8.6, 13.6)):
            if k.lod == 2: k.box(S, (-.32, .32), (-.3, 0), (z0, z1), skip='back top bottom')
            else: k.column(S, z1 - z0, .34, 0, -.12, z0, order='ionic' if z0 < 2 and not k.lod else 'plain', half=True); k.box(S, (-.42, .42), (-.52, 0), (z1 - .5, z1), skip='back')
    k.stamp(p, [(w * i if 0 < i < n else .45 if not i else L - .45,) for i in range(n + 1)])
    k.box(S, (0, L), (-.6, .1), (-2.6, .9), skip='back bottom'); course(k, L, Z1, 1.2, .85, ends=False); k.box(S, (0, L), (-.5, .1), (Z1, 8.6), skip='back'); course(k, L, Z2, 1.3, .95, ends=False)
    parapet(k, S, L, Z2, Z3 - Z2, w, .34, .3, y=.15)
    if k.lod < 2:
        with k.piece() as p: k.lathe(S, [(.2, 0), (.12, .2), (.32, .6), (.26, .9), (.1, 1.05), (.12, 1.2), (0, 1.35)], z=Z3, n=k.pick(8, 5, 4))
        k.stamp(p, [(w * i, .15) for i in range(n + 1)])


def west(k):
    """The front to the Strand: the round porch on Ionic columns, the great window, coupled columns under a pediment."""
    with k.on((WX, CY + W), (WX, CY - W)):
        L = 2 * W; m = L / 2; k.plate(S, [(0, -2.6), (L, -2.6), (L, Z2), (0, Z2)])
        for x in (1.75, L - 1.75):
            with k.at(x): lower(k, 3, False); upper(k, 3, 1)
        k.plate(G, arch(2.1, 4.75, 'round', None, k.pick(12, 5, 2), m, 8.8), y=-k.air, win=404)
        if k.lod < 2:
            k.trim(S, [(m + 1.05, 8.8), (m + 1.05, 12.5)] + [(m + a, 12.5 + b) for a, b in head_curve(2.1, 'round', 1.05, k.pick(12, 5, 2))[0]] + [(m - 1.05, 8.8)], [(0, 0), (0, .2), (.3, .16), (.3, 0)], 0)
            for s in (-1, 1): k.box(S, (m + s * 1.75 - .6, m + s * 1.75 + .6), (-.25, 0), (11.9, 12.3), skip='back'); k.box(S, (m + s * 1.6 - .2, m + s * 1.6 + .2), (-.2, 0), (8.6, 11.9), skip='back')
            for z in np.arange(9.6, 12.8, .8) if not k.lod else (): k.box(I, (m - 1.0, m + 1.0), (-.03, -.012), (z, z + .05), skip='back left right')
        with k.piece() as p: k.column(S, 5.0, .34, 0, 0, 8.6, order='corinthian' if not k.lod else 'plain')
        k.stamp(p, [(m + s * x, -.55) for s in (-1, 1) for x in (2.35, 3.2)]); k.box(S, (.1, .75), (-.25, 0), (.9, 13.6), skip='back top bottom'); k.box(S, (L - .75, L - .1), (-.25, 0), (.9, 13.6), skip='back top bottom')
        k.box(S, (-.15, L + .15), (-.6, .1), (-2.6, .9), skip='back bottom'); course(k, L, Z1, 1.2, .85); k.box(S, (0, L), (-.5, .1), (Z1, 8.6), skip='back'); course(k, L, Z2, 1.3, .95)
        k.box(S, (m - 3.8, m + 3.8), (-1.2, .1), (13.45, Z2 + .14), skip='back')
        k.extrude(S, [(m - 4.5, Z2), (m + 4.5, Z2), (m, Z2 + 2.0)], (-.75, 1.0), skip='back'); k.trim(S, [(m + 4.7, Z2), (m, Z2 + 2.15), (m - 4.7, Z2)], [(-.35, -1.0), (-.35, .15), (0, .55), (.1, .55), (.1, -1.0)], -.75)
        for x0, x1 in ((0, 2.1), (L - 2.1, L)): parapet(k, S, x1 - x0, Z2, Z3 - Z2, 2.1, .3, .3, y=.15, at=x0)
        # the porch
        r = 3.35; c = (m, -.1); half = lambda q, n, z: [(c[0] - q * cos(pi * i / n), c[1] - q * sin(pi * i / n), z) for i in range(n + 1)]; n = k.pick(24, 12, 6)
        for a, b, q in ((-2.6, -.1, 5.3), (-.1, .15, 4.95), (.15, .4, 4.6), (.4, .65, 4.25), (.65, .9, 3.95)) if k.lod < 2 else ((-2.6, .9, 4.4),): k.prism(S, [p[:2] for p in half(q, n, 0)], (a, b), skip='bottom')
        for z0, z1, q in ((6.3, 7.1, r + .28), (7.1, 7.7, r + .75)): k.prism(S, [p[:2] for p in half(q, n, 0)], (z0, z1), skip='')
        k.grid(L_, [half(q, n, z) for q, z in ((r + .6, 7.7), (r * .8, 8.4), (r * .4, 8.85), (.3, 9.0))][::1], closed=False)
        with k.piece() as p: k.column(S, 5.4, .33, 0, 0, .9, order='ionic')
        k.stamp(p, [(c[0] - r * cos(radians(a)), c[1] - r * sin(radians(a))) for a in (12, 52, 128, 168)] if k.lod else [(c[0] - r * cos(radians(a)), c[1] - r * sin(radians(a)), 0, a) for a in (12, 52, 128, 168)])
        if k.lod < 2: k.lathe(S, [(.45, 8.9), (.25, 9.2), (.5, 9.7), (.45, 10.0), (.16, 10.2), (.2, 10.6), (0, 10.9)], *c, n=k.pick(12, 6, 4)); k.lathe(S, [(.45, 8.9), (.45, 9.0)], *c, n=6)
        with k.tint('#231b16'): k.plate('paint', arch(1.7, 3.9, 'flat', None, 1, m, .9), y=-2 * k.air)


def apse(k):
    """The round east end, its three windows on two floors."""
    n = k.pick(20, 10, 6); r = 4.6; f = lambda q: [(EX + 0 + q * cos(t), CY + q * sin(t)) for t in np.linspace(-pi / 2, pi / 2, n + 1)]
    k.box(S, (EX, EX + .6), (CY - W, CY + W), (-2.6, Z2), skip='bottom left'); k.prism(S, f(r), (-2.6, Z2), skip='bottom')
    for z, h, o in ((.9, 2.5, .3), (Z1, .5, .85), (Z1 - .5, .7, .4), (8.6, .9, .3), (Z2, .55, .95), (Z2 - .55, .75, .45), (Z3, .2, .15)): k.prism(S, f(r + o), (z - h, z), skip='' if z > 1 else 'bottom')
    for s in (-1, 1): k.box(S, (EX - .2, EX + .9), (CY + s * W - .5, CY + s * W + .5), (.9, Z2 - .6), skip='bottom')
    if k.lod == 0:
        with k.piece() as p: k.lathe(S, [(.06, Z2 + .2), (.11, Z2 + .5), (.05, Z2 + .85), (.08, Z2 + 1.0)], n=5)
        k.stamp(p, [(EX + r * cos(t), CY + r * sin(t)) for t in np.linspace(-1.5, 1.5, 42)])
    elif k.lod == 1:
        with k.shade(.6): k.prism(S, f(r - .05), (Z2, Z3 - .2), skip='bottom top')
    for a in (-50, 0, 50):
        with k.at(EX, CY, yaw=a + 90), k.at(0, -r - (0 if not k.lod else .1)): lower(k, 3, False); upper(k, 3, 1)
    for a in (-78, -28, 28, 78):
        with k.at(EX, CY, yaw=a + 90): [k.box(S, (-.32, .32), (-r - .24, -r + .1), (z0, z1), skip='back') for z0, z1 in ((.9, 6.6), (8.6, 13.7))]
    k.grid(L_, [[(EX + (q * cos(t) if q else 0), CY + q * sin(t), z) for t in np.linspace(-pi / 2, pi / 2, n + 1)] for q, z in ((r, Z2 + .3), (0.01, Z2 + 1.0))])


def stage(k, x, a, b, z0, z1, hole, col=.24, louvre=False, base=.9, lip=.55, cut=0.):
    """One storey of the steeple: a by b half widths, an arch in each face, columns on the corners, a cornice."""
    zc = z1 - .9; top = z1
    k.box(S, (x - a - .25, x + a + .25), (CY - b - .25, CY + b + .25), (z0, z0 + base), skip='bottom' if k.lod else '')
    for f, half, deep in ((-90, b, a), (90, b, a), (0, a, b), (180, a, b)):
        with k.at(x, CY, yaw=f), k.at(0, -deep):
            w, h = hole if half == b else (hole[0] * .8, hole[1]); o = Window(0, z0 + base + .3, w, h, 'round', reveal=.55, fill='stone-dark' if louvre else None, frame=None, bars=(1, 1), surround=.16 if not k.lod else 0, keystone=.3)
            ring = [(-half, z0 + base), (half, z0 + base), (half, zc), (-half, zc)]
            if k.lod == 2:
                k.plate(S, ring)
                with k.shade(.35): k.plate('stone-dark', arch(w, h, 'round', None, 2, 0, o.z), y=-k.air)
            else: k.wall(S, ring, [o])
            if louvre and not k.lod: [k.box(I, (-w / 2, w / 2), (.3, .5), (o.z + .1 + j * .42, o.z + .2 + j * .42), skip='back left right') for j in range(int(h / .5))]
    if k.lod < 2:
        with k.piece() as p: k.column(S, zc - z0 - base, col, 0, 0, z0 + base, order='plain')
        k.stamp(p, [(x + s * (a + .04) + dx * s, CY + t * (b + .04) + dy * t) for s in (-1, 1) for t in (-1, 1) for dx, dy in (((-.1, .12), (.12, -.55)) if not k.lod else ((0, 0),))])
    k.box(S, (x - a - .3, x + a + .3), (CY - b - .3, CY + b + .3), (zc, zc + .45)); k.box(S, (x - a - lip, x + a + lip), (CY - b - lip, CY + b + lip), (zc + .45, top))
    if k.lod < 2:
        with k.piece() as p: k.lathe(S, [(.22, 0), (.1, .15), (.24, .45), (.2, .8), (.08, 1.0), (.12, 1.25), (0, 1.5)], z=top, n=k.pick(8, 4, 4))
        k.stamp(p, [(x + s * (a + .1), CY + t * (b + .1)) for s in (-1, 1) for t in (-1, 1)])


def steeple(k):
    x = WX + 2.2
    k.box(S, (x - 2.2, x + 2.2), (CY - 3.35, CY + 3.35), (Z2, 19.4), skip='bottom'); k.box(S, (x - 2.5, x + 2.5), (CY - 3.7, CY + 3.7), (Z2, 17.0), skip='bottom'); k.box(S, (x - 2.65, x + 2.65), (CY - 3.85, CY + 3.85), (19.4, 20.0))
    with k.on((x - 2.2, CY + 3.35), (x - 2.2, CY - 3.35)), k.at(3.35, 0, 18.7):
        k.box(S, (-1.15, 1.15), (-.3, 0), (-1.3, 1.2), skip='back'); k.extrude(S, [(-1.4, 1.2), (1.4, 1.2), (0, 2.0)], (-.55, .1), skip='back')
        with k.tint('#14161c'): k.plate('paint', circle(1.0, k.pick(32, 14, 8)), y=-.3 - k.air)
        k.trim('gilt', circle(1.0, k.pick(32, 14, 8)), [(-.1, 0), (-.1, .05), (.02, .07), (.02, 0)], -.3 - k.air, closed=True)
        if k.lod < 2:
            for h in range(12):
                with k.at(.76 * sin(radians(30 * h)), -.3 - k.air, .76 * cos(radians(30 * h)), roll=30 * h): k.box('gilt', (-.04, .04), (-.03, 0), (-.12, .12), skip='back')
        k.hands('mary', .5, .78, 'gilt', y=-.36 - k.air, gap=.04)
    stage(k, x, 1.75, 2.75, 20.0, 25.7, (1.5, 3.3), .27, louvre=True); stage(k, x, 1.3, 1.95, 25.7, 31.8, (.95, 3.0), .2, base=1.7, lip=.45); 
    k.lathe(S, [(1.75, 31.8), (1.7, 33.2), (1.35, 33.4)], x, CY, n=8)
    n = 8
    if k.lod < 2:
        with k.piece() as p: k.box(S, (.62, 1.05), (-.2, .2), (33.3, 35.9), skip='bottom')
        k.stamp(p, [(x, CY, 0, 45 * i) for i in range(8)])
        with k.shade(.3): k.lathe('stone-dark', [(.3, 33.3), (.3, 35.9)], x, CY, n=6)
    else: k.lathe(S, [(1.05, 33.3), (1.0, 35.9)], x, CY, n=5)
    k.lathe(S, [(1.35, 35.9), (1.4, 36.2), (1.0, 36.3), (.95, 37.1), (1.1, 37.3), (.95, 37.8), (.5, 38.3), (.12, 38.7)], x, CY, n=k.pick(12, 8, 5))
    k.ball('gilt', .28, x, CY, 38.9, n=k.pick(10, 6, 4)); k.tube('gilt', [(x, CY, 39.1), (x, CY, 41.0)], .06, n=4)
    if k.lod < 2: k.box('gilt', (x - .05, x + .05), (CY - .6, CY + .6), (40.15, 40.28)); k.box('gilt', (x - .05, x + .05), (CY - .75, CY - .35), (40.05, 40.4))


def build(k):
    level(k)
    with k.at(yaw=YAW):
        L = EX - WX
        k.box(S, (WX + .02, EX), (CY - W + .02, CY + W - .02), (-2.6, Z2), skip='bottom'); house(k, S, L_, (WX, EX), (CY - W + .5, CY + W - .5), Z2, Z2 + .2, Z2 + 1.9, 'x', (0, 0), walls=True) if k.lod == 0 else k.box(L_, (WX, EX), (CY - 5, CY + 5), (Z2, Z2 + 1), skip='bottom')
        with k.on((WX, CY - W), (EX, CY - W)): side(k, L, 5)
        with k.on((EX, CY + W), (WX, CY + W)): side(k, L, 5)
        west(k); apse(k)
        with k.label('steeple'): steeple(k)
        for s in (-1, 1):
            for x in (WX + 3, EX - 3): k.flood(x, CY + s * (W + 3.4), .7, (x, CY + s * W, 9), 3000, 3600)
        k.flood(WX - 7.5, CY + 3.5, .4, (WX, CY + 2, 10), 3000, 4500); k.flood(WX - 7.5, CY - 3.5, .4, (WX, CY - 2, 10), 3000, 4500); k.flood(EX + 7.5, CY, .4, (EX + 4, CY, 9), 3000, 3600)
        for s in (-1, 1): k.flood(WX + .6, CY + s * 5.0, 16.4, (WX + 2.2, CY + s * 1.2, 25), 3000, 3600)
        k.flood(WX - .6, CY, 17.4, (WX + 1, CY, 26), 3000, 2600)


export(site, build, 'The magnolias stay with the map. [exempt laser: the survey sees the steeple 2 m further west than the plan has room for]')
