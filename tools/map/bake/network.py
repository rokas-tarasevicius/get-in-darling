"""Step 2. The road network: which ways a vehicle may use, split at junctions, with lanes, limits and access.

Two profiles. `cab` is a licensed London taxi: it may use bus lanes, "except taxi" gates and most bus-only streets that say so.
`car` is everybody else. A ban that only applies for part of the day (most City and West End gates run about
07:00 to 19:00) is treated as closed to cars and open to cabs, because the map has no clock.
"""
from __future__ import annotations
import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
import numpy as np
import shapely
from .common import Timer, save, view_polygon
from .osm import num, osm, xy

MAIN = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street"}
ALLOW = {"yes", "designated", "permissive", "destination", "official", "public", "customers"}
BLOCK = {"bollard", "gate", "block", "cycle_barrier", "planter", "chain", "swing_gate", "jersey_barrier", "log", "stone", "wall", "fence", "barrier"}
CAR_KEYS = ("motorcar", "motor_vehicle", "vehicle", "access")
CAB_KEYS = ("taxi", "psv", "motor_vehicle", "vehicle", "access")


@dataclass
class Edge:
    a: int; b: int; refs: list; name: str; cls: str; link: bool; oneway: bool
    layer: int; bridge: bool; tunnel: bool; covered: bool
    fwd: int; back: int; bus_fwd: bool; bus_back: bool
    limit: int; cab: bool; car: bool; cab_back: bool; car_back: bool; local: bool
    tags: dict; ways: list = field(default_factory=list); length: float = 0.0


def access(t: dict, keys, direction: str) -> tuple[bool, str | None]:
    for k in keys:
        v = t.get(f"{k}:{direction}", t.get(k))
        if v is not None:
            v = v.split(";")[0].strip()
            if k == "psv" and v == "no": continue  # a sign about buses
            return v in ALLOW, v
    return True, None


def banned_hours(cond: str) -> float:
    """Longest daily run, in hours, for which a conditional such as 'no @ (Mo-Fr 07:00-19:00)' closes the street to through traffic."""
    worst = 0.0
    for part in re.split(r";(?![^()]*\))", cond):
        m = re.match(r"\s*(\w+)\s*@\s*\(?(.*)", part)
        if not m or m[1] not in ("no", "private", "permit", "delivery", "destination"): continue
        total = 0.0
        for h0, m0, h1, m1 in re.findall(r"(\d{1,2}):(\d\d)-(\d{1,2}):(\d\d)", m[2].split(";")[0]):
            d = (int(h1) + int(m1) / 60) - (int(h0) + int(m0) / 60)
            total += d if d > 0 else d + 24
        if m[1] == "delivery": total = 24 - total if total else 24  # "delivery @ (07:00-11:00)" means closed the rest of the day
        worst = max(worst, total)
    return worst


def who(t: dict, direction: str) -> tuple[bool, bool, bool]:
    """(cab, car, local only) in one direction, ignoring one-way."""
    car, v1 = access(t, CAR_KEYS, direction)
    cab, v2 = access(t, CAB_KEYS, direction)
    if "taxi" not in t and "psv" not in t and t.get("motorcar") in ("no", "private"): cab = False
    explicit = t.get("taxi") in ("yes", "designated") or t.get("psv") in ("yes", "designated")
    for k in ("motorcar", "motor_vehicle", "vehicle", "access"):
        for key in (f"{k}:conditional", f"{k}:{direction}:conditional"):
            c = t.get(key)
            if not c: continue
            h = banned_hours(c)
            if h >= 14 and not explicit: car = cab = False     # open for a few hours of deliveries only: a pedestrian street
            elif h >= 6: car = False
    return cab, car, v1 == "destination" or v2 == "destination"


def oneway_of(t: dict) -> int:
    v = t.get("oneway")
    if v in ("yes", "true", "1"): return 1
    if v == "-1": return -1
    if v is None and (t.get("junction") in ("roundabout", "circular") or t.get("highway") in ("motorway", "motorway_link")): return 1
    return 0


