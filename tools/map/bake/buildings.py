"""Step 6. Buildings: outlines from the map, heights and roofs from the laser data, style from what we know about each one."""
from __future__ import annotations
import re
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from .common import Timer, load, save, view_polygon
from .carriageway import Caster, OVERHEAD, UNDERGROUND
from .heights import Levels, mosaic
from .osm import areas, lines, node_xy, num, osm, poly_parts, polys
from .style import WHOLE, facade, shop_kind

ROOF_TAG = {"flat": "flat", "gabled": "gable", "half-hipped": "hip", "hipped": "hip", "side_hipped": "hip", "hipped-and-gabled": "hip", "mansard": "mansard", "gambrel": "mansard", "pyramidal": "pyramid", "cone": "pyramid", "conical": "pyramid", "spire": "pyramid",
            "dome": "dome", "onion": "dome", "round": "dome", "skillion": "flat", "saltbox": "gable", "sawtooth": "sawtooth", "butterfly": "butterfly", "double_saltbox": "gable", "quadruple_saltbox": "gable"}


def ring_ccw(c: np.ndarray, ccw=True) -> np.ndarray:
    """Open ring, counter-clockwise seen from above (z points south, so that is a negative area sum in x,z)."""
    c = np.asarray(c, float)
    if len(c) > 1 and abs(c[0, 0] - c[-1, 0]) + abs(c[0, 1] - c[-1, 1]) < 1e-6: c = c[:-1]
    x, z = c[:, 0] - c[0, 0], c[:, 1] - c[0, 1]; a = float(x[:-1] @ z[1:] - x[1:] @ z[:-1])
    return c if (a < 0) == ccw else c[::-1]


HUTS = [(525152, 180543), (527088, 179075)]  # green shelters the map does not call by their name: Kensington Park Road and Thurloe Place


def huts(bounds):
    """The cabmen's shelters: [(tags, outline)]."""
    at = [Point(e - 530000, 180000 - n) for e, n in HUTS]
    return [(t, g) for _, t, g in areas(lambda t: "building" in t or t.get("amenity") == "shelter", bounds) if g.area < 60 and ("cabmen" in (t.get("name", "") + t.get("description", "")).lower() or any(g.distance(p) < 4 for p in at))]


def outlines(bounds):
    """Whole buildings, or their mapped parts where those describe the building better."""
    hut = shapely.union_all([g for _, g in huts(bounds)] or [Polygon()])  # the green shelters are props with a model of their own
    bl = [(i, t, g) for i, t, g in areas(lambda t: "building" in t and t["building"] not in ("no",) and not UNDERGROUND(t), bounds) if g.area > 60 or hut.is_empty or not hut.contains(g.representative_point())]
    pt = areas(lambda t: "building:part" in t and t["building:part"] != "no" and not UNDERGROUND(t), bounds)
    flat = [(i, t, q) for i, t, g in bl for q in poly_parts(g) if q.area > 3]
    parts = [(i, t, q) for i, t, g in pt for q in poly_parts(g) if q.area > 1.5]
    tree = STRtree([q for *_, q in parts]) if parts else None
    out = []
    for i, t, q in flat:
        inside = []
        if tree is not None:
            for k in tree.query(q, predicate="intersects"):
                p = parts[k][2]
                if p.intersection(q).area > 0.7 * p.area: inside.append(k)
        if inside:
            cover = shapely.union_all([parts[k][2] for k in inside]); rest = q.difference(cover.buffer(0.05))
            for k in inside:
                pi, ptg, pg = parts[k]
                out.append((pi, {**({"_cap": t["height"]} if t.get("height") else {}), **{a: b for a, b in t.items() if a not in ("height", "building:levels", "roof:shape", "roof:height", "min_height", "building:min_level", "roof:levels")}, **ptg, "_part": "1", "_whole": str(i), "_area": f"{q.area:.0f}"}, pg))
            if rest.area > 0.12 * q.area:
                for r in poly_parts(rest.buffer(-0.3).buffer(0.3)):
                    if r.area > 6: out.append((i, {**t, "_rest": "1"}, r))
        else: out.append((i, t, q))
    if parts:  # parts of nothing: the outline round them was never drawn
        all_ = STRtree([q for *_, q in flat] or [Point(1e7, 1e7).buffer(1)])
        for i, t, q in parts:
            k = all_.query(q, predicate="intersects")
            if not len(k) or q.intersection(shapely.union_all([all_.geometries[j] for j in k])).area < 0.3 * q.area: out.append((i, {"building": "yes", **t, "_part": "1", "_whole": str(i)}, q))
    return out


def sunk(bounds, dsm, terr, x0, z0, above):
    """Buildings the map puts below ground, such as Victoria Station at level -2, that the laser can see standing there all the same."""
    out = []; tree = STRtree(above)
    for i, t, g in areas(lambda t: "building" in t and t["building"] != "no" and UNDERGROUND(t) and t.get("location") != "underground", bounds):
        k = tree.query(g, predicate="intersects"); rest = polys(g.difference(shapely.union_all([above[j] for j in k]))) if len(k) else g
        for q in poly_parts(rest.buffer(-0.4).buffer(0.4, join_style="mitre")):
            if q.area < 25: continue
            v = pixel_groups([q], x0, z0, dsm.shape, dsm)[0]
            if v is not None and float(np.median(v[2] - terr(v[0], v[1]))) > 2.5: out.append((i, {a: b for a, b in t.items() if a not in ("layer", "location")}, q))
    print(f"    {len(out)} buildings the map has underground stand above it"); return out


