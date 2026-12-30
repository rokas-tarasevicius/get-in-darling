"""Westminster Abbey with the Jerusalem Chamber and the Westminster School column,
as seen in 2026. OSGB origin near the crossing, 4.74 m OD. Plan from OSM w364313092
and its parts, turned 3.75 degrees clockwise. In the abbey's own frame (axis of the
nave = y 0) the clerestory walls stand at +-6.65, the aisles at 13.1, the buttresses
at 16.3, the west towers at x -76.85..-64.05 and y 3.8..16.6.

Heights from J. P. Neale's measured elevation of the north side (1818, 200 ft bar)
against the 1 m laser: aisle parapet 23, clerestory parapet 34.3, ridge 42, tower
strings 11.3 16.2 22.3 34 40 43.2 50.9 58.4, tower parapet 62, pinnacles 69.4.
North transept: porch 10.7, gallery 17.4-21, rose centre 26.8, gable 43.5, pinnacles
47.2 and 43.9. Colours, sculpture and doors from photographs of 2015-2024.
"""
from lib import *

site = Site('westminster-abbey', 'Westminster Abbey', 530079, 179491, replaces=['w364313092', 'w364238694', 'w1149973675', 'w363961396', 'w979748251', 'w1523801173'], radius=95)
P, B, L, G, D, M = 'stone-portland', 'stone-bath', 'lead', 'glass-window', 'stone-dark', 'iron-black'
LOW, SIDES = -2.4, (-1, 1)
YAW, AX, AY = -3.75, .051, .778
LV = [0]     # the level being drawn, for helpers without a kit


def bx(k, mat, x, w, y0, y1, z0, z1, skip='bottom', bevel=0.):
    k.box(mat, (x - w / 2, x + w / 2), (y0, y1), (z0, z1), skip=skip, bevel=bevel)


def band(k, path, z, h, out, closed=True):
    """A string course: two sloping faces are enough at this size."""
    if k.shows(out * (1 if k.lod == 0 else .6)): k.sweep(P, path, [(0, z), (out, z + h * .35), (out, z + h * .6), (0, z + h)] if out > .3 and k.lod == 0 else [(0, z), (out, z + h * .45), (0, z + h)], closed=closed, caps=False)


# ---------------------------------------------------------------- Gothic windows

def crown(w, rise):
    a = w / 2; R = (a * a + rise * rise) / (2 * rise) if rise < a else (a * a + rise * rise) / (2 * a)
    return lambda x: sqrt(max(0., R * R - (abs(x) + R - a) ** 2))


def dark(dice=random.Random(3)):
    """A number for a window that stays unlit, never the same twice."""
    return .4 + .58 * dice.random()


def gothic(x, z, w, h, rise=None, fill=G, lit=1., reveal=.55, hood=0, **kw):
    return Window(x, z, w, h, 'pointed', rise if rise else .87 * w, reveal=reveal, fill=fill, frame=None, bars=(1, 1), surround=0 if LV[0] else .2, proud=.1, hood=0 if LV[0] else hood,
                  lit=dark() if lit == 1 else lit, **kw)


def ring(x, z, r, n=12):
    return [(x + r * cos(2 * pi * i / n), z + r * sin(2 * pi * i / n)) for i in range(n)]


def foil(x, z, r, leaves=4, n=2):
    """Outline of a foiled circle, anticlockwise."""
    q = []
    for i in range(leaves):
        a = 2 * pi * i / leaves + pi / 2; c = r * .52
        for t in np.linspace(-1.75, 1.75, n * 2 if n < 3 else 5):
            q.append((x + c * cos(a) + r * .48 * cos(a + t), z + c * sin(a) + r * .48 * sin(a + t)))
    return q


BAR = [(-.07, 0), (-.05, .13), (.05, .13), (.07, 0)]


def tracery(k, o, lights, tiers=(), kind='perp', mat=P, y=None):
    """Stone bars in an opening made by `gothic`. kind: perp (upright panels) or geo (lights under foiled circles)."""
    if k.lod == 2: return
    y = o.reveal if y is None else y; f = crown(o.w, o.rise); spring = o.z + o.h - o.rise; p = o.w / lights; t = .065 if k.lod == 0 else .1
    for i in range(1, lights):
        x = o.x - o.w / 2 + p * i
        top = spring + f(x - o.x) - .05 if kind == 'perp' else spring + (p * .55 if lights > 2 else p * .35)
        k.box(mat, (x - t, x + t), (y - .15, y), (o.z, top), skip='back top bottom left right' if k.lod else 'back top bottom')
    for z in tiers if k.lod == 0 else tiers[1:2]: k.box(mat, (o.x - o.w / 2, o.x + o.w / 2), (y - .14, y), (z - .07, z + .07), skip='back left right')
    if k.lod: return
    heads = [spring - .15] + [z - p * .75 for z in tiers]
    if kind == 'geo': heads = [spring - .1]
    for z in heads:
        for i in range(lights):
            c = o.x - o.w / 2 + p * (i + .5)
            if kind == 'perp' and z + p * .8 > spring + f(abs(c - o.x) + p / 2) and z >= spring - .2: continue
            k.trim(mat, [(c + a, z + b) for a, b in head_curve(p, 'pointed', p * .72, 3)[0]], BAR, y, caps=False)
    if kind == 'geo':
        r = o.w * (.24 if lights < 4 else .27); c = spring + o.rise - r * 1.42
        k.trim(mat, ring(o.x, c, r, 14), BAR, y, closed=True); k.trim(mat, foil(o.x, c, r * .92, 4 if lights < 4 else 6, 3), [(-.05, 0), (-.05, .1), (.05, .1), (.05, 0)], y, closed=True)


def panels(k, x0, x1, z0, z1, n, y=0., head=True, crock=True, t=.08, out=.13):
    """Blind upright panelling between two strings: ribs, pointed heads, crocketed gablets over them."""
    if k.lod == 2: return
    p = (x1 - x0) / n
    if k.lod == 0:
        with k.shade(.62): k.plate(P, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, z0), y=y - k.air)
    if k.lod:
        if z1 - z0 > 1.5:
            with k.shade(.62): k.plate(P, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, z0), y=y - k.air)
        return
    for i in range(n + 1): k.box(P, (x0 + p * i - t, x0 + p * i + t), (y - out, y), (z0, z1), skip='back top bottom')
    if not head: return
    for i in range(n):
        c = x0 + p * (i + .5)
        k.trim(P, [(c + a, z1 - p * 1.05 + b) for a, b in head_curve(p, 'pointed', p * .8, 3)[0]], [(-.06, 0), (-.05, out), (.05, out), (.06, 0)], y, caps=False)
        if crock:
            k.extrude(P, [(c - p * .3, z1 - p * .25), (c + p * .3, z1 - p * .25), (c, z1 + p * .55)], (y - out * 1.25, y))
            k.box(P, (c - .05, c + .05), (y - out * 1.3, y), (z1 + p * .3, z1 + p * .85), skip='back')


def niche(k, x, z, w, h, y=0., statue=True):
    """Canopied niche with a figure."""
    if k.lod == 2: return
    with k.shade(.32): k.plate(P, arch(w, h, 'pointed', n=3, x=x, z=z), y=y - k.air)
    if k.lod:
        return
    k.extrude(P, [(x - w * .62, z + h * .8), (x + w * .62, z + h * .8), (x, z + h * 1.32)], (y - .3, y))
    for s in SIDES: k.box(P, (x + s * w * .6 - .06, x + s * w * .6 + .06), (y - .24, y), (z - .1, z + h * .95), skip='back')
    bx(k, P, x, w * 1.05, y - .36, y, z - .32, z, skip='back')
    if statue: figure(k, P, x, y - .16, z, h * .8, w * .3)


def figure(k, mat, x, y, z, h, r):
    k.lathe(mat, [(r, 0), (r * .8, h * .3), (r * .95, h * .62), (r * .85, h * .76), (r * .32, h * .84), (r * .36, h * .93), (0, h)], x, y, z, n=k.pick(7, 5, 4))


def battlement(k, path, z, h=1.25, closed=False, mat=P, t=.42, gap=1.5):
    """Embattled parapet along a plan path, its wall `t` thick inside the path."""
    p = np.asarray(path, float)
    pts = list(range(len(p))) if closed else list(range(len(p) - 1))
    for i in pts:
        a, b = p[i], p[(i + 1) % len(p)]; w = float(np.hypot(*(b - a)))
        if w < .5: continue
        with k.on(a, b):
            k.box(mat, (0, w), (0, t), (z, z + h * (.55 if k.lod < 2 else .8)), skip='bottom left right')
            if k.lod < 2:
                n = max(1, round(w / gap / (2 if k.lod == 0 else 3))); s = w / n
                for j in range(n): k.box(mat, (s * (j + .24), s * (j + .76)), (0, t), (z + h * .54, z + h), skip='bottom' if k.lod == 0 else 'bottom left right')
            if k.lod == 0: k.box(mat, (0, w), (-.12, .0), (z - .12, z + .06), skip='left right back')


# ---------------------------------------------------------------- the west towers

def notch(h, b, d):
    """Square of half width h whose sides step back d between corner piers b wide."""
    side = [(-h, -h), (-h + b, -h), (-h + b, -h + d), (h - b, -h + d), (h - b, -h)]; q = []
    for t in range(4):
        c, s = ((1, 0), (0, 1), (-1, 0), (0, -1))[t]
        q += [(x * c - y * s, x * s + y * c) for x, y in side]
    return q


