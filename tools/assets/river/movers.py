"""Everything that sails. Sizes from the operators' own figures, shapes from photographs on Wikimedia Commons (looked at, never copied)."""
from boatkit import *


@model('clipper', 38)
def clipper(k):
    """A river bus catamaran of the 2007 class: two knife bows, one long window, the bridge like a visor, fins that run from the roof down to the bows."""
    hull = [(-18.6, .55, .95, 1.5), (-15, .85, 1.1, 1.5), (-6, .95, 1.15, 1.52), (4, .9, 1.15, 1.6), (11, .62, 1.05, 1.78), (15.5, .3, .72, 2.0, .3), (17.6, .03, .16, 2.12, 1.2)]
    for s in (-1, 1): k.shell(hull, [('gloss', '#20242c', .3), ('accent', None, .5), ('gloss', '#e6e6e2', None)], x=s * 3.45, bottom=-.8)
    with k.tint('#33373d'): k.prism('gloss', k.plan([(3.6, -17.6), (3.6, 13.6), (2.4, 14.6)]), (.95, 1.5), skip='')
    with k.tint('#7d8285'): k.floor('deck', k.plan([(4.5, -18.4), (4.55, 11), (4.1, 15.2), (3.5, 16.6), (2.6, 15.4), (0, 14.8)]), z=1.53)
    # the white side, up to the sill of the window, with a dark rubbing strake
    side = [(-18.4, 4.5, 1.95), (-12, 4.62, 2.3), (-10, 4.65, 2.42), (9, 4.65, 2.5), (13, 4.5, 2.62), (16.4, 3.95, 2.35), (18.4, 3.5, 2.14)]
    for s in (1, -1):
        with k.tint('#e9e9e5'): k.grid('gloss', [[(s * b, y, 1.42) for y, b, z in side], [(s * (b - .02), y, z) for y, b, z in side]], flip=s < 0); k.grid('gloss', [[(s * (b - .12), y, 1.5) for y, b, z in side], [(s * (b - .02), y, z) for y, b, z in side]], flip=s > 0)
        k.tube('rubber', [(s * (b + .05), y, 1.42) for y, b, z in side], .07, n=k.pick(6, 4, 3))
        with k.tint('#22335c'): k.grid('gloss', [[(s * (b + .015), y, 1.72) for y, b, z in side[1:5]], [(s * (b + .005), y, 1.98) for y, b, z in side[1:5]]], flip=s < 0)
        # fins
        fin = [(6.5, 4.5, 3.62, 2.44), (9.5, 4.46, 3.6, 2.5), (12, 4.34, 3.38, 2.58), (14, 4.18, 3.05, 2.55), (16, 3.95, 2.62, 2.36), (17.6, 3.62, 2.22, 2.2)]
        for d in (0, .07): k.grid('accent', [[(s * (b - d), y, lo) for y, b, hi, lo in fin], [(s * (b - d - .12), y, hi) for y, b, hi, lo in fin]], flip=(s < 0) != (d > 0))
    # cabin
    k.house([(4.55, -9.8), (4.55, 9.2), (3.7, 10.6)], 1.53, 3.6, lean=.28, colour='#dfe0de', glass=(2.42, 3.42), bars=1.55, front=2.6)
    n = k.pick(8, 5, 3); half = 4.72; bow = lambda x: 3.6 + .2 * (1 - (x / half) ** 2)
    with k.tint('#f1f1ee'):
        ys = [-17, -15, -9.8, 8.6, 10.4, 11.9]; w = [3.9, 4.45, 4.6, 4.62, 4.35, 3.5]; drop = [.12, .03, 0, 0, .05, .22]
        k.grid('gloss', [[(b * (1 - 2 * i / (2 * n)), y, bow(b * (1 - i / n)) - d) for i in range(2 * n + 1)] for y, b, d in zip(ys, w, drop)], flip=True, angle=30)
        k.grid('gloss', [[(b * (1 - i / n), y, bow(b * (1 - i / n)) - d - .12) for i in range(2 * n + 1)] for y, b, d in zip(ys, w, drop)], angle=30)
        for s in (1, -1): k.grid('gloss', [[(s * b, y, bow(b) - d - .12) for y, b, d in zip(ys, w, drop)], [(s * b, y, bow(b) - d) for y, b, d in zip(ys, w, drop)]], flip=s < 0)
    k.box('strip', (-2.6, 2.6), (-16, -10.4), (3.42, 3.45)); k.box('strip', (-3.2, 3.2), (-9, 9), (3.38, 3.4))
    # the bridge
    k.house([(1.75, .6), (1.75, 4.6), (1.05, 5.9)], 3.72, 4.72, lean=.22, colour='#e9e9e5', glass=(4.0, 4.56), roof='#f1f1ee', over=.22, bars=1.1, front=2.4)
    with k.at(0, 0, 0): k.slab('accent', [(1.5, .2), (1.55, 4.9), (.9, 5.9)], (4.84, 4.93), bevel=.03)
    # aft deck under the roof, bow deck, rails
    for y in (-16.2, -15, -13.8, -12.6, -11.4):
        for x in (-2.7, 0, 2.7): k.bench(x, y, 1.53, 2.1)
    k.rail([(-4.3, -17.9), (4.3, -17.9)], 1.53, 1.05); k.rail([(-3.9, 15.6, 2.0), (-2.6, 15.3, 1.75), (0, 14.7, 1.6), (2.6, 15.3, 1.75), (3.9, 15.6, 2.0)], 0, .95)
    for s in (-1, 1): k.tube('chrome', [(s * 4.1, -10.2, 1.5), (s * 4.1, -10.2, 3.6)], .05, n=6); k.tube('chrome', [(s * 3.9, -16.6, 1.5), (s * 3.7, -16.6, 3.55)], .05, n=6); k.ring(s * 4.4, -10.8, 2.6); k.raft(s * 2.9, -7.6, 3.72); k.raft(s * 2.9, -6.1, 3.72)
    k.person(-.5, 4.4, 3.45, crew=True); k.person(3.4, 12.6, 1.55, yaw=-60, crew=True); k.person(-3.2, -10.6, 1.55, yaw=90, crew=True)
    if k.lod < 2:
        with k.tint('#e9e9e5'): k.tube('gloss', [(0, 1.2, 4.9), (0, .4, 5.75)], [.07, .04], n=6); k.box('gloss', (-.75, .75), (.85, 1.02), (5.2, 5.3)); k.ball('gloss', .28, .9, 1.4, 5.0, squash=.7)
        for y in (-4.6, -3.2, 7.6):
            with k.tint('#d8d8d4'): k.box('gloss', (-1.1, 1.1), (y, y + .9), (3.76, 4.02), bevel=.04)
        k.bollards([(s * 3.7, y, 1.55) for s in (-1, 1) for y in (-17.6, 14)])
    k.nav(4.5, 9.8, 3.35, (0, .4, 5.85, '#fff6e6', .09), (0, -18.4, 1.9, '#fff6e6', .08))


