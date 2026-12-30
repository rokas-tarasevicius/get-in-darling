"""Step 3. Turn road lines into surfaces.

Where kerbs are on the map we use them: 160 km of kerb lines, plus the kerb point on each side of nearly every crossing. A ray is
cast sideways from every few metres of road; what it hits says where the carriageway ends. Between readings, and where there are none,
the width comes from lanes, class, parking and the gap between the buildings, corrected by whatever was measured on the same street.
"""
from __future__ import annotations
import json
import math
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from .common import REPO, Timer, diced, joined, load, save, side_by_side, squares, view_polygon
from .osm import areas, lines, node_xy, num, osm, poly_parts, polys, xy

STEP = 3.0
LANE_W = {"motorway": 3.5, "trunk": 3.3, "primary": 3.2, "secondary": 3.1, "tertiary": 3.0, "unclassified": 2.9, "residential": 2.8, "living_street": 2.7, "service": 2.7, "pedestrian": 3.0}
RETURN_R = {"motorway": 9, "trunk": 8, "primary": 7, "secondary": 6, "tertiary": 5.5, "unclassified": 4.5, "residential": 4.5, "living_street": 3, "service": 3, "pedestrian": 3}
UNDERGROUND = lambda t: t.get("location") == "underground" or (num(t.get("layer"), 0) or 0) < 0
# Raised off the ground. "Layer 1" alone does not say so: the Savoy has it only because its forecourt runs underneath.
OVERHEAD = lambda t: (num(t.get("min_height"), 0) or 0) > 2 or (num(t.get("building:min_level"), 0) or 0) > 0 or (num(t.get("layer"), 0) or 0) > 0 and (t.get("building") in ("bridge", "roof", "canopy", "skyway", "corridor", "walkway") or t.get("bridge") not in (None, "no"))


def driveways(bounds):
    """Service yards and access roads can be drawn even when they are private and not routed."""
    return [LineString(p).buffer(1.9 if t.get("service") in ("driveway", "alley") else 2.6, cap_style="flat")
            for _, t, p in lines(lambda t: t.get("highway") == "service" and t.get("tunnel") != "yes"
                                 and not UNDERGROUND(t) and not num(t.get("layer"), 0)
                                 and t.get("bridge") is None and t.get("indoor") != "yes", bounds)]


def round_corners(p: np.ndarray, dev=0.45) -> np.ndarray:
    """Replace each vertex with a short curve, never moving the line by more than `dev` (more on sharp bends)."""
    if len(p) < 3: return p
    d = np.diff(p, axis=0); L = np.hypot(d[:, 0], d[:, 1]); keep = np.r_[True, L > 0.05]
    p = p[keep]
    if len(p) < 3: return p
    d = np.diff(p, axis=0); L = np.hypot(d[:, 0], d[:, 1]); u = d / L[:, None]
    out = [p[:1]]
    for i in range(1, len(p) - 1):
        c = float(np.clip(u[i - 1] @ u[i], -1, 1)); th = math.acos(c)
        if th < 0.02: out.append(p[i:i + 1]); continue
        m = dev if th < 0.8 else dev + (min(th, 1.8) - 0.8) * 1.3
        T = min(0.5 * L[i - 1], 0.5 * L[i], 2 * m / math.sin(th / 2))
        a, b, n = p[i] - u[i - 1] * T, p[i] + u[i] * T, max(2, int(math.ceil(th / 0.12)))
        s = np.linspace(0, 1, n + 1)[:, None]
        out.append((1 - s) ** 2 * a + 2 * s * (1 - s) * p[i] + s ** 2 * b)
    out.append(p[-1:])
    q = np.concatenate(out); d = np.hypot(*np.diff(q, axis=0).T)
    return q[np.r_[True, d > 0.02]]


def arclen(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]


def resample(p, step=STEP):
    s = arclen(p); n = max(2, int(round(s[-1] / step)))
    t = np.linspace(0, s[-1], n + 1)
    return np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1)


def right_normals(p):
    """Unit vector to the right of travel at each point: (dx, dz) -> (-dz, dx) with z pointing south."""
    d = np.gradient(p, axis=0) if len(p) > 2 else np.repeat(np.diff(p, axis=0), 2, 0)
    d = d / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
    return np.stack([-d[:, 1], d[:, 0]], 1)


