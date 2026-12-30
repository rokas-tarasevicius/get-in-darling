"""The Albert Memorial (George Gilbert Scott, 1872), as cleaned and gilded in 1998.
Origin on the podium steps' top landing, 27.2 m OD. Turned 8.3 degrees. Plan from the map (w372965957: a square with four diagonal arms) and heights from a
photograph square to the south front, scaled by the arms: frieze .7 to 2.9, cornice 3.8, capitals 13.3, arch 17.6, cornice 19.1, gable 26.3, pinnacles 31.5,
cross 49.4 (54 m over the terrace at 22.6). Four continents on their pedestals 25 m out at the corners of the gilded railing.
"""
from lib import *
from figures import *

site = Site('albert-memorial', 'Albert Memorial', 526580.4, 179738.6, 27.2, replaces=['w372965957', 'w372965958', 'w372965959', 'w372965960', 'w372965961'], radius=45)
S, M, G, D, L, GR = 'stone-portland', 'marble', 'gilt', 'iron-black', 'lead', 'stone-granite'
YAW = 8.3
PINK, DARK, OLD, GREY = '#a98a80', '#54535a', '#d8c8a4', '#7f7c78'
TERR = -4.62                                                   # the terrace the railing and the continents stand on


def star(half, tip, w):
    """The podium: a square of `half` with an arm w wide along each diagonal, its end `tip` from the centre."""
    r = []; c = cos(pi / 4)
    for i in range(4):
        a = pi / 4 + i * pi / 2 - pi / 2; u = np.array([cos(a), sin(a)]); v = np.array([-u[1], u[0]])
        r += [u * tip - v * w / 2, u * tip + v * w / 2]
        # where the arm meets the next side of the square
        b = a + pi / 4; n = np.array([cos(b), sin(b)]); d = u * 0 + v * w / 2; t = (half - d @ n) / (u @ n); r.append(d + u * t)
        a2 = a + pi / 2; u2 = np.array([cos(a2), sin(a2)]); v2 = np.array([-u2[1], u2[0]]); d2 = -v2 * w / 2; t2 = (half - d2 @ n) / (u2 @ n); r.append(d2 + u2 * t2)
    return [tuple(p) for p in r]


def crowd(k, n, seed):
    """A stretch of the Frieze of Parnassus: n standing figures, close together."""
    def parts():
        rng = random.Random(seed); q = []
        for i in range(n):
            x = (i + .5) * .62 - n * .31; h = rng.uniform(1.72, 1.98)
            q += turned(person(h, robe=rng.random() < .6, arms=((-.34, -.2, rng.uniform(.9, 1.5)), (.34, -.22, rng.uniform(.9, 1.5)))), at=(x, -.1 if i % 2 else -.24, 0), yaw=rng.uniform(-40, 40))
        return [(v * (1, .8, 1), f) for v, f in lump(q)]
    sculpt(k, M, f'crowd{n}{seed}', parts, fine=.045, tris=(n * 330, n * 34, n * 8), smooth=2)


