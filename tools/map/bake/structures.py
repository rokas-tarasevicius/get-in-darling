"""Things that stand up from the ground sheet or hang over it: bridge slabs, parapets, underpass walls, river walls, viaducts, garden walls.

Each is a handful of plain polygons and thin boxes. They are cut by tile and added to the tile's ground mesh as concrete, so the view
needs nothing special to show them; the ones a cab can hit are also listed for the sim.
"""
from __future__ import annotations
import re
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from .carriageway import arclen, driveways
from .common import Timer, load, save, side_by_side, squares, view_polygon
from .decks import HEADROOM, PARAPET, SLAB, Deck, Laser
from .heights import Levels
from .osm import areas, lines, num, poly_parts, polys

THAMES = 1.8  # metres above datum: a little above half tide, so there is water to see over the river wall
CONCRETE, GRAVEL, GRASS = 9, 7, 6


class Rail(Deck):
    """A railway on a viaduct or bridge: same height sum as a road deck, no joins to the street."""
    def __init__(self, lines_): self.kind, self.ids, self.ends, self.terr = "rail", list(range(len(lines_))), [], None; self.line = lines_


def water_bodies(b, terr, laser):
    out = []
    for i, t, g in areas(lambda t: t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock") or t.get("amenity") == "fountain", b):
        g = polys(g.intersection(shapely.box(*b)))
        if g.is_empty: continue
        for q in poly_parts(g):
            if q.area < 3: continue
            x0, z0, x1, z1 = q.bounds; tidal = t.get("water") == "river" or "Thames" in t.get("name", "") or t.get("tidal") == "yes" or q.area > 200000 and t.get("water") not in ("lake", "pond", "reservoir")
            gx, gz = np.meshgrid(np.linspace(x0, x1, 24), np.linspace(z0, z1, 24)); m = shapely.contains_xy(q, gx, gz); p = shapely.point_on_surface(q); gx, gz = (gx[m], gz[m]) if m.any() else (np.array([p.x]), np.array([p.y]))
            if tidal: level = THAMES
            elif t.get("amenity") == "fountain": level = float(np.median(terr(gx, gz))) + 0.4
            else: rim = np.asarray(q.exterior.coords); level = min(float(np.nanpercentile(laser(laser.dtm, gx, gz), 30)), float(np.percentile(terr(rim[:, 0], rim[:, 1]), 20)) - 0.2)
            out.append(dict(poly=q, level=level, kind="river" if tidal else "basin" if t.get("amenity") == "fountain" else "lake"))
    return out


def track_level(r, low):
    """Height of the rails from the laser readings round each point (points by readings). Along the edge of a viaduct most of them fall on the street
    beside it, and the middle one with them: there the upper group counts."""
    top = np.nanmax(r, axis=1); y = np.nanpercentile(r, 50, axis=1); edge = top - y > 2
    upper = np.where(r > ((top + low) / 2)[:, None], r, np.nan)
    if edge.any(): y[edge] = np.nanpercentile(upper[edge], 50, axis=1)
    return y


def railways(b, laser, blds):
    """Raised track as slabs, with the height of the rails read from the laser away from station roofs."""
    bt = STRtree(blds); L, strips = [], []
    for _, t, p in lines(lambda t: t.get("railway") in ("rail", "light_rail", "subway") and t.get("bridge") not in (None, "no") and t.get("tunnel") is None and (num(t.get("layer"), 1) or 1) > 0, b):
        s = arclen(p)
        if s[-1] < 3: continue
        m = max(2, int(s[-1] / 6) + 1); u = np.linspace(0, s[-1], m); c = np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], 1); r = np.stack([laser(laser.dsm, c[:, 0] + a, c[:, 1] + d) for a in (-1.2, 0, 1.2) for d in (-1.2, 0, 1.2)], 1); low = laser(laser.dtm, c[:, 0], c[:, 1]); y = track_level(r, low)
        in_ = np.zeros(m, bool); k = bt.query(shapely.points(c), predicate="intersects")[0]; in_[k] = True; ok = ~in_ & np.isfinite(y)
        if ok.sum() < 2: continue
        y = np.interp(u, u[ok], y[ok]); y = np.array([np.median(y[max(0, k_ - 5):k_ + 6]) for k_ in range(m)]); w = np.exp(-0.5 * ((u[:, None] - u) / 14) ** 2); y = (w * y).sum(1) / w.sum(1)  # the edge of a viaduct reads as the ground beside it now and then
        if np.nanmedian(y - low) < 1.5: continue
        L.append((c, u, y, np.full(m, 2.0))); strips.append(LineString(p).buffer(2.35, cap_style="flat"))
    if not strips: return []
    body = shapely.union_all(strips).buffer(1.4, join_style="mitre").buffer(-1.2, join_style="mitre").simplify(0.15); out = []; lt = STRtree([LineString(l[0]) for l in L])
    for q in poly_parts(body):
        k = lt.query(q, predicate="intersects")
        if q.area > 20 and len(k): r = Rail([L[i] for i in k]); r.shape = q; out.append(r)
    return out


