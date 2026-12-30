"""Find change candidates. Neither a blank image nor a missing point proves demolition."""
from collections import defaultdict
import hashlib

import numpy as np
import orjson
from scipy.spatial import cKDTree
import shapely


def unmapped(points, eye, quality, tree, source, sequence):
    """Vertical patches out in open space. Test support against all map walls,
    not just fronts, so an end wall at a street corner cannot count as new.
    """
    good = (quality>=.5)&(points[:,1]>eye[:,1]+1)&(points[:,1]<eye[:,1]+17)
    pts = points[good]
    if len(pts)<120:
        return []
    pts = pts[tree.query(pts[:,[0,2]],distance_upper_bound=4)[0]>4]
    if len(pts)<120:
        return []
    hits = []
    rng = np.random.default_rng(33)
    for k in range(3):
        if len(pts)<100:
            break
        xz = pts[:,[0,2]]
        peak = 0
        for u,v in rng.integers(0,len(pts),size=(70,2)):
            delta = xz[u]-xz[v]
            span = np.linalg.norm(delta)
            if span<3 or span>28:
                continue
            n = delta[::-1]*[-1,1]/span
            mask = abs((xz-xz[u])@n)<.17
            score = mask.sum()
            if score>peak:
                peak,best,axis = score,mask,delta/span
        if peak<95:
            break
        wall = pts[best]
        pts = pts[~best]
        centre = np.mean(wall[:,[0,2]],axis=0)
        u = (wall[:,[0,2]]-centre)@axis
        lo,hi = np.percentile(u,[3,97])
        if hi-lo < 6 or hi-lo>60 or np.ptp(wall[:,1])<6:
            continue
        bins = np.linspace(lo,hi,7)
        if sum(np.sum((u>=a)&(u<b))>=7 for a,b in zip(bins,bins[1:]))<5:
            continue
        hits.append(dict(a=np.round(centre+lo*axis,2).tolist(),b=np.round(centre+hi*axis,2).tolist(),
                         sequence=sequence,source=source,points=int(peak)))
    return hits


def new_flags(lines, buildings):
    """Require independent sequences to see the same plane outside footprints."""
    if not lines:
        return []
    a,b = (np.array([v[k] for v in lines]) for k in ('a','b'))
    centre = (a+b)/2
    t = (b-a)/np.linalg.norm(b-a,axis=1)[:,None]
    tree = cKDTree(centre)
    used = set()
    out = []
    for i,j in sorted(tree.query_pairs(6)):
        if i in used or j in used or lines[i]['sequence']==lines[j]['sequence']:
            continue
        if abs(t[i]@t[j])<.999 or abs((centre[i]-centre[j])@ (t[i,::-1]*[-1,1]))>.35:
            continue
        if len(buildings.query(shapely.LineString([a[i],b[i]]),predicate='intersects')):
            continue
        used.update((i,j))
        x,z = np.floor(centre[i]/256).astype(int)
        out.append(dict(kind='new',tile=f'{x}_{z}',a=lines[i]['a'],b=lines[i]['b'],
                        sources=[lines[i]['source'],lines[j]['source']],sure=.38))
    return out


def gone_flags(poses, fronts, buildings, polygons):
    """Multiple recent surveys traversing the interior are evidence to revisit
    an outline. An arcade or undercroft is also possible, so never auto-apply.
    """
    visits = defaultdict(lambda:defaultdict(list))
    for i,q in poses.items():
        if q['sure']<.53 or q['captured']<1735689600000:
            continue
        p = shapely.Point(q['x'],q['z'])
        for k in buildings.query(p,predicate='within'):
            if p.distance(polygons[k].boundary)>2:
                visits[k][q['sequence']].append((i,p))
    candidates = {}
    for k,seqs in visits.items():
        paths = [s for s in seqs.values() if len(s)>=3 and any(b.distance(s[0][1])>4 for _,b in s)]
        if len(paths)>=2:
            candidates[k] = [s[0][0] for s in paths]
    if not candidates:
        return []
    out = []
    for f in fronts:
        a,b = np.array(f['a']),np.array(f['b'])
        for k in buildings.query(shapely.Point((a+b)/2),predicate='dwithin',distance=.26):
            if k in candidates and polygons[k].boundary.distance(shapely.Point(a))<.05:
                out.append(dict(kind='gone',key=f['key'],tile=f['tile'],building=f['building'],edges=f['edges'],
                                sources=candidates.pop(k),sure=.35))
    return out


def changes(rings, poses, fronts, lines):
    shapes = [shapely.Polygon(np.reshape(r[0],(-1,2)),[np.reshape(h,(-1,2)) for h in r[1:]])
              for r in rings if len(r[0])>=6]
    buildings = shapely.STRtree(shapes)
    return new_flags(lines, buildings)+gone_flags(poses,fronts,buildings,shapes)


def run():
    from survey import ROOT,WORK,read,write
    from pairs import published
    from poses import raw,records
    from evidence import transform, VERSION
    meta = records()
    poses = published()
    given = raw(meta)
    groups = defaultdict(list)
    for i,p in poses.items():
        if i in meta and p.get('cluster'):
            groups[p['cluster']].append(i)
    walls = np.array(read(WORK/'map.json')['walls'])
    a,delta = walls[:,:2],walls[:,2:4]-walls[:,:2]
    count = np.maximum(1,np.ceil(np.linalg.norm(delta,axis=1))).astype(int)
    ix = np.repeat(np.arange(len(walls)),count)
    u = (np.arange(len(ix))+.5-np.repeat(count.cumsum()-count,count))/count[ix]
    tree = cKDTree(a[ix]+delta[ix]*u[:,None])
    del walls,a,delta,count,ix,u
    lines = []
    for cid,ids in groups.items():
        if not (WORK/f'fits{VERSION}'/(cid+'.json')).exists():
            continue
        cache = WORK/f'planes{VERSION}'/(cid+'.json')
        stamp = hashlib.sha256(orjson.dumps([(i,poses[i]) for i in sorted(ids)])).hexdigest()[:16]
        old = read(cache) if cache.exists() else {}
        if not isinstance(old,dict) or old.get('input')!=stamp:
            findings = []
            for p,eye,q,views,indices in transform(WORK/'cloud'/(cid+'.npz'),ids,poses,given):
                for line in unmapped(p,eye,q,tree,None,None):
                    mid = (np.asarray(line['a'])+line['b'])/2
                    camera = views[indices[np.argmin(np.linalg.norm(p[:,[0,2]]-mid,axis=1))]]
                    line.update(source=camera,sequence=poses[camera]['sequence'])
                    findings.append(line)
            old = dict(input=stamp,lines=findings)
            write(cache,old)
        lines.extend(old['lines'])
    del tree,meta,given,groups
    flags = changes(read(ROOT/'photos/rings.json'),poses,read(ROOT/'photos/fronts.json'),lines)
    write(WORK/'changes.json',flags)
    print(len(flags),'change candidates')


if __name__=='__main__':
    run()