def tripper(k, glassy):
    """The Millennium boats: blue below, white above, slanted panes round the bow, open top deck behind a high white stern."""
    st = [(-18.2, 3.9, 4.15, 1.35), (-16, 4.15, 4.35, 1.3), (-6, 4.3, 4.45, 1.28), (6, 4.25, 4.45, 1.34), (12, 3.4, 4.2, 1.5, .2), (15.6, 1.9, 3.35, 1.68, .6), (17.4, .5, 1.9, 1.8, 1.0), (18, .03, .25, 1.86, 1.25)]
    st = k.shell(st, [('gloss', '#15203f', .16), ('accent', None, 1.05), ('gloss', '#eeeeea', None)], deck='#6d7376')
    for s in (1, -1): k.tube('rubber', [(s * (b + .06), y + l, h - .02) for y, a, b, h, l in st], .09, n=k.pick(6, 4, 3))
    k.house([(4.0, -14.8), (4.12, 7.6), (3.6, 11.6), (2.2, 14.6), (.2, 15.4)], 1.3, 3.42, lean=.16, colour='#eeeeea', glass=(1.85, 3.14), bars=1.75, front=9 if not glassy else 6)
    with k.tint('#e4e4df'): k.prism('gloss', offset(k.plan([(3.95, -17.4), (4.05, 7.4), (3.5, 10.6), (2.4, 12.4)]), .12), (3.36, 3.5), skip='')
    with k.tint('#59708f'): k.floor('deck', k.plan([(3.9, -17.3), (4.0, 7.2)]), z=3.52)
    # the stern: a white block that steps up, with the stairs behind it
    with k.tint('#f0f0ec'):
        for s in (1, -1): k.grid('gloss', [[(s * 4.1, -18.0, 1.3), (s * 4.12, -13.6, 1.3)], [(s * 3.98, -17.7, 4.55), (s * 4.02, -15.2, 4.5)]], flip=s < 0); k.grid('gloss', [[(s * 4.0, -18.0, 1.3), (s * 4.02, -13.6, 1.3)], [(s * 3.9, -17.7, 4.55), (s * 3.94, -15.2, 4.5)]], flip=s > 0)
        k.box('gloss', (-4.0, 4.0), (-18.05, -17.92), (1.3, 4.5))
    k.box('accent2', (-3.4, 3.4), (-18.09, -18.05), (2.4, 4.0))
    if glassy:    # a dining boat under glass from bow to stern
        n = k.pick(10, 6, 3); arc = lambda y, b: [(b * cos(pi * i / n), y, 3.5 + 1.42 * sin(pi * i / n) ** .72) for i in range(n + 1)]; ys = [-14.8, 9.2] if k.lod == 2 else [-14.8 + 2 * i for i in range(13)]
        for a, b in zip(ys, ys[1:]):
            k.grid('skylight', [arc(a, 3.75), arc(b, 3.75)], angle=60)
        for y in ys:
            if k.lod < 2: k.tube('steel', arc(y, 3.8), .05, n=k.pick(5, 3, 3), caps=False)
        k.poly('skylight', arc(9.2, 3.75)[::-1]); k.poly('skylight', arc(-14.8, 3.75)); k.box('strip', (-.5, .5), (-14, 8.6), (4.55, 4.58))
        for y in range(-13, 8, 3):
            for x in (-2.4, 2.4): k.bench(x, y, 3.52, 1.7, colour='#7a2430'); k.person(x + .4, y + 1.5, 3.95, yaw=180, sit=True)
    else:
        for y in np.arange(-13.4, 6.4, 1.25 if k.lod < 2 else 2.5):
            for x in (-2.35, 2.35): k.bench(x, float(y), 3.52, 2.6, colour='#d9612b')
        with k.tint('#f0f0ec'):
            for s in (1, -1): k.box('gloss', (s * 3.99 - .04, s * 3.99 + .04), (-15.2, 7.2), (3.5, 3.95))
        k.rail([(-3.99, -15.2), (-3.99, 7.4), (3.99, 7.4), (3.99, -15.2)], 3.9, .62); k.crowd([(3.7, -8), (3.7, 6.8)], 1.6, 3.52); k.crowd([(-3.7, 6.8), (-3.7, -8)], 1.6, 3.52)
        for y in (-12, 6.2): k.raft(-3.2 if y > 0 else 3.2, y, 3.95)
    k.house([(1.5, 8.2), (1.5, 10.4), (.9, 11.3)], 3.5, 4.72, lean=.16, colour='#f0f0ec', glass=(3.95, 4.55), roof='#f0f0ec', over=.18, bars=1., front=2)
    k.person(.4, 9.9, 3.2, crew=True); k.crowd([(-1.2, 16.4), (1.2, 16.4)], .9, 1.75, inward=False); k.box('strip', (-2.8, 2.8), (-14, 12), (3.2, 3.22))
    for s in (-1, 1): k.ring(s * 1.72, 9.2, 4.0); k.ring(s * 4.2, -12.4, 2.4); k.box('strip', (s * 3.2 - .4, s * 3.2 + .4), (-13, 6), (3.3, 3.32))
    k.rail([(-1.9, 16.2, 1.8), (-.9, 18.2, 1.86), (0, 19, 1.9), (.9, 18.2, 1.86), (1.9, 16.2, 1.8)], 0, .8)
    if k.lod < 2:
        with k.tint('#f0f0ec'): k.tube('gloss', [(0, 8.4, 4.8), (0, 8.1, 5.6)], .05, n=6); k.box('gloss', (-.6, .6), (8.1, 8.24), (5.15, 5.24)); k.tube('gloss', [(0, -17.9, 4.5), (0, -18.6, 5.9)], .03, n=5)
        with k.tint('#b3202a'): k.quad('cloth', (0, -18.3, 5.3), (0, -19.3, 5.15), (0, -19.4, 5.75), (0, -18.55, 5.85)); k.quad('cloth', (0, -18.55, 5.85), (0, -19.4, 5.75), (0, -19.3, 5.15), (0, -18.3, 5.3))
    k.box('disco', (-3.6, 3.6), (-13.9, -13.8), (3.0, 3.1)); k.box('disco', (-3.9, -3.8), (-13, 6.5), (3.42, 3.5)); k.box('disco', (3.8, 3.9), (-13, 6.5), (3.42, 3.5))
    k.nav(1.6, 10.6, 4.4, (0, 8.1, 5.7, '#fff6e6', .09), (0, -18.15, 3.0, '#fff6e6', .08))


