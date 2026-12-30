"""Wellington Arch, Hyde Park Corner (Decimus Burton 1828, moved 1883), with Adrian Jones's Quadriga of 1912. 2026.
OSGB origin 528445, 179799, 14.27 m OD. The carriageway runs east and west through it. Plan from OSM: body 12.6 by 22.1 m, the middle 15.7 m
of each front carried 2.3 m forward on four Corinthian columns. Heights from the laser and from square street photographs of 2024:
pedestal 2.4, columns to 12.3, cornice 15.4, attic 20.0, plinth 21.2, wings about 29.5. Opening 5.2 m wide, crown at 10.
"""
from lib import *
from figures import *

site = Site('wellington-arch', 'Wellington Arch', 528445, 179799, replaces=['w24923117'], radius=40)
P, B = 'stone-portland', 'iron-painted'
BRONZE, GREEN = '#39403b', '#3f6156'
X, XF, Y0, Y1, F0, F1 = 6.3, 8.6, -11.5, 10.6, -8.3, 7.4
C = (Y0 + Y1) / 2
LOW = -2.2


def rosette(k, x, z, r=.42):
    with k.at(x, 0, z, tilt=90), k.soot(.62): k.lathe(P, [(r, 0), (r, .06), (r * .8, .13), (r * .62, .05), (r * .3, .05), (r * .25, .12), (0, .14)], n=k.pick(16, 8, 5))


def front(k, gates):
    """One of the two fronts, in its own frame: x along it from 0 to 22.1, y into the wall."""
    w = Y1 - Y0; c = w / 2; hole = Window(c, LOW, 5.2, 10 - LOW, 'round', 2.6, reveal=X, fill=None, surround=.62, proud=.12, frame=None)
    with k.soot(.52): k.wall(P, [(0, LOW), (w, LOW), (w, 12.4), (0, 12.4)], [hole])
    f0, f1 = c - 7.85, c + 7.85
    for a, b in ((-.12, c - 2.6), (c + 2.6, w + .12)):                      # pedestal of the wall, and the two that carry columns
        k.box(P, (a, b), (-.22, .1), (LOW, 2.2), skip='back bottom'); k.box(P, (a, b), (-.34, .1), (2.2, 2.42), skip='back', bevel=.03)
    for a, b in ((f0, c - 2.75), (c + 2.75, f1)):
        k.box(P, (a, b), (-2.4, 0), (LOW, 2.18), skip='back bottom', bevel=.03); k.box(P, (a - .1, b + .1), (-2.5, 0), (2.18, 2.42), skip='back', bevel=.04); k.box(P, (a - .12, b + .12), (-2.52, 0), (LOW, .5), skip='back bottom', bevel=.04)
    for d in (-6.75, -3.85, 3.85, 6.75):
        k.column(P, 9.9, .56, c + d, -1.55, 2.4, 'corinthian', flutes=24 if k.lod == 0 else 0)
        if k.lod == 1:
            with k.shade(.38): k.lathe(P, [(.5, 0), (.56, .5), (.8, .95), (.8, 1.02)], x=c + d, y=-1.55, z=11.13, n=8, turn=22.5)
        if k.lod < 2: k.column(P, 9.9, .5, c + d, .28, 2.4, 'corinthian', square=True)
    for d in (.62, w - .62): k.column(P, 9.9, .52, d, .28, 2.4, 'corinthian', square=True)
    if k.lod < 2:
        for d in (-1.75, 0, 1.75, -5.3, 5.3): rosette(k, c + d, 11.55)
        k.box(P, (c - .34, c + .34), (-.3, .1), (9.75, 10.75), skip='back', bevel=.03)
        k.box(P, (c - 7, c + 7), (-.1, .05), (10.98, 11.08), skip='back')
        for d in (-5.3, 5.3): k.trim(P, rect(1.55, 5.6, c + d, 3.6), [(-.08, 0), (-.03, .05), (.03, .05), (.08, 0)], closed=True); k.box(P, (c + d - .9, c + d + .9), (-.12, 0), (9.6, 9.8), skip='back')
        with k.shade(.55): k.box(P, (c - 6.1, c - 4.4), (-.03, 0), (2.9, 3.35), skip='back') if gates else None
    if gates and k.lod < 2:                                                 # the iron gates stand open inside
        for s in (-1, 1):
            with k.at(c + s * 2.52, .5, yaw=90 if s < 0 else -90, mirror=s > 0), k.tint(GREEN):
                gate(k)


