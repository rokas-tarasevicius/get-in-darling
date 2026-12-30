"""The Royal Courts of Justice, G. E. Street, 1874 to 1882, OSGB r2335557. The frame is turned 19.8 degrees: x runs east along the Strand,
y north to Carey Street, z 0 is the Strand pavement (13.6 m). Plan and roof heights from the map's own 3D parts, checked against the laser.
Heights read off a frontal photograph of 2019 (camera 30.7 m from the towers): octagon eaves 20.3, apex 30.4; great gable 40; fleche 75;
gate arch 8.9 m wide outside, 4.6 inside, 6.4 high; gallery 9.8 to 13.2; tourelles to 28; clock tower 37 to its eaves, 49 to its crest."""
from lib import *
from gothic import *
from mass import *

YAW = 19.8
site = Site('royal-courts', 'Royal Courts of Justice', 531033, 181150, y=13.6, radius=125, replaces=['r2335557'])
RING = turned(site.outline('r2335557'), YAW)
S, B, SL, G, I = 'stone-portland', 'brick-red', 'slate', 'glass-window', 'iron-black'
LOW = -3.
RED, BRICK, ROOF = '#a87a6c', '#b48f80', '#cdc3b4'
FACE = -54.1

# x, y, eaves, ridge, axis, hips: the ranges round the courts, their walls just inside the drawn fronts
RANGES = [
    ((-67.8, -58), (-44, 80), 21, 28, 'y', (0, 0)), ((-68.6, -60), (-21.6, -11.9), 26, 35, 'y', (4, 4)), ((-71, -62), (14.8, 26.7), 25, 36, 'y', (5, 5)), ((-69.6, -61), (53.6, 60), 26, 35, 'x', (3.5, 3.5)),
    ((-67.8, 19.6), (75.5, 86), 21, 28.4, 'x', (0, 0)), ((-29, -20), (78, 86.4), 22, 30, 'y', (0, 0)), ((10, 19.6), (-44, 79), 21, 28, 'y', (0, 0)), ((9, 23), (14.6, 26.6), 21, 31, 'x', (0, 0)),
    ((22, 48), (60.8, 71.4), 19, 27, 'x', (0, 0)), ((22.4, 30.6), (60.8, 71.6), 21, 29, 'y', (0, 0)), ((31, 41), (66, 75.8), 16, 24, 'y', (0, 0)),
    ((49, 57), (-44, 80), 22, 28, 'y', (0, 0)), ((57, 66.8), (-29, 86.6), 21, 29, 'y', (0, 0)), ((49, 57.4), (77.6, 86.6), 27, 39, 'y', (3, 3)), ((62, 71.4), (3.4, 10.6), 28, 34, 'x', (3, 3)),
    ((62, 69), (10.6, 16.6), 20, 26, 'x', (0, 0)), ((62, 69), (16.7, 23.2), 20, 26, 'x', (0, 0)), ((62, 70), (60.6, 68), 20, 26, 'x', (0, 0)), ((62, 70), (68.2, 75.8), 20, 26, 'x', (0, 0)),
    ((-67.6, -58.4), (-53.4, -43), 21.6, 28, 'y', (0, 0)), ((-59, -41), (-53.4, -43), 17.3, 24.3, 'x', (0, 0)), ((-8, 11), (-53.4, -43), 17.3, 24.3, 'x', (0, 0)), ((10.4, 20.2), (-53.4, -43), 21.6, 28, 'y', (0, 0)),
    ((33, 42.2), (-53.4, -34), 21.6, 28, 'y', (0, 0)), ((42, 63.5), (-53.2, -43.5), 21.6, 28, 'x', (0, 0)), ((23, 31), (-48, -39), 16, 22, 'y', (0, 0)), ((59, 79.4), (-48, -41.2), 21, 24, 'x', (0, 0)),
    ((-42.8, -32.4), (-49.6, -33), 15.4, 21.6, 'y', (0, 0)), ((-16.6, -6.4), (-49.6, -33), 15.4, 21.6, 'y', (0, 0)),
]
FLATS = [((-58, -41), (-39, 72), 14), ((-7, 10), (-39, 72), 14), ((-46, -3), (42, 75), 18), ((20, 33.4), (-51, -37), 15.4), ((59, 67), (-44, -29), 21)]


def grouped(z, w, h, n, x=0., gap=.32, **kw):
    """n lancets side by side round x."""
    return [replace(gothic(x + (i - (n - 1) / 2) * (w + gap), z, w, h, w * .8, lit=None, reveal=.45, hood=.16, **kw), frame='paint', bars=(1, 2), tint='#2a2d2f', bar=.05) for i in range(n)]


def shafts(k, xs, z0, z1, r=.13, y=-.05, stain=None):
    """Little columns with a foot and a capital."""
    if k.lod == 2 or k.lod and not stain: return
    with k.piece() as p:
        with (k.stain(stain) if stain else k._set()): k.lathe(S, [(r, .2 if not k.lod else 0), (r, z1 - z0 - (.3 if not k.lod else 0))], n=k.pick(8, 4, 4))
        if not k.lod: k.lathe(S, [(r * 1.7, 0), (r * 1.7, .1), (r, .2)], n=8); k.lathe(S, [(r, z1 - z0 - .32), (r * 1.9, z1 - z0 - .08), (r * 1.9, z1 - z0), (0, z1 - z0)], n=8)
    k.stamp(p, [(x, y, z0) for x in xs])


def tourelle(k, x, y=FACE):
    """The round turrets at the corners of the gabled blocks: a long shaft, a corbel, a fluted drum, a stone cone."""
    turret(k, S, x, y, 1.42, (10.4, 20.6), cone=7.4, n=14, corbel=2.4, rings=(10.5, 14.2, 17.4) if not k.lod else (14.2,), finial=1.2)
    if k.lod < 2: k.lathe(S, [(.42, LOW), (.42, 8.2)], x, y, n=k.pick(8, 4, 4))
    if k.lod == 0:
        with k.piece() as p:
            for z0, h in ((14.75, 2.4), (17.95, 2.1)): k.lathe(S, [(.1, z0), (.1, z0 + h)], 0, -1.46, n=5)
        k.stamp(p, [(x, y, 0, a * 30) for a in range(12)])
        with k.piece() as p, k.shade(.5):
            for z0, h in ((14.8, 2.3), (18, 2.)): k.box(S, (-.19, .19), (-1.44, -1.3), (z0, z0 + h), skip='back')
        k.stamp(p, [(x, y, 0, a * 30 + 15) for a in range(12)])


