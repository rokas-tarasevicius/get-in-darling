"""Bring forward the story roads and the streets that connect them."""
import numpy as np
from scipy.spatial import cKDTree

from landmarks import LANDMARKS
from survey import ROOT, WORK, fetch, read


def corridors():
    samples = []
    for name,priority,line in read(WORK/'map.json')['roads']:
        if priority != 2 and name != 'Charing Cross Road':
            continue
        pts = np.reshape(line,(-1,2))
        for a,b in zip(pts,pts[1:]):
            samples.extend(np.linspace(a,b,int(np.linalg.norm(a-b)/6)+2))
    return cKDTree(samples)


def run():
    roads = corridors()
    catalogue = np.load(ROOT/'photos/catalog.npy',mmap_mode='r')
    pano = catalogue[catalogue['pano']]
    xz = np.c_[pano['x'],pano['z']]
    near = roads.query(xz,distance_upper_bound=38)[0]<38
    known = {m['id'] for f in (WORK/'meta').glob('*/*.json') for m in read(f)
             if not m.get('cluster') or (WORK/'cloud'/(m['cluster']+'.npz')).exists()}
    ids = [str(i) for i in pano['id'][near][np.argsort(-pano['time'][near])] if str(i) not in known]
    ids.extend(a.image for a in LANDMARKS if a.image not in known)
    for f in read(ROOT/'photos/fronts.json'):
        if f['priority'] not in (1,2):
            continue
        file = ROOT/'photos'/f['key']/'meta.json'
        if file.exists():
            ids.extend(str(q['id']) for q in read(file)['pictures']
                       if q.get('provider','Mapillary')=='Mapillary' and str(q.get('id','')).isdigit()
                       and str(q['id']) not in known)
    print(int(near.sum()),'panoramas along the survey routes',flush=True)
    fetch(list(dict.fromkeys(ids)),'routes',4)


if __name__=='__main__':
    run()