def group(k, kind):
    """A continent or an industry: a tall seated or standing middle figure among others, 3.4 m high and 3 m across."""
    def parts():
        rng = random.Random(kind); q = []
        if kind in ('europe', 'asia', 'africa', 'america'):
            q += [ball((0, .1, .55), (1.25, 1.25, .6))]
            if kind == 'asia': q += [ball((0, .1, 1.35), (.72, 1.15, .75)), ball((0, -1.05, 1.5), (.45, .5, .55)), ball((-.5, -.9, 1.5), (.12, .35, .45)), ball((.5, -.9, 1.5), (.12, .35, .45))] + limb([(0, -1.4, 1.4), (0, -1.65, .9), (.1, -1.55, .4)], (.2, .15, .1))
            elif kind == 'africa': q += [ball((0, .2, 1.3), (.55, 1.1, .55)), ball((0, .3, 1.8), (.35, .5, .35))] + limb([(0, -.8, 1.3), (0, -1.3, 1.5), (0, -1.35, 2.2)], (.28, .2, .16)) + [ball((0, -1.5, 2.25), (.13, .32, .15))]
            elif kind == 'america': q += [ball((0, .1, 1.35), (.62, 1.1, .6)), ball((0, -.8, 1.5), (.55, .5, .65)), ball((0, -1.25, 1.25), (.32, .35, .4))]
            else: q += [ball((0, .1, 1.35), (.5, 1.1, .55)), ball((0, -.95, 1.6), (.3, .4, .35)), ball((0, -1.3, 1.5), (.2, .3, .2))]
            q += turned(person(1.9, sit=1, arms=((-.4, -.3, 1.6), (.5, -.2, 2.0))), at=(0, .15, 1.45), yaw=rng.uniform(-20, 20))
            for a in (35, 125, 215, 305): q += turned(person(1.85, robe=rng.random() < .5, sit=rng.random() < .5, arms=((-.4, -.3, 1.1), (.3, -.3, 1.4))), at=(1.25 * sin(radians(a)), -1.25 * cos(radians(a)), .1), yaw=a + rng.uniform(-25, 25))
        else:
            q += [ball((0, 0, .4), (1.0, 1.0, .5))] + turned(person(2.3, arms=((-.45, -.3, 1.3), (.5, -.25, 1.9))), at=(0, .1, .6))
            for a in (20, 140, 260): q += turned(person(1.75, robe=rng.random() < .4, sit=rng.random() < .6, arms=((-.4, -.35, 1.1), (.35, -.35, 1.1))), at=(.85 * sin(radians(a)), -.85 * cos(radians(a)), .05), yaw=a)
        return q
    sculpt(k, M, kind, parts, fine=.05, tris=(3300, 700, 90), smooth=2)


def angel(k, h, wings=False, mat=G):
    def parts(): return person(1.8, arms=((-.42, -.25, 1.2), (.36, -.35, 1.35))) + (wing(1, .9, .7) + wing(-1, .9, .7) if wings else [])
    s = h / 1.8
    with k._set(M=k.M @ place(scale=s)): sculpt(k, mat, 'angel' + ('w' if wings else ''), parts, fine=.05, tris=(520, 110, 18), smooth=1)


def albert(k):
    def parts():
        q = person(1.8, robe=False, sit=1, arms=((-.36, -.3, 1.0), (.34, -.4, .95)))
        q += [ball((0, .16, .95), (.34, .24, .6)), ball((0, .1, .5), (.42, .4, .5)), ball((-.34, .0, .8), (.13, .3, .4)), ball((.34, 0, .8), (.13, .3, .4)), ball((0, -.12, 1.62), (.07, .07, .07))]
        q += limb([(.34, .1, 1.3), (.42, 0, .8), (.44, -.05, .1)], (.13, .16, .16)); return q
    with k._set(M=k.M @ place(scale=2.72)): sculpt(k, G, 'albert', parts, fine=.024, tris=(7000, 1400, 120), smooth=2)


def pier(k):
    """The clustered columns at one corner, foot at 3.8, capitals to 13.3; the bronze Sciences stand against it."""
    with k.stain(DARK): k.lathe(GR, [(1.35, 3.7), (1.35, 4.3), (1.15, 4.5), (1.1, 5.2), (1.0, 5.4)], n=8)
    for i in range(4):
        a = pi / 4 + i * pi / 2; x, y = .62 * cos(a), .62 * sin(a)
        with k.stain(PINK): k.lathe(GR, [(.36, 5.3), (.33, 12.2)], x=x, y=y, n=k.pick(12, 6, 3))
        if k.lod < 2:
            for z in ((5.3, 7.9) if k.lod == 0 else (7.9,)): k.lathe(G if z > 6 else D, [(.36, 0), (.42, .06), (.42, .2), (.36, .26)], x=x, y=y, z=z, n=k.pick(12, 6, 4))
    k.lathe(G if k.lod < 2 else S, [(.72, 12.1), (.85, 12.5), (1.2, 12.95), (1.3, 13.0), (1.3, 13.3)], n=8)
    if k.lod < 2: k.lathe(D, [(.95, 12.0), (1.0, 12.1), (.95, 12.2)], n=8)