def pavilion(k, x0, x1, porch):
    """A gabled block between two tourelles."""
    with k.on((x0, FACE), (x1, FACE)):
        L = x1 - x0; c = L / 2; wins = []
        for x, n in ((c - 2.0, 1), (c + 1.5, 2)) if porch != 'w' else ((c + 2.0, 1), (c - 1.5, 2)): wins += grouped(8.2, 1.05, 3.4, n, x) + [Window(x + (i - (n - 1) / 2) * 1.37, 13.3, 1.05, 2.3, reveal=.45, frame=None, bars=(1, 1)) for i in range(n)] + grouped(16.7, 1.05, 3.2, n, x)
        base = [Window(c + s * 2.0, 5.5, 1.3, 1.0, reveal=.4, frame=None, bars=(1, 1)) for s in (-1, 1)]
        if porch == 'w': base = [Window(c + s * 2.35, LOW + .1, 3.9, 8.2, 'pointed', 2.9, reveal=2.6, fill='stone-dark', frame=None, bars=(1, 1), hood=.3, surround=.35, proud=.12) for s in (-1, 1)]
        elif porch: base += [Window(c + s * 2.0, 1.4, 1.2, 2.2, reveal=.4, frame=None, bars=(1, 1)) for s in (-1, 1)]
        if k.lod == 2: k.plate(S, [(0, LOW), (L, LOW), (L, 21.6), (0, 21.6)]); panes(k, [(o.x, max(.2, o.z), o.w, o.h) for o in wins + base])
        else: k.wall(S, [(0, LOW), (L, LOW), (L, 21.6), (0, 21.6)], wins + base)
        carved(k, S, L, (7.15, 7.95)); k.box(S, (0, L), (-.14, .1), (12.35, 12.6), skip='back left right') if k.lod < 2 else None
        corbels(k, S, L, 20.7, .5, .3, .55)
        k.plate(S, [(0, 21.6), (L, 21.6), (c, 28.1)], y=-.02)
        with k.shade(.35): k.plate(G, circle(1.0, k.pick(20, 10, 6), c, 24.1), y=-.02 - k.air, win=991)
        if k.lod < 2:
            k.trim(S, circle(1.0, k.pick(20, 10, 6), c, 24.1), [(0, 0), (0, .2), (.28, .1), (.28, 0)], -.02, closed=True)
            k.trim(S, [(L + .1, 21.6), (c, 28.4), (-.1, 21.6)], [(-.35, -.4), (-.35, .16), (.1, .22), (.1, -.4)], -.02)
            for s in (-1, 1):
                with k.shade(.5): k.plate(S, arch(.5, 1.1, 'pointed', None, 3, c + s * 2.0, 22.0), y=-.02 - k.air)
            k.lathe(I, [(.07, 28.2), (.05, 30.6), (0, 30.9)], c, .1, n=4)
        if k.lod == 0:
            for z in (29.2, 29.8): k.box(I, (c - .35, c + .35), (.07, .13), (z, z + .06))
            k.trim(S, foil(c, 24.1, .92, 6, 3), [(-.06, 0), (-.06, .12), (.05, .12), (.05, 0)], -.03, closed=True)
            shafts(k, [o.x - o.w / 2 - .12 for o in wins if o.head == 'pointed'], 8.2, 10.9, .09)
    for x in (x0, x1): tourelle(k, x)


def wing(k, x0, x1, flip=False, low=False, tall=False):
    """The range between a tower and a gabled block: small windows under a carved band, lancets in threes and twos, a loggia with red shafts."""
    with k.on((x0, FACE), (x1, FACE)):
        L = x1 - x0; m = [L * .3, L * .74]; m = [L - q for q in m] if flip else m
        wins = grouped(8.2, 1.1, 3.6, 3, m[0]) + grouped(8.2, 1.1, 3.6, 2, m[1]) + [Window(x, 5.5, 1.3, 1.0, reveal=.4, frame=None, bars=(1, 1)) for x in (m[0] - .9, m[0] + .9, m[1])]
        if low: wins += [Window(m[0], .9, 1.0, 1.6, reveal=.4, frame=None, bars=(1, 1)), Window(m[0], 3.2, 1.1, 1.9, reveal=.4, frame=None, bars=(1, 1))]
        else: wins += [Window(x, 1.2, 1.2, 2.4, reveal=.4, frame=None, bars=(1, 1)) for x in (m[0] - 1.2, m[0] + 1.2, m[1])]
        up = [Window(m[0] + i * 1.45, 13.25, 1.12, 2.7, 'segment', .3, reveal=.55, frame='paint', bars=(1, 2), tint='#2c3134') for i in (-1, 0, 1)] + [Window(m[1] + i * 1.45, 13.25, 1.12, 2.7, 'segment', .3, reveal=.55, frame='paint', bars=(1, 2), tint='#2c3134') for i in (-.5, .5)]
        if k.lod == 2: k.plate(S, [(0, LOW), (L, LOW), (L, 17.3), (0, 17.3)]); panes(k, [(o.x, o.z, o.w, o.h) for o in wins + up])
        else: k.wall(S, [(0, LOW), (L, LOW), (L, 17.3), (0, 17.3)], wins + up)
        carved(k, S, L, (7.15, 7.95)); carved(k, S, L, (12.25, 12.75), step=.35)
        corbels(k, S, L, 16.2, .55, .4, .6)
        shafts(k, [m[0] + i * 1.45 for i in (-1.5, -.5, .5, 1.5)] + [m[1] + i * 1.45 for i in (-1, 0, 1)], 12.8, 16.1, .15, -.14, RED)
        if k.lod < 2: k.tube(I, [(L * .53, -.14, 1), (L * .53, -.14, 15.6)], .07, n=4); k.box(I, (L * .53 - .2, L * .53 + .2), (-.34, -.02), (15.5, 15.9))


