"""Small bakes: the streets round one junction, baked again with its corrections by the very steps that bake the whole map, and then set into the finished map.

`Base` holds the finished bake in memory. `small()` cuts a neighbourhood out of it, runs the lanes and street steps on that with the corrections of
`edits.py` switched on, and returns a patch: everything that came out different, in the numbering of the whole map. `apply()` sets patches into the
finished steps before the tiles and the sim are written (corrections.py). Without corrections a patch is empty; tests/map/test_junctions.py holds it to that.
"""
from __future__ import annotations
import contextlib
import copy
import io
import math
import os
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from . import common, edits
from . import osm as osm_
from .carriageway import Caster, arclen, gauss, ribbon, right_normals
from .decks import level_of
from .osm import poly_parts, polys

PAINT = ("signal", "signal-ped", "belisha")          # posts that come with the lanes and crossings
WHOLE = {"zebra", "stop", "giveway", "box", "arrow", "text", "studs", "zigzag"}  # marks that are taken or left, never cut
near_ = lambda a, b, t=0.02: len(a) == len(b) and bool(np.all(np.abs(np.asarray(a) - np.asarray(b)) < t))


class Base:
    def __init__(self, area="zone1"):
        load = common.load; self.area = area
        self.G, self.R, self.F, self.T, self.B, self.J, self.street = (load(f"{k}_{area}") for k in ("graph", "roads", "surface", "terrain", "buildings", "junctions", "street"))
        self.o = osm_.osm(); self.E = self.G["edges"]; self.at = defaultdict(list)
        for i, e in enumerate(self.E): self.at[e.a].append((i, 0)); self.at[e.b].append((i, 1))
        self.node_group = self.G["node_signal"]; self.by_lane = defaultdict(list); self.links_at = defaultdict(list)
        for k, l in enumerate(self.G["lanes"]): self.by_lane[l["edge"], l["dir"]].append(k)
        for k in self.G["links"]: self.links_at[k["node"]].append(k)
        self.cross_at = defaultdict(list)
        for c in self.G["crossings"]: self.cross_at[c["edge"]].append(c)
        self.arch_at = defaultdict(list)
        for i, g in self.G["arches"]: self.arch_at[i].append(g)
        self.lines = STRtree([LineString(c) for c in self.G["C"]])
        self.raw, self.done = STRtree(self.R["pieces"]), STRtree(self.F["pieces"])
        self.isl0, self.isl1 = poly_parts(self.R["islands"]), poly_parts(self.F["islands"]); self.isl0_t, self.isl1_t = STRtree(self.isl0), STRtree(self.isl1)
        self.houses = STRtree([b["poly"] for b in self.B]); S = self.street
        self.marks = STRtree([LineString(m["pts"][:, [0, 2]]) for m in S["marks"]])
        xy = lambda l: np.array([[p["x"], p["z"]] for p in l]).reshape(-1, 2); self.pxy, self.parkxy, self.txy = xy(S["props"]), xy(S["parked"]), xy(S["trees"]); self.sxy = np.array([[s[1], s[2]] for s in S["solids"]]).reshape(-1, 2); self.lxy = xy(S["lamps"])
        self.over = {k: (v, STRtree([g for g, _ in v]) if v else None) for k, v in S["overlays"].items()}
        o = self.o; at = lambda refs: np.searchsorted(o["nid"], refs); ids, b = [], []
        for w, (refs, t) in o["ways"].items():
            k = at(refs); k = k[(k < len(o["nid"]))]
            if len(k): p = o["xz"][k]; ids.append(w); b.append((p[:, 0].min(), p[:, 1].min(), p[:, 0].max(), p[:, 1].max()))
        self.way_ids, self.way_box = np.array(ids), np.array(b); self.rel_of, self.rel_at = defaultdict(set), defaultdict(set)
        for r, (mem, t) in o["rels"].items():
            for ty, ref, _ in mem: (self.rel_of if ty == "w" else self.rel_at)[ref].add(r)
        self.tag_nodes = np.array(sorted(o["node_tags"])); k = at(self.tag_nodes); k = np.minimum(k, len(o["nid"]) - 1); ok = o["nid"][k] == self.tag_nodes; self.tag_nodes, self.tag_xy = self.tag_nodes[ok], o["xz"][k[ok]]
        from .heights import Terrain
        self.ground = Terrain(self.T["x0"], self.T["z0"], self.T["h"])
        self.made = os.path.getmtime(common.WORK / f"tiles_{area}.pkl")

    def cut_osm(self, b):
        """The map around one place."""
        o, w = self.o, self.way_box; m = (w[:, 2] > b[0]) & (w[:, 0] < b[2]) & (w[:, 3] > b[1]) & (w[:, 1] < b[3]); ways = {int(i): o["ways"][int(i)] for i in self.way_ids[m]}
        q = self.tag_xy; t = (q[:, 0] > b[0]) & (q[:, 0] < b[2]) & (q[:, 1] > b[1]) & (q[:, 1] < b[3]); nodes = self.tag_nodes[t].tolist(); rels = set()
        for i in ways: rels |= self.rel_of.get(i, set())
        for n in nodes: rels |= self.rel_at.get(n, set())
        rels = {r: o["rels"][r] for r in rels if o["rels"][r][1].get("boundary") != "administrative"}
        for mem, t in rels.values():
            if t.get("type") == "multipolygon": ways.update({r: o["ways"][r] for ty, r, _ in mem if ty == "w" and r in o["ways"]})
        return {**o, "ways": ways, "rels": rels, "node_tags": {n: o["node_tags"][n] for n in nodes}}

    def other(self, i, n): e = self.E[i]; return e.b if e.a == n else e.a


def neighbourhood(base, nodes):
    """(edges to bake, edges and nodes whose result can be trusted)."""
    core = set(nodes); todo = list(nodes)
    while todo:  # lights that work together stay together
        n = todo.pop(); g = base.node_group.get(n)
        for m in base.G["signals"][g]["nodes"] if g is not None and not base.G["signals"][g]["mid"] else ():
            if m not in core: core.add(m); todo.append(m)
    e1 = {i for n in core for i, _ in base.at[n]}; n1 = {n for i in e1 for n in (base.E[i].a, base.E[i].b)}; e2 = {i for n in n1 for i, _ in base.at[n]}; n2 = {n for i in e2 for n in (base.E[i].a, base.E[i].b)}
    n2 |= {m for n in n2 if n in base.node_group for m in base.G["signals"][base.node_group[n]]["nodes"]}; e3 = {i for n in n2 for i, _ in base.at[n]}
    zone = shapely.union_all([LineString(base.G["C"][i]).buffer(30, quad_segs=2) for i in e1]); beside = set(base.lines.query(zone, predicate="intersects").tolist())
    return sorted(e1 | e2 | e3 | beside), e1 | e2, n1


