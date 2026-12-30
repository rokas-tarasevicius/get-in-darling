"""The Queen Eleanor Memorial Cross in the forecourt of Charing Cross station (E. M. Barry with Thomas Earp, 1865). 2022.
OSGB origin 530199.7, 180500.2. Eight-sided, Portland stone gone brown and grey, panels of red Mansfield stone, base of granite; 21.3 m (70 ft) to the tip of the cross.
Read off a photograph of September 2022 (48.5 pixels to the metre): foot 4.7 across, plinth 3.55 to 2.9, arcade to 5.6, gables to 8.3, parapet 9.2,
eight queens in niches 2.5 across to 12.3, canopies to 14, open lantern 1.25 across to 17, spire to 20.6, gilt cross.
"""
from lib import *
from figures import *

site = Site('eleanor-cross', 'Queen Eleanor Memorial Cross', 530199.7, 180500.2, radius=25)
P, G, RED, OLD = 'stone-portland', 'stone-granite', '#8f5644', '#b3a593'
YAW = 6.                                                                     # it stands square to the front of the hotel, half a side turned
T = tan(pi / 8)


def octagon(a): return circle(a / cos(pi / 8), 8, turn=22.5)


def sides(k, a):
    """Each of the eight sides, a metres from the middle: a frame with x along it from 0 to its width."""
    for i in range(8):
        with k.at(yaw=45 * i): yield k.on((-a * T, -a), (a * T, -a)), 2 * a * T


def corners(a): return [(a / cos(pi / 8) * cos(radians(22.5 + 45 * i)), a / cos(pi / 8) * sin(radians(22.5 + 45 * i)), 112.5 + 45 * i) for i in range(8)]


def gable(k, w, z, h, hole, out=.12, red=False):
    """A steep gable over an arch, with leaves up its edges."""
    c = w / 2; ring = [(0, z), (w, z), (c, z + h)]
    k.extrude(P, ring, (-out, .1), [arch(*hole)] if hole and k.lod < 2 else [], skip='')
    if red and k.lod < 2:
        with k.stain(RED): k.plate(P, [(c - w * .3, z + .12), (c + w * .3, z + .12), (c, z + h * .74)], y=-out - k.air)
        if k.lod == 0: k.extrude(P, [(c - .16, z + .75), (c - .13, z + .42), (c, z + .28), (c + .13, z + .42), (c + .16, z + .75)], (-out - .06, -out), skip='back')
    if k.lod == 0:
        for s in (-1, 1): k.trim(P, [(c + s * w / 2, z), (c, z + h)][::s], [(-.05, 0), (-.05, .05), (.05, .05), (.05, 0)], -out); k.crockets(P, (c + s * w / 2, -out + .06, z), (c, -out + .06, z + h), .22, .13, (s * .7, -.7))
    if k.lod < 2: k.lathe(P, [(.05, 0), (.13, .1), (.05, .2), (.1, .28), (0, .4)], c, -out + .05, z + h - .06, n=5)


def queen(k):
    def parts(): return person(1.75, robe=True, arms=((-.22, -.24, 1.12), (.26, -.2, 1.05))) + [ball((0, .06, .75), (.3, .2, .75)), ball((0, .04, 1.45), (.25, .16, .2)), ball((0, -.02, 1.8), (.1, .12, .06))]
    sculpt(k, P, 'queen', parts, fine=.032, tris=(1800, 260, 40), smooth=2)


def angel(k):
    """The kneeling figures round the foot of the niches."""
    sculpt(k, P, 'angel', lambda: person(1.1, sit=1, arms=((-.1, -.3, 1.5), (.1, -.3, 1.5))) + [ball((0, .12, .5), (.2, .2, .42))], fine=.035, tris=(420, 70, 10), smooth=1)


