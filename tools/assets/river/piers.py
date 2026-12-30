"""Piers and everything else that stands or lies in the river. Modules of 30 x 8 m: the game sets as many end to end as a pier is long and stretches them
a little. +x is the river, -x the shore; z = 0 is the water for what floats, map datum for piles and the deck itself for jetties."""
from boatkit import *

DECK = .95


def pontoon(k, L=30, B=8, colour='#2d3136', rail=True, tyres=True, people=True):
    """The steel box under every pier: timber fenders to the river, rail to the shore, ladders, bollards, a lifebuoy."""
    with k.tint(colour): k.box('matt', (-B / 2, B / 2), (-L / 2, L / 2), (-.5, DECK), skip='bottom top')
    with k.tint('#8b8f8d'): k.floor('deck', [(-B / 2, -L / 2), (B / 2, -L / 2), (B / 2, L / 2), (-B / 2, L / 2)], z=DECK)
    with k.tint('#4d3a28'):
        if k.lod < 2:
            for z in (.28, .78): k.box('wood', (B / 2 - .02, B / 2 + .22), (-L / 2 + .2, L / 2 - .2), (z - .12, z + .12))
            n = k.pick(16, 8, 0)
            for i in range(n): y = -L / 2 + (i + .5) * L / n; k.box('wood', (B / 2 + .05, B / 2 + .32), (y - .14, y + .14), (-.1, 1.05))
    if rail: k.rail([(-B / 2 + .12, -L / 2 + .1), (-B / 2 + .12, L / 2 - .1)], DECK, 1.1, 'steel', post=1.9); k.rail([(B / 2 - .3, -L / 2 + .3), (B / 2 - .3, -L / 2 + 6)], DECK, 1.1, 'steel'); k.rail([(B / 2 - .3, L / 2 - 6), (B / 2 - .3, L / 2 - .3)], DECK, 1.1, 'steel')
    k.bollards([(B / 2 - .5, y, DECK) for y in (-L / 2 + 1, -L / 6, L / 6, L / 2 - 1)]); k.ring(-B / 2 + .3, L / 4, DECK + 1.0)
    if people: k.crowd([(B / 2 - 1.1, -L / 2 + 6), (B / 2 - 1.1, L / 2 - 6)], 1.15, DECK, lean=.2, chance=.8); k.crowd([(.4, L / 2 - 5), (.4, -L / 2 + 5)], 1.7, DECK, lean=.2, chance=.7)


def lamps(k, spots, h=3.6):
    for x, y in spots:
        if k.lod < 2: k.tube('steel', [(x, y, DECK), (x, y, DECK + h)], .05, n=k.pick(6, 3, 3))
        k.lamp(x, y, DECK + h + .1, '#fff0d8', .13)


@model('pt-bare', 30, (16_000, 5_000, 700))
def bare(k): pontoon(k, people=False); lamps(k, [(-3.5, -9), (-3.5, 9)])


