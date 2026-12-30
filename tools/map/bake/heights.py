"""Step 4. Heights: read the 1 m laser squares and make one smooth street surface from the bare-ground one."""
from __future__ import annotations
import logging
from collections import Counter
from functools import lru_cache
import numpy as np
import shapely
from shapely.geometry import LineString
from scipy.ndimage import gaussian_filter
from .common import ORIGIN_E, ORIGIN_N, RAW, REPO, WORK, Timer, load, save, view_polygon

logging.getLogger("tifffile").setLevel(logging.CRITICAL)
GRID = 4.0        # metres between terrain samples
UNIT = 0.004      # metres per stored step


@lru_cache(maxsize=12)
def square(product: str, e: int, n: int) -> np.ndarray:
    import tifffile
    for d in (RAW / "lidar", REPO / "data" / "raw" / "lidar"):
        p = d / f"{product}_{e}_{n}.tif"
        if p.exists(): return tifffile.imread(p).astype(np.float32)
    return np.full((1000, 1000), np.nan, np.float32)


def mosaic(product: str, x0: int, z0: int, x1: int, z1: int) -> np.ndarray:
    """1 m cells covering world x0..x1, z0..z1. Row 0 is the north edge; cell [r, c] is centred on (x0 + c + .5, z0 + r + .5)."""
    out = np.full((z1 - z0, x1 - x0), np.nan, np.float32)
    e0, e1 = int(x0 + ORIGIN_E), int(x1 + ORIGIN_E); n0, n1 = int(ORIGIN_N - z1), int(ORIGIN_N - z0)
    for e in range(e0 // 1000 * 1000, e1, 1000):
        for n in range(n0 // 1000 * 1000, n1, 1000):
            a = square(product, e, n)
            c0, c1 = max(e, e0), min(e + 1000, e1); m0, m1 = max(n, n0), min(n + 1000, n1)
            if c0 >= c1 or m0 >= m1: continue
            out[n1 - m1:n1 - m0, c0 - e0:c1 - e0] = a[n + 1000 - m1:n + 1000 - m0, c0 - e:c1 - e]
    return out


def rasterize(geoms, x0, z0, w, h, cell=1.0, all_touched=False) -> np.ndarray:
    from rasterio.features import rasterize as rz
    from rasterio.transform import Affine
    geoms = [g for g in geoms if g is not None and not g.is_empty]
    if not geoms: return np.zeros((h, w), np.uint8)
    return rz([(g, 1) for g in geoms], out_shape=(h, w), transform=Affine(cell, 0, x0, 0, cell, z0), all_touched=all_touched, dtype=np.uint8)


class Terrain:
    """Height of the street surface anywhere, bilinear on a 4 m grid. The loader does exactly the same sum."""
    def __init__(self, x0, z0, h): self.x0, self.z0, self.h = float(x0), float(z0), h

    def __call__(self, x, z):
        x, z = np.asarray(x, float), np.asarray(z, float)
        u = np.clip((x - self.x0) / GRID, 0, self.h.shape[1] - 1.001); v = np.clip((z - self.z0) / GRID, 0, self.h.shape[0] - 1.001)
        i, j = u.astype(int), v.astype(int); f, g = u - i, v - j; h = self.h
        return (h[j, i] * (1 - f) + h[j, i + 1] * f) * (1 - g) + (h[j + 1, i] * (1 - f) + h[j + 1, i + 1] * f) * g


def blur(a, s):
    """Gaussian blur. A wide one is done on a coarser copy: nothing finer than the blur survives it anyway."""
    f = int(s // 3)
    if f < 2: return gaussian_filter(a, s, truncate=3.0)
    h, w = a.shape; H, W = -(-h // f), -(-w // f); p = np.pad(a, ((0, H * f - h), (0, W * f - w)), mode="edge"); c = gaussian_filter(p.reshape(H, f, W, f).mean((1, 3)), s / f, truncate=3.0)
    y, x = np.clip((np.arange(h) + 0.5) / f - 0.5, 0, H - 1), np.clip((np.arange(w) + 0.5) / f - 0.5, 0, W - 1); j, i = np.minimum(y.astype(int), H - 2 if H > 1 else 0), np.minimum(x.astype(int), W - 2 if W > 1 else 0); v, u = (y - j)[:, None], (x - i)[None]; j1, i1 = np.minimum(j + 1, H - 1), np.minimum(i + 1, W - 1)
    return ((c[j][:, i] * (1 - u) + c[j][:, i1] * u) * (1 - v) + (c[j1][:, i] * (1 - u) + c[j1][:, i1] * u) * v).astype(a.dtype)


def fit(z, w, sigmas):
    """Smooth surface through weighted samples, coarse to fine, so slopes survive and gaps are bridged."""
    h = np.zeros_like(z)
    for s in sigmas:
        den = blur(w, s)
        h = h + np.where(den > 1e-7, blur(np.where(w > 0, (z - h), 0) * w, s) / np.maximum(den, 1e-7), 0)
    return h


def mend(area: str, laser, near=0.25) -> None:
    """Fill the hollows in the bare-ground map. It was made by taking away whatever looked like a building, and in tight streets and on
    vaults that took the street away too. Where the top surface runs on without a step from good ground into a hollow, the top is the ground.
    Cars, hedges and huts also stand above the bare ground, but one meets a jump on the way up to them."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    from .decks import overhead
    from .osm import areas
    g, s = laser.dtm, laser.dsm; h, w = g.shape; b = view_polygon(area).buffer(330).bounds
    shut = rasterize([q.buffer(0.8) for q in overhead(b)] + [q for _, t, q in areas(lambda t: t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock"), b)], laser.x0, laser.z0, w, h) > 0
    with np.errstate(invalid="ignore"): up = s - g; hollow = ~shut & (up > 0.35); good = ~shut & (np.abs(up) < 0.2)
    del up; name = np.cumsum(hollow.ravel(), dtype=np.int32).reshape(h, w) - 1; n = int(hollow.sum()); pairs, smooth, jump = [], [], []
    for a, c in (((slice(None), slice(None, -1)), (slice(None), slice(1, None))), ((slice(None, -1), slice(None)), (slice(1, None), slice(None)))):
        with np.errstate(invalid="ignore"): flat = np.abs(s[a] - s[c]) < near
        k = hollow[a] & hollow[c] & flat; pairs.append(np.stack([name[a][k], name[c][k]]))
        for p, q in ((a, c), (c, a)): k = hollow[p] & good[q]; smooth.append(name[p][k & flat]); jump.append(name[p][k & ~flat])
    u, v = np.concatenate(pairs, 1); _, part = connected_components(coo_matrix((np.ones(len(u), np.int8), (u, v)), shape=(n, n)), directed=False); m = int(part.max()) + 1 if n else 0
    size, sm, ju = np.bincount(part, minlength=m), np.bincount(part[np.concatenate(smooth)], minlength=m), np.bincount(part[np.concatenate(jump)], minlength=m)
    real = (size >= 14) & (sm >= 6) & (sm > 0.35 * (sm + ju)); fix = np.zeros((h, w), bool); fix[hollow] = real[part]; laser.dtm = np.where(fix, s, g)
    # What is left of a hollow, under cars, trees and walls, is no reading at all.
    f = fix.astype(np.float32); m_ = gaussian_filter(f, 2.0, truncate=3.0); lv = gaussian_filter(np.where(fix, s, 0).astype(np.float32), 2.0, truncate=3.0) / np.maximum(m_, 1e-6)
    with np.errstate(invalid="ignore"): laser.dtm[(m_ > 0.02) & ~fix & (g < lv - 0.35)] = np.nan
    print(f"    mended {fix.sum() / 1e4:.1f} ha of hollows in the bare-ground map, {int(real.sum())} places")


def street_surface(area: str, R, laser, y, idx) -> Terrain:
    """Lay the solved street heights across each road, level from kerb to kerb, and let the bare ground fill in between."""
    from .carriageway import arclen, ground_buildings, right_normals
    from .decks import level_of
    from .osm import areas, lines, num
    b = view_polygon(area).buffer(272).bounds; E, C, H = R["edges"], R["centre"], R["half"]
    x0, z0 = int(np.floor(b[0] / 8) * 8), int(np.floor(b[1] / 8) * 8); x1, z1 = int(np.ceil(b[2] / 8) * 8), int(np.ceil(b[3] / 8) * 8); w, h = (x1 - x0) // 2, (z1 - z0) // 2
    ox, oz = x0 - laser.x0, z0 - laser.z0; dtm = laser.dtm[max(0, oz):oz + 2 * h, max(0, ox):ox + 2 * w]
    dtm = np.pad(dtm, ((max(0, -oz), 2 * h - dtm.shape[0] - max(0, -oz)), (max(0, -ox), 2 * w - dtm.shape[1] - max(0, -ox))), constant_values=np.nan) if dtm.shape != (2 * h, 2 * w) else dtm
    # Two-metre cells: the average reading, trusted fully in the open, a little near roads and hardly at all under buildings.
    ok = np.isfinite(dtm).reshape(h, 2, w, 2).sum((1, 3)); Z = np.nan_to_num(dtm).reshape(h, 2, w, 2).sum((1, 3)) / np.maximum(ok, 1)
    level = [level_of(e) for e in E]; road = rasterize([R["road"]], x0, z0, w, h, 2.0); near = gaussian_filter(road.astype(np.float32), 2.5) > 0.03
    bld = rasterize([g.buffer(0.6) for _, _, g in ground_buildings(b)], x0, z0, w, h, 2.0); wt = np.where(near, 0.02, 0.35).astype(np.float32); wt[bld > 0] = 0.0005; wt[ok == 0] = 0
    skip = [R["ribbon"][i].buffer(3.0) for i, l in enumerate(level) if l < 0] + [g for _, t, g in areas(lambda t: t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock"), b)] + [LineString(C[i]).buffer(9) for i, l in enumerate(level) if l > 0]
    if skip: wt[rasterize(skip, x0, z0, w, h, 2.0, all_touched=True) > 0] *= 0.002
    acc, cnt = np.zeros(w * h), np.zeros(w * h); ends = Counter(n for e in E for n in (e.a, e.b))
    street_nodes = {n for i, e in enumerate(E) if not level[i] for n in (e.a, e.b)}
    for i, e in enumerate(E):
        if level[i] and e.a not in street_nodes and e.b not in street_nodes: continue
        c, high, half = C[i], y[idx[i]], H[i]
        for end, n_ in ((0, e.a), (1, e.b)):  # carry a dead end's level a little past it, so it does not tip into whatever lies behind
            if ends[n_] > 1 or len(c) < 2: continue
            q = c[0] - c[1] if end == 0 else c[-1] - c[-2]; q = q / max(1e-6, float(np.hypot(*q))) * 3.5; c = np.r_[[c[0] + q], c] if end == 0 else np.r_[c, [c[-1] + q]]; high, half = (np.r_[v_[:1], v_] if end == 0 else np.r_[v_, v_[-1:]] for v_ in (high, half))
        s = arclen(c); m = max(2, int(s[-1] / 1.4) + 1); t = np.linspace(0, s[-1], m); hh = np.interp(t, s, half) + 3.0; k = np.linspace(-1, 1, max(3, int(np.max(hh) / 0.7) | 1)); n = right_normals(c); nx, nz = np.interp(t, s, n[:, 0]), np.interp(t, s, n[:, 1])
        x = np.interp(t, s, c[:, 0])[:, None] + nx[:, None] * hh[:, None] * k; z = np.interp(t, s, c[:, 1])[:, None] + nz[:, None] * hh[:, None] * k; v = np.broadcast_to(np.interp(t, s, high)[:, None], x.shape)
        # Carry the abutment over the last few metres of the approach. Without
        # it a railway cutting or river bank pulls one side of the join down.
        if level[i]:
            keep = ((t <= 7) & (e.a in street_nodes)) | ((s[-1] - t <= 7) & (e.b in street_nodes))
            x, z, v = x[keep], z[keep], v[keep]
        a, r = ((x - x0) / 2).astype(int), ((z - z0) / 2).astype(int); g = (a >= 0) & (r >= 0) & (a < w) & (r < h); f = (r * w + a)[g]; q = np.broadcast_to(np.where(np.abs(k) < 0.8, 1.0, 0.3), x.shape)[g]; np.add.at(acc, f, v[g] * q); np.add.at(cnt, f, q)
    hit = (cnt > 0).reshape(h, w)
    # Building sites were open pits, or heaps, on the day of the survey. Off the street, forget readings far from street level unless the
    # map says a real hollow belongs there: a park, a moat, a railway cutting.
    st = np.where(hit, (acc / np.maximum(cnt, 1e-9)).reshape(h, w), 0); around = blur(np.where(hit, st, 0).astype(np.float32), 40) / np.maximum(blur(hit.astype(np.float32), 40), 1e-6)
    from .tiles import GREEN
    real = rasterize([g for _, t, g in areas(lambda t: GREEN(t) or t.get("landuse") == "railway" or t.get("historic") or t.get("natural") == "water", b)] + [LineString(p).buffer(9) for _, t, p in lines(lambda t: t.get("railway") in ("rail", "subway", "light_rail") and t.get("tunnel") is None, b)], x0, z0, w, h, 2.0) > 0
    wt[(np.abs(Z - around) > 4.5) & ~real & ~hit] = 0
    # Nothing in Zone 1 but the river bed lies under a metre above the datum: the rest are tunnel shafts and foundations, long since covered.
    wet = rasterize([g for _, t, g in areas(lambda t: t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock"), b)], x0, z0, w, h, 2.0) > 0; wt[(Z < 1.0) & ~wet & ~hit] = 0; Z = np.maximum(Z, np.where(wet, 0.3, 1.0))
    Z = np.where(hit, (acc / np.maximum(cnt, 1e-9)).reshape(h, w), Z); wt = np.where(hit, 1.0, wt).astype(np.float32)
    s = fit(Z, wt, (60, 18, 6, 2.3))
    p = np.pad(s, 1, mode="edge"); corner = (p[:-1, :-1] + p[1:, :-1] + p[:-1, 1:] + p[1:, 1:]) / 4  # a grid node is the corner shared by four cells
    g = corner[::2, ::2]; out = rasterize([view_polygon(area).buffer(285)], x0 - 2, z0 - 2, g.shape[1], g.shape[0], GRID) == 0; g = np.where(out, np.round(np.median(g)), g)  # corners of the box nobody visits
    abutments(g, x0, z0)
    return Terrain(x0, z0, (np.round(g / UNIT) * UNIT).astype(np.float64))


def abutments(h, x0, z0):
    """Keep the higher road level where a lower road runs right against its retaining wall."""
    # Centre of the join, radius of level pavement, height and rise per metre
    # along x,z. The gradients come from the approach and span on either side.
    for x, z, radius, y, dx, dz in (
        (-1373.3, 1562.5, 6, 8.46, 0.022, 0.016),  # Ebury Bridge above the railway service road
        (1084, 272, 4, 9.16, 0.042, -0.065),       # Waterloo station above Launcelot Street
    ):
        sx = slice(max(0, int((x - 20 - x0) // GRID)), max(0, int((x + 20 - x0) // GRID)))
        sz = slice(max(0, int((z - 20 - z0) // GRID)), max(0, int((z + 20 - z0) // GRID)))
        patch = h[sz, sx]
        if not patch.size: continue
        a = x0 + GRID * np.arange(h.shape[1])[sx][None, :] - x
        b = z0 + GRID * np.arange(h.shape[0])[sz][:, None] - z
        f = np.clip((radius + 8 - np.hypot(a, b)) / 8, 0, 1)
        patch += (y + a * dx + b * dz - patch) * f**2 * (3 - 2 * f)

    # The far side of each retaining wall is a separate road. The last
    # two grid rows falling to Launcelot Street must reach street level
    # before its turning head. On Ebury Bridge the side road rises to
    # the bridge from the south west, above the railway yard below.
    for x, z, y in (
        (1084, 276, 6.3), (1088, 276, 6.3), (1084, 280, 4.15), (1088, 280, 3.9),
        (-1376, 1572, 8.2), (-1380, 1576, 7.84),
    ):
        i, j = int((x - x0) // GRID), int((z - z0) // GRID)
        if 0 <= j < h.shape[0] and 0 <= i < h.shape[1]: h[j, i] = y

    # Savoy Place passes below Adelphi Terrace. The two surveyed street
    # levels are 8 m apart. Keep the crossfall on the bank between them.
    lo = LineString([(395, -511.5), (411, -523.2), (450, -554), (480, -577.5)])
    hi = LineString([(403, -537), (423, -551.5), (457, -578)])
    rows = np.flatnonzero(np.abs(z0 + GRID * np.arange(h.shape[0]) + 548) < 54)
    cols = np.flatnonzero(np.abs(x0 + GRID * np.arange(h.shape[1]) - 438) < 59)
    if not len(rows) or not len(cols): return
    j, i = np.meshgrid(rows, cols, indexing="ij")
    p = shapely.points(x0 + i * GRID, z0 + j * GRID)
    a, b = shapely.distance(p, lo), shapely.distance(p, hi)
    # Blend back into the normal grid at either end and away from the bank.
    f = np.clip((20 - b) / 5, 0, 1) * np.clip((18 - a) / 5, 0, 1)
    u = np.clip(0.5 + (a - b) / 8, 0, 1)
    h[j, i] += f * (5.1 + 7.9 * u - h[j, i])

def settle(t, decks, road):
    """Two slips of the laser a wheel would feel. The ground under a bridge does not stand above its deck: there the scan took the deck, or the bank beside it, for the street.
    And a road has no lone hump or hole of half a metre: that is a wall or a ramp next to it leaking in."""
    from scipy.ndimage import binary_dilation, gaussian_filter, label
    h = t.h; ny, nx = h.shape; mask = lambda gs: rasterize(gs, t.x0 - GRID / 2, t.z0 - GRID / 2, nx, ny, GRID).astype(bool); m = mask(road); low = lone = 0
    for d in decks:
        if d.kind == "under": continue
        j, i = np.nonzero(mask([d.shape]))
        if not len(i): continue
        y = d.height(i * GRID + t.x0, j * GRID + t.z0); up = h[j, i] > y + 0.25; h[j[up], i[up]] = y[up] - 0.15; low += int(up.sum())
        # the posts just outside as well, or the slope up to them covers the edge of the deck. Not on a road: that is the street that leads up to it
        j, i = np.nonzero(mask([d.shape.buffer(GRID * 1.1)]) & ~mask([d.shape]) & ~m); X, Z = i * GRID + t.x0, j * GRID + t.z0
        if not len(i): continue
        q = shapely.get_coordinates(shapely.get_point(shapely.shortest_line(shapely.points(X, Z), d.shape), 1)); y = d.height(q[:, 0], q[:, 1]); up = (h[j, i] > y + 0.25) & (h[j, i] < y + 4); h[j[up], i[up]] = y[up] - 0.15; low += int(up.sum())
    for _ in range(3):
        w = gaussian_filter(m.astype(float), 1.2); s = gaussian_filter(np.where(m, h, 0.0), 1.2) / np.maximum(w, 1e-6); off = m & (np.abs(h - s) > 0.45); lab, n = label(binary_dilation(off, iterations=1)); size = np.bincount(lab[off], minlength=n + 1); one = off & (size[lab] <= 6)
        if not one.any(): break
        h[one] = s[one]; lone += int(one.sum())
    print(f"  ground above a deck let down at {low} points, lone humps and holes in the road evened out at {lone}")


def run(area: str = "zone1") -> None:
    from .decks import Laser, build, heights, level_of, street_profiles
    R = load(f"roads_{area}"); laser = Laser(view_polygon(area).buffer(330).bounds)
    with Timer("bare ground"): mend(area, laser)
    with Timer("street profiles"): y, idx, w, z = street_profiles(area, R, laser)
    with Timer("street surface"): t = street_surface(area, R, laser, y, idx)
    S, Y = heights(area, R, t, y, idx)
    with Timer("structures"): decks = build(area, R, t, Y, S, laser)
    settle(t, decks, R["pieces"]); S, Y = heights(area, R, t, y, idx)  # the ends of the streets with it
    E = R["edges"]; k = np.concatenate([idx[i] for i, e in enumerate(E) if level_of(e) == 0]); e = (z - y)[k][w[k] > 0.5]
    print(f"  street heights {np.nanmin(t.h):.1f} to {np.nanmax(t.h):.1f} m; laser minus street: median {np.median(e) * 100:.1f} cm, 90% within {np.percentile(np.abs(e), 90) * 100:.0f} cm")
    for d in decks: print(f"    {d.kind}: " + ", ".join(sorted({E[i].name or E[i].cls for i in d.ids})[:4]) + f"  {min(q[2].min() for q in d.line):.1f} to {max(q[2].max() for q in d.line):.1f} m, {d.shape.area:.0f} m2") if d.shape.area > 900 else None
    save(f"terrain_{area}", dict(x0=t.x0, z0=t.z0, h=t.h, S=S, Y=Y, decks=decks))


def get(area: str) -> Terrain:
    t = load(f"terrain_{area}"); return Terrain(t["x0"], t["z0"], t["h"])


class Levels:
    """Height on the street or on one of the structures. Level -1 is the street, k is `decks[k]`."""
    def __init__(self, area):
        t = load(f"terrain_{area}"); trimmed, made = WORK / f"decks_{area}.pkl", WORK / f"terrain_{area}.pkl"
        if trimmed.exists() and trimmed.stat().st_mtime > made.stat().st_mtime: t["decks"] = load(f"decks_{area}")
        self.street, self.decks, self.S, self.Y = Terrain(t["x0"], t["z0"], t["h"]), t["decks"], t["S"], t["Y"]; self.of = {i: k for k, d in enumerate(self.decks) for i in d.ids}

    def __call__(self, x, z, level=-1): return self.street(x, z) if level < 0 else self.decks[level].height(x, z)
