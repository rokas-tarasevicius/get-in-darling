"""Step 5. Lanes, the links that join them through junctions, signals, priority and crossings.

Lanes stop at the stop line, not at the junction node. Links start exactly where a lane ends and finish exactly where the next begins.
"""
from __future__ import annotations
import math, zlib
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from .common import Timer, diced, joined, load, save, side_by_side, squares
from .carriageway import arclen, closed_streets, right_normals
from . import edits
from .decks import level_of
from .osm import node_xy, num, osm, xy

RANK = {"motorway": 8, "trunk": 7, "primary": 6, "secondary": 5, "tertiary": 4, "unclassified": 3, "residential": 3, "living_street": 1, "service": 1, "pedestrian": 0}
AMBER, ALL_RED = 3, 2


def wrap(a): return (a + math.pi) % (2 * math.pi) - math.pi
def heading(d): return math.atan2(d[0], -d[1])


def at_s(p, s, t):
    """Point on a polyline at distance t."""
    return np.array([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])])


def cut(p, s, a, b):
    """The part of a polyline between distances a and b, vertices kept."""
    m = (s > a + 0.05) & (s < b - 0.05)
    return np.concatenate([[at_s(p, s, a)], p[m], [at_s(p, s, b)]])


def simplify3(p, tol=0.03):
    """Drop points that are within `tol` of the line, counting height double."""
    if len(p) < 3: return p
    q = p * np.array([1, 2, 1]); keep = np.zeros(len(p), bool); keep[[0, -1]] = True; stack = [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2: continue
        d = q[b] - q[a]; L = float(d @ d); v = q[a + 1:b] - q[a]
        t = np.clip((v @ d) / L, 0, 1) if L > 1e-9 else np.zeros(b - a - 1)
        e = np.linalg.norm(v - t[:, None] * d, axis=1); k = int(e.argmax())
        if e[k] > tol: keep[a + 1 + k] = True; stack += [(a, a + 1 + k), (a + 1 + k, b)]
    return p[keep]


def turning(c):
    """Bend between each pair of steps along a line, in radians."""
    d = np.diff(c, axis=0); h = np.arctan2(d[:, 1], d[:, 0]); return np.abs((np.diff(h) + np.pi) % (2 * np.pi) - np.pi)


def arc(p, dp, q, dq, a, b):
    """Straight on, then one steady curve, then straight: the widest circle that fits between two directions of travel."""
    t = min(a, b); I = p + dp * a; A, B = I - dp * t, I + dq * t; th = wrap(heading(dq) - heading(dp)); R = t / math.tan(abs(th) / 2); side = np.array([-dp[1], dp[0]]) * (1 if th > 0 else -1); c = A + side * R; n = max(3, math.ceil(abs(th) / 0.13)); v = A - c
    k = np.linspace(0, th, n + 1); m = np.stack([c[0] + v[0] * np.cos(k) - v[1] * np.sin(k), c[1] + v[0] * np.sin(k) + v[1] * np.cos(k)], 1); out = [p] if a - t > 0.05 else []
    return np.concatenate([np.array(out).reshape(-1, 2), m, np.array([q] if b - t > 0.05 else []).reshape(-1, 2)])


def bezier(p, dp, q, dq, turn):
    """Smooth path from pose to pose. dp, dq are unit directions of travel."""
    d = q - p; L = float(np.hypot(*d))
    if L < 0.05: return np.array([p, q])
    den = dp[0] * dq[1] - dp[1] * dq[0]; bend = abs(wrap(heading(dp) - heading(dq))); h1 = h2 = 0.38 * L
    if turn == "uturn": h1 = h2 = max(5.0, 1.35 * L)
    elif abs(den) > 0.12:
        a = (d[0] * dq[1] - d[1] * dq[0]) / den; b = (dp[0] * d[1] - dp[1] * d[0]) / den  # distances to where the tangents meet
        if 0.5 < a < 3 * L and 0.5 < b < 3 * L: h1, h2 = 0.56 * a, 0.56 * b
    if turn in ("left", "right") and 0.25 < bend < 2.7 and abs(den) > 0.12:
        a, b = (d[0] * dq[1] - d[1] * dq[0]) / den, (dp[0] * d[1] - dp[1] * d[0]) / den
        if a > 0.25 and b > 0.25: return arc(p, dp, q, dq, a, b)
    if turn == "straight" and bend < 0.03 and abs(d @ np.array([-dp[1], dp[0]])) < 0.06: return np.array([p, p + d / 2, q])
    def curve(k, n): t = np.linspace(0, 1, n + 1)[:, None]; c1, c2 = p + dp * h1 * k, q - dq * h2 * k; return (1 - t) ** 3 * p + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * q
    n = max(4, min(14, int(L / 1.6)), math.ceil((math.pi if turn == "uturn" else bend) / 0.17)); k = 1.0
    if turn != "uturn":
        while k > 0.3 and turning(curve(k, 24)).sum() > bend + 1.0: k *= 0.7  # long handles on a short hop make loops
    while n < 44 and turning(curve(k, n)).max() > 0.33: n = int(n * 1.5) + 1
    c = curve(k, n)
    return c if turn == "uturn" or turning(c).max() < 0.8 else np.array([p, q])  # a hop shorter than a cab is wide: step straight across


class Graph: pass


def parking(e, W, side):
    """Width kept for parked cars on one side: 0 or about 2 m, plus whether the map says so."""
    t = e.tags; v = t.get(f"parking:{side}", t.get("parking:both", t.get(f"parking:lane:{side}", t.get("parking:lane:both"))))
    if v in ("lane", "parallel", "yes", "on_street", "street_side", "diagonal", "perpendicular"): return True, True
    if v is not None: return False, True
    return False, False


def carriageway_shares(edges, lanes, centre, half):
    """Keep the outer kerb, but stop at the middle of the gap to an opposing one-way road.

    On some divided streets both mapped ways have been given the width of the
    whole road. Require parallel traffic at the same height for several metres.
    A crossing at a junction, or a lane under a flyover, is not a central reserve.
    """
    one = [l for l in lanes if edges[l["edge"]].oneway and not edges[l["edge"]].back
           and l["dir"] == 1 and l["s1"] - l["s0"] >= 5]
    lines = [LineString(l["pts"][:, [0, 2, 1]]) for l in one]  # elevation last for Shapely
    shares = {}
    for a, b in zip(*STRtree(lines).query(lines, predicate="dwithin", distance=2.3)) if lines else ():
        if a >= b: continue
        i, j = one[a]["edge"], one[b]["edge"]
        if i == j: continue
        # Sample each metre on the first lane. Project onto the other and
        # compare tangents, ignoring the ends beyond their common run.
        p, q = lines[a], lines[b]
        s = np.arange(0.5, p.length, 1.0)
        points = shapely.line_interpolate_point(p, s)
        t = shapely.line_locate_point(q, points)
        near = shapely.line_interpolate_point(q, t)
        def tangent(line, at):
            v = shapely.get_coordinates(shapely.line_interpolate_point(line, at + 0.25))
            v -= shapely.get_coordinates(shapely.line_interpolate_point(line, np.maximum(0, at - 0.25)))
            return v / np.maximum(1e-6, np.linalg.norm(v, axis=1))[:, None]
        u, v = tangent(p, s), tangent(q, t)
        common = (t > 0) & (t < q.length) & ((u * v).sum(axis=1) < -0.85)
        common &= (shapely.distance(points, near) < 2.3) & (np.abs(shapely.get_z(points) - shapely.get_z(near)) < 2.5)
        if common.sum() < 5: continue
        # A single lane layout runs the length of an edge, so use the narrow
        # part of the overlap, allowing for a little noise at junctions.
        def axis(k):
            line = LineString(centre[k])
            at = shapely.line_locate_point(line, points[common])
            xy = shapely.get_coordinates(shapely.line_interpolate_point(line, at))
            return xy, np.interp(at, arclen(centre[k]), half[k])
        x, h = axis(i)
        y, w = axis(j)
        normal = u[common] - v[common]
        normal /= np.linalg.norm(normal, axis=1)[:, None]
        gap = (y[:, 1] - x[:, 1]) * normal[:, 0] - (y[:, 0] - x[:, 0]) * normal[:, 1]
        # Where the midline would squeeze out a marked lane, particularly
        # a bus lane on the Strand, borrow the spare width on the wider side.
        def count(e): return max(1, min(e.fwd, int(num(e.tags.get("lanes"), e.fwd))))
        n, m = count(edges[i]), count(edges[j])
        available = h + w + gap - 0.25
        unit = np.minimum(2.55, available / (n + m))
        left = np.clip(h + (gap - 0.25) / 2, n * unit, available - m * unit)
        for k, used, width in ((i, left, h), (j, available - left, w)):
            share = float(np.percentile(used / (2 * width), 5))
            shares[k] = min(shares.get(k, 1), share)
    return {k: f for k, f in shares.items() if f < 1}


TRACK = 2.2
def tracked(e):
    """Westminster Bridge: 1.6 m of cycle track beside either kerb, then a pale strip with bollards on it, and only then the road with its red lines (photographs of July 2026)."""
    return e.bridge and e.tags.get("cycleway:both") == "separate"


def layout(i, e, W, gap=20.0, share=1.0):
    """Lane centres as fractions of the half-width, left kerb lane first in each direction, and the parking and cycle strips."""
    W *= share
    n = e.fwd + e.back; t = e.tags; strip = {}
    for s in ("left", "right"):
        c = t.get(f"cycleway:{s}", t.get("cycleway:both", t.get("cycleway")))
        kind = t.get(f"cycleway:{s}:lane", t.get("cycleway:both:lane"))
        strip[s] = 1.5 if c == "lane" and kind != "pictogram" else 0.0
    if tracked(e) and W - n * 2.6 >= 2 * TRACK: strip = {"left": TRACK, "right": TRACK}
    if share < 1: strip["right"] = 0.0
    if not n: return [], [], 2.6, {"left": 0.0, "right": 0.0}, {"left": 0.0, "right": 0.0}  # closed to everybody
    want = {s: parking(e, W, s) for s in ("left", "right")}
    need = n * 2.6; room = W - need - strip["left"] - strip["right"]; park = {"left": 0.0, "right": 0.0}
    order = ["left", "right"] if (zlib.crc32(e.name.encode()) + edits.gid(e, i)) % 2 == 0 else ["right", "left"]
    for s in sorted(order, key=lambda s: not want[s][0]):
        if share < 1 and s == "right": continue
        yes, known = want[s]
        # Where the map does not say, assume bays only in front of buildings: nobody parks along The Mall or Birdcage Walk.
        guess = not known and np.isfinite(gap) and gap < 34 and e.cls in ("residential", "unclassified", "tertiary") and not e.link and not strip[s] and not (e.bus_fwd if s == "left" else e.bus_back)
        if (yes or guess) and room >= 1.95: park[s] = 1.95; room -= 1.95
    if room < 0:  # narrower than it should be: give up the cycle strips, then squeeze
        strip = {"left": 0.0, "right": 0.0}
    free = W - sum(strip.values()) - sum(park.values()); lw = float(np.clip(free / n, 1.9, 3.6)); spare = max(0.0, free - n * lw)
    left = -W / 2 + park["left"] + strip["left"] + spare / 2; h = W / 2
    right = W / 2 - park["right"] - strip["right"] - spare / 2; most = max(0.0, h - 1.08)  # half a cab and a hand's width from the kerb
    f = [float(np.clip(left + (k + 0.5) * lw, -most, most)) / h for k in range(e.fwd)]
    b = [float(np.clip(right - (k + 0.5) * lw, -most, most)) / h for k in range(e.back)]
    if share < 1:  # express offsets in the original half-width, including for the paint
        f = [(x + 1) * share - 1 for x in f]
    return f, b, lw, park, strip


def fill(edges, S, H, gaps) -> None:
    """Where the map gives no lane count, or one that leaves a lane's width of bare tarmac beside every lane, count the lanes the road has
    room for. Hyde Park Corner is not one queue on ten metres of road."""
    from .network import bus_lane
    want, at = {}, defaultdict(list)
    for i, e in enumerate(edges):
        at[e.a].append(i); at[e.b].append(i)
        if e.cls not in ("trunk", "primary", "secondary", "tertiary") or e.link or not e.fwd: continue
        L = S[i][-1]; inner = (S[i] > min(8, L * 0.3)) & (S[i] < L - min(8, L * 0.3)); W = 2 * float(np.percentile(H[i][inner] if inner.any() else H[i], 35)); t = e.tags; n = e.fwd + e.back
        *_, park, strip = layout(i, e, W, gaps[i]); use = W - sum(park.values()) - sum(strip.values()); tagged = num(t.get("lanes")) is not None or any(k.startswith("turn:lanes") for k in t)
        if use / n < (6.3 if tagged else 5.6): continue
        only_bus = e.back and not (e.cab_back or e.car_back)
        if not e.back or only_bus: want[i] = (max(e.fwd, min(5, int((use - 3.3 * e.back) / 3.35))), e.back)
        else: k = min(3, int(use / 2 / 3.3)); want[i] = (max(e.fwd, k), max(e.back, k))
    more = 0
    for i, (f, b) in want.items():
        e = edges[i]
        if S[i][-1] < 32:  # a short wide bit, at the mouth of a junction, takes no more lanes than the road on either side of it has
            cap = max([sum(want.get(j, (edges[j].fwd, edges[j].back))) for n in (e.a, e.b) for j in at[n] if j != i and edges[j].name == e.name] or [0])
            while f + b > max(cap, e.fwd + e.back) and (f > e.fwd or b > e.back): f, b = (f - 1, b) if f - e.fwd >= b - e.back else (f, b - 1)
        if (f, b) == (e.fwd, e.back): continue
        more += 1; e.fwd, e.back = f, b; e.bus_fwd = e.bus_fwd or f > 1 and bus_lane(e.tags, "left", "forward", e.oneway); e.bus_back = e.bus_back or b > 1 and not e.oneway and bus_lane(e.tags, "right", "backward", False)
    print(f"  {more} stretches of main road have room for more lanes than the map says")


def movement(tags_lanes: str | None, n: int):
    """turn:lanes as one set of allowed movements per lane, or None."""
    if not tags_lanes: return None
    parts = tags_lanes.split("|")
    if len(parts) != n: return None
    m = {"left": "left", "slight_left": "left", "sharp_left": "left", "right": "right", "slight_right": "right", "sharp_right": "right", "through": "straight", "none": "any", "": "any", "reverse": "uturn", "merge_to_left": "straight", "merge_to_right": "straight"}
    return [{m.get(x.strip(), "any") for x in p.split(";")} for p in parts]


def iron(p, most=0.6):
    """Take out folds: an offset curve can double back on the inside of a tight bend."""
    for k in range(7):
        d = np.diff(p, axis=0); L = np.hypot(*d.T); d, q = d[L > 1e-3], p[np.r_[True, L > 1e-3]]
        if len(q) < 3: return q if len(q) > 1 else p[[0, -1]]
        h = np.arctan2(d[:, 1], d[:, 0]); t = np.abs((np.diff(h) + np.pi) % (2 * np.pi) - np.pi)
        if t.max() < most: return q
        s = arclen(q); m = max(4, int(s[-1] / 0.8)); u = np.linspace(0, s[-1], m + 1); q = np.stack([np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])], 1); w = np.exp(-0.5 * ((u[:, None] - u) / (1.0 + 0.6 * k)) ** 2)
        edge = np.minimum(u, s[-1] - u); w = np.where(np.abs(u[:, None] - u) <= edge[:, None] + 1e-9, w, 0); p = (w @ q) / w.sum(1)[:, None]
    return p[[0, -1]] if arclen(p)[-1] < 14 else p


