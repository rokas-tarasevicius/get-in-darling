"""Every building of the map held against every source of its height, and the order in which they are worth a pair of eyes.   python tools/buildings/audit.py
Writes $STREETS/cards/audit.json: one entry a building with what is doubtful about it, sorted. `tools/buildings/README.md` explains the words."""
import collections
import math
import os
import sys
import time

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Point

import city
from city import CARDS, load, num, save

OLD = {'georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'mews', 'pub', 'warehouse'}; ELEPHANT = Point(1880, 1010)
t0 = time.time()
def say(*a): print(f'{time.time() - t0:5.0f}s', *a, flush=True)


def from_floors(n, home): return n * (3.05 if home else 3.85) + (2.5 if n > 6 else 1)


def main():
    R = city.records(); W = city.wholes(); say(len(W), 'buildings,', len(R), 'pieces'); top, ground = city.raster(); say('raster'); E = city.eyes(); say(len(E), 'places a player drives past')
    from bake.heights import mosaic
    x0, z0, x1, z1 = city.X0, city.Z0, city.X1, city.Z1; dsm = mosaic('dsm_last', x0, z0, x1, z1); say('laser')
    from pyproj import Transformer
    tr = Transformer.from_crs(4326, 27700, always_xy=True); polys = [R[w['pieces'][0]]['poly'] for w in W.values()]; names = list(W); tree = STRtree([shapely.union_all([R[k]['poly'] for k in w['pieces']]) if len(w['pieces']) > 1 else R[w['pieces'][0]]['poly'] for w in W.values()]); wiki, over = {}, {}
    q = load(os.path.join(CARDS, 'sources/wikidata.json'), []); by = {w['id']: w for w in q}; xy = np.array(tr.transform([w['lon'] for w in q], [w['lat'] for w in q])).T
    for a, b in zip(*tree.query(shapely.points(np.c_[xy[:, 0] - 530000, 180000 - xy[:, 1]]), predicate='within')): wiki.setdefault(names[b], []).append(q[a])
    o = [v for v in load(os.path.join(CARDS, 'sources/overture.json'), []) if v['height'] or v['floors']]; xy = np.array(tr.transform([w['lon'] for w in o], [w['lat'] for w in o])).T
    for a, b in zip(*tree.query(shapely.points(np.c_[xy[:, 0] - 530000, 180000 - xy[:, 1]]), predicate='within')): over.setdefault(names[b], []).append(o[a])
    tops = city.tops_from_fronts(); hero = [(n, g) for n, g in city.modelled()]; ht = STRtree([g for _, g in hero]) if hero else None; wall = collections.Counter(); street = {}
    for k, s, x, z, L, v in load(os.path.join(city.STREETS, 'queue/walls.json')): b = int(k.split('/')[1].split('_')[0]); wall[b] += v * min(1.5, L / 12); street.setdefault(b, s)
    say('sources: Wikidata', len(wiki), 'Overture', len(over), 'fronts', len(tops), 'models', len({n for n, _ in hero})); out = []
    for n, (key, w) in enumerate(W.items()):
        P = [R[k] for k in w['pieces']]; m = P[0]; t = m['tags']; shape = tree.geometries[n]; A = shape.area; g = m['ground']; c = shape.representative_point(); H = [p['ridge'] - g for p in P]; h = max((v for v, p in zip(H, P) if p['poly'].area > min(25, .2 * A)), default=max(H)); kind = t.get('building', 'yes')
        if A < 30 or kind in ('roof', 'canopy') and h < 12: continue
        home = kind in ('apartments', 'residential', 'house', 'terrace', 'dormitory', 'hotel', 'detached', 'semidetached_house'); lev = max((num(p['tags'].get('building:levels'), 0) or 0 for p in P), default=0); tag = max((num(p['tags'].get(f), 0) or 0 for p in P for f in ('height', '_cap')), default=0)
        year = num(str(t.get('start_date', ''))[:4]) or next((num(x.get('year')) for x in wiki.get(key, []) if t.get('wikidata') == x['id']), None); fly = city.flown(c.x, c.y)
        # the laser itself, over the whole outline
        a, b, e, d = (int(v) for v in shape.bounds); box = dsm[max(0, b - z0):d + 1 - z0, max(0, a - x0):e + 1 - x0]; seen = None
        if box.size and A > 60:
            gx, gz = np.meshgrid(np.arange(box.shape[1]) + max(a, x0) + .5, np.arange(box.shape[0]) + max(b, z0) + .5); core = shape.buffer(-.8); core = core if core.area > 12 else shape; v = box[shapely.contains_xy(core, gx, gz)]; v = v[np.isfinite(v)]
            if len(v) > 8: seen = [round(float(np.percentile(v, p)) - g, 1) for p in (15, 50, 90, 98)]
        W1 = [x for x in wiki.get(key, []) if x.get('height') and t.get('wikidata') in (None, x['id'])]; known = [x['height'] for x in W1]; ml = max((x['height'] or 0 for x in over.get(key, []) if 'Microsoft ML Buildings' in x['of']), default=0); guess = from_floors(lev, home) if lev else 0
        words = []; src = {p['src'] for p in P if p['poly'].area > .25 * A}; young = year is not None and year >= num(fly[:4]) - (0 if fly[5:7] in ('12', '11') else 1)
        best = tag or (known[0] if known else 0)
        if best and h < .9 * best - 1.5: words.append('low')
        if best and h > 1.12 * best + 2.5: words.append('high')
        if not best and guess and h < .72 * guess - 2: words.append('low')
        if not best and guess and h > 1.45 * guess + 4: words.append('high')
        if src & {'guess', 'new', 'levels'}: words.append('no-laser')
        if young: words.append('new')
        if kind == 'construction' or int(w['whole']) < -9e8 and w['whole'].startswith('-') and m['tags'].get('name') == '' : words.append('site')
        if seen and len(P) == 1 and seen[2] - seen[0] > 8 and A > 260: words.append('steps')
        if any(p['bid'] in tops for p in P):
            f = [(v, p) for p in P for v in tops.get(p['bid'], {}).values()]; d_ = max((abs(v - (p['eaves'] - p['base'])) for v, p in f), default=0)
            if d_ > 4 and h > 14: words.append('front-differs')
            words.append('front')
        made = sorted({hero[k][0] for k in ht.query(shape, predicate='intersects') if hero[k][1].intersection(shape).area > .4 * A}) if ht is not None else []
        out.append(dict(id=key, whole=w['whole'], pieces=len(P), x=round(c.x, 1), z=round(c.y, 1), area=round(A), h=round(h, 1), eaves=round(max(p['eaves'] for p in P) - g, 1), style=m['style'], levels=m['levels'], kind=kind, name=t.get('name', '') or t.get('addr:housename', ''), street=street.get(m['bid']) or t.get('addr:street') or m.get('street', ''), year=year, tag=tag or None, floors=lev or None, laser=seen, flown=fly, wiki=[[x['id'], x['height']] for x in W1] or None, ml=ml or None, src=sorted(src), words=words, wall=round(sum(wall[p['bid']] for p in P), 3), model=made))
    say(len(out), 'held against the sources', collections.Counter(w for o in out for w in o['words']).most_common())
    # How much of each a player sees: from the places driven past, over the roofs between, as an angle, weighed by how often one is there.
    ex, ez, ew = E.T; ey = city.at(ground, ex, ez) + 2.2; et = STRtree(shapely.points(np.c_[ex, ez])); ew = ew / ew.sum() * 1000
    for o in out:
        o['seen'] = 0.; hh = o['h']
        if hh < 11 and o['area'] < 700: o['seen'] = round(o['wall'] * hh / 60, 4); continue
        reach = min(900, 60 + 9 * hh); k = et.query(Point(o['x'], o['z']), predicate='dwithin', distance=reach)
        if len(k) > 160: k = k[np.argsort(-ew[k] / (30 + np.hypot(ex[k] - o['x'], ez[k] - o['z'])))[:160]]
        if not len(k): continue
        half = math.sqrt(o['area']) / 2; s, d = city.skyline(ex[k], ez[k], ey[k], np.full(len(k), o['x']), np.full(len(k), o['z']), far=half + 4); d = np.maximum(d - half * .8, 8); g = city.at(ground, o['x'], o['z']); up = (g + hh - ey[k]) / d; low = np.maximum(s, (g - ey[k]) / d); o['seen'] = round(float((ew[k] * np.maximum(0, np.arctan(up) - np.arctan(low)) * np.minimum(1.6, 2 * half / d)).sum()), 4)
    say('seen from the road')
    for o in out:
        big = o['h'] > 25 or o['area'] > 1500; doubt = set(o['words']) - {'front', 'new'}; row = o['style'] in OLD and not doubt and o['h'] < 25; near = math.hypot(o['x'] - ELEPHANT.x, o['z'] - ELEPHANT.y)
        o['tier'] = 1 if near < 700 and o['seen'] > 0 and (big or doubt) else 2 if big and o['seen'] > .02 else 3 if doubt and o['seen'] > .002 else 4 if 'front' not in o['words'] and o['seen'] > 0 else 5
        if row and o['tier'] < 4: o['tier'] = 4
        if o['model']: o['tier'] = 9
        o['worth'] = round(o['seen'] * (1.6 if doubt else 1) * (.35 if 'front' in o['words'] and 'front-differs' not in o['words'] else 1), 4)
    out.sort(key=lambda o: (o['tier'], -o['worth'])); save(os.path.join(CARDS, 'audit.json'), out); say('tiers', sorted(collections.Counter(o['tier'] for o in out).items()))


main()
