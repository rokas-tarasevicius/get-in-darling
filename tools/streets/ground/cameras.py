"""Pick recent, overlapping 360 views. Fetch in bounded batches, save no signed addresses."""
import argparse
import gzip
import json
import math
import os
import shutil
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from functools import lru_cache

import cv2
import numpy as np
from scipy.spatial import cKDTree

from source import ROOT, WORK, SOHO, world, write, graph, download
from survey import Roads, priority

cv2.setNumThreads(1)
CACHE = WORK / "cc-by-sa" / "cameras"


def catalogue():
    shared = ROOT / "photos/catalog.npy"
    if shared.exists():
        data = np.load(shared, mmap_mode="r")
        a = data[data["pano"]]
        return [(str(r["id"]), float(r["x"]), float(r["z"]), int(r["time"])) for r in a]
    import ijson
    with gzip.open(ROOT / "mly_zone1.json.gz") as f:
        rows = [(str(p["id"]), p["lon"], p["lat"], p["captured_at"]) for p in ijson.items(f, "item", use_float=True) if p.get("is_pano")]
    x, z = world([p[1] for p in rows], [p[2] for p in rows])
    return [(p[0], float(x[i]), float(z[i]), p[3]) for i, p in enumerate(rows)]


def select():
    shots = sorted(catalogue(), key=lambda p: (-p[3], p[0]))
    pts = np.array([s[1:3] for s in shots])
    roads = Roads()
    ids, dist, _, _ = roads.nearest(pts)
    # Thin repeated passes only after sorting by date, leave overlap between neighbours.
    tree = cKDTree(pts)
    taken = set()
    work = []
    for k, (uid, x, z, date) in enumerate(shots):
        rd = roads.info[ids[k]]
        if k in taken or dist[k] > rd["width"]/2 + 3:
            continue
        taken.update(tree.query_ball_point(pts[k], 2.4))
        work.append(dict(id=uid, x=round(x, 2), z=round(z, 2), date=date, street=rd["name"], priority=priority(x, z, rd)))
    work.sort(key=lambda p: (p["priority"], p["street"] != "Old Compton Street", int(p["z"]//256), int(p["x"]//256), -p["date"]))
    write(WORK / "work.json", work)
    print("Cameras by priority", [sum(p["priority"] == i for p in work) for i in (1, 2, 3, 4)], flush=True)


def pose(m):
    lon, lat = m["computed_geometry"]["coordinates"]
    x, z = world(lon, lat)
    angle = math.radians((lon+2)*math.sin(math.radians(lat)))
    c, s = math.cos(angle), math.sin(angle)
    # grid east/up/south to true east/north/up, then to camera right/down/forward
    rotation = cv2.Rodrigues(np.asarray(m["computed_rotation"], dtype=float))[0] @ np.array([[c, 0, -s], [-s, 0, -c], [0, 1, 0]])
    return dict(x=round(float(x), 3), z=round(float(z), 3), h=2.3, R=rotation.round(9).tolist(), sure=.25,
                sequence=m["sequence"], id=m["id"], seen=datetime.fromtimestamp(m["captured_at"]/1000, timezone.utc).date().isoformat())


@lru_cache(maxsize=32)
def sequence_poses(path, modified):
    return json.loads(path.read_text())["poses"]


def registered(p):
    path = ROOT / "poses" / (p["sequence"] + ".json")
    if path.exists():
        m = sequence_poses(path, path.stat().st_mtime_ns).get(p["id"])
        if m and m["sure"] >= .4 and 1.1 <= m["h"] <= 3.8:
            return {**p, **{k: m[k] for k in ("x", "z", "h", "R", "sure")}}
    return p


def fetch_one(m):
    if not m.get("computed_rotation") or m.get("camera_type") not in ("spherical", "equirectangular"):
        return False
    if not m.get("computed_geometry") or not m.get("sequence"):
        return False
    p = pose(m)
    uid = p["id"]
    try:
        folder = os.environ.get("BL_PANO_CACHE")
        photo = Path(folder) / (uid + ".jpg") if folder else None
        data = photo.read_bytes() if photo and photo.is_file() else download(m["thumb_2048_url"])
        image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if image is None or abs(image.shape[1]/image.shape[0]-2) > .03:
            return False
        # Keep only rays below the horizon, plus 15 degrees to allow for camera roll.
        p["height"], p["width"] = image.shape[:2]
        p["row"] = int(p["height"]*.41)
        tmp = CACHE / (uid+".tmp.jpg")
        if not cv2.imwrite(str(tmp), image[p["row"]:], [cv2.IMWRITE_JPEG_QUALITY, 92]):
            raise RuntimeError("Could not save camera crop")
        tmp.replace(CACHE / (uid+".jpg"))
        write(CACHE / (uid+".json"), p)
        return True
    except (KeyError, RuntimeError, cv2.error):
        return False


def fetch(work, workers=4):
    CACHE.mkdir(parents=True, exist_ok=True)
    missing = [p["id"] for p in work if not all((CACHE / (p["id"]+ext)).is_file() for ext in (".json", ".jpg"))]
    ok = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for start in range(0, len(missing), 30):
            if shutil.disk_usage(WORK).free < 24e9:
                raise RuntimeError("Low disk space, stopped between batches")
            try:
                data = graph(missing[start:start+30], "id,computed_geometry,computed_rotation,camera_type,sequence,captured_at,thumb_2048_url")
            except RuntimeError:
                continue
            ok += sum(pool.map(fetch_one, [v for v in data.values() if isinstance(v, dict)]))
            if start % 300 == 0:
                print("Fetched", ok, "of", min(start+30, len(missing)), "attempted,", len(missing), "in queue", flush=True)
    print("New panoramas", ok, "unavailable", len(missing)-ok, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--through", type=int, default=4)
    parser.add_argument("--limit", type=int)
    parser.add_argument("--workers", type=int, choices=range(1, 7), default=4)
    args = parser.parse_args()
    if args.refresh or not (WORK / "work.json").exists():
        select()
    entries = json.loads((WORK / "work.json").read_text())
    fetch([p for p in entries if p["priority"] <= args.through][:args.limit], args.workers)
