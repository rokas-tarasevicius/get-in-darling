"""Heights of every road, and the structures that carry roads over and under each other.

All street heights are solved together: each point wants to be where the laser saw the road, and each road wants to bend as little as
possible, through junctions too. Bridges read the top surface, streets the bare ground, and a tunnel just joins its two ends, held far
enough below the streets it crosses.
"""
from __future__ import annotations
from collections import defaultdict
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from .common import Timer, load, view_polygon
from .osm import areas, num, poly_parts, polys

PARAPET, SLAB, HEADROOM = 1.1, 1.3, 4.6


def level_of(e) -> int:
    """0 street, 1 on a bridge, -1 in an underpass or the open cut that leads to one."""
    return 1 if e.bridge else -1 if e.tunnel or getattr(e, "cut", False) else 0


def mark_cuts(edges) -> None:
    """The open ramps at each end of an underpass are not tagged. Walk out of the tunnel until the road meets another one."""
    at = defaultdict(list)
    for i, e in enumerate(edges): e.cut = e.layer < 0 and not e.tunnel and not e.bridge; at[e.a].append(i); at[e.b].append(i)
    todo = [n for e in edges if e.tunnel or e.cut for n in (e.a, e.b)]
    while todo:
        n = todo.pop(); free = [i for i in at[n] if not edges[i].tunnel and not edges[i].cut]
        if len(at[n]) != 2 or len(free) != 1 or edges[free[0]].bridge: continue
        e = edges[free[0]]; e.cut = True; todo.append(e.b if e.a == n else e.a)


def _stations(edges, C):
    """Number every point once: junctions are shared, everything between them belongs to its edge."""
    node, idx, n = {}, [], 0
    for e in edges:
        for k in (e.a, e.b):
            if k not in node: node[k] = n; n += 1
    for e, c in zip(edges, C): m = len(c) - 2; idx.append(np.r_[node[e.a], n + np.arange(m), node[e.b]].astype(np.int64)); n += m
    return node, idx, n


def solve(edges, C, idx, n, z, w, stiff=20.0):
    """Minimise distance to the readings plus bending. Returns a height per point."""
    from scipy.sparse import coo_matrix, diags
    from scipy.sparse.linalg import spsolve
    R, K, V, r = [], [], [], 0
    def bend(a, b, c, h1, h2, lam):
        nonlocal r
        m = len(a)
        if not m: return
        q = np.sqrt(lam) * h1 * h2; h1, h2 = np.maximum(h1, 0.3), np.maximum(h2, 0.3); q = np.sqrt(lam) * ((h1 + h2) / 2) ** 2 * (3.0 / ((h1 + h2) / 2)) ** 0.5
        row = r + np.arange(m); R.extend([row] * 3); K.extend([a, b, c]); V.extend([q * 2 / (h1 * (h1 + h2)), -q * 2 / (h1 * h2), q * 2 / (h2 * (h1 + h2))]); r += m
    arms = defaultdict(list); H = [np.hypot(*np.diff(c, axis=0).T) for c in C]
    for i, e in enumerate(edges):
        k, h = idx[i], H[i]; lam = stiff * (3.0 if e.bridge else 1.0); bend(k[:-2], k[1:-1], k[2:], h[:-1], h[1:], np.full(len(k) - 2, lam) if len(k) > 2 else np.zeros(0))
        if len(k) > 1: arms[e.a].append((k[1], h[0], C[i][1] - C[i][0])); arms[e.b].append((k[-2], h[-1], C[i][-2] - C[i][-1]))
    a, b, c, h1, h2 = [], [], [], [], []
    from itertools import combinations
    centre = {}
    for i, e in enumerate(edges): centre[e.a], centre[e.b] = idx[i][0], idx[i][-1]
    for nd, l in arms.items():
        for (p, hp, dp), (q, hq, dq) in combinations(l, 2):
            if dp @ dq < -0.7 * np.hypot(*dp) * np.hypot(*dq): a.append(p); b.append(centre[nd]); c.append(q); h1.append(hp); h2.append(hq)
    if a: bend(np.array(a), np.array(b), np.array(c), np.array(h1), np.array(h2), np.full(len(a), stiff))
    D = coo_matrix((np.concatenate(V), (np.concatenate(R), np.concatenate(K))), shape=(r, n)).tocsr()
    s = np.concatenate([np.stack([k[:-1], k[1:]], 1) for k in idx]); m = len(s); T = coo_matrix((np.r_[np.full(m, 0.02), np.full(m, -0.02)], (np.r_[np.arange(m), np.arange(m)], np.r_[s[:, 0], s[:, 1]])), shape=(m, n)).tocsr()
    return spsolve((D.T @ D + T.T @ T + diags(w + 1e-9)).tocsc(), w * z)


