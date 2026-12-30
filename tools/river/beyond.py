"""The banks of the Thames beyond the edge of the map, as seen from Battersea Bridge and Tower Bridge:
  BL_WORK=<folder with osm.pkl> $PYTHON tools/river/beyond.py      writes public/map/beyond/i_j.blt and src/map/beyond.json
Small files in the format of the skyline (`tools/map/plain.ts`): outlines from OpenStreetMap, heights from the Environment Agency's laser. Nobody drives there."""
import json, os, sys, zlib
from pathlib import Path
import numpy as np
REPO = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(REPO / 'tools' / 'map')); os.environ.pop('BL_AREA', None)
import shapely
from shapely import STRtree
from shapely.geometry import Point, Polygon, box
from shapely.prepared import prep
from bake.blt import Blt
from bake.carriageway import OVERHEAD, UNDERGROUND
from bake.heights import mosaic
from bake.osm import areas, num, poly_parts, polys

T, N, S = 256, 32, 8
STYLES = ['georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'portland-commercial', 'edwardian-baroque', 'warehouse', 'interwar-stone', 'estate-brick', 'postwar-concrete', 'postwar-office', 'glass-tower', 'modern-glass', 'modern-brick', 'mews', 'pub', 'church', 'station', 'industrial', 'landmark']
ENDS = [(-5888, 1700, -2300, 4000), (4300, -1100, 5120, 1000)]   # x0, z0, x1, z1 of the two stretches
there = {(t['i'], t['j']) for t in json.loads((REPO / 'public/map/manifest.json').read_text())['tiles']}


def style(t, area, up, k, at):
    b = t.get('building', 'yes')
    if -3560 < at.x < -3180 and 2150 < at.y < 2560: return 'estate-brick'    # the World's End towers
    if b in ('church', 'chapel', 'cathedral'): return 'church'
    if b in ('industrial', 'warehouse', 'hangar', 'service'): return 'warehouse' if k % 3 else 'industrial'
    if up > 38: return 'glass-tower' if k % 3 == 0 else 'modern-glass'
    if b in ('office', 'commercial'): return 'postwar-office' if k % 2 else 'modern-glass'
    if b in ('house', 'terrace', 'semidetached_house', 'detached') or (area < 160 and up < 13): return 'victorian-brick' if k % 4 else 'victorian-stucco'
    if b == 'school': return 'edwardian-baroque'
    return 'modern-brick' if up > 17 and k % 2 else 'estate-brick' if up > 9 else 'victorian-brick'


def main():
    files, cells, total = REPO / 'public/map/beyond', [], 0; files.mkdir(parents=True, exist_ok=True); [f.unlink() for f in files.glob('*.blt')]
    for end in ENDS:
        water = shapely.union_all([g for _, t, g in areas(lambda t: t.get('natural') == 'water' and (t.get('water') == 'river' or 'Thames' in t.get('name', '')), end) if g.area > 5000]).intersection(box(*end).buffer(400)); dock = shapely.union_all([g for _, t, g in areas(lambda t: t.get('natural') == 'water' or t.get('waterway') == 'dock', end)])
        park = prep(shapely.union_all([g for _, t, g in areas(lambda t: t.get('leisure') in ('park', 'garden', 'pitch', 'recreation_ground', 'golf_course', 'nature_reserve') or t.get('landuse') in ('grass', 'recreation_ground', 'allotments', 'cemetery') or t.get('natural') in ('wood', 'scrub', 'grassland'), end)]))
        B = [(i, t, q) for i, t, g in areas(lambda t: 'building' in t and t['building'] not in ('no', 'roof', 'houseboat', 'ship') and not UNDERGROUND(t) and not OVERHEAD(t), end) for q in poly_parts(g) if q.area > 28]; mid = [q.representative_point() for _, _, q in B]; tree = STRtree([q for _, _, q in B]); wet = prep(water)
        for i in range(end[0] // T, -(-end[2] // T)):
            for j in range(end[1] // T, -(-end[3] // T)):
                cell = box(i * T, j * T, (i + 1) * T, (j + 1) * T)
                if (i, j) in there or cell.distance(water) > 420: continue
                x0, z0 = i * T, j * T; dtm, dsm = mosaic('dtm', x0 - 8, z0 - 8, x0 + T + 8, z0 + T + 8), mosaic('dsm_last', x0 - 8, z0 - 8, x0 + T + 8, z0 + T + 8); land = dtm[np.isfinite(dtm) & (dtm > 3)]; flat = float(np.median(land)) if land.size else 5.
                def ground(x, z):
                    a, b = int(x - x0 + 8), int(z - z0 + 8); w = dtm[max(0, b - 3):b + 4, max(0, a - 3):a + 4]; w = w[np.isfinite(w) & (w > 3)]; return float(np.median(w)) if w.size else flat
                hs = [ground(x0 + a * S, z0 + b * S) for b in range(N + 1) for a in range(N + 1)]; ec = []
                for b in range(N):
                    for a in range(N):
                        p = Point(x0 + a * S + 4, z0 + b * S + 4); ec.append(-1 if wet.contains(p) else 1 if park.contains(p) else 0)
                rows = []
                for k in tree.query(cell):
                    if not cell.contains(mid[k]) or wet.contains(mid[k]): continue
                    way, t, q = B[k]; g = Polygon(q.exterior).simplify(.7); g = shapely.geometry.polygon.orient(g, -1); r = np.asarray(g.exterior.coords)[:-1]
                    if len(r) < 3 or not g.is_valid: continue
                    base = ground(mid[k].x, mid[k].y); a0, b0, a1, b1 = (int(v) for v in (g.bounds[0] - x0 + 8, g.bounds[1] - z0 + 8, g.bounds[2] - x0 + 9, g.bounds[3] - z0 + 9)); a0, b0 = max(0, a0), max(0, b0); w = dsm[b0:b1, a0:a1]
                    from rasterio.features import rasterize; from rasterio.transform import Affine
                    m = rasterize([(g.buffer(-.8) if g.area > 60 else g, 1)], out_shape=w.shape, transform=Affine(1, 0, x0 - 8 + a0, 0, 1, z0 - 8 + b0), dtype=np.uint8).astype(bool) if w.size else np.zeros((0,), bool); v = w[m] if w.size else np.array([]); v = v[np.isfinite(v)]
                    tag = num(t.get('height')) or (num(t.get('building:levels')) or 0) * 3.1; up = float(np.percentile(v, 78)) - base if v.size > 5 else tag or 8.
                    if tag and (up < .6 * tag or tag > 45): up = tag
                    if up < 2.8: continue
                    h = zlib.crc32(str(way).encode()); st = style(t, g.area, up, h, mid[k]); near = tree.query(g.buffer(.3)); shared = shapely.union_all([B[o][2] for o in near if o != k]).buffer(.4) if len(near) > 1 else None
                    edge = [1 if shared is not None and shared.contains(Point((r[n] + r[(n + 1) % len(r)]) / 2)) else 0 for n in range(len(r))]; pitched = st.startswith('victorian') or st == 'church'; ridge = min(3.2, 1.2 + g.area ** .5 * .16) if pitched else 0
                    rows.append(dict(r=r, e=edge, y=(base, base + up - ridge * .5, base + up + ridge * .5), s=((1 if pitched else 0), max(1, round(up / 3.1)), STYLES.index(st)), seed=h % 2 ** 30, id=abs(int(way)) % 2 ** 30))
                # the quay: a strip of made ground with a wall down to the mud, where the coarse ground would end in steps. In pieces under 30 square metres: larger ones get chimneys
                quay = water.buffer(8, join_style='mitre').difference(water).intersection(cell); P = prep(quay); G = 5.4
                for a in range(int(T // G) + 1):
                    for b in range(int(T // G) + 1):
                        c = box(x0 + a * G, z0 + b * G, min(x0 + T, x0 + a * G + G), min(z0 + T, z0 + b * G + G))
                        if not P.intersects(c): continue
                        for g in poly_parts(quay.intersection(c)):
                            g = shapely.geometry.polygon.orient(Polygon(g.exterior).simplify(.15), -1); r = np.asarray(g.exterior.coords)[:-1]; m = g.representative_point()
                            if g.area > .6 and len(r) > 2: y = ground(m.x, m.y); rows.append(dict(r=r, e=[1] * len(r), y=(1.2, y + .55, y + .55), s=(0, 1, STYLES.index('postwar-concrete')), seed=7, id=1))
                if not rows and all(c < 0 for c in ec): continue
                f = Blt(v=1, i=i, j=j, names=['']); rings = [np.round((b['r'] - [x0, z0]) * 100) for b in rows]
                f.add('br', [1] * len(rows)).add('bn', [len(r) for r in rings]).add('bp', np.concatenate(rings) if rings else [], 2).add('be', np.concatenate([b['e'] for b in rows]) if rows else []); f.add('bh', [b['y'] for b in rows], 0, .05).add('bs', [b['s'] for b in rows], 3).add('bf', []).add('bi', [[b['seed'], 0] for b in rows]).add('bid', [b['id'] for b in rows])
                f.add('ec', ec, 1).add('eh', hs, 1, .01); total += f.write(files / f'{i}_{j}.blt'); cells.append([i, j]); print(i, j, len(rows), 'outlines', flush=True)
    (REPO / 'src/map/beyond.json').write_text(json.dumps(cells, separators=(',', ':')) + '\n'); print(len(cells), 'cells', round(total / 1e6, 2), 'MB')


main()
