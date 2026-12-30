"""Royal Albert Hall (Fowke and Scott, 1871). An ellipse of red brick and buff terracotta with four porches, the mosaic frieze and the glass dome.
Plan fitted to the map: 36.8 by 42.1 m half axes, turned 8.4 degrees; porches 16.4 m wide, 8.5 m out. Heights from the laser: porch 19.3, great cornice 24.4,
upper drum 30.2 (29.4 by 34.8), foot of the gables 38.5, lantern 46.5. Storeys from a photograph square to the north porch and three street spheres of June 2025:
canopy 4.3, windows 5.3 to 8.8, string 9.7, arched windows 11.2 to 14.9, balcony 16.6 to 17.8, frieze 20.6 to 22.6 (244 m round, 1.98 high).
"""
from lib import *

site = Site('royal-albert-hall', 'Royal Albert Hall', 526604, 179583, 18.2, replaces=['w372860405', 'w952279000', 'w952279001', 'w952279002', 'w952279003', 'w372860406', 'w372860407', 'w372860408', 'w372860409'], radius=75)
T, R, L, I = 'stone-portland', 'brick-red', 'lead', 'iron-black'
A, B, YAW, LOW = 36.8, 42.1, 8.4, -1.6
BUFF = '#ffdfae'
BRICK = '#ccbc98'
GOLD = '#ffae45'


def brickwall(k, m, ring, holes=()):
    """Brick has its own stain, the terracotta round its openings has not."""
    cut = [o for o in holes if k.shows(min(o.w, o.h) * 1.4)]
    with k.stain(BRICK if m == R else BUFF): k.plate(m, ring, [k._ring(o) for o in cut])
    for o in cut: k.window(m, o)


def ell(n, out=0., a=A, b=B):
    """Points of the ellipse moved out by `out`, n steps of equal angle."""
    p = []
    for i in range(n):
        t = 2 * pi * i / n; m = unit((cos(t) / a, sin(t) / b)); p.append((a * cos(t) + m[0] * out, b * sin(t) + m[1] * out))
    return p


def quarters(n):
    """The four stretches of wall between the porches, each cut into n equal lengths: lists of n + 1 plan points."""
    e, h = asin(8.0 / B), asin(8.0 / A); q = []
    for a, b in ((e, pi / 2 - h), (pi / 2 + h, pi - e), (pi + e, 1.5 * pi - h), (1.5 * pi + h, 2 * pi - e)):
        t = np.linspace(a, b, 400); x, y = A * np.cos(t), B * np.sin(t); s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
        u = np.interp(np.linspace(0, s[-1], n + 1), s, t); q.append([(A * cos(v), B * sin(v)) for v in u])
    return q


def out_(path, d):
    """An open run of the ellipse moved out."""
    return [(x + m[0] * d, y + m[1] * d) for x, y in path for m in [unit((x / A ** 2, y / B ** 2))]]


def person_ring(rng, h=1.55):
    """The outline of a standing figure in the mosaic, one arm out."""
    s = h / 1.7; arm = rng.uniform(.25, .5); up = rng.uniform(.8, 1.5); w = rng.uniform(.17, .27)
    r = [(-w, 0), (w, 0), (w * .8, .8), (.2, 1.0), (arm, up), (arm + .02, up + .1), (.2, 1.35), (.07, 1.42), (.11, 1.55), (.06, 1.7), (-.06, 1.7), (-.11, 1.55), (-.07, 1.42), (-.22, 1.36), (-.26, .9), (-w * .8, .8)]
    f = rng.choice((-1, 1)); return [(x * f * s, z * s) for x, z in r][::f]


HORSE = [(-.95, 0), (-.83, 0), (-.78, .55), (-.5, .7), (.35, .68), (.45, .1), (.42, 0), (.55, 0), (.6, .62), (.72, .9), (.95, 1.3), (1.2, 1.2), (1.26, 1.32), (1.0, 1.58), (.85, 1.6), (.55, 1.2), (-.6, 1.15), (-.85, 1.1), (-1.0, .6), (-.98, 1.0), (-.92, .6)]


