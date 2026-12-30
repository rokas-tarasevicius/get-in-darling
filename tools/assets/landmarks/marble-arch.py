"""Marble Arch (John Nash 1827, moved here 1851): Ravaccione marble, three openings, eight Corinthian columns, bronze gates. 2026, cleaned.
OSGB origin 527854, 180969, 27.55 m OD as the game's ground has it. Plan from OSM, turned 13.3 degrees: body 17.3 by 6.6 m, columns 1.25 m proud on both fronts.
Heights from the laser (13.3) and a photograph square to the south front: pedestals 2.3, columns to 10.4, cornice 11.8, attic 13.4.
Middle opening 4.7 wide, crown 9.0; sides 2.75 wide, crown 5.45; panels 2 by 1.9 m from 7.35.
"""
from lib import *
from figures import *

site = Site('marble-arch', 'Marble Arch', 527854, 180969, 27.55, replaces=['w41772567'], radius=40)
M, B = 'marble', 'iron-black'
W, D, YAW, LOW = 8.65, 3.3, 13.3, -2.4
COLS = (-7.95, -3.35, 3.35, 7.95)


def ring_with_piers(out, near):
    """The plan of cornice and attic: it breaks forward over every column."""
    s = [(-W - near, -D - near)]
    for c in COLS: s += [(c - .62, -D - near), (c - .62, -D - out), (c + .62, -D - out), (c + .62, -D - near)]
    s = [p for p in s if abs(p[0]) <= W + near + 1e-6]
    s = [(-W - near, -D - out), (COLS[0] + .62, -D - out), (COLS[0] + .62, -D - near), (COLS[1] - .62, -D - near), (COLS[1] - .62, -D - out), (COLS[1] + .62, -D - out), (COLS[1] + .62, -D - near)]
    s = s + [(-x, y) for x, y in reversed(s)]
    return s + [(-x, -y) for x, y in s]


def victory(k, r, name):
    """A winged figure lying along the haunch of an arch, wreath held to the crown."""
    def parts():
        q = person(1.8, robe=True, arms=((-.35, -.1, 2.15), (.42, -.1, 1.2))) + wing(1, .75, .5, 1.3) + wing(-1, .5, .3, 1.3) + [ball((-.4, -.1, 2.25), (.17, .06, .17))]
        return [(v * (1, .5, 1), f) for v, f in lump(q)]
    sculpt(k, M, name, parts, fine=.035, tris=(1500, 240, 0), smooth=2)


def relief(k, n):
    """Three figures standing in a square frame."""
    def parts():
        q = []
        for x, t, h, a in ((-.52, 25, 1.5, ((-.35, -.2, 1.35), None)), (0, 0, 1.72, ((-.4, -.2, 1.5), (.45, -.2, 1.55))), (.52, -25, 1.5, (None, (.3, -.25, 1.4)))): q += turned(person(h, robe=(n + round(x)) % 2 == 0 or x == 0, arms=a), at=(x, 0, 0), yaw=t)
        return [(v * (1, .5, 1), f) for v, f in lump(q)]
    sculpt(k, M, f'relief{n}', parts, fine=.032, tris=(3400, 420, 0), smooth=2)