def footbridges(b, laser, blds, decks=(), wet=None):
    out = []; bt = STRtree(blds); over = STRtree([d.shape.buffer(1.5) for d in decks if d.kind == "bridge"] or [Point(1e7, 1e7).buffer(1)])
    for _, t, p in lines(lambda t: t.get("highway") in ("footway", "pedestrian", "cycleway", "path") and t.get("bridge") not in (None, "no") and t.get("indoor") != "yes" and t.get("area") != "yes" and t.get("covered") != "yes", b):
        s = arclen(p); l = LineString(p)
        if s[-1] < 7 or sum(over.geometries[k].intersection(l).length for k in over.query(l, predicate="intersects")) > 0.4 * s[-1]: continue  # the pavement of a road bridge, which has one already
        m = max(2, int(s[-1] / 4) + 1); u = np.linspace(0, s[-1], m); c = np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], 1); y = np.nanmedian(np.stack([laser(laser.dsm, c[:, 0] + a, c[:, 1] + d) for a, d in ((0, 0), (0.7, 0), (-0.7, 0), (0, 0.7), (0, -0.7))], 1), axis=1); low = laser(laser.dtm, c[:, 0], c[:, 1]); d = np.abs(y - np.nanmedian(y)); ok = np.isfinite(y) & (d < 4) & (y - low < 22)
        if ok.sum() < 2 or np.nanmedian((y - low)[ok]) < 2.2 and not (wet is not None and l.intersection(wet).length > 0.3 * s[-1]): continue  # low bridges count only over water, like the Blue Bridge in St James's Park
        y = np.interp(u, u[ok], y[ok]); w = np.exp(-0.5 * ((u[:, None] - u) / 7) ** 2); y = (w * y).sum(1) / w.sum(1); r = Rail([(c, u, y, np.full(m, 1.4))]); r.kind = "foot"; r.shape = LineString(p).buffer((num(t.get("width")) or 3.0) / 2, cap_style="flat", join_style="mitre"); out.append(r)
    return out


OPEN_GROUND = {"Parliament Square", "Parliament Square Garden", "Leicester Square", "Finsbury Square", "Dean's Yard", "Potters Fields Park", "Granary Square", "Trafalgar Square", "Bernie Spain Gardens", "Victoria Tower Gardens", "Jubilee Gardens", "Paternoster Square"}


BIG_PARKS = {"Hyde Park", "Kensington Gardens", "The Green Park", "Green Park", "Holland Park"}


