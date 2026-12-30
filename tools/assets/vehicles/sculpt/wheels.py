"""Seventeen-inch wheels: tyre, cast alloy, brake, and the housings they run in.

The axle stands .351 m above the road. The tyre is a little larger than that: the shader sits
it on the road, so it spreads there and bulges as a loaded tyre does."""
import numpy as np
from math import cos, sin, pi
from guides import smooth
from trim import Line, clearance, orient, region, strip, unit

AXLE = .351
TYRE = .3565
TURNS = 2              # the tyre map repeats this many times round the wheel


def turn(g, m, p, profile, n=64, uv=None, a0=0., a1=2 * pi, frame=None, glow=None):
    """Lathe about X, or about the first row of a frame. Seen with the axis to the right and
    radius up, the visible side is left of travel."""
    prof = np.asarray(profile, float)
    t = np.linspace(a0, a1, n + 1)
    spin = np.eye(3) if frame is None else np.asarray(frame, float)
    if np.linalg.det(spin) < 0:
        spin = spin[[0, 2, 1]]
    pos = np.array([[(x, r * cos(a), r * sin(a)) for a in t] for x, r in prof]) @ spin + p
    k, w = len(prof), n + 1
    f = []
    for j in range(k - 1):
        for i in range(n):
            a = j * w + i
            f += [(a, a + 1, a + w + 1), (a, a + w + 1, a + w)]
    # smooth across facets: normals from the profile itself
    d = np.diff(prof, axis=0)
    ln = np.linalg.norm(d, axis=1)
    face = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(ln, 1e-9)[:, None]
    normals = np.zeros_like(prof)
    for i in range(k):
        near = [q for q in (i - 1, i) if 0 <= q < k - 1 and ln[q] > 1e-7]
        normals[i] = sum(face[q] * (1 / ln[q] if len(near) > 1 else 1) for q in near) if near else (1, 0)
    normals = unit(normals)
    nrm = np.array([[(nx, nr * cos(a), nr * sin(a)) for a in t] for nx, nr in normals]) @ spin
    tex = None
    if uv is not None:
        tex = np.array([[(TURNS * i / n, v) for i in range(n + 1)] for v in uv]).reshape(-1, 2)
    g.mesh(m, pos, f, nrm, tex, None if glow is None else np.repeat(np.asarray(glow, float), n + 1))


def sharp(profile, *corners):
    """Repeat the points at these indices so the edge stays crisp."""
    out = []
    for i, p in enumerate(profile):
        out += [p, p] if i in corners else [p]
    return out


def tyre(g, p, n):
    side = [(.0935, .2325), (.0990, .2375), (.1040, .2480), (.1078, .2640), (.1092, .2830), (.1078, .3030), (.1030, .3215),
            (.0955, .3360), (.0870, .3450), (.0770, .3510)]
    tread = [(.0500, .3545), (.0200, TYRE)]
    prof = np.array([(-x, r) for x, r in side + tread] + [(x, r) for x, r in (side + tread)[::-1]])
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))])
    # map bands: 0-.3 inner wall, .3-.7 tread, .7-1 outer wall
    k = len(side) - 2
    v = np.interp(run, [run[k], run[-1 - k]], [.30, .70])
    v[:k + 1] = np.interp(run[:k + 1], [run[0], run[k]], [.01, .30])
    v[-k - 1:] = np.interp(run[-k - 1:], [run[-k - 1], run[-1]], [.70, .99])
    turn(g, 'Rubber', p, prof, n, uv=v)


# ---- the casting ----------------------------------------------------------------------------------
def dish(r):
    """How far the face stands out from the middle of the tyre."""
    return .0625 + .0265 * smooth(.060, .212, r) - .0040 * smooth(.050, .030, r)


def polar(r, a):
    r, a = np.broadcast_arrays(np.asarray(r, float), np.asarray(a, float))
    h = 1e-4
    slope = (dish(r + h) - dish(r - h)) / (2 * h)
    p = np.stack([dish(r), r * np.cos(a), r * np.sin(a)], -1)
    n = unit(np.stack([np.ones_like(r), -slope * np.cos(a), -slope * np.sin(a)], -1))
    return p, n


OPEN = lambda r: 10.2 + 6.6 * smooth(.055, .215, r)      # half angle between a pair of spokes, degrees
HALF = lambda r: .0122 - .0022 * smooth(.07, .13, r) + .0046 * smooth(.165, .214, r)      # half width of one