def mosaic(k, w, seed):
    """One bay of the frieze: buff figures on chocolate."""
    rng = random.Random(seed)
    with k.stain('#75544f'): k.plate(T, rect(w, 2.0, 0, 20.6), y=-k.pick(.02, .05, .13))
    if k.lod == 2:
        with k.stain('#e8d2a4'): k.plate(T, rect(w * .8, .75, 0, 20.95), y=-.26)
        return
    with k.stain('#f4dcb0'):
        x = -w / 2 + .3
        while x < w / 2 - .25:
            if k.lod == 0 and rng.random() < .1 and x < w / 2 - 1.6: k.plate(T, [(x + 1.0 + p, 20.72 + z) for p, z in HORSE], y=-k.air - k.pick(.02, .05, .02)); x += 2.4; continue
            r = person_ring(rng, rng.uniform(1.4, 1.62)) if k.lod == 0 else [(-.17, 0), (.17, 0), (.2, 1.1), (0, 1.5), (-.2, 1.1)]
            k.plate(T, [(x + p, 20.72 + z) for p, z in r], y=-k.air - k.pick(.02, .05, .02)); x += rng.uniform(.5, .78) * k.pick(1, 1.7, 1)
        for z in (20.62, 22.5): k.box(T, (-w / 2, w / 2), (-.06, 0), (z, z + .08), skip='back left right')


def rail(k, path, z, h, spacing, w=.32, pier=4.9):
    """A balustrade for the high places: five-sided balusters, half the price of the kit's."""
    slab = lambda a, b, t: [(-t / 2, a), (t / 2, a), (t / 2, b), (-t / 2, b), (-t / 2, a)]
    if k.lod == 2: k.sweep(T, path, slab(0, h, w * .7), z, closed=False, caps=False); return
    k.sweep(T, path, slab(0, h * .16, w), z, closed=False); k.sweep(T, path, slab(h * .84, h, w), z, closed=False)
    with k.piece() as p: k.box(T, (-w * .56, w * .56), (-w * .56, w * .56), (0, h * 1.02), skip='bottom')
    k.stamp(p, k.along(path, pier, False, z, ends=True))
    if k.lod: 
        with k.soot(.62): k.sweep(T, path, [(0, h * .16), (0, h * .84)], z, closed=False, caps=False)
        return
    with k.piece() as p: k.lathe(T, [(w * a, h * (.16 + .68 * b)) for a, b in ((.2, 0), (.12, .16), (.26, .4), (.11, .82), (.2, 1))], n=5, angle=60)
    k.stamp(p, k.along(path, spacing, False, z))


def order(k, x, w=.62, z=(10.5, 15.4), proud=.22):
    """A pilaster of the great order: a panelled shaft with candelabra ornament, base and capital."""
    a, b = z
    if k.lod: k.box(T, (x - w / 2 - .04, x + w / 2 + .04), (-proud, 0), (a, b), skip='back top bottom left' if x > 0 else 'back top bottom right'); return
    k.box(T, (x - w / 2, x + w / 2), (-proud, .02), (a + .3, b - .45), skip='back top bottom')
    if k.lod: return
    k.box(T, (x - w / 2 - .07, x + w / 2 + .07), (-proud - .07, .02), (a, a + .3), skip='back bottom', bevel=.03)
    k.box(T, (x - w / 2 - .05, x + w / 2 + .05), (-proud - .05, .02), (b - .45, b - .32), skip='back')
    k.lathe(T, [(w * .72, 0), (w * .8, .1), (w * 1.0, .3)], x=x, y=-proud * .45, z=b - .32, n=4)
    if k.lod: return
    with k.shade(.55): k.plate(T, rect(w * .62, b - a - 1.1, x, a + .45), y=-proud - .012)
    with k.shade(.95):
        for i in range(6): q = a + .5 + i * .6; k.plate(T, [(x, q), (x + .15, q + .25), (x + .05, q + .33), (x + .11, q + .47), (x, q + .58), (x - .11, q + .47), (x - .05, q + .33), (x - .15, q + .25)], y=-proud - .03)


def far_bay(k, w, i):
    h = w / 2; band = lambda a, b, y, m=T: k.plate(m, rect(w, b - a, 0, a), y=-y)
    k.plate(T, rect(w, 4.7 - LOW, 0, LOW)); 
    with k.stain(BRICK): k.plate(R, rect(w, 11.8, 0, 4.7)); k.plate(R, rect(w, 4.15, 0, 16.4))
    band(9.7, 10.55, .12)
    for x, z, a, b, g in ((0, 5.0, 2.2, 4.1, .4), (0, 10.55, 2.4, 4.75, .5)): k.plate(T, rect(a, b, x, z), y=-.12); k.plate('glass-window', rect(a - 2 * g, b - 2 * g + .1, x, z + g), y=-.24, win=1)
    for s in (-1, 1): k.plate(T, rect(.7, 4.9, s * (h - .36), 10.5), y=-.14)