def sites(bounds, above):
    """Something half built on every building site the map leaves empty, set back behind its hoarding."""
    out = []; tree = STRtree(above)
    for i, t, g in areas(lambda t: t.get("landuse") == "construction", bounds):
        for q in poly_parts(g):
            if not 260 < q.area < 9000: continue
            k = tree.query(q, predicate="intersects"); have = shapely.union_all([above[j] for j in k]).intersection(q) if len(k) else Polygon()
            if have.area > 0.25 * q.area: continue
            for p in poly_parts(q.buffer(-3.6, join_style="mitre").difference(have.buffer(1.5))):
                if p.area > 130: out.append((-abs(i) - 7, {"building": "construction", "building:levels": str(4 + abs(i) % 5), "name": ""}, p.simplify(0.4)))
    print(f"    {len(out)} blocks going up on building sites"); return out


def clean(q):
    q = q.simplify(0.07)
    return shapely.set_precision(q, 0.01) if q.is_valid else shapely.set_precision(shapely.make_valid(q), 0.01)


def pixel_groups(polys, x0, z0, shape, dsm):
    """Laser heights inside each outline, ignoring the ragged half metre along the walls."""
    from rasterio.features import rasterize
    from rasterio.transform import Affine
    tf = Affine(1, 0, x0, 0, 1, z0); out = [None] * len(polys)
    core = [p.buffer(-0.8) for p in polys]
    core = [c if c.area > 5 else p for c, p in zip(core, polys)]
    order = np.argsort([-c.area for c in core])  # small ones last, so parts win over what is under them
    lab = rasterize([(core[k], int(k) + 1) for k in order if not core[k].is_empty], out_shape=shape, transform=tf, dtype=np.int32)
    r, c = np.nonzero((lab > 0) & np.isfinite(dsm)); ids = lab[r, c] - 1; o = np.argsort(ids, kind="stable"); r, c, ids = r[o], c[o], ids[o]
    cuts = np.r_[0, np.nonzero(np.diff(ids))[0] + 1, len(ids)]
    for a, b in zip(cuts, cuts[1:]):
        if b > a: out[ids[a]] = (c[a:b] + x0 + 0.5, r[a:b] + z0 + 0.5, dsm[r[a:b], c[a:b]].astype(float))
    return out


def roof_from_heights(q, px, eaves_hint=None):
    """(eaves, ridge, roof kind) from the pattern of heights over the footprint."""
    x, z, h = px; n = len(h); med = float(np.median(h)); hi = h[h > med - 12]
    lo, p25, p75, top = np.percentile(hi, [8, 25, 75, 96])
    if top - lo < 1.3 or n < 14: return float(np.percentile(hi, 60)), float(np.percentile(hi, 60)), "flat"
    d = shapely.distance(shapely.boundary(q), shapely.points(x, z)); reach = max(1.0, float(d.max()))
    f = d / reach; edge, mid, core = h[f < 0.35], h[(f >= 0.35) & (f < 0.7)], h[f >= 0.7]
    if min(len(edge), len(mid), len(core)) < 3: return float(np.percentile(hi, 30)), float(top), "gable" if top - lo < 5 else "flat"
    e, m, c = np.median(edge), np.median(mid), np.median(core)
    spread = float(np.percentile(hi, 75) - np.percentile(hi, 25))
    if c - e > 1.0 and m >= e - 0.3:
        if m - e > 0.72 * (c - e) and c - e > 1.4 and q.area > 60: return float(np.percentile(edge, 30)), float(np.percentile(hi, 88)), "mansard"
        b = shapely.minimum_rotated_rectangle(q); bc = np.asarray(b.exterior.coords); u = bc[1] - bc[0]; v = bc[2] - bc[1]
        L, W = float(np.hypot(*u)), float(np.hypot(*v)); ax = (u / L if L >= W else v / W); t = (np.stack([x, z], 1) - np.asarray(q.centroid.coords)[0]) @ ax; half = max(L, W) / 2
        end = h[np.abs(t) > 0.8 * half]; hip = len(end) > 3 and np.percentile(end, 80) < c - 0.5 * (c - e)
        return float(np.percentile(edge, 35)), float(np.percentile(hi, 94)), "pyramid" if hip and max(L, W) < 1.25 * min(L, W) and c - e > 4 else "hip" if hip else "gable"
    if e - c > 0.7 and q.area < 220 and top - c < 5: return float(np.percentile(edge, 70)), float(np.percentile(edge, 70)), "butterfly"
    # Uneven: lift shafts, plant rooms, set-back floors. The main roof is the level most of it sits at.
    k = np.histogram(hi, bins=np.arange(hi.min() - 0.5, hi.max() + 1.0, 0.8)); lvl = float(k[1][int(k[0].argmax())] + 0.4)
    return max(lvl, float(p25)), max(lvl, float(p25)), "flat"


