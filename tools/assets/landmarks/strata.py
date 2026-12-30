"""Strata SE1, Walworth Road. BFLS, 2010. 147 to 148 m, 43 storeys, three 9 m wind turbines in its crown.

Plan by the map (w37726480): a leaf with a flat, slightly bowed south face and two curved sides that meet at a notch in the north.
The crown after a photograph of December 2012 (Commons 27909418) and the laser (131 m twelve metres in from the south face, 135 at
four, 146 at its east corner): a dark hood that sags between two spiked corners and falls away to a rounded nose at about 107 m,
with the three ducts through it. White strips jog sideways every few floors. Above a slope from about 80 m at the nose to 105 m near
the west corner the cladding is black, all but the last strips by the corners. Foot, shops and the pavilion beside it (w89213802, 17.7 m by the laser) after
panoramas of August 2023 and April 2025. The turbines hardly ever turn, and so they stand still.
"""
from elephant import *

X0, Z0 = 2034., 1176.
site = Site('strata', 'Strata SE1', **spot(X0, Z0), y=3.7, radius=45, replaces=['w37726480', 'w89213802'])
at = At(X0, Z0)
WEST = np.array(at((2038.5, 1157.0), (2033.0, 1159.8), (2029.3, 1162.2), (2025.6, 1165.4), (2023.0, 1168.4), (2021.5, 1170.8), (2020.2, 1172.8), (2019.0, 1175.3), (2017.8, 1178.6), (2016.7, 1182.4), (2016.3, 1185.6)), float)
SOUTH = np.array(at((2016.3, 1185.6), (2020.6, 1186.9), (2024.6, 1188.4), (2028.8, 1189.5), (2032.8, 1190.6), (2036.3, 1191.3), (2040.7, 1191.9), (2045.5, 1192.2), (2050.9, 1192.5)), float)
EAST = np.array(at((2050.9, 1192.5), (2051.8, 1189.3), (2052.3, 1185.9), (2052.6, 1182.0), (2051.9, 1178.2), (2051.3, 1174.2), (2050.4, 1170.6), (2048.5, 1166.2), (2045.6, 1161.9), (2041.9, 1157.9)), float)
W0, E0 = SOUTH[0], SOUTH[-1]; ALONG = unit(E0 - W0); BACK = np.array([-ALONG[1], ALONG[0]])    # BACK points north, away from the south face
FL, FOOT = 3.05, 4.6                                                                            # storey, underside of the cladding
WHITE, BLACK, METAL = '#d9dde0', '#1d2126', '#181b20'
HS, HZ = [0, 1, 2.5, 5, 9, 14, 20, 25, 29, 32, 34, 36], [147, 144.5, 141, 137.5, 134.2, 131, 127, 122.5, 117, 111.5, 107, 104]
SAG = 4.
depth = lambda p: float((np.asarray(p, float)[:2] - W0) @ BACK)


def hood(s, u):
    """Height of the hood s metres behind the south face, u from 0 to 1 across it."""
    return np.interp(s, HS, HZ) - SAG * np.exp(-(np.maximum(s, 0) / 6.) ** 2) * 4 * u * (1 - u)


def walk(path, n):
    """n equal steps along a polyline: n + 1 points."""
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(path, axis=0).T))]); t = np.linspace(0, d[-1], n + 1)
    return np.column_stack([np.interp(t, d, path[:, i]) for i in (0, 1)])


