"""Locate a clicked point on the road or footway in a registered lower panorama."""
import argparse
import json
import math

import numpy as np
import shapely as sh

from cameras import CACHE, registered
from source import WORK
from survey import read_kerbs


def ground(p, u, v, width, height=0.):
    """u and v are distances from the top left edge of the cropped image in screen pixels."""
    yaw = (u/width-.5)*math.tau
    pitch = ((v*p["width"]/width+p["row"])/p["height"]-.5)*math.pi
    ray = np.asarray(p["R"]).T @ [math.sin(yaw)*math.cos(pitch), math.sin(pitch), math.cos(yaw)*math.cos(pitch)]
    if ray[1] >= -.10 or height >= p["h"]:
        return None
    return np.array([p["x"], p["z"]]) + ray[[0, 2]]*((height-p["h"])/ray[1])


def frame(a, b):
    f = np.array(b)-a
    f = f/np.linalg.norm(f)
    return np.array([f, [-f[1], f[0]]])


def section(tree, a, b):
    f, n = frame(a, b)
    rows = []
    for s in np.arange(3, np.linalg.norm(b-a)-2, 3):
        centre = a+s*f
        crossing = sh.LineString([centre-7*n, centre+7*n])
        hits = sh.intersection(tree.geometries[tree.query(crossing)], crossing)
        offsets = (sh.get_coordinates(hits)-centre) @ n
        left, right = offsets[offsets < 0], offsets[offsets > 0]
        if len(left) and len(right):
            rows.append([int(s), round(float(max(left)), 2), round(float(min(right)), 2)])
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--edge", type=int, required=True, help="Road id, defines station 0 and the forward direction")
    parser.add_argument("--width", type=float, default=2048, help="Displayed width of the cropped panorama in pixels")
    parser.add_argument("--height", type=float, default=0, help="Height of the selected point above the road in metres")
    parser.add_argument("--kerbs", action="store_true", help="Print the existing kerb offsets every three metres")
    parser.add_argument("clicks", nargs="*", help="Photo id and pixel coordinates separated by commas, e.g. id,u,v,u,v")
    args = parser.parse_args()
    road = next(r for r in json.loads((WORK / "roads.json").read_text()) if r["id"] == args.edge)
    a, b = np.array(road["pts"][:2]), np.array(road["pts"][-2:])
    basis = frame(a, b)
    print(road["name"], a, b, round(np.linalg.norm(b-a), 1), "m")
    if args.kerbs:
        print(section(read_kerbs(), a, b))
    for line in args.clicks:
        uid, *coords = line.split(",")
        p = registered(json.loads((CACHE / (uid+".json")).read_text()))
        print(uid, p["seen"], "confidence", round(p["sure"], 2), "camera", np.round(basis @ ([p["x"], p["z"]]-a), 2))
        for u, v in np.array(coords, float).reshape(-1, 2):
            q = ground(p, u, v, args.width, args.height)
            print(int(u), int(v), "->", None if q is None else np.round(basis @ (q-a), 2))
