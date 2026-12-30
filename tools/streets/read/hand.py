"""Read-only snapshots of the surveyors' tile.street.json files."""
from collections import defaultdict
from functools import lru_cache
import json
import os
import re

from cache import load, save

NAME = re.compile(r"(-?\d+_-?\d+)(?:\..+)?\.json")


def files(data):
    return sorted((p.stat().st_mtime_ns, p) for p in (data/"hand").glob("*.json") if NAME.fullmatch(p.name))


def snapshot(data):
    """Prefer the newest complete wall. A joined wall cannot safely be cut at a disputed edge."""
    return resolve(data,tuple(files(data)))


@lru_cache(maxsize=1)
def resolve(data, revision):
    tiles, owners, conflicts = defaultdict(list), {}, []
    sheets = []
    for _, path in revision:
        # Survey writers replace whole sheets atomically. Pair the contents with the time on
        # the open inode, even if another street updates the same filename while we read.
        with path.open("rb") as source:
            sheets.append((os.fstat(source.fileno()).st_mtime_ns, path, json.load(source)))
    for _, path, obj in sorted(sheets, reverse=True):
        tile = NAME.fullmatch(path.name)[1]
        if obj["v"] != 1 or obj["tile"] != tile:
            raise ValueError(f"Check hand file {path.name}")
        for f in obj["fronts"]:
            keys = [(f["building"], edge) for edge in f["edges"]]
            collisions = [key for key in keys if key in owners]
            if collisions:
                for building, edge in collisions:
                    conflicts.append(dict(building=building, edge=edge, winner=owners[building, edge],
                                          skipped=path.name))
                continue
            owners.update(dict.fromkeys(keys, path.name))
            for h in f["houses"]:
                for row in h["storeys"]:
                    if row.get("wall") is None:
                        row.pop("wall", None)
            tiles[tile].append(f)
    save(data/"hand-conflicts.json", conflicts)
    return dict(tiles)


def claims(tiles):
    return {(f["building"], e) for fronts in tiles.values() for f in fronts for e in f["edges"]}


def survey_pictures(root, tiles):
    """Credit the panorama set used for a street sheet when it contains a packed hand survey."""
    drawn = {(tile, f["building"], tuple(f["edges"])) for tile, fronts in tiles.items() for f in fronts}
    for path in sorted((root/"hand").glob("*/street.json")):
        sheet = load(path)
        if any((f["tile"], f["building"], tuple(f["edges"])) in drawn for f in sheet["fronts"]):
            for p in sheet["shots"]:
                yield dict(id=p["id"], owner=p.get("by", ""))