def tower_far(k, clock_on, seen):
    lo, up = rect(12.8, 12.8, 0, -6.4), rect(11.9, 11.9, 0, -5.95)
    k.prism(P, lo, (LOW, 34), skip='bottom'); k.prism(P, up, (34, 59), skip='bottom'); k.sweep(P, up, [(0, 58.2), (.5, 58.8), (.15, 61), (-.3, 61)]); k.sweep(P, lo, [(0, 32), (.6, 32.6), (.3, 34), (0, 34)])
    band(k, up, 43, .7, .5)
    for a in SIDES:
        for b in SIDES: k.box(P, (a * 4.7 - 1.2, a * 4.7 + 1.2), (b * 4.7 - 1.2, b * 4.7 + 1.2), (60.5, 62.2), skip='bottom'); k.lathe(P, [(1.15, 62.1), (0, 69.3)], a * 4.7, b * 4.7, n=4)
    for j in range(4):
        with k.at(yaw=90 * j):
            with k.shade(.3): k.plate(D, arch(3.4, 9.3, 'pointed', 3, 2, 0, 44.4), y=-6.1)
            if j not in seen: continue
            for x in SIDES:
                with k.shade(.55): k.plate(P, rect(.35, 28, x * 2, 4), y=-6.52)
            with k.shade(.33): k.plate(D, arch(2.7, 7.6, 'pointed', None, 2, 0, 22.9), y=-6.52); k.plate(D, arch(2.4, 6.4, 'pointed', None, 2, 0, 6.5), y=-6.52)
            with k.shade(.28 if clock_on else .5): k.plate(M if clock_on else P, ring(0, 37.1, 2.3 if clock_on else 1.6, 10), y=-6.08)
            if clock_on:
                with k.shade(.9): k.trim('gilt', ring(0, 37.1, 2.1, 10), [(-.2, .25), (.2, .25)], y=-5.95, closed=True)


def tower(k, clock_on, seen=(3, 2, 0)):
    """Sides: 0 south, 1 east, 2 north, 3 west; `seen` are drawn in full. Hawksmoor's stages above 34 m."""
    lo, up = notch(6.4, 4.35, 1.25), notch(5.95, 3.3, .7)
    if k.lod < 2:
        for i, w in k.edges(offset(lo, .32)): k.wall(P, [(0, LOW), (w, LOW), (w, 3.9), (0, 3.9)])
        k.moulding(P, lo, 3.75, .5, .42, 'plinth')
    else: k.prism(P, lo, (LOW, 4), skip='bottom top')
    def stage(body, z0, z1, openings):
        for i, w in k.edges(body):
            j, part = divmod(i, 5); o = openings(j, w) if part == 2 else []
            k.wall(P, [(0, z0), (w, z0), (w, z1), (0, z1)], o)
    def w_low(j, w):
        if j not in seen: return []
        return [gothic(w / 2, 6.5, 2.7, 6.6, fill=M, reveal=.5, sooty=.5), gothic(w / 2, 22.9, 2.9, 7.7, fill=M, reveal=.6, sooty=.32)] if k.lod < 2 else [gothic(w / 2, 6.5, 2.7, 6.6, fill=M, sooty=.4), gothic(w / 2, 22.9, 2.9, 7.7, fill=M, sooty=.32)]
    def w_top(j, w): return [gothic(w / 2, 44.4, 3.5, 9.3, rise=3.1, fill=M, reveal=.75, sooty=.24)]
    stage(lo, 3.9, 32.2, w_low)
    stage(up, 34, 43.2, lambda j, w: [])
    stage(up, 43.2, 58.4, w_top)
    k.floor(L, lo, z=33.9); k.floor(L, up, z=59)
    for z, h, out in ((11.2, .4, .22), (16.1, .4, .25), (22.2, .4, .25), (27.4, .26, .14)): band(k, lo, z, h, out)
    k.sweep(P, lo, [(0, 32), (.2, 32.05), (.55, 32.55), (.62, 32.75), (.3, 32.85), (.3, 34.05), (-.3, 34.05)] if k.lod < 2 else [(0, 32), (.55, 32.6), (.3, 34.05), (-.3, 34.05)])
    for z, h, out in ((39.8, .5, .32), (43, .6, .45), (50.7, .4, .28)): band(k, up, z, h, out)
    k.sweep(P, up, [(0, 58.1), (.45, 58.6), (.5, 58.9), (.15, 59.1), (.15, 60.6), (.28, 60.75), (.28, 61), (-.25, 61), (-.25, 59)] if k.lod < 2 else [(0, 58.1), (.5, 58.8), (.15, 61), (-.25, 61), (-.25, 59)])
    for a in SIDES:
        for b in SIDES:
            x, y = a * 4.6, b * 4.6
            k.box(P, (x - 1.25, x + 1.25), (y - 1.25, y + 1.25), (60.9, 62.1), skip='bottom')
            if k.lod == 2: k.lathe(P, [(1.1, 62), (0, 69.3)], x, y, n=4); continue
            k.box(P, (x - .95, x + .95), (y - .95, y + .95), (62.1, 63.3), skip='bottom')
            if k.lod == 0:
                for t in range(4):
                    with k.at(x, y, yaw=90 * t): k.extrude(P, [(-.95, 62.9), (.95, 62.9), (0, 64.6)], (-1.08, -.2))
            k.spire(P, .78, 5.9, x, y, 63.2, sides=k.pick(8, 4, 4), crockets=P if k.lod == 0 else None, spacing=1.4, size=.28, tip=.07)
            k.lathe(P, [(.07, 69), (.24, 69.12), (.1, 69.3), (0, 69.7)], x, y, n=k.pick(6, 4, 4))
    fine = seen if k.lod == 0 else seen
    if k.lod < 2:
        with k.piece() as low:      # one corner pier's face, 4.35 m wide
            with k.at(y=0):
                panels(k, .45, 3.9, 6.1, 10.7, 3, crock=False); panels(k, .3, 4.05, 11.7, 15.9, 3, head=False)
                panels(k, .3, 4.05, 16.7, 20.8, 3); panels(k, .3, 4.05, 22.8, 27.2, 3, head=False); panels(k, .3, 4.05, 27.8, 30.8, 3)
                panels(k, .1, 4.25, 32.95, 33.95, 9, y=-.3, head=False, t=.05, out=.06)
        with k.piece() as high:     # 3.3 m wide
            for z0, z1 in ((34.6, 39.3), (44, 50.4), (51.4, 57.7)):
                with k.shade(.6): k.plate(P, rect(1.7, z1 - z0, 1.65, z0), y=-k.air)
                k.box(P, (1.15, 2.15), (-.07, 0), (z0 + .35, z1 - 1.1), skip='back')
                if k.lod == 0: k.trim(P, [(.8, z0), (.8, z1 - 1), *[(1.65 - a, z1 - 1 + b) for a, b in head_curve(1.7, 'pointed', 1, 3)[0][1:-1]], (2.5, z1 - 1), (2.5, z0)][::-1], [(-.09, 0), (-.09, .12), (.09, .12), (.09, 0)], caps=False)
                else:
                    for x in (.8, 2.5): k.box(P, (x - .1, x + .1), (-.12, 0), (z0, z1), skip='back')
            panels(k, .1, 3.2, 59.2, 60.5, 6, y=-.15, head=False, t=.05, out=.06)
        for j in seen + ((1,) if 1 not in seen else ()):
            for face, piece in ((lo, low), (up, high)):
                if face is lo and j not in seen: continue
                n = len(face)
                for e in (j * 5, j * 5 + 4):
                    with k.on(face[e], face[(e + 1) % n]): k.stamp(piece, [(0, 0, 0)])
    for j in range(4):
        e = j * 5 + 2
        if j in seen:
            with k.on(lo[e], lo[e + 1]):
                w = float(np.hypot(*(np.subtract(lo[e + 1], lo[e]))))
                a = gothic(w / 2, 6.5, 2.7, 6.6, reveal=.5); b = gothic(w / 2, 22.9, 2.9, 7.7, reveal=.6)
                tracery(k, a, 2, (), 'geo'); tracery(k, b, 3, (26.4,), 'perp')
                if k.lod == 0:
                    louvres(k, b, 23, 27.8, .6)
                    for s in SIDES: k.tube(P, [(w / 2 + s * 1.75, -.08, 9.6), (w / 2 + s * 1.2, -.1, 13.3), (w / 2, -.12, 15.9)], .1, n=5)
                # quatrefoils over a pierced band
                if k.lod < 2:
                    with k.shade(.42): k.plate(P, arch(w - .5, 4.5, 'pointed', 2.4, 4, w / 2, 17.4), y=-k.air)
                    for x, z, r in ((w / 2, 20.3, .92), (w / 2 - .82, 18.65, .8), (w / 2 + .82, 18.65, .8)):
                        if k.lod == 0: k.trim(P, foil(x, z, r, 4, 3), [(-.09, 0), (-.07, .2), (.07, .2), (.09, 0)], closed=True)
                    k.trim(P, [(w / 2 + a, 17.4 + 2.1 + b) for a, b in head_curve(w - .5, 'pointed', 2.4, k.pick(5, 2, 1))[0]], [(-.12, 0), (-.1, .26), (.1, .26), (.12, 0)], caps=False)
                    panels(k, .15, w - .15, 16.6, 17.4, 5, head=False, t=.06)
        with k.on(up[e], up[e + 1]):
            w = float(np.hypot(*(np.subtract(up[e + 1], up[e])))); c = w / 2
            o = gothic(c, 44.4, 3.5, 9.3, rise=3.1, reveal=.75)
            tracery(k, o, 3, (48.9,), 'perp')
            if k.lod == 0:
                louvres(k, o, 44.5, 51.9, .75)
                hood = [(c + 2.15, 50), (c + 2.1, 51.6), (c + 1.5, 53.3), (c + .55, 54.6), (c, 56.3), (c - .55, 54.6), (c - 1.5, 53.3), (c - 2.1, 51.6), (c - 2.15, 50)]
                k.trim(P, hood, [(0, 0), (0, .28), (.3, .2), (.3, 0)])
                k.lathe(P, [(.3, 0), (.42, .3), (.2, .6), (0, 1)], c, -.15, 56.1, n=6)
                panels(k, .1, c - 1, 54.6, 57.6, 2); panels(k, c + 1, w - .1, 54.6, 57.6, 2)
            if k.lod < 2:
                # the cartouche under a broken curved pediment
                k.trim(P, [(c + 2.3, 40.5), (c + 1.3, 41.5), (c, 41.9), (c - 1.3, 41.5), (c - 2.3, 40.5)], [(0, 0), (0, .55), (.28, .7), (.36, 0)])
                k.ball(P, .72, c, -.2, 40.9, n=k.pick(8, 5, 4));
                if k.lod == 0:
                    for s in SIDES: k.ball(P, .42, c + s * .95, -.2, 40.6, n=6); k.box(P, (c + s * 2.05 - .25, c + s * 2.05 + .25), (-.6, 0), (39.3, 40.6), skip='back')
                    with k.shade(.5): k.plate(P, rect(w - .4, 1, c, 42), y=-k.air)
                    for i in range(7): k.box(P, (c - 2.2 + i * .68, c - 1.9 + i * .68), (-.12, 0), (42.05, 42.95), skip='back')
            z = 37.1
            if clock_on and j in seen:
                with k.shade(.5): k.plate(M, ring(c, z, 2.32, k.pick(32, 16, 8)), y=-max(.1, k.air))
                with k.shade(.95):
                    k.trim('gilt', ring(c, z, 2.25, k.pick(32, 16, 8)), [(-.06, 0), (-.06, .16), (.12, .16), (.12, 0)], closed=True)
                    if k.lod < 2:
                        k.trim('gilt', ring(c, z, 1.5, k.pick(24, 12, 8)), [(-.04, 0), (-.04, .15), (.04, .15), (.04, 0)], closed=True)
                    if k.lod == 0:
                        for i, word in enumerate('XII I II III IV V VI VII VIII IX X XI'.split()):
                            a = radians(90 - 30 * i)
                            with k.at(c + 1.88 * cos(a), -.12, z + 1.88 * sin(a), roll=0): k.numeral('gilt', word, .5, proud=.03, weight=.2)
                        for i in range(12):
                            a = pi * i / 6; k.tube('gilt', [(c + .3 * cos(a), -.14, z + .3 * sin(a)), (c + 1.45 * cos(a), -.14, z + 1.45 * sin(a))], .035, n=4, caps=False)
                            k.trim('gilt', [(c + 1.2 * cos(a) + .22 * cos(t), z + 1.2 * sin(a) + .22 * sin(t)) for t in np.linspace(0, 2 * pi, 7)[:-1]], [(-.025, 0), (-.025, .13), (.025, .13), (.025, 0)], closed=True)
                if k.lod < 2:
                    with k.at(c, 0, z): k.hands(f'abbey{j}', 1.3, 2.0, 'gilt', y=-.2, gap=.07)
            elif j in seen or clock_on:
                k.trim(P, ring(c, z, 1.62, k.pick(24, 12, 8)), [(0, 0), (0, .22), (.55, .3), (.7, 0)], closed=True)
                with k.shade(.25): k.plate(D, ring(c, z, 1.62, k.pick(24, 12, 8)), y=-k.air)
                if k.lod == 0:
                    for i in range(12):
                        a = pi * i / 6; k.tube(P, [(c + .35 * cos(a), -.1, z + .35 * sin(a)), (c + 1.6 * cos(a), -.1, z + 1.6 * sin(a))], .06, n=4, caps=False)
                    k.trim(P, ring(c, z, .4, 8), BAR, 0, closed=True)
    # five arched merlons between the pinnacles
    if k.lod == 0:
        with k.piece() as merlon:
            k.extrude(P, [(-.42, 61), (.42, 61), (.42, 61.7), (0, 62.35), (-.42, 61.7)], (-.12, .12), skip='bottom')
        for j in range(4):
            with k.at(yaw=90 * j): k.stamp(merlon, [(-2.6 + 1.3 * i, -5.35, 0) for i in range(5)])


