"""Orthographic guides for the cab body, in metres. +X right, +Y up, -Z forward.

Everything the cage samples lives here: the plan contour, the vertical profiles that are
set back from it, and the lines the bonnet, screen and roof follow."""
import numpy as np

LENGTH, WIDTH, HEIGHT, WHEELBASE = 4.86, 1.874, 1.888, 2.99
FRONT_AXLE, REAR_AXLE, AXLE_Y = -1.49, 1.5, .36
ARCH = .394            # radius of the finished arch edge


def spline(xs, ys):
    """Natural cubic through the points; returns a vectorised function, linear outside."""
    x, y = np.asarray(xs, float), np.asarray(ys, float)
    h = np.diff(x)
    n = len(x)
    a = np.eye(n)
    r = np.zeros(n)
    for i in range(1, n - 1):
        a[i, i - 1:i + 2] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        r[i] = 6 * ((y[i + 1] - y[i]) / h[i] - (y[i] - y[i - 1]) / h[i - 1])
    m = np.linalg.solve(a, r)

    def f(t):
        t = np.asarray(t, float)
        i = np.clip(np.searchsorted(x, t) - 1, 0, n - 2)
        u, v = x[i + 1] - t, t - x[i]
        inside = (m[i] * u ** 3 + m[i + 1] * v ** 3) / (6 * h[i]) \
            + (y[i] / h[i] - m[i] * h[i] / 6) * u + (y[i + 1] / h[i] - m[i + 1] * h[i] / 6) * v
        lo = y[0] + (t - x[0]) * ((y[1] - y[0]) / h[0] - h[0] * m[1] / 6)
        hi = y[-1] + (t - x[-1]) * ((y[-1] - y[-2]) / h[-1] + h[-1] * m[-2] / 6)
        return np.where(t < x[0], lo, np.where(t > x[-1], hi, inside))
    return f


def pchip(xs, ys):
    """Shape-preserving cubic: no overshoot around a step."""
    x, y = np.asarray(xs, float), np.asarray(ys, float)
    h, d = np.diff(x), np.diff(y) / np.diff(x)
    m = np.zeros(len(x))
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / d[i - 1] + b / d[i])

    def f(t):
        t = np.clip(np.asarray(t, float), x[0], x[-1])
        i = np.clip(np.searchsorted(x, t) - 1, 0, len(x) - 2)
        u = (t - x[i]) / h[i]
        return y[i] * (1 + 2 * u) * (1 - u) ** 2 + h[i] * m[i] * u * (1 - u) ** 2 \
            + y[i + 1] * u * u * (3 - 2 * u) + h[i] * m[i + 1] * u * u * (u - 1)
    return f


def smooth(a, b, t):
    u = np.clip((np.asarray(t, float) - a) / (b - a), 0, 1)
    return u * u * u * (u * (6 * u - 15) + 10)


def bell(t, centre, half):
    """1 at the centre, 0 beyond half, C2 everywhere."""
    u = np.clip(np.abs((np.asarray(t, float) - centre) / half), 0, 1)
    return (1 - u * u) ** 3


class Contour:
    """Half plan contour at the widest height, nose centre to tail centre."""
    polygon = [(0, -2.424), (.20, -2.418), (.40, -2.398), (.570, -2.352), (.705, -2.272), (.802, -2.150),
               (.862, -1.985), (.897, -1.76), (.912, -1.45), (.917, -1.10), (.920, -.70), (.923, -.20),
               (.925, .30), (.925, .80), (.921, 1.30), (.912, 1.70), (.893, 1.98), (.857, 2.170), (.788, 2.310),
               (.675, 2.386), (.50, 2.415), (.25, 2.426), (0, 2.428)]

    def __init__(self, samples=400):
        p = np.array(self.polygon, float)
        flip = np.array([-1, 1])
        q = np.vstack([p[1] * flip, p, p[-2] * flip])
        t = np.linspace(0, 1, samples, endpoint=False)[:, None]
        rows = []
        for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
            rows.append(((1 - t) ** 3 * a + (3 * t ** 3 - 6 * t ** 2 + 4) * b
                         + (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) * c + t ** 3 * d) / 6)
        pts = np.vstack(rows + [(q[-3] + 4 * q[-2] + q[-1])[None] / 6])
        self.p = pts
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        tan = np.gradient(pts, self.s, axis=0)
        self.n = np.stack([tan[:, 1], -tan[:, 0]], 1) / np.linalg.norm(tan, axis=1)[:, None]
        self.length = self.s[-1]
        self.widest = np.argmax(pts[:, 0])

    def at(self, s):
        s = np.asarray(s, float)
        p = np.stack([np.interp(s, self.s, self.p[:, i]) for i in (0, 1)], -1)
        n = np.stack([np.interp(s, self.s, self.n[:, i]) for i in (0, 1)], -1)
        return p, n / np.linalg.norm(n, axis=-1, keepdims=True)

    def point(self, s, y, d):
        p, n = self.at(s)
        d = np.asarray(d, float)
        return np.stack([p[..., 0] - d * n[..., 0], np.broadcast_to(y, d.shape), p[..., 1] - d * n[..., 1]], -1)

    def side(self, z, d=0.):
        """Arc length whose offset point lies at this z."""
        z = np.asarray(z, float)
        s = np.interp(z, self.p[:, 1], self.s)
        for _ in range(4):
            s = np.interp(z + d * self.at(s)[1][..., 1], self.p[:, 1], self.s)
        return s

    def nose(self, x):
        return np.interp(x, self.p[:self.widest, 0], self.s[:self.widest])

    def tail(self, x):
        return np.interp(-np.asarray(x, float), -self.p[self.widest:, 0], self.s[self.widest:])


