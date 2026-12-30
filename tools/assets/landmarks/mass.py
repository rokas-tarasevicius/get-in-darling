"""Big plain masses shared by several landmarks: pitched blocks, turrets with cones, fronts of equal bays, arcades.
`from lib import *; from gothic import *; from mass import *`, then `level(k)` first thing in build(k)."""
from lib import *
from gothic import *


def turned(ring, deg):
    """A plan outline in a frame that is turned by `deg`: with k.at(yaw=deg) it lands where it was."""
    a = radians(-deg); return np.asarray(ring, float)[:, :2] @ np.array([[cos(a), -sin(a)], [sin(a), cos(a)]]).T


def house(k, wall, roof, x, y, z, eaves, ridge, axis='x', hip=(0, 0), over=0., walls=True, coping=None, slates=None):
    """A block with a pitched roof. The ridge runs along `axis`; `hip` is how far it stops short of either end (0 a gable). `over` widens the roof."""
    if axis == 'y':
        with k.at(yaw=90): house(k, wall, roof, (y[0], y[1]), (-x[1], -x[0]), z, eaves, ridge, 'x', hip, over, walls, coping, slates)
        return
    (x0, x1), (y0, y1), c = x, y, (y[0] + y[1]) / 2; t = (ridge - eaves) / (c - y0); low = eaves - over * t; a, b = x0 + hip[0], x1 - hip[1]; e0, e1 = x0 - over * (hip[0] > 0), x1 + over * (hip[1] > 0)
    if walls:
        k.box(wall, x, y, (z, eaves), skip='bottom top')
        for px, s, h in ((x0, -1, hip[0]), (x1, 1, hip[1])):
            if not h: k.poly(wall, [(px, y0, eaves), (px, y1, eaves), (px, c, ridge)][::s])
    with (k.stain(slates) if slates else k._set()):
        k.poly(roof, [(e0, y0 - over, low), (e1, y0 - over, low), (b, c, ridge), (a, c, ridge)]); k.poly(roof, [(e1, y1 + over, low), (e0, y1 + over, low), (a, c, ridge), (b, c, ridge)])
        if hip[0]: k.poly(roof, [(e0, y1 + over, low), (e0, y0 - over, low), (a, c, ridge)])
        if hip[1]: k.poly(roof, [(e1, y0 - over, low), (e1, y1 + over, low), (b, c, ridge)])
    if coping and k.lod < 2:
        for px, h in ((x0, hip[0]), (x1, hip[1])):
            if not h:
                with k.at(px - .22, c, yaw=90): k.trim(coping, [(-(y1 - y0) / 2 - over, low), (0, ridge), ((y1 - y0) / 2 + over, low)][::-1], [(0, 0), (.28, 0), (.28, -.5), (0, -.5)], y=0)


def turret(k, mat, x, y, r, z, spring=None, cone=0., n=8, roof=None, corbel=0., rings=(), finial=1.1):
    """A round or many-sided turret from z[0] to z[1], a cone on top, a corbelled foot `corbel` high, string courses at `rings`."""
    n = k.pick(n, min(n, 7), min(n, 5)); q = 1 / cos(pi / n) if n <= 8 else 1
    foot = [(.25 * r, z[0] - corbel), (.45 * r, z[0] - corbel * .7), (.62 * r, z[0] - corbel * .45), (1.02 * r, z[0] - corbel * .1), (r, z[0])] if corbel else [(r, z[0])]
    if k.lod and corbel: foot = [(.25 * r, z[0] - corbel), (r, z[0])]
    k.lathe(mat, [(a * q, b) for a, b in foot] + [(r * q, z[1])], x, y, n=n, angle=30)
    if k.lod < 2:
        for h in (*rings, z[1] - .3): k.lathe(mat, [(r * q, h), (r * 1.13 * q, h + .16), (r * 1.13 * q, h + .28), (r * q, h + .4)] if not k.lod else [(r * q, h), (r * 1.13 * q, h + .2), (r * q, h + .4)], x, y, n=n, angle=30)
    if cone:
        k.lathe(roof or mat, [(r * 1.12 * q, z[1]), (r * .06, z[1] + cone)], x, y, n=n, angle=30)
        if finial and k.lod < 2: k.lathe(mat, [(.05, z[1] + cone - .1), (.16, z[1] + cone + .1), (.06, z[1] + cone + .25), (.22, z[1] + cone + finial * .6), (0, z[1] + cone + finial)], x, y, n=k.pick(6, 4, 3))