def octagon(k, x, y, door):
    """The big eight-sided towers either side of the gate."""
    r = 4.12; q = r / cos(pi / 8); side = 2 * r * tan(pi / 8); ring = [(q * cos(radians(22.5 + 45 * i)), q * sin(radians(22.5 + 45 * i))) for i in range(8)]
    with k.at(x, y):
        k.prism(S, ring, (LOW, 20.2), skip='bottom')
        
        with k.stain(ROOF): k.lathe(SL, [(q * 1.04, 20.7), (.16, 30.2)], n=8, angle=20)
        k.lathe('lead', [(.42, 29.4), (.2, 30.4), (.05, 30.6)], n=8)
        if k.lod < 2: k.lathe(I, [(.06, 30.4), (.05, 31.7), (0, 31.8)], n=4); k.box(I, (-.3, .3), (-.03, .03), (31.2, 31.26)); k.sweep(S, ring, [(0, 19.7), (.35, 20.2), (.35, 20.75), (0, 20.9)], closed=True)
        for i in range(8):
            a, b = ring[i], ring[(i + 1) % 8]; mid = (np.array(a) + b) / 2; face = degrees(atan2(mid[1], mid[0]))
            if mid[1] > 2.5: continue
            with k.on(a, b):
                c = side / 2; carved(k, S, side, (10.9, 11.8), .16)
                if k.lod < 2: k.box(S, (-.1, side + .1), (-.22, .1), (LOW, 1.0), skip='back bottom left right'); k.box(S, (0, side), (-.1, .1), (5.9, 6.1), skip='back left right')
                o = gothic(c, 12.5, 1.7, 4.9, 1.5, lit=.5, reveal=.02 if k.lod == 2 else .0, hood=0)
                k.plate(G, arch(1.7, 4.9, 'pointed', 1.5, k.pick(6, 3, 1), c, 12.5), y=-k.air, win=77 + i)
                if k.lod < 1:
                    k.trim(S, [(c + .85, 12.5)] + [(c + p, 12.5 + 3.4 + v) for p, v in head_curve(1.7, 'pointed', 1.5, k.pick(6, 3, 1))[0]] + [(c - .85, 12.5)], [(0, 0), (0, .25), (.3, .3), (.34, 0)], 0)
                    k.box(S, (c - .05, c + .05), (-.14, 0), (12.5, 16.4), skip='back top bottom')
                if k.lod < 2:
                    k.trim(S, [(side + .05, 17.2), (c, 19.7), (-.05, 17.2)], [(-.3, 0), (-.3, .35), (.12, .4), (.12, 0)], 0)
                    k.box(S, (.0, side), (-.18, .1), (12.0, 12.4), skip='back left right')
                if k.lod == 0:
                    k.trim(S, foil(c, 16.1, .5, 4, 2), [(-.05, 0), (-.05, .1), (.05, .1), (.05, 0)], 0, closed=True)
                    k.crockets(S, (.1, -.3, 17.4), (c, -.3, 19.9), .75, .28, (0, -1)); k.crockets(S, (side - .1, -.3, 17.4), (c, -.3, 19.9), .75, .28, (0, -1))
                    shafts(k, [.28, side - .28], 12.4, 17.2, .1, -.16)
                if mid[1] < -3.9:      # straight to the street
                    for z0, h in ((1.6, 3.6), (6.5, 3.3)):
                        for s in (-1, 1): k.plate(G, arch(.95, h, 'pointed', .8, k.pick(4, 2, 1), c + s * .62, z0), y=-k.air, win=5 + s)
                        if k.lod < 1: k.trim(S, [(c + 1.25, z0 + h - .85)] + [(c + p, z0 + h - .85 + v) for p, v in head_curve(2.5, 'pointed', 1.7, k.pick(5, 3, 1))[0]] + [(c - 1.25, z0 + h - .85)], [(0, 0), (0, .16), (.16, .12), (.16, 0)], 0)
                if door and abs(face - door) < 5:
                    with k.tint('#1e1a17'): k.plate('paint', rect(1.7, 3.2, c, 0), y=-k.air)
                    if k.lod < 2: k.box(S, (c - 1.2, c - .85), (-.35, 0), (0, 3.4), skip='back'); k.box(S, (c + .85, c + 1.2), (-.35, 0), (0, 3.4), skip='back'); k.extrude(S, [(c - 1.45, 3.3), (c + 1.45, 3.3), (c, 5.5)], (-.42, 0), skip='back')
        if k.lod < 2:
            with k.piece() as p: k.pinnacle(S, .5, 4.4)
            k.stamp(p, [(a * 1.03, b * 1.03, 17.0) for a, b in ring if b < 3])


def stair(k, x, y):
    turret(k, S, x, y, 1.55, (LOW, 14.6), cone=4.6, n=6, roof='stone-dark', rings=(3.4, 7.2, 11.2), finial=.7)
    if k.lod < 2:
        with k.piece() as p:
            for z in (1.2, 4.9, 8.6, 12.2): k.plate(G, arch(.42, 1.35, 'pointed', None, 3, 0, z), y=-1.58, win=int(z * 9)); k.trim(S, [(.21, z), (.21, z + 1.0), (0, z + 1.36), (-.21, z + 1.0), (-.21, z)], [(0, 0), (0, .12), (.12, .1), (.12, 0)], -1.56)
        k.stamp(p, [(x, y, 0, a) for a in (-60, 0, 60)])