def reshape(R, shapes):
    """New kerbs. `shapes` is a list of (kind, geometry): road and pave are areas, island a raised one, tarmac takes islands away, kerb is a line."""
    pieces = shapely.union_all(R["pieces"]); isl = polys(R["islands"]); old = pieces; full = lambda: polys(pieces.union(isl))
    lines = [g for kind, g in shapes if kind == "arm"]
    for kind, g in shapes:
        if kind == "kerb":
            if along_island(g, isl, pieces):  # the edge of an island moves; what lies beyond the island stays as it is
                a, b = sides(pieces, g)
                if a is None: continue
                far = 0.3 + max(isl.distance(Point(q)) for q in shapely.get_coordinates(g.segmentize(1.0))); add = [p for p in poly_parts(a.intersection(isl)) if p.distance(g) < 0.35]; cut = [p for p in poly_parts(b.intersection(pieces).intersection(isl.buffer(far))) if p.distance(g) < 0.35]
                add, cut = shapely.union_all(add or [Polygon()]), shapely.union_all(cut or [Polygon()]); isl = polys(isl.difference(add).union(cut)); pieces = polys(pieces.union(add).difference(cut)); continue
            w = full(); g = led_in(g, w); a, b = sides(w, g)
            if a is None: continue
            add = [p for p in poly_parts(a.difference(w)) if p.distance(g) < 0.35]; cut = [p for p in poly_parts(b.intersection(w)) if p.distance(g) < 0.35]
            pieces = polys(pieces.union(shapely.union_all(add)) if add else pieces); gone = shapely.union_all(cut) if cut else Polygon(); pieces = polys(pieces.difference(gone)); isl = polys(isl.difference(gone))
        elif kind == "road": pieces = polys(pieces.union(g.difference(isl)))
        elif kind == "pave": pieces = polys(pieces.difference(g)); isl = polys(isl.difference(g))
        elif kind == "island": pieces = polys(pieces.difference(g)); isl = polys(isl.union(g))
        elif kind == "arm": i = next((k for k, e in enumerate(R["edges"]) if e.gid == g[0]), None); pieces = polys(pieces.union(lay_arm(R, i, g[1], g[2]).difference(isl))) if i is not None else pieces
        elif kind == "tarmac": gone = shapely.union_all([p for p in poly_parts(isl) if p.intersects(g)] or [Polygon()]); isl = polys(isl.difference(gone)); pieces = polys(pieces.union(gone))
    if shapes:  # small steps are smoothed away where somebody has drawn something. The rest of the cut-out stays to the last digit: what differs there would be taken for a correction, and the road of a street that this bake does not hold goes narrow
        near = shapely.union_all([pieces.symmetric_difference(old).buffer(4), *(LineString(g[1]).buffer(g[2] / 2 + 4) if kind == "arm" else g.buffer(4) for kind, g in shapes)]); raw = pieces
        pieces = polys(shapely.set_precision(pieces.buffer(0.15, join_style="mitre").buffer(-0.3, join_style="mitre").buffer(0.15, join_style="mitre").simplify(0.03), 0.01))
        pieces = polys(shapely.set_precision(polys(pieces.intersection(near)).union(polys(raw.difference(near.buffer(-0.03)))), 0.01))
    changed = polys(pieces.symmetric_difference(old).buffer(-0.05).buffer(0.05)); R["pieces"] = poly_parts(pieces); R["road"] = pieces; R["islands"] = isl
    seen_ = [g for kind, g in shapes if kind == "kerb"], [g for kind, g in shapes if kind == "island"]
    if lines: changed = polys(changed.union(shapely.union_all([LineString(g[1]).buffer(g[2] / 2 + 1) for g in lines])))
    if changed.is_empty and not seen_[0]: return changed
    laid = {g[0] for g in lines}
    # The lanes follow the kerbs: every road beside a kerb that has moved is measured again across its width.
    rim = lambda g: Caster([np.asarray(r.coords) for p in poly_parts(g) for r in (p.exterior, *p.interiors)]); was, now = rim(old), rim(pieces); zone = changed.buffer(0.5); shapely.prepare(zone); ground = pieces.union(isl)
    for i, e in enumerate(R["edges"]):
        c, h = R["straight"][i], R["half"][i]
        if level_of(e) or e.gid in laid or measured(R, i, ground, *seen_) or not ribbon(c, h + 6).intersects(zone): continue
        n = right_normals(c); mid = np.zeros(len(c)); wide = np.zeros(len(c)); s = arclen(c); inside = shapely.contains_xy(old.buffer(0.1), c[:, 0], c[:, 1]) & shapely.contains_xy(pieces.buffer(0.1), c[:, 0], c[:, 1])
        for sg in (1, -1):
            a, _ = was.cast(c, sg * n, 16); b, _ = now.cast(c, sg * n, 16); ok = inside & np.isfinite(a) & np.isfinite(b) & (np.abs(a - h) < 3.5) & (np.abs(a - b) > 0.08); d = np.where(ok, np.clip(b - a, -6, 8), 0.0)
            if e.cls != "service": d = np.maximum(d, 1.35 - h)
            mid += sg * d / 2; wide += d / 2
        for k in np.nonzero(shapely.contains_xy(old.buffer(0.1), c[:, 0], c[:, 1]) & ~shapely.contains_xy(pieces.buffer(0.1), c[:, 0], c[:, 1]))[0]:  # a narrow street that has moved by more than half its width: its old middle is pavement now
            best = None
            for q in shapely.get_parts(LineString([c[k] - n[k] * 9, c[k] + n[k] * 9]).intersection(pieces)):
                if q.geom_type != "LineString" or q.is_empty: continue
                t = sorted(float((np.asarray(v) - c[k]) @ n[k]) for v in (q.coords[0], q.coords[-1])); gap = min(abs(t[0]), abs(t[1]))
                if t[1] - t[0] > 2.4 and gap < 4 and (best is None or gap < best[0]): best = gap, t
            if best is None: continue
            t0, t1 = best[1]; w = min((t1 - t0) / 2, h[k] + 1.5); mid[k] = t0 + w if abs(t0) < abs(t1) else t1 - w; wide[k] = w - h[k]
        if not np.abs(np.r_[mid, wide]).any(): continue
        mid, wide = gauss(s, mid, 2.5), gauss(s, wide, 2.5)
        for name in ("straight", "centre"): R[name][i] = R[name][i] + right_normals(R[name][i]) * mid[:, None]
        R["half"][i] = np.maximum(h + wide, 1.35); R["ribbon"][i] = ribbon(R["straight"][i], R["half"][i])
    knit(R); return changed


def measured(R, i, road, kerbs, islands):
    """Where somebody has shown a kerb or a refuge, the street is measured afresh from kerb to kerb: its middle there is the middle between them, whatever the map thought.
    Beyond the last such place it goes back to the old line. False where there is too little to go by."""
    c, h, e = R["straight"][i], R["half"][i], R["edges"][i]; s = arclen(c); n = right_normals(c); L = s[-1]
    if not kerbs and not islands or e.cls == "service" or L < 8: return False
    K, I = shapely.union_all(kerbs or [Point(1e7, 1e7)]), shapely.union_all(islands or [Point(1e7, 1e7)]); me = LineString(c)
    if min(me.distance(K) - h.max() - 4, me.distance(I) - h.max()) > 0: return False
    others = shapely.union_all([LineString(R["straight"][j]) for j, o in enumerate(R["edges"]) if j != i and o.cls not in ("service", "pedestrian") and level_of(o) == level_of(e)] or [Point(1e7, 1e7)]); at, off, wide, still = [], [], [], []
    for v in np.arange(1.0, L - 1.0, 1.0):
        q, m = np.array([np.interp(v, s, c[:, 0]), np.interp(v, s, c[:, 1])]), np.array([np.interp(v, s, n[:, 0]), np.interp(v, s, n[:, 1])]); best = None
        for part in shapely.get_parts(LineString([q - m * 16, q + m * 16]).intersection(road)):
            if part.geom_type != "LineString" or part.is_empty: continue
            t = sorted(float((np.asarray(w) - q) @ m) for w in (part.coords[0], part.coords[-1])); gap = max(0.0, t[0], -t[1])
            if best is None or gap < best[0]: best = gap, t
        if best is None or best[0] > 3 or not 2.6 < best[1][1] - best[1][0] < 27 or min(16 + best[1][0], 16 - best[1][1]) < 0.1: continue
        a, b = (q + m * t for t in best[1]); cut = LineString([a, b])
        if cut.buffer(0.3, cap_style="flat").intersects(others): continue  # the mouth of a junction, or the other half of a divided road
        if min(K.distance(Point(*a)), K.distance(Point(*b))) < 0.35 or cut.distance(I) < 7 and cut.crosses(me): at.append(v); off.append((best[1][0] + best[1][1]) / 2); wide.append((best[1][1] - best[1][0]) / 2)
        else: still.append(v)  # plain street nobody has said anything about
    if len(at) < 3: return False
    at, off, wide = np.array(at), np.array(off), np.array(wide); ok = wide < 1.22 * np.percentile(wide, 30); at, off, wide = at[ok], off[ok], wide[ok]
    if len(at) < 3: return False
    f = np.interp(s, at, gauss(at, off, 2.0)); w = np.interp(s, at, gauss(at, wide, 2.0)); lo, hi = at[0], at[-1]; lo, hi = 0.0 if lo < 18 and not any(v < lo for v in still) else lo, L if L - hi < 18 and not any(v > hi for v in still) else hi; g = np.clip(1 - np.maximum(lo - s, s - hi) / 14.0, 0, 1); g = g * g * (3 - 2 * g)
    if np.abs(f * g).max() < 0.05 and np.abs((w - h) * g).max() < 0.05: return True
    for name in ("straight", "centre"): R[name][i] = R[name][i] + n * (f * g)[:, None]
    R["half"][i] = np.maximum(h + g * (w - h), 1.35); R["ribbon"][i] = ribbon(R["straight"][i], R["half"][i]); return True