class Laser:
    """Both height maps, asked for by position."""
    def __init__(self, b):
        from .heights import mosaic
        self.x0, self.z0 = int(b[0]) - 2, int(b[1]) - 2; x1, z1 = int(b[2]) + 3, int(b[3]) + 3; self.dtm, self.dsm = mosaic("dtm", self.x0, self.z0, x1, z1), mosaic("dsm_last", self.x0, self.z0, x1, z1)

    def __call__(self, a, x, z):
        r = np.clip((np.asarray(z) - self.z0).astype(int), 0, a.shape[0] - 1); c = np.clip((np.asarray(x) - self.x0).astype(int), 0, a.shape[1] - 1); return a[r, c]


def overhead(b):
    """Everything on the map that hangs over a street: bridges of any kind, and buildings."""
    from .osm import lines
    out = [q for _, t, g in areas(lambda t: t.get("man_made") == "bridge" or "building" in t and t["building"] != "no", b) for q in poly_parts(g)]
    return out + [LineString(p).buffer(3.5 if "railway" in t else 5.0 if t.get("highway") in ("trunk", "primary", "motorway") else 2.5, cap_style="flat") for _, t, p in lines(lambda t: t.get("bridge") not in (None, "no") and ("railway" in t or "highway" in t), b)]


def street_profiles(area, R, laser):
    """A height for every point of every centre line, from the laser readings across the width of the road."""
    from .carriageway import right_normals
    E, C, H = R["edges"], R["centre"], R["half"]; node, idx, n = _stations(E, C); low, high, across, table = np.full(n, np.nan), np.full(n, np.nan), np.full((n, 5), np.nan), np.zeros(n, bool); kind = np.zeros(n, int); cover = np.zeros(n, bool)
    P, N, W, K = np.concatenate(C), np.concatenate([right_normals(c) for c in C]), np.concatenate(H), np.concatenate(idx); f = np.array([-0.7, -0.35, 0, 0.35, 0.7])
    x, z = P[:, :1] + N[:, :1] * W[:, None] * f, P[:, 1:] + N[:, 1:] * W[:, None] * f; g, s = np.sort(laser(laser.dtm, x, z), 1), np.sort(laser(laser.dsm, x, z), 1); every, level_top = g, (s[:, 2] - s[:, 0] < 0.35); g, s = g[:, 2], s[:, 1]
    lev = np.concatenate([np.full(len(k), level_of(e)) for k, e in zip(idx, E)]); cov = np.concatenate([np.full(len(k), e.covered or e.tunnel) for k, e in zip(idx, E)])
    order = np.argsort(lev == 0, kind="stable")  # where a street meets a bridge the street's own reading wins
    low[K[order]], high[K[order]], kind[K[order]], cover[K[order]] = g[order], s[order], lev[order], cov[order]; across[K[order]], table[K[order]] = every[order], level_top[order]
    # Streets on vaults, like those round London Bridge station, are real ground to anyone on them, but the bare-ground reading has had them
    # removed. The sign is a flat top a storey up, kerb to kerb, that the street runs on to without a step at either end. Site cabins and
    # canopies are flat as well, but they begin and end with a jump. Nothing under a mapped bridge or building counts.
    at = np.zeros((n, 2)); at[K] = P; roofs = overhead(view_polygon(area).buffer(300).bounds); tree = STRtree(roofs); above = np.zeros(n, bool); above[np.unique(tree.query(shapely.points(at), predicate="intersects")[0])] = True
    raised = (kind == 0) & ~cover & ~above & table & (high - low > 1.0) & (high - low < 14); long = np.zeros(n, bool)
    u, v = np.concatenate([k[:-1] for k in idx]), np.concatenate([k[1:] for k in idx]); both = raised[u] & raised[v]; group = connected_components(coo_matrix((np.ones(int(both.sum())), (u[both], v[both])), shape=(n, n)), directed=False)[1]
    size = np.bincount(group, weights=raised, minlength=n); edge = raised[u] != raised[v]; a, b = np.where(raised[u], u, v)[edge], np.where(raised[u], v, u)[edge]; k = ~above[b] & ~cover[b]; a, b = a[k], b[k]; step = np.nan_to_num(np.abs(high[a] - high[b]), nan=9.0)
    ends_, jumps = np.bincount(group[a], minlength=n), np.bincount(group[a], weights=step > 0.7, minlength=n); long = raised & (size[group] >= 4) & (jumps[group] == 0)
    every_low = low; low = np.where(long, high, low); across[long] = high[long, None]
    say = {}
    for e, k in zip(E, idx):
        m = int(long[k].sum())
        if m: q = say.setdefault(e.name or e.cls, [0, at[k[long[k]][0]], float(np.median((high - np.nan_to_num(every_low))[k[long[k]]]))]); q[0] += m * 3
    print(f"    {int(long.sum()) * 3} m of street stands on vaults: " + ", ".join(f"{a} {m} m (+{d:.1f}, E{x + 530000:.0f} N{180000 - z:.0f})" for a, (m, (x, z), d) in sorted(say.items(), key=lambda v: -v[1][0])[:40]))
    z0 = np.where(kind == 1, high, low); w = np.where(np.isfinite(z0), 1.0, 0.0); gap = np.nan_to_num(high - low); odd = (kind == 0) & (gap > 0.45)
    # Inside a tunnel the bare ground is the street above: aim a storey and a bit below it. Where the two readings differ, the laser
    # has seen the floor under a short bridge, and the floor is what we want.
    deep = cover & (kind == -1); z0 = np.where(deep, np.where(gap > 3.5, low, low - 6.2), z0); w[odd] = 0.02; w[cover] = np.where(kind[cover] == -1, 0.02, 0.01); z0 = np.nan_to_num(z0); base = w.copy(); y = solve(E, C, idx, n, z0, w)
    # Something stands over the road or the ground was cut away under it: believe whichever reading fits the street either side.
    d0, d1 = np.abs(low - y), np.abs(high - y); use_high = odd & (d1 < d0) & (d1 < 0.8); fits = odd & ~use_high & (d0 < 0.8); z0 = np.where(use_high, np.nan_to_num(high), z0); base[use_high | fits] = 0.6
    ramp = (kind == 0) & (np.nanmax(across, 1) - np.nanmin(across, 1) > 0.45) & ~use_high & ~cover
    for c in (0.8, 0.45, 0.3, 0.25):
        # A car-park ramp or a basement beside the road: of the readings across it, take the one that fits the street.
        pick = np.nanargmin(np.abs(np.where(np.isfinite(across[ramp]), across[ramp], 1e6) - y[ramp][:, None]), 1); z0[ramp] = across[ramp][np.arange(len(pick)), pick]
        r = np.abs(z0 - y); w = np.where(deep, base, base * np.clip(1 - (r / c) ** 2, 0, 1) ** 2 + base * 1e-4); y = solve(E, C, idx, n, z0, w)
    return y, idx, base, z0


