"""Index archive leads for the city streets that have no delivered photo folder at all."""
import argparse
from collections import Counter, defaultdict
import fcntl
from pathlib import Path
import shutil

import requests

from archives import commons, geograph, match
from boards import rows
from cache import load, save
from hand import claims, snapshot


def undelivered(root):
    taken = claims(snapshot(root/"read"))
    folders = {}
    for path in (root/"photos").glob("*_*/*/meta.json"):
        try:
            f = load(path)
            folders[f["key"]] = f["a"], f["b"], f["edges"]
        except (FileNotFoundError, KeyError, ValueError):
            continue
    for f in rows(root/"photos/fronts.json"):
        if folders.get(f["key"]) == (f["a"], f["b"], f["edges"]):
            continue
        if not any((f["building"], e) in taken for e in f["edges"]):
            yield {k:f[k] for k in ("a", "b", "key", "priority", "tile")}


def cells(wall, step, margin):
    (x,z),(u,v) = wall["a"], wall["b"]
    for i in range(int((min(x,u)-margin)//step), int((max(x,u)+margin)//step)+1):
        for j in range(int((min(z,v)-margin)//step), int((max(z,v)+margin)//step)+1):
            yield (i,j)


def leads(root, priority=4):
    folder = root/"read/archives"
    dest = folder/"uncovered"
    dest.mkdir(parents=True, exist_ok=True)
    geo = geograph(folder/"geograph.json")
    groups = defaultdict(list)
    for f in undelivered(root):
        if f["priority"] <= priority:
            groups[f["tile"]].append(f)
    order = sorted(groups, key=lambda t: (min(f["priority"] for f in groups[t]), t))
    total = sum(map(len, groups.values()))
    counts = Counter()
    failed = set()
    def progress():
        save(dest/"index.json", dict(total=total, tiles=order, counts=dict(counts), retry=sorted(failed)))
        print(total, "undelivered walls,", dict(counts), len(failed), "cells to retry", flush=True)
    # Make local leads available before the slower, rate-limited Commons queries. Reuse a
    # finished search only when the two ends of the wall still match the city index.
    for tile in order:
        if (dest/"stop").exists():
            return
        path = dest/(tile+".json")
        previous = load(path) if path.exists() else {}
        data = {}
        for f in groups[tile]:
            key = f["key"]
            old = previous.get(key)
            if old and old["a"] == f["a"] and old["b"] == f["b"] and old["commons"] == "searched":
                data[key] = old
            else:
                local = (r for cell in cells(f,100,65) for r in geo.get(cell, ()))
                hits = match(f, local, ())
                data[key] = dict(a=f["a"], b=f["b"], status="unverified" if hits else "pending",
                                 geograph="searched", commons="pending", candidates=hits)
            counts["geograph"] += 1
            counts["withGeograph"] += any(c["source"] == "geograph" for c in data[key]["candidates"])
        save(path, data)
    progress()
    for tile in order:
        path = dest/(tile+".json")
        data = load(path)
        todo = defaultdict(list)
        for f in groups[tile]:
            row = data[f["key"]]
            if row["commons"] == "searched":
                counts["commons"] += 1
                counts[row["status"]] += 1
                continue
            for cell in cells(f,200,30):
                todo[cell].append(f["key"])
        possible = defaultdict(dict)
        incomplete = set()
        for cell, keys in sorted(todo.items()):
            if (dest/"stop").exists() or shutil.disk_usage(root).free < 20*1024**3:
                progress()
                return
            if cell not in failed:
                try:
                    wiki = commons(folder/"commons", *cell)
                except (KeyError, ValueError, requests.RequestException):
                    failed.add(cell)
            if cell in failed:
                incomplete.update(keys)
            else:
                for key in keys:
                    possible[key].update((r["id"], r) for r in wiki)
        for key, row in data.items():
            if row["commons"] == "searched":
                continue
            row["candidates"].extend(match(row, (), possible[key].values()))
            row["commons"] = "retry" if key in incomplete else "searched"
            row["status"] = "unverified" if row["candidates"] else "pending" if key in incomplete else "generator"
            counts["retry" if key in incomplete else "commons"] += 1
            counts[row["status"]] += 1
        save(path, data)
        if todo:
            progress()
    progress()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--priority", type=int, default=4)
    args = parser.parse_args()
    folder = args.root/"read/archives/uncovered"
    folder.mkdir(parents=True, exist_ok=True)
    with (folder/"search.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        leads(args.root, args.priority)
