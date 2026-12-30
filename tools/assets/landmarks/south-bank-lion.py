"""The South Bank Lion (Woodington, Coade stone, 1837) on its granite pedestal at the Lambeth end of Westminster Bridge.
OSGB origin 530602.4, 179674.9. Foot 4.5 by 5.6 m from OSM, turned 5 degrees; top at 14.4 m OD in the laser, pavement 8.0.
He stands facing south across the road, head turned a little to the bridge. From street photographs of June and July 2025.
"""
from lib import *
from figures import *

site = Site('south-bank-lion', 'South Bank Lion', 530602.4, 179674.9, y=8.0, replaces=['w256759731'], radius=20)
G, C = 'stone-granite', 'marble'


def beast():
    q = [ball((0, .15, 1.55), (.47, 1.1, .5)), ball((0, -.72, 1.6), (.55, .62, .74)), ball((0, 1.0, 1.62), (.47, .52, .55)), ball((0, .35, 1.75), (.36, .9, .36))]
    for s in (-1, 1):
        y = -.18 if s < 0 else .1                                            # one foreleg leads
        q += limb([(s * .33, -.85, 1.5), (s * .37, -.92 + y * .6, .95), (s * .37, -.95 + y, .52), (s * .37, -.93 + y, .2)], (.27, .2, .155, .165))
        q += [ball((s * .37, -1.06 + y, .14), (.2, .27, .15)), ball((s * .4, -.72, 1.6), (.26, .36, .5))]
        q += [ball((s * .37, -1.27 + y, .1), (.055, .07, .09)) for _ in (0,)] + [ball((s * .37 + d, -1.24 + y, .11), (.058, .1, .1)) for d in (-.13, -.045, .045, .13)]
        h = .14 if s < 0 else -.1
        q += [ball((s * .31, 1.0 + h * .5, 1.35), (.25, .43, .56), (12, 0, 0))]
        q += limb([(s * .35, .92 + h, 1.05), (s * .37, 1.02 + h, .82), (s * .37, 1.24 + h, .6), (s * .37, 1.17 + h, .2)], (.27, .18, .125, .14))
        q += [ball((s * .37, 1.02 + h, .13), (.17, .28, .14))] + [ball((s * .37 + d, .82 + h, .1), (.05, .09, .09)) for d in (-.11, 0, .11)]
    # tail falls to the hocks and ends in a brush
    q += limb([(0, 1.45, 1.85), (.03, 1.66, 1.72), (.08, 1.72, 1.3), (.16, 1.66, .85), (.2, 1.62, .55)], (.12, .095, .08, .075, .12)) + [ball((.2, 1.62, .45), (.12, .12, .24))]
    # mane: a deep ruff, then locks laid over it
    q += [ball((0, -.98, 2.12), (.56, .56, .72), (18, 0, 0)), ball((0, -1.2, 1.62), (.42, .34, .55))]
    head = [ball((0, -1.36, 2.6), (.36, .36, .4)), ball((0, -1.58, 2.66), (.2, .2, .22)), ball((0, -1.66, 2.5), (.22, .2, .17)), ball((0, -1.56, 2.3), (.2, .2, .13)), ball((0, -1.84, 2.58), (.115, .06, .07))]
    for s in (-1, 1):
        head += [ball((s * .115, -1.77, 2.46), (.13, .12, .115)), ball((s * .16, -1.6, 2.84), (.13, .12, .055), (0, s * 14, 0)), ball((s * .33, -1.25, 2.88), (.1, .06, .13), (0, s * 25, 0)), ball((s * .24, -1.52, 2.52), (.13, .2, .17))]
    dice = np.random.default_rng(4); locks = []
    for c, r, n, lo in (((0, -.98, 2.12), (.58, .58, .76), 120, -.86), ((0, -1.12, 2.6), (.47, .46, .47), 58, -.5), ((0, -1.16, 1.62), (.46, .4, .6), 46, -.98)):
        for i in range(n):
            z = 1 - (i + .5) / n * (1 - lo); a = i * 2.39996 + dice.uniform(-.2, .2); w = sqrt(max(0, 1 - z * z)); d = np.array((w * cos(a), w * sin(a), z)); p = np.array(c) + d * r
            if p[1] < -1.42 and abs(p[0]) < .34 and p[2] > 2.28: continue      # keep the face clear
            down = np.array((d[0] * .25 + dice.uniform(-.25, .25), .28 + d[1] * .2, -1.)); down -= d * down.dot(d) * .85; down /= np.linalg.norm(down); L = dice.uniform(.24, .36)
            locks += limb([p, p + down * L * .5 + d * .055, p + down * L + d * .0], (.075, .068, .025), n=6)
    return lump(q, turned(head, at=(0, 0, 0), yaw=0), locks)