def court(k):
    """The gate between the two gables, the gallery over it, and the front of the great hall behind."""
    c = -24.5
    for s in (-1, 1):      # the gables that look at the Strand
        x0, x1 = (c - 13.9, c - 7.4) if s < 0 else (c + 7.4, c + 13.9)
        with k.on((x0, -50.2), (x1, -50.2)):
            L = x1 - x0; far = 0 if s < 0 else L; d = -s; peak = far - d * -.7; q = lambda v: far + d * v      # v runs from the tower side to the gate
            shape = [(q(-2), LOW), (q(L), LOW), (q(L), 15.2), (q(.9), 21.6), (q(-2), 18.6)]
            k.extrude(S, shape, (0, .8), skip='back')
            if k.lod < 2:
                k.box(S, (0, L), (-.16, .1), (9.7, 10.0), skip='back'); k.trim(S, ([(q(L + .1), 15.2), (q(.9), 21.8), (q(-2), 18.8)])[::1 if s < 0 else -1], [(-.2, -.8), (-.2, .15), (.12, .15), (.12, -.8)], 0)
                w = (L - 2.2) / 2
                for i in (0, 1):
                    x = q(L - w * (i + .5))
                    with k.shade(.72): k.plate(S, arch(w - .45, 3.3, 'pointed', 1.3, k.pick(5, 3, 1), x, 10.1), y=-k.air)
                    k.trim(S, [(x + w / 2 - .22, 10.1)] + [(x + a, 12.1 + b) for a, b in head_curve(w - .45, 'pointed', 1.3, k.pick(5, 3, 1))[0]] + [(x - w / 2 + .22, 10.1)], [(0, 0), (0, .3), (.22, .3), (.22, 0)], 0)
                k.box(S, (min(q(L - 1.6), q(L - 1.2)), max(q(L - 1.6), q(L - 1.2))), (-.3, 0), (LOW, 5.6), skip='back')
                k.lathe(S, [(.3, 21.0), (.42, 22.4), (.5, 22.6), (.2, 22.7)], q(.9), .4, n=k.pick(8, 5, 4)); figure(k, S, q(.9), .4, 22.7, 2.3, .36)
            # the arms and the name
            x = q(3.6); arms = [(x - .5, 7.4), (x + .5, 7.4), (x + .72, 8.0), (x + .62, 8.7), (x + .3, 9.0), (x + .22, 9.45), (x - .22, 9.45), (x - .3, 9.0), (x - .62, 8.7), (x - .72, 8.0)]; k.extrude(I, arms, (-.1 - k.air, -k.air), skip='back')
            if k.lod < 2:
                for a, b, w, h in ((-.52, 7.75, .17, .9), (.52, 7.75, .17, .9), (0, 8.95, .34, .42), (-.13, 8.0, .2, .3), (.13, 8.35, .2, .3), (0, 7.45, .8, .16)): k.box('gilt', (x + a - w / 2, x + a + w / 2), (-.2 - k.air, -.05), (b, b + h), bevel=.04, skip='back')
            if k.lod == 0:
                for i, w in enumerate(('The', 'Royal', 'Courts', 'of', 'Justice')): k.text(I, w, x, 6.7 - i * .52, .36, .03, -.02)
    with k.on((c - 7.4, -47.3), (c + 7.4, -47.3)):
        L = 14.8; m = L / 2
        side = [Window(m + s * 6.0, .6, 1.9, 5.4, 'pointed', 1.5, reveal=.5, frame=None, bars=(1, 1), surround=.25, proud=.15, lit=.3) for s in (-1, 1)]
        gate = [(m - 3.0, LOW), (m + 3.0, LOW)] + [(m + a, 3.6 + b) for a, b in head_curve(6.0, 'pointed', 4.0, k.pick(8, 4, 2))[0]]
        if k.lod == 2: k.plate(S, [(0, LOW), (L, LOW), (L, 9.8), (0, 9.8)], [gate]); panes(k, [(o.x, o.z, o.w, o.h) for o in side])
        else: k.wall(S, [(0, LOW), (L, LOW), (L, 9.8), (0, 9.8)], side + [Window(m, LOW, 6.0, 7.6 - LOW, 'pointed', 4.0, reveal=1.2, fill=None)])
        # orders of the arch, stepping out to a gable that stands forward
        for w, y, t in ((6.0, -.0, .55), (7.1, -.55, .5), (8.1, -1.1, .5)) if k.lod < 1 else ((7.6, -1.1, 1.0),):
            pts = [(m + w / 2, LOW)] + [(m + a, 3.6 + b) for a, b in head_curve(w, 'pointed', w * .68, k.pick(9, 4, 2))[0]] + [(m - w / 2, LOW)]
            k.trim(S, pts, [(-.02, -1.2), (-.02, .5), (.16, .55), (t, .55), (t, -.6)], y)
            if k.lod == 0: shafts(k, [m - w / 2 - .2, m + w / 2 + .2], 0, 3.6, .13, y - .62)
        big = [(m + a, 3.6 + b) for a, b in head_curve(9.1, 'pointed', 5.6, k.pick(9, 4, 2))[0]]
        k.extrude(S, [(m - 5.3, LOW), (m - 4.55, LOW)] + big[::-1] + [(m + 4.55, LOW), (m + 5.3, LOW), (m + 5.3, 5.4), (m, 10.5), (m - 5.3, 5.4)], (-1.75, 0), skip='back')
        if k.lod < 2: k.trim(S, [(m + 5.6, 5.2), (m, 10.7), (m - 5.6, 5.2)], [(-.1, -1.7), (-.1, .16), (.24, .16), (.24, -1.7)], -1.75)
        with k.shade(.22): k.plate('stone-dark', rect(7, 9.5, m, 0), y=5.6); k.floor('paving', [(m - 3.5, 0), (m + 3.5, 0), (m + 3.5, 6), (m - 3.5, 6)], z=.02)
        with k.shade(.3):
            for s in (-1, 1): k.quad(S, *[(m + s * 3.0, y, z) for y, z in ((1, 0), (5.6, 0), (5.6, 8), (1, 8))][::-s])
            k.floor(S, [(m - 3, 1), (m + 3, 1), (m + 3, 5.6), (m - 3, 5.6)], z=7.7, down=True)
        if k.lod == 0:
            for s in (-1, 1): k.plate('glass-shop', arch(1.5, 3.9, 'pointed', 1.2, 4, m + s * 1.0, 0), y=5.5)
            k.ball('clock-face', .22, m, 2.2, 4.6, n=8); k.tube(I, [(m, 2.2, 4.8), (m, 2.2, 7.6)], .02, n=3)
        # the gallery
        n = 11; w = L / n; k.box(S, (0, L), (-.35, .3), (9.6, 9.95), skip='back left right')
        if k.lod == 2:
            k.plate(S, rect(L, 3.2, m, 9.9), y=-.2)
            with k.shade(.25): k._quads('stone-dark', [[(w * i + .2, -.2 - k.air, 10.1), (w * i + w - .2, -.2 - k.air, 10.1), (w * i + w - .2, -.2 - k.air, 12.4), (w * i + .2, -.2 - k.air, 12.4)] for i in range(n)])
            return hall(k)
        holes = [arch(w - .34, 2.9 if abs(i - 5) < 3 else 2.4, 'pointed', None, k.pick(4, 1, 1), w * (i + .5), 10.1) for i in range(n)]
        top = [(0, 9.9), (L, 9.9)] + [p for i in reversed(range(n)) for p in ((w * (i + 1) - .02, 12.7 if abs(i - 5) < 3 else 12.2), (w * (i + .5), 13.7 if abs(i - 5) < 3 else 13.2))] + [(0, 12.2)]
        k.extrude(S, top, (-.2, .25), holes, skip='')
        with k.shade(.16): k.plate(S, rect(L, 3.4, m, 9.9), y=1.5)
        k.floor(S, [(0, .2), (L, .2), (L, 1.5), (0, 1.5)], z=9.96)
        if k.lod == 0: shafts(k, [w * i for i in range(1, n)], 10.0, 11.9, .12, -.3, RED); k.crockets(S, (0, 0, 12.3), (L, 0, 12.3), .5, .16, (0, -1)); k.balustrade(S, [(w * 3, .1), (w * 8, .1)], 9.95, .9, closed=False, spacing=.24, w=.2)
    hall(k)