def bay(k, w, i):
    if k.lod == 2: return far_bay(k, w, i)
    h = w / 2; brick = lambda z0, z1, holes=(): brickwall(k, R, [(-h, z0), (h, z0), (h, z1), (-h, z1)], holes)
    # ground floor in terracotta, behind the canopy
    door = i % 3 == 1; low = None
    low = Window(0, .25, 1.5, 2.95, reveal=.3, bars=(2, 2), surround=.2, tint='#2a1512') if door else Window(0, 1.75, 1.0, 1.15, reveal=.3, bars=(1, 1), surround=.16, tint='#1c1c1e')
    k.wall(T, [(-h, LOW), (h, LOW), (h, 4.4), (-h, 4.4)], [low] if k.lod == 0 else ())
    if k.lod: k.plate('glass-window', rect(low.w, low.h, 0, low.z), y=-k.air, win=1)
    if k.lod: pass
    else: k.box(T, (-h, h), (-.16, 0), (LOW, .85), skip='back left right bottom') if not door else [k.box(T, (a, b), (-.16, 0), (LOW, .85), skip='back bottom') for a, b in ((-h, -1.0), (1.0, h))]
    if k.lod == 0:
        for s in (-1, 1): k.trim(T, rect(.7, 1.7, s * (h - .75), 1.4), [(-.08, 0), (-.05, .05), (0, .05), (.02, 0)], closed=True)
        for s in (-1, 1): k.box(T, (s * h - .32, s * h + .32), (-.12, 0), (.85, 4.2), skip='back top bottom')
    k.box(T, (-h, h), (-.2, 0), (4.35, 4.75), skip='back left right')
    # first floor: brick with square-headed windows
    brick(4.7, 10.55, [Window(0, 5.45, 1.4, 3.25, reveal=.35, bars=(1, 2), surround=.36, proud=.14, trim=T, jamb=T, tint='#3a322a', sill=k.pick(.2, 0, 0))])
    if k.lod == 0:
        with k.at(0, 0, 9.05): k.box(T, (-1.2, 1.2), (-.3, 0), (0, .17), skip='back'); k.extrude(T, [(-.5, .17), (.5, .17), (.28, .38), (0, .55), (-.28, .38)], (-.16, 0))
        k.box(T, (-1.12, 1.12), (-.2, 0), (4.95, 5.12), skip='back')
    k.box(T, (-h, h), (-.15, 0), (9.7, 10.55), skip='back left right') if k.lod == 0 else None; k.box(T, (-h, h), (-.38, -.1), (10.0, 10.22), skip='back left right')
    # second floor: arched windows between paired pilasters
    brick(10.5, 15.45, [Window(0, 11.25, 1.45, 3.65, 'round', reveal=.4, bars=(2, 1), surround=.42, proud=.16, trim=T, jamb=T, keystone=k.pick(.32, 0, 0), tint='#3a322a', sill=k.pick(.15, 0, 0))])
    if k.lod == 0:
        for s in (-1, 1): k.box(T, (s * 1.02 - .2, s * 1.02 + .2), (-.12, 0), (10.55, 14.1), skip='back bottom'); k.box(T, (s * 1.02 - .25, s * 1.02 + .25), (-.2, 0), (14.05, 14.25), skip='back')
    for s in (-1, 1): order(k, s * (h - .42), .58)
    # entablature, balcony
    k.box(T, (-h, h), (-.28, 0), (15.4, 16.2), skip='back left right')
    if k.lod == 0:
        for j in range(8): k.box(T, (-h + w * (j + .5) / 8 - .1, -h + w * (j + .5) / 8 + .1), (-.72, -.28), (15.95, 16.22), skip='back top')
    # the plain wall above
    brickwall(k, R, [(-h, 16.4), (h, 16.4), (h, 20.65), (-h, 20.65)], [Window(0, 17.7, .8, 1.35, reveal=.3, bars=(1, 1), surround=k.pick(.22, 0, 0), trim=T, jamb=T, tint='#3a322a')] if i % 3 == 1 and k.lod == 0 else ())
    k.box(T, (-h, h), (-.14, 0), (20.3, 20.6), skip='back left right')


