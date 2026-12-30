"""Shared paths, coordinates and small helpers for the map bake.

World space: x = easting - 530000, z = 180000 - northing (+z south), y = metres above Ordnance Datum.
Everything in the bake works in world x,z from the first step on, so there is one coordinate system to think about.
"""
from __future__ import annotations
import os, pickle, time
from pathlib import Path
import numpy as np

REPO = Path(__file__).resolve().parents[3]
WORK = Path(os.environ.get("BL_WORK", REPO / "data" / "work"))
OUT = Path(os.environ.get("BL_OUT", REPO / "public" / "map"))


def _find_raw() -> Path:
    """Raw inputs live in the primary checkout, shared by every worktree."""
    if "BL_RAW" in os.environ:
        return Path(os.environ["BL_RAW"])
    here = REPO / "data" / "raw"
    if (here / "greater-london.osm.pbf").exists():
        return here
    git = REPO / ".git"
    if git.is_file():
        common = Path(git.read_text().split("gitdir:")[1].strip()).parents[1]
        return common.parent / "data" / "raw"
    return here


RAW = _find_raw()
ORIGIN_E, ORIGIN_N, TILE = 530000.0, 180000.0, 256.0

ZONE1_OSGB = [[525284, 180453], [525520, 178560], [529111, 177300], [530060, 177322], [531599, 178299], [533578, 180758],
              [533852, 181329], [532753, 182505], [531476, 183224], [530282, 182975], [527530, 181977], [526494, 181491]]
PLAYABLE_BUFFER, VIEW_BUFFER = 250.0, 300.0
# Just outside that line, and a cab game cannot do without them: easting, northing, metres.
ALSO = [(530190, 183375, 240),  # Goods Way between York Way and Pancras Road
        (533680, 180270, 260), (533745, 180000, 230),   # all of Tower Bridge, down to Tooley Street
        (533240, 179700, 230), (533180, 179550, 180),   # Bermondsey Street
        (533520, 182300, 260), (533860, 181950, 230), (533870, 182230, 245),   # Redchurch Street and Brick Lane
        (525450, 181130, 230), (527310, 177630, 160), (529980, 183150, 150)]   # Westbourne Grove, the Chelsea cab shelter, St Pancras
# The first sample that landed: Soho, Piccadilly Circus, Regent Street, Shaftesbury Avenue, Leicester Square.
WEST_END_OSGB = (529000, 180200, 530500, 181600)


def to_world(e, n):
    return np.asarray(e, float) - ORIGIN_E, ORIGIN_N - np.asarray(n, float)


def zone1_polygon():
    from shapely.geometry import Polygon
    return Polygon([(e - ORIGIN_E, ORIGIN_N - n) for e, n in ZONE1_OSGB])


def playable_polygon(area: str = "zone1"):
    from shapely.geometry import box
    if area == "junction": return HERE
    if area == "westend":
        e0, n0, e1, n1 = WEST_END_OSGB
        return box(e0 - ORIGIN_E, ORIGIN_N - n1, e1 - ORIGIN_E, ORIGIN_N - n0)
    from shapely import union_all
    from shapely.geometry import Point
    p = union_all([zone1_polygon().buffer(PLAYABLE_BUFFER, quad_segs=8)] + [Point(e - ORIGIN_E, ORIGIN_N - n).buffer(r, quad_segs=8) for e, n, r in ALSO])
    return p.buffer(140, quad_segs=4).buffer(-140, quad_segs=8).simplify(1.0)


def view_polygon(area: str = "zone1"):
    p = playable_polygon(area)
    return p if area in ("westend", "junction") else p.buffer(VIEW_BUFFER, quad_segs=8)


MEMORY = None  # the small bakes of junctions.py keep their steps here instead of on disk
HERE = None  # and this is the square they cover


def save(name: str, obj, folder=WORK) -> None:
    if MEMORY is not None and folder == WORK: MEMORY[name] = obj; return
    folder.mkdir(parents=True, exist_ok=True)
    tmp = folder / f"{name}.pkl.{os.getpid()}.tmp"
    with open(tmp, "wb") as f:
        pickle.dump(obj, f, protocol=5)
    tmp.replace(folder / f"{name}.pkl")


def load(name: str):
    if MEMORY is not None and name in MEMORY: return MEMORY[name]
    with open(WORK / f"{name}.pkl", "rb") as f:
        return pickle.load(f)


class Timer:
    def __init__(self, label: str): self.label = label
    def __enter__(self): self.t = time.time(); return self
    def __exit__(self, *a): print(f"  {self.label}: {time.time() - self.t:.1f}s", flush=True)


def squares(bounds, size=512.0):
    from shapely.geometry import box
    x0, z0, x1, z1 = bounds; i0, j0 = int(np.floor(x0 / size)), int(np.floor(z0 / size))
    return [box(i * size, j * size, (i + 1) * size, (j + 1) * size) for j in range(j0, int(np.floor(z1 / size)) + 1) for i in range(i0, int(np.floor(x1 / size)) + 1)]


WORKERS = min(4, int(os.environ.get("BL_WORKERS", 3)))  # the machine is shared: never more than four


def pool(workers=WORKERS):
    """Worker processes that share what is already loaded instead of copying it."""
    import gc, multiprocessing as mp
    gc.collect(); gc.freeze(); return mp.get_context("fork").Pool(min(workers, WORKERS))


def side_by_side(fn, jobs, workers=WORKERS, least=12):
    """Run independent jobs on a few cores, in order. `fn` must be a module-level function; data it needs is inherited."""
    jobs = list(jobs)
    if len(jobs) < least or MEMORY is not None: return [fn(j) for j in jobs]
    with pool(min(workers, len(jobs))) as p: return p.map(fn, jobs, chunksize=max(1, len(jobs) // (workers * 8)))


def joined(parts):
    """Put clean pieces that share straight cuts back together."""
    import shapely
    g = [r for p in parts for q in shapely.get_parts(p) for r in (shapely.get_parts(shapely.make_valid(q)) if not q.is_valid else (q,)) if r.geom_type == "Polygon" and r.area > 1e-6]
    return shapely.union_all(g, grid_size=0.01) if g else shapely.MultiPolygon()


def diced(parts, size=128.0):
    """Cut big shapes into small pieces, so a question about one spot only looks at what is there."""
    import shapely
    out = []
    for p in parts:
        for q in shapely.get_parts(p):
            if q.geom_type != "Polygon" or q.is_empty: continue
            if not q.is_valid: out += diced([shapely.make_valid(q)], size); continue
            x0, z0, x1, z1 = q.bounds
            if x1 - x0 <= size * 1.2 and z1 - z0 <= size * 1.2: out.append(q); continue
            for sq in squares(q.bounds, size):
                out += [r for r in shapely.get_parts(shapely.intersection(q, sq)) if r.geom_type == "Polygon" and r.area > 1e-6]
    return out