def hall(k):
    """The front of the great hall: a round-headed window of lancets, a rose in the gable, turrets with stone cones."""
    c = -24.5
    with k.on((c - 9.4, -31.9), (c + 9.4, -31.9)):
        L = 18.8; m = L / 2
        k.plate(S, [(0, 12), (L, 12), (L, 28), (m, 40.2), (0, 28)])
        with k.shade(.62): k.plate(S, arch(10.4, 13.4, 'round', 5.2, k.pick(14, 7, 3), m, 12), y=-k.air)
        for x, h in ((-2.0, 9.4), (0, 11.2), (2.0, 9.4)): k.plate(G, arch(1.45, h, 'pointed', 1.3, k.pick(5, 3, 1), m + x, 12), y=-2.2 * k.air, win=66)
        if k.lod < 2:
            for w, o in ((10.4, .55), (11.4, .3)): k.trim(S, [(m + w / 2, 12)] + [(m + a, 20.2 + b) for a, b in head_curve(w, 'round', w / 2, k.pick(14, 7, 3))[0]] + [(m - w / 2, 12)], [(-.3, 0), (-.3, o), (.3, o + .1), (.3, 0)], 0)
            for x in (-3.0, -1, 1, 3.0): k.box(S, (m + x - .13, m + x + .13), (-.3, 0), (12, 20.5 + 1.8 * (abs(x) < 2)), skip='back bottom')
            if not k.lod: [k.trim(S, circle(.62, 12, m + x, 22.2 - .4 * abs(x)), [(-.06, 0), (-.06, .16), (.1, .16), (.1, 0)], 0, closed=True) for x in (-3.4, 3.4)]; k.trim(S, foil(m, 24.1, .6, 4, 2), [(-.06, 0), (-.06, .16), (.1, .16), (.1, 0)], 0, closed=True)
            corbels(k, S, L, 27.3, .6, .4, .55); k.trim(S, [(L, 28.2), (m, 40.4), (0, 28.2)], [(-.5, -.8), (-.5, .2), (.15, .28), (.15, -.8)], 0)
        z = 33.3
        with k.shade(.35): k.plate(G, circle(2.55, k.pick(28, 14, 7), m, z), y=-k.air, win=88)
        if k.lod < 2:
            k.trim(S, circle(2.55, k.pick(28, 14, 7), m, z), [(-.12, 0), (-.12, .3), (.45, .2), (.45, 0)], 0, closed=True)
            with k.piece() as p: k.box(S, (-.07, .07), (-.14, 0), (.75, 2.5), skip='back top bottom')
            k.stamp(p, [place(m, 0, z, roll=30 * i) for i in range(12)]); k.trim(S, circle(.72, k.pick(14, 8, 6), m, z), [(-.07, 0), (-.07, .15), (.09, .15), (.09, 0)], 0, closed=True)
            if not k.lod: [k.trim(S, circle(.42, 8, m + 1.95 * cos(radians(30 * i + 15)), z + 1.95 * sin(radians(30 * i + 15))), [(-.05, 0), (-.05, .13), (.05, .13), (.05, 0)], 0, closed=True) for i in range(12)]
        for s in (-1, 1):
            x = m + s * 9.4; turret(k, S, x, .2, 1.75, (12, 28.3), n=8, rings=(20.5,)); turret(k, S, x, .2, 1.35, (28.3, 36.6), cone=6.6, n=8, rings=(32.4,), finial=1.4)
            k.lathe(S, [(.62, 24), (.62, 38.0), (.75, 38.1), (.75, 38.7), (.5, 38.8)], x - s * 1.9, 1.2, n=k.pick(10, 6, 4))
            if k.lod < 2:
                with k.piece() as p, k.shade(.3): k.plate(S, arch(.62, 3.0, 'pointed', None, 3, 0, 32.9), y=-1.36 - k.air)
                k.stamp(p, [(x, .2, 0, a) for a in range(-90, 91, 45)])


def fleche(k):
    """Lead and iron over the hall: an open lantern bristling with pinnacles, a ribbed spire, a gilt ball and cross 75 m up."""
    with k.at(-24.5, -22.5):
        with k.shade(.5):
            k.lathe('lead', [(2.7, 34), (2.7, 46), (2.9, 46.3), (2.9, 46.9), (0, 46.95)], n=8); k.lathe('lead', [(1.5, 46.9), (1.5, 51.4)], n=8); k.lathe('lead', [(2.7, 51.4), (2.75, 52.2), (1.65, 53.6), (.34, 66)], n=8, angle=20)
            if k.lod < 2:
                with k.piece() as p: k.box('lead', (-.14, .14), (-.14, .14), (46.8, 51.6)); k.lathe('lead', [(.2, 51.4), (.16, 54.2), (0, 56.2)], n=4); k.tube('lead', [(0, .2, 53.8), (0, 1.0, 54.2)], .05, n=3)
                k.stamp(p, [(2.72 * cos(radians(22.5 + 45 * i)), 2.72 * sin(radians(22.5 + 45 * i)), 0, 45 * i + 112.5) for i in range(8)])
            if k.lod == 0:
                with k.piece() as p: k.extrude('lead', [(-1.0, 51.3), (1.0, 51.3), (0, 53.8)], (-2.72, -2.55), skip=''); k.box('lead', (-1.0, 1.0), (-2.7, -2.6), (47.9, 48.0)); [k.box('lead', (x - .03, x + .03), (-2.68, -2.62), (46.9, 47.9), skip='top bottom') for x in np.linspace(-.9, .9, 6)]
                k.stamp(p, [(0, 0, 0, 45 * i) for i in range(8)])
                for i in range(8):
                    a = radians(22.5 + 45 * i); k.crockets('lead', (1.6 * cos(a), 1.6 * sin(a), 54), (.36 * cos(a), .36 * sin(a), 65.6), .9, .22, (cos(a), sin(a)))
        k.ball('gilt', .75, 0, 0, 66.6, n=k.pick(12, 7, 5), squash=.7); k.lathe('gilt', [(.3, 67), (.16, 70), (.05, 75.4), (0, 75.5)], n=k.pick(8, 4, 3))
        if k.lod < 2:
            for z, w in ((68.6, .55), (70.6, .42), (73.4, .8)): k.box('gilt', (-w, w), (-.05, .05), (z, z + .12)); k.box('gilt', (-.05, .05), (-w * .7, w * .7), (z, z + .12))


