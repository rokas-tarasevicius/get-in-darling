"""The four granite obelisks at the ends of Lambeth Bridge (Blomfield, 1932). The bridge itself is drawn by src/view/city/walls/bridges.ts.
OSGB origin 530397, 178963. Places and size of the foot from OSM (1.85 m square); heights read off street photographs of 2016 and 2023
in proportion to that foot: pedestal 3.9 m, shaft to 9.1, pine cone to 10.6.
"""
from lib import *

SPOTS = (('w1184547775', 0), ('w1184547776', 0), ('w256598687', -5), ('w1184547774', -5))
site = Site('lambeth-bridge', 'Lambeth Bridge obelisks', 530397, 178963, replaces=[s[0] for s in SPOTS], radius=160)
G = 'stone-granite'


def obelisk(k):
    sq = lambda s: rect(2 * s, 2 * s, 0, -s)
    k.prism(G, sq(1.16), (-4, .32), skip='bottom', bevel=.03); k.prism(G, sq(1.06), (.32, .62), skip='bottom', bevel=.05)
    if k.lod < 2:
        k.sweep(G, sq(.9), [(.12, .62), (.1, .72), (0, .8), (0, 2.75), (.06, 2.82), (.08, 2.95), (.24, 3.05), (.27, 3.18), (.1, 3.27), (-.1, 3.3)])
        for s in (.905,):                                                  # sunk panels on the four faces
            for i, w in k.edges(sq(s)): k.trim(G, rect(w - .62, 1.45, w / 2, 1.03), [(-.05, 0), (-.02, .035), (.02, .035), (.05, 0)], closed=True) if k.lod == 0 else None
        k.sweep(G, sq(.74), [(.08, 3.25), (.08, 3.4), (0, 3.48), (0, 3.86), (.05, 3.92), (.05, 4.02), (-.02, 4.1), (-.08, 4.12)])
        if k.lod == 0:
            with k.piece() as p: k.box(G, (-.05, .05), (-.035, 0), (0, .34), skip='back', bevel=.01)
            k.stamp(p, k.along(sq(.74), .21, z=3.5))
    else: k.prism(G, sq(.92), (.6, 3.2), skip='bottom'); k.prism(G, sq(.76), (3.2, 4.1), skip='bottom')
    b, t = .64, .37; k.lathe(G, [(b * sqrt(2), 4.08), (t * sqrt(2), 8.72)], n=4, turn=45)
    if k.lod < 2:
        for z in (5.35, 7.05):                                             # the courses show as thin shadow lines
            s = b + (t - b) * (z - 4.08) / 4.64; k.sweep(G, sq(s), [(-.01, z), (.022, z + .02), (.022, z + .1), (-.01, z + .12)])
        k.sweep(G, sq(t), [(0, 8.62), (.09, 8.7), (.1, 8.82), (-.05, 8.9), (-.2, 8.94)])
    k.lathe(G, [(.17, 8.9), (.15, 9.02), (.27, 9.16), (.3, 9.26), (.2, 9.3)], n=k.pick(16, 8, 4))
    # the pine cone: rows of scales
    f = lambda t: .36 * sin(pi * min(1, .16 + t * .84)) ** .8 * (1 - .25 * t) + .02
    k.lathe(G, [(f(t), 9.28 + 1.22 * t) for t in np.linspace(0, 1, k.pick(10, 7, 4))] + [(0, 10.56)], n=k.pick(16, 10, 5))
    if k.lod == 0:
        with k.piece() as p: k.mesh(G, [(-.075, 0, 0), (.075, 0, 0), (0, 0, .17), (0, -.06, .07)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)])
        q = []
        for r in range(9):
            z = 9.33 + r * .125; n = 11 if r < 7 else 7
            for i in range(n): a = 2 * pi * (i + .5 * (r % 2)) / n; R = f((z - 9.28) / 1.22) - .01; q.append((R * cos(a), R * sin(a), z, degrees(a) + 90))
        k.stamp(p, q)


def build(k):
    with k.stain('#fbf1e2'):
        with k.piece() as p: obelisk(k)
        for id, yaw in SPOTS:
            o = np.array(site.outline(id)); c = (o.min(0) + o.max(0)) / 2; k.stamp(p, [(*c, FOOT[id], yaw)])


#: pavement at the foot of each, metres above datum, as the game has it
FOOT = {i: z - site.y for i, z in (('w1184547775', 6.3), ('w1184547776', 6.3), ('w256598687', 6.2), ('w1184547774', 6.2))}
export(site, build, 'Four obelisks with pine cones; the bridge comes from the walls. 2026. [exempt laser: too slim for a 1 m survey] [exempt ground: stands on the bridge approaches]')
