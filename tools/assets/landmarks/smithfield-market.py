"""Smithfield, the Central Meat Market, Horace Jones, 1868: two blocks with a tower at each corner and the Grand Avenue between them, OSGB
w145477213. The frame is turned with the market: x runs along it to the north-east, y across it to the north-west. Plan from the map, heights from
the laser (cornice 10, roofs 12 to 13, avenue 15, domes about 27) and photographs of 2024 to 2026. Bays: 14 along each block, 11 at each end."""
from lib import *
from gothic import *
from mass import *
from figures import person, lump, limb, sculpt
from figures import ball as lob

site = Site('smithfield-market', 'Smithfield Market', 531831.0, 181754.5, y=16.0, radius=125, replaces=['w145477213', 'w1447453048', 'w1447453049', 'w1447453050', 'w568378566', 'w568378540'])
YAW, S, B, G, I = 28.27, 'stone-portland', 'brick-red', 'glass-window', 'iron-painted'
X0, X1, H, T = -97.2, 96.0, 37.3, 8.6
LOW, Z1, Z2, ZC, ZP = -2.2, 5.2, 6.2, 10.2, 10.9
CREAM, BLUE, PURPLE, GREEN, PANE = '#d9cfb8', '#1d2b5e', '#40204a', '#176358', '#a9b8b3'      # PANE: old wired glass, which would shine like an office window as glass


def griffin():
    q = [lob((0, 0, .7), (.4, .75, .5), (-25, 0, 0)), lob((0, -.7, 1.15), (.22, .4, .3)), lob((0, -1.1, 1.1), (.13, .27, .13))] + limb([(0, .6, .5), (0, 1.1, .3), (.3, 1.5, .7)], (.28, .18, .07))
    for s in (-1, 1): q += limb([(s * .3, -.4, .6), (s * .36, -.75, .05)], (.15, .12)) + [lob((s * .5, .25, 1.35), (.1, .5, .7), (20, s * 24, 0)), lob((s * .78, .6, 1.6), (.06, .38, .6), (30, s * 32, 0))]
    return lump(q)


def bay_(k, w):
    """A bay between two pilasters: brick with a barred window below the canopy, a half-round light above it."""
    r = 1.72; far = k.lod == 2
    lower = [(-w / 2, .8), (w / 2, .8), (w / 2, Z1), (-w / 2, Z1)]; upper = [(-w / 2, Z2 - .1), (w / 2, Z2 - .1), (w / 2, 9.4), (-w / 2, 9.4)]
    o = Window(0, 1.75, 1.45, 2.5, reveal=.3, frame='paint', tint='#4f6f6a', bars=(3, 4), bar=.045); u = Window(0, 6.65, 2 * r, r, 'round', reveal=.35, frame='paint', tint='#b9b2a2', bars=(6, 2), bar=.05)
    if k.lod:
        if not far: k.plate(B, lower); k.plate(B, upper)
        panes(k, [(0, 1.75, 1.45, 2.5)]); k.plate(G, arch(2 * r, r, 'round', None, k.pick(0, 6, 3), 0, 6.65), y=-k.air, win=3)
    else: k.wall(B, lower, [o]); k.wall(B, upper, [u])
    if not far: k.box('stone-granite', (-w / 2, w / 2), (-.12, .05), (LOW, .8), skip='back left right bottom')
    if far: k.box(S, (-w / 2, -w / 2 + .9), (-.3, 0), (LOW, 9.4), skip='back left right top bottom'); return
    if k.lod: k.box(S, (-1.3, 1.3), (-.2, .02), (4.35, 4.65), skip='back left right'); k.extrude(S, [((r + .3) * cos(t), 6.65 + (r + .3) * sin(t)) for t in np.linspace(0, pi, 6)] + [(r * cos(t), 6.65 + r * sin(t)) for t in np.linspace(pi, 0, 6)], (-.12, 0), skip='back left right'); return
    for s in (-1, 1): k.box(S, (s * .95 - .2, s * .95 + .2), (-.12, .02), (1.5, 4.5), skip='back bottom')
    k.box(S, (-1.35, 1.35), (-.26, .02), (4.35, 4.65), skip='back'); k.box(S, (-1.25, 1.25), (-.2, .02), (1.45, 1.72), skip='back')
    n = k.pick(12, 6, 3); k.trim(S, [(a, 6.65 + b) for a, b in head_curve(2 * r, 'round', r, n)[0]], [(0, 0), (0, .14), (.34, .12), (.34, 0)], 0)
    if not k.lod: k.box(S, (-.2, .2), (-.24, 0), (6.6 + r, 7.1 + r), skip='back'); k.extrude(S, [(-.6, 4.65), (.6, 4.65), (0, 5.0)], (-.2, .02), skip='back')


