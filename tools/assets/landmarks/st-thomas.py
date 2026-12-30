"""St Thomas' Hospital as a driver sees it from Westminster Bridge: the North Wing (1975), thirteen storeys of concrete trays round a square,
and Gassiot House (1960s) along the road, two white-tiled slabs with ribbon windows on a low link.
OSGB origin 530690, 179530, 2.85 m OD. Plans from OSM. Laser: parapet of the North Wing 49.2 m, plant room 54.3, Gassiot slabs 23.75, link 7 to 9.
Bays and storeys counted on street photographs of July 2025: north face 8 bays of 6.75 m and a narrow one at each corner, 3.35 m a storey.
"""
from lib import *

site = Site('st-thomas', "St Thomas' Hospital", 530690, 179530, replaces=['w822377409', 'r1912113'], radius=130)
C, G, A, W = 'concrete', 'glass-window', 'aluminium', 'brick-glazed'
NORTH = [(-83.3, 22.8), (-89.2, -41.5), (-26.6, -47.2), (-20.8, 17.1)]
LOW = -3.0


def north_wing(k):
    top, plinth = 49.2, 10.4; pitch = 3.36; rows = 11
    with k.stain('#dcd6cb'):
        for i, w in k.edges(NORTH):
            narrow = 4.3; n = 8; b = (w - 2 * narrow) / n; edges = [0, narrow, *[narrow + b * (j + 1) for j in range(n)], w]
            head = lambda r: top - 2.35 - pitch * r
            # trays: a parapet on top, then a spandrel under each row of windows, standing out past the corner
            for z0, z1 in [(top - 2.35, top)] + [(head(r) - pitch, head(r) - 2.12) for r in range(rows)]:
                k.box(C, (-.42, w + .42), (-.42, .5), (z0, z1), skip='', bevel=.04 if k.lod == 0 else 0)
            if k.lod == 2:
                for r in range(rows): k.quad(G, (0, .3, head(r) - 2.12), (w, .3, head(r) - 2.12), (w, .3, head(r)), (0, .3, head(r)))
                continue
            for a, c in zip(edges, edges[1:]):
                m = c - a; panes = 2 if m < 5 else 4
                with k.piece() as p:
                    if k.lod == 0:
                        for q in range(panes):
                            x0, x1 = .25 + (m - .5) * q / panes, .25 + (m - .5) * (q + 1) / panes; k.plate(G, rect(x1 - x0, 2.12, (x0 + x1) / 2, 0), y=.34, win=q + 1)
                            k.box(A, (x0 - .035, x0 + .035), (.24, .34), (0, 2.12), skip='back top bottom')
                        k.box(A, (.25, m - .25), (.26, .34), (1.42, 1.48), skip='back left right')
                    else: k.plate(G, rect(m - .5, 2.12, m / 2, 0), y=.34, win=1)
                k.stamp(p, [(a, 0, head(r) - 2.12) for r in range(rows)])
            for x in edges[1:-1]: k.box(C, (x - .24, x + .24), (-.12, .5), (plinth, top - 1), skip='back top bottom')
            # below the trays the building draws in on raking struts
            for x in edges[1:-1] if k.lod == 0 else edges[1:-1:2]:
                k.poly(C, [(x - .28, -.3, plinth), (x - .28, 3.4, 4.2), (x + .28, 3.4, 4.2), (x + .28, -.3, plinth)])
                for s in (-.28, .28): k.poly(C, [(x + s, -.3, plinth), (x + s, .9, plinth), (x + s, 3.4, 5.6), (x + s, 3.4, 4.2)][::1 if s < 0 else -1])
        k.floor(C, offset(NORTH, .42), z=plinth, down=True)
    core = offset(NORTH, -.5); k.prism('lead', core, (top - 1.2, top - .9), skip='bottom')
    with k.shade(.35): k.prism('iron-black', offset(NORTH, -3.4), (LOW, plinth), skip='top bottom')
    # plant room set back, and the masts
    with k.stain('#ded9d0'): k.prism(C, [(-79.5, 2.5), (-82.2, -31.5), (-37, -35.6), (-33.6, -1.5)], (top - 1, 54.3), skip='bottom')
    if k.lod: return
    with k.on(NORTH[3], NORTH[0]):
        w = 62.8
        with k.shade(.5): k.text('iron-black', "S t .  T h o m a s '  H o s p i t a l", w * .47, top - 1.75, 1.0, proud=.1, y=-.42)
        for x in (3.2, 4, 5, w - 3, w - 5.4): k.tube(A, [(x, 1.5, top - 1), (x, 1.5, top + 2.6)], .05, n=5); k.box('aluminium', (x - .16, x + .16), (1.35, 1.5), (top + .9, top + 2.5))