def pattern(n, seed):
    """Material of each column and floor: groups of four columns, white white glass dark, that jog one column at some floors."""
    rng = random.Random(seed); out = np.zeros((n, 50), int)
    for g in range(-1, n // 4 + 1):
        f, jog = 0, rng.random() < .5
        while f < 50:
            run = rng.choice((3, 4, 5, 6, 7, 9))
            for q in range(f, min(50, f + run)):
                for c in range(4):
                    i = g * 4 + c + jog
                    if 0 <= i < n: out[i, q] = (0, 0, 1, 2)[c]
            f += run; jog = not jog
    return out


def skin(k, path, n, seed, top, border, foot):
    """One side of the tower: columns of cladding from foot(i) to top(i), black above border(i)."""
    n = n if k.lod < 2 else n // 2; P = walk(path, n); M = pattern(n if k.lod < 2 else n, seed); air = k.pick(.09, .1, .14)
    q = {'white': [], 'black': [], 'frame': []}
    for i in range(n):
        a, b = P[i], P[i + 1]; o = np.array([b[1] - a[1], -(b[0] - a[0])]); o = o / np.hypot(*o); m = (a + b) / 2
        t0, t1, bd, z0 = top(a), top(b), border(i / n), foot(i / n)
        cell = lambda z, w, out: [(*(a + o * out), z), (*(b + o * out), z), (*(b + o * out), w), (*(a + o * out), w)]
        # dark sheet behind everything
        k._quads('iron-black', [[(*a, z0), (*b, z0), (*b, t1), (*a, t0)]]) if k.lod < 2 else k._quads('iron-black', [[(*a, z0), (*b, z0), (*b, t1), (*a, t0)]])
        f, runs = 0, []
        while FOOT + f * FL < max(t0, t1):
            g = f
            while FOOT + g * FL < max(t0, t1) and M[i, g] == M[i, f]: g += 1
            runs.append((M[i, f], max(z0, FOOT + f * FL), FOOT + g * FL)); f = g
        for mat, lo, hi in runs:
            hi_a, hi_b = min(hi, t0), min(hi, t1)
            if min(hi_a, hi_b) - lo < .4: continue
            if mat == 0:
                split = min(max(bd, lo), min(hi_a, hi_b))
                for tone, u, va, vb in (('white', lo, min(split, hi_a), min(split, hi_b)), ('black', split, hi_a, hi_b)):
                    if min(va, vb) - u < .25: continue
                    front = [(*(a + o * air), u), (*(b + o * air), u), (*(b + o * air), vb), (*(a + o * air), va)]; q[tone].append(front)
                    if k.lod == 0: q[tone] += [[(*a, u), (*(a + o * air), u), (*(a + o * air), va), (*a, va)], [(*(b + o * air), u), (*b, u), (*b, vb), (*(b + o * air), vb)], [(*b, u), (*(b + o * air), u), (*(a + o * air), u), (*a, u)]]
            elif mat == 1:
                step = k.pick(1, 1, 3); e = (b - a) * .04; z = lo + .28
                while z < min(hi_a, hi_b) - .6:
                    w = min(z + step * FL - .34, min(hi_a, hi_b)); k._ids += 1; r = a + e + o * (k.air + .01), b - e + o * (k.air + .01)
                    k._quads('glass-curtain', [[(*r[0], z), (*r[1], z), (*r[1], w), (*r[0], w)]]); z += step * FL
        if k.lod == 0:    # joints between the sheets, three floors apart, just darker lines
            for z in np.arange(FOOT + 3 * FL, min(t0, t1), 3 * FL): q['frame'].append(cell(z - .03, z + .03, air + .013))
    with k.tint(WHITE): k._quads('paint', q['white'])
    with k.tint(BLACK): k._quads('paint', q['black'])
    if q['frame']:
        with k.tint('#5b6167'): k._quads('paint', q['frame'])


def crown(k):
    """The hood over the plan, with three round ducts from the south face up through its slope."""
    rows = k.pick(26, 12, 7); smax = depth(WEST[0]); S = np.concatenate([[0, 1.2, 2.5, 4, 6, 8.5, 10.8] if k.lod < 2 else [0, 3, 10.8], np.linspace(10.8, smax, rows)[1:]])
    def side(path):    # point of a side at a given depth
        d = np.array([depth(p) for p in path]); i = np.argsort(d); return lambda s: np.array([np.interp(s, d[i], path[i, 0]), np.interp(s, d[i], path[i, 1])])
    L, R = side(WEST), side(EAST)
    sp = walk(SOUTH, 24); sd = np.linspace(0, 1, 25)
    def bow(u): return np.array([np.interp(u, sd, sp[:, 0]), np.interp(u, sd, sp[:, 1])]) - (W0 * (1 - u) + E0 * u)    # the south face bulges a metre and a half
    def P(s, u): p = L(s) * (1 - u) + R(s) * u + bow(u) * max(0., 1 - s / 3); return (*p, hood(s, u))
    def normal(s, u):
        a, b = np.subtract(P(s, min(1, u + .01)), P(s, max(0, u - .01))), np.subtract(P(s + .15, u), P(max(0, s - .15), u)); return unit(np.cross(a, b))
    CZ, RAD, U = 137.4, 4.35, (.19, .5, .81); wide = float(np.hypot(*(E0 - W0)))
    ring = k.pick(30, 16, 9)
    def cut(uc):    # where a duct comes out on the slope: (u, s) pairs, and the same angles on the south face
        out = []
        for t in np.arange(ring) * 2 * pi / ring:
            u = uc + RAD * cos(t) / wide; z = CZ + RAD * sin(t); g = np.linspace(0, 14, 400); s = float(np.interp(-z, -hood(g, u), g)); out.append((u, s, z))
        return out
    # the slope with the holes, in three pieces so that the triangles stay fat
    with k.tint(METAL):
        for (u0, u1), uc in zip(((0, .345), (.345, .655), (.655, 1.)), U):
            h = cut(uc); e = [(u0, s) for s in S if s <= 10.81]; outer = [(u, 0.) for u in np.linspace(u1, u0, 7)] + e[1:] + [(u, 10.8) for u in np.linspace(u0, u1, 5)][1:-1] + [(u1, s) for s in S[::-1] if .01 < s <= 10.81]
            rings = [np.array([(u * 36, s) for u, s in outer]), np.array([(u * 36, s) for u, s, _ in h])]
            pts = np.vstack(rings); tri = tess([ccw(rings[0]), ccw(rings[1], -1)]); allp = np.vstack([ccw(rings[0]), ccw(rings[1], -1)])
            k._emit('paint', [P(s, u / 36) for u, s in allp], tri, [normal(s, u / 36) for u, s in allp], uv=allp)
        rest = [s for s in S if s >= 10.79]; k.grid('paint', [[P(s, u) for u in np.linspace(1, 0, k.pick(13, 7, 4))][::-1] for s in rest], angle=80)
    # rim of the hood: a smooth dark band 3 m deep along both sides
        for path, way in ((WEST, 1), (EAST, -1)):
            p = walk(path, k.pick(40, 20, 9)); o = mitres(p, False); hi = np.array([hood(depth(q), 0.) for q in p]); d = np.array([depth(q) for q in p]); deep = np.interp(d, [0, 6, 14, 30], [1.2, 2.0, 5.5, 7.5])
            k.grid('paint', [np.column_stack([p + o * .2, hi - deep]), np.column_stack([p + o * .2, hi - .3]), np.column_stack([p, hi])], angle=60); k.grid('paint', [np.column_stack([p, hi - deep]), np.column_stack([p + o * .2, hi - deep])], angle=60)
    # south face above the last floor
    s = walk(SOUTH, 24); d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(s, axis=0).T))]); d /= d[-1]; low = 131.
    sx = lambda u: np.array([np.interp(u, d, s[:, 0]), np.interp(u, d, s[:, 1])]); top = lambda u: float(hood(0., u)); n = -BACK
    for (u0, u1), uc in zip(((0, .345), (.345, .655), (.655, 1.)), U):
        g = np.linspace(u0, u1, 9); outer = [(u * 36, low) for u in g] + [(u * 36, top(u)) for u in g[::-1]]; h = [((uc + RAD * cos(t) / wide) * 36, CZ + RAD * sin(t)) for t in np.arange(ring) * 2 * pi / ring]
        allp = np.vstack([ccw(outer), ccw(h, -1)]); tri = tess([ccw(outer), ccw(h, -1)])
        with k.tint('#8f969c'): k._emit('paint', [(*sx(u / 36), z) for u, z in allp], tri, np.tile((*n, 0), (len(allp), 1)), uv=allp)
        # the duct itself, pale inside
        c = cut(uc); a = [(*sx(u), z) for u, _, z in c]; b = [P(s_, u) for u, s_, _ in c]
        with k.tint('#a9a79f'), k.shade(.8): k.grid('paint', [np.array(b + b[:1]), np.array(a + a[:1])], angle=80, flip=True)
        mid = np.array([*(sx(uc) + BACK * 1.7), CZ]); yaw = degrees(atan2(ALONG[1], ALONG[0]))
        with k.at(*mid, yaw=yaw):
            with k.tint('#c6c9cb'):
                k.lathe('paint', [(0, -.9), (.32, -.75), (.42, -.2), (.42, .9), (.25, 1.3), (0, 1.35)], n=k.pick(12, 6, 4)) if False else k.box('paint', (-.4, .4), (-.9, 1.1), (-.4, .4), skip='')
                for j in range(5):
                    with k.at(roll=j * 72. + 14): k.extrude('paint', [(-.2, .3), (.24, .3), (.34, 1.2), (.12, 4.05), (-.02, 4.05), (-.14, 1.4)], (-.07, .07), skip='')
                for x in (-1, 1): k.box('paint', (*sorted((x * .3, x * 4.3)),), (.5, .75), (-.12, .12), skip='')
    for p, inward in ((W0, 1), (E0, -1)):    # red lamps on both spikes
        q = p + ALONG * inward * .5 + BACK * .5
        with k.tint('#7d8489'): k.box('paint', (q[0] - .35, q[0] + .35), (q[1] - .35, q[1] + .35), (143., 147.4), skip='bottom')
        with k.tint('#d8291f'): k.box('screen', (q[0] - .3, q[0] + .3), (q[1] - .3, q[1] + .3), (147.4, 148.), skip='bottom')