def post(k):
    """The pilaster between two bays: banded below, plain above, an iron spike on the parapet."""
    if k.lod == 2: return
    if not k.lod: k.box(S, (-.62, .62), (-.42, 0), (LOW, 1.0), skip='back bottom')
    if k.lod: k.box(S, (-.45, .45), (-.3, 0), (LOW, 9.4), skip='back top bottom'); k.box(S, (-.5, .5), (-.45, .2), (ZC, ZP + .35), skip='bottom back'); return
    else:
        for i in range(6): k.box(S, (-.47, .47), (-.32, 0), (1.0 + .62 * i, 1.56 + .62 * i), skip='back')
        with k.shade(.6): k.box(S, (-.41, .41), (-.26, 0), (1.0, 4.7), skip='back top bottom')
        k.box(S, (-.56, .56), (-.42, 0), (4.72, Z1), skip='back top')
    k.box(S, (-.4, .4), (-.24, 0), (Z2, 9.4), skip='back top bottom'); k.box(S, (-.55, .55), (-.5, .25), (ZC, ZP + .25), skip='bottom')
    if not k.lod: k.box(S, (-.52, .52), (-.34, 0), (8.95, 9.25), skip='back')
    with k.tint('#24282a'): k.lathe(I, [(.05, ZP + .25), (.05, ZP + .6), (.16, ZP + .75), (.05, ZP + .9), (0, ZP + 1.35)], 0, -.12, n=k.pick(5, 3, 3))


def side(k, a, b, n):
    """A long front from tower to tower or to the avenue, with its glass canopy."""
    with k.on(a, b):
        L = float(np.hypot(b[0] - a[0], b[1] - a[1])); w = L / n
        if k.lod == 2: k.plate(B, [(0, LOW), (L, LOW), (L, 9.4), (0, 9.4)])
        with k.piece() as p: bay_(k, w)
        k.stamp(p, [(w * (i + .5),) for i in range(n)])
        with k.piece() as p: post(k)
        k.stamp(p, [(w * i,) for i in range(n + 1)])
        q = 'back left right'; k.box(S, (0, L), (-.34, .05), (Z1, Z2 - .3), skip=q + ' bottom' if k.lod == 2 else q); k.box(S, (0, L), (-.62, .05), (Z2 - .3, Z2), skip=q)
        k.box(S, (0, L), (-.2, .05), (9.3, 9.75), skip=q); k.box(S, (0, L), (-.62, .4), (9.75, ZC), skip=q); k.box(S, (0, L), (-.22, .3), (ZC, ZP), skip='bottom left right')
        if not k.lod:
            m = round(L / .62)
            with k.piece() as p: k.box(S, (-.14, .14), (-.5, -.2), (9.5, 9.75), skip='back top')
            k.stamp(p, [(L * (i + .5) / m,) for i in range(m)])
        canopy(k, L, n if k.lod < 2 else 1)


