"""Register repeated detections and council trees to the published streets. No map writes."""
import argparse
from collections import Counter, defaultdict
from datetime import date, timedelta
import json
import math
import sys
from pathlib import Path

import numpy as np
import shapely as sh

from source import SOHO, WORK, rows, write
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from tools.map.bake.heights import square

POINT = {
    "object--street-light": "lamp", "object--phone-booth": "phonebox", "object--trash-can": "bin",
    "object--bench": "bench", "object--mailbox": "pillarbox", "object--bike-rack": "cycle-rack",
    "object--traffic-light--general-upright-front": "signal", "object--traffic-light--pedestrians-front": "signal-ped",
    "object--traffic-sign--information-parking": "sign-post", "object--manhole": "manhole",
    "object--catch-basin": "drain", "object--traffic-cone": "roadworks", "construction--barrier--temporary": "hoarding",
}
SPACING = {"tree": 1.3, "lamp": 6, "sign-post": 1.7, "signal": 2, "signal-ped": 2,
           "cycle-rack": 2.6, "bin": 1.5, "bench": 1.6, "mark": 1.4}
GENERA = {"Platanus": "plane", "Tilia": "lime", "Prunus": "cherry", "Betula": "birch", "Quercus": "oak",
          **dict.fromkeys("Taxus Pinus Cedrus Picea Larix Abies Cupressus Sequoia Metasequoia".split(), "conifer")}
EPOCH = date(1970, 1, 1)


def priority(x, z, road):
    return 1 if SOHO[0] <= x < SOHO[2] and SOHO[1] <= z < SOHO[3] else road["priority"]


class Roads:
    def __init__(self):
        self.info = json.loads((WORK / "roads.json").read_text())
        self.index = sh.STRtree([sh.LineString(np.reshape(r["pts"], (-1, 2))) for r in self.info])

    def nearest(self, pts):
        points = sh.points(pts)
        ids = self.index.nearest(points)
        lines = self.index.geometries[ids]
        s = sh.line_locate_point(lines, points)
        near = sh.get_coordinates(sh.line_interpolate_point(lines, s))
        delta = sh.get_coordinates(sh.line_interpolate_point(lines, s+1)) - sh.get_coordinates(
            sh.line_interpolate_point(lines, np.maximum(0, s-1)))
        return ids, np.linalg.norm(pts-near, axis=1), np.arctan2(delta[:, 0], -delta[:, 1]), near


def read_kerbs():
    lines = [np.reshape(p, (-1, 2)) for p in json.loads((WORK / "kerbs.json").read_text()) if len(p) >= 4]
    segments = np.concatenate([np.stack((p[:-1], p[1:]), axis=1) for p in lines])
    return sh.STRtree(sh.linestrings(segments[np.linalg.norm(segments[:, 1]-segments[:, 0], axis=1) > .02]))


def lidar(trees):
    # Process each kilometre once. Ignore buildings much taller than the measured crown.
    by_square = defaultdict(list)
    for p in trees:
        by_square[math.floor(p["x"]/1000), math.floor(-p["z"]/1000)].append(p)
    for (i, j), group in by_square.items():
        e, n = 530000+i*1000, 180000+j*1000
        heights = square("dsm_first", e, n) - square("dtm", e, n)
        for p in group:
            col, row = int(p["x"]-1000*i), int(1000*(j+1)+p["z"])
            cells = heights[max(row-2, 0):row+3, max(col-2, 0):col+3]
            measured = p.get("height")
            known = measured is not None and 1.2 <= measured <= 40
            values = cells[(cells > 0) & (cells < (min(42, measured*1.5+3) if known else 42))]
            laser = round(float(np.quantile(values, .85)), 1) if len(values) >= 5 else None
            p["laser"] = laser
            p["check"] = "unknown" if not laser else "disagrees" if known and abs(laser-measured) > max(3, measured*.4) else "ok"
            if not known:
                if not laser or laser < 2.4:
                    continue
                p["height"] = laser
            crown = p.pop("crown")
            p["radius"] = round(min(8.5, max(.65, crown/2 if crown and crown > 0 else p["height"]*.27)), 1)
            p["species"] = GENERA.get(p.pop("genus"), "generic")
            p["kind"] = "tree"
            yield p


