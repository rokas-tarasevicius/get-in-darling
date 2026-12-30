"""Cutting panels, glass and rubbers out of the finished surface.

Shut lines are drawn in the orthographic views and thrown on to the limit surface, as on a
full-size clay. Every vertex keeps the normal of the uncut surface, so a highlight crosses a
gap without a kink. Edges are then rolled into the gap."""
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt


def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


# ---- plane curves ---------------------------------------------------------------------------------
def fillet(points, radii, closed=True, step=.006):
    """Polyline whose corners are circular arcs. A radius may be given for each corner."""
    p = np.asarray(points, float)
    n = len(p)
    r = np.broadcast_to(np.asarray(radii, float), n)
    out = []
    for i in range(n):
        if not closed and i in (0, n - 1):
            out.append(p[i][None])
            continue
        a, b, c = p[i - 1], p[i], p[(i + 1) % n]
        u, v = unit(a - b), unit(c - b)
        half = np.arccos(np.clip(u @ v, -1, 1)) / 2
        if r[i] <= 0 or half > np.pi / 2 - .01:
            out.append(b[None])
            continue
        run = min(r[i] / np.tan(half), .49 * np.linalg.norm(a - b), .49 * np.linalg.norm(c - b))
        rad = run * np.tan(half)
        centre = b + unit(u + v) * rad / np.sin(half)
        s, e = b + u * run - centre, b + v * run - centre
        turn = np.arctan2(s[0] * e[1] - s[1] * e[0], s @ e)
        k = max(4, int(np.ceil(abs(turn) / .14)))
        th = np.linspace(0, turn, k + 1)
        out.append(centre + np.stack([s[0] * np.cos(th) - s[1] * np.sin(th), s[0] * np.sin(th) + s[1] * np.cos(th)], 1))
    return dense(np.vstack(out), step, closed)


def dense(p, step, closed=False):
    p = np.asarray(p, float)
    q = np.vstack([p, p[:1]]) if closed else p
    out = []
    for a, b in zip(q, q[1:]):
        k = max(1, int(np.ceil(np.linalg.norm(b - a) / step)))
        out.append(a + (b - a) * np.arange(k)[:, None] / k)
    if not closed:
        out.append(q[-1:])
    return np.vstack(out)