def segments_of(coord_list):
    A = np.concatenate([p[:-1] for p in coord_list]) if coord_list else np.zeros((0, 2))
    B = np.concatenate([p[1:] for p in coord_list]) if coord_list else np.zeros((0, 2))
    ok = np.hypot(*(B - A).T) > 1e-6
    return A[ok], B[ok]


class Caster:
    """Nearest hit of many rays against a set of segments."""
    def __init__(self, coord_list):
        self.A, self.B = segments_of(coord_list)
        self.tree = STRtree(shapely.linestrings(np.stack([self.A, self.B], 1))) if len(self.A) else None

    def cast(self, o, d, reach, skip=None):
        """Distance along unit rays d from o, inf when nothing is hit, plus |cos| of the angle between the hit and the road."""
        dist, para = np.full(len(o), np.inf), np.zeros(len(o))
        if self.tree is None or not len(o): return dist, para
        for k in range(0, len(o), 40000):
            oo, dd = o[k:k + 40000], d[k:k + 40000]
            r, s = self.tree.query(shapely.linestrings(np.stack([oo, oo + dd * reach], 1)))
            a, e = self.A[s], self.B[s] - self.A[s]
            den = dd[r, 0] * e[:, 1] - dd[r, 1] * e[:, 0]
            w = a - oo[r]
            with np.errstate(divide="ignore", invalid="ignore"):
                t = (w[:, 0] * e[:, 1] - w[:, 1] * e[:, 0]) / den
                u = (w[:, 0] * dd[r, 1] - w[:, 1] * dd[r, 0]) / den
            ok = (np.abs(den) > 1e-9) & (t > 0.05) & (t <= reach) & (u >= -1e-6) & (u <= 1 + 1e-6)
            r, t, e = r[ok], t[ok], e[ok]
            order = np.argsort(-t); r, t, e = r[order], t[order], e[order]
            dist[k + r] = t
            c = np.abs(-dd[r, 1] * e[:, 0] + dd[r, 0] * e[:, 1]) / np.hypot(e[:, 0], e[:, 1])
            para[k + r] = c
        return dist, para


def ground_buildings(bounds):
    """Footprints that reach the ground, as [(id, tags, polygon)]."""
    return [(i, t, g) for i, t, g in areas(lambda t: "building" in t and t["building"] not in ("no", "roof", "canopy", "bridge") and not UNDERGROUND(t) and not OVERHEAD(t), bounds) if g.area > 9]  # a sentry box on an island does not close Fleet Street


def crossing_kerbs(edges, bounds):
    """Kerb points found by walking each crossing away from the road: {(edge, side): [(distance along edge, offset)]}."""
    nt = osm()["node_tags"]
    foot = defaultdict(set)
    for _, t, _ in lines(lambda t: t.get("highway") in ("footway", "path", "cycleway", "pedestrian"), bounds): pass
    for refs, t in osm()["ways"].values():
        if t.get("highway") in ("footway", "path", "cycleway"):
            for a, b in zip(refs, refs[1:]): foot[a].add(b); foot[b].add(a)
    road_nodes = defaultdict(list)
    for i, e in enumerate(edges):
        for k, r in enumerate(e.refs): road_nodes[r].append((i, k))
    is_kerb = lambda n: (nt.get(n, {}).get("barrier") == "kerb") or nt.get(n, {}).get("kerb") in ("lowered", "flush", "raised", "yes", "sloped")
    found = defaultdict(list)
    for c, uses in road_nodes.items():
        if c not in foot: continue
        o = node_xy([c])[0]
        for start in foot[c]:
            prev, cur, seen, other = c, start, [], False
            for _ in range(10):
                q = node_xy([cur])[0]
                if float(np.hypot(*(q - o))) > 18: break
                if is_kerb(cur): seen.append(q)
                if cur in road_nodes: other = True; break
                nxt = [n for n in foot[cur] if n != prev]
                if len(nxt) != 1: break
                prev, cur = cur, nxt[0]
            if not seen: continue
            for i, k in uses:
                p = xy(edges[i].refs); a, b = p[max(0, k - 1)], p[min(len(p) - 1, k + 1)]; d = b - a; L = float(np.hypot(*d))
                if L < 0.1: continue
                right = np.array([-d[1], d[0]]) / L; off = [float((q - o) @ right) for q in seen]
                # A kerb close by is the refuge in the middle; the edge of the road is the next one out, unless that belongs to the other carriageway.
                m = next((j for j, v in enumerate(off) if abs(v) > 2.3), None)
                if m is None or (m > 0 and other): m = 0
                along = float((seen[m] - o) @ d) / L
                if abs(off[m]) > 1.2 and abs(along) < 1.2 * abs(off[m]): found[(i, 1 if off[m] > 0 else -1)].append((float(arclen(p)[k]) + along, abs(off[m])))
    return found