def canopy(k, L, n, y=5.3, x0=0.):
    """Glass on steel beams that hang from the wall."""
    w = L / n; e = k.pick(.03, .05, .12)
    with k.piece() as p:      # seen from above and from below
        with k.tint(PANE): k.poly('paint', [(0, -y, 6.35), (w, -y, 6.35), (w, -.62, 5.85), (0, -.62, 5.85)]); k.poly('paint', [(0, -.62, 5.85 - e), (w, -.62, 5.85 - e), (w, -y, 6.35 - e), (0, -y, 6.35 - e)])
        if k.lod < 2:
            with k.tint('#8b9694'):
                k.loft(I, [[(-.06, -.3, 5.55), (.06, -.3, 5.55), (.06, -.3, 5.84), (-.06, -.3, 5.84)], [(-.06, -y, 6.15), (.06, -y, 6.15), (.06, -y, 6.34), (-.06, -y, 6.34)]], caps=False) if not k.lod else None
                k.box(I, (0, w), (-y - .08, -y + .02), (6.18, 6.52), skip='left right' if not k.lod else 'left right top bottom')
                if not k.lod:
                    k.tube(I, [(0, -.25, 8.5), (0, -y * .8, 6.3)], .03, n=3)
                    for f in (.33, .66): k.box(I, (0, w), (-y * f - .04, -y * f + .04), (5.8 + .5 * f, 5.95 + .5 * f), skip='top')
                    for f in (.25, .5, .75): k.tube(I, [(w * f, -.62, 5.88), (w * f, -y, 6.37)], .025, n=3)
    k.stamp(p, [(x0 + w * i,) for i in range(n)])