def arch_side(k):
    with k.stain(OLD): _arch_side(k)


def _arch_side(k):
    """One face of the canopy between two piers: frame centred on the face, 9.0 m wide between outer faces."""
    w = 4.75; a = arch(5.6, 17.55 - 13.3, 'pointed', rise=17.55 - 13.3, x=0, z=13.3, n=k.pick(8, 4, 2))
    ring = [(-w, 13.3), (w, 13.3), (w, 19.0), (-w, 19.0)]
    hole = [(x, z) for x, z in a if z > 13.3 + 1e-6]; poly = [(-2.8, 13.3), (-w, 13.3), (-w, 19.0), (w, 19.0), (w, 13.3), (2.8, 13.3), *hole]
    k.extrude(S, poly, (0, .9), skip='')
    path = [(2.8, 13.3), *hole, (-2.8, 13.3)]
    for d, p, m in ((.05, .16, S), (.42, .12, G), (.75, .16, S)) if k.lod == 0 else ((.3, .14, G),):
        k.trim(m, path, [(d, 0), (d + .04, p), (d + .24, p), (d + .3, 0)], 0)
    if k.lod == 0:                                                     # gilt cusps under the arch, and the mosaics in the spandrels
        k.trim(D, path, [(-.05, -.5), (-.05, -.3), (.02, -.3), (.02, -.5)], 0)
        n = len(path)
        for i in range(1, n - 1): k.lathe(G, [(0, -.12), (.13, 0), (0, .12)], x=path[i][0] * 1.17, y=-.2, z=13.3 + (path[i][1] - 13.3) * 1.13, n=4)
    for s in (-1, 1):
        t = [(s * 4.3, 14.6), (s * 4.3, 18.1), (s * 1.0, 18.1), (s * 2.4, 17.0), (s * 3.5, 15.4)]
        k.plate('gold-mosaic', t[::s], y=-k.air * 1.5)
        if k.lod == 0:
            for x, z, c in ((3.6, 16.6, '#7b3a35'), (2.9, 17.2, '#4d6a86'), (4.0, 15.6, '#5a7f63')):
                with k.tint(c): k.plate('paint', [(s * x - .25, z), (s * x + .25, z), (s * x + .2, z + .8), (s * x, z + 1.05), (s * x - .2, z + .8)][::1], y=-k.air * 3)
    k.lod < 2 and k.box(S, (-w, w), (-.12, 0), (18.25, 18.95), skip='back')
    if k.lod == 0:
        k.plate(G, rect(2 * w - .4, .42, 0, 18.4), y=-.12 - k.air); k.text(D, 'QUEEN VICTORIA AND HER PEOPLE', 0, 18.45, .28, .02, y=-.13 - k.air)
    # cornice with its corbels, then the gable
    k.box(D, (-w - .35, w + .35), (-.5, .3), (18.95, 19.15), skip=''); k.box(S, (-w - .55, w + .55), (-.7, .3), (19.15, 19.5), skip='')
    if k.lod == 0:
        for i in range(18): k.box(S, (-4.5 + i * .53 - .09, -4.5 + i * .53 + .09), (-.42, -.1), (18.72, 18.96), skip='back top')
    g = [(-4.95, 19.45), (4.95, 19.45), (0, 26.2)]
    k.extrude(S, g, (-.35, .6), skip='back'); 
    with k.stain('#6f6d70'): k.plate(S, [(-4.0, 19.75), (4.0, 19.75), (0, 25.2)], y=-.35 - k.air)
    if k.lod < 2: k.plate('gold-mosaic', [(-2.75, 19.95), (2.75, 19.95), (0, 23.8)], y=-.35 - 2.2 * k.air)
    if k.lod < 2:                                                      # an enthroned Muse in red on the gold
        y = -.35 - 3.4 * k.air
        for c, r in (('#8f3b2f', [(-.75, 20.05), (.75, 20.05), (.62, 21.1), (.36, 21.9), (.14, 22.1), (-.14, 22.1), (-.36, 21.9), (-.62, 21.1)]), ('#d8a98c', circle(.2, 10, 0, 22.28)), ('#59655f', [(-1.55, 20.05), (-.95, 20.05), (-.98, 21.2), (-1.5, 21.2)]), ('#59655f', [(.95, 20.05), (1.55, 20.05), (1.5, 21.2), (.98, 21.2)])):
            with k.tint(c): k.plate('paint', r, y=y)
    k.trim(G, [(5.05, 19.4), (0, 26.35), (-5.05, 19.4)], [(-.3, -.2), (-.3, .5), (.12, .5), (.12, -.2)] if k.lod < 2 else [(-.3, .5), (.12, .5)], 0, caps=False)
    if k.lod < 2:
        for s in (-1, 1):
            n = k.pick(16, 6, 0)
            for i in range(n): t = (i + .5) / n; k.lathe(G, [(0, -.24), (.24, 0), (0, .34)], x=s * 5.1 * (1 - t), y=-.15, z=19.7 + 6.85 * t, n=4)
            k.trim(D, [(s * 4.35, 19.7), (s * .15, 25.45)][::s], [(-.05, 0), (-.05, .1), (.05, .1), (.05, 0)], -.36)
        k.lathe(G, [(.12, 26.1), (.3, 26.5), (.34, 26.8), (.1, 27.1), (.22, 27.4), (0, 27.9)], n=6)