def ease(p, tree, solid, need=1.05):
    """Shift a lane sideways, a little at a time, until a cab fits past the walls beside it."""
    s = arclen(p); m = max(2, int(s[-1] / 1.5)); u = np.linspace(0, s[-1], m + 1); q = np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], 1)
    for turn in range(44):
        moved = False; push = np.zeros_like(q); hold = 0.5 if turn < 14 else 0.8  # smooth at first, then insist
        for k, x in enumerate(q):
            pt = Point(x)
            for j in tree.query(pt, predicate="dwithin", distance=need):
                b = solid[j]; e = shapely.boundary(b); c = e.interpolate(e.project(pt)); v = x - (c.x, c.y); d = float(np.hypot(*v)); v = v / d if d > 1e-6 else np.zeros(2)
                push[k] += -v * (d + need) if b.contains(pt) else v * (need - d); moved = True
        if not moved: break
        q = q + 0.6 * push; q[1:-1] = hold * q[1:-1] + (1 - hold) / 2 * (q[:-2] + q[2:])
    return iron(q)


def restrictions(edges, J):
    """{(from edge, node): [(kind, {to edges}, cab exempt)]} and bans that run through a whole street."""
    by_way = defaultdict(list)
    for i, e in enumerate(edges):
        for w in e.ways: by_way[w].append(i)
    at, paths = defaultdict(list), []
    home = {m: n for n, j in J.items() for m in j["nodes"]}; touches = lambda i, n: edges[i].a == n or edges[i].b == n
    for mem, t in osm()["rels"].values():
        if t.get("type") != "restriction": continue
        kind = t.get("restriction") or next((v.split("@")[0].strip() for k, v in t.items() if k.startswith("restriction:conditional")), None)
        if not kind or kind == "no_u_turn": continue
        exempt = any(x in (t.get("except") or "") for x in ("taxi", "psv"))
        fr = [r for ty, r, ro in mem if ro == "from" and ty == "w"]; to = [r for ty, r, ro in mem if ro == "to" and ty == "w"]
        via_n = [r for ty, r, ro in mem if ro == "via" and ty == "n"]; via_w = [r for ty, r, ro in mem if ro == "via" and ty == "w"]
        if via_n and fr:
            n = home.get(via_n[0], via_n[0])
            tos = {i for w in to for i in by_way.get(w, ()) if touches(i, n)}
            for w in fr:
                for i in by_way.get(w, ()):
                    if touches(i, n) and (tos or kind.startswith("no")): at[(i, n)].append((kind, tos, exempt))
        elif via_w and fr and to and kind.startswith("no"):
            mids = [i for w in via_w for i in by_way.get(w, ())]
            for f in [i for w in fr for i in by_way.get(w, ())]:
                for g in [i for w in to for i in by_way.get(w, ())]:
                    if len(mids) == 1 and {edges[mids[0]].a, edges[mids[0]].b} <= {edges[f].a, edges[f].b, edges[g].a, edges[g].b}: paths.append((f, mids[0], g, exempt))
    return at, paths


