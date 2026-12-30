"""Michael Faraday Memorial, Elephant and Castle: Rodney Gordon's stainless steel box of 1961 round a substation of the Tube.

22.8 by 23.4 m by the map outline r13656740, 5.6 m high by the laser (9.4 over a pavement of 3.8). Pressed square cushions, six
high and 24 to a side, counted on photographs of 2023 (Commons, Matt Brown CC BY 2.0, Doyle of London CC BY-SA 4.0). A black
steel frame stands two thirds along each side and reaches in over the roof; the four make a pinwheel. The box hovers on a dark
recess. The door with its landing is on the side the photographs show with planters, the south.
"""
from lib import *

site = Site('faraday-memorial', 'Michael Faraday Memorial', 531949.1, 179061.6, radius=30, replaces=['r13656740'])
W, D, ROWS, P0, TOP = 22.8, 23.4, 6, .22, 5.6
CORNERS = [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]


def cushion(k, w, h, deep, tone):
    """One pressed panel: a flat rim and a soft hollow that catches the sky at its top and the ground at its foot."""
    n = 6
    def f(u, v):
        a, b = (min(1., min(t, 1 - t) / .5) for t in (u, v)); s = sin(a * pi / 2) * sin(b * pi / 2)
        return ((u - .5) * w, deep * s ** 1.2, v * h)
    k.skin('steel', f, n, n, angle=60)
    c = k.parts[''][-1]; u, v = c['p'][:, 0] / w + .5, c['p'][:, 2] / h    # the sheen of a pressed sheet: dull at the head, bright low in the hollow
    c['c'][:, 3] = tone * (.40 + .46 * np.exp(-((u - .5) ** 2 / .075 + (v - .4) ** 2 / .045)) + .16 * (np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) < .02)); c['fix'][:] = True


def build(k):
    with k.at(yaw=site.yaw('r13656740')):
        ring = offset(CORNERS, -.35)
        with k.soot(.3): k.prism('iron-black', ring, (-1.5, P0 + .1), skip='bottom')
        k.floor('lead', CORNERS, z=TOP - .12)
        for i, w in k.edges(CORNERS):
            n = 24; b, h = w / n, (TOP - P0) / ROWS
            door = i == 0
            if k.lod == 0:
                for t in range(4):    # no two sheets have weathered the same
                    with k.piece() as p: cushion(k, b - .035, h - .035, .085, .82 + .11 * t)
                    k.stamp(p, [(b * (c + .5), 0, P0 + h * r + .018) for c in range(n) for r in range(ROWS) if (c * 7 + r * 5 + c * r + i) % 4 == t and not (door and 5 <= c < 7 and r < 3)])
                with k.shade(.18): k.box('steel', (0, w), (.1, .2), (P0, TOP), skip='back left right')
            elif k.lod == 1:
                q = []
                for c in range(n):
                    for r in range(ROWS):
                        x0, x1, z0, z1 = b * c + .02, b * (c + 1) - .02, P0 + h * r + .02, P0 + h * (r + 1) - .02; m = ((x0 + x1) / 2, .09, (z0 + z1) / 2)
                        ring_ = [(x0, 0, z0), (x1, 0, z0), (x1, 0, z1), (x0, 0, z1)]
                        for a in range(4):
                          with k.shade((.8, .6, .42, .6)[a] * (.86 + .07 * ((c * 7 + r * 5 + c * r) % 4))): k._emit('steel', [ring_[a], ring_[(a + 1) % 4], m], [(0, 1, 2)], np.tile(unit(np.cross(np.subtract(ring_[(a + 1) % 4], ring_[a]), np.subtract(m, ring_[a]))), (3, 1)))
                with k.shade(.18): k.box('steel', (0, w), (.1, .2), (P0, TOP), skip='back left right')
            else:
                with k.shade(.58): k.box('steel', (0, w), (0, .2), (P0, TOP), skip='back left right')
                for r in range(1, ROWS):
                    with k.shade(.4): k.box('steel', (0, w), (-k.air, 0), (P0 + h * r - .06, P0 + h * r + .06), skip='back left right')
            if k.lod < 2:    # thin capping
                k.box('steel', (-.03, w + .03), (-.04, .3), (TOP - .05, TOP + .04), skip='bottom')
            # the black frame: a leg clear of the panels and a beam in over the roof, ending on the next one
            x = w * .667
            with k.shade(.75):
                k.box('iron-black', (x - .45, x + .45), (-1.65, -.95), (-1.5, 7.5), bevel=.02, skip='bottom')
                k.box('iron-black', (x - .45, x + .45), (-1.65, w * .667 + .4), (6.75, 7.5), bevel=.02, skip='')
            if door and k.lod < 2:
                a, c = b * 5, b * 7
                with k.tint('#8d8f8f'): k.box('paint', (a + .1, c - .1), (-.05, .12), (P0 + .55, P0 + h * 3 - .05), bevel=.01)
                with k.tint('#6e7173'): k.box('paint', (a + .3, c - .3), (-.08, 0), (P0 + .6, P0 + h * 3 - .25))
                k.box('steel', (a - .35, c + .5), (-1.55, -.05), (.62, .72), skip='')
                for sx in (a - .3, c + .42):
                    for y in (-1.5, -.12): k.box('steel', (sx, sx + .07), (y, y + .07), (-1.5, .62), skip='bottom')
                if k.lod == 0:
                    for z in (1.25, 1.75): k.tube('steel', [(a - .3, -.1, z), (a - .3, -1.5, z), (c + .45, -1.5, z), (c + 1.6, -1.5, z - .7)], .025, n=6)
                    for sx, sy in ((a - .3, -1.5), (a + .6, -1.5), (c + .45, -1.5)): k.tube('steel', [(sx, sy, .7), (sx, sy, 1.75)], .025, n=6)
                    for s in range(4): k.box('steel', (c + .5 + s * .27, c + .78 + s * .27), (-1.5, -.6), (.5 - s * .15, .54 - s * .15), skip='')
                    k.tube('steel', [(c + 1.6, -1.5, -1.5), (c + 1.6, -1.5, 1.05)], .025, n=6); k.tube('steel', [(c + 1.6, -.6, -1.5), (c + 1.6, -.6, .2)], .025, n=6)


export(site, build, 'The door stands on the south side by the photographs; whether the other sides have one is not known.')
