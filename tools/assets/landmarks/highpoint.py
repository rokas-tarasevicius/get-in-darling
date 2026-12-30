"""Highpoint (UNCLE Elephant & Castle), Newington Butts: 45 floors and a crown of four steel arms, by Rogers Stirk Harbour and Partners, 2017.

Square of 26 m by the map (1446012180, 966516161, 966516160), moved 1.5 m west to where the laser has it. Heights by the laser over the pavement:
main roof 136 m, glass storey 140, plant 143. The arms are measured from Commons "Highpoint building London" (the roof's 26 m as the scale): tips at
149.5 m, ring at 146. Faces from geograph 7930236: 5.4 m of balcony, 4.3 of grey panels, 6.6 of blue-framed glass, and back again."""
from elephant import *

X0, Z0 = 1820.7, 1227.9
site = Site('highpoint', 'Highpoint (UNCLE Elephant & Castle)', **spot(X0, Z0), y=4.1, radius=24, replaces=['w1446012180', 'w1446012181', 'w966516161', 'w966516160'])
at = At(X0, Z0)
S, E, N, W = (1818.2, 1246.2), (1839.0, 1230.6), (1823.3, 1209.6), (1802.5, 1225.1)
GREY, JOINT, BLUE, SLAB, RAIL, STEEL, DARK = '#918e8c', '#6e6b69', '#4a66a0', '#8f918a', '#93aaa5', '#8a949f', '#2b2f34'
BASE = -3.; Z = 4.2; H = 3.0; NF = 44; TOP = Z + NF * H; OUT = 1.5


def corner(k, g, x0, x1, left):
    """The balconies of one corner on one face; the left one also turns the corner."""
    zs = [Z + i * H for i in range(NF)]; a = x0 - (OUT if left else 0)
    if k.lod == 2:
        [runs(g, x0, x1, z, z + 4 * H, -.02, 2) for z in np.arange(Z, TOP - .5, 4 * H)]; Q = zs[1::2]
        for t, c, q in ((SLAB, .8, lambda z: [(a, -OUT, z - .5), (x1, -OUT, z - .5), (x1, -OUT, z + .1), (a, -OUT, z + .1)]), (RAIL, 1, lambda z: [(a, -OUT, z + .1), (x1, -OUT, z + .1), (x1, -OUT, z + 1.3), (a, -OUT, z + 1.3)]), (SLAB, .3, lambda z: [(a, 0, z - .5), (x1, 0, z - .5), (x1, -OUT, z - .5), (a, -OUT, z - .5)])):
            with k.tint(t), k.shade(c): k._quads('paint', [q(z) for z in Q])
        with k.tint(SLAB), k.shade(.6): k._quads('paint', [[(a, -OUT, z + .1), (x1, -OUT, z + .1), (x1, 0, z + .1), (a, 0, z + .1)] for z in Q])
        if left:
            with k.tint(RAIL): k._quads('paint', [[(a, 0, z - .5), (a, -OUT, z - .5), (a, -OUT, z + 1.3), (a, 0, z + 1.3)] for z in Q])
        return
    for z in zs: g.pane(x0, x1, z + .3, z + H - .05, 0)
    with k.tint(DARK): k._quads('paint', [[(x0, -.02, z), (x1, -.02, z), (x1, -.02, z + .3), (x0, -.02, z + .3)] for z in zs])
    with k.piece() as p:
        with k.tint(SLAB): k.box('paint', (a, x1), (-OUT, 0), (-.26, 0), skip='')
        with k.tint(RAIL):
            r = [[(a, -OUT + .04, .04), (x1, -OUT + .04, .04), (x1, -OUT + .04, 1.12), (a, -OUT + .04, 1.12)]]
            if left: r.append([(a + .04, 0, .04), (a + .04, -OUT, .04), (a + .04, -OUT, 1.12), (a + .04, 0, 1.12)])
            else: r.append([(x0 + .02, 0, .04), (x0 + .02, -OUT, .04), (x0 + .02, -OUT, 1.12), (x0 + .02, 0, 1.12)])
            if left: r.append([(x1 - .02, -OUT, .04), (x1 - .02, 0, .04), (x1 - .02, 0, 1.12), (x1 - .02, -OUT, 1.12)])
            k._quads('paint', r + [q[::-1] for q in r])
        if k.lod == 0:
            with k.tint('#6a7074'): k.box('paint', (a, x1), (-OUT, -OUT + .08), (1.12, 1.18), skip='bottom'); [k.box('paint', (x - .03, x + .03), (-.06, 0), (.3, H - .26), skip='back top bottom') for x in np.linspace(x0, x1, 5)[1:-1]]
    k.stamp(p, [(0, 0, z) for z in zs])