@model('pt-canopy', 30, (24_000, 6_000, 900))
def canopy(k):
    """Westminster, Embankment, Tower, Blackfriars: a long roof on a row of posts, glass at the back against the wind, light under it."""
    pontoon(k)
    for y in np.arange(-13, 13.1, 5.2 if k.lod < 2 else 13):
        with k.tint('#cfd3d2'):
            for x in (-2.7, .9): k.tube('gloss', [(x, y, DECK), (x, y, 3.5)], .09, n=k.pick(8, 4, 3), caps=False)
            if k.lod < 2: k.tube('gloss', [(-3.3, y, 3.42), (1.9, y, 3.72)], .07, n=k.pick(6, 3, 3))
    with k.tint('#d5d8d6'): k.poly('gloss', [(-3.6, -14.8, 3.55), (-3.6, 14.8, 3.55), (2.3, 14.8, 3.95), (2.3, -14.8, 3.95)][::-1]); k.box('gloss', (2.24, 2.36), (-14.8, 14.8), (3.72, 4.0)); k.box('gloss', (-3.66, -3.56), (-14.8, 14.8), (3.34, 3.58))
    with k.tint('#b9bcba'): k.poly('gloss', [(-3.6, -14.8, 3.47), (-3.6, 14.8, 3.47), (2.3, 14.8, 3.87), (2.3, -14.8, 3.87)])
    n = 10 if k.lod < 2 else 2
    for i in range(n):
        a, b = -13 + 26 * i / n, -13 + 26 * (i + .94) / n; k._quads('glass', [[(-2.7, b, DECK + .1), (-2.7, a, DECK + .1), (-2.7, a, 3.2), (-2.7, b, 3.2)], [(-2.72, a, DECK + .1), (-2.72, b, DECK + .1), (-2.72, b, 3.2), (-2.72, a, 3.2)]], win=k.fresh())
    k.box('strip', (-.9, -.7), (-14, 14), (3.56, 3.6)); k.box('strip', (1.6, 1.75), (-14, 14), (3.76, 3.8))
    with k.tint('#1f2f6b'): k.box('gloss', (2.37, 2.43), (-5, 5), (3.35, 3.95)); k.box('gloss', (-2.3, -1.7), (4, 7), (DECK, 3.0))
    with k.tint('#eceae2'): k.box('gloss', (2.43, 2.45), (-4.6, 4.6), (3.55, 3.76))


@model('pt-vault', 30, (24_000, 7_000, 900))
def vault(k):
    """Festival Pier: a barrel of glass on white frames, blue panels, scalloped white boards all round."""
    pontoon(k, colour='#c9c3a4'); n = k.pick(12, 7, 4); arc = lambda y, r=3.1, z=3.15: [(r * cos(pi * i / n), y, z + r * .62 * sin(pi * i / n)) for i in range(n + 1)]; ys = np.linspace(-13.4, 13.4, 14) if k.lod < 2 else [-13.4, 13.4]
    for a, b in zip(ys, ys[1:]): k.grid('skylight', [arc(a), arc(b)], angle=60); k.grid('skylight', [arc(b, 3.05), arc(a, 3.05)], angle=60)
    with k.tint('#e9ebea'):
        for y in ys: k.tube('gloss', arc(y, 3.14), .05, n=k.pick(5, 3, 3), caps=False); [k.tube('gloss', [(s * 3.1, y, DECK), (s * 3.1, y, 3.2)], .06, n=k.pick(6, 3, 3), caps=False) for s in (-1, 1)]
        for s in (-1, 1): k.box('gloss', (s * 3.14 - .04, s * 3.14 + .04), (-13.5, 13.5), (2.72, 3.22))
    with k.tint('#2f8fc4'): k.box('gloss', (-3.0, 1.8), (-12.6, -5.6), (DECK, 2.7), skip='bottom'); k.box('gloss', (-3.1, -3.0), (-5, 12.6), (DECK, 2.2))
    k.box('strip', (-.12, .12), (-13, 13), (4.88, 4.92))
    with k.tint('#1f2f6b'): k.box('gloss', (3.18, 3.2), (-6, 6), (2.82, 3.12))