def front(k, n):
    w = 2 * W; c = W; side = 5.65
    doors = [Window(c, LOW, 4.7, 9.0 - LOW, 'round', 2.35, reveal=D, fill=None, frame=None, surround=.42, proud=.12, keystone=.55), *[Window(c + s * side, LOW, 2.75, 5.45 - LOW, 'round', 1.375, reveal=D, fill=None, frame=None, surround=.3, proud=.1, keystone=.4) for s in (-1, 1)]]
    with k.soot(.86): k.wall(M, [(0, LOW), (w, LOW), (w, 10.5), (0, 10.5)], doors)
    for q in COLS:
        x = c + q
        a, b = max(-.1, x - .78), min(w + .1, x + .78)
        k.box(M, (a, b), (-1.32, .05), (LOW, .45), skip='back bottom', bevel=.03); k.box(M, (a + .08, b - .08), (-1.24, .05), (.45, 2.05), skip='back bottom'); k.box(M, (a - .02, b + .02), (-1.36, .05), (2.05, 2.3), skip='back', bevel=.05)
        k.column(M, 8.1, .46, x, -.7, 2.3, 'corinthian', flutes=24 if k.lod == 0 else 0)
        if k.lod < 2: k.box(M, (max(0, x - .42), min(w, x + .42)), (-.14, .05), (2.3, 10.4), skip='back')
        if k.lod == 1:
            with k.shade(.5): k.lathe(M, [(.42, 0), (.47, .4), (.66, .85), (.66, .9)], x=x, y=-.7, z=9.45, n=8, turn=22.5)
    if k.lod == 2:
        for s in (-1, 1):
            with k.shade(.62): k.plate(M, rect(1.9, 1.8, c + s * side, 7.4), y=-.1)
        return
    for s in (-1, 1):                                                       # string at the springing, panels, spandrels
        for a, b in ((c + s * side - 1.72, c + s * side + 1.72),): k.box(M, (a, b), (-.1, .05), (6.3, 6.5), skip='back', bevel=.03)
        for a, b in (((c + 2.4, c + 2.9) if s > 0 else (c - 2.9, c - 2.4)),): k.box(M, (a, b), (-.12, .05), (6.4, 6.65), skip='back', bevel=.03)
        x = c + s * side
        for e in (-1.7, 1.7): k.box(M, (x + e - .32, x + e + .32), (-.1, .05), (3.85, 4.07), skip='back', bevel=.03)
        with k.shade(.5): k.plate(M, rect(2.0, 1.95, x, 7.35), y=-k.air)
        k.trim(M, rect(2.0, 1.95, x, 7.35), [(-.22, 0), (-.2, .06), (-.12, .14), (-.02, .12), (.02, .02)], closed=True)
        with k.at(x, -.02, 7.4), k.shade(.95): relief(k, n * 2 + (s > 0))
        with k.at(x, 0): k.box(M, (-1.35, 1.35), (-.06, .05), (9.65, 9.75), skip='back')
        with k.shade(.6): k.plate(M, [(c + s * 2.9, 7.2), (c + s * 2.9, 9.3), (c + s * .5, 9.3), (c + s * 1.45, 8.95), (c + s * 2.2, 8.3)][::s], y=-k.air)
        with k.at(c + s * 2.9, -.17, 7.85), k.shade(.95):
            with k.at(0, 0, 0, mirror=s < 0): lean(k, 43, lambda: victory(k, 0, 'victory'), .98)
        for t in (-1, 1):
            with k.shade(.62): k.plate(M, [(x + t * 1.68, 4.15), (x + t * 1.68, 5.85), (x + t * .2, 5.85), (x + t * .9, 5.5), (x + t * 1.4, 4.9)][::t], y=-k.air)
            with k.at(x + t * 1.8, -.14, 4.62), k.shade(.95):
                with k.at(0, 0, 0, mirror=t < 0): lean(k, 43, lambda: victory(k, 0, 'small'), .62)
    with k.shade(.95): sculpt_head(k, c, 9.12, .3)
    for s in (-1, 1):
        with k.shade(.95): sculpt_head(k, c + s * side, 5.5, .22)


def sculpt_head(k, x, z, r):
    with k.at(x, -.22, z): sculpt(k, M, f'head{r}', lambda: [ball((0, 0, r), (r * .8, r * .8, r)), ball((0, .02, r * .3), (r * .7, r * .6, r * .7)), ball((0, -r * .7, r * .95), (r * .16, r * .3, r * .3)), ball((0, .05, r * 1.7), (r * .8, r * .7, r * .4))], fine=.03, tris=(420, 80, 0))


def lean(k, a, draw, scale):
    """Tips a figure over in the plane of the wall, feet where they are, head to the left."""
    t = radians(a); m = np.eye(4); m[:3, :3] = np.array([[cos(t), 0, -sin(t)], [0, 1, 0], [sin(t), 0, cos(t)]]) * scale
    with k._set(M=k.M @ m): draw()


def leaf(k, w, h):
    """One bronze leaf in its own frame: three rows of roundels over close bars."""
    for x in (0, w - .1): k.box(B, (x, x + .1), (-.05, .05), (.05, h), skip='bottom')
    rows = [.05, 1.05, 1.05 + (h - 1.2) / 2, h - .15]
    for z in rows: k.box(B, (.1, w - .1), (-.04, .04), (z, z + .1), skip='left right')
    if k.lod == 2: return
    for x in np.arange(.25, w - .15, k.pick(.17, .34, 1)): k.box(B, (x - .014, x + .014), (-.014, .014), (.1, h - .1), skip='top bottom')
    for a, b in zip(rows[1:], rows[2:]):
        r = min(w * .4, (b - a) * .42)
        for f in (0, 180):
            with k.at(w / 2, 0, (a + b) / 2 + .05, yaw=f), k.at(tilt=90):
                k.lathe(B, [(r, 0), (r, .05), (r - .09, .05), (r - .09, 0)], n=k.pick(28, 10, 4)); k.lathe(B, [(r * .45, 0), (r * .4, .05), (0, .07)], n=k.pick(14, 6, 4))
                if k.lod == 0:
                    for i in range(12): t = pi * i / 6; k.tube(B, [(r * .42 * cos(t), r * .42 * sin(t), .025), (r * .95 * cos(t), r * .95 * sin(t), .025)], .022, n=4)


