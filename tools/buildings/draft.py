"""What the machine makes of a building before anybody looks: its parts from the map and the laser, heights from the best source, a face from its age and use."""
import math
import re

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Polygon

import city
from words import Frame, USUAL

LETTERS = 'ABCDEFGHJKLMNP'; HOMES = ('apartments', 'residential', 'house', 'terrace', 'dormitory', 'hotel', 'detached', 'semidetached_house')
OLD = {'georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'mews', 'pub', 'warehouse', 'portland-commercial', 'edwardian-baroque', 'interwar-stone', 'church', 'station', 'landmark'}


def polys(g): return [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > .5]


def frame_of(shape):
    """The way most of its walls run."""
    c = np.concatenate([np.asarray(q.exterior.coords) for q in polys(shape)]); d = np.concatenate([np.diff(np.asarray(q.exterior.coords), axis=0) for q in polys(shape)]); L = np.hypot(*d.T); a = np.arctan2(d[:, 1], d[:, 0]) * 4; h = (L ** 1.5 * np.exp(1j * a)).sum(); t = math.degrees(np.angle(h) / 4) if abs(h) > 1e-6 else 0.  # direction of the walls against east, turning towards south
    f = Frame(0, 0, t); q = f.own(c); return Frame(*f.world([q.min(0)])[0], t)


def steps(h, mask, least):
    """Levels of flat roofs: heights that many cells share, some metres apart."""
    from scipy.ndimage import gaussian_filter1d
    v = h[mask]; lo, hi = v.min(), v.max(); n, e = np.histogram(v, bins=np.arange(lo - 2, hi + 2.5, .5)); s = gaussian_filter1d(n.astype(float), 1.2); c = (e[1:] + e[:-1]) / 2; top = [i for i in range(1, len(s) - 1) if s[i] >= s[i - 1] and s[i] > s[i + 1]]; got = []
    for i in sorted(top, key=lambda i: -s[i]):
        w = np.abs(v - c[i]) < 1.4
        if w.sum() >= least and all(abs(c[i] - g) > 2.6 for g in got): got.append(float(np.median(v[w])))
    return sorted(got)


def square(q, f, tol=1.3):
    """Corners a laser left ragged, put on the lines of the building."""
    r = np.asarray(q.simplify(tol).exterior.coords)[:-1]
    if len(r) < 4: r = np.asarray(shapely.minimum_rotated_rectangle(q).exterior.coords)[:-1]
    p = f.own(r).copy(); n = len(p)
    for _ in range(2):
        for i in range(n):
            j = (i + 1) % n; d = np.abs(p[j] - p[i])
            if d[0] < .3 * d[1] or d[0] < tol: p[i, 0] = p[j, 0] = (p[i, 0] + p[j, 0]) / 2
            elif d[1] < .3 * d[0] or d[1] < tol: p[i, 1] = p[j, 1] = (p[i, 1] + p[j, 1]) / 2
    g = shapely.make_valid(Polygon(p)); g = max(polys(g), key=lambda x: x.area) if polys(g) else None
    return shapely.make_valid(Polygon(f.world(np.asarray(g.exterior.coords)[:-1]))) if g is not None and g.area > .6 * q.area else q


def from_laser(shape, f, ground):
    """[(outline, top)] from the laser, highest first, together the whole outline; None if it is one level or a pitched roof."""
    from rasterio.features import shapes
    from rasterio.transform import Affine
    from scipy.ndimage import label, median_filter
    x0, z0, h = city.laser(shape); gx, gz = np.meshgrid(np.arange(h.shape[1]) + x0 + .5, np.arange(h.shape[0]) + z0 + .5); inn = shapely.contains_xy(shape, gx, gz); core = shapely.contains_xy(shape.buffer(-1.1), gx, gz) & np.isfinite(h)
    if core.sum() < 60: return None
    m = median_filter(np.where(np.isfinite(h), h, np.nanmedian(h)), 3); lv = [v for v in steps(m, core & (m > ground + 2.3), max(28, .035 * core.sum())) if v > ground + 2.4]
    if len(lv) < 2: return None
    near = np.abs(m[..., None] - np.array(lv)); k = near.argmin(-1); far = near.min(-1)[core]
    if (far < 1.3).mean() < .5: return None  # slopes, not levels
    yard = core & (m < ground + 2.3); out, taken = [], Polygon()
    for i in range(len(lv) - 1, -1, -1):
        lab, n = label((k >= i) & inn & ~yard) if i else (None, 0)
        if i == 0: g = shape.difference(taken.buffer(.05)).buffer(-.5, join_style='mitre').buffer(.5, join_style='mitre'); out += [(q, lv[0] - ground) for q in polys(g) if q.area > 25]; break
        for s, val in shapes(lab.astype(np.int32), mask=lab > 0, transform=Affine(1, 0, x0, 0, 1, z0)):
            q = shapely.geometry.shape(s)
            if q.area < max(26, .03 * shape.area): continue
            q = square(Polygon(q.exterior).buffer(.45, join_style='mitre'), f).intersection(shape); rest = q.difference(taken.buffer(.05)) if not taken.is_empty else q
            for r in polys(rest.buffer(-.7, join_style='mitre').buffer(.7, join_style='mitre')):
                if r.area < max(24, .025 * shape.area): continue
                w = shapely.contains_xy(r.buffer(-.9), gx, gz); out.append((r, float(np.median(m[w])) - ground if w.sum() > 6 else lv[i] - ground)); taken = taken.union(r)
    return out if len(out) > 1 else None


def merged(items):
    """Pieces that touch and end at the same height are one part. [(polygon, dict)]"""
    items = list(items)
    while True:
        t = STRtree([q for q, _ in items]); best = None
        for i, j in zip(*t.query([q.buffer(.25) for q, _ in items], predicate='intersects')):
            if i >= j: continue
            (p, a), (q, b) = items[i], items[j]; d = abs(a['top'] - b['top']); same = d < 1.1 and abs(a['base'] - b['base']) < 1.5 and a['roof'] == b['roof']; small = min(p.area, q.area) < 14 or len(items) > 12 and abs(a['base'] - b['base']) < 3
            if same or small: s = (0 if same else 1, d + .004 * min(p.area, q.area)); best = min(best, (s, i, j)) if best else (s, i, j)
        if not best or best[0][0] and len(items) <= 12 and min(items[best[1]][0].area, items[best[2]][0].area) >= 14: return items
        _, i, j = best; (p, a), (q, b) = items[i], items[j]; big = a if p.area >= q.area else b; g = p.union(q).buffer(.15, join_style='mitre').buffer(-.15, join_style='mitre'); g = max(polys(g), key=lambda x: x.area); k = dict(big, pieces=None if None in (a.get('pieces'), b.get('pieces')) else a['pieces'] + b['pieces'], levels=max(a['levels'] or 0, b['levels'] or 0) or None); items = [x for n, x in enumerate(items) if n not in (i, j)] + [(Polygon(g.exterior), k)]


def hexed(c):
    c = str(c or '').strip().lower(); names = dict(white='#dcdad4', grey='#8f8f8c', gray='#8f8f8c', black='#2c2d2f', brown='#7a5f4c', red='#8d5641', beige='#c4b48f', yellow='#8b7a62', blue='#5c7186', green='#5d6e5c', cream='#d8d0b8', silver='#a8abad', orange='#b0643c', maroon='#6e3a32', tan='#b09a78')
    if re.fullmatch(r'#[0-9a-f]{6}', c): return c
    if re.fullmatch(r'#[0-9a-f]{3}', c): return '#' + ''.join(x * 2 for x in c[1:])
    return names.get(c.replace('light', '').replace('dark', '').strip('_ '))


def looks(o, t, parts):
    """A first face. Old styles keep the city's own drawing; what is modern gets a pattern."""
    style = o['style']; home = o['kind'] in HOMES or t.get('tourism') == 'hotel'; col = hexed(t.get('building:colour') or t.get('building:facade:colour')); mat = {'brick': 'brown-brick', 'concrete': 'concrete', 'stone': 'portland-stone', 'glass': 'glass', 'metal': 'metal', 'plaster': 'render', 'limestone': 'portland-stone', 'cladding': 'cladding', 'stucco': 'stucco', 'timber_framing': 'timber', 'wood': 'timber', 'metal_plates': 'metal', 'mirror': 'glass', 'cement_block': 'concrete', 'sandstone': 'bath-stone'}.get(str(t.get('building:material', '')).split(';')[0])
    if style in OLD and o['h'] < 40:
        f = dict(style=style)
        if col and mat and mat != 'glass': f['wall'] = dict(material=mat, colour=col)
        return {'main': f}
    if mat == 'glass' or (not home and style in ('glass-tower', 'modern-glass') and mat is None): f = dict(kind='curtain', bay=1.5, frame='#3a3d40', glass=col or '#5c6e78', spandrel=.8, panel=dict(material='metal', colour='#4a5257'))
    elif home: m = mat or ('concrete' if style == 'postwar-concrete' else 'brown-brick'); f = dict(kind='windows', wall=dict(material=m, colour=col or USUAL[m]), frame='#2c2e30', glass='#50565a', bay=3.4, win=[1.7, 1.9, .5])
    else: m = mat or 'concrete'; f = dict(kind='bands', wall=dict(material=m, colour=col or USUAL[m]), frame='#3a3d40', glass='#4c5358', bay=1.5, win=[1.5, 1.8, .9])
    return {'main': f}


def make(o):
    """The draft sheet of an audited building, its frame, its outline, and where its height comes from."""
    R = city.records(); W = city.wholes()[o['id']]; P = [R[k] for k in W['pieces']]; m = P[0]; t = m['tags']; ground = m['ground']; shape = shapely.make_valid(shapely.union_all([p['poly'].buffer(.06, join_style='mitre') for p in P]).buffer(-.05, join_style='mitre')); f = frame_of(shape); home = o['kind'] in HOMES; doubt = set(o['words']); why = []
    items = [(p['poly'], dict(top=round(p['eaves'] - ground, 1), base=round(p['base'] - ground, 1) if p['base'] - ground > 1.8 else 0, roof=(p['roof'], round(p['ridge'] - p['eaves'], 1)) if p['ridge'] - p['eaves'] > .8 else ('flat', 0), levels=city.num(p['tags'].get('building:levels')), pieces=[p['bid']], src=p['src'])) for p in P]
    mapped = any(p['tags'].get('_part') for p in P); young = o['year'] and o['year'] >= int(o['flown'][:4]); flat = all(d['roof'][0] == 'flat' for _, d in items); cut = None
    if o['laser'] and not mapped and not young and 'no-laser' not in doubt and shape.area > 240 and (flat or shape.area > 900): cut = from_laser(shape, f, ground)
    if cut and o['style'] in OLD and max(h for q, h in cut if q.area > .08 * shape.area) - min(h for q, h in cut if q.area > .08 * shape.area) < 7: cut = None  # a mansard and its chimneys, not blocks of different height
    if cut: items = [(q, dict(top=round(h, 1), base=0, roof=('flat', 0), levels=None, pieces=None, src='laser')) for q, h in cut]; why.append(f'parts and heights from the laser of {o["flown"][:7]}')
    else: why.append(('parts from the map' if mapped else 'outline from the map') + ', heights ' + {'laser': f'from the laser of {o["flown"][:7]}', 'tag': 'from the height on the map', 'levels': 'reckoned from the number of floors', 'new': 'GUESSED from the neighbours', 'guess': 'GUESSED'}.get(items[0][1]['src'], '?'))
    for q, d in sorted(items, key=lambda i: i[1]['base']):  # one on another: the lower ends where the upper begins
        if not d['base']: continue
        under = [e for p, e in items if e is not d and e['base'] < d['base'] - 1 and p.intersection(q).area > .6 * q.area]
        for e in under:
            if e['top'] > d['base'] + 1.5 and (e['levels'] or 99) < 4: e['top'] = d['base']
        if under and d['base'] > max(e['top'] for e in under) + .5: h = max(3., d['top'] - d['base']); d['base'] = max(e['top'] for e in under); d['top'] = round(d['base'] + h, 1)
    items = merged(items); tall = max(d['top'] + d['roof'][1] for _, d in items); best = o['tag'] or (o['wiki'][0][1] if o['wiki'] else None); storey = 3.05 if home else 3.8
    if best and best > 8 and abs(tall - best) > max(2.5, .06 * best) and (doubt & {'low', 'high', 'no-laser'} or young):
        k = max(items, key=lambda q: q[1]['top'])[1]; was = k['top']
        for _, d in items: d['top'] = round(best, 1) if d['top'] > was - 2 else d['top']
        why.append(f'the top set to {best:g} m as ' + ('the map' if o['tag'] else 'Wikidata') + ' says')
    items.sort(key=lambda q: (0 if q[1]['top'] > .8 * tall else 1, -q[0].area)); items = items[:14]; sheet = dict(parts={}, faces=looks(o, t, items))
    if o['name']: sheet['name'] = o['name'][:60]
    for n, (q, d) in zip(LETTERS, items):
        roof = dict(kind=d['roof'][0] if d['roof'][0] in ('flat', 'gable', 'hip', 'mansard', 'pyramid', 'dome') else 'flat'); roof.update({'rise': d['roof'][1]} if roof['kind'] != 'flat' else {}); H = d['top'] - d['base']; lev = d['levels'] or (o['floors'] if len(items) == 1 or n == 'A' else None); fl = int(lev) if lev and 2.5 < H / lev < 5.6 else max(1, round((H - (1.5 if H > 9 else .3)) / storey))
        p = dict(top=d['top'], floors=fl, roof=roof, look='main')
        if d['base']: p['base'] = d['base']
        if d['pieces'] and len(d['pieces']) == 1: p['piece'] = d['pieces'][0]
        else: p['shape'] = [[round(float(a), 2), round(float(b), 2)] for a, b in f.own(np.asarray(q.simplify(.25).exterior.coords)[:-1])]
        if H > 18 and roof['kind'] == 'flat' and next(iter(sheet['faces'].values())).get('kind'): roof['plant'] = 3
        sheet['parts'][n] = p
    return sheet, f, shape, '; '.join(why)


def shapes_of(sheet, f):
    """World outlines of the parts, by letter."""
    R = city.records(); by = {}
    out = {}
    for n, p in sheet['parts'].items():
        if 'shape' in p: out[n] = shapely.make_valid(Polygon(f.world(p['shape'])))
        else:
            if not by: by = PIECES() or {}
            out[n] = R[by[p['piece']]]['poly']
    return out


_by = {}
def PIECES():
    if not _by: _by.update({r['bid']: k for k, r in enumerate(city.records())})
    return _by