class Deck:
    """One bridge or underpass: its outline, its roadway and its height at any point."""
    def __init__(self, kind, ids, edges, C, S, Y, half, terr, joins):
        self.kind, self.ids, self.terr = kind, ids, terr; self.line = [(C[i], S[i], Y[i], half[i]) for i in ids]; self.ends = joins  # [(edge, distance along it where it meets a street)]

    def height(self, x, z):
        x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)); num_, den = np.zeros(len(x)), np.zeros(len(x))
        for i, (c, s, y, _) in zip(self.ids, self.line):
            a, d = c[:-1], np.diff(c, axis=0); L2 = np.maximum((d ** 2).sum(1), 1e-9); t = np.clip(((x[:, None] - a[:, 0]) * d[:, 0] + (z[:, None] - a[:, 1]) * d[:, 1]) / L2, 0, 1); q = (x[:, None] - a[:, 0] - t * d[:, 0]) ** 2 + (z[:, None] - a[:, 1] - t * d[:, 1]) ** 2; k = q.argmin(1); m = np.arange(len(x)); at = s[k] + t[m, k] * np.sqrt(L2[k]); w = 1 / (q[m, k] + 0.05) ** 2
            h = np.interp(at, s, y)
            for j, e in self.ends:
                if j != i: continue
                # Match the crossfall at the join, not the ground falling away
                # beneath the span. Blend each arm before weighting them. A
                # short arm ending next to a long one must not pull it down.
                f = np.clip(1 - np.abs(at - e) / 10, 0, 1)
                if not f.any(): continue
                r = 0 if e == 0 else -1
                u = d[r] / np.sqrt(L2[r])
                along = (x - c[r, 0]) * u[0] + (z - c[r, 1]) * u[1]
                h += (self.terr(x - along * u[0], z - along * u[1]) - y[r]) * f * f * (3 - 2 * f)
            num_ += w * h; den += w
        return num_ / den


