"""Hand-made corrections to junctions, at the places in the bake where they take hold. `NOW` is empty in an ordinary bake and every hook then does nothing.

An arm is an edge of the network and a direction along it; `gid` is the edge's number in the whole map, also inside the small bakes of junctions.py.
"""
from __future__ import annotations

NOW = None
TURN = {"L": "left", "S": "straight", "R": "right", "U": "uturn", "*": "any"}


def gid(e, i): return getattr(e, "gid", i)


class Edits:
    """Everything known about the junctions of one neighbourhood, by edge number."""
    def __init__(self):
        self.lanes = {}      # (edge, direction): (count, bus lane or None to leave it)
        self.turns = {}      # (edge, direction): ["L", "S", "SR"], left kerb lane first
        self.stop = {}       # (edge, end): metres from that end to the stop line
        self.walks = {}      # edge: [(from, to, [(metres from the start, kind)])], the whole truth for that part
        self.lights = {}     # node: True or False
        self.bans = []       # (edge in, node, edge out, open or shut)
        self.ways = {}       # (edge, direction): open or shut
        self.boxes = {}      # node: polygon, or None for no yellow box
        self.through = []    # (edge in, short edge between, edge out, open or shut): turns that take two junction points
        self.islands = []    # islands lanes have to go round
        self.middles = {}    # edge: [(x, z)] on the line between its two directions, where that is not half way across


def lanes(edges):
    """The number of lanes, and who may use the street at all."""
    if not NOW: return
    for i, e in enumerate(edges):
        g = gid(e, i)
        for d, n, bus, cab, car in ((1, "fwd", "bus_fwd", "cab", "car"), (-1, "back", "bus_back", "cab_back", "car_back")):
            open_ = NOW.ways.get((g, d))
            if open_ is False: setattr(e, n, 0); setattr(e, bus, False); setattr(e, cab, False); setattr(e, car, False)
            elif open_ and not (getattr(e, cab) and getattr(e, n)): setattr(e, n, max(1, getattr(e, n))); setattr(e, cab, True); setattr(e, car, True)
            if (g, d) in NOW.lanes and open_ is not False:
                k, b = NOW.lanes[g, d]; setattr(e, n, k)
                if b is not None: setattr(e, bus, bool(b))
                if k < 2 and getattr(e, car): setattr(e, bus, False)
        if (g, 1) in NOW.ways or (g, -1) in NOW.ways: e.oneway = bool(e.fwd) and not e.back


def events(ev, edges, S):
    """Crossings along each edge. What is said about a part of an edge replaces what the map has there."""
    if not NOW: return
    for i, e in enumerate(edges):
        g = gid(e, i)
        for a, b, walks in NOW.walks.get(g, ()):
            L = float(S[i][-1]); a, b = max(0.0, a), min(L, b)
            keep = [(s, t, r) for s, t, r in ev[i] if not (a - 0.01 <= s <= b + 0.01 and ("crossing" in t or t.get("highway") == "crossing"))]
            for k, (s, kind) in enumerate(walks):
                t = {"signal": {"highway": "crossing", "crossing": "traffic_signals"}, "zebra": {"highway": "crossing", "crossing": "zebra", "crossing_ref": "zebra"}, "plain": {"highway": "crossing", "crossing": "unmarked"}}[kind]
                keep.append((min(max(float(s), 0.1), L - 0.1), t, -(g * 64 + k + 1) - 10 ** 12))
            ev[i] = sorted(keep, key=lambda v: v[0])
        for k, n in ((0, e.a), (1, e.b)):
            if NOW.lights.get(n) is False:
                L = float(S[i][-1]); ev[i] = [(s, t, r) for s, t, r in ev[i] if not (t.get("highway") == "traffic_signals" and (s if k == 0 else L - s) < 40)]