def niche(k, x):
    """A statue's niche in the lower storey of a porch, with pediment and bracket."""
    k.box(T, (x - .95, x + .95), (-.16, 0), (5.6, 9.2), skip='back', bevel=.03)
    with k.shade(.45): k.extrude(T, arch(.95, 2.35, 'round', x=x, z=6.35, n=k.pick(6, 3, 1)), (-.18 - k.air, -.16))
    if k.lod == 1: k.box('marble', (x - .22, x + .22), (-.26, -.16), (6.4, 8.2), skip='back bottom')
    if k.lod == 0:
        k.box(T, (x - 1.15, x + 1.15), (-.4, 0), (9.05, 9.25), skip='back')
        with k.at(x): k.pediment(T, 2.3, .55, 9.25, .3, .14, y=-.12, deep=.05)
        k.box(T, (x - 1.0, x + 1.0), (-.42, 0), (5.95, 6.15), skip='back'); k.box(T, (x - .6, x + .6), (-.3, 0), (5.3, 5.95), skip='back')
        for s in (-1, 1): k.box(T, (x + s * .72 - .14, x + s * .72 + .14), (-.27, 0), (6.15, 9.05), skip='back')
        with k.shade(.95): k.lathe('marble', [(.24, 0), (.27, .15), (.2, .7), (.25, 1.15), (.2, 1.42), (.08, 1.5), (.13, 1.66), (.1, 1.82), (0, 1.88)], x=x, y=-.2, z=6.3, n=k.pick(12, 6, 4))


