"""Cross-check conflicting council and laser records with summer panoramas."""
from functools import lru_cache
import json
import math

import cv2
import numpy as np
from scipy.spatial import cKDTree

from cameras import CACHE, registered
from mosaic import project
from source import WORK, write


@lru_cache(maxsize=24)
def picture(uid):
    frame = cv2.imread(str(CACHE / (uid+".jpg")))
    return cv2.cvtColor(frame, cv2.COLOR_BGR2HSV) if frame is not None else None


def foliage(p, camera):
    """Only report positive evidence. Bare branches and cut-off crowns are inconclusive."""
    frame = picture(camera["id"])
    if frame is None:
        return None
    x, z = p["x"]-camera["x"], p["z"]-camera["z"]
    dist = math.hypot(x, z)
    extent = min(p["radius"]*.55, 1.4)
    low = max(2.45, min(4., p["height"]*.32))
    high = min(p["height"]*.9, 5.8)
    if high-low < .3 or not 5 < dist < 17:
        return None
    s, y = np.meshgrid(np.linspace(-extent, extent, 15, dtype=np.float32), np.linspace(low, high, 18, dtype=np.float32))
    u, v = project(camera, x+s*z/dist, z-s*x/dist, y)
    valid = (v > 2) & (v < frame.shape[0]-2)
    if valid.mean() < .35:
        return None
    crop = cv2.remap(frame, u, v, cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP)
    h, saturation, value = crop[valid].T
    leaf = (h > 28) & (h < 86) & (saturation > 50) & (value > 28)
    return float(leaf.mean()) > .32 and float(np.std(value[leaf])) > 12


def evidence_for(p, cameras, xy, tree, recent=False):
    seen, leaves = [], []
    here = [p["x"], p["z"]]
    candidates = tree.query_ball_point(here, 17)
    for k in sorted(candidates, key=lambda k: abs(math.dist(xy[k], here)-10)):
        if recent and (cameras[k]["seen"] < "2025" or cameras[k]["sure"] < .55):
            continue
        if any(math.dist(xy[k], xy[j]) < 3 for j in seen):
            continue
        vote = foliage(p, cameras[k])
        if vote is not None:
            seen.append(k)
            if vote:
                leaves.append(cameras[k]["id"])
        if len(seen) >= 6 or len(leaves) >= 2:
            break
    return [cameras[k]["id"] for k in seen], leaves


def check_peaks(cameras, xy, tree):
    peaks = WORK / "peaks.json"
    if not peaks.exists():
        return
    inventory = json.loads((WORK / "trees.json").read_text())
    council = cKDTree([[q["x"], q["z"]] for q in inventory])
    leads = []
    for p in json.loads(peaks.read_text()):
        if council.query_ball_point([p["x"], p["z"]], 5):
            continue
        seen, leaves = evidence_for(p, cameras, xy, tree, recent=True)
        if len(seen) >= 3 and not leaves:
            leads.append(dict(**p, images=seen))
    # Image disagreement is not enough to delete a tree. A reviewer checks
    # the trunk, building alignment, planting and current map before acting.
    write(WORK / "check-peaks.json", dict(v=1, items=leads))
    print(len(leads), "laser peaks to review")


def run():
    cameras = []
    for path in sorted(CACHE.glob("*.json")):
        p = registered(json.loads(path.read_text()))
        if p["sure"] >= .45 and 5 <= int(p["seen"][5:7]) <= 9:
            cameras.append(p)
    if not cameras:
        return
    xy = np.array([[c["x"], c["z"]] for c in cameras])
    tree = cKDTree(xy)
    count = positive = 0
    for file in sorted((WORK / "corrections/survey").glob("*.json")):
        evidence = []
        for p in json.loads(file.read_text())["items"]:
            if p["kind"] != "tree":
                continue
            seen, leaves = evidence_for(p, cameras, xy, tree)
            if seen:
                evidence.append(dict(id=p["id"], views=len(seen), leaves=leaves))
                count += 1
                positive += len(leaves) >= 2
        if evidence:
            write(WORK / "corrections/canopy" / file.name, dict(v=1, tile=file.stem, items=evidence))
    print(count, "trees checked against photos,", positive, "with repeated foliage evidence")
    check_peaks(cameras, xy, tree)


if __name__ == "__main__":
    run()
