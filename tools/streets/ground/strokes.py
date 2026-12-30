"""Trace visible paint on the private north-up mosaic for review. Never writes to the map."""
from collections import Counter
import json
import math

import cv2
import numpy as np
from scipy.spatial import cKDTree

from mosaic import OUT, PPM, SIZE
from source import WORK, write


def masks(patch):
    """Require local contrast over the observed background, not over holes in the mosaic."""
    blue, green, red, support = np.moveaxis(patch.astype(np.int16), 2, 0)
    grey = cv2.cvtColor(patch, cv2.COLOR_BGRA2GRAY)
    valid = (support > 0).astype(np.float32)
    window = (21, 21)
    weight = cv2.blur(valid, window)
    mean = cv2.blur(grey * valid, window) / np.maximum(weight, .01)
    usable = (valid > 0) & (weight > .52)
    light = (grey > 98) & (grey > mean+30)
    yellow = (red > 95) & (green > blue+11) & (red > blue+19) & (green > .65*red) & (grey > mean+18)
    crimson = (red > 90) & (red > green*1.42) & (red > blue*1.38)
    white = light & (np.maximum.reduce([red, green, blue])-np.minimum.reduce([red, green, blue]) < 36)
    for colour, mask in (("yellow", yellow), ("red", crimson), ("white", white & ~yellow)):
        # Reconnect a one-pixel crack. Do not join the two stripes of a double yellow.
        kernel = np.ones((2, 2), np.uint8)
        expanded = cv2.dilate((usable & mask).astype(np.uint8), kernel, anchor=(0, 0))
        cleaned = cv2.erode(expanded, kernel, anchor=(1, 1))
        yield colour, cleaned & (valid > 0)


def traces(patch, origin):
    for colour, binary in masks(patch):
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for contour in contours:
            (x, y), (w, h), degrees = cv2.minAreaRect(contour)
            width, length = min(w, h)+1, max(w, h)+1
            if length < .28*PPM or width < 1.5 or cv2.contourArea(contour) < 7:
                continue
            angle = math.radians(degrees + (90 if h > w else 0))
            along = np.array([math.cos(angle), math.sin(angle)])
            # Keep polygons for lettering, symbols, turns and joined strokes.
            corners = cv2.approxPolyDP(contour, 1.1, True).reshape(-1, 2)
            if len(corners) < 3:
                continue
            pos = origin + (np.array([x, y])+.5)/PPM
            shape = dict(colour=colour, centre=np.round(pos, 2).tolist(),
                         outline=np.round(origin+(corners+.5)/PPM, 2).tolist())
            if width < .48*PPM and length >= 3*width and cv2.contourArea(contour) >= w*h*.52:
                offset = along*(length-1)/(2*PPM)
                shape.update(pts=np.round([pos-offset, pos+offset], 2).tolist(), width=round(width/PPM, 2))
            yield shape


def index_points():
    folder = WORK / "corrections"
    poses = {p["id"]: p for f in (folder/"aligned").glob("*.json") for p in json.loads(f.read_text())["items"]}
    points = [{**p, **poses.get(p["id"], {})} for f in sorted((folder/"survey").glob("*.json"))
              for p in json.loads(f.read_text())["items"] if p["kind"] == "mark"]
    return points, cKDTree(np.array([[p["x"], p["z"]] for p in points]).reshape(-1, 2))


def run():
    points, nearby = index_points()
    latest = max((f.stat().st_mtime_ns for group in ("aligned", "survey")
                  for f in (WORK / "corrections" / group).glob("*.json")), default=0)
    counts = Counter()
    for folder in sorted(p for p in OUT.iterdir() if p.is_dir()):
        cells = sorted(folder.glob("*.json"))
        dest = WORK / "paint-traces" / (folder.name+".json")
        if dest.exists() and max(latest, max((f.stat().st_mtime_ns for f in cells), default=0)) < dest.stat().st_mtime_ns:
            continue
        items = []
        for cell in cells:
            meta = json.loads(cell.read_text())
            if meta["coverage"] < .05:
                continue
            patch = cv2.imread(str(cell.with_suffix(".png")), cv2.IMREAD_UNCHANGED)
            if patch is None or patch.shape != (SIZE, SIZE, 4):
                raise ValueError("Invalid ground patch at "+cell.stem)
            shapes = list(traces(patch, np.array([meta["x"], meta["z"]])))
            if not shapes:
                continue
            for shape in shapes:
                counts[shape["colour"]] += 1
                counts["straight"] += int("pts" in shape)
            # A map feature labels a neighbourhood, never an individual glyph or line.
            centres = cKDTree([shape["centre"] for shape in shapes])
            labels = []
            for k in sorted(nearby.query_ball_point([meta["x"]+8, meta["z"]+8], 14)):
                p = points[k]
                hits = sorted(centres.query_ball_point([p["x"], p["z"]], 1.7))
                if hits:
                    labels.append(dict(id=p["id"], value=p["value"], heading=p["heading"], shapes=hits))
            counts["nearby detections"] += len(labels)
            items.append(dict(cell=cell.stem, registered=sum(p["sure"] >= .5 for p in meta["pictures"]),
                              shapes=shapes, labels=labels))
        write(dest, dict(v=1, tile=folder.name, items=items))
    print("New paint observations", dict(counts), flush=True)


if __name__ == "__main__":
    run()
