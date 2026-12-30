"""Bare twigs for the leaf atlas, drawn as lines of their real thickness. numpy only.

A twig is 4 mm thick and the texture has a texel for every 5 to 10 mm, so a cut-out would make it four times too fat. Instead a cell holds
  alpha: how far the edge of the nearest twig is, .5 + (inside +, outside -) / (2 * REACH) in texels, so the shader draws a sharp line at any distance from the camera;
  grey:  how much of the texel is wood, which is what is left to see when twigs are thinner than a pixel, and what the small mipmaps average rightly.
"""
import numpy as np

REACH, FINE = 4., 4


def _walk(p, a, L, n, rng, bend=0., zig=0., wig=.05):
    P, A = [np.array(p, float)], [a]
    for i in range(n):
        a += bend / n + rng.normal(0, wig) + (zig if i % 2 else -zig); P.append(P[-1] + np.array([np.cos(a), np.sin(a)]) * L / n); A.append(a)
    return np.array(P), A


def shoots(w, h, rng, m, style):
    """Lines [(points, radii)] in texels, for a cell of w x h texels that stands for `m` metres of height. y goes up."""
    k = h / m; out = []; mm = k / 1000; S = STYLES[style]

    def go(p, a, L, r, lv, bend):
        for _ in range(4):  # a shoot that would leave the cell is made shorter
            n = max(3, int(round(L / (S['node'] * k)))); P, A = _walk(p, a, L, n, rng, bend, S['zig'], S['wig'])
            if P[:, 0].min() > 4 and P[:, 0].max() < w - 4 and P[:, 1].max() < h - 4 and P[1:, 1].min() > 2: break
            L *= .7
        else: return
        q = r * np.linspace(1, .5, len(P)); out.append((P, np.maximum(q, 1.5 * mm)))
        for i in range(1, len(P)): out.append((P[i:i + 1].repeat(2, 0) + [[0, 0], [np.cos(A[i]) * 6 * mm, np.sin(A[i]) * 6 * mm]], np.full(2, q[i] * 1.3 + .6 * mm)))  # a bud at each node
        if lv >= S['orders']: return
        side = rng.choice([-1, 1])
        for i in range(1, len(P)):
            t = i / len(P)
            if rng.random() < S['skip'][lv] or (style == 'crown' and lv == 0 and t < .4): continue
            s = side * (1 if i % 2 else -1); l = S['reach'][lv] * k * rng.uniform(.35, 1.15) * (1.1 - .75 * t)
            go(P[i], A[i] + s * rng.uniform(*S['angle']), l, max(q[i] * .62, 1.7 * mm), lv + 1, -s * rng.uniform(.1, .9) * S['back'])

    if style == 'whips':
        for i in range(8): u = (i - 3.5) / 3.5 + rng.normal(0, .12); go([w / 2 + u * w * .05, 0], np.pi / 2 - u * .72, h * rng.uniform(.5, .97) * (1 - .2 * abs(u)), rng.uniform(4, 7) * mm, 0, u * rng.uniform(.2, .7))
    elif style == 'crown':
        for i in range(11): u = (i - 5) / 5; go([w / 2, 0], np.pi / 2 - u * 1.35 + rng.normal(0, .08), h * rng.uniform(.8, .93) * (1 - .38 * abs(u) ** 1.5), S['r'] * mm, 0, -u * rng.uniform(.1, .9))
    else: go([w / 2, 0], np.pi / 2 + rng.normal(0, .06), h * .97, S['r'] * mm, 0, rng.normal(0, .3))
    return out


#: node: metres between nodes, reach: length of side shoots by order, r: radius at the foot in mm
STYLES = {
    'long': dict(node=.13, zig=.09, wig=.05, orders=2, skip=(.12, .35), reach=(.62, .26), angle=(.55, 1.05), back=.8, r=6.5),
    'short': dict(node=.085, zig=.13, wig=.07, orders=2, skip=(.15, .5), reach=(.42, .16), angle=(.6, 1.15), back=.7, r=4.2),
    'fine': dict(node=.06, zig=.06, wig=.06, orders=2, skip=(.12, .35), reach=(.5, .17), angle=(.5, .95), back=.5, r=3.6),
    'whips': dict(node=.16, zig=.03, wig=.03, orders=1, skip=(.72,), reach=(.38,), angle=(.4, .8), back=.8, r=7),
    'crown': dict(node=.55, zig=.10, wig=.10, orders=3, skip=(.1, .15, .3), reach=(3.4, 1.7, .75), angle=(.45, 1.1), back=.6, r=45),
}


def draw(w, h, rng, m, style, tries=24):
    """[h, w, 2]: wood in the texel, distance as alpha. Row 0 is the top. Of a few tries it keeps the one that fills its cell most evenly."""
    best = None
    for _ in range(tries):
        L = shoots(w, h, rng, m, style); g = np.zeros((5, 5))
        for P, _r in L: np.add.at(g, (np.clip(P[:, 1] / h * 5, 0, 4.99).astype(int), np.clip(P[:, 0] / w * 5, 0, 4.99).astype(int)), 1)
        s = np.minimum(g[1:], np.median(g[1:]) + 1).sum()
        if best is None or s > best[0]: best = (s, L)

    def field(f):
        d = np.full((h * f, w * f), -99.); Y, X = np.mgrid[0:h * f, 0:w * f]; X, Y = (X + .5) / f, (Y + .5) / f; pad = REACH + 3
        for P, R in best[1]:
            for a, b, r0, r1 in zip(P[:-1], P[1:], R[:-1], R[1:]):
                lo = np.floor((np.minimum(a, b) - pad) * f).astype(int).clip(0); hi = np.ceil((np.maximum(a, b) + pad) * f).astype(int); q = np.s_[lo[1]:hi[1], lo[0]:hi[0]]; x, y = X[q], Y[q]; e = b - a
                t = (((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e @ e + 1e-9)).clip(0, 1); d[q] = np.maximum(d[q], r0 + (r1 - r0) * t - np.hypot(x - a[0] - e[0] * t, y - a[1] - e[1] * t))
        return d[::-1]
    fine = np.clip(field(FINE) * FINE + .5, 0, 1); wood = fine.reshape(h, FINE, w, FINE).mean((1, 3)); return np.dstack([wood, np.clip(.5 + field(1) / (2 * REACH), 0, 1)])


if __name__ == '__main__':
    import sys
    from PIL import Image
    ims = [draw(256, 512, np.random.default_rng(s), 2.3, 'long') for s in (1, 2)] + [np.vstack([draw(256, 256, np.random.default_rng(s), 1.25, k), draw(256, 256, np.random.default_rng(s + 9), 1.25, k)]) for s, k in ((3, 'short'), (4, 'fine'))] + [np.vstack([draw(256, 256, np.random.default_rng(5), 2.4, 'whips'), draw(256, 256, np.random.default_rng(6), 17, 'crown')])]
    o = np.hstack(ims); print([round(float(i[..., 0].mean()), 3) for i in ims]); Image.fromarray(np.vstack([(255 * (1 - o[..., 0])).astype('u1'), (255 * o[..., 1]).astype('u1')])).save(sys.argv[1])