@model('pt-steel', 30, (24_000, 7_000, 900))
def steelpier(k):
    """Bankside, Millbank, London Bridge City: grey steel and glass under a folded roof."""
    pontoon(k, colour='#6f7678')
    with k.tint('#9aa1a3'):
        for i, y in enumerate(np.arange(-12.5, 12.6, 5)):
            for x in (-2.6, 1.6): k.tube('gloss', [(x, y, DECK), (x * 1.12, y, 3.5)], .1, n=k.pick(8, 4, 3), caps=False)
        ys = [-14.5, -9.7, -4.9, 0, 4.9, 9.7, 14.5]
        for i, (a, b) in enumerate(zip(ys, ys[1:])):
            z0, z1 = (3.55, 4.35) if i % 2 else (4.35, 3.55); k.poly('gloss', [(-3.7, a, z0), (2.9, a, z0 + .2), (2.9, b, z1 + .2), (-3.7, b, z1)]); k.poly('gloss', [(-3.7, b, z1 - .1), (2.9, b, z1 + .1), (2.9, a, z0 + .1), (-3.7, a, z0 - .1)])
    for i in range(8 if k.lod < 2 else 2):
        w = 24 / (8 if k.lod < 2 else 2); a, b = -12 + w * i, -12 + w * (i + .95); k._quads('glass', [[(-2.7, b, DECK + .1), (-2.7, a, DECK + .1), (-2.7, a, 3.3), (-2.7, b, 3.3)], [(-2.72, a, DECK + .1), (-2.72, b, DECK + .1), (-2.72, b, 3.3), (-2.72, a, 3.3)]], win=k.fresh())
    k.box('strip', (-.4, -.2), (-14, 14), (3.5, 3.54)); lamps(k, [(3.2, -14), (3.2, 14)], 3)


@model('pt-hut', 30, (22_000, 6_000, 900))
def hut(k):
    """Lambeth, Savoy, Temple, Cadogan: a cabin on a pontoon."""
    pontoon(k)
    k.house([(1.6, -7), (1.6, 5)], DECK, 3.5, colour='#e4e1d6', glass=(1.95, 3.0), roof='#4a5157', over=.45, bars=1.9)
    with k.tint('#24456b'): k.box('gloss', (1.61, 1.65), (-1.2, .2), (DECK, 3.1)); k.box('gloss', (1.62, 1.66), (-6.5, 4.5), (3.1, 3.4))
    k.box('strip', (1.7, 1.9), (-6, 4), (3.44, 3.48)); lamps(k, [(-3.4, 11), (3.2, -12)], 3.2)
    with k.tint('#3f6a3a'):
        for y in (7, 9): k.box('matt', (-3, -2), (y, y + 1.2), (DECK, DECK + .5)); k.ball('matt', .5, -2.5, y + .6, DECK + .8, n=k.pick(8, 5, 4))


@model('rnli', 50, (30_000, 8_000, 1_200))
def rnli(k):
    """Tower Lifeboat Station, the busiest there is: grey boards on a black pontoon below Waterloo Bridge, an orange line round it, a long low roof."""
    pontoon(k, 50, 11.6, '#24272b', people=False)
    for y0, y1 in ((-23, -3.4), (3.4, 23)):
        with k.at(-.6, (y0 + y1) / 2, 0): h = (y1 - y0) / 2; k.house([(3.6, -h), (3.6, h)], DECK, 3.75, colour='#e6e5df', glass=(2.0, 2.95), bars=2.3)
        with k.tint('#e2571a'): k.box('gloss', (3.01, 3.04), (y0, y1), (1.62, 1.86)); k.box('gloss', (-4.24, -4.21), (y0, y1), (1.62, 1.86))
        with k.tint('#6d6f70'):
            for s in (1, -1): k.poly('gloss', [(-.6 + s * 4.4, y0 - .5, 3.6), (-.6 + s * 4.4, y1 + .5, 3.6), (-.6 + s * .6, y1 - 1.6, 4.95), (-.6 + s * .6, y0 + 1.6, 4.95)][::s])
            k.poly('gloss', [(-1.2, y0 + 1.6, 4.95), (0, y0 + 1.6, 4.95), (0, y1 - 1.6, 4.95), (-1.2, y1 - 1.6, 4.95)])
            for y, s in ((y0, -1), (y1, 1)): k.poly('gloss', [(-5.0, y + s * .5, 3.6), (3.8, y + s * .5, 3.6), (0, y - s * 1.6, 4.95), (-1.2, y - s * 1.6, 4.95)][::-s])
        with k.tint('#e2571a'):
            if k.lod < 2:
                for i in range(9): y = y0 + 5 + i * 1.15; k.quad('gloss', (3.0, y, 3.93), (3.0, y + .7, 3.93), (2.2, y + .7, 4.21), (2.2, y, 4.21))
    k.house([(3.2, -3.2), (3.2, 3.2)], DECK, 3.4, colour='#23314f', glass=(1.1, 3.0), bars=1.1, roof='#23314f', over=.6)
    with k.tint('#23314f'): k.box('gloss', (3.7, 3.85), (-2.6, 2.6), (3.5, 4.15))
    with k.tint('#eceae2'): k.box('gloss', (3.85, 3.87), (-2.2, 2.2), (3.68, 3.96))
    k.box('strip', (3.3, 3.5), (-22, 22), (3.5, 3.54)); lamps(k, [(5.2, -23), (5.2, 23)], 3.4)
    for x, y in ((4.4, -9), (4.7, 2), (4.5, 11), (4.6, 12)): k.person(x, y, DECK, yaw=-90, crew=True)
    with k.tint('#c6202c'): k.box('gloss', (4.2, 4.9), (5, 6.2), (DECK, 2.1))