def select(t: dict) -> str | None:
    """Road class if this way belongs in the network, else None."""
    h = t.get("highway")
    if not h or t.get("area") == "yes" or t.get("indoor") == "yes": return None
    base = h[:-5] if h.endswith("_link") else h
    if base in MAIN:
        c1, r1, _ = who(t, "forward"); c2, r2, _ = who(t, "backward")
        if not (c1 or r1 or c2 or r2) and t.get("access") in ("no", "private") and not t.get("name") and not t.get("bus"): return None
        return base
    if h == "busway": return "service" if who(t, "forward")[0] and (t.get("taxi") or t.get("psv")) else None
    cab, car, _ = who(t, "forward")
    if h == "service":
        if t.get("service") in ("parking_aisle", "drive-through", "parking", "fuel", "slipway"): return None
        if t.get("tunnel") == "yes" and not t.get("name"): return None
        if (num(t.get("layer"), 0) or 0) < 0 and not t.get("name"): return None
        if t.get("service") == "driveway" and not t.get("name"): return None
        return "service" if cab or car else None
    if h == "pedestrian":
        explicit = [t.get(k) for k in ("motor_vehicle", "motorcar", "vehicle", "taxi", "psv") if t.get(k)]
        return "pedestrian" if explicit and (cab or car) and not any(k.endswith(":conditional") for k in t) else None
    return None


def bus_lane(t: dict, side: str, direction: str, oneway: bool) -> bool:
    """`side` is the kerb the direction runs along, as OSM names it relative to the way."""
    if oneway and t.get("busway:right") == "lane" and t.get("busway:left") is None and t.get("busway:both") is None: return False  # a lane on the far side of a one-way street: we have no lane kind for it
    keys = [f"busway:{side}", "busway:both", "busway"]
    if any(t.get(k) in ("lane", "opposite_lane") for k in keys) and not (oneway and direction == "backward" and t.get(f"busway:{side}") != "opposite_lane"): return True
    if t.get(f"cycleway:{side}") == "share_busway" or t.get("cycleway:both") == "share_busway" or (t.get("cycleway") == "share_busway"): return True
    if num(t.get(f"lanes:psv:{direction}"), 0) or num(t.get(f"lanes:bus:{direction}"), 0): return True
    if oneway and direction == "forward" and (num(t.get("lanes:psv"), 0) or num(t.get("lanes:bus"), 0)): return True
    for k in (f"bus:lanes:{direction}", f"psv:lanes:{direction}") + (("bus:lanes", "psv:lanes") if oneway and direction == "forward" else ()):
        if t.get(k) and "designated" in t[k]: return True
    return False


def lanes_of(t: dict, cls: str, oneway: bool, contraflow: bool) -> tuple[int, int, bool, bool]:
    total, f, b = num(t.get("lanes")), num(t.get("lanes:forward")), num(t.get("lanes:backward"))
    tl, tf, tb = t.get("turn:lanes"), t.get("turn:lanes:forward"), t.get("turn:lanes:backward")
    if oneway:
        n = int(total or (tl.count("|") + 1 if tl else 0) or 1)
        busf = bus_lane(t, "left", "forward", True)
        back = 1 if contraflow else 0
        n = max(1, n - back) if contraflow and total and total > 1 else n
        return max(1, min(5, n)), back, busf and n > 1, contraflow
    if f is None and tf: f = tf.count("|") + 1
    if b is None and tb: b = tb.count("|") + 1
    if total:
        if f is None and b is None:
            f = (int(total) + 1) // 2; b = max(1, int(total) - f)
            if total == 3 and bus_lane(t, "right", "backward", False) and not bus_lane(t, "left", "forward", False): f, b = 1, 2
        elif f is None: f = total - b
        elif b is None: b = total - f
    f, b = int(max(1, min(4, f or 1))), int(max(1, min(4, b or 1)))
    return f, b, bus_lane(t, "left", "forward", False) and f > 1, bus_lane(t, "right", "backward", False) and b > 1


