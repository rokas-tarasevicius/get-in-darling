"""Step 7. Everything on the street: markings, crossings, lamps, signals, trees, furniture, parked cars, railings and name plates.

Mapped things go where the map says. The rest is spaced the way a London borough would do it.
`heading` on a prop is the way its front faces. For 'signal' and 'signal-ped', `variant` is group * 8 + phase, so the view can light them.
"""
from __future__ import annotations
import math
import os
import re
import sys
from collections import defaultdict
from pathlib import Path
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from scipy.ndimage import gaussian_filter, maximum_filter
from .common import REPO, Timer, load, save, side_by_side, squares, view_polygon
from .carriageway import Caster, arclen, right_normals, driveways
from . import edits
from .decks import approaches, level_of
from .heights import Levels, mosaic, rasterize
from .lanes import at_s, cut, heading, tracked, wrap
from .buildings import huts
from .osm import areas, lines, node_xy, num, osm, poly_parts, polys

SETT = {"sett", "cobblestone", "unhewn_cobblestone", "cobblestone:flattened", "bricks", "brick"}
rnd = lambda *k: (hash(tuple(round(float(v), 2) if isinstance(v, (float, np.floating)) else v for v in k)) & 0xFFFFFF) / 0x1000000


def unit(d): return d / max(1e-9, float(np.hypot(*d)))


# TfL's red routes that the map does not call a trunk road. Seen in the panoramas of 2023 to 2026 (`paint-traces` and by eye); Albert and Chelsea
# Embankment and St George's Road are the same roads further on.
RED_ROUTES = {"York Road", "Pentonville Road", "Farringdon Road", "Farringdon Street", "Stamford Street", "Southwark Street", "Blackfriars Underpass", "New Bridge Street",
              "Blackfriars Bridge", "Blackfriars Road", "London Road", "Upper Thames Street", "Lower Thames Street", "Victoria Embankment", "Borough High Street", "King's Cross Road",
              "King's Cross Bridge", "Shorter Street", "Lambeth Palace Road", "Chelsea Bridge Road", "Chelsea Bridge", "Tower Hill", "Grosvenor Road", "Chelsea Embankment",
              "Albert Embankment", "Bishopsgate", "Westminster Bridge Road", "St George's Road", "St George's Circus"}
SHARED = {"Exhibition Road", "Thurloe Street"}  # one paved surface from wall to wall, without lines


def parking_clearance(marks):
    """Use the same exclusion distances for generated and observed paint."""
    # Test the complete markings before cutting into tiles. Allow for rounding
    # both the line and the vehicle to centimetres in the shipped files.
    def lines_for(*kinds):
        return STRtree([LineString(m["pts"][:, [0, 2]]) for m in marks if m["kind"] in kinds])
    junctions = lines_for("giveway", "stop")
    zebras = lines_for("zebra", "zigzag")
    doubles = lines_for("double-yellow", "double-red")
    def clear(q, van):
        for tree, distance in ((junctions, 24 if van else 13), (zebras, 7), (doubles, 2.3)):
            if tree.query(q, predicate="dwithin", distance=distance + 0.02).size: return False
        return True
    return clear


QUIET = ("residential", "unclassified", "living_street", "service")  # nobody paints a line down the middle of these: eleven of eleven that reviewers held against photographs had none