def front(k, mat, L, z, n, wins, every=1, y=0., glass='glass-window', plain=None):
    """A wall L long from z[0] to z[1] with n equal bays of `wins` (their x from the middle of the bay). Far away it is a plain face with panes on it."""
    b = L / n
    if not (k.lod == 2 if plain is None else plain):
        with k.piece() as p: k.wall(mat, [(-b / 2, z[0]), (b / 2, z[0]), (b / 2, z[1]), (-b / 2, z[1])], wins, y)
        k.stamp(p, [(b * (i + .5),) for i in range(n)]); return
    k.plate(mat, [(0, z[0]), (L, z[0]), (L, z[1]), (0, z[1])], y=y); panes(k, [(b * (i + .5) + o.x, o.z, o.w, o.h) for i in range(0, n, every if k.lod == 2 else 1) for o in wins], y, glass)


def panes(k, rows, y=0., glass='glass-window'):
    """Flat glass for the far level: (x, z, width, height) each."""
    q = [[(x - w / 2, y - k.air, z), (x + w / 2, y - k.air, z), (x + w / 2, y - k.air, z + h * .93), (x - w / 2, y - k.air, z + h * .93)] for x, z, w, h in rows]
    with k.shade(.6):
        for j in range(5): k._quads(glass, q[j::5], win=j * 7 + 3)


def carved(k, mat, L, z, out=.12, step=.5, y=0., at=0.):
    """A band of carving from z[0] to z[1]: a dark hollow, bosses in it, a lip above and below."""
    z0, z1 = z
    if k.lod == 2:
        with k.shade(.62): k.plate(mat, [(at, z0), (at + L, z0), (at + L, z1), (at, z1)], y=y - k.air)
        return
    k.box(mat, (at, at + L), (y - out, y + .1), (z0, z0 + .14), skip='back left right'); k.box(mat, (at, at + L), (y - out, y + .1), (z1 - .16, z1), skip='back left right')
    with k.shade(.5): k.plate(mat, [(at, z0 + .1), (at + L, z0 + .1), (at + L, z1 - .1), (at, z1 - .1)], y=y - k.air)
    if k.lod == 0:
        n = max(1, round(L / step)); h = z1 - z0 - .36
        with k.piece() as p: k.extrude(mat, [(-step * .3, -h * .1), (0, -h / 2), (step * .3, -h * .1), (step * .3, h * .1), (0, h / 2), (-step * .3, h * .1)], (y - out * .8, y), skip='back')
        k.stamp(p, [(at + L * (i + .5) / n, 0, (z0 + z1) / 2) for i in range(n)])


def corbels(k, mat, L, z, h=.5, out=.35, step=.7, y=0., at=0.):
    """A row of brackets under a projecting course."""
    k.box(mat, (at, at + L), (y - out, y + .1), (z + h, z + h * 1.8), skip='back left right' if k.lod else 'back')
    if k.lod == 2: return
    if k.lod == 0:
        n = max(1, round(L / step))
        with k.piece() as p: k.box(mat, (-step * .22, step * .22), (y - out * .85, y), (z, z + h), skip='back top')
        k.stamp(p, [(at + L * (i + .5) / n,) for i in range(n)])
    else:
        with k.shade(.55): k.plate(mat, [(at, z), (at + L, z), (at + L, z + h), (at, z + h)], y=y - k.air)