def windows():
    """Openings between five twin spokes that part towards the rim."""
    open_, half = (lambda r: np.radians(OPEN(r))), HALF
    out = []
    from trim import fillet
    for i in range(5):
        c = 2 * pi * i / 5
        for lo, inner in ((.089, True), (.0735, False)):
            r = np.linspace(lo, .2115, 7)
            a = open_(r)
            if inner:
                left, right = c - a + half(r) / r, c + a - half(r) / r
            else:
                left, right = c + a + half(r) / r, c + 2 * pi / 5 - a - half(r) / r
            arc = lambda rr, a0, a1, k: [(rr, q) for q in np.linspace(a0, a1, k)]
            loop = arc(.2115, left[-1], right[-1], 4 if inner else 6) + [(q, b) for q, b in zip(r[::-1], right[::-1])][1:-1]
            loop += arc(lo, right[0], left[0], 2 if inner else 4) + [(q, b) for q, b in zip(r, left)][1:-1]
            flat = np.array([(q * cos(b), q * sin(b)) for q, b in loop])
            rr = np.full(len(flat), .004)
            k = 4 if inner else 6
            rr[[0, k - 1]] = .0095
            rr[[k + 5, k + 5 + (1 if inner else 3)]] = .0045 if inner else .008
            flat = fillet(flat, rr, step=.02)
            out.append((np.hypot(*flat.T), np.arctan2(flat[:, 1], flat[:, 0])))
    return out


CAST = {}


def casting():
    """Face, rolled edges and window walls of one wheel about the origin, made once."""
    if CAST:
        return CAST
    chart = lambda q: np.stack([q[:, 1], q[:, 2]], -1)
    # columns that run down the middle and the edges of every spoke, so that the crown shades evenly
    rs = np.array([.0295, .040, .056, .072, .088, .106, .126, .147, .168, .188, .204, .2140, .2220, .2290])
    cols = []
    for r in rs:
        q = np.clip(r, .0735, .2115)
        o, h = np.radians(OPEN(q)), HALF(q) / q
        c = np.array([-o - h, -o, -o + h, 0, o - h, o, o + h, pi / 5])
        even = np.radians(np.arange(-27, 37, 9.))
        c = even + (c - even) * smooth(.050, .078, r)
        cols.append((np.arange(5)[:, None] * 2 * pi / 5 + c).ravel())
    n = 40
    p, m = polar(rs[:, None], np.array(cols))
    p, m = p.reshape(-1, 3), m.reshape(-1, 3)
    q = np.array([(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rs) - 1) for i in range(n)])
    base = p, m, q
    ring = lambda r, k: Line(*polar(np.full(k, r), np.linspace(0, 2 * pi, k + 1)[:-1]), True)
    holes = [Line(*polar(*w), True).simplified(.00022, .045) for w in windows()]
    nuts = []
    for i in range(5):
        c = 2 * pi * i / 5
        t = np.linspace(0, 2 * pi, 11)[:-1]
        y, z = .0505 * cos(c) + .0118 * np.cos(t), .0505 * sin(c) + .0118 * np.sin(t)
        nuts.append(Line(*polar(np.hypot(y, z), np.arctan2(z, y)), True))
    loops = orient([ring(.2288, 48), ring(.0300, 20), *holes, *nuts], chart, base)
    pos, nrm, f = region(base, loops, chart, margin=.30)
    # crown the spokes: across its width each is a shallow arc
    flat = [chart(l.p) for l in loops[2:12]]
    high, wide = .0017, .0094
    fade = lambda r: smooth(.058, .084, r) * smooth(.2235, .206, r)
    rise = lambda uv: high * (1 - (1 - np.minimum(clearance(uv, flat) / wide, 1)) ** 2) * fade(np.hypot(*uv.T))
    uv = chart(pos)
    h = 4e-4
    up = rise(uv)
    dy, dz = ((rise(uv + d) - rise(uv - d)) / (2 * h) for d in ((h, 0), (0, h)))
    normal = unit(np.stack([np.ones(len(uv)), nrm[:, 1] / nrm[:, 0] - dy, nrm[:, 2] / nrm[:, 0] - dz], 1))
    pos = pos + np.stack([up, 0 * up, 0 * up], 1)
    k = len(loops[0]) + len(loops[1])
    for l in loops[2:12]:                      # on an edge the arc is steepest, and slopes one way
        l.n = unit(l.n - 2 * high / wide * fade(np.hypot(*chart(l.p).T))[:, None] * l.left())
        normal[k:k + len(l)] = l.n
        k += len(l)
    CAST['face'] = pos, normal, f
    rolls, walls = [], []
    for l, deep in [(l, .034) for l in loops[2:12]] + [(l, .013) for l in loops[12:]]:
        e, rr = -l.left(), .0030
        rows, nn = [l.p], [l.n]
        for t in (.5, 1.):
            b = t * pi / 2
            rows.append(l.p + rr * (sin(b) * e - (1 - cos(b)) * l.n))
            nn.append(cos(b) * l.n + sin(b) * e)
        rolls.append((np.vstack(rows), np.vstack(nn), strip(rows)))
        back = rows[-1] - np.array([deep, 0, 0]) + .0035 * -e * (deep > .02)
        walls.append((np.vstack([rows[-1], back]), np.vstack([e, e]), strip([rows[-1], back])))
    CAST['roll'], CAST['wall'] = rolls, walls
    return CAST