def build(area: str = "zone1"):
    from .osm import forget_points, keep_points
    region = view_polygon(area).buffer(120); forget_points()
    shapely.prepare(region)
    o = osm(); node_tags = o["node_tags"]
    picked = {}
    for wid, (refs, t) in o["ways"].items():
        if "highway" not in t or len(refs) < 2: continue
        cls = select(t)
        if not cls: continue
        p = xy(refs)
        if len(p) != len(refs) or not shapely.intersects(region, shapely.linestrings(p)): continue
        picked[wid] = (list(refs), t, cls)
    use = Counter()
    for refs, t, _ in picked.values():
        for r in refs[1:-1]: use[r] += 2
        use[refs[0]] += 1; use[refs[-1]] += 1
        if refs[0] == refs[-1]: use[refs[0]] += 1

    def blocked(n: int, public: bool) -> bool:
        t = node_tags.get(n)
        if not t or t.get("barrier") not in BLOCK: return False
        if t["barrier"] in ("gate", "swing_gate") and public and t.get("access") not in ("no", "private") and t.get("locked") != "yes": return False  # park gates and the like stand open
        return not any(t.get(k) in ("yes", "designated", "permissive", "destination") for k in ("motor_vehicle", "motorcar", "vehicle", "access")) and t.get("locked") != "no"

    edges: list[Edge] = []
    fake = -1
    for wid, (refs, t, cls) in picked.items():
        ow = oneway_of(t)
        if ow == -1:
            refs = refs[::-1]
            t = {swap(k): v for k, v in t.items()}
        oneway = ow != 0
        cab, car, loc = who(t, "forward"); cab_b, car_b, loc_b = who(t, "backward")
        contra_psv = oneway and (t.get("oneway:psv") == "no" or t.get("oneway:taxi") == "no" or t.get("busway:right") == "opposite_lane" and t.get("taxi") == "yes")
        if oneway: car_b = False; cab_b = cab_b and contra_psv
        # A lane for buses alone, running against the traffic, as on London Road: nobody we drive may use it, but it is there and painted.
        contra_bus = not (cab_b or car_b) and (any(t.get(k) in ("yes", "designated") for k in ("bus:backward", "psv:backward")) if not oneway else t.get("oneway:bus") == "no")
        f, b, bf, bb = lanes_of(t, cls, oneway, contra_psv or contra_bus); bb = bb or contra_bus
        tunnel = t.get("tunnel") == "yes" or (cls != "service" and (num(t.get("layer"), 0) or 0) < 0 and t.get("covered") == "yes")
        layer = int(num(t.get("layer"), 0) or 0)
        bridge = t.get("bridge") not in (None, "no")
        if bridge and layer <= 0: layer = 1
        base = dict(name=t.get("name") or (t.get("ref") if cls in ("trunk", "primary") and not t["highway"].endswith("_link") else "") or "", cls=cls, link=t["highway"].endswith("_link"), oneway=oneway, layer=layer, bridge=bridge, tunnel=tunnel,
                    covered=t.get("covered") == "yes" or t.get("tunnel") == "building_passage", fwd=f, back=b, bus_fwd=bf, bus_back=bb,
                    limit=int(num(t.get("maxspeed"), 20) or 20), cab=cab, car=car, cab_back=cab_b, car_back=car_b, local=loc or loc_b, tags=t)
        public = cls != "service" or bool(t.get("name"))
        cut = [0] + [k for k in range(1, len(refs) - 1) if use[refs[k]] > 2 or blocked(refs[k], public)] + [len(refs) - 1]
        for i, j in zip(cut, cut[1:]):
            piece = refs[i:j + 1]
            a, bb_ = piece[0], piece[-1]
            # A barrier ends the road on both sides: give each side its own dead end.
            if blocked(a, public) and i > 0: a, fake = fake, fake - 1
            if blocked(bb_, public) and j < len(refs) - 1: bb_, fake = fake, fake - 1
            edges.append(Edge(a=a, b=bb_, refs=piece, ways=[wid], **base))
    p_inside = [shapely.intersects(region, shapely.linestrings(xy(e.refs))) for e in edges]
    edges = [e for e, k in zip(edges, p_inside) if k]
    edges = merge(edges, node_tags)
    for e in edges:
        p = xy(e.refs); e.length = float(np.hypot(*np.diff(p, axis=0).T).sum())
    edges = [e for e in edges if e.length > 0.3]
    real_underpasses(edges)
    from .decks import mark_cuts
    mark_cuts(edges)
    edges, inside = contract(edges); lend_names(edges); edges = pelicans(merge(edges, node_tags), node_tags)
    for e in edges: p = xy(e.refs); e.length = float(np.hypot(*np.diff(p, axis=0).T).sum())
    edges = approaches(trim(edges, view_polygon(area).buffer(250))); mark_cuts(edges); save(f"junctions_{area}", inside)
    print(f"  ways {len(picked)}  edges {len(edges)}  km {sum(e.length for e in edges) / 1000:.0f}  cab-only {sum(e.cab and not e.car for e in edges)}")
    return edges


