"""Elephant & Castle Underground station, Bakerloo line entrance, with South London House on top of it. Leslie Green, 1906.

Corner of London Road and Newington Causeway. Plan from map outline w89833584, corrected by the laser (front 13.7 m long from
game 1927.0,859.8 to 1936.6,869.6). Heights by the laser: parapet 19 m, gables 21.6 m over the pavement. The front was laid flat
from a panorama of 6 August 2023 (1017937412552138) and one of 29 April 2025 (1384812242775737): two arches 7.3 m apart, tile
cornice at 9.7, stone cornice at 16.4. Signs and the green wall after a photograph of 19 July 2026 (Anthony Foster, Geograph
8366518). Back walls towards the yard are plain brick with sash windows, seen from Newington Causeway in June 2023.
"""
from elephant import *

X0, Z0 = 1935., 856.
site = Site('elephant-tube', 'Elephant & Castle Underground station', **spot(X0, Z0), radius=40, replaces=['w89833584'])
at = At(X0, Z0)
N0, N1, W1, S1, E1, R1, R0 = at((1931.5, 843.0), (1927.0, 849.5), (1927.0, 859.8), (1936.6, 869.6), (1943.6, 862.3), (1939.6, 858.0), (1939.6, 843.0))
OX = '#5b1d19'
T1, T2, T3 = 9.1, 9.7, 16.4      # tile cornice from, to; stone cornice top
PAR, GAB = 19.1, 21.6


def oxblood(k): return k.stain(OX)
def cream(k): return k.stain('#ffffff')


def bow(k, c, z0, z1, r=2.0, out=.62):
    """Stone bay with a curved front, 2.9 m wide."""
    n = k.pick(8, 4, 2); w = 1.45; pts = [(c - w * cos(pi * i / n), -out * sin(pi * i / n)) for i in range(n + 1)]
    k.sweep('stone-bath', pts, [(0, 0), (0, z1 - z0)], z0, closed=False, caps=False)


def bay(k, c, w=5.1, arch_=True):
    """One gabled bay on a wall frame, centred on c: arch below, two curved stone bays, attic window, round gable."""
    n = k.pick(9, 4, 2)
    if arch_:
        ring = arch(4.05, 2.1, 'round', 2.05, n, c, 5.2)
        with oxblood(k):
            if k.lod < 2:
                k.trim('brick-glazed', ring[2:], [(0, 0), (0, .16), (.16, .2), (.34, .12), (.42, .12), (.42, 0)], 0)
                k.extrude('brick-glazed', [(c - .16, 7.2), (c + .16, 7.2), (c + .24, 8.1), (c - .24, 8.1)], (-.34, 0), bevel=.02)
        k._ids += 1; k.plate('glass-window', ring, y=.22, win=k._ids)
        if k.lod < 2:
            with k.tint('#e9e6dd'):
                for i in range(1, 8):
                    x = c - 2.02 + 4.04 * i / 8; top = 5.2 + 2.05 * sqrt(max(0, 1 - ((x - c) / 2.025) ** 2)); k.box('paint', (x - .045, x + .045), (.12, .22), (5.2, top), skip='back top bottom')
                k.box('paint', (c - 1.9, c + 1.9), (.12, .22), (6.02, 6.12), skip='back left right'); k.box('paint', (c - 2.02, c + 2.02), (.1, .22), (5.2, 5.32), skip='back')
    # first and second floor: the stone bay
    n = k.pick(8, 4, 2); out = .55; hw = 1.45; curve = [(c - hw * cos(pi * i / n), -out * sin(pi * i / n)) for i in range(n + 1)]
    def band(z0, z1, extra=0., mat='stone-bath'):
        k.sweep(mat, curve, [(extra, 0), (extra, z1 - z0), (-.35, z1 - z0)] if extra else [(0, 0), (0, z1 - z0)], z0, closed=False, caps=False)
    band(T2 - .05, 10.0); band(11.85, 13.35); band(15.15, 15.75); band(16.35, 17.55)
    if k.lod < 2: band(15.7, 16.0, .16); band(16.0, 16.35, .34); band(11.85, 12.0, .08); band(T2 - .75, T2 + .02, .3, 'stone-dark')
    else: band(15.7, 16.35, .32)
    for z0, z1 in ((10.0, 11.85), (13.35, 15.15)):
        for a, b in ((-1.45, -.52), (-.46, .46), (.52, 1.45)):    # three sashes round the curve
            f = lambda x: -out * sqrt(max(0, 1 - (x / hw) ** 2)) + .1
            p, q = (c + a, f(a)), (c + b, f(b)); L = hypot(q[0] - p[0], q[1] - p[1])
            with k.on(p, q): panes(k, .1, L - .1, z0, z1, 0, 1, 2, frame='paint', bar=.06)
        if k.lod < 2:
            for x in (-1.45, -.49, .49, 1.45): y = -out * sqrt(max(0, 1 - (x / hw) ** 2)); k.box('stone-bath', (c + x - .1, c + x + .1), (y - .07, .12), (z0, z1), skip='back top bottom')
    # attic: a flat triple window in a stone panel, and the round gable
    k.box('stone-bath', (c - 1.6, c + 1.6), (-.12, 0), (17.5, 19.2), skip='back')
    for a in (-1.2, -.4, .4): panes(k, c + a, c + a + .78, 17.6, 18.95, -.12 - k.air, 1, 2, frame='paint', bar=.06)
    n = k.pick(12, 6, 3); r = w / 2; g = [(c + r, 19.2)] + [(c + r * cos(pi * i / n), 19.2 + (GAB - 19.2) * sin(pi * i / n)) for i in range(1, n)] + [(c - r, 19.2)]
    
    with k.stain('#f4e8cc'): k.extrude('stucco', g, (-.1, .5), skip='')
    if k.lod < 2: k.trim('stone-bath', g, [(-.22, .0), (-.22, .1), (0, .42), (.14, .42), (.14, -.3)], -.1, caps=True)