def wheel(g, name, pivot, n=52):
    """Drawn for the offside; the nearside is its mirror image."""
    g.node(name, pivot)
    p = np.array(pivot)
    tyre(g, p, n)
    c = casting()
    q, m, f = c['face']
    g.mesh('Cast', q + p, f, m)
    for q, m, f in c['roll']:
        g.mesh('Cast', q + p, f, m)
    for q, m, f in c['wall']:
        g.mesh('Pocket', q + p, f, m)
    # flange, read from the tyre inwards, then the barrel behind the spokes
    turn(g, 'Cast', p, [(.0940, .2362), (.0985, .2366), (.1003, .2352), (.0997, .2330), (.0966, .2312), (.0925, .2300), (dish(.2288), .2288)], n)
    turn(g, 'Barrel', p, [(dish(.2115) - .030, .2160), (.0200, .2060), (-.040, .2010), (-.100, .2090)], 40)
    # cap, ring and five nuts down their wells
    turn(g, 'Pocket', p, [(dish(.030), .0300), (dish(.030) - .006, .0292)], 24)
    turn(g, 'Gloss', p, [(.0530, .0292), (.0590, .0288), (.0632, .0262), (.0655, .0190), (.0664, .0090), (.0666, .0001)], 24)
    turn(g, 'Chrome', p, sharp([(.0560, .0300), (.0608, .0298), (.0614, .0289), (.0600, .0278)], 1), 24)
    for i in range(5):
        a = 2 * pi * i / 5
        w = p + (0, .0505 * cos(a), .0505 * sin(a))
        turn(g, 'Pocket', w, [(.0500, .0120), (.0480, .0001)], 10)
        turn(g, 'Steel', w, sharp([(.0480, .0086), (.0612, .0086), (.0626, .0070), (.0630, .0001)], 1), 6)
    a = 2 * pi * .5 / 5
    fr = np.array([(cos(.5), -sin(.5) * cos(a), -sin(.5) * sin(a)), (0, -sin(a), cos(a)), (sin(.5), cos(.5) * cos(a), cos(.5) * sin(a))])
    turn(g, 'Seal', p + (.074, .2030 * cos(a), .2030 * sin(a)), sharp([(0, .0046), (.016, .0040), (.017, .0036), (.027, .0036), (.0272, .0001)], 1, 3), 8, frame=fr)
    # ventilated disc: hub bell, swept face and the slot between its two plates
    turn(g, 'Disc', p, sharp([(.0060, .1580), (.0145, .1580), (.0145, .0905), (.0195, .0880), (.0400, .0845), (.0420, .0600)], 0, 1, 2), 44)
    turn(g, 'Pocket', p, [(-.0060, .1570), (.0060, .1570)], 44)
    turn(g, 'Disc', p, [(-.0145, .0900), (-.0145, .1580), (-.0060, .1580)], 44)
    turn(g, 'Pocket', p, [(.0420, .0700), (.0420, .0001)], 20)


def carrier(g, name, pivot, back):
    """Caliper and upright. In front these hang from a node of their own, so they steer but do not spin."""
    g.node(name, pivot)
    p = np.array(pivot)
    t = np.linspace(-.50, .50, 9) + (0 if back else pi)
    rows = []
    for r, x in ((.102, .0215), (.102, .0430), (.110, .0485), (.150, .0490), (.164, .0440), (.170, .0200), (.170, -.020), (.160, -.052), (.102, -.052)):
        rows.append([(x, r * sin(a), r * cos(a)) for a in t])
    rows = np.array(rows) + p
    g.grid('Caliper', rows, flip=False)
    for end in (0, -1):
        loop = rows[:, end]
        g.mesh('Caliper', loop, [(0, i, i + 1) if end else (0, i + 1, i) for i in range(1, len(loop) - 1)])
    s = 1 if back else -1
    for a in (-.30, .30):          # the two sliders
        q = p + (.0480, .136 * sin(a), .136 * cos(a) * s)
        turn(g, 'Steel', q, sharp([(0, .0120), (.0035, .0112), (.0040, .0090), (.0030, .0001)], 1), 10)
    # upright, lower arm end and drive shaft behind the disc
    g.tube('Liner', [p + (-.040, .150, 0), p + (-.075, .050, 0), p + (-.070, -.110, 0)], .030, 6)
    g.tube('Steel', [p + (-.030, 0, 0), p + (-.330, .010, 0)], .016, 8)


def housing(g, z, inner):
    """Arch liner with inner wall. Front ones leave room for full lock."""
    p = np.array((0, .36, z))
    a = np.radians(99)
    prof = [(.925, .3985), (.900, .4055), (.780, .4100), (inner, .4100), (inner, .30), (inner, .0001)]
    turn(g, 'Liner', p, prof, 36, a0=-a, a1=a)
