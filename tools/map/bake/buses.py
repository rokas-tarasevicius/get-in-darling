"""Real bus routes as the edges they drive along, in order, with the stops they serve."""
from __future__ import annotations
import heapq
from collections import defaultdict
import numpy as np
from .common import Timer, load, save
from .osm import node_xy, osm


def run(area: str = "zone1") -> None:
    G, S = load(f"graph_{area}"), load(f"street_{area}"); E, L = G["edges"], [float(s[-1]) for s in G["S"]]; by_way, out_of = defaultdict(list), defaultdict(list)
    for i, e in enumerate(E):
        for w in e.ways: by_way[w].append(i)
        out_of[e.a].append((i, 1))
        if not e.oneway or e.back: out_of[e.b].append((i, -1))
    tail = lambda i, d: E[i].b if d == 1 else E[i].a
    code = {s["ref"]: k for k, s in enumerate(S["stops"]) if s["ref"]}; tags = osm()["node_tags"]; routes = []

    def join(start, goal, own, limit):
        """Cheapest way on from one piece of the route to the next, strongly preferring streets the route is known to use."""
        q, seen = [(0.0, start, None)], {}
        while q:
            c, s, p = heapq.heappop(q)
            if s in seen: continue
            seen[s] = p
            if s[0] in goal and s != start:
                path = [s]
                while seen[path[-1]] is not None: path.append(seen[path[-1]])
                return path[::-1]
            if c > limit: return None
            for i, d in out_of[tail(*s)]:
                if (i, d) not in seen and i != s[0]: heapq.heappush(q, (c + L[i] * (1 if i in own else 7), (i, d), s))
        return None

    for rid, (mem, t) in osm()["rels"].items():
        if t.get("type") != "route" or t.get("route") != "bus" or not t.get("ref"): continue
        ways = [r for ty, r, ro in mem if ty == "w" and ro in ("", "forward", "backward", "route")]; on = [w for w in ways if w in by_way]
        if len(on) < 4: continue
        own = {i for w in on for i in by_way[w]}; best, cur, pos = [], [], 0
        order = []; [order.append(i) for w in on for i in by_way[w] if i not in order[-6:]]
        for i in order:
            if not cur: cur = [(i, 1)] if E[i].oneway else [min(((i, 1), (i, -1)), key=lambda s: min((float(np.hypot(*(np.subtract(G["pos"][tail(*s)], G["C"][j].mean(0))))) for j in order[1:4] if j != i), default=0.0))]; continue
            if i in {s[0] for s in cur[-8:]}: continue
            step = join(cur[-1], {i}, own, 900.0)
            if step: cur += step[1:]
            else: best, cur = max(best, cur, key=len), [(i, 1)]
        best = max(best, cur, key=len); length = sum(L[i] for i, _ in best)
        if length < 700: continue
        at = {s[0]: (k, s[1]) for k, s in enumerate(best)}; stops = []
        for ty, r, ro in mem:
            k = code.get(tags.get(r, {}).get("naptan:AtcoCode", "")) if ty == "n" else None
            if k is not None and S["stops"][k]["edge"] in at: q = at[S["stops"][k]["edge"]]; stops.append((q[0], S["stops"][k]["t"] * q[1], k))
        routes.append(dict(ref=t["ref"], to=t.get("to", ""), night=t["ref"].startswith("N") or t.get("by_night") == "yes" or t.get("opening_hours") == "24/7", steps=best, stops=[k for *_, k in sorted(set(stops))], km=length / 1000))
    routes.sort(key=lambda r: (len(r["ref"]), r["ref"], r["to"])); save(f"routes_{area}", routes)
    print(f"  {len(routes)} route directions, {sum(r['night'] for r in routes)} at night, {sum(len(r['stops']) for r in routes)} calls; longest {max((r['km'] for r in routes), default=0):.1f} km: " + ", ".join(sorted({r['ref'] for r in routes}, key=lambda s: (len(s), s))[:40]))
