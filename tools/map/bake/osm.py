"""Read the clipped OpenStreetMap extract: ways as coordinates, closed ways and relations as polygons."""
from __future__ import annotations
import json
import os
import numpy as np
import shapely
from shapely.geometry import LineString, MultiPolygon, Polygon
from .common import REPO, WORK, load, save, view_polygon

_o = None


def osm():
    """The extract, cut down to the area being baked when BL_AREA names one. The cut is kept, because reading the whole costs seconds."""
    global _o
    if _o is None:
        area = os.environ.get("BL_AREA", "")
        if not area: _o = corrected(load("osm")); return _o
        small, whole = WORK / f"osm_{area}.pkl", WORK / "osm.pkl"
        if not small.exists() or small.stat().st_mtime < whole.stat().st_mtime: save(f"osm_{area}", clip(load("osm"), view_polygon(area).buffer(420).bounds))
        _o = corrected(load(f"osm_{area}"))
        if (WORK / f"points_{area}.pkl").exists(): n, p = load(f"points_{area}"); _o["nid"], _o["xz"] = np.r_[n, _o["nid"]], np.r_[p, _o["xz"]]
    return _o


def corrected(o):
    """The extract with the corrections of fixes.json made to it."""
    for k, f in json.loads((REPO / "tools" / "map" / "fixes.json").read_text())["ways"].items():
        if int(k) not in o["ways"]: continue
        refs, t = o["ways"][int(k)]; refs = list(refs); t = {a: b for a, b in t.items() if a not in f.get("unset", ()) and not (f.get("drop") and a == "highway")}; t.update(f.get("set", {}))
        if f.get("until") in refs: refs = refs[:refs.index(f["until"]) + 1]
        o["ways"][int(k)] = (refs, t)
    # The same type of push-button crossing is recorded under several tag schemes.
    for t in o["node_tags"].values():
        if t.get("highway") != "crossing" or t.get("crossing") == "no" or t.get("crossing:signals") == "no": continue
        if t.get("crossing:signals") == "yes" or t.get("button_operated") == "yes" or t.get("crossing_ref") in ("pelican", "puffin", "toucan"):
            t["crossing"] = "traffic_signals"
    return o


def add_points(points) -> list[int]:
    """Make up map points where the map has none, such as a place to start a bridge. Their ids are large and negative; later steps read them back."""
    o = osm(); p = np.asarray(points, float).reshape(-1, 2); first = min(-(10 ** 9), int(o["nid"][0])) - len(p); ids = np.arange(first, first + len(p), dtype=np.int64)
    o["nid"], o["xz"] = np.r_[ids, o["nid"]], np.r_[p, o["xz"]]; return ids.tolist()


def forget_points() -> None:
    o = osm(); k = o["nid"] > -(10 ** 9); o["nid"], o["xz"] = o["nid"][k], o["xz"][k]


def keep_points() -> None:
    o = osm(); k = o["nid"] <= -(10 ** 9); save(f"points_{os.environ.get('BL_AREA', '')}", (o["nid"][k], o["xz"][k]))


def clip(o, b):
    nid, xz = o["nid"], o["xz"]; ins = (xz[:, 0] > b[0]) & (xz[:, 0] < b[2]) & (xz[:, 1] > b[1]) & (xz[:, 1] < b[3]); inside = set(nid[ins].tolist())
    ways = {i: v for i, v in o["ways"].items() if any(r in inside for r in v[0])}; rels = {}
    for i, (mem, t) in o["rels"].items():
        if any((ty == "w" and r in ways) or (ty == "n" and r in inside) for ty, r, _ in mem) or t.get("boundary") == "administrative":
            rels[i] = (mem, t)
            if t.get("type") in ("multipolygon", "boundary"): ways.update({r: o["ways"][r] for ty, r, _ in mem if ty == "w" and r in o["ways"]})
    need = inside.union(*(v[0] for v in ways.values())); keep = np.isin(nid, np.fromiter(need, np.int64, len(need)))
    return {"nid": nid[keep], "xz": xz[keep], "node_tags": {n: t for n, t in o["node_tags"].items() if n in inside}, "ways": ways, "rels": rels}