def open_passages(raw, R, LV):
    """Cut an archway through every building a street runs under, and hang the rest of the building above it, measured from the road itself."""
    way = R["passages"] + R.get("arches", [])
    if not way: return raw
    tree = STRtree([g for _, g in way]); out = []
    for i, t, q in raw:
        hit = tree.query(q, predicate="intersects") if not OVERHEAD(t) else []
        if not len(hit): out.append((i, t, q)); continue
        lane = shapely.union_all([way[k][1] for k in hit]); clear = min([num(R["edges"][way[k][0]].tags.get("maxheight"), 0) or 5.0 for k in hit]); clear = min(max(clear, 3.6), 6.5) + 0.3
        for p in poly_parts(q.difference(lane)):
            if p.area > 4: out.append((i, t, p))
        for p in poly_parts(q.intersection(lane)):
            if p.area > 2: c = np.asarray(p.exterior.coords); out.append((i, {**t, "_arch": f"{float(np.max(LV.street(c[:, 0], c[:, 1]))) + clear:.2f}"}, p))
    return out


def unstacked(items):
    """Where the map draws one building on top of another, cut the smaller out of the bigger, so no wall is drawn twice."""
    tree = STRtree([q for *_, q in items]); area = np.array([q.area for *_, q in items]); out = []; n = 0
    for k, (i, t, q) in enumerate(items):
        j = [x for x in tree.query(q, predicate="intersects") if x != k and (area[x] < area[k] or area[x] == area[k] and x < k) and not OVERHEAD(items[x][1]) and not items[x][1].get("_arch")]
        if OVERHEAD(t) or t.get("_arch") or not j: out.append((i, t, q)); continue
        hit = [items[x][2] for x in j if items[x][2].intersection(q).area > max(2.0, 0.04 * min(area[x], area[k]))]
        if not hit: out.append((i, t, q)); continue
        n += 1; out += [(i, t, p) for p in poly_parts(polys(q.difference(shapely.union_all(hit))).buffer(-0.35, join_style="mitre").buffer(0.35, join_style="mitre")) if p.area > 6]
    print(f"    {n} buildings drawn over others, cut round them"); return out


def houses(t, q):
    """A whole terrace drawn as one outline, sliced into houses about six metres wide. Crescents stay whole: their short walls already read as houses."""
    if t.get("building") not in ("terrace", "terraced_house") or t.get("_part") or q.area < 95: return [q]
    b = shapely.minimum_rotated_rectangle(q)
    if b.geom_type != "Polygon" or q.area < 0.72 * b.area: return [q]
    c = np.asarray(b.exterior.coords); u, v = c[1] - c[0], c[2] - c[1]; o = c[0]
    if np.hypot(*u) < np.hypot(*v): o, u, v = c[1], v, -u
    L, W = float(np.hypot(*u)), float(np.hypot(*v)); n = int(round(L / (6.2 if W < 14 else 7.0)))
    if n < 2 or L < 10.5 or L < 1.15 * W: return [q]
    out = []
    for k in range(n):
        a, z = o + u * (k / n) - v * 0.1, o + u * ((k + 1) / n) - v * 0.1; cut = Polygon([a, z, z + v * 1.2, a + v * 1.2]); out += [p for p in poly_parts(q.intersection(cut)) if p.area > 8]
    return out if len(out) >= n else [q]


def edge_kinds(rings, tree_rings, road_cast, wall_cast):
    """Front, party, rear or side for every wall of every building."""
    owner = np.concatenate([np.full(len(r), k) for k, r in enumerate(rings)]); A = np.concatenate(rings); B = np.concatenate([np.roll(r, -1, 0) for r in rings])
    d = B - A; L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6); out = np.stack([-d[:, 1], d[:, 0]], 1) / L[:, None]  # right of travel is outside for a ring that runs counter-clockwise from above
    vote = np.zeros((len(A), 4)); dist = np.full(len(A), np.inf)
    for f in (0.5, 0.2, 0.8):
        p = A + d * f + out * 0.03
        w, _ = wall_cast.cast(p, out, 30); r, _ = road_cast.cast(p, out, 26)
        k = np.where(w < 0.45, 1, np.where(r < w, 0, np.where(w < 5.0, 3, 2))); vote[np.arange(len(A)), k] += 1.1 if f == 0.5 else 1
        dist = np.minimum(dist, np.where(r < w, r, np.inf))
    kind = vote.argmax(1); return owner, A, B, L, out, kind, dist