contour = Contour()

# ---- vertical profiles: set-back from the contour, sill to waist --------------------------------
WAIST = 1.070
side_profile = pchip(
    [.235, .262, .300, .360, .450, .550, .650, .750, .840, .905, .955, 1.007, 1.043, 1.070],
    [.060, .038, .021, .009, .002, .000, .000, .003, .009, .015, .024, .040, .055, .068])
# rows of the nose for a leading edge at NOSE_Y[-1]
NOSE_Y = np.array([.235, .268, .325, .395, .452, .486, .515, .592, .690, .782, .860, .922, .970])
NOSE_D = np.array([.058, .024, .005, .000, .002, .016, .030, .031, .035, .041, .050, .064, .094])
TAIL_Y = np.array([.235, .268, .325, .395, .458, .505, .540, .605, .700, .800, .895, .985, 1.070])
TAIL_D = np.array([.055, .022, .004, .000, .003, .018, .034, .037, .040, .044, .049, .056, .066])
TAIL_UP_Y = np.array([1.092, 1.215, 1.370, 1.535, 1.667, 1.735, 1.778])
TAIL_UP_D = np.array([.070, .095, .127, .165, .203, .232, .280])
TAIL_X = np.array([1, .935, .860, .770, .670, .560, .445, .330, .215, .107, 0])

# ---- glasshouse ---------------------------------------------------------------------------------
UP_T = np.array([.030, .19, .42, .66, .85, .95, 1.])
UP_D = np.array([.0705, .082, .099, .124, .149, .168, .196])
rail_y = spline([-.82, -.4, 0, .6, 1.2, 1.7, 2.1], [1.768, 1.786, 1.793, 1.797, 1.792, 1.778, 1.757])
roof_y = spline([-.90, -.55, -.1, .4, .9, 1.4, 1.8, 2.12], [1.786, 1.822, 1.846, 1.857, 1.855, 1.841, 1.818, 1.788])
A_BASE, A_TOP = -1.135, -.785       # z of the screen pillar at waist and roof edge
SCREEN_BOW, HEADER_BOW = .118, .098

# ---- bonnet and wings ---------------------------------------------------------------------------
nose_edge = spline([0, .15, .30, .42, .50, .56, .62, .69, .75, .80],
                   [.974, .973, .969, .960, .940, .920, .917, .921, .910, .884])
wing_edge = spline([-2.19, -2.09, -1.98, -1.80, -1.60, -1.40, A_BASE], [.884, .934, .965, .999, 1.026, 1.048, 1.070])
# centre line of the bonnet, by fraction from the leading edge to the screen
bonnet_y = spline([0, .10, .28, .52, .76, 1.], [.974, 1.005, 1.036, 1.064, 1.083, 1.090])
# cap rows from the wing edge (0) to the centre line (10): x at nose and screen, drop below the centre line
CAP_NOSE_X = np.array([.790, .745, .695, .640, .583, .520, .436, .330, .218, .108, 0])
CAP_REAR_X = np.array([.848, .819, .776, .712, .640, .558, .456, .342, .225, .111, 0])
CAP_NOSE_DROP = np.array([0, .074, .058, .068, .068, .040, .022, .011, .004, .001, 0])
CAP_REAR_DROP = np.array([0, .021, .024, .036, .042, .031, .020, .011, .005, .001, 0])