def louvres(k, o, z0, z1, y):
    p = .62; n = int((z1 - z0) / p)
    with k.shade(.75):
        for i in range(n): k.quad(P, *[(o.x + s * o.w / 2 * .98, y - d, z0 + p * i + h) for s, d, h in ((-1, .3, .05), (1, .3, .05), (1, .02, .42), (-1, .02, .42))])


def west_front(k):
    """Frame: x south, y into the church, y 0 on the towers' west face."""
    # great window wall, set back between the towers
    o = gothic(0, 13.9, 6.7, 16.6, rise=5.6, reveal=.9, lit=.9, hood=.2)
    k.wall(P, [(-3.85, 11), (3.85, 11), (3.85, 34), (-3.85, 34)], [o], y=1.5)
    with k.at(y=1.5):
        tracery(k, o, 7, (17.6, 21.3, 25.3), 'perp')
        k.moulding(P, [(-3.85, 0), (3.85, 0)], 31.4, .9, .5, 'cornice', closed=False)
        if k.lod == 0: k.text(P, 'GEORGIO II VIII A D MDCCXXXV', 0, 32.5, .34, y=-.02)
        panels(k, -3.8, 3.8, 33.3, 34.6, 16, head=False, t=.06, y=0)
        k.box(P, (-3.85, 3.85), (0, .5), (33.2, 34.8), skip='bottom left right')
    # the gable behind the parapet, with its gilt cross
    tri = [(-6.6, 34), (6.6, 34), (0, 43.2)]
    k.extrude(P, tri, (5.5, 6.3), skip='bottom')
    if k.lod < 2:
        k.trim(P, [(6.6, 34), (0, 43.2), (-6.6, 34)], [(0, -.6), (0, .22), (.4, .22), (.4, -.6)], y=5.5)
        g = gothic(0, 36.4, 1.9, 3.1, reveal=.3)
        with k.shade(.35): k.plate(D, arch(1.9, 3.1, 'pointed', n=4, x=0, z=36.4), y=5.5 - k.air)
        for x in (-.32, .32): k.box(P, (x - .06, x + .06), (5.32, 5.5), (36.4, 38.7), skip='back')
    with k.shade(.95):
        k.ball('gilt', .3, 0, 5.8, 43.9, n=k.pick(10, 6, 4)); k.box('gilt', (-.09, .09), (5.72, 5.9), (44.1, 45.7)); k.box('gilt', (-.5, .5), (5.72, 5.9), (44.95, 45.15))
    k.box(P, (-.3, .3), (5.5, 6.1), (42.9, 43.6), skip='bottom')
    # two buttresses with statues in tiers beside the porch
    for s in SIDES:
        with k.at(5.75 * s, 0, mirror=s < 0):
            for z0, z1, d, w in ((LOW, 5.6, 2.5, 1.75), (5.6, 13, 2.2, 1.6), (13, 20.5, 1.6, 1.45), (20.5, 28, 1.05, 1.3)):
                bx(k, P, 0, w, -d, .2, z0, z1, skip='bottom')
                if k.lod < 2:
                    k.extrude(P, [(-w / 2, z1), (w / 2, z1), (0, z1 + 1.5)], (-d, 0)); k.box(P, (-.08, .08), (-d, -d + .2), (z1 + 1, z1 + 2.3))
                    if z0 > 5: niche(k, 0, z0 + 2.1, .8, 2.6, y=-d)
                    if k.lod == 0 and z0 > 5: panels(k, -w / 2, w / 2, z0 + .1, z0 + 1.6, 3, y=-d, head=False, t=.05)
    # porch: a deep cusped arch between niches, the ten modern martyrs above
    door = Window(0, -.4, 6.2, 6.4, 'pointed', 2.5, reveal=1.5, fill=None, frame=None, bars=(1, 1), surround=.42, proud=.2, hood=.22)
    k.wall(P, [(-4.95, LOW), (4.95, LOW), (4.95, 12.3), (-4.95, 12.3)], [door], y=-1.1)
    k.box(P, (-4.95, 4.95), (-1.1, 1.6), (12.25, 12.4), skip='bottom left right front')
    with k.shade(.5): k.wall(P, [(-3.95, LOW), (3.95, LOW), (3.95, 7), (-3.95, 7)], [Window(0, -.4, 3.3, 5.1, 'pointed', 1.6, reveal=.7, fill='timber', frame=None, bars=(1, 1), surround=.3, proud=.2, sooty=.4)] if k.lod < 2 else [], y=.4)
    if k.lod == 2:
        with k.shade(.25): k.plate(D, arch(3.4, 5.2, 'pointed', 1.7, 2, 0, -.4), y=.25)
    if k.lod < 2:
        for i in range(k.pick(3, 1, 0)):
            r = 2.75 - i * .3; k.trim(P, [(a, 3.6 + b) for a, b in head_curve(r * 2, 'pointed', 2.35 - i * .22, 5)[0]], [(-.08, 0), (-.08, .16), (.08, .16), (.08, 0)], y=-.75 + i * .38, caps=False)
        with k.at(y=-1.1):
            band(k, [(-4.95, 0), (4.95, 0)], 6.15, .3, .25, closed=False)
            band(k, [(-4.95, 0), (4.95, 0)], 9.75, .3, .25, closed=False)
            band(k, [(-4.95, 0), (4.95, 0)], 12, .55, .5, closed=False)
            for i in range(10): niche(k, -4.4 + i * .978, 7, .58, 2, y=0)
            for s in SIDES:
                for j in range(2): niche(k, s * 4.2, .9 + j * 2.7, .62, 1.85, y=0)
            panels(k, -4.9, 4.9, 10.1, 11.9, 17, crock=False, t=.05)
            if k.lod == 0:
                for i in range(9):
                    with k.shade(.95 if i == 4 else .7): k.box('gilt' if i == 4 else P, (-4.4 + i * 1.1 - .24, -4.4 + i * 1.1 + .24), (-.42, 0), (12.65, 13.15), skip='back')
        k.box(P, (-4.95, 4.95), (-1.15, -.75), (12.3, 13.3), skip='bottom left right')
    # railings and two gilt lanterns
    if k.lod < 2:
        k.railing(M, [(-16.8, -3.9), (-3.1, -3.9)], -.55, 1.25, spacing=.2); k.railing(M, [(3.1, -3.9), (6.8, -3.9)], -.55, 1.25, spacing=.2)
        for x in (-3.1, 3.1):
            k.lathe(M, [(.16, 0), (.1, .4), (.06, 1), (.06, 2.6), (.14, 2.7)], x, -3.9, -.6, n=8)
            with k.shade(.95):
                k.lathe('gilt', [(.12, 2.7), (.22, 3.15), (.22, 3.5), (.05, 3.85), (0, 4.2)], x, -3.9, -.6, n=6)
        k.lathe('glass-shop', [(.17, 3.12), (.235, 3.18), (.235, 3.48)], 3.1, -3.9, -.6, n=6); k.lathe('glass-shop', [(.17, 3.12), (.235, 3.18), (.235, 3.48)], -3.1, -3.9, -.6, n=6)


