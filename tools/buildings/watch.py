"""What no card may do to the city: a part that hangs in the air, one that stands in a carriageway, a building far higher than the map's. It looks at the city as the game builds it.
  node tools/run.mjs tools/buildings/watch.ts <file>     first: the city with its cards, as rows
  watch.py <file>        says what is wrong            watch.py <file> mend        also cuts what stands in a carriageway back to the kerb (the map moves walls now and then, and a card keeps the outline it was drawn with)"""
import json
import os
import pickle
import sys

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon

os.environ.setdefault('BL_WORK', os.path.abspath(os.path.join(os.environ.get('STREETS', 'data/work/streets'), '../map-work')))
import city

poly = lambda r: shapely.make_valid(Polygon(np.reshape(r, (-1, 2)))); most = int(os.environ.get('MOST', 20)); found = []
rows = [(k, t, i, base, eaves, ridge, poly(r), name, *card) for k, t, i, base, eaves, ridge, r, name, *card in json.load(open(sys.argv[1])) if len(r) >= 6]
was, now = [r for r in rows if r[0] == 'map'], [r for r in rows if r[0] != 'map']; W, N = STRtree([r[6] for r in was]), STRtree([r[6] for r in now])
roads = pickle.load(open(os.path.join(os.environ['BL_WORK'], 'roads_zone1.pkl'), 'rb')); lanes = [(LineString(l).buffer(float(np.min(w)), cap_style='flat'), e.name) for l, w, e in zip(roads['centre'], roads['half'], roads['edges']) if e.cab and not e.tunnel and not e.covered]; L = STRtree([g for g, _ in lanes])
for k, t, i, base, eaves, ridge, q, name, card, up in (r for r in now if r[0] == 'card'):
    if q.area < 2: continue
    around = [was[j] for j in W.query(q.buffer(25))]; foot = min((r[3] for r in around), default=base); old = [was[j] for j in W.query(q) if was[j][6].intersection(q).area > .1 * q.area]
    if up > 1.5:  # what its worker put on another part
        under = [now[j][6] for j in N.query(q) if now[j][3] < base - .5 and now[j][5] > base - 1.6]; held = shapely.unary_union(under).intersection(q).area / q.area if under else 0
        if held < .15 and not any(r[3] > base - 3 for r in old): found.append(('AIR', q.area, t, card, name, f'{q.area:.0f} m2 from {up:.1f} to {up + eaves - base:.1f} m, {held:.0%} of it held'))
    if up < 4:
        out = q.difference(shapely.unary_union([was[j][6] for j in W.query(q)]).buffer(.3)); hit = [(lanes[j][0].intersection(out).area, lanes[j]) for j in L.query(out)] if out.area > .8 else []; hit = [h for h in hit if h[0] > 1.2]
        if hit: found.append(('ROAD', sum(h[0] for h in hit), t, card, name, f'{sum(h[0] for h in hit):.0f} m2 in {", ".join(sorted({h[1][1] or "a road without a name" for h in hit}))}', shapely.unary_union([h[1][0] for h in hit])))
    top = max((r[5] for r in old), default=0)
    if ridge - foot > 25 and old and ridge - foot > (top - foot) * 1.4 + 8: found.append(('HIGH', ridge - top, t, card, name, f'{ridge - foot:.0f} m, on the map {top - foot:.0f}'))
for w in ('AIR', 'ROAD', 'HIGH'):
    l = sorted((f for f in found if f[0] == w), key=lambda f: -f[1]); print(w, len(l), 'parts of', len({f[3] for f in l}), 'cards')
    for f in l[:most]: print('  ', *f[2:6])
if sys.argv[2:] == ['mend']:
    for _, _, t, card, name, _, road in (f for f in found if f[0] == 'ROAD'):
        p = f'public/map/cards/{t}.json'; lines = open(p).read().split('\n'); n = next(n for n, l in enumerate(lines) if l.startswith('{"id":%d,' % card)); c = json.loads(lines[n].rstrip(','))
        for x in c['parts']:
            if not x.get('ring') or (x.get('base') or 0) > 4: continue
            a = np.reshape(x['ring'], (-1, 2)); q = Polygon(a); cut = shapely.make_valid(q).difference(road.buffer(.4, cap_style='flat')); cut = max(getattr(cut, 'geoms', [cut]), key=lambda g: g.area).simplify(.12)
            if q.area - cut.area < .5 or cut.area < .4 * q.area: continue
            r = np.asarray(cut.exterior.coords)[:-1]; r = r if shapely.is_ccw(cut.exterior) == shapely.is_ccw(q.exterior) else r[::-1]; x['ring'] = [round(float(v), 2) for v in r.ravel()]; print('cut', t, card, name, f'{q.area:.0f} to {cut.area:.0f} m2')
        lines[n] = json.dumps(c, ensure_ascii=False, separators=(',', ':')) + (',' if lines[n].endswith(',') else ''); open(p, 'w').write('\n'.join(lines))