TRACK = lambda t: t.get("highway") == "cycleway" and t.get("tunnel") is None and t.get("indoor") != "yes" and t.get("footway") != "crossing" and t.get("cycleway") != "crossing"


def prior_width(e, gap) -> float:
    t = e.tags; w = num(t.get("width")) or num(t.get("est_width"))
    if w and 2.4 <= w <= 30: return w
    n = e.fwd + e.back; lw = LANE_W[e.cls]
    base = n * lw
    if n == 1: base = 3.3 if e.cls == "service" else 4.0 if e.link else 4.2
    side = {"left": 0.0, "right": 0.0}
    for s in side:
        v = t.get(f"parking:{s}", t.get("parking:both"))
        if v in ("lane", "parallel", "yes", "on_street"): side[s] = 2.0
        elif v in ("street_side", "separate"): side[s] = 2.0 if v == "street_side" else 0.0
        elif v is None and e.cls in ("residential", "unclassified", "tertiary") and not e.link: side[s] = 1.1
        c = t.get(f"cycleway:{s}", t.get("cycleway:both", t.get("cycleway")))
        if c in ("lane", "track") and t.get(f"cycleway:{s}:lane", t.get("cycleway:both:lane")) not in ("pictogram",): side[s] = max(side[s], 1.5)
    w = base + side["left"] + side["right"]
    if np.isfinite(gap) and gap < 30:
        share = 0.62 * gap
        w = 0.55 * w + 0.45 * min(max(share, 0.7 * w), 1.5 * w)
    return w


