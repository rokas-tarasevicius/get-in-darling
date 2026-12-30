"""Independent image check: measure the same feature pairs on both wall projections."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import shutil
import hashlib
import orjson
import sys

import cv2
import numpy as np
from scipy.spatial import cKDTree

from planes import sweep, skyline
from poses import Map, records, raw
from survey import ROOT, WORK, read, write, graph, request

cv2.setNumThreads(1)
PPM = 24
SIFT = cv2.SIFT_create(nfeatures=360, contrastThreshold=.025)
MATCH = cv2.BFMatcher(cv2.NORM_L2)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def geometry(f):
    a, b = np.array(f['a']), np.array(f['b'])
    t = unit(b-a)
    return a, t, np.array([-t[1], t[0]])


def published(only=None):
    poses = {}
    for path in sorted((ROOT/'poses').glob('*.json')):
        s = read(path)
        for i, p in s['poses'].items():
            if only is not None and i not in only:
                continue
            p['sequence'] = s['sequence']
            poses[i] = p
    return poses


def perspective(d, lens):
    """Mapillary focal length normalised to the long side, radial k1,k2."""
    f, k1, k2 = lens['parameters'][:3]
    norm = d[..., :2] / np.maximum(d[..., 2:3], .01)
    r = np.linalg.norm(norm, axis=-1)
    theta = np.arctan(r) if lens['type']=='fisheye' else r
    r2 = theta**2
    factor = f*(1+k1*r2+k2*r2*r2)*theta/np.maximum(r, 1e-9)
    uv = norm*factor[...,None]*[1.,lens['width']/lens['height']]+.5
    return np.where(((d[...,2]>.1)&(1+3*k1*r2+5*k2*r2*r2>.02))[...,None],uv,-1.)


def pano(q):
    return q['lens']['type'] in ('spherical', 'equirectangular')


class Candidates:
    def __init__(self, poses, walls):
        self.poses = poses
        local = {q.get('cluster') for q in poses.values() if q.get('anchor')}
        self.ids = [i for i, q in poses.items() if q.get('method')!='features'
                    and (q.get('cluster') not in local or q.get('anchor')) and (pano(q) or
                    (q['lens']['type'] in ('perspective','fisheye') and len(q['lens'].get('parameters') or [])>=3))]
        self.xz = np.array([[poses[i]['x'], poses[i]['z']] for i in self.ids])
        self.tree = cKDTree(self.xz)
        self.a = walls[:, :2]
        self.v = walls[:, 2:4]-self.a
        self.edges = cKDTree(self.a+self.v/2)
        self.big = np.where(np.linalg.norm(self.v, axis=1)>60)[0]
        self.big_mid = (self.a+self.v/2)[self.big]
        self.big_half = abs(self.v[self.big])/2+29

    def choose(self, f):
        a, t, n = geometry(f)
        mid = a + .5*f['length']*t
        idx = np.array(self.tree.query_ball_point(mid, 28), int)
        if not len(idx):
            return []
        v = self.xz[idx]-mid
        depth, side = v@n, v@t
        use = (depth > 3.) & (depth < 25) & (abs(side) < depth*1.12)
        idx, v, depth, side = idx[use], v[use], depth[use], side[use]
        if len(idx) < 2:
            return []
        # Reject rays crossing intervening buildings. Move the target a little
        # into the street so tiny bends in this front don't occlude it.
        near = self.big[np.all(abs(self.big_mid-mid)<self.big_half,axis=1)]
        ids = np.union1d(np.array(self.edges.query_ball_point(mid, 60), int), near)
        u = self.a[ids]-mid-.35*n
        w = self.v[ids]
        along = v-.35*n
        den = along[:, 0:1]*w[:, 1] - along[:, 1:2]*w[:, 0]
        with np.errstate(divide='ignore', invalid='ignore'):
            ray = (u[:, 0]*w[:, 1]-u[:, 1]*w[:, 0])/den
            wall = (along[:, 1:2]*u[:, 0]-along[:, 0:1]*u[:, 1])/den
        clear = ~np.any((ray > 0)&(ray < .99)&(wall > 0)&(wall < 1), axis=1)
        candidates = []
        for j in np.flatnonzero(clear):
            i = self.ids[idx[j]]
            q = self.poses[i]
            if not pano(q):
                cam = np.array([mid[0]-q['x'],f['pavement']+5-q['y'],mid[1]-q['z']])
                uv = perspective(np.array(q['R'])@cam, q['lens'])
                if not np.all((uv>.08)&(uv<.92)):
                    continue
            score = q['sure']*1.7 - abs(side[j])/depth[j]*.7 - abs(depth[j]-8)*.05 + (q['captured']/3.156e10-56)*.08
            candidates.append((score - (.0 if pano(q) else .25), i, side[j], depth[j]))
        candidates.sort(reverse=True)
        best, pair = -np.inf, []
        for j, (s, i, x, z) in enumerate(candidates[:25]):
            for s2, k, x2, z2 in candidates[j+1:45]:
                gap = abs(x/z-x2/z2)
                if abs(x-x2) < 1.7 or gap < .25 or gap > 1.48:
                    continue
                same = self.poses[i].get('cluster') and self.poses[i]['cluster']==self.poses[k].get('cluster')
                score = s+s2 - abs(gap-.62) + .6*(self.poses[i]['sequence'] == self.poses[k]['sequence']) + (1.5 if same else 0.)
                if score > best:
                    best, pair = score, [i, k]
        return pair


def imagefile(i):
    return WORK/'images'/(i+'.jpg')


def save_thumb(m):
    if m.get('thumb_2048_url'):
        data = request(m['thumb_2048_url'])
        if data and data.startswith(b'\xff\xd8'):
            write(imagefile(m['id']), data)
            return True
    return False


def trim_cache(keep, limit=4*1024**3):
    """Only discard downloadable thumbnails. Keep the current proof batch."""
    files = []
    size = 0
    for path in (WORK/'images').glob('*.jpg'):
        stat = path.stat()
        size += stat.st_size
        if path.stem not in keep:
            files.append((stat.st_mtime_ns,path,stat.st_size))
    if size>limit:
        for _,path,n in sorted(files):
            path.unlink(missing_ok=True)
            size -= n
            if size<=limit:
                break


def fetch_images(ids, workers):
    need = [i for i in dict.fromkeys(ids) if not imagefile(i).exists()]
    if not need:
        return
    trim_cache(set(ids))
    print(len(need), 'thumbnails needed', flush=True)
    with ThreadPoolExecutor(workers) as pool:
        for start in range(0, len(need), 100):
            if shutil.disk_usage(WORK).free < 27*1024**3:
                trim_cache(set(ids),0)
            if shutil.disk_usage(WORK).free < 27*1024**3:
                raise OSError("Low disk space")
            batch = graph(need[start:start+100], 'id,thumb_2048_url')
            n = sum(pool.map(save_thumb, batch))
            print(start+n, '/', len(need), 'thumbnails', flush=True)


@lru_cache(36)
def photo(i):
    if not imagefile(i).exists():
        return None
    return cv2.imread(str(imagefile(i)), cv2.IMREAD_GRAYSCALE)


def camera(q):
    return np.array([q['x'], q['y'], q['z']]), np.array(q['R'])


def wall_grid(f, ppm=PPM):
    a, t, n = geometry(f)
    length = f['length']
    width = min(18, length)
    top = min(max(f['ridge']-f['pavement']+5, 11), 26)
    y, x = np.indices((int(top*ppm), int((width+2)*ppm)))
    u = (x+.5)/ppm-1+(length-width)*.5
    points = np.stack([a[0]+t[0]*u, f['pavement']+top-(y+.5)/ppm, a[1]+t[1]*u], axis=-1)
    return points, u, top


def flat(image, pose, points, lens=None):
    c, R = pose
    d = (points-c)@R.T
    h, w = image.shape[:2]
    if lens and lens['type'] in ('perspective','fisheye'):
        uv = perspective(d,lens)*[w,h]-.5
        return cv2.remap(image, uv.astype('f4'), None, cv2.INTER_LINEAR)
    x = np.arctan2(d[..., 0], d[..., 2])*(w/(2*np.pi))+w/2-.5
    y = np.arctan2(d[..., 1], np.hypot(d[..., 0], d[..., 2]))*(h/np.pi)+h/2-.5
    return cv2.remap(image, x.astype('f4'), y.astype('f4'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def features(a, b):
    ka, da = SIFT.detectAndCompute(a, None)
    kb, db = SIFT.detectAndCompute(b, None)
    if min(len(ka), len(kb)) < 5:
        return
    reverse = {m.queryIdx: m.trainIdx for m, alt in MATCH.knnMatch(db, da, k=2) if m.distance < .84*alt.distance}
    pairs = [(ka[m.queryIdx].pt, kb[m.trainIdx].pt) for m, alt in MATCH.knnMatch(da, db, k=2)
             if m.distance < .8*alt.distance and reverse.get(m.trainIdx) == m.queryIdx]
    if len(pairs) < 5:
        return
    p, q = np.array(pairs).transpose(1, 0, 2).copy()
    # Reject repeated windows using agreement of independently matched features.
    _, flag = cv2.estimateAffinePartial2D(p, q, method=cv2.RANSAC, ransacReprojThreshold=.24*PPM)
    if flag is None or flag.sum() < max(5, .38*len(p)):
        return
    use = flag.ravel() > 0
    return p[use], q[use]


def intersect(f, c, ray):
    a, t, n = geometry(f)
    k = ((a-c[[0, 2]])@n)/(ray[:, [0, 2]]@n)
    return c+ray*k[:, None]


def triangulate(c, r, d, s):
    v = d-c
    dot = np.sum(r*s, axis=1)
    t = (r@v-dot*(s@v))/np.maximum(1-dot*dot, 1e-8)
    u = (dot*(r@v)-s@v)/np.maximum(1-dot*dot, 1e-8)
    p, q = c+t[:, None]*r, d+u[:, None]*s
    return (p+q)/2, np.linalg.norm(p-q, axis=1)


def measure(f, pair, poses, initial, show=False):
    images = [photo(i) for i in pair]
    if any(im is None for im in images):
        return dict(status='missing image')
    cams = [camera(poses[i]) for i in pair]
    points, along, top = wall_grid(f)
    flats = [flat(im, cam, points, poses[i]['lens']) for im, cam, i in zip(images, cams, pair)]
    plane = sweep(f, cams, flats, along[0,0], top, PPM)
    plane['skyline'] = skyline(f, flats, PPM, top) if all(pano(poses[i]) for i in pair) else []
    match = features(*flats)
    if not match:
        return dict(status='weak match', **plane)
    a, t, n = geometry(f)
    after, before, rays = [], [], []
    valid = np.ones(len(match[0]), bool)
    for xy, i, (c,R) in zip(match, pair, cams):
        u = xy[:, 0]/PPM + along[0, 0]
        y = top-(xy[:, 1]+.5)/PPM
        valid &= (u > 0) & (u < f['length']) & (y > 1.) & (y < f['ridge']-f['pavement']+2)
        wall = np.c_[a[0]+u*t[0], y+f['pavement'], a[1]+u*t[1]]
        ray = unit(wall-c)
        rays.append(ray)
        after.append(wall)
        c0, R0 = initial[i]
        before.append(intersect(f, c0, ray@R.T@R0))
    if valid.sum() < 5:
        return dict(status='few wall points', **plane)
    def stats(x):
        return np.linalg.norm(x[0]-x[1], axis=1)[valid]
    old, new = stats(before), stats(after)
    xyz, gap = triangulate(cams[0][0], rays[0], cams[1][0], rays[1])
    depth = (xyz[:, [0,2]]-a)@n
    good = valid & (gap < .16) & (abs(depth) < 3)
    result = dict(**plane, status="measured", matches=int(valid.sum()), before=round(float(np.median(old)), 3),
                  after=round(float(np.median(new)), 3), p90=round(float(np.percentile(new,90)), 3))
    if good.sum() >= 5:
        offset = np.median(depth[good])
        result.update(offset=round(float(offset), 3), spread=round(float(np.median(abs(depth[good]-offset))), 3),
                      points=int(good.sum()))
    if show:
        return result, flats, [flat(im, initial[i], points, poses[i]['lens']) for im, i in zip(images, pair)]
    return result


def initial_poses(city, meta):
    given = raw(meta)
    if not given:
        return {}
    y = city.ground(np.array([xz for xz, _ in given.values()])) + 2.3
    return {i: (np.array([xz[0], h, xz[1]]), R) for (i, (xz, R)), h in zip(given.items(), y)}


def signature(f,pair,poses):
    return hashlib.sha256(orjson.dumps([f,pair,[poses[i] for i in pair]])).hexdigest()[:16]


def refresh_checks(fronts):
    """An overlapping survey can refine an earlier track. Reproject those
    same pairs from cache before comparing them with the latest cloud.
    """
    files = sorted((WORK/'checks').glob('*/*.json'))
    lookup = {f['key']:f for f in fronts}
    ids = {i for path in files for q in read(path).values() for i in q['ids']}
    poses = published(only=ids)
    local = {q.get('cluster') for q in poses.values() if q.get('anchor')}
    selector = None
    stale = {}
    for path in files:
        for key,q in read(path).items():
            pair = q['ids']
            if key not in lookup or not pair or not all(i in poses for i in pair):
                continue
            stamp = signature(lookup[key],pair,poses)
            # A junction identification can move a camera to a different
            # block. In that case its old pair is no longer a view of this
            # front. Select on geometry alone before inspecting any errors.
            if (any(poses[i].get('cluster') in local for i in pair) and
                    (q.get('input')!=stamp or any(poses[i].get('cluster') in local
                                                 and not poses[i].get('anchor') for i in pair))):
                if selector is None:
                    poses = published()
                    selector = Candidates(poses,Map().walls)
                pair = selector.choose(lookup[key])
                stamp = signature(lookup[key],pair,poses)
            if q.get('input')!=stamp:
                stale.setdefault(path,[]).append((key,pair,stamp))
    del selector
    if stale:
        needed = {i for batch in stale.values() for _,pair,_ in batch for i in pair}
        initial = initial_poses(Map(),records(only=needed))
        for path,batch in stale.items():
            fetch_images([i for _,pair,_ in batch for i in pair],3)
            photo.cache_clear()
            rows = read(path)
            for key,pair,stamp in batch:
                if not pair:
                    q = dict(status='no pair')
                else:
                    q = measure(lookup[key],pair,poses,initial) if all(i in initial for i in pair) else dict(status='missing pose')
                rows[key] = dict(ids=pair,input=stamp,**q)
            write(path,rows)
        print(sum(map(len,stale.values())),'previous pairs rechecked',flush=True)
        photo.cache_clear()
    return {k:q for path in files for k,q in read(path).items() if all(i in poses for i in q['ids'])}


def run(priority, workers=4, limit=0, plan_only=False):
    city = Map()
    poses = published()
    fronts = [f for f in read(ROOT/'photos/fronts.json') if f['priority'] == priority]
    cameras = Candidates(poses, city.walls)
    if limit:
        fronts = fronts[:limit]
    pairs = {f['key']: cameras.choose(f) for f in fronts}
    write(WORK/f'pairs{priority}.json', pairs)
    ids = [i for pair in pairs.values() for i in pair]
    print(len(fronts), 'fronts,', len(ids)//2, 'pairs,', len(set(ids)), 'photos', flush=True)
    if plan_only:
        return
    del cameras
    initial = initial_poses(city, records(only=set(ids)))
    for start in range(0, len(fronts), 250):
        chunk = fronts[start:start+250]
        out = WORK/'checks'/str(priority)/f'{start}.json'
        previous = read(out) if out.exists() else {}
        results = {}
        signatures = {}
        need = []
        for f in chunk:
            key = f['key']
            pair = pairs[key]
            # A new fit or a changed outline invalidates its proof.
            stamp = signature(f,pair,poses)
            signatures[key] = stamp
            old = previous.get(key, {})
            if old.get('input')==stamp and old.get('status')!='missing image':
                results[key] = old
            else:
                need.extend(pair)
        if len(results)==len(chunk):
            continue
        fetch_images(need, workers)
        photo.cache_clear()
        for f in chunk:
            key = f['key']
            pair = pairs[key]
            if key not in results:
                observation = measure(f,pair,poses,initial) if pair else dict(status='no pair')
                results[key] = dict(ids=pair,input=signatures[key],**observation)
        write(out, results)
        print(start, Counter(q['status'] for q in results.values()), flush=True)



if __name__ == '__main__':
    run(int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 0, '--plan' in sys.argv)
