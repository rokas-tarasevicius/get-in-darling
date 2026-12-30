"""Recover vertical faces from triangulated points in the registered camera frames."""
from collections import defaultdict
import hashlib
import sys

import numpy as np
import orjson
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from fit import VERSION, XZ, length
from poses import frame, raw, records
from pairs import published
from survey import ROOT, WORK, read, write, world


class FrontIndex:
    def __init__(self, fronts):
        self.fronts = fronts
        self.a = np.array([f['a'] for f in fronts])
        edge = np.array([f['b'] for f in fronts])-self.a
        self.length = length(edge)
        self.t = edge/self.length[:,None]
        self.n = self.t[:,::-1]*[-1,1]
        count = np.ceil(self.length/1.25).astype(int)
        self.ids = np.repeat(np.arange(len(fronts)), count)
        u = (np.arange(len(self.ids))+.5-np.repeat(count.cumsum()-count,count))/count[self.ids]
        self.tree = cKDTree(self.a[self.ids]+u[:,None]*edge[self.ids])

    def measure(self, p, cameras, quality, sources, camera_ids):
        distance, hits = self.tree.query(p[:,XZ],distance_upper_bound=4.)
        valid = distance < 4.
        ids = self.ids[hits[valid]]
        pts = p[valid]
        eye = cameras[valid]
        q = quality[valid]
        camera_ids = camera_ids[valid]
        # Only front-facing segments, and only samples within their own span.
        v = pts[:,XZ]-self.a[ids]
        u = np.sum(v*self.t[ids], axis=1)
        depth = np.sum((eye[:,XZ]-self.a[ids])*self.n[ids], axis=1)
        use = np.where((u > .1)&(u < self.length[ids]-.1)&(depth > 2)&(depth < 31))[0]
        idx = use[np.argsort(ids[use])]
        for l in np.split(idx, np.flatnonzero(np.diff(ids[idx]))+1):
            if len(l) < 22:
                continue
            i = ids[l[0]]
            f = self.fronts[i]
            x, y, out = u[l], pts[l,1]-f['pavement'], v[l]@self.n[i]
            upper = (y>3.5)&(y<min(30,max(12,f['ridge']-f['pavement']+4)))
            if upper.sum() < 18:
                continue
            hist, edges = np.histogram(out[upper],np.arange(-4,4.05,.1))
            centre = edges[np.argmax(np.convolve(hist,[1,2,2,2,1],'same'))]+.05
            close = abs(out-centre)<.32
            inlier = close&upper
            support = int(inlier.sum())
            if support < max(16, .22*upper.sum()):
                continue
            spread = np.ptp(x[inlier])
            if spread < min(2.5,.55*f['length']) or np.ptp(y[inlier])<2.:
                continue
            # Independent estimate of wall angle and of offsets at the two ends.
            test = x[inlier]-f['length']/2
            A = np.c_[test,np.ones(len(test))]
            slope, offset = np.linalg.lstsq(A,out[inlier],rcond=None)[0]
            if abs(slope)>.2:
                continue
            heights = y[close & (y>3.5)&(y<max(35,f['ridge']-f['pavement']+9))]
            peak = float(np.percentile(heights,99)) if len(heights)>45 else None
            entry = dict(setback=round(float(-offset),3), angle=round(float(np.degrees(np.arctan(slope))),3),
                                 top=round(peak,2) if peak else None, points=support,
                                 coverage=round(float(spread/f['length']),3), sure=round(float(np.median(q[l])),3))
            # Nearest camera supporting the most upper-wall samples.
            # The middle shot of this reconstruction can be streets away.
            entry['source'] = sources[np.argmax(np.bincount(camera_ids[l][inlier]))]
            yield f['key'], entry


