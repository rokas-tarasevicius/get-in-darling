"""Leaf outlines, veins and painted blades for the leaf atlas. numpy only: used by both Blender and plain Python.

Leaf space: the blade joins its stalk at (0, 0), the tip is at (0, 1), x to the right.
"""
import numpy as np


def _smooth(p, n=5):
    """Catmull-Rom through the points."""
    p = np.asarray(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-1]); return np.array(out)


def _teeth(p, n, amp, lean=.35):
    """Saw teeth pointing at the tip, on an outline that runs from base to tip on the right side."""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = d[-1]; s = []
    for i in range(n):
        s += [i / n, (i + 1 - lean) / n]
    s = np.array(s + [1.]) * L; x = np.interp(s, d, p[:, 0]); y = np.interp(s, d, p[:, 1])
    t = np.gradient(np.c_[x, y], axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
    k = np.zeros(len(s)); k[1::2] = amp; k[-2:] *= .3; k[:3] *= .4
    return np.c_[x + t[:, 1] * k, y - t[:, 0] * k]


def _arcs(p, pull=.13, n=4):
    """Straight-ish lobes with concave bays between the teeth, as on a plane or maple leaf."""
    p = np.asarray(p, float); out = []; c = np.array([0, .42])
    for a, b in zip(p[:-1], p[1:]):
        m = (a + b) / 2; v = c - m; v /= np.linalg.norm(v) + 1e-9; m = m + v * pull * np.linalg.norm(b - a)
        for t in np.linspace(0, 1, n, endpoint=False): out.append((1 - t) ** 2 * a + 2 * t * (1 - t) * m + t * t * b)
    out.append(p[-1]); return np.array(out)


HALF = {
    'plane': _arcs([(.0, .0), (.05, -.005), (.17, -.07), (.31, -.095), (.45, -.02), (.42, .07), (.55, .13), (.525, .215), (.665, .32), (.60, .385), (.70, .60), (.545, .565), (.47, .605), (.285, .515), (.385, .665), (.29, .70), (.275, .815), (.165, .835), (.0, 1.02)]),
    'lime': _teeth(_smooth([(0, .03), (.06, -.05), (.17, -.075), (.33, -.02), (.45, .14), (.475, .34), (.41, .55), (.27, .74), (.12, .89), (.035, .975), (0, 1.05)]), 19, .02),
    'oak': _smooth([(0, 0), (.05, .02), (.085, .06), (.06, .11), (.09, .17), (.175, .2), (.17, .265), (.10, .31), (.13, .37), (.265, .40), (.275, .475), (.15, .52), (.18, .575), (.325, .60), (.33, .68), (.19, .715), (.20, .765), (.275, .80), (.25, .87), (.14, .885), (.11, .95), (.045, 1.0), (0, 1.01)], 3),
    'cherry': _teeth(_smooth([(0, 0), (.06, .025), (.15, .12), (.225, .28), (.25, .46), (.225, .64), (.15, .80), (.06, .91), (.02, .98), (0, 1.05)]), 22, .012),
    'birch': _teeth(_smooth([(0, 0), (.09, .0), (.24, .05), (.355, .17), (.355, .30), (.255, .48), (.155, .66), (.07, .84), (.02, .95), (0, 1.02)]), 13, .03),
    'ash': _teeth(_smooth([(0, 0), (.05, .06), (.12, .22), (.16, .42), (.145, .62), (.085, .82), (.025, .95), (0, 1.03)]), 14, .012),
}


def outline(kind, skew=0.):
    r = HALF[kind]; l = r[-2:0:-1] * [-1, 1]; p = np.vstack([r, l]); p[:, 0] *= 1 + skew * np.sign(p[:, 0]); return p


def veins(kind):
    """[(polyline, strength)]"""
    out = []; W = lambda y: np.interp(y, *_env(kind))
    if kind == 'plane':
        for a, L, s in ((0, 1.0, 1.), (.74, .86, .85), (-.74, .86, .85), (1.42, .46, .5), (-1.42, .46, .5)):
            t = np.linspace(0, 1, 9)[:, None]; d = np.array([np.sin(a), np.cos(a)]); b = np.array([0, .10 * abs(np.sin(a))])
            m = t * d * L + b * t * t; out.append((m, s))
            for i, k in enumerate(np.linspace(.2, .86, 6)):
                for sg in (-1, 1):
                    q = d * L * k + b * k * k; aa = a + sg * .78; r = L * (.33 - .25 * k) * (1.05 if i % 2 else .9)
                    tt = np.linspace(0, 1, 5)[:, None]; out.append((q + tt * np.array([np.sin(aa), np.cos(aa)]) * r + tt * tt * d * r * .16, .42 * s))
        return out
    n = {'lime': 7, 'oak': 6, 'cherry': 9, 'birch': 6, 'ash': 9}[kind]; out.append((np.c_[np.zeros(9), np.linspace(0, .98, 9)], 1.))
    for i, y in enumerate(np.linspace(.03 if kind == 'lime' else .08, .86, n)):
        for sg in (-1, 1):
            w = W(min(.97, y + .12)) * .96; t = np.linspace(0, 1, 7)[:, None]
            out.append((np.c_[sg * w * t, y + (i % 2) * .012 + w * (.55 * t + .35 * t * t)], .5))
    return out


def _env(kind):
    p = HALF[kind]; y = np.linspace(0, 1, 40); return y, np.array([np.max(p[np.abs(p[:, 1] - v) < .07, 0], initial=.01) for v in y])


def _noise(n, f, rng):
    g = rng.random((f + 3, f + 3)); x = np.linspace(0, f, n); i = x.astype(int); t = x - i; t = t * t * (3 - 2 * t)
    a = g[np.ix_(i, i)]; b = g[np.ix_(i, i + 1)]; c = g[np.ix_(i + 1, i)]; d = g[np.ix_(i + 1, i + 1)]; tx, ty = t[None, :], t[:, None]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def blade(kind, n=320, seed=1, dead=False):
    """Painted blade, linear RGB in [n, n, 3] over x -0.8..0.8, y -0.3..1.3 (row 0 is the bottom)."""
    rng = np.random.default_rng(seed); X, Y = np.meshgrid(np.linspace(-.8, .8, n), np.linspace(-.3, 1.3, n)); P = np.stack([X, Y], -1).reshape(-1, 2)
    v = np.zeros(n * n); wide = np.zeros(n * n)
    for line, s in veins(kind):
        d = np.full(n * n, 9.)
        for a, b in zip(line[:-1], line[1:]):
            e = b - a; t = np.clip(((P - a) @ e) / (e @ e + 1e-12), 0, 1); d = np.minimum(d, np.hypot(*(P - a - t[:, None] * e).T))
        w = .0075 if s > .8 else .0045 if s > .45 else .0033
        v = np.maximum(v, s * np.exp(-(d / w) ** 2)); wide = np.maximum(wide, s * np.exp(-(d / .032) ** 2))
    v = v.reshape(n, n); wide = wide.reshape(n, n)
    m = sum(_noise(n, f, rng) * a for f, a in ((5, .5), (13, .3), (37, .2)))
    if dead:
        c = np.array([.30, .165, .052])[None, None] * (.55 + .9 * m[..., None]); c = c * (1 - .35 * wide[..., None]) + v[..., None] * np.array([.10, .065, .02])
        spots = np.clip((_noise(n, 17, rng) * .6 + _noise(n, 41, rng) * .4 - .66) * 9, 0, 1)[..., None]; return np.clip(c * (1 - .55 * spots), 0, 1)
    g = np.array([.118, .178, .058])[None, None] * (.78 + .44 * m[..., None])
    g = g * (1 - .16 * wide[..., None]) * (1 + np.array([.12, .02, -.1]) * (_noise(n, 3, rng)[..., None] - .5) * 2)
    g = g * (1 - v[..., None] * .75) + v[..., None] * .75 * np.array([.255, .305, .135]); return np.clip(g, 0, 1)