def quoins(k, x, z0, z1, w=.75, out=.1):
    """A brick pilaster with stone blocks every other foot and a half."""
    with k.stain('#e9dcd6'): k.box('brick-red', (x - w / 2, x + w / 2), (-out, 0), (z0, z1), skip='back bottom')
    if k.lod == 2: return
    z = z0 + .1
    while z < z1 - .3:
        k.box('stone-bath', (x - w / 2 - .02, x + w / 2 + .02), (-out - max(.02, k.air), 0), (z, z + .34), skip='back'); z += .72


def cornices(k, w, bays=()):
    with oxblood(k):
        k.box('brick-glazed', (0, w), (-.45, .1), (9.42, T2), skip='back'); k.box('brick-glazed', (0, w), (-.22, .1), (T1, 9.42), skip='back top')
        if k.lod == 0:
            with k.piece() as p: k.box('brick-glazed', (-.09, .09), (-.4, 0), (9.2, 9.42), skip='back top')
            k.stamp(p, [(x,) for x in np.arange(.25, w - .1, .45)])
        if k.lod < 2: k.box('brick-glazed', (0, w), (-.08, 0), (8.35, 8.5), skip='back')
    k.box('stone-bath', (0, w), (-k.pick(.17, .17, .22), 0), (12.1, 12.5), skip='back')
    if k.lod < 2: k.box('stone-bath', (0, w), (-.07, 0), (13.35, 13.6), skip='back')
    k.box('stone-dark', (0, w), (-.5, 0), (16.12, T3), skip='back'); k.box('stone-bath', (0, w), (-.25, 0), (15.7, 16.12), skip='back top')


