"""Step 8. Cut the ground into one watertight sheet per tile and write what the view draws.

The outlines of everything on the ground are cut against each other once, so neighbouring pieces share every corner: no gaps, no overlaps.
Heights are added afterwards, and an edge is split only when the street surface bends away from it, by a rule that depends on the edge
alone. Two triangles that share an edge therefore always split it in the same place, inside a tile and across its border.
"""
from __future__ import annotations
import json
from collections import defaultdict
import numpy as np
import mapbox_earcut as earcut
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from .blt import Blt
from .carriageway import driveways
from .common import OUT, TILE, WORK, Timer, load, save, view_polygon
from .heights import Levels
from .structures import CONCRETE, GRASS, Mesh, bank, bridge, clip, raised, under
from .osm import areas, lines, num, poly_parts, polys

KERB = 0.12
MAT = dict(asphalt=0, bus=1, cycle=2, paving=3, setts=4, plaza=5, grass=6, gravel=7, water=8, concrete=9, yard=10)
SURF = dict(none=0, road=1, bus=2, cycle=3, crossing=4, pavement=5, plaza=6, grass=7, water=8, gravel=9, setts=10)
# name: (material, surface, height above the road)
CLASS = {"road": ("asphalt", "road", 0), "red": ("bus", "road", 0), "crossing": ("asphalt", "crossing", 0), "bus": ("bus", "bus", 0), "cycle": ("cycle", "cycle", 0), "setts": ("setts", "setts", 0), "drive": ("asphalt", "road", 0),
         "pedestrian-setts": ("setts", "pavement", KERB),
         "island": ("paving", "pavement", KERB), "pavement": ("paving", "pavement", KERB), "plaza": ("plaza", "plaza", KERB), "grass": ("grass", "grass", KERB), "gravel": ("gravel", "gravel", KERB), "yard": ("yard", "pavement", KERB), "concrete": ("concrete", "pavement", KERB), "water": ("water", "water", -1), "hole": (None, "none", 0)}
