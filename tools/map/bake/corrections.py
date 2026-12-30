"""Reapply measured street edits to the original caches. Never move a wall twice."""
from __future__ import annotations

from collections import defaultdict
import hashlib
import json
import math
import os
import pickle
from pathlib import Path

import numpy as np
import shapely
from shapely import LineString, Point, Polygon, STRtree

from .common import OUT, TILE, WORK, load, save

OBSERVATIONS = ("survey", "aligned", "canopy", "reviewed", "cleared")
KERB_LINES = {"single-yellow", "double-yellow", "single-red", "double-red"}
MATERIAL = {"paving": "pavement", "concrete": "concrete", "brick": "pavement", "york-stone": "pavement",
            "plaza": "plaza", "grass": "grass", "gravel": "gravel", "setts": "setts", "pedestrian-setts": "pedestrian-setts",
            "cycle": "cycle", "bus": "bus", "asphalt": "road", "footway-asphalt": "yard"}


def items(file):
    doc = json.loads(file.read_text())
    if doc.get("v") != 1 or not isinstance(doc.get("items"), list):
        raise ValueError(f"Expected v1 corrections in {file.name}")
    if file.stem != "outlines" and doc.get("tile") != file.stem:
        raise ValueError(f"Tile does not match {file.name}")
    return doc["items"]


def track(index, edit, bounds, pad=16):
    """Record influence on *every* square, including shoulders, neighbours and old locations."""
    x0, z0, x1, z1 = bounds
    code = hashlib.sha256(json.dumps(edit, sort_keys=True, allow_nan=False).encode()).digest()
    for j in range(math.floor((z0 - pad) / TILE), math.floor((z1 + pad) / TILE) + 1):
        for i in range(math.floor((x0 - pad) / TILE), math.floor((x1 + pad) / TILE) + 1):
            index[i, j].append(code)


def move_wall(b, edit, terrain, plates):
    """Move connected front edges as one. Keep the edge numbering used by the photographs."""
    ring = b["ring"]
    ids = np.asarray(edit["edges"])
    if ids.ndim != 1 or not len(ids) or ids.dtype.kind not in "iu" or np.any(ids < 0) or np.any(ids >= len(ring)):
        raise ValueError(f"Unknown front on {b['bid']}")
    step = np.roll(ring, -1, axis=0) - ring
    lengths = np.hypot(*step.T)
    inward = np.column_stack((step[:, 1], -step[:, 0])) / lengths[:, None]
    amount = float(edit["setback"])
    if not math.isfinite(amount): raise ValueError("Non-finite setback")
    # Each moved corner stays on its return wall, unless the return runs
    # nearly parallel to the front. In that case translate the corner.
    new = ring.copy()
    for k in np.unique(np.r_[ids, (ids + 1) % len(ring)]):
        prev = (k - 1) % len(ring)
        rows = inward[[prev, k]]
        rhs = np.array([prev in ids, k in ids], float) * amount
        if abs(np.linalg.det(rows)) > 0.4:
            new[k] += np.linalg.solve(rows, rhs)
        else:
            new[k] += rows[0 if prev in ids else 1] * amount
    poly = Polygon(new, b["holes"])
    delta = np.roll(new, -1, axis=0) - new
    size = np.hypot(*delta.T)
    if not poly.is_valid or poly.area < 1 or (np.sum(delta * step, axis=1) <= 0).any():
        raise ValueError(f"Setback would fold building {b['bid']}")
    outside = np.column_stack((-delta[:, 1], delta[:, 0])) / size[:, None]
    for plate in plates:
        point = Point(plate["x"], plate["z"])
        if b["poly"].distance(point) > 0.35: continue
        k = min(ids, key=lambda i: LineString([ring[i], ring[(i + 1) % len(ring)]]).distance(point))
        if LineString([ring[k], ring[(k + 1) % len(ring)]]).distance(point) > 0.35: continue
        a = float(np.clip((np.asarray(point.coords[0]) - ring[k]) @ step[k] / lengths[k] ** 2, 0, 1))
        x, z = new[k] + a * delta[k] + 0.05 * outside[k]
        plate.update(x=float(x), z=float(z), y=float(terrain(x, z)) + 2.7)
    for shop in b["shops"]:
        k = shop["edge"]
        scale = size[k] / lengths[k]
        shop["frm"] *= scale
        shop["to"] *= scale
    origin = b["poly"].representative_point()
    b.setdefault("tile", (math.floor(origin.x / TILE), math.floor(origin.y / TILE)))
    x, z = (new + delta / 2 + 0.8 * outside).T
    fronts = (b["edges"] == 0) & (size >= 2.5)
    if fronts.any() and b["base"] <= b["ground"] + 1.5:
        base = min(float(terrain(x[fronts], z[fronts]).min()) + 0.12, b["eaves"] - 0.4)
        bisector = outside + np.roll(outside, 1, axis=0)
        bisector /= np.maximum(np.hypot(*bisector.T), 0.35)[:, None]
        b.update(foot=terrain(*(new + 0.6 * bisector).T) + 0.12, base=base)
    b.update(poly=poly, ring=new, len=size)