def towers(items, dsm, x0, z0):
    """Many big buildings are one outline on the map but a tower on a podium in life. Where the laser sees two clear levels, cut the
    outline along the step, so the tower stands as tall as it is and the podium stays low."""
    from rasterio.features import shapes
    from rasterio.transform import Affine
    from scipy.ndimage import binary_closing, binary_opening, label
    big = [k for k, (i_, t, p) in enumerate(items) if p.area > 380 and abs(i_) % 2 ** 30 not in WHOLE and not any(t.get(x) for x in ("_part", "_arch", "_under", "roof:shape")) and not OVERHEAD(t) and t.get("building") not in ("roof", "canopy", "church", "cathedral")]; px = pixel_groups([items[k][2] for k in big], x0, z0, dsm.shape, dsm); new = {}
    for k, v in zip(big, px):
        if v is None: continue
        x, z, h = v; lo, hi = np.percentile(h, [18, 93])
        if hi - lo < 8.5: continue
        n, e = np.histogram(np.clip(h, lo - 3, hi + 3), bins=max(8, int(hi - lo + 6))); c = (e[1:] + e[:-1]) / 2; w0 = np.cumsum(n); w1 = len(h) - w0; m0 = np.cumsum(n * c) / np.maximum(w0, 1); m1 = ((n * c).sum() - np.cumsum(n * c)) / np.maximum(w1, 1); cut = float(e[1:][int(np.argmax(w0 * w1 * (m1 - m0) ** 2))])
        a, b = int(x.min() - 0.5) - 2, int(z.min() - 0.5) - 2; g = np.zeros((int(z.max() - b) + 3, int(x.max() - a) + 3), bool); g[(z - b).astype(int), (x - a).astype(int)] = h > cut; g = binary_opening(binary_closing(g), iterations=2); lab, _ = label(g); _, t, p = items[k]; tops = []
        for s, val in shapes(lab.astype(np.int32), mask=g, transform=Affine(1, 0, a, 0, 1, b)):
            q = shapely.geometry.shape(s)
            if q.area < 85: continue
            box = shapely.minimum_rotated_rectangle(q); q = box.buffer(0.6, join_style="mitre") if q.area > 0.8 * box.area else Polygon(q.exterior).buffer(0.9, join_style="mitre").simplify(1.6); q = polys(q.intersection(p)); tops += [r for r in poly_parts(q) if r.area > 70]
        if not tops or sum(q.area for q in tops) > 0.93 * p.area: continue
        rest = p.difference(shapely.union_all(tops)); t = {**t, "_area": f"{p.area:.0f}"}; new[k] = [(items[k][0], {**t, "_tower": "1"}, q) for q in tops] + [(items[k][0], {a_: b_ for a_, b_ in t.items() if a_ not in ("height", "building:levels")}, q) for q in poly_parts(rest.buffer(-0.4, join_style="mitre").buffer(0.4, join_style="mitre")) if q.area > 14]
    print(f"    split {len(new)} buildings into towers and podiums"); return [r for k, it in enumerate(items) for r in new.get(k, [it])]


def spires(items, dsm, x0, z0):
    """A church is a nave and a tower: where the laser sees a small part standing well above the roof, that part becomes a tower or spire."""
    from rasterio.features import shapes
    from rasterio.transform import Affine
    from scipy.ndimage import label
    holy = lambda t: t.get("building") in ("church", "cathedral", "chapel") or t.get("amenity") == "place_of_worship"
    own = [k for k, (i_, t, p) in enumerate(items) if holy(t) and p.area > 140 and not t.get("_part") and abs(i_) % 2 ** 30 not in WHOLE]; px = pixel_groups([items[k][2] for k in own], x0, z0, dsm.shape, dsm); new = {}
    for k, v in zip(own, px):
        if v is None: continue
        x, z, h = v; base = float(np.percentile(h, 25)); roof = float(np.median(h[h > base + 2.5])) if (h > base + 2.5).sum() > 20 else base + 6
        a, b = int(x.min() - 0.5) - 2, int(z.min() - 0.5) - 2; g = np.zeros((int(z.max() - b) + 3, int(x.max() - a) + 3)); g[(z - b).astype(int), (x - a).astype(int)] = h; lab, n = label(g > roof + 7); _, t, p = items[k]; tops = []
        for s, val in shapes(lab.astype(np.int32), mask=lab > 0, transform=Affine(1, 0, a, 0, 1, b)):
            q = shapely.geometry.shape(s)
            if not 5 <= q.area < 0.45 * p.area or q.area > 260: continue
            box = shapely.minimum_rotated_rectangle(q.buffer(0.4)); w = max(3.6, float(np.sqrt(box.area))); c = box.centroid; box = box if box.area > 13 else shapely.box(c.x - w / 2, c.y - w / 2, c.x + w / 2, c.y + w / 2); box = polys(box.intersection(p))
            if box.is_empty or box.area < 8: continue
            m = lab == int(val); hh = g[m]; top = float(hh.max()); tops.append((max(poly_parts(box), key=lambda r: r.area), float(np.percentile(hh, 25)) if top - np.percentile(hh, 25) > 4 else top, top))
        if not tops: continue
        rest = p.difference(shapely.union_all([q for q, *_ in tops])); new[k] = [(items[k][0], {**{a_: b_ for a_, b_ in t.items() if a_ not in ("height", "building:levels", "roof:shape", "name")}, "_spire": f"{e:.2f},{y:.2f}"}, q) for q, e, y in tops] + [(items[k][0], {a_: b_ for a_, b_ in t.items() if a_ != "height"}, q) for q in poly_parts(rest) if q.area > 14]
    print(f"    {len(new)} churches have their tower or spire"); return [r for k, it in enumerate(items) for r in new.get(k, [it])]