def knit(R, soft=10.0):
    """Streets whose middle has moved still meet in one point. The point goes where the biggest of them runs now, when all its streets are being baked (`R["free"]`), and stays otherwise."""
    if "pos" not in R: return
    rank = {"trunk": 6, "primary": 5, "secondary": 4, "tertiary": 3, "unclassified": 2, "residential": 2, "living_street": 1}; at = defaultdict(list); free = R.get("free", ())
    for i, e in enumerate(R["edges"]): at[e.a].append((i, 0)); at[e.b].append((i, -1))
    for n, l in at.items():
        if n not in R["pos"]: continue
        p = np.asarray(R["pos"][n], float)[:2]; ends = [R["centre"][i][k] for i, k in l]
        if max(float(np.hypot(*(q - p))) for q in ends) < 0.04: continue
        if n in free: top = max(rank.get(R["edges"][i].cls, 0) for i, _ in l); p = np.mean([q for q, (i, _) in zip(ends, l) if rank.get(R["edges"][i].cls, 0) == top], 0); R["pos"][n] = type(R["pos"][n])(p) if isinstance(R["pos"][n], (tuple, list)) else p
        for i, k in l:
            c = R["centre"][i]; d = p - c[k]
            if np.hypot(*d) < 0.005: continue
            s = arclen(c); s = s if k == 0 else s[-1] - s; w = np.clip(1 - s / max(1.0, min(soft, 0.45 * s.max())), 0, 1); w = w * w * (3 - 2 * w)
            for name in ("straight", "centre"): R[name][i] = R[name][i] + w[:, None] * d
            R["ribbon"][i] = ribbon(R["straight"][i], R["half"][i])


def along_island(line, isl, pieces):
    """Does a kerb line follow the edge of an island, and not the kerb of the pavement?"""
    if isl.is_empty: return False
    p = shapely.points(shapely.get_coordinates(line.segmentize(1.0))); near, rim = shapely.distance(isl.boundary, p), shapely.distance(shapely.boundary(polys(pieces.union(isl))), p); return float(np.mean((near < 4) & (near < rim - 0.3))) > 0.6


def led_in(line, road):
    """A kerb that ends in the middle of nowhere is led back to the old one over nine metres, instead of stopping with a step."""
    p = [np.array(q) for q in line.coords]; rim = shapely.boundary(road)
    for end in (0, -1):
        e = p[end]; t = e - p[1 if end == 0 else -2]; t = t / max(1e-6, float(np.hypot(*t)))
        gap = rim.distance(Point(e)); L_ = 9.0 if gap >= 0.35 else 4.0  # one that ends a hand beside it needs no more than a few metres
        if gap < 0.04: continue
        far = Point(e + t * L_); on = None
        for l in shapely.get_parts(rim.intersection(far.buffer(6))):  # the nearest old kerb that runs the same way
            c = np.asarray(l.coords)
            for a, b in zip(c, c[1:]):
                L = float(np.hypot(*(b - a)))
                if L > 0.05 and abs(float((b - a) @ t)) / L > 0.8: s = LineString([a, b]); q = s.interpolate(s.project(far)); on = q if on is None or q.distance(far) < on.distance(far) else on
        if on is None: continue
        q = [e + t * L_ / 3 + (np.array([on.x, on.y]) - e - t * L_) * 0.2, np.array([on.x, on.y])]; p = q[::-1] + p if end == 0 else p + q
    out = LineString(p); return out if out.is_simple else line


def lay_arm(R, i, line, wide):
    """Put the middle of a carriageway where somebody has seen it, `wide` metres from kerb to kerb, and lead it back to the old line beyond. Returns the ground it covers."""
    c, h = R["straight"][i], R["half"][i]; old = LineString(c); s = arclen(c); t = sorted((float(old.project(Point(p))), k) for k, p in enumerate(line)); at = np.array([v for v, _ in t]); p = np.array([line[k] for _, k in t]); foot = np.stack([np.interp(at, s, c[:, 0]), np.interp(at, s, c[:, 1])], 1); n = right_normals(c); nn = np.stack([np.interp(at, s, n[:, 0]), np.interp(at, s, n[:, 1])], 1); d = np.interp(s, at, ((p - foot) * nn).sum(1)); L = s[-1]
    lo, hi = at[0], at[-1]; lo, hi = 0.0 if lo < 16 else lo, L if L - hi < 16 else hi  # near a junction the line goes on to it
    f = np.clip(1 - np.maximum(lo - s, s - hi) / 14.0, 0, 1); f = f * f * (3 - 2 * f)
    for name in ("straight", "centre"): R[name][i] = R[name][i] + (n * (d * f)[:, None])
    R["half"][i] = h + f * (wide / 2 - h); R["ribbon"][i] = ribbon(R["straight"][i], R["half"][i]); m = np.nonzero(f > 0.5)[0]; return polys(ribbon(R["straight"][i][m[0]:m[-1] + 1], R["half"][i][m[0]:m[-1] + 1])) if len(m) > 1 else Polygon()


def sides(road, line, reach=6.0):
    """The strips on the road's side and on the pavement's side of a kerb line."""
    line = line.simplify(0.05); strip = line.buffer(reach, cap_style="flat"); a = strip.intersection(line.buffer(reach, single_sided=True, cap_style="flat")); b = strip.difference(a)
    a, b = polys(a), polys(b)
    if a.is_empty or b.is_empty: return None, None
    slim = line.buffer(1.6, cap_style="flat"); full = lambda q: q.intersection(slim).intersection(road).area / max(0.01, q.intersection(slim).area)
    wide = lambda q: q.intersection(road).area / max(0.01, q.area); f, g = full(a) + 0.5 * wide(a), full(b) + 0.5 * wide(b)
    return (a, b) if f >= g else (b, a)