def run(area: str = "zone1") -> None:
    from .heights import Levels
    R = load(f"roads_{area}"); LV = Levels(area); terr = LV.street
    edges, C, H, pos, ST = R["edges"], R["centre"], R["half"], R["pos"], R["straight"]; fill(edges, LV.S, H, R["gaps"]); edits.lanes(edges)
    nt = osm()["node_tags"]; S, Y = LV.S, LV.Y; SS = [arclen(c) for c in ST]
    ends = defaultdict(list); J = load(f"junctions_{area}")
    for i, e in enumerate(edges): ends[e.a].append((i, 0)); ends[e.b].append((i, 1))
    def tag_at(n):
        """Tags of a junction point, or of all the map points that were joined into it."""
        out = {}
        for m in J[n]["nodes"] if n in J else (n,): out.update(nt.get(m, {}) if m > 0 else {})
        return edits.tags(n, out)

    # What sits along each edge: signals, crossings, give-ways, humps.
    ev = [[] for _ in edges]
    for i, e in enumerate(edges):
        raw = xy(e.refs); rs = arclen(raw); k = S[i][-1] / max(rs[-1], 1e-6)
        for j, r in enumerate(e.refs):
            t = nt.get(r)
            if t and ("highway" in t or "crossing" in t or "traffic_calming" in t): ev[i].append((float(rs[j] * k), t, r))
    edits.events(ev, edges, S)

    with Timer("junction shapes"):
        trim_geo = {}
        rib = R["ribbon"]; gt = STRtree(rib)
        for n, lst in ends.items():
            for i, k in lst:
                L = S[i][-1]
                if len(lst) == 1: trim_geo[(i, k)] = 0.0; continue
                if len(lst) == 2: trim_geo[(i, k)] = 0.6 if L < 12 else 2.2; continue
                others = shapely.union_all([rib[j] for j, _ in lst if j != i])
                reach = min(L, 32.0); t = np.arange(0.0, reach, 0.5); s = t if k == 0 else L - t
                p = np.stack([np.interp(s, S[i], ST[i][:, 0]), np.interp(s, S[i], ST[i][:, 1])], 1)
                nr = right_normals(ST[i]); nn = np.stack([np.interp(s, S[i], nr[:, 0]), np.interp(s, S[i], nr[:, 1])], 1); hh = np.interp(s, S[i], H[i])[:, None]
                shapely.prepare(others)
                ins = np.zeros(len(t), bool)
                for f in (-0.75, 0.0, 0.75): q = p + nn * hh * f; ins |= shapely.contains_xy(others, q[:, 0], q[:, 1])
                out = np.nonzero(~ins)[0]
                # first clear stretch of a metre and a half
                g = reach
                for a in out:
                    if not ins[a:a + 3].any(): g = t[a]; break
                trim_geo[(i, k)] = float(g)

    # Which approaches are controlled, and where they stop.
    junction = {n for n, l in ends.items() if len(l) >= 3}
    stop, ctrl, mid = {}, {}, {}
    for n, l in ends.items():
        t = tag_at(n)
        if len(l) == 2 and (t.get("highway") == "traffic_signals" or t.get("crossing") == "traffic_signals"): mid[n] = True
    # A pelican too near an existing two-arm node to split the road again
    # stops traffic at that node. Set the stop line back on the crossing side.
    cross_back = defaultdict(float)
    for i, e in enumerate(edges):
        for s, t, _ in ev[i]:
            if t.get("crossing") != "traffic_signals" or e.tunnel or e.cls == "pedestrian": continue
            d, k, n = min((s, 0, e.a), (S[i][-1] - s, 1, e.b))
            if d < 9 and len(ends[n]) == 2:
                mid[n] = True
                cross_back[i, k] = max(cross_back[i, k], d)
    for i, e in enumerate(edges):
        L = S[i][-1]
        for k, n in ((0, e.a), (1, e.b)):
            towards = -1 if k == 0 else 1   # direction of travel that arrives here
            if (towards == 1 and not e.fwd) or (towards == -1 and not e.back): continue
            geo = trim_geo[(i, k)]; best = geo + (1.4 if len(ends[n]) >= 3 else 0.0); sig = False
            if n in mid: best, sig = 2.7 + cross_back[i, k], True
            elif n in junction:
                nn = tag_at(n)
                sig = nn.get("highway") == "traffic_signals"
                for s, t, r in ev[i]:
                    d = s if k == 0 else L - s
                    if d < 0.2 or d > geo + 26 or d > 0.8 * L: continue
                    if t.get("highway") == "crossing" and t.get("crossing") != "no" and d <= geo + 13 and (t.get("crossing") in ("traffic_signals", "zebra", "marked", "uncontrolled") or "crossing_ref" in t): best = max(best, d + 2.7)
                    if t.get("highway") == "traffic_signals" or t.get("crossing") == "traffic_signals":
                        dr = t.get("traffic_signals:direction")
                        if (dr == "forward" and towards == -1) or (dr == "backward" and towards == 1): continue
                        other = L - d
                        if dr is None and not e.oneway and other < d and len(ends[e.b if k == 0 else e.a]) >= 3: continue
                        sig = True
                        if t.get("highway") == "traffic_signals": best = max(best, min(d, geo + 20))
            stop[(i, k)] = best; ctrl[(i, k)] = sig
    edits.stops(stop, ctrl, edges, S)

    # Lanes. Built twice: once to see how they meet, then again with the ends drawn back where a turn would be too tight to drive.
    G = Graph(); lay = []; extra = defaultdict(float); shares = {}
    def build():
        G.lanes, G.lane_of = [], defaultdict(list); lay.clear()
        for i, e in enumerate(edges):
            L = S[i][-1]; inner = (S[i] > min(8, L * 0.3)) & (S[i] < L - min(8, L * 0.3)); W = 2 * float(np.median(H[i][inner] if inner.any() else H[i]))
            f, b, lw, park, strip = layout(i, e, W, R["gaps"][i], shares.get(i, 1.0))
            if i not in shares and (f or b): f, b, lw = edits.divide(e, i, f, b, lw, W, park, strip, ST[i], H[i], S[i])
            lay.append(dict(W=W, lw=lw, park=park, strip=strip, f=f, b=b))
            nr = right_normals(ST[i]); yl = [LV.of.get(i, -1)]
            def ends_for(d):
                """(start, end) distances from node a for lanes running in direction d."""
                ka, kb = (0, 1) if d == 1 else (1, 0)
                na, nb = (e.a, e.b) if d == 1 else (e.b, e.a); stub = 4.9 if e.fwd and e.back else 1.2  # the loop at a dead end reaches 3.75 m past the end of the lane
                t0 = trim_geo[(i, ka)] + (0.9 if len(ends[na]) >= 3 else 0.0); t0 = 2.7 if na in mid else stub if len(ends[na]) == 1 else max(t0, 2.0 if len(ends[na]) == 2 else 0) + extra[(i, ka)]
                t1 = stop.get((i, kb), trim_geo[(i, kb)]); t1 = stub if len(ends[nb]) == 1 else max(t1, 2.0 if len(ends[nb]) == 2 else 0) + (0 if edits.held(e, i, kb) else extra[(i, kb)])
                room = L - max(1.0, 0.28 * L)
                if t0 + t1 > room: q = room / (t0 + t1); t0 *= q; t1 *= q
                return (t0, L - t1) if d == 1 else (t1, L - t0)
            for d, fr in ((1, f), (-1, b)):
                if not fr: continue
                s0, s1 = ends_for(d); first = len(G.lanes)
                for ix, fc in enumerate(fr):
                    bus = ix == 0 and (e.bus_fwd if d == 1 else e.bus_back)
                    p = ST[i] + nr * (H[i] * fc)[:, None]; q = cut(p, S[i], s0, s1)
                    if s1 - s0 < 6:  # too short to have a shape of its own: straight, and level with the road
                        a, z = at_s(ST[i], S[i], s0), at_s(ST[i], S[i], s1); v = (z - a) / max(1e-6, float(np.hypot(*(z - a)))); o = np.array([-v[1], v[0]]) * fc * float(np.interp((s0 + s1) / 2, S[i], H[i])); q = np.array([a + o, z + o])
                    else: q = iron(q)
                    pts = np.stack([q[:, 0], LV(q[:, 0], q[:, 1], yl[0]), q[:, 1]], 1)
                    if d == -1: pts = pts[::-1]
                    G.lanes.append(dict(edge=i, dir=d, index=ix, bus=bus, pts=pts, left=first + ix - 1 if ix else -1, right=first + ix + 1 if ix + 1 < len(fr) else -1, s0=s0, s1=s1))
                    G.lane_of[(i, d)].append(len(G.lanes) - 1)

    def pose(l, end):
        p = G.lanes[l]["pts"][:, [0, 2]]
        k = 0 if not end else len(p) - 1
        # the direction the lane really has there, so the link carries straight on from it
        s = arclen(p); q = at_s(p, s, min(0.7, s[-1])) - p[0] if not end else p[-1] - at_s(p, s, max(0.0, s[-1] - 0.7))
        return p[k], q / max(1e-9, float(np.hypot(*q)))

    build()
    shares = carriageway_shares(edges, G.lanes, ST, H)
    if shares:
        for i, share in shares.items():
            e, width = edges[i], lay[i]["W"]
            shares[i] = min(1.0, max(2.4 / width, share))
            usable = width * shares[i]
            # Undo lanes inferred by fill() from the full width. Keep an
            # adjacent general lane alongside a reserved bus lane if it fits.
            tagged = int(num(e.tags.get("lanes"), 0))
            if tagged > 0 and usable / tagged < 6.3:
                e.fwd = min(e.fwd, max(tagged, 2 if e.bus_fwd else 1))
            e.fwd = min(e.fwd, max(1, int(usable / (2.25 if e.bus_fwd else 2.45))))
            if e.fwd == 1 and e.car: e.bus_fwd = False
        edits.lanes(edges)  # what somebody has counted in the street wins
        print(f"    separated {len(shares)} carriageways sharing tarmac with oncoming traffic")
        build()
    for _ in range(2):
        want = defaultdict(float)
        for n, lst in ends.items():
            if len(lst) < 2: continue
            arr = [(i, k, G.lane_of[(i, 1 if k else -1)]) for i, k in lst if G.lane_of.get((i, 1 if k else -1))]; dep = [(j, k, G.lane_of[(j, -1 if k else 1)]) for j, k in lst if G.lane_of.get((j, -1 if k else 1))]
            for i, ki, A in arr:
                for j, kj, B in dep:
                    if i == j: continue
                    p, h = pose(A[0], True); q, g = pose(B[0], False); a = wrap(heading(g) - heading(h))
                    if not 0.6 < abs(a) < 2.4: continue
                    if a > 0: p, h = pose(A[-1], True); q, g = pose(B[-1], False)
                    # Each road needs this much run-up to the corner for a curve of about 4.5 m radius; draw back whichever has less.
                    d = q - p; den = h[0] * g[1] - h[1] * g[0]; u, v = (d[0] * g[1] - d[1] * g[0]) / den, (h[0] * d[1] - h[1] * d[0]) / den; need = min(4.5 * math.tan(abs(a) / 2), 7.5)
                    if need - u > 0.15: want[(i, ki)] = max(want[(i, ki)], need - u)
                    if need - v > 0.15: want[(j, kj)] = max(want[(j, kj)], need - v)
        if not want: break
        for key, v in want.items(): extra[key] = min(extra[key] + v, 7.0, 0.33 * float(S[key[0]][-1]))
        build()

    edits.round_islands(G.lanes)

    # A lane with a building in it is a mistake somewhere: close it rather than send a cab through a wall.
    from .carriageway import ground_buildings
    from .osm import poly_parts
    b = R["road"].bounds; passage = [g for _, g in R["passages"]]; pt = STRtree(passage) if passage else None
    solid = []
    for q in [q for _, _, g in ground_buildings(b) for q in poly_parts(g)]:
        near = pt.query(q, predicate="intersects") if pt is not None else []
        solid += poly_parts(q.difference(shapely.union_all([passage[x] for x in near]))) if len(near) else [q]
    tree = STRtree(solid); shut, moved = set(), 0
    def blocked(p, most=0.05): c = LineString(p).buffer(0.8, cap_style="flat"); return sum(c.intersection(solid[j]).area for j in tree.query(c, predicate="intersects")) > most
    path = [LineString(l["pts"][:, [0, 2]]).buffer(0.8, cap_style="flat") for l in G.lanes]; tight = np.unique(tree.query(path, predicate="intersects")[0])
    for k in tight:
        l = G.lanes[k]; p = l["pts"][:, [0, 2]]
        if level_of(edges[l["edge"]]) or not blocked(p): continue
        q = ease(p, tree, solid)
        if blocked(q, 1.6) or np.hypot(*(q[0] - p[0])) > 3 or np.hypot(*(q[-1] - p[-1])) > 3: shut.add(l["edge"])  # a corner it only brushes is shaved off in the sim
        else: l["pts"] = np.stack([q[:, 0], LV(q[:, 0], q[:, 1], -1), q[:, 1]], 1); moved += 1
    for i in shut: e = edges[i]; e.cab = e.car = e.cab_back = e.car_back = False
    big = sorted({f"{edges[i].name} ({edges[i].cls})" for i in shut if edges[i].cls != "service" and edges[i].name}); print(f"    shifted {moved} lanes past walls, closed {len(shut)} streets with a building in the way; main ones: {big}")

    # Links.
    with Timer("links"):
        bans, paths = restrictions(edges, J); edits.bans(bans, edges); G.links = []; paths = edits.through(paths, edges); G.paths = paths; arrive_at = defaultdict(list)
        for n, lst in ends.items():
            arr = [(i, 1 if k == 1 else -1) for i, k in lst if G.lane_of.get((i, 1 if k == 1 else -1))]
            dep = [(i, 1 if k == 0 else -1) for i, k in lst if G.lane_of.get((i, 1 if k == 0 else -1))]
            for i, d in arr:
                e = edges[i]; ls = G.lane_of[(i, d)]; m = len(ls); p0, h0 = pose(ls[-1], True)
                outs = []
                for j, g in dep:
                    if j == i and len(lst) > 1: continue
                    x, y = (edges[i].ob if d == 1 else edges[i].oa), (edges[j].oa if g == 1 else edges[j].ob)
                    if x != y and n in J and not any(J[n]["through"].get((x, y), (False, False))): continue
                    p1, h1 = pose(G.lane_of[(j, g)][0], False); a = wrap(heading(h1) - heading(h0)); outs.append([a, j, g])
                if any(abs(o[0]) < 2.5 for o in outs): outs = [o for o in outs if abs(o[0]) < 2.75]  # doubling back where a street splits in two is not a turn
                if not outs and len(lst) > 1:   # nowhere to go but back: a barrier or the end of a two-way street
                    for j, g in dep:
                        if j == i: outs.append([math.pi, j, g])
                if not outs: continue
                outs.sort(key=lambda o: abs(o[0])); straight = outs[0] if abs(outs[0][0]) < 0.95 else None
                if len(outs) == 1 and straight is None and abs(outs[0][0]) < 2.4 and len(lst) == 2: straight = outs[0]
                turns = {}
                for o in outs:
                    a, j, g = o
                    if j == i: turn = "uturn"
                    elif o is straight or abs(a) < 0.3: turn = "straight"
                    else: turn = "left" if a < 0 else "right"
                    turns[(j, g)] = (turn, a)
                rules = bans.get((i, n), ())
                only = [r for r in rules if r[0].startswith("only") and r[1]]
                key = "turn:lanes" if e.oneway else "turn:lanes:forward" if d == 1 else "turn:lanes:backward"
                marks = edits.turns(e, i, d, m, movement(e.tags.get(key), m))
                buses = [G.lanes[l]["bus"] for l in ls]; first_all = next((k for k, b in enumerate(buses) if not b), 0)
                made = []; gen = m - first_all; lanes_to = {k: sum(not G.lanes[t]["bus"] for t in G.lane_of[k]) or 1 for k in turns}; share = {"left": 1, "right": 1}
                if gen >= 3:  # on a gyratory two or three lanes bear off together
                    for k, (turn, a) in turns.items():
                        if turn in share and abs(a) < 1.2 and lanes_to[k] >= 2: rest = sum(lanes_to[q] for q in turns if q != k and turns[q][0] != "uturn"); share[turn] = max(share[turn], min(lanes_to[k], gen - (1 if rest else 0), round(gen * lanes_to[k] / (lanes_to[k] + max(rest, 0.01)))))
                for (j, g), (turn, a) in turns.items():
                    cab = car = True
                    for kind, tos, ex in rules:
                        if kind.startswith("no") and j in tos: car = False; cab = cab and ex
                    for kind, tos, ex in only:
                        if j not in tos: car = False; cab = cab and ex
                    ee, ff = edges[i], edges[j]; x, y = (ee.ob if d == 1 else ee.oa), (ff.oa if g == 1 else ff.ob)
                    if x != y and n in J: c0, c1 = J[n]["through"].get((x, y), (False, False)); cab, car = cab and c0, car and c1
                    cab = cab and (ee.cab if d == 1 else ee.cab_back) and (ff.cab if g == 1 else ff.cab_back)
                    car = car and (ee.car if d == 1 else ee.car_back) and (ff.car if g == 1 else ff.car_back)
                    ts = G.lane_of[(j, g)]; tb = [G.lanes[t]["bus"] for t in ts]; t_all = next((k for k, b in enumerate(tb) if not b), 0)
                    if marks: use = [k for k in range(m) if turn in marks[k] or "any" in marks[k] or (turn == "straight" and not any("straight" in x or "any" in x for x in marks) and True)]
                    else:
                        wide = abs(a) < 1.2 and lanes_to[(j, g)] >= 2
                        if turn == "left": use = list(range(0, first_all + (share["left"] if wide else 1)))
                        elif turn in ("right", "uturn"): use = list(range(m - (share["right"] if wide and turn == "right" else 1), m))
                        else: use = [k for k in range(m) if k < first_all or k >= first_all + share["left"] - 1 and k <= m - share["right"]] or [first_all]  # clear of lanes that bear off
                    if not use: use = [0 if turn == "left" else m - 1] if turn != "straight" else [first_all]
                    pairs = set()
                    if turn == "straight":
                        P1 = [pose(t, False)[0] for t in ts]
                        for k in use:
                            q, hq = pose(ls[k], True); nrm = np.array([-hq[1], hq[0]]); lat = [abs(float((x - q) @ nrm)) for x in P1]
                            c = [x for x in range(len(ts)) if buses[k] or not tb[x] or len(ts) == 1] or [0]
                            if buses[k] and tb[0]: c = [0]
                            pairs.add((k, min(c, key=lambda x: lat[x])))
                        for x in range(len(ts)):
                            if not any(y == x for _, y in pairs) and not tb[x]:
                                q = [abs(float((P1[x] - pose(ls[k], True)[0]) @ np.array([-pose(ls[k], True)[1][1], pose(ls[k], True)[1][0]]))) for k in use]
                                pairs.add((use[int(np.argmin(q))], x))
                    elif turn == "left":
                        for r, k in enumerate(use): pairs.add((k, 0 if buses[k] and tb[0] else min(len(ts) - 1, t_all + (r if k >= first_all else 0) - (first_all if k >= first_all and not marks else 0) if k > first_all else t_all)))
                    else:
                        for r, k in enumerate(reversed(use)): pairs.add((k, max(t_all, len(ts) - 1 - r)))
                    made.append((abs(a), turn, a, i, d, j, g, cab, car, sorted({(k, max(0, min(len(ts) - 1, x))) for k, x in pairs})))
                # A gate, a bus gate or a square you may not enter: whoever cannot go on may turn round, if the street is two-way.
                if (i, -d) in G.lane_of and len(lst) > 1:
                    ee = edges[i]; back_cab = ee.cab and ee.cab_back and not any(m_[7] for m_ in made); back_car = ee.car and ee.car_back and not any(m_[8] for m_ in made)
                    if back_cab or back_car: made.append((math.pi, "uturn", math.pi, i, d, i, -d, back_cab, back_car, [(m - 1, len(G.lane_of[(i, -d)]) - 1)]))
                # Every lane must lead somewhere: one that ends here folds into the nearest lane of the straightest way on.
                for prof in (7, 8):
                    ways = sorted((m_ for m_ in made if m_[prof] and m_[1] != "uturn"), key=lambda m_: m_[0]) or [m_ for m_ in made if m_[prof]]
                    for k in range(m):
                        if (buses[k] and prof == 8) or not ways or any(k == a_ and (prof == 7 or not G.lanes[G.lane_of[(w[5], w[6])][b_]]["bus"]) for w in made if w[prof] for a_, b_ in w[9]): continue
                        w = ways[0]; ts = G.lane_of[(w[5], w[6])]; ok = [x for x in range(len(ts)) if prof == 7 or not G.lanes[ts[x]]["bus"]] or [0]; q, hq = pose(ls[k], True); nrm = np.array([-hq[1], hq[0]]); w[9].append((k, min(ok, key=lambda x: abs(float((pose(ts[x], False)[0] - q) @ nrm)))))
                for _, turn, a, i, d, j, g, cab, car, pairs in made:
                    ts = G.lane_of[(j, g)]; tb = [G.lanes[t]["bus"] for t in ts]
                    for k, x in pairs:
                        lf, lt = ls[k], ts[x]; p, dp = pose(lf, True); q, dq = pose(lt, False)
                        c = bezier(p, dp, q, dq, turn); y0, y1 = G.lanes[lf]["pts"][-1][1], G.lanes[lt]["pts"][0][1]
                        s = arclen(c); f = s / max(s[-1], 1e-6); y = y0 + (y1 - y0) * f
                        lv = {LV.of.get(i, -1), LV.of.get(j, -1)}
                        if len(lv) == 1: yt = LV(c[:, 0], c[:, 1], lv.pop()); y = yt + (y0 - yt[0]) * (1 - f) + (y1 - yt[-1]) * f
                        G.links.append(dict(frm=lf, to=lt, turn=turn, node=n, pts=np.stack([c[:, 0], y, c[:, 1]], 1), cab=bool(cab), car=bool(car and not buses[k] and not tb[x]), signal=-1, phases=0, angle=a))
                        arrive_at[n].append(len(G.links) - 1)

    edits.round_links(G.links)

    # Roads that run off the map come back on to it: join each one that leaves to the nearest that arrives, well out of sight.
    from .common import playable_polygon
    rim = playable_polygon(area).buffer(150); loose = [n for n, l in ends.items() if len(l) == 1 and not rim.contains(Point(pos[n]))]; leave = [(n, G.lane_of[(i, d)]) for n in loose for i, k in ends[n] for d in [1 if k else -1] if G.lane_of.get((i, d)) and not G.lane_of.get((i, -d))]; come = [(n, G.lane_of[(i, d)]) for n in loose for i, k in ends[n] for d in [-1 if k else 1] if G.lane_of.get((i, d)) and not G.lane_of.get((i, -d))]; looped = 0
    for n, A in leave:
        p, dp = pose(A[-1], True); best = min(((float(np.hypot(*(pose(B_[-1], False)[0] - p))), m, B_) for m, B_ in come), default=None, key=lambda x: x[0])
        if best is None or best[0] > 160: continue
        q, dq = pose(best[2][-1], False); c = bezier(p, dp, q, dq, "uturn"); y0, y1 = G.lanes[A[-1]]["pts"][-1][1], G.lanes[best[2][-1]]["pts"][0][1]; f = arclen(c); f = f / max(f[-1], 1e-6); e1, e2 = edges[G.lanes[A[-1]]["edge"]], edges[G.lanes[best[2][-1]]["edge"]]
        for a_ in A: G.links.append(dict(frm=a_, to=best[2][-1], turn="uturn", node=n, pts=np.stack([c[:, 0], y0 + (y1 - y0) * f, c[:, 1]], 1), cab=bool(e1.cab and e2.cab), car=bool(e1.car and e2.car), signal=-1, phases=0, angle=math.pi)); arrive_at[n].append(len(G.links) - 1)
        looped += 1
    print(f"    joined {looped} roads that leave the map to ones that enter it")
    connect(edges, G, ends, whole=area != "junction")
    # Pruning can take away a lane's only exit. Fold such a lane into the nearest open lane its neighbours use.
    use = defaultdict(list); added = 0
    for x, k in enumerate(G.links): use[k["frm"]].append(x)
    for key, ls in G.lane_of.items():
        for prof in ("cab", "car"):
            open_ = [G.links[x] for l in ls for x in use[l] if G.links[x][prof]]
            if not open_: continue
            for l in ls:
                if not G.live[prof][l] or any(G.links[x][prof] for x in use[l]): continue
                w = min(open_, key=lambda k: (k["turn"] == "uturn", abs(k["angle"]))); t = G.lanes[w["to"]]; ts = [x for x in G.lane_of[(t["edge"], t["dir"])] if G.live[prof][x]]; q, dp = pose(l, True); nrm = np.array([-dp[1], dp[0]]); lt = min(ts, key=lambda x: abs(float((pose(x, False)[0] - q) @ nrm)))
                have = next((G.links[x] for x in use[l] if G.links[x]["to"] == lt), None)
                if have is not None: have[prof] = True; continue
                e, dq = pose(lt, False); c = bezier(q, dp, e, dq, w["turn"]); f = arclen(c); f = f / max(f[-1], 1e-6); y0, y1 = G.lanes[l]["pts"][-1][1], G.lanes[lt]["pts"][0][1]
                G.links.append(dict(frm=l, to=lt, turn=w["turn"], node=w["node"], pts=np.stack([c[:, 0], y0 + (y1 - y0) * f, c[:, 1]], 1), cab=bool(G.live["cab"][l] and G.live["cab"][lt]), car=bool(G.live["car"][l] and G.live["car"][lt]), signal=-1, phases=0, angle=w["angle"])); use[l].append(len(G.links) - 1); arrive_at[w["node"]].append(len(G.links) - 1); added += 1
    print(f"    folded {added} lanes that had no way on into their neighbours")
    signals(edges, G, ends, pos, C, S, stop, ctrl, mid, junction, nt, ev)
    with Timer("priority"): priority(edges, G, ev, S, arrive_at, nt)
    G.crossings = crossings(edges, C, S, H, ev, G, stop, trim_geo)
    G.humps = [[(s, {"hump": "hump", "bump": "hump", "mini_bumps": "hump", "table": "table", "cushion": "cushion"}[t["traffic_calming"]]) for s, t, _ in ev[i] if t.get("traffic_calming") in ("hump", "bump", "mini_bumps", "table", "cushion")] for i in range(len(edges))]
    G.cameras = cameras(edges, C, S, Y)
    # Some mews are entered through an arch the map does not mention: a lane or a turn runs clean through a house.
    G.arches = []; runs = [(l["edge"], l["pts"]) for k, l in enumerate(G.lanes) if G.live["cab"][k] or G.live["car"][k]] + [(G.lanes[k["to"]]["edge"], k["pts"]) for k in G.links if (k["cab"] or k["car"]) and k["turn"] != "uturn" and len(k["pts"]) > 1]; runs = [(i, LineString(p[:, [0, 2]])) for i, p in runs if level_of(edges[i]) == 0]
    for a, j in zip(*tree.query([l for _, l in runs], predicate="intersects")) if runs else ():
        i, l = runs[a]
        if l.intersection(solid[j]).length > 1.2: G.arches += [(i, q.buffer(1.55, cap_style="flat")) for q in shapely.get_parts(l.intersection(solid[j].buffer(0.9))) if q.geom_type == "LineString" and q.length > 1.2]
    print(f"    {len(G.arches)} lanes and turns run under a house through an arch the map does not show, such as {sorted({edges[i].name for i, _ in G.arches if edges[i].name})[:12]}")
    make_room(area, R, G, edges); G.ways = clear_ways(G, edges, LV); trim_decks(area, LV, G.ways)
    save(f"graph_{area}", dict(edges=edges, C=C, S=S, H=H, Y=Y, pos=pos, lay=lay, lanes=G.lanes, links=G.links, signals=G.signals, node_signal=G.node_signal, crossings=G.crossings, humps=G.humps, paths=G.paths, cameras=G.cameras, stop=stop, ctrl=ctrl, trim=trim_geo, mid=mid, live=G.live, ways=G.ways, arches=G.arches))
    n = {t: sum(l["turn"] == t for l in G.links) for t in ("straight", "left", "right", "uturn")}
    print(f"  lanes {len(G.lanes)}  links {len(G.links)} {n}  signal groups {len(G.signals)}  crossings {len(G.crossings)}")


