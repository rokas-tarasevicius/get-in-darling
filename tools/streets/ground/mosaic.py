"""North-up orthophoto, 4 cm cells. A pixel must agree in two different photographs."""
import argparse
from collections import defaultdict
from functools import lru_cache
import json
import math
from pathlib import Path
import shutil

import cv2
import numpy as np

from cameras import CACHE, registered
from source import WORK, write

PPM = 25
SIDE = 16
SIZE = SIDE * PPM
HALF = SIZE//2
OUT = WORK / "cc-by-sa" / "floor"
MASKS = WORK / "cc-by-sa" / "masks"
Z, X = np.mgrid[-HALF:HALF, -HALF:HALF].astype(np.float32)
X, Z = (X+.5)/PPM, (Z+.5)/PPM
DIST = cv2.magnitude(X, Z)
RING = (DIST >= 1.65) & (DIST < 7.95)


def project(p, x, z, height=0):
    """World XZ offsets on a horizontal plane. Coordinates address pixel centres."""
    r = np.asarray(p["R"], np.float32)
    right, down, front = [a*x+b*(height-p["h"])+c*z for a, b, c in r]
    # Phase in [0,2 pi), wrapping across the back of the panorama.
    u = cv2.phase(-front, -right)*(p["width"]/math.tau)-.5
    v = cv2.phase(-down, cv2.magnitude(right, front))*(p["height"]/math.pi)-.5-p["row"]
    return u, v


@lru_cache(maxsize=96)
def flat(uid):
    p = registered(json.loads((CACHE / (uid+".json")).read_text()))
    image = cv2.imread(str(CACHE / (uid+".jpg")))
    if image is None:
        return None
    cx, cz = round(p["x"]*PPM), round(p["z"]*PPM)
    u, v = project(p, X+(cx/PPM-p["x"]), Z+(cz/PPM-p["z"]))
    valid = RING & (v >= 1) & (v < image.shape[0]-1)
    file = MASKS / (uid+".png")
    if file.exists():
        blocked = cv2.imread(str(file), cv2.IMREAD_GRAYSCALE)
        if blocked is None or blocked.shape != image.shape[:2]:
            raise ValueError("Invalid panorama obstruction mask")
        valid &= cv2.remap(blocked, u, v, cv2.INTER_NEAREST, borderMode=cv2.BORDER_WRAP) == 0
    rgb = cv2.remap(image, u, v, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    # Low camera angles are very oblique. Penalise distant pixels and raw GPS poses.
    cost = np.where(valid, DIST*3 + 8*(1-p["sure"]), 255).astype(np.uint8)
    return cx-HALF, cz-HALF, rgb, cost, p


def compose(i, j, ids):
    # Keep the four best angles on each pixel. Use the sharpest member of the
    # agreeing pair, so we never average yellow lines across shifted images.
    rgb = np.zeros((4, SIZE, SIZE, 3), np.uint8)
    cost = np.full((4, SIZE, SIZE), 255, np.uint8)
    photos = []
    for uid in ids:
        data = flat(uid)
        if data is None:
            continue
        x, z, pic, quality, p = data
        x, z = x-i*SIZE, z-j*SIZE
        if max(abs(x), abs(z)) >= SIZE:
            continue
        a, b, c, d = max(x, 0), max(z, 0), min(SIZE, SIZE+x), min(SIZE, SIZE+z)
        value = quality[b-z:d-z, a-x:c-x].copy()
        colour = pic[b-z:d-z, a-x:c-x].copy()
        photos.append(dict(id=uid, seen=p["seen"], x=p["x"], z=p["z"], h=p["h"], sure=p["sure"]))
        for k in range(4):
            Q, C = cost[k, b:d, a:c], rgb[k, b:d, a:c]
            better = cv2.compare(value, Q, cv2.CMP_LT)
            if not cv2.countNonZero(better):
                continue
            v, t = value.copy(), colour.copy()
            cv2.copyTo(Q, better, value)
            cv2.copyTo(C, better, colour)
            cv2.copyTo(v, better, Q)
            cv2.copyTo(t, better, C)
    best = np.full((SIZE, SIZE), 255, np.uint8)
    clean = np.zeros((SIZE, SIZE, 3), np.uint8)
    support = np.zeros_like(best)
    blur = [cv2.GaussianBlur(c, (5, 5), 1.1) for c in rgb]
    for k in range(3):
        for l in range(k+1, 4):
            dif = cv2.absdiff(blur[k], blur[l])
            delta = cv2.max(cv2.max(dif[:, :, 0], dif[:, :, 1]), dif[:, :, 2])
            score = cv2.add(delta, cv2.addWeighted(cost[k], .6, cost[l], .4, 0))
            win = (cost[l] < 255) & (delta < 34) & (score < best)
            cv2.copyTo(rgb[k], win.astype(np.uint8), clean)
            cv2.copyTo(score, win.astype(np.uint8), best)
            support += ((cost[l] < 255) & (delta < 26)).astype(np.uint8)
    # Remove small isolated fragments of passing objects. Unseen stays black.
    mask = cv2.morphologyEx((best < 255).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    clean[mask == 0] = 0
    return clean, support*mask, photos


def chips(work, through):
    jobs = defaultdict(list)
    for entry in work:
        if entry["priority"] > through:
            continue
        uid = entry["id"]
        if not (CACHE / (uid+".json")).exists():
            continue
        p = registered(json.loads((CACHE / (uid+".json")).read_text()))
        for i in range(math.floor((p["x"]-8)/SIDE), math.floor((p["x"]+8)/SIDE)+1):
            for j in range(math.floor((p["z"]-8)/SIDE), math.floor((p["z"]+8)/SIDE)+1):
                jobs[i, j].append(uid)
    return jobs


def produce(jobs, refresh=False):
    made = 0
    for (i, j), ids in jobs.items():
        if len(ids) < 2:
            continue
        path = OUT / f"{i//16}_{j//16}" / f"{i}_{j}.json"
        if not refresh and path.exists():
            old = json.loads(path.read_text())
            if old["ids"] == ids and all(p["sure"] >= .4 for p in old["pictures"]) and not any(
                    file.exists() and file.stat().st_mtime_ns > path.stat().st_mtime_ns
                    for file in (MASKS / (uid+".png") for uid in ids)):
                continue
        if made % 100 == 0 and shutil.disk_usage(WORK).free < 23e9:
            raise RuntimeError("Low disk space, stopped before another patch")
        img, confidence, photos = compose(i, j, ids)
        path.parent.mkdir(exist_ok=True, parents=True)
        if not cv2.imwrite(str(path.with_suffix(".png")), np.dstack([img, confidence]), [cv2.IMWRITE_PNG_COMPRESSION, 1]):
            raise RuntimeError("Could not write patch")
        write(path, dict(v=1, x=i*SIDE, z=j*SIDE, ppm=PPM, ids=ids, pictures=photos,
                         coverage=round(float(np.count_nonzero(confidence))/SIZE**2, 4)))
        made += 1
        if made % 100 == 0:
            print(made, "new patches", flush=True)
    print(made, "patches written", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--through", type=int, default=4)
    parser.add_argument("--street")
    args = parser.parse_args()
    work = json.loads((WORK / "work.json").read_text())
    if args.street:
        work = [p for p in work if p["street"] == args.street]
    produce(chips(work, args.through))