# ---------------------------------------------------------------- nave

def flyer(k, y0, y1, z0, z1, t, arc, over=.55):
    """A flying buttress in the plane x = 0 rising from (y0, z0) to (y1, z1) in the (x, z) of a turned frame."""
    n = k.pick(6, 3, 1); under = [(y0 + (y1 - y0) * i / n, z0 - over + (z1 - z0) * i / n - arc * (1 - sin(pi / 2 * i / n)) * (1 if arc else 0)) for i in range(n + 1)]
    top = [(y1, z1), (y0, z0)]
    if k.lod == 2: return
    q = under + top
    k.extrude(P, q if area(np.array(q)) > 0 else q[::-1], (-t / 2, t / 2), skip='')


def nave_bay(k):
    """One bay of the north side seen from outside: x along the wall, y 0 on the aisle wall (13.1 from the axis)."""
    w, h = 5.81, 5.81 / 2
    lo = gothic(0, 4.4, 3.7, 10.2, rise=3.2, reveal=.6, lit=.1); mid = Window(0, 16.4, 3.9, 4.5, 'pointed', 3.4, reveal=.4, fill=G, frame=None, bars=(1, 1), surround=0 if k.lod else .2, proud=.1, hood=0 if k.lod else .15, lit=dark())
    k.wall(B, [(-h, 3.4), (h, 3.4), (h, 21.4), (-h, 21.4)], [lo, mid])
    k.box(B, (-h, h), (-.35, 0), (LOW, 3.4), skip='back bottom left right')
    tracery(k, lo, 2, (), 'geo')
    if k.lod == 0:
        for x, z, r in ((0, 19.1, .85), (-.95, 17.4, .72), (.95, 17.4, .72)): k.trim(P, foil(x, z, r, 5, 2), [(-.07, 0), (-.05, .2), (.05, .2), (.07, 0)], y=.4, closed=True)
        for z in np.arange(5.2, 11.4, .8): k.box(M, (-1.8, 1.8), (.55, .6), (z - .02, z + .02), skip='back left right')
    if k.lod == 0: band(k, [(-h, 0), (h, 0)], 15.3, .3, .2, closed=False)
    if k.lod == 0: band(k, [(-h, 0), (h, 0)], 21.2, .45, .35, closed=False)
    battlement(k, [(-h, -.05), (h, -.05)], 21.6, 1.5, mat=P)
    # clerestory
    c = gothic(0, 23.6, 3.6, 8.2, rise=3.1, reveal=.5, lit=1)
    k.wall(B, [(-h, 22), (h, 22), (h, 33), (-h, 33)], [c], y=6.45)
    tracery(k, c, 2, (), 'geo', y=6.45 + .5)
    if k.lod == 0: band(k, [(-h, 6.45), (h, 6.45)], 32.7, .4, .3, closed=False)
    battlement(k, [(-h, 6.4), (h, 6.4)], 33, 1.35, mat=P)
    k.quad(L, (-h, .4, 21.8), (h, .4, 21.8), (h, 6.45, 23.2), (-h, 6.45, 23.2))


def nave_buttress(k):
    """Centred on x 0, the outer face 3.2 m in front of the aisle wall."""
    w = 1.45
    for z0, z1, d in ((LOW, 3.4, 3.55), (3.4, 9.6, 3.2), (9.6, 14.6, 2.85), (14.6, 21, 2.5), (21, 26, 2.2)) if k.lod == 0 else ((LOW, 14, 3.2), (14, 26, 2.4)) if k.lod == 1 else ((LOW, 26, 3),):
        bx(k, P, 0, w if z0 > 4 else w + .3, -d, .1 if z1 < 24 else -.6, z0, z1, skip='bottom' if k.lod == 0 else 'bottom back')
        if k.lod == 0 and z0 < 21:
            k.quad(P, (-w / 2, -d - .07, z1), (w / 2, -d - .07, z1), (w / 2, -d + .37, z1 + .95), (-w / 2, -d + .37, z1 + .95)); k.box(P, (-w / 2, w / 2), (-d - .07, 0), (z1 - .16, z1), skip='back')
    if k.lod == 0:
        niche(k, 0, 21.8, .75, 2.4, y=-2.2)
        k.extrude(P, [(-w * .6, 25.5), (w * .6, 25.5), (0, 27.2)], (-2.35, -.6), skip='')
    if k.lod < 2: bx(k, P, 0, 1.15, -2, -.8, 26, 30.4, skip='bottom top'); k.lathe(P, [(1, 30.3), (.72, 30.6), (0, 34)] if k.lod == 0 else [(.9, 30.4), (0, 34)], 0, -1.4, n=4)
    else: k.lathe(P, [(.9, 26), (0, 34)], 0, -1.4, n=4)
    with k.at(yaw=90):       # x now runs inwards
        flyer(k, -.9, 6.5, 24.6, 30.8, .62, 2.6); k.lod == 0 and flyer(k, -.6, 6.5, 22.2, 25.6, .62, 2)
    if k.lod == 0: bx(k, P, 0, .9, 6.1, 6.6, 22, 33, skip='bottom back')


def plain(k): return k._set(lod=max(1, k.lod))


def nave_far(k, sides=((13.1, 180), (-13.1, 0))):
    for y, a in sides:
        with k.at(-36, y, yaw=a):
            k.box(B, (-28.4, 28.4), (0, .5), (LOW, 23), skip='back bottom'); k.box(B, (-28.4, 37), (6.45, 7), (22, 34.2), skip='back bottom')
            k.quad(L, (-28.4, .4, 21.8), (28.4, .4, 21.8), (28.4, 6.45, 23.2), (-28.4, 6.45, 23.2))
            for i in range(9):
                x = -25.4 + 5.81 * i
                with k.shade(.4): k.plate(D, rect(3, 9.6, x, 4.4), y=-.12); k.plate(D, rect(3, 3.8, x, 16.6), y=-.12); k.plate(D, rect(2.8, 7.4, x, 23.6), y=6.3)
                if a or k.lod == 2: bx(k, P, x + 2.9, 1.45, -3, -.8, LOW, 26, skip='bottom back'); k.lathe(P, [(.9, 26), (0, 34)], x + 2.9, -1.9, n=4)
    if k.lod == 2: roof(k, -71, 0, -6.4, 6.4)


def nave(k):
    pitch = 5.81
    if k.lod == 2: return nave_far(k)
    with k.piece() as bay: nave_bay(k)
    with k.piece() as but: nave_buttress(k)
    xs = [-61.4 + pitch * i for i in range(10)]     # bay centres, tower to transept
    with k.at(0, 13.1, yaw=180):
        k.stamp(bay, [(-x, 0, 0) for x in xs[:9]]); k.stamp(but, [(-(x + pitch / 2), 0, 0) for x in xs[:9]])
        k.box(B, (-(-7.9), 9.2), (0, 6), (LOW, 21.5), skip='back bottom')
        k.wall(B, [(7.9 - 7.9, 22), (12.1, 22), (12.1, 33), (0, 33)], y=6.45)
    with k.at(0, -13.1):
        if k.lod == 0:
            with plain(k):
                with k.piece() as bay: nave_bay(k)
                with k.piece() as but: nave_buttress(k)
            k.stamp(bay, [(x, 0, 0) for x in xs[:9]]); k.stamp(but, [(x + pitch / 2, 0, 0) for x in xs[:9]])
        k.wall(B, [(-12.1, 22), (0, 22), (0, 33), (-12.1, 33)], y=6.45); k.box(B, (-9.6, -7.4), (0, 6), (LOW, 21.5), skip='back bottom')
    roof(k, -71, 0, -6.4, 6.4)
    if k.lod == 1: nave_far(k, ((-13.1, 0),))


def roof(k, x0, x1, y0, y1, z=33.4, top=42.1, hip=False):
    c = (y0 + y1) / 2; e = x1 - (6 if hip else 0)
    k.quad(L, (x0, y0, z), (x1, y0, z), (e, c, top), (x0, c, top)); k.quad(L, (x1, y1, z), (x0, y1, z), (x0, c, top), (e, c, top))
    if k.lod == 0: k.tube(L, [(x0, c, top), (e, c, top)], .16, n=6)


# ---------------------------------------------------------------- crossing and transepts

def lantern(k):
    q = [(-.95, -6.6), (12.26, -6.6), (12.26, 6.6), (-.95, 6.6)]
    for i, w in k.edges(q): k.wall(P, [(0, 33), (w, 33), (w, 46), (0, 46)], [gothic(w / 2 + d, 39.8, 1.9, 4.7, reveal=.35, lit=1) for d in (-2.6, 2.6)] if k.lod < 2 else [])
    band(k, q, 45.7, .5, .4); k.roof(offset(q, .25), 46.1, [(L, None, 19)])


def pinnacle8(k, x, y, z, r, shaft, tip):
    """Octagonal turret with gablets and a crocketed spire."""
    k.lathe(P, [(r * 1.12, z), (r, z + .5), (r, z + shaft)] if k.lod == 0 else [(r, z), (r, z + shaft)], x, y, n=k.pick(8, 6, 4))
    if k.lod == 0:
        for i in range(8):
            with k.at(x, y, yaw=45 * i):
                f = r * .924
                with k.shade(.4): k.plate(P, arch(r * .42, shaft * .78, 'pointed', n=2, z=z + .7), y=-f - .012)
                k.extrude(P, [(-r * .4, z + shaft - .3), (r * .4, z + shaft - .3), (0, z + shaft + r * .8)], (-f - .1, -f + .3))
    k.spire(P, r * .86, tip - z - shaft, x, y, z + shaft, sides=k.pick(8, 6, 4), crockets=P if k.lod == 0 else None, spacing=2.6, size=.24, tip=.06)
    if k.lod == 0: k.ball(P, .27, x, y, tip, n=6)


