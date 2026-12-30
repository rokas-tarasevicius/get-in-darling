"""Bring a map feature into register *only* through photos that detected it."""
import argparse
from collections import Counter
import json
import math
from functools import lru_cache

import numpy as np

from cameras import CACHE, pose
from source import ROOT, WORK, graph, write


@lru_cache(maxsize=80)
def poses(seq):
    file = ROOT / "poses" / (seq + ".json")
    return json.loads(file.read_text())["poses"] if file.is_file() else {}


def corrections():
    result = {}
    def add(m):
        uid = str(m["id"])
        new = poses(m["sequence"]).get(uid)
        if not new or new["sure"] < .4 or uid in result:
            return
        old = m if "R" in m else pose(m)
        rot = np.asarray(new["R"]).T @ np.asarray(old["R"])
        yaw = math.atan2(rot[2, 0]-rot[0, 2], rot[0, 0]+rot[2, 2])
        if abs(yaw) < .25 and math.hypot(new["x"]-old["x"], new["z"]-old["z"]) < 5:
            result[uid] = old["x"], old["z"], new["x"], new["z"], yaw, new["sure"]
    for path in sorted((ROOT / "register/meta").glob("pano*/*.json")):
        for m in json.loads(path.read_text()):
            if m.get("computed_rotation") and m.get("computed_geometry"):
                add(m)
    for path in CACHE.glob("*.json"):
        if path.stem not in result:
            add(json.loads(path.read_text()))
    return result


def fit(p, shots, pairs):
    x, z = p.get("raw", (p["x"], p["z"]))
    estimates = []
    for uid in sorted(set(shots) & pairs.keys()):
        a, b, c, d, yaw, sure = pairs[uid]
        dx, dz = x-a, z-b
        if math.hypot(dx, dz) > 22:
            continue
        u = c + math.cos(yaw)*dx - math.sin(yaw)*dz
        v = d + math.sin(yaw)*dx + math.cos(yaw)*dz
        estimates.append((u, v, yaw, sure))
    if len(estimates) < 2:
        return None
    obs = np.array(estimates)
    dev = np.linalg.norm(obs[:, :2]-np.median(obs[:, :2], axis=0), axis=1)
    good = obs[dev < .72]
    if len(good) < max(2, .6*len(obs)):
        return None
    u, v, turn, sure = np.median(good, axis=0)
    output = dict(id=p["id"], x=round(float(u), 2), z=round(float(v), 2),
                  views=len(good), sure=round(float(sure), 3))
    if "heading" in p and p["kind"] == "sign-post" and p["value"] != "object--traffic-sign--information-parking":
        output["heading"] = round(float(p["heading"]+turn) % math.tau, 4)
    return output


def run(through):
    pairs = corrections()
    print(len(pairs), "well-registered photos", flush=True)
    cache = WORK / "contributors"
    target = WORK / "corrections"
    result = Counter()
    files = sorted((target / "survey").glob("*.json"), key=lambda f: (f.stem != "-2_-4", f.stem))
    for file in files:
        tile = json.loads(file.read_text())
        rows = [p for p in tile["items"] if p["priority"] <= through and p["kind"] != "tree"]
        if not rows:
            continue
        dest = cache / file.name
        found = json.loads(dest.read_text()) if dest.is_file() else {}
        missing = [p["id"] for p in rows if p["id"] not in found]
        for offset in range(0, len(missing), 30):
            try:
                data = graph(missing[offset:offset+30], "id,images")
                for uid, v in data.items():
                    if isinstance(v, dict) and "images" in v:
                        found[uid] = [str(t["id"]) for t in v["images"]["data"]]
            except RuntimeError:
                result["failed batches"] += 1
        write(dest, found)
        items = []
        for row in rows:
            adjusted = fit(row, found.get(row["id"], ()), pairs)
            if adjusted:
                items.append(adjusted)
                result[row["kind"]] += 1
        write(target / "aligned" / file.name, dict(v=1, tile=file.stem, items=items))
        print(file.stem, len(items), "of", len(rows), flush=True)
    print(result)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--through", type=int, default=4)
    run(parser.parse_args().through)