def face(k, A, B, seed):
    a, b = at(A, B); w = math.dist(a, b); g = Glass(k, seed); c = w / 2
    with k.on(a, b):
        corner(k, g, 0, 5.4, True); corner(k, g, w - 5.4, w, False)
        for x0, x1 in ((5.4, c - 3.3), (c + 3.3, w - 5.4)):
            with k.tint(GREY): k.box('paint', (x0, x1), (-.35, .2), (BASE, TOP + 1.), skip='back bottom')
            if k.lod < 2:
                with k.tint(JOINT):
                    m = (x0 + x1) / 2; k.box('paint', (m - .07, m + .07), (-.35 - k.air, -.35), (Z, TOP + .9), skip='back top bottom')
                    for i in range(0, NF, 1 if k.lod == 0 else 3): k.box('paint', (x0, x1), (-.35 - k.air * .9, -.35), (Z + i * H - .03, Z + i * H + .03), skip='back left right top bottom')
        strip_glass(k, g, c - 3.3, c + 3.3, Z, TOP, H, metal=BLUE, slab=.55, slab_tint='#5d6f8c', cols=6)
        if k.lod == 0:
            with k.tint('#8b919a'): k._quads('paint', [[(x, -.03, z + .55), (x + 1.1, -.03, z + .55), (x + 1.1, -.03, z + H), (x, -.03, z + H)] for i, z in enumerate(rows(Z, TOP, H)) for x in ((c - 2.2, c + 1.1) if i % 2 else (c - 1.1, c + 1.1))])
        with k.tint(DARK): k.box('paint', (c - 3.3, c + 3.3), (-.1, .2), (TOP, TOP + 1.), skip='back')
        with k.tint(BLUE): k.box('paint', (c - 3.4, c + 3.4), (-.12, 0), (Z - .4, Z), skip='back')
        for x0, x1 in ((.6, 5.0), (c - 3., c + 3.), (w - 5., w - .6)): k.plate('glass-shop', [(x0, .1), (x1, .1), (x1, 3.7), (x0, 3.7)], y=-max(.04, k.air * 1.08))
        with k.tint(DARK): k.plate('paint', [(0, BASE), (w, BASE), (w, Z), (0, Z)])
        g.draw()


def beam(k, p, q, r0, r1):
    """A square steel arm that grows thin towards q."""
    p, q = np.array(p, float), np.array(q, float); d = unit(q - p); s = unit(np.cross(d, (0, 0, 1))); u = np.cross(s, d)
    ring = lambda c, r: [tuple(c + s * r * x * .6 + u * r * y) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    A, B_ = ring(p, r0), ring(q, r1)
    for i in range(4): j = (i + 1) % 4; k.quad('paint', A[j], A[i], B_[i], B_[j])
    k.quad('paint', *B_[::-1]); k.quad('paint', *A)


def crown(k):
    a, b = at(S, E); yaw = degrees(atan2(b[1] - a[1], b[0] - a[0]))
    sq = lambda r: [(-r, -r), (r, -r), (r, r), (-r, r)]
    with k.at(0, 0, 0, yaw=yaw):
        k.floor('lead', sq(12.8), z=TOP + .5)
        for i, w in k.edges(sq(9.1)):    # the glass storey, set back
            g = Glass(k, 60 + i); [g.pane(x, x + w / 5, TOP + .6, 140.2, 0) for x in np.arange(5) * w / 5]; g.draw()
            if k.lod < 2:
                with k.tint(BLUE): [k.box('paint', (x - .06, x + .06), (-.1, 0), (TOP + .6, 140.2), skip='back top bottom') for x in np.linspace(.06, w - .06, k.pick(13, 6, 2))]
            with k.tint(STEEL): k.box('paint', (-.2, w + .2), (-.2, .3), (140.2, 140.6), skip='')
        k.floor('lead', sq(9.), z=140.5)
        with k.tint('#6b7178'): k.prism('paint', sq(5.6), (140.5, 143.2), skip='bottom')
        with k.tint('#c79a1e'):    # yellow edge of the top balconies
            for i, w in k.edges(sq(13.)): [k.box('paint', x, (-OUT - .06, 0), (TOP - .1, TOP + .12), skip='') for x in ((-OUT, 5.4), (w - 5.4, w))]
        with k.tint(STEEL):
            for sx in (-1, 1):
                for sy in (-1, 1):
                    P = lambda x, y, z: (sx * x, sy * y, z); root = P(5.3, 5.3, 142.4); tip = P(13.3, 13.3, 149.5); ring = P(1.7, 1.7, 146.1)
                    beam(k, P(5.3, 5.3, TOP + .5), root, .75, .7); beam(k, root, tip, .85, .34); beam(k, root, ring, .7, .4)
                    if k.lod < 2:
                        n = k.pick(5, 3, 3); r = k.pick(.035, .05, .05)
                        for q in (P(13.1, 13.4, TOP + 1), P(13.4, 13.1, TOP + 1)): k.tube('paint', [tip, q], r, n=n, caps=False)
                        k.tube('paint', [tip, P(1.7, 1.7, 146.4)], r, n=n, caps=False); k.tube('paint', [P(9.3, 9.3, 146.), P(1.7, 1.7, 146.2)], r, n=n, caps=False)
            for p, q in zip(sq(1.7), sq(1.7)[1:] + sq(1.7)[:1]): beam(k, (*p, 146.1), (*q, 146.1), .3, .3)


def build(k):
    for i, (p, q) in enumerate(((S, E), (E, N), (N, W), (W, S))):
        with k.label('faces'): face(k, p, q, 10 + i)
    with k.label('crown'): crown(k)


export(site, build, note='Highpoint, called UNCLE Elephant & Castle by its landlord.')