def pelicans(edges, nt):
    """A push-button crossing away from any signalled junction is a signal of its own. The road is cut there, so traffic has somewhere to stop."""
    red = lambda r: r > 0 and (nt.get(r, {}).get("highway") == "traffic_signals" or nt.get(r, {}).get("crossing") == "traffic_signals"); at = defaultdict(list); info = []; out = []
    for i, e in enumerate(edges):
        p = xy(e.refs); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; info.append((s, [(float(s[j]), j) for j in range(1, len(e.refs) - 1) if red(e.refs[j])])); at[e.a].append((i, 0)); at[e.b].append((i, 1))
    def lit(n):
        if len(at[n]) < 3: return red(n)
        arr = near = 0
        for i, k in at[n]:
            e, (s, hits) = edges[i], info[i]
            if not (e.fwd if k else e.back): continue
            arr += 1; near += any((d if k == 0 else s[-1] - d) < 30 for d, _ in hits)
        return red(n) or near >= 2 or near > 0 and near >= 0.5 * arr
    on = {n: lit(n) for n in at}; cut = 0
    for i, e in enumerate(edges):
        s, hits = info[i]; L = float(s[-1]); marks = []
        for d, j in hits if e.cls != "pedestrian" and not e.tunnel else []:
            if nt[e.refs[j]].get("crossing") != "traffic_signals" or min(d, L - d) < 9 or d < 30 and on[e.a] or L - d < 30 and on[e.b] or marks and d - s[marks[-1]] < 14: continue
            marks.append(j)
        if not marks: out.append(e); continue
        keep = {k: v for k, v in e.__dict__.items() if k in Edge.__dataclass_fields__}; stops = [0, *marks, len(e.refs) - 1]; cut += len(marks)
        for x, (a, b) in enumerate(zip(stops, stops[1:])):
            first, last = x == 0, x == len(stops) - 2; f = Edge(**{**keep, "a": e.a if first else e.refs[a], "b": e.b if last else e.refs[b], "refs": e.refs[a:b + 1], "length": float(s[b] - s[a])}); f.oa, f.ob, f.cut = (getattr(e, "oa", e.a) if first else e.refs[a]), (getattr(e, "ob", e.b) if last else e.refs[b]), getattr(e, "cut", False); out.append(f)
    print(f"  {cut} push-button crossings between junctions have lights of their own"); return out


def lend_names(edges) -> None:
    """A nameless link, or one with a bare road number, takes the name of the street it carries on from: nobody is told to turn into the A5200."""
    at = defaultdict(list); bare = lambda e: not e.name or re.fullmatch(r"[ABM]\d+(\(M\))?.*", e.name) is not None; side = ("service", "pedestrian")
    for i, e in enumerate(edges): at[e.a].append(i); at[e.b].append(i)
    def away(e, n): p = xy(e.refs); k = min(len(p) - 1, 3); d = p[k] - p[0] if e.a == n else p[-1 - k] - p[-1]; return d / max(1e-9, float(np.hypot(*d)))
    lent = 0
    for _ in range(4):
        new = {}
        for i, e in enumerate(edges):
            if not bare(e) or e.cls in side: continue
            c = [(float(-(away(e, n) @ away(edges[j], n))) + (0.3 if edges[j].cls == e.cls else 0), edges[j].name) for n in (e.a, e.b) for j in at[n] if j != i and not bare(edges[j]) and edges[j].cls not in side]
            if c and max(c)[0] > 0.2: new[i] = max(c)[1]
        for i, v in new.items(): edges[i].name = v
        lent += len(new)
        if not new: break
    for e in edges:
        if bare(e) and e.tags.get("bridge:name"): e.name = e.tags["bridge:name"]
    print(f"  {lent} nameless links took the name of the street they carry on")


def approaches(edges, reach=16.0):
    """Start each bridge a cab's length or three before it leaves the ground. Where one street crosses another right at the abutment, the
    ground there belongs to the lower street, and the upper one must already be standing on its own deck."""
    from .decks import level_of
    from .osm import add_points
    at = defaultdict(list); out = list(edges)
    for i, e in enumerate(out): at[e.a].append(i); at[e.b].append(i)
    for n, l in list(at.items()):
        if len(l) != 2 or l[0] == l[1]: continue
        b, g = (l[0], l[1]) if out[l[0]].bridge else (l[1], l[0]); B, e = out[b], out[g]
        if not B.bridge or e.bridge or level_of(e) or e.covered: continue
        p = xy(e.refs); d = np.hypot(*np.diff(p, axis=0).T); s = np.r_[0, np.cumsum(d)]; L = float(s[-1]); start = e.a == n; m = min(reach, 0.6 * L)
        if m < 3: continue
        fields = {k: v for k, v in e.__dict__.items() if k in Edge.__dataclass_fields__}; up = dict(bridge=True, layer=B.layer)
        def made(like, **k): f = Edge(**{**fields, **k}); f.oa, f.ob, f.cut = like; return f
        if L - m < 5: f = made((e.oa, e.ob, False), **up); out[g] = f; continue
        t = m if start else L - m; k = int(np.searchsorted(s, t)); q = p[k - 1] + (p[k] - p[k - 1]) * (t - s[k - 1]) / max(d[k - 1], 1e-9); new = add_points([q])[0]
        first = made((e.oa, new, False), b=new, refs=e.refs[:k] + [new], length=t, **(up if start else {})); second = made((new, e.ob, False), a=new, refs=[new] + e.refs[k:], length=L - t, **({} if start else up)); j = len(out)
        out[g] = first; out.append(second); at[new] = [g, j]; at[e.b] = [j if x == g else x for x in at[e.b]]
    return out