def garden_rails(b, road, blds, have, main=()):
    """Iron railings along the street sides of garden squares and small parks, where the map has none, with a gate at every path."""
    rt, bt, ht = STRtree(road), STRtree(blds), STRtree([LineString(p) for _, p, _ in have] or [LineString([(1e7, 1e7), (1e7, 1e7 + 1)])]); out = []; cut = lambda q, tree, d: shapely.union_all([shapely.intersection(tree.geometries[k], q.envelope.buffer(6)).buffer(d, quad_segs=2) for k in tree.query(q, predicate="dwithin", distance=d)] or [Polygon()])
    ways = STRtree([LineString(p) for _, t, p in lines(lambda t: "highway" in t and t.get("tunnel") is None and t.get("area") != "yes", b)])
    mt = STRtree(list(main) or [Polygon()])
    for _, t, g in areas(lambda t: t.get("leisure") in ("garden", "park") and "roof" not in t.get("garden:type", "") and t.get("indoor") != "yes" and (num(t.get("layer"), 0) or 0) == 0 and "building" not in t, b):
        name = t.get("name", "")
        if name in OPEN_GROUND or not (t.get("access") == "private" or t.get("garden:type") in ("residential", "community") or re.search(r"\b(Square|Gardens?|Churchyard|Crescent|Park|Green|Place|Terrace)\b", name)): continue
        for q in poly_parts(g):
            big = name in BIG_PARKS and q.area > 90000
            if not (350 < q.area < 90000 or big): continue
            for ring in shapely.get_parts(shapely.boundary(q.buffer(-0.25))):
                near = mt if big else rt; side = ring.intersection(cut(ring, near, 14.0)) if len(near.query(ring, predicate="dwithin", distance=14)) else None
                if side is None or side.is_empty: continue
                side = side.difference(shapely.union_all([cut(side, ht, 2.5), cut(side, ways, 1.6), cut(side, bt, 0.6), cut(side, rt, 0.4)]))
                out += [("rail", np.asarray(l.simplify(0.05).coords), 1.3) for l in shapely.get_parts(shapely.line_merge(side) if side.geom_type == "MultiLineString" else side) if l.geom_type == "LineString" and l.length > 2.5]
    print(f"    {len(out)} lengths of railing round gardens, {sum(arclen(p)[-1] for _, p, _ in out) / 1000:.1f} km"); return out


def barriers(b, road, blds, river, main=()):
    """Garden, yard and river walls, fences and hedges near enough to a street to matter, cut clear of carriageways and buildings."""
    near = STRtree(blds); out = []; rt = STRtree(road); mapped = lambda t: t.get("barrier") in ("wall", "retaining_wall", "city_wall", "fence", "hedge", "guard_rail", "jersey_barrier") and (num(t.get("layer"), 0) or 0) == 0 and t.get("location") != "underground" and t.get("indoor") != "yes"
    rims = [(i, t, np.asarray(r.coords)) for i, t, g in areas(mapped, b) if i < 0 for q in poly_parts(g) for r in (q.exterior, *q.interiors)]  # gardens made of several lines that carry their fence as a tag
    for _, t, p in lines(mapped, b) + rims:
        l = LineString(p)
        if not len(rt.query(l, predicate="dwithin", distance=26)): continue
        k = near.query(l, predicate="dwithin", distance=0.3); r = rt.query(l, predicate="dwithin", distance=0.35)
        if len(k): l = l.difference(shapely.union_all([near.geometries[i].buffer(0.3, quad_segs=2) for i in k]))
        if len(r) and not l.is_empty: l = l.difference(shapely.union_all([rt.geometries[i].intersection(l.envelope.buffer(3)).buffer(0.35, quad_segs=2) for i in r]))
        kind = t["barrier"]; h = num(t.get("height")); h = h if h and 0.3 < h < 6 else {"wall": 1.9, "retaining_wall": 1.0, "city_wall": 5.0, "fence": 1.5, "hedge": 1.4, "guard_rail": 1.0, "jersey_barrier": 0.9}[kind]
        if kind == "wall" and t.get("height") is None and river is not None and l.distance(river) < 9: h = 1.1
        for q in shapely.get_parts(l):
            if q.geom_type == "LineString" and q.length > 0.8: out.append((kind, np.asarray(q.simplify(0.05).coords), h))
    return out + garden_rails(b, road, blds, out, main)