def approaches(decks):
    """Paved ends of bridges where a street-level post or river wall can foul the deck."""
    ends = []
    for d in decks:
        if d.kind != "bridge": continue
        for i, e in d.ends:
            c, _, _, h = d.line[d.ids.index(i)]
            j = 0 if e == 0 else -1
            ends.append(d.road.intersection(Point(c[j]).buffer(max(16, h[j] + 8))))
    return [p for p in ends if not p.is_empty]


def build(area, R, terr, Y, S, laser):
    """Group the raised and sunken roads into structures and give each its outline."""
    from .carriageway import ribbon
    E, C, H = R["edges"], R["centre"], R["half"]; lev = [level_of(e) for e in E]; at = defaultdict(list)
    for i, e in enumerate(E): at[e.a].append(i); at[e.b].append(i)
    left, out = {i for i, l in enumerate(lev) if l}, []; b = view_polygon(area).buffer(200).bounds
    plans = [q for _, t, g in areas(lambda t: t.get("man_made") == "bridge" and (num(t.get("layer"), 1) or 1) > 0, b) for q in poly_parts(g)]; pt = STRtree(plans) if plans else None
    groups = []
    while left:
        i = left.pop(); ids, todo = [i], [i]
        while todo:
            e = E[todo.pop()]
            for n in (e.a, e.b):
                for j in at[n]:
                    if j in left and lev[j] == lev[i]: left.discard(j); ids.append(j); todo.append(j)
        groups.append(ids)

    def plan(ids):
        """Outline of a bridge: as mapped where it is mapped, otherwise the roadway and a pavement each side."""
        wide = shapely.union_all([ribbon(C[j], H[j] + 9) for j in ids]); body = shapely.union_all([ribbon(C[j], H[j] + (0.8 if E[j].cls == "service" else 1.0)) for j in ids]); side = shapely.union_all([ribbon(C[j], H[j] + (1.2 if E[j].cls == "service" or E[j].link else 2.4)) for j in ids])
        own = [plans[k] for k in pt.query(body, predicate="intersects")] if pt is not None else []; own = [p for p in own if p.intersection(body).area > 0.35 * min(p.area, body.area)]
        p = shapely.union_all(own).intersection(wide) if own else MultiPolygon(); return shapely.union_all([body, p]) if p.area > 0.75 * body.area else side
    hole = lambda ids: shapely.union_all([ribbon(C[j], H[j] + 0.5) for j in ids])
    # Two carriageways of one bridge are one deck: join groups that lie over each other at the same height.
    up = list(range(len(groups))); shapes = {k: plan(groups[k]) if lev[groups[k][0]] > 0 else hole(groups[k]) for k in up}; mid = {k: float(np.median(np.concatenate([Y[j] for j in groups[k]]))) for k in up}; root = {k: k for k in up}
    def find(k):
        while root[k] != k: k = root[k]
        return k
    tree = STRtree([shapes[k] for k in up]) if up else None
    for a_, b_ in np.stack(tree.query([shapes[k] for k in up], predicate="intersects"), 1) if up else []:
        k, m = up[a_], up[b_]
        if k < m and lev[groups[k][0]] * lev[groups[m][0]] < 0: continue
        if k < m and abs(mid[k] - mid[m]) < (2.5 if lev[groups[k][0]] > 0 else 4.0) and shapes[k].intersection(shapes[m]).area > (0.06 * min(shapes[k].area, shapes[m].area) if lev[groups[k][0]] > 0 else 1.5): root[find(m)] = find(k)
    merged = defaultdict(list)
    for k in up: merged[find(k)] += groups[k]
    groups = list(merged.values())
    for ids in groups:
        i = ids[0]; joins = [(j, 0.0 if n == E[j].a else float(S[j][-1])) for j in ids for n in {E[j].a, E[j].b} if any(lev[k] == 0 for k in at[n])]
        d = Deck("bridge" if lev[i] > 0 else "under", ids, E, C, S, Y, H, terr, joins)
        shape = plan(ids) if d.kind == "bridge" else hole(ids)
        shape = polys(shape.buffer(0.4, join_style="mitre").buffer(-0.4, join_style="mitre").simplify(0.05)); d.shape = shapely.union_all([p for p in poly_parts(shape)]); d.road = polys(shapely.union_all([ribbon(C[j], H[j]) for j in ids]).buffer(0.15).buffer(-0.15).simplify(0.03).intersection(d.shape))
        # Open to the sky where an underpass has not gone under anything yet.
        d.open = polys(shapely.union_all([ribbon(C[j], H[j] + 0.5) for j in ids if getattr(E[j], "cut", False)] or [MultiPolygon()]).intersection(d.shape)) if d.kind == "under" else MultiPolygon(); out.append(d)
    return out


def heights(area, R, terr, y, idx):
    """Final height along every road: the street surface at street level, the solved line on structures, meeting exactly at the joins."""
    from .carriageway import arclen
    E, C = R["edges"], R["centre"]; S = [arclen(c) for c in C]; at = defaultdict(list); Y = []
    for i, e in enumerate(E): at[e.a].append(i); at[e.b].append(i)
    street = {n for n, l in at.items() if any(level_of(E[i]) == 0 for i in l)}
    for i, e in enumerate(E):
        if level_of(e) == 0: Y.append(terr(C[i][:, 0], C[i][:, 1])); continue
        v = y[idx[i]].copy(); s = S[i]; reach = max(4.0, min(18.0, 0.45 * s[-1]))
        for n, k, d in ((e.a, 0, s), (e.b, -1, s[-1] - s)):
            if n in street: f = np.clip(1 - d / reach, 0, 1); v += (float(terr(*C[i][k])) - y[idx[i][k]]) * f * f * (3 - 2 * f)
        Y.append(v)
    return S, Y