def trim(edges, region):
    """End roads that run off the map where they leave it."""
    shapely.prepare(region); out, fake = [], min([0] + [n for e in edges for n in (e.a, e.b)]) - 1
    for e in edges:
        p = xy(e.refs); ok = shapely.contains_xy(region, p[:, 0], p[:, 1])
        if ok.all(): out.append(e); continue
        k = np.nonzero(ok)[0]
        if not len(k): continue
        for run in np.split(k, np.nonzero(np.diff(k) > 1)[0] + 1):
            i, j = int(run[0]), int(run[-1])
            if j - i < 1: continue
            keep = {n: v for n, v in e.__dict__.items() if n in Edge.__dataclass_fields__}; q = xy(e.refs[i:j + 1]); f = Edge(**{**keep, "refs": e.refs[i:j + 1], "a": e.a if i == 0 else fake, "b": e.b if j == len(p) - 1 else fake - 1, "length": float(np.hypot(*np.diff(q, axis=0).T).sum())}); f.oa, f.ob, f.cut = (e.oa if i == 0 else fake), (e.ob if j == len(p) - 1 else fake - 1), e.cut; fake -= 2; out.append(f)
    return out


def contract(edges, limit=6.5, reach=13.0):
    """Junction points closer together than a car is long are one junction. What could be driven between them is remembered, so joining
    them never opens a turn that was not there: {junction: {"nodes": map nodes in it, "through": {(from, to): (cab, car)}}}."""
    from .decks import level_of
    from .osm import node_xy
    real = [n for e in edges for n in (e.a, e.b)]; pos = {}
    for e in edges: p = xy(e.refs); pos.setdefault(e.a, p[0]); pos.setdefault(e.b, p[-1])
    parent = {n: n for n in real}; box = {n: (pos[n], pos[n]) for n in parent}
    def find(n):
        while parent[n] != n: parent[n] = parent[parent[n]]; n = parent[n]
        return n
    gone = {}
    for i in sorted((i for i, e in enumerate(edges) if e.length < limit and level_of(e) == 0), key=lambda i: edges[i].length):
        a, b = find(edges[i].a), find(edges[i].b)
        if a == b: gone[i] = a; continue
        lo, hi = np.minimum(box[a][0], box[b][0]), np.maximum(box[a][1], box[b][1])
        if np.hypot(*(hi - lo)) > reach: continue
        parent[b] = a; box[a] = (lo, hi); gone[i] = a
    ways = defaultdict(list)
    for i in gone:
        e = edges[i]; r = find(e.a); ways[r].append((e.a, e.b, e.cab, e.car)); ways[r].append((e.b, e.a, e.cab_back, e.car_back))
    inside = {}
    for r, l in ways.items():
        nodes = {n for a, b, *_ in l for n in (a, b)}; th = {}
        for k in (2, 3):
            for s in nodes:
                seen, todo = {s}, [s]
                while todo:
                    n = todo.pop()
                    for w in l:
                        if w[0] == n and w[k] and w[1] not in seen: seen.add(w[1]); todo.append(w[1])
                for t in seen: v = th.setdefault((s, t), [False, False]); v[k - 2] = True
        inside[r] = dict(nodes=nodes, through={k: tuple(v) for k, v in th.items()})
    out = []
    for i, e in enumerate(edges):
        e.oa, e.ob = e.a, e.b
        if i in gone: continue
        e.a, e.b = find(e.a), find(e.b); out.append(e)
    print(f"  joined {len(gone)} short links into {len(inside)} junctions"); return out, inside