def observations(soho):
    directions = {}
    for path in sorted((WORK / "directions").glob("*.json")):
        directions.update(json.loads(path.read_text()))
    def inside(x, z):
        return not soho or SOHO[0] <= x < SOHO[2] and SOHO[1] <= z < SOHO[3]
    trees = [p for p in json.loads((WORK / "trees.json").read_text()) if inside(p["x"], p["z"])]
    yield from lidar(trees)
    for uid, value, a, b, x, z in rows():
        if not inside(x, z):
            continue
        if value in POINT:
            kind = POINT[value]
        elif value.startswith(("marking--", "construction--flat--crosswalk")):
            kind = "mark"
        elif not value.startswith(("object--", "construction--")):
            kind = "sign-post"
        else:
            continue
        # A burst from a single pass is one observation. Short-lived obstacles age very quickly.
        if b-a < 1 or b < 19723 or (kind in ("roadworks", "hoarding") and b < 20758):
            continue
        p = dict(kind=kind, id=uid, x=x, z=z, value=value, seen=(EPOCH+timedelta(days=b)).isoformat(), days=b-a)
        if uid in directions:
            # True bearing to grid bearing, at London latitude.
            p["heading"] = round(math.radians(directions[uid]-1.46) % math.tau, 4)
        yield p


def dedupe(items):
    bins = defaultdict(list)
    for p in sorted(items, key=lambda t: (t.get("seen", ""), t.get("days", 0), t["id"]), reverse=True):
        x, z, kind = p["x"], p["z"], p["kind"]
        d = SPACING.get(kind, .95)
        i, j = math.floor(x/d), math.floor(z/d)
        key = p.get("value", kind) if kind in ("mark", "sign-post") else kind
        near = (q for a in range(i-1, i+2) for b in range(j-1, j+2) for q in bins.get((key, a, b), ()))
        if any((x-q["x"])**2+(z-q["z"])**2 < d*d for q in near):
            continue
        bins[key, i, j].append(p)
        yield p


def register(items, roads):
    kerbs = read_kerbs()
    pts = np.array([[p["x"], p["z"]] for p in items])
    ids, dist, bearing, centres = roads.nearest(pts)
    points = sh.points(pts)
    nearest = kerbs.geometries[kerbs.nearest(points)]
    foot = sh.get_coordinates(sh.line_interpolate_point(nearest, sh.line_locate_point(nearest, points)))
    delta = sh.get_coordinates(nearest).reshape(-1, 2, 2)
    tangent = delta[:, 1] - delta[:, 0]
    # Bake convention: road on the left. Positive offset is pavement.
    normal = np.stack((-tangent[:, 1], tangent[:, 0]), axis=1) / np.linalg.norm(tangent, axis=1)[:, None]
    for k, p in enumerate(items):
        rd, kind = roads.info[ids[k]], p["kind"]
        if dist[k] > rd["width"]/2 + (10 if kind == "tree" else 6):
            continue
        diff = pts[k]-foot[k]
        offset = float(diff @ normal[k])
        if kind not in ("mark", "manhole", "drain"):
            if offset < -2.6 or np.linalg.norm(diff) > (11 if kind == "tree" else 6):
                continue
            gap = {"tree": .58, "bench": .8, "cycle-rack": .95, "phonebox": .7}.get(kind, .48)
            if offset < gap:
                shift = (gap-offset)*normal[k]
                p["raw"] = [p["x"], p["z"]]
                p["x"], p["z"] = np.round(pts[k]+shift, 2).tolist()
        elif kind == "mark" and offset > .4:
            continue
        p["street"], p["priority"] = rd["name"], priority(*pts[k], rd)
        if kind == "mark":
            # One-way streets run A to B. On two-way roads the cab travels on the left.
            h = bearing[k]
            if not rd["oneway"] and (pts[k]-centres[k]) @ [math.cos(h), math.sin(h)] > 0:
                h += math.pi
            p["heading"] = round(float(h) % math.tau, 4)
        elif kind != "tree":
            if kind == "sign-post" and "heading" not in p and p["value"] != "object--traffic-sign--information-parking":
                continue
            p.setdefault("heading", round(math.atan2(-normal[k, 0], normal[k, 1]), 4))
            if kind == "lamp":
                p["model"] = "Strand" if rd["name"] in ("Strand", "Aldwych") else rd["borough"]
                p["height"] = 8.02 if rd["width"] >= 11 else 5.93 if rd["width"] >= 7 else 5.12
        yield p


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--soho", action="store_true")
    args = parser.parse_args()
    records = list(observations(args.soho))
    print(len(records), "candidates", flush=True)
    by_tile = defaultdict(list)
    for p in dedupe(register(records, Roads())):
        by_tile[f'{math.floor(p["x"]/256)}_{math.floor(p["z"]/256)}'].append(p)
    for tile, items in sorted(by_tile.items(), key=lambda t: min(r["priority"] for r in t[1])):
        write(WORK / "corrections" / "survey" / (tile + ".json"), dict(v=1, tile=tile, items=items))
    print(len(by_tile), "tiles", Counter(p["kind"] for v in by_tile.values() for p in v))


if __name__ == "__main__":
    main()