def tower(k, x, y, sides):
    """A corner pavilion in stone with a gable to each street, and the eight-sided tower with its green dome."""
    h = T / 2 + .2
    with k.at(x, y):
        k.box(S, (-h, h), (-h, h), (LOW, 9.4), skip='bottom top'); k.box(S, (-h - .3, h + .3), (-h - .3, h + .3), (Z1, Z2 - .3), skip=''); k.box(S, (-h - .55, h + .55), (-h - .55, h + .55), (Z2 - .3, Z2)); k.box(S, (-h - .2, h + .2), (-h - .2, h + .2), (9.3, 9.75)); k.box(S, (-h - .65, h + .65), (-h - .65, h + .65), (9.75, ZC))
        for a in sides:
            with k.at(yaw=a), k.at(0, -h):
                panes(k, [(s * 1.15, 1.7, .95, 2.7) for s in (-1, 0, 1)]); k.plate(G, arch(3.3, 1.65, 'round', None, k.pick(12, 6, 3), 0, 6.65), y=-k.air, win=8)
                k.extrude(S, [(-h - .65, ZC), (h + .65, ZC), (0, ZC + 1.9)], (-.65, 1.0), skip='back')
                if k.lod < 2:
                    with k.shade(.62): k.plate(S, [(-h * .8, ZC + .3), (h * .8, ZC + .3), (0, ZC + 1.5)], y=-.65 - k.air)
                    for i in range(k.pick(9, 0, 0)): k.ball(S, .28 - .035 * abs(i - 4), (i - 4) * .62, -.68, ZC + .6 + .1 * (4 - abs(i - 4)), n=6)
                    for s in (-1, 1) if not k.lod else ():
                        for i in range(k.pick(6, 1, 0)):
                            z = (1.0 + .7 * i, 1.63 + .7 * i) if not k.lod else (1.0, 5.1); k.box(S, (s * (h - .65) - .65, s * (h - .65) + .65), (-.2, 0), z, skip='back')
                        k.box(S, (s * (h - .65) - .5, s * (h - .65) + .5), (-.2, 0), (Z2, 9.35), skip='back top bottom')
                    for x_ in (-1.72, -.575, .575, 1.72) if not k.lod else (): k.box(S, (x_ - .11, x_ + .11), (-.14, .02), (1.55, 4.5), skip='back')
                    k.box(S, (-2.0, 2.0), (-.3, .02), (4.4, 4.75), skip='back'); k.box(S, (-2.0, 2.0), (-.25, .02), (1.3, 1.58), skip='back'); k.box('stone-granite', (-h, h), (-.25, 0), (LOW, .8), skip='back bottom') if not k.lod else None
                    if not k.lod: k.trim(S, [(p, 6.65 + q) for p, q in head_curve(3.3, 'round', 1.65, k.pick(12, 6, 3))[0]], [(0, 0), (0, .2), (.42, .16), (.42, 0)], 0)
        c = 1 / cos(pi / 8); r = 3.5; n = 8; oct_ = lambda pts, mat=S, ang=20: k.lathe(mat, [(p * c, q) for p, q in pts], n=8, angle=ang)
        k.prism('lead', [(-h, -h), (h, -h), (h, h), (-h, h)], (ZC - .1, ZC + .12), skip='bottom'); oct_([(4.0, ZC), (4.0, 11.7), (3.75, 11.9), (r, 12.1), (r, 15.2), (r + .16, 15.3), (r + .16, 15.55), (r, 15.65), (r, 18.4), (r + .2, 18.6), (r + .2, 18.9), (r + .5, 19.1), (r + .5, 19.45), (r + .1, 19.5)] if k.lod < 2 else [(4.0, ZC), (r, 12.1), (r, 18.6), (r + .5, 19.1), (r + .5, 19.45)])
        for a in range(0, 360, k.pick(45, 45, 90)):
            with k.at(yaw=a), k.at(0, -r):
                panes(k, [(0, 12.8, 1.25, 2.0)]); k.plate(G, circle(.42, k.pick(10, 6, 4), 0, 16.9), y=-k.air, win=30) if k.lod < 2 else None
                if k.lod == 1: k.box(S, (-1.0, 1.0), (-.22, .02), (14.8, 15.05), skip='back left right')
                if k.lod == 0:
                    for s in (-1, 1): k.box(S, (s * .78 - .14, s * .78 + .14), (-.13, .02), (12.6, 14.9), skip='back')
                    k.box(S, (-1.05, 1.05), (-.26, .02), (14.8, 15.05), skip='back'); k.box(S, (-1.0, 1.0), (-.22, .02), (12.45, 12.7), skip='back')
                    k.trim(S, circle(.42, k.pick(12, 6, 4), 0, 16.9)[::-1], [(0, 0), (0, .16), (-.3, .12), (-.3, 0)][::-1] if False else [(0, 0), (-.3, 0), (-.3, .12), (0, .16)], 0, closed=True) if False else k.extrude(S, circle(.78, 14, 0, 16.9), (-.14, 0), holes=[circle(.42, k.pick(12, 6, 4), 0, 16.9)[::-1]], skip='back')
                if a % 90 == 0 and k.lod < 2: k.extrude(S, [(-1.75, 19.4), (1.75, 19.4), (0, 20.3)], (-.5, .6), skip='back')
        for a in (45, 135, 225, 315) if k.lod < 2 else ():
            with k.at(yaw=a), k.at(0, -4.7, ZC): sculpt(k, S, 'griffin', griffin, fine=.05, tris=(1100, 90, 40))
        oct_([(3.72, 19.45), (3.75, 20.0), (3.62, 20.9), (3.2, 21.9), (2.5, 22.7), (1.6, 23.3), (1.15, 23.5)] if k.lod < 2 else [(3.72, 19.45), (3.6, 20.9), (2.5, 22.7), (1.1, 23.5)], 'copper-green', 24)
        for a in range(0, 360, 90) if not k.lod else ():
            with k.at(yaw=a + 45), k.at(0, -3.55, 20.3):
                k.box('copper-green', (-.55, .55), (0, 1.6), (0, 1.1), skip='back bottom'); k.lathe('copper-green', [(0, 0), (.62, 0), (.62, .35), (0, .35)], n=8) if False else k.extrude('copper-green', arch(1.4, .55, 'round', None, 6, 0, 1.0), (-.12, 1.4), skip='back'); k.plate(G, circle(.3, 8, 0, .72), y=-k.air, win=5)
        with k.tint('#e7e4da'):
            k.lathe('paint', [(1.05, 23.4), (1.05, 23.9), (.95, 24.0)], n=8) if k.lod < 2 else None
            for a in range(0, 360, 45) if not k.lod else (): k.box('paint', (.8 * cos(radians(a + 22.5)) - .1, .8 * cos(radians(a + 22.5)) + .1), (.8 * sin(radians(a + 22.5)) - .1, .8 * sin(radians(a + 22.5)) + .1), (23.9, 25.8), skip='top bottom')
            k.lathe('paint', [(.55 if not k.lod else .85, 23.9), (.55 if not k.lod else .85, 25.7)], n=k.pick(8, 5, 4)); k.lathe('paint', [(.9, 25.7), (1.1, 25.9), (1.1, 26.05), (.9, 26.1)], n=8) if k.lod < 2 else None
        k.lathe('copper-green', [(.92, 26.05), (.85, 26.5), (.55, 26.95), (.12, 27.2), (.06, 27.4), (.15, 27.6), (.05, 27.75), (0, 28.9)] if k.lod < 2 else [(.95, 25.7), (.6, 26.9), (0, 28.9)], n=k.pick(8, 6, 4))
        if not k.lod: k.box('iron-black', (-.4, .4), (-.015, .015), (28.2, 28.4)); k.tube('iron-black', [(0, 0, 27.7), (0, 0, 29.1)], .025, n=3)
        for a in sides: k.flood((h + 1.2) * sin(radians(a)) * 1 + 0, -(h + 1.2) * cos(radians(a)), ZC + 1.2, (0, 0, 19), 2900, 2600) if False else None