def clear_ways(G, edges, LV):
    """Every path a cab or car may take, with the half-width that must stay clear of anything solid: (points, half-width, level, heights)."""
    out = [(l["pts"][:, [0, 2]], 1.05, LV.of.get(l["edge"], -1), l["pts"][:, 1]) for k, l in enumerate(G.lanes) if G.live["cab"][k] or G.live["car"][k]]
    for k in G.links:  # a car's back wheels cut the corner a little
        if (k["cab"] or k["car"]) and len(k["pts"]) > 1: a, b = LV.of.get(G.lanes[k["frm"]]["edge"], -1), LV.of.get(G.lanes[k["to"]]["edge"], -1); out.append((k["pts"][:, [0, 2]], 1.05 if k["turn"] == "straight" else 1.3, a if a == b else max(a, b), k["pts"][:, 1]))
    return out


def trim_decks(area, LV, ways):
    """Where a street-level lane brushes a ramp's edge or the low end of a flyover, the structure gives way, not the lane."""
    from .osm import polys
    low = [w for w in ways if w[2] < 0]; tree = STRtree([LineString(w[0]) for w in low]); cut_ = 0.0
    for k, d in enumerate(LV.decks):
        own = shapely.union_all([LineString(w[0]).buffer(w[1] + 0.2) for w in ways if w[2] == k] or [Point(1e7, 1e7).buffer(1)])
        # Two adjoining ribbons can leave a wedge between them where the
        # centre line bends. Fill it under the swept path, including both wheels.
        extra = own.intersection(d.shape.buffer(2.5)).difference(d.road)
        if extra.area > 0.01:
            if d.kind == "under": d.open = polys(d.open.union(extra.difference(d.shape).intersection(d.open.buffer(3))))
            d.shape = polys(d.shape.union(extra).buffer(0.1).buffer(-0.1))
            d.road = polys(d.road.union(extra).intersection(d.shape))
        part = d.open if d.kind == "under" else d.shape.difference(d.road); hit = []
        for j in tree.query(part, predicate="intersects") if not part.is_empty else []:
            p, h, _, y = low[j]; inside = shapely.contains_xy(d.shape, p[:, 0], p[:, 1])
            if d.kind == "bridge":
                q = p[inside] if inside.any() else p[:1]; gap = d.height(q[:, 0], q[:, 1]) - (y[inside] if inside.any() else y[:1])
                if gap.min() > 4.4 or gap.max() < 0.35: continue  # passes underneath, or is where the two join
            hit.append(LineString(p).buffer(h + 0.25, cap_style="flat"))
        if not hit: continue
        gone = shapely.union_all(hit).difference(own).intersection(part)
        if gone.area < 0.05: continue
        cut_ += gone.area; tidy = lambda g: polys(g.difference(gone).buffer(-0.08).buffer(0.08, join_style="mitre")); d.shape = tidy(d.shape); d.open = tidy(d.open) if d.kind == "under" else d.open; d.road = polys(d.road.intersection(d.shape))
    save(f"decks_{area}", LV.decks); print(f"    trimmed {cut_:.0f} m2 of ramps and bridge edges out of the way of lanes")