def river_walls(bodies, road, blds, walls, decks):
    """The granite wall along the embankments, wherever a street runs beside the river and no wall is mapped."""
    out = []; have = [LineString(p).buffer(4) for _, p, _ in walls]; ht = STRtree(have) if have else None; b = STRtree(blds); rt = STRtree(road)
    # A lane sweep opens separate slots, leaving short blocks between
    # the lanes. Open the full carriageway at a low abutment instead.
    seen = set()
    bridges = [d for d in decks if d.kind == "bridge"]
    spans = STRtree([d.shape for d in bridges])
    for w in bodies:
        if w["kind"] != "river": continue
        for q in [shapely.LineString([a, c]) for ring in shapely.get_parts(shapely.boundary(w["poly"])) for a, c in zip(*(lambda v: (v[:-1], v[1:]))(np.asarray(shapely.segmentize(ring, 40).coords)))]:
            if not len(rt.query(q, predicate="dwithin", distance=24)): continue
            k = b.query(q, predicate="dwithin", distance=2.0); q = q.difference(shapely.union_all([b.geometries[i].buffer(2) for i in k])) if len(k) else q
            k = ht.query(q, predicate="intersects") if ht is not None else []; q = q.difference(shapely.union_all([have[i] for i in k])) if len(k) else q
            k = rt.query(q, predicate="dwithin", distance=0.3)
            cut = [rt.geometries[i] for i in k]
            for i in spans.query(q, predicate="intersects"):
                d = bridges[i]
                x, z = shapely.get_coordinates(q.intersection(d.shape)).T
                if np.any(d.height(x, z) < d.terr(x, z) + 1.6): cut.append(d.shape)
            if cut: q = q.difference(shapely.union_all(cut).buffer(0.3))
            for r in shapely.get_parts(q):
                if r.geom_type != "LineString" or r.length <= 2: continue
                key = r.normalize()
                if key in seen: continue
                seen.add(key)
                out.append(("wall", np.asarray(r.simplify(0.1).coords), 1.1))
    return out


def gaps(walls, ways, terr):
    """Open every wall and fence where a road crosses it, which at the end of a bridge the map does not say. A wall far below a bridge stays whole."""
    tree = STRtree([LineString(w[0]) for w in ways]); out = []; opened = 0
    for kind, p, h in walls:
        l = LineString(p); cut = []
        for j in tree.query(l, predicate="dwithin", distance=1.7):
            q, half, lv, y = ways[j]; c = shapely.get_coordinates(shapely.intersection(l, tree.geometries[j].buffer(half + 0.4)))
            if not len(c): continue
            foot = float(np.mean(terr(c[:, 0], c[:, 1]))); near = float(np.interp(0, [0], [y[int(np.hypot(*(q - c.mean(0)).T).argmin())]]))
            if foot - 1.0 < near + 1.9 and foot + h > near + 0.25: cut.append(tree.geometries[j].buffer(half + 0.4))
        if cut: l = l.difference(shapely.union_all(cut)); opened += 1
        out += [(kind, np.asarray(q.coords), h) for q in shapely.get_parts(l) if q.geom_type == "LineString" and q.length > 0.6]
    print(f"  opened {opened} walls and fences where a road runs through"); return out


_env = None
def _part(name):
    b, LV, laser, blds, road, river, wet, main = _env; return railways(b, laser, blds) if name == "rail" else footbridges(b, laser, blds, LV.decks, wet) if name == "foot" else barriers(b, road, blds, river, main)


def run(area: str = "zone1") -> None:
    b = view_polygon(area).buffer(60).bounds; laser = Laser(b); LV = Levels(area); S = load(f"surface_{area}"); B = load(f"buildings_{area}"); blds = [r["poly"] for r in B if r["base"] < r["ground"] + 1.5]
    global _env
    from .decks import approaches
    road = S["pieces"] + driveways(b) + approaches(LV.decks)
    _env = (b, LV, laser, blds, road)
    with Timer("water"): bodies = water_bodies(b, LV.street, laser)
    river = shapely.union_all([w["poly"] for w in bodies if w["kind"] == "river"] or [Polygon()]); _env += (river if not river.is_empty else None, shapely.union_all([w["poly"] for w in bodies] or [Polygon()])); R = load(f"roads_{area}"); _env += ([q for q, e in zip(R["ribbon"], R["edges"]) if e.cls in ("trunk", "primary", "secondary") and not e.bridge],)
    rail, foot, walls = side_by_side(_part, ["rail", "foot", "walls"], least=2); walls += river_walls(bodies, road, blds, walls, LV.decks)
    walls = gaps(walls, load(f"graph_{area}")["ways"], LV.street)
    save(f"structures_{area}", dict(water=bodies, rail=rail, foot=foot, walls=walls)); print(f"  water {len(bodies)}, raised railways {len(rail)}, footbridges {len(foot)}, walls and fences {len(walls)} ({sum(arclen(p)[-1] for _, p, _ in walls) / 1000:.0f} km)")