def portal(k):
    """The end of the Grand Avenue: stone piers with seated cities, a wide iron arch, dragons in its corners, an iron gable."""
    W = 7.55; n = k.pick(28, 14, 6); y = -.55
    pts = [(W * cos(t), 5.2 + 5.35 * sin(t)) for t in np.linspace(0, pi, n + 1)]; out = [((W + .75) * cos(t), 5.2 + 6.05 * sin(t)) for t in np.linspace(0, pi, n + 1)]
    for s in (-1, 1):
        c = s * 9.9
        if k.lod == 2: k.box(S, (c - 1.85, c + 1.85), (-.9, 1.6), (LOW, 12.4), skip='back bottom'); k.box(S, (c - .7, c + .7), (-.5, .8), (12.4, 15.4), skip='bottom'); continue
        k.box(S, (c - 1.85, c + 1.85), (-.9, 1.6), (LOW, Z1), skip='bottom'); k.box(S, (c - 2.1, c + 2.1), (-1.25, 1.6), (Z1, Z2)); k.box(S, (c - 1.7, c + 1.7), (-.75, 1.6), (Z2, 8.2), skip='bottom'); k.box(S, (c - 1.95, c + 1.95), (-1.05, 1.6), (8.2, 8.6)); k.box(S, (c - 1.55, c + 1.55), (-.8, 1.6), (8.6, 11.4), skip='bottom'); k.box(S, (c - 1.9, c + 1.9), (-1.15, 1.8), (11.4, 11.95)); k.box(S, (c - 1.3, c + 1.3), (-.7, 1.3), (11.95, 12.6), skip='bottom')
        if k.lod < 2:
            for z in (np.arange(.9, 5, .68) if not k.lod else ()): k.box(S, (c - 1.95, c + 1.95), (-1.0, 0), (z, z + .6), skip='back')
            k.box('stone-granite', (c - 2.1, c + 2.1), (-1.15, 1.6), (LOW, .85), skip='bottom')
            with k.at(c, -.8, 10.0): k.lathe(S, [(.9, 0), (1.0, .1), (.75, .16), (.7, 0)], n=6) if False else k.extrude(S, circle(1.02, k.pick(16, 8, 4)), (-.16, 0), holes=[circle(.68, k.pick(14, 7, 4))[::-1]], skip='back'); k.extrude(S, [(-.35, -.4), (.35, -.4), (.35, .4), (-.35, .4)], (-.1, 0), skip='back')
            with k.at(c, .25, 12.6): k.box(S, (-.8, .8), (-.3, .8), (0, 1.0), skip='bottom'); sculpt(k, S, f'city{s}', lambda: lump(person(3.0, sit=.72, arms=((-.3, -.4, .95), (.34, -.3, 1.25))), lob((0, .02, 2.95), (.17, .19, .16))) + limb([(.6 * -s, -.35, .1), (.6 * -s, -.3, 2.9)], .05, n=6), fine=.05, tris=(2600, 300, 60))
        else: k.box(S, (c - .7, c + .7), (-.5, .8), (12.6, 15.4), skip='bottom')
    with k.tint(CREAM):
        face = [(W + .05, 5.2)] + pts[1:-1] + [(-W - .05, 5.2), (-W - .9, 5.2), (-W - .9, 11.3), (W + .9, 11.3), (W + .9, 5.2)]
        k.extrude('paint', face[::-1] if area(np.array(face)) < 0 else face, (y + .25, y + .6), skip='')
        ring = out + pts[::-1]; k.extrude('paint', ring, (y, y + .3), skip='back'); k.box('paint', (-8.4, 8.4), (y - .15, y + .7), (11.2, 11.55)); k.box('paint', (-8.4, 8.4), (y - .45, y + .8), (11.75, 12.1)); k.box('paint', (-8.4, 8.4), (y, y + .6), (11.5, 11.8), skip='top bottom')
        k.extrude('paint', [(-8.4, 12.1), (8.4, 12.1), (0, 14.75)], (y + .1, y + .7), skip=''); k.trim('paint', [(8.7, 12.05), (0, 14.85), (-8.7, 12.05)], [(0, 0), (0, .5), (.42, .55), (.42, 0)], y + .1)
        if not k.lod:
            with k.piece() as p: k.box('paint', (-.12, .12), (y - .4, y), (11.56, 11.75), skip='back top')
            k.stamp(p, [(-8.2 + .5 * i,) for i in range(34)])
            k.extrude('paint', circle(1.05, 24, 0, 13.25), (y - .12, y + .1), skip='back')
    with k.tint(BLUE):
        for s in (-1, 1):
            q = [(s * 1.3, 12.35), (s * 5.6, 12.35), (s * 1.3, 13.95)]; k.plate('paint', q if s > 0 else q[::-1], y=y + .1 - k.air)
    if k.lod < 2:
        with k.tint('#e9e6dc'): k.plate('paint', circle(.78, k.pick(20, 10, 4), 0, 13.25), y=y - .12 - k.air)
        if not k.lod:
            with k.tint('#5f6fc0'):
                for s in (-1, 1):
                    for x, r in ((1.75, .5), (2.65, .42), (3.45, .33), (4.15, .25)): k.trim('paint', circle(r, 10, s * x, 12.45 + r), [(0, 0), (0, .06), (.1, .06), (.1, 0)], y + .08, closed=True)
        for s in (-1, 1):      # the City's dragons
            with k.tint('#c3c8ca'):
                q = [(s * 7.9, 7.2), (s * 8.1, 10.6), (s * 5.2, 11.0), (s * 6.0, 10.3), (s * 5.6, 10.0), (s * 6.6, 9.7), (s * 6.3, 9.35), (s * 7.2, 9.0), (s * 7.0, 8.5)]; k.extrude(I, q if s < 0 else q[::-1], (y - .1, y + .3), skip='back') if area(np.array(q if s < 0 else q[::-1])) > 0 else k.extrude(I, q[::-1] if s < 0 else q, (y - .1, y + .3), skip='back')
                k.tube(I, [(s * 7.6, y - .15, 7.4), (s * 7.5, y - .3, 8.6), (s * 6.9, y - .35, 9.7), (s * 6.2, y - .3, 10.5)], [.12, .3, .26, .1], n=6)
            with k.tint('#b01e24'): k.box('paint', (s * 7.2 - .1, s * 7.2 + .1), (y - .68, y - .6), (8.6, 9.5), skip='back'); k.box('paint', (s * 7.2 - .32, s * 7.2 + .32), (y - .69, y - .61), (8.95, 9.15), skip='back')
    for s in (-1, 1): k.flood(s * 7.8, -3.0, .4, (s * 5.5, 0, 10.5), 3000, 4200)


