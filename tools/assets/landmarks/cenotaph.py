"""The Cenotaph, Whitehall (Lutyens, 1920), as in 2026. OSGB origin on its centre, 4.79 m OD.
Lutyens' drawing gives it all: 35 ft (10.7 m) of Portland stone, plinth 15 ft by 8 ft 6 in, long sides to the
east and west with three flags each, a laurel wreath 5 ft across at each end and one lying on top. Lowest step
8.1 by 5.9 m from the map. West side: RAF ensign, Union Flag, Red Ensign; east: White Ensign, Union Flag, Blue Ensign.
"""
from lib import *

site = Site('cenotaph', 'The Cenotaph', 530160.8, 179858.2, replaces=[[(530158.9, 179855.6), (530162.7, 179855.6), (530162.7, 179860.8), (530158.9, 179860.8)]], radius=20)
P = 'stone-portland'
SIDES = (-1, 1)


def block(k, w, d, z0, z1, w1=None, d1=None, bevel=0.):
    """A course w long and d deep that leans in to w1 by d1 at its top."""
    w1, d1 = w1 or w, d1 or d
    k.loft(P, [[(-d / 2, -w / 2, z0), (d / 2, -w / 2, z0), (d / 2, w / 2, z0), (-d / 2, w / 2, z0)], [(-d1 / 2, -w1 / 2, z1), (d1 / 2, -w1 / 2, z1), (d1 / 2, w1 / 2, z1), (-d1 / 2, w1 / 2, z1)]])


def wreath(k, r, t):
    if k.lod == 2:
        k.trim(P, [(r * cos(a), r * sin(a)) for a in np.linspace(0, 2 * pi, 9)[:-1]], [(-t, 0), (0, t), (t, 0)], closed=True); return
    k.trim(P, [(r * cos(a), r * sin(a)) for a in np.linspace(0, 2 * pi, k.pick(37, 17, 9))[:-1]], [(-t, 0), (-t * .8, t * .8), (t * .8, t * .8), (t, 0)], closed=True)
    if k.lod: return
    with k.piece() as leaf: k.mesh(P, [(-.09, 0, -.03), (0, -t * .9, .02), (.0, -t * 1.35, .13), (.09, 0, -.03), (0, -.02, .24)], [(0, 1, 2), (1, 3, 2), (0, 2, 4), (2, 3, 4)], angle=60)
    for i in range(44):
        a = 2 * pi * i / 44
        for s in SIDES: k.stamp(leaf, [place((r + s * t * .5) * cos(a), 0, (r + s * t * .5) * sin(a)) @ spin(-a + pi / 2 + s * .5)])


def spin(a):
    c, s = cos(a), sin(a); return np.array([[c, 0, s, 0], [0, 1, 0, 0], [-s, 0, c, 0], [0, 0, 0, 1.]])


UNION = ['#1c2a63', '#e9e7e1', '#b5202b', '#e9e7e1', '#1c2a63', '#b5202b', '#e9e7e1', '#1c2a63', '#b5202b']
CLOTH = {'union': (UNION, UNION), 'red': (UNION, ['#b71f2c'] * 9), 'white': (UNION, ['#ecebe6'] * 4 + ['#b5202b'] + ['#ecebe6'] * 4), 'blue': (UNION, ['#1c2a55'] * 9), 'raf': (UNION, ['#5c97c4'] * 5 + ['#c0303a', '#e9e7e1', '#5c97c4', '#5c97c4'])}