def measure(area: str):
    """For every edge: a smooth centre line down the middle of the carriageway and its half-width at each point."""
    edges = load(f"network_{area}")
    region = view_polygon(area).buffer(200); bounds = region.bounds
    with Timer("obstacles"):
        blds = ground_buildings(bounds)
        rings = [np.asarray(r.coords) for _, _, g in blds for q in poly_parts(g) for r in (q.exterior, *q.interiors)]
        walls = [p for _, _, p in lines(lambda t: t.get("barrier") in ("wall", "fence", "retaining_wall", "hedge", "city_wall", "wrought_iron_fence"), bounds)]
        kerbs = [p for _, _, p in lines(lambda t: t.get("barrier") == "kerb", bounds)]
        isl = [np.asarray(r.exterior.coords) for _, _, g in areas(lambda t: t.get("area:highway") == "traffic_island", bounds) for r in poly_parts(g)]
        walks = [p for _, t, p in lines(lambda t: t.get("footway") == "sidewalk" or t.get("highway") == "footway" and t.get("footway") is None and t.get("tunnel") is None and t.get("indoor") is None, bounds)]
        K, B, S = Caster(kerbs + isl), Caster(rings + walls), Caster(walks)
    base = [resample(round_corners(xy(e.refs))) for e in edges]
    lens = [arclen(p) for p in base]
    idx = np.r_[0, np.cumsum([len(p) for p in base])]
    P, N = np.concatenate(base), np.concatenate([right_normals(p) for p in base])
    with Timer(f"{2 * len(P)} rays"):
        kr, kra = K.cast(P, N, 16); kl, kla = K.cast(P, -N, 16)
        br, _ = B.cast(P, N, 26); bl, _ = B.cast(P, -N, 26)
        sr, sra = S.cast(P, N, 18); sl, sla = S.cast(P, -N, 18)
        cl = Caster([p for p, e in zip(base, edges) if e.layer == 0 and e.cls not in ("service", "pedestrian")])
        cu = Caster([p for p, e in zip(base, edges) if e.layer < 0 or e.tunnel] or [np.array([[1e7, 1e7], [1e7, 1e7 + 1]])]); ur, _ = cu.cast(P, N, 16); ul, _ = cu.cast(P, -N, 16)
        cr, cra = cl.cast(P, N, 24); cll, cla = cl.cast(P, -N, 24)
        # A cycle track beside the road has its own kerb: the carriageway ends there.
        tk = Caster([p for _, t, p in lines(TRACK, bounds)]); tr, tra = tk.cast(P, N, 14); tl, tla = tk.cast(P, -N, 14)
    with Timer("crossing kerbs"): ck = crossing_kerbs(edges, bounds)
    deg = defaultdict(int)
    for e in edges: deg[e.a] += 1; deg[e.b] += 1

    sides, gaps, seen = [], [], defaultdict(list)
    for i, e in enumerate(edges):
        a, b = idx[i], idx[i + 1]; s = lens[i]; L = s[-1]
        gb = br[a:b] + bl[a:b]; gap = float(np.median(gb)) if np.isfinite(gb).mean() > 0.4 else np.inf
        w = prior_width(e, gap); gaps.append(gap)
        if not (e.bridge or e.tunnel) and L > 4 and np.isfinite(gb).mean() > 0.5 and np.percentile(gb[np.isfinite(gb)], 15) < 2.6: e.cab = e.car = e.cab_back = e.car_back = False  # too tight for a cab, whatever the sign says
        z0 = 9.0 if deg[e.a] > 2 else 0.0; z1 = 9.0 if deg[e.b] > 2 else 0.0
        mid = (s >= z0) & (s <= L - z1)
        obs = {}
        for sd, k, ka, bb, sw, swa, c, ca, ty, tya in ((1, kr[a:b], kra[a:b], br[a:b], sr[a:b], sra[a:b], cr[a:b], cra[a:b], tr[a:b], tra[a:b]), (-1, kl[a:b], kla[a:b], bl[a:b], sl[a:b], sla[a:b], cll[a:b], cla[a:b], tl[a:b], tla[a:b])):
            half = np.full(len(s), w / 2)
            # A parallel carriageway next door: share the gap.
            near = (ca > 0.94) & (c < 24)
            share = c / 2 - 0.02
            if e.oneway and sd == 1 and e.cls in ("trunk", "primary", "secondary"): share = np.maximum(c / 2 - 0.75, np.minimum(share, (e.fwd + e.back) * 1.52 + 0.15))  # a dual carriageway keeps a raised reservation down the middle, if the lanes can spare it
            half = np.where(near & (c / 2 < half + 1.0), np.maximum(1.5, share), half)
            # A mapped pavement line says the kerb is somewhere between it and the road.
            pv = np.clip(np.where(np.isfinite(bb), bb - sw, 1.2), 0.8, 2.2)
            est = sw - pv
            has = (swa > 0.9) & np.isfinite(sw) & (est > 1.4) & mid
            half = np.where(has, 0.45 * half + 0.55 * np.clip(est, 0.6 * half, 1.7 * half), half)
            pts = [(float(x), float(y), 1.0) for x, y in ck.get((i, sd), ())]
            good = (ka > 0.9) & (k < 14) & (k < bb + 0.2) & mid & (k > 1.2) & (k < w + 4.5)
            pts += [(float(x), float(y), 0.7) for x, y in zip(s[good], k[good])]
            obs[sd] = (half, pts, np.where((tya > 0.93) & (ty > 3.0), np.minimum(bb, ty - 1.35), bb), bb)
            for x, y, _ in pts: seen[(e.name, e.cls, e.fwd + e.back)].append(y - float(np.interp(x, s, half)))
        sides.append(obs)
    bias = {k: float(np.clip(np.median(v), -2.5, 3.5)) for k, v in seen.items() if k[0] and len(v) >= 2}
    measured = 0
    centre, half_w = [], []
    for i, e in enumerate(edges):
        s, p = lens[i], base[i]; off = {}
        for sd in (1, -1):
            half, pts, bb, _ = sides[i][sd]
            if pts:
                measured += 0.5
                x, y, c = np.array(pts).T
                res = y - np.interp(x, s, half)
                near = c * np.exp(-((s[:, None] - x) / 7.0) ** 2); far = 0.02 * c * np.exp(-np.abs(s[:, None] - x) / 60.0)
                k = near + far + 1e-6
                h = half + (k * res).sum(1) / k.sum(1)
            else:
                h = half + 0.8 * bias.get((e.name, e.cls, e.fwd + e.back), 0.0)
            pave = np.clip(0.16 * np.where(np.isfinite(bb), bb, 12), 0.35, 1.5)
            if not (e.covered or e.tunnel or e.bridge): h = np.minimum(h, np.maximum(bb - pave, 0.9))
            if e.layer < 0 or e.tunnel:  # an underpass is as wide as its lanes, and the two directions share the space with a wall between them
                o = (ur if sd == 1 else ul)[idx[i]:idx[i + 1]]; h = np.minimum(h, ((e.fwd + e.back) * 3.35 + 0.9) / 2); h = np.where(o < 15, np.minimum(h, np.maximum(o / 2 - 0.4, 1.7)), h)
            off[sd] = h
        lo = {"service": 1.45, "living_street": 1.5, "pedestrian": 1.6}.get(e.cls, 1.6 if e.fwd + e.back == 1 else 2.35 if e.cls in ("residential", "unclassified") else 2.7)
        hw = (off[1] + off[-1]) / 2; sh = (off[1] - off[-1]) / 2
        if e.cls in ("trunk", "primary", "secondary", "tertiary") and not (e.covered or e.tunnel or e.bridge):  # three lanes of the A4 do not fit in seven metres
            r_, l_ = (np.where(np.isfinite(sides[i][q][3]), sides[i][q][3], 12.0) for q in (1, -1)); lo = np.maximum(lo, np.minimum((e.fwd + e.back) * 1.45, (r_ + l_) / 2 - 1.2))
        hw = np.maximum(gauss(s, hw, 5.0), lo); sh = np.clip(gauss(s, sh, 7.0), -4, 4)
        centre.append(p + right_normals(p) * sh[:, None]); half_w.append(hw)
    print(f"  measured from real kerbs: {100 * measured / max(1, len(edges)):.0f}% of road sides")
    return edges, centre, half_w, blds, gaps


