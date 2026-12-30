"""Lorries. One cab, three trades: a baker's box, a dustcart and a fire engine."""
import numpy as np
from mesh import Mesh, Source, shape
from fittings import plate
from parts import SIDES, clear, corners, dress, far_wheels, hubs_of, lamps, ring, small, strip, tyres, zone
from signs import chevrons, lay, painted, write
from vans import beacons, prism

def rolling_stock(g, s, front, rears, half, r=.505):
    """Truck wheels: hub, dished rim and nuts from the original, tyres of ours, twins behind."""
    lod = g.lod; near = s.take('', front); back = s.take('', 'Wheel_Middle|Wheel_Rear'); hubs = (hubs_of(near + near.shift((0, 0, 6)))[0], rears[0], half, r)
    if lod == 2: far_wheels(g, hubs, .3)
    else:
        tyres(g, hubs, .3, .29, disc=0, twin=.33); axle = back.c[:, 2] < back.box[0][2] + 1.05; back = back.only(axle); place = lambda m, z: m.shift((0, 0, z - (m.box[0][2] + m.box[1][2]) / 2))
        corners(g, ring(near + place(back, rears[0]), hubs, 0, .312), 'Rim', hubs)
    for z in rears[1:]:       # further axles turn with the body: nobody can tell
        for x, _ in SIDES:
            if lod < 2: g.put('Body', 'Rim', ring(place(back, z), (0, z, half, r), 0, .312).only(lambda c: c[:, 0] * x > 0))
            for d in (0, .33): g.lathe('Tyre', (x * (half - d), r, z), [(-.14, .3), (-.145, .45), (-.11, r), (.11, r), (.145, .45), (.14, .3)], 'x', [36, 16, 8][lod])
    return hubs

def front(g, s, paint, back):
    """The cab forward of `back`: star off, dark panel with new bars, lamps, glass, seats."""
    lod = g.lod; s.cut(2, back); s.take('LicensePlate'); s.take('', 'Vehicle|Door|Glass|Lamps', where=lambda c: c[:, 2] > back)
    strip(s, ((-.2, .2), (1.04, 1.45), (-9, -3.3)), mat='Details'); panel = s.take('Details', piece=lambda lo, hi: hi[0] - lo[0] > 1.7 and .95 < lo[1] and hi[1] < 1.6 and hi[2] < -3.3)
    if panel:
        g.put('Body', 'Plastic', panel); g.box('Plastic', (0, 1.24, panel.box[0][2] + .03), (.42, .38, .03), .02)
        for y in np.linspace(1.09, 1.39, [4, 2, 1][lod]):
            w = np.interp(y, (1., 1.45), (.72, .9)); xs = np.linspace(-w, w, 9); z = [min(v for v in (panel.face_at(np.clip(x, -.9, .9), y) or -3.42, -3.42)) - .012 for x in xs]
            g.tube('Satin', [(x, y, k) for x, k in zip(xs, z)], .012, [6, 4, 3][lod])
    g.put('Body', paint, s.take('Body')); clear(g, s.take('^Glass$', where=lambda c: c[:, 1] < 2.78))
    if lod < 2: g.put('Body', 'Lens', s.take('LampGlass'))
    inside = lambda c: (np.abs(c[:, 0]) < 1.08) & (c[:, 1] > 1.2) & (c[:, 2] > -3.28)
    light = s.take('Details', 'Vehicle|Door', where=inside, colour=lambda r, g, b: r > 95); room = s.take('Details', 'Vehicle|Door', where=inside)
    if lod < 2: g.put('Body', 'Seat', light); g.put('Body', 'Cabin', room)
    g.box('Cabin', (0, 2., back - .03), (2.1, 1.5, .02))

def headlamps(g, z=-3.462, dx=0.):
    for x, t in SIDES:
        for name, m, u, r in (('Head', 'Head', .79, .058), ('Head', 'Head', .926, .058), ('IndicatorF', 'Amber', 1.042, .04)):
            g.node(name + t, (x * u, .665, z)); g.disc(m, (x * u + dx, .665, z), r, .012, 'z', [22, 10, 6][g.lod]); g.node()