def transform(file, ids, poses, given):
    """Apply each local similarity about the nearest observed camera, including
    the change in scale. Vertical datum comes from the road and camera height.
    """
    fits = read(WORK/f'fits{VERSION}'/(file.stem+'.json'))
    with np.load(file) as f:
        for j in range(len(f.files)//3):
            views = [i for i in ids if i in fits and fits[i][-1] == j and poses[i]['sure'] >= .24
                     and poses[i]['method']!='features']
            if len(views)<2:
                continue
            origin, p, shots = [f[k+str(j)] for k in ['origin','points','shots']]
            r = Rotation.from_rotvec(shots[:,1:4]).as_matrix()
            basis = frame(*origin[:2])
            cameras = -(shots[:,None,4:]@r)[:,0,:]@basis
            offset = world(origin[None,:2])[0]
            cameras[:,XZ] = cameras[:,XZ]*.99983 + offset
            pts = p@basis
            pts[:,XZ] = pts[:,XZ]*.99983 + offset
            _,k = cKDTree(cameras[:,XZ]).query([given[i][0] for i in views])
            d,near = cKDTree(cameras[k][:,XZ]).query(pts[:,XZ])
            rel = pts-cameras[k[near]]
            use = (d<30)&(rel[:,1]>-.3)&(rel[:,1]<50)
            if use.sum()<20:
                continue
            n = near[use]
            turn = np.array([np.array(poses[i]['R']).T@given[i][1] for i in views])
            scale = np.array([poses[i].get('scale',1+fits[i][5]) for i in views])
            pos = np.array([[poses[i][s] for s in ('x','y','z')] for i in views])
            quality = np.array([poses[i]['sure'] for i in views])
            xyz = pos[n]+np.einsum('ijk,ik->ij',turn[n],rel[use])*scale[n,None]
            yield xyz,pos[n],quality[n],views,n


def signature(fronts):
    return hashlib.sha256(orjson.dumps([(f['key'],f['a'],f['b'],f['pavement'],f['ridge']) for f in fronts])).digest()


def measure_clouds(priority, fronts, poses, groups, xz, final=False):
    index = FrontIndex(fronts)
    dist = index.tree.query(xz,distance_upper_bound=36)[0]
    near = {q.get('cluster') for q,d in zip(poses.values(),dist) if d<36}
    # Keep pre-curve observations strictly separate from post-fit proof.
    folder = WORK / (f'verified{VERSION}' if final else f'walls{VERSION}') / str(priority)
    geometry_stamp = signature(fronts)
    changed = []
    active = []
    for cid,ids in groups.items():
        if cid not in near or not (WORK/f'fits{VERSION}'/(cid+'.json')).exists():
            continue
        dst = folder/(cid+'.json')
        active.append(dst)
        stamp = hashlib.sha256(geometry_stamp+orjson.dumps([(i,poses[i]) for i in sorted(ids)])).hexdigest()[:16]
        if not dst.exists() or read(dst).get('input') != stamp:
            changed.append((cid,ids,dst,stamp))
    if changed:
        required = {i for _,ids,_,_ in changed for i in ids}
        given = raw(records(only=required))
        for n,(cid,ids,dst,stamp) in enumerate(changed,1):
            part = []
            known = [i for i in ids if i in given]
            for points,eye,quality,views,indices in transform(WORK/'cloud'/(cid+'.npz'),known,poses,given):
                for key,entry in index.measure(points,eye,quality,views,indices):
                    part.append(dict(key=key,sequence=poses[entry['source']]['sequence'],**entry))
            write(dst,dict(n=len(ids),input=stamp,walls=part))
            if n%100==0:
                print(n,"clouds measured", flush=True)
    print(priority, len(changed), "new clouds checked against",len(fronts),"fronts",flush=True)
    return active


def run(priority=None):
    # A numbered pass provides observations for the spline. The unnumbered
    # pass verifies only published cameras in areas that have started.
    final = priority is None
    # A new fit can also move a track that crosses an earlier area.
    areas = [p for p in range(1,5) if p==priority or (WORK/f'walls{VERSION}'/str(p)).exists()]
    poses = published()
    groups = defaultdict(list)
    for i,q in poses.items():
        if q.get('cluster'):
            groups[q['cluster']].append(i)
    xz = np.array([[q['x'],q['z']] for q in poses.values()])
    fronts = read(ROOT/'photos/fronts.json')
    active = []
    for area in areas:
        walls = [f for f in fronts if f['priority']==area and f['length']>=1.7]
        if walls:
            active.extend(measure_clouds(area,walls,poses,groups,xz,final))
    return active


if __name__=='__main__':
    run(int(sys.argv[1]))