# --- turning them into triangles -------------------------------------------------------------------------------------------------

class Mesh:
    """Loose triangles with a material and a normal per corner. `flip` marks a surface that faces down."""
    def __init__(self): self.V, self.N, self.M, self.X, self.n = [], [], [], [], 0

    def put(self, v, t, n, mat):
        if not len(t): return
        self.V.append(np.asarray(v, float)); self.N.append(np.broadcast_to(np.asarray(n, float), (len(v), 3))); self.M.append(np.full(len(v), mat)); self.X.append(np.asarray(t, np.int64) + self.n); self.n += len(v)

    def quad(self, a, b, a0, a1, b0, b1, mat):
        """Upright face from a to b (x,z), between heights a0..a1 and b0..b1, facing left of the way from a to b, seen from above."""
        d = np.asarray(b, float) - a; L = float(np.hypot(*d))
        if L < 0.01 or (a1 - a0 < 0.01 and b1 - b0 < 0.01): return
        n = np.array([d[1] / L, 0, -d[0] / L]); v = [(a[0], a0, a[1]), (b[0], b0, b[1]), (b[0], b1, b[1]), (a[0], a1, a[1])]; self.put(v, [(0, 2, 1), (0, 3, 2)], n, mat)

    def box(self, p, w, base, top, mat):
        """A wall `w` thick along a line: two sides and a flat top. `base` and `top` are heights at each point."""
        p = np.asarray(p, float)
        for k in range(len(p) - 1):
            a, b = p[k], p[k + 1]; d = b - a; L = float(np.hypot(*d))
            if L < 0.05: continue
            n = np.array([d[1], -d[0]]) / L * w / 2
            self.quad(a + n, b + n, base[k], top[k], base[k + 1], top[k + 1], mat); self.quad(b - n, a - n, base[k + 1], top[k + 1], base[k], top[k], mat)
            v = [(a[0] + n[0], top[k], a[1] + n[1]), (b[0] + n[0], top[k + 1], b[1] + n[1]), (b[0] - n[0], top[k + 1], b[1] - n[1]), (a[0] - n[0], top[k], a[1] - n[1])]; self.put(v, [(0, 2, 1), (0, 3, 2)], (0, 1, 0), mat)


def clip(a, b, c):
    """The part of segment a-b inside a tile, direction kept, or None."""
    d = b - a; t0, t1 = 0.0, 1.0
    for k, lo, hi in ((0, c[0], c[2]), (1, c[1], c[3])):
        if abs(d[k]) < 1e-12:
            if a[k] < lo or a[k] >= hi: return None
        else:
            u, v = (lo - a[k]) / d[k], (hi - a[k]) / d[k]; t0, t1 = max(t0, min(u, v)), min(t1, max(u, v))
    return (a + d * t0, a + d * t1) if t1 - t0 > 1e-9 else None


def steps(poly, cell, H, step=6.0):
    """`ring_steps` with the height at both ends of each, found in one go."""
    l = list(ring_steps(poly, cell, step))
    if not l: return []
    p = np.array(l); y = H(p[:, :, 0].ravel(), p[:, :, 1].ravel()).reshape(-1, 2); return [(a, b, float(u), float(v)) for (a, b), (u, v) in zip(l, y)]


def ring_steps(poly, cell, step=6.0):
    """Every outline segment inside a tile, short enough to follow a slope, with the shape on its left seen from above."""
    for n, r in ((i, x) for q in poly_parts(poly) for i, x in enumerate((q.exterior, *q.interiors))):
        c = np.asarray(r.coords); c = c[::-1] if (n == 0) == bool(shapely.is_ccw(r)) else c
        for a, b in zip(c, c[1:]):
            s = clip(a, b, cell)
            if s is None: continue
            a, b = s; m = max(1, int(np.ceil(np.hypot(*(b - a)) / step)))
            for k in range(m): yield a + (b - a) * k / m, a + (b - a) * (k + 1) / m