def tags(n, t, silent=()):
    """Tags of a junction point. `silent` are crossings on that very point which a correction has moved or removed."""
    if not NOW: return t
    t = dict(t)
    if n in NOW.lights: t.pop("highway", None); t.pop("crossing", None); t.update({"highway": "traffic_signals"} if NOW.lights[n] else {})
    return t


def stops(stop, ctrl, edges, S):
    if not NOW: return
    for i, e in enumerate(edges):
        for k in (0, 1):
            if (gid(e, i), k) in NOW.stop and (i, k) in stop: stop[i, k] = min(max(0.6, NOW.stop[gid(e, i), k]), 0.72 * float(S[i][-1]))
            if (i, k) in ctrl and (e.b if k else e.a) in NOW.lights: ctrl[i, k] = NOW.lights[e.b if k else e.a]


def turns(e, i, d, m, marks):
    """What the arrows say, one set of movements for each lane, or what the map had."""
    t = NOW and NOW.turns.get((gid(e, i), d))
    if not t: return marks
    t = list(t) + [t[-1]] * (m - len(t))
    return [{TURN[c] for c in x} for x in t[:m]]


def bans(at, edges):
    if not NOW: return
    here = {gid(e, i): i for i, e in enumerate(edges)}
    for a, n, b, open_ in NOW.bans:
        i, j = here.get(a), here.get(b)
        if i is None or j is None: continue
        rules = at.get((i, n), [])
        if open_: at[i, n] = [(k, (tos | {j} if k.startswith("only") and tos else tos - {j}), ex) for k, tos, ex in rules]
        else: at[i, n] = rules + [("no_turn", {j}, False)]


def through(paths, edges):
    """Turns shut across a short piece of road inside a junction."""
    if not NOW: return paths
    here = {gid(e, i): i for i, e in enumerate(edges)}
    for a, m, b, open_ in NOW.through:
        q = tuple(here.get(k) for k in (a, m, b))
        if None in q: continue
        paths = [p for p in paths if p[:3] != q]
        if not open_: paths = paths + [(*q, False)]
    return paths


def divide(e, i, f, b, lw, W, park, strip, c, h, s):
    """The line between the two directions of a street, off the middle: through its refuges, or where somebody has seen it. Each direction then shares out its own side."""
    if not NOW or not f or not b or W < 5: return f, b, lw
    import numpy as np
    from shapely.geometry import LineString, Point
    line = LineString(c); L = float(s[-1]); at = []; said = NOW.middles.get(gid(e, i))
    def across(p):
        k = line.project(Point(p)); q = np.array(line.interpolate(k).coords[0]); r = np.array(line.interpolate(min(k + 0.5, L)).coords[0]) - np.array(line.interpolate(max(k - 0.5, 0)).coords[0]); r /= max(1e-6, float(np.hypot(*r))); return k, float((np.asarray(p) - q) @ np.array([-r[1], r[0]])) / float(np.interp(k, s, h))
    if said: at = [across(p)[1] for p in said]
    else:
        for g in NOW.islands:
            if g.area > 60 or line.distance(g) > float(h.max()): continue
            k, m = across((g.centroid.x, g.centroid.y))
            if 1 < k < L - 1 and abs(m) < 0.6: at.append(m)
    if not at: return f, b, lw
    m = float(np.clip(np.median(at), -0.85, 0.85)); g = 0.15 if said else 0.5; x = m * W / 2; a0, b0 = -W / 2 + park["left"] + strip["left"], W / 2 - park["right"] - strip["right"]; lefts, rights = x - g - a0, b0 - x - g
    if lefts / len(f) < (1.95 if said else 2.35) or rights / len(b) < (1.95 if said else 2.35): return f, b, lw  # no room for them there: leave it as it was
    u, v = min(3.6, lefts / len(f)), min(3.6, rights / len(b)); a0 += (lefts - u * len(f)) / 2; b0 -= (rights - v * len(b)) / 2; most = W / 2 - 1.08; put = lambda q: min(most, max(-most, q)) / (W / 2)
    return [put(a0 + (k + 0.5) * u) for k in range(len(f))], [put(b0 - (k + 0.5) * v) for k in range(len(b))], min(u, v)