def tower(k):
    smax = depth(WEST[0])
    def top(path, ends): return lambda p: float(np.interp(depth(p), HS, HZ)) - float(np.interp(depth(p), [0, 6, 14, 30], [1.0, 1.8, 5.2, 7.2]))
    # west side runs from the nose (0) to the west corner (1), the east side the other way about
    border = lambda t: 300. if t > .78 else 80 + 25 * t / .78
    foot = lambda t: 4.3 + 4.2 * max(0., 1 - t / .42) ** 1.6
    skin(k, WEST, 36, 5, top(WEST, 1), border, foot); skin(k, EAST, 36, 8, top(EAST, 0), lambda t: border(1 - t), lambda t: foot(1 - t))
    s = lambda p: 131.2
    skin(k, SOUTH, 32, 12, s, lambda t: 300., lambda t: 4.3)
    # the notch at the nose: glass from top to bottom between two black cheeks, set back a metre and a half
    a, b = EAST[-1], WEST[0]; m = (a + b) / 2; i = unit(np.array([0, 0]) - m); w = b - a; ca, cb = a + i * 1.6, b + i * 1.6; h = 98.
    with k.tint(BLACK): k.quad('paint', (*a, FOOT), (*ca, FOOT), (*ca, h), (*a, h)); k.quad('paint', (*cb, FOOT), (*b, FOOT), (*b, h), (*cb, h)); k.quad('paint', (*ca, FOOT), (*a, FOOT), (*a, h), (*ca, h)); k.quad('paint', (*b, FOOT), (*cb, FOOT), (*cb, h), (*b, h))
    with k.on(ca, cb):
        W = float(np.hypot(*w))
        for f in range(0, int((h - 8.5) / FL), k.pick(1, 1, 3)): z = 8.5 + f * FL; k._ids += 1; k.plate('glass-window', [(.1, z + .15), (W - .1, z + .15), (W - .1, z + k.pick(1, 1, 3) * FL - .15), (.1, z + k.pick(1, 1, 3) * FL - .15)], y=0, win=k._ids)
        k.box('iron-black', (0, W), (k.pick(.05, .06, .16), .3), (4, h), skip='back left right')
    with k.tint(METAL): k.poly('paint', [(*a, h), (*b, h), (*cb, h + 6), (*ca, h + 6)]); k.poly('paint', [(*ca, h + 6), (*cb, h + 6), (*WEST[0], 104.), (*EAST[-1], 104.)][::1])