def rear_lamps(g, y, z, half=.93):
    for x, t in SIDES:
        g.box('Plastic', (x * half, y, z), (.52, .17, .06), .02)
        for name, m, u in (('IndicatorR', 'Amber', .17), ('Brake', 'Brake', .04), ('Tail', 'Tail', -.09), ('Reverse', 'Reverse', -.2)):
            g.node(name + t, (x * (half + u), y, z + .035)); g.disc(m, (x * (half + u), y, z + .035), .055, .02, 'z', [22, 10, 6][g.lod]); g.node()

def undercarriage(g, hubs, z1, half=1.2, tank=True):
    """Chassis rails, mudguards, guards along the side, fuel tank."""
    box = g.box; a, b = hubs[0] + .75, hubs[1] - .75
    for x in (-.42, .42): box('Plastic', (x, .84, (z1 - 1.4) / 2), (.09, .26, z1 + 1.4))
    for x in (-1, 1):
        n = [12, 6, 3][g.lod]; t = np.linspace(.12, np.pi - .12, n + 1)
        for z in hubs[1:2]: g.grid('Plastic', [[(x * u, hubs[3] + .56 * np.sin(k), z + .56 * np.cos(k)) for k in t] for u in ((half - .02, .68) if x > 0 else (half - .02, .68))], flip=x < 0)
        for y in (.5, .82): box('Satin', (x * (half - .02), y, (a + b) / 2 + .35), (.03, .1, b - a - .8))
        for z in (a + .85, (a + b) / 2 + .35, b - .15): box('Plastic', (x * (half - .06), .72, z), (.05, .5, .06))
        if tank: g.lathe('Satin', (x * .86, .7, a + .38), [(-.4, .001), (-.4, .2), (-.37, .235), (.37, .235), (.4, .2), (.4, .001)], 'z', [28, 14, 7][g.lod])

def lorry(g):
    lod = g.lod; s = Source('hgv', length=7.02); hubs = rolling_stock(g, s, 'Wheel_Front', [4.12], 1.06)
    s.take('Lamps'); front(g, s, 'Paint', -1.52); headlamps(g); dress(g, s, [('Details', '', 'Plastic', 1, 3)])
    z0, z1, w, low, high = -1.42, 6.08, 1.25, 1.06, 3.76; box = g.box; undercarriage(g, hubs, z1)
    prism(g, 'VanPanel', [(z0, low), (z1, low), (z1, high), (z0, high)], w, .015); prism(g, 'Paint', [(-1.72, 2.78), (-1.72, 3.6), (-1.95, 3.66), (-2.3, 3.5), (-2.75, 3.12), (-3., 2.78)], .98, .09)
    for x in (-1, 1):
        g.grid('Paint', [[(x * (w + .002), y, z0 + .05), (x * (w + .002), y, z1 - .05)] for y in (low + .1, low + .5)], flip=x > 0)
        for y, h in ((low + .03, .1), (high - .02, .07)): box('Satin', (x * (w + .004), y, (z0 + z1) / 2), (.02, h, z1 - z0))
        for z in (z0 + .03, z1 - .03): box('Satin', (x * (w + .004), (low + high) / 2, z), (.02, high - low, .07))
        for k in range([8, 4, 0][lod]): box('Amber2', (x * (w + .016), low - .01, z0 + .5 + k * 7. / [8, 4, 1][lod]), (.012, .035, .09))
        if not lod:
            g.put('Body', 'Paint', write('BOW BELLS BAKERY', .5, (x * (w + .003), 2.72, 2.33), 'x' if x > 0 else '-x', weight=800, width=88), fixed=True)
            g.put('Body', 'Paint', write('Baked overnight. Here by six.', .2, (x * (w + .003), 2.12, 2.33), 'x' if x > 0 else '-x', weight=500), fixed=True)
    # Barn doors, lock rods, tape, underrun.
    box('Satin', (0, high - .05, z1 + .01), (2.46, .1, .04)); box('Satin', (0, low + .05, z1 + .01), (2.46, .12, .04)); box('Plastic', (0, 2.4, z1 + .002), (.012, 2.5, .006))
    for x in (-1, 1):
        box('Satin', (x * 1.21, 2.41, z1 + .01), (.07, 2.7, .04))
        for u in (.3, .82): g.tube('Chrome', [(x * u, low + .12, z1 + .035), (x * u, high - .1, z1 + .035)], .014, [8, 5, 3][lod]); box('Chrome', (x * (u - .12), 1.85, z1 + .05), (.26, .035, .02), .01)
        for y in (1.4, 1.95, 2.9, 3.4): box('Satin', (x * 1.12, y, z1 + .015), (.18, .06, .03), .01)
        g.grid('RedLens', [[(x * 1.17, y, z1 + .034), (x * 1.12, y, z1 + .034)] for y in (low + .15, high - .13)], flip=x > 0)
    box('Plastic', (0, .56, z1 - .06), (2.36, .12, .1), .02); rear_lamps(g, .8, z1 - .02); box('RedLens', (-1.1, 3.71, z1 + .035), (.08, .03, .02)); box('RedLens', (1.1, 3.71, z1 + .035), (.08, .03, .02))
    plate(g, -3.52, .47, True, 'LQ22 RVD'); plate(g, z1 + .02, .56, False, 'LQ22 RVD'); g.slide(-1.28)