def around(p, islands, need, hold):
    """A path led round islands, each on the side where it passes already, in one smooth swing; None where there is no room. `hold` keeps both its ends."""
    import numpy as np
    from scipy.ndimage import gaussian_filter1d, maximum_filter1d
    from shapely.geometry import LineString, Point
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    if s[-1] < 3: return None
    m = max(4, int(s[-1] / 0.6)); u = np.linspace(0, s[-1], m + 1); q = np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], 1); d = np.gradient(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1); off = np.zeros(m + 1)
    for g in islands:
        wide = g.buffer(need)
        if not wide.intersects(LineString(q)): continue
        c = np.array([g.centroid.x, g.centroid.y]); k = int(np.hypot(*(q - c).T).argmin()); side = 1.0 if (c - q[k]) @ n[k] > 0 else -1.0
        for i in range(m + 1):
            if not wide.contains(Point(q[i])): continue
            out = LineString([q[i], q[i] - side * n[i] * 7]).difference(wide); far = Point(q[i]).distance(out) if not out.is_empty else 9.0
            if far > abs(off[i]): off[i] = -side * far
    if not off.any(): return p
    if np.abs(off).max() > 3.2: return None
    a = gaussian_filter1d(maximum_filter1d(np.maximum(off, 0), 7), 3.2, mode="nearest") - gaussian_filter1d(maximum_filter1d(np.maximum(-off, 0), 7), 3.2, mode="nearest"); k = int(np.abs(off).argmax()); a = a * min(1.5, max(1.0, off[k] / a[k] if a[k] * off[k] > 1e-6 else 1.0))
    if hold: f = np.clip(np.minimum(u, u[-1] - u) / min(4.0, u[-1] / 3), 0, 1); a = a * f * f * (3 - 2 * f)
    return q + n * a[:, None]


def round_islands(lanes):
    """Lanes bend round a refuge that stands between them, as they do in the street."""
    if not NOW or not NOW.islands: return
    import numpy as np
    from shapely.geometry import LineString
    for l in lanes:
        p = l["pts"][:, [0, 2]]; near = [g for g in NOW.islands if g.distance(LineString(p)) < 1.3]
        q = around(p, near, 1.3, False) if near else None
        if q is not None and len(q) != len(p): l["pts"] = np.stack([q[:, 0], np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(p)), l["pts"][:, 1]), q[:, 1]], 1)


def round_links(links):
    """The same for the way through a junction. The game works those paths out by itself, so the ones that bend are marked and written into the map."""
    if not NOW or not NOW.islands: return
    import numpy as np
    from shapely.geometry import LineString
    for l in links:
        p = l["pts"][:, [0, 2]]
        if l["turn"] == "uturn" or len(p) < 2: continue
        near = [g for g in NOW.islands if g.distance(LineString(p)) < 1.2]; q = around(p, near, 1.25, True) if near else None
        if q is None or len(q) == len(p) or max(turn_a_metre(q)) > 0.34: continue
        t = np.linspace(0, 1, len(q)); l["pts"] = np.stack([q[:, 0], np.interp(t, np.linspace(0, 1, len(p)), l["pts"][:, 1]), q[:, 1]], 1); l["bent"] = True


def turn_a_metre(p):
    import numpy as np
    d = np.diff(p, axis=0); L = np.maximum(np.hypot(*d.T), 1e-6); h = np.arctan2(d[:, 1], d[:, 0]); return (np.abs((np.diff(h) + np.pi) % (2 * np.pi) - np.pi) / ((L[1:] + L[:-1]) / 2)).tolist() or [0.0]


def held(e, i, k):
    """Is the stop line at this end where somebody has seen it?"""
    return bool(NOW) and (gid(e, i), k) in NOW.stop


def box(n): return NOW.boxes.get(n, False) if NOW else False