def rose(k, z, r):
    n = 16 if k.lod == 0 else 8
    with k.shade(.3): k.plate(G if k.lod < 2 else M, ring(0, z, r, k.pick(48, 24, 12)), y=-k.air * 2.2, win=-1001)
    k.trim(P, ring(0, z, r, k.pick(48, 24, 12)), [(-.12, 0), (-.1, .22), (.3, .34), (.42, 0)], closed=True)
    if k.lod == 2:
        return
    for i in range(n):
        a = 2 * pi * (i + .5) / n; c, s = cos(a), sin(a)
        k.tube(P, [(.9 * c, -.12, z + .9 * s), (r * .83 * c, -.12, z + r * .83 * s)], .085, n=4, caps=False)
    k.trim(P, ring(0, z, .95, k.pick(16, 8, 8)), BAR, closed=True)
    if k.lod: return
    with k.piece() as petal:
        q = [(r * .83 * cos(pi / n * t), r * .83 * sin(pi / n * t)) for t in (-1, 1)]
        h = [(r * .83 * cos(pi / n * t) + r * .155 * sqrt(max(0, 1 - t * t)), r * .83 * sin(pi / n * t)) for t in np.linspace(-1, 1, 7)]
        k.trim(P, h, [(-.07, 0), (-.06, .17), (.06, .17), (.07, 0)], caps=False)
        k.trim(P, [(r * .5 * cos(pi / n * t) + r * .08 * (1 - t * t), r * .5 * sin(pi / n * t)) for t in np.linspace(-1, 1, 5)], BAR, caps=False)
    for i in range(n):
        with k.at(0, 0, z, roll=0):
            a = 2 * pi * i / n
            k.stamp(petal, [place(0, 0, 0) @ turn_y(a)])
    for x in SIDES:
        for s in SIDES: k.trim(P, foil(x * r * .87, z + s * r * .87, r * .17, 5, 2), BAR, closed=True)


def turn_y(a):
    c, s = cos(a), sin(a); return np.array([[c, 0, -s, 0], [0, 1, 0, 0], [s, 0, c, 0], [0, 0, 0, 1.]])


def arcade(k, x0, x1, z0, z1, n, y=0., t=.09, out=.22, dark=.36):
    """A row of pointed arches with foils over dark: the gallery."""
    p = (x1 - x0) / n; k_out = max(out, k.air * 2)
    with k.shade(dark): k.plate(P, rect(x1 - x0, z1 - z0, (x0 + x1) / 2, z0), y=y - k.air)
    if k.lod == 2: return
    for i in range(n + 1): k.box(P, (x0 + p * i - t, x0 + p * i + t), (y - k_out, y), (z0, z1 - p * .6), skip='back top bottom')
    if k.lod: k.box(P, (x0, x1), (y - k_out, y), (z1 - p * .5, z1), skip='back bottom'); return
    for i in range(n):
        c = x0 + p * (i + .5); s = z1 - p * .95; head = head_curve(p - 2 * t, 'pointed', p * .72, 4)[0]
        k.extrude(P, [(c + p / 2, s), (c + p / 2, z1), (c - p / 2, z1), (c - p / 2, s)] + [(c + a, s + b) for a, b in head[::-1]], (y - out, y))
        if p > 1.4:
            k.box(P, (c - .05, c + .05), (y - out * .8, y), (z0, s - .1), skip='back top bottom')
            for d in SIDES: k.trim(P, [(c + d * p / 4 * .96 + a, s - .2 + b) for a, b in head_curve(p / 2 - t, 'pointed', p * .36, 2)[0]], [(-.05, 0), (-.05, .16), (.05, .16), (.05, 0)], y, caps=False)
            k.trim(P, ring(c, s + p * .3, p * .17, 8), [(-.045, 0), (-.045, .16), (.045, .16), (.045, 0)], y, closed=True)


def portal(k, x, w, h, outer, deep, gable, doors):
    """Recessed Gothic doorway w wide between splayed orders `outer` wide, under a steep gable."""
    rings = k.pick(5, 2, 1)
    o = Window(x, LOW, outer, h - LOW, 'pointed', outer * .82, reveal=.05, fill=None, frame=None, bars=(1, 1))
    R = [arch(outer + (w - outer) * i / rings, h - LOW - (outer - w) * .5 * i / rings, 'pointed', None, k.pick(5, 3, 2), x, LOW) for i in range(rings + 1)]
    with k.shade(.55):
        for i in range(rings):
            y0, y1 = deep * i / rings, deep * (i + 1) / rings
            a, b = np.array(R[i]), np.array(R[i + 1])
            k.grid(P, [np.insert(b[::-1], 1, y1, axis=1), np.insert(a[::-1], 1, y0, axis=1)], closed=True, angle=30)
            if k.lod == 0: k.trim(P, a[2:], [(-.13, 0), (-.13, .12), (.02, .14), (.05, 0)], y=y0 + .02, caps=False)
    inner = R[-1]
    with k.shade(.45): k.plate(P, inner, y=deep)
    with k.shade(.6):
        for s in ((-1, 1) if doors == 2 else (0,)): k.box('timber', (x + s * w * .25 - w * (.21 if doors == 2 else .4), x + s * w * .25 + w * (.21 if doors == 2 else .4)), (deep - .15, deep), (LOW, h * .42), skip='back bottom')
    if k.lod == 0 and doors == 2:
        bx(k, P, x, .3, deep - .45, deep, LOW, h * .44, skip='back bottom')
        for z in (h * .5, h * .62, h * .74): k.box(P, (x - w * .4, x + w * .4), (deep - .14, deep), (z, z + .08), skip='back')
        for i in range(9): figure(k, P, x - w * .34 + i * w * .085, deep - .1, h * .5 + .1, .9, .13)
    if gable:
        k.extrude(P, [(x - outer * .6, h * .55), (x - outer * .46, h * .55)] and [(x + outer * .62, h - outer * .2), (x, gable), (x - outer * .62, h - outer * .2), (x - outer * .5, h - outer * .2), (x, h + .35), (x + outer * .5, h - outer * .2)], (-.35, 0))
        if k.lod == 0:
            k.crockets(P, (x - outer * .62, -.2, h - outer * .2), (x, -.2, gable), .7, .22, (0, -1)); k.crockets(P, (x + outer * .62, -.2, h - outer * .2), (x, -.2, gable), .7, .22, (0, -1))
        if k.lod < 2: k.lathe(P, [(.1, 0), (.12, .3), (.32, .55), (.1, .8), (0, 1.3)], x, -.18, gable - .1, n=6)
    return R[0]


def north_front(k):
    """Frame: x runs west, y into the church, y 0 on the front's main plane (b 35.2 from the axis), centred on the rose."""
    q = -.35
    holes = [portal(k, 0, 4.7, 10.2, 8, 2.6, 13.6, 2), portal(k, -9.6, 2.9, 7.4, 4.9, 1.8, 9.6, 1), portal(k, 9.6, 2.9, 7.4, 4.9, 1.8, 9.6, 1)]
    k.plate(B, [(-13.9, LOW), (13.9, LOW), (13.9, 10.9), (-13.9, 10.9)], holes=holes)
    # behind the porch parapet the front steps back
    k.floor(L, [(-13.9, 0), (13.9, 0), (13.9, 1.8), (-13.9, 1.8)], z=10.6)
    if k.lod < 2:
        for a, b in ((-13.6, -12.3), (-6.9, -4.4), (4.4, 6.9), (12.3, 13.6)): panels(k, a, b, 5.4, 9.4, 3 if b - a > 2 else 2, t=.06, crock=False)
        for a, b in ((-13.6, -12.6), (-6.7, -5), (5, 6.7), (12.6, 13.6)): panels(k, a, b, .4, 4.6, 2 if b - a > 1.5 else 1, t=.07)
        band(k, [(-13.9, 0), (13.9, 0)], 4.9, .25, .18, closed=False)
        band(k, [(-13.9, 0), (13.9, 0)], 9.5, .3, .28, closed=False)
        panels(k, -13.8, -1.4, 9.85, 10.85, 22, head=False, t=.06); panels(k, 1.4, 13.8, 9.85, 10.85, 22, head=False, t=.06)
    y = 1.7
    # triforium windows in deep pointed arches, then the gallery
    wins = [Window(x, 10.9, w, 4.9, 'pointed', 2.1, reveal=.9, fill=B, frame=None, bars=(1, 1), surround=.24, proud=.12, hood=.14, sooty=.75) for x, w in ((-9.6, 4.6), (-2.45, 4.3), (2.45, 4.3), (9.6, 4.6))]
    k.wall(B, [(-13.5, 10.6), (13.5, 10.6), (13.5, 22), (-13.5, 22)], wins, y=y)
    if k.lod < 2:
        for o in wins:
            for d in (-1, 0, 1):
                g = arch(.85 if d else 1.05, 3.3 if d else 3.9, 'pointed', n=3, x=o.x + d * 1.3, z=11.2)
                k.plate(G, g, y=y + .9 - k.air, win=-1001);
                if k.lod == 0: k.trim(P, g, [(0, 0), (0, .16), (.1, .18), (.13, 0)], y=y + .9, closed=True)
        for x0, x1 in ((-13.3, -7.2), (-4.9, 4.9), (7.2, 13.3)): band(k, [(x0, y), (x1, y)], 16.3, .3, .2, closed=False); band(k, [(x0, y), (x1, y)], 17.1, .3, .22, closed=False)
    arcade(k, -12.1, -7.3, 17.4, 20.8, 4 if k.lod == 0 else 3, y=y); arcade(k, -4.9, 4.9, 17.4, 20.8, 6 if k.lod == 0 else 5, y=y); arcade(k, 7.3, 12.1, 17.4, 20.8, 4 if k.lod == 0 else 3, y=y)
    for x0, x1 in ((-13.3, -7.2), (-4.9, 4.9), (7.2, 13.3)):
        band(k, [(x0, y), (x1, y)], 20.9, .4, .35, closed=False)
        k.box(P, (x0, x1), (y - .3, y + .1), (21.2, 22.1), skip='bottom')
        if k.lod == 0: panels(k, x0, x1, 21.25, 22.05, round((x1 - x0) / 1.2), y=y - .3, head=False, t=.07, out=.06)
    # the rose in its square field, gable over it
    k.wall(B, [(-5.6, 22), (5.6, 22), (5.6, 32.8), (-5.6, 32.8)], y=y + .3)
    with k.at(0, y + .3):
        with k.shade(.5): k.plate(P, rect(10, 9.9, 0, 22), y=-k.air)
        rose(k, 27, 4.55)
        k.trim(P, [(-5, 22), (5, 22), (5, 32), (-5, 32)], [(0, 0), (0, .3), (.3, .36), (.4, 0)], closed=True)
        band(k, [(-5.6, 0), (5.6, 0)], 32.5, .45, .3, closed=False)
        k.extrude(B, [(-6, 32.8), (6, 32.8), (0, 43.3)], (0, .8), skip='bottom')
        k.trim(P, [(6, 32.8), (0, 43.3), (-6, 32.8)], [(-.1, -.8), (-.1, .3), (.3, .3), (.3, -.8)])
        if k.lod < 2:
            arcade(k, -3.9, 3.9, 33.1, 36.3, 7)
            for x, z, r in ((0, 40.3, .85), (-1.35, 38.1, .85), (1.35, 38.1, .85)):
                with k.shade(.35): k.plate(P, ring(x, z, r, 12), y=-k.air)
                if k.lod == 0: k.trim(P, foil(x, z, r, 6, 2), [(-.07, 0), (-.05, .17), (.05, .17), (.07, 0)], closed=True)
            for s in SIDES: k.crockets(P, (6.2 * s, -.1, 33), (0, -.1, 43.6), .85, .28, (0, -1))
        k.lathe(P, [(.22, 43.2), (.16, 44.4), (.5, 44.9), (.16, 45.4), (0, 46.3)], 0, .4, 0, n=k.pick(8, 4, 4))
    # four buttress piers with statues, turrets and flyers between them
    for s in SIDES:
        with k.at(mirror=s < 0):
            for x, tops, turret, tip in ((6.1, ((LOW, 11, -.45), (11, 17.2, -.2), (17.2, 25, 0), (25, 34.4, .25)), 34.4, 47.2), (13.2, ((LOW, 11, -.45), (11, 17.2, -.2), (17.2, 24, 0), (24, 31.2, .2)), 31.2, 43.9)):
                if k.lod: tops = ((LOW, turret, 0),)
                for z0, z1, f in tops:
                    bx(k, P, x, 2.1 if z0 > 5 else 2.35, f, 4.2, z0, z1, skip='bottom')
                    if k.lod == 0 and z0 > 5: niche(k, x, z0 + 1.6, .95, 3, y=f)
                    if k.lod == 0: band(k, [(x - 1.05, f), (x + 1.05, f)], z1 - .3, .35, .2, closed=False)
                pinnacle8(k, x, 1.75, turret, .98, 4.2, tip)
            with k.at(0, 2.2):
                flyer(k, 12.4, 7, 30.4, 34.2, .7, 2.4, over=1.6); flyer(k, 12.4, 7, 22.8, 27.4, .7, 1.6, over=.7)
                if k.lod == 0:
                    for i in range(6):
                        with k.shade(.35): k.plate(P, arch(.42, 1.15, 'pointed', n=2, x=11.6 - i * .75, z=29.4 + i * .53), y=-.36)
    # corner stair turrets with their slits
    for s in SIDES if k.lod < 2 else ():
        bx(k, B, s * 14.9, 2.2, .9, 5.5, LOW, 25.5, skip='bottom'); bx(k, B, s * 14.7, 1.6, 1.1, 4.6, 25.5, 28.2, skip='bottom')
        if k.lod == 0:
            for z in np.arange(4, 25, 3.4):
                with k.shade(.15): k.plate(P, rect(.22, .8, s * 15, z), y=.9 - k.air)