def flag(k, kind):
    """A pole leaning a little from the wall, its flag hanging in folds. The wall is y 0."""
    k.tube('timber', [(0, -.16, 2.25), (0, -.34, 6.75)], k.pick(.035, .045, .06), n=k.pick(8, 5, 3))
    with k.shade(.95): k.lathe('gilt', [(.03, 0), (.07, .06), (.02, .13), (.05, .2), (0, .32)], 0, -.34, 6.74, n=k.pick(8, 5, 4))
    top, low = CLOTH[kind]; n = len(top); rows = k.pick(9, 4, 2)
    for i in range(n):
        for colours, z0, z1 in ((low, 3.75, 5.75), (top, 5.75, 6.55)):
            if k.lod and i % 3 != 1: continue
            m = 1 if k.lod == 0 else 3
            def at(u, v):
                z = z0 + (z1 - z0) * v; h = (z - 3.75) / 2.8; q = (u - .5) * (.62 - .3 * h)
                return q + .08 * (1 - h) + .05 * sin(z * 2.1), -.2 - .14 * h - .1 * abs(sin(u * n * pi / 2)) * (1 - .3 * h) - .035 * sin(z * 3 + u * 9), z - .28 * abs(u - .45) * (1 - h)
            a, b = (i - (m // 2)) / n, (i + 1 + m // 2) / n
            with k.tint(colours[i]):
                k.grid('paint', [[at(a, v), at(b, v)] for v in np.linspace(0, 1, rows)])


def build(k):
    with k.soot(.92), k.at(yaw=-.9):
        for d, w, z0, z1 in ((5.9, 8.0, -1.6, .12), (5.1, 7.15, .12, .27), (4.35, 6.35, .27, .42)): k.box(P, (-d / 2, d / 2), (-w / 2, w / 2), (z0, z1), bevel=.012, skip='bottom')
        block(k, 4.57, 2.6, .42, 1.95, 4.55, 2.58); k.sweep(P, rect(2.58, 4.55, 0, -2.275), [(0, 1.93), (.07, 1.98), (.07, 2.06), (-.12, 2.2), (-.24, 2.24)])
        block(k, 4.0, 2.05, 2.2, 7.95, 3.86, 1.9)
        for w, d, z0, z1 in ((3.72, 1.76, 7.95, 8.45), (3.6, 1.65, 8.45, 9.05), (3.46, 1.52, 9.05, 9.5), (3.34, 1.4, 9.5, 10.35)): block(k, w, d, z0, z1, w - .02, d - .02)
        k.sweep(P, rect(1.4, 3.34, 0, -1.67), [(0, 10.25), (.05, 10.3), (.05, 10.38), (.13, 10.46), (.13, 10.58), (0, 10.66), (-.3, 10.7)] if k.lod < 2 else [(0, 10.2), (.13, 10.5), (-.3, 10.7)])
        k.box(P, (-.45, .45), (-1.35, 1.35), (10.6, 10.78), skip='bottom')
        with k.at(0, 0, 10.8, tilt=90): wreath(k, .48, .12)
        with k.at(0, 0, 10.8): k.lathe(P, [(.62, 0), (.6, .1), (.38, .16), (0, .16)], n=k.pick(24, 12, 8))
        # the ends: wreath, date above it, words below, ribbons
        for yaw, year in ((0, 'MCMXIX'), (180, 'MCMXIV')):
            with k.at(yaw=yaw):
                with k.at(0, -1.95, 6.95): wreath(k, .7, .13)
                if k.lod < 2:
                    for x in (-.1, .1): k.box(P, (x - .05, x + .05), (-2.05, -1.94), (5.1, 6.2), skip='back'); k.box(P, (x * 2 - .07, x * 2 + .07), (-2.04, -1.95), (4.95, 5.15), skip='back')
                if k.lod == 0:
                    with k.soot(.55):
                        for i, word in enumerate(('DEAD', 'GLORIOUS', 'THE')): k.text(P, word, 0, 3.15 + i * .36, .23, proud=.03, y=-1.98)
                        k.text(P, year[:3], 0, 8.68, .2, proud=.03, y=-1.8); k.text(P, year[3:], 0, 8.36, .18, proud=.03, y=-1.86)
        for yaw, flags in ((-90, ('raf', 'union', 'red')), (90, ('white', 'union', 'blue'))):
            with k.at(yaw=yaw), k.at(y=-1.0):
                for x, kind in zip((-.78, 0, .78), flags):
                    with k.at(x): flag(k, kind)
        # poppy wreaths on the steps
        if k.lod < 2:
            with k.tint('#a3131c'):
                for x, y in ((-.55, -3.35), (.1, -3.4), (.75, -3.35), (-.2, 3.4), (.5, 3.35)):
                    k.lathe('paint', [(.13, .0), (.15, .07), (.21, .09), (.27, .05), (.28, 0)], x, y, .28, n=k.pick(14, 6, 4))
        for s in SIDES:
            for y in (-2.2, 2.2): k.flood(s * 5.5, y * 1.6, .3, (0, y * .4, 5.5), 3600, 5200)


export(site, build, 'With the flags of both sides. 2026. [exempt laser: too slim for a 1 m survey] [exempt normals: the flags are single sheets of cloth]')
