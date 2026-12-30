"""The Temple Bar Memorial, Horace Jones, 1880, in the middle of the road where the Strand becomes Fleet Street, OSGB w732968085:
a tall narrow pedestal, 1.5 by 2.3 m at the shaft and 7 m to its cornice, with Charles Birch's dragon on top, 9.6 m to the ears.
Proportions from photographs of 2016 and 2022. The dragon looks west, towards anybody who enters the City."""
from lib import *
from mass import *

site = Site('temple-bar', 'Temple Bar Memorial', 531113, 181108.1, radius=25, replaces=['w732968085'])
S, G, I = 'stone-portland', 'stone-granite', 'iron-black'
YAW = 21
CX, CY = site.outline('w732968085').mean(0)


def tapered(k, mat, a, b, z, bevel=.02): k.box(mat, (-a, a), (-b, b), z, bevel=bevel, skip='bottom')


def dragon(k):
    """Rearing on its hind legs, wings up, one claw on the City's shield. x is forward."""
    n = k.pick(9, 6, 4); D = 'iron-black'
    k.box(D, (-.62, .62), (-.5, .5), (0, .16), skip='bottom')
    body = [(-.34, 0, .55), (-.2, 0, .95), (-.02, 0, 1.35), (.06, 0, 1.68), (.0, 0, 1.98), (.04, 0, 2.2), (.2, 0, 2.32)]
    k.tube(D, body, [.22, .33, .36, .27, .16, .14, .15], n=n)                                   # belly, breast, neck
    k.tube(D, [(.1, 0, 2.36), (.3, 0, 2.33), (.52, 0, 2.2)], [.17, .13, .06], n=n)              # head
    k.tube(D, [(.24, 0, 2.2), (.4, 0, 2.06)], [.08, .035], n=k.pick(6, 4, 3))                   # open jaw
    for s in (-1, 1):
        k.lathe(D, [(.07, 0), (0, .3)], .08, s * .11, 2.42, n=4)                                # ears
        k.tube(D, [(-.3, s * .2, .75), (-.1, s * .33, .62), (-.3, s * .33, .32), (-.08, s * .34, .18)], [.2, .16, .1, .1], n=k.pick(7, 5, 3))    # hind legs
        if k.lod < 2: k.box(D, (-.2, .22), (s * .34 - .1, s * .34 + .1), (.14, .24), bevel=.03)
        k.tube(D, [(.02, s * .26, 1.6), (.22, s * .36, 1.36), (.44, s * .2, 1.42)], [.13, .09, .07], n=k.pick(7, 5, 3))    # forelegs
        # wings: five fingers of bone with a scalloped skin between them
        root = np.array((-.14, s * .2, 1.62)); tips = [(-.36, 1.36, 2.7), (-.36, 1.14, 2.18), (-.34, .98, 1.78), (-.3, .8, 1.42), (-.24, .56, 1.18)]; tips = [np.array((x, s * y, z)) for x, y, z in tips]; wrist = np.array((-.22, s * .66, 2.24))
        fan = []
        for i, t in enumerate(tips):
            fan.append(t)
            if i < len(tips) - 1: fan.append((t + tips[i + 1]) / 2 * .8 + (root + wrist) / 2 * .2)
        ring = [root, wrist, *fan]
        mid = (root + wrist) / 2 + np.array((.05, 0, -.05))
        faces = [(0, i + 1, i + 2) for i in range(len(ring) - 1)]; v = [mid, *ring]; faces.append((0, len(ring), 1))
        k.mesh(D, v, faces, angle=50); k.mesh(D, [p - np.array((.02 + 2 * k.air, 0, 0)) for p in v], [f[::-1] for f in faces], angle=50)
        k.tube(D, [root, wrist, tips[0]], [.09, .07, .02], n=k.pick(6, 4, 3))
        if k.lod < 2:
            for t in tips[1:]: k.tube(D, [wrist, (wrist + t) / 2 + np.array((.03, 0, .02)), t], [.04, .03, .012], n=4)
    k.tube(D, [(-.36, 0, .62), (-.6, 0, .36), (-.5, .3, .2), (-.1, .46, .2), (.3, .42, .24)], [.17, .12, .09, .06, .02], n=k.pick(7, 5, 3))    # tail
    with k.at(.5, -.1, .16, yaw=90, tilt=-14):      # the shield under its claw
        k.extrude(D, [(-.3, .5), (0, 0), (.3, .5), (.36, 1.15), (0, 1.24), (-.36, 1.15)], (-.05, .05), skip='', bevel=.02)
        if k.lod == 0: k.box(D, (-.035, .035), (-.08, -.04), (.2, 1.15), skip='back'); k.box(D, (-.31, .31), (-.08, -.04), (.72, .8), skip='back')
    if k.lod == 0:
        with k.piece() as p: k.lathe(D, [(.05, 0), (0, .13)], n=4)
        k.stamp(p, [place(x - .3 + .06 * i, 0, z, tilt=0, roll=-60) for i, (x, z) in enumerate(((-.24, 1.0), (-.12, 1.28), (0, 1.55), (.08, 1.8), (.04, 2.05), (.1, 2.25)))])