def body(k):
    ring = [N0, N1, W1, S1, E1, R1, R0]
    for i, w in k.edges(ring):
        street = i in (0, 1, 2)
        if street:
            hole = lambda *a, **q: Window(*a, fill=None, frame=None, jamb='brick-glazed', **q); lunette = lambda c: hole(c, 5.2, 4.05, 2.1, head='round', rise=2.05, reveal=.24)
            lows = {2: [hole(3.35, -.3, 4.3, 4.5, reveal=.5), hole(6.95, -.3, 1.9, 4.6, reveal=.4), hole(10.75, -.3, 4.3, 3.6, reveal=.5), lunette(3.35), lunette(10.75), Window(6.95, 6.2, 1.0, 1.7, bars=(2, 4), frame='paint', tint='#e9e6dd', surround=.16, proud=.08, reveal=.2)],
                    1: [hole(5.15, -.3, 3.6, 4.4, reveal=.4), lunette(5.15)], 0: []}[i]
            with oxblood(k): k.wall('brick-glazed', [(0, -1.5), (w, -1.5), (w, T2), (0, T2)], lows)
            sash = lambda x, z, a, h, t: Window(x, z, a, h, bars=(2, 4), frame='paint', tint='#e9e6dd', surround=t, proud=.08, reveal=.16, sill=.14, keystone=.24, trim='stone-bath', jamb='stone-bath')
            ups = {2: [sash(6.95, z, 1.0, 1.75, .2) for z in (10.05, 13.65)] + [Window(6.95, 17.53, .84, .84, head='round', bars=(1, 1), reveal=.12, trim='stone-bath', jamb='stone-bath')],
                   1: [sash(x, z, .8, 1.7, .14) for x in (1.4, 8.9) for z in (10.05, 13.65)], 0: [sash(x, z, 1., 1.7 if z < 17 else 1.3, .16) for x in (2.2, 5.6) for z in (10.05, 13.65, 17.)]}[i]
            k.wall('brick-red', [(0, T2), (w, T2), (w, PAR), (0, PAR)], ups)
        elif i == 3:    # to the junction: a living wall over a painted one
            with k.stain('#c9b4ab'): k.wall('brick-red', [(0, -1.5), (w, -1.5), (w, 5.9), (0, 5.9)])
            green(k, w)
        else: k.wall('brick-red', [(0, -1.5), (w, -1.5), (w, 18.3), (0, 18.3)], [Window(x, z, 1.0, 1.7, bars=(2, 4), head='segment', frame='paint', tint='#e9e6dd') for z in (9.9, 12.9, 15.7) for x in np.arange(2., w - 1, 2.9)] if w > 3 else [])
    k.floor('lead', ring, z=18.2); k.prism('brick-red', offset(ring, -.14), (18.2, PAR + .3), holes=[offset(ring, -.36)], skip='bottom')
    k.box('brick-red', *[sorted(v) for v in ((R0[0] - 5.5, R0[0] - 1.2), (-6, 2))], (18.2, 20.2), skip='bottom'); k.box('brick-red', (-1.4, .4), (3.5, 4.5), (18.2, 21.8), skip='bottom')


def green(k, w):
    """Plants from 5.9 m to the roof: a lumpy skin, its greens running from olive to dark in patches and tufts."""
    rng = np.random.default_rng(4); n, m = k.pick((44, 56), (12, 16), (4, 5)); u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1))
    wave = lambda a, b, c: np.sin(u * a + c) * np.cos(v * b + c * 1.7); lump = .32 + .1 * wave(9, 13, 1.) + .08 * wave(23, 31, 2.) + .16 * (rng.random(u.shape) - .5)
    lump *= np.minimum(1, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * 14 + .35)
    k.grid('grass', np.dstack([u * w, -lump, 5.9 + v * 13.1]), angle=180)
    c = k.parts[k.where][-1]; q = (c['p'] - k.M[:3, 3]) @ k.M[:3, :3]; t = .5 + .3 * np.sin(q[:, 0] * 1.1 + q[:, 2] * .45) * np.cos(q[:, 2] * .8) + .5 * (rng.random(len(q)) - .5)
    lo, hi = np.array(linear('#6d7d4c')), np.array(linear('#c3c98f')); c['c'][:, :3] = lo + (hi - lo) * np.clip(t, 0, 1)[:, None]
    for x in (0, w): k.quad('brick-red', *([(x, 0, 5.9), (x, -.14, 5.9), (x, -.14, 19.), (x, 0, 19.)][::1 if x == 0 else -1]))