def gangway(k, glazed):
    """30 m from end to end, middle at the origin, along y; the deck is at z = 0."""
    L, w = 30, 1.35
    with k.tint('#4b4f52'): k.box('deck', (-w, w), (-L / 2, L / 2), (-.16, 0))
    with k.tint('#e4e7e6'):
        for s in (1, -1):
            top = [(s * w, -L / 2 + L * i / 10, 1.15 + 1.25 * sin(pi * i / 10) ** .8) for i in range(11)]
            k.tube('gloss', top, .085, n=k.pick(7, 4, 3)); k.tube('gloss', [(s * w, -L / 2, -.06), (s * w, L / 2, -.06)], .085, n=k.pick(7, 4, 3))
            if k.lod < 2:
                for i in range(11):
                    x, y, z = top[i]; k.tube('gloss', [(x, y, 0), (x, y, z)], .045, n=k.pick(5, 3, 3), caps=False)
                    if i < 10: k.tube('gloss', [(x, y, 0 if i < 5 else z), (x, top[i + 1][1], top[i + 1][2] if i < 5 else 0)], .035, n=k.pick(4, 3, 3), caps=False)
                k.rail([(s * (w - .1), -L / 2), (s * (w - .1), L / 2)], 0, 1.05, 'steel', post=3)
    if glazed:
        n = k.pick(10, 6, 3); arc = lambda y, r=w: [(r * cos(pi * i / n), y, 1.15 + 1.5 * sin(pi * i / n)) for i in range(n + 1)]; ys = np.linspace(-L / 2, L / 2, 17) if k.lod < 2 else [-L / 2, L / 2]
        for a, b in zip(ys, ys[1:]): k.grid('skylight', [arc(a), arc(b)], angle=60); k.grid('skylight', [arc(b, w - .04), arc(a, w - .04)], angle=60)
        with k.tint('#e4e7e6'): [k.tube('gloss', arc(y, w + .03), .045, n=k.pick(5, 3, 3), caps=False) for y in ys]
        with k.tint('#23262b'): [k.box('gloss', (s * w - .05, s * w + .05), (-L / 2, L / 2), (-.3, .9)) for s in (1, -1)]
    k.box('strip', (-.05, .05), (-L / 2 + 1, L / 2 - 1), (2.45, 2.48)) if glazed else [k.lamp(s * w, y, 1.3, '#fff0d8', .05) for s in (1, -1) for y in range(-12, 13, 6)]
    for y in (-9, -7.8, -1, 4, 5.1, 11): k.person(random.Random(y * 3 + 40).uniform(-.8, .8), y, .0, yaw=random.Random(int(y * 7) + 99).choice((0, 180)))


@model('brow', 30, (14_000, 5_000, 500))
def brow(k): gangway(k, False)


@model('brow-vault', 30, (14_000, 5_000, 700))
def browvault(k): gangway(k, True)


