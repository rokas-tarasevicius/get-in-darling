"""The Chinatown gate on Wardour Street, 2016, in the style of the Qing palaces. Not on the map: it stands across the street just
south of Lisle Street, as wide apart as the kerbs. Sizes from two square photographs scaled on people under it: pedestals 1.55,
black couplet boards to 5.05, three painted beams to 6.9, wing roofs 7.8 to 8.5, name board 6.9 to 8.2, middle roof 9.6 to 10.4,
finials 10.9 m; posts 5.9 m apart, 8.6 m over the wing eaves. The four characters on the board are 中國太平. The couplets are drawn
as strokes only, because no photograph shows them all."""
from lib import *

site = Site('chinatown-gate', 'Chinatown gate', 529740.2, 180770.9, radius=40)
TEAL, BLUE, GREEN, RED, OCHRE = '#0d6f68', '#1b3486', '#0a4740', '#8d1f19', '#a2571c'
P = 'paint'


def panel(k, x0, x1, z0, z1, y, colour, d=.02):
    with k.tint(colour): k.box(P, (x0, x1), (y - d, y + .01), (z0, z1), skip='back')


def scroll(k, x0, x1, z, amp, y, r=.022):
    """A gold dragon, as far as anybody can tell from a car: a body in waves with a head and legs."""
    if k.lod: return
    n = 22; pts = [(x0 + (x1 - x0) * i / n, y - .02, z + amp * sin(i * 1.15)) for i in range(n + 1)]
    k.tube('gilt', pts, [r * (.5 + 1.2 * sin(pi * i / n)) for i in range(n + 1)], n=4)
    for i in range(2, n - 1, 3): x, _, q = pts[i]; k.tube('gilt', [(x, y - .02, q), (x + .05, y - .02, q - amp * .9), (x + .11, y - .02, q - amp * .8)], r * .5, n=3)
    k.ball('gilt', amp * .5, x1, y, z, n=6)


def beam(k, w, z, h, deep, ends=True):
    """A painted beam: teal and blue with white-edged chevrons and a gold field in the middle."""
    y = -deep / 2; panel_ = lambda a, b, c, d=.012: panel(k, a, b, z + h * .1, z + h * .9, y, c, d)
    with k.tint(TEAL): k.box(P, (-w / 2, w / 2), (-deep / 2, deep / 2), (z, z + h), bevel=.015)
    if k.lod == 2: return
    for f in (0, 180):
        with k.at(yaw=f):
            panel_(-w * .2, w * .2, BLUE, .02)
            for s in (-1, 1):
                for a, b, c in ((.215, .235, '#e8e2cf'), (.24, .275, BLUE), (.285, .30, '#e8e2cf'), (.31, .4, GREEN), (.415, .43, '#e8e2cf'), (.44, .47, BLUE)): panel_(min(s * a, s * b) * w, max(s * a, s * b) * w, c)
                if not k.lod:
                    with k.at(s * w * .355, y - .015, z + h / 2): k.trim('gilt', circle(h * .3, 14), [(0, 0), (0, .02), (.03, .02), (.03, 0)], closed=True); k.trim('gilt', circle(h * .14, 8), [(0, 0), (0, .02), (.03, .02), (.03, 0)], closed=True)
            scroll(k, -w * .17, w * .17, z + h / 2, h * .17, y - .02)
            if not k.lod:
                for q in (.03, .94): k.box('gilt', (-w / 2, w / 2), (y - .025, y), (z + h * q, z + h * q + .018), skip='back')


