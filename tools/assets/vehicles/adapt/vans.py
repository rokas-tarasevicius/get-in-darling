"""Vans and the ambulance. The big ones share one cab and chassis and get bodies of our own."""
import numpy as np
from mesh import Mesh, Source, shape
from fittings import plate
from cars import razor
from parts import clear, corners, dress, far_wheels, hubs_of, lamps, ring, slats, small, strip, tyres, zone
from signs import battenburg, chevrons, lay, painted, write

def van(g):
    razor(g, 'ducato', 5., badges=[('chrome|plastic', dict(x=(-.07, .07), y=(.79, .93), z=(-9, -2.35))), ('chrome|plastic', dict(x=(-.5, .1), y=(1.05, 1.2), z=(2.3, 9)))],
          front=(.48, -2.506), rear=(.8, 2.44))

def prism(g, material, profile, half, b=.03):
    """A convex side view (z, y), pushed out to both sides, with softened edges."""
    p = np.array(profile, float); d = np.roll(p, -1, 0) - p; nrm = np.stack((d[:, 1], -d[:, 0]), 1) / np.linalg.norm(d, axis=1)[:, None]
    nrm *= np.sign((((p + np.roll(p, -1, 0)) / 2 - p.mean(0)) * nrm).sum(1, keepdims=True)); before = np.roll(nrm, 1, 0)
    corner = (nrm + before) / np.maximum(.25, 1 + (nrm * before).sum(1, keepdims=True))   # how far a corner moves when its sides do
    steps = [(-half, b), (-half + b * .3, b * .3), (-half + b, 0), (half - b, 0), (half - b * .3, b * .3), (half, b)] if g.lod == 0 and b else [(-half, 0), (half, 0)]
    g.grid(material, [[(x, y, z) for z, y in p - corner * k] for x, k in steps], True, True, flip=(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]).sum() > 0)

def walls(g, material, half, z0, z1, low, high, arch=None):
    """Both flat sides of a body, with a round wheel arch cut out of the bottom edge. arch: z, height of the axle, radius."""
    n = [20, 10, 5][g.lod]; line = [(z0, low), (z1, low)]
    if arch:
        z, y, r = arch; a = np.arcsin(min(1, max(-1, (low - y) / r))); t = np.linspace(np.pi - a, a, n + 1); line[1:1] = [(z + r * np.cos(k), y + r * np.sin(k)) for k in t]
    for s in (-1, 1): g.grid(material, [[(s * half, y, z) for z, y in line], [(s * half, high, z) for z, _ in line]], flip=s > 0)