def sweep_curve(points, step=.006):
    """Smooth parametric cubic through the points (chord-length natural spline)."""
    from guides import spline
    p = np.asarray(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    u = np.linspace(0, t[-1], max(2, int(t[-1] / step)) + 1)
    return np.stack([spline(t, p[:, i])(u) for i in range(p.shape[1])], 1)


# ---- curves on the surface ------------------------------------------------------------------------
class Line:
    """Polyline on the surface with normals."""

    def __init__(self, p, n, closed=False):
        self.p, self.n, self.closed = np.asarray(p, float), np.asarray(n, float), closed

    def __len__(self):
        return len(self.p)

    def reversed(self):
        return Line(self.p[::-1], self.n[::-1], self.closed)

    def tangents(self):
        p = self.p
        if self.closed:
            a, b = np.roll(p, 1, 0), np.roll(p, -1, 0)
        else:
            a, b = np.vstack([p[:1], p[:-1]]), np.vstack([p[1:], p[-1:]])
        u, v = p - a, b - p
        lu, lv = np.linalg.norm(u, axis=1, keepdims=True), np.linalg.norm(v, axis=1, keepdims=True)
        # weight by the opposite length: exact for unevenly spaced points on an arc
        return unit(u / np.maximum(lu, 1e-9) * np.where(lu > 1e-9, lv, 0) + v / np.maximum(lv, 1e-9) * np.where(lv > 1e-9, lu, 0)
                    + 1e-9 * (u + v))

    def left(self):
        """In-surface direction to the left of travel, seen from outside."""
        t = self.tangents()
        return unit(np.cross(self.n, t))

    def simplified(self, tol=.00012, longest=.055):
        """Fewest points that stay within tol of the dense curve."""
        p = self.p
        if self.closed:
            far = int(np.argmax(np.linalg.norm(p - p[0], axis=1)))
            marks = [0, far, len(p)]
            q = np.vstack([p, p[:1]])
        else:
            marks, q = [0, len(p) - 1], p
        keep = set(marks)
        arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
        stack = list(zip(marks, marks[1:]))
        while stack:
            a, b = stack.pop()
            if b - a < 2:
                continue
            d = q[b] - q[a]
            seg = q[a + 1:b] - q[a]
            t = np.clip(seg @ d / max(d @ d, 1e-15), 0, 1)
            err = np.linalg.norm(seg - t[:, None] * d, axis=1)
            i = int(np.argmax(err)) + a + 1
            if err.max() > tol:
                pass
            elif arc[b] - arc[a] > longest:
                i = int(np.searchsorted(arc, .5 * (arc[a] + arc[b])))
                i = min(max(i, a + 1), b - 1)
            else:
                continue
            keep.add(i)
            stack += [(a, i), (i, b)]
        ids = sorted(i for i in keep if i < len(p))
        return untangle(Line(p[ids], self.n[ids], self.closed), 8)


VIEWS = {'side': lambda u, v: (np.stack([np.full_like(u, 4.), v, u], -1), (-1, 0, 0)),
         'front': lambda u, v: (np.stack([u, v, np.full_like(u, -6.)], -1), (0, 0, 1)),
         'rear': lambda u, v: (np.stack([u, v, np.full_like(u, 6.)], -1), (0, 0, -1)),
         'top': lambda u, v: (np.stack([u, np.full_like(u, 5.), v], -1), (0, -1, 0))}


def throw(surface, view, pts, step=.006, closed=False):
    """Project a drawn curve on to the surface. side: (z, y); front, rear: (x, y); top: (x, z)."""
    pts = dense(pts, step, closed)
    o, d = VIEWS[view](pts[:, 0], pts[:, 1])
    p, n = surface.cast(o, d)
    ok = ~np.isnan(p[:, 0])
    return Line(p[ok], n[ok], closed)


def join(surface, *lines, r=.009, closed=True):
    """Chain lines end to end into one, rounding the junctions."""
    chain = [Line(l.p, l.n) for l in lines]
    n = len(chain)
    radii = np.broadcast_to(np.asarray(r, float), n if closed else n - 1)
    pieces = [c.p for c in chain]
    for i in range(n if closed else n - 1):
        a, b = pieces[i], pieces[(i + 1) % n]
        corner = .5 * (a[-1] + b[0])
        run = radii[i]
        da, db = np.linalg.norm(a - corner, axis=1), np.linalg.norm(b - corner, axis=1)
        ka = len(a) - int(np.argmax(da[::-1] >= run)) if (da >= run).any() else 1
        kb = int(np.argmax(db >= run)) if (db >= run).any() else len(b) - 1
        a, b = a[:max(1, ka)], b[kb:]
        t = np.linspace(0, 1, 7)[1:-1, None]
        curve = (1 - t) ** 2 * a[-1] + 2 * t * (1 - t) * corner + t ** 2 * b[0]
        if (i + 1) % n == i:
            pieces[i] = np.vstack([a[kb:], curve])
        else:
            pieces[i] = np.vstack([a, curve])
            pieces[(i + 1) % n] = b
    p = np.vstack(pieces)
    keep = np.linalg.norm(p - np.roll(p, 1, 0), axis=1) > 2e-4
    if not closed:
        keep[0] = True
    pos, nrm = surface.nearest(p[keep])
    return Line(pos, nrm, closed)


def inset(surface, line, d):
    """Shift a line to its left along the surface."""
    if not d:
        return line
    pos, nrm = surface.nearest(line.p + line.left() * d)
    return untangle(Line(pos, nrm, line.closed))


def untangle(line, reach=22, chart=None):
    """Drop the small swallowtails an inset leaves in a tight corner."""
    for _ in range(4):
        p = line.p
        ref = np.where(np.abs(line.n[:, :1]) < .7, (1., 0, 0), (0, 1., 0))
        t = unit(np.cross(line.n, ref))
        w = np.cross(line.n, t)
        m = len(p)
        bad = np.zeros(m, bool)
        for k in range(min(reach, m // 3), 1, -1):
            i = np.arange(m if line.closed else m - k - 1)
            if chart:
                flat = chart(p)
                a, b, c, d = (flat[(i + o) % m] for o in (0, 1, k, k + 1))
            else:
                a, b, c, d = (p[(i + o) % m] - p[i] for o in (0, 1, k, k + 1))
                a, b, c, d = (np.stack([(x * t[i]).sum(1), (x * w[i]).sum(1)], 1) for x in (a, b, c, d))
            side = lambda u, v, x: (v[:, 0] - u[:, 0]) * (x[:, 1] - u[:, 1]) - (v[:, 1] - u[:, 1]) * (x[:, 0] - u[:, 0])
            hit = (side(a, b, c) * side(a, b, d) < 0) & (side(c, d, a) * side(c, d, b) < 0)
            for j in i[hit]:
                bad[(j + 1 + np.arange(k)) % m] = True
        if not bad.any():
            break
        line = Line(line.p[~bad], line.n[~bad], line.closed)
    return line


# ---- charts ---------------------------------------------------------------------------------------
def radial(centre, axis, up=(0, 1, 0)):
    """Azimuthal equidistant map from a point inside the body: one-to-one for any panel."""
    c, w = np.asarray(centre, float), unit(np.asarray(axis, float))
    u = unit(np.cross(np.asarray(up, float), w))
    v = np.cross(w, u)

    def chart(p):
        d = unit(np.asarray(p, float) - c)
        th = np.arccos(np.clip(d @ w, -1, 1))
        a, b = d @ u, d @ v
        k = th / np.maximum(np.hypot(a, b), 1e-9)
        return np.stack([a * k, b * k], -1)
    return chart


def winding(points, loop):
    """Crossing-number test of many points against a closed plane loop."""
    x, y = points[:, 0], points[:, 1]
    a, b = loop, np.roll(loop, -1, 0)
    odd = np.zeros(len(points), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        if y0 == y1:
            continue
        hit = (y0 > y) != (y1 > y)
        odd ^= hit & (x < (x1 - x0) * (y - y0) / (y1 - y0) + x0)
    return odd


def area(loop):
    x, y = loop[:, 0], loop[:, 1]
    return .5 * np.sum(x * np.roll(y, -1) - y * np.roll(x, -1))


def clearance(points, loops):
    """Distance from points to the nearest loop segment."""
    best = np.full(len(points), np.inf)
    for loop in loops:
        for a, b in zip(loop, np.roll(loop, -1, 0)):
            d = b - a
            t = np.clip((points - a) @ d / max(d @ d, 1e-18), 0, 1)
            best = np.minimum(best, np.linalg.norm(points - a - t[:, None] * d, axis=1))
    return best


def crosses(a, b, loops):
    """Which segments a-b touch any loop segment."""
    bad = np.zeros(len(a), bool)

    def side(p, q, r):
        return (q[..., 0] - p[..., 0]) * (r[..., 1] - p[..., 1]) - (q[..., 1] - p[..., 1]) * (r[..., 0] - p[..., 0])
    for loop in loops:
        for c, d in zip(loop, np.roll(loop, -1, 0)):
            bad |= (side(a, b, c) * side(a, b, d) <= 0) & (side(c, d, a) * side(c, d, b) <= 0)
    return bad


def region(base, loops, chart, where=None, margin=.35):
    """Triangles of the base grid inside the loops. The first loop is the outline, the rest are holes.
    Grid edges survive as constraints so the mesh keeps the flow of the cage."""
    p, n, q = base
    flat = [chart(l.p) for l in loops]
    c = chart(p)
    lo, hi = flat[0].min(0), flat[0].max(0)
    ok = ((c > lo) & (c < hi)).all(1)
    if where is not None:
        ok &= where(p)
    ids = np.flatnonzero(ok)
    ids = ids[winding(c[ids], flat[0])]
    for hole in flat[1:]:
        ids = ids[~winding(c[ids], hole)]
    good = np.zeros(len(p), bool)
    good[ids] = True
    e = np.vstack([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]])
    e = np.unique(np.sort(e, axis=1), axis=0)
    near = e[good[e].any(1)]
    size = np.full(len(p), np.inf)
    length = np.linalg.norm(c[near[:, 0]] - c[near[:, 1]], axis=1)
    np.minimum.at(size, near[:, 0], length)
    np.minimum.at(size, near[:, 1], length)
    ids = ids[clearance(c[ids], flat) > margin * size[ids]]
    good[:] = False
    good[ids] = True
    e = e[good[e].all(1)]
    e = e[~crosses(c[e[:, 0]], c[e[:, 1]], flat)]
    index = np.full(len(p), -1)
    start = sum(len(f) for f in flat)
    index[ids] = start + np.arange(len(ids))
    pts = np.vstack(flat + [c[ids]])
    edges, k = [], 0
    for f in flat:
        m = len(f)
        edges += [(k + i, k + (i + 1) % m) for i in range(m)]
        k += m
    edges += [tuple(x) for x in index[e].tolist()]
    out = delaunay_2d_cdt([Vector(x) for x in pts], edges, [], 0, 1e-9, True)
    source = [o[0] if o else -1 for o in out[3]]
    if min(source) < 0:
        where_ = [tuple(round(v, 4) for v in out[0][i]) for i, o in enumerate(source) if o < 0]
        np.savez('/tmp/bl-sculpt/debug.npz', bad=np.array(where_), pts=pts, edges=np.array(edges), sizes=[len(x) for x in flat])
        raise ValueError(f'{source.count(-1)} constraint crossings in a panel at {where_[:6]}')
    f = np.array([[source[i] for i in t] for t in out[2]])
    mid = pts[f].mean(1)
    inside = winding(mid, flat[0])
    for hole in flat[1:]:
        inside &= ~winding(mid, hole)
    f = f[inside]
    pos = np.vstack([l.p for l in loops] + [p[ids]])
    nrm = np.vstack([l.n for l in loops] + [n[ids]])
    a, b, d = pos[f].transpose(1, 0, 2)
    flip = (np.cross(b - a, d - a) * nrm[f].mean(1)).sum(1) < 0
    f[flip] = f[flip][:, ::-1]
    return pos, nrm, f


def orient(loops, chart, base):
    """Turn loops so that the kept metal is on the left, seen from outside."""
    p, n, q = base
    out = []
    for i, l in enumerate(loops):
        # seen from outside, a loop runs anticlockwise when its vector area agrees with the normals
        c = l.p.mean(0)
        v = .5 * np.cross(l.p - c, np.roll(l.p, -1, 0) - c).sum(0)
        ccw = v @ l.n.mean(0) > 0
        out.append(l if ccw == (i == 0) else l.reversed())
    return out


def strip(rows, closed=True):
    """Faces joining rows of equal length. Rows follow the line; the next row lies to its right."""
    m = len(rows[0])
    f = []
    for j in range(len(rows) - 1):
        for i in range(m if closed else m - 1):
            a, b = j * m + i, j * m + (i + 1) % m
            f += [(a, b + m, b), (a, a + m, b + m)]
    return np.array(f)


def edge(line, r, depth, steps=2, out=None):
    """Rolled edge: a quarter round of radius r, then a flange down into the gap."""
    e = -line.left() if out is None else out
    n = line.n
    pos, nrm = [line.p], [n]
    for k in range(1, steps + 1):
        a = .5 * np.pi * k / steps
        pos.append(line.p + r * (np.sin(a) * e - (1 - np.cos(a)) * n))
        nrm.append(np.cos(a) * n + np.sin(a) * e)
    pos.append(pos[-1] - depth * n)
    nrm.append(e)
    return np.vstack(pos), np.vstack(nrm), strip(pos, line.closed)


def bead(line, profile, normals=None):
    """Sweep a profile of (out, up) offsets along a line. `out` points to the right of travel."""
    prof = np.asarray(profile, float)
    e, n = -line.left(), line.n
    if normals is None:
        d = np.gradient(prof, axis=0)
        normals = unit(np.stack([-d[:, 1], d[:, 0]], 1))
    pos = [line.p + a * e + b * n for a, b in prof]
    nrm = [unit(a * e + b * n) for a, b in normals]
    return np.vstack(pos), np.vstack(nrm), strip(pos, line.closed)
