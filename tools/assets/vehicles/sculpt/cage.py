"""The quad cage: one half body as five regular patches that share their borders.

belt    round the car from nose centre to tail centre, sill to waist and, behind the
        screen pillar, on up to the roof edge. Loops wrap the wheel arches.
cap     bonnet and wing tops, leading edge to screen
screen  windscreen, pillar to centre line
roof    cant rail to centre line
"""
import numpy as np
from guides import *

NX = 10                       # cells from a corner to the centre line
K, PILLAR = 34, 9             # side columns, column of the screen pillar
LOW, TOP = 12, 19             # rows at waist and roof edge
HOLE = 4                      # rows inside the arch
ARCHES = ((5, 9, FRONT_AXLE), (25, 29, REAR_AXLE))
RINGS = (ARCH - .032, ARCH, ARCH + .027, ARCH + .083)
FLARE = (.0105, .0105, .0075, .0005)
EDGE_Z = np.array([-2.19, -2.09, -1.98, -1.895, -1.815, -1.73, -1.60, -1.46, -1.31, A_BASE, -1.092, -1.028, -.935,
                   -.83, -.68, -.51, -.32, -.10, .11, .32, .52, .71, .89, 1.02, 1.13, 1.23, 1.35, 1.47, 1.59, 1.70,
                   1.80, 1.89, 1.985, 2.10, 2.222])
CLIMB = np.array([0, .247, .483, .675, .8375, 1.])     # rows 7..12 between the outer ring and the waist


def lerp(a, b, t):
    return a + (b - a) * t


def edge_y(z):
    return np.where(np.asarray(z) < A_BASE, wing_edge(z), WAIST)


def ring(centre, c1, c2, c, r):
    """Loop and angle of a vertex that belongs to an arch loop, else None."""
    for j, radius in enumerate(RINGS):
        a, b, top = c1 - j, c2 + j, HOLE + j
        low = np.arcsin((AXLE_Y - .235) / radius)
        if r == top and a <= c <= b:
            th = lerp(.75 * np.pi, .25 * np.pi, (c - a) / (b - a))
        elif c == a and r <= top:
            th = lerp(np.pi + low, .75 * np.pi, r / top)
        elif c == b and r <= top:
            th = lerp(-low, .25 * np.pi, r / top)
        else:
            continue
        return j, centre + radius * np.cos(th), AXLE_Y + radius * np.sin(th)


def side_grid():
    """(z, y, arch flare) of side columns 2..32, rows 0..12."""
    grid = np.full((K + 1, LOW + 1, 3), np.nan)
    for c1, c2, centre in ARCHES:
        for c in range(c1 - 3, c2 + 4):
            for r in range(HOLE + 4):
                hit = ring(centre, c1, c2, c, r)
                if hit:
                    grid[c, r] = hit[1], hit[2], FLARE[hit[0]]
    f, b = ARCHES[0][1] + 3, ARCHES[1][0] - 3
    for c in range(f + 1, b):
        w = (EDGE_Z[c] - EDGE_Z[f]) / (EDGE_Z[b] - EDGE_Z[f])
        grid[c, :HOLE + 4] = lerp(grid[f, :HOLE + 4], grid[b, :HOLE + 4], w)
    for c in range(ARCHES[0][0] - 3, ARCHES[1][1] + 4):
        top = np.array([EDGE_Z[c], edge_y(EDGE_Z[c]), 0])
        for i, t in enumerate(CLIMB):
            grid[c, 7 + i] = lerp(grid[c, 7], top, t)
    return grid


def side_depth(z, y, flare):
    e = edge_y(z)
    ref = np.where(y < .62, y, .62 + (y - .62) * (WAIST - .62) / (e - .62))
    d = side_profile(ref)
    wing = np.interp(z, [-2.19, -1.98, -1.6, A_BASE], [.098, .092, .080, .068])
    d = d * (1 + (wing / .068 - 1) * smooth(.80, WAIST, ref))
    swell = .014 * bell(z, FRONT_AXLE, .62) + .012 * bell(z, REAR_AXLE, .66)
    return d - swell * bell(y, .66, .46) - flare