@model('cruiser', 37)
def cruiser(k): tripper(k, False)


@model('glassboat', 37)
def glassboat(k): tripper(k, True)


@model('launch', 27)
def launch(k):
    """An old passenger launch: long low saloon with square windows, benches and awning on top, a wheelhouse amidships."""
    st = [(-13.2, 1.9, 2.5, 1.35), (-11.8, 2.45, 2.75, 1.22), (-4, 2.8, 2.95, 1.1), (4, 2.7, 2.95, 1.18), (8.6, 1.9, 2.55, 1.42, .1), (11.4, .8, 1.6, 1.72, .5), (12.8, .03, .22, 1.95, .8)]
    st = k.shell(st, [('gloss', '#5e1a17', .14), ('accent', None, -.22), ('gloss', '#efeee8', None)], deck='#7b7467')
    for s in (1, -1): k.tube('wood', [(s * (b + .05), y + l, h) for y, a, b, h, l in st], .08, n=k.pick(6, 4, 3))
    k.house([(2.5, -11), (2.6, 5.4), (2.1, 7.6)], 1.1, 2.86, lean=.08, colour='#f0efe9', glass=(1.7, 2.55), bars=1.25, front=2.4)
    with k.tint('#e9e8e2'): k.prism('gloss', k.plan([(2.85, -11.8), (2.95, 5.6), (2.35, 8.0)]), (2.86, 2.95), skip='')
    with k.tint('#4c6a55'): k.floor('deck', k.plan([(2.75, -11.6), (2.82, 5.4)]), z=2.965)
    for y in np.arange(-10.6, 1.2, 1.15 if k.lod < 2 else 2.3):
        for x in (-1.45, 1.45): k.bench(x, float(y), 2.96, 2.1, colour='#8a6a3c')
    k.rail([(-2.78, -11.6), (-2.85, 5), (2.85, 5), (2.78, -11.6)], 2.96, 1.0, closed=True, post=1.7)
    k.crowd([(2.62, -8), (2.62, 3.6)], 1.5, 2.96); k.crowd([(-2.62, 3.6), (-2.62, -8)], 1.5, 2.96)
    # awning on posts
    n = k.pick(6, 4, 2); awn = lambda y, d=0.: [(2.7 * (1 - 2 * i / n), y, 4.62 + .16 * (1 - (1 - 2 * i / n) ** 2) - d) for i in range(n + 1)]
    k.grid('accent', [awn(-11.4), awn(-.6)], flip=True, angle=60); k.grid('accent', [awn(-11.4, .04), awn(-.6, .04)], angle=60)
    for y in (-11.3, -7.8, -4.2, -.7):
        for s in (-1, 1): k.tube('chrome', [(s * 2.7, y, 2.96), (s * 2.7, y, 4.6)], .035, n=k.pick(5, 3, 3), caps=False)
    k.house([(1.15, 1.8), (1.15, 3.7), (.7, 4.3)], 2.96, 4.62, lean=.08, colour='#efeee8', glass=(3.75, 4.42), roof='#efeee8', over=.16, bars=.8, front=2)
    k.person(.3, 3.4, 2.98, crew=True); k.box('strip', (-1.6, 1.6), (-10.5, 5), (2.72, 2.74)); k.box('strip', (-.08, .08), (-11, -1), (4.6, 4.63))
    for s in (-1, 1): k.box('disco', (s * 2.66 - .03, s * 2.66 + .03), (-11.2, -.8), (4.5, 4.57)); k.box('disco', (s * 2.9 - .03, s * 2.9 + .03), (-11, 5), (2.78, 2.85)); k.ring(s * 1.24, 2.6, 3.4); k.ring(s * 2.9, -9.6, 3.4)
    k.tyres([(2.98, -9, 1.0), (3.0, 2, 1.0)], 2.6, .3); k.tyres([(-3.0, 2, 1.0), (-2.98, -9, 1.0)], 2.6, .3); k.raft(0, 1, 2.98, along=False)
    if k.lod < 2:
        with k.tint('#efeee8'): k.tube('gloss', [(0, 2.0, 4.7), (0, 1.8, 5.7)], .045, n=6); k.tube('gloss', [(0, -12.8, 1.3), (0, -13.7, 2.9)], .03, n=5)
        with k.tint('#b3202a'): k.quad('cloth', (0, -13.2, 2.2), (0, -14.1, 2.0), (0, -14.2, 2.7), (0, -13.6, 2.8)); k.quad('cloth', (0, -13.6, 2.8), (0, -14.2, 2.7), (0, -14.1, 2.0), (0, -13.2, 2.2))
    k.nav(1.3, 3.7, 4.5, (0, 1.8, 5.8, '#fff6e6', .08), (0, -13.1, 1.6, '#fff6e6', .07))