def stack(k, mat, x, y, z, w=2.2, d=1.1, h=6., flues=3):
    """A tall chimney with a moulded cap."""
    with k.at(x, y):
        k.box(mat, (-w / 2, w / 2), (-d / 2, d / 2), (z, z + h), skip='bottom'); 
        if k.lod < 1: k.box(mat, (-w / 2 - .15, w / 2 + .15), (-d / 2 - .15, d / 2 + .15), (z + h - .7, z + h - .3)); k.box(mat, (-w / 2 - .1, w / 2 + .1), (-d / 2 - .1, d / 2 + .1), (z + h * .3, z + h * .3 + .2))


def bay(k, mat, w, z, wins, joints=(), step=.86, wide=.05, deep=False, block=0.):
    """One bay of a stone front, its middle at x 0, with channelled joints between joints[0] and joints[1] that stop at the openings. `block`: how long the stones are, with upright joints in turn."""
    ring = [(-w / 2, z[0]), (w / 2, z[0]), (w / 2, z[1]), (-w / 2, z[1])]
    if k.lod == 2 or k.lod and not deep: k.plate(mat, ring); panes(k, [(o.x, o.z, o.w, o.h) for o in wins if o.fill]); return
    k.wall(mat, ring, wins)
    if joints and k.lod == 0:
        q, up, rows = [], joints[0], []
        while up < joints[1]:
            cut = sorted((o.x - o.w / 2 - .12, o.x + o.w / 2 + .12) for o in wins if o.z - .1 < up < o.z + o.h + .1); x = -w / 2
            for a, b in [*cut, (w / 2, 0)]:
                if a - x > .05: q.append([(x, -k.air, up), (a, -k.air, up), (a, -k.air, up + wide), (x, -k.air, up + wide)])
                x = b
            if block and up + step <= joints[1] + .01:
                n = max(1, round(w / block)); shift = .5 * (len(rows) % 2); rows.append(up); lo, hi = up + wide, up + step
                open_ = [(o.x - o.w / 2 - .1, o.x + o.w / 2 + .1) for o in wins if o.z - .1 < hi and lo < o.z + o.h + .1]
                for x in (-w / 2 + w * (i + shift) / n for i in range(n)):
                    if not any(a - wide < x < b for a, b in open_): q.append([(x, -k.air, lo), (x + wide, -k.air, lo), (x + wide, -k.air, hi), (x, -k.air, hi)])
            up += step
        with k.shade(.42): k._quads(mat, q)