def base(k):
    """Shops behind dark glass under the skirt, set back 60 cm."""
    ring = np.vstack([WEST[:-1], SOUTH[:-1], EAST]); inner = offset(ring, -.6); inner = ccw(inner)
    
    with k.shade(.25): k.sweep('concrete', inner, [(0, 0), (0, 1.75)], -1.5, caps=False)
    k.sweep('glass-shop', inner, [(0, 0), (0, 8.6)], .2, caps=False)
    if k.lod < 2:
        with k.piece() as p: k.box('iron-black', (-.05, .05), (-.08, 0), (.2, 8.6), skip='back top bottom')
        k.stamp(p, k.along(inner, 2.1))
    r = ccw(ring)
    k.floor('concrete', ring, z=8.7, down=True)
    # the lower edge of the cladding closes on the glass
    with k.tint(BLACK):
        for path, f in ((WEST, lambda t: 4.3 + 4.2 * max(0., 1 - t / .42) ** 1.6), (SOUTH, lambda t: 4.3), (EAST, lambda t: 4.3 + 4.2 * max(0., 1 - (1 - t) / .42) ** 1.6)):
            p = walk(path, k.pick(24, 12, 6)); n = len(p) - 1; o = mitres(p, False); z = np.array([f(i / n) for i in range(n + 1)])
            k.grid('paint', [np.column_stack([p - o * .6, z]), np.column_stack([p + o * .09, z])], angle=80)
    if k.lod == 0:    # an estate agent on the side of the junction
        p = walk(WEST - 0, 12); a, b = p[6], p[9]
        with k.on(a, b):
            with k.tint('#e8e8e4'): k.text('paint', 'Chase Evans', 2.6, 3.05, .62, proud=.05, y=.35)