def tube_boat(k, L, B, z=.62):
    """The rubber collar of a RIB."""
    y0, y1 = -L / 2, L / 2; side = [(B / 2 - .24, y0, z), (B / 2 - .22, y1 - 3.4, z + .04), (B / 2 - .5, y1 - 1.7, z + .16), (B / 2 - .95, y1 - .7, z + .28), (0, y1 - .24, z + .36)]
    k.tube('accent', side + [(-a, b, c) for a, b, c in side[-2::-1]], k.pick([.27] * 9, [.27] * 9, [.27] * 9), n=k.pick(10, 6, 4)); return side


@model('rib', 10, (26_000, 6_000, 900))
def rib(k):
    """Twelve seats, a skipper and too much horsepower."""
    k.shell([(-4.7, 1.0, 1.25, .6), (-1, 1.1, 1.28, .62), (2.2, .85, 1.1, .74), (3.9, .3, .6, .9, .2), (4.7, .02, .08, 1.0, .25)], [('accent2', None, None)], deck='#33363a', bottom=-.4)
    tube_boat(k, 9.9, 3.1)
    for y in (-.6, .45, 1.5, 2.5):
        for x in (-.5, .5):
            with k.tint('#202225'): k.box('matt', (x - .24, x + .24), (y - .35, y + .3), (.62, 1.0), skip='bottom'); k.box('accent2', (x - .2, x + .2), (y - .4, y - .3), (1.0, 1.42))
            k.person(x, y, 1.02, sit=True)
        if k.lod < 2: k.tube('chrome', [(-.75, y + .42, .6), (-.75, y + .42, 1.3), (.75, y + .42, 1.3), (.75, y + .42, .6)], .025, n=4)
    with k.tint('#2a2c30'): k.box('matt', (-.42, .42), (-2.0, -1.5), (.6, 1.5), bevel=.05); k.box('matt', (-.3, .3), (-2.9, -2.4), (.6, 1.25), bevel=.04)
    k._quads('glass', [[(-.4, -1.5, 1.5), (.4, -1.5, 1.5), (.36, -1.7, 1.95), (-.36, -1.7, 1.95)][::-1]]); k.person(0, -2.35, .75, crew=True); k.person(.75, -3.1, .62, crew=True)
    a = [(-1.12, -4.1, .7), (-1.02, -4.0, 2.3), (-.7, -3.95, 2.62), (.7, -3.95, 2.62), (1.02, -4.0, 2.3), (1.12, -4.1, .7)]; k.tube('chrome', a, .045, n=k.pick(6, 4, 3))
    for x in (-.35, .35):    # outboards
        with k.tint(BLACK): k.box('gloss', (x - .2, x + .2), (-5.35, -4.75), (.75, 1.4), bevel=.08); k.box('gloss', (x - .07, x + .07), (-5.2, -4.95), (-.4, .8))
    with k.tint('#e9b415'): k.tube('matt', [(0, -3.95, 2.62), (0, -3.95, 3.0)], .13, n=8)
    k.nav(1.0, -3.95, 2.45, (0, -3.95, 3.06, '#fff6e6', .05))


@model('lifeboat', 9, (22_000, 6_000, 900))
def lifeboat(k):
    """RNLI E class: orange inside and out, black collar, a white radome on the frame."""
    k.shell([(-4.3, 1.0, 1.2, .62), (-1, 1.08, 1.24, .66), (2.2, .8, 1.05, .8), (3.6, .3, .55, .96, .2), (4.3, .02, .08, 1.06, .25)], [('gloss', '#e2470f', None)], deck='#55595c', bottom=-.4)
    y0, y1, B, z = -4.5, 4.5, 2.85, .66; side = [(B / 2 - .22, y0, z), (B / 2 - .2, y1 - 3.2, z + .04), (B / 2 - .5, y1 - 1.6, z + .16), (B / 2 - .92, y1 - .65, z + .28), (0, y1 - .2, z + .36)]; k.tube('rubber', side + [(-a, b, c) for a, b, c in side[-2::-1]], .24, n=k.pick(10, 6, 4))
    with k.tint('#e2470f'): k.box('gloss', (-.5, .5), (-.6, .5), (.62, 1.35), bevel=.06); k.box('gloss', (-.45, .45), (1.4, 2.2), (.7, 1.1), bevel=.05); k.box('gloss', (-.6, .6), (-4.2, -3.2), (.62, 1.2), bevel=.06)
    k._quads('glass', [[(-.45, .5, 1.35), (.45, .5, 1.35), (.4, .3, 1.8), (-.4, .3, 1.8)][::-1]])
    for x, y in ((0, -1.0), (-.6, -1.9), (.6, -1.9)): k.person(x, y, .7, crew=True)
    k.tube('gloss', [(-.95, -2.9, .7), (-.85, -2.8, 2.25), (.85, -2.8, 2.25), (.95, -2.9, .7)], .06, n=k.pick(6, 4, 3))
    with k.tint('#f2f2ee'): k.ball('gloss', .28, 0, -2.8, 2.5, squash=.6)
    k.ball('blue', .12, .5, -2.8, 2.38, n=6); k.nav(.85, -2.8, 2.35, (-.4, -2.8, 2.7, '#fff6e6', .05))