def corner_pinnacle(k):
    with k.stain(GREY):
        k.box(S, (-.6, .6), (-.6, .6), (13.3, 19.0), skip='bottom top')
        k.box(S, (-.6, .6), (-.6, .6), (19.4, 25.2), skip='bottom')
        if k.lod == 0:
            for a in range(4):
                with k.at(yaw=90 * a):
                    with k.stain('#4c4444'): k.plate(S, rect(.62, 2.6, 0, 21.6), y=-.6 - k.air)
                    k.extrude(S, [(-.72, 24.8), (.72, 24.8), (0, 26.6)], (-.7, 0)); k.trim(G, [(.75, 24.8), (0, 26.7), (-.75, 24.8)], [(-.06, 0), (-.06, .08), (.04, .08), (.04, 0)], -.7)
        k.lathe(S, [(.75, 25.0), (.32, 28.2), (.12, 30.4)], n=k.pick(8, 6, 4)); k.lathe(G, [(.1, 30.3), (.32, 30.8), (.3, 31.0), (.08, 31.3), (.16, 31.5), (0, 32.0)] if k.lod < 2 else [(.1, 30.3), (.32, 30.9), (0, 32.0)], n=k.pick(8, 5, 4))
        if k.lod == 0: k.lathe(G, [(.52, 26.3), (.6, 26.4), (.5, 26.5)], n=8)


