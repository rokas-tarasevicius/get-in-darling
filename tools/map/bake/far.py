"""Step 11. far.blt: the whole skyline as plain blocks, for everything beyond the tiles that are loaded.

Tall buildings keep their own simplified outline. The rest are merged into city blocks at a few heights, which is all the eye can tell
from half a kilometre. Triangles are grouped by tile so the view can hide the ones it has in full.
"""
from __future__ import annotations
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Polygon, box
from .blt import Blt
from .common import OUT, ORIGIN_E, ORIGIN_N, TILE, Timer, side_by_side
from .carriageway import OVERHEAD, UNDERGROUND
from .extract import E0, E1, N0, N1
from .heights import mosaic, rasterize
from .osm import areas, num, poly_parts, polys
from .structures import THAMES

GROUND = 64
_d = None


def block(ij):
    """Merged building shapes and heights for one tile."""
    i, j = ij; cell = box(TILE * i, TILE * j, TILE * (i + 1), TILE * (j + 1)); k = _d["tree"].query(cell, predicate="intersects"); own = [x for x in k if cell.contains(_d["mid"][x])]
    if not own: return ij, []
    x0, z0 = int(TILE * i) - 40, int(TILE * j) - 40; x1, z1 = x0 + 336, z0 + 336; dsm, dtm = mosaic("dsm_last", x0, z0, x1, z1), mosaic("dtm", x0, z0, x1, z1); from rasterio.features import rasterize as rz; from rasterio.transform import Affine
    lab = rz([(_d["poly"][x], n + 1) for n, x in enumerate(own)], out_shape=dsm.shape, transform=Affine(1, 0, x0, 0, 1, z0), dtype=np.int32); ids = lab.ravel(); o = np.argsort(ids, kind="stable"); s = ids[o]; cut = np.searchsorted(s, np.arange(1, len(own) + 2)); f = dsm.ravel()[o]; g = dtm.ravel()[o]; low, tall = [], []
    for n, x in enumerate(own):
        h = f[cut[n]:cut[n + 1]]; b = g[cut[n]:cut[n + 1]]; h = h[np.isfinite(h)]; b = b[np.isfinite(b)]; tag = _d["tag"][x]
        if len(h) < 6: continue
        base = float(np.median(b)) if len(b) else 5.0; top = float(np.percentile(h, 80)); up = top - base
        if tag and (up < 0.72 * tag or tag > 45): up = tag
        if up < 3: continue
        (tall if up > 23 else low).append((_d["poly"][x], base, up))
    out = []
    for p, base, up in tall:
        q = p.buffer(0.6, join_style="mitre").buffer(-0.6, join_style="mitre").simplify(1.1)
        for r in poly_parts(q):
            if r.area > 45: out.append((Polygon(r.exterior), base, up))
    for a, b in ((3, 10.5), (10.5, 16.5), (16.5, 23.01)):
        l = [(p, h, u) for p, h, u in low if a <= u < b]
        if not l: continue
        m = polys(shapely.union_all([p.buffer(2.2, join_style="mitre", cap_style="square") for p, _, _ in l]).buffer(-2.2, join_style="mitre")).simplify(2.4); w = np.array([p.area for p, _, _ in l]); t = STRtree([p for p, _, _ in l])
        for r in poly_parts(m):
            if r.area < 90: continue
            k = t.query(r, predicate="intersects")
            if len(k): out.append((Polygon(r.exterior, [h for h in r.interiors if Polygon(h).area > 700]), float(np.average([l[x][1] for x in k], weights=w[k])), float(np.average([l[x][2] for x in k], weights=w[k]))))
    return ij, out