def pavilion(k):
    """The little curved block beside the tower: white panels and black slots like its big brother, a dark hood that slopes, and on
    the flat side red neon behind black glass."""
    C = np.array(at((1999.0, 1169.3), (2002.3, 1171.1), (2005.7, 1174.2), (2008.6, 1178.0), (2010.9, 1182.1), (2012.2, 1186.8), (2012.4, 1191.3), (2012.0, 1194.3)), float)[::-1]    # anticlockwise: from the south end round to the tip
    A, B, D, E = (np.array(q) for q in at((1997.1, 1169.3), (1997.8, 1182.5), (2002.9, 1182.4), (2003.4, 1194.6)))
    n = k.pick(24, 24, 12); P = walk(C, n); t = np.linspace(0, 1, n + 1); white, high = 9.6 + 3.6 * t, 11.4 + 6.2 * t ** .9; o = mitres(P, False)
    col = lambda a, b: [np.column_stack([P, a]), np.column_stack([P, b])]
    with k.shade(.25): k.grid('concrete', [np.column_stack([P - o * .3, np.full(n + 1, -1.5)]), np.column_stack([P - o * .3, np.full(n + 1, .35)])], angle=60)
    k.grid('glass-shop', [np.column_stack([P - o * .3, np.full(n + 1, .3)]), np.column_stack([P - o * .3, np.full(n + 1, 3.5)])], angle=60)
    with k.tint(WHITE): k.grid('paint', [np.column_stack([P - o * .3, np.full(n + 1, 3.45)]), np.column_stack([P + o * .05, np.full(n + 1, 3.45)]), np.column_stack([P + o * .05, white])], angle=60)
    with k.tint(METAL): k.grid('paint', [np.column_stack([P + o * .05, white]), np.column_stack([P - o * .35, white]), np.column_stack([P - o * .35, high])], angle=40)
    rng = random.Random(3)
    for i in range(1, n - 1, k.pick(2, 2, 2)):    # slots of glass and black
        a, b = P[i] + o[i] * (.05 + k.air), P[i + 1] + o[i + 1] * (.05 + k.air); lo, hi = 4.6 + rng.random() * 1.8, white[i] - .5 - rng.random() * 2.0
        if (i // 2) % 2: k._ids += 1; k._quads('glass-window', [[(*a, lo), (*b, lo), (*b, hi), (*a, hi)]], win=k._ids)
        else:
            m = a + (b - a) * .55
            with k.tint(BLACK): k._quads('paint', [[(*a, lo), (*m, lo), (*m, hi), (*a, hi)]])
    if k.lod == 0:
        with k.tint('#5b6167'):
            for z in (6.4, 9.3): k.grid('paint', [np.column_stack([P + o * .064, np.minimum(np.full(n + 1, z), white)]), np.column_stack([P + o * .064, np.minimum(np.full(n + 1, z + .04), white)])], angle=60)
    ring = [tuple(q) for q in P] + [tuple(A), tuple(B), tuple(D), tuple(E)]; tops = list(high) + [17.6, 15.2, 15.2, 11.4]
    with k.tint(METAL):
        r = np.array(ring); k._emit('paint', np.column_stack([r - 0, tops]), tess([r]), np.tile((0, 0, 1.), (len(r), 1)), uv=r)
        for i in range(n, len(ring)):
            a, b = r[i], r[(i + 1) % len(r)]; za, zb = tops[i], tops[(i + 1) % len(r)]; k.quad('paint', (*a, -1.5), (*b, -1.5), (*b, zb), (*a, za))
    with k.on(A, B):
        w = float(np.hypot(*(B - A))); y = -k.air - .02
        k.plate('glass-curtain', [(.3, .4), (w - .3, .4), (w - .3, 14.6), (.3, 16.9)], y=y)
        if k.lod < 2:
            for x in np.linspace(.3, w - .3, 7): k.box('iron-black', (x - .04, x + .04), (y - .08, y), (.4, 14.5), skip='back')
            for z in (3.4, 6.6, 9.8, 13.): k.box('iron-black', (.3, w - .3), (y - .08, y), (z - .05, z + .05), skip='back')
        # the neon: one line that wanders up the wall
        q = [(9.6, 3.2), (9.0, 2.7), (8.6, 3.6), (9.2, 5.0), (8.6, 6.3), (9.4, 7.3), (8.8, 8.6), (9.6, 10.0), (9.0, 11.4), (7.6, 12.6), (5.6, 13.0), (4.2, 12.2), (3.6, 10.8), (3.0, 11.9)]
        for _ in range(k.pick(2, 1, 0)): q = [q[0]] + [v for a, b in zip(q, q[1:]) for v in (tuple(.75 * np.array(a) + .25 * np.array(b)), tuple(.25 * np.array(a) + .75 * np.array(b)))] + [q[-1]]
        with k.tint('#ff2a22'): k.tube('screen', [(a, y - .22, b) for a, b in q], k.pick(.075, .09, .16), n=k.pick(6, 4, 3))
        if k.lod == 0:
            with k.tint('#ff2a22'): k.text('screen', 'strata', 2.4, 14.0, .9, proud=.06, y=y - .1)
            with k.tint('#0f4a35'): k.box('paint', (.4, 2.6), (y - .16, y), (.5, 3.3), skip='back')
            with k.tint('#f2c81e'): k.lathe('paint', [(.55, 0), (.55, .05), (0, .05)], n=20) if False else k.extrude('paint', circle(.55, 20, 1.5, 2.3), (y - .2, y - .16))
            with k.tint('#ffffff'): k.text('paint', 'Foxtons', 1.5, .95, .36, proud=.02, y=y - .16)
    if k.lod == 0:
        a, b = P[n // 2 + 3], P[n // 2 + 7]
        with k.on(a, b):
            with k.tint('#f2f2ee'): k.text('paint', 'Foxtons', 2.2, 2.65, .55, proud=.05, y=.1)
            with k.tint('#e3bb1c'): k.extrude('paint', circle(.42, 18, .3, 2.85), (-.08, .1))


def build(k):
    with k.label('sides'): tower(k)
    with k.label('crown'): crown(k)
    with k.label('foot'): base(k)
    with k.label('pavilion'): pavilion(k)


export(site, build, 'Jogs of the strips follow the rhythm of the photographs, not each panel. [exempt laser: the black roof gave the laser almost no returns]')