def dustcart(g):
    lod = g.lod; s = Source('hgv', length=7.02); hubs = rolling_stock(g, s, 'Wheel_Front', [2.9, 4.02], 1.06)
    s.take('Lamps'); front(g, s, 'WhitePaint', -1.52); headlamps(g); dress(g, s, [('Details', '', 'Plastic', 1, 3)]); box = g.box; w = 1.22; undercarriage(g, (*hubs[:4],), 4.6)
    z0, z1 = -1.36, 4.3; prism(g, 'Paint', [(z0, 1.1), (z1, 1.1), (z1, 3.05), (z1 - .2, 3.3), (z0 + .3, 3.42), (z0, 3.1)], w, .12)
    for x in (-1, 1):
        for z in np.linspace(z0 + .25, z1 - .2, [7, 5, 0][lod] or 1): box('Paint', (x * (w + .012), 2.1, z), (.05, 1.9, .09), .02, 'x')
        box('Paint', (x * (w + .02), 1.14, (z0 + z1) / 2), (.06, .14, z1 - z0), .02); box('Plastic', (x * .95, .98, (z0 + z1) / 2), (.4, .2, z1 - z0 - .3))
        if lod < 2: g.put('Body', 'WhitePaint', write('KEEP LONDON TIDY', .26, (x * (w + .042), 2.35, 1.45), 'x' if x > 0 else '-x', weight=800), fixed=True)
    # Tailgate, hopper mouth and the bin lift.
    prism(g, 'Paint', [(z1 - .02, 1.02), (z1 + 1.1, .9), (z1 + 1.28, 1.12), (z1 + 1.02, 2.2), (z1 + .55, 3.1), (z1 + .1, 3.32), (z1 - .02, 3.3)], w, .06)
    g.box('Plastic', (0, 1.62, z1 + 1.09), (1.96, .96, .2), .03); box('Satin', (0, 1.02, z1 + 1.32), (2.2, .12, .12), .02)
    for x in (-1, 1):
        box('Satin', (x * .5, 1.32, z1 + 1.36), (.82, .1, .08), .02); box('Plastic', (x * .5, .98, z1 + 1.38), (.7, .5, .05), .02); g.tube('Satin', [(x * 1.14, 3.05, z1 + .5), (x * 1.16, 1.4, z1 + 1.2)], .05, [10, 6, 4][lod])
        g.tube('Fluor', [(x * 1.2, 1.05, z1 + 1.36), (x * 1.2, 1.9, z1 + 1.2)], .02, [8, 5, 3][lod])
    top = shape(lod, lambda m: m.grid('Fluor', [[(-1.1, 2.24, z1 + 1.035), (1.1, 2.24, z1 + 1.035)], [(-1.1, 3.04, z1 + .62), (1.1, 3.04, z1 + .62)]]))
    for x in (-1, 1): painted(g, top.slice(0, 0).only(lambda c: c[:, 0] * x > 0), lambda c: np.where(np.floor((c[:, 1] + np.abs(c[:, 0]) * .8) / .22) % 2 == 0, 'RedPaint', 'Fluor'), [((x * .8, 1, 0), np.arange(5, 22) * .22)])
    for x, t in SIDES:
        for z, y in ((-3.05, 2.88), (z1 + .3, 3.36)): g.lathe('Amber2', (x * .85, y, z), [(-.05, .08), (.05, .075), (.09, .04)], 'y', [20, 10, 5][lod])
    box('Plastic', (0, .55, z1 + .9), (2.3, .12, .1), .02); rear_lamps(g, .78, z1 + 1.12, .94); plate(g, -3.52, .47, True, 'LQ23 OWN'); plate(g, z1 + 1.17, .56, False, 'LQ23 OWN'); g.slide(-1.08)