def gauss(s, v, sigma):
    if len(s) < 3: return np.full(len(s), float(np.mean(v)))
    k = np.exp(-0.5 * ((s[:, None] - s) / sigma) ** 2)
    return (k * v).sum(1) / k.sum(1)


def settle_nodes(edges, centre, half_w):
    """Move each junction to where its re-centred roads actually meet, then bend the ends of the roads to it."""
    ends = defaultdict(list)
    for i, e in enumerate(edges): ends[e.a].append((i, 0)); ends[e.b].append((i, -1))
    pos = {}
    for n, lst in ends.items():
        A, bb, org = np.eye(2) * 0.15, np.zeros(2), []
        for i, k in lst:
            c = centre[i]; m = min(len(c) - 1, 3)
            q, r = (c[0], c[m]) if k == 0 else (c[-1], c[-1 - m])
            d = r - q; d = d / max(1e-6, np.hypot(*d)); nrm = np.array([-d[1], d[0]])
            w = float(half_w[i][k]); A += w * np.outer(nrm, nrm); bb += w * nrm * (nrm @ q); org.append(q)
        o = np.mean(org, 0); x = np.linalg.solve(A, bb + 0.15 * o)
        d = x - o; L = float(np.hypot(*d)); pos[n] = o + d * min(1.0, 4.0 / max(L, 1e-6))
    for i, e in enumerate(edges):
        c = centre[i]; s = arclen(c); L = s[-1]; R = min(12.0, 0.45 * L)
        for n, k in ((e.a, 0), (e.b, -1)):
            f = np.clip(1 - (s if k == 0 else L - s) / max(R, 0.1), 0, 1); f = f * f * (3 - 2 * f)
            c = c + (pos[n] - c[k]) * f[:, None]
        centre[i] = c
    for n, lst in ends.items():
        if len(lst) == 2 and lst[0][0] != lst[1][0]:
            m = (half_w[lst[0][0]][lst[0][1]] + half_w[lst[1][0]][lst[1][1]]) / 2
            for i, k in lst:
                s = arclen(centre[i]); f = np.clip(1 - (s if k == 0 else s[-1] - s) / min(9.0, 0.6 * s[-1] + 0.1), 0, 1)
                half_w[i] = half_w[i] + (m - half_w[i][k]) * f
    return pos


