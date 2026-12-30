"""Refresh priority in cached metadata after the fare or road graph changes. No image reads."""
from collections import Counter
import json

import numpy as np

from source import WORK, write
from survey import Roads, priority


def refresh(items, roads):
    if not items:
        return 0
    coords = np.array([p.get("raw", (p["x"], p["z"])) for p in items])
    ids, *_ = roads.nearest(coords)
    changed = 0
    for p, xy, k in zip(items, coords, ids):
        road = roads.info[k]
        value = priority(*xy, road)
        if p["priority"] != value:
            p["priority"] = value
            changed += 1
    return changed


def run():
    roads = Roads()
    file = WORK / "work.json"
    work = json.loads(file.read_text())
    changed = refresh(work, roads)
    if changed:
        work.sort(key=lambda p: p["priority"])  # stable within each existing cohort
        write(file, work)
    print(changed, "camera priority changes", Counter(p["priority"] for p in work))
    files = sorted((WORK / "corrections/survey").glob("*.json"))
    documents = [json.loads(f.read_text()) for f in files]
    previous = [[p["priority"] for p in doc["items"]] for doc in documents]
    changed = refresh([p for doc in documents for p in doc["items"]], roads)
    for f, doc, before in zip(files, documents, previous):
        if before != [p["priority"] for p in doc["items"]]:
            write(f, doc)
    print(changed, "survey priority changes")


if __name__ == "__main__":
    run()