def sheet(mesh, poly, height, mat, down=False, tol=0.04):
    from .tiles import refine, triangles
    for q in poly_parts(poly):
        v, t = triangles(q)
        if not len(t): continue
        v, t = refine(v, t, height, tol)
        if len(t): mesh.put(np.c_[v[:, 0], height(v[:, 0], v[:, 1]), v[:, 1]], t[:, ::-1] if down else t, (0, -1, 0) if down else (0, 1, 0), mat)


def at_join(d, p, u):
    """Is this bit of outline the open end of a structure, where the street runs onto it?"""
    for i, e in d.ends:
        c, s, _, h = d.line[d.ids.index(i)]; k = 0 if e == 0 else -1; o = c[1] - c[0] if k == 0 else c[-1] - c[-2]; o = o / max(1e-9, np.hypot(*o))
        if np.hypot(*(p - c[k])) < h[k] + 4.5 and abs(u @ o) < 0.55: return True
    return False


TOWER_CENTRE = np.array([3673., -265.])
TOWER_AXIS = np.array([np.sin(np.radians(21.5)), -np.cos(np.radians(21.5))])


def tower_ironwork(a, b, u, level):
    """Fraction of a side covered by tower-bridge.glb, including both moving leaves."""
    if not 9.6 <= level <= 13.56 or abs(u @ TOWER_AXIS) < 0.95: return None
    x, z = (a + b) / 2 - TOWER_CENTRE
    if not 7 <= abs(z * TOWER_AXIS[0] - x * TOWER_AXIS[1]) <= 11.8: return None
    # Clip at the actual ends of the model. A six metre step can straddle
    # an abutment, where the concrete parapet must continue up the approach.
    s = (a - TOWER_CENTRE) @ TOWER_AXIS
    length = (b - a) @ TOWER_AXIS
    lo, hi = sorted(((-155 - s) / length, (155 - s) / length))
    if hi > 0 and lo < 1: return max(0., lo), min(1., hi)