NAMES = list(CLASS); PROPS = ['lamp', 'lamp-ornate', 'signal', 'signal-ped', 'belisha', 'bollard', 'phonebox', 'pillarbox', 'bin', 'bench', 'bus-stop', 'bus-shelter', 'cycle-dock', 'cycle-rack', 'cab-shelter', 'cab-rank', 'speed-camera', 'railing', 'sign-post', 'tube-entrance', 'statue', 'fountain', 'scaffold', 'hoarding', 'roadworks', 'skip', 'binbags', 'aboard', 'planter', 'parked-car', 'parked-van', 'kiosk', 'clock', 'flagpole']
MARKS = ['centre', 'lane', 'edge', 'double-yellow', 'single-yellow', 'double-red', 'single-red', 'stop', 'giveway', 'zebra', 'zigzag', 'box', 'bus-edge', 'cycle', 'arrow', 'text', 'studs', 'parking']
ROOFS = ['flat', 'gable', 'hip', 'mansard', 'butterfly', 'dome', 'pyramid', 'sawtooth']
STYLES = ['georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'portland-commercial', 'edwardian-baroque', 'warehouse', 'interwar-stone', 'estate-brick', 'postwar-concrete', 'postwar-office', 'glass-tower', 'modern-glass', 'modern-brick', 'mews', 'pub', 'church', 'station', 'industrial', 'landmark']
SHOPS = ['shop', 'cafe', 'restaurant', 'pub', 'bar', 'club', 'takeaway', 'supermarket', 'pharmacy', 'bank', 'hotel', 'theatre', 'cinema', 'office', 'station', 'salon', 'bookshop', 'fashion', 'offlicence', 'betting', 'empty']
SPECIES = ['plane', 'lime', 'cherry', 'birch', 'oak', 'conifer', 'generic']
GREEN = lambda t: t.get("leisure") in ("park", "garden", "pitch", "golf_course", "recreation_ground", "common") and t.get("surface") not in ("paving_stones", "asphalt", "concrete") or t.get("landuse") in ("grass", "meadow", "recreation_ground", "village_green", "cemetery", "flowerbed", "allotments", "forest") or t.get("natural") in ("wood", "scrub", "grassland", "heath", "shrubbery")


def cycle_tracks(b):
    """Tags and outline of every cycle track along a street. They are blue-black lanes with a kerb; through a park they are just another path."""
    from .carriageway import TRACK
    green = STRtree([q for _, t, g in areas(GREEN, b) for q in poly_parts(g)]); tr_ = [(t, LineString(p)) for _, t, p in lines(TRACK, b)]
    return [(t, l.buffer((num(t.get("width")) or num(t.get("est_width")) or (1.8 if t.get("oneway") == "yes" else 3.0)) / 2, cap_style="flat")) for t, l in tr_ if not len(green.query(l, predicate="contains")) and not len(green.query(l.interpolate(0.5, normalized=True), predicate="intersects"))]


def seen_tracks(mapped, seen, room=4.5):
    """The mapped cycle tracks with those in their place that somebody has drawn from a photograph (tools/map/junctions)."""
    if not seen: return mapped
    zone = shapely.union_all(seen).buffer(room, quad_segs=3); shapely.prepare(zone); out = []
    for t, g in mapped: out += [(t, q) for q in poly_parts(g.difference(zone)) if q.area > 1] if zone.intersects(g) else [(t, g)]
    return out + [({}, g) for g in seen]


class Ground:
    """Everything that lies flat, ready to be asked for by area."""
    snap = None  # set to a centimetre for the rare tile whose outlines very nearly touch and defeat the exact sums
    def __init__(self, area):
        self.area = area; self.R0 = load(f"roads_{area}"); R, S = load(f"surface_{area}"), load(f"street_{area}"); self.B = load(f"buildings_{area}"); self.LV = Levels(area); self.T = self.LV.street; self.Z = Z = load(f"structures_{area}")
        reg = view_polygon(area).buffer(60); b = reg.bounds; ov = S["overlays"]
        flat = lambda gs: [q for g in gs for q in poly_parts(g)]; low = lambda gs: flat(g for g, lv in gs if lv < 0); self.on_deck = [[(n, g) for n in ("crossing", "bus", "cycle", "red", "setts") for g, lv in ov[n] if lv == k] for k in range(len(self.LV.decks))]
        self.layers = {
            "building": [r["poly"].buffer(-0.2, join_style="mitre") for r in self.B if r["base"] < r["ground"] + 1.5 and r["poly"].area > 4],
            "hole": flat(d.open for d in self.LV.decks if d.kind == "under"), "crossing": low(ov["crossing"]), "bus": low(ov["bus"]), "cycle": low(ov["cycle"]), "setts": low(ov["setts"]), "red": low(ov["red"]), "island": poly_parts(R["islands"]), "road": R["pieces"]}
        # Private drives, car parks and service yards that are not in the network but are still tarmac.
        self.layers["drive"] = driveways(b) + flat([g for _, t, g in areas(lambda t: t.get("amenity") == "parking" and t.get("parking") in (None, "surface") and (num(t.get("layer"), 0) or 0) == 0, b)])
        self.layers["water"] = [w["poly"] for w in Z["water"]]
        self.layers["plaza"] = flat([g for _, t, g in areas(lambda t: t.get("highway") == "pedestrian" or t.get("highway") == "footway" and t.get("area") == "yes", b)])
        self.layers["square"] = flat([g for _, t, g in areas(lambda t: t.get("place") == "square" and not GREEN(t) and t.get("highway") is None, b)])  # a square is its paving and its garden: the garden wins
        self.layers["rails"] = poly_parts(shapely.union_all([LineString(p).buffer(2.5, cap_style="flat") for _, t, p in lines(lambda t: t.get("railway") in ("rail", "subway", "light_rail") and t.get("tunnel") in (None, "no") and t.get("bridge") in (None, "no") and t.get("covered") != "yes" and (num(t.get("layer"), 0) or 0) <= 0, b)] or [Polygon()]).buffer(1.6).buffer(-1.6))
        tr_ = seen_tracks(cycle_tracks(b), S.get("tracks"))
        # The Romilly Street contraflow runs next to the carriageway.
        # A narrow wedge between the two surveyed centrelines otherwise
        # becomes a second footway terminating inside the cycle lane.
        for t, g in tr_:
            if t.get("_contraflow") != "yes": continue
            zone = g.buffer(2)
            shapely.prepare(zone)
            road = shapely.union_all([q for q in self.layers["road"] if zone.intersects(q)])
            joined = road.union(g).buffer(0.85).buffer(-0.85)
            g0 = joined.intersection(g.buffer(1.7)).difference(road)
            self.layers["road"].extend(poly_parts(g0.difference(g)))
        self.layers["track"] = [q for t, g in tr_ if t.get("bridge") in (None, "no") for q in poly_parts(g)]
        # A mapped parking area includes its trees, walls and lamp bases.
        # Likewise a buffered cycle track can extend past the actual kerb.
        # Leave a small paved margin where those outlines run over furniture.
        objects = [Point(x, z) for _, x, z, _, _, y in S["solids"]]
        objects += [LineString(p) for _, p, _ in Z["walls"]]
        objects += [LineString([(x - w * np.cos(a), z - w * np.sin(a)), (x + w * np.cos(a), z + w * np.sin(a))]) for _, x, z, w, _, a, _ in S["rails"]]
        extra = STRtree(self.layers["track"] + self.layers["drive"])
        ids = np.unique(extra.query(objects, predicate="intersects")[0])
        self.layers["margin"] = [objects[i].buffer(0.45, quad_segs=3) for i in ids]
        # Keep a lamp or signal by a bridge cycle track on a strip of
        # pavement. Only consider furniture at the height of this deck.
        posts = STRtree(objects[:len(S["solids"])])
        self.marylebone = set()
        for k, d in enumerate(self.LV.decks):
            if d.kind != "bridge": continue
            if any(self.R0["edges"][i].name == "Marylebone Flyover" for i in d.ids):
                self.marylebone.add(k)
                # Trimming the ramps for the roads below left three strips
                # of detached footway. None carries any of the upper road.
                d.shape = polys(shapely.union_all([p for p in poly_parts(d.shape) if p.intersection(d.road).area > 0]))
            for t, g in tr_:
                if t.get("bridge") in (None, "no") or not g.intersects(d.shape): continue
                near = posts.query(g.intersection(d.shape), predicate="dwithin", distance=0.25)
                if len(near):
                    x, z, y = np.asarray([(S["solids"][m][1], S["solids"][m][2], S["solids"][m][5]) for m in near]).T
                    same = near[np.abs(y - d.height(x, z)) < 0.5]
                    if len(same): g = g.difference(shapely.union_all(posts.geometries[same]).buffer(0.4, quad_segs=3))
                self.on_deck[k].append(("track", g))
        self.layers["path"] = [LineString(p).buffer(1.5 if t.get("highway") != "pedestrian" else 3.5) for _, t, p in lines(lambda t: t.get("highway") in ("footway", "path", "pedestrian", "cycleway", "bridleway") and t.get("footway") not in ("crossing", "sidewalk") and t.get("tunnel") is None and t.get("indoor") != "yes" and t.get("bridge") is None and (num(t.get("layer"), 0) or 0) == 0 and t.get("area") != "yes", b)]
        self.layers["green"] = flat([g for _, t, g in areas(GREEN, b)])
        self.materials = sorted({name for name, _ in S.get("materials", [])})
        for name in self.materials:
            self.layers["measured_" + name] = [g for n, g in S["materials"] if n == name]
        self.tree = {k: STRtree(v) if v else None for k, v in self.layers.items()}
        self.marks, self.props, self.trees, self.lamps, self.plates = (by_tile(S[k]) for k in ("marks", "props", "trees", "lamps", "plates"))
        self.wall_tree = STRtree([LineString(p) for _, p, _ in Z["walls"]]) if Z["walls"] else None; self.over = [LineString(c).buffer(float(np.max(h)) + 1.6, quad_segs=4) for c, h, e in zip(self.R0["centre"], self.R0["half"], self.R0["edges"]) if e.layer == 0 and not e.tunnel] + [LineString(w[0]).buffer(w[1] + 0.7, quad_segs=4) for w in load(f"graph_{area}")["ways"] if w[2] < 0]
        # Open a railway arch across the entire tarmac, including cycle
        # tracks and service entrances that have no routed centre line.
        self.over += self.layers["road"] + self.layers["drive"] + self.layers["track"]
        self.over_t = STRtree(self.over); self.raised = STRtree([r.shape for r in Z["rail"] + Z["foot"]] or [Polygon()])
        c = [shapely.point_on_surface(r["poly"]) for r in self.B]; self.bt = defaultdict(list)
        for k, p in enumerate(c): self.bt[self.B[k].get("tile", (int(p.x // TILE), int(p.y // TILE)))].append(k)

    def near(self, name, area):
        t = self.tree[name]
        if t is None: return Polygon()
        k = t.query(area, predicate="intersects"); q = [self.layers[name][i] for i in k]
        if self.snap: q = [shapely.make_valid(shapely.set_precision(p, 0.01)) for p in q]
        return polys(shapely.intersection(shapely.union_all(q, grid_size=self.snap), area, grid_size=self.snap)) if q else Polygon()

    def faces(self, cell):
        """Noded pieces covering the cell exactly, each with its class name."""
        pad = cell.buffer(16); g = {k: self.near(k, pad) for k in self.layers}
        # The last pass over lanes has already cut the archways and trimmed
        # obstructions. A wall above the road cannot also take away its tarmac.
        road = g["road"]
        g["building"] = g["building"].difference(road)
        for name in ("drive", "track"): g[name] = g[name].difference(g["margin"])
        street = shapely.union_all([g["road"].buffer(8.5), g["plaza"], g["square"], g["path"].buffer(1.5)]).difference(g["building"])
        touch = shapely.union_all([g["road"].buffer(0.3), g["plaza"], g["square"], g["path"]]); st = [p for p in poly_parts(street) if p.intersects(touch)]
        pave = shapely.union_all(st) if st else Polygon()
        order = [("hole", g["hole"]), ("building", g["building"]), ("island", g["island"]), ("crossing", g["crossing"].intersection(road)), ("bus", g["bus"].intersection(road)), ("cycle", g["cycle"].intersection(road)), ("red", g["red"].intersection(road)), ("setts", g["setts"].intersection(road)), ("road", road), ("track", g["track"]),
                 ("water", g["water"]), ("path", g["path"].intersection(g["green"])), ("green", g["green"].difference(g["plaza"].buffer(0))), ("plaza", g["plaza"]), ("square", g["square"]), ("drive", g["drive"]), ("rails", g["rails"]), ("pavement", pave)]
        # Survey patches may change finishes on either side of a kerb.
        # Keep the road width, crossings and refuges intact.
        measured = []
        for name in self.materials:
            patch = g["measured_" + name]
            if patch.is_empty: continue
            if CLASS[name][2] == 0:
                patch = patch.intersection(road)
            else:
                patch = patch.difference(road).difference(g["water"]).difference(g["track"])
            measured.append((name, polys(patch)))
        order[4:4] = measured
        return self.cut(order, cell, "yard")

    def deck_faces(self, k, cell):
        """The same cut for the top of one bridge or the floor of one underpass."""
        d = self.LV.decks[k]; here = cell.intersection(d.shape); road = d.road.intersection(here); un = lambda n: shapely.union_all([g for m, g in self.on_deck[k] if m == n] or [Polygon()]).intersection(road)
        f, c = self.cut([(n, un(n)) for n in ("crossing", "bus", "cycle", "red", "setts")] + [("road", road), ("track", shapely.union_all([g for m, g in self.on_deck[k] if m == "track"] or [Polygon()]).intersection(here)), ("pavement", polys(here))], cell, None); return f[c != None], c[c != None]

    def cut(self, order, cell, rest):
        cb = shapely.boundary(cell); x0, z0, x1, z1 = cell.bounds
        ls = [cb] + [LineString([(x, z0), (x, z1)]) for x in np.arange(x0 + 32, x1, 32)] + [LineString([(x0, z), (x1, z)]) for z in np.arange(z0 + 32, z1, 32)]
        order = [(name, polys(q)) for name, q in order]  # a stray line in a layer has no outline
        for _, q in order:
            if not q.is_empty: ls.append(shapely.intersection(shapely.boundary(q), cell))
        noded = shapely.union_all(shapely.set_precision(shapely.geometrycollections([l for l in ls if not l.is_empty]), 0.01), grid_size=0.01)
        f = np.array(shapely.get_parts(shapely.polygonize([noded]))); p = shapely.get_coordinates(shapely.point_on_surface(f)); cls = np.full(len(f), rest, object); todo = np.ones(len(f), bool)
        for name, q in order:
            if q.is_empty: continue
            shapely.prepare(q); m = todo & shapely.contains_xy(q, p[:, 0], p[:, 1]); cls[m] = {"path": "gravel", "green": "grass", "track": "cycle", "square": "plaza", "rails": "gravel"}.get(name, name); todo &= ~m
        return f, unsliver(f, cls)


def unsliver(f, cls):
    """Strips a few centimetres wide are left wherever two outlines nearly agree. Each joins the neighbour it shares most of its edge with."""
    thin = np.flatnonzero((2 * shapely.area(f) / np.maximum(shapely.length(f), 1e-9) < 0.07) & (cls != "building") & (cls != "hole") & (cls != None))
    if not len(thin): return cls
    rim = shapely.boundary(f); a, b = STRtree(f).query(f[thin], predicate="intersects"); i = thin[a]; k = (i != b) & (cls[b] != "building") & (cls[b] != "hole") & (cls[b] != None); i, b = i[k], b[k]; L = shapely.length(shapely.intersection(rim[i], rim[b])); out = cls.copy(); slim = np.zeros(len(f), bool); slim[thin] = True
    for q in thin:
        m = i == q
        if m.any(): w = L[m] * np.where(slim[b[m]], 0.3, 1.0); out[q] = cls[b[m][int(w.argmax())]] if w.max() > 0 else cls[q]
    return out


def by_tile(items):
    d = defaultdict(list)
    for q in items:
        if "pts" in q: x, _, z = np.mean(np.asarray(q["pts"]), 0)
        else: x, z = q["x"], q["z"]
        d[(int(x // TILE), int(z // TILE))].append(q)
    return d


def triangles(p: Polygon):
    rings = [np.asarray(r.coords)[:-1] for r in (p.exterior, *p.interiors)]; v = np.concatenate(rings); t = earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3).astype(np.int64)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; s = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); t[s > 0] = t[s > 0][:, ::-1]  # face up: counter-clockwise from above
    return v, t[np.abs(s) > 1e-7]


def refine(v, t, height, tol=0.015, inner=None):
    """Split edges until the flat triangles hug the surface. The choice depends only on the two ends of an edge, so both sides agree."""
    v = np.round(v, 2)
    for _ in range(7):
        e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, inv, uses = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(3, -1)
        a, b = v[u[:, 0]], v[u[:, 1]]; swap = (a[:, 0] > b[:, 0]) | ((a[:, 0] == b[:, 0]) & (a[:, 1] > b[:, 1])); a, b = np.where(swap[:, None], b, a), np.where(swap[:, None], a, b)
        L = np.hypot(*(b - a).T); ha, hb = height(a[:, 0], a[:, 1]), height(b[:, 0], b[:, 1]); err = np.zeros(len(u))
        for f in (0.25, 0.5, 0.75): m = a + (b - a) * f; err = np.maximum(err, np.abs(height(m[:, 0], m[:, 1]) - (ha + (hb - ha) * f)))
        cut = (err > (tol if inner is None else np.where(uses > 1, inner, tol))) & (L > 2.0)  # an outer edge is shared with the next surface, which must cut it in the same place
        if not cut.any(): break
        mid = np.full(len(u), -1); mid[cut] = len(v) + np.arange(cut.sum()); v = np.concatenate([v, np.round((a[cut] + b[cut]) / 2, 2)]); m0, m1, m2 = mid[inv[0]], mid[inv[1]], mid[inv[2]]; A, B, C = t.T; k = (m0 >= 0) * 1 + (m1 >= 0) * 2 + (m2 >= 0) * 4; out = [t[k == 0]]
        def put(sel, *tri): out.extend(np.stack([x[sel] for x in q], 1) for q in tri)
        put(k == 1, (A, m0, C), (m0, B, C)); put(k == 2, (B, m1, A), (m1, C, A)); put(k == 4, (C, m2, B), (m2, A, B))
        put(k == 3, (m0, B, m1), (A, m0, m1), (A, m1, C)); put(k == 6, (m1, C, m2), (B, m1, m2), (B, m2, A)); put(k == 5, (m2, A, m0), (C, m2, m0), (C, m0, B)); put(k == 7, (A, m0, m2), (m0, B, m1), (m2, m1, C), (m0, m1, m2)); t = np.concatenate(out)
    # Whole centimetres can turn a hair-thin triangle over or flatten it.
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; s = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); t[s > 0] = t[s > 0][:, ::-1]
    return v, t[np.abs(s) > 1e-6]


def chain(segs):
    """Join directed segments (start, end) with the same label into as few lines as possible. Points are integer pairs."""
    nxt = defaultdict(list); indeg = defaultdict(int)
    for a, b in segs: nxt[a].append(b); indeg[b] += 1
    out = []; starts = [p for p in nxt if indeg[p] != len(nxt[p]) or len(nxt[p]) != 1]
    for s in starts + list(nxt):
        while nxt.get(s):
            line = [s]; p = s
            while nxt.get(p):
                p = nxt[p].pop(); line.append(p)
                if len(nxt.get(p, ())) != 1 or indeg[p] != 1: break
            out.append(line)
    return out


def straighten(line, tol=1.5):
    """Drop points that sit on the line between their neighbours, in whole centimetres."""
    if len(line) < 3: return line
    p = np.asarray(line, float); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        d = p[b] - p[a]; L = float(np.hypot(*d)); w = p[a + 1:b] - p[a]; e = np.abs(w[:, 0] * d[1] - w[:, 1] * d[0]) / L if L > 1e-9 else np.hypot(*w.T); k = int(e.argmax())
        if e[k] > tol: keep[a + 1 + k] = True; st += [(a, a + 1 + k), (a + 1 + k, b)]
    return [line[i] for i in np.nonzero(keep)[0]]


def lay(f, cls, T, level_of_water=None):
    """Triangles for a set of pieces: positions, corners, material and normal. Steps of one kerb are in the heights already."""
    V, X, M, N, L, base = [], [], [], [], [], 0
    for name in NAMES:
        m = cls == name
        if not m.any() or name == "hole": continue
        mat, sf, up = CLASS[name]; groups = [(None, f[m])]
        if name == "water": lv = level_of_water(f[m]); groups = [(y, f[m][lv == y]) for y in np.unique(lv)]
        for wet, pieces in groups:
            vs, ts, n = [], [], 0
            for p in pieces:
                v, t = triangles(p)
                if len(t): vs.append(v); ts.append(t + n); n += len(v)
            if not vs: continue
            v = np.round(np.concatenate(vs), 2); t = np.concatenate(ts); v, inv = np.unique(v, axis=0, return_inverse=True); t = inv.reshape(-1)[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
            if not len(t): continue
            if wet is None:
                v, t = refine(v, t, T, inner=0.06 if name in ("yard", "grass", "gravel") else None); y = T(v[:, 0], v[:, 1]) + max(up, 0); e = 0.5; gx = (T(v[:, 0] + e, v[:, 1]) - T(v[:, 0] - e, v[:, 1])) / (2 * e); gz = (T(v[:, 0], v[:, 1] + e) - T(v[:, 0], v[:, 1] - e)) / (2 * e); q = np.sqrt(gx ** 2 + gz ** 2 + 1); nn = np.stack([-gx / q, 1 / q, -gz / q], 1)
            else: y = np.full(len(v), wet); nn = np.tile([0.0, 1.0, 0.0], (len(v), 1))
            V.append(np.c_[v[:, 0], y, v[:, 1]]); X.append(t + base); M.append(np.full(len(v), MAT[mat])); N.append(nn); L.append(np.full(len(t), SURF[sf])); base += len(v)
    if not V: return np.zeros((0, 3)), np.zeros((0, 3), np.int64), np.zeros(0, int), np.zeros((0, 3)), np.zeros(0, int)
    return np.concatenate(V), np.concatenate(X), np.concatenate(M), np.concatenate(N), np.concatenate(L)


def outlines(f, cls, T):
    """Kerb lines (road on the left) and the borders between different surfaces, both from the one cut of the ground."""
    seg = {}
    for q, c in zip(f, cls):
        for n, r in enumerate((q.exterior, *q.interiors)):
            k = np.round(np.asarray(r.coords) * 100).astype(np.int64); k = k[::-1] if (n == 0) == bool(shapely.is_ccw(r)) else k; k = [tuple(z) for z in k.tolist()]  # piece on the left of travel, seen from above
            for a, b in zip(k, k[1:]):
                if a != b: seg[(a, b)] = c
    low = {n for n, (_, _, up) in CLASS.items() if up == 0 and n != "hole"}; high = {n for n, (_, _, up) in CLASS.items() if up > 0}; kerb = []; sides = defaultdict(list); lab = lambda c: SURF[CLASS["pavement" if c == "building" else c][1]]
    for (a, b), c in seg.items():
        o = seg.get((b, a))
        if o is None: continue
        if c in low and o in high: kerb.append((a, b))
        if a < b:
            sl, sr = lab(c), lab(o)
            if sl != sr: sides[(sl, sr)].append((a, b)) if sl < sr else sides[(sr, sl)].append((b, a))
    return [drape(T, np.asarray(straighten(l), float) / 100) for l in chain(kerb)], [(k, straighten(l)) for k, s in sides.items() for l in chain(s)]


def street_level(g, cell, faces, classes):
    """Height of the paved surface beside a deck. Unpaved ground and water are not streets."""
    def index(f, names):
        keep = np.isin(names, [name for name, (mat, _, _) in CLASS.items() if mat and MAT[mat] <= MAT["plaza"]])
        return STRtree(f[keep]), names[keep]

    local = index(faces, classes)
    margin = None
    def at(x, z):
        nonlocal margin
        tree, names = local
        if not shapely.intersects_xy(cell, x, z):
            # A ramp can end right at the tile seam. Sample across it too.
            if margin is None:
                margin = index(*g.faces(shapely.envelope(cell.buffer(3))))
            tree, names = margin
        hit = tree.query(Point(x, z), predicate="intersects")
        if len(hit): return float(g.T(x, z)) + CLASS[names[hit[0]]][2]
    return at


def bake(g: Ground, i: int, j: int):
    cell = box(TILE * i, TILE * j, TILE * (i + 1), TILE * (j + 1)); cb = cell.bounds; f, cls = g.faces(cell); T = g.T; wt = g.tree["water"]; bodies = g.Z["water"]
    def wet(pieces):
        out = []
        for q in pieces: k = wt.query(shapely.point_on_surface(q), predicate="intersects"); out.append(bodies[min(k, key=lambda x: bodies[x]["poly"].area)]["level"] if len(k) else 0.0)
        return np.array(out)
    parts = [lay(f, cls, T, wet)]; kerbs, surf = outlines(f, cls, T); mesh, walls, deck = Mesh(), [], []
    beside = None
    for k, d in enumerate(g.LV.decks):
        if not d.shape.intersects(cell): continue
        df, dc = g.deck_faces(k, cell)
        if len(df):
            p = lay(df, dc, d.height); parts.append(p); kerbs += outlines(df, dc, d.height)[0]; c = p[0][p[1]].mean(1); sky = shapely.contains_xy(d.open, c[:, 0], c[:, 2]) if d.kind == "under" and len(c) else np.zeros(len(c), bool); deck.append((p[0], p[1], p[4], np.where(sky, 2, 1 if d.kind == "under" else 0)))
        if d.kind == "bridge":
            if beside is None: beside = street_level(g, cell, f, cls)
            bridge(mesh, d, cb, walls, beside, k in g.marylebone)
        else: under(mesh, d, cb, walls, T)
    high = g.Z["rail"] + g.Z["foot"]; pad = cell.buffer(9)
    for k in g.raised.query(cell, predicate="intersects") if high else []:
        r = high[k]; local = polys(shapely.intersection(r.shape, pad)); near = g.over_t.query(local, predicate="intersects") if r.kind == "rail" else []; raised(mesh, r, local, cb, T, polys(shapely.union_all([g.over[x] for x in near]) if len(near) else Polygon()), walls)
    for k in wt.query(cell, predicate="intersects") if wt is not None else []: bank(mesh, bodies[k], cb, T)
    rails = []
    for k in g.wall_tree.query(cell, predicate="intersects") if g.wall_tree is not None else []:
        kind, p, h = g.Z["walls"][k]
        for a, b in zip(p, p[1:]):
            s = clip(a, b, cb)
            if s is None: continue
            a, b = s; L = float(np.hypot(*(b - a))); m = max(1, int(np.ceil(L / 7.5)))
            if L < 0.1: continue
            u = (b - a) / L; q = a + (b - a) * np.linspace(0, 1, m + 1)[:, None]; y = T(q[:, 0], q[:, 1]) + KERB
            if kind in ("fence", "guard_rail", "rail"):
                for c, e, y0, y1 in zip(q, q[1:], y, y[1:]): o = (c + e) / 2; rails.append(dict(kind="railing", x=o[0], y=(y0 + y1) / 2, z=o[1], heading=float(np.arctan2(u[1], u[0])), variant={"fence": 1, "rail": 0}.get(kind, 2), length=L / m))
            else: mesh.box(q, 0.7 if kind == "hedge" else 0.32, y - 0.4, y + h, GRASS if kind == "hedge" else CONCRETE)
            walls.append(((a + b) / 2, L / 2, u, float(y.min()) - 0.4, float(y.max()) + h, 2 if kind in ("fence", "guard_rail", "rail") else 1, 0.35 if kind == "hedge" else 0.06 if kind != "wall" else 0.16))
    if mesh.n: parts.append((np.concatenate(mesh.V), np.concatenate(mesh.X), np.concatenate(mesh.M), np.concatenate(mesh.N), None))
    n = np.cumsum([0] + [len(p[0]) for p in parts]); V = np.concatenate([p[0] for p in parts]); X = np.concatenate([p[1] + k for p, k in zip(parts, n)]); M = np.concatenate([p[2] for p in parts]); N = np.concatenate([p[3] for p in parts])
    # What lies under the middle of each 8 m square, for squares no outline crosses.
    cx, cz = np.meshgrid(np.arange(32) * 8 + 4 + TILE * i, np.arange(32) * 8 + 4 + TILE * j); lab = np.full(cx.size, SURF["pavement"], np.uint8); tr = STRtree(f); a, b = tr.query(shapely.points(cx.ravel(), cz.ravel()), predicate="intersects"); lab[a] = [SURF[CLASS["pavement" if cls[k] == "building" else cls[k]][1]] for k in b]
    return dict(V=V, X=X, M=M, N=N, kerbs=kerbs, surf=surf, lab=lab, deck=deck, walls=walls, rails=rails)


def drape(T, p, up=0.0, step=8.0):
    """A flat line laid on the street: x,y,z with a point at least every `step` metres."""
    p = np.asarray(p, float); out = [p[:1]]
    for a, b in zip(p, p[1:]): n = max(1, int(np.ceil(np.hypot(*(b - a)) / step))); out.append(a + (b - a) * (np.arange(1, n + 1)[:, None] / n))
    q = np.concatenate(out); return np.c_[q[:, 0], T(q[:, 0], q[:, 1]) + up, q[:, 1]]


def write(g: Ground, i, j, t, E, boroughs):
    ox, oz = TILE * i, TILE * j; T = g.T; names = {"": 0}; f = Blt(v=1, i=i, j=j); nid = lambda s: names.setdefault(s or "", len(names))
    # Triangles in an order that walks across the tile, corners numbered as they first appear: then almost every corner is new or was
    # seen a moment ago, and is stored as how far back that was (0 = new).
    # Test the final positions, including the Float32 conversion in the
    # loader. Rounding a long, thin face can reverse its winding.
    X = t["X"].copy()
    a, b, c = np.round(t["V"][:, [0, 2]], 2).astype(np.float32).astype(float)[X.T]
    ny = t["N"][X[:, 0], 1]
    flip = (np.abs(ny) > 0.5) & (((b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) - (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1])) * ny < 0)
    X[flip] = X[flip][:, ::-1]
    c = t["V"][X].mean(1); qx, qz = (np.clip((c[:, 0] - ox) / 4, 0, 63)).astype(np.int64), (np.clip((c[:, 2] - oz) / 4, 0, 63)).astype(np.int64); z = np.zeros(len(X), np.int64)
    for k in range(6): z |= ((qx >> k) & 1) << (2 * k) | ((qz >> k) & 1) << (2 * k + 1)
    X = X[np.lexsort((X.min(1), z, t["M"][X[:, 0]]))]; u, first = np.unique(X.ravel(), return_index=True); rank = u[np.argsort(first)]; new = np.zeros(len(t["V"]), np.int64); new[rank] = np.arange(len(rank)); X = new[X]; V, M, N = t["V"][rank], t["M"][rank], t["N"][rank]
    flat = X.ravel(); back = np.maximum.accumulate(np.r_[-1, flat])[:-1] + 1 - flat
    rel = lambda a: np.round((np.asarray(a, float) - np.array([ox, 0, oz])) * 100).astype(np.int64)
    # Two numbers of the normal are enough; 16 on the material says the third points down.
    r = rel(V); f.add("gx", r[:, 0], 1).add("gy", r[:, 1], 1).add("gz", r[:, 2], 1).add("gn", np.round(N[:, [0, 2]] * 127), 2).add("gm", M + 16 * (N[:, 1] < 0), 1).add("gb", back)
    def poly_lines(name, ls):
        f.add(name + "n", [len(l) for l in ls]); f.add(name, rel(np.concatenate(ls)) if ls else [], 3)
    poly_lines("kerb", [k for k in t["kerbs"] if len(k) > 1])
    ms = g.marks.get((i, j), []); poly_lines("mark", [m["pts"] for m in ms]); f.add("markk", [MARKS.index(m["kind"]) for m in ms]); f.add("markw", [m["width"] for m in ms], 0, 0.005); f.add("markt", [nid(m["text"]) for m in ms])
    bs = [g.B[k] for k in g.bt.get((i, j), [])]; rings = [x for b in bs for x in (b["ring"], *b["holes"])]
    f.add("br", [1 + len(b["holes"]) for b in bs]).add("bn", [len(x) for x in rings]).add("bp", np.round((np.concatenate(rings) - [ox, oz]) * 100) if rings else [], 2).add("be", np.concatenate([b["edges"] for b in bs]) if bs else [])
    f.add("bh", [[b["base"], b["eaves"], b["ridge"]] for b in bs], 0, 0.05); f.add("bs", [[ROOFS.index(b["roof"]), b["levels"], STYLES.index(b["style"])] for b in bs], 3); f.add("bf", np.concatenate([np.round((b["foot"] - b["base"]) / 0.05) for b in bs]) if bs else [], 1); f.add("bi", [[b["seed"], nid(b["hero"])] for b in bs]); f.add("bid", [b.get("bid", abs(int(b["id"])) % 2 ** 30) for b in bs])
    sh = [(k, s) for k, b in enumerate(bs) for s in b["shops"]]; f.add("sb", [k for k, _ in sh], 1).add("se", [[s["edge"], SHOPS.index(s["kind"]), nid(s["name"])] for _, s in sh]).add("sx", [[s["frm"], s["to"]] for _, s in sh], 0, 0.05)
    ps = g.props.get((i, j), []) + t["rails"]; ps.sort(key=lambda p: (PROPS.index(p["kind"]), p["x"])); f.add("pk", [PROPS.index(p["kind"]) for p in ps], 1).add("pp", rel([[p["x"], p["y"], p["z"]] for p in ps]) if ps else [], 3).add("pd", [p["heading"] for p in ps], 0, 0.002).add("pv", [p["variant"] for p in ps]).add("pl", [p.get("length") or 0 for p in ps], 0, 0.05).add("pt", [nid(p.get("text")) for p in ps])
    ts = sorted(g.trees.get((i, j), []), key=lambda p: p["x"]); f.add("tp", rel([[p["x"], p["y"], p["z"]] for p in ts]) if ts else [], 3).add("ts", [[p["height"] * 10, p["radius"] * 10, SPECIES.index(p["species"])] for p in ts], 3)
    ls = sorted(g.lamps.get((i, j), []), key=lambda p: p["x"]); f.add("lp", rel([[p["x"], p["y"], p["z"]] for p in ls]) if ls else [], 3).add("ls", [[p["height"] * 10, p["kelvin"] / 100, p["power"] * 10] for p in ls], 3)
    ns = g.plates.get((i, j), []); f.add("np", rel([[p["x"], p["y"], p["z"]] for p in ns]) if ns else [], 3).add("nd", [p["heading"] for p in ns], 0, 0.002).add("nn", [[nid(p["name"]), nid(boroughs[E[p["edge"]]["borough"]]), nid(E[p["edge"]]["postcode"])] for p in ns])
    f.meta["names"] = list(names); return f.write(OUT / "tiles" / f"{i}_{j}.blt"), len(bs)


_g = None
def _init(area):
    global _g
    _g = Ground(area); _g.places = load(f"where_{area}")

def _one(ij):
    for snap in (None, 0.01, 0.02):
        _g.snap = snap
        try: t = bake(_g, *ij); break
        except shapely.errors.GEOSException as x:
            if snap == 0.02: raise RuntimeError(f"tile {ij}: {x}")
    _g.snap = None; w = _g.places; n, b = write(_g, *ij, t, w["edges"], w["boroughs"])
    r = dict(surf=t["surf"], lab=t["lab"], deck=t["deck"], walls=t["walls"], bytes=n, buildings=b, tris=len(t["X"]), verts=len(t["V"]))
    save(f"tiles_{_g.area}/{ij[0]}_{ij[1]}", r); return ij, r


def finished(area) -> dict:
    """Results of tiles baked since anything they are made from last changed, so an interrupted bake carries on where it stopped."""
    made = [WORK / f"{k}_{area}.pkl" for k in ("roads", "surface", "terrain", "buildings", "street", "structures", "where")]; since = max(p.stat().st_mtime for p in made); out = {}
    for p in (WORK / f"tiles_{area}").glob("*.pkl"):
        ij = tuple(int(v) for v in p.stem.split("_"))
        if p.stat().st_mtime > since and (OUT / "tiles" / f"{p.stem}.blt").exists(): out[ij] = load(f"tiles_{area}/{p.stem}")
    return out


def run(area: str = "zone1", only=None) -> None:
    from .common import pool
    v = view_polygon(area); b = v.bounds; shapely.prepare(v)
    todo = [(i, j) for j in range(int(b[1] // TILE), int(b[3] // TILE) + 1) for i in range(int(b[0] // TILE), int(b[2] // TILE) + 1) if v.intersects(box(TILE * i, TILE * j, TILE * (i + 1), TILE * (j + 1))) and v.intersection(box(TILE * i, TILE * j, TILE * (i + 1), TILE * (j + 1))).area > 1]
    (WORK / f"tiles_{area}").mkdir(parents=True, exist_ok=True)
    if isinstance(only, set):
        kept = load(f"tiles_{area}")
        todo = [ij for ij in todo if ij in only]
    elif only:  # a local change: redo the tiles around it and keep the rest
        kept = load(f"tiles_{area}"); e, n, r = only; near = Polygon([(e - 530000 + a * r, 180000 - n + b * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); todo = [(i, j) for i, j in todo if near.intersects(box(TILE * i, TILE * j, TILE * (i + 1), TILE * (j + 1)))]
    else:
        kept = finished(area); todo = [ij for ij in todo if ij not in kept]
        if kept: print(f"  {len(kept)} tiles already done", flush=True)
    with Timer(f"{len(todo)} tiles"):
        _init(area)  # loaded once; the workers inherit it
        if len(todo) > 8:
            with pool() as p: done = dict(p.imap_unordered(_one, todo, chunksize=2))
        else: done = dict(map(_one, todo))
    done = {**kept, **done}
    for old in (OUT / "tiles").glob("*.blt"):
        if tuple(int(v) for v in old.stem.split("_")) not in done: old.unlink()
    save(f"tiles_{area}", done); by = [d["bytes"] for d in done.values()]
    print(f"  {len(done)} tiles, {sum(by) / 1e6:.1f} MB, average {np.mean(by) / 1000:.0f} KB, largest {max(by) / 1000:.0f} KB; triangles average {np.mean([d['tris'] for d in done.values()]):.0f}")
