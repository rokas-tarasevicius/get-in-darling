"""Translate field notes (distance along the street, offset to the right) to world metres."""
import json
import math
from collections import defaultdict

import numpy as np

from source import WORK, write


def translate(r):
    a, b = np.array(r["a"]), np.array(r["b"])
    f = (b-a)/np.linalg.norm(b-a)
    n = np.array([-f[1], f[0]])
    heading = round(math.atan2(f[0], -f[1]), 4)
    def at(s, d):
        return np.round(a+s*f+d*n, 2).tolist()
    def kerb(s, side, extra=0):
        points = np.array(r["left" if side < 0 else "right"])
        return at(s, np.interp(s, points[:, 0], points[:, 1])+side*extra)
    def trace(start, end, side, extra=0):
        return [kerb(s, side, extra) for s in [start, *(s for s, _ in r["left" if side < 0 else "right"] if start < s < end), end]]

    materials, marks, props, details = [], [], [], []
    for start, end, side, kind, depth in r.get("paving", []):
        materials.append(dict(kind=kind, pts=trace(start, end, side, -.22)+trace(start, end, side, depth)[::-1]))
    for start, end, kind in r.get("road", []):
        materials.append(dict(kind=kind, pts=trace(start, end, -1)+trace(start, end, 1)[::-1]))
    for start, end, side in r.get("yellow", []):
        marks.append(dict(kind="double-yellow", pts=trace(start, end, side, -.29), width=.075))
    for start, end, side in r.get("clear", []):
        marks.append(dict(kind="clear-lines", pts=trace(start, end, side, -.29)))
    for start, end, side, depth, divisions in r.get("bays", []):
        line = [kerb(start, side, -.12), *trace(start, end, side, -depth), kerb(end, side, -.12)]
        marks.append(dict(kind="parking", pts=line, width=.075))
        for station in divisions:
            marks.append(dict(kind="edge", pts=[kerb(station, side, -depth), kerb(station, side, .45-depth)], width=.075))
    for kind, s, side, offset, model in r.get("furniture", []):
        x, z = kerb(s, side, offset)
        p = dict(kind=kind, x=x, z=z, heading=round(heading-side*math.pi/2, 4), reviewed=True)
        if kind == "lamp":
            p.update(model=model, height=5.57, variant=1)
        elif kind == "sign-post":
            p["value"] = "regulatory--"+model
            if model not in ("parking", "loading-only"):
                p["heading"] = heading if model == "no-entry" else heading-math.pi
        elif kind == "aboard":
            p.update(heading=heading, variant=model)
        elif isinstance(model, int):
            p["variant"] = model
        props.append(p)
    # Borough records already use world coordinates. Keep their inventory ids,
    # species, crown and trunk measurements with the photographs of the group.
    for tree in r.get("trees", []):
        props.append(dict(tree, kind="tree", reviewed=True))
    for kind, start, end, side, offset, height, variant in r.get("barriers", []):
        a0, b0 = np.array(kerb(start, side, offset)), np.array(kerb(end, side, offset))
        x, z = np.round((a0+b0)/2, 2)
        dx, dz = b0-a0
        props.append(dict(kind=kind, x=x, z=z, length=round(math.hypot(dx,dz), 2), height=height,
                          heading=round(math.atan2(dx,-dz)-side*math.pi/2, 4), variant=variant, reviewed=True))
    for s, side, count in r.get("blips", []):
        for k in range(count):
            station = s+(k-(count-1)/2)*.18
            details.append(dict(kind="blip", pts=[kerb(station, side, -.04), kerb(station, side, .28)]))
    for s, d in r.get("cycle", []):
        details.append(dict(kind="cycle-symbol", pts=[at(s+.9, d), at(s-.9, d)]))
    for s, d, direction, *turn in r.get("arrows", []):
        marks.append(dict(kind="arrow", pts=[at(s-2*direction, d), at(s+2*direction, d)], width=1, text=turn[0] if turn else "S"))
    for s, d, direction in r.get("slow", []):
        marks.append(dict(kind="text", pts=[at(s-direction, d), at(s+direction, d)], width=1.6, text="SLOW"))
    for kind, s, d, direction, length, width in r.get("stencils", []):
        details.append(dict(kind=kind, pts=[at(s-length*direction/2, d), at(s+length*direction/2, d)], width=width))
    for word, s, d, direction, length, width in r.get("words", []):
        details.append(dict(kind="lettering", text=word, width=width,
                            pts=[at(s-width*direction/2, d), at(s+width*direction/2, d)], length=length))
    for word, s, d, direction, length, width in r.get("across", []):
        details.append(dict(kind="instruction", text=word, width=width,
                            pts=[at(s-length*direction/2, d), at(s+length*direction/2, d)]))
    for kind, points, width in r.get("strokes", []):
        marks.append(dict(kind=kind, pts=[at(s, d) for s, d in points], width=width))
    for kind, s, d, w, length in r.get("details", []):
        details.append(dict(kind=kind, pts=[at(s-length/2, d), at(s+length/2, d)], width=w))
    corridor = dict(name=r["name"], seen=r["seen"], images=r["images"], props=props, details=details,
                    pts=trace(r["left"][0][0], r["left"][-1][0], -1, 2)+trace(r["right"][0][0], r["right"][-1][0], 1, 2)[::-1],
                    removeMarks=r.get("removeMarks", []), removeText=r.get("removeText", []), removeProps=r.get("removeProps", []))
    if r.get("absentTrees"):
        corridor["absentTrees"] = r["absentTrees"]
    return {"materials": materials, "marks": marks, "reviewed": [corridor]}


def run(work=WORK):
    groups = defaultdict(list)
    folder = work / "reviews"
    if not folder.is_dir():
        raise FileNotFoundError("Missing field notes folder")
    for file in sorted(folder.glob("*.json")):
        for kind, rows in translate(json.loads(file.read_text())).items():
            for p in rows:
                i, j = np.floor(np.mean(p["pts"], axis=0)/256).astype(int)
                groups[kind, f"{i}_{j}"].append(p)
    # Only remove files previously issued by this tool, e.g. after moving a survey
    # over a tile boundary. An external editor may own neighbouring corrections.
    outputs = work / "reviewed-files.json"
    previous = json.loads(outputs.read_text()) if outputs.exists() else []
    for (kind, tile), rows in groups.items():
        write(work / "corrections" / kind / f"{tile}.json", dict(v=1, tile=tile, items=rows))
        print(tile, len(rows), kind)
    for kind, tile in previous:
        if (kind, tile) not in groups and kind in ("reviewed", "materials", "marks"):
            i, j = map(int, tile.split("_"))
            (work / "corrections" / kind / f"{i}_{j}.json").unlink(missing_ok=True)
    write(outputs, sorted(groups))


if __name__ == "__main__":
    run()