@model('police', 12, (30_000, 8_000, 1_200))
def police(k):
    """Targa 32 of the Marine Policing Unit: dark blue hull with black fenders, chequered cabin, blue visor, everything else on the roof."""
    st = [(-5.7, 1.55, 1.8, 1.2), (-2, 1.7, 1.9, 1.24), (2, 1.45, 1.85, 1.42), (4.2, .8, 1.4, 1.62, .3), (5.6, .03, .3, 1.8, .55)]
    st = k.shell(st, [('gloss', '#e8e8e4', .1), ('gloss', '#152a6e', None)], deck='#b9bdbd', bottom=-.6)
    for s in (1, -1):
        k.tube('rubber', [(s * (b + .05), y + l, h) for y, a, b, h, l in st], .09, n=k.pick(6, 4, 3))
        if k.lod < 2:
            for y in (-4.6, -3, -1.4, .2, 1.8): k.tube('rubber', [(s * 1.84, y, 1.2), (s * 1.66, y - .8, .25)], .06, n=4)
            with k.tint('#eef0f0'): k.box('gloss', (s * 1.875 - .01, s * 1.875 + .01), (-2.4, .6), (.55, .85))
    k.house([(1.42, -3.0), (1.42, .9), (1.2, 1.6)], 1.24, 2.2, colour='#d9dbda')
    for s in (1, -1):    # squares of yellow and blue
        for i in range(8 if k.lod < 2 else 4):
            w = 3.8 / (8 if k.lod < 2 else 4)
            for j in range(2):
                with k.tint('#d5e21d' if (i + j) % 2 else '#1f47b8'): k.quad('matt', *[(s * 1.44, y, z) for y, z in ([(-2.95 + i * w, 1.32 + j * .42), (-2.95 + (i + 1) * w, 1.32 + j * .42), (-2.95 + (i + 1) * w, 1.74 + j * .42), (-2.95 + i * w, 1.74 + j * .42)][::s])])
    k.house([(1.42, -2.4), (1.42, .8), (1.2, 1.5)], 2.2, 3.12, lean=.14, colour='#dfe1e0', glass=(2.28, 3.0), bars=1.0, front=2)
    with k.tint('#1c3f86'): k.slab('gloss', [(1.62, -2.8), (1.62, 1.0), (1.35, 1.7)], (3.12, 3.34), bevel=.05)
    k.rail([(-1.75, -5.4), (-1.8, -3.2)], 1.24, .8); k.rail([(1.8, -3.2), (1.75, -5.4), (-1.75, -5.4)], 1.24, .8); k.rail([(1.65, 1.8, 1.42), (1.3, 4.4, 1.62), (0, 6.0, 1.8), (-1.3, 4.4, 1.62), (-1.65, 1.8, 1.42)], 0, .72)
    k.person(-.5, .6, 1.4, crew=True); k.person(.8, -3.9, 1.24, yaw=70, crew=True)
    with k.tint('#e9e9e5'): k.tube('gloss', [(0, -2.2, 3.3), (0, -2.4, 4.3)], .05, n=6); k.box('gloss', (-.6, .6), (-1.9, -1.7), (3.5, 3.62))
    k.ball('blue', .13, -.45, -1.0, 3.45, n=6); k.ball('blue', .13, .45, -1.0, 3.45, n=6); k.ring(1.1, -.4, 3.5, face='y'); k.nav(1.45, 1.0, 3.1, (0, -2.4, 4.36, '#fff6e6', .06), (0, -5.75, 1.5, '#fff6e6', .06))


@model('fireboat', 16, (30_000, 8_000, 1_300))
def fireboat(k):
    """Catamaran of the Lambeth river station: silver hull, red house, a water gun fore and aft, a ramp in the bow."""
    st = [(-7.6, 2.05, 2.3, 1.25), (-3, 2.3, 2.45, 1.25), (3, 2.2, 2.45, 1.3), (6.2, 1.7, 2.2, 1.45, .2), (7.6, 1.3, 1.75, 1.55, .3)]
    st = k.shell(st, [('gloss', '#2a2d31', .12), ('gloss', '#b8bcbe', -.3), ('gloss', '#c0221c', None)], deck='#6c7072', bottom=-.6)
    with k.tint('#b8bcbe'): k.quad('gloss', (-1.75, 7.9, 1.55), (1.75, 7.9, 1.55), (1.3, 7.6, -.3), (-1.3, 7.6, -.3)[:3])
    for s in (1, -1): k.tube('rubber', [(s * (b + .05), y + l, h) for y, a, b, h, l in st], .1, n=k.pick(6, 4, 3))
    k.house([(1.55, -3.2), (1.55, 2.6), (1.3, 3.5)], 1.25, 3.3, lean=.14, colour='#c0221c', glass=(2.2, 3.05), roof='#c0221c', over=.12, bars=1.0, front=2.4)
    with k.tint('#f0d020'): k.box('matt', (-1.57, 1.57), (-3.1, 2.5), (1.62, 1.86), skip='top bottom front back')
    for y in (5.2, -5.0):
        with k.tint('#c0221c'): k.lathe('gloss', [(.3, 0), (.24, .5), (.14, .55), (.14, .95)], 0, y, 1.3, n=k.pick(10, 6, 4))
        k.tube('chrome', [(0, y, 2.2), (0, y + .9, 2.55)], [.11, .08], n=k.pick(7, 4, 3))
    k.rail([(2.3, 2.8), (2.35, -3), (2.2, -7.4), (-2.2, -7.4), (-2.35, -3), (-2.3, 2.8)], 1.25, .95)
    for x, y in ((.6, 2.4), (-1.8, -4.4), (1.8, -4.8), (1.7, 4.6)): k.person(x, y, 1.27 if abs(y) > 3 else 1.6, crew=True)
    with k.tint('#e9e9e5'): k.tube('gloss', [(0, -1.6, 3.4), (0, -1.9, 4.7)], .06, n=6); k.box('gloss', (-.8, .8), (-1.5, -1.3), (3.75, 3.87))
    k.ball('blue', .14, -.7, .6, 3.55, n=6); k.ball('blue', .14, .7, .6, 3.55, n=6); k.nav(1.55, 2.4, 3.2, (0, -1.9, 4.76, '#fff6e6', .06), (0, -7.7, 1.7, '#fff6e6', .06))