def clocktower(k):
    """The square tower at the east end with the clock on its bracket over Fleet Street's end."""
    x0, x1, y0, y1 = 63, 73, -56.5, -46.5
    k.box(S, (x0, x1), (y0, y1), (LOW, 36.2), skip='bottom'); w = x1 - x0
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        with k.on(a, b):
            k.box(S, (-.3, w + .3), (-.3, .5), (LOW, 1.2), skip='back bottom'); corbels(k, S, w + .5, 34.0, .7, .45, .75, at=-.25); k.box(S, (-.45, w + .45), (-.45, .4), (35.2, 37.0), skip='back')
            for i in range(k.pick(9, 0, 0)):
                with k.shade(.45): k.plate(S, arch(.5, 1.0, 'round', None, 3, w * (i + .5) / 9, 35.6), y=-.45 - k.air)
            if k.lod == 2 and a[1] > y0: continue
            for x in (3.2, 6.8):
                k.plate(G, arch(1.3, 5.0, 'pointed', None, k.pick(5, 3, 1), x, 27.0), y=-k.air, win=300)
                if k.lod < 1: k.trim(S, [(x + .65, 27)] + [(x + p, 30.87 + v) for p, v in head_curve(1.3, 'pointed', 1.13, k.pick(5, 3, 1))[0]] + [(x - .65, 27)], [(0, 0), (0, .2), (.28, .16), (.28, 0)], 0)
            for z, h in ((3.2, 2.6), (9, 2.4), (14.4, 2.4), (20, 2.2))[:k.pick(4, 4, 1)]:
                k.plate(G, arch(.7, h, 'pointed', None, k.pick(4, 2, 1), 5, z), y=-k.air, win=int(z * 7))
                if k.lod == 0: k.trim(S, rect(.7, h, 5, z), [(0, 0), (0, .12), (.15, .1), (.15, 0)], 0, closed=True)
            if k.lod < 2:
                for z in (7.4, 12.6, 18.4, 25.4): k.box(S, (-.1, w + .1), (-.16, .1), (z, z + .3), skip='back left right')
    r = [(x0 - .2, y0 - .2), (x1 + .2, y0 - .2), (x1 + .2, y1 + .2), (x0 - .2, y1 + .2)]; c = np.array([(x0 + x1) / 2, (y0 + y1) / 2]); t = [tuple(c + (np.array(p) - c) * .25) for p in r]
    with k.stain(ROOF): k.loft(SL, [[(*p, 36.9) for p in r], [(*p, 47.2) for p in t]])
    k.prism('lead', t, (47.0, 47.5)); k.railing(I, t, 47.5, 1.4, closed=True, spacing=.3, bar=.05); k.tube('paint', [(*c, 47.4), (*c, 56)], [.09, .04], n=k.pick(6, 4, 3))
    stack(k, S, x0 + 3.0, y0 + 1.6, 36.5, 2.4, 1.5, 7.6); k.box(S, (x0 + 1.4, x0 + 4.6), (y0 - .1, y0 + 3), (36.6, 40.4), skip='bottom')
    turret(k, S, 74.4, -51.8, 2.0, (LOW, 31.8), cone=6, n=k.pick(8, 8, 5), roof=SL, rings=(12.6, 25.4))
    # the clock: black, red and gold, a dial east and a dial west
    with k.at(x1 - 1.6, y0 - 2.3, 0):
        with k.tint('#15181f'):
            k.box('paint', (-1.15, 1.15), (-1.3, 1.3), (27.0, 30.4), bevel=.04); k.box('paint', (-1.35, 1.35), (-1.5, 1.5), (26.5, 27.05), bevel=.05); k.loft('paint', [[(-1.1, -.2, 25.4), (1.1, -.2, 25.4), (1.1, 1.4, 25.4), (-1.1, 1.4, 25.4)], [(-1.2, -1.3, 26.5), (1.2, -1.3, 26.5), (1.2, 1.4, 26.5), (-1.2, 1.4, 26.5)]]); k.box('paint', (-.5, .5), (1.2, 2.4), (26.4, 29.8), skip='back')
        with k.tint('#8f2a24'): k.box('paint', (-1.3, 1.3), (-1.45, 1.45), (30.4, 30.75), bevel=.04)
        k.box(S, (-1.0, 1.0), (.4, 2.4), (24.4, 25.4), skip='back'); k.box(S, (-.8, .8), (1.3, 2.4), (23.4, 24.4), skip='back')
        for i, a in enumerate((90, -90)):
            with k.at(0, 0, 28.75, yaw=a), k.at(0, -1.15):
                with k.tint('#8f2a24'): k.extrude('paint', [(-1.35, 1.7), (1.35, 1.7), (0, 3.7)], (-.25, .6), skip='') if k.lod < 2 else None
                k.plate('clock-face', circle(1.08, k.pick(32, 12, 6)), y=-k.air); k.trim('gilt', circle(1.08, k.pick(32, 12, 6)), [(0, 0), (0, .1), (.16, .08), (.16, 0)], closed=True)
                if k.lod < 1:
                    for h in range(12):
                        with k.at(.83 * sin(radians(30 * h)), 0, .83 * cos(radians(30 * h)), roll=30 * h): k.box(I, (-.05, .05), (-.04, 0), (-.16, .16), skip='back')
                k.hands(f'courts-{"ew"[i]}', .55, .88, I, y=-.05, gap=.04)
        if k.lod < 2:
            with k.piece() as p: k.lathe('gilt', [(.04, 0), (.03, .8), (.14, .9), (0, 1.1)], n=5)
            k.stamp(p, [(x, y, 30.7) for x in (-1.2, 1.2) for y in (-1.35, -.45, .45, 1.35)] + [(0, 0, 30.7, 0, 2.4)])