def build(k):
    with k.at(CX, CY, yaw=YAW), k.stain('#e6d9c0'):
        with k.stain('#ffffff'): k.box('paving', (-1.9, 1.9), (-1.5, 1.5), (-1.6, .14), bevel=.03, skip='bottom')
        with k.stain('#d9cfc6'): tapered(k, G, 1.35, .98, (.1, .55)); tapered(k, G, 1.24, .88, (.55, 1.0))
        with k.stain('#c89a86'): tapered(k, G, 1.12, .76, (1.0, 1.95)); k.loft(G, [[(x * a, y * b, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for a, b, z in ((1.12, .76, 1.95), (1.3, .94, 2.1), (1.3, .94, 2.22), (1.0, .66, 2.3))])
        a, b = .92, .6; k.box(S, (-a, a), (-b, b), (2.25, 5.6), skip='bottom top')
        for f, w, d in ((0, a, b), (180, a, b), (90, b, a), (270, b, a)):
            with k.at(yaw=f), k.at(0, -d):
                for s in (-1, 1): k.box(S, (s * w - .13 * (1 + s) , s * w + .13 * (1 - s)), (-.07, .02), (2.3, 5.55), skip='back') if k.lod < 2 else None
                if w == a and k.lod < 2:      # niches with Victoria and the Prince of Wales
                    with k.shade(.55): k.plate(S, arch(.8, 2.0, 'round', None, k.pick(6, 3, 2), 0, 2.7), y=-k.air)
                    k.trim(S, [(.4, 2.7), (.4, 4.3)] + [(p, 4.3 + q) for p, q in head_curve(.8, 'round', .4, k.pick(6, 3, 2))[0]] + [(-.4, 2.7)], [(0, 0), (0, .08), (.1, .06), (.1, 0)], 0)
                    with k.at(0, .02), k.stain('#ffffff'): k.lathe('marble', [(.27, 2.75), (.2, 3.4), (.24, 3.8), (.2, 4.0), (.08, 4.08), (.12, 4.2), (.11, 4.32), (0, 4.4)], n=k.pick(9, 6, 4))
                    k.box(S, (-.5, .5), (-.09, .02), (2.42, 2.66), skip='back')
                if w == b and k.lod == 0:      # carved panels of the arts and sciences
                    for z in np.arange(2.6, 5.2, .42):
                        with k.shade(.6): k.plate(S, rect(.6, .34, 0, z), y=-k.air)
                        k.extrude(S, circle(.13, 7, 0, z + .17), (-.05, 0), skip='back'); k.box(S, (-.25, -.17), (-.045, 0), (z + .05, z + .29), skip='back'); k.box(S, (.17, .25), (-.045, 0), (z + .05, z + .29), skip='back')
                if k.lod < 2:
                    k.plate(I, rect(w * 1.35, .5, 0, 1.2), y=-(({a: .76, b: 1.12})[w] - d) - k.air)
        k.box(S, (-a, a), (-b, b), (5.6, 6.9), skip='bottom'); k.entablature(S, rect_plan(a + .05, b + .05), 5.55, .95, .34); k.box(S, (-a + .1, a - .1), (-b + .08, b - .08), (6.3, 6.95), skip='bottom')
        tapered(k, S, a + .02, b + .02, (6.95, 7.1)); tapered(k, S, a - .16, b - .1, (7.0, 7.42))
        if k.lod == 0:
            for f, d in ((0, b - .08), (180, b - .08)):
                with k.at(yaw=f): k.text(I, 'MDCCCLXXX', 0, 5.98, .16, .02, -b - .09)
        with k.at(0, 0, 7.42, yaw=180): dragon(k)
        with k.stain('#c9a898'):
            with k.piece() as p: k.lathe(G, [(.27, -1.2), (.27, .3), (.31, .33), (.31, .42), (.24, .46), (.24, .72), (.29, .76), (.26, .88), (.12, 1.0), (0, 1.02)] if k.lod < 2 else [(.27, -1.2), (.27, .8), (0, 1.02)], n=k.pick(12, 7, 4))
            k.stamp(p, [(x, y) for x in (-1.6, 1.6) for y in (-1.2, 1.2)])
        k.flood(3.0, 0, .3, (.6, 0, 7.5), 3200, 900); k.flood(-3.0, 0, .3, (-.6, 0, 7.5), 3200, 900)


def rect_plan(a, b): return [(-a, -b), (a, -b), (a, b), (-a, b)]


export(site, build, 'The bronze reliefs in the plinth are plain plates. [exempt normals: wings are thin skins] [exempt flicker: wing leather between its bones] [exempt footprint: the bollards stand outside]')