def paint(street, edits, terrain, index):
    """Clip only the observed span, including lines whose owning tile lies outside it."""
    from .tiles import MARKS, drape
    cuts, new = [], []
    for edit in edits:
        line, kind = LineString(edit["pts"]), edit["kind"]
        if not line.is_valid or line.length < 0.05: raise ValueError("Invalid mark geometry")
        if kind in KERB_LINES or kind == "clear-lines":
            radius = float(edit.get("replace", 0.65))
            if not 0 < radius <= 3: raise ValueError("Expected a kerb strip radius in (0, 3] metres")
            cuts.append(line.buffer(radius, cap_style="flat"))
        track(index, edit, line.bounds, 25)
        if kind == "clear-lines": continue
        if kind not in MARKS: raise ValueError(f"Unknown marking {kind}")
        width = float(edit.get("width", 0.075 if kind in KERB_LINES else 0.1))
        if not 0 < width < 20: raise ValueError("Invalid mark width")
        new.append(dict(kind=kind, width=width, text=edit.get("text"), pts=drape(terrain, line.coords), seen=True))
    marks = []
    tree = STRtree(cuts)
    for m in street["marks"]:
        if not cuts or m["kind"] not in KERB_LINES:
            marks.append(m)
            continue
        line = LineString(m["pts"][:, [0, 2]])
        hits = tree.query(line, predicate="intersects")
        if not len(hits):
            marks.append(m)
            continue
        x, y, z = m["pts"][len(m["pts"]) // 2]
        offset = y - terrain(x, z)
        # Loading restrictions are short yellow ticks painted up the kerb,
        # separate from the line on the road below.
        tick = m["kind"] == "single-yellow" and line.length < 0.5 and abs(offset - 0.125) < 0.02
        if tick or abs(offset) > 0.4:
            marks.append(m)
            continue
        trim = shapely.union_all(tree.geometries[hits])
        track(index, [m["kind"], trim.wkt], line.bounds)
        for part in shapely.get_parts(line.difference(trim)):
            if part.length > 0.05:
                marks.append({**m, "pts": drape(terrain, part.coords)})
    street["marks"] = marks + new
    clear_parking(street, new)


def clear_parking(street, new):
    from .street import parking_clearance
    if not new or not street["parked"]: return set()
    clear = parking_clearance(new)
    removed = {(p["x"], p["z"]) for p in street["parked"] if not clear(Point(p["x"], p["z"]), p["van"])}
    street["parked"] = [p for p in street["parked"] if (p["x"], p["z"]) not in removed]
    street["props"] = [p for p in street["props"] if p["kind"] not in ("parked-car", "parked-van") or (p["x"], p["z"]) not in removed]
    return removed


def affected(old, new, base_changed=False):
    """Include deletions and moves, even when a file disappears entirely."""
    candidates = set(old) | set(new)
    return {ij for ij in candidates if base_changed or old.get(ij) != new.get(ij)}


def inputs(root):
    from .street import crossing_paint
    digest = hashlib.sha256(f"crossings-{crossing_paint().VERSION}".encode())
    files = [root / "outlines.json"] if (root / "outlines.json").is_file() else []
    for section in (*OBSERVATIONS, "marks", "materials"):
        files.extend(sorted((root / "ground" / "corrections" / section).glob("*.json")))
    for file in files:
        digest.update(str(file.relative_to(root)).encode())
        digest.update(hashlib.sha256(file.read_bytes()).digest())
    from .junctions import VERSION, answers
    digest.update(json.dumps([VERSION, sorted((k, s["at"]) for k, s in answers().items())]).encode())
    return digest.digest()


def observations(ground, index):
    """Locate secondary evidence at the survey point as well as the observed position."""
    def read(section):
        for file in sorted((ground / section).glob("*.json")):
            yield from items(file)

    aligned = {p["id"]: p for p in read("aligned")}
    canopy = {p["id"]: p for p in read("canopy")}
    present = False
    for edit in read("survey"):
        present = True
        extra = (canopy if edit["kind"] == "tree" else aligned).get(edit.get("id"))
        x, z = edit["x"], edit["z"]
        track(index, [edit, extra], (x, z, x, z), 25)
        if extra and "x" in extra:
            x, z = extra["x"], extra["z"]
            track(index, [edit, extra], (x, z, x, z), 25)
    for edit in read("cleared"):
        present = True
        track(index, edit, (edit["x"], edit["z"], edit["x"], edit["z"]), 25)
    for edit in read("reviewed"):
        present = True
        area = Polygon(edit["pts"])
        if not area.is_valid: raise ValueError("Invalid review polygon")
        track(index, edit, area.bounds, 25)
        for p in edit["props"]:
            x, z = p["x"], p["z"]
            track(index, p, (x, z, x, z), 25)
        for detail in edit["details"]:
            if detail.get("pts"): track(index, detail, shapely.multipoints(detail["pts"]).bounds)
    return present


def junction_layer(area, street, index):
    """Junctions somebody has corrected by hand (tools/map/junctions), set into the ordinary bake before anything else is applied. What they change in the
    graph and the ground is seen by every later step. Returns the street step and the other steps that are different now."""
    from . import common, junctions
    if not junctions.answers(): return street, {}
    base = junctions.Base(area)
    base.street = street
    patches, marks, bad = junctions.layer(base)
    for k, no in bad.items(): print(f"    {k}: {'; '.join(no)[:200]}", flush=True)
    if not patches: return street, {}
    numbers = WORK / "junctions" / "groups.json"
    done, areas, known, lost = junctions.apply(base, list(patches.values()), json.loads(numbers.read_text()) if numbers.exists() else None)
    numbers.write_text(json.dumps(known))
    for (key, _), (where, _) in zip(patches.items(), areas): shapely.prepare(where); x0, z0, x1, z1 = where.bounds; [index[i, j].append(hashlib.sha256(f"{key} {marks[key]}".encode()).digest()) for j in range(math.floor((z0 - 16) / TILE), math.floor((z1 + 16) / TILE) + 1) for i in range(math.floor((x0 - 16) / TILE), math.floor((x1 + 16) / TILE) + 1) if where.intersects(shapely.box(TILE * i - 16, TILE * j - 16, TILE * i + TILE + 16, TILE * j + TILE + 16))]
    print(f"  {len(patches)} junctions set into the map, {lost} links left loose, {len(known)} new groups of lights", flush=True)
    out = {f"graph_{area}": done["graph"], f"roads_{area}": done["roads"], f"surface_{area}": done["surface"]}
    common.MEMORY = dict(common.MEMORY or {}, **out)   # what is loaded from here on already has them in it
    return done["street"], out


def prepare(area, root, cache):
    from .heights import get
    from .street import Street, apply_ground, beside_track, clear_words, crossing_paint, tracks_of, LISTS

    if not (OUT / "sim.blt").is_file():
        raise ValueError("Start from a complete bake in the output directory")
    state = cache / "previous.pkl"
    previous = pickle.loads(state.read_bytes()) if state.exists() else {}
    base = (WORK / f"tiles_{area}.pkl").stat().st_mtime_ns
    fingerprint = inputs(root)
    reset = previous.get("base") != base or previous.get("sim") != (OUT / "sim.blt").stat().st_mtime_ns
    pending = cache / "pending.pkl"
    if not reset and previous.get("inputs") == fingerprint and not pending.exists():
        print("  corrections unchanged", flush=True)
        return
    ground = root / "ground" / "corrections"
    index = defaultdict(list)
    street, buildings = load(f"street_{area}"), load(f"buildings_{area}")
    terrain = get(area)
    street, layered = junction_layer(area, street, index)
    outlines = root / "outlines.json"
    if outlines.exists():
        by_id = {b["bid"]: b for b in buildings}
        plates = STRtree([Point(p["x"], p["z"]) for p in street["plates"]])
        roads, seen = None, set()
        for edit in items(outlines):
            if edit.get("apply") is not True: continue
            if edit["kind"] == "drop":  # not there, or below the ground
                b = by_id[edit["building"]]
                track(index, edit, b["poly"].bounds)
                buildings[:] = [q for q in buildings if q is not b]
                continue
            if edit["kind"] != "wall": raise ValueError(f"Unsupported outline {edit['kind']}")
            b = by_id[edit["building"]]
            for edge in edit["edges"]:
                key = b["bid"], edge
                if key in seen: raise ValueError(f"Duplicate setback on {key}")
                seen.add(key)
            old = b["poly"]
            nearby = plates.query(old, predicate="dwithin", distance=0.35)
            move_wall(b, edit, terrain, [street["plates"][i] for i in nearby])
            if edit.get("tile") != "%d_%d" % b["tile"]: raise ValueError(f"Stale building ID {b['bid']}")
            added = b["poly"].difference(old)
            if added.area > 0.01:
                if roads is None: roads = STRtree(load(f"surface_{area}")["pieces"])
                if any(added.intersection(roads.geometries[i]).area > 0.01 for i in roads.query(added)):
                    raise ValueError(f"Wall would extend into the road at {b['bid']}")
            track(index, edit, old.bounds)
            track(index, edit, b["poly"].bounds)

    crossings = crossing_paint()
    def changed_mark(m):
        track(index, ["crossing", crossings.VERSION, m["kind"]], LineString(m["pts"][:, [0, 2]]).bounds)
    # An older pristine street cache has only the short zebra markings. Upgrade
    # it in memory, without repeating the whole map or writing into that cache.
    old = street.get("crossing_version") != crossings.VERSION and any(
        m["kind"] in ("zigzag", "studs", "zebra") for m in street.get("marks", []))
    observed = observations(ground, index)
    if old or observed:
        st = Street(area, buildings)
        for name in LISTS: setattr(st, name, street[name])
        if old:
            for m in st.marks:
                if m["kind"] == "zigzag": changed_mark(m)
            st.marks = [m for m in st.marks if m["kind"] != "zigzag"]
            start = len(st.marks)
            crossings.draw(st)
            runs = st.marks[start:]
            for m in runs: changed_mark(m)
        if observed:
            apply_ground(st, street["overlays"], ground)
            moves = beside_track(st, tracks_of(area, street["overlays"]))
            print("  things moved off cycle tracks", len(moves), flush=True)
            for x, z, u, v in moves: track(index, ["beside-track", x, z, u, v], (min(x, u), min(z, v), max(x, u), max(z, v)))
        for name in LISTS: street[name] = getattr(st, name)
        del st
        if old:
            for x, z in sorted(clear_parking(street, runs)):
                track(index, ["crossing-parking", x, z], (x, z, x, z))

    marks = [e for f in sorted((ground / "marks").glob("*.json")) for e in items(f)]
    if marks: paint(street, marks, terrain, index)
    if old or observed or marks:
        street["marks"] = crossings.clip(street["marks"], changed_mark)
        print("  checked zigzag rows", crossings.check(street["marks"]), flush=True)
    street.setdefault("marks", []); words = any(m["kind"] in ("text", "arrow") for m in street["marks"])
    roads = STRtree(load(f"surface_{area}")["pieces"] if words else [])
    street["marks"], moves = clear_words(street["marks"], lambda x, z: float(np.ravel(terrain(x, z))[0]), lambda p: len(roads.query(Point(p), predicate="intersects")) > 0)
    print("  words out of the way of other paint", len(moves), "of them gone", sum(b is None for _, b in moves), flush=True)
    for m, b in moves:
        for q in (m, b): q is None or track(index, ["word", m["kind"], m["text"], b is None, *map(float, q["pts"][0])], LineString(q["pts"][:, [0, 2]]).bounds)
    street["materials"] = list(street.get("materials") or [])  # what the junctions brought
    for file in sorted((ground / "materials").glob("*.json")):
        for edit in items(file):
            poly = Polygon(edit["pts"])
            if not poly.is_valid or poly.area < 0.01: raise ValueError(f"Invalid material patch in {file.name}")
            track(index, edit, poly.bounds)
            street["materials"].append((MATERIAL[edit["kind"]], poly))

    # Keep the ordinary bake pristine. Only the three mutable inputs live
    # in this output's work folder. The other caches are read through links.
    cache.mkdir(parents=True, exist_ok=True)
    for path in [WORK / "osm.pkl", *WORK.glob(f"*_{area}.pkl")]:
        dst = cache / path.name
        if path.stem in (f"tiles_{area}", f"street_{area}", f"buildings_{area}"): continue
        if path.stem in layered: save(path.stem, layered[path.stem], cache); continue
        if dst.exists() and not dst.is_symlink(): dst.unlink()  # was corrected once and is not any more
        if not dst.exists(): dst.symlink_to(path.resolve())
    changed = affected(previous.get("index", {}), index, reset)
    if pending.exists(): changed.update(pickle.loads(pending.read_bytes()))
    if fingerprint != inputs(root):
        raise RuntimeError("The corrections changed while being read. Retry on a stable batch.")
    source = load(f"tiles_{area}")
    changed &= source.keys()
    print(f"  {len(changed)} changed tiles out of {len(source)}", flush=True)
    state = dict(base=base, index=dict(index), inputs=fingerprint)
    if not changed:
        state["sim"] = (OUT / "sim.blt").stat().st_mtime_ns
        save("previous", state, cache)
        return
    if any(not (OUT / "tiles" / f"{i}_{j}.blt").is_file() for i, j in source):
        raise ValueError("Start from a complete bake in the output directory")
    save("pending", changed, cache)
    save("next", state, cache)
    save(f"buildings_{area}", buildings, cache)
    save(f"street_{area}", street, cache)
    if previous.get("base") != base or not (cache / f"tiles_{area}.pkl").exists():
        save(f"tiles_{area}", source, cache)


def batch(root, area):
    """Let each step release its memory before starting the next one."""
    import subprocess
    import sys
    if not root.is_dir(): raise ValueError("Expected a street corrections folder")
    if os.environ.get("BL_GROUND"): raise ValueError("Use the base bake without BL_GROUND")
    cache = WORK / ("measured_" + area + "_" + hashlib.sha256(str(OUT.resolve()).encode()).hexdigest()[:12])
    env = dict(os.environ, BL_AREA=area, PYTHONHASHSEED="0")
    run = lambda *args: subprocess.run([sys.executable, "-m", *args], env=env, check=True)
    run("bake.corrections", "--prepare", str(root), str(cache))
    if not (cache / "pending.pkl").exists(): return
    env["BL_WORK"] = str(cache)
    run("bake.corrections", "--tiles")
    run("bake", "--area", area, "--step", "sim")
    state = pickle.loads((cache / "next.pkl").read_bytes())
    state["sim"] = (OUT / "sim.blt").stat().st_mtime_ns
    save("previous", state, cache)
    (cache / "next.pkl").unlink()
    (cache / "pending.pkl").unlink()


if __name__ == "__main__":
    import sys
    area = os.environ.get("BL_AREA", "zone1")
    if sys.argv[1:] == ["--tiles"]:
        from . import tiles
        tiles.run(area, load("pending"))
    elif sys.argv[1:2] == ["--prepare"]:
        prepare(area, Path(sys.argv[2]), Path(sys.argv[3]))
    else:
        batch(Path(sys.argv[1] if len(sys.argv) == 2 else os.environ["BL_STREETS"]), area)