def measured_kerbs(edges, centre, straight, half):
    """Offset both kerbs from a surveyed chord. Blend into the inferred road outside the measured interval."""
    fixes = json.loads((REPO / "tools/map/fixes.json").read_text())
    by_nodes = {(e.a, e.b): i for i, e in enumerate(edges)}
    for obs in fixes["kerbs"]:
        i = by_nodes.get(tuple(obs["nodes"]))
        if i is None: continue  # outside a sample bake
        a, b = np.asarray(obs["chord"])
        if np.max(np.linalg.norm(centre[i][[0, -1]] - [a, b], axis=1)) > 1:
            raise ValueError(f"Recheck the measured kerbs on {obs['street']} after moving its junctions")
        along = (b - a) / np.linalg.norm(b - a)
        right = np.array([-along[1], along[0]])
        s, left, outer = np.asarray(obs["profile"]).T
        t = (centre[i] - a) @ along
        weight = np.clip(1 - np.maximum(s[0] - t, t - s[-1]) / 10, 0, 1)
        weight = weight**2 * (3 - 2 * weight)
        weight[[0, -1]] = 0
        half[i] += weight * (np.interp(t, s, (outer - left) / 2) - half[i])
        mid = np.interp(t, s, (outer + left) / 2)
        for c in (centre[i], straight[i]):
            c += (weight * (mid - (c - a) @ right))[:, None] * right


def ribbon(c, hw):
    """The strip a road covers, as one polygon."""
    n = right_normals(c)
    g = Polygon(np.concatenate([c - n * hw[:, None], (c + n * hw[:, None])[::-1]]))
    if g.is_valid: return g
    q = [Polygon([c[k] - n[k] * hw[k], c[k + 1] - n[k + 1] * hw[k + 1], c[k + 1] + n[k + 1] * hw[k + 1], c[k] + n[k] * hw[k]]) for k in range(len(c) - 1)]
    return shapely.union_all([x if x.is_valid else x.buffer(0) for x in q] + [Point(c[k]).buffer(hw[k], quad_segs=6) for k in range(1, len(c) - 1)])


def kerb_returns(edges, pos, rib, blds, kerb_lines):
    """Round the inside corner between every pair of roads that meet, with the largest radius the buildings and real kerbs allow."""
    at = defaultdict(list)
    for i, e in enumerate(edges): at[e.a].append(i); at[e.b].append(i)
    global _job
    _job = (edges, pos, rib, blds, kerb_lines, at); todo = [n for n, ids in at.items() if len(ids) >= 3]; parts = [todo[k::48] for k in range(48)]
    if len(todo) < 1500: return [q for p in parts for q in _corners(p)]
    return [q for l in side_by_side(_corners, parts) for q in l]


_job = _trees = None
def _corners(nodes):
    global _trees
    edges, pos, rib, blds, kerb_lines, at = _job
    if _trees is None: _trees = (STRtree(rib), STRtree(blds) if blds else None, STRtree(kerb_lines) if kerb_lines else None)
    tree, bt, kt = _trees; out = []
    for n in nodes:
        ids = at[n]
        c = Point(pos[n]); disc = c.buffer(27, quad_segs=6)
        near = tree.query(disc, predicate="intersects")
        local = shapely.intersection(shapely.union_all([rib[k] for k in near]), disc)
        big = sorted((RETURN_R[edges[i].cls] for i in ids), reverse=True); top = (big[0] + big[-1]) / 2; done, open_, rim = [], None, shapely.boundary(disc)
        zone = c.buffer(22); local = local.simplify(0.05)
        for r in [x for x in (8.5, 6.5, 5, 3.8, 2.8, 1.8) if x <= top + 0.01]:
            fill = shapely.difference(local.buffer(r, quad_segs=7).buffer(-r, quad_segs=9), local); tight = []
            for part in shapely.get_parts(fill):
                if part.geom_type != "Polygon" or part.area < 0.03 or part.area > 160 or not zone.intersects(part) or part.distance(rim) < 0.5: continue
                if open_ is not None and not any(part.intersects(o) for o in open_): continue
                if any(part.intersects(d) and part.intersection(d).area > 0.3 * part.area for d in done): continue
                bad = bt is not None and len(bt.query(part, predicate="dwithin", distance=1.15)) > 0
                if not bad and kt is not None: core = part.buffer(-0.3); bad = not core.is_empty and len(kt.query(core, predicate="intersects")) > 0
                if bad: tight.append(part)
                else: done.append(part.buffer(0.02))
            open_ = tight  # only corners that were too tight get another go with a smaller curve
            if not tight: break
        out += done
    return out


