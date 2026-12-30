"""The red lanterns of Chinatown: strings across Gerrard Street and the block of Wardour Street between Lisle Street and Gerrard
Street, as in the photographs of 2024 to 2026: about nine to a string, 5 m up, a string every three metres."""
from lib import *

site = Site('chinatown-lanterns', 'Chinatown lanterns', 529790, 180845, radius=110)
ORIGIN = (529790 - 529800, 180845 - 180820)
GERRARD = [(-77.8, .88), (-65.12, 8.61), (-53.04, 16.01), (-15.33, 40.36), (49.99, 80.07)]
WARDOUR = [(-63.5, -40.5), (-74.05, -19.69), (-82.33, -2.07)]


def walls(p, d):
    """How far the houses stand on either side of a point of the street."""
    n = np.array((-d[1], d[0])); out = []
    for s in (1, -1):
        r = 2.
        while r < 8 and not site.height(*(p + n * s * r)) - site.ground(*p) > 6: r += .5
        out.append(min(r, 7.) if r < 8 else 5.)
    return n, out


def build(k):
    r = random.Random(8); balls, wires = [], []
    for path, gap in ((GERRARD, 3.0), (WARDOUR, 2.6)):
        q = np.array(path) - ORIGIN
        for a, b in zip(q, q[1:]):
            L = float(np.linalg.norm(b - a)); d = (b - a) / L
            for i in range(int(L / gap)):
                p = a + d * (i + .5) * gap; n, (l, m) = walls(p, d); g = site.ground(*p); z = g + 5.5 + r.uniform(-.15, .25); w = l + m; c = max(5, round(w / 1.05)); sag = .55 + w * .03
                at = lambda t: (*(p + n * (l - w * t)), z - sag * 4 * t * (1 - t))
                wires.append([at(t) for t in np.linspace(0, 1, k.pick(8, 4, 2))]); balls += [(*at((j + .5) / c), r.uniform(0, 360), r.uniform(.94, 1.08)) for j in range(c)]
    if k.lod == 2: balls = [(x, y, z, a, s * 1.6) for x, y, z, a, s in balls[::4]]
    else:
        for w in wires: k.tube('iron-black', w, k.pick(.012, .025, .03), n=3, caps=False)
    with k.piece() as p:
        with k.tint('#8a0f0b'): k.lathe('screen', k.pick([(.09, -.5), (.2, -.47), (.27, -.33), (.27, -.24), (.2, -.1), (.09, -.07)], [(.08, -.5), (.27, -.29), (.08, -.07)], [(.02, -.5), (.27, -.29), (.02, -.07)]), n=k.pick(8, 5, 3))
        if not k.lod:
            k.lathe('gilt', [(.11, -.1), (.11, -.02), (.0, -.02)], n=6); k.lathe('gilt', [(.0, -.56), (.11, -.56), (.11, -.48)], n=6)
            with k.tint('#c21a10'): k.lathe('paint', [(.015, -.85), (.045, -.8), (.03, -.53)], n=4)
    k.stamp(p, balls)


export(site, build, 'Hung lanterns, no buildings. [exempt floating: they hang from the houses on both sides] [exempt ground: nothing stands on it] [exempt laser: hung lanterns]')