def screen(k):
    """The open arcade along the pavement east of the gate, with red granite shafts and iron between, and the gabled carriage porch in it."""
    y = -57.4
    def run(x0, x1):
        with k.on((x0, y), (x1, y)):
            L = x1 - x0; n = max(1, round(L / 2.36)); w = L / n
            if k.lod == 2:
                k.box(S, (0, L), (0, .5), (LOW, .9), skip='bottom'); k.box(S, (0, L), (0, .5), (3.9, 5.1)); k._quads(S, [[(w * i - .22, 0, .9), (w * i + .22, 0, .9), (w * i + .22, 0, 3.9), (w * i - .22, 0, 3.9)] for i in range(n + 1)]); return
            k.box(S, (0, L), (-.15, .65), (LOW, .8), skip='bottom'); k.box(S, (0, L), (-.05, .55), (.8, .95), skip='bottom')
            top = [(0, 2.9), (L, 2.9)] + [p for i in reversed(range(n)) for p in ((w * (i + 1) - .01, 4.35), (w * (i + .5), 5.1))] + [(0, 4.35)]
            k.box(S, (0, L), (.1, .4), (4.7, 5.0)) if k.lod else None
            ring = [(0, 2.9)] + [p for i in range(n) for p in ((w * i + .24, 2.9), *[(w * (i + .5) - a, 2.9 + b) for a, b in head_curve(w - .48, 'pointed', 1.45, k.pick(5, 1, 1))[0]][1:-1], (w * (i + 1) - .24, 2.9))] + [(L, 2.9)]
            k.extrude(S, ring + top[2:], (0, .5), skip='')
            with k.piece() as p:
                with k.stain(RED): k.lathe(S, [(.19, .95), (.19, 2.6 if not k.lod else 2.95)], n=k.pick(10, 4, 4))
                if not k.lod: k.lathe(S, [(.19, 2.55), (.34, 2.8), (.34, 2.95)], n=10)
            k.stamp(p, [(w * i, .25) for i in range(n + 1)])
            if k.lod == 0:
                with k.piece() as p: k.trim(S, [(w / 2 - .05, 4.3), (0, 5.15), (-w / 2 + .05, 4.3)], [(-.06, -.5), (-.06, .1), (.12, .1), (.12, -.5)], 0); k.lathe(S, [(.07, 5.1), (.16, 5.3), (0, 5.55)], 0, .25, n=5); k.trim(S, foil(0, 4.55, .2, 4, 2), [(-.03, 0), (-.03, .06), (.03, .06), (.03, 0)], 0, closed=True)
                k.stamp(p, [(w * (i + .5),) for i in range(n)])
                k.railing(I, [(0, .25), (L, .25)], .95, 2.0, spacing=.2, bar=.028)
    run(-2.9, 19.5); run(33.5, 62.6)
    with k.on((19.5, y), (33.5, y)):
        for x, w, h, g in ((2.2, 2.7, 4.6, 6.4), (7.0, 4.4, 6.2, 9.2), (11.8, 2.7, 4.6, 6.4)):
            a = [(x + p, h - w * .8 + q) for p, q in head_curve(w, 'pointed', w * .8, k.pick(7, 3, 1))[0]]
            k.extrude(S, [(x - w / 2 - .75, LOW), (x - w / 2, LOW)] + a[::-1] + [(x + w / 2, LOW), (x + w / 2 + .75, LOW), (x + w / 2 + .75, h - .8), (x, g), (x - w / 2 - .75, h - .8)], (-.4, .7), skip='')
            if k.lod < 2: k.trim(S, [(x + w / 2 + .95, h - 1), (x, g + .15), (x - w / 2 - .95, h - 1)], [(-.12, -1.0), (-.12, .1), (.14, .1), (.14, -1.0)], -.4); k.railing(I, [(x - w / 2, .2), (x + w / 2, .2)], .05, 2.4, spacing=.17, bar=.026); k.lathe(S, [(.08, g), (.2, g + .35), (0, g + .8)], x, .1, n=5)


def recess(k):
    """The lower link between the two eastern gables: a loggia on red shafts at the second floor."""
    with k.on((20.8, -51.8), (32.6, -51.8)):
        L = 11.8; n = 7; w = 9.8 / n; x = lambda i: 1 + w * (i + .5)
        ws = [Window(x(i), 8.4, w - .3, 3.8, 'pointed', None, reveal=1.4, fill='stone-dark', frame=None, bars=(1, 1), hood=.14, surround=.1) for i in range(n)] + [Window(x(i), 2 if i % 2 else 5.4, 1.0, 1.7, reveal=.4, frame=None, bars=(1, 1)) for i in (0, 1, 2, 4, 5, 6)]
        if k.lod == 2: k.plate(S, [(0, LOW), (L, LOW), (L, 15.4), (0, 15.4)]); panes(k, [(o.x, o.z, o.w, o.h) for o in ws])
        else: k.wall(S, [(0, LOW), (L, LOW), (L, 15.4), (0, 15.4)], ws)
        carved(k, S, L, (7.2, 8.0)); corbels(k, S, L, 14.2, .5, .3, .55); shafts(k, [1 + w * i for i in range(n + 1)], 8.4, 10.8, .12, -.1, RED)
        if k.lod < 2:      # gabled windows on the roof behind
            for i in (0, 1, 2):
                with k.at(2.4 + 3.5 * i, 1.6): k.extrude(S, [(-1.3, 15), (1.3, 15), (1.3, 17), (0, 19.2), (-1.3, 17)], (0, 1.2), skip='back'); k.plate(G, arch(1.2, 2.6, 'pointed', None, k.pick(4, 2, 1), 0, 15.2), y=-k.air, win=40 + i)


def eastwing(k):
    """Two storeys of tall traceried windows between the last gable and the clock tower."""
    with k.on((43.4, FACE + .3), (63, FACE + .3)):
        L, n = 19.6, 5
        ws = grouped(8.3, .86, 5.2, 3, gap=.17) + grouped(15.0, .82, 4.4, 3, gap=.2) + [Window(-.8, 5.5, 1.1, 1.0, reveal=.4, frame=None, bars=(1, 1)), Window(.8, 5.5, 1.1, 1.0, reveal=.4, frame=None, bars=(1, 1)), Window(0, 1.4, 1.6, 2.4, reveal=.4, frame=None, bars=(1, 1))]
        front(k, S, L, (LOW, 21.6), n, [replace(o, frame=None, surround=0) for o in ws], every=2, plain=k.lod > 0); carved(k, S, L, (7.15, 7.95)); (carved(k, S, L, (14.1, 14.6), step=.35) if k.lod < 2 else None); corbels(k, S, L, 20.5, .55, .35, .6)
        shafts(k, [L / n * (i + .5) + s * 1.95 for i in range(n) for s in (-1, 1)], 8.2, 12.6, .11, -.08)