def fleche(k):
    """The metal spire: dark lead with gilt bands, three tiers of gilt figures, orb and cross."""
    dark = lambda: k.stain('#474a55'); n = 8
    with dark():
        k.box(L, (-2.0, 2.0), (-2.0, 2.0), (22.5, 27.3), skip='bottom'); k.box(L, (-1.55, 1.55), (-1.55, 1.55), (27.3, 30.2), skip='bottom')
        for s in (-1, 1):
            for t in (-1, 1): k.box(L, (s * 1.62 - .22, s * 1.62 + .22), (t * 1.62 - .22, t * 1.62 + .22), (25.5, 28.2)); k.box(L, (s * 1.12 - .16, s * 1.12 + .16), (t * 1.12 - .16, t * 1.12 + .16), (30.4, 34.0), skip='top bottom')
        k.box(L, (-.55, .55), (-.55, .55), (30.4, 34.0), skip='top bottom')
        k.box(L, (-1.4, 1.4), (-1.4, 1.4), (33.9, 34.35)); k.lathe(L, [(1.55, 34.35), (1.2, 36.2), (.85, 38.8)], n=4, turn=45)
        k.box(L, (-.7, .7), (-.7, .7), (38.8, 39.1)); k.box(L, (-.32, .32), (-.32, .32), (39.1, 42.0), skip='bottom top'); k.box(L, (-.55, .55), (-.55, .55), (41.6, 41.9)); k.lathe(L, [(.26, 41.9), (.14, 45.0)], n=6)
    for z, r, h in ((27.2, 2.1, .16), (30.15, 1.95, .3), (34.2, 1.5, .2), (39.0, .78, .14), (41.8, .62, .12)):
        r += k.pick(0, .03, .14); k.box(G, (-r, r), (-r, r), (z, z + h + k.pick(0, .03, .14)))
    if k.lod < 2:
        with k.piece() as p:                                             # one face: gilt panel, gablet
            with k.stain('#39577a'): k.plate(L, rect(1.5, 1.9, 0, 27.8), y=-1.55 - k.air)
            k.trim(G, rect(1.5, 1.9, 0, 27.8), [(-.08, 0), (-.08, .07), (.06, .07), (.06, 0)], -1.55, closed=True)
            k.lathe(G, [(0, 28.1), (.32, 28.7), (.22, 29.0), (.3, 29.3), (0, 29.7)], y=-1.6, n=6)
            with dark(): k.extrude(L, [(-1.15, 34.3), (1.15, 34.3), (0, 37.4)], (-1.32, -.4))
            k.trim(G, [(1.2, 34.3), (0, 37.55), (-1.2, 34.3)], [(-.12, 0), (-.12, .1), (.05, .1), (.05, 0)], -1.32)
            with k.shade(.3): k.plate(D, arch(.95, 1.7, 'pointed', x=0, z=34.45, n=k.pick(5, 2, 1)), y=-1.32 - k.air)
            for s in (-1, 1): k.trim(G, [(s * 1.9, 24.0), (s * 1.9, 27.2)][::1], [(-.05, 0), (-.05, .06), (.05, .06), (.05, 0)], -2.0)
        k.stamp(p, [(0, 0, 0, a) for a in (0, 90, 180, 270)])
        for s in (-1, 1):
            for t in (-1, 1): k.lathe(G, [(.16, 34.3), (.1, 36.6), (.18, 36.8), (0, 37.5)], x=s * 1.3, y=t * 1.3, n=4)
    for tier, r, h, z in (('low', 1.62, 3.0, 30.45), ('mid', .62, 2.45, 39.15), ('top', .34, 2.5, 42.0)):
        if k.lod == 2 and tier == 'mid': continue
        for i in range(4):
            a = 90 * i + (0 if tier == 'low' else 45); t = radians(a)
            with k.at(r * sin(t), -r * cos(t), z, yaw=a): angel(k, h, tier != 'low')
    for i in range(4):
        t = radians(45 + 90 * i)
        with k.at(2.45 * sin(t), -2.45 * cos(t), 28.25, yaw=45 + 90 * i): angel(k, 1.9)
    k.lathe(G, [(.12, 44.6), (.5, 45.0), (.55, 45.4), (.45, 45.8), (.12, 46.1), (.1, 46.4)], n=k.pick(12, 6, 4))
    k.box(G, (-.11, .11), (-.11, .11), (46.3, 49.4)); k.box(G, (-.95, .95), (-.11, .11), (47.95, 48.25))
    if k.lod == 0:
        for x, z in ((-1.0, 48.1), (1.0, 48.1), (0, 49.45), (0, 47.1)): k.lathe(G, [(0, -.2), (.2, 0), (0, .2)], x=x, z=z, n=4)