def porch(k, kind):
    """One porch in its own frame: front towards -y at y = 0, 16.4 m wide, 8.7 m deep. kind: 'north' (balustrade), 'south' (pediment), 'side'."""
    W, D = 7.9, 10.4; w = 2 * W
    if k.lod == 2:
        ring = [(-W, 0), (W, 0), (W, D), (-W, D)]; 
        with k.stain(BRICK): k.prism(R, ring, (4.6, 11), skip='top bottom')
        k.prism(T, offset(ring, .35), (LOW, 4.7)); k.prism(T, offset(ring, .2), (10.7, 17.3), skip='top'); k.prism(T, offset(ring, .8), (17.2, 17.8), skip=''); k.prism(T, ring, (17.8, 19.25), skip='bottom')
        for a, b, c, aw, az in (((-W, 0), (W, 0), W, 6.4, 9.6), ((W, 0), (W, D), 4.1, 3.4, 8.0), ((-W, D), (-W, 0), D - 4.1, 3.4, 8.0)):
            with k.on(a, b):
                k.plate(T, arch(aw + 1.2, az + .6, 'round', x=c, n=2), y=-.45); k.plate('glass-shop', arch(aw, az, 'round', x=c, z=.1, n=2), y=-.58)
                for x in ((-3, 0, 3) if aw > 5 else (0,)): k.plate('glass-window', rect(1.6, 4, c + x, 12), y=-.33, win=1)
                if aw > 5:
                    for x in (-5.5, 5.5): 
                        with k.stain(BRICK): k.plate(R, rect(1, 3.8, c + x, 12.1), y=-.33)
        if kind == 'south': k.extrude(T, [(-8.4, 17.8), (8.4, 17.8), (0, 20.9)], (-.8, D)); k.plate('gold-mosaic', [(-5.6, 18.2), (5.6, 18.2), (0, 20.2)], y=-.95)
        return
    sign = lambda x, z, s: k.text('gilt', 'ROYAL ALBERT HALL', x, z, s, .03)
    for a, b, face in (((-W, 0), (W, 0), 'front'), ((W, 0), (W, D), 'flank'), ((-W, D), (-W, 0), 'flank')):
        L_ = w if face == 'front' else D; left = a[0] < 0 and face == 'flank'; c = L_ / 2 if face == 'front' else D - 4.1 if left else 4.1
        with k.on(a, b):
            aw, az = (6.4, 9.6) if face == 'front' else (3.4, 8.0)
            door = Window(c, .15, aw, az, 'round', aw / 2, reveal=1.1, fill='glass-shop', bars=(1, 1), frame='iron-painted', tint='#1a1a1c', bar=.05, surround=.62, proud=.22, trim=T, jamb=T, keystone=.6)
            brickwall(k, R, [(0, LOW), (L_, LOW), (L_, 11.0), (0, 11.0)], [door])
            # plinth storey in terracotta on both sides of the arch
            for x0, x1 in ((-.4 if not left else 1.2, c - aw / 2 - .62), (c + aw / 2 + .62, L_ + (.4 if face == 'front' or left else -1.2))):
                x0, x1 = max(x0, -.4), x1
                if x1 - x0 < .5: continue
                k.box(T, (x0, x1), (-.42, 0), (LOW, 1.0), skip='back bottom', bevel=.04); k.box(T, (x0 + .12, x1 - .12), (-.3, 0), (1.0, 4.4), skip='back'); k.box(T, (x0, x1), (-.46, 0), (4.4, 4.75), skip='back', bevel=.05)
                if k.lod == 0 and x1 - x0 > 2:
                    m, s = (x0 + x1) / 2, (x1 - x0) / 2 - .5
                    if k.lod == 0: k.trim(T, rect(2 * s, 2.7, m, 1.35), [(-.1, 0), (-.06, .06), (0, .06), (.03, 0)], -.3, closed=True)
                    for q in (-.5, .5): k.trim(T, circle(.38, 14, m + q * s, 2.7), [(-.1, 0), (-.05, .07), (.02, 0)], -.3, closed=True) if k.lod == 0 else None
            if face == 'front':
                for s in (-1, 1): niche(k, c + s * 5.55)
            if k.lod == 0:                                                # the glazing of the arch: transom with the name, doors below, fan above
                y = .95; r = aw / 2; zs = .15 + az - r
                k.box('iron-black', (c - r, c + r), (y - .1, y + .1), (3.7, 4.45), skip='back left right')
                if False: pass
                if face == 'front' or kind == 'north':
                    with k.at(0, y - .1): sign(c, 3.9, .34 if face == 'front' else .2)
                for j in range(1, 6) if k.lod == 0 else (): k.box('iron-black', (c - r + 2 * r * j / 6 - .035, c - r + 2 * r * j / 6 + .035), (y - .04, y + .06), (.15, 3.7), skip='back top bottom')
                k.box('iron-black', (c - r, c + r), (y - .05, y + .05), (zs - .06, zs + .06), skip='back left right')
                for g in range(1, 6 if face == 'front' else 4) if k.lod == 0 else ():
                    t = pi * g / (6 if face == 'front' else 4); k.tube('iron-black', [(c + r * .42 * cos(t), y, zs + r * .42 * sin(t)), (c + r * cos(t), y, zs + r * sin(t))], .05, n=4)
                k.trim('iron-black', [(c + r * .42 * cos(t), zs + r * .42 * sin(t)) for t in np.linspace(0, pi, k.pick(12, 6, 3))], [(-.05, 0), (-.05, .08), (.05, .08), (.05, 0)], y)
                with k.shade(.9): k.box('clock-face', (c - r * .8, c + r * .8), (.5, .62), (8.6 if face == 'front' else 7.0, 8.68 if face == 'front' else 7.08))
            # string between the storeys, upper storey
            if k.lod == 0: k.box(T, (-.12, L_ + (.12 if face == 'front' else 0)), (-.16, 0), (10.6, 10.95), skip='back')
            k.box(T, (-.45, L_ + (.45 if face == 'front' else 0)), (-.5, 0), (10.95, 11.25), skip='back'); k.box(T, (-.2, L_ + (.2 if face == 'front' else 0)), (-.24, 0), (11.25, 11.7), skip='back')
            if face == 'front':
                gl = [Window(c, 12.0, 2.5, 4.0, reveal=.5, bars=(3, 2), jamb=T, tint='#2c2622', lit=0), *[Window(c + s * 3.05, 12.0, 1.25, 4.0, reveal=.5, bars=(1, 2), jamb=T, tint='#2c2622', lit=0) for s in (-1, 1)]]
                k.wall(T if kind == 'north' else R, [(0, 11.2), (L_, 11.2), (L_, 16.6), (0, 16.6)], gl)
                for x in (-7.3, -6.45, -4.5, -1.95, 1.95, 4.5, 6.45, 7.3): order(k, c + x, .62, (11.7, 16.5), .3)
                if k.lod < 2:
                    for s in (-1, 1): 
                        with k.stain(BRICK): k.box(R, (c + s * 5.5 - .5, c + s * 5.5 + .5), (-.05, 0), (12.1, 15.9), skip='back')
            else:
                brickwall(k, R, [(0, 11.2), (L_, 11.2), (L_, 16.6), (0, 16.6)], [Window(c, 11.9, 1.6, 3.9, 'round', reveal=.4, bars=(2, 1), surround=.42, proud=.16, trim=T, jamb=T, keystone=.3)])
                for x in (.42, 1.3, 2.4, 5.8, 6.9, 7.8): order(k, D - x if left else x, .56, (11.7, 16.5), .24)
            k.box(T, (-.26, L_ + (.26 if face == 'front' else 0)), (-.3, 0), (16.45, 17.3), skip='back bottom')
    ring = [(-W, 0), (W, 0), (W, D), (-W, D)]
    k.moulding(T, ring, 17.25, .55, .95, 'cornice'); k.prism(T, ring, (16.6, 17.7))
    if kind == 'south':
        for y, back in ((0, 0),):
            with k.at(0, -.3): k.pediment(T, 16.4, 3.0, 17.75, .8, .5, deep=.3)
            with k.stain('#c9a86a'), k.shade(.8): k.plate('gold-mosaic', [(-5.6, 18.1), (5.6, 18.1), (0, 20.2)], y=-.05)
        for s in (-1, 1): k.quad('slate', *[(s * 8.3, -.2, 17.75), (s * 8.3, D, 17.75), (0, D, 20.8), (0, -.2, 20.8)][::s])
    else:
        rail(k, [(-W, D - 1), (-W, 0), (W, 0), (W, D - 1)], 17.8, 1.45, .46, pier=4.0)
        if kind == 'side':
            for s in (-1, 1): k.quad('slate', *[(s * (W - .5), .8, 17.8), (s * (W - .5), D + 2, 17.8), (0, D + 2, 19.6), (0, .8, 19.6)][::s])
            k.plate(T, [(-W + .5, 17.8), (W - .5, 17.8), (0, 19.6)], y=.8)
        if kind == 'north': k.tube('iron-painted', [(0, .3, 17.6), (0, .3, 25.5)], .06, n=6); k.ball('gilt', .13, 0, .3, 25.5)
    if k.lod < 2: k.floor('paving', [(-W, -.1), (W, -.1), (W, 1.1), (-W, 1.1)], z=.14)