def transept_side(k, n, buttressed=True):
    buttressed = buttressed and k.lod < 2
    if k.lod == 2:
        w = 5.6 * n; k.box(B, (0, w), (0, .5), (LOW, 23), skip='back bottom'); k.box(B, (0, w), (6.45, 7), (22, 34.2), skip='back bottom')
        for i in range(n):
            x = 2.8 + 5.6 * i
            with k.shade(.4): k.plate(D, rect(3, 9, x, 4.4), y=-.12); k.plate(D, rect(3, 3.6, x, 16.6), y=-.12); k.plate(D, rect(2.8, 7, x, 23.6), y=6.3)
            bx(k, P, x + 2.8, 1.45, -3, -.8, LOW, 27, skip='bottom back')
        return
    """n bays of a transept's flank, 5.7 m each, running from x 0; the same storeys as the nave."""
    with k.piece() as bay: nave_bay(k)
    with k.piece() as but: nave_buttress(k)
    s = 5.6 / 5.81
    for i in range(n): k.stamp(bay, [(2.85 + 5.6 * i, 0, 0)])
    if buttressed: k.stamp(but, [(5.65 * i + 5.65, 0, 0) for i in range(n)])


def transepts(k):
    c = 5.66
    # north: flanks at -7.97 and 19.3, three bays beyond the aisles
    with k.at(c, 35.2, yaw=180): north_front(k)
    with k.at(-7.6, 33.3, yaw=-90): transept_side(k, 3)
    with k.at(18.9, 15.6, yaw=90): transept_side(k, 3)
    with k.at(yaw=90): roof(k, 6, 34, -12.26, .95)
    # south: only its height and outline show over the cloister and Poets' Corner
    y0 = -32.2
    with k.at(c, y0):
        w = gothic(0, 21, 8.6, 11.4, rise=4.6, reveal=.4, lit=1)
        k.wall(B, [(-13.4, LOW), (13.4, LOW), (13.4, 21.5), (6.8, 21.5), (6.8, 33.4), (-6.8, 33.4), (-6.8, 21.5), (-13.4, 21.5)], [w] if k.lod < 2 else [])
        with k.at(0, 0):
            if k.lod < 2: k.trim(P, ring(0, 27, 4.2, 24), BAR, .4, closed=True); [k.tube(P, [(.8 * cos(a), .3, 27 + .8 * sin(a)), (4.2 * cos(a), .3, 27 + 4.2 * sin(a))], .08, n=4, caps=False) for a in np.arange(12) * pi / 6]
        k.extrude(B, [(-6.8, 33.4), (6.8, 33.4), (0, 43)], (0, .8), skip='bottom')
        for s in SIDES:
            for x, top, tip in ((6.6, 34, 45), (12.7, 27, 38)):
                bx(k, P, s * x, 1.9, -2.2, 2, LOW, top, skip='bottom'); pinnacle8(k, s * x, -.4, top, .9, 3, tip)
    if k.lod < 2:
        with plain(k):
            with k.at(18.9, y0 + 1, yaw=90): transept_side(k, 3)
            with k.at(-7.6, -14.3, yaw=-90): transept_side(k, 3, False)
    else:
        for x in (-7.6, 18.9): k.box(B, (min(x, x + .5 * (1 if x < 0 else -1)), max(x, x + .5 * (1 if x < 0 else -1))), (y0, -13), (LOW, 22.9), skip='bottom')
        k.box(B, (-.95, 12.3), (y0 + .5, -6), (22, 33.6), skip='bottom top')
    with k.at(yaw=90): roof(k, y0 + .5, -6, -12.26, .95)


# ---------------------------------------------------------------- east end

def choir(k):
    """Presbytery and its five-sided apse, over the ring of chapels."""
    q = [(12.26, -6.65), (27.5, -6.65), (32.6, -4.2), (34.6, 0), (32.6, 4.2), (27.5, 6.65), (12.26, 6.65)]
    for i, w in k.edges(q):
        if i in (6,): continue
        n = 3 if w > 9 else 1; b = w / n
        for j in range(n):
            o = gothic(b * (j + .5), 24, min(3.4, b - 1.2), 7.8, rise=2.9, reveal=.5, lit=1); o.surround = 0
            k.wall(B, [(b * j, 21), (b * j + b, 21), (b * j + b, 33), (b * j, 33)], [o]); tracery(k, o, 2, (), 'geo')
    e = q[:6] + [q[6]]
    battlement(k, q, 33, 1.35); k.floor(L, q, z=33.2); band(k, q, 32.7, .4, .3, closed=False)
    c, top = (27, 0), 42.1
    k.quad(L, (12, -6.4, 33.4), (27.5, -6.4, 33.4), (*c, top), (12, 0, top)); k.quad(L, (27.5, 6.4, 33.4), (12, 6.4, 33.4), (12, 0, top), (*c, top))
    a = [(27.5, -6.4), (32.4, -4), (34.3, 0), (32.4, 4), (27.5, 6.4)]
    for u, v in zip(a, a[1:]): k.poly(L, [(*u, 33.4), (*v, 33.4), (*c, top)])
    for x, y, turn in ((16.8, 6.65, 90), (21.9, 6.65, 90), (27.5, 6.65, 74), (32.8, 4.3, 38), (34.8, 0, 0), (32.8, -4.3, -38), (27.5, -6.65, -74), (21.9, -6.65, -90), (16.8, -6.65, -90)):
        with k.at(x, y, yaw=turn):
            if k.lod == 2: bx(k, P, 7.6, 2, -.55, .55, 20, 28, skip='bottom'); continue
            flyer(k, 7.2, 0, 24.5, 30.8, .6, 2.6); bx(k, P, 8, 2, -.55, .55, 20, 27.5, skip='bottom'); k.lathe(P, [(.8, 27.4), (.8, 28), (0, 32)], 8, 0, n=4)
            bx(k, P, .1, .7, -.45, .45, 21, 33, skip='bottom')


CHAPELS = [(18.3, -19.6), (23.5, -19.6), (24.3, -18.1), (25.2, -19.8), (29.3, -22.1), (33.7, -21.4), (36.1, -17.7), (39.9, -18.5), (44, -17.3), (46.6, -14.1), (46.6, 8.6),
           (46.7, 11.8), (42.9, 14), (39.1, 13.3), (36.8, 16.8), (33.1, 19.1), (28.7, 18), (27.8, 17.2), (25, 17.8), (20.9, 18.2), (18.3, 18.3)]