def gassiot(k):
    with k.stain('#e9e5da'): white(k)


def white(k):
    H = 23.75; pitch = 3.36; heads = [22.6 - pitch * r for r in range(6)]
    west, east = [(14.6, 99.3), (-.7, 100.5), (-5.2, 47.3), (10.2, 46.0)], [(74.1, 94.4), (54.7, 96.0), (49.8, 42.7), (69.3, 41.1)]
    for slab in (west, east):
        for i, w in k.edges(slab):
            long = w > 30
            if not long:
                k.wall(W, [(0, LOW), (w, LOW), (w, H), (0, H)])
                if k.lod < 2: k.box(W, (-.02, w + .02), (-.08, .02), (H - .5, H + .02), skip='back')
                if slab is west and i == 0 and k.lod == 0:
                    with k.shade(.75):
                        k.text('iron-black', "St Thomas'", w * .62, 7.3, 1.25, proud=.12, y=-.03); k.text('iron-black', 'Hospital', w * .62, 5.3, 1.25, proud=.12, y=-.03)
                    with k.tint('#2f6cc0'), k.shade(1): k.box('paint', (w - 3.2, w - 1.2), (-.1, 0), (10.4, 11.3), skip='back')
                    with k.tint('#ffffff'), k.shade(1): k.text('paint', 'NHS', w - 2.2, 10.6, .55, proud=.03, y=-.1)
                continue
            zs = [H] + [z for h in heads for z in (h, h - 1.9)]
            for z0, z1 in [(heads[0], H)] + [(h - pitch, h - 1.9) for h in heads]: k.box(W, (0, w), (-.1, .3), (z0, z1), skip='back left right')
            n = max(1, round(w / 1.52)); b = w / n
            for r, h in enumerate(heads):
                if k.lod == 2: k.quad(G, (0, .12, h - 1.9), (w, .12, h - 1.9), (w, .12, h), (0, .12, h)); continue
                step = 1 if k.lod == 0 else 4; dice = random.Random(r * 7 + i)
                for j in range(0, n, step):
                    x = b * j; m = b * min(step, n - j)
                    white = k.lod == 0 and dice.random() < (.55 if r in (1, 3) else .12)
                    if white: k.plate(W, rect(m - .1, 1.8, x + m / 2, h - 1.85), y=.09)
                    else: k.plate(G, rect(m, 1.9, x + m / 2, h - 1.9), y=.14, win=1000 + r * 200 + j)
                    if k.lod == 0: k.box(A, (x - .045, x + .045), (.02, .14), (h - 1.9, h), skip='back top bottom'); k.box(A, (x, x + m), (.05, .14), (h - .66, h - .6), skip='back left right') if not white and j % 3 else None
            z = heads[-1] - pitch
            k.wall(W, [(0, LOW), (w, LOW), (w, z), (0, z)], [Window(b * 3 * (j + .5), -.4, b * 2.4, 2.6, fill='glass-shop', frame=A, bars=(3, 1), reveal=.3) for j in range(n // 3)] if k.lod < 2 else [])
        k.floor('lead', slab, z=H - .35)
        c = np.array(slab).mean(0); d = unit(np.array(slab[2]) - slab[1]); q = np.array(slab[1]) * .5 + np.array(slab[0]) * .5 + d * 38
        with k.at(*q, yaw=-5): k.box(W, (-4.2, 4.2), (-7, 7), (H - .5, 27.3), skip='bottom')
    # the link between them, and the strip to the east
    link = [(14.6, 99.3), (10.2, 46.0), (49.8, 42.7), (54.7, 96.0)]
    for ring, h in ((link, 7.0), ([(27, 88), (23.5, 58), (46, 56), (48.5, 86)], 9.1), ([(72.8, 40.8), (77.3, 94.1), (74.1, 94.4), (69.3, 41.1)], 4)):
        k.facades(W, ring, (LOW, h), 3.4, [Window(0, z, 2.7, 1.8, frame=A, bars=(2, 1), reveal=.12) for z in ((0, 3.6) if h > 5 else (0,))]); k.floor('lead', ring, z=h - .1)


def build(k):
    with k.label('north wing'): north_wing(k)
    with k.label('gassiot house'): gassiot(k)


export(site, build, 'North Wing and Gassiot House; the pavilions of 1871 come from the streets. 2026. [exempt laser: roofs crowded with plant]')