@model('tug', 26)
def tug(k):
    """Lighterage tug of 2010: black, high in the bow behind a great post of rubber, white house low between the bulwarks, roof of faded red."""
    st = [(-12.4, 2.4, 3.1, 1.5), (-11, 3.2, 3.7, 1.45), (-3, 3.7, 3.95, 1.55), (4, 3.5, 3.95, 2.05), (8.6, 2.4, 3.4, 2.7, .1), (11.2, 1.0, 2.2, 3.15, .4), (12.3, .25, .8, 3.35, .55)]
    st = k.shell(st, [('gloss', '#5a1f18', .14), ('gloss', '#1b1c1e', -.3), ('accent', None, None)], deck='#53443c', bulwark=.12, deck_drop=.85, rail='#1b1c1e', bottom=-1)
    for s in (1, -1):
        k.tube('rubber', [(s * (b + .1), y + l, h - .32) for y, a, b, h, l in st[:-1]], .17, n=k.pick(8, 5, 3))
        if k.lod < 2:
            for i in range(9): y = -10.6 + i * 2.05; h = 1.35 + max(0, y + 2) * .11; k.tube('rubber', [(s * 3.98 if y < 5 else s * (3.98 - (y - 5) * .2), y, h), (s * (3.6 if y < 5 else 3.5 - (y - 5) * .27), y - 1.1, .15)], .14, n=5)
    with k.at(0, 13.0, 0):
        for x in (-.42, .42): k.tube('rubber', [(x, 0, -.2), (x, .12, 3.5)], .42, n=k.pick(9, 6, 4))
    k.house([(2.5, .4), (2.55, 5.4), (1.9, 7.4)], .9, 2.75, colour='#eeece4', glass=(1.75, 2.25), bars=1.6)
    k.house([(2.3, 1.0), (2.35, 4.6), (1.6, 6.2)], 2.75, 4.6, lean=.16, colour='#eeece4', glass=(3.2, 4.35), bars=1.1, front=1.6)
    with k.tint('#b0524a'): k.slab('matt', [(2.5, .5), (2.55, 4.8), (1.75, 6.5)], (4.6, 4.8), bevel=.06)
    k.box('strip', (-1.6, 1.6), (1.6, 5), (4.45, 4.47))
    for s in (-1, 1):
        with k.tint('#2a2b2d'): k.tube('gloss', [(s * 2.2, -.8, .7), (s * 2.2, -.8, 3.9), (s * 2.2, -1.2, 4.3)], .26, n=k.pick(9, 6, 4)); k.box('gloss', (s * 1.6 - .5, s * 1.6 + .5), (-2.2, -.4), (.7, 1.7), bevel=.05)
    with k.tint('#2a2b2d'): k.tube('gloss', [(-1.1, -3.6, .7), (-1.1, -3.6, 2.0), (1.1, -3.6, 2.0), (1.1, -3.6, .7)], .13, n=k.pick(7, 4, 3)); k.box('gloss', (-.4, .4), (-4.6, -3.9), (.7, 1.35), bevel=.05); k.tube('gloss', [(0, 9.4, 2.0), (0, 9.4, 3.0)], .2, n=8)
    with k.tint('#e9e7de'): k.tube('gloss', [(0, 2.2, 4.8), (0, 2.0, 5.7)], [.09, .06], n=6); k.box('gloss', (-.8, .8), (1.98, 2.1), (5.3, 5.38)); k.box('gloss', (-.7, .7), (3.4, 3.56), (4.95, 5.08))
    k.person(.4, 4.6, 3.05, crew=True); k.person(-1.4, -7, .68, yaw=170, crew=True); k.person(1.9, -5.2, .68, yaw=60, crew=True); k.ring(2.62, 2.4, 2.4); k.ring(-2.62, 2.4, 2.4)
    k.tyres([(3.98, -10, 1.3), (4.05, 1, 1.45)], 3.2, .42); k.tyres([(-4.05, 1, 1.45), (-3.98, -10, 1.3)], 3.2, .42)
    # two whites one above the other: she has a tow
    k.lamp(0, 2.0, 5.75, '#fff6e6', .1); k.lamp(0, 2.06, 5.2, '#fff6e6', .1); k.nav(2.4, 4.2, 4.4, None, (0, -12.4, 1.7, '#ffcf5a', .08)); k.lamp(0, -.2, 4.3, '#ffe2b0', .12)


def lighter_hull(k, colour='#5d4437', deep=1.1):
    """A dumb barge: swim ends that slope under, a flat side with rubbing bands, a coaming round the hold."""
    L, B, h = 13.4, 3.68, 1.35; P = [(-L, .1), (-L + 2.6, -.9), (L - 2.6, -.9), (L, .1), (L, h), (-L, h)]
    with k.tint(colour):
        for s in (1, -1): k.poly('matt', [(s * B, y, z) for y, z in (P if s > 0 else P[::-1])])
        k.quad('matt', (-B, L, h), (B, L, h), (B, L, .1), (-B, L, .1)) if False else None
        k.quad('matt', (B, L, .1), (-B, L, .1), (-B, L, h), (B, L, h)); k.quad('matt', (-B, -L, .1), (B, -L, .1), (B, -L, h), (-B, -L, h)); k.quad('matt', (B, L - 2.6, -.9), (-B, L - 2.6, -.9), (-B, L, .1), (B, L, .1)); k.quad('matt', (-B, -L + 2.6, -.9), (B, -L + 2.6, -.9), (B, -L, .1), (-B, -L, .1))
        k.floor('deck', [(-B, -L), (B, -L), (B, L), (-B, L)], holes=[[(-B + .75, -L + 1.7), (B - .75, -L + 1.7), (B - .75, L - 1.7), (-B + .75, L - 1.7)]], z=h)
    if k.lod < 2:
        for s in (1, -1):
            for z in (.55, 1.2):
                with k.tint('#3c2c25'): k.box('matt', (s * B - .06, s * B + .06), (-L, L), (z - .07, z + .07))
        for s in (1, -1):
            for y in (-L + .7, L - .7): k.bollards([(s * 2.6, y, h)])
        k.tyres([(B, -9, 1.2), (B, 9, 1.2)], 4.5, .42); k.tyres([(-B, 9, 1.2), (-B, -9, 1.2)], 4.5, .42)
    c = [(-B + .75, -L + 1.7), (B - .75, -L + 1.7), (B - .75, L - 1.7), (-B + .75, L - 1.7)]
    with k.tint(colour): k.prism('matt', offset(c, .08), (h, h + .55), holes=[c], skip='')
    with k.tint('#4a3930'):
        for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)): k.quad('matt', (*c[b], h + .5), (*c[a], h + .5), (*c[a], -deep + .8), (*c[b], -deep + .8)) if k.lod < 2 else None
        k.floor('matt', c, z=-deep + .8)
    k.lamp(0, L - .4, h + 1.1, '#fff6e6', .07); k.tube('steel', [(0, L - .4, h), (0, L - .4, h + 1.05)], .03, n=4) if k.lod < 2 else None
    return h