class Street:
    def __init__(self, area, buildings=None):
        self.area = area; self.G = G = load(f"graph_{area}"); self.R = {**load(f"roads_{area}"), **load(f"surface_{area}")}; self.B = load(f"buildings_{area}") if buildings is None else buildings; self.LV = Levels(area); self.T = self.LV.street
        self.E, self.C, self.S, self.H = G["edges"], G["C"], G["S"], G["H"]; self.N = [right_normals(c) for c in self.C]
        self.region = view_polygon(area); self.bounds = self.region.buffer(30).bounds
        self.road_parts = self.R["pieces"]; self.rt = STRtree(self.road_parts)
        rim = [np.asarray(r.coords) for p in poly_parts(self.R["road"]) for r in (p.exterior, *p.interiors)]; self.kerb_tree = STRtree(shapely.linestrings(np.concatenate([np.stack([c[:-1], c[1:]], 1) for c in rim])))
        rings = [np.r_[r["ring"], r["ring"][:1]] for r in self.B if r["base"] < r["ground"] + 1.5]
        self.wall = Caster(rings); self.bt = STRtree([r["poly"] for r in self.B]); self.et = STRtree([LineString(c) for c in self.C])
        low = [w for w in G["ways"] if w[2] < 0]; self.way, self.way_h = STRtree([LineString(w[0]) for w in low]), np.array([w[1] for w in low]); self.way_max = float(self.way_h.max()) if len(low) else 0.0
        joins = approaches(self.LV.decks)
        self.approach = STRtree(joins)
        self.bridges = [d for d in self.LV.decks if d.kind == "bridge"]
        self.overhead = STRtree([d.road for d in self.bridges])
        self.dt = STRtree(driveways(self.bounds) + joins)
        self.pit = STRtree([q.buffer(0.4) for d in self.LV.decks if d.kind == "under" for q in poly_parts(d.open)] or [Point(1e7, 1e7).buffer(1)])  # the open ramps of an underpass: no ground to stand on
        self.props, self.marks, self.trees, self.lamps, self.plates, self.parked, self.solids, self.rails = [], [], [], [], [], [], [], []

    def frame(self, i, s):
        """Centre point, travel direction a to b, right-hand normal and half-width at distance s along edge i."""
        n = np.array([np.interp(s, self.S[i], self.N[i][:, 0]), np.interp(s, self.S[i], self.N[i][:, 1])]); n = unit(n)
        return at_s(self.C[i], self.S[i], s), np.array([n[1], -n[0]]), n, float(np.interp(s, self.S[i], self.H[i]))

    def lv(self, i): return self.LV.of.get(i, -1)
    def y(self, p, up=0.0, lv=-1): return float(np.ravel(self.LV(p[0], p[1], lv))[0]) + up
    def road_near(self, area):
        k = self.rt.query(area, predicate="intersects"); return shapely.intersection(shapely.union_all([self.road_parts[i] for i in k]), area) if len(k) else Polygon()
    def afloat(self, p):
        """Over the river, a pond or a road bridge, where the laser takes cranes, boats and cables for trees."""
        if not hasattr(self, "wet"):
            self.wet = STRtree([q for _, t, g in areas(lambda t: t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock"), self.bounds) for q in poly_parts(g)] + [d.shape for d in self.LV.decks if d.kind == "bridge"] or [Point(1e7, 1e7).buffer(1)])
        return len(self.wet.query(Point(p), predicate="intersects")) > 0
    def in_way(self, g, spare=0.0):
        """Would this stand in the path of a lane or a turn?"""
        k = self.way.query(g, predicate="dwithin", distance=self.way_max + spare)
        return any(self.way.geometries[i].distance(g) < self.way_h[i] + spare for i in k)
    def in_road(self, p, d=0.0): return len(self.rt.query(Point(p), predicate="dwithin", distance=d) if d > 0 else self.rt.query(Point(p), predicate="intersects")) > 0
    def in_building(self, p, d=0.05): return len(self.bt.query(Point(p), predicate="dwithin", distance=d)) > 0

    def off_road(self, p, gap=0.45):
        """Nearest spot on the pavement: nothing solid may stand in the carriageway."""
        p = np.asarray(p, float)
        if self.in_road(p, gap - 0.02):
            q = Point(p); k = self.kerb_tree.nearest(q); l = self.kerb_tree.geometries[k]; near = l.interpolate(l.project(q)); c = np.array([near.x, near.y]); d = p - c; inside = self.in_road(p)
            if np.hypot(*d) < 1e-3: return None
            p = c + unit(d) * (-gap if inside else gap)
            if self.in_road(p, gap - 0.1): return None
        return None if self.in_building(p) else p

    def add(self, kind, p, h=0.0, variant=0, solid=None, force=False, gap=0.45, lv=-1, **kw):
        q = np.asarray(p, float) if force or lv >= 0 else self.off_road(p, gap)
        if lv >= 0 and not force:  # on a bridge: on its pavement, never between the carriageways
            d = self.LV.decks[lv]
            if d.road.distance(Point(q)) < 0.2 or d.shape.distance(Point(q)) > 0.3: return False
        if q is None or not shapely.contains_xy(self.region, q[0], q[1]) or lv < 0 and len(self.pit.query(Point(q), predicate="intersects")): return False
        if solid and lv < 0 and (self.in_way(Point(q), solid[1] + 0.05) or not force and len(self.dt.query(Point(q), predicate="intersects"))): return False
        low = kind.startswith("parked") or lv < 0 and self.in_road(q); y = self.y(q, 0.0 if low else 0.12, lv)
        # A tall lamp on the pavement below a flyover can stick through
        # its ramp. Check at the actual height, even beyond the join.
        if solid and lv < 0 and solid[0] == "post":
            for i in self.overhead.query(Point(q), predicate="intersects"):
                if self.bridges[i].height(*q)[0] < y + solid[2] + 0.3: return False
        self.props.append(dict(kind=kind, x=float(q[0]), z=float(q[1]), y=y, heading=float(h), variant=int(variant), **kw))
        if solid: self.solids.append((solid[0], float(q[0]), float(q[1]), solid[1], solid[2], y))
        return True

    def mark(self, kind, p, width, text=None, lv=-1):
        p = np.asarray(p, float)
        if len(p) > 1: self.marks.append(dict(kind=kind, pts=self.drape(p, lv), width=width, text=text))

    def drape(self, p, lv, step=8.0):
        """A flat line laid on its road: x,y,z with a point at least every `step` metres."""
        out = [p[:1]]
        for a, b in zip(p, p[1:]): n = max(1, int(np.ceil(np.hypot(*(b - a)) / step))); out.append(a + (b - a) * (np.arange(1, n + 1)[:, None] / n))
        q = np.concatenate(out); return np.c_[q[:, 0], self.LV(q[:, 0], q[:, 1], lv), q[:, 1]]

    # --- surfaces laid on the carriageway
    def overlays(self):
        G = self.G; cross, bus, cyc, setts, red = [], [], [], [], []
        for k in G["crossings"]:
            if k["kind"] == "informal": continue
            a, b = np.asarray(k["a"]), np.asarray(k["b"]); d = unit(b - a); t = np.array([-d[1], d[0]]); w = 1.4 if k["kind"] == "zebra" else 1.35
            k["poly"] = Polygon([a - d * 1.0 - t * w, b + d * 1.0 - t * w, b + d * 1.0 + t * w, a - d * 1.0 + t * w]); cross.append((k["poly"], self.lv(k["edge"])))
        for l in G["lanes"]:
            if not l["bus"]: continue
            i = l["edge"]; lay = G["lay"][i]; f = (lay["f"] if l["dir"] == 1 else lay["b"])[0]; h = lay["W"] / 2; inner = abs(f) - lay["lw"] / 2 / h
            c = cut(self.C[i], self.S[i], l["s0"], l["s1"]); hh = np.interp(arclen(c) + l["s0"], self.S[i], self.H[i])[:, None]; n = right_normals(c); sg = -1 if l["dir"] == 1 else 1
            g = Polygon(np.r_[c + sg * n * hh * inner, (c + sg * n * (hh + 0.3))[::-1]]); bus.append((g if g.is_valid else g.buffer(0), self.lv(i)))
        for i, e in enumerate(self.E):
            lay = G["lay"][i]
            for sd, sg in (("left", -1), ("right", 1)):
                w = lay["strip"][sd]
                if not w: continue
                a0, a1 = G["trim"][(i, 0)], self.S[i][-1] - G["trim"][(i, 1)]
                if a1 - a0 < 3: continue
                c = cut(self.C[i], self.S[i], a0, a1); s_ = arclen(c) + a0; hh = np.interp(s_, self.S[i], self.H[i])[:, None]; n = right_normals(c); g = Polygon(np.r_[c + sg * n * (hh - w - lay["park"][sd]), (c + sg * n * (hh + (0.3 if not lay["park"][sd] else -lay["park"][sd])))[::-1]]); cyc.append((g if g.is_valid else g.buffer(0), self.lv(i)))
            if e.tags.get("surface") in SETT or e.name in SHARED and e.cls != "service": setts.append((self.R["ribbon"][i], self.lv(i)))
            if e.name in ("The Mall", "Spur Road"): red += [(q, self.lv(i)) for q in poly_parts(self.R["ribbon"][i].buffer(1.2).intersection(shapely.box(-1200, -400, -25, 400)))]  # tarmac coloured like a carpet, from Admiralty Arch to the Palace
        return dict(crossing=cross, bus=bus, cycle=cyc, setts=setts, red=red)

    def markings(self):
        G = self.G; lay = G["lay"]; busy = []
        for k in G["crossings"]:
            if k["kind"] == "informal": continue
            i = k["edge"]; a, b = np.asarray(k["a"]), np.asarray(k["b"]); c, d, n, h = self.frame(i, k["t"]); busy.append(shapely.LineString([a, b]).buffer(9 if k["kind"] == "zebra" else 6))
            lv = self.lv(i)
            if k["kind"] == "zebra":
                self.mark("zebra", [a, b], 2.4, lv=lv)
            else:
                for q in (-1.35, 1.35): self.mark("studs", [a + d * q, b + d * q], 0.1, lv=lv)
        for i, e in enumerate(self.E):
            if e.cls in ("service", "pedestrian") and not e.name or e.name in SHARED: continue
            W, lw = lay[i]["W"], lay[i]["lw"]; L = self.S[i][-1]; s0 = G["trim"][(i, 0)]; s1 = L - G["trim"][(i, 1)]
            if s1 - s0 < 3: continue
            def off(fr, a, b):
                c = cut(self.C[i], self.S[i], a, b); s = arclen(c) + a; n = np.stack([np.interp(s, self.S[i], self.N[i][:, 0]), np.interp(s, self.S[i], self.N[i][:, 1])], 1)
                return LineString(c + n * (np.interp(s, self.S[i], self.H[i]) * fr)[:, None]).simplify(0.03).coords
            f, b, h = lay[i]["f"], lay[i]["b"], W / 2
            a0 = max(s0, G["stop"].get((i, 0), 0) if e.back else 0); a1 = min(s1, L - (G["stop"].get((i, 1), 0) if e.fwd else 0))
            if a1 - a0 < 3: continue
            lv = self.lv(i)
            against = e.bus_back and not (e.cab_back or e.car_back)
            if f and b and W > 5.4 and (against or e.cls not in QUIET): self.mark("bus-edge" if against else "centre", off((f[-1] + b[-1]) / 2, a0, a1), 0.25 if against else 0.1, lv=lv)
            for g, back in ((f, False), (b, True)):
                for u, v in zip(g, g[1:]):
                    first = u == g[0]; bl = first and (e.bus_back if back else e.bus_fwd); self.mark("bus-edge" if bl else "lane", off((u + v) / 2, a0, a1), 0.25 if bl else 0.1, lv=lv)
            for sd, sg in (("left", -1), ("right", 1)):
                w = lay[i]["strip"][sd]
                if w and tracked(e): self.mark("double-red", off(sg * (1 - (w + 0.3) / h), s0, s1), 0.075, lv=lv)
                elif w: self.mark("cycle", off(sg * (1 - (w + lay[i]["park"][sd]) / h), a0, a1), 0.1, lv=lv)
        done = set()
        by_from = defaultdict(list)
        for k in G["links"]: by_from[k["frm"]].append(k)
        for x, l in enumerate(G["lanes"]):  # stop and give-way lines, arrows, bus lane lettering
            key = (l["edge"], l["dir"]); out = by_from.get(x, [])
            i = l["edge"]; e = self.E[i]; p = l["pts"][:, [0, 2]]
            if l["bus"] and len(p) > 1 and not (e.cab if l["dir"] == 1 else e.cab_back):  # buses only: just the words
                s_ = arclen(p)
                for s in np.arange(6, s_[-1] - 6, 45): q = at_s(p, s_, s); d2 = unit(at_s(p, s_, s + 1) - q); self.mark("text", [q - d2 * 1.5, q + d2 * 1.5], 2.2, "BUS LANE", lv=self.lv(i))
                continue
            if len(p) < 2 or not out: continue
            d = unit(p[-1] - p[-2]); n = np.array([-d[1], d[0]]); lv = self.lv(i)
            if key not in done:
                done.add(key); L_ = self.S[i][-1]; group = [m for m in G["lanes"][x:x + 5] if m["edge"] == i and m["dir"] == l["dir"]]; w = lay[i]["lw"]
                a, b = p[-1] - n * w / 2, group[-1]["pts"][-1][[0, 2]] + n * w / 2
                if any(k["signal"] >= 0 for k in out): self.mark("stop", [a, b], 0.3, lv=lv)
                elif e.cls != "service" and not (L_ < 36 and G["node_signal"].get(e.a if l["dir"] == 1 else e.b, -1) >= 0) and any(G["lanes"][G["links"][y]["frm"]]["edge"] != i for k in out if k["turn"] in ("straight", "left") for y in k["yield"]): self.mark("giveway", [a, b], 0.2, lv=lv)
            L = float(arclen(p)[-1])
            if len([m for m in (lay[i]["f"] if l["dir"] == 1 else lay[i]["b"])]) > 1 and L > 24 and not l["bus"]:
                t = {k["turn"] for k in out if k["turn"] != "uturn"}; q = at_s(p, arclen(p), L - 9); d2 = unit(at_s(p, arclen(p), L - 5) - q)
                if t and any(k["signal"] >= 0 for k in out): self.mark("arrow", [q - d2 * 2, q + d2 * 2], 1.0, "".join(sorted({"left": "L", "right": "R", "straight": "S"}[z] for z in t)), lv=lv)
            if l["bus"] and L > 18:
                for s in np.arange(8, L - 8, 60): q = at_s(p, arclen(p), s); d2 = unit(at_s(p, arclen(p), s + 1) - q); self.mark("text", [q - d2 * 1.5, q + d2 * 1.5], 2.2, "BUS LANE", lv=lv)
        # Yellow (or red route) lines along every kerb that is not a bay, a crossing or its zig-zags.
        bays = []
        for i, e in enumerate(self.E):
            for sd, sg in (("left", -1), ("right", 1)):
                w = lay[i]["park"][sd]
                if not w: continue
                s0, s1 = G["trim"][(i, 0)] + 5, self.S[i][-1] - G["trim"][(i, 1)] - 5
                if s1 - s0 < 7: continue
                c = cut(self.C[i], self.S[i], s0, s1); s = arclen(c) + s0; n = np.stack([np.interp(s, self.S[i], self.N[i][:, 0]), np.interp(s, self.S[i], self.N[i][:, 1])], 1); hh = np.interp(s, self.S[i], self.H[i])[:, None]
                if sum(self.in_road(q) for q in (c + sg * n * (hh + 0.5))[::3]) > 0.25 * len(c[::3]): continue  # runs beside another carriageway, not a kerb
                g = Polygon(np.r_[c + sg * n * (hh - w), (c + sg * n * (hh + 0.4))[::-1]]); g = g if g.is_valid else g.buffer(0); bays.append(g)
                self.mark("parking", LineString(np.r_[[c[0] + sg * n[0] * hh[0]], c + sg * n * (hh - w), [c[-1] + sg * n[-1] * hh[-1]]]).simplify(0.03).coords, 0.1, lv=self.lv(i))
        self.bays = bays
        red = [self.R["ribbon"][i].buffer(1.5) for i, e in enumerate(self.E) if e.cls == "trunk" or e.name in RED_ROUTES]  # the red routes
        global _lines
        busy += [self.R["ribbon"][i].buffer(1) for i, e in enumerate(self.E) if tracked(e) and lay[i]["strip"]["left"]]  # the lines are beyond the track there
        _lines = (self, STRtree(busy + bays) if busy or bays else None, busy + bays, red, STRtree(red) if red else None)
        for l in side_by_side(_kerb_lines, [(-1, q) for q in squares(self.region.bounds, 256) if q.intersects(self.region)] + [(k, None) for k in range(len(self.LV.decks))]): self.marks += l
        # Yellow boxes: signalled crossroads of two busy streets.
        boxes, approaches = [], defaultdict(list)
        for i, e in enumerate(self.E):
            if e.cls in ("trunk", "primary", "secondary", "tertiary"):
                approaches[e.a].append((i, 0)); approaches[e.b].append((i, 1))
        walks = STRtree([k["poly"] for k in G["crossings"] if "poly" in k])
        for r in {id(q): q for q in (edits.NOW.boxes.values() if edits.NOW else ()) if q is not None}.values(): boxes.append(r); self.mark("box", r.exterior.coords, 0.15)
        for g in G["signals"]:
            if g["mid"]: continue
            for n in g["nodes"]:
                if edits.box(n) is not False: continue  # somebody has looked
                arms = approaches[n]
                if len(arms) >= 4 and n in G["pos"]:
                    pts = []
                    for i, k in arms: back = min(G["trim"][(i, k)], 12.0); c, d, nn, h = self.frame(i, back if k == 0 else self.S[i][-1] - back); pts += [c - nn * (h - 0.6), c + nn * (h - 0.6)]
                    hull = shapely.convex_hull(shapely.multipoints(pts))
                    if hull.geom_type != "Polygon" or not 40 < hull.area < 420 or any(hull.intersects(q) for q in boxes): continue
                    walk = [walks.geometries[k].buffer(0.8) for k in walks.query(hull, predicate="dwithin", distance=1)]
                    r = polys(hull.intersection(self.road_near(hull.buffer(3)).buffer(-0.4)).difference(shapely.union_all(walk) if walk else Polygon())).buffer(-0.3).buffer(0.3).simplify(0.2); r = max(poly_parts(polys(r)), key=lambda q: q.area, default=None)
                    if r is not None and r.area > 36: boxes.append(hull); self.mark("box", r.exterior.coords, 0.15)

        crossing_paint().draw(self)

    def words(self):
        """Painted words: the limit in a 20 zone, and the cages at bus stops. LOOK RIGHT at crossings is the view's (`build/ground.ts`)."""
        G = self.G
        for i, e in enumerate(self.E):
            L = self.S[i][-1]
            if e.limit != 20 or e.cls in ("service", "pedestrian") or level_of(e) or L < 70: continue
            for key, sg in ((1, -1), (-1, 1)):
                f = G["lay"][i]["f" if key == 1 else "b"]
                if not f or rnd(edits.gid(e, i), key, 5) > 0.4: continue
                s = L * (0.35 if key == 1 else 0.65); c, d, n, h = self.frame(i, s); q = c + n * h * f[-1]; self.mark("text", [q - d * key * 1.6, q + d * key * 1.6], 1.4, "20")
        for s in self.stop_list:
            i = s["edge"]; e = self.E[i]; L = self.S[i][-1]
            if L < 26 or e.cls in ("service", "pedestrian"): continue
            sg = -1 if s["dir"] == 1 else 1; m = min(max(s["t"], 13.0), L - 13.0); back = s["dir"] * 9.0; lo, hi = sorted((m - back * 1.3, m + back * 0.4)); lo, hi = max(1.0, lo), min(L - 1.0, hi); r = []
            for u in np.linspace(lo, hi, 5): c, d, n, h = self.frame(i, u); r.append((c + n * sg * (h - 0.15), c + n * sg * (h - 2.9)))
            if self.frame(i, m)[3] < 2.9: continue
            self.mark("parking", [r[0][0], *(q[1] for q in r), r[-1][0]], 0.12, "BUS STOP", lv=self.lv(i)); c, d, n, h = self.frame(i, (lo + hi) / 2); q = c + n * sg * (h - 1.5); self.mark("text", [q - d * s["dir"] * 3, q + d * s["dir"] * 3], 1.6, "BUS STOP", lv=self.lv(i))

    def signs(self):
        """No-entry signs where a one-way street comes out, one-way arrows where it begins, and 20 signs where the zone does."""
        G = self.G; at = defaultdict(list)
        for i, e in enumerate(self.E): at[e.a].append(i); at[e.b].append(i)
        for i, e in enumerate(self.E):
            if e.cls in ("service", "pedestrian") or e.link or level_of(e) or e.tags.get("junction") or not e.oneway or self.S[i][-1] < 22: continue
            if len(at[e.b]) >= 3 and any(self.E[j].name != e.name for j in at[e.b]) and not e.back:
                s = self.S[i][-1] - G["trim"][(i, 1)] - 1.2; c, d, n, h = self.frame(i, max(1.0, s))
                for sg in (-1, 1): self.add("sign-post", c + n * sg * (h + 0.5), heading(d), 0, ("post", 0.04, 2.6), text="NO ENTRY")
            if len(at[e.a]) >= 3 and any(self.E[j].name != e.name for j in at[e.a]) and rnd(edits.gid(e, i), 6) < 0.6:
                c, d, n, h = self.frame(i, min(self.S[i][-1] - 1, G["trim"][(i, 0)] + 4)); self.add("sign-post", c - n * (h + 0.5), heading(n), 1, ("post", 0.04, 2.6), text="ONE WAY")
        for i, e in enumerate(self.E):
            if e.cls in ("residential", "unclassified") and len(at[e.a]) >= 3 and rnd(edits.gid(e, i), 7) < 0.12 and not level_of(e) and self.S[i][-1] > 40: c, d, n, h = self.frame(i, G["trim"][(i, 0)] + 6); self.add("sign-post", c - n * (h + 0.5), heading(-d), 2, ("post", 0.04, 2.6), text=str(e.limit))

    def signal_post(self, kind, p, out, along, face, variant, lv):
        # A driveway, wall or side street sometimes occupies the nominal
        # site of the post. Look for clear pavement along the same kerb.
        solid = ("post", 0.09, 3.2 if kind == "signal" else 3.0)
        for back in (0, 1.5, -1.5, 3, -3, 4.5):
            for offset in (0, 0.75, 1.5):
                if self.add(kind, p + out * offset - along * back, face, variant, solid, lv=lv): return True
        # A narrow refuge, or pavement under the Barbican walkways and
        # station roofs. The outline overhead does not obstruct a post.
        for back in (0, 1, 2, 3, -1, 4, -2, 5, -3):
            for offset in (-0.4, 0.2, 0.8, 1.4, 2, 2.6, 3.2, 3.8):
                q = p + out * offset - along * back
                if lv >= 0:
                    if self.add(kind, q, face, variant, solid, lv=lv): return True
                    continue
                if self.in_road(q, 0.2) or self.dt.query(Point(q), predicate="intersects").size: continue
                y = self.y(q)
                if any(self.B[j]["base"] < y + solid[2] + 0.3 for j in self.bt.query(Point(q), predicate="dwithin", distance=0.15)): continue
                if self.add(kind, q, face, variant, solid, force=True): return True
        return False

    def signal_corner(self, start, ends, kind, face, variant, lv, radius):
        """When neither nominal pavement works, try the nearby corners of the same junction."""
        for p in self.props[start:]:
            if any(np.hypot(p["x"] - x, p["z"] - z) < radius for x, z in ends): return
        solid = ("post", 0.09, 3.2 if kind == "signal" else 3.0)
        # Search from the crossing ends towards the kerbs. Under station roofs
        # the map can have a raised outline and a drive over the same pavement.
        # A few refuges are too narrow for the regular grid. Try again
        # at closer spacing, leaving twice the radius of the post clear.
        for step, clearance in ((0.6, 0.32), (0.16, 0.18)):
            for r in np.arange(step, radius, step):
                a = np.arange(0, 2 * math.pi, step / r)
                offsets = r * np.column_stack((np.cos(a), np.sin(a)))
                for j, end in enumerate(ends):
                    direction = face if j == 0 else wrap(face + math.pi)
                    for q in end + offsets:
                        if lv >= 0:
                            if self.add(kind, q, direction, variant, solid, lv=lv): return
                            continue
                        if self.in_road(q, clearance): continue
                        point = Point(q)
                        if self.approach.query(point, predicate="intersects").size: continue
                        if any(self.B[i]["base"] < self.y(q) + solid[2] + 0.3
                               for i in self.bt.query(point, predicate="dwithin", distance=0.15)): continue
                        if self.add(kind, q, direction, variant, solid, force=True): return

    def signals(self):
        G = self.G; by_from = defaultdict(list)
        for k in G["links"]: by_from[k["frm"]].append(k)
        done = set()
        for x, l in enumerate(G["lanes"]):
            out = [k for k in by_from.get(x, []) if k["signal"] >= 0]; key = (l["edge"], l["dir"])
            if not out or key in done: continue
            done.add(key); p = l["pts"][:, [0, 2]]; d = unit(p[-1] - p[-2]); n = np.array([-d[1], d[0]]); i = l["edge"]; e = self.E[i]
            g = out[0]["signal"]; ph = int(math.log2(out[0]["phases"])) if out[0]["phases"] else 0; v = g * 8 + ph; face = heading(-d); s = l["s1"] if l["dir"] == 1 else l["s0"]; c, _, _, h = self.frame(i, s); lv = self.lv(i)
            start = len(self.props)
            placed = self.signal_post("signal", c + d * 0.9 - n * (h + 0.5), -n, d, face, v, lv)
            if e.oneway or h > 5 or not placed:
                self.signal_post("signal", c + d * 0.9 + n * (h + 0.5), n, d, face, v, lv)
            self.signal_corner(start, [p[-1]], "signal", face, v, lv, 17.8)
        for k in G["crossings"]:
            a, b = np.asarray(k["a"]), np.asarray(k["b"]); d = unit(b - a); t = np.array([-d[1], d[0]]); lv = self.lv(k["edge"])
            if k["kind"] == "signal" and k["signal"] >= 0:
                v = k["signal"] * 8 + len(G["signals"][k["signal"]]["phases"]) - 1
                start = len(self.props)
                self.signal_post("signal-ped", a - d * 0.6 + t * 1.7, -d, t, heading(d), v, lv)
                self.signal_post("signal-ped", b + d * 0.6 - t * 1.7, d, -t, heading(-d), v, lv)
                self.signal_corner(start, [a, b], "signal-ped", heading(d), v, lv, 6.9)
            elif k["kind"] == "zebra":
                self.add("belisha", a - d * 0.6 + t * 1.5, 0, 0, ("post", 0.08, 3.2), lv=lv); self.add("belisha", b + d * 0.6 - t * 1.5, 0, 0, ("post", 0.08, 3.2), lv=lv)

    def mapped(self):
        """Street furniture that is on the map."""
        o = osm(); b = self.bounds; ids = [n for n, t in o["node_tags"].items() if any(k in t for k in ("amenity", "barrier", "historic", "tourism", "man_made", "railway", "highway", "artwork_type"))]; P = node_xy(ids)
        ok = (P[:, 0] > b[0]) & (P[:, 0] < b[2]) & (P[:, 1] > b[1]) & (P[:, 1] < b[3]); self.bus_stops = []; self.lamp_pts = []
        for j in np.nonzero(ok)[0]:
            t, p = o["node_tags"][ids[j]], P[j]; a = t.get("amenity"); lvl = num(t.get("level"), 0) or 0
            if lvl < 0 or t.get("indoor") == "yes" or t.get("location") == "underground": continue
            face = num(t.get("direction")); k = self.et.nearest(Point(p)); l = self.et.geometries[k]; near = l.distance(Point(p)); c = l.interpolate(l.project(Point(p))); to = np.array([c.x, c.y]) - p; h = math.radians(face) if face is not None else heading(to)
            if a == "telephone" and t.get("booth", "") not in ("InLink", "StreetHub", "Communication Hub", "CommunicationHub"): self.add("phonebox", p, h, {"K6": 0, "K2": 1}.get(t.get("booth"), 2), ("post", 0.45, 2.4), gap=0.6)
            elif a == "post_box": self.add("pillarbox", p, h, {"pillar": 0, "lamp": 1, "wall": 2}.get(t.get("post_box:type", "pillar"), 0), ("post", 0.24, 1.6), gap=0.5)
            elif a == "waste_basket": self.add("bin", p, h, 0, ("post", 0.25, 1.1))
            elif a == "bench": self.add("bench", p, h, int(rnd(*p) * 3), None)
            elif a == "bicycle_rental": n = num(t.get("capacity"), 20) or 20; self.along("cycle-dock", p, k, min(n, 45) * 0.78, int(n))
            elif a == "bicycle_parking" and near < 14: n = num(t.get("capacity"), 6) or 6; self.along("cycle-rack", p, k, max(1.0, min(n, 20) / 2 * 1.0), int(n))
            elif a == "taxi": self.add("cab-rank", p, h, int(num(t.get("capacity"), 4) or 4), ("post", 0.06, 2.6), text=t.get("name", ""))
            elif a == "fountain": self.add("fountain", p, 0, 0, ("post", 1.2, 1.5))
            elif a == "clock" and t.get("support") in ("pole", "ground", None): self.add("clock", p, h, 0, ("post", 0.12, 4))
            elif t.get("barrier") == "bollard": self.add("bollard", p, 0, int(rnd(*p) * 3), ("bollard", 0.09, 1.0), gap=0.3)
            elif t.get("barrier") == "planter" or t.get("man_made") == "planter": self.add("planter", p, h, 0, ("bollard", 0.5, 0.9))
            elif t.get("man_made") == "flagpole": self.add("flagpole", p, 0, 0, ("post", 0.08, 9))
            elif t.get("highway") == "street_lamp": self.lamp_pts.append((p, t))
            elif t.get("highway") == "speed_camera": self.add("speed-camera", p, h, 0, ("post", 0.1, 3))
            elif t.get("highway") == "bus_stop" and near < 16: self.bus_stops.append((p, t, int(k)))
            elif t.get("railway") == "subway_entrance": self.add("tube-entrance", p, h, 0, None, text=t.get("name", ""))
            elif (t.get("historic") in ("memorial", "monument") and t.get("memorial") in ("statue", "bust", "sculpture", "war_memorial")) or t.get("artwork_type") in ("statue", "sculpture", "bust"): self.add("statue", p, h, int(rnd(*p) * 6), ("post", 0.7, 3), text=t.get("name", ""))
            elif t.get("man_made") == "kiosk" or t.get("shop") in ("kiosk", "newsagent") and not self.in_building(p): self.add("kiosk", p, h, 0, ("post", 1.0, 2.6), gap=1.1, text=t.get("name", ""))
        for t, g in huts(b):
            c = g.centroid; p = np.array([c.x, c.y]); r = np.asarray(shapely.minimum_rotated_rectangle(g).exterior.coords); u, v = r[1] - r[0], r[2] - r[1]; d = u if np.hypot(*u) > np.hypot(*v) else v
            self.add("cab-shelter", p, heading(unit(np.array([-d[1], d[0]]))), 0, None, force=True, length=float(np.hypot(*d)), text=t.get("name", ""))
            for f in (-0.32, 0, 0.32): self.solids.append(("post", float(p[0] + d[0] * f), float(p[1] + d[1] * f), 1.05, 2.9, self.y(p)))

    def along(self, kind, p, k, length, n):
        """A row of docks or racks, laid along the kerb beside the nearest road."""
        i = int(k); s = LineString(self.C[i]).project(Point(p)); c, d, nn, h = self.frame(i, s); side = 1 if (p - c) @ nn > 0 else -1; out = max(abs((p - c) @ nn), h + 1.25); L = self.S[i][-1]
        for f in (1.0, 0.7, 0.45, 0.25):  # shorter, if the whole row does not fit
            m = max(1, int(math.ceil(length * f / 7.8))); step = length * f / m; row = []
            for q in range(m):  # in straight lengths, so a long row bends with the street
                t = s + (q - (m - 1) / 2) * step
                if not 0 < t < L: continue
                c, d, nn, h = self.frame(i, t); o = c + nn * side * max(out, h + 1.25); row.append((o, nn, Polygon([o + d * a_ * step / 2 + nn * b_ for a_, b_ in ((1, 0.95), (1, -0.95), (-1, -0.95), (-1, 0.95))])))
            good = [r for r in row if not (len(self.rt.query(r[2], predicate="intersects")) or len(self.bt.query(r[2], predicate="intersects")) or len(self.dt.query(r[2], predicate="intersects")) or self.in_way(r[2]))]
            if len(good) >= 0.6 * m or f < 0.3 and good:
                for o, nn, _ in good: self.add(kind, o, heading(-nn * side), max(1, int(round(n * step / length))), None, force=True, length=float(step))
                return

    def stops(self):
        out = []
        for p, t, k in self.bus_stops:
            i = k; e = self.E[i]; s = float(LineString(self.C[i]).project(Point(p))); c, d, n, h = self.frame(i, s); side = 1 if (p - c) @ n > 0 else -1; dr = 1 if side < 0 or e.oneway else -1
            q = c + n * side * (h + 0.7); nm = t.get("name", "")
            if self.in_building(q): q = c + n * side * (h + 0.45)
            shelter = t.get("shelter") == "yes"; self.add("bus-shelter" if shelter else "bus-stop", c + n * side * (h + (1.6 if shelter else 0.6)), heading(-n * side), 0, ("post", 0.08, 3) if not shelter else None, text=nm + ("|" + t["local_ref"] if t.get("local_ref") else ""))
            out.append(dict(name=nm, x=float(q[0]), z=float(q[1]), edge=i, dir=dr, t=s, ref=t.get("naptan:AtcoCode", "")))
        self.stop_list = out

    def lighting(self):
        lit = STRtree([Point(p) for p, _ in self.lamp_pts]) if self.lamp_pts else None
        def lamp(p, face, height, kind, wall=False, gap=0.45, lv=-1):
            c = Point(p); e = None; west = self.district(p); kelvin = 2700 if west == "gas" else 3000 if west == "west" else 4000 if west == "led" else 2100
            ok = self.add("lamp-ornate" if kind == "ornate" else "lamp", p, face, 1 if wall else 0, None if wall else ("post", 0.09, height), force=wall, gap=gap, length=float(height), lv=lv)
            if ok: q = self.props[-1]; out = 0.9 if not wall else 0.35; self.lamps.append(dict(x=q["x"] + math.sin(face) * out, z=q["z"] - math.cos(face) * out, y=q["y"] + height, height=float(height), kelvin=kelvin, power=0.6 if height < 5.2 else 1.0 if height < 7 else 1.6))
        for p, t in self.lamp_pts:
            k = int(self.et.nearest(Point(p))); l = self.et.geometries[k]; c = l.interpolate(l.project(Point(p))); d = np.array([c.x, c.y]) - p; big = self.E[k].cls in ("trunk", "primary", "secondary")
            wall = t.get("support") in ("wall", "wall_mounted") or t.get("lamp_mount") in ("wall", "wall_mounted"); lamp(p, heading(d), num(t.get("height")) or (8.0 if big else 4.6 if t.get("lamp_type") == "gas_lamp" else 5.5), "ornate" if t.get("lamp_type") in ("gaslight", "gas") or "gas" in str(t) else "plain", wall and self.in_building(p, 0.3))
        for i, e in enumerate(self.E):
            if level_of(e) < 0 or e.covered or (e.cls == "service" and not e.name) or not shapely.LineString(self.C[i]).intersects(self.region): continue
            big = e.cls in ("trunk", "primary", "secondary"); L = self.S[i][-1]; W = self.G["lay"][i]["W"]; gap = 31.0 if big else 27.0; height = 9.0 if big and W > 10 else 7.0 if big else 5.4
            s0, s1 = self.G["trim"][(i, 0)] + 3, L - self.G["trim"][(i, 1)] - 3
            if s1 - s0 < 6: continue
            n = max(1, int(round((s1 - s0) / gap))); both = W > 13
            for q in range(n):
                s = s0 + (q + 0.5) * (s1 - s0) / n; c, d, nn, h = self.frame(i, s)
                for sg in ((1, -1) if both else ((1 if (q + i) % 2 else -1),)):
                    p = c + nn * sg * (h + 0.5)
                    if lit is not None and len(lit.query(Point(c), predicate="dwithin", distance=17)): continue
                    wd, _ = self.wall.cast(c[None], (nn * sg)[None], 24); lv = self.lv(i)
                    if lv < 0 and wd[0] < h + 1.3: lamp(c + nn * sg * (wd[0] - 0.06), heading(-nn * sg), min(height, 5.0), "ornate" if self.district(c) == "gas" else "plain", True)
                    else: lamp(p, heading(-nn * sg), height, "ornate" if self.district(c) in ("gas",) and not big else "plain", lv=lv)

    def district(self, p):
        e, n = p[0] + 530000, 180000 - p[1]
        if (e - 530350) ** 2 + (n - 180850) ** 2 < 230 ** 2 or (e - 529350) ** 2 + (n - 180080) ** 2 < 260 ** 2 or (e - 529850) ** 2 + (n - 179480) ** 2 < 160 ** 2: return "gas"
        return "west" if e < 530900 and n > 178400 or e > 531300 and n > 180750 else "led" if n > 180750 else "sodium"

    def woods(self):
        """Mapped trees, sized from the first-return laser data, plus the ones the laser sees and the map does not."""
        o = osm(); ids = [n for n, t in o["node_tags"].items() if t.get("natural") == "tree"]; P = node_xy(ids); have = []; mapped = 0; self.tall = STRtree([r["poly"] for r in self.B])
        for sq in squares(self.region.bounds, 768):  # a square at a time: the whole zone at one metre is gigabytes
            if sq.intersects(self.region): mapped += self.grove(sq, ids, P, o["node_tags"], have)
        print(f"    trees: {mapped} mapped, {len(self.trees) - mapped} more seen by laser")

    def grove(self, sq, ids, P, tags, have):
        q0, r0, q1, r1 = (int(v) for v in sq.bounds); x0, z0, x1, z1 = q0 - 10, r0 - 10, q1 + 10, r1 + 10
        first = mosaic("dsm_first", x0, z0, x1, z1); last = mosaic("dsm_last", x0, z0, x1, z1); H, W = first.shape
        gx, gz = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(z0, z1) + 0.5); g = self.T(gx, gz).astype(np.float32); chm = np.nan_to_num(first - g); chm[chm > 42] = 0
        bld = rasterize([self.B[k]["poly"].buffer(1.6) for k in self.tall.query(sq.buffer(12), predicate="intersects")], x0, z0, W, H) > 0; soft = gaussian_filter(np.where(bld, 0, chm), 1.1); see = np.nan_to_num(first - last) > 1.2; count = len(self.trees)
        def put(p, t=None, height=None):
            if not shapely.contains_xy(self.region, p[0], p[1]): return
            if self.afloat(p): return
            r, c = int(p[1] - z0), int(p[0] - x0); win = chm[max(0, r - 3):r + 4, max(0, c - 3):c + 4]; hh = height or (float(np.percentile(win, 90)) if win.size else 0); young = False
            if hh < 3 or hh > 38: hh = 5.0 + 3 * rnd(*p); young = True
            trunk = 0.012 * hh + 0.1; q = p if not self.in_road(p, 0.15 + trunk) else self.off_road(p, 0.35 + trunk)
            if q is None or self.in_building(q, 0.4) or self.in_way(Point(q), 0.35) or len(self.dt.query(Point(q), predicate="intersects")) or len(self.pit.query(Point(q), predicate="intersects")): return
            g0 = (t or {}).get("genus", "") + " " + (t or {}).get("species", "") + " " + (t or {}).get("taxon", "")
            sp = "plane" if "Platan" in g0 else "lime" if "Tilia" in g0 else "cherry" if "Prunus" in g0 else "birch" if "Betula" in g0 else "oak" if "Quercus" in g0 else "conifer" if (t or {}).get("leaf_type") == "needleleaved" or any(z in g0 for z in ("Pinus", "Cedrus", "Taxus", "Ginkgo", "Metasequoia")) else "generic"
            if sp == "generic" and g0.strip() == "" and hh > 13: sp = "plane" if rnd(p[0], p[1], 3) < 0.7 else "lime"
            self.trees.append(dict(x=float(q[0]), z=float(q[1]), y=self.y(q, 0.1), height=round(hh, 1), radius=round(min(8.5, 0.24 * hh + (0.6 if young else 1.2)), 1), species=sp, laser=t is None)); have.append(q)
            self.solids.append(("tree", float(q[0]), float(q[1]), 0.18 if hh < 9 else 0.32, 4.0, self.y(q)))
        for j in np.nonzero((P[:, 0] >= q0) & (P[:, 0] < q1) & (P[:, 1] >= r0) & (P[:, 1] < r1))[0]: put(P[j], tags[ids[j]])
        mapped = len(self.trees) - count; pk = (soft == maximum_filter(soft, size=7)) & (soft > 4.5) & see & ~bld; r, c = np.nonzero(pk); near = STRtree(shapely.points(np.array(have))) if have else None
        for a, d in zip(r, c):
            p = np.array([d + x0 + 0.5, a + z0 + 0.5])
            if not (q0 <= p[0] < q1 and r0 <= p[1] < r1) or near is not None and len(near.query(Point(p), predicate="dwithin", distance=5.5)) or self.in_road(p, 0.0): continue
            put(p, None, float(soft[a, d]) * 1.06)
        return mapped

    def parking(self):
        G = self.G; busy = STRtree([k["poly"].buffer(7) for k in G["crossings"] if "poly" in k] or [Point(1e6, 1e6).buffer(1)]); stops = STRtree([Point(s["x"], s["z"]) for s in self.stop_list] or [Point(1e6, 1e6)])
        clear = parking_clearance(self.painted)
        # Those already standing, by 12 m square. On the inside of a bend, and where two roads meet, they come closer than the middle of the road says.
        placed = defaultdict(list); near = lambda p: [b for a in (-1, 0, 1) for c in (-1, 0, 1) for b in placed.get((int(p[0] // 12) + a, int(p[1] // 12) + c), ())]
        open_ = defaultdict(lambda: (0, 0))
        for x, l in enumerate(G["lanes"]): k_ = (l["edge"], l["dir"]); open_[k_] = (min(open_[k_][0], x) if k_ in open_ else x, x + 1)
        for i, e in enumerate(self.E):
            if not shapely.LineString(self.C[i]).intersects(self.region): continue
            if level_of(e) or e.covered or not (e.car or e.car_back) or not any(G["live"]["car"][l] for d_ in (1, -1) for l in range(*open_[(i, d_)])): continue
            sides = [sd for sd in ("left", "right") if G["lay"][i]["park"][sd]]; need = max(2.95, 2.55 * (e.fwd + e.back))
            for sd, sg in (("left", -1), ("right", 1)):
                if not G["lay"][i]["park"][sd]: continue
                s, s1 = G["trim"][(i, 0)] + 6.5, self.S[i][-1] - G["trim"][(i, 1)] - 6.5
                while s < s1 - 2:
                    r = rnd(i, sd, round(s, 1)); ln = 4.4 if r < 0.8 else 5.4; m = s + ln / 2 + 0.5; s += ln + 0.7 + 0.8 * rnd(i, sd, s, 1)
                    if m > s1 or rnd(i, sd, m, 2) > 0.74: continue
                    c, d, n, h = self.frame(i, m); p = c + n * sg * (h - 1.08); q = Point(p); h = min(h, self.frame(i, m - ln / 2)[3], self.frame(i, m + ln / 2)[3])
                    # Leave room to get by, judged where the car stands and not on the street's average width: one side gives way first, then both.
                    if 2 * h - 2.0 < need or len(sides) == 2 and sd == "right" and 2 * h - 4.0 < need: continue
                    if len(busy.query(q, predicate="intersects")) or len(stops.query(q, predicate="dwithin", distance=14)): continue
                    side = c + n * sg * (h + 0.45)
                    if self.in_road(side) or not self.in_road(c + n * sg * (h - 0.35)): continue  # no kerb here: another carriageway, or a build-out
                    body = Polygon([p + d * a_ + n * b_ for a_, b_ in ((ln / 2, 0.92), (ln / 2, -0.92), (-ln / 2, -0.92), (-ln / 2, 0.92))])
                    if self.in_way(body) or not clear(q, r >= 0.8): continue  # a car here would be clipped by the next one round the corner
                    if any(body.distance(b) < 0.35 for b in near(p)): continue
                    f = d if (sg < 0) != (rnd(i, m) < 0.12) or e.oneway and rnd(i, m) > 0.1 else -d
                    van, variant = r >= 0.8, int(rnd(m, i) * 256)
                    if self.add("parked-van" if van else "parked-car", p, heading(f), variant, force=True):
                        self.parked.append(dict(x=float(p[0]), z=float(p[1]), heading=float(heading(f)), van=van, variant=variant, length=ln, edge=i))
                        placed[(int(p[0] // 12), int(p[1] // 12))].append(body)

    def names(self):
        """Street name plates on corner walls, facing the street they name."""
        used = set(); near = defaultdict(int); G = self.G; arms = defaultdict(set)
        for i, e in enumerate(self.E): arms[e.a].add(e.name); arms[e.b].add(e.name)
        for i, e in enumerate(self.E):
            if not e.name or level_of(e) or re.fullmatch(r"[ABM]\d+.*", e.name) or e.name.endswith((" Station", "Flyover", "Underpass")) or e.name == "Westway": continue
            L = self.S[i][-1]
            for k, n in ((0, e.a), (1, e.b)):
                if len(arms[n]) < 2 and n in arms and len(arms[n] - {e.name}) == 0: continue
                for sg in (-1, 1):
                    if near[(e.name, n)] >= 2: continue
                    for back in (3.5, 6, 9, 13):
                        s = G["trim"][(i, k)] + back; s = s if k == 0 else L - s
                        if not 0 < s < L: continue
                        c, d, nn, h = self.frame(i, s); w, pa = self.wall.cast(c[None], (nn * sg)[None], 22)
                        if not np.isfinite(w[0]) or pa[0] < 0.94: continue
                        p = c + nn * sg * (w[0] - 0.04)
                        if not shapely.contains_xy(self.region, p[0], p[1]): break
                        if not any(self.B[j]["base"] < self.B[j]["ground"] + 1.5 and self.B[j]["poly"].area > 45 and self.B[j]["eaves"] - self.B[j]["ground"] > 4 for j in self.bt.query(Point(p), predicate="dwithin", distance=0.3)): continue  # not on a statue or a kiosk
                        self.plates.append(dict(x=float(p[0]), z=float(p[1]), y=self.y(p, 2.7), heading=float(heading(-nn * sg)), name=e.name, edge=i)); near[(e.name, n)] += 1; break

    def railings(self):
        """Cast-iron area railings in front of Georgian and stucco terraces that stand back from the pavement."""
        for r in self.B:
            if r["style"] not in ("georgian-brick", "georgian-stucco", "victorian-stucco") or r["shops"] or r["base"] > r["ground"] + 1.5: continue
            ring = r["ring"]
            for k in np.nonzero(r["edges"] == 0)[0]:
                a, b = ring[k], ring[(k + 1) % len(ring)]; L = float(np.hypot(*(b - a)))
                if not 3.8 < L < 14: continue
                d = (b - a) / L; out = np.array([-d[1], d[0]]); m = (a + b) / 2; back = 1.5; q = m + out * back
                if self.in_road(q, 1.5) or self.in_road(m + out * (back + 1.4)) or self.in_building(q): continue
                side = r["seed"] % 2; door = 1.5; w = L - door; c = a + d * (w / 2 if side else door + w / 2) + out * back
                rail = LineString([c - d * w / 2, c + d * w / 2])
                if self.in_building(c) or self.in_road(c, 1.0) or self.in_way(rail, 0.1) or self.dt.query(rail, predicate="intersects").size: continue
                self.props.append(dict(kind="railing", x=float(c[0]), z=float(c[1]), y=self.y(c, 0.12), heading=float(heading(out)), variant=0, length=float(w))); self.rails.append(("railing", float(c[0]), float(c[1]), w / 2, 1.2, float(heading(out)), self.y(c)))

    def sites(self):
        """Painted hoardings round building sites."""
        for i, t, g in areas(lambda t: t.get("landuse") == "construction", self.bounds):
            for q in poly_parts(g):
                if q.area < 200 or not q.intersects(self.region): continue
                rim = shapely.boundary(q.buffer(-0.35, join_style="mitre")); k = self.rt.query(rim, predicate="intersects"); rim = rim.difference(shapely.union_all([self.road_parts[x].buffer(0.45) for x in k])) if len(k) else rim; k = self.bt.query(rim, predicate="dwithin", distance=0.6); rim = rim.difference(shapely.union_all([self.bt.geometries[x].buffer(0.6) for x in k])) if len(k) else rim
                for l in shapely.get_parts(rim):
                    if l.geom_type != "LineString": continue
                    c = np.asarray(l.simplify(0.1).coords)
                    for a, b in zip(c, c[1:]):
                        L = float(np.hypot(*(b - a)))
                        if L < 1.2: continue
                        m = max(1, int(math.ceil(L / 7.2))); d = (b - a) / L
                        for f in range(m):
                            o = a + d * L * (f + 0.5) / m; out = np.array([-d[1], d[0]]); out = -out if q.contains(Point(o + out * 0.5)) else out
                            if self.in_way(LineString([o - d * L / m / 2, o + d * L / m / 2]), 0.2) or len(self.dt.query(Point(o), predicate="intersects")): continue
                            self.add("hoarding", o, heading(out), int(rnd(i, f, a[0]) * 2), None, force=True, length=L / m); self.rails.append(("wall", float(o[0]), float(o[1]), L / m / 2, 2.4, float(heading(out)), self.y(o)))

    def clutter(self):
        """Small signs of life: A-boards by cafes and pubs, bin bags by the kerb. Scaffolding stands where a measured front has it (`Thing` in `src/contracts/front.ts`)."""
        for r in self.B:
            ring = r["ring"]
            for s in r["shops"]:
                a, b = ring[s["edge"]], ring[(s["edge"] + 1) % len(ring)]; L = max(0.1, float(np.hypot(*(b - a)))); d = (b - a) / L; out = np.array([-d[1], d[0]]); m = a + d * (s["frm"] + s["to"]) / 2; v = rnd(r["id"], s["edge"], s["frm"])
                if s["kind"] in ("cafe", "pub", "restaurant", "bar") and v < 0.3 and not self.in_road(m + out * 1.4, 0.6): self.add("aboard", m + out * 1.1 + d * 0.8, heading(d), int(v * 100))
                elif s["kind"] in ("restaurant", "takeaway", "shop", "pub") and v > 0.86: self.add("binbags", m + out * 1.6, heading(out), int(v * 1000) % 7)


_lines = _street = None
def _kerb_lines(job):
    """Yellow or red lines a hand's breadth in from every kerb of one square, or of one bridge."""
    lv, sq = job; st, tree, skip, reds, red_t = _lines; keep, st.marks = st.marks, []
    pad = sq.buffer(4) if sq is not None else st.LV.decks[lv].road; road = st.road_near(pad) if sq is not None else pad
    if not road.is_empty:
        ends = [d.shape.buffer(0.8) for d in st.LV.decks if d.shape.intersects(pad)] if sq is not None else [q.buffer(0.8) for q in [st.road_near(pad.buffer(1.5))] if not q.is_empty]
        ends += [q for q, e in zip(st.R["ribbon"], st.E) if e.name in SHARED and q.intersects(pad)]
        if edits.NOW: ends += [q.buffer(0.6) for q in poly_parts(st.R["islands"]) if q.area < 60 and q.intersects(pad)]  # nobody paints lines round a refuge
        inner = road.buffer(-0.3, join_style="mitre"); near = [skip[k] for k in tree.query(pad, predicate="intersects")] if tree is not None else []; no = shapely.union_all(near) if near else Polygon(); r = shapely.boundary(inner); r = shapely.difference(r, shapely.boundary(pad).buffer(0.4)) if sq is not None else r; r = shapely.difference(r.intersection(sq) if sq is not None else r, shapely.union_all([no, *ends]))
        k = red_t.query(pad, predicate="intersects") if red_t is not None else []; red = shapely.union_all([reds[i] for i in k]) if len(k) else Polygon()
        for q in shapely.get_parts(shapely.line_merge(r) if r.geom_type == "MultiLineString" else r):
            if q.geom_type != "LineString" or q.length < 2: continue
            for part, k in ((shapely.intersection(q, red), "double-red"), (shapely.difference(q, red), "double-yellow")):
                for z in shapely.get_parts(part):
                    if z.geom_type == "LineString" and z.length > 2: st.mark(k, z.simplify(0.03).coords, 0.075, lv=lv)
    out, st.marks = st.marks, keep; return out


LISTS = ("props", "marks", "trees", "lamps", "plates", "parked", "solids", "rails")
def _group(names):
    st = _street
    for l in LISTS: setattr(st, l, [])
    import time
    t = time.time()
    for n in names: getattr(st, n)()
    print(f"  {', '.join(names)}: {time.time() - t:.1f}s", flush=True); return [getattr(st, l) for l in LISTS]


def crossing_paint():
    sys.path.insert(0, str(REPO))
    try:
        from tools.streets.ground import crossings
        return crossings
    finally:
        sys.path.pop(0)


def apply_ground(st, over, folder=None):
    """Optionally refine street furniture from the offline survey before splitting it into tiles."""
    folder = folder or os.environ.get("BL_GROUND")
    if folder:
        sys.path.insert(0, str(REPO))
        try:
            from tools.streets.ground.apply import apply
            apply(st, over, Path(folder))
        finally:
            sys.path.pop(0)


# Half the room each thing needs. Bollards stay: many really stand in the middle of a track.
ROOM = {"lamp": 0.1, "lamp-ornate": 0.1, "signal": 0.1, "signal-ped": 0.1, "sign-post": 0.06, "bus-stop": 0.1, "cab-rank": 0.1, "speed-camera": 0.1, "clock": 0.12, "flagpole": 0.1, "bin": 0.27,
        "bench": 0.5, "binbags": 0.3, "aboard": 0.36, "phonebox": 0.48, "pillarbox": 0.25, "planter": 0.5, "cycle-rack": 0.5, "tree": 0.3}
SPARE = {"bench", "binbags", "aboard", "bin", "cycle-rack", "planter"}  # better none than one in the way of every cyclist


def beside_track(st, tracks, reach=2.4):
    """Whatever ended up on a cycle track steps to its nearest edge, light and collision shape with it. Returns the old and new places."""
    if not len(tracks): return []
    tree = STRtree(tracks); lights, solids, moves, gone = defaultdict(list), defaultdict(list), [], set()
    for l in st.lamps: lights[round(l["x"]), round(l["z"])].append(l)
    for n, q in enumerate(st.solids): solids[round(q[1], 3), round(q[2], 3)].append(n)
    for p in [*st.props, *st.trees]:
        kind = p.get("kind", "tree"); room = ROOM.get(kind); x, z = p["x"], p["z"]
        if room is None or p.get("variant") == 1 and kind.startswith("lamp"): continue
        if kind == "tree": room = min(0.5, 0.012 * p["height"] + 0.1)
        near = tree.query(Point(x, z), predicate="dwithin", distance=0.05)
        if not len(near) or abs(p["y"] - st.y((x, z), 0.12)) > 0.3: continue
        track = shapely.union_all([tracks[i] for i in tree.query(Point(x, z).buffer(reach + 1), predicate="intersects")]).buffer(room + 0.22); best = None
        for a in np.arange(24) * math.pi / 12:
            for d in np.arange(0.2, reach + 0.01, 0.1):
                g = np.array([x + math.cos(a) * d, z + math.sin(a) * d])
                if best is not None and d >= best[0]: break
                if shapely.intersects_xy(track, *g): continue
                if not (st.in_road(g, room + 0.2) or st.in_building(g, room + 0.05) or st.in_way(Point(g), room + 0.1) or len(st.dt.query(Point(g), predicate="intersects")) or len(st.pit.query(Point(g), predicate="intersects"))): best = (d, g)
                break
        own = [n for n in solids.get((round(x, 3), round(z, 3)), ()) if (st.solids[n][0] == "tree") == (kind == "tree")]
        if best is None:
            if kind in SPARE: gone.add(id(p)); gone.update(id(st.solids[n]) for n in own); moves.append((x, z, x, z))
            continue
        nx, nz = (float(v) for v in best[1]); moves.append((x, z, nx, nz))
        for n in own: k = st.solids[n]; st.solids[n] = (k[0], nx, nz, *k[3:])
        if kind.startswith("lamp"):
            for l in [l for i in (-1, 0, 1) for j in (-1, 0, 1) for l in lights.get((round(x) + i, round(z) + j), ())]:
                if math.hypot(l["x"] - x, l["z"] - z) < 0.95 and l["y"] > p["y"]: l["x"] += nx - x; l["z"] += nz - z
        p["x"], p["z"] = nx, nz
    for name in ("props", "trees", "solids"): setattr(st, name, [q for q in getattr(st, name) if id(q) not in gone])
    return moves


# Room a painted word or arrow takes: along the way it is read, and across.
WORDS = {"BUS STOP": (1.7, 2.4, 4), "BUS LANE": (4.4, 1.9, 14), "20": (1.7, 0.9, 14)}; ARROW = (4.0, 0.9, 10)
FIRST = ("BUS STOP", "arrow", "BUS LANE", "20")  # who stays where it is when two of them want one spot
UNDER = ("zigzag", "studs", "zebra", "giveway", "stop", "box")


def clear_words(marks, height, on_road):
    """Nobody writes across the zigzags of a crossing, nor one word over another. Words and arrows move along their lane, arrows only back from the
    junction; where there is no room they go. Returns the marks and, for each one touched, its old and its new line (None: gone)."""
    def flat(m): return np.asarray(m["pts"], float)[:, [0, 2]]
    lines_ = [(LineString(flat(m)).buffer(0.1), float(np.mean(np.asarray(m["pts"])[:, 1]))) for m in marks if m["kind"] in UNDER and len(m["pts"]) > 1]
    tree = STRtree([g for g, _ in lines_]); taken = defaultdict(list); fate = {}; moves = []
    def name(m): return "arrow" if m["kind"] == "arrow" else m["text"] if m["kind"] == "text" else None
    for n in sorted((n for n, m in enumerate(marks) if name(m) in FIRST), key=lambda n: (not marks[n].get("seen"), FIRST.index(name(marks[n])))):
        m = marks[n]; who = name(m); L, W, reach = ARROW if who == "arrow" else WORDS[who]; p = flat(m); y = float(np.mean(np.asarray(m["pts"])[:, 1])); d = unit(p[-1] - p[0]); r = np.array([-d[1], d[0]]); c = (p[0] + p[-1]) / 2
        level = abs(y - height(*c)) < 0.5  # on a bridge the height of the street says nothing, so nothing moves there
        if m.get("seen"): taken[int(c[0] // 8), int(c[1] // 8)].append((Polygon([c + d * a * L / 2 + r * b * W / 2 for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))]), y)); continue  # measured in a photograph
        steps = [0.0] + [v for k in np.arange(1, reach + 0.1, 1.0) for v in ((-k,) if who == "arrow" else (-k, k))] if level else [0.0]
        for s in steps:
            q = c + d * s; shape = Polygon([q + d * a * L / 2 + r * b * W / 2 for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))]); at = (int(q[0] // 8), int(q[1] // 8))
            if s and not all(on_road(q + r * b * (W / 2 + 0.3) + d * a * L / 2) for a in (-1, 1) for b in (-1, 1)): continue
            if any(abs(lines_[i][1] - y) < 2 for i in tree.query(shape, predicate="intersects")): continue
            if any(abs(v - y) < 2 and g.intersects(shape) for i in (-1, 0, 1) for j in (-1, 0, 1) for g, v in taken[at[0] + i, at[1] + j]): continue
            taken[at].append((shape, y))
            if s:
                pts = np.asarray(m["pts"], float).copy(); up = [height(*v) for v in flat(m)]; pts[:, 0] += d[0] * s; pts[:, 2] += d[1] * s
                pts[:, 1] += [height(a, b) - u for (a, b), u in zip(pts[:, [0, 2]], up)]; fate[n] = dict(m, pts=pts); moves.append((m, fate[n]))
            break
        else: fate[n] = None; moves.append((m, None))
    return [m for m in (fate.get(n, m) for n, m in enumerate(marks)) if m is not None], moves


def tracks_of(area, over):
    from .tiles import cycle_tracks
    return [q for t, g in cycle_tracks(view_polygon(area).buffer(60).bounds) if t.get("bridge") in (None, "no") for q in poly_parts(g)] + [q for g, lv in over["cycle"] if lv < 0 for q in poly_parts(g)]


def run(area: str = "zone1") -> None:
    global _street
    st = _street = Street(area); over = st.overlays(); st.mapped(); st.stops(); own = [getattr(st, l) for l in LISTS]
    with Timer("markings"): st.marks = []; st.markings(); own[1] = st.painted = st.marks
    st.busy_t = None
    for r in side_by_side(_group, [("signals", "words", "signs"), ("lighting",), ("woods",), ("parking", "names"), ("railings", "clutter", "sites")], least=2): own = [a + b for a, b in zip(own, r)]
    for l, v in zip(LISTS, own): setattr(st, l, v)
    apply_ground(st, over)
    print("  things moved off cycle tracks", len(beside_track(st, tracks_of(area, over))), flush=True)
    paint = crossing_paint()
    st.marks, moves = clear_words(paint.clip(st.marks), lambda x, z: float(st.y((x, z))), lambda p: st.in_road(p))
    print("  words out of the way of other paint", len(moves), flush=True)
    print("  checked zigzag rows", paint.check(st.marks), flush=True)
    save(f"street_{area}", dict(crossing_version=paint.VERSION, overlays=over, props=st.props, marks=st.marks, trees=st.trees, lamps=st.lamps, plates=st.plates, parked=st.parked, solids=st.solids, rails=st.rails, stops=st.stop_list))
    from collections import Counter
    print("  ", Counter(p["kind"] for p in st.props).most_common()); print("  ", Counter(m["kind"] for m in st.marks).most_common(), "plates", len(st.plates), "lamps", len(st.lamps), "trees", len(st.trees), "parked", len(st.parked))