def run(area: str = "zone1") -> None:
    import os
    os.environ.pop("BL_AREA", None)  # this step looks past the map's edge
    from .tiles import triangles
    global _d
    x0, x1, z0, z1 = E0 - ORIGIN_E, E1 - ORIGIN_E, ORIGIN_N - N1, ORIGIN_N - N0; bounds = (x0, z0, x1, z1)
    with Timer("outlines"):
        a = [(t, q) for _, t, g in areas(lambda t: "building" in t and t["building"] not in ("no", "roof") and not UNDERGROUND(t) and not OVERHEAD(t), bounds) for q in poly_parts(g) if q.area > 22]; _d = dict(poly=[q for _, q in a], tag=[num(t.get("height")) or (num(t.get("building:levels"), 0) or 0) * 3.3 for t, _ in a]); _d["mid"] = [shapely.point_on_surface(q) for q in _d["poly"]]; _d["tree"] = STRtree(_d["poly"])
    todo = [(i, j) for j in range(int(z0 // TILE), int(z1 // TILE) + 1) for i in range(int(x0 // TILE), int(x1 // TILE) + 1)]
    with Timer(f"{len(todo)} tiles of blocks"): done = side_by_side(block, todo)
    V, T, G, chunk, n, m = [], [], [], [], 0, 0
    for (i, j), bl in done:
        first = m
        for p, base, up in bl:
            v, t = triangles(p); y1 = base + up; k = len(v); V.append(np.c_[v[:, 0], np.full(k, y1), v[:, 1]]); T.append(t + n); m += len(t); n += k; G.append(np.full(len(t), 1))
            for ring_no, r in enumerate((p.exterior, *p.interiors)):
                c = np.asarray(r.coords); c = c[::-1] if (ring_no == 0) == bool(shapely.is_ccw(r)) else c; a, b = c[:-1], c[1:]; q = len(a)  # building on the left, so the outside is on the right
                V.append(np.stack([np.c_[a[:, 0], np.full(q, base - 1), a[:, 1]], np.c_[b[:, 0], np.full(q, base - 1), b[:, 1]], np.c_[b[:, 0], np.full(q, y1), b[:, 1]], np.c_[a[:, 0], np.full(q, y1), a[:, 1]]], 1).reshape(-1, 3)); s = n + 4 * np.arange(q)[:, None]; T.append(np.concatenate([s + [0, 1, 2], s + [0, 2, 3]])); m += 2 * q; n += 4 * q; G.append(np.zeros(2 * q))
        if m > first: chunk.append([i, j, first, m - first])
    V, T = np.concatenate(V), np.concatenate(T); f = Blt(v=1, step=GROUND, water=THAMES)
    # Coarse ground, and the river as one flat sheet.
    nx, nz = (x1 - x0) // GROUND + 1, (z1 - z0) // GROUND + 1; d = mosaic("dtm", int(x0), int(z0), int(x1), int(z1)); pad = np.pad(d[::8, ::8], 4, mode="edge"); h = np.array([[np.nanmedian(pad[r * 8:r * 8 + 9, c * 8:c * 8 + 9]) if np.isfinite(pad[r * 8:r * 8 + 9, c * 8:c * 8 + 9]).any() else 5.0 for c in range(int(nx))] for r in range(int(nz))])
    riv = [q for _, t, g in areas(lambda t: t.get("natural") == "water" and (t.get("water") == "river" or "Thames" in t.get("name", "")), bounds) for q in poly_parts(polys(g.intersection(box(*bounds))).simplify(1.5)) if q.area > 5000]; rv, rt, k = [], [], 0
    for q in riv: v, t = triangles(q); rv.append(v); rt.append(t + k); k += len(v)
    f.meta["ground"] = [float(x0), float(z0), int(nx), int(nz)]; f.meta["chunks"] = chunk; f.add("h", h, int(nx), 0.1).add("v", V, 3, 0.1).add("t", T, 3).add("rv", np.concatenate(rv) if rv else [], 2, 0.1).add("rt", np.concatenate(rt) if rt else [], 3)
    size = f.write(OUT / "far.blt"); print(f"  far.blt {size / 1e6:.2f} MB, {len(T)} triangles in {len(chunk)} tiles, tallest {max(up for _, bl in done for _, _, up in bl):.0f} m")