def canopy(k, path):
    """The glass and iron canopy round the ground floor."""
    path = path[::k.pick(1, 1, 3)]; p = out_(path, .15); q = out_(path, 2.35); zt, zb = 4.55, 4.0; I_ = 'iron-painted'
    with k.tint('#43403c'):
        k.grid(L, [[(*a, zb) for a in q], [(*a, zt) for a in p]]) if False else None
        for a, b, c, d in zip(q, q[1:], p[1:], p): k.quad(L, (*a, zb), (*b, zb), (*c, zt), (*d, zt)); k.quad(I_, (*a, zb - .08), (*d, zt - .08), (*c, zt - .08), (*b, zb - .08))
    with k.tint('#5a1f1c'): k.sweep(I_, q, [(0, -.22), (.05, -.22), (.05, .05), (0, .05)], zb, closed=False)
    if k.lod == 0:
        with k.tint('#2c2a28'):
            for a, b, c, d in zip(q, q[1:], p[1:], p):
                for t in (0, .2, .4, .6, .8): k.tube(I_, [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, zb + .03), (d[0] + (c[0] - d[0]) * t, d[1] + (c[1] - d[1]) * t, zt + .03)], .03, n=4)
            for a, d in list(zip(q, p))[1:-1]: k.tube(I_, [(a[0], a[1], zb - .15), ((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, 3.75), (d[0], d[1], 3.0)], .035, n=4)
    if k.lod == 0:
        for a, b in list(zip(out_(path, 1.3), out_(path, 1.3)[1:])):
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); k.lathe('clock-face', [(.13, 0), (.13, .05)], x=m[0], y=m[1], z=4.05, n=6); k.lathe('clock-face', [(0, 0), (.13, 0)][::-1], x=m[0], y=m[1], z=4.05, n=6)


def banners(k):
    """The four poles with the Hall's banners by the north porch."""
    for (x, y), c in zip(((19, 47), (14.6, 48.4), (10.2, 49.6), (5.8, 50.6)), ('#7d1433', '#4a2378', '#a3182f', '#2a2430')):
        with k.at(x, y, .2, yaw=162):
            if k.lod < 2: k.lathe('iron-black', [(.22, -.6), (.22, .6), (.15, .7), (.13, 1.6), (.09, 1.7), (.07, 9.4), (.02, 9.5)] if k.lod == 0 else [(.2, -.6), (.12, 1.6), (.07, 9.4)], n=k.pick(12, 4, 4))
            if k.lod == 0: k.tube('iron-black', [(.0, 0, 9.0), (1.15, 0, 9.0)], .03, n=4)
            with k.tint(c): k.box('paint', (.12, 1.1), (-.02, .02), (4.3, 8.9))
            with k.tint('#f3eef0'), k.at(.38, -.021, 4.75, roll=-90): k.text('paint', 'welcome', 0, -.62, .5, .02, align='LEFT')


