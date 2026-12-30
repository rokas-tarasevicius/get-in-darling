"""Street trees as the boroughs list them, and the laser peaks that are no trees.

    python street_trees.py <peaks> <folder of corrections to add to>

`peaks` is what `--measure <file>` wrote from the street step's cache: every laser-only tree with its distance to the nearest listed tree, road and wall.

Checked by eye on 24 December 2026 in registered street panoramas, picked at random:
- Laser peaks within 3 m of a wall and 9 m of a road, with no listed tree within 5 m: 21 of 21 were awnings, hoists, scaffolding or
  cornices. Between 3 and 5 m of a wall, 7 of 9. These go.
- Farther from a wall most are real (gardens, squares, planting on private land). They stay.
- A laser peak 3.2 to 5 m from a listed tree is that tree's own crown.
- Listed trees: 20 of 24 stood within a few metres of the listed place, also where the older laser flight saw nothing (young trees).
"""
import json
import math
import os
import pickle
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

WORK = Path(os.environ.get("BL_STREETS", "data/work/streets")) / "ground"
LISTED, WALL, ROAD = 5, 5, 9
MOVES = 3.2  # apply.py puts the listed tree in place of anything this near


def phantom(p):
    """No tree at all, or the crown of a listed tree seen a second time beside its trunk."""
    if p["council"] <= LISTED:
        return p["council"] > MOVES
    return p["wall"] < WALL and p["road"] < ROAD and not p["leaves"]


def by_tile(items):
    tiles = defaultdict(list)
    for p in items:
        tiles[f"{math.floor(p['x']/256)}_{math.floor(p['z']/256)}"].append(p)
    return tiles


def listed():
    """A record is proof enough: the boroughs' lists are from November 2025, the laser flight is older."""
    for file in sorted((WORK / "corrections" / "survey").glob("*.json")):
        for p in json.loads(file.read_text())["items"]:
            if p["kind"] == "tree":
                yield dict(p, foliage=True)


def measure(out):
    """BL_WORK names the caches of the ordinary bake."""
    import shapely
    from scipy.spatial import cKDTree
    import canopy
    council = cKDTree([[q["x"], q["z"]] for q in json.loads((WORK / "trees.json").read_text())])
    caches = Path(os.environ["BL_WORK"])
    walls = shapely.STRtree([b["poly"] for b in pickle.loads((caches / "buildings_zone1.pkl").read_bytes())])
    roads = shapely.STRtree(pickle.loads((caches / "surface_zone1.pkl").read_bytes())["pieces"])
    rows = []
    for t in pickle.loads((caches / "street_zone1.pkl").read_bytes())["trees"]:
        if not t["laser"]:
            continue
        p = {k: round(float(t[k]), 3) for k in ("x", "z", "height", "radius")}
        q = shapely.Point(p["x"], p["z"])
        near = [round(float(g.geometries[g.nearest(q)].distance(q)), 1) for g in (roads, walls)]
        rows.append(dict(p, council=round(float(council.query([p["x"], p["z"]])[0]), 1), road=near[0], wall=near[1], views=0, leaves=0))
    # Photographs are only asked about the ones that would go. Reading the poses street by street keeps each file open once.
    doubt = [p for p in rows if p["council"] > LISTED and phantom(p)]
    shots = json.loads((WORK / "work.json").read_text())
    around = cKDTree([[c["x"], c["z"]] for c in shots])
    ids = {k for near in around.query_ball_point([[p["x"], p["z"]] for p in doubt], 21) for k in near}
    raw = [json.loads(f.read_text()) for f in (canopy.CACHE / (shots[k]["id"] + ".json") for k in sorted(ids)) if f.is_file()]
    raw = [c for c in raw if 5 <= int(c["seen"][5:7]) <= 10]
    cameras = [c for c in map(canopy.registered, sorted(raw, key=lambda c: c["sequence"])) if c["sure"] >= .45]
    print(len(rows), "laser trees,", len(doubt), "in doubt,", len(cameras), "summer cameras near them", flush=True)
    if cameras:
        xy = np.array([[c["x"], c["z"]] for c in cameras])
        tree = cKDTree(xy)
        for p in doubt:
            seen, leaves = canopy.evidence_for(p, cameras, xy, tree)
            p.update(views=len(seen), leaves=len(leaves))
    Path(out).write_text(json.dumps(rows))


# Single laser trees farther from a wall that the photographs do not have, each looked at: place, and what stands there.
GONE = [(-61.5, -1367.5)]  # Earnshaw Street, the bare pavement beside the colonnade, August 2025 (story-08)


def run(peaks, folder):
    for name, items in (("survey", listed()), ("cleared", [p for p in json.loads(Path(peaks).read_text()) if phantom(p) or any(math.dist(q, (p["x"], p["z"])) < .5 for q in GONE)])):
        out = Path(folder) / name
        out.mkdir(parents=True, exist_ok=True)
        for old in out.glob("*.json"):
            old.unlink()
        count = 0
        for tile, rows in sorted(by_tile(items).items()):
            count += len(rows)
            if name == "cleared":
                rows = [{k: p[k] for k in ("x", "z", "height", "radius")} for p in rows]
            (out / f"{tile}.json").write_text(json.dumps(dict(v=1, tile=tile, items=rows), separators=(",", ":")))
        print(name, count)


if __name__ == "__main__":
    measure(sys.argv[2]) if sys.argv[1] == "--measure" else run(*sys.argv[1:])
