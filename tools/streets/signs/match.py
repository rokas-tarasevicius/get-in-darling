"""Match evidence to real shop units, leaving unresolved conflicts in the private review queue."""
from collections import defaultdict, Counter
import csv
import json
import math
import re
from pathlib import Path

from rapidfuzz.fuzz import ratio
from scipy.spatial import cKDTree
from brands import norm, DATA, KIND, HERE
from sources import save


def address(text):
    m = re.search(r'\b(\d+[a-z]?(?:\s*[-–]\s*\d+[a-z]?)?)\s+([^,]+)', text.lower())
    if not m:
        return ''
    street = re.sub(r'\b(st|rd|ave|sq|ln|pl)\.?$', lambda a: {
        'st':'street','rd':'road','ave':'avenue','sq':'square','ln':'lane','pl':'place'}[a[1]], m[2].strip())
    return norm(m[1]+' '+street)


def near_name(a, b):
    a, b = norm(a), norm(b)
    if not a or not b:
        return 0
    if min(len(a),len(b)) >= 5 and (a.startswith(b) or b.startswith(a)):
        return max(.87, ratio(a,b)/100)
    return ratio(a,b)/100


class Index:
    def __init__(self, name):
        self.rows = json.loads((DATA/(name+'.json')).read_text())
        self.tree = cKDTree([r['p'] for r in self.rows])
        self.by_address = defaultdict(list)
        for r in self.rows:
            r['addr'] = address(r.get('address', r.get('number','')+' '+r.get('street','')))
            if r['addr']:
                self.by_address[r['addr']].append(r)

    def around(self, pos, metres):
        return [self.rows[j] for j in self.tree.query_ball_point(pos, metres)]


def poses(f, x):
    return [a+(b-a)*x/f['length'] for a, b in zip(f['a'], f['b'])]


def match(f, unit, osm, food, overture, houses):
    pos = poses(f, (unit['x0']+unit['x1'])*.5)
    street = f.get('street', '')
    addresses = set(houses[f['building']])
    name = unit['name']
    candidates = []
    for r in osm.around(pos, 22):
        same = r['id'] == 'w'+str(f['building'])
        if r['street'] and street and r['street'] != street and not same and not name:
            continue
        distance = math.dist(pos, r['p'])
        score = 30*near_name(r['name'], name) + 7*same + 6*(r['addr'] in addresses) - distance
        candidates.append((score, r))
    best, primary = max(candidates, key=lambda a: a[0], default=(-100, None))
    if primary and (not name or near_name(primary['name'], name) < .78):
        primary = None
    if primary and primary['addr']:
        addresses = {primary['addr']}
    # Use only an exact street address to fill a blank unit. A postcode centroid can serve an entire block.
    at = [r for a in addresses for r in food.by_address[a] if math.dist(pos, r['p']) < 22]
    nearby = food.around(pos, 18)
    other = [r for r in overture.around(pos, 18) if (r.get('confidence') or 0) >= .65]
    evidence = {}
    if primary:
        evidence['osm'] = primary['id']
    source = 'osm'
    if not name and len(at)==1 and any(r['addr'] in addresses and near_name(r['name'], at[0]['name'])>.83 for r in other):
        if not re.search(r'\b(limited|ltd|t/a|catering|services)\b', at[0]['name'], re.I):
            name = at[0]['name']
            source = 'food'
            unit['kind'] = {'Pub/bar/nightclub':'pub', 'Restaurant/Cafe/Canteen':'restaurant',
                            'Takeaway/sandwich shop':'takeaway', 'Hotel/bed & breakfast/guest house':'hotel'}.get(at[0]['type'],'shop')
    for tag, records in [('food', at+nearby), ('overture', other)]:
        matches = [r for r in records if (near_name(r['name'], name) >= .83 and
                   (not addresses or not r['addr'] or r['addr'] in addresses)) or
                   (primary and tag=='food' and primary['fsa']==r['id'])]
        if matches:
            evidence[tag] = min(matches, key=lambda r: math.dist(pos,r['p']))['id']
    conflicts = [r['id'] for r in at if name and near_name(r['name'], name)<.55]
    return dict(name=name, source=source, kind=unit['kind'], evidence=evidence, conflicts=conflicts,
                brand=primary['brand'] if primary else '', address=sorted(addresses))


def run():
    osm, food, overture = (Index(n) for n in ('osm', 'food', 'overture'))
    houses = defaultdict(set)
    for p, number, street, way in json.loads((DATA/'houses.json').read_text()):
        if way and (a := address(number+' '+street)):
            houses[way].add(a)
    rows = json.loads((DATA/'streets.json').read_text())
    occupied = defaultdict(list)
    for f in rows:
        for unit in f['shops']:
            if unit['name']:
                occupied[norm(unit['name'])].append(poses(f, (unit['x0']+unit['x1'])/2))
    additions = set()
    counts = Counter()
    result = []
    for f in rows:
        shops = []
        for s in f['shops'] or [dict(name='', kind='shop', x0=0, x1=f['length'])]:
            if s['x1']-s['x0'] < 1.2:
                continue
            r = match(f, s, osm, food, overture, houses)
            if r['name']:
                if r['source']=='food':
                    # One record per premises. A different branch across London is not a duplicate.
                    site = r['evidence'].get('food')
                    pos = poses(f, (s['x0']+s['x1'])/2)
                    if (not site or site in additions or any(math.dist(pos,q)<30 for q in occupied[norm(r['name'])])):
                        continue
                    additions.add(site)
                counts.update(r['evidence'].keys())
                counts[r['source']+' names'] += 1
                shops.append(dict(r, x0=s['x0'], x1=min(s['x1'],f['length'])))
        result.append(dict(f, shops=shops))
    save('matched', result)
    print(counts, flush=True)


if __name__ == '__main__':
    run()