def under_decks(items, LV, R, dsm, x0, z0):
    """Buildings that share their ground with a road bridge. Most stand under it and stop below its slab: what the laser saw up there is
    the road. A few, like the towers of Tower Bridge, rise through it, and the road goes through them."""
    from .decks import SLAB
    decks = [d for d in LV.decks if d.kind == "bridge"]
    if not decks: return items
    tree = STRtree([d.shape.buffer(0.3) for d in decks]); out = []
    def seen(q):
        a, b, c, d = (int(v) for v in q.bounds); gx, gz = np.meshgrid(np.arange(a, c + 1) + 0.5, np.arange(b, d + 1) + 0.5); m = shapely.contains_xy(q, gx, gz); r, k = (gz[m] - z0).astype(int), (gx[m] - x0).astype(int); ok = (r >= 0) & (k >= 0) & (r < dsm.shape[0]) & (k < dsm.shape[1]); v = dsm[r[ok], k[ok]]; v = v[np.isfinite(v)]; return float(np.median(v)) if len(v) else -99.0
    for i, t, p in items:
        hit = [] if OVERHEAD(t) else [k for k in tree.query(p, predicate="intersects") if p.intersection(tree.geometries[k]).area > 4]; rest = p
        for k in hit:
            d = decks[k]
            for q in poly_parts(p.intersection(tree.geometries[k])):
                if q.area < 4: continue
                c = np.asarray(q.exterior.coords); y = d.height(c[:, 0], c[:, 1])
                if seen(q) > float(np.max(y)) + 6:
                    lane = shapely.union_all([R["ribbon"][j].buffer(0.4) for j in d.ids]); out += [(i, t, r) for r in poly_parts(q.difference(lane)) if r.area > 3]; out += [(i, {**t, "_arch": f"{float(np.max(y)) + 5.6:.2f}"}, r) for r in poly_parts(q.intersection(lane)) if r.area > 3]; continue
                top = float(np.min(y)) - SLAB - 0.15
                if top - float(np.median(LV.street(c[:, 0], c[:, 1]))) > 2.4: out.append((i, {**t, "_under": f"{top:.2f}"}, q))
            rest = rest.difference(tree.geometries[k])
        out += [(i, t, q) for q in poly_parts(rest) if q.area > 4] if hit else [(i, t, p)]
    return out


# The fixed spans and bascules are tagged as building parts with a
# min_height above the Thames. The road mesh already supplies these slabs.
# Keep the two towers, their archways and the walkways between them.
TOWER_BRIDGE_DECK = {934056842, 934056843, 934056844, 934056845}


def bridge_parts(recs, LV, R):
    """The towers are tagged as raised from river level. The roadway is higher still."""
    towers = {934056830, 934056831}
    out, seen = [], set()
    taken = {r["bid"] for r in recs}
    for r in recs:
        i = r["id"]
        if i in TOWER_BRIDGE_DECK: continue
        if i not in towers:
            out.append(r)
            continue
        # The same part belongs to both the pier and the bridge relation.
        if i in seen: continue
        seen.add(i)
        p = r["poly"]
        d = next(d for d in LV.decks if d.kind == "bridge" and d.shape.contains(p.centroid))
        lane = shapely.union_all([R["ribbon"][j].buffer(0.5) for j in d.ids])
        soffit = float(d.height(*np.asarray(p.exterior.coords).T).max()) + 8
        bid = r["bid"]
        for g, base in ((p.intersection(lane), soffit), (p.difference(lane), r["base"])):
            for piece in poly_parts(g):
                if piece.area < 1: continue
                ring = ring_ccw(piece.exterior.coords)
                out.append({**r, "bid": bid, "poly": piece, "ring": ring, "holes": [], "base": base,
                            "foot": np.full(len(ring), base), "edges": np.full(len(ring), 4, np.uint8),
                            "len": np.hypot(*(ring - np.roll(ring, -1, axis=0)).T), "style": "interwar-stone",
                            "levels": max(1, round((r["eaves"] - base) / 4)), "shops": []})
                taken.add(bid)
                while bid in taken: bid = (bid + 7919) % 2 ** 30
    return out


