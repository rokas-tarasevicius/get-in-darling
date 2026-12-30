"""Borough and postcode district for every road edge."""
from __future__ import annotations
import re
from collections import Counter, defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Point
from .common import load, save, view_polygon
from .osm import areas, node_xy, osm, xy

SHORT = {"City of Westminster": "Westminster", "London Borough of Camden": "Camden", "City of London": "City of London", "Royal Borough of Kensington and Chelsea": "Kensington and Chelsea"}


def district(code: str) -> str:
    """'W1D 3QU' and 'SW1A 2AA' are painted on street signs as W1 and SW1."""
    m = re.match(r"([A-Z]{1,2}\d{1,2})[A-Z]?(\s|$)", code.strip().upper())
    return m[1] if m else ""


def run(area: str = "zone1") -> None:
    R = load(f"roads_{area}"); b = view_polygon(area).buffer(300).bounds
    bor = [(t.get("name", ""), g) for _, t, g in areas(lambda t: t.get("boundary") == "administrative" and (t.get("admin_level") == "8" or t.get("admin_level") == "6" and "City of London" in t.get("name", "")))]
    names = []; mid = [c[len(c) // 2] for c in R["centre"]]; pt = shapely.points(np.array(mid)); which = np.full(len(mid), -1)
    for nm, g in bor:
        short = re.sub(r"^(London Borough of|Royal Borough of|City of (?!London))\s*", "", nm).strip() or nm; shapely.prepare(g); m = (which < 0) & shapely.contains(g, pt)
        if m.any(): names.append(short); which[m] = len(names) - 1
    if (which < 0).any(): names.append("London"); which[which < 0] = len(names) - 1
    o = osm(); ids, D, mids = [], [], []
    for n, t in o["node_tags"].items():
        c = district(t.get("addr:postcode") or t.get("postal_code") or "")
        if c: ids.append(n); D.append(c)
    for refs, t in o["ways"].values():
        c = district(t.get("addr:postcode") or t.get("postal_code") or "")
        if c: ids.append(refs[len(refs) // 2]); D.append(c)
    P = node_xy(ids)
    ok = (P[:, 0] > b[0]) & (P[:, 0] < b[2]) & (P[:, 1] > b[1]) & (P[:, 1] < b[3]); P, D = P[ok], [d for d, k in zip(D, ok) if k]; tree = STRtree(shapely.points(P)); out = []
    for e, q, w in zip(R["edges"], pt, which):
        own = district(e.tags.get("postal_code", "")); k = tree.query(q, predicate="dwithin", distance=60)
        if len(k) < 3: k = tree.query(q, predicate="dwithin", distance=200)
        c = Counter(D[i] for i in k); out.append(dict(borough=int(w), postcode=c.most_common(1)[0][0] if c else own))
    save(f"where_{area}", dict(edges=out, boroughs=names)); print("  ", names, Counter(e["postcode"] for e in out).most_common(20))