def ground(k):
    with k.on(W1, S1):    # the main front: cafe, door to South London House, station
        w = hypot(S1[0] - W1[0], S1[1] - W1[1])
        # cafe
        k.box('glass-shop', (1.25, 5.45), (.5, .6), (.45, 3.4), skip='back'); k.box('iron-black', (1.2, 5.5), (.42, .5), (0, .45), skip='back')
        board(k, 'G CAFE', 3.35, 3.35, 4.5, .85, '#16308e', '#ffffff', y=.1, out=.35, size=.5)
        if k.lod < 2:
            with k.tint('#1b3f9c'): k.quad('paint', (1.15, -1.15, 2.55), (5.55, -1.15, 2.55), (5.55, 0, 3.35), (1.15, 0, 3.35)); k.quad('paint', (5.55, -1.15, 2.55), (1.15, -1.15, 2.55), (1.15, 0, 3.35), (5.55, 0, 3.35))
            with k.tint('#1b3f9c'): k.box('paint', (1.15, 5.55), (-1.17, -1.15), (2.3, 2.55), skip='')
        # the middle door, dark timber with a small pediment
        k.box('iron-black', (6., 7.9), (.36, .46), (-.2, 4.5), skip='back')
        if k.lod < 2:
            with k.shade(.75):
                k.box('iron-black', (6.1, 7.8), (.1, .36), (2.55, 2.75), skip='back'); k.extrude('iron-black', [(6.1, 2.75), (7.8, 2.75), (6.95, 3.35)], (.1, .36))
                for a in (6.2, 7.0): k.box('iron-black', (a, a + .72), (.3, .36), (.15, 2.4), skip='back')
            panes(k, 6.2, 7.7, 3.45, 4.3, .29, 5, 1, frame='iron-black')
        # the way in: a lit hall with cream tiles
        k.box('stucco', (8.65, 9.55), (.1, .5), (-1.5, 4.5), skip='back bottom')
        with k.shade(.5):
            k.quad('brick-glazed', (9.55, .1, -.02), (9.55, 6, -.02), (9.55, 6, 3.6), (9.55, .1, 3.6)); k.quad('brick-glazed', (12.85, 6, -.02), (12.85, .1, -.02), (12.85, .1, 3.6), (12.85, 6, 3.6))
            k.quad('paving', (9.55, .1, .03), (12.85, .1, .03), (12.85, 6, .03), (9.55, 6, .03))
        with k.shade(.32): k.quad('brick-glazed', (9.55, 6, 0), (12.85, 6, 0), (12.85, 6, 3.6), (9.55, 6, 3.6)); k.quad('stucco', (8.6, .1, 3.3), (12.9, .1, 3.3), (12.9, 6, 3.3), (8.6, 6, 3.3))
        if k.lod < 2:
            for y in (1.2, 3.0, 4.8): k.box('clock-face', (10.1, 12.3), (y, y + .12), (3.2, 3.27), skip='top')
            k.flood(11.2, 1.0, 3.1, (11.2, 5.9, .6), 4000, 5200); k.flood(11.2, .3, 3.1, (11.2, -2.6, 0), 4000, 3600)
        # canopy with the name
        with k.tint('#8d8c8a'): k.box('paint', (8.35, 13.1), (-1.9, .3), (4.0, 5.05), bevel=.03, skip='back')
        with k.tint('#1c2a80'): k.box('paint', (8.75, 12.7), (-1.9 - max(.03, k.air), -1.85), (4.28, 4.82), skip='back')
        if k.lod == 0:
            with k.tint('#ffffff'): k.text('paint', 'ELEPHANT & CASTLE STATION', 10.72, 4.5, .2, proud=.012, y=-1.93); k.text('paint', 'Bakerloo and Northern lines', 10.72, 4.34, .09, proud=.012, y=-1.93)
            for x, m in ((8.35, 1), (13.1, 0)):
                with k.at(x, -.85, 0, yaw=-90 if m else 90):
                    with k.tint('#1c2a80'): k.box('paint', (-.85, .85), (-.03, 0), (4.28, 4.82), skip='back')
                    with k.tint('#ffffff'): k.text('paint', 'ELEPHANT & CASTLE', 0, 4.5, .13, proud=.012, y=-.03)
        # roundel on its post, square to the wall
        with k.at(6.95, -1.1, 0, yaw=90): roundel(k, 0, 5.0, .55, y=.05, out=.1)
        with k.at(6.95, -1.1, 0, yaw=-90): roundel(k, 0, 5.0, .55, y=.05, out=.1)
        if k.lod < 2: k.box('steel', (6.9, 7.0), (-1.7, 0), (5.6, 5.68), skip='back'); k.box('steel', (6.91, 6.99), (-1.75, -1.67), (4.3, 6.9))
        # piers of the ground floor
        with oxblood(k):
            for x in (.6, 5.75, 8.3, 13.2):
                k.box('brick-glazed', (x - .36, x + .36), (-.14, 0), (-1.5, 4.9), bevel=.03, skip='back bottom')
                if k.lod < 2: k.box('brick-glazed', (x - .44, x + .44), (-.24, 0), (4.75, 5.15), bevel=.03, skip='back'); k.box('brick-glazed', (x - .42, x + .42), (-.22, 0), (-1.5, .5), bevel=.03, skip='back bottom')
        for x in (3.35, 10.75): bay(k, x)
        for x in (.45, 5.75, 8.15, 13.25): quoins(k, x, T2, 19.1)
        n = k.pick(20, 12, 8); k.extrude('stone-bath', circle(.7, n, 6.95, 17.95), (-.14, 0), holes=[circle(.42, n, 6.95, 17.95)])
        cornices(k, w); parapet(k, w, (3.35, 10.75))
    with k.on(N1, W1):    # London Road: one gabled bay
        w = N1[1] - W1[1]
        k.box('glass-shop', (3.4, 6.9), (.4, .5), (.5, 3.5), skip='back'); k.box('iron-black', (3.35, 6.95), (.3, .4), (-.2, .5), skip='back'); board(k, 'NEWS', 5.15, 3.4, 3.6, .7, '#22305e', '#ffffff', y=.1, out=.3, size=.4)
        with oxblood(k):
            for x in (.5, 3.0, 7.3, 9.8): k.box('brick-glazed', (x - .36, x + .36), (-.14, 0), (-1.5, 4.9), bevel=.03, skip='back bottom')
        bay(k, 5.15); cornices(k, w); parapet(k, w, (5.15,))
        for x in (.5, 2.3, 8.0, 9.8): quoins(k, x, T2, 19.1)
    with k.on(N0, N1):
        w = hypot(N1[0] - N0[0], N1[1] - N0[1]); cornices(k, w); parapet(k, w, ())
        for x in (.4, w - .4): quoins(k, x, T2, 19.1)