class Cage:
    def __init__(self):
        self.verts, self.faces, self.tags = [], [], []
        self.belt = np.full((2 * NX + K + 1, TOP + 1), -1)
        self.cap = np.full((PILLAR + 1, NX + 1), -1)
        self.screen = np.full((NX + 1, TOP + 1), -1)
        self.roof = np.full((K + 1, NX + 1), -1)
        self.lower()
        self.upper()
        self.glass()
        self.bonnet()
        self.top()
        self.quads()

    def add(self, p):
        self.verts.append(np.asarray(p, float))
        return len(self.verts) - 1

    # ---- patches --------------------------------------------------------------------------------
    def lower(self):
        g = side_grid()
        s = np.zeros((2 * NX + K + 1, LOW + 1))
        y, d = np.zeros_like(s), np.zeros_like(s)
        for c in range(2, K - 1):
            zz, yy, flare = g[c].T
            keep = ~np.isnan(zz)
            dd = np.where(keep, side_depth(np.nan_to_num(zz), np.nan_to_num(yy), np.nan_to_num(flare)), np.nan)
            y[NX + c], d[NX + c] = yy, dd
            s[NX + c] = np.where(keep, contour.side(np.nan_to_num(zz), np.nan_to_num(dd)), np.nan)
        # nose and tail columns stand on fixed stations of the contour
        corner = contour.side(EDGE_Z[0])
        for j in range(NX + 1):
            i = NX - j
            s[i] = corner if j == 0 else contour.nose(CAP_NOSE_X[j])
            top = float(nose_edge(contour.at(s[i, 0])[0][0]))
            y[i] = np.where(NOSE_Y > .515, .515 + (NOSE_Y - .515) * (top - .515) / (NOSE_Y[-1] - .515), NOSE_Y)
            d[i] = NOSE_D
        rear = contour.side(EDGE_Z[K])
        for j in range(NX + 1):
            i = NX + K + j
            x = contour.at(rear)[0][0] * TAIL_X[j]
            s[i], y[i], d[i] = rear if j == 0 else contour.tail(x), TAIL_Y, TAIL_D
        a, b = NX + K, NX + K - 2
        y[a], d[a] = lerp(y[b], TAIL_Y, .72), lerp(d[b], TAIL_D, .72)
        for mid, u, v in ((NX + 1, NX, NX + 2), (NX + K - 1, NX + K - 2, NX + K)):
            for grid in (s, y, d):
                grid[mid] = .5 * (grid[u] + grid[v])
        self.s, self.low_y, self.low_d = s, y, d
        pts = contour.point(s, y, d)
        pts[0, :, 0] = pts[-1, :, 0] = 0
        for i in range(s.shape[0]):
            for r in range(LOW + 1):
                if not np.isnan(pts[i, r, 0]):
                    self.belt[i, r] = self.add(pts[i, r])

    def upper(self):
        """The waist loop drawn in, leaned and carried up to the roof edge."""
        waist = np.array([self.verts[i] for i in self.belt[NX + PILLAR:, LOW]])
        n = K - PILLAR
        z0 = waist[:, 2]
        lean = (A_TOP - A_BASE) * np.clip((-.1 - z0) / (-.1 - A_BASE), 0, 1) ** 1.2
        rear = np.where(np.arange(len(waist)) < n, smooth(.70, 2.16, z0), 1.)
        tail = np.where(np.arange(len(waist)) < n, smooth(1.95, 2.35, z0), 1.)
        for r, t in enumerate(UP_T):
            z = z0 + lean * t - rear * (TAIL_UP_D[r] - TAIL_D[-1])
            x = waist[:, 0] * (1 - (UP_D[r] - side_profile(WAIST)) / waist[0, 0])
            side = WAIST + (rail_y(np.minimum(z, 2.0)) - WAIST) * t
            crown = TAIL_UP_Y[r] + .012 * (1 - (x / .62) ** 2) * t ** 3
            y = side * (1 - tail) + crown * tail
            for i in range(len(waist)):
                self.belt[NX + PILLAR + i, LOW + 1 + r] = self.add([x[i], y[i], z[i]])

    def glass(self):
        post = self.belt[NX + PILLAR, LOW:]
        self.screen[0, LOW:] = post
        foot, head = self.verts[post[0]], self.verts[post[-1]]
        for j in range(1, NX + 1):
            u = CAP_REAR_X[j] / CAP_REAR_X[0]
            a = np.array([foot[0] * u, foot[1] + .006 * (1 - u * u), foot[2] - SCREEN_BOW * (1 - u * u)])
            b = np.array([head[0] * u, lerp(roof_y(-.90), head[1], u ** 2.2), head[2] - HEADER_BOW * (1 - u * u)])
            for i, t in enumerate(np.concatenate([[0], UP_T])):
                bulge = .013 * 4 * t * (1 - t)
                self.screen[j, LOW + i] = self.add(lerp(a, b, t) + bulge * np.array([.25 * u, .45, -.89]))

    def bonnet(self):
        self.cap[:, 0] = self.belt[NX:NX + PILLAR + 1, LOW]
        self.cap[0] = self.belt[NX::-1, LOW]
        self.cap[PILLAR] = self.screen[:, LOW]
        for k in range(1, PILLAR):
            f = (EDGE_Z[k] - EDGE_Z[0]) / (EDGE_Z[PILLAR] - EDGE_Z[0])
            g = f * f * (3 - 2 * f)
            for j in range(1, NX + 1):
                a, b = self.verts[self.cap[0, j]], self.verts[self.cap[PILLAR, j]]
                p = lerp(a, b, f)
                p[1] = bonnet_y(f) - lerp(CAP_NOSE_DROP[j], CAP_REAR_DROP[j], g)
                self.cap[k, j] = self.add(p)

    def top(self):
        self.roof[PILLAR:, 0] = self.belt[NX + PILLAR:NX + K + 1, TOP]
        self.roof[PILLAR] = self.screen[:, TOP]
        self.roof[K] = self.belt[NX + K:, TOP]
        first, last = (np.array([self.verts[i] for i in self.roof[k]]) for k in (PILLAR, K))
        soft = np.array([1, .925, .835, .735, .630, .520, .405, .295, .190, .092, 0])
        for k in range(PILLAR + 1, K):
            e = self.verts[self.roof[k, 0]]
            f = (e[2] - first[0, 2]) / (last[0, 2] - first[0, 2])
            wf, wr = 1 - smooth(0, .5, f), smooth(.52, 1, f)
            shape = first[:, 0] / first[0, 0] * wf + last[:, 0] / last[0, 0] * wr + soft * (1 - wf - wr)
            for j in range(1, NX + 1):
                u = shape[j]
                z = e[2] + wf * (first[j, 2] - first[0, 2]) + wr * (last[j, 2] - last[0, 2])
                crown = float(roof_y(z))
                self.roof[k, j] = self.add([e[0] * u, crown - (crown - e[1]) * (.35 * u ** 2 + .65 * u ** 4), z])

    # ---- faces ----------------------------------------------------------------------------------
    def quads(self):
        def face(tag, *ids):
            assert min(ids) >= 0, (tag, ids)
            self.faces.append(ids)
            self.tags.append(tag)
        b = self.belt
        for i in range(b.shape[0] - 1):
            k = i - NX
            for r in range(TOP):
                if r >= LOW and k < PILLAR:
                    continue
                if r < HOLE and any(c1 <= k < c2 for c1, c2, _ in ARCHES):
                    continue
                face('belt', b[i, r], b[i, r + 1], b[i + 1, r + 1], b[i + 1, r])
        for name, g, first in (('cap', self.cap, 0), ('roof', self.roof, PILLAR)):
            for k in range(first, g.shape[0] - 1):
                for j in range(NX):
                    face(name, g[k, j], g[k, j + 1], g[k + 1, j + 1], g[k + 1, j])
        for j in range(NX):
            for r in range(LOW, TOP):
                face('screen', self.screen[j, r], self.screen[j + 1, r], self.screen[j + 1, r + 1], self.screen[j, r + 1])

    def full(self):
        """Mirror across the centre line."""
        v = np.array(self.verts)
        centre = np.abs(v[:, 0]) < 1e-6
        other = np.arange(len(v))
        other[~centre] = len(v) + np.arange((~centre).sum())
        faces = [tuple(f) for f in self.faces] + [tuple(int(other[i]) for i in f[::-1]) for f in self.faces]
        return np.vstack([v, v[~centre] * (-1, 1, 1)]), faces, self.tags * 2