def container(k, x, y, z, colour='#c99a1e'):
    with k.at(x, y, z), k.tint(colour):
        w, l, h = 2.44, 6.06, 2.6
        if k.lod == 0:    # ribbed sides as one folded sheet
            n = 20; fold = [(-l / 2 + .1 + (l - .2) * i / (2 * n), (0 if i % 4 < 2 else -.045)) for i in range(2 * n + 1)]
            for s in (1, -1): k.grid('matt', [[(s * (w / 2 + d), a, .14) for a, d in fold], [(s * (w / 2 + d), a, h - .12) for a, d in fold]], flip=s < 0, angle=10)
            m = 8; f2 = [(-w / 2 + .1 + (w - .2) * i / (2 * m), (0 if i % 4 < 2 else -.045)) for i in range(2 * m + 1)]
            for s in (1, -1): k.grid('matt', [[(a, s * (l / 2 + d), .14) for a, d in f2], [(a, s * (l / 2 + d), h - .12) for a, d in f2]], flip=s > 0, angle=10)
            for s in (1, -1):
                for z0, z1 in ((0, .16), (h - .14, h)): k.box('matt', (s * w / 2 - .06, s * w / 2 + .03), (-l / 2, l / 2), (z0, z1)); k.box('matt', (-w / 2, w / 2), (s * l / 2 - .06, s * l / 2 + .03), (z0, z1))
                for t in (1, -1): k.box('matt', (s * w / 2 - .08, s * w / 2 + .03), (t * l / 2 - .08, t * l / 2 + .03), (0, h))
            k.floor('matt', [(-w / 2, -l / 2), (w / 2, -l / 2), (w / 2, l / 2), (-w / 2, l / 2)], z=h - .03)
        else: k.box('matt', (-w / 2, w / 2), (-l / 2, l / 2), (0, h), skip='bottom')


@model('bargebox', 27)
def bargebox(k):
    """London's rubbish on its way to be burnt at Belvedere, in boxes of mustard yellow."""
    h = lighter_hull(k); rng = random.Random(4)
    for i in range(3):
        for x in (-1.32, 1.32): container(k, x + rng.uniform(-.04, .04), (i - 1) * 6.35 + rng.uniform(-.06, .06), .62, rng.choice(('#c99a1e', '#c08f1c', '#cfa126', '#b98a22')))


@model('bargesand', 27)
def bargesand(k):
    """Sand and ballast from the estuary."""
    h = lighter_hull(k, '#4a4f52'); a, b = 2.9, 11.6; rng = random.Random(8); n, m = k.pick((14, 7), (8, 4), (4, 2)); bump = lambda u, v: .16 * sin(u * 9) * cos(v * 7) + .1 * sin(u * 23 + v * 5)
    with k.tint('#b29a6a'): k.skin('matt', lambda u, v: ((u * 2 - 1) * a, (v * 2 - 1) * b, .75 + 1.75 * (1 - (u * 2 - 1) ** 2) ** .8 * (1 - (v * 2 - 1) ** 4) * (.72 + .28 * sin(v * 11 + .5)) + bump(u, v) * (1 - (u * 2 - 1) ** 2)), m * 2, n * 2, angle=50)


@model('lighter', 27)
def lighter(k): lighter_hull(k, '#6a3a2a')


@model('eight', 18, (24_000, 6_000, 900))
def eight(k):
    """Eight rowers and a cox. The oars and the backs swing in the game."""
    st = [(-8.9, .04, .06, .2), (-6, .2, .25, .2), (-2, .28, .33, .2), (3, .28, .33, .2), (6.5, .18, .22, .2), (8.9, .02, .03, .24)]
    st = k.shell(st, [('accent', None, None)], deck='#e8e6df', bottom=-.14)
    for i in range(8):
        y = -4.6 + i * 1.35; s = 1 if i % 2 else -1; k.person(0, y, .18, yaw=180, sit=True, crew=True)
        with k.at(0, y, 0), k.tint((.2, .5, .8)):
            if k.lod < 2: k.tube('steel', [(s * .3, .28, .2), (s * .84, .1, .34)], .02, n=3)
            k.tube('oar', [(s * -.1, .16, .4), (s * .84, .1, .36), (s * 3.3, -.05, .12)], .03, n=k.pick(5, 3, 3)); k.box('oar', (min(s * 2.9, s * 3.45), max(s * 2.9, s * 3.45)), (-.09, -.03), (-.08, .2))
    k.person(0, -6.0, .12, sit=True, crew=True)


