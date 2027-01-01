"""Step 9. sim.blt: everything the game needs to know about London, in one file read once at the start."""
from __future__ import annotations
import json, math, subprocess
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point
from .blt import Blt
from .carriageway import arclen
from .common import OUT, REPO, TILE, Timer, load, playable_polygon, view_polygon
from .heights import GRID, get
from .decks import level_of
from .lanes import simplify3
from .walks import kept as strolls

UNIT = 0.02  # packed terrain only, within 1 cm of the original at even grid points
CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "pedestrian"]
SOLID = ["building", "wall", "railing", "bollard", "tree", "post", "parked"]
TURN = ["straight", "left", "right", "uturn"]; CROSS = ["zebra", "signal", "informal"]; HUMP = ["hump", "table", "cushion"]


def packed(f, name, ls, scale=0.01, tol=None, flat=None):
    """Lines of x,y,z points: a count per line and one run of coordinates. Lines marked flat lie on the street, so their heights are left out."""
    if tol: ls = [simplify3(np.asarray(l, float), tol) for l in ls]
    if flat is not None: ls = [l * [1, 0, 1] if k else l for l, k in zip(ls, flat)]
    f.add(name + "n", [len(l) for l in ls]); f.add(name, np.concatenate(ls) if ls else [], 3, scale); return ls


def heights(f, h, near):
    """Every other height, and centimetre corrections for the ones between. Mirrors `terrainGrid` in src/map/ground.ts.
    `near` marks the posts by a street or path; behind the houses a few inches either way will do."""
    nz, nx = h.shape; c = np.round(h[::2, ::2] / UNIT).astype(np.int64)
    r = c.copy(); r[:, 1:] -= c[:, :-1]; f.add("terrain", r, c.shape[1]); H = np.zeros((nz, nx)); H[::2, ::2] = c * UNIT
    def fill(H, want, by, k):  # k: odd positions along the last axis, drawn through the even ones
        n = H.shape[1]; at = lambda i, alt: np.where((i >= 0) & (i < n), H[:, np.clip(i, 0, n - 1)], alt); b = H[:, k - 1]; d = at(k + 1, b); a, g = at(k - 3, b), at(k + 3, d); p = (9 * (b + d) - a - g) / 16
        # Keep the same maximum interpolation error (16 mm on streets, 10 cm
        # elsewhere). A correction need only be as precise as that tolerance.
        e = want - p
        step = np.where(by, 2, 10)
        e = np.where(np.abs(e) < np.where(by, 0.016, 0.1), 0, np.round(e * 100 / step) * step)
        return p + e / 100, e.astype(np.int64)
    k = np.arange(1, nx, 2); v, e0 = fill(H[::2], h[::2][:, k], near[::2][:, k], k); T_ = H[::2].copy(); T_[:, k] = v; H[::2] = T_
    k = np.arange(1, nz, 2); v, e1 = fill(H.T, h.T[:, k], near.T[:, k], k); H[k] = v.T; f.add("fine", np.r_[e0.ravel(), e1.T.ravel()]); return float(np.abs(H - h)[near].max())


