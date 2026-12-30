"""Places a story can use, each with a kerb-side stop a cab can really reach."""
from __future__ import annotations
import json, math
import numpy as np
from .common import ORIGIN_E, ORIGIN_N, REPO, playable_polygon
from .decks import level_of
from .lanes import heading


def resolve(area, G, W, T, eid, view, road=()):
    """`at` is an easting and northing at the door. The stop is the nearest kerb a cab may use, on the named street when one is given."""
    import shapely
    from shapely import STRtree
    from shapely.geometry import LineString, Point
    spec = json.loads((REPO / "tools" / "map" / "places.json").read_text()); out, lost = [], []
    lanes = [(k, l) for k, l in enumerate(G["lanes"]) if l["index"] == 0 and l["edge"] in eid and G["live"]["cab"][k] and G["edges"][l["edge"]].cls != "pedestrian" and level_of(G["edges"][l["edge"]]) >= 0]  # nobody waits in an underpass
    play = playable_polygon(area).buffer(-1); shapely.prepare(play)
    rt = STRtree(road) if len(road) else None
    tree = STRtree([LineString(l["pts"][:, [0, 2]]) for _, l in lanes]); shapely.prepare(view)
    for p in spec:
        x, z = p["at"][0] - ORIGIN_E, ORIGIN_N - p["at"][1]
        if not shapely.contains_xy(view, x, z): continue
        best = None
        for k, l in (lanes[i] for i in sorted(tree.query(Point(x, z), predicate="dwithin", distance=200))):
            q = l["pts"][:, [0, 2]]
            e = G["edges"][l["edge"]]; named = p.get("street") and e.name == p["street"]; a, d = q[:-1], np.diff(q, axis=0); L = np.hypot(*d.T); s0 = np.r_[0, np.cumsum(L)]; tot = s0[-1]
            u = np.clip((([x, z] - a) * d).sum(1) / np.maximum(L ** 2, 1e-9), 0, 1); s = s0[:-1] + u * L; m = min(7.0, tot * 0.35); s = np.clip(s, m, tot - m); c = np.stack([np.interp(s, s0, q[:, 0]), np.interp(s, s0, q[:, 1])], 1); dist = np.hypot(*(c - [x, z]).T); j = int(dist.argmin())
            t = np.stack([np.interp(s[j] + 1, s0, q[:, 0]) - np.interp(s[j] - 1, s0, q[:, 0]), np.interp(s[j] + 1, s0, q[:, 1]) - np.interp(s[j] - 1, s0, q[:, 1])]); t = t / max(1e-9, np.hypot(*t)); left = float((np.array([x, z]) - c[j]) @ np.array([t[1], -t[0]]))
            if not shapely.contains_xy(play, *c[j]): continue
            cost = float(dist[j]) + (0 if left > 0 else 14) + (0 if named or not p.get("street") else 60) + (25 if tot < 16 else 0) + (18 if e.cls == "service" else 0)
            if best is None or cost < best[0]: best = (cost, k, l, float(s[j]), c[j], t)
        if best is None or best[0] > 190: lost.append(p["id"]); continue
        _, k, l, s, c, t = best; i = l["edge"]; lay = G["lay"][i]; n = np.array([-t[1], t[0]])
        se = G["S"][i]; ce = G["C"][i]; a, d = ce[:-1], np.diff(ce, axis=0); L = np.maximum(np.hypot(*d.T), 1e-9); u = np.clip(((c - a) * d).sum(1) / L ** 2, 0, 1); f = a + d * u[:, None]; j = int(np.hypot(*(f - c).T).argmin()); te = float(se[j] + u[j] * L[j]); hw = float(np.interp(te, se, G["H"][i]))
        off = float(np.hypot(*(f[j] - c))); side = "left" if l["dir"] == 1 else "right"; pull = max(0.0, hw - off - lay["park"][side] - 1.15); stop = c - n * pull
        if rt is not None and level_of(G["edges"][i]) == 0:  # the kerb may step out just here: stay where the cab's near side is still on the road
            for f in (1.0, 0.7, 0.45, 0.2, 0.0):
                stop = c - n * pull * f
                if len(rt.query(Point(stop - n * 0.75), predicate="intersects")): break
        if not shapely.contains_xy(play, *stop): stop = c
        out.append(dict(id=p["id"], name=p["name"], kind=p["kind"], x=round(x, 1), z=round(z, 1), area=p["area"], real=p.get("real", True), stop=[round(float(stop[0]), 2), round(float(np.interp(te, se, G["Y"][i])), 2), round(float(stop[1]), 2), round(heading(t), 3), eid[i], round(te, 1)]))
    return out, lost