HW = 1.95


def pedestal(k):
    with k.stain('#e2d3bd'):
        bow = lambda d: [(-HW - d, 2.6 + d), (-HW - d, -2.05 - d * .4)] + [((HW + d) * -cos(a), -2.05 - d * .4 - (.6 + d * .6) * sin(a)) for a in np.linspace(0, pi, k.pick(14, 8, 4))[1:-1]] + [(HW + d, -2.05 - d * .4), (HW + d, 2.6 + d)]
        r = bow(0)
        k.prism(G, bow(.2), (-3, .22), skip='bottom')
        if k.lod < 2: k.sweep(G, r, [(.2, .22), (.2, .4), (.12, .52), (.14, .62), (.02, .74), (0, .78)], caps=False)
        
        with k.shade(.93): k.prism(G, r, (.2, 2.55), skip='top bottom')
        k.sweep(G, r, [(0, 2.2), (.04, 2.24), (.04, 2.5), (.1, 2.56), (.32, 2.68), (.36, 2.8), (.34, 2.86), (-.3, 2.95)], caps=False)
        k.prism(G, bow(-.12), (2.8, 3.17), skip='bottom', bevel=.02); k.prism(G, bow(-.42), (3.17, 3.5), skip='bottom', bevel=.03); k.prism(G, bow(-.7), (3.5, 3.62), skip='bottom')
        if k.lod < 2:                                                      # courses and joints
            with k.shade(.45):
                for z in (1.35, 1.9): k.sweep(G, r, [(k.air, z), (k.air, z + .014)], caps=False)
        if k.lod == 0:
            for a, b, xs in (((HW, -2.05), (HW, 2.6), (.9, 3.4)), ((-HW, 2.6), (-HW, -2.05), (1.3, 3.8))):
                with k.on(a, b):
                    with k.shade(.12): [k.box('iron-black', (x - .18, x + .18), (-.07, .02), (2.27, 2.47), skip='back') for x in xs]
                    with k.tint('#4a3f2c'): k.box('iron-painted', (2.2, 2.75), (-.03, 0), (1.45, 1.85), skip='back')
            with k.on((-2.2, -2.66), (2.2, -2.66)):
                with k.shade(.5):
                    for z, t in ((1.68, 'THE'), (1.5, 'SOUTH BANK'), (1.32, 'LION')): k.text(G, t, 2.2, z, .13, proud=.02, y=-.01)


def build(k):
    with k.at(yaw=-5):
        with k.label('pedestal'): pedestal(k)
        with k.label('lion'), k.at(0, .1, 3.62):
            with k.stain('#f0e2c8'):
                k.box(C, (-.66, .66), (-1.55, 1.75), (0, .1), bevel=.03); 
                with k.at(z=.06): sculpt(k, C, 'lion', beast, fine=.03, tris=(16000, 3200, 420), smooth=2)
    if k.lod: return
    for x, y in ((4.4, -4.6), (5, 2.5)): k.flood(x, y, .3, (0, -.5, 5.2), 3200, 2600)


export(site, build, 'With its pedestal. 2026. [exempt laser: too small for a 1 m survey] [exempt normals: the lion is one sculpted skin] [exempt ground: stands on the bridge approach, 4 m above the river walk]')