def heroes(B, T, view):
    """Where each landmark model goes, which way it faces and which mapped buildings it replaces."""
    from .common import ORIGIN_E, ORIGIN_N, REPO
    from .osm import areas
    spec = json.loads((REPO / "tools" / "map" / "heroes.json").read_text()); tree = STRtree([r["poly"] for r in B]); norm = lambda s: "".join(c for c in s.lower().replace("the ", "") if c.isalnum()); out, lost = [], []
    for h in spec:
        p = Point(h["at"][0] - ORIGIN_E, ORIGIN_N - h["at"][1])
        if not view.contains(p): continue
        near = [B[k] for k in tree.query(p, predicate="dwithin", distance=h.get("radius", 170))]; own = [r for r in near if norm(r["tags"].get("name", "")) == norm(h["name"])]
        if "radius" not in h:  # a gallery or a palace is often drawn once as a place and again as the nameless buildings on it
            for _, t, g in areas(lambda t: norm(t.get("name", "")) == norm(h["name"]) and any(k in t for k in ("tourism", "historic", "man_made", "amenity")) and "building" not in t, p.buffer(170).bounds): own += [r for r in near if r not in own and g.contains(r["poly"].centroid)]
        whole = {str(r["id"]) for r in own} | {r["tags"].get("_whole") for r in own}; own = own or ([r for r in near if r["poly"].distance(p) < h["radius"] * 0.6] if "radius" in h else [r for r in near if r["poly"].contains(p)])
        own += [r for r in near if r["tags"].get("_whole") in whole - {None} and r not in own]
        if not own and "radius" not in h: lost.append(h["id"]); continue
        g = shapely.union_all([r["poly"] for r in own]) if own else p.buffer(h["radius"]); c = g.centroid if "radius" not in h else p; box_ = np.asarray(shapely.minimum_rotated_rectangle(g).exterior.coords); a, b = box_[1] - box_[0], box_[2] - box_[1]; d = a if np.hypot(*a) >= np.hypot(*b) else b
        out.append(dict(id=h["id"], name=h["name"], x=round(c.x, 1), y=round(float(T(c.x, c.y)), 2), z=round(c.y, 1), heading=round(math.atan2(d[0], -d[1]) % math.pi, 3), radius=round(h.get("radius") or float(max(np.hypot(*(np.asarray(g.convex_hull.exterior.coords) - [c.x, c.y]).T))), 1), file=h.get("file", ""), buildings=sorted(r.get("bid", abs(int(r["id"])) % 2 ** 30) for r in own)))
    print(f"  landmarks: {len(out)}" + (f", not found: {lost}" if lost else "")); return out


def lane_hits_wall(path, y, wall, clearance, bottom, top):
    """Test only the part of the lane at the wall's height.

    A flyover lane can start and finish at street level hundreds of metres
    from the pier underneath it. Clip each sloping segment to cab headroom
    before testing its horizontal distance to the wall.
    """
    lo, hi = bottom - 1.9, top - 0.3
    for a, b, ya, yb in zip(path, path[1:], y, y[1:]):
        if ya > yb: a, b, ya, yb = b, a, yb, ya
        if yb <= lo or ya >= hi: continue
        if ya < lo or yb > hi:
            delta = (b - a) / (yb - ya)
            if ya < lo: a = a + delta * (lo - ya)
            if yb > hi: b = b - delta * (yb - hi)
        if LineString([a, b]).distance(wall) < clearance: return True
    return False


