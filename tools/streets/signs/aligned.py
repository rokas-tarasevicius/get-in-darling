"""Take additional sign views from the hand survey's registered cameras. Keep the original readings intact."""
from collections import defaultdict
import json
import os
import sys
from pathlib import Path

from PIL import Image
import numpy as np
from panorama import DATA, VIEWS, key

os.environ['STREETS'] = str(DATA.parent)
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'hand'))
import lens

TARGET = VIEWS/'registered'


def best(f, shots, push):
    a, t, out = lens.frame(f)
    mid = a+t*f['length']*.5
    candidates = []
    for p in shots:
        if p['day'] < '2023-01-01':
            continue
        v = np.array([p['x'], p['z']])-mid
        d, offset = float(v@out)+push, float(v@t)
        if 2.2 < d < 18 and abs(offset)<d*1.3:
            score = abs(offset)+.25*abs(d-7)+p.get('late',0)
            candidates.append((score,p,d,offset))
    return min(candidates, key=lambda q:q[0], default=None)


def run():
    rows = {key(f):f for f in json.loads((DATA/'matched.json').read_text())}
    TARGET.mkdir(exist_ok=True)
    queue = defaultdict(list)
    selected = {}
    for path in sorted((DATA.parent/'hand').glob('*/street.json')):
        data = json.loads(path.read_text())
        for wall in data['fronts']:
            for edge in wall['edges']:
                k = f"{wall['building']}_{edge}"
                f = rows.get(k)
                if not f or f['length']<1.8 or f['length']>40 or (TARGET/(k+'.json')).exists():
                    continue
                a,t,n = lens.frame(wall)
                if max(abs((np.array(f[p])-a)@n) for p in ('a','b'))>.35 or t@lens.frame(f)[1]<.98:
                    continue
                push = wall.get('push',0)
                choice = best(f,data['shots'],push)
                if choice and (k not in selected or choice[0]<selected[k][0][0]):
                    selected[k]=(choice,f,push)
    for (_,shot,depth,offset),f,push in selected.values():
        queue[shot['id']].append((shot,f,push,depth,offset))
    count = 0
    for i,items in queue.items():
        file = DATA.parent/'hand/panoramas'/(i+'.jpg')
        if not file.exists():
            continue
        with Image.open(file) as im:
            width = im.width
        for shot,f,push,depth,offset in items:
            k = key(f)
            px = 96
            im = lens.image(lens.flat(shot,f,px,-1.5,f['length']+1.5,1.5,5,push))
            meta = dict(photo=dict(id=i,date=shot['day'],owner=shot['by']),a=f['a'],b=f['b'],depth=depth,
                        along=offset+f['length']/2,width=width,ppm=px,margin=1.5,top=5,eye=shot['h'])
            im.save(TARGET/(k+'.jpg'), quality=96)
            (TARGET/(k+'.json')).write_text(json.dumps(meta))
            count+=1
        lens.picture.cache_clear()
    print(count, 'registered views added')


if __name__=='__main__':
    run()