def small(base, nodes, E=None, shapes=(), force=False, also=None):
    """Bake the streets round `nodes` again. Returns (patch, view): the view is the small bake itself, for the checks.
    `also` is more ground to take along: where posts and finishes were put by hand."""
    sub, sure, sure_n = neighbourhood(base, nodes); of = {g: k for k, g in enumerate(sub)}; R0, T0 = base.R, base.T
    cs = [R0["centre"][g] for g in sub]; b = np.concatenate(cs); lo, hi = b.min(0) - 25, b.max(0) + 25; here = box(*lo, *hi)
    es = []
    for g in sub: e = copy.copy(R0["edges"][g]); f = base.E[g]; e.gid = g; e.cab, e.car, e.cab_back, e.car_back = f.cab, f.car, f.cab_back, f.car_back; es.append(e)
    clip = lambda tree, items: polys(shapely.union_all([items[k].intersection(here) for k in tree.query(here, predicate="intersects")] or [Polygon()]))
    R = dict(edges=es, centre=[c.copy() for c in cs], straight=[R0["straight"][g].copy() for g in sub], half=[R0["half"][g].copy() for g in sub], gaps=[R0["gaps"][g] for g in sub], ribbon=[R0["ribbon"][g] for g in sub],
             pos=dict(R0["pos"]), passages=[(of[i], g) for i, g in R0["passages"] if i in of], ground=[of[i] for i in R0["ground"] if i in of], pieces=poly_parts(clip(base.raw, R0["pieces"])), islands=clip(base.isl0_t, base.isl0))
    R["free"] = {n for g in sub for n in (base.E[g].a, base.E[g].b) if all(i in of for i, _ in base.at[n])}
    seen = here.buffer(-8); shapes = [(k, g) for k, g in shapes if (g[0] in of and seen.contains(LineString(g[1])) if k == "arm" else seen.contains(g))]  # what lies beyond is the business of others
    R["road"] = MultiPolygon(R["pieces"]) if len(R["pieces"]) != 1 else R["pieces"][0]; decks = []
    for d in T0["decks"]:
        if any(i in of for i in d.ids): d = copy.copy(d); here_ = [n for n, i in enumerate(d.ids) if i in of]; d.line = [d.line[n] for n in here_]; d.ends = [(of[i], e) for i, e in d.ends if i in of]; d.ids = [of[d.ids[n]] for n in here_]; decks.append(d)
    keep = (common.MEMORY, common.HERE, osm_._o, edits.NOW)
    try:
        common.MEMORY, common.HERE, osm_._o, edits.NOW = {}, here, base.cut_osm((*(lo - 60), *(hi + 60))), E
        with contextlib.redirect_stdout(io.StringIO()):
            changed = reshape(R, shapes); houses = [base.B[k] for k in base.houses.query(here, predicate="intersects")]
            common.MEMORY.update(roads_junction=R, junctions_junction=base.J, terrain_junction=dict(T0, S=[T0["S"][g] for g in sub], Y=[T0["Y"][g] for g in sub], decks=decks), buildings_junction=houses)
            from . import lanes, street
            lanes.run("junction"); G, F = common.MEMORY["graph_junction"], common.MEMORY["surface_junction"]
            st = street.Street("junction"); over = st.overlays(); st.mapped(); st.stops(); st.marks = []; st.markings(); st.props, st.solids, st.lamps = [], [], []; st.signals(); st.words(); st.signs(); paint = street.crossing_paint(); st.marks = paint.clip(st.marks)
    finally: common.MEMORY, common.HERE, osm_._o, edits.NOW = keep
    view = dict(sub=sub, of=of, G=G, F=F, R=R, st=st, over=over, changed=changed, here=here, sure=sure, sure_n=sure_n)
    return patch(base, view, nodes if force else (), also), view


def key_of(G, k): l = G["lanes"][k]; return l["edge"], l["dir"], l["index"]


def far_lights(base, g, c):
    """A crossing at the far end of a street that is only half in the small bake: its lights are out of sight there and stay the ones the map has."""
    if c["kind"] != "signal": return ()
    k = min((abs(q["t"] - c["t"]), q["signal"]) for q in base.cross_at.get(g, []) if q["kind"] == "signal" and q["signal"] >= 0) if any(q["kind"] == "signal" and q["signal"] >= 0 for q in base.cross_at.get(g, [])) else (9, -1)
    return tuple(sorted(base.G["signals"][k[1]]["nodes"])) if k[0] < 4 else ()