def gate(k):
    """One leaf laid along the passage wall, 2.5 m wide: a great wheel of leaves round a coat of arms, scrolls above and below."""
    w, h = 2.5, 6.4
    for x in (0, w - .12): k.box(B, (x, x + .12), (-.16, -.04), (.1, h))
    for z in (.1, .95, 5.15, h - .14): k.box(B, (0, w), (-.15, -.05), (z, z + .14))
    with k.shade(.35): k.plate(B, rect(w, h, w / 2, .1), y=-.03)
    if k.lod: return
    with k.at(w / 2, -.08, 3.1, tilt=90):
        k.lathe(B, [(1.1, 0), (1.1, .06), (1.0, .06), (1.0, 0)], n=36); k.lathe(B, [(.46, 0), (.46, .08), (.38, .08), (.3, .04), (0, .1)], n=20)
        for i in range(20): a = 2 * pi * i / 20; k.tube(B, [(.45 * cos(a), .45 * sin(a), .03), (1.02 * cos(a), 1.02 * sin(a), .03)], .035, n=4); k.ball(B, .07, .75 * cos(a + .157), .75 * sin(a + .157), .03, n=6)
    dice = random.Random(5)
    for z0, z1 in ((.3, .9), (1.15, 2.1), (4.1, 5.1), (5.35, 6.2)):
        for i in range(9):
            x, z, r = .25 + dice.random() * 2, z0 + dice.random() * (z1 - z0), .13 + dice.random() * .1
            if hypot(x - w / 2, z - 3.1) < 1.15: continue
            with k.at(x, -.09, z, tilt=90): k.lathe(B, [(r, 0), (r, .04), (r * .7, .04), (r * .7, 0)], n=10); k.ball(B, r * .35, 0, 0, .02, n=5)


def side(k, w):
    """North and south: plain ashlar with a pilaster at each corner and three small windows for the police station that was."""
    k.wall(P, [(0, LOW), (w, LOW), (w, 12.4), (0, 12.4)], [Window(w / 2, z, 1.25, h, reveal=.3, bars=(3, 4), surround=.2, trim=P, fill='iron-black') for z, h in ((3.4, 2.4), (7.6, 1.9))])
    k.box(P, (-.12, w + .12), (-.22, .1), (LOW, 2.2), skip='back bottom'); k.box(P, (-.2, w + .2), (-.34, .1), (2.2, 2.42), skip='back', bevel=.03)
    for d in (.62, w - .62): k.column(P, 9.9, .52, d, .28, 2.4, 'corinthian', square=True)


def quadriga(k):
    """Four horses abreast coming to a halt, a boy at the reins, Peace alighting behind them with a wreath. They look west."""
    def group():
        q = []
        for i, (x, yaw, rear, neck, y) in enumerate(((-2.35, -20, 20, .1, .1), (-.82, -5, 14, .75, -.25), (.82, 5, 16, .5, -.2), (2.35, 22, 23, 0., .15))):
            q += turned(horse(rear=rear, lead=1 if i % 2 else -1, neck=neck, bend=(-.14, .05, .06, .16)[i]), at=(x, y - 2.1, 0), yaw=yaw, scale=1.32)
        q += [ball((0, 1.5, 1.35), (.95, .95, .62)), ball((0, .9, 1.8), (.9, .25, .55)), ball((0, 1.5, .85), (.75, 1.3, .3))]
        q += limb([(0, 2.2, 1.2), (.1, 3.0, 1.5), (.15, 3.7, 2.1)], (.4, .3, .12)) + limb([(0, 2.3, .8), (0, 3.2, .5), (0, 4.0, .15)], (.5, .35, .15)) + limb([(0, .5, 1.0), (0, -2.6, 1.7)], .09)
        for s in (-1, 1):
            q += limb([(s * 1.15, 1.6 + .78 * cos(a), .82 + .78 * sin(a)) for a in np.linspace(0, 2 * pi, 15)], .09, n=6)
            for a in np.arange(6) * pi / 3: q += limb([(s * 1.15, 1.6, .82), (s * 1.15, 1.6 + .75 * cos(a), .82 + .75 * sin(a))], .05, n=5)
        q += turned(person(1.5, robe=False, arms=((-.3, -.5, 1.15), (.3, -.5, 1.15))), at=(0, .55, 1.5), scale=1.2)
        lean = lambda v: np.column_stack([v[:, 0], v[:, 1] + .36 * np.maximum(0, v[:, 2] - 1.35), v[:, 2]])
        peace = person(1.8, robe=True, arms=((-.38, -.3, 2.25), (.6, -.45, 1.5))) + limb([(0, .1, .9), (0, .3, .45), (.05, .5, .05)], (.24, .2, .14)) + [ball((0, 0, .55), (.3, .26, .6))]
        peace += [(lean(v), f) for v, f in lump(wing(-1, 1.12, 1.62), wing(1, 1.12, 1.62))]
        peace += limb([(-.38 + .17 * cos(a), -.32, 2.42 + .17 * sin(a)) for a in np.linspace(0, 2 * pi, 11)], .04, n=5)
        q += turned(peace, at=(0, 1.0, 2.3), scale=1.72)
        return turned(q, scale=1.08)
    with k.at(-.35, C, 21.2, yaw=-90), k.tint(BRONZE), k.shade(.9): sculpt(k, B, 'quadriga', group, fine=.05, tris=(36000, 7000, 1400), smooth=1)