def brackets(k, w, deep, z, h):
    """Dougong: rows of little cantilevers stepping out under the eaves."""
    rows = 4
    with k.tint('#0a3f3c'): k.box(P, (-w / 2, w / 2), (-deep * .16, deep * .16), (z, z + h))
    if k.lod == 2:
        with k.tint(GREEN): k.loft(P, [[(x * (w / 2 + o), y * (deep * .16 + o), q) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, o in ((z, 0), (z + h, .5))]); return
    for r in range(rows):
        o = .1 + r * .15; zz = z + h * r / rows; L = w + 2 * o; n = max(4, round(L / k.pick(.24, .48, 1)))
        for f in (0, 180):
            with k.at(yaw=f), k.at(0, -deep * .16 - o, zz):
                with k.tint(TEAL if r % 2 else BLUE): k.box(P, (-L / 2, L / 2), (-.02, .14), (h / rows * .55, h / rows * .85), skip='back')
                with k.piece() as p:
                    with k.tint(TEAL): k.box(P, (-.055, .055), (-.09, .16), (0, h / rows * .55), skip='back')
                    if not k.lod: k.box('gilt', (-.03, .03), (-.1, -.08), (.02, h / rows * .4), skip='back')
                k.stamp(p, [(-L / 2 + L * (i + .5) / n,) for i in range(n)])
        for s in (-1, 1):
            with k.at(s * (w / 2 + o), 0, zz, yaw=90 * s):
                with k.tint(TEAL): k.box(P, (-deep * .16 - o, deep * .16 + o), (-.05, .12), (0, h / rows * .8), skip='back')


def roof(k, w, deep, z, rise, left=True, right=True):
    """A tiled roof with a sagging slope, upturned corners and its beasts. left, right: whether that end is hipped."""
    hx, hy = w / 2, deep / 2; e = .55 * hy
    x0, x1 = -hx, hx; r0, r1 = (-hx + hy * .8 if left else -hx), (hx - hy * .8 if right else hx)
    lift = lambda x: .34 * max(0, (abs(x) - hx + 1.1) / 1.1) ** 2 if (x < 0 and left) or (x > 0 and right) else 0.
    def surf(u, v, side):    # u along, v from eave to ridge
        a, b = x0 + (x1 - x0) * u, r0 + (r1 - r0) * u; x = a * (1 - v) + b * v; y = -hy * (1 - v)
        return (x, y, z + lift(a) * (1 - v) ** 2 + rise * (v ** 1.45))
    n = k.pick(26, 10, 4); m = k.pick(5, 3, 1)
    for f in (0, 180):
        with k.at(yaw=f):
            L, R = (left, right) if not f else (right, left)
            lift_ = lift
            with k.tint(OCHRE): k.skin(P, lambda u, v: surf(u, v, 0) if not f else (lambda q: (q[0], q[1], q[2]))((-1 * surf(1 - u, v, 0)[0], surf(1 - u, v, 0)[1], surf(1 - u, v, 0)[2])), n, m)
            with k.tint(RED): k.skin(P, lambda u, v: (lambda q: (q[0], q[1] + .12 * (1 - v), q[2] - .2))(surf(1 - u, v * .7, 0) if not f else (lambda s: (-s[0], s[1], s[2]))(surf(u, v * .7, 0))), n, 1)
            with k.tint('#8b4312'): k.grid(P, [[(lambda q: (q[0], q[1] - .01, q[2] + d))(surf(i / n, 0, 0) if not f else (lambda s: (-s[0], s[1], s[2]))(surf(1 - i / n, 0, 0))) for i in range(n + 1)] for d in (-.2, .02)])
            if k.lod == 2: continue
            c = max(6, round(w / k.pick(.2, .42, 1)))
            with k.tint('#c07428'):
                for i in range(c + 1):    # rows of round tiles with a boss at the eave
                    u = i / c; q = [surf(u, v, 0) for v in np.linspace(0, .97, k.pick(5, 3, 2))]
                    if f: q = [(-x, y, zz) for x, y, zz in q]
                    k.tube(P, [(x, y - .02, zz + .035) for x, y, zz in q], .055, n=k.pick(5, 3, 3))
                    if not k.lod: k.ball(P, .075, q[0][0], q[0][1] - .03, q[0][2] + .02, n=6)
            if not k.lod:
                with k.tint(GREEN):
                    for i in range(c * 1): u = (i + .5) / c; x, y, zz = surf(u, 0, 0) if not f else (lambda s: (-s[0], s[1], s[2]))(surf(1 - u, 0, 0)); k.box(P, (x - .045, x + .045), (y + .02, y + .5), (zz - .3, zz - .2), skip='back top'); k.box('gilt', (x - .035, x + .035), (y + .005, y + .02), (zz - .285, zz - .215), skip='back')
    for s, hip in ((-1, left), (1, right)):
        if not hip: continue
        with k.at(mirror=s < 0):
            E = lambda y, v: (hx * (1 - v) + (hx - hy * .8) * v, y * (1 - v), z + .34 * (1 - v) ** 2 * (1 - .75 * (1 - abs(y) / hy)) + rise * max(0, v) ** 1.45)
            with k.tint(OCHRE): k.skin(P, lambda u, v: E(-hy + 2 * hy * u, v), k.pick(8, 4, 2), m)
            with k.tint(RED): k.skin(P, lambda u, v: (lambda q: (q[0] - .1, q[1], q[2] - .2))(E(hy - 2 * hy * u, v * .6)), k.pick(8, 4, 2), 1)
            with k.tint('#8b4312'): k.grid(P, [[(lambda q: (q[0] + .01, q[1], q[2] + d))(E(-hy + 2 * hy * i / 6, 0)) for i in range(7)] for d in (-.2, .02)])
            with k.tint('#c07428'):
                for t in (-1, 1):
                    line = [E(t * hy, v) for v in np.linspace(-.04, 1, k.pick(7, 4, 2))]; k.tube(P, [(x, y, q + .1) for x, y, q in line], .1, n=k.pick(6, 4, 3))
                    if not k.lod:
                        for j, v in enumerate((.04, .16, .28, .4)): x, y, q = E(t * hy, v); k.lathe(P, [(.07, 0), (.09, .1), (.05, .17), (.075, .24), (0, .33)], x, y, q + .14, n=6)
                        x, y, q = E(t * hy, .55); k.ball(P, .16, x, y, q + .3, n=7); k.tube(P, [(x, y, q + .3), (x + .12, y + t * .1, q + .55), (x + .02, y, q + .72)], [.09, .06, .02], n=5)
    with k.tint('#c07428'):
        k.box(P, (r0 - .05, r1 + .05), (-.12, .12), (z + rise - .08, z + rise + .26), bevel=.03)
        if k.lod < 2:
            for s, hip in ((-1, left), (1, right)):
                if hip or True:
                    x = r0 if s < 0 else r1
                    with k.at(x, 0, z + rise + .1, mirror=s < 0): k.extrude(P, [(-.38, 0), (.08, 0), (.1, .32), (.24, .42), (.2, .6), (-.02, .66), (-.1, .5), (-.02, .46), (-.02, .36), (-.2, .34), (-.36, .2)], (-.1, .1), skip='', bevel=.03)


def couplet(k, z0, z1):
    r = random.Random(round(k.M[0, 3] * 10)); n = 11; h = (z1 - z0) / n
    for f in (0, 180):
        with k.at(yaw=f):
            with k.tint('#0c0c0d'): k.box(P, (-.2, .2), (-.36, -.27), (z0, z1), bevel=.015, skip='back')
            if k.lod: continue
            for i in range(n):
                zc = z0 + h * (i + .5)
                for _ in range(5):
                    a = r.choice((0, 0, 90, 60, -55)); L = r.uniform(.09, .2)
                    with k.at(r.uniform(-.05, .05), -.372, zc + r.uniform(-.07, .07), roll=a): k.box('gilt', (-L / 2, L / 2), (-.012, 0), (-.013, .013), skip='back')


def build(k):
    with k.at(yaw=23):
        for s in (-1, 1):
            with k.at(s * 2.95):
                k.prism('stone-portland', rect(.95, .95, 0, -.475), (-1.7, 1.55), skip='bottom', bevel=.03)
                if k.lod < 2:
                    k.box('stone-portland', (-.55, .55), (-.55, .55), (-1.7, .22), bevel=.04); k.box('stone-portland', (-.53, .53), (-.53, .53), (1.36, 1.56), bevel=.05)
                with k.tint(RED): k.box(P, (-.27, .27), (-.27, .27), (1.5, 7.1), bevel=.03, skip='top bottom')
                couplet(k, 1.95, 5.05)
                with k.tint(TEAL): k.box(P, (-.31, .31), (-.31, .31), (5.2, 7.0), bevel=.02)
                if k.lod < 2:
                    for f in (0, 180):
                        with k.at(yaw=f): panel(k, -.17, .17, 5.4, 6.8, -.31, BLUE); panel(k, -.1, .1, 5.6, 6.6, -.325, '#c9a24a'); 
                # Carved brackets in the corners under the beam, and the beam ends that stick out.
                with k.at(mirror=s > 0), k.tint(BLUE): k.extrude(P, [(.27, 5.22), (1.6, 5.22), (1.45, 5.02), (1.0, 4.95), (.75, 4.7), (.5, 4.68), (.42, 3.9), (.27, 3.8)], (-.08, .08), skip='', bevel=.02)
                with k.tint(TEAL):
                    for z in (5.4, 6.55): k.box(P, (.2 if s > 0 else -.62, .62 if s > 0 else -.2), (-.16, .16), (z, z + .3), bevel=.02)
                if not k.lod:
                    for y in (-.5, .5): k.tube('iron-painted', [(.12 * s, y, 5.9), (.12 * s, y, 7.75)], .02, n=4)
                with k.at(.62 * s): 
                    with k.at(0, 0, 7.0): brackets(k, 1.9, 1.5, 0, .78)
                with k.at(.68 * s): roof(k, 3.0, 2.5, 7.95, .68, left=s < 0, right=s > 0)
        beam(k, 5.9, 5.24, .56, .42); beam(k, 5.9, 6.32, .6, .42)
        with k.tint(RED): k.box(P, (-2.7, 2.7), (-.12, .12), (5.78, 6.34))
        for i in range(7):
            x = (i - 3) * .75
            for f in (0, 180):
                with k.at(yaw=f):
                    panel(k, x - .28, x + .28, 5.84, 6.28, -.12, BLUE if i % 2 else TEAL)
                    if k.lod == 0:
                        for r in (.17, .09): k.trim('gilt', [(x + r * 1.3 * cos(t), 6.06 + r * sin(t)) for t in np.linspace(0, 2 * pi, 11)[:-1]], [(0, 0), (0, .02), (.025, .02), (.025, 0)], -.14, closed=True)
        # The raised middle: two short posts, the name board, a frieze and the top roof.
        for s in (-1, 1):
            with k.tint(TEAL): k.box(P, (s * 1.55 - .16, s * 1.55 + .16), (-.2, .2), (6.7, 8.9), bevel=.02)
            for f in (0, 180):
                with k.at(yaw=f): panel(k, s * 1.55 - .08, s * 1.55 + .08, 7.0, 8.2, -.2, BLUE)
            if not k.lod:
                for y in (-.5, .5): k.tube('iron-painted', [(1.65 * s, y, 6.75), (1.65 * s, y, 9.5)], .02, n=4)
        for f in (0, 180):
            with k.at(yaw=f):
                k.box('gilt', (-1.22, 1.22), (-.2, .01), (6.88, 8.3), bevel=.03, skip='back')
                with k.tint(BLUE): k.box(P, (-1.06, 1.06), (-.22, 0), (7.03, 8.16), skip='back')
                with k.tint('#f3f1e6'): k.box(P, (-.98, .98), (-.24, 0), (7.1, 8.09), skip='back')
                if not k.lod: k.text('gilt', '中國太平', 0, 7.42, .36, .03, -.24)
        beam(k, 3.0, 8.3, .46, .4)
        with k.at(0, 0, 8.76): brackets(k, 2.9, 1.7, 0, .85)
        roof(k, 5.3, 2.9, 9.72, .72)
        for s in (-1, 1):
            for f in (0, 180):
                with k.at(yaw=f): k.flood(s * 2.2, -2.2, 3.1, (s * 1.2, 0, 7.2), 3000, 900); k.flood(s * 3.4, -1.1, 6.6, (s * 3.4, -.3, 8.2), 2800, 260); k.flood(s * 1.0, -1.2, 7.0, (s * .8, -.2, 9.4), 2800, 380)


export(site, build, 'Not on the map, so it replaces nothing. The couplets on the posts are strokes, not words.')