def fire(g):
    """The pump: red, yellow blocks along the side, roller shutters, ladder on the roof."""
    lod = g.lod; s = Source('fire', length=7.62, aside=-.113); hubs = rolling_stock(g, s, 'Wheel_Front', [2.18], 1.06, .517)
    door = s.take('', 'DoorL'); dark = None; s.take('', 'DoorR'); s.take('Lamps|Sirens|LicensePlate')
    raw = Source('fire', length=7.62, aside=-.113)
    strip(s, ((-.2, .2), (1.06, 1.5), (-9, -3.55)), mat='Details|Body')
    shell = s.take('BodyWokr') ; left = raw.take('BodyWokr', 'DoorL'); trim = raw.take('Details01', 'DoorL'); shell = shell + left + left.mirror()
    row, tall, size = 1.0, .23, .46; start = -3.6; shutters = s.take('Details02', where=lambda c: c[:, 2] > -.6, colour=lambda r, g, b: r > 90)
    blocks = lambda c: np.where((np.abs(c[:, 0]) > 1.05) & (c[:, 1] > row) & (c[:, 1] < row + 2 * tall) & ((np.floor((c[:, 2] - start) / size) + np.floor((c[:, 1] - row) / tall)) % 2 == 0), 'Fluor', 'RedPaint')
    cuts = [(1, [row, row + tall, row + 2 * tall]), (2, np.arange(start, 3.9, size))]
    painted(g, shell, blocks, cuts, fixed=False, keep=2); g.put('Body', 'Satin', shutters)
    inside = lambda c: (np.abs(c[:, 0]) < 1.1) & (c[:, 1] > 1.2) & (c[:, 1] < 2.8) & (c[:, 2] > -3.55) & (c[:, 2] < 0)
    light = s.take('Details', where=inside, colour=lambda r, g, b: r > 95); room = s.take('Details', where=inside); out = lambda m: np.abs(m.c[:, 0]) > 1.1; t = trim + trim.mirror()
    if lod < 2: g.put('Body', 'Seat', light); g.put('Body', 'Cabin', room + t.only(~out(t)))
    g.put('Body', 'Plastic', t.only(out(t)))
    side = s.take('SideGlass'); clear(g, side, privacy=True); roof = s.take('^Glass$', where=lambda c: c[:, 1] > 2.75); clear(g, s.take('^Glass$'))
    lens = s.take('LampGlass')
    if lod < 2: g.put('Body', 'Lens', lens)
    for x, k in SIDES: g.put('Siren' + k, 'Blue', roof.only(lambda c: (c[:, 0] * x > 0) & ((c[:, 1] > 3.05) | (c[:, 2] > 0))), pivot=(0, 2, 0))
    g.put('Body', 'RedPaint', roof.only(lambda c: (c[:, 1] <= 3.05) & (c[:, 2] < 0)))
    g.put('Body', 'Satin', s.take('Details', colour=lambda r, g, b: r > 105)); g.put('Body', 'Plastic', s.take(''))
    g.box('Plastic', (0, 1.27, -3.73), (1.7, .4, .03), .02)
    for y in np.linspace(1.12, 1.42, [4, 2, 1][lod]): g.box('Satin', (0, y, -3.755), (1.64, .024, .02), .008)
    headlamps(g, -3.76); rear_lamps(g, .57, 3.68, .84)
    if not lod:
        for x, f in ((-1.3, '-x'), (1.3, 'x')): g.put('Body', 'WhitePaint', lay(write('FIRE & RESCUE', .164, (x, 1.68, -.34), f, weight=800), shell, 0), fixed=True)
        g.put('Body', 'WhitePaint', lay(write('FIRE', .2, (0, 1.66, 0), '-z', weight=800), shell, 2), fixed=True)
    beacons(g, *[((x * .55, 1.52, -3.77), (.2, .05, .03), .015) for x in (-1, 1)])
    plate(g, -3.815, .46, True, 'LQ20 FYR'); plate(g, 3.75, .5, False, 'LQ20 FYR')

fleet = {'lorry': lorry, 'bin-lorry': dustcart, 'fire': fire}