def cab(g, paint, back, stretch, roof=None):
    """The front of the big van up to the plane `back`, its floor moved so the finished vehicle is centred, and the rear axle `stretch` further off."""
    s = Source('sprinter'); lod = g.lod; hubs = hubs_of(s.take('', 'Wheel_', keep=True)); s.take('LicensePlate')
    s.cut(2, back)
    if roof: s.cut(1, roof)
    gone = s.take('', 'Vehicle|Door|Glass|Lamps', where=lambda c: c[:, 2] > back)
    if roof: s.take('BodyWork', where=lambda c: c[:, 1] > roof)
    shift = lambda m: m
    hubs = (hubs[0], hubs[1] + stretch, *hubs[2:])
    if lod < 2:
        tyres(g, hubs, .212, .235); wheel = s.take('', 'Wheel_'); wheel = Mesh(wheel.p + np.where(wheel.p[:, 2:] > 0, (0, 0, stretch), (0, 0, 0)), wheel.n, wheel.f); corners(g, ring(wheel, hubs, .075, .222), 'Rim', hubs)
        for z in hubs[:2]:       # plain caps where the maker's star was
            for x, t in ((-1, 'L'), (1, 'R')): g.node('Wheel' + ('F' if z < 0 else 'R') + t); g.disc('Rim', (x * (hubs[2] + .07), hubs[3], z), .08, .05, 'x', [20, 10][lod]); g.node()
    else: s.take('', 'Wheel_'); far_wheels(g, hubs)
    # The face: star, ring and mesh out, plain bars in.
    frame = s.take('Details1', piece=small(x=(-.56, .56), y=(.7, 1.02), z=(-9, -2.7)), keep=True); frame = frame.only(np.abs(frame.c[:, 0]) > .2) if frame else frame
    big = s.take('Details1', piece=lambda lo, hi: hi[0] - lo[0] > 1. and .7 < lo[1] and hi[1] < 1.02 and hi[2] < -2.7); strip(s, ((-.58, .58), (.67, 1.03), (-9, -2.7)), mat='Details')
    g.put('Body', 'Plastic', big); slats(g, big, bars=4, height=.02, inset=.012)
    g.put('Body', paint, s.take('BodyWork'))
    clear(g, s.take('^Glass$')); g.box('Cabin', (0, 1.33, back - .02), (1.66, 1.6, .02))
    if lod < 2: g.put('Body', 'Lens', s.take('LampGlass'))
    lamp = s.take('Lamps'); low = lamp.c[:, 1] < .62; amber = np.abs(lamp.c[:, 0]) > .8; amber &= lamp.c[:, 1] > .92; lamps(g, 'Head', 'Head', lamp.only(~low & ~amber)); lamps(g, 'IndicatorF', 'Amber', lamp.only(low | amber))
    inside = lambda c: (np.abs(c[:, 0]) < .86) & (c[:, 1] > .5) & (c[:, 2] > -2.25)
    light = s.take('Details2', where=inside, colour=lambda r, g, b: r > 60); room = s.take('Details', where=inside)
    if lod < 2: g.put('Body', 'Seat', light); g.put('Body', 'Cabin', room)
    dress(g, s, [('Details2', '', 'Reflector', 1, 2), ('Details1', '', 'Plastic', 1, 3)])
    return hubs

def luton(g):
    """The removal van: a white box with the peak over the cab, a roller door and a tail lift."""
    hubs = cab(g, 'Paint', -.62, .73, roof=2.16); lod = g.lod; w = 1.07; box, z0, z1 = g.box, -.6, 3.9
    prism(g, 'VanPanel', [(z0, .86), (z1, .86), (z1, 3.16), (z0, 3.16)], w, .02)
    prism(g, 'WhitePaint', [(z0 + .01, 2.13), (z0 + .01, 3.16), (-1.72, 3.16), (-1.98, 3.06), (-2.12, 2.88), (-2.27, 2.32), (-2.2, 2.17), (-2.05, 2.13)], w, .05)
    for s in (-1, 1):
        for y in (.88, 3.14): box('Satin', (s * (w + .004), y, (z0 + z1) / 2), (.02, .07, z1 - z0))
        for z in (z0 + .03, z1 - .03): box('Satin', (s * (w + .004), 2.01, z), (.02, 2.3, .06))
        box('Satin', (s * (w + .012), 1.32, (z0 + z1) / 2), (.03, .05, z1 - z0 - .12))
        for z in (-.2, 1.1, 3.55): box('Amber2', (s * (w + .016), .9, z), (.012, .035, .09))
        # Side guards, mudguards.
        for y in (.46, .66): box('Satin', (s * (w - .06), y, 1.05), (.03, .07, 1.9))
        box('Plastic', (s * (w - .1), .62, hubs[1] - .5), (.18, .5, .03)); box('Plastic', (s * (w - .1), .52, hubs[1] + .5), (.18, .56, .03))
    box('Plastic', (0, .74, 1.7), (1.5, .24, 4.3), .03); box('Plastic', (0, .42, z1 - .12), (1.9, .12, .1), .03)
    ribs = [10, 5, 1][lod]; h = 1.66 / ribs
    for k in range(ribs): box('Satin', (0, 1.36 + h * (k + .5), z1 + .004), (1.84, h * .92, .02), .012)
    for s in (-1, 1): box('Satin', (s * .985, 2.0, z1 + .008), (.13, 2.28, .03), .01)
    box('Satin', (0, 3.08, z1 + .008), (2.1, .14, .03), .01)
    box('Satin', (0, .98, z1 + .07), (1.86, .74, .06), .02)      # tail lift, folded
    for s, side in ((-1, 'L'), (1, 'R')):
        box('Satin', (s * .8, .66, z1 + .05), (.09, .2, .14), .02); box('Plastic', (s * .84, .6, z1 + .02), (.36, .15, .05), .02)
        for name, m, x in (('Tail', 'Tail', .76), ('Brake', 'Brake', .85), ('IndicatorR', 'Amber', .95)):
            g.node(name + side, (s * x, .6, z1 + .05)); g.disc(m, (s * x, .6, z1 + .05), .04, .014, 'z', [20, 10, 6][lod]); g.node()
        box('RedLens', (s * .98, 3.09, z1 + .03), (.07, .03, .02)); box('Lens' if lod < 2 else 'WhitePaint', (s * .95, 3.02, -1.93), (.08, .03, .02))
    if lod < 2:
        for s, face in ((-1, '-x'), (1, 'x')):
            g.put('Body', 'Navy', write('MAN WITH A VAN', .3, (s * (w + .003), 2.42, 1.65), face, weight=800), fixed=True); g.put('Body', 'Navy', write('020 7946 0148', .2, (s * (w + .003), 1.95, 1.6), face, weight=600), fixed=True)
    plate(g, -2.965, .4, True, 'LQ21 XTB'); plate(g, z1 + .06, .5, False, 'LQ21 XTB'); g.slide(-.5)