def voussoirs(k, mat, x, z, r, deep=.7, n=9, out=.06):
    """Wedge stones round an arch of radius r springing at z."""
    if k.lod: return
    for i in range(n):
        a, b = pi * (i + .06) / n, pi * (i + .94) / n; f = deep * (1.25 if i == n // 2 else 1)
        k.extrude(mat, [(x + r * cos(a), z + r * sin(a)), (x + (r + f) * cos(a), z + (r + f) * sin(a)), (x + (r + f) * cos(b), z + (r + f) * sin(b)), (x + r * cos(b), z + r * sin(b))], (-out, .02), skip='back')


def parapet(k, mat, L, z, h=1.1, pier=4., spacing=.42, w=.3, y=0., at=0.):
    """A balustrade along the front of a wall, cheap enough for a hundred metres of it."""
    if k.lod == 2: k.box(mat, (at, at + L), (y - w * .3, y + w * .3), (z, z + h), skip='bottom'); return
    k.box(mat, (at, at + L), (y - w / 2, y + w / 2), (z, z + h * .17), skip='bottom'); k.box(mat, (at, at + L), (y - w / 2, y + w / 2), (z + h * .84, z + h), bevel=.02)
    n = max(1, round(L / pier)); g = L / n
    with k.piece() as p: k.box(mat, (-w * .62, w * .62), (y - w * .58, y + w * .58), (z, z + h * 1.02), skip='bottom')
    k.stamp(p, [(at + g * i,) for i in range(n + 1)]); m = max(1, int((g - w) / spacing))
    if k.lod == 0:
        with k.piece() as p: k.lathe(mat, [(w * .2, z + h * .17), (w * .36, z + h * .4), (w * .15, z + h * .7), (w * .26, z + h * .84)], 0, y, n=4, angle=60)
        k.stamp(p, [(at + g * i + w * .6 + (g - 1.2 * w) * (j + .5) / m,) for i in range(n) for j in range(m)])
    else:
        with k.shade(.55): k.box(mat, (at, at + L), (y - w * .12, y + w * .12), (z + h * .17, z + h * .84), skip='top bottom left right')


def raised(k, mat, ring, out, y=0., face=None):
    """A flat shape standing `out` off the wall."""
    k.extrude(face or mat, ring, (y - out, y), skip='back')


__all__ = [n for n in dir() if not n.startswith('_')]


def temple(k, mat, W, n, z, ent=2.6, rise=5., r=.6, deep=5., order='corinthian', flutes=0, out=.9, carve=True, inner=0):
    """A temple front standing before a wall: n columns from z[0] to z[1] along W (from x 0), an entablature `ent` high, a pediment. The columns
    stand on y 0, the wall is at y `deep`. `inner` more columns down each flank."""
    a, b = z; e = b + ent; g = (W - 2 * r) / (n - 1)
    with k.piece() as p:
        if k.lod == 2: k.box(mat, (-r, r), (-r, r), (a, b), skip='back top bottom')
        elif flutes and not k.lod: k.column(mat, b - a, r, 0, 0, a, order=order, flutes=flutes)
        else: k.giant(mat, b - a, r, 0, 0, a, order=order)
    k.stamp(p, [(r + g * i, 0) for i in range(n)] + [(x, deep * (j + 1) / (inner + 1)) for j in range(inner) for x in (r, W - r)])
    k.box(mat, (-.05, W + .05), (-r * .95, deep + .5), (b, b + ent * .72), skip='back'); k.box(mat, (-out, W + out), (-r - out, deep + .5), (e - ent * .28, e), skip='back')
    if not k.lod:
        k.box(mat, (-.14, W + .14), (-r * .95 - .1, 0), (b + ent * .3, b + ent * .36), skip='back'); m = round(W / .6)
        with k.piece() as p: k.box(mat, (-.14, .14), (-r - out * .8, -r * .9), (e - ent * .42, e - ent * .28), skip='back top')
        k.stamp(p, [(W * (i + .5) / m,) for i in range(m)])
    with k.at(W / 2):
        k.pediment(mat, W + 2 * out * .6, rise, e, out * .6, .55, y=-r, deep=.5)
        if carve and k.lod < 2:
            dice = random.Random(n)
            for i in range(k.pick(15, 7, 0)):
                m = k.pick(15, 7, 1); x = (i - (m - 1) / 2) / m * W * .8; h = (rise - .7) * (1 - abs(x) * 2 / W) * dice.uniform(.72, .92); figure(k, mat, x, -r + .42, e + .05, max(.7, h), .26 + .05 * dice.random())
    w = W / 2 + out; o = r + out * .6; k.poly(mat, [(W + out, -r, e), (W + out, deep + 2, e), (W / 2, deep + 2, e + rise), (W / 2, -r, e + rise)]); k.poly(mat, [(-out, deep + 2, e), (-out, -r, e), (W / 2, -r, e + rise), (W / 2, deep + 2, e + rise)]); k.poly(mat, [(W + out, deep + 2, e), (-out, deep + 2, e), (W / 2, deep + 2, e + rise)])


__all__ = [n for n in dir() if not n.startswith('_')]


def pilaster(k, mat, z, w=1.16, out=.42, x=0., base=None):
    """A flat Corinthian pilaster from z[0] to z[1], its middle at x. `base` is how deep its pedestal goes."""
    (a, b), h, c = z, w / 2, w * 1.28
    if k.lod == 2: k.box(mat, (x - h, x + h), (-out, 0), (base if base is not None else a, b), skip='back top bottom'); return
    if base is not None: k.box(mat, (x - h - .2, x + h + .2), (-out - .18, 0), (base, a), skip='back bottom')
    k.box(mat, (x - h - .1, x + h + .1), (-out - .1, 0), (a, a + .3 * w), skip='back bottom'); k.box(mat, (x - h, x + h), (-out, 0), (a + .3 * w, b - c), skip='back top bottom'); k.box(mat, (x - h, x + h), (-out - .02, 0), (b - c, b - .2 * w), skip='back top bottom')
    k.box(mat, (x - h * 1.42, x + h * 1.42), (-out - .24, 0), (b - .22 * w, b), skip='back top')
    if k.lod: return
    k.box(mat, (x - h - .05, x + h + .05), (-out - .06, 0), (b - c - .08, b - c), skip='back')
    with k.piece() as p: k.mesh(mat, [(-.15 * w, 0, 0), (.15 * w, 0, 0), (.15 * w, -.08 * w, .4 * w), (-.15 * w, -.08 * w, .4 * w), (0, -.24 * w, .46 * w), (0, 0, .52 * w)], [(0, 1, 2, 3), (3, 2, 4), (2, 5, 4), (5, 3, 4)], angle=60)
    k.stamp(p, [(x + i * w * .35, -out - .02, b - c + .02) for i in (-1, 0, 1)] + [(x + i * w * .35, -out - .02, b - c + .44 * w) for i in (-1.25, -.5, .5, 1.25)])


def entab(k, mat, L, z, out=.85, y=0., deep=1., breaks=(), half=.8, step=.6, ends=False):
    """Architrave, frieze and cornice along a wall, z[0] to z[1], with dentils; it steps forward over each pilaster in `breaks`."""
    a, b = z; h = b - a; e = 'back' if ends else 'back left right'
    if k.lod == 2: k.box(mat, (0, L), (y - .1, y + deep), (a, b - h * .3), skip=e + ' bottom'); k.box(mat, (0, L), (y - out, y + deep), (b - h * .3, b), skip=e); return
    k.box(mat, (0, L), (y - .14, y + deep), (a, a + h * .33), skip=e); k.box(mat, (0, L), (y - .08, y + deep), (a + h * .33, a + h * .62), skip=e + ' bottom'); k.box(mat, (0, L), (y - out * .45, y + deep), (a + h * .62, a + h * .8), skip=e); k.box(mat, (0, L), (y - out, y + deep), (a + h * .8, b), skip=e)
    if breaks:
        with k.piece() as p:
            k.box(mat, (-half, half), (y - .62, y), (a, a + h * .7), skip='back'); k.box(mat, (-half - .28, half + .28), (y - out - .5, y - out), (a + h * .8, b), skip='back')
        k.stamp(p, [(x,) for x in breaks])
    if not k.lod:
        n = round(L / step)
        with k.piece() as p: k.box(mat, (-step * .24, step * .24), (y - out * .82, y - out * .44), (a + h * .67, a + h * .8), skip='back top')
        k.stamp(p, [(x,) for x in (L * (i + .5) / n for i in range(n)) if not any(abs(x - q) < half + .1 for q in breaks)])


def turning(a, b, heading, cuts):
    """Points on the round corner that leaves plan point a in direction `heading` and turns left to b, at the given shares of the way."""
    a, b = np.asarray(a, float), np.asarray(b, float); c = b - a; t = radians(heading); h = (atan2(c[1], c[0]) - t + pi) % (2 * pi) - pi; r = np.hypot(*c) / (2 * sin(h)); m = a + r * np.array([-sin(t), cos(t)])
    return [tuple(m + r * np.array([sin(t + 2 * h * s), -cos(t + 2 * h * s)])) for s in cuts]


__all__ = [n for n in dir() if not n.startswith('_')]
