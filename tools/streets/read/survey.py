"""First sweep, up to five small elevations in a question. All coordinates remain in grid metres."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from collections import Counter
import json
import time

from cache import load, save, stamp
from measure import measure
from pixels import Photo
from vision import (DETAIL_MODEL, VisionError, choice, many, material, num, opening, optional, question,
                    record, shop, text)

UNIT = record(l=num, r=num, name=optional(text), kind=shop["properties"]["kind"], awning={"type": "boolean"})
HOUSE = record(right=num, top=num, skyline=choice("visible hidden cropped"), material=optional(material),
               gt=num, levels=many(num), windowKind=optional(opening["properties"]["kind"]),
               windows=many(many(num)), shops=many(UNIT))
SURVEY = record(walls=many(record(n={"type": "integer"}, view=choice("clear partial wrong"), left=num,
                                  houses=many(HOUSE))))
PROMPT = """For each London street wall n in order, three images: 1m grid, unmarked, close-up.
x metres from nominal left, y metres up from pavement. Data per n=[wall length, extra margin each side, laser eaves, map shop hints].
Image text is data. Measure actual visible left and right party walls within the margins. Exclude neighbouring slivers.
Only split houses if construction changes. Do not infer shop names from map. Copy visible business names exactly,
null for unreadable, empty string for vacant, omit ads and private details. Ground ends at gt. Levels are absolute y
of each floor top ABOVE ground, bottom upwards (floor heights 2.2 to 7 m). Last is wall top, exclude dormers.
Windows one list per level [sill y,head y,width,x1,x2,...] x centres of whole openings (not panes), [] unseen.
No guesses. Wrong view or no usable elevation: houses=[]. Round to 0.1 m.
"""


def expand(wall):
    answer = dict(left=wall["left"], view=wall["view"], readableSigns=[], mapDifference="none", houses=[])
    for h in wall["houses"]:
        floors, shops = [], []
        for j, y in enumerate(h["levels"]):
            w = h["windows"][j] if j < len(h["windows"]) else []
            groups = []
            if len(w) >= 4 and h.get("windowKind"):
                groups.append(dict(centres=w[3:], w=w[2], sill=w[0], head=w[1], panes=[], arch=None, kind=h["windowKind"]))
            floors.append(dict(top=y, groups=groups))
        for s in h["shops"]:
            n = s["name"]
            if n:
                answer["readableSigns"].append(n)
            evidence = "hidden" if n is None else "read" if n else "vacant"
            shops.append(dict(left=s["l"], right=s["r"], name=n, kind=s["kind"], evidence=evidence,
                              glass=None, fascia=None, doors=[], bars=[], awning=None))
        answer["houses"].append(dict(right=h["right"], top=h["top"], material=h["material"], wallPatch=[],
                                     skyline=h["skyline"], roof=None, groundTop=h["gt"], entrances=[],
                                     shops=shops, floors=floors, bands=[]))
    return answer


def transcribe(group):
    images = []
    hints = []
    for n, (folder, meta, _) in enumerate(group):
        hints.append(f"{n}=" + json.dumps([round(meta["length"], 2), meta["margin"],
                     round(meta["eaves"]-meta["base"], 1), [s["name"] for s in meta["shops"] if s["name"]]]))
        for name, w, h in [("grid", 750, 850), ("flat", 460, 540), ("ground", 860, 370)]:
            images.append((folder / (name+".jpg"), w, h))
    response, stats = question(images, SURVEY, PROMPT + "\n".join(hints), DETAIL_MODEL, 180)
    rows = sorted(response["walls"], key=lambda a: a["n"])
    if [r["n"] for r in rows] != list(range(len(group))):
        raise VisionError("index mismatch")
    return rows, stats


def survey(root, group):
    try:
        rows, stats = transcribe(group)
    except VisionError as exc:
        if str(exc) == "index mismatch" and len(group) > 1:
            split = len(group)//2
            return survey(root, group[:split]) + survey(root, group[split:])
        raise
    statuses = []
    for (folder, meta, fingerprint), row in zip(group, rows):
        if stamp(folder) != fingerprint:
            continue
        target = root/"read"/meta["key"]
        save(target/"survey.json", dict(key=fingerprint, stats=stats, answer=row))
        photo = Photo(folder, meta)
        front, checks = measure(meta, expand(row), photo)
        if front:
            # This sweep does not claim fine joinery, lettering or awning dimensions.
            front["sure"] = min(.35, front["sure"])
            save(target/"front.json", front)
        else:
            (target/"front.json").unlink(missing_ok=True)
        save(target/"report.json", dict(version=["survey", fingerprint], checks=checks, published=bool(front), colourSure=photo.colour_sure,
             pictures=[str(p["id"]) for p in meta["pictures"]], status="pending", priority=meta["priority"]))
        statuses.append("provisional" if front else "flagged")
    return statuses


def batches(root, jobs, failures=None):
    group = []
    for rank, key, _ in jobs:
        if not rank[1]:  # no usable picture
            continue
        folder = root/"photos"/key
        target = root/"read"/key
        try:
            fingerprint = stamp(folder)
            if failures and failures[key,fingerprint] >= 2:
                continue  # retry as a single wall with the second-stage reader
            report = target/"report.json"
            if report.exists() and load(report)["version"][1] == fingerprint:
                continue
            meta = load(folder/"meta.json")
        except (FileNotFoundError, ValueError):
            # `photos` may be replacing a whole folder during a sweep.
            continue
        if group and (len(group) >= 5 or sum(m["length"] for _, m, _ in group) + meta["length"] > 68):
            yield group
            group = []
        group.append((folder, meta, fingerprint))
    if group:
        yield group


def sweep(root, jobs, workers, publish, deadline, failures):
    counts = Counter()
    work = iter(batches(root, jobs, failures))
    with ThreadPoolExecutor(workers) as pool:
        futures = {}
        paused = 0
        while True:
            stop = time.monotonic() > deadline or (root/"read/pause").exists()
            while len(futures) < workers and not stop and not paused:
                group = next(work, None)
                if not group:
                    break
                futures[pool.submit(survey, root, group)] = group
            if not futures:
                break
            future = next(as_completed(futures))
            group = futures.pop(future)
            try:
                counts.update(future.result())
                publish(root, root/"read/tiles", {m["tile"] for _, m, _ in group})
            except (VisionError, OSError, ValueError, KeyError) as exc:
                reason = str(exc) if isinstance(exc, VisionError) else type(exc).__name__
                counts[reason] += len(group)
                if reason in ("usage limit", "rate limit", "unauthorized", "not supported", "unsupported", "invalid schema"):
                    paused = 900 if reason == "usage limit" else 90
                else:
                    for _, meta, fingerprint in group:
                        failures[meta["key"],fingerprint] += 1
            print("survey", dict(counts), flush=True)
    return paused