def make_room(area, R, G, edges):
    """The last word on the carriageway: every lane and turn that is open has clear tarmac under it, whatever the outlines said."""
    from .osm import polys, poly_parts
    level = lambda k: level_of(edges[k]) == 0
    way = [LineString(l["pts"][:, [0, 2]]).buffer(1.25, quad_segs=4) for k, l in enumerate(G.lanes) if (G.live["cab"][k] or G.live["car"][k]) and level(l["edge"])]
    way += [LineString(k["pts"][:, [0, 2]]).buffer(1.15, quad_segs=4) for k in G.links if (k["cab"] or k["car"]) and (level(G.lanes[k["frm"]]["edge"]) or level(G.lanes[k["to"]]["edge"])) and len(k["pts"]) > 1]
    global _room
    _room = dict(way=way, road=R["pieces"], islands=poly_parts(R["islands"])); global _tidy; _tidy = area == "junction"
    for k in list(_room): _room[k + "_t"] = STRtree(_room[k]) if _room[k] else None
    with Timer("room for lanes"): done = side_by_side(_clear, squares(R["road"].bounds))
    done += [(q.difference(shapely.union_all([r for r, _, _ in done if r.intersects(q)])), Polygon(), 0.0) for q in closed_streets(R["road"].bounds)]
    road, isl = joined([r for r, _, _ in done]), joined([i for _, i, _ in done]); save(f"surface_{area}", dict(road=polys(road), islands=polys(isl), pieces=diced([r for r, _, _ in done]))); print(f"    widened by {sum(a for *_, a in done):.0f} m2 to keep lanes clear")