_cell = None
def near(name, area):
    t = _cell[name + "_t"]; k = t.query(area, predicate="intersects") if t is not None else []
    return [_cell[name][i] for i in k]


def finish(sq):
    """The carriageway inside one square: strips, corners and joints together, less islands and buildings, without slivers."""
    pad = sq.buffer(12); flat = near("flat", pad)
    if not flat: return Polygon()
    road = shapely.intersection(shapely.union_all(flat), pad); isl = near("islands", pad); islands = shapely.union_all(isl) if isl else Polygon()
    # Thin gaps and holes nothing on the map explains are painted, not raised.
    road = road.buffer(0.45, join_style="mitre").buffer(-0.45, join_style="mitre"); holes = [Polygon(r) for p in poly_parts(road) for r in p.interiors]
    road = shapely.union_all([road, *(h for h in holes if h.area < 30 and not h.intersects(islands))]).difference(islands)
    walls = [b.buffer(0.45, join_style="mitre") for b in near("blds", road)]
    if walls: way = near("passage", pad); w = shapely.union_all(walls); road = road.difference(w.difference(shapely.union_all(way).buffer(0.01)) if way else w)
    road = road.buffer(-0.35, join_style="mitre").buffer(0.35, join_style="mitre"); road = shapely.union_all([p for p in poly_parts(road) if p.area > 6])
    return shapely.intersection(shapely.set_precision(road.simplify(0.04), 0.01), sq, grid_size=0.01)


def run(area: str = "zone1") -> None:
    edges, centre, half_w, blds, gaps = measure(area)
    straight = [c.copy() for c in centre]  # lanes follow these: they do not swing towards the junction's middle
    pos = settle_nodes(edges, centre, half_w)
    deg = defaultdict(int)
    for e in edges: deg[e.a] += 1; deg[e.b] += 1
    for i, e in enumerate(edges):  # where one road simply becomes the next, both follow the joined line
        s = arclen(centre[i]); f = np.zeros(len(s))
        for n, d in ((e.a, s), (e.b, s[-1] - s)):
            if deg[n] == 2: f = np.maximum(f, np.clip(1.6 * (1 - d / max(1e-6, s[-1])), 0, 1))
        straight[i] = straight[i] + (centre[i] - straight[i]) * f[:, None]
    measured_kerbs(edges, centre, straight, half_w)
    bounds = view_polygon(area).buffer(200).bounds
    from .decks import level_of
    with Timer("ribbons"): rib = [ribbon(c, h) for c, h in zip(straight, half_w)]
    ground = [i for i, e in enumerate(edges) if level_of(e) == 0]
    ends = defaultdict(list)
    for i in ground: ends[edges[i].a].append(half_w[i][0]); ends[edges[i].b].append(half_w[i][-1])
    discs = [Point(pos[n]).buffer(sorted(w)[-2] if len(w) > 1 else w[0], quad_segs=10) for n, w in ends.items()]
    bpoly = [q for _, t, g in blds for q in poly_parts(g)]
    kl = [LineString(p) for _, _, p in lines(lambda t: t.get("barrier") == "kerb", bounds)]
    with Timer("kerb returns"): fil = kerb_returns([edges[i] for i in ground], pos, [rib[i] for i in ground], bpoly, kl)
    # Islands: mapped ones, and closed kerb rings that sit inside a road with no road line through them.
    lines_t = STRtree([LineString(centre[i]) for i in ground]); isl = [q for _, _, g in areas(lambda t: t.get("area:highway") == "traffic_island", bounds) for q in poly_parts(g)]
    isl += [q for _, _, g in areas(lambda t: t.get("barrier") == "kerb", bounds) for q in poly_parts(g) if q.area < 2500]
    def clear(q): core = q.buffer(-0.5); return not len(lines_t.query(core if core.area > 0 else q.centroid, predicate="intersects"))
    isl = [q for q in isl if q.area > 1.2 and clear(q)]
    # Archways: every covered street, and every street the map draws straight through a building.
    bt = STRtree(bpoly); passages = [(i, rib[i].buffer(0.25)) for i in ground if edges[i].covered]
    cen = [LineString(centre[i]) for i in ground]
    for k, b in np.stack(bt.query(cen, predicate="intersects"), 1):
        i = ground[k]
        if not edges[i].covered and cen[k].intersection(bpoly[b]).length > 0.4: g = rib[i].buffer(0.25).intersection(bpoly[b].buffer(0.8, join_style="mitre")); passages += [(i, q) for q in poly_parts(g) if q.intersects(cen[k])]
    global _cell
    _cell = dict(flat=[rib[i] for i in ground] + discs + fil, islands=isl, blds=bpoly, passage=[g for _, g in passages])
    for k in list(_cell): _cell[k + "_t"] = STRtree(_cell[k]) if _cell[k] else None
    with Timer("surfaces"): pieces = side_by_side(finish, squares(bounds)); road = joined(pieces)
    islands = shapely.union_all(isl) if isl else Polygon()
    save(f"roads_{area}", dict(passages=passages, pieces=diced(pieces, 512), edges=edges, centre=centre, straight=straight, half=half_w, pos=pos, gaps=gaps, ribbon=rib, road=polys(road), islands=islands, ground=ground))
    print(f"  carriageway {road.area / 1e6:.3f} km2, {len(fil)} kerb returns, {len(isl)} islands")