@model('pile', 14, (3_000, 900, 120))
def pile(k):
    """A steel tube driven into the bed that a pontoon slides up and down: rust and weed below, white cap on top."""
    n = k.pick(20, 12, 6)
    with k.tint('#3a3230'): k.lathe('matt', [(.55, -7), (.55, 4.3)], n=n)
    with k.tint('#6d7274'): k.lathe('gloss', [(.55, 4.3), (.55, 7.4)], n=n)
    with k.tint('#e9e8e2'): k.lathe('gloss', [(.57, 7.4), (.57, 7.9), (.3, 8.3), (0, 8.45)], n=n)
    if k.lod < 2:
        with k.tint('#c9a31d'): k.lathe('gloss', [(.57, 6.4), (.57, 6.8)], n=n)


@model('post', 14, (3_000, 900, 160))
def post(k):
    """Three old baulks bolted together."""
    for i in range(3):
        a = i * 2.09 + .4
        with k.tint(('#2b211a', '#35291f', '#241c17')[i]): k.tube('matt', [(.75 * cos(a), .75 * sin(a), -7), (.42 * cos(a), .42 * sin(a), (6.6, 6.1, 7.0)[i])], .24, n=k.pick(9, 6, 4))
    if k.lod < 2:
        for z in (2.4, 5.2):
            with k.tint('#1c1613'): k.box('matt', (-.75, .75), (-.12, .12), (z, z + .3)); k.box('matt', (-.12, .12), (-.75, .75), (z - .35, z - .05))


@model('dolphin', 16, (6_000, 2_000, 400))
def dolphin(k):
    """The cribs of greenheart that hold the Belfast against wind and tide."""
    rng = random.Random(3)
    for x in np.arange(-3.4, 3.5, 1.7):
        for y in np.arange(-3.9, 4, 1.95):
            with k.tint(rng.choice(('#1f1a17', '#2a221c', '#191613'))): k.tube('matt', [(x * 1.06, y * 1.06, -7), (x, y, 5.9 + rng.uniform(-.2, .3))], .27, n=k.pick(8, 5, 4))
    for z in (1.6, 3.6, 5.5):
        with k.tint('#1c1815'):
            for s in (-1, 1): k.box('matt', (-3.9, 3.9), (s * 4.1 - .2, s * 4.1 + .2), (z, z + .4)); k.box('matt', (s * 3.6 - .2, s * 3.6 + .2), (-4.4, 4.4), (z - .4, z))
    if k.lod < 2:
        with k.tint('#1c1815'):
            for s in (-1, 1): k.tube('matt', [(s * 3.7, -4, .2), (s * 3.7, 4, 5.2)], .16, n=4); k.tube('matt', [(-3.6, s * 4.3, 5.2), (3.6, s * 4.3, .2)], .16, n=4)


@model('jetty', 10, (4_000, 1_400, 160))
def jetty(k):
    """10 m of fixed walkway on legs; the deck is z = 0."""
    with k.tint('#5f5245'): k.box('deck', (-2, 2), (-5, 5), (-.35, 0))
    with k.tint('#23262a'):
        for x in (-1.6, 1.6):
            k.tube('matt', [(x, 0, -.3), (x * 1.1, 0, -12)], .22, n=k.pick(9, 5, 4)); k.box('matt', (x - .12, x + .12), (-5, 5), (-.75, -.35))
        if k.lod < 2: k.tube('matt', [(-1.7, 0, -4.4), (1.7, 0, -.9)], .08, n=4); k.tube('matt', [(1.7, 0, -4.4), (-1.7, 0, -.9)], .08, n=4)
    k.rail([(-1.9, -5), (-1.9, 5)], 0, 1.1, 'steel', post=2.5, mid=2); k.rail([(1.9, -5), (1.9, 5)], 0, 1.1, 'steel', post=2.5, mid=2); k.lamp(1.9, 0, 1.3, '#fff0d8', .06)
    for y in (-2.6, 1.9): k.person(random.Random(int(y * 9) + 60).uniform(-1.2, 1.2), y, 0, yaw=random.Random(int(y * 5) + 70).uniform(0, 360))


