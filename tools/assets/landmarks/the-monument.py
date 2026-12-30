"""The Monument to the Great Fire, Wren and Hooke, 1677, OSGB r3374550. 61.6 m to the flames, the gallery at 48.8, the fluted shaft 4.6 m
thick, all known figures; the parts between them from photographs of 2024."""
from lib import *
from gothic import *
from mass import *
from figures import lump, limb, sculpt
from figures import ball as lob

site = Site('the-monument', 'The Monument', 532925.0, 180760.1, radius=40, replaces=['r3374550'])
S, I, GO = 'stone-portland', 'iron-black', 'gilt'
YAW = site.yaw('r3374550')
LOW = -2.5


def dragon():
    """One of the four that hold the City's arms at the corners."""
    q = [lob((0, -.1, .55), (.42, .6, .5), (-25, 0, 0)), lob((0, -.75, .95), (.24, .4, .28)), lob((0, -1.12, .85), (.13, .26, .13))] + limb([(0, .4, .5), (0, .8, .3), (.3, 1.2, .5)], (.3, .2, .08))
    for s in (-1, 1): q += limb([(s * .35, -.4, .5), (s * .42, -.75, .1)], (.15, .13)) + [lob((s * .62, .2, .95), (.12, .55, .5), (20, s * 28, 0)), lob((s * .85, .5, 1.05), (.07, .4, .42), (30, s * 35, 0))]
    return lump(q)


def pedestal(k):
    for w, a, b in ((4.45, LOW, 1.15), (4.05, 1.15, 2.05), (3.75, 2.05, 2.9)): k.box(S, (-w, w), (-w, w), (a, b), skip='bottom', bevel=.05)
    h = 3.2; k.box(S, (-h, h), (-h, h), (2.9, 10.3), skip='bottom top'); path = [(-h, -h), (h, -h), (h, h), (-h, h)]
    k.sweep(S, path, [(0, 2.9), (.38, 2.9), (.38, 3.15), (.2, 3.35), (.12, 3.6), (0, 3.7)] if k.lod < 2 else [(0, 2.9), (.38, 2.9), (0, 3.6)]); k.sweep(S, path, [(0, 9.9), (.12, 9.95), (.15, 10.3), (.5, 10.55), (.8, 10.75), (.85, 11.15), (.0, 11.2)] if k.lod < 2 else [(0, 10.2), (.85, 10.8), (.85, 11.15), (0, 11.2)])
    k.box(S, (-3.4, 3.4), (-3.4, 3.4), (11.1, 12.1), skip='bottom'); k.box(S, (-2.95, 2.95), (-2.95, 2.95), (12.1, 12.9), skip='bottom top')
    for a in range(4):
        with k.at(yaw=a * 90), k.at(0, -h):
            for ring in ([(-2.75, 4.1), (2.75, 4.1), (2.75, 9.6), (-2.75, 9.6)],):
                if k.lod < 2: k.trim(S, ring, [(0, 0), (0, .12), (.22, .08), (.22, 0)], 0, closed=True)
            if a == 3:      # Cibber's relief on the west: the City raised up, the king with his architects
                with k.shade(.55): k.plate(S, rect(5.3, 5.3, 0, 4.2), y=-k.air)
                if k.lod < 2:
                    dice = random.Random(4)
                    for i in range(k.pick(15, 7, 0)):
                        x = -2.35 + 4.7 * (i + .5) / k.pick(15, 7, 1); figure(k, S, x, -.12, 4.25 + .5 * dice.random(), dice.uniform(1.8, 2.7), .27)
                    for i in range(k.pick(7, 3, 0)): figure(k, S, -2 + 4 * (i + .5) / k.pick(7, 3, 1), -.08, 7.2 + .6 * dice.random(), dice.uniform(1.2, 1.7), .24)
                    for i in range(k.pick(6, 0, 0)): k.box(S, (-2.5 + i * .5, -2.1 + i * .5), (-.14, 0), (7.0, 7.7 + .8 * dice.random()), skip='back')
            elif not k.lod:      # Latin, cut in lines
                with k.shade(.66):
                    for i in range(15): w = 4.6 - .35 * ((i * 7) % 5 == 0) - .8 * (i % 6 == 4); k.plate(S, rect(w, .1, 0, 4.7 + .27 * i), y=-k.air)
            if a == 1:      # the door on the east side
                k.box(S, (-.95, .95), (-1.32, -.2), (LOW, 2.9), skip='back bottom')
                with k.shade(.2): k.plate('stone-dark', rect(1.0, 2.1, 0, .5), y=-1.32 - k.air)
            if k.lod < 2:      # festoons
                for s in (-1, 1): k.tube(S, [(s * .3, -.25, 12.6), (s * 1.1, -.35, 11.75), (s * 2.0, -.25, 12.5)], [.13, .24, .13], n=k.pick(6, 4, 3))
                k.extrude(S, circle(.62, k.pick(12, 6, 4), 0, 12.0), (-.45, .1), skip='back')
        with k.at(yaw=a * 90 + 45), k.at(0, -4.25, 11.2): sculpt(k, S, 'dragon', dragon, fine=.055, tris=(1400, 260, 40))