_room, _tidy = None, False
def safely(a, b):
    """a without b, also where two edges lie on each other to the last digit and the library gives up."""
    try: return a.difference(b)
    except shapely.errors.GEOSException: pass
    for g in (0.001, 0.003, 0.01):
        try: return shapely.difference(a, b, grid_size=g)
        except shapely.errors.GEOSException: pass
    return shapely.set_precision(a.buffer(0), 0.02).difference(shapely.set_precision(b.buffer(0), 0.02))


def _clear(sq):
    from shapely.geometry import MultiPolygon
    from .osm import polys, poly_parts
    pad = sq.buffer(6)
    def near(name, area=pad): t = _room[name + "_t"]; return [_room[name][i] for i in t.query(area, predicate="intersects")] if t is not None else []
    old = shapely.intersection(shapely.union_all(near("road") or [MultiPolygon()]), pad); path = shapely.intersection(shapely.union_all(near("way") or [MultiPolygon()]), pad); isl0 = shapely.intersection(shapely.union_all(near("islands") or [MultiPolygon()]), pad)
    if old.is_empty and path.is_empty: return MultiPolygon(), MultiPolygon(), 0.0
    add = safely(path, old)
    isl = shapely.union_all([p for p in poly_parts(isl0.difference(path).buffer(-0.4).buffer(0.4, quad_segs=4)) if p.area > 1.0] or [MultiPolygon()])
    road = shapely.union_all([old, add, isl0]).difference(isl); road = shapely.union_all([p for p in poly_parts(road.buffer(0.2).buffer(-0.2)) if p.area > 6] or [MultiPolygon()])
    if _tidy: road = shapely.union_all([Polygon(p.exterior, [h for h in p.interiors if (g := Polygon(h)).area > 3 or g.intersects(isl)]) for p in poly_parts(road)] or [MultiPolygon()])  # scraps of pavement a turn has cut off
    return shapely.intersection(shapely.set_precision(road.simplify(0.03), 0.01), sq, grid_size=0.01), shapely.intersection(shapely.set_precision(isl.simplify(0.03), 0.01), sq, grid_size=0.01), add.intersection(sq).area