def avenue(k):
    """Inside: cast-iron screens in blue, purple and green, arched ribs, a roof of boards with a glazed strip each side. Its floor is the road."""
    n = 14; g = (2 * H - 3.2) / n; ys = [-H + 1.6 + g * i for i in range(n + 1)]; m = k.pick(16, 6, 4)
    for s in (-1, 1):
        k.box(B, (s * 9.3 - .25, s * 9.3 + .25), (-H + 1.6, H - 1.6), (LOW, 10.2), skip='bottom')      # the market wall behind the screens
        for z, h_, t in ((LOW, 1.0 - LOW, BLUE), (4.25, .35, BLUE), (5.0, .5, PURPLE)):
            with k.tint(t): k.box(I, (s * 8.3 - .12, s * 8.3 + .12), (-H + 1.6, H - 1.6), (z, z + h_), skip='bottom' if z < 0 else '')
        if k.lod < 2:
            with k.tint(GREEN):
                with k.piece() as p:
                    for j in range(k.pick(9, 0, 0)): k.box(I, (-.03, .03), (g * (j + 1) / k.pick(10, 4, 1) - .03, g * (j + 1) / k.pick(10, 4, 1) + .03), (1.0, 4.25), skip='top bottom')
                    if not k.lod: k.box(I, (-.03, .03), (.2, g - .2), (2.55, 2.68)); k.box(I, (-.03, .03), (.2, g - .2), (4.6, 5.0), skip='')
                k.stamp(p, [(s * 8.3, y) for y in ys[:-1]])
            with k.shade(.3): k.quad('stone-dark', (s * 8.75, s * (H - 1.6), 1.0), (s * 8.75, -s * (H - 1.6), 1.0), (s * 8.75, -s * (H - 1.6), 5.0), (s * 8.75, s * (H - 1.6), 5.0))
            with k.tint(PURPLE), k.piece() as p: k.lathe(I, [(.3, LOW), (.3, 1.15), (.17, 1.3), (.14, 4.9), (.3, 5.2), (.3, 5.5)] if k.lod < 2 else [(.2, LOW), (.2, 5.5)], n=k.pick(8, 4, 3))
            k.stamp(p, [(s * 8.2, y) for y in ys])
    with k.tint('#1b2947'), k.piece() as p:
        a = [(7.9 * cos(t), 5.4 + 5.6 * sin(t)) for t in np.linspace(0, pi, m + 1)]; b = [(8.3 * cos(t), 5.4 + 6.15 * sin(t)) for t in np.linspace(0, pi, m + 1)]
        ring = b + a[::-1]; k.extrude(I, ring, (-.11, .11), skip='') if k.lod < 2 else k.extrude(I, ring, (-.11, .11), skip='')
        if not k.lod:
            for s in (-1, 1): k.box(I, (s * 8.25 - .07, s * 8.25 + .07), (-.07, .07), (5.4, 11.3), skip='top bottom'); k.tube(I, [(s * 8.2, 0, 8.4), (s * 6.6, 0, 9.2), (s * 5.4, 0, 12.2)], .07, n=4)
    k.stamp(p, [(0, y) for y in ys[::k.pick(1, 1, 3)]])
    y0, y1 = -H + .2, H - .2
    for s in (-1, 1):      # eaves at 10.2, glass, then slates outside and boards inside
        f = lambda x, z, d=0.: [(s * x, y, z + d) for y in (y0, y1)]
        def strip(mat, p, q, d=0., up=True):
            (a0, a1), (b0, b1) = f(*p, d), f(*q, d); r = [a0, a1, b1, b0]; w = (s > 0) == up; k.poly(mat, r if w else r[::-1])
        with k.tint(PANE): strip('paint', (9.3, 10.2), (8.4, 11.6)); strip('paint', (9.3, 10.2), (8.4, 11.6), -.05, False)
        strip('slate', (8.8, 11.5), (0, 15.0)); 
        with k.stain('#c8b9a4'): strip('timber', (8.6, 11.3), (0, 14.8), 0., False)
        with k.tint('#d8d4c8'): k.box('paint', (s * 5.2 - .12, s * 5.2 + .12), (y0, y1), (12.3, 12.6), skip='')
    if k.lod < 2: k.box('lead', (-.4, .4), (y0, y1), (14.9, 15.15), skip='bottom')
    if k.lod < 2:
        with k.shade(1):
            for y in ys[1:-1:2]: k.box('screen', (-.45, .45), (y + g / 2 - .1, y + g / 2 + .1), (11.6, 11.72)); k.box('steel', (-.02, .02), (y + g / 2 - .02, y + g / 2 + .02), (11.7, 14.9), skip='top bottom')
    for y in ys[1:-1:3]: k.flood(0, y, 11.3, (0, y, 0), 3200, 3000); k.flood(0, y + 1, 7.5, (0, y + 1, 14), 3200, 1800)