def patch(base, v, force=(), also=None):
    """What is different now, in whole streets and whole junctions."""
    G, G0, sub, of, sure, sure_n = v["G"], base.G, v["sub"], v["of"], v["sure"], v["sure_n"]; mine = defaultdict(list); at = defaultdict(list)
    for k, l in enumerate(G["lanes"]): mine[sub[l["edge"]], l["dir"]].append(k)
    for k in G["links"]: at[k["node"]].append(k)
    def lane_same(g):
        for d in (1, -1):
            a, b = [G["lanes"][k] for k in mine.get((g, d), ())], [G0["lanes"][k] for k in base.by_lane.get((g, d), ())]
            if len(a) != len(b) or any(p["bus"] != q["bus"] or not near_(p["pts"], q["pts"]) for p, q in zip(a, b)): return False
        i = of[g]; return near_(v["R"]["half"][i], base.R["half"][g], 0.02) and near_(v["R"]["straight"][i], base.R["straight"][g], 0.02)
    name = lambda g, k, edge: (lambda l: (edge(l["edge"]), l["dir"], l["index"]))(g["lanes"][k])
    def link_set(g, links, edge, sig): return sorted((name(g, k["frm"], edge), name(g, k["to"], edge), k["turn"], bool(k["cab"]), bool(k["car"]), sig(k["signal"]), int(k["phases"])) for k in links)
    group = lambda g: lambda s: () if s < 0 else tuple(sorted(g["signals"][s]["nodes"]))
    def walks(g, l, edge): return sorted((edge(c["edge"]), round(c["t"], 1), c["kind"], group(g)(c["signal"])) for c in l)
    cross = defaultdict(list)
    for c in G["crossings"]: cross[sub[c["edge"]]].append(c)
    Ec = {g for g in sure if not lane_same(g)}; Nc = set(force)
    if force: Ec |= {i for n in force for i, _ in base.at[n]}
    for n in sure_n:
        if link_set(G, at[n], lambda i: sub[i], group(G)) != link_set(G0, base.links_at[n], lambda i: i, group(G0)): Nc.add(n)
        for i, _ in base.at[n]:
            if walks(G, cross[i], lambda j: sub[j]) != walks(G0, base.cross_at[i], lambda j: j): Ec.add(i)
    for _ in range(6):  # whole streets with both their ends, and whole groups of lights
        a = set(Nc) | {n for i in Ec for n in (base.E[i].a, base.E[i].b)}
        for n in list(a):
            for gr, ns in ((G["signals"], G["node_signal"]), (G0["signals"], base.node_group)):
                if n in ns: a |= {m for m in gr[ns[n]]["nodes"] if m in sure_n}
        if a == Nc: break
        Nc = a
    far = sorted(n for n in Nc if n not in sure_n)
    if not Ec and not Nc and v["changed"].is_empty and also is None: return None
    R, st = v["R"], v["st"]; parts = [R["ribbon"][of[g]].buffer(4.0) for g in Ec] + [base.R["ribbon"][g].buffer(4.0) for g in Ec] + ([v["changed"].buffer(5)] if not v["changed"].is_empty else []) + ([also] if also is not None else [])
    for n in Nc: parts.append(Point(R["pos"][n]).buffer(max([G["trim"].get((of[i], k), 0) for i, k in base.at[n] if i in of] + [2]) + 5.0))
    M = polys(shapely.set_precision(shapely.union_all(parts).buffer(1).buffer(-1).simplify(0.2).intersection(v["here"].buffer(-1)), 0.01)); lv = {i: d for i, d in v["st"].LV.of.items()}
    cells = lambda g: polys(shapely.set_precision(g.intersection(M), 0.01)); inside = lambda x, z: shapely.contains_xy(M, x, z); shapely.prepare(M)
    lanes = {(g, d): [dict(G["lanes"][k], edge=g) for k in mine.get((g, d), ())] for g in Ec for d in (1, -1)}; links, no = [], {}
    for n in Nc:
        for k in at[n]: no[id(k)] = len(links); links.append(k)
    where = {x: no[id(k)] for x, k in enumerate(G["links"]) if id(k) in no}
    links = [dict({q: w for q, w in k.items() if q not in ("frm", "to", "signal", "yield")}, frm=name(G, k["frm"], lambda i: sub[i]), to=name(G, k["to"], lambda i: sub[i]), group=group(G)(k["signal"]), **{"yield": [where[y] for y in k["yield"] if y in where]}) for k in links]
    e_ = lambda g: G["edges"][of[g]]; walk_at = Ec | {i for n in Nc for i, _ in base.at[n]}
    props, solids, plus = [], [], []
    for p in st.props:
        if inside(p["x"], p["z"]):
            q = dict(p)
            if p["kind"] in ("signal", "signal-ped"): q["group"], q["phase"] = group(G)(p["variant"] // 8), p["variant"] % 8
            props.append(q)
    solids = [s for s in st.solids if inside(s[1], s[2])]
    clear = STRtree([LineString(w[0]).buffer(w[1], quad_segs=3) for w in G["ways"] if w[2] < 0] or [Point(1e7, 1e7).buffer(1)])
    return dict(edges=sorted(Ec), nodes=sorted(Nc), far=far, lanes=lanes, links=links, groups=[dict({q: w for q, w in s.items()}, key=tuple(sorted(s["nodes"]))) for k, s in enumerate(G["signals"]) if any(n in Nc for n in s["nodes"])],
                lay={g: G["lay"][of[g]] for g in Ec}, edge={g: {q: getattr(e_(g), q) for q in ("fwd", "back", "bus_fwd", "bus_back", "cab", "car", "cab_back", "car_back", "oneway")} for g in Ec},
                ends={w: {(g, k): G[w][of[g], k] for g in walk_at for k in (0, 1) if (of[g], k) in G[w]} for w in ("stop", "trim", "ctrl")}, shape={g: tuple(R[w][of[g]] for w in ("centre", "straight", "half", "ribbon")) for g in Ec}, pos={n: R["pos"][n] for n in Nc if n in R["free"] and n in base.R["pos"] and float(np.hypot(*(np.asarray(R["pos"][n])[:2] - np.asarray(base.R["pos"][n])[:2]))) > 0.005},
                crossings={g: [dict(c, edge=g, group=group(G)(c["signal"]) or far_lights(base, g, c)) for c in cross[g]] for g in walk_at}, arches={g: [q for i, q in G["arches"] if sub[i] == g] for g in Ec}, mid=[n for n in Nc if n in G["mid"]], paths=[(sub[a], sub[m], sub[z], ex) for a, m, z, ex in G["paths"] if sub[m] in walk_at], path_at=sorted(walk_at),
                sure=sorted(sure_n), area=M, road=poly_parts(cells(shapely.union_all(v["F"]["pieces"]))), islands=poly_parts(cells(v["F"]["islands"])), marks=take(st.marks, M), props=props, solids=solids,
                over={w: [(q, None if i < 0 else i) for g, i in v["over"][w] if i < 0 for q in poly_parts(g.intersection(M))] for w in v["over"]}, clear=[g for g in clear.geometries if g.intersects(M)])


def boxes_first(marks):
    """The zigzag lines of a zebra give way to a yellow box somebody has seen: in the street the two never lie on each other."""
    b = [(shapely.Polygon(m["pts"][:, [0, 2]]).buffer(0.35), float(np.mean(m["pts"][:, 1]))) for m in marks if m["kind"] == "box"]
    if not b: return marks
    t = STRtree([g for g, _ in b]); on = lambda m: any(abs(b[k][1] - float(np.mean(m["pts"][:, 1]))) < 1.8 for k in t.query(LineString(m["pts"][:, [0, 2]]), predicate="intersects")); return [m for m in marks if m["kind"] != "zigzag" or not on(m)]


def take(marks, M, outside=False):
    """The part of the paint inside an area, or all of it outside."""
    out = []
    if not marks: return out
    L = [LineString(m["pts"][:, [0, 2, 1]]) for m in marks]; shapely.prepare(M); hit, full = shapely.intersects(M, L), shapely.contains(M, L)
    for m, l, h, f in zip(marks, L, hit, full):
        if f or not h: (f != outside) and out.append(m); continue
        if m["kind"] in WHOLE or m["kind"] == "parking" and m["text"]:
            c = shapely.get_coordinates(l).mean(0); (bool(shapely.contains_xy(M, *c)) != outside) and out.append(m); continue
        for q in shapely.get_parts(l.difference(M) if outside else l.intersection(M)):
            if q.geom_type == "LineString" and q.length > 0.15: out.append(dict(m, pts=shapely.get_coordinates(q, include_z=True)[:, [0, 2, 1]]))
    return out


# --- setting patches into the finished map

def scene(base, b, patches=()):
    """Everything that lies or stands in a box (x0, z0, x1, z1), with patches set in: what the drawings and checks look at."""
    q = box(*b); near = lambda tree, items: [items[k] for k in tree.query(q, predicate="intersects")]; S, G = base.street, base.G
    ins = lambda xy: np.nonzero((xy[:, 0] > b[0]) & (xy[:, 0] < b[2]) & (xy[:, 1] > b[1]) & (xy[:, 1] < b[3]))[0]
    road, isl = polys(shapely.union_all(near(base.done, base.F["pieces"]) or [Polygon()]).intersection(q)), polys(shapely.union_all(near(base.isl1_t, base.isl1) or [Polygon()]).intersection(q))
    marks, props, solids = near(base.marks, S["marks"]), [S["props"][k] for k in ins(base.pxy)], [S["solids"][k] for k in ins(base.sxy)]; trees = [S["trees"][k] for k in ins(base.txy)]
    over = {k: [v[j] for j in t.query(q, predicate="intersects")] if t is not None else [] for k, (v, t) in base.over.items()}; lanes, links, lay = {}, {}, {}
    es = {int(i) for i in base.lines.query(q, predicate="intersects")}; ns = {n for i in es for n in (base.E[i].a, base.E[i].b)}
    for g in es:
        for d in (1, -1): lanes[g, d] = [dict(G["lanes"][k], cab=bool(G["live"]["cab"][k])) for k in base.by_lane.get((g, d), ())]
    for n in ns: links[n] = [dict(k, frm=key_of(G, k["frm"]), to=key_of(G, k["to"])) for k in base.links_at.get(n, ())]
    walks = {g: base.cross_at.get(g, []) for g in es}; sizes = {g: [getattr(base.E[g], w) for w in ("fwd", "back", "bus_fwd", "bus_back", "cab", "car", "cab_back", "car_back", "oneway")] for g in es}; stop = {(g, k): G["stop"].get((g, k)) for g in es for k in (0, 1)}; groups = {n: base.node_group.get(n) for n in ns}
    for p in patches:
        M = p["area"]; road = polys(road.difference(M.buffer(-0.03)).union(shapely.union_all(p["road"] or [Polygon()]))); isl = polys(isl.difference(M.buffer(-0.03)).union(shapely.union_all(p["islands"] or [Polygon()]))); marks = take(marks, M, True) + p["marks"]
        kept, lost = furniture(props, solids, p); props, solids = kept[0] + p["props"], kept[1] + p["solids"]; trees = [t for t in trees if not lost(t["x"], t["z"])]
        for k in over: over[k] = [(r, l) for g, l in over[k] for r in ((g,) if l >= 0 else poly_parts(g.difference(M)))] + [(g, -1 if l is None else l) for g, l in p["over"].get(k, [])]
        for g in p["edges"]:
            sizes[g] = [p["edge"][g][w] for w in ("fwd", "back", "bus_fwd", "bus_back", "cab", "car", "cab_back", "car_back", "oneway")]
            for d in (1, -1): lanes[g, d] = [dict(l, cab=bool(p["edge"][g]["cab" if d == 1 else "cab_back"])) for l in p["lanes"][g, d]]
        for n in p["nodes"]: links[n] = [k for k in p["links"] if k["node"] == n]; groups[n] = next((s["key"] for s in p["groups"] if n in s["nodes"]), None)
        walks.update(p["crossings"]); stop.update(p["ends"]["stop"])
    road, isl = polys(road.intersection(q)), polys(isl.intersection(q))
    return dict(road=road, islands=isl, marks=marks, props=props, solids=solids, trees=trees, over=over, lanes=lanes, links=links, walks=walks, sizes=sizes, stop=stop, groups=groups, houses=near(base.houses, [r["poly"] for r in base.B]))


def furniture(props, solids, p):
    """What still stands: the posts of the old lights go with them, and so does whatever a new kerb or lane has caught."""
    M = p["area"]; tarmac = STRtree(p["road"] or [Point(1e7, 1e7).buffer(1)]); ways = STRtree(p["clear"] or [Point(1e7, 1e7).buffer(1)]); was = p.get("gone") or []
    def lost(x, z, spare=0.0):
        q = Point(x, z)
        return bool(shapely.contains_xy(M, x, z)) and (len(tarmac.query(q, predicate="intersects")) > 0 or len(ways.query(q, predicate="intersects")) > 0)
    reach = {"giveway": (13.2, 24.2), "stop": (13.2, 24.2), "zebra": (7.2, 7.2), "zigzag": (7.2, 7.2), "double-yellow": (2.4, 2.4), "double-red": (2.4, 2.4)}  # nobody parks this near: (cars, vans), as tests/map/parking.test.ts has it
    paint = [(LineString(m["pts"][:, [0, 2]]), reach[m["kind"]]) for m in p["marks"] if m["kind"] in reach]; pt = STRtree([l for l, _ in paint] or [Point(1e7, 1e7)])
    def bars(q): v = q["kind"].endswith("van"); s = Point(q["x"], q["z"]); return any(paint[k][0].distance(s) < paint[k][1][v] for k in pt.query(s, predicate="dwithin", distance=25)) if paint else False
    dead = {(round(q["x"], 2), round(q["z"], 2)) for q in props if q["kind"].startswith("parked") and bars(q) or shapely.contains_xy(M, q["x"], q["z"]) and (q["kind"] in PAINT or q["kind"] == "sign-post" and q.get("text") in ("NO ENTRY", "ONE WAY")
            or not q["kind"].startswith("parked") and lost(q["x"], q["z"]) or q["kind"].startswith("parked") and (len(ways.query(Point(q["x"], q["z"]).buffer(0.6), predicate="intersects")) or not len(tarmac.query(Point(q["x"], q["z"]), predicate="intersects"))) or any(math.hypot(q["x"] - x, q["z"] - z) < r for x, z, r in was))}
    ok = lambda x, z: (round(x, 2), round(z, 2)) not in dead
    return ([q for q in props if ok(q["x"], q["z"])], [s for s in solids if ok(s[1], s[2]) and not (s[0] == "tree" and lost(s[1], s[2]))]), lost


class Groups:
    """Numbers for groups of lights. The posts in the tiles carry them, so a group keeps its number for good, and one that is gone leaves an empty place."""
    def __init__(self, base, known): self.base, self.known, self.taken = base, dict(known), {}
    def number(self, key):
        if key not in self.taken:
            old = [self.base.node_group[n] for n in key if n in self.base.node_group]; best = max(set(old), key=lambda g: (old.count(g), -g), default=None); name = str(min(key))
            if best is None or best in self.taken.values():
                if name not in self.known: self.known[name] = max([len(self.base.G["signals"]) - 1, *self.known.values()]) + 1
                best = self.known[name]
            self.taken[key] = best
        return self.taken[key]


def meet(c, k, p, over=12.0):
    """A street ends where its junction is. Where one patch speaks for the street and its neighbour for the junction the two may differ by a hand's breadth; the last metres of the street make up for it."""
    if p is None: return c
    d = np.asarray(p, float)[:2] - c[-1 if k else 0]
    if not 0.01 < float(np.hypot(*d)) < 5: return c
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; s = s[-1] - s if k else s; return c + d * np.clip(1 - s / min(over, max(s.max(), 1e-6)), 0, 1)[:, None]


def once_each(stay, new, before):
    """A crossing at the end of a street belongs to one of the streets that meet there, and a patch may think of another than the whole map does: it is there once, and keeps the lights it had when the patch cannot see so far."""
    lit = {c["ref"]: c["signal"] for c in before if c["kind"] == "signal" and c["signal"] >= 0 and c.get("ref") is not None}; have = {c.get("ref") for c in stay} - {None}; out, at = [], {}
    for c in new:
        r = c.get("ref")
        if c["kind"] == "signal" and c["signal"] < 0 and r in lit: c = dict(c, signal=lit[r])
        if r is None: out.append(c)
        elif r in have: continue
        elif r not in at: at[r] = len(out); out.append(c)
        elif out[at[r]]["signal"] < 0 <= c["signal"]: out[at[r]] = c
    return stay + out


def lit(G, reach=45.0):
    """Every crossing with push buttons belongs to lights that are there. Where the patch with its group has given way to a neighbour, it joins the nearest group; with none near, people cross there without lights."""
    real = [(k, s) for k, s in enumerate(G["signals"]) if s["nodes"]]; out = []
    for c in G["crossings"]:
        if c["kind"] == "signal" and c["signal"] >= 0 and not (c["signal"] < len(G["signals"]) and G["signals"][c["signal"]]["nodes"]):
            x, z = (np.asarray(c["a"], float) + np.asarray(c["b"], float)) / 2; d, k = min((math.hypot(s["x"] - x, s["z"] - z), k) for k, s in real); c = dict(c, signal=k) if d < reach else dict(c, kind="informal", signal=-1)
        out.append(c)
    G["crossings"] = out


def owners(patches, E, far=lambda k, what, g: 0.0):
    """Which patch speaks for each street, for what crosses it, and for each junction. A patch knows the streets at its edge only by halves: whoever has baked
    a junction with all its streets comes first, then the one that is nearer (`far`: metres from patch k), then the later one."""
    sure = [set(p["sure"]) for p in patches]; ends = lambda k, g: (E[g].a in sure[k]) + (E[g].b in sure[k]); out = []
    for what, know in (("edges", ends), ("path_at", ends), ("nodes", lambda k, n: n in sure[k])):
        own = {}
        for k, p in enumerate(patches):
            for g in p[what]:
                if g not in own or (know(k, g), -far(k, what, g)) >= (know(own[g], g), -far(own[g], what, g)): own[g] = k
        out.append(own)
    return out


def apply(base, patches, known=None):
    """The finished steps with all patches set in: dict(graph, roads, surface, street), what every patch touched, and the numbers given to new groups of lights.
    Every patch was baked knowing of the others round about, but its rim only by halves: where two overlap, each speaks for what lies nearer to its own junction."""
    from .lanes import clear_ways
    from types import SimpleNamespace
    G0, S0 = base.G, base.street; home = [np.asarray(p.get("home") or p["area"].centroid.coords[0], float) for p in patches]; middle = {}
    def far(k, what, g):
        if (what == "nodes", g) not in middle: middle[what == "nodes", g] = np.asarray(G0["pos"][g], float)[:2] if what == "nodes" else np.asarray(LineString(G0["C"][g]).interpolate(0.5, normalized=True).coords[0])
        return float(np.hypot(*(middle[what == "nodes", g] - home[k])))
    own_e, walk, own_n = owners(patches, base.E, far)
    num = Groups(base, known or {}); G = dict(G0); edges = list(G0["edges"]); G["edges"] = edges
    for w in ("C", "H", "lay", "humps"): G[w] = list(G0[w])
    R = dict(base.R); [R.__setitem__(w, list(R[w])) for w in ("centre", "straight", "half", "ribbon")]
    for g, k in own_e.items():
        p = patches[k]; e = copy.copy(edges[g]); [setattr(e, w, v) for w, v in p["edge"][g].items()]; edges[g] = e; G["lay"][g] = p["lay"][g]
        for w, v in zip(("centre", "straight", "half", "ribbon"), p["shape"][g]): R[w][g] = v
        G["C"][g], G["H"][g] = p["shape"][g][0], p["shape"][g][2]
    moved = {n: q for k, p in enumerate(patches) for n, q in p["pos"].items() if own_n[n] == k}; G["pos"] = {**G0["pos"], **moved}; R["pos"] = {**base.R["pos"], **moved}
    for g, k in {(g, k) for g in own_e for k in (0, 1)} | {q for n in moved for q in base.at[n]}: R["centre"][g] = G["C"][g] = meet(R["centre"][g], k, R["pos"].get(edges[g].b if k else edges[g].a))
    # Lanes, then the links between them.
    lanes, now, was = [], {}, {}
    def add(l, g): now[g, l["dir"], l["index"]] = len(lanes); lanes.append(dict(l, edge=g))
    for k, l in enumerate(G0["lanes"]):
        if l["edge"] not in own_e: was[k] = len(lanes); add(l, l["edge"])
    for g, k in sorted(own_e.items()):
        for d in (1, -1): [add(l, g) for l in patches[k]["lanes"][g, d]]
    for l in lanes: g, d, i = l["edge"], l["dir"], l["index"]; l["left"], l["right"] = now.get((g, d, i - 1), -1), now.get((g, d, i + 1), -1)
    links, new_of, lost = [], {}, 0
    for k, l in enumerate(G0["links"]):
        if l["node"] in own_n: continue
        a, b = now.get(key_of(G0, l["frm"])), now.get(key_of(G0, l["to"]))
        if a is None or b is None: lost += 1; continue
        new_of[k] = len(links); links.append(dict(l, frm=a, to=b))
    for l in links: l["yield"] = [new_of[y] for y in l["yield"] if y in new_of]
    for k, p in enumerate(patches):
        at = {}
        for j, l in enumerate(p["links"]):
            if own_n[l["node"]] != k: continue
            a, b = now.get(l["frm"]), now.get(l["to"])
            if a is None or b is None: lost += 1; continue
            at[j] = len(links); links.append(dict({q: w for q, w in l.items() if q != "group"}, frm=a, to=b, signal=num.number(l["group"]) if l["group"] else -1))
        for j, x in at.items(): links[x]["yield"] = [at[y] for y in links[x]["yield"] if y in at]
    signals = [dict(s) for s in G0["signals"]]; node_signal = {n: g for n, g in G0["node_signal"].items() if n not in own_n}
    for k, p in enumerate(patches):
        for s in p["groups"]:
            if not any(own_n.get(n) == k for n in s["nodes"]): continue
            g = num.number(s["key"])
            while len(signals) <= g: signals.append(dict(x=s["x"], z=s["z"], phases=[(9, 0, 2)], offset=0.0, nodes=[], mid=True))
            signals[g] = {q: w for q, w in s.items() if q != "key"}; node_signal.update({n: g for n in s["nodes"]})
    for l in links:  # two patches may speak for one group of lights: nobody waits for a stage it does not have, or drives while people cross
        if l["signal"] >= 0: top = max(1, len(signals[l["signal"]]["phases"]) - 1); l["phases"] = l["phases"] & (1 << top) - 1 or 1 << top - 1
    G.update(lanes=lanes, links=links, signals=signals, node_signal=node_signal, mid={**{n: v for n, v in G0["mid"].items() if n not in own_n}, **{n: True for k, p in enumerate(patches) for n in p["mid"] if own_n[n] == k}})
    G["crossings"] = once_each([c for c in G0["crossings"] if c["edge"] not in walk], [dict({q: w for q, w in c.items() if q != "group"}, signal=num.number(c["group"]) if c["group"] else -1) for g, k in sorted(walk.items()) for c in patches[k]["crossings"][g]], G0["crossings"])
    lit(G)
    for w in ("stop", "trim", "ctrl"): G[w] = {**G0[w], **{q: v for k, p in enumerate(patches) for q, v in p["ends"][w].items() if walk[q[0]] == k}}
    G["arches"] = [(i, q) for i, q in G0["arches"] if i not in own_e] + [(g, q) for g, k in own_e.items() for q in patches[k]["arches"][g]]
    G["paths"] = [q for q in G0["paths"] if q[1] not in walk] + sorted({q for k, p in enumerate(patches) for q in p["paths"] if walk[q[1]] == k})
    connect_all(G, edges); decks = common.load(f"decks_{base.area}") if (common.WORK / f"decks_{base.area}.pkl").exists() else base.T["decks"]; G["ways"] = clear_ways(SimpleNamespace(lanes=lanes, links=links, live=G["live"]), edges, SimpleNamespace(of={i: k for k, d in enumerate(decks) for i in d.ids}))
    # Ground, paint and furniture, place by place. What a later patch covers an earlier one leaves alone.
    areas = [p["area"] for p in patches]; tree = STRtree(areas); eff = []
    def nearer(j, k):  # the half of the map that is nearer to patch j than to patch k
        d = home[j] - home[k]; l = float(np.hypot(*d)); d = d / l if l > 0.01 else np.array([1.0, 0.0]); m, n = (home[j] + home[k]) / 2, np.array([-d[1], d[0]]) * 5000; return Polygon([m + n, m - n, m - n + d * 5000, m + n + d * 5000])
    for k, a in enumerate(areas): theirs = [q for j in tree.query(a, predicate="intersects") if j != k for q in [polys(areas[j].intersection(nearer(j, k)))] if not q.is_empty]; eff.append(polys(a.difference(shapely.union_all(theirs).buffer(-0.01))) if theirs else a)
    over_all = lambda g: [areas[j] for j in tree.query(g, predicate="intersects")]
    def swap(pieces, name):
        out = []
        for g in pieces: cut = over_all(g); out += poly_parts(shapely.set_precision(g.difference(shapely.union_all(cut).buffer(-0.03)), 0.01)) if cut else [g]  # a hair of overlap, so that no slit is left between old and new
        for p, e in zip(patches, eff): out += [q for g in p[name] for q in (poly_parts(g.intersection(e)) if e is not p["area"] else [g])]
        return out
    pieces, isl = swap(base.F["pieces"], "road"), swap(base.isl1, "islands"); F = dict(pieces=pieces, islands=MultiPolygon(isl), road=MultiPolygon([q for g in pieces for q in poly_parts(g)])); street = dict(S0); marks = []
    hit = {int(j) for a in areas for j in base.marks.query(a, predicate="intersects")}; marks = [m for j, m in enumerate(S0["marks"]) if j not in hit]
    for j in sorted(hit): m = [S0["marks"][j]]; [m.__setitem__(slice(None), take(m, a, True)) for a in over_all(base.marks.geometries[j]) if m]; marks += m
    for p, e in zip(patches, eff): marks += take(p["marks"], e) if e is not p["area"] else p["marks"]
    marks = boxes_first(marks)
    dead = set()
    for p in patches:
        b = np.array(p["area"].bounds) + (-26, -26, 26, 26); ins = lambda xy: np.nonzero((xy[:, 0] >= b[0]) & (xy[:, 0] <= b[2]) & (xy[:, 1] >= b[1]) & (xy[:, 1] <= b[3]))[0]; some, sol = [S0["props"][j] for j in ins(base.pxy)], [S0["solids"][j] for j in ins(base.sxy)]; (kp, ks), lost_ = furniture(some, sol, p)
        spot = lambda x, z: (round(x, 2), round(z, 2)); kept, stay = {id(q) for q in kp}, {id(s) for s in ks}; dead |= {spot(q["x"], q["z"]) for q in some if id(q) not in kept} | {spot(s[1], s[2]) for s in sol if id(s) not in stay} | {spot(S0["trees"][j]["x"], S0["trees"][j]["z"]) for j in ins(base.txy) if lost_(S0["trees"][j]["x"], S0["trees"][j]["z"])}
    spot = lambda x, z: (round(x, 2), round(z, 2)); alive = lambda q: spot(q["x"], q["z"]) not in dead; gone_lamps = [(q["x"], q["z"]) for q in S0["props"] if q["kind"].startswith("lamp") and not alive(q)]; lt = STRtree([Point(p) for p in gone_lamps] or [Point(1e7, 1e7)])
    inside = lambda e, x, z: bool(shapely.contains_xy(e, x, z)); new_props = []
    # Nobody stays parked within a metre of where the middle of a cab goes now.
    flat = lambda k: not level_of(edges[lanes[k]["edge"]]); line = lambda l: LineString(np.asarray(l["pts"])[:, [0, 2]])
    cabs = STRtree([line(l) for k, l in enumerate(lanes) if l["edge"] in own_e and G["live"]["cab"][k] and flat(k)] + [line(l) for l in links if l["node"] in own_n and l["cab"] and flat(l["frm"])] or [Point(1e7, 1e7)])
    for q in S0["parked"]:
        f = np.array([math.sin(q["heading"]), -math.cos(q["heading"])]) * (q["length"] / 2 - 0.9); c = np.array([q["x"], q["z"]])
        if len(cabs.query(LineString([c - f, c + f]), predicate="dwithin", distance=1.0 + (1.0 if q["van"] else 0.9))): dead.add(spot(q["x"], q["z"]))
    for p, e in zip(patches, eff):
        for q in p["props"]:
            if e is not p["area"] and not inside(e, q["x"], q["z"]): continue
            q = dict(q)
            if "group" in q:
                g, ph = q.pop("group"), q.pop("phase")
                if not g: continue
                q["variant"] = num.number(g) * 8 + ph
            new_props.append(q)
    street.update(marks=marks, props=[q for q in S0["props"] if alive(q)] + new_props, trees=[q for q in S0["trees"] if alive(q)], parked=[q for q in S0["parked"] if alive(q)], lamps=[l for l in S0["lamps"] if not len(lt.query(Point(l["x"], l["z"]), predicate="dwithin", distance=1.0))] + [dict(x=q["x"], z=q["z"], y=q["y"] + 7.0, height=7.0, kelvin=4000, power=1.0) for q in new_props if q["kind"] == "lamp"],
                  solids=[s for s in S0["solids"] if spot(s[1], s[2]) not in dead] + [s for p, e in zip(patches, eff) for s in p["solids"] if e is p["area"] or inside(e, s[1], s[2])], rails=[r for r in S0["rails"] if spot(r[1], r[2]) not in dead] + [r for p in patches for r in p.get("rails") or []], materials=list(S0.get("materials") or []) + [m for p in patches for m in p.get("materials") or []], tracks=[g for p in patches for g in p.get("tracks") or []])
    over = {}
    for w, l in S0["overlays"].items():
        out = []
        for g, lv in l: cut = over_all(g) if lv < 0 else []; out += [(q, lv) for q in poly_parts(g.difference(shapely.union_all(cut)))] if cut else [(g, lv)]
        for p, e in zip(patches, eff): out += [(q, -1) for g, lv in p["over"].get(w, []) if lv is None for q in (poly_parts(g.intersection(e)) if e is not p["area"] else [g])]
        over[w] = out
    street["overlays"] = over
    return dict(graph=G, roads=R, surface=F, street=street), [(p["area"], k) for k, p in enumerate(patches)], num.known, lost


def connect_all(G, edges):
    """After patches: close to anyone what they could enter and not leave, or never reach. Edges and links are marked accordingly."""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components
    G["live"] = {}; lanes, links = G["lanes"], G["links"]; of = defaultdict(list)
    for i, l in enumerate(lanes): of[l["edge"], l["dir"]].append(i)
    for prof in ("cab", "car"):
        ok = np.array([getattr(edges[l["edge"]], prof if l["dir"] == 1 else prof + "_back") and (prof == "cab" or not l["bus"]) for l in lanes], bool); a = [(k["frm"], k["to"]) for k in links if k[prof] and ok[k["frm"]] and ok[k["to"]]]
        for i, l in enumerate(lanes):
            if l["right"] >= 0 and ok[i] and ok[l["right"]]: a += [(i, l["right"]), (l["right"], i)]
        n = len(lanes); _, lab = connected_components(csr_matrix((np.ones(len(a)), np.array(a).T), shape=(n, n)), directed=True, connection="strong"); live = ok & (lab == np.bincount(lab[ok]).argmax()); G["live"][prof] = live
        for k in links: k[prof] = bool(k[prof] and live[k["frm"]] and live[k["to"]])
        for (g, d), ls in of.items():
            name = prof if d == 1 else prof + "_back"; v = bool(any(live[l] for l in ls))
            if getattr(edges[g], name) != v: edges[g] = copy.copy(edges[g]); setattr(edges[g], name, v)


# --- the layer in a bake: tools/map/junctions/*.json, one file for each junction somebody has corrected

SAID = common.REPO / "tools" / "map" / "junctions"
WAS = os.environ.get("BL_JUNCTIONS")   # another folder of answers, for a trial


def answers(folder=None):
    import json
    from pathlib import Path
    folder = Path(folder or WAS or SAID); return {f.stem: json.loads(f.read_text()) for f in sorted(folder.glob("j*.json"))} if folder.is_dir() else {}


def beside(said, all_, reach=240):
    """The answers a patch has to know of: its own and those of the junctions round about, the oldest first."""
    return sorted(((k, s) for k, s in all_.items() if s and math.hypot(s["x"] - said["x"], s["z"] - said["z"]) < reach), key=lambda v: v[1].get("at", 0))


_code = None
def code():
    """What the patches are made by: with other code they have to be cut anew."""
    global _code
    import hashlib
    if _code is None: here = os.path.dirname(os.path.abspath(__file__)); _code = hashlib.sha256(b"".join(open(os.path.join(here, f), "rb").read() for f in ("junctions.py", "edits.py", "lanes.py", "carriageway.py", "street.py", "../../streets/junctions/meaning.py", "../../streets/junctions/words.py", "../../streets/junctions/bench.py"))).hexdigest()[:12]
    return _code


def digest(key, said, all_, made):
    """Changes when anything changes that a patch depends on: the map, the answer, or an answer nearby."""
    import hashlib, json
    near = sorted((k, s["at"]) for k, s in beside(said, all_)); return hashlib.sha256(json.dumps([VERSION, code(), made, near]).encode()).hexdigest()[:16]


VERSION = 2
_desk = None
def _one(job):
    """Bake one junction (in a process of its own)."""
    key, said = job
    try: p, v, no, _ = _desk[0].made(key, said, _desk[1]); return key, p, no
    except Exception as e: return key, None, [f"{type(e).__name__}: {e}"]


def layer(base, folder=None, workers=None):
    """All patches for this map, from the store beside the bake where they are still good. Returns (patches by key, digests, what went wrong)."""
    import pickle, sys
    global _desk
    all_ = answers(folder); store = common.WORK / "junctions" / code(); store.mkdir(exist_ok=True, parents=True); got, marks, bad, todo = {}, {}, {}, []
    for k, s in all_.items():
        marks[k] = digest(k, s, all_, base.made); f = store / f"{k}.pkl"
        try: d, p = pickle.loads(f.read_bytes())
        except (OSError, EOFError, pickle.UnpicklingError, ValueError): d = None
        if d == marks[k]: got[k] = p
        else: todo.append((k, s))
    if todo:
        sys.path[:0] = [str(common.REPO / "tools/streets/junctions")]
        import bench
        bench.base = base; bench._items = {k: dict(s, key=k, r=s.get("r", 30)) for k, s in all_.items()}; _desk = (bench, all_)
        import gc, multiprocessing as mp
        gc.collect(); gc.freeze()
        with mp.get_context("fork").Pool(workers or common.WORKERS) as pool:
            for k, p, no in pool.imap_unordered(_one, todo, chunksize=1):
                if no: bad[k] = no
                got[k] = p; t = store / f"{k}.{os.getpid()}"; t.write_bytes(pickle.dumps((marks[k], p), 5)); os.replace(t, store / f"{k}.pkl")
    print(f"  {len(all_)} corrected junctions, {len(todo)} baked again, {sum(p is None for p in got.values())} change nothing", flush=True)
    return {k: dict(p, home=(all_[k]["x"], all_[k]["z"])) for k, p in sorted(got.items(), key=lambda v: all_[v[0]]["at"]) if p is not None}, marks, bad