def connect(edges, G, ends, whole=True):
    """Close to anyone the parts of the network they could enter and not leave, or never reach. Keeps every lane that is open usable."""
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import connected_components
    G.live = {}
    for prof in ("cab", "car"):
        n = len(G.lanes)
        ok = np.array([(getattr(edges[l["edge"]], prof if l["dir"] == 1 else prof + "_back")) and (prof == "cab" or not l["bus"]) for l in G.lanes], bool)
        a = [(k["frm"], k["to"]) for k in G.links if k[prof] and ok[k["frm"]] and ok[k["to"]]]
        # changing lane is allowed along an edge
        for i, l in enumerate(G.lanes):
            if l["right"] >= 0 and ok[i] and ok[l["right"]]: a += [(i, l["right"]), (l["right"], i)]
        A = csr_matrix((np.ones(len(a)), np.array(a).T), shape=(n, n)); _, lab = connected_components(A, directed=True, connection="strong")
        if not whole: lab[:] = 0  # a few streets cut out of the map: whether one can still get everywhere is asked of the whole map afterwards
        w = np.bincount(lab[ok], weights=[np.hypot(*(G.lanes[i]["pts"][-1] - G.lanes[i]["pts"][0])[[0, 2]]) for i in np.nonzero(ok)[0]])
        main = int(np.argmax(w)); live = ok & (lab == main); G.live[prof] = live
        print(f"  {prof}: {live.sum()} of {ok.sum()} lanes in one connected network")
        for k in G.links: k[prof] = bool(k[prof] and live[k["frm"]] and live[k["to"]])
        for i, e in enumerate(edges):
            for d, name in ((1, prof), (-1, prof + "_back")): setattr(e, name, bool(any(live[l] for l in G.lane_of.get((i, d), ()))))