def real_underpasses(edges) -> None:
    """Many mews arches are tagged as tunnels a level down but stay at street level. Only a road with another road over it dips."""
    low = [i for i, e in enumerate(edges) if e.layer < 0 or e.tunnel]
    if not low: return
    g = [shapely.linestrings(xy(e.refs)) for e in edges]; up = [i for i, e in enumerate(edges) if e.layer >= 0 and not e.tunnel and not e.bridge and e.cls != "service"]; tree = shapely.STRtree([g[i] for i in up])
    parent = {i: i for i in low}
    def find(i):
        while parent[i] != i: i = parent[i]
        return i
    ends = defaultdict(list)
    for i in low: ends[edges[i].a].append(i); ends[edges[i].b].append(i)
    for l in ends.values():
        for j in l[1:]: parent[find(j)] = find(l[0])
    deep = set()
    for i in low:
        for k in tree.query(g[i], predicate="intersects"):
            e, f = edges[i], edges[up[k]]
            if not {e.a, e.b} & {f.a, f.b} and e.cls != "service": deep.add(find(i))
    for i in low:
        e = edges[i]
        if find(i) in deep: e.tunnel = e.tags.get("tunnel") == "yes" or e.covered; e.layer = min(e.layer, -1)  # a level down but not covered: an open cutting
        else: e.tunnel = False; e.layer = 0; e.covered = True


def swap(k: str) -> str:
    parts = k.split(":")
    m = {"forward": "backward", "backward": "forward", "left": "right", "right": "left"}
    return ":".join(m.get(p, p) for p in parts)


def merge(edges: list[Edge], node_tags) -> list[Edge]:
    """Join pieces that meet end to end with nothing to tell them apart, so an edge runs from junction to junction."""
    def key(e: Edge):
        return (e.name, e.cls, e.link, e.oneway, e.layer, e.bridge, e.tunnel, e.covered, e.fwd, e.back, e.bus_fwd, e.bus_back, e.limit, e.cab, e.car, e.cab_back, e.car_back, e.local)
    at = defaultdict(list)
    for i, e in enumerate(edges): at[e.a].append(i); at[e.b].append(i)
    alive = [True] * len(edges)
    for n in list(at):
        ids = [i for i in at[n] if alive[i]]
        if len(ids) != 2 or ids[0] == ids[1]: continue
        e, f = edges[ids[0]], edges[ids[1]]
        if key(e) != key(f): continue
        if e.b == n and f.a == n: first, second, k1, k2 = e, f, ids[0], ids[1]
        elif f.b == n and e.a == n: first, second, k1, k2 = f, e, ids[1], ids[0]
        elif e.oneway or e.fwd != e.back or e.bus_fwd != e.bus_back: continue
        elif e.b == n and f.b == n: first, second, k1, k2 = e, flip(f), ids[0], ids[1]
        else: first, second, k1, k2 = flip(e), f, ids[0], ids[1]
        if first.a == second.b: continue
        longer = first if len(first.refs) >= len(second.refs) else second
        keep = {k: v for k, v in first.__dict__.items() if k in Edge.__dataclass_fields__}
        m = Edge(**{**keep, "b": second.b, "refs": first.refs + second.refs[1:], "ways": first.ways + second.ways, "tags": longer.tags})
        if hasattr(first, "oa"): m.oa, m.ob, m.cut = first.oa, second.ob, getattr(first, "cut", False)
        edges[k1] = m; alive[k2] = False
        at[second.b] = [k1 if i == k2 else i for i in at[second.b]]
        at[m.a] = [k1 if i == k2 else i for i in at[m.a]]
    return [e for e, k in zip(edges, alive) if k]


def flip(e: Edge) -> Edge:
    keep = {k: v for k, v in e.__dict__.items() if k in Edge.__dataclass_fields__}
    f = Edge(**{**keep, "a": e.b, "b": e.a, "refs": e.refs[::-1], "tags": {swap(k): v for k, v in e.tags.items()}, "fwd": e.back, "back": e.fwd,
                   "bus_fwd": e.bus_back, "bus_back": e.bus_fwd, "cab": e.cab_back, "car": e.car_back, "cab_back": e.cab, "car_back": e.car})
    if hasattr(e, "oa"): f.oa, f.ob, f.cut = e.ob, e.oa, getattr(e, "cut", False)
    return f


def run(area: str = "zone1") -> None:
    from .osm import keep_points
    with Timer("network"): save(f"network_{area}", build(area)); keep_points()