@model('buoy', 4, (1_200, 500, 90))
def buoy(k):
    """Mooring buoy of the Port of London, yellow."""
    n = k.pick(16, 9, 6)
    with k.tint('#d2a516'): k.lathe('gloss', [(.9, -.5), (1.05, .1), (1.0, .55), (.62, .8), (0, .84)], n=n)
    if k.lod < 2: k.tube('steel', [(-.22, 0, .8), (-.2, 0, 1.12), (.2, 0, 1.12), (.22, 0, .8)], .05, n=5)


@model('barrel', 5, (1_600, 600, 90))
def barrel(k):
    """The big red barrels below London Bridge."""
    n = k.pick(18, 10, 6)
    with k.tint('#b8301c'): k.grid('matt', [[(r * cos(2 * pi * i / n), y, .55 + r * sin(2 * pi * i / n)) for i in range(n + 1)] for y, r in ((-1.75, 0), (-1.72, .8), (-1.45, 1.18), (-.6, 1.3), (.6, 1.3), (1.45, 1.18), (1.72, .8), (1.75, 0))][::-1], closed=False, angle=40)
    if k.lod < 2:
        with k.tint('#d8d4c8'): k.grid('matt', [[(1.31 * cos(2 * pi * i / n), y, .55 + 1.31 * sin(2 * pi * i / n)) for i in range(n + 1)] for y in (.75, .5)], angle=40)
        k.tube('steel', [(0, 1.75, .55), (0, 2.3, .4), (0, 3.4, -.3)], .05, n=4)


@model('hb-ark', 22, (12_000, 4_000, 500))
def ark(k):
    """A floating house: two floors of painted boards on a steel box, a terrace on the roof, pots everywhere. The colour is hers."""
    with k.tint('#23272b'): k.box('matt', (-2.65, 2.65), (-10.9, 10.9), (-.5, .75), skip='bottom'); k.box('deck', (-2.7, 2.7), (-11, 11), (.7, .8))
    k.house([(2.25, -7.6), (2.25, 7.4)], .8, 3.1, colour='#d9d4c6', glass=(1.55, 2.65), bars=2.4)
    k.house([(2.05, -6.6), (2.05, 3.2)], 3.1, 5.3, wall='accent', glass=(3.9, 4.9), bars=2.2, roof='#5b6063', over=.3)
    with k.tint('#8a7a62'): k.floor('deck', [(-2.25, 3.2), (2.25, 3.2), (2.25, 7.4), (-2.25, 7.4)], z=3.12)
    k.rail([(-2.2, 3.4), (-2.2, 7.3), (2.2, 7.3), (2.2, 3.4)], 3.1, .95, 'steel'); k.rail([(-2.55, 7.6), (-2.55, 10.8), (2.55, 10.8), (2.55, 7.6)], .8, .95, 'steel'); rng = random.Random(6)
    for i in range(k.pick(9, 5, 0)):
        x, y = rng.uniform(-2, 2), rng.choice((rng.uniform(8, 10.5), rng.uniform(4, 7)));  z = 3.12 if y < 7.4 else .8
        with k.tint('#8a4a30'): k.lathe('matt', [(.14, 0), (.2, .32)], x, y, z, n=6)
        with k.tint(rng.choice(('#3c5a2c', '#54702f', '#2f4a2a'))): k.ball('matt', rng.uniform(.25, .45), x, y, z + .55, n=k.pick(7, 5, 4))
    with k.tint('#6a6d70'): k.tube('matt', [(1.2, -3, 5.3), (1.2, -3, 6.3)], .11, n=6)
    k.person(.9, 9, .8, yaw=30); k.person(-1, 5.4, 3.12, yaw=200); k.lamp(2.3, 7.5, 2.5, '#ffdca8', .07)


