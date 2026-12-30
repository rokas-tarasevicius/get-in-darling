"""Order the remaining work by street and evidence quality. Keep disagreements private."""
from collections import Counter, defaultdict
import json
from pathlib import Path

from brands import DATA, norm
from panorama import key
from sources import save
from streets import FIRST


def run():
    signed = {}
    for file in (DATA/'tiles').glob('*_*.json'):
        for front in json.loads(file.read_text())['fronts']:
            signed[f"{front['building']}_{front['edge']}"] = front['shops']
    source = json.loads((DATA/'matched.json').read_text())
    queue, counts = [], defaultdict(Counter)
    for f in source:
        stem = key(f)
        shops = [s for s in signed.get(stem, []) if s['kind']!='empty']
        if signed.get(stem) and not shops:
            continue
        n = counts[f['street'] if f['priority']==0 else str(f['priority'])]
        n['edges'] += 1
        n['units'] += len(shops)
        n['photo'] += sum(s['source']=='photo' for s in shops)
        n['chain'] += sum('brand' in s for s in shops)
        n['bill'] += sum('show' in s for s in shops)
        n['cuts'] += sum('picture' in r for s in shops for r in s.get('fascia',{}).get('signs',[]))
        if shops and all(s['source']=='photo' for s in shops):
            continue
        conflicts = [c for s in f['shops'] for c in s['conflicts']]
        if conflicts:
            n['conflictingEdges'] += 1
        raw = DATA/'ocr'/(stem+'.json')
        possible = []
        if raw.exists():
            words = json.loads(raw.read_text())
            possible = [r['box'] for r in words['boxes'] if r['score']>.84 and
                        len(norm(r['text']))>3 and r['box'][1]>2.4 and r['box'][2]-r['box'][0]>.65]
        if possible or conflicts or shops:
            queue.append(dict(key=stem, tile=f['tile'], priority=f['priority'], street=f.get('street'),
                              matches=[s['name'] for s in shops], food=conflicts, boxes=possible))
    queue.sort(key=lambda r: (r['priority'], not r['food'], not r['boxes'], not r['matches']))
    save('review',queue)
    save('coverage',counts)
    for street in FIRST:
        c = counts[street]
        print(street,c['units'],'units',c['photo'],'read',c['cuts'],'picture signs',c['conflictingEdges'],'to resolve')


if __name__ == '__main__':
    run()