def ground_works(k):
    """Steps, terrace railing, continents."""
    def sq(h, x=0, y=0): return [(x - h, y - h), (x + h, y - h), (x + h, y + h), (x - h, y + h)]
    # two broad flights: from the terrace to a landing, and on to the podium
    n = k.pick(28, 8, 2)
    with k.stain('#c9c7c4'):
        for i in range(n):
            f = (i + 1) / n; h = np.interp(i, [0, n / 2 - 1, n / 2, n - 1], [17.0, 15.2, 13.9, 10.6]) if n > 2 else (16.4, 12.4)[i]
            k.prism(GR, sq(h), (TERR + 4.62 * i / n - (1.6 if i == 0 else .02), TERR + 4.62 * f), skip='bottom')
    C = [(-15.6, -20.9), (21.0, -20.9), (21.0, 15.7), (-15.6, 15.7)]
    cx = 18.3; pts = [(-cx, -cx), (cx, -cx), (cx, cx), (-cx, cx)]
    for (x, y), name in zip(pts, ('europe', 'asia', 'africa', 'america')):
        with k.at(x, y, TERR, yaw=0 if y < 0 else 180):
            k.box(GR, (-2.35, 2.35), (-2.35, 2.35), (-1.5, .7), skip='bottom', bevel=.04); k.box(GR, (-2.1, 2.1), (-2.1, 2.1), (.7, 2.3), skip='bottom'); k.box(GR, (-2.3, 2.3), (-2.3, 2.3), (2.3, 2.7), bevel=.05)
            if k.lod == 0:
                with k.stain('#a8564a'):
                    for a in range(4):
                        with k.at(yaw=90 * a): k.plate(GR, rect(3.3, 1.15, 0, .95), y=-2.1 - k.air)
            with k.at(0, 0, 2.65), k._set(M=k.M @ place(z=2.65, scale=1.12)): 
                pass
            with k._set(M=k.M @ place(z=2.65, scale=1.18)): group(k, name)
    # the gilded railing
    for a, b in zip(pts, pts[1:] + pts[:1]):
        L_ = 2 * cx - 4.7; m = int(L_ / 3.0); w = L_ / m
        with k.on(a, b):
            if k.lod < 2:
                with k.piece() as p:
                    for z in (.25, .62, 1.5, 1.75): k.box('gilt', (0, w), (-.03, .03), (z, z + .05), skip='left right')
                    if k.lod == 0:
                        for i in range(14): x = w * (i + .5) / 14; k.box('gilt', (x - .012, x + .012), (-.012, .012), (.1, 1.78), skip='top bottom')
                        with k.tint('#8c1f1c'):
                            for q in (((.1, .66), (w - .1, 1.5)), ((w - .1, .66), (.1, 1.5))): k.tube('iron-painted', [(q[0][0], 0, q[0][1]), (q[1][0], 0, q[1][1])], .025, n=4)
                    else: k.quad('gilt', (0, 0, .62), (w, 0, .62), (w, 0, 1.5), (0, 0, 1.5)) if False else None
                    with k.tint('#7a2320'): k.box('iron-painted', (-.07, .07), (-.07, .07), (-.8, 2.0), skip='bottom')
                    k.lathe('gilt', [(.05, 2.0), (.13, 2.15), (0, 2.4)], n=4)
                k.stamp(p, [(2.35 + w * i, 0, TERR) for i in range(m)])