# Traffic has gone, the road has not: asphalt between kerbs with a pavement on each side, only nobody drives there.
SHARE, NARROW, WIDE = 0.37, 3.2, 9.5  # of the way from wall to wall (Oxford Street west of Orchard Street, where buses still run: 9.5 of 26 m)


# Rebuilt as a square: no kerbs, no road. The Strand by St Mary le Strand is level and buff since December 2022 (Geograph 7745720 and 7752920); its surface comes with the corrections.
SQUARES = {"Strand"}


def closed_streets(bounds):
    """Carriageways of streets that are for walking now but kept their asphalt and kerbs, which the ways for vehicles know nothing about."""
    walls = [g for _, _, g in ground_buildings(bounds)]; tree = STRtree(walls); streets = defaultdict(list)
    for _, t, p in lines(lambda t: t.get("highway") == "pedestrian" and t.get("surface") == "asphalt" and t.get("area") != "yes" and t.get("tunnel") is None and t.get("bridge") in (None, "no")
                         and (t.get("sidewalk:both") in ("separate", "yes") or t.get("sidewalk") in ("both", "separate") or t.get("was:highway") in ("primary", "secondary", "tertiary", "unclassified", "residential")), bounds):
        l = LineString(p); room = []
        for u in np.arange(min(3.0, l.length / 2), l.length, 6.0):
            a, b = (np.array(l.interpolate(v).coords[0]) for v in (max(0, u - 0.5), min(l.length, u + 0.5))); d = (b - a) / max(1e-6, np.hypot(*(b - a))); n = np.array([-d[1], d[0]]); m = (a + b) / 2; side = []
            for s in (-1, 1):
                ray = LineString([m, m + n * s * 22]); hit = [ray.intersection(walls[k]).distance(Point(m)) for k in tree.query(ray, predicate="intersects")]
                if hit: side.append(min(hit))
            if len(side) == 2 and min(side) > 1.2: room.append(sum(side))
        if t.get("name") not in SQUARES: streets[t.get("name", str(id(t)))].append((l, room))
    out = []
    for ways in streets.values():
        room = [w for _, r in ways for w in r]
        if len(room) < max(2, sum(l.length for l, _ in ways) / 6 * 0.4): continue  # a drive through a park
        half = min(WIDE, max(NARROW, SHARE * float(np.median(room)))) / 2
        g = shapely.union_all([l for l, _ in ways]).buffer(half, cap_style="flat", join_style="round").buffer(1.6).buffer(-1.6); near = tree.query(g, predicate="dwithin", distance=0.8)
        if len(near): g = g.difference(shapely.union_all([walls[k] for k in near]).buffer(0.8))
        out += [q for q in poly_parts(polys(g.buffer(-0.7).buffer(0.7))) if q.area > 12]
    return out