def crown(k):
    """Everything above the balcony: great cornice, walk, upper drum, dome, lantern."""
    n = k.pick(96, 48, 20); e = lambda d, a=A, b=B, m=n: ell(m, d, a, b)
    with k.label('cornice'):
        k.entablature(T, e(.05), 22.6, 1.6, 1.05, dentils=False); k.sweep(T, e(0), [(0, 0), (.3, 0), (.3, .4), (-.6, .4), (-.6, -.5)], 24.1)
        k.floor(L, e(-.3), [e(-6.8)], 23.6)
        if k.lod == 0:
            with k.piece() as p: k.box(T, (-.14, .14), (-.62, 0), (0, .24), skip='back top')
            k.stamp(p, k.along(e(.1), .62, True, 23.62))
    a, b = 29.6, 35.0
    with k.label('drum'):
        d = lambda q: e(q, a, b)
        with k.stain(BRICK): k.sweep(R, d(0), [(0, 0), (0, 6.2)], 23.5, caps=False)
        for z, h, o in ((23.5, .8, .25), (26.75, .45, .22)): k.sweep(T, d(0), [(0, 0), (o, 0), (o, h), (0, h)], z, caps=False)
        k.entablature(T, d(.05), 29.0, 1.35, .85, dentils=False)
        if k.lod == 0:
            f = ell(24, .12, a, b)
            for x, y in f: k.tube(I, [(x, y, 23.6), (x, y, 29.4)], .11, n=k.pick(8, 4, 3))
            for x, y in f if k.lod == 0 else (): k.box(I, (x - .2, x + .2), (y - .2, y + .2), (26.6, 27.1))
    with k.label('dome'):
        with k.stain('#cfd6d8'): k.floor(L, d(0), [d(-.9)], 30.35)
        m = k.pick(120, 60, 15)
        sh = lambda f, z, out=0: [(a * f * cos(2 * pi * i / m) + out * cos(2 * pi * i / m), b * f * sin(2 * pi * i / m) + out * sin(2 * pi * i / m), z) for i in range(m)]
        prof = [(.975, 30.3), (.95, 31.6), (.86, 34.0), (.76, 36.3), (.665, 38.3)]; high = [(.655, 38.6), (.56, 40.0), (.44, 41.3), (.3, 42.3), (.17, 42.9)]
        
        with k.stain('#a9bac4'): k.grid(L, [sh(f, z) for f, z in prof], closed=True)
        with k.stain('#dbe4e8'): k.grid(L, [sh(f, z) for f, z in high], closed=True)
        rib = lambda P, w, o, mat, N, off=0: [k.tube(mat, [(a * f * cos(t), b * f * sin(t), z + o) for f, z in P], w, n=4, caps=False) for i in range(N) for t in [2 * pi * (i + off) / N]]
        with k.stain('#e4ecef'):
            N = 30
            if k.lod < 2:
                rib(prof[::k.pick(1, 4, 2)], .22, .08, L, N); rib(high[::k.pick(1, 2, 2)], .16, .05, L, N)
                if k.lod == 0: rib(prof[::2], .06, .08, L, N * 4)
                for f, z in ((.905, 32.8), (.81, 35.15), (.56, 40.0), (.44, 41.3))[:k.pick(4, 1, 0)]: k.tube(L, [(p[0], p[1], p[2] + .05) for p in sh(f, z)], .09, n=4, closed=True)
            
            # the ring of glazed gables where glass meets lead
            k.sweep(L, [(p[0], p[1]) for p in sh(.665, 0)], [(-.3, 0), (.25, 0), (.25, .4), (-.3, .4)], 38.1, caps=False)
            for i in range(N):
                t0, t1 = 2 * pi * (i + .06) / N, 2 * pi * (i + .94) / N; P = lambda t, f, z: (a * f * cos(t), b * f * sin(t), z); tm = (t0 + t1) / 2
                if k.lod == 2 and i % 2: continue
                k.poly(L, [P(t0, .685, 38.35), P(t1, .685, 38.35), P(tm, .665, 39.6)])
                k._quads(L, [[P(tm, .665, 39.6), P(t1, .685, 38.35), P(t1, .56, 39.95), P(tm, .56, 40.2)], [P(t0, .685, 38.35), P(tm, .665, 39.6), P(tm, .56, 40.2), P(t0, .56, 39.95)]])
                if k.lod < 1: k.tube(L, [P(t0, .69, 38.35), P(tm, .67, 39.65), P(t1, .69, 38.35)], .16, n=4)
            with k.at(0, .4):
                r = k.pick(32, 16, 8); q = lambda s: [(5.0 * s * cos(2 * pi * i / r), 5.7 * s * sin(2 * pi * i / r)) for i in range(r)]
                k.prism(L, q(1), (42.4, 43.9), skip='top bottom'); k.sweep('glass-curtain', q(.96), [(0, 0), (0, 1.1)], 43.9, caps=False); k.moulding(L, q(1), 44.95, .3, .35, 'coping')
                k.loft(L, [[(x, y, 45.1) for x, y in q(1.02)], [(x, y, 45.9) for x, y in q(.65)], [(x, y, 46.4) for x, y in q(.2)]])
                if k.lod < 2:
                    k.sweep(L, q(1.12), [(-.03, 0), (.03, 0), (.03, .05), (-.03, .05)], 44.9)
                    for x, y in q(.97)[::k.pick(1, 2, 4)]: k.box(L, (x - .06, x + .06), (y - .06, y + .06), (43.9, 45.0), skip='top bottom')


