"""What is to be baked, in which order, and what is baked already."""
import os
import re
from collections import defaultdict
from pathlib import Path

import numpy as np

from bake import VERSION
from bench import ROOT, WORK, key, measurements, read, signature
from long import LONG

CODE = max(p.stat().st_mtime for p in Path(__file__).parent.glob('*.py'))
SOHO = ['greek-street', 'old-compton-street', 'dean-street', 'frith-street', 'wardour-street', 'wardour-south']


def folder(tile, k): return WORK / 'fronts' / tile / k.replace('/', '_')


def load(path):
    try: return read(path)
    except (OSError, ValueError): return None


def weights():
    """How much a player sees of a wall: seconds in view times its length, by tile/building_edge."""
    return {k: weight * length for k, _, _, _, length, weight in read(ROOT / 'queue/walls.json')}


def served(st):
    """Says of a front on this bench whether any of its pictures stands before it, by the same rule as `bench.cameras`."""
    s = [s for s in st['shots'] if not s.get('unfitted') and s.get('by') and 'front' not in s]; at, day = np.array([(s['x'], s['z']) for s in s]).reshape(-1, 2), np.array([s['day'] for s in s])
    def some(q):
        if not len(s): return False
        a = np.array(q['a']); along = np.subtract(q['b'], a); along = along / np.linalg.norm(along); v = at - a; x, d = v @ along, v @ np.array([-along[1], along[0]]) + q['push']
        return bool(((d > 2.2) & (d < 24) & (x > -1.3 * d) & (x < q['length'] + 1.3 * d) & (day >= q.get('since', '2024-01'))).any())
    return some


def fronts():
    """Every measured front with the bench its pictures lie on: street, tile, key, side, metres along, weight, mark of measurement and pictures."""
    measured, rank, found, on = measurements(), weights(), {}, defaultdict(list)
    for file in sorted((ROOT / 'hand').glob('*/street.json')):
        st = load(file)
        if not st: continue
        shots = signature(sorted([s['id'] for s in st['shots'] if not s.get('unfitted')] + [s['file'] for s in st.get('squared', [])]))[:16]; many = len(st['shots']); some = served(st)
        for q in st['fronts']:
            k = q['tile'], key(q); f = measured.get(k)
            if not f or f['edges'] != q['edges']: continue
            on[k].append(file.parent.name)
            # A house on a corner lies on two benches. One without a picture of it is no use; the one it was read on is the better (a reader's batch before a bench on which only the old numbers were tried), then the one that faces it, with the most pictures near by.
            score = (some(q) or any(x.get('front') == q.get('key') for x in st.get('squared', [])), ('batch' in q) + (q.get('batch', 'second') != 'second'), q.get('sure') or 0, -abs(q.get('offset', 99)), many)
            if k not in found or score > found[k][0]: found[k] = score, dict(front=f, street=file.parent.name, tile=k[0], key=k[1], side=q['side'], s=q['s'], weight=rank.get(k[0] + '/' + k[1].replace('/', '_'), 0.), revision=signature(f), shots=shots)
    return [dict(v, beside=[s for s in on[k] if s != v['street']]) for k, (_, v) in found.items()]


SUN = re.compile(r'\b(sun|sunny|sunlit|shadow|shade|bleach|burnt|glare|dark|black|night)', re.I)
MEND = re.compile(r'\b(lamp|post|pole|sign|signal|tree|leaves|leaf|branch|bush|plant|foliage|van|car|cars|bus|lorry|truck|taxi|people|person|somebody|man|woman|pedestrian|cyclist|blur|smear|ghost|torn|doubled?|seam|scaffold|haze|soft|warped)', re.I)
WRONG = re.compile(r'\b(measured|wrong|not match|does not|mismatch|shifted|another house|neighbour)', re.I)


def second(r, vote):
    """Whether a front that an inspector turned down gets a second baking, and without what: the 'picture' that carried it, or its whole 'drive' when the light was at fault.
    None when another photograph cannot help (the measurement or the house is wrong), there is no other, or it has had its second baking."""
    why = vote.get('why') or ''
    if r.get('avoid') or r['failed'] or r.get('views', 0) < 2 or WRONG.search(why) or not r.get('primary'): return None
    return 'drive' if SUN.search(why) else 'picture' if MEND.search(why) else None


def chance(r):
    """Whether an inspector should see a front that the baker thinks unlike its photograph. Of those just above the baker's limit (0.2) people accept 41 of 100, at 0.3 63 and beyond 0.4 88, evenly rising, and no other
    number tells the good ones: so the upper half of what lies below the limit is worth a look, and a little more where nearly all edges of windows were found in their places."""
    return r['failed'] == ['does not look like it'] and (r['mark'] >= .15 or r['mark'] >= .12 and r.get('support', 0) >= max(12, .8 * r.get('tested', 0)))


def state(item):
    """'bake', 'look' (waits for an inspector), 'no', or the verdict it has: 'ok', 'upper', 'trim'. And its report."""
    d = folder(item['tile'], item['key']); r = load(d / 'report.json')
    if not r or r.get('revision') != item['revision'] or 'at' not in r: return 'bake', None
    if 'baker fell over' in r['failed'] and r['at'] < CODE: return 'bake', r          # says something about the code, not about the front
    v = load(d / 'review.json'); given = v and v.get('at') == r['at'] and v['verdict']
    if given and given != 'no': return given, r
    # A long front that was baked in one piece, and that nobody has accepted: again, in sections.
    if item['front']['length'] > LONG and 'sections' not in r: return 'bake', r
    # Turned down or failed: once more when the baker has got better or there are other pictures.
    if r['v'] != VERSION or ((r['failed'] or given == 'no') and r.get('shots') != item['shots']): return 'bake', r
    if given == 'no' and second(r, v): return 'bake', r
    return ('no' if given == 'no' or r['failed'] and not chance(r) else 'look'), r


def arrived(items):
    """On a computer that only bakes: the fronts whose pictures have all come. `wanted.json` comes with the streets, by street and front;
    a street that is not in it was prepared here, and its pictures are here."""
    asked = load(WORK / 'wanted.json') or {}; have = {e.name[:-4] for e in os.scandir(ROOT / 'hand/panoramas') if e.name.endswith('.jpg')}
    def whole(i):
        if i['street'] not in asked: return True
        w = asked[i['street']].get(i['tile'] + '/' + i['key']); return w is not None and have.issuperset(w)
    return [i for i in items if whole(i)]


def here(items):
    """On a computer that bakes alone: the fronts whose pictures lie here. Those of other streets may have been prepared elsewhere, and a front must not be called 'no picture' for that."""
    have = {e.name[:-4] for e in os.scandir(ROOT / 'hand/panoramas') if e.name.endswith('.jpg')}; full = {}
    def whole(name):
        if name not in full: ids = [s['id'] for s in (load(ROOT / 'hand' / name / 'street.json') or {}).get('shots', []) if 'file' not in s]; full[name] = sum(i in have for i in ids) >= .8 * len(ids)
        return full[name]
    return [i for i in items if whole(i['street'])]


def batches(items, size=8):
    """Neighbours together, because they lie on the same panoramas. Soho first, then what a player sees most."""
    streets = defaultdict(list)
    for i in items: streets[i['street']].append(i)
    out = []
    for name, l in streets.items():
        l.sort(key=lambda i: (i['side'], i['s']))
        for n in range(0, len(l), size): g = l[n:n + size]; out.append((SOHO.index(name) if name in SOHO else len(SOHO), -sum(i['weight'] for i in g) / len(g), name, g))
    return [(name, g) for _, _, name, g in sorted(out, key=lambda b: b[:3])]