@model('hb-barge', 24, (12_000, 4_000, 600))
def dutchbarge(k, L=24, B=5):
    """An old Dutch barge: black hull, coloured bulwark, varnished wheelhouse aft, a long cabin where the hold was."""
    a = L / 2; st = [(-a, .9, 1.7, 1.5), (-a + 1.4, 1.9, 2.3, 1.3), (-a * .4, B / 2 - .1, B / 2, 1.05), (a * .4, B / 2 - .1, B / 2, 1.1), (a - 2.4, 1.8, 2.25, 1.5), (a - .6, .6, 1.1, 1.85, .1), (a, .1, .3, 1.95, .15)]
    k.shell(st, [('matt', '#17181a', -.42), ('accent', None, None)], deck='#6b6a5e', bottom=-.6); k.tube('wood', [(b + .04, y + (l[0] if l else 0), h) for y, _, b, h, *l in st], .07, n=k.pick(6, 4, 3)); k.tube('wood', [(-b - .04, y + (l[0] if l else 0), h) for y, _, b, h, *l in st], .07, n=k.pick(6, 4, 3))
    k.house([(1.75, -a * .28), (1.75, a * .62)], 1.05, 2.35, colour='#e6e1d2', glass=(1.4, 2.0), bars=2.1, roof='#4d5a4c', over=.12); k.house([(1.35, -a * .62), (1.35, -a * .34)], 1.1, 3.5, colour='#7a4f2a', glass=(2.3, 3.2), bars=1.0, roof='#e2dfd3', over=.2)
    with k.tint('#7a5a38'): k.tube('wood', [(0, a * .66, 1.2), (0, a * .66, 6.8)], .1, n=k.pick(7, 4, 3)); k.tube('wood', [(0, a * .64, 2.7), (0, -a * .2, 3.4)], .07, n=k.pick(6, 4, 3))
    if k.lod < 2:
        for s in (1, -1): k.tube('rope', [(0, a * .66, 6.6), (s * 2.2, a * .5, 1.3)], .02, n=3)
        for i in range(4):
            with k.tint(('#3c5a2c', '#b0452f', '#54702f', '#c78a2a')[i]): k.ball('matt', .3, (-1) ** i * 1.2, a * .1 + i * 1.3, 2.75, n=6)
        with k.tint('#2f6fb0'): k.tube('gloss', [(-.5, a * .3, 2.6), (-.5, a * .3 + 1.6, 2.6)], .05, n=4)
    k.person(.2, -a * .72, 1.25); k.person(1.0, a * .75, 1.5, yaw=140); k.lamp(0, -a * .34, 2.6, '#ffdca8', .08); k.tyres([(B / 2, -a * .5, 1.0), (B / 2, a * .5, 1.0)], 3, .33)


@model('dutch', 30, (14_000, 4_500, 700))
def bigdutch(k): dutchbarge(k, 30, 6.4)


@model('hb-long', 18, (8_000, 3_000, 400))
def narrow(k):
    """A steel box with a row of windows and a stove."""
    with k.tint('#1c1e20'): k.prism('matt', k.plan([(1.7, -8.9), (1.7, 7), (1.1, 8.4), (.2, 8.95)]), (-.4, .75)); k.floor('deck', k.plan([(1.7, -8.9), (1.7, 7), (1.1, 8.4), (.2, 8.95)]), z=.77)
    k.house([(1.42, -6.8), (1.42, 6.2)], .75, 2.35, lean=.12, wall='accent', glass=(1.3, 1.95), bars=1.7, roof='#7d807a', over=.03)
    with k.tint('#33363a'): k.tube('matt', [(.6, 3, 2.4), (.6, 3, 3.2)], .08, n=6)
    if k.lod < 2:
        with k.tint('#3c5a2c'): k.ball('matt', .3, -.4, -2, 2.7, n=6); k.ball('matt', .26, .3, 0.2, 2.68, n=6)
        with k.tint('#24406e'): k.box('gloss', (-.7, .7), (-5.4, -3.2), (2.48, 2.56))
    k.person(-.4, -7.9, .77, yaw=160); k.lamp(0, -6.9, 1.9, '#ffdca8', .06)