def build(k):
    k.box(P, (-X + .05, X - .05), (Y0 + .05, C - 2.62), (11, 12.3), skip='back front left right bottom')
    for a, b, g in (((-X, Y1), (-X, Y0), True), ((X, Y0), (X, Y1), False)):
        with k.on(a, b), k.label('fronts'): front(k, g)
    for a, b in (((-X, Y0), (X, Y0)), ((X, Y1), (-X, Y1))):
        with k.on(a, b), k.label('sides'): side(k, 2 * X)
    if k.lod == 0:                                                          # coffers in the vault
        with k.label('vault'), k.soot(.6):
            for x in np.arange(-X + .4, X, 1.15): k.skin(P, lambda u, v, x=x: (x + (.17 if v > .5 else -.17), C - 2.52 * cos(pi * u), 7.4 + 2.52 * sin(pi * u)), 20, 1)
            with k.shade(.34): k.skin(P, lambda u, v: (-X + .1 + 2 * (X - .1) * v, C - 2.585 * cos(pi * u), 7.4 + 2.585 * sin(pi * u)), 24, 1)
            for t in np.radians(np.arange(15, 180, 21.4)):
                r = 2.5; a, b = (C - r * cos(t - .035), 7.4 + r * sin(t - .035)), (C - r * cos(t + .035), 7.4 + r * sin(t + .035)); k.quad(P, (-X, *b), (X, *b), (X, *a), (-X, *a))
    ring = [(-XF, F1), (-X, F1), (-X, Y1), (X, Y1), (X, F1), (XF, F1), (XF, F0), (X, F0), (X, Y0), (-X, Y0), (-X, F0), (-XF, F0)][::-1]
    with k.label('entablature'):
        k.floor(P, offset(ring, .1), z=12.31, down=True); k.entablature(P, ring, 12.3, 3.1, 1.25); k.prism(P, offset(ring, -.12), (12.4, 15.36), skip='bottom')
        k.prism(P, offset(ring, -.7), (15.3, 15.95), skip='bottom')
        a = [(-4.7, C - 7.5), (4.7, C - 7.5), (4.7, C + 7.5), (-4.7, C + 7.5)]
        k.prism(P, offset(a, .35), (15.9, 16.6), skip='bottom'); k.prism(P, a, (16.5, 19.95), skip='bottom')
        k.moulding(P, offset(a, 0), 16.6, .3, .25, 'architrave'); k.moulding(P, a, 19.35, .62, .42, 'cornice')
        b = [(-4.15, C - 3.6), (3.5, C - 3.6), (3.5, C + 3.6), (-4.15, C + 3.6)]; k.prism(P, offset(b, .3), (19.9, 20.4), skip='bottom'); k.prism(P, b, (20.4, 21.22), skip='bottom', bevel=.05)
    with k.label('quadriga'): quadriga(k)
    k.box('asphalt', (-XF, XF), (C - 2.7, C + 2.7), (-.5, .03), skip='bottom front back')
    weather(k, stone_portland=.58)
    if k.lod: return
    for s in (-1, 1):
        for y in (C - 7, C + 7): k.flood(s * 14.5, y, .3, (s * 6.3, y * .8, 8), 3000, 9000); k.flood(s * 9.6, y * .72, 0.5, (s * 7, y * .7, 9), 3000, 3500)
        k.flood(s * 9.5, C, 16.2, (s * .5, C, 24), 3300, 5200)
        k.flood(s * 3.5, C, .3, (s * 1.5, C, 9), 2800, 1800)


export(site, build, 'With the Quadriga and the iron gates. 2026. [exempt laser: the survey has no return from most of the bronze] [exempt normals: the bronzes are one melted skin]')