def run(area: str = "zone1") -> None:
    from .places import resolve
    G, W, S, B, D = (load(f"{k}_{area}") for k in ("graph", "where", "street", "buildings", "tiles")); T = get(area); Z = load(f"structures_{area}"); E, C, SS, Y = G["edges"], G["C"], G["S"], G["Y"]
    view = view_polygon(area); play = playable_polygon(area); b = view.bounds
    names = {"": 0}; nid = lambda s: names.setdefault(s, len(names)); posts = sorted({w["postcode"] for w in W["edges"]})
    f = Blt(v=1, area=area)
    # Terrain: a difference of differences, because the surface is smooth both ways.
    from scipy.ndimage import maximum_filter
    from .heights import rasterize
    t = T.h; road = load(f"surface_{area}")["pieces"]; grid = lambda g: rasterize(g, T.x0 - GRID / 2, T.z0 - GRID / 2, t.shape[1], t.shape[0], GRID, all_touched=True)
    # Full detail where wheels and feet go: streets, squares and paths, inside the part of the map anyone can reach.
    from .osm import areas, lines as ways
    walk = [g for _, t_, g in areas(lambda k: k.get("highway") == "pedestrian" or k.get("place") == "square", b)] + [LineString(p) for _, _, p in ways(lambda k: k.get("highway") in ("footway", "path", "pedestrian", "cycleway") and k.get("tunnel") is None and k.get("indoor") != "yes", b)]
    reach = shapely.buffer(play, 60); inner = grid([reach]) > 0; near = ((maximum_filter(grid(road), size=7) > 0) | (maximum_filter(grid(walk), size=3) > 0)) & inner; shapely.prepare(reach)
    print(f"  heights by streets kept to within {heights(f, t, near) * 100:.1f} cm")
    # Surfaces.
    tx = [k[0] for k in D]; tz = [k[1] for k in D]; i0, j0, ni, nj = min(tx), min(tz), max(tx) - min(tx) + 1, max(tz) - min(tz) + 1; lab = np.zeros((nj * 32, ni * 32), np.uint8); lines, lr = [], []
    for (i, j), d in sorted(D.items()):
        lab[(j - j0) * 32:(j - j0 + 1) * 32, (i - i0) * 32:(i - i0 + 1) * 32] = d["lab"].reshape(32, 32)
        for (l, rr), p in d["surf"]: lines.append(np.asarray(p)); lr.append(l * 16 + rr)
    # The sim's outlines may be an inch off the drawn ones. Whole even centimetres pack smaller.
    if lines: n = np.array([len(l) for l in lines]); g = shapely.linestrings(np.concatenate(lines).astype(float), indices=np.repeat(np.arange(len(n)), n)); by = np.zeros(len(g), bool); m = shapely.transform(g, lambda p: p / 100); by[STRtree(m).query(road, predicate="dwithin", distance=3.0)[1]] = True; by &= shapely.intersects(reach, m); g = np.where(by, shapely.simplify(g, 3.8, preserve_topology=False), shapely.simplify(g, 14.0, preserve_topology=False)); n = shapely.get_num_coordinates(g); q = np.where(np.repeat(by, n), 2, 10)[:, None]; lines = [np.round(shapely.get_coordinates(g) / q) * q]
    f.add("cells", lab, 1); f.add("surfn", n if lines else []).add("surf", np.concatenate(lines) if lines else [], 2).add("surfk", lr)
    print("  surfaces packed", flush=True)
    # Graph. Nodes are numbered by where they are, so neighbours compress well.
    P = G["pos"]; keep = range(len(E)); eid = {i: k for k, i in enumerate(sorted(keep, key=lambda i: (int(C[i][0][1] // 200), C[i][0][0])))}; order = sorted(eid, key=eid.get)
    nodes = {}; [nodes.setdefault(n, len(nodes)) for i in order for n in (E[i].a, E[i].b)]; ny = {}
    level = lambda i: E[i].layer or level_of(E[i])
    for i in sorted(order, key=lambda i: not (E[i].cab or E[i].cab_back)):   # a flat street lies on the ground wherever a correction has moved it; its ends too
        for n, k in ((E[i].a, 0), (E[i].b, -1)): n in ny or ny.__setitem__(n, float(Y[i][k]) if level(i) else float(T(*np.asarray(P[n], float)[:2, None])[0]))
    f.add("node", [[P[n][0], ny[n], P[n][1]] for n in nodes], 3, 0.01).add("nodes", [G["node_signal"].get(n, -1) + 1 for n in nodes])
    pts = packed(f, "edgep", [np.c_[C[i][:, 0], Y[i], C[i][:, 1]] for i in order], tol=0.05, flat=[level(i) == 0 for i in order])
    f.add("edge", [[nodes[E[i].a], nodes[E[i].b]] for i in order], 2)
    f.add("edgei", [[nid(E[i].name), CLASSES.index(E[i].cls), E[i].fwd, E[i].back, E[i].limit, level(i), W["edges"][i]["borough"], posts.index(W["edges"][i]["postcode"])] for i in order], 8)
    f.add("edgew", [G["lay"][i]["W"] for i in order], 1, 0.05)
    f.add("edgef", [E[i].oneway | E[i].bridge << 1 | E[i].tunnel << 2 | E[i].cab << 3 | E[i].car << 4 | E[i].cab_back << 5 | E[i].car_back << 6 | E[i].local << 7 for i in order])
    hum = [(eid[i], h) for i in order for h in G["humps"][i]]; f.add("humpe", [e for e, _ in hum], 1).add("humpk", [[round(h[0] * 10), HUMP.index(h[1])] for _, h in hum], 2)
    lanes = G["lanes"]; lo = sorted((k for k, l in enumerate(lanes) if l["edge"] in eid and (G["live"]["cab"][k] or G["live"]["car"][k])), key=lambda k: (eid[lanes[k]["edge"]], k)); lid = {k: x for x, k in enumerate(lo)}
    f.add("lane", [[eid[lanes[k]["edge"]], lanes[k]["index"] * 4 + (lanes[k]["dir"] < 0) * 2 + lanes[k]["bus"]] for k in lo], 2)
    packed(f, "lanep", [lanes[k]["pts"] for k in lo], tol=0.04, flat=[level(lanes[k]["edge"]) == 0 for k in lo])
    links = G["links"]; ko = sorted((k for k, l in enumerate(links) if l["frm"] in lid and l["to"] in lid and (l["cab"] or l["car"])), key=lambda k: (lid[links[k]["frm"]], k)); kid = {k: x for x, k in enumerate(ko)}
    f.add("link", [[lid[links[k]["frm"]], lid[links[k]["to"]]] for k in ko], 2).add("linki", [[TURN.index(links[k]["turn"]), links[k]["signal"] + 1, links[k]["phases"], links[k]["cab"] + 2 * links[k]["car"]] for k in ko], 4)
    # The paths themselves are drawn on loading (src/map/curve.ts). A few of ours go to the tests, to prove both draw the same line.
    f.meta["sample"] = [[x, np.round(links[ko[x]]["pts"], 2).tolist()] for x in range(0, len(ko), max(1, len(ko) // 60))]; f.meta["bent"] = [[x, np.round(links[ko[x]]["pts"][:, [0, 2]], 2).ravel().tolist()] for x in range(len(ko)) if links[ko[x]].get("bent")]; yl = [[kid[y] - kid[k] for y in links[k]["yield"] if y in kid] for k in ko]; f.add("linkyn", [len(y) for y in yl]).add("linky", [v for y in yl for v in y])
    f.add("ban", [[eid[a], eid[m], eid[z], int(ex)] for a, m, z, ex in G["paths"] if a in eid and m in eid and z in eid], 4)
    # Streets for walking only: a line each, in the part of town of the nearest road.
    ws = strolls(area, view); mid = [Point(p[len(p) // 2]) for _, p in ws]; road_ = [shapely.LineString(C[i]) for i in order]; by_ = STRtree(road_).nearest(mid) if ws else []
    f.add("walkn", [len(p) for _, p in ws]).add("walkp", np.concatenate([p for _, p in ws]) if ws else [], 2, 0.05).add("walki", [[nid(n), posts.index(W["edges"][order[k]]["postcode"])] for (n, _), k in zip(ws, by_)], 2)
    print("  graph packed", flush=True); shapely.prepare(view)
    # Things to hit. Walls under a deck or over a passage keep their own height range.
    from .buildings import ring_ccw
    rings, sk, sy = [], [], []; use = [r for r in B if r["base"] <= r["ground"] + 9]; P_ = np.array([r["poly"] for r in use]); street = np.zeros(len(use), bool); street[STRtree(P_).query(road, predicate="dwithin", distance=9)[1]] = True; seen = shapely.intersects(view, P_); street &= shapely.intersects(reach, P_)
    ways_ = G["ways"]; wt = STRtree([LineString(w[0]) for w in ways_]); shaved, big = 0, []
    def blocks(g, half, y0, y1):
        """Does something this wide, between these heights, stand in the path of a cab?"""
        for j in wt.query(g, predicate="dwithin", distance=1.4 + half):
            path, radius, _, y = ways_[j]
            clearance = radius + half - 0.02
            if wt.geometries[j].distance(g) >= clearance: continue
            if lane_hits_wall(path, y, g, clearance, y0, y1): return True
        return False
    # Walls along a street keep their shape. Behind the scenes a foot or two does not matter: nobody drives there and it is only ever a skyline.
    for r, near, fine, rough, ok in zip(use, street, shapely.simplify(P_, 0.14), shapely.simplify(P_, 0.6), seen):
        if not ok: continue
        # Streets continue beyond the playable boundary. Keep even a distant
        # wall precise if its simplified outline cuts into a lane.
        if not near and wt.query(rough, predicate="dwithin", distance=1.5).size: near = True
        if near:  # nothing solid in the way of a lane or a turn: shave a corner that leans into one
            for j in wt.query(fine, predicate="dwithin", distance=1.4):
                p_, h_, _, y_ = ways_[j]
                if r["base"] > y_.max() + 2.3 or r["ridge"] < y_.min() + 0.25: continue
                g_ = wt.geometries[j].buffer(h_); a_ = fine.intersection(g_).area
                if a_ > 1e-3: fine = fine.difference(g_.buffer(0.02)); shaved += 1; big += a_ > 6 and [f"{r['tags'].get('name', '?')} E{p_[0][0] + 530000:.0f} N{180000 - p_[0][1]:.0f}"] or []
            if fine.geom_type != "Polygon":
                for q in [z for z in shapely.get_parts(fine) if z.geom_type == "Polygon" and z.area > 0.5]: rings.append(ring_ccw(np.round(np.asarray(q.exterior.coords) / 0.02) * 0.02)); sk.append(0); sy.append([r["base"], r["ridge"]])
                continue
        q = fine if near else rough; q = q if q.is_valid and q.geom_type == "Polygon" and not q.is_empty else r["poly"]; g = 0.02 if near else 0.2; c = ring_ccw(np.round(np.asarray(q.exterior.coords) / g) * g); c = c if len(c) > 2 else ring_ccw(np.asarray(r["poly"].exterior.coords)); rings.append(c); sk.append(0); sy.append([r["base"], r["ridge"]])
    f.add("solidn", [len(x) for x in rings]).add("solid", np.concatenate(rings) if rings else [], 2, 0.01).add("solidk", sk).add("solidy", sy, 2, 0.05)
    po = sorted(S["solids"], key=lambda s: (int(s[2] // 24), s[1] if int(s[2] // 24) % 2 else -s[1])); f.add("post", np.round(np.array([[s[1], s[2]] for s in po]) / 0.04) * 0.04, 2, 0.01).add("posti", [[SOLID.index(s[0]), round(s[3] * 100), round(s[4] * 10)] for s in po], 3).add("posty", [s[5] for s in po], 1, 0.05)
    # Thin upright things: walls, parapets, fences, railings. Middle, direction along, half length, half thickness, bottom and top.
    wa = [(1 if kd == "wall" else 2, x, z, h, 0.05, a + math.pi / 2, y - 0.4, y + top) for kd, x, z, h, top, a, y in S["rails"]] + [((w[5] if len(w) > 5 else 1), w[0][0], w[0][1], w[1], (w[6] if len(w) > 6 else 0.15), math.atan2(w[2][0], -w[2][1]), w[3], w[4]) for d in D.values() for w in d["walls"] if w[1] > 0.1]
    n_ = len(wa); wa = [w for w in wa if not blocks(LineString([(w[1] - math.sin(w[5]) * w[3], w[2] + math.cos(w[5]) * w[3]), (w[1] + math.sin(w[5]) * w[3], w[2] - math.cos(w[5]) * w[3])]), w[4], w[6], w[7])]; print(f"  shaved {shaved} building corners and dropped {n_ - len(wa)} bits of wall that stood in a lane" + (f"; look at: {sorted(set(big))[:12]}" if big else ""))
    wa.sort(key=lambda w: (int(w[2] // 60), w[1])); f.add("wall", [[w[1], w[2]] for w in wa], 2, 0.01).add("walli", [[w[0], round(w[3] * 100), round(w[4] * 100), round((w[5] % math.pi) * 500)] for w in wa], 4).add("wally", [[w[6], w[7]] for w in wa], 2, 0.05)
    # Bridges and underpasses, as the very triangles the tiles show.
    dv, di, ds, n = [], [], [], 0
    for _, d in sorted(D.items()):
        for v, x, lab_, kind in d["deck"]: dv.append(v); di.append(x + n); ds.append(lab_ + 16 * kind); n += len(v)
    f.add("deckv", np.concatenate(dv) if dv else [], 3, 0.01).add("decki", np.concatenate(di) if di else [], 3).add("decks", np.concatenate(ds) if ds else [], 1)
    wb = [w for w in Z["water"] if view.intersects(w["poly"])]; f.meta["water"] = [[*(round(v) for v in w["poly"].bounds), round(w["level"], 2)] for w in sorted(wb, key=lambda w: w["poly"].area)]
    print("  solids packed", flush=True)
    pk = sorted(S["parked"], key=lambda p: (int(p["z"] // 100), p["x"])); f.add("park", [[p["x"], p["z"]] for p in pk], 2, 0.01).add("parki", [[round(p["heading"] * 500), int(p["van"]), p["variant"], round(p["length"] * 10)] for p in pk], 4)
    cr = [c for c in G["crossings"] if c["edge"] in eid]; f.add("cross", [[c["a"][0], c["a"][1], c["b"][0], c["b"][1]] for c in cr], 4, 0.01).add("crossi", [[eid[c["edge"]], round(c["t"] * 100), CROSS.index(c["kind"]), c["signal"] + 1, int(c["island"])] for c in cr], 5)
    st = [s for s in S["stops"] if s["edge"] in eid and view.contains(Point(s["x"], s["z"]))]; f.add("stop", [[s["x"], s["z"]] for s in st], 2, 0.01).add("stopi", [[nid(s["name"]), eid[s["edge"]], round(s["t"] * 100), int(s["dir"] < 0)] for s in st], 4)
    f.meta.update(names=list(names), boroughs=W["boroughs"], postcodes=posts, classes=CLASSES, bounds=[round(v, 1) for v in (b[0], b[2], b[1], b[3])], playable=[[round(x, 1), round(z, 1)] for x, z in shapely.get_coordinates(play.simplify(0.5).exterior)[:-1].tolist()],
                  terrain=[T.x0, T.z0, t.shape[1], t.shape[0], GRID, UNIT], cells=[i0 * TILE, j0 * TILE, ni * 32, nj * 32, 8], signals=[[round(s["x"], 1), round(s["z"], 1), round(s["offset"], 1), s["phases"]] for s in G["signals"]],
                  cameras=[[round(x, 1), round(z, 1), round(h, 3), m] for x, z, h, m in G["cameras"] if view.contains(Point(x, z))])
    with Timer("places"): f.meta["places"], lost = resolve(area, G, W, T, eid, view, load(f"surface_{area}")["pieces"])
    kept = {id(s): k for k, s in enumerate(st)}; f.meta["routes"] = [dict(ref=r["ref"], to=r["to"], night=r["night"], steps=[eid[i] * 2 + (d < 0) for i, d in r["steps"] if i in eid], stops=[kept[id(S["stops"][k])] for k in r["stops"] if id(S["stops"][k]) in kept]) for r in load(f"routes_{area}")]
    with Timer("compress"): n = f.write(OUT / "sim.blt", compact=True); sizes = sorted(((len(__import__("zlib").compress(d, 3)), k) for d, k in zip(f.data, [k for k, v in f.arrays.items() if v[1]])), reverse=True)
    print(f"  sim.blt {n / 1e6:.2f} MB: " + ", ".join(f"{k} {v / 1000:.0f}K" for v, k in sizes[:12])); print(f"  nodes {len(nodes)} edges {len(order)} lanes {len(lo)} links {len(ko)} solids {len(rings)}+{len(po)}+{len(wa)} parked {len(pk)} places {len(f.meta['places'])}", "unplaced:" if lost else "", lost)
    # What the game loads is cut from it: the roads of the whole city, and the ground square by square.
    subprocess.run(["node", "tools/run.mjs", "tools/map/cut.ts", str(OUT.resolve())], cwd=REPO, check=True)
    man = dict(version="1", area=area, tiles=[dict(i=i, j=j, bytes=d["bytes"], buildings=d["buildings"]) for (i, j), d in sorted(D.items())], heroes=heroes(B, T, view))
    (OUT / "manifest.json").write_text(json.dumps(man, separators=(",", ":")))