def chapels(k):
    """The ring of chapels round the apse: two tall storeys, in the map's frame."""
    if k.lod:
        q = CHAPELS[::2]; k.prism(B, q, (LOW, 22.8), skip='bottom')
        for i, w in k.edges(q):
            if i in (4, 5, 9, 10) or w < 3: continue
            with k.shade(.35): k.plate(D, rect(w * .45, 9, w / 2, 4.6), y=-.12); k.plate(D, rect(w * .4, 3.6, w / 2, 16.6), y=-.12)
        return
    for i, w in k.edges(CHAPELS):
        if i in (9, 10, 20): continue
        a, b = w / 2, min(2.7, w - 1.5); os = []
        if b > 1: os = [replace(o, surround=0) for o in (gothic(a, 4.6, b, 9.4, reveal=.55, lit=1), gothic(a, 16.2, b, 4.3, reveal=.4, lit=1))]
        k.wall(B, [(0, LOW), (w, LOW), (w, 21.4), (0, 21.4)], os)
        for o in os[:1]: tracery(k, o, 2, (), 'geo')
        if k.lod < 2:
            with k.at(0, 0, yaw=0):
                for z0, z1, d in ((LOW, 3.4, 1.5), (3.4, 14.5, 1.15), (14.5, 21, .85)): bx(k, P, 0, 1.1, -d, .3, z0, z1, skip='bottom')
    path = CHAPELS[11:20]
    for r in (CHAPELS[:10], path):
        band(k, r, 15, .3, .2, closed=False); band(k, r, 21.2, .4, .3, closed=False); battlement(k, r, 21.5, 1.4)
    k.floor(L, CHAPELS, z=21.5)


H7 = [(46.6, -14.1), (47.96, -14.14), (48.64, -14.86), (49.63, -14.91), (50.36, -14.23), (52.25, -14.33), (52.93, -15.06), (53.92, -15.1), (54.65, -14.42), (56.56, -14.51), (57.24, -15.22), (58.23, -15.26), (58.96, -14.59), (60.79, -14.76), (61.47, -15.49),
      (62.46, -15.53), (63.19, -14.86), (65.07, -15), (65.75, -15.73), (66.74, -15.77), (67.47, -15.09), (69.43, -14.63), (71.61, -14.28), (72.39, -14.19), (73.04, -14.89), (74.03, -14.93), (74.76, -14.26), (74.79, -13.26), (75.92, -12.81), (77.61, -11.13), (78.42, -10.49), (79.04, -9.68), (80, -9.7), (80.73, -9.02),
      (80.76, -8.03), (80.09, -7.3), (80.47, -5.38), (81.26, -4.62), (80.49, -3.8), (80.47, -1.83), (81.21, -1.16), (81.24, -.16), (80.56, .56), (79.58, .59), (79.18, 1.81), (78.74, 3.32), (76.3, 4.28), (76.05, 4.75), (76.08, 5.73), (75.41, 6.46), (74.42, 6.5), (73.37, 6.68), (71.93, 7.64), (69.32, 7.33), (68.19, 8.3), (67.2, 8.34), (66.47, 7.67),
      (64.53, 7.85), (63.85, 8.58), (62.86, 8.62), (62.13, 7.95), (60.24, 8.1), (59.56, 8.83), (58.57, 8.86), (57.84, 8.19), (55.99, 8.34), (55.32, 9.06), (54.32, 9.11), (53.6, 8.43), (51.82, 8.51), (51.14, 9.24), (50.15, 9.27), (49.42, 8.6), (47.82, 8.68), (46.6, 8.7)]
TURRETS = [(49.2, 8.1, 90), (54.8, 7.85, 90), (59.1, 7.6, 90), (63.4, 7.3, 90), (67.7, 7.05, 90), (74.3, 5.3, 50), (79.4, -.6, 10), (79.6, -8.2, -20), (73.6, -13.7, -60), (66.2, -14.5, -90), (62, -14.3, -90), (57.8, -14, -90), (53.4, -13.8, -90), (49.1, -13.6, -90)]
H7TOP = [(47, -9.1), (72.2, -10.4), (75.6, -7.4), (75.9, -.9), (72.7, 2.35), (47, 3.8)]


def lady_chapel(k):
    """Henry VII's chapel: panelled all over, octagonal turrets with ogee caps, tall clerestory."""
    body = H7 if k.lod == 0 else [H7[i] for i in range(0, len(H7), 3 if k.lod == 1 else 7)] + [H7[-1]]
    k.prism(P, body, (LOW, 13.2))
    if k.lod < 2:
        for i, w in k.edges(body):
            if i == len(body) - 1 or w < .75: continue
            for z0, z1, tone in ((1, 2.9, .75), (3.4, 5.2, .6), (5.6, 8.1, .34), (8.3, 10.8, .34), (11.2, 12.9, .6)):
                n = max(1, round(w / (.6 if tone < .5 else 1.2)))
                with k.shade(tone): k.plate(G if tone < .5 else P, rect(w - .16, z1 - z0, w / 2, z0), y=-k.air, win=-1 - round(1000 * dark()) if tone < .5 else 0)
                if k.lod == 0:
                    for j in range(n + 1): k.box(P, (w * j / n - .06, w * j / n + .06), (-.14, 0), (z0, z1), skip='back top bottom')
                    if tone < .5: k.box(P, (0, w), (-.12, 0), (z1 - .3, z1), skip='back left right'); k.box(P, (0, w), (-.11, 0), (z0 + 1.1, z0 + 1.22), skip='back left right')
        for z in (3, 5.2, 8.1, 10.8, 12.9) if k.lod == 0 else (12.9,): band(k, body, z, .3, .16 if z != 12.9 else .3)
    for i, w in k.edges(H7TOP):
        if i == 5: continue
        n = max(1, round(w / 4.3)); b = w / n
        if k.lod == 2:
            k.wall(P, [(0, 13), (w, 13), (w, 25.6), (0, 25.6)])
            with k.shade(.35): k.plate(M, rect(w * .8, 7, w / 2, 14.8), y=-.12)
            continue
        for j in range(n):
            o = gothic(b * (j + .5), 14.6, b - 1.3, 7.6, rise=1.9, reveal=.4, lit=1, trim=None); o.surround = 0; k.wall(P, [(b * j, 13), (b * j + b, 13), (b * j + b, 24.6), (b * j, 24.6)], [o]); tracery(k, o, 3, (18.6,), 'perp')
            if k.lod < 2:
                for x in (b * j,): bx(k, P, x, .8, -.35, .1, 13, 25.4, skip='bottom back'); k.lathe(P, [(.42, 25.3), (.3, 26), (0, 28)], x, -.1, n=4)
        if k.lod < 2: panels(k, 0, w, 22.9, 24.4, round(w / .7), head=False, t=.06)
    if k.lod < 2: band(k, H7TOP, 22.5, .3, .2); k.floor(L, H7TOP, z=24); k.lod < 2 and battlement(k, H7TOP, 24.5, 1.1, closed=True, gap=1)
    if k.lod < 2: k.roof(offset(H7TOP, -.6), 24, [(L, None, 9)])
    for x, y, a in TURRETS:
        if k.lod == 2: k.lathe(P, [(1.1, 13), (1.1, 17), (0, 21.2)], x, y, n=4); continue
        n = k.pick(8, 6, 4)
        k.lathe(P, [(1.18, 13), (1.12, 13.4), (1.05, 16.2), (1.25, 16.5), (1.25, 16.8)] if k.lod == 0 else [(1.1, 13), (1.1, 16.8)], x, y, n=n)
        k.lathe(P, [(1.05, 16.8), (1.08, 17.6), (.85, 18.6), (.36, 19.7), (.16, 20.6), (.3, 20.9), (0, 21.4)] if k.lod == 0 else [(1.1, 16.8), (.8, 18.6), (0, 21.2)], x, y, n=n, angle=50)
        if k.lod == 0:
            for t in range(0, 8, 2):
                with k.at(x, y, yaw=45 * t):
                    with k.shade(.4): k.plate(P, arch(.5, 2, 'pointed', n=2, z=13.8), y=-1.02)
                    k.crockets(P, (0, -1.08, 17.2), (0, -.4, 19.6), .75, .18, (0, -1))
        if k.lod < 2:
            with k.at(x, y, yaw=a): flyer(k, -.8, -4.3, 17, 21, .4, 1.6, over=.7)


def chapter_house(k):
    c = (24.4, -41.6); r = 10.75
    if k.lod == 2:
        k.lathe(B, [(r, LOW), (r, 21.6)], *c, n=8, turn=18.7); k.lathe(L, [(r, 21.5), (0, 35.2)], *c, n=8, turn=18.7)
        for i in (0, 1, 4, 5, 6, 7):
            with k.at(*c, yaw=18.7 + 45 * i): bx(k, P, r + 6.2, 2.6, -.8, .8, LOW, 16, skip='bottom')
        return
    oct8 = [(c[0] + r * cos(radians(22.5 + 45 * i - 3.75)), c[1] + r * sin(radians(22.5 + 45 * i - 3.75))) for i in range(8)]
    for i, w in k.edges(oct8):
        o = gothic(w / 2, 7.5, 5.6, 11.4, rise=4.6, reveal=.6, lit=1)
        k.wall(B, [(0, LOW), (w, LOW), (w, 20.4), (0, 20.4)], [o] if i not in (2, 3) else []);
        if i not in (2, 3): tracery(k, o, 4, (), 'geo')
    band(k, oct8, 20.2, .4, .35); battlement(k, oct8, 20.5, 1.4, closed=True)
    k.lathe(L, [(r * .97, 20.6), (0, 35.2)], *c, n=8, turn=22.5 - 3.75)
    k.lathe('gilt', [(.12, 34.8), (.25, 35.3), (0, 36.6)], *c, n=5)
    for i in range(8):
        a = radians(22.5 + 45 * i - 3.75)
        if i in (2, 3): continue
        with k.at(*c, yaw=degrees(a)):
            bx(k, P, r + 6.2, 2.6, -.8, .8, LOW, 14, skip='bottom'); k.lathe(P, [(1, 13.9), (0, 18)], r + 6.4, 0, n=4); flyer(k, r + 5, r - .2, 12.6, 18, 1, 3)
            bx(k, P, r, 1.2, -.6, .6, LOW, 21.5, skip='bottom'); k.lathe(P, [(.8, 21.4), (0, 24.8)], r, 0, n=4)


