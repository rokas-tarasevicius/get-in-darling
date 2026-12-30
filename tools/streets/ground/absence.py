"""Test inferred white markings against multiple recent, registered images of the actual road."""
import json
import math
from functools import lru_cache

import cv2
import numpy as np
import shapely as sh
from scipy.spatial import cKDTree

from cameras import CACHE, registered
from mosaic import project, MASKS
from source import WORK, write
from survey import Roads


def stations(line, width):
    """Sample every 10 cm along the stroke, every 4 cm across the alignment uncertainty."""
    s = np.linspace(0., line.length, max(2, math.ceil(line.length*10)+1))
    centre = sh.get_coordinates(sh.line_interpolate_point(line, s))
    tangent = np.gradient(centre, axis=0)
    tangent /= np.maximum(.001, np.linalg.norm(tangent, axis=1, keepdims=True))
    across = np.linspace(-width, width, round(width*50)+1)
    return (centre[:, None]+across[None, :, None]*np.column_stack([-tangent[:, 1], tangent[:, 0]])[:, None]).astype(np.float32)


@lru_cache(maxsize=32)
def frame(uid):
    return cv2.imread(str(CACHE / (uid+".jpg")), cv2.IMREAD_GRAYSCALE)


@lru_cache(maxsize=32)
def obstruction(uid):
    path = MASKS / (uid+".png")
    return cv2.imread(str(path), cv2.IMREAD_GRAYSCALE) if path.exists() else None


def unpainted(strip):
    # Exclude very dark shadows, pale concrete, bright paint, texture, and local white ridges.
    lo, hi = np.min(strip, axis=1), np.max(strip, axis=1)
    return (lo >= 29) & (hi < 146) & (hi-lo <= 36) & (np.std(strip, axis=1) < 8.5)


def inspect(field, cameras):
    votes = np.zeros(len(field), dtype=np.uint16)
    veto = np.zeros(len(field), dtype=bool)
    exposures = []
    centres = field[:, field.shape[1]//2]
    for p in cameras:
        x, z = p["x"], p["z"]
        if any(math.hypot(x-q["x"], z-q["z"]) < 1.8 for q in exposures):
            continue
        distance = np.linalg.norm(centres-[x, z], axis=1)
        use = (distance > 2.5) & (distance < 6.8)
        if not np.any(use):
            continue
        image = frame(p["id"])
        if image is None:
            continue
        u, v = project(p, field[use, :, 0]-x, field[use, :, 1]-z)
        valid = (v.min(axis=1) > 1) & (v.max(axis=1) < image.shape[0]-2)
        blocked = obstruction(p["id"])
        if blocked is not None:
            valid &= cv2.remap(blocked, u, v, cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP).max(axis=1) == 0
        profile = cv2.remap(image, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
        yes = unpainted(profile) & valid
        votes[use] += yes
        veto[use] |= valid & (profile.max(axis=1) > 145) & ((profile.max(axis=1)-np.median(profile, axis=1) > 40) | (profile.max(axis=1) >= 180))
        if yes.any():
            exposures.append(p)
    good = (votes >= 2) & ~veto
    # A whole visible dash is evidence for retaining the marking even when the rest is faded.
    if np.any(veto[1:] & veto[:-1]) or np.mean(good) < .88 or np.any(np.convolve(~good, np.ones(5), "valid") >= 5):
        return None
    return dict(images=[p["id"] for p in exposures], coverage=round(float(np.mean(good)), 3))


def run():
    photos = []
    for path in sorted(CACHE.glob("*.json")):
        p = registered(json.loads(path.read_text()))
        if p["sure"] >= .55 and p["seen"] >= "2025-01-01":
            photos.append(p)
    if not photos:
        return
    lookup = cKDTree([[p["x"], p["z"]] for p in photos])
    roads = Roads()
    candidates = json.loads((WORK / "paint.json").read_text())
    result = []
    attempted = 0
    for mark in candidates:
        path = np.reshape(mark["pts"], (-1, 2))
        line = sh.LineString(path)
        if not 2 <= line.length <= 120 or not line.is_simple:
            continue
        centre = path.mean(axis=0)
        ids = lookup.query_ball_point(centre, float(np.max(np.linalg.norm(path-centre, axis=1)))+7)
        if len(ids) < 3:
            continue
        road = roads.info[roads.index.nearest(sh.Point(centre))]
        if road["bridge"] or road["width"] > 8 or road.get("cls") not in ("residential", "unclassified", "service", "living_street"):
            continue
        # A missing speed roundel is tested over the full width of the painted word.
        width = 1.28 if mark["kind"] == "text" else .78
        field = stations(line, width)
        attempted += 1
        found = inspect(field, sorted((photos[i] for i in ids), key=lambda p: (p["seen"], p["sure"]), reverse=True))
        if found:
            result.append(dict(**mark, **found, street=road["name"], edge=road["id"]))
    print(attempted, "tested markings,", len(result), "unsupported in repeated views")
    write(WORK / "absence.json", dict(v=1, items=result))


if __name__ == "__main__":
    run()
