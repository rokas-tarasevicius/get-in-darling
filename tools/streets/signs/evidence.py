"""Verify shop changes against a current local trading record and a readable fascia."""
from collections import defaultdict
import json
import math
import re

from brands import DATA, KIND, norm
from match import Index, address, poses
from panorama import key
from sources import save

GENERIC = {'restaurant', 'restaurantbar', 'shop', 'sandwiches', 'hotfood', 'hotel', 'tavern', 'london',
           'grocery', 'freshfood','offlicence', 'coffee', 'takeaway', 'barber', 'barbers','pharmacy','theatre',
           'cinema', 'clothing', 'pizzeria', 'bakery', 'supermarket', 'express', 'convenience', 'drycleaners'}
KINDS = {'Pub/bar/nightclub':'pub', 'Restaurant/Cafe/Canteen':'restaurant',
         'Takeaway/sandwich shop':'takeaway', 'Hotel/bed & breakfast/guest house':'hotel'}


def records(f, unit, osm, food, houses):
    mid = poses(f, (unit['x0']+unit['x1'])*.5)
    addresses = set(unit.get('address', [])) or houses[f['building']]
    candidates = defaultdict(list)
    for source, index in [('osm',osm), ('food',food)]:
        for r in index.around(mid, 18):
            if r['type']=='vacant' or not r['name'] or re.search(r'\b(limited|ltd|t/a|catering|services)\b',r['name'],re.I):
                continue
            if r['addr'] and addresses and r['addr'] not in addresses:
                continue
            exact = r['addr'] in addresses
            if not exact:
                if source!='osm' or r.get('street')!=f.get('street') or not f.get('street'):
                    continue
                # Reject a neighbouring shop, an entrance on the return, or a sign across the road.
                dx, dz = (a-b for a,b in zip(r['p'],f['a']))
                tx, tz = ((b-a)/f['length'] for a,b in zip(f['a'], f['b']))
                along, out = dx*tx+dz*tz,dz*tx-dx*tz
                if not unit['x0']-.5 <= along <= unit['x1']+.5 or not -10<=out<=1:
                    continue
            candidates[norm(r['name'])].append((source, r, exact))
    return candidates


def identify(f, unit, ocr, candidates):
    winners = {}
    for row in ocr['boxes']:
        x, y, end, top = row['box']
        word = norm(row['text'])
        if (len(word)<5 or word in GENERIC or word not in candidates or row['score']<.90
                or not (2.4<=y<top<=5.35) or not .17<top-y<1.20 or end-x<.7
                or x<unit['x0'] or end>unit['x1']):
            continue
        evidence = candidates[word]
        if unit.get('name') and not any(exact for _,_,exact in evidence):
            continue
        if not any(exact or source=='osm' for source,_,exact in evidence):
            continue
        source, winner, _ = sorted(evidence,key=lambda e:(e[0]!='osm',not e[2]))[0]
        name = winner['name']
        if norm(unit.get('name','')) == word and unit.get('kind')!='empty':
            continue
        # Older survey passes can confirm a map name but cannot establish a change this year.
        if unit.get('name') and ocr['date'] < '2026-01-01':
            continue
        kind = KIND.get(winner['type'], KINDS.get(winner['type'],'shop'))
        winners[word] = dict(name=name, kind=kind, date=ocr['date'], geometry=ocr['geometry'],
                             rank=ocr['rank'], reference=[source, winner['id']])
    if len(winners)==1:
        return next(iter(winners.values()))


def run():
    osm, food = Index('osm'), Index('food')
    houses = defaultdict(set)
    for _, number, street, way in json.loads((DATA/'houses.json').read_text()):
        if way and (a := address(number+' '+street)):
            houses[way].add(a)
    out = {}
    for f in json.loads((DATA/'matched.json').read_text()):
        k = key(f)
        file = DATA/'ocr'/(k+'.json')
        if not file.exists():
            continue
        ocr = json.loads(file.read_text())
        if ocr.get('geometry') != [f['a'],f['b']] or not ocr.get('boxes'):
            continue
        for i,unit in enumerate(f['shops'] or [dict(name='',x0=0,x1=f['length'])]):
            found = identify(f,unit,ocr,records(f,unit,osm,food,houses))
            if found:
                out[k+'@'+str(i)] = dict(found, was=unit.get('name',''))
    save('verified',out)


if __name__=='__main__':
    run()