def roofs(k, x0, x1):
    """Two long slated roofs over each block with louvres along the ridge."""
    k.box('lead', (x0 + .5, x1 - .5), (-H + .5, H - .5), (LOW, 10.0), skip='bottom')
    for s in (-1, 1):
        a, b = (1.2, H - 1.4) if s > 0 else (-H + 1.4, -1.2); house(k, S, 'slate', (x0 + 1.2, x1 - 1.2), (a, b), 9.9, 10.4, 12.7, hip=(4, 4)); c = (a + b) / 2
        if k.lod < 2:
          with k.tint('#6d736f'): k.box(I, (x0 + 7, x1 - 7), (c - 1.6, c + 1.6), (12.0, 13.1), skip='bottom')
        if k.lod < 2: house(k, S, 'glass-curtain', (x0 + 6.8, x1 - 6.8), (c - 1.9, c + 1.9), 13.0, 13.1, 13.6, over=.1)


def build(k):
    level(k)
    with k.at(yaw=YAW), k.stain('#efe4d8'):
        A = 12.0
        for a, b, n in (((X0 + T, -H), (-A, -H), 14), ((A, -H), (X1 - T, -H), 14), ((X1 - T, H), (A, H), 14), ((-A, H), (X0 + T, H), 14), ((X1, -H + T), (X1, H - T), 10), ((X0, H - T), (X0, -H + T), 10)):
            with k.label('sides'): side(k, a, b, n)
        t = T / 2
        with k.label('towers'):
            for x, y, sides in ((X0 + t, -H + t, (0, 270)), (X1 - t, -H + t, (0, 90)), (X1 - t, H - t, (90, 180)), (X0 + t, H - t, (180, 270))): tower(k, x, y, sides)
            for x, y, u, v in ((X0, -H, 0, 270), (X1, -H, 90, 0), (X1, H, 180, 90), (X0, H, 270, 180)):      # the canopy round the corner
                with k.at(x, y, yaw=u):
                    q = [(-5.3, -5.3), (T, -5.3), (T, -.62), (-.62, -.62), (-.62, T), (-5.3, T)] if u in (0,) else [(-5.3, -5.3), (T, -5.3), (T, -.62), (-.62, -.62), (-.62, T), (-5.3, T)]
                    with k.tint(PANE): k.prism('paint', q, (6.1, 6.1 + k.pick(.04, .06, .12)), skip='')
                    with k.tint('#8b9694'): k.box(I, (-5.38, T), (-5.38, -5.28), (6.0, 6.45)); k.box(I, (-5.38, -5.28), (-5.3, T), (6.0, 6.45))
        with k.label('portals'):
            with k.at(0, -H): portal(k)
            with k.at(0, H, yaw=180): portal(k)
        with k.label('avenue'): avenue(k)
        with k.label('roofs'): roofs(k, X0, -9.5); roofs(k, 9.5, X1)
        for x in np.concatenate([np.linspace(X0 + 12, -16, 4), np.linspace(16, X1 - 12, 4)]):
            for s in (-1, 1): k.flood(x, s * (H + 2.6), 5.4, (x, s * H, 2.0), 3100, 1500)
        for x, y in ((X0 + t, -H + t), (X1 - t, -H + t), (X1 - t, H - t), (X0 + t, H - t)):
            sx, sy = (1 if x > 0 else -1), (1 if y > 0 else -1); k.flood(x + sx * 6.5, y + sy * 6.5, 7.0, (x, y, 18), 2900, 5200)


export(site, build, 'Both blocks and the Grand Avenue, 2026. The Poultry Market and the London Museum next door are not part of it.')
