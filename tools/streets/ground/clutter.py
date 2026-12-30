"""Find sites worth checking in the latest imagery without turning one cone into a works site."""
from collections import Counter
from datetime import date, timedelta
import json
import math

import numpy as np
from scipy.spatial import cKDTree

from source import WORK, rows, write
from survey import EPOCH, Roads, priority

TEMPORARY = {
    "object--traffic-cone": "cone",
    "construction--barrier--temporary": "barrier",
    "object--traffic-sign--temporary-front": "temporary-sign",
}
FIXED = {
    "object--mailbox": "pillarbox",
    "object--parking-meter": "parking-meter",
    "object--bike-rack": "cycle-rack",
    "object--junction-box": "junction-box",
}


def sites(items):
    if not items:
        return
    positions = np.array([r["at"] for r in items])
    index = cKDTree(positions)
    used = set()
    for k in sorted(range(len(items)), key=lambda k: (items[k]["day"], items[k]["id"]), reverse=True):
        if k in used:
            continue
        head = items[k]
        if head["kind"] in FIXED.values():
            yield head["kind"], [head]
            continue
        close = [i for i in index.query_ball_point(positions[k], 6.5)
                 if i not in used and items[i]["kind"] in TEMPORARY.values() and 0 <= head["day"]-items[i]["day"] <= 10]
        group = [items[i] for i in sorted(close)]
        # A single cone is often a shop's parking deterrent. Keep it out of the rendered scene.
        if len(group) < 2 and head["kind"] == "cone":
            continue
        used.update(close)
        yield "works", group


def run():
    kinds = {**TEMPORARY, **FIXED}
    cutoff = (date(2026, 1, 1)-EPOCH).days
    candidates = [dict(id=uid, kind=kinds[value], day=last, at=[x,z]) for uid, value, _, last, x, z in rows()
                  if value in kinds and last >= cutoff]
    groups = list(sites(candidates))
    if not groups:
        return
    points = np.array([np.mean([p["at"] for p in group], axis=0) for _, group in groups])
    roads = Roads()
    ids, distances, _, _ = roads.nearest(points)
    photos = json.loads((WORK / "work.json").read_text())
    index = cKDTree([[p["x"], p["z"]] for p in photos])
    result = []
    for i, (kind, group) in enumerate(groups):
        road = roads.info[ids[i]]
        if distances[i] > road["width"]/2 + 6:
            continue
        x, z = points[i]
        seen = max(p["day"] for p in group)
        recent = [photos[j] for j in index.query_ball_point([x,z], 12)]
        recent.sort(key=lambda p: (-int(p["date"]//86400000), math.hypot(p["x"]-x, p["z"]-z)))
        if kind == "works" and recent and int(recent[0]["date"]//86400000)-seen > 10:
            continue  # later pictures supersede the temporary detection
        result.append(dict(kind=kind, street=road["name"], edge=road["id"], priority=priority(x, z, road),
                           x=round(x, 2), z=round(z, 2), seen=(EPOCH+timedelta(days=seen)).isoformat(),
                           evidence=group, pictures=[p["id"] for p in recent[:5]]))
    result.sort(key=lambda r: (r["priority"], r["kind"] != "works", r["street"], r["edge"]))
    write(WORK / "clutter.json", dict(v=1, items=result))
    print(len(result), "sites to review", Counter(p["kind"] for p in result))


if __name__ == "__main__":
    run()