def run(area: str = "zone1") -> None:
    region = view_polygon(area).buffer(60); b = region.bounds; R = load(f"roads_{area}"); R["arches"] = load(f"graph_{area}").get("arches", []); LV = Levels(area); terr = LV.street
    with Timer("outlines"): raw = [(i, t, q) for i, t, q in outlines(b) if region.intersects(q)]
    x0, z0, x1, z1 = int(b[0]) - 4, int(b[1]) - 4, int(b[2]) + 5, int(b[3]) + 5
    dsm = mosaic("dsm_last", x0, z0, x1, z1); items = []
    raw += sunk(b, dsm, terr, x0, z0, [q for *_, q in raw]); raw += sites(b, [q for *_, q in raw]); raw = open_passages(raw, R, LV); rt = STRtree(R["pieces"])
    for i, t, q in raw:
        for p in [z for h in houses(t, q) for z in poly_parts(clean(h))]:
            if p.area > 12: items.append((i, t, p))
            elif p.area > 3:
                near = rt.query(p, predicate="intersects")
                if not len(near) or sum(R["pieces"][k].intersection(p).area for k in near) < 0.2 * p.area: items.append((i, t, p))
    items = spires(towers(under_decks(unstacked(items), LV, R, dsm, x0, z0), dsm, x0, z0), dsm, x0, z0)
    with Timer(f"laser for {len(items)}"):
        px = pixel_groups([p for *_, p in items], x0, z0, dsm.shape, dsm)
        # A passage through a low wall or a gateway has nothing above it.
        keep = [k for k, ((_, t, q), v) in enumerate(zip(items, px)) if not (t.get("_arch") and (v is None or np.percentile(v[2], 96) - float(np.median(terr(*np.asarray(q.exterior.coords).T))) < 6))]; items, px = [items[k] for k in keep], [px[k] for k in keep]
    with Timer("walls"):
        ped = [p for _, t, p in lines(lambda t: t.get("highway") == "pedestrian" and t.get("area") != "yes" and t.get("tunnel") is None, b)]
        roads = Caster([c for c, e in zip(R["centre"], R["edges"]) if e.cls != "service" or e.name] + ped)
        rings = [ring_ccw(q.exterior.coords) for *_, q in items]; owner, A, B, L, out, kind, dist = edge_kinds(rings, None, roads, Caster([np.r_[r, r[:1]] for r in rings])); at = np.r_[0, np.cumsum([len(r) for r in rings])]
        for k in range(len(rings)):
            s = slice(at[k], at[k + 1])
            if not (kind[s] == 0).any() and (dist[s] < 26).any(): kind[at[k] + int(np.argmin(dist[s]))] = 0
        # The pavement at the foot of every wall: at each corner, half a step out from the building.
        prev = np.concatenate([np.roll(np.arange(at[k], at[k + 1]), 1) for k in range(len(rings))]).astype(int); n = out + out[prev]; n /= np.maximum(np.hypot(*n.T), 0.35)[:, None]; foot = terr(A[:, 0] + n[:, 0] * 0.6, A[:, 1] + n[:, 1] * 0.6) + 0.12
    with Timer("heights"):
        recs = []
        mid = (A + B) / 2 + out * 0.8
        paving = terr(mid[:, 0], mid[:, 1]) + 0.12
        for k, ((i, t, q), v) in enumerate(zip(items, px)):
            s = np.arange(at[k], at[k + 1]); fr = s[kind[s] == 0]; f = foot[s]
            if np.any(L[fr] >= 2.5): fr = fr[L[fr] >= 2.5]  # ignore little returns around bays and columns
            along = paving[fr] if len(fr) else f
            gm, ground = float(np.median(along)), float(np.min(along))  # the pavement along the street front: its usual height and its lowest
            tag_h, lev = num(t.get("height")), num(t.get("building:levels")); tag_h = None if tag_h and tag_h < 3.5 and q.area > 250 else tag_h; rl = num(t.get("roof:levels"), 0) or 0
            home = t.get("building") in ("apartments", "residential", "house", "terrace", "dormitory", "hotel"); cap = num(t.get("_cap")); tagged = tag_h if tag_h else (lev * (3.05 if home else 3.7 if q.area > 700 or lev > 9 else 3.25) + rl * 2.4 + 0.6 if lev else None)
            if cap and tagged and not tag_h: tagged = min(tagged, cap)  # a part is never taller than the whole says it is
            if v is not None:
                up = v[2] > gm + 2.4  # a churchyard or a yard inside the outline has no say in where the roof is
                if 12 < up.sum() < len(up) and up.mean() > 0.3: v = tuple(a_[up] for a_ in v)
                eaves, ridge, roof = roof_from_heights(q, v)
            else: eaves = ridge = gm + (tagged or 9.0); roof = "flat"
            laser = ridge - gm; src = "laser"
            if tag_h and (laser < 0.72 * tag_h or (tag_h > 45 and abs(laser - tag_h) > 0.12 * tag_h)): eaves = ridge = gm + tag_h; roof = "flat"; src = "tag"
            elif tagged and laser < 0.45 * tagged and tagged > 7: eaves = ridge = gm + tagged; roof = "flat"; src = "levels"
            elif laser < 2.2: eaves = ridge = gm + (tagged or 3.2); roof = "flat"; src = "guess"
            if t.get("_spire"): eaves, ridge = (float(v_) for v_ in t["_spire"].split(",")); roof = "pyramid" if ridge - eaves > 1.5 else "flat"; src = "laser"
            shape = ROOF_TAG.get(t.get("roof:shape", "")); rh = num(t.get("roof:height"))
            if shape and shape != roof:
                roof = shape
                if shape == "flat": eaves = ridge = max(eaves, (eaves + ridge) / 2)
                elif ridge - eaves < 1.0: eaves = ridge - (rh or min(3.0, 0.25 * np.sqrt(q.area)))
            if rh and shape and shape != "flat": eaves = ridge - rh
            # A roof rises no more than a roof does. Anything higher is another storey, and the walls must go up to it.
            box_ = np.asarray(shapely.minimum_rotated_rectangle(q).exterior.coords) if q.area > 1 else None; wide = min(np.hypot(*(box_[1] - box_[0])), np.hypot(*(box_[2] - box_[1]))) if box_ is not None and len(box_) > 3 else 8.0; rise = 4.0 if roof == "mansard" else min(0.62 * wide, 9.0) if t.get("building") not in ("church", "cathedral", "chapel") else 14.0
            if ridge - eaves > rise and roof != "dome" and not t.get("_spire") and not (roof == "pyramid" and (shape == "pyramid" or q.area < 90)):
                if q.area > 320 or eaves - gm > 24: eaves = ridge = max(eaves, float(np.percentile(v[2], 72)) if v is not None and src == "laser" else ridge); roof = "flat"
                else: eaves = ridge - rise
            if t.get("_under"): cap = float(t["_under"]); eaves = ridge = min(eaves, cap); roof = "flat"
            low = num(t.get("min_height")); ml = num(t.get("building:min_level")); base = gm + low if low and low > 1 else gm + ml * 3.3 if ml and ml > 0 else ground
            if OVERHEAD(t) and base < gm + 2: base = gm + 4.5
            if t.get("building") in ("roof", "canopy", "bridge") and base < gm + 2: base = max(gm + 3.2, ridge - 0.7)
            if (t.get("building") in ("roof", "canopy") or t.get("building:part") == "roof") and abs(i) % 2 ** 30 not in WHOLE: eaves = ridge; base = ridge - 0.6; roof = "flat"  # a canopy: a thin sheet with air under it
            if t.get("_arch"): base = float(t["_arch"]); ridge = max(ridge, base + 0.6); eaves = max(eaves, base + 0.5)
            eaves = min(max(eaves, base + 0.4), 400.0); ridge = max(ridge, eaves)
            # Upper walls have no street frontage. A view must never move a
            # bridge, balcony or arch down to the paving below it.
            if base > gm + 1.5: kind[s[kind[s] != 1]] = 4
            recs.append(dict(id=i, tags=t, poly=q, ring=rings[k], holes=[ring_ccw(r.coords, False) for r in q.interiors if Polygon(r).area > 4], ground=gm, base=base, foot=f if base < gm + 1.5 else np.full(len(s), base), eaves=eaves, ridge=ridge, roof=roof, src=src, edges=kind[s].astype(np.uint8), len=L[s]))
    # "Begins on the first floor" is all the map says of a house across a main road: then a double-decker fits under it (Procter Street).
    main = [LineString(c) for c, e in zip(R["centre"], R["edges"]) if e.cls.split("_")[0] in ("trunk", "primary", "secondary", "tertiary")]; over = STRtree(main)
    for r in recs:
        t = r["tags"]
        if num(t.get("building:min_level")) and not num(t.get("min_height")) and not t.get("_arch") and r["base"] < r["ground"] + 5.3 and any(main[k].intersection(r["poly"]).length > 4 for k in over.query(r["poly"], predicate="intersects")): r["base"] = min(r["ground"] + 5.3, r["eaves"] - 2.5); r["foot"] = np.full(len(r["foot"]), r["base"])
    # Put up since the laser flew, like the new Whiteley: as tall as the streets around it.
    tree, new = STRtree([r["poly"] for r in recs]), 0
    for r in recs:
        t = r["tags"]
        if r["src"] != "guess" or r["poly"].area < 150 or t.get("_under") or t.get("_arch") or t.get("building") in ("roof", "canopy", "garage", "garages", "shed", "service", "kiosk", "greenhouse", "carport", "toilets", "pavilion", "sports_centre", "boathouse", "church", "chapel", "school", "industrial", "ruins"): continue
        hs = [recs[j]["ridge"] - recs[j]["ground"] for j in tree.query(r["poly"], predicate="dwithin", distance=70) if recs[j]["src"] in ("laser", "tag") and recs[j]["poly"].area > 60]; hs = [h for h in hs if h > 7]
        if len(hs) < 4: continue
        h = float(np.clip(np.percentile(hs, 65), 9, 38)) + (abs(int(r["id"])) % 5 - 2) * 0.8; r["eaves"] = r["ridge"] = r["ground"] + h; r["roof"] = "flat"; r["src"] = "new"; r["tags"] = {"start_date": "2022", **t}; new += 1
    print(f"    {new} buildings newer than the survey, given the height of their neighbours")
    # A tall block has windows above its lower neighbours, wherever their walls touch.
    for r in recs:
        if r["eaves"] - r["ground"] > 26 or r["tags"].get("_tower"):
            r["edges"][r["edges"] == 1] = 4 if r["base"] > r["ground"] + 1.5 else 3
    taken = set()
    with Timer("style"):
        say = [(c, e.name) for c, e in zip(R["centre"], R["edges"]) if e.name]; near = STRtree([LineString(c) for c, _ in say]); mid = (A + B) / 2; best = np.array([at[k] + int(np.argmax(np.where(kind[at[k]:at[k + 1]] == 0, L[at[k]:at[k + 1]], 0))) for k in range(len(rings))]); (p_, r_), d_ = near.query_nearest(shapely.points(mid[best]), max_distance=34.0, return_distance=True, all_matches=False)
        for r in recs: r["street"] = ""
        for k, j in zip(p_, r_): recs[k]["street"] = say[j][1]
        for r in sorted(recs, key=lambda r: -r["poly"].area):  # of the pieces of one building the biggest keeps its number
            b_ = abs(int(r["id"])) % 2 ** 30
            while b_ in taken: b_ = (b_ + 7919) % 2 ** 30
            taken.add(b_); r["bid"] = b_; r["style"], r["levels"], r["hero"] = facade(r); r["seed"] = (b_ * 2654435761 >> 8) & 0xFFFF
    with Timer("shops"): shops(recs, A, B, L, kind, owner, at, b)
    recs = bridge_parts(recs, LV, R)
    save(f"buildings_{area}", recs)
    from collections import Counter
    print("  ", len(recs), "buildings;", Counter(r["src"] for r in recs).most_common(), Counter(r["roof"] for r in recs).most_common()); print("  ", Counter(r["style"] for r in recs).most_common())
    print("   shop units", sum(len(r["shops"]) for r in recs), "named", sum(1 for r in recs for s in r["shops"] if s["name"]))