def build(k):
    with k.at(yaw=YAW), k.stain(OLD):
        # the sloping foot with a pier at every corner, plinth and its moulding
        with k.stain('#cfc6b4'):
            k.prism(G, octagon(2.36), (-1.6, .22), skip='bottom', bevel=.03)
            k.loft(G, [np.column_stack([octagon(a), np.full(8, z)]) for a, z in ((2.2, .2), (1.9, 1.62))], caps=False)
            for x, y, t in corners(1.88):
                with k.at(x, y, 0, yaw=t): k.box(G, (-.24, .24), (-.34, .3), (.1, 1.5), skip='bottom back', bevel=.03)
        k.prism(P, octagon(1.86), (1.5, 1.85), skip='', bevel=.05); k.prism(P, octagon(1.74), (1.8, 2.75), skip='bottom'); k.moulding(P, octagon(1.72), 2.7, .24, .16, 'plinth'); k.prism(P, octagon(1.8), (2.8, 2.95), skip='')
        # the arcade, two red lights under an arch on every side
        a = 1.6; k.prism(P, octagon(a - .16), (2.9, 5.6), skip='bottom top')
        for _, w in sides(k, a):
            with _:
                c = w / 2
                k.extrude(P, [(0, 2.85), (w, 2.85), (w, 5.55), (0, 5.55)], (0, .15), [arch(.86, 1.62, 'pointed', x=c, z=3.0)] if k.lod < 2 else [], skip='back')
                if k.lod < 2:
                    with k.stain(RED): k.plate(P, arch(.86, 1.62, 'pointed', x=c, z=3.0), y=.13)
                    k.trim(P, arch(.86, 1.62, 'pointed', x=c, z=3.0)[1:], [(0, 0), (0, .06), (.09, .08), (.12, 0)], 0)
                    k.box(P, (c - .035, c + .035), (.03, .14), (3.0, 4.0), skip='back')
                    for s in (-1, 1): k.trim(P, arch(.36, .95, 'pointed', x=c + s * .2, z=3.05)[1:], [(-.03, 0), (-.03, .06), (.03, .06), (.03, 0)], .13)
                    with k.soot(.7): k.trim(P, circle(.14, k.pick(14, 8, 4), c, 4.2), [(-.03, 0), (-.03, .06), (.03, .06), (.03, 0)], .13, closed=True)
                    if k.lod == 0:
                        with k.soot(.6):
                            for i in range(5):                                # the diaper of the spandrels
                                for s in (-1, 1): x = c + s * (.3 + .07 * i); k.box(P, (x - .03, x + .03), (-.03, 0), (4.62 + i * .17, 4.68 + i * .17), skip='back')
                else:
                    with k.shade(.5), k.stain(RED): k.plate(P, rect(.7, 1.5, c, 3.0), y=-k.air)
        for x, y, t in corners(1.62):
            with k.at(x, y, 0, yaw=t): k.box(P, (-.17, .17), (-.24, .15), (2.9, 4.3), skip='bottom back'); k.box(P, (-.13, .13), (-.16, .15), (4.3, 5.6), skip='bottom back')
        k.moulding(P, octagon(1.64), 5.45, .24, .16, 'cornice')
        if k.lod < 2:
            with k.piece() as q: k.box(P, (-.1, .1), (0, .16), (0, .26), skip='bottom')
            k.stamp(q, k.along(octagon(1.78), .33, True, 5.67))
        # gables with red fields before the drum, pinnacles between them
        k.prism(P, octagon(1.32), (5.6, 8.4), skip='bottom')
        for _, w in sides(k, 1.5):
            with _: gable(k, w, 5.7, 2.35, None, red=True)
        for x, y, t in corners(1.56): k.pinnacle(P, .24, 2.9, x, y, 5.65)
        k.moulding(P, octagon(1.3), 8.2, .3, .28, 'cornice')
        # parapet of little arches
        for _, w in sides(k, 1.52):
            with _:
                m = 3; u = w / m; k.extrude(P, [(0, 8.45), (w, 8.45), (w, 9.0), (0, 9.0)], (0, .14), [arch(u * .6, .36, 'pointed', x=u * (i + .5), z=8.54) for i in range(m)] if k.lod == 0 else [], skip='')
                k.box(P, (0, w), (-.04, .18), (9.0, 9.08), skip='')
        for x, y, t in corners(1.52):
            with k.at(x, y, 8.4, yaw=t): k.box(P, (-.13, .13), (-.16, .14), (0, .85), skip='bottom'); k.lathe(P, [(.17, .85), (0, 1.15)], n=4)
            if k.lod < 2:
                with k.at(x * .93, y * .93, 9.2, yaw=t): angel(k)
        # the queens in their niches, between buttresses
        with k.shade(.34): k.prism(P, octagon(.52), (8.4, 12.7), skip='bottom')
        k.prism(P, octagon(1.05), (8.4, 9.5), skip='bottom', bevel=.04)
        for i in range(8):
            with k.at(yaw=45 * i), k.at(0, -.82, 9.5):
                k.lathe(P, [(.36, 0), (.36, .16), (.3, .24)], n=k.pick(12, 6, 4)); k.floor(P, circle(.3, 8), z=.24)
                with k.at(z=.24), k.shade(.82): queen(k)
        for x, y, t in corners(1.12):
            with k.at(x, y, 0, yaw=t):
                k.box(P, (-.1, .1), (-.16, .42), (9.2, 11.7), skip='bottom')
                if k.lod < 2: k.box(P, (-.13, .13), (-.24, .1), (9.2, 10.4), skip='bottom'); k.lathe(P, [(.14, 0), (0, .35)], 0, -.1, 10.4, n=4)
        for _, w in sides(k, 1.12):
            with _: gable(k, w, 11.55, 1.55, (.66, .62, 'pointed', None, k.pick(6, 3, 2), w / 2, 11.5, 1 if k.lod == 0 else 0))
        k.prism(P, octagon(.98), (12.35, 12.8), skip=''); k.loft(P, [np.column_stack([octagon(a), np.full(8, z)]) for a, z in ((.96, 12.8), (.62, 14.1))])
        for x, y, t in corners(1.16):
            k.pinnacle(P, .2, 2.4, x, y, 11.6)
            if k.lod < 2: k.lathe(P, [(0, -.35), (.17, .02)], x, y, 11.6, n=4)
        if k.lod < 2:
            for x, y, t in corners(.86): k.pinnacle(P, .16, 1.7, x, y, 12.7)
        k.moulding(P, octagon(.6), 13.85, .3, .16, 'cornice')
        # the lantern with its lancets
        k.prism(P, octagon(.5), (14.0, 17.2), skip='bottom')
        for _, w in sides(k, .5):
            with _:
                with k.shade(.24): k.plate(P, arch(w * .6, 1.6, 'pointed', x=w / 2, z=14.4) if k.lod < 2 else rect(w * .6, 1.5, w / 2, 14.4), y=-k.air)
                gable(k, w, 15.9, .85, None, out=.08)
        for x, y, t in corners(.55):
            with k.at(x, y, 0, yaw=t): k.box(P, (-.06, .06), (-.08, .08), (14.1, 16.3), skip='bottom')
            k.pinnacle(P, .13, 1.5, x, y, 16.2)
        # the spire and its gilt cross
        k.moulding(P, octagon(.48), 17.0, .16, .08, 'cornice')
        k.spire(P, .44, 3.6, z=17.1, sides=8, crockets=P, spacing=.3, size=.12, tip=.05)
        k.lathe(P, [(.06, 0), (.16, .1), (.06, .22)], z=20.6, n=8)
        with k.shade(1): k.box('gilt', (-.04, .04), (-.03, .03), (20.75, 21.3), skip='bottom'); k.box('gilt', (-.22, .22), (-.03, .03), (21.0, 21.09), skip=''); k.ball('gilt', .06, 0, 0, 20.8, n=6)
    # small floods in the forecourt
    for i in range(4): a = radians(45 + 90 * i); k.flood(3.6 * cos(a), 3.6 * sin(a), .3, (0, 0, 10), 3000, 2600)
    weather(k, stone_portland=.62)


export(site, build, note='E. M. Barry, carved by Thomas Earp, 1865. It stands for the medieval cross that gave Charing Cross its name. [exempt normals: undersides of small ledges, seen from right below]')
