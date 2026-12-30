"""Streets and squares for walking only: the lines people stroll along where no road of the graph goes. Oxford Street, Leicester Square, the Piazza."""
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString
from .carriageway import ground_buildings
from .common import WORK, load, save
from .osm import node_xy, osm

NO = ("private", "no", "customers")
WIDE = {"The Queen's Walk", "Millennium Bridge Approach"}  # footways as wide as a street


def wanted(t):
    if t.get("area") == "yes" or t.get("access") in NO or t.get("foot") in NO or t.get("indoor") == "yes" or t.get("tunnel") not in (None, "no") or t.get("bridge") not in (None, "no") or t.get("layer", "0") != "0": return False
    return t.get("highway") == "pedestrian" or t.get("highway") == "footway" and t.get("name") in WIDE and t.get("footway") not in ("sidewalk", "crossing")


def through(ways):
    """[(name, refs)] joined into lines as long as they run on: at every node the two pieces that go straightest over it become one, the same street first."""
    seg = [(t.get("name", ""), list(r)) for r, t in ways]; count = defaultdict(int)
    for _, r in seg:
        for n in set(r): count[n] += 1
        for n in (r[0], r[-1]): count[n] += 1
    cut = []
    for name, r in seg:
        a = 0
        for k in range(1, len(r)):
            if k == len(r) - 1 or count[r[k]] > 1: cut.append((name, r[a:k + 1])); a = k
    at = defaultdict(list)
    for i, (_, r) in enumerate(cut): at[r[0]].append((i, 0)); at[r[-1]].append((i, 1))
    mate = {}
    for n, arms in at.items():
        if len(arms) < 2: continue
        def out(i, end): r = cut[i][1][::-1] if end else cut[i][1]; p = node_xy(r[:2]); d = p[1] - p[0]; return d / max(1e-6, np.hypot(*d))
        D = {a: out(*a) for a in arms}; free = set(arms)
        for _, a, b in sorted((float(D[a] @ D[b]) - (0.5 if cut[a[0]][0] == cut[b[0]][0] else 0), a, b) for x, a in enumerate(arms) for b in arms[x + 1:] if a[0] != b[0]):
            if a in free and b in free and (len(arms) == 2 or D[a] @ D[b] < -0.6): free -= {a, b}; mate[a] = b; mate[b] = a
    done, lines = set(), []
    for i in range(len(cut)):
        if i in done: continue
        first, seen = (i, 0), {i}  # back to where the line starts
        while first in mate and mate[first][0] not in seen: j, e = mate[first]; seen.add(j); first = (j, 1 - e)
        names, refs, (j, e) = defaultdict(float), [], first
        while True:
            done.add(j); r = cut[j][1][::-1] if e else cut[j][1]; names[cut[j][0]] += len(r); refs += r if not refs else r[1:]
            if (j, 1 - e) not in mate or mate[(j, 1 - e)][0] in done: break
            j, e = mate[(j, 1 - e)]
        lines.append((max(names, key=lambda k: (k != "", names[k])), refs))
    return lines


def walks(road, view, least=9.0):
    """[(name, points)] in the open, off the roads that carry traffic (`road`: small pieces of them)."""
    ways = [(r, t) for r, t in osm()["ways"].values() if t and len(r) > 1 and wanted(t)]; L = []
    shapely.prepare(view); solid = [*road, *(g for _, _, g in ground_buildings(view.bounds))]; tree = STRtree(solid)
    for name, refs in through(ways):
        p = node_xy(refs); l = LineString(p)
        if not l.intersects(view): continue
        if not view.contains(l): l = l.intersection(view)
        near = tree.query(l, predicate="dwithin", distance=0.2)
        if len(near): l = l.difference(shapely.union_all([shapely.buffer(solid[k], 0.2, quad_segs=2) for k in near]))
        L += [(name, np.asarray(g.simplify(0.05).coords)) for g in shapely.get_parts(l) if g.geom_type == "LineString" and g.length >= least]
    return L


def kept(area, view):
    """The walks, worked out once for a map and its roads."""
    f = WORK / f"walks_{area}.pkl"; old = [WORK / f"{k}_{area}.pkl" for k in ("osm", "roads")]
    if not f.exists() or any(o.exists() and o.stat().st_mtime > f.stat().st_mtime for o in old): save(f"walks_{area}", walks(load(f"roads_{area}")["pieces"], view))
    return load(f"walks_{area}")