def shops(recs, A, B, L, kind, owner, at, bounds):
    """Put each mapped business on the wall it really faces, and fill in the unnamed ground floors of shopping streets."""
    o = osm(); pts = []
    for n, t in o["node_tags"].items():
        k = shop_kind(t)
        if k: pts.append((n, t, k))
    rooms = [(i, t, shop_kind(t), g.centroid) for i, t, g in areas(lambda t: "building" not in t and t.get("name") and (num(t.get("level"), 0) or 0) == 0 and shop_kind(t) is not None, bounds) if g.area < 2500]
    P = node_xy([p[0] for p in pts]); pts += [r[:3] for r in rooms]; P = np.concatenate([P, np.array([[r[3].x, r[3].y] for r in rooms]).reshape(-1, 2)]); keep = (P[:, 0] > bounds[0]) & (P[:, 0] < bounds[2]) & (P[:, 1] > bounds[1]) & (P[:, 1] < bounds[3])
    pts = [p for p, k in zip(pts, keep) if k]; P = P[keep]
    for r in recs: r["shops"] = []
    tree = STRtree([r["poly"] for r in recs]); hit = defaultdict(list)
    for j, (n, t, k) in enumerate(pts):
        lvl = num(t.get("level"), 0) or 0
        if lvl >= 1 or lvl <= -1: continue
        c = tree.query_nearest(Point(P[j]), max_distance=12.0 if k == "pub" else 4.0)
        c = [x for x in np.atleast_1d(c) if recs[x]["base"] < recs[x]["ground"] + 1.5]
        if not len(c): continue
        b = int(c[0]); s = np.arange(at[b], at[b + 1]); fr = s[(kind[s] == 0) & (L[s] > 1.6)]
        if not len(fr) and k in ("pub", "restaurant", "hotel", "cafe", "bar", "theatre"): fr = s[(kind[s] != 1) & (L[s] > 2.5)]  # on the river, or up an alley
        if not len(fr): continue
        a, d = A[fr], B[fr] - A[fr]; u = np.clip(((P[j] - a) * d).sum(1) / (L[fr] ** 2), 0, 1); e = np.hypot(*(a + d * u[:, None] - P[j]).T); m = int(np.argmin(e))
        hit[int(fr[m])].append((float(u[m] * L[fr[m]]), k, t.get("name", "")))
    for b, r in enumerate(recs):  # businesses drawn as the building itself
        k = shop_kind(r["tags"])
        if not k or r["base"] > r["ground"] + 1.5: continue
        s = np.arange(at[b], at[b + 1]); fr = s[(kind[s] == 0) & (L[s] > 1.6)]; fr = fr if len(fr) or k not in ("pub", "restaurant", "hotel", "theatre") else s[(kind[s] != 1) & (L[s] > 2.5)]; long = set(fr[np.argsort(-L[fr])][:2].tolist())  # the name goes up twice at most
        # An entrance node for another shop sometimes takes the only
        # frontage of a named pub. Divide the frontage between both signs.
        if k == "pub" and r["tags"].get("name") and len(fr) and all(f in hit for f in fr) and not any(z[1] == k for f in fr for z in hit[f]):
            f = int(fr[np.argmax(L[fr])])
            if L[f] >= 3.2:
                x = 0.2 if np.mean([z[0] for z in hit[f]]) > L[f] / 2 else 0.8
                hit[f].append((float(L[f] * x), k, r["tags"]["name"]))
        for f in fr:
            if f not in hit: hit[int(f)].append((float(L[f] / 2), k, r["tags"].get("name", "") if int(f) in long else ""))
    for f, l in hit.items():
        l.sort(); r = recs[owner[f]]; pos = [x[0] for x in l]; seen = set()
        for j, (x, k, name) in enumerate(l):
            a = 0.0 if j == 0 else (pos[j - 1] + x) / 2; b = L[f] if j + 1 == len(l) else (x + pos[j + 1]) / 2
            if b - a > 16: a, b = max(a, x - 8), min(b, x + 8)
            if b - a < 1.2: continue
            r["shops"].append(dict(edge=int(f - at[owner[f]]), frm=a, to=b, kind=k, name=name)); seen.add(k)
    # A quiet unit between two shops is a shop too, just one nobody has named.
    named = np.array([[*(A[f] + B[f]) / 2] for f in hit]) if hit else np.zeros((0, 2))
    if len(named):
        nt = STRtree(shapely.points(named)); idx = np.nonzero((kind == 0) & (L > 3.2))[0]
        for f in idx:
            r = recs[owner[f]]
            if f in hit or r["style"] in ("church", "landmark", "glass-tower", "station") or r["base"] > r["ground"] + 1.5 or r["tags"].get("building") in ("house", "terrace", "detached", "school", "university"): continue
            m = (A[f] + B[f]) / 2; near = nt.query(Point(m), predicate="dwithin", distance=26)
            if len(near) >= 3: r["shops"].append(dict(edge=int(f - at[owner[f]]), frm=0.0, to=float(min(L[f], 14)), kind=["shop", "office", "empty", "shop", "cafe"][r["seed"] % 5], name=""))