@model('sailing', 30, (45_000, 11_000, 2_000))
def sailing(k):
    """A Thames sailing barge, sails brailed up to the mast: the tall ship that Tower Bridge still opens for."""
    st = [(-12.6, 1.9, 2.5, 1.9), (-10, 2.7, 2.95, 1.6), (0, 3.0, 3.1, 1.35), (8, 2.8, 3.05, 1.6), (11.4, 1.4, 2.1, 2.05, .1), (12.8, .05, .25, 2.3, .25)]
    st = k.shell(st, [('matt', '#3a1f1a', .2), ('gloss', '#3c4348', -.42), ('gloss', '#e8e5da', -.3), ('gloss', '#23282b', None)], deck='#8d7a5c', bulwark=.1, deck_drop=.5, bottom=-1)
    for y0, y1 in ((-5.4, 1.2), (3.6, 7)):
        with k.tint('#6b4a30'): k.box('matt', (-1.7, 1.7), (y0, y1), (1.0, 1.75), bevel=.05)
    k.house([(1.2, -9.6), (1.2, -7.2)], 1.1, 2.3, colour='#7a5433', glass=(1.7, 2.1), roof='#d9d4c4', over=.1, bars=.7)
    for s in (1, -1):    # leeboards
        with k.tint('#2a3034'): k.poly('gloss', [(s * 3.25, y, z) for y, z in ((2.6, 1.7), (-2.6, .2), (-3.4, 1.1), (-2.2, 1.75))][::s]); k.poly('gloss', [(s * 3.2, y, z) for y, z in ((2.6, 1.7), (-2.6, .2), (-3.4, 1.1), (-2.2, 1.75))][::-s])
    mast = (0, 3.0); k.tube('wood', [(0, 3.0, 1.2), (0, 3.0, 13.4)], [.2, .15], n=k.pick(9, 6, 4)); k.tube('wood', [(0, 3.25, 12), (0, 3.25, 24.5)], [.13, .06], n=k.pick(7, 5, 3)); k.tube('wood', [(0, 2.6, 2.4), (.2, -8.6, 15.8)], [.15, .09], n=k.pick(7, 5, 3)); k.tube('wood', [(0, 12.6, 2.3), (0, 18.4, 4.2)], [.15, .08], n=k.pick(7, 5, 3)); k.tube('wood', [(0, -11, 1.8), (0, -11, 9.4)], .09, n=k.pick(6, 4, 3))
    with k.tint('#8c3a22'):    # brailed mainsail against the mast, topsail bunched at the head, mizzen, furled foresail
        k.tube('sail', [(0, 2.5, 2.8), (.1, 1.9, 5), (0, 2.1, 8), (0, 2.6, 12.6)], [.5, .62, .55, .22], n=k.pick(9, 6, 4)); k.tube('sail', [(0, 2.9, 13), (0, 2.8, 16), (0, 3.1, 21)], [.4, .34, .12], n=k.pick(8, 5, 4)); k.tube('sail', [(0, -11.3, 3), (0, -11.3, 7.6)], [.26, .12], n=6)
        k.quad('sail', (.03, 2.5, 4), (.03, .2, 8.4), (.03, .6, 11.4), (.03, 2.8, 12.8)); k.quad('sail', (.02, 2.8, 12.8), (.02, .6, 11.4), (.02, .2, 8.4), (.02, 2.5, 4)); k.tube('sail', [(0, 12, 2.6), (0, 7.5, 8), (0, 4, 12.4)], [.2, .24, .08], n=6)
    if k.lod < 2:
        for a, b in (((0, 3, 13.3), (3.05, 1.6, 1.4)), ((0, 3, 13.3), (3.05, 2.8, 1.4)), ((0, 3.25, 24), (2.9, 1, 1.4))):
            for s in (1, -1): k.tube('rope', [(s * a[0], a[1], a[2]), (s * b[0], b[1], b[2])], .02, n=3, caps=False)
        for a, b in (((0, 3.25, 24.3), (0, 18.2, 4.2)), ((0, 3, 13.3), (0, 12.8, 2.5)), ((.2, -8.6, 15.8), (0, 3.2, 14)), ((0, -11, 9.3), (.2, -8.6, 15.8))): k.tube('rope', [a, b], .02, n=3, caps=False)
    with k.tint('#b3202a'): k.quad('cloth', (0, 3.25, 24.6), (0, 1.9, 24.4), (0, 1.9, 25.1), (0, 3.25, 25.2)); k.quad('cloth', (0, 3.25, 25.2), (0, 1.9, 25.1), (0, 1.9, 24.4), (0, 3.25, 24.6))
    for x, y in ((0, -10.6), (1.4, -6.4), (-1.6, 1.8), (1.7, 8), (-1.2, 9.2), (-2.2, -2)): k.person(x, y, 1.05, yaw=random.Random(int(y * 10)).uniform(0, 360))
    k.nav(2.9, 4.6, 2.2, (0, 3.0, 13.6, '#fff6e6', .09), (0, -12.6, 2.1, '#fff6e6', .08))


@model('firework', 32, (20_000, 6_000, 900))
def firework(k):
    """Three of these lie off the Eye on New Year's Eve: a flat barge with racks of mortars."""
    L, B, h = 15.8, 4.5, 1.2
    with k.tint('#30343a'): k.box('matt', (-B, B), (-L, L), (-.6, h), skip='bottom')
    with k.tint('#55595c'): k.floor('deck', [(-B, -L), (B, -L), (B, L), (-B, L)], z=h + .01)
    with k.piece() as p:
        with k.tint('#7a5a36'): k.box('matt', (-.75, .75), (-.45, .45), (0, .7))
        if k.lod < 2:
            with k.tint('#1d1f22'):
                for i in range(4):
                    for j in range(2): k.tube('matt', [((i - 1.5) * .34, (j - .5) * .4, .7), ((i - 1.5) * .34, (j - .5) * .4, .92)], .12, n=k.pick(7, 4, 3))
    k.stamp(p, [(x, y, h, 0) for x in (-3.2, -1.1, 1.1, 3.2) for y in np.arange(-13.5, 10, 1.7 if k.lod < 2 else 3.4)])
    with k.tint('#dfe0dc'): k.box('gloss', (-1.2, 1.2), (12, 14.6), (h, h + 2.3), bevel=.04)
    k.rail([(-B + .1, -L + .1), (B - .1, -L + .1), (B - .1, L - .1), (-B + .1, L - .1)], h, 1.0, closed=True); k.lamp(0, 13, h + 2.6, '#ffcf5a', .1); k.lamp(0, -L + .3, h + 1.2, '#ffcf5a', .1)