def weston_tower(k):
    """The lift and stair tower of 2018: a star plan of leaded glass and stone in the corner by Poets' Corner."""
    q = []
    for i in range(16):
        a = 2 * pi * i / 16; r = 4 if i % 2 else 3.3; q.append((25.4 + r * cos(a), -25.8 + r * sin(a)))
    for i, w in k.edges(q): k.plate('glass-curtain' if i % 2 else P, [(0, LOW), (w, LOW), (w, 20), (0, 20)])
    for z in (4, 8, 12, 16, 19.6): k.moulding(P, q, z, .35, .1, 'string')
    k.lathe(L, [(3.7, 19.9), (3.2, 20.6), (0, 27.5)], 25.4, -25.8, n=k.pick(16, 8, 4))


# ---------------------------------------------------------------- neighbours: St Margaret's, Jerusalem Chamber, the bookshop, the column

def hoarding(k):
    """The site of the new sacristy beside the nave: a printed hoarding, its stone courses and buttresses painted on."""
    path = [(-9.2, 32.6), (-34, 33.9), (-61.5, 35.4), (-62.4, 22.6)]
    for a, b in zip(path, path[1:]):
        w = float(np.hypot(*np.subtract(b, a)))
        with k.on(a, b):
            for z0, z1, c in ((LOW, .35, '#333d2b'), (.35, 1.5, '#77787a'), (1.5, 3.1, '#7d6a62'), (3.1, 3.55, '#5c5d58')):
                with k.tint(c): k.box('paint', (0, w), (0, .12), (z0, z1), skip='bottom')
            if k.lod < 2:
                for x in np.arange(2, w - 1, 5.8):
                    with k.tint('#968e85'): k.box('paint', (x - .75, x + .75), (-.05, 0), (.9, 3.4), skip='back')
                    with k.tint('#56524c'): k.box('paint', (x - .85, x + .85), (-.05, 0), (.3, .9), skip='back')


def jerusalem(k):
    """Ragstone range in front of the south-west tower, with the bookshop's glazed front below it. Map frame."""
    q = [(-88.5, -43.5), (-72, -44.9), (-71.8, -43.2), (-66.2, -43.7), (-65.8, -36.8), (-77.2, -36.2), (-75.9, -16.3), (-74.6, -16.3), (-74.4, -10.7), (-77.7, -10.5), (-77.4, -6.1), (-76.2, -6.2), (-76, -2.4), (-79.4, -.7), (-79.3, .9), (-85.1, 1.3), (-87.1, .8), (-87.8, -1.6), (-85.6, -3.5), (-87.5, -29.2)]
    for i, w in k.edges(q):
        os = [Window(x, 5.3, .95, 1.7, 'pointed', .8, reveal=.3, frame=None, bars=(1, 1), lit=.25) for x in np.arange(3.2, w - 1.5, 4)] if i == 18 else [Window(x, 5, 1.6, 2.2, 'flat', reveal=.3, bars=(3, 2), frame=P, lit=.25) for x in np.arange(2.5, w - 1.5, 4.4)] if i == 19 else [Window(w / 2, 2.4, 1.6, 3, 'flat', reveal=.3, bars=(2, 3), frame=P, surround=.14, lit=1)] if i in (14, 16) and w > 1.9 else []
        k.wall(D if False else B, [(0, LOW), (w, LOW), (w, 8.1), (0, 8.1)], os if k.lod < 2 else [])
    k.floor(L, q, z=8); band(k, q, 7.9, .25, .2); battlement(k, [q[i] for i in (13, 14, 15, 16, 17, 18, 19, 0)], 8.1, 1.1)
    # the shop
    f = [(-94.7, -28.7), (-87.5, -29.2), (-85.7, -3.5), (-87.7, 0), (-92.9, .38)]
    k.prism(P, offset(ccw(f), .15), (3.3, 4.1), skip=''); k.floor(L, offset(ccw(f), .15), z=4.1 + k.air * 2)
    with k.shade(.5): k.prism(B, offset(ccw(f), -.55), (LOW, 3.4), skip='bottom')
    with k.on((-92.9, .38), (-94.7, -28.7)):
        w = 29.1
        with k.shade(.8): k.plate('glass-shop', rect(w - .6, 2.9, w / 2, -.4), y=.4)
        k.box(M, (0, w), (0, .45), (LOW, .1), skip='bottom'); k.box(M, (0, w), (.0, .45), (2.55, 3.3), skip='bottom')
        for i in range(11) if k.lod < 2 else (): k.box(P, (w * i / 10 - .2, w * i / 10 + .2), (-.12, .5), (LOW, 3.4), skip='bottom')
        if k.lod == 0:
            for i in range(31): k.box(M, (w * i / 30 - .035, w * i / 30 + .035), (.3, .42), (0, 2.6), skip='top bottom back')
            with k.shade(.95): k.text('gilt', 'WESTMINSTER   ABBEY   SHOP', w * .4, 2.75, .36, y=-.01)
    with k.on((-92.9 + 5.2, .0), (-92.9, .38)):
        with k.shade(.8): k.plate('glass-shop', rect(4.6, 2.9, 2.6, -.4), y=.3)
        k.box(M, (0, 5.2), (0, .4), (2.55, 3.3), skip='bottom')


def column(k, x, y):
    """The Westminster School memorial of 1861: lions, a red granite shaft, statues under a canopy, St George on top."""
    with k.at(x, y, -.55, yaw=-30), k.tint('#86665f'):
        for r, z0, z1 in ((3.1, -1.5, .35), (2.6, .35, .7), (2.2, .7, 1.05)): k.box(P, (-r, r), (-r, r), (z0, z1), skip='bottom')
        k.lathe(P, [(1.5, 1), (1.5, 1.3), (1.25, 1.4), (1.25, 3.2), (1.6, 3.5), (1.6, 3.8)], n=k.pick(8, 8, 4))
        for i in range(4) if k.lod < 2 else ():
            with k.at(yaw=90 * i):
                k.box('paint', (-.42, .42), (-1.75, -1), (1.1, 3.3), skip='bottom')
                k.box(P, (-.5, .5), (-2.2, -.9), (3.3, 3.6));
                if k.lod < 2: k.lathe(P, [(.4, 0), (.42, .5), (.26, 1), (.34, 1.25), (.3, 1.6), (0, 1.85)], 0, -1.7, 3.6, n=k.pick(8, 5, 4)); k.box(P, (-.28, .28), (-2.2, -1.7), (3.6, 4), skip='bottom')
        k.lathe('paint', [(.98, 3.8), (.86, 4.2), (.82, 9.3)], n=k.pick(20, 10, 6)); k.lathe(P, [(.9, 9.2), (1.02, 9.4), (1.02, 9.7), (.84, 9.9)], n=k.pick(20, 10, 6))
        k.lathe('paint', [(.8, 9.9), (.7, 15.6)], n=k.pick(20, 10, 6))
        k.lathe(P, [(.72, 15.5), (.8, 15.7), (.85, 16.2), (1.3, 17), (1.45, 17.3), (1.45, 17.6), (1.1, 17.9)], n=k.pick(12, 8, 4))
        if k.lod == 0: [k.ball(P, .24, 1.12 * cos(a), 1.12 * sin(a), 16.7, n=5) for a in np.arange(12) * pi / 6]
        k.lathe(P, [(.8, 17.9), (.75, 20.2), (.95, 20.6), (.4, 22), (.45, 22.2)], n=k.pick(8, 6, 4))
        if k.lod < 2:
            for i in range(4):
                with k.at(yaw=90 * i + 45): niche(k, 0, 18.1, .7, 1.9, y=-.78)
        k.lathe(P, [(.4, 22.1), (.34, 22.8), (.42, 23.6), (.2, 24.1), (.22, 24.4), (0, 24.7)], n=k.pick(8, 6, 4))


OLD = ('nave', 'transepts', 'choir', 'chapels', 'lantern', 'chapter house', 'Jerusalem Chamber')


def weather(k):
    """Buff medieval walls between paler repaired buttresses, and every sloping ledge nearly black with rain. The west towers are clean."""
    for c in k.parts['']:
        if c['mat'] not in (P, B) or c['label'] not in OLD: continue
        up = c['g'][:, 2] if len(c['g']) and np.abs(c['g']).sum() else c['n'][:, 2]
        c['c'][:, 3] *= np.where((up > .25), .2, .6 if c['mat'] == B else .7)


def build(k):
    LV[0] = k.lod
    with k.at(AX, AY, yaw=YAW):
        for s in SIDES:
            with k.label('west towers'), k.at(-70.45, 10.2 * s): (tower_far if k.lod == 2 else tower)(k, s > 0, (3, 2) if s > 0 else (3, 0))
        with k.label('west front'), k.at(-76.85, 0, yaw=-90): west_front(k)
        with k.label('nave'): nave(k)
        with k.label('transepts'): transepts(k)
        with k.label('lantern'): lantern(k)
        with k.label('choir'): choir(k)
    with k.label('chapels'): chapels(k)
    with k.label('Lady Chapel'): lady_chapel(k)
    with k.label('chapter house'), plain(k): chapter_house(k); weston_tower(k)
    with k.label('Jerusalem Chamber'): jerusalem(k)
    with k.label('hoarding'): hoarding(k)
    with k.label('column'): column(k, *COLUMN)
    weather(k)
    if k.lod: return
    # White from the ground on the towers, warm on the north side.
    for x, y, aim, kel, p in [(-96, 14, (-77, -9, 24), 3500, 42000), (-96, 16, (-77, 11, 24), 3500, 42000), (-98, 12, (-76, -8, 52), 3700, 95000), (-98, 18, (-76, 12, 52), 3700, 95000), (-80, 34, (-70, 17, 26), 3500, 30000), (-82, 36, (-70, 17, 52), 3700, 70000),
                              (-52, 37, (-52, 14, 14), 3300, 26000), (-34, 37, (-34, 13, 14), 3300, 26000), (-18, 37, (-18, 12, 14), 3300, 26000), (6, 58, (6, 36, 12), 3100, 15000), (6, 60, (6, 36, 30), 3500, 28000), (62, 28, (62, 8, 9), 3300, 9000)]:
        k.flood(x, y, .6, aim, kel, p)


COLUMN = (-121.2, 9.1)
export(site, build, "With the Jerusalem Chamber, the Abbey shop and the Westminster School column. 2026. [exempt laser: the 1 m survey blurs pinnacles, battlements and flying buttresses, and sits 1.75 m west of the map here]")
