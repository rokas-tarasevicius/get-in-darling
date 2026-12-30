"""Tie otherwise weak photos to surveyed neighbours on a verified wall.

Keep the two reference images out of adjustment. Use only a third camera
and withhold a quarter of the matched points from its angular fit.
"""
from collections import defaultdict
import sys

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

from pairs import published, photo, fetch_images, flat, features, camera, wall_grid, geometry, unit, PPM
from poses import Map
from survey import ROOT, WORK, read, write


def refine(c, R, target, rays):
    check = np.arange(len(target))%4 == 0
    def error(params):
        delta = np.array([params[0],0.,params[1]])
        turn = Rotation.from_rotvec(params[2:]).as_matrix()
        return unit(target-c-delta)-rays@turn.T
    def fun(params):
        prior = params/np.array([1.,1.,.025,.06,.025])
        return np.r_[error(params)[~check].ravel()/.007,prior]
    param = least_squares(fun,np.zeros(5),loss='soft_l1',max_nfev=30).x
    old = np.linalg.norm(error(np.zeros(5))[check],axis=1)
    new = np.linalg.norm(error(param)[check],axis=1)
    if (np.median(new)>.008 or np.percentile(new,80)>.018 or np.median(new)>.65*np.median(old)
            or np.linalg.norm(param[:2])>2.5 or np.linalg.norm(param[2:])>.09):
        return
    return c+np.array([param[0],0.,param[1]]), R@Rotation.from_rotvec(param[2:]).as_matrix().T, float(np.median(new))


def tie(f, q, source, poses):
    images = [photo(i) for i in [q['ids'][0],source]]
    if any(im is None for im in images):
        return
    a,t,n = geometry(f)
    pts,along,top = wall_grid(f)
    pts[...,0] += n[0]*q['offset']
    pts[...,2] += n[1]*q['offset']
    ims = [flat(im,camera(poses[i]),pts,poses[i]['lens']) for im,i in zip(images,[q['ids'][0],source])]
    matches = features(*ims)
    if matches is None or len(matches[0])<24:
        return
    def xyz(xy):
        u = xy[:,0]/PPM+along[0,0]
        y = f['pavement']+top-(xy[:,1]+.5)/PPM
        return np.c_[a[0]+u*t[0]+n[0]*q['offset'],y,a[1]+u*t[1]+n[1]*q['offset']]
    target,guess = map(xyz,matches)
    keep = (target[:,1]>f['pavement']+2.)&(target[:,1]<f['ridge']+.5)
    target,guess = target[keep],guess[keep]
    if len(target)<20 or np.ptp(target[:,1])<3 or np.ptp(target[:,[0,2]]@t)<2.5:
        return
    c,R = camera(poses[source])
    answer = refine(c,R,target,unit(guess-c))
    if not answer:
        return
    pos,rot,err = answer
    return dict(xz=pos[[0,2]].tolist(),R=rot.tolist(),sure=.36,method='features',
                references=q['ids'],key=f['key'],heldOutDegrees=round(float(np.degrees(err)),3))


def run(priority):
    poses = published()
    checked = {}
    for file in (WORK/'checks'/str(priority)).glob('*.json'):
        checked.update(read(file))
    # A refitted camera must never also be a control in the published comparison.
    controls = {i for path in (WORK/'checks').glob('*/*.json') for q in read(path).values() for i in q['ids']}
    wanted = {}
    for f in read(ROOT/'photos/fronts.json'):
        if f['building']%7==0:
            continue
        q = checked.get(f['key'])
        if not q or q.get('after',10)>.24 or q.get('spread',10)>.15 or q.get('points',0)<15:
            continue
        if abs(q.get('setback',10)+q['offset'])>.22 or min(poses[i]['sure'] for i in q['ids'])<.42:
            continue
        meta = ROOT/'photos'/f['key']/'meta.json'
        if not meta.exists():
            continue
        for image in read(meta)['pictures']:
            i = str(image['id'])
            if i not in controls and i in poses and poses[i]['sure']<.26 and image['angle']<40:
                wanted.setdefault(i,(f,q))
    cache = WORK/f'ties{priority}.json'
    ties = read(cache) if cache.exists() else {}
    todo = [i for i in wanted if i not in ties]
    for j in range(0,len(todo),100):
        batch = todo[j:j+100]
        fetch_images([v for i in batch for v in [i,wanted[i][1]['ids'][0]]],3)
        photo.cache_clear()
        for i in batch:
            fit = tie(*wanted[i],i,poses)
            if fit:
                ties[i] = fit
        write(cache,ties)
    groups = defaultdict(dict)
    for i,q in ties.items():
        if i in poses and i not in controls and poses[i]['sure']<.26:
            groups[poses[i]['sequence']][i] = q
    if groups:
        city = Map()
    for seq,items in groups.items():
        path = ROOT/'poses'/(seq+'.json')
        data = read(path)
        for i,q in items.items():
            x,z = q['xz']
            shot = data['poses'][i]
            y = float(city.ground(np.array([[x,z]]))[0])+shot['h']
            shot.update(x=x,z=z,y=round(y,3),R=q['R'],method=q['method'],sure=q['sure'])
        write(path,data)
    print(len(ties),'feature fits for',len(wanted),'weak views')


if __name__=='__main__':
    run(int(sys.argv[1]))