def build(k):
    with k.at(0, 0, yaw=YAW):
        with k.label('steps'): ground_works(k)
        with k.label('podium'):
            r = star(5.55, 9.05, 2.6)
            with k.stain(PINK): k.prism(GR, offset(r, .28), (-.6, .7), skip='bottom', bevel=.05)
            k.prism(M, offset(r, -.25), (.7, 3.0), skip='bottom'); k.moulding(S, offset(r, -.1), 2.92, .5, .42, 'cornice'); k.prism(S, offset(r, .1), (3.1, 3.75), skip='bottom')
            for i, w in k.edges(offset(r, -.25), .72):
                if k.lod == 2: continue
                n = max(2, int(w / .62))
                with k._set(M=k.M @ place(w / 2) @ np.diag([w / (n * .62), 1, 1, 1])): crowd(k, n, i % 2)
        with k.label('groups'):
            for i, name in enumerate(('agriculture', 'manufactures', 'commerce', 'engineering')):
                a = -45 + 90 * i; t = radians(a)
                with k.at(7.55 * cos(t), 7.55 * sin(t), 3.72, yaw=a + 90): group(k, name)
        with k.label('statue'):
            with k.stain(PINK): k.box(GR, (-1.75, 1.75), (-1.75, 1.75), (3.7, 4.9), skip='bottom'); k.box(GR, (-1.4, 1.4), (-1.4, 1.4), (4.9, 5.7), skip='bottom')
            k.box(S, (-1.3, 1.3), (-1.3, 1.3), (5.7, 6.7), skip='bottom'); 
            with k.stain(PINK): k.box(GR, (-1.55, 1.55), (-1.55, 1.55), (6.7, 7.05))
            if k.lod == 0:
                for a in range(4):
                    with k.at(yaw=90 * a):
                        for x in (-.8, 0, .8): k.lathe(G, [(0, -.25), (.22, 0), (0, .25)], x=x, y=-1.3, z=6.2, n=4)
            k.box(G, (-1.1, 1.1), (-1.25, 1.2), (7.05, 7.4), skip='bottom')
            with k.at(0, .2, 7.35): albert(k)
        with k.label('canopy'):
            with k.piece() as p: pier(k); corner_pinnacle(k)
            q = 4.0; k.stamp(p, [(s * q, t * q) for s in (-1, 1) for t in (-1, 1)])
            for a in range(4):
                with k.at(yaw=90 * a), k.at(0, -4.72): arch_side(k)
                if k.lod < 2:                                          # bronze figures: Sciences at the piers, and above
                    for s in (-1, 1):
                        for z in (8.1, 14.3):
                            with k.at(yaw=90 * a), k.at(s * 5.05, -4.55, z, yaw=s * 45):
                                k.lathe(D if z < 10 else S, [(.12, -.7), (.36, -.1), (.36, 0)], n=6)
                                if a in (0, 2): angel(k, 2.5, mat=D)
            with k.stain('#43538a'), k.shade(.55): k.floor(L, [(-4.4, -4.4), (4.4, -4.4), (4.4, 4.4), (-4.4, 4.4)], z=18.2, down=True)
            with k.stain('#5d6068'):
                for a in range(4):
                    with k.at(yaw=90 * a):
                        for s in (-1, 1): k.quad(L, *[(s * 4.6, -4.4, 19.5), (0, -4.4, 26.0), (0, 0, 26.0), (s * 4.6, 0, 19.5)][::-s])
        with k.label('spire'): fleche(k)
        if k.lod == 0:
            for a in range(4):
                t = radians(45 + 90 * a); c, s = cos(t), sin(t)
                k.flood(c * 14, s * 14, -.1, (c * 3, s * 3, 9), 3000, 7000); k.flood(c * 14, s * 14, -.1, (0, 0, 24), 3000, 17000); k.flood(c * 14, s * 14, -.1, (0, 0, 38), 3000, 34000)
                u = radians(90 * a); k.flood(cos(u) * 13, sin(u) * 13, -1, (cos(u) * 4, sin(u) * 4, 2), 3200, 3000); k.flood(cos(u) * 13, sin(u) * 13, -1, (0, 0, 16), 3000, 10000)


export(site, build, 'Gilded and cleaned as since 1998. [exempt footprint: the outline is the podium with the reliefs, turned as mapped] [exempt laser: the survey sees through the open canopy and misses the spire]')