def column(k):
    k.box(S, (-2.95, 2.95), (-2.95, 2.95), (12.9, 13.5), skip='bottom'); r = 2.3
    k.lathe(S, [(2.95, 13.5), (3.05, 13.8), (3.0, 14.1), (2.75, 14.3), (2.6, 14.35), (2.6, 14.5), (2.42, 14.6), (r, 14.9)], n=k.pick(40, 16, 8))
    rows = [(14.8, r), (24, r * .985), (33, r * .945), (40, r * .9), (46.0, r * .85)]
    if k.lod == 0:
        m = 16 * 6; t = np.arange(m) * 2 * pi / m; dip = np.array([0, .035, .062, .072, .062, .035])[np.arange(m) % 6]
        k.grid(S, [np.column_stack([q * (1 - dip) * np.cos(t), q * (1 - dip) * np.sin(t), np.full(m, a)]) for a, q in rows], closed=True, angle=24)
        for i in range(17):      # slits that light the stair
            z = 16.5 + 1.75 * i; a = i * 68; q = r * (1 - .15 * max(0, (z - 24) / 22))
            with k.at(yaw=a), k.shade(.1): k.plate('stone-dark', rect(.16, .75, 0, z), y=-q * .995 - .02)
    else: k.lathe(S, [(q * .97, a) for a, q in rows], n=k.pick(0, 16, 8))
    k.lathe(S, [(1.95, 45.9), (2.1, 46.0), (2.1, 46.2), (1.95, 46.3), (1.95, 46.7), (2.2, 46.9), (2.6, 47.35), (2.75, 47.6)], n=k.pick(40, 16, 8))
    if not k.lod:
        with k.piece() as p: k.ball(S, .17, 0, -2.5, 47.25, n=6, squash=1.4)
        k.stamp(p, [(0, 0, 0, a) for a in range(0, 360, 12)])
    k.box(S, (-2.95, 2.95), (-2.95, 2.95), (47.6, 48.2), bevel=.06); k.box(S, (-3.1, 3.1), (-3.1, 3.1), (48.2, 48.8), bevel=.05)
    # the gallery, its railing and the cage of 1842
    path = [(-2.95, -2.95), (2.95, -2.95), (2.95, 2.95), (-2.95, 2.95)]
    if k.lod < 2:
        k.railing(I, path, 48.8, 1.15, closed=True, spacing=.2, bar=.025, spikes=False)
        for a in range(4):
            with k.at(yaw=a * 90):
                for x in np.linspace(-2.95, 2.95, k.pick(15, 6, 0), endpoint=False): k.tube(I, [(x, -2.95, 49.8), (x * .98, -2.8, 50.8), (x * .8, -2.3, 51.6), (x * .6, -1.75, 51.95)], .022 if not k.lod else .035, n=3)
    n = k.pick(28, 12, 6); k.lathe(S, [(1.85, 48.8), (1.85, 51.5), (2.1, 51.7), (2.15, 52.0), (1.8, 52.1), (1.72, 52.9), (1.45, 53.9), (1.05, 54.7), (.95, 55.2), (1.2, 55.35), (1.2, 55.6), (.85, 55.75), (.8, 56.1)], n=n)
    for a in (0, 90, 180, 270) if k.lod < 2 else ():
        with k.at(yaw=a + 45), k.shade(.2): k.plate('stone-dark', arch(.75, 1.9, 'round', None, 6, 0, 48.9), y=-1.86 - k.air)
    k.lathe(GO, [(.55, 56.0), (.62, 56.3), (.4, 56.5), (.5, 56.8), (1.05, 57.3), (1.2, 57.75), (1.0, 58.15), (.6, 58.4), (.72, 58.6), (.5, 58.8), (.62, 59.0)], n=k.pick(20, 10, 6))
    for i, (z, q) in enumerate(((59.2, .55), (59.75, .9), (60.35, 1.0), (60.95, .75))):      # a ball of flames
        k.ball(GO, q * .8, 0, 0, z, n=k.pick(10, 6, 4))
        if not k.lod:
            with k.piece() as p: k.lathe(GO, [(.16, 0), (.13, .25), (0, .62)], 0, 0, n=4)
            k.stamp(p, [place(q * .72 * cos(radians(a + 17 * i)), q * .72 * sin(radians(a + 17 * i)), z, a + 17 * i - 90, 1.0, -(68 - 17 * i)) for a in range(0, 360, 24)])
    k.lathe(GO, [(.4, 61.0), (.25, 61.35), (0, 61.75)], n=k.pick(8, 5, 4))


def build(k):
    level(k)
    with k.at(yaw=YAW):
        with k.label('pedestal'): pedestal(k)
        with k.label('column'): column(k)
        if not k.lod:
            q = [(4.9, 1.2), (4.9, 4.9), (-4.9, 4.9), (-4.9, -4.9), (4.9, -4.9), (4.9, -1.2)]; k.railing(I, q, 0, 1.25, spacing=.2, bar=.025)
        for x, y in ((-6.5, -6.5), (6.5, -6.5), (6.5, 6.5), (-6.5, 6.5)):
            k.flood(x, y, max(.4, site.ground(x, y) + .3), (x * .25, y * .25, 26), 3000, 9000)
        for x, y in ((0, -4.1), (4.1, 0), (0, 4.1), (-4.1, 0)): k.flood(x, y, 11.6, (x * .35, y * .35, 40), 3000, 9000)
        for x, y in ((-2.7, -2.7), (2.7, 2.7)): k.flood(x, y, 49.1, (x * .3, y * .3, 58), 2900, 2600)


export(site, build, '[exempt laser: the scan has the thin shaft 3 m west of the map]')