def around(k):
    """Every other front of the outline: stone to the west and north, red brick with stone bands to Bell Yard."""
    hand = lambda p: (p[1] < -44 and p[0] < 62.9) or (p[0] > 57 and p[1] < -29)
    r = ccw(RING)
    for i in range(len(r)):
        a, b = r[i], r[(i + 1) % len(r)]; L = float(np.hypot(*(b - a)))
        if hand(a) and hand(b) or L < .3: continue
        m = (a + b) / 2; north, brick = m[1] > 60, m[0] > 21.5 and m[1] < 86 or 20 < m[0] < 60 and m[1] < 86; mat = B if brick else S; up = 5. if north else 1.6 if m[0] > 50 else 0.
        with k.on(a, b):
            top = 21.0 if m[1] < 86 or not 47 < m[0] < 58 else 27.
            if L < (2.3 if k.lod < 2 else 7):
                with (k.stain(BRICK) if brick else k._set()): k.plate(mat, [(0, LOW), (L, LOW), (L, top), (0, top)])
                continue
            n = max(1, round(L / 3.5)); two = L / n > 2.7; g = lambda z, h: grouped(z, .95 if two else .9, h, 2 if two else 1)
            up2 = lambda z, h: [Window(x, z, .95, h, reveal=.4, frame=None, bars=(1, 1)) for x in ((-.63, .63) if two else (0,))]; rows = g(8.4, 3.2) + up2(13.4, 2.6) + up2(17.4, 2.4) + ([] if north else [Window(0, 1.8 + up, 1.5, 2.6 - up * .4, reveal=.4, frame=None, bars=(1, 1))])
            rows = [replace(o, trim=S, jamb=S, hood=0, surround=0, frame=None) for o in rows]
            with (k.stain(BRICK) if brick else k._set()): front(k, mat, L, (LOW, top), n, rows, every=14, plain=k.lod > 0)
            if k.lod < 2:
                for z in (7.3, 12.6)[:k.pick(2, 1, 0)]: k.box(S, (0, L), (-.12, .1), (z, z + .45), skip='back left right')
                k.box(S, (-.2, L + .2), (-.35, .5), (top - .6, top + .1), skip='back' if not k.lod else 'back left right')
            if L > 7 and k.lod == 0 and not brick and L < 14:      # gables on the projections
                k.extrude(S, [(L / 2 - 2.4, top), (L / 2 + 2.4, top), (L / 2, top + 5.2)], (0, .6), skip='')


def forecourt(k):
    """Railings on a low wall in front of the gate."""
    for a, b in (((-46, -61.6), (-27.4, -61.6)), ((-21.6, -61.6), (-3, -61.6))):
        with k.on(a, b):
            L = b[0] - a[0]; k.box(S, (0, L), (-.15, .15), (LOW, .3), skip='bottom')
            k.railing(I, [(0, 0), (L, 0)], .3, 1.25, spacing=.2, bar=.028)
            k.box(S, (0, 3.4) if a[0] < -40 else (L - 3.4, L), (-.5, .5), (LOW, 1.1), bevel=.04, skip='bottom')


def build(k):
    level(k)
    with k.at(yaw=YAW), k.stain('#ffffff'):
        with k.label('masses'):
            for x, y, e, r, ax, hip in RANGES:
                if k.lod == 2 and e == 20: continue
                stone = y[0] < -30 and x[0] < 62 or x[0] < -55 or y[1] > 85; house(k, S if stone else B, SL, x, y, LOW, e, r, ax, hip, over=.55, coping=S if stone and not k.lod else None, slates=ROOF)
            house(k, 'brick-stock', SL, (-33.6, -15.4), (-31.7, 42), LOW, 28, 40, 'y', over=.3, coping=S, slates=ROOF)
            k.box('lead', (-32.4, -16.6), (-45.6, -31.7), (9.6, 13.4))
            for x, y, h in FLATS: k.box('lead' if k.lod else 'lead', x, y, (LOW, h), skip='bottom')
            for x, y, z in () if k.lod == 2 else ((-51.5, -48.8, 21.5), (2, -48.8, 21.5), (-59.4, -46, 22), (11.4, -46, 22), (33.8, -42, 24), (50, -48, 24.5), (-63, -30, 25), (-63, 4, 25), (-63, 40, 25), (-50, 81, 25), (-12, 81, 25), (5, 81, 25), (62, -14, 26), (62, 34, 26), (62, 52, 26)): stack(k, S, x, y, z, h=6.5)
        with k.label('around'): around(k)
        with k.label('front'):
            pavilion(k, -68.2, -58.2, 'w'); pavilion(k, 10.0, 20.2, 'e'); pavilion(k, 33.1, 42.0, 'e'); wing(k, -58.0, -46.4, flip=True, low=True); wing(k, -3.0, 9.8); recess(k); eastwing(k)
            tourelle(k, 79.2, -53.6)
            k.box(S, (73, 79.2), (-53.6, -41.2), (LOW, 21), skip='bottom')
            with k.on((79.62, -52.6), (79.62, -42)): k.plate(S, [(0, LOW), (10.6, LOW), (10.6, 21), (0, 21)], y=.3); panes(k, [(x, z, 1.1, h) for x in (2, 5.3, 8.6) for z, h in ((2.4, 2.4), (8.4, 3.2), (13.4, 2.8), (17.2, 2.4))], .3)
        with k.label('octagons'): octagon(k, -42.4, -53.2, -45); octagon(k, -7.0, -53.2, -135); stair(k, -36.6, -51.4); stair(k, -12.6, -51.4)
        with k.label('gate'): court(k)
        with k.label('fleche'): fleche(k)
        with k.label('clock'): clocktower(k)
        with k.label('screen'): screen(k); forecourt(k)
        for x, y, tx, ty, tz, lm in ((-33, -58, -34, -50, 10, 5000), (-16, -58, -15, -50, 10, 5000), (-24.5, -58, -24.5, -47, 8, 6000), (-46, -64, -42.4, -56, 12, 6000), (-3, -64, -7, -56, 12, 6000), (3.5, -56, 3.5, -54, 12, 4500), (15, -56.6, 15, -54, 13, 4500), (-52, -58.5, -52, -54, 10, 4500), (-63, -58.5, -63, -54, 12, 4500), (37.5, -56.6, 37.5, -54, 13, 4500), (48, -56.6, 48, -54, 12, 4000), (58, -56.6, 58, -54, 12, 4000)): k.flood(x, y, .6, (tx, ty, tz), 3200, lm)
        k.flood(-30, -40, 14.2, (-26, -32, 27), 3200, 7000); k.flood(-19, -40, 14.2, (-23, -32, 27), 3200, 7000); k.flood(-24.5, -28.5, 41, (-24.5, -23.5, 52), 3400, 3500); k.flood(66, -60.5, .8, (67, -56.5, 18), 3200, 7000); k.flood(76, -57.5, 21.6, (72, -54, 32), 3200, 4000)


export(site, build, 'Railings of the west court and Bell Yard gates are left to the map. [exempt laser: the lead spire is too thin for the scan and Carey Street stands 5 m above the Strand]')