def parapet(k, w, centres):
    """Brick between the gables with a stone cap."""
    edges = [0.] + [v for c in centres for v in (c - 2.7, c + 2.7)] + [w]
    for a, b in zip(edges[::2], edges[1::2]):
        if b - a < .3: continue
        k.box('brick-red', (a, b), (-.02, .35), (PAR, 19.55), skip='bottom'); k.box('stone-bath', (a, b), (-.16, .45), (19.55, 19.75), skip='')
        k.box('stone-bath', (a, b), (-.3, 0), (18.85, PAR), skip='back')


def yard(k):
    """The low back buildings behind, towards Newington Causeway."""
    E = at((1939.6, 843.4), (1939.6, 858.0), (1943.6, 862.3), (1945.6, 862.4), (1947.6, 861.2), (1949.2, 854.6), (1950.3, 847.7), (1946.3, 846.3), (1946.6, 845.0))
    for i, w in k.edges(E):
        z = 5.9
        if i in (0, 1): continue
        with k.stain('#c9b4ab'): k.wall('brick-red', [(0, -1.5), (w, -1.5), (w, z), (0, z)])
        k.box('concrete', (-.05, w + .05), (-.08, .3), (z, z + .15), skip='')
    k.floor('lead', E, z=5.7)
    x, y = at((1942.5, 852.))[0]; k.box('brick-red', (x - 1.8, x + 2.2), (y - 3.5, y + 3), (5.7, 8.4), skip='bottom')
    with k.on(at((1936.6, 869.6))[0], at((1943.6, 862.3))[0]):    # maps and cabinets against the wall
        if k.lod < 2:
            for x in (3.2, 6.1): board(k, '', x, .75, 1.6, 1.35, '#e8e8ea', '#000000', out=.08)
            with k.tint('#23252a'): k.box('paint', (1.0, 1.9), (-.45, 0), (-1.5, 1.35), skip='back bottom')


def build(k):
    with k.label('body'): body(k)
    with k.label('fronts'), k.tint('#e9e6dd'): ground(k)
    with k.label('yard'): yard(k)


export(site, build, 'The London Road side is one bay by photographs taken past buses; its shop is drawn from its size alone. [exempt laser: plants and the yard change]')