def beacons(g, *boxes):
    """Blue lamps, left and right halves flashing by turns. boxes: middle, size, corner radius."""
    for p, size, r in boxes:
        side = 'SirenL' if p[0] < 0 or (p[0] == 0 and p[2] < 0) else 'SirenR'; g.node(side, (0, 2, 0)); g.box('Blue', p, size, r); g.node()

def ambulance(g):
    """The London ambulance: yellow, green blocks along the side, red and yellow across the back."""
    hubs = cab(g, 'AmbulanceCab', -.62, .55); lod = g.lod; box, w, z0, z1, low, high = g.box, 1.09, -.63, 3.32, .47, 2.72
    row, start, tall = .96, -2.66, .29; blocks = lambda c: battenburg(c, 2, 1, start, .55, row, tall, 'Green', 'Fluor', 'Fluor')
    side = lambda c: np.where((c[:, 1] > row) & (c[:, 1] < row + 2 * tall), blocks(c), 'Fluor')
    cuts = [(1, [row, row + tall, row + 2 * tall]), (2, np.arange(start, z1, .55))]
    # The cab's own panels: blocks on the doors and wings only.
    shell = [m for m, _, _ in g.raw['Body'].pop('AmbulanceCab')][0]
    painted(g, shell, lambda c: np.where((np.abs(c[:, 0]) > .8) & (c[:, 2] > -2.4), side(c), 'Fluor'), cuts, fixed=False, keep=2.5)
    painted(g, shape(lod, lambda m: walls(m, 'Fluor', w, z0, z1, low, high, (hubs[1], hubs[3], .47))), side, cuts)
    prism(g, 'Fluor', [(z0, 1.02), (z1 - .03, 1.02), (z1 - .03, high), (z0 + .12, high), (z0, high - .1)], w - .003, .02)
    for s in (-1, 1): box('Plastic', (s * (w - .12), .75, hubs[1]), (.2, .6, 1.), .1, 'x')
    box('Plastic', (0, .6, 1.4), (1.7, .3, 3.8)); prism(g, 'Plastic', [(z0 + .02, high - .02), (z0 + .5, high - .02), (z0 + .5, high + .02), (z0 + .1, high + .02)], .6, 0)
    if lod<2: chevrons(g, w - .02, low + .02, high - .02, z1, 2.32)
    else: box('Fluor', (0,1.61,z1), (2.16,2.2,.014))
    for s, t in ((-1, 'L'), (1, 'R')):
        box('Pane', (s * .5, 1.9, z1 + .004), (.62, .62, .02), .06); box('Plastic', (s * .5, 1.9, z1), (.68, .68, .02), .08)
        box('Satin', (s * .1, 1.3, z1 + .012), (.05, .34, .04), .02); box('Plastic', (s * .005, 1.5, z1), (.01, 1.9, .02))
        for y in (() if lod==2 else (.75, 1.5, 2.2)): box('Satin', (s * (w - .05), y, z1 + .008), (.08, .09, .03), .01)
        for name, m, y in (('IndicatorR', 'Amber', 1.16), ('Brake', 'Brake', 1.05), ('Tail', 'Tail', .94), ('Reverse', 'Reverse', .83)):
            g.node(name + t, (s * .99, y, z1 + .02)); g.disc(m, (s * .99, y, z1 + .02), .05, .02, 'z', [22, 10, 6][lod]); g.node()
        if lod == 2: continue
        for z, y in ((z0 + .35, high - .14), (z1 - .3, high - .14)): box('Lens' if lod < 2 else 'Satin', (s * (w + .012), y, z), (.03, .08, .18), .02, 'x'); box('Satin', (s * (w + .004), y, z), (.02, .1, .2), .02, 'x')
        box('Pane', (s * (w + .003), 2.02, 1.05), (.012, .48, .86), .06, 'x'); box('Plastic', (s * w, 2.02, 1.05), (.012, .54, .92), .08, 'x')
        for z in (-.1, .72): box('Plastic', (s * (w + .001), 1.5, z), (.004, 1.95 if s < 0 else .01, .012))
        box('Satin', (s * (w + .014), .7, 1.0), (.03, .05, 1.7)); box('Satin', (s * (w + .02), 1.36, -.02), (.03, .16, .05), .015, 'x')
    box('Plastic', (0, .43, z1 + .05), (2.1, .14, .3), .03); box('Satin', (0, .51, z1 + .06), (1.3, .012, .26))
    beacons(g, *[((s * .46, 2.615, -1.0), (.66, .1, .22), .045) for s in (-1, 1)], *[((s * .98, high + .03, z1 - .12), (.18, .09, .2), .04) for s in (-1, 1)],
            *[((s * (w + .016), high - .14, z), (.03, .08, .18), .02) for s in (-1, 1) for z in (.35, 2.2)], *[((s * .3, .82, -2.965), (.14, .035, .03), .012) for s in (-1, 1)])
    box('Plastic', (0, 2.555, -1.0), (1.66, .05, .27), .02)
    if not lod:
        g.put('Body', 'Green', write('AMBULANCE', .13, (0, 2.5, z1 + .003), 'z', weight=800), fixed=True)
        for s, face in ((-1, '-x'), (1, 'x')): g.put('Body', 'Green', write('EMERGENCY AMBULANCE', .13, (s * (w + .003), 2.42, 1.2), face, weight=700), fixed=True)
        g.put('Body', 'Green', lay(write('AMBULANCE', .115, (0, 0, -2.6), '-y', mirror=True, weight=800), shell, 1), fixed=True)
        g.put('Body', 'Green', lay(write('AMBULANCE', .14, (0, 2.27, 0), '-z', weight=800), shell, 2), fixed=True)
    plate(g, -2.965, .4, True, 'LQ70 EGK'); plate(g, z1 + .21, .43, False, 'LQ70 EGK'); g.slide(-.18)

fleet = dict(van=van, luton=luton, ambulance=ambulance)