def build(k):
    with k.at(.33, 0, yaw=YAW), k.stain(BUFF):
        qs = quarters(9); w = max(hypot(b[0] - a[0], b[1] - a[1]) for p in qs for a, b in zip(p, p[1:])) + .02
        pieces = []
        with k.label('bays'):
            for i in range(3):
                with k.piece() as p: bay(k, w, i)
                pieces.append(p)
            for path in qs:
                for i, (a, b) in enumerate(zip(path, path[1:])): m = wall_frame(a, b) @ place(hypot(b[0] - a[0], b[1] - a[1]) / 2); k.stamp(pieces[i % 3], [m])
        with k.label('mosaic'):
            n = k.pick(48, 48, 24); e = ell(n); W = max(hypot(e[i][0] - e[i - 1][0], e[i][1] - e[i - 1][1]) for i in range(n)) + .01
            kinds = []
            for s in range(k.pick(6, 3, 1)):
                with k.piece() as p: mosaic(k, W, s)
                kinds.append(p)
            for i in range(n): a, b = e[i - 1], e[i]; k.stamp(kinds[i * 7 % len(kinds)], [wall_frame(a, b) @ place(hypot(b[0] - a[0], b[1] - a[1]) / 2)])
            with k.stain(BRICK): k.sweep(R, ell(k.pick(96, 48, 20), -.12), [(0, 0), (0, 6.6)], 16.4, caps=False)
        with k.label('balcony'):
            f = [out_(p, 0) for p in quarters(k.pick(18, 9, 5))]
            for p in f:
                k.sweep(T, p, k.pick([(0, 0), (.3, 0), (.75, .12), (.95, .22), (.95, .42), (0, .42)], [(0, 0), (.95, .2), (.95, .42), (0, .42)], [(0, 0), (.95, .42), (0, .42)]), 16.2, closed=False, caps=False)
                rail(k, out_(p, .72), 16.6, 1.2, .46)
        with k.label('canopy'):
            for p in qs: canopy(k, p)
        crown(k)
        with k.label('banners'): banners(k)
        with k.label('porches'):
            for yaw, d, kind in ((180, 50.6, 'north'), (0, 50.3, 'south'), (90, 45.6, 'side'), (270, 46.2, 'side')):
                t = radians(yaw - 90)
                with k.at(d * cos(t), d * sin(t), 0, yaw=yaw): porch(k, kind)
        if k.lod == 0:
            for i in range(24):
                t = 2 * pi * (i + .5) / 24; m = unit((cos(t) / A, sin(t) / B)); x, y = A * cos(t), B * sin(t)
                if i % 6 in (0, 5) and False: continue
                k.flood(x + m[0] * 7, y + m[1] * 7, .4, (x, y, 11), 2100, 21000, GOLD)
            for i in range(8):
                t = 2 * pi * (i + .5) / 8; m = unit((cos(t) / A, sin(t) / B)); x, y = 29.6 * cos(t), 35 * sin(t); k.flood(x + m[0] * 7, y + m[1] * 7, 23.8, (x, y, 27.5), 2100, 9000, GOLD)


export(site, build, 'Porches, mosaic frieze and glass dome as in 2025.')