def signals(edges, G, ends, pos, C, S, stop, ctrl, mid, junction, nt, ev_):
    """Group controlled approaches into junctions and give each group phases whose movements do not cross."""
    held = defaultdict(list)
    for (i, k), on in ctrl.items():
        if on: held[edges[i].a if k == 0 else edges[i].b].append((i, -1 if k == 0 else 1))
    core = {n for n, l in held.items() if n in mid or len(l) >= 2 or len(l) >= 0.5 * sum(1 for i, k in ends[n] if G.lane_of.get((i, 1 if k == 1 else -1)))}
    # The far half of a junction: one approach has lights and everything else that arrives comes out of a signalled part a few metres away.
    inner = lambda i, n, set_: S[i][-1] < 34 and (edges[i].b if edges[i].a == n else edges[i].a) in set_
    for _ in range(4):
        new = set()
        for n, l in ends.items():
            if n in core or n in mid or len(l) < 3: continue
            arr = [i for i, k in l if G.lane_of.get((i, 1 if k == 1 else -1))]; outer = [i for i in arr if not inner(i, n, core)]
            if held.get(n) and len(held[n]) >= 0.5 * max(1, len(outer)) or not outer and len(arr) > 1: new.add(n)
        if not new: break
        core |= new
    # A crossing on an approach can be the only evidence of lights. A
    # signal at the far end of a long street cannot stop traffic here.
    for i, events in enumerate(ev_):
        e = edges[i]
        for s, t, _ in events:
            if t.get("crossing") != "traffic_signals" or e.cls == "pedestrian" or e.tunnel: continue
            choices = sorted([(s, e.a), (S[i][-1] - s, e.b)])
            if any(d <= 40 and n in core for d, n in choices): continue
            for d, n in choices:
                if d <= 40 and n in junction:
                    core.add(n)
                    break
    parent = {n: n for n in core}
    def find(n):
        while parent[n] != n: parent[n] = parent[parent[n]]; n = parent[n]
        return n
    for i, e in enumerate(edges):
        if e.a in core and e.b in core and e.a not in mid and e.b not in mid and S[i][-1] < 34 and np.hypot(*(np.asarray(pos[e.a]) - pos[e.b])) < 32: parent[find(e.a)] = find(e.b)
    groups = defaultdict(list)
    for n in core: groups[find(n)].append(n)
    by_from = defaultdict(list)
    for x, k in enumerate(G.links): by_from[k["frm"]].append(x)
    G.signals, G.node_signal = [], {}
    for g, nodes in groups.items():
        ns = set(nodes); gid = len(G.signals); c = np.mean([pos[n] for n in nodes], 0); app = []
        for n in nodes:
            G.node_signal[n] = gid
            for i, d in held.get(n, []) if n in mid else [(i, 1 if k == 1 else -1) for i, k in ends[n]]:
                if not G.lane_of.get((i, d)): continue
                src = edges[i].a if d == 1 else edges[i].b
                if src in ns and len(ns) > 1: continue  # already inside the junction
                ls = [x for l in G.lane_of[(i, d)] for x in by_from[l]]
                if ls: app.append(dict(edge=i, dir=d, links=ls, h=heading(G.lanes[G.lane_of[(i, d)][0]]["pts"][-1][[0, 2]] - G.lanes[G.lane_of[(i, d)][0]]["pts"][-2][[0, 2]]), rank=RANK[edges[i].cls]))
        app.sort(key=lambda a: (-a["rank"], -len(a["links"]))); phases = []
        for a in app:
            for ph in phases:
                if all(friendly(a, b) for b in ph): ph.append(a); break
            else: phases.append([a])
        while len(phases) > 3: last = phases.pop(); phases[-1] += last
        spec = []
        for x, ph in enumerate(phases):
            big = max(a["rank"] for a in ph); spec.append((26 if big >= 6 else 20 if big >= 4 else 14, AMBER, ALL_RED))
            for a in ph:
                for l in a["links"]: G.links[l]["signal"] = gid; G.links[l]["phases"] = 1 << x
        # A stage with everything held, for people: at a crossing between junctions this is the whole point.
        spec.append((9 if nodes[0] in mid else 7, 0, ALL_RED))
        G.signals.append(dict(x=float(c[0]), z=float(c[1]), phases=spec, offset=float((abs(c[0]) * 0.13 + abs(c[1]) * 0.07) % 40), nodes=nodes, mid=nodes[0] in mid))


def friendly(a, b):
    d = abs(wrap(a["h"] - b["h"]))
    return d > math.pi - 0.6 or d < 0.35


def crosses(p, q):
    a, b = p[:-1], np.diff(p, axis=0); c, d = q[:-1], np.diff(q, axis=0)
    den = b[:, None, 0] * d[None, :, 1] - b[:, None, 1] * d[None, :, 0]; w = c[None] - a[:, None]
    with np.errstate(divide="ignore", invalid="ignore"):
        s = (w[..., 0] * d[None, :, 1] - w[..., 1] * d[None, :, 0]) / den; t = (w[..., 0] * b[:, None, 1] - w[..., 1] * b[:, None, 0]) / den
    return bool(((np.abs(den) > 1e-9) & (s >= 0) & (s <= 1) & (t >= 0) & (t <= 1)).any())


def priority(edges, G, ev, S, arrive_at, nt):
    """yieldTo: give-way signs, minor roads, right turns across oncoming traffic, and traffic already on a roundabout."""
    for k in G.links: k["yield"] = []
    round_ = lambda e: e.tags.get("junction") in ("roundabout", "circular")
    for n, ls in arrive_at.items():
        if len(ls) < 2: continue
        info = {}
        for x in ls:
            l = G.lanes[G.links[x]["frm"]]; i, d = l["edge"], l["dir"]; L = S[i][-1]
            gw = any(t.get("highway") in ("give_way", "stop") and (L - s if d == 1 else s) < 28 and t.get("direction") not in (("backward",) if d == 1 else ("forward",)) for s, t, _ in ev[i])
            p = G.links[x]["pts"][:, [0, 2]]
            info[x] = (RANK[edges[i].cls] - (0.5 if gw else 0) + (5 if round_(edges[i]) else 0) - (0.4 if edges[i].link else 0), l["edge"], p, heading(p[min(1, len(p) - 1)] - p[0]), gw)
        for x in ls:
            for y in ls:
                a, b = G.links[x], G.links[y]
                if x == y or a["frm"] == b["frm"]: continue
                if info[x][1] == info[y][1]:  # two lanes of one road folding into one: the one that has to move over gives way
                    if a["to"] == b["to"]:
                        side = lambda k: abs(wrap(heading(k[-1] - k[0]) - heading(k[min(1, len(k) - 1)] - k[0]))); u, v = side(info[x][2]), side(info[y][2])
                        if (u, x) > (v, y): a["yield"].append(y)
                    continue
                if a["signal"] >= 0 and b["signal"] >= 0 and a["phases"] != b["phases"]: continue
                if a["to"] != b["to"] and not crosses(info[x][2], info[y][2]): continue
                on = abs(wrap(info[x][3] - info[y][3])) > math.pi - 0.75
                turning = {"straight": 0, "left": 1, "right": 2, "uturn": 3}
                if on: give = turning[a["turn"]] > turning[b["turn"]] and a["turn"] in ("right", "uturn")
                elif info[x][0] != info[y][0]: give = info[x][0] < info[y][0]
                elif info[x][4] != info[y][4]: give = info[x][4]
                elif turning[a["turn"]] != turning[b["turn"]]: give = turning[a["turn"]] > turning[b["turn"]]
                else: give = 0 < wrap(info[x][3] - info[y][3])   # otherwise to the right, as at any unmarked junction here
                if give: a["yield"].append(y)


def crossings(edges, C, S, H, ev, G, stop, trim):
    out = []
    for i, e in enumerate(edges):
        nr = right_normals(C[i]); L = S[i][-1]
        for s, t, r in ev[i]:
            if t.get("highway") != "crossing" and "crossing" not in t: continue
            if t.get("crossing") == "no" or e.cls == "pedestrian" or e.tunnel: continue
            mk = t.get("crossing:markings", "")
            zebra = "zebra" in t.get("crossing_ref", "") or t.get("crossing") == "zebra" or mk.startswith("zebra")
            kind = "signal" if t.get("crossing") == "traffic_signals" else "zebra" if zebra else "informal"
            s = min(max(s, 0.0), L)
            end = s < 0.05 or s > L - 0.05
            if end and any(c["ref"] == r for c in out): continue
            p = at_s(C[i], S[i], s); nn = np.array([np.interp(s, S[i], nr[:, 0]), np.interp(s, S[i], nr[:, 1])]); h = float(np.interp(s, S[i], H[i]))
            ends = sorted([(s, e.a), (L - s, e.b)])
            sg = next((G.node_signal[n] for d, n in ends if d <= 40 and n in G.node_signal), -1)
            out.append(dict(kind=kind, edge=i, t=float(s), a=(p - nn * h), b=(p + nn * h), signal=sg if kind == "signal" else -1, island=t.get("crossing:island") == "yes" or t.get("traffic_calming") == "island", ref=r, dots="dots" in mk, surface="surface" in mk or "lines" in mk))
    return out


def cameras(edges, C, S, Y):
    o = osm(); ids = [n for n, t in o["node_tags"].items() if t.get("highway") == "speed_camera"]
    if not ids: return []
    tree = STRtree([LineString(c) for c in C]); out = []
    P = node_xy(ids)
    for k, n in enumerate(ids):
        q = Point(P[k]); j = tree.query_nearest(q, max_distance=25)
        if not len(j): continue
        i = int(j[0]); s = float(LineString(C[i]).project(q)); d = at_s(C[i], S[i], min(S[i][-1], s + 2)) - at_s(C[i], S[i], max(0, s - 2)); h = heading(d)
        t = o["node_tags"][n]; b = num(t.get("direction") or t.get("camera:direction"))
        if b is not None and not edges[i].oneway and math.cos(math.radians(b) - h) > 0.3: h = h  # the camera looks at the backs of cars moving its way
        elif b is not None and not edges[i].oneway: h = wrap(h + math.pi)
        out.append((float(P[k][0]), float(P[k][1]), float(h), edges[i].limit))
    return out