def lantern(k, x, y, z):
    with k.at(x, y, z):
        k.tube(B, [(0, 0, .75), (0, 0, 1.6)], .02, n=4); k.lathe(B, [(.05, .8), (.3, .55), (.32, .5), (.28, .48)], n=6); k.lathe('clock-face', [(.17, 0), (.27, .48)], n=6); k.lathe(B, [(0, -.12), (.18, 0), (.2, .02)], n=6)


def arch_(k):
    for i, (a, b) in enumerate((((-W, -D), (W, -D)), ((W, D), (-W, D)))):
        with k.on(a, b), k.label('fronts'): front(k, i)
    for a, b in (((W, -D), (W, D)), ((-W, D), (-W, -D))):                   # the ends: plain ashlar with a panel
        with k.on(a, b), k.label('ends'):
            w = 2 * D; k.wall(M, [(0, LOW), (w, LOW), (w, 10.5), (0, 10.5)]); k.box(M, (-.05, w + .05), (-.14, .05), (LOW, .45), skip='back bottom', bevel=.03); k.box(M, (-.05, w + .05), (-.16, .05), (2.05, 2.3), skip='back', bevel=.04)
            if k.lod < 2:
                for x in (.42, w - .42): k.box(M, (x - .42, x + .42), (-.14, .05), (2.3, 10.4), skip='back')
                k.box(M, (.9, w - .9), (-.1, .05), (6.3, 6.5), skip='back', bevel=.03)
    with k.label('top'):
        e = ring_with_piers(1.12, 0); k.floor(M, offset(e, .02), z=10.4, down=True)
        k.entablature(M, e, 10.4, 1.4, .5, dentils=True); k.prism(M, offset(e, -.1), (10.45, 11.75), skip='bottom')
        a = ring_with_piers(1.0, -.12); k.prism(M, a, (11.7, 13.3), skip='bottom'); k.moulding(M, a, 11.8, .22, .1, 'architrave'); k.moulding(M, a, 13.02, .3, .2, 'cornice')
        k.prism(M, offset(a, -.1), (13.25, 13.42), skip='bottom')
        if k.lod < 2:
            for q in COLS:
                for s in (-1, 1):
                    with k.at(q, s * (D + 1.0), 0, yaw=0 if s < 0 else 180): k.box(M, (-.45, .45), (-.1, .1), (12.12, 12.92), skip='back', bevel=.04)
    if k.lod < 2:
        with k.label('vaults'):
            for x, r, z in ((0, 2.35, 6.65), (-5.65, 1.375, 4.075), (5.65, 1.375, 4.075)):
                for y in np.linspace(-D + .5, D - .5, 5): k.skin(M, lambda u, v, y=y: (x + (r - .06) * cos(pi * u), y + (.12 if v > .5 else -.12), z + (r - .06) * sin(pi * u)), k.pick(16, 8, 4), 1)
        with k.label('gates'):
            for s in (-1, 1):
                with k.at(s * 2.24, -.95, 0, yaw=90): leaf(k, 2.2, 5.5)
                with k.at(s * 5.65, .2, 0): 
                    with k.at(-1.36): leaf(k, 1.36, 3.6)
                    leaf(k, 1.36, 3.6)
            k.box(B, (-2.35, 2.35), (-1.0, -.86), (5.6, 5.95), skip='left right')
            for x in (-1.5, 1.5): lantern(k, x, -.93, 4.35)

    for x, r in ((0, 2.35), (-5.65, 1.37), (5.65, 1.37)):
        with k.shade(.75): k.box('paving', (x - r - .1, x + r + .1), (-D - .1, D + .1), (-1, .03), skip='bottom')


def build(k):
    with k.at(0, -.4, yaw=YAW), k.stain('#efe4d2'): arch_(k)
    weather(k, marble=.72)
    if k.lod: return
    with k.at(0, -.4, yaw=YAW):
        for s in (-1, 1):
            for x in (-6.4, -3.6, 0, 3.6, 6.4): k.flood(x, s * (D + 5.2), .3, (x * .95, s * (D + .6), 7.5), 3500, 4200)
            k.flood(0, s * 1.6, .3, (0, s * .2, 8), 3000, 2200)


export(site, build, 'Three openings, gates and lanterns, cleaned in 2025. [exempt normals: the reliefs are melted skins]')