def marylebone_piers(mesh, d, cell, solids):
    """Flared concrete supports in the central reservation on either side of Edgware Road.

    The crossing and cycle docks limit the two inner positions. The spacing
    along the ramps is estimated. None of the bases sit on the roads below.
    """
    for x, z, angle in [(-3020, -1700, 0), (-2993, -1700, 0), (-2964, -1700, 0),
                        (-2927.6, -1706, 8), (-2895, -1709, 12), (-2865, -1717, 16)]:
        if not (cell[0] <= x < cell[2] and cell[1] <= z < cell[3]): continue
        a = np.radians(angle)
        across = np.array([np.sin(a), np.cos(a)])
        along = np.array([across[1], -across[0]])
        m = np.array([x, z])
        bottom = float(d.terr(x, z)) - 0.25
        top = float(d.height(x, z)[0]) - SLAB
        # The concrete stem meets a shallow flared cap. Keep its inclined
        # underside distinct from the vertical faces and the deck parapet.
        shoulder = top - 0.65
        def ring(side, reach):
            return [m + i * side * along + j * reach * across for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        base, cap = ring(1.05, 2.1), ring(3.15, 5.35)
        for i in range(4):
            mesh.quad(base[i - 1], base[i], bottom, shoulder, bottom, shoulder, CONCRETE)
            v = np.array([(p[0], y, p[1]) for p, y in ((base[i - 1], shoulder), (base[i], shoulder),
                                                        (cap[i], top + 0.25), (cap[i - 1], top + 0.25))])
            n = np.cross(v[2] - v[0], v[1] - v[0])
            mesh.put(v, [(0, 2, 1), (0, 3, 2)], n / np.linalg.norm(n), CONCRETE)
        solids.append((m, 2.1, across, bottom, top, 1, 1.05))


def level_exit(p, u, y, beside):
    """The same two probes as the view's overDrop. A narrow ledge alone is not a pavement. Returns the street's height at the edge, or None."""
    outside = np.array([-u[1], u[0]])
    for distance in (1.3, 2.6):
        ground = beside(*(p + distance * outside))
        if ground is None or abs(ground - y) >= 1: return None
    edge = beside(*(p + 0.15 * outside))
    return ground if edge is None else edge


def bridge(mesh, d, cell, solids, beside, marylebone=False):
    """Slab, underside and parapets. The top is laid with the tile's other surfaces."""
    here = polys(d.shape.intersection(shapely.box(*cell)))
    if here.is_empty: return
    H = lambda x, z: d.height(x, z); sheet(mesh, here, lambda x, z: H(x, z) - SLAB, CONCRETE, down=True, tol=0.1)
    if marylebone: marylebone_piers(mesh, d, cell, solids)
    for a, b, ya, yb in steps(d.shape, cell, H):
        L = float(np.hypot(*(b - a)))
        if L < 0.02: continue
        u = (b - a) / L
        if at_join(d, (a + b) / 2, u): continue
        ga, gb = float(d.terr(*a)), float(d.terr(*b)); fa, fb = (min(y - SLAB, g - 0.3) if y - g < 3.4 else y - SLAB for y, g in ((ya, ga), (yb, gb)))  # near its ends a bridge stands on solid ground, not on air
        n = np.array([u[1], -u[0]]) * 0.3
        panel = tower_ironwork(a, b, u, (ya + yb) / 2)
        level = None if panel else level_exit((a + b) / 2, u, (ya + yb) / 2 + 0.12, beside)
        if level is not None:
            # The pavement continues across the join, so neither a parapet
            # nor a solid belongs here. Only a step between the two shows.
            if max(ya, yb) + 0.12 > level + 0.02: mesh.quad(b, a, min(yb + 0.02, level - 0.1), yb + 0.12, min(ya + 0.02, level - 0.1), ya + 0.12, CONCRETE)
            continue
        solids.append(((a + b + n) / 2, L / 2, u, min(ya, yb) - 0.6, max(ya, yb) + PARAPET + 0.12))
        if panel:
            # Keep the slab up to the pavement and the whole collision
            # barrier. Only the visible part above the kerb is supplied by the model.
            mesh.quad(b, a, fb, yb + 0.12, fa, ya + 0.12, CONCRETE)
            lo, hi = panel
            if lo == 0 and hi == 1: continue
            if lo > 0: b, yb = a + lo * (b - a), ya + lo * (yb - ya)
            else: a, ya = a + hi * (b - a), ya + hi * (yb - ya)
            fa, fb = ya + 0.12, yb + 0.12
            p, q, h = (b + n, b, fb) if lo > 0 else (a, a + n, fa)
            mesh.quad(p, q, h, h + PARAPET, h, h + PARAPET, CONCRETE)
        mesh.quad(b, a, fb, yb + PARAPET + 0.12, fa, ya + PARAPET + 0.12, CONCRETE)  # outside
        mesh.quad(a + n, b + n, ya + 0.12, ya + PARAPET + 0.12, yb + 0.12, yb + PARAPET + 0.12, CONCRETE)
        v = [(a[0], ya + PARAPET + 0.12, a[1]), (b[0], yb + PARAPET + 0.12, b[1]), (b[0] + n[0], yb + PARAPET + 0.12, b[1] + n[1]), (a[0] + n[0], ya + PARAPET + 0.12, a[1] + n[1])]; mesh.put(v, [(0, 1, 2), (0, 2, 3)], (0, 1, 0), CONCRETE)


def under(mesh, d, cell, solids, terr):
    """Retaining walls, tunnel walls and roof. Walls face the road; the parapet at street level faces both ways."""
    box_ = shapely.box(*cell); shut = polys(d.shape.difference(d.open.buffer(0.02))).intersection(box_); H = d.height
    if not shut.is_empty: sheet(mesh, polys(shut), lambda x, z: H(x, z) + HEADROOM, CONCRETE, down=True, tol=0.1)
    shapely.prepare(d.open)
    for a, b, ya, yb in steps(d.shape, cell, H, 4.0):
        L = float(np.hypot(*(b - a)))
        if L < 0.02: continue
        u = (b - a) / L; m = (a + b) / 2
        if at_join(d, m, u): continue
        inner = m + np.array([u[1], -u[0]]) * 0.25; sky = bool(shapely.intersects_xy(d.open, inner[0], inner[1]))
        if sky:
            ta, tb = (float(terr(*q)) + 0.12 for q in (a, b)); rise = 0.95 if max(ta - ya, tb - yb) > 0.45 else 0.0
            if rise == 0 and max(ta - ya, tb - yb) < 0.05: continue
            mesh.quad(a, b, ya, max(ya, ta + rise), yb, max(yb, tb + rise), CONCRETE)
            if rise: mesh.quad(b, a, tb, tb + rise, ta, ta + rise, CONCRETE); solids.append((m, L / 2, u, min(ya, yb) - 0.5, max(ta, tb) + rise))
        else: mesh.quad(a, b, ya, ya + HEADROOM, yb, yb + HEADROOM, CONCRETE); solids.append((m, L / 2, u, min(ya, yb) - 0.5, max(ya, yb) + HEADROOM))
    if not d.open.is_empty and not shut.is_empty:  # the face above each tunnel mouth
        for a, b in ring_steps(polys(d.shape.difference(d.open.buffer(0.02))), cell, 4.0):
            m = (a + b) / 2; L = float(np.hypot(*(b - a)))
            if L < 0.05 or d.open.distance(Point(m)) > 0.1: continue
            ya, yb = H([a[0], b[0]], [a[1], b[1]]); ta, tb = (float(terr(*q)) + 1.07 for q in (a, b))
            if ta > ya + HEADROOM: mesh.quad(b, a, yb + HEADROOM, tb, ya + HEADROOM, ta, CONCRETE); mesh.quad(a, b, ta - 1.0, ta, tb - 1.0, tb, CONCRETE)


def raised(mesh, r, shape, cell, terr, over, solids):
    """A railway or footbridge: open underneath where a street passes, solid brickwork down to the ground where it does not."""
    box_ = shapely.box(*cell); here = polys(shape.intersection(box_))  # `shape` is the part near this tile
    if here.is_empty: return
    near = [l for l in r.line if l[0][:, 0].max() > cell[0] - 30 and l[0][:, 0].min() < cell[2] + 30 and l[0][:, 1].max() > cell[1] - 30 and l[0][:, 1].min() < cell[3] + 30]; H, thick = (Rail(near) if near else r).height, 1.5 if r.kind == "rail" else 0.6; sheet(mesh, here, H, GRAVEL if r.kind == "rail" else CONCRETE, tol=0.1); span = polys(shape.intersection(over)) if r.kind == "rail" else shape; mass = polys(shape.difference(over)) if r.kind == "rail" else Polygon(); rail = 1.0
    if not span.is_empty: sheet(mesh, polys(span.intersection(box_)), lambda x, z: H(x, z) - thick, CONCRETE, down=True, tol=0.15)
    edge = shapely.boundary(shape)
    for a, b, ya, yb in steps(span, cell, H):
        lip = rail if edge.distance(Point((a + b) / 2)) < 0.05 else 0.0
        if lip: mesh.quad(b, a, yb - thick, yb + lip, ya - thick, ya + lip, CONCRETE); mesh.quad(a, b, ya, ya + lip, yb, yb + lip, CONCRETE)
    for a, b, ya, yb in steps(mass, cell, H):
        L = float(np.hypot(*(b - a)))
        if L < 0.02: continue
        ga, gb = float(terr(*a)) - 0.2, float(terr(*b)) - 0.2; lip = rail if edge.distance(Point((a + b) / 2)) < 0.05 else -thick * 0
        mesh.quad(b, a, gb, yb + lip, ga, ya + lip, CONCRETE); lip and mesh.quad(a, b, ya, ya + lip, yb, yb + lip, CONCRETE); solids.append(((a + b) / 2, L / 2, (b - a) / L, min(ga, gb), max(ya, yb)))


def bank(mesh, w, cell, terr):
    """The upright edge between the ground and the water."""
    for a, b in ring_steps(w["poly"], cell):
        ga, gb = float(terr(*a)) + 0.12, float(terr(*b)) + 0.12; y = w["level"]
        if w["kind"] == "basin": mesh.quad(b, a, gb - 0.1, y + 0.12, ga - 0.1, y + 0.12, CONCRETE); mesh.quad(a, b, y - 0.3, y + 0.12, y - 0.3, y + 0.12, CONCRETE)
        elif max(ga, gb) > y: mesh.quad(a, b, y - 0.8, max(ga, y), y - 0.8, max(gb, y), CONCRETE)