def xy(refs) -> np.ndarray:
    o = osm()
    i = np.searchsorted(o["nid"], refs)
    ok = (i < len(o["nid"])) & (o["nid"][np.minimum(i, len(o["nid"]) - 1)] == np.asarray(refs))
    return o["xz"][i[ok]]


def node_xy(ids) -> np.ndarray:
    o = osm()
    return o["xz"][np.searchsorted(o["nid"], ids)]


def lines(pred, bounds=None, min_pts=2):
    """[(way id, tags, coords)] for ways whose tags satisfy `pred`."""
    out = []
    for i, (refs, t) in osm()["ways"].items():
        if t and pred(t):
            p = xy(refs)
            if len(p) < min_pts: continue
            if bounds is not None and not hits(p, bounds): continue
            out.append((i, t, p))
    return out


def hits(p, b) -> bool:
    return p[:, 0].max() >= b[0] and p[:, 0].min() <= b[2] and p[:, 1].max() >= b[1] and p[:, 1].min() <= b[3]


def areas(pred, bounds=None):
    """[(id, tags, polygon)] from closed ways (positive id) and multipolygon relations (negative id)."""
    out, o = [], osm()
    for i, (refs, t) in o["ways"].items():
        if len(refs) > 3 and refs[0] == refs[-1] and t and pred(t):
            p = xy(refs)
            if len(p) < 4 or (bounds is not None and not hits(p, bounds)): continue
            g = Polygon(p)
            g = g if g.is_valid else shapely.make_valid(g)
            g = polys(g)
            if not g.is_empty: out.append((i, t, g))
    for i, (mem, t) in o["rels"].items():
        if t.get("type") not in ("multipolygon", "boundary") or not pred(t): continue
        ring = {"outer": [], "inner": []}
        for ty, ref, role in mem:
            if ty == "w" and ref in o["ways"]:
                p = xy(o["ways"][ref][0])
                if len(p) > 1: ring["inner" if role == "inner" else "outer"].append(LineString(p))
        if not ring["outer"]: continue
        allp = np.concatenate([np.asarray(l.coords) for l in ring["outer"]])
        if bounds is not None and not hits(allp, bounds): continue
        # Rings that are whole in themselves are taken as they are: two that share a wall would confuse the search for closed loops.
        def fill(ls): loose = [l for l in ls if not l.is_ring]; return shapely.union_all([shapely.make_valid(Polygon(l)) for l in ls if l.is_ring] + (list(shapely.get_parts(shapely.polygonize(loose))) if loose else []))
        outer = fill(ring["outer"])
        if outer.is_empty: continue
        if ring["inner"]:
            outer = outer.difference(fill(ring["inner"]))
        g = polys(outer if outer.is_valid else shapely.make_valid(outer))
        if not g.is_empty: out.append((-i, t, g))
    return out


def polys(g):
    """Keep only the polygon parts of any geometry."""
    if g.geom_type in ("Polygon", "MultiPolygon"): return g
    parts = [p for p in shapely.get_parts(g) if p.geom_type in ("Polygon", "MultiPolygon") and p.area > 1e-4]
    return shapely.union_all(parts) if parts else MultiPolygon()


def poly_parts(g) -> list:
    return [p for p in shapely.get_parts(polys(g)) if p.area > 1e-4]


def num(v, default=None):
    """First number in a tag such as '3', '3.5 m', '20 mph' or "6'6\\"" (feet and inches)."""
    if v is None: return default
    s = str(v).split(";")[0].strip().replace(",", ".")
    if "'" in s:
        f, _, r = s.partition("'")
        try: return float(f) * 0.3048 + (float(r.strip(' "')) * 0.0254 if r.strip(' "') else 0)
        except ValueError: return default
    n = ""
    for c in s:
        if c.isdigit() or c == "." or (c == "-" and not n): n += c
        else: break
    try: return float(n)
    except ValueError: return default
