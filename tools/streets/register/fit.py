"""Register short overlapping stretches of a reconstruction to finite map walls."""
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
import multiprocessing
import sys

import cv2
import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from smooth import regularise
from landmarks import apply_landmarks
from poses import Map, frame, records, raw, publish
from survey import WORK, read, write, world

cv2.setNumThreads(1)
VERSION = 2
XZ = [0, 2]


def length(v):
    return np.linalg.norm(v, axis=-1)


class Walls:
    def __init__(self, walls):
        self.a = walls[:, :2]
        self.b = walls[:, 2:4]
        self.length = length(self.b-self.a)
        self.tree = cKDTree((self.a+self.b)/2)
        self.long = np.where(self.length > 60)[0]

    def around(self, xz):
        j = np.union1d(np.asarray(self.tree.query_ball_point(xz, 105), int), self.long)
        a, b = self.a[j]-xz, self.b[j]-xz
        use = np.all((np.minimum(a, b) < 70) & (np.maximum(a, b) > -70), axis=1) & (self.length[j] > 1.7)
        return a[use], b[use]


def coarse(p, a, b):
    """Search ±4 m by correlating an occupancy image with a soft wall mask."""
    unit, half, pad = 4, 256, 16
    mask = np.ones((2*(half+pad)+1,)*2, np.uint8)
    for u, v in zip(np.rint(unit*a).astype(int)+half+pad, np.rint(unit*b).astype(int)+half+pad):
        cv2.line(mask, tuple(u), tuple(v), 0)
    dist = cv2.distanceTransform(mask, cv2.DIST_L2, 3) / unit
    # Four degrees of yaw moves the ends of this window by three metres.
    # Search heading jointly with offset so those ends do not vote for the
    # neighbouring street. Refine all six parameters on the full set below.
    score_map = 1/(1+(dist/.55)**2)
    dz, dx = (np.indices((17,17)).reshape(2,-1)-8)*2
    lookup = dx+dz*score_map.shape[1]
    prior = (dx**2+dz**2)*(.0025/unit**2)
    sample = p[::max(1,len(p)//300), XZ]
    best = -np.inf
    for angle in np.radians([0.,-2.5,2.5,-5.,5.]):
        x,z = np.rint(unit*(sample + angle*sample[:,::-1]*[1,-1])).astype(int).T + half + pad
        pos = np.unique(z*score_map.shape[1]+x)
        score = score_map.ravel()[lookup[:,None]+pos].mean(1)-prior-angle**2*1.15
        j = np.argmax(score)
        if score[j] > best:
            best = score[j]
            start = [dx[j]/unit,dz[j]/unit,angle]
    return start


def adjust(p, a, b, slope):
    """IRLS on perpendicular distances. Unknowns dx,dz, yaw, scale-1, roll/pitch.
    The last two are rotation vector components about world X and Z.
    """
    delta = b-a
    extent = length(delta)
    tangent = delta/extent[:, None]
    normals = tangent[:, ::-1]*[-1, 1]
    n = np.ceil(extent/.35).astype(int)
    ids = np.repeat(np.arange(len(a)), n)
    t = (np.arange(n.sum()) + .5 - np.repeat(n.cumsum()-n, n))/n[ids]
    tree = cKDTree(a[ids]+delta[ids]*t[:, None])
    x, y, z = p.T
    Jx = np.column_stack([np.ones_like(x), x*0, z, x, x*0, -y])
    Jz = np.column_stack([x*0, np.ones_like(x), -x, z, y, x*0])
    prior = np.array([0., 0., 0., 0., *slope])
    v = prior.copy()
    v[:3] = coarse(p, a, b)
    # Small prior on GPS shift, heading and scale. Heavier on poorly observed tilt.
    reg = len(p)*np.array([.001, .001, 1.5, 3.5, 5., 5.])
    before = tree.query(p[:, XZ])[0]
    for band in (1.25, .95, .75, .6, .5, .42, .36, .31, .28, .26):
        q = np.column_stack([x+Jx@v, z+Jz@v])
        d, hit = tree.query(q)
        j = ids[hit]
        nx, nz = normals[j].T
        J = nx[:, None]*Jx + nz[:, None]*Jz
        r = np.sum((q-a[j])*normals[j], axis=1)
        w = (1+(d/band)**2)**-1.5
        H = (J.T*w)@J
        v -= np.linalg.solve(H+np.diag(reg), (J.T*w)@r + reg*(v-prior))
        v = np.clip(v, [-5,-5,-.105,-.10,-.10,-.10], [5,5,.105,.10,.10,.10])
    good = d < .42
    support = int(good.sum())
    fraction = float(good.mean())
    gain = fraction-float((before < .42).mean())
    # Looking along a corridor only constrains one translation.
    ratio = np.linalg.eigvalsh(H[:2, :2])[0] / max(np.trace(H[:2, :2]), 1.)
    sure = min(.90, fraction*1.45) * min(1, support/150) * min(1, .39+ratio*6)
    if gain < -.03 or support < 30 or fraction < .13:
        return None
    if abs(v[3]) > .07 or length(v[:2]) > 4:
        sure *= .55
    return v, round(float(sure), 3), [len(p), support, round(gain, 3), round(float(ratio), 3)]


def road_height(p, d):
    lower = -p[(d < 2.6) & (p[:, 1] < -1.25) & (p[:, 1] > -3.6), 1]
    if len(lower) < 18:
        return None
    bins = np.arange(1.25, 3.62, .06)
    hist = np.histogram(lower, bins)[0]
    peak = bins[np.argmax(np.convolve(hist, [1,2,3,2,1], 'same'))]+.03
    clean = lower[abs(lower-peak) < .16]
    if len(clean) < max(12, len(lower)*.27):
        return None
    return float(np.median(clean))


def stretches(city, walls, cameras, points):
    """Work around centres every 46 m, fitting overlapping 90 m windows."""
    d, near = cKDTree(cameras[:, XZ]).query(points[:, XZ])
    relative = points-cameras[near]
    h = road_height(relative, d)
    keep = (d < 27) & (relative[:, 1] > .55) & (relative[:, 1] < 19)
    p = points[keep]
    ground = city.ground(cameras[:, XZ])
    sizes = np.zeros(len(cameras))
    result = np.zeros((len(cameras), 7))
    audit = []
    remaining = np.ones(len(cameras), bool)
    while remaining.any():
        centre = cameras[np.argmax(remaining)]
        dist = length(cameras[:, XZ]-centre[XZ])
        remaining[dist < 38] = False
        use = dist < 48
        dest = np.mean(cameras[use], axis=0)
        local = p - dest
        local = local[length(local[:, XZ]) < 49]
        if len(local) < 70:
            continue
        # Give each 35 cm × 35 cm × 1 m cell one vote. A single textured sign
        # should never set the scale or pull a whole street towards the camera.
        cell = np.floor(local*[3,1,3]).astype(int) @ np.array([1, 512, 65536])
        local = local[np.unique(cell, return_index=True)[1]]
        if len(local) > 1800:
            local = local[np.random.default_rng(0).choice(len(local), 1800, replace=False)]
        a, b = walls.around(dest[XZ])
        if not len(a) or len(local) < 55:
            continue
        # Measured road grade minus reconstructed track grade estimates tilt.
        q = cameras[use]-dest
        A = np.c_[-q[:, 2], q[:, 0]]
        dy = ground[use]-q[:, 1]
        slope = np.linalg.solve(A.T@A+np.eye(2)*150, A.T@(dy-dy.mean()))
        slope = np.clip(slope, -.075, .075)
        fit = adjust(local, a, b, slope)
        if not fit:
            continue
        v, sure, stats = fit
        rv = np.array([v[4], v[2], v[5]])
        turn = Rotation.from_rotvec(rv).as_matrix()
        offsets = cameras-dest
        shift = ((offsets@turn.T)*(1+v[3])-offsets)[:, XZ]+v[:2]
        w = np.maximum(0., 1-(dist/55)**2)**2 * (sure+.05)
        sizes += w
        result[:, :2] += shift*w[:, None]
        result[:, 2:] += np.r_[rv, v[3], sure]*w[:, None]
        audit.append([*dest[XZ], *stats, *v])
    result /= np.maximum(sizes, 1.e-10)[:, None]
    return result, h, audit


def fit_cluster(city, walls, path, batch, given):
    out = {}
    with np.load(path) as f:
        for j in range(len(f.files)//3):
            origin, p, shots = [f[k+str(j)] for k in ['origin', 'points', 'shots']]
            if not len(shots) or not len(p):
                continue
            r = Rotation.from_rotvec(shots[:, 1:4]).as_matrix()
            cameras = -(shots[:, None, 4:] @ r)[:, 0, :]
            offset = world(origin[None, :2])[0]
            basis = frame(*origin[:2])
            c = cameras@basis
            c[:, XZ] = c[:, XZ]*.99983 + offset
            pts = p@basis
            pts[:, XZ] = pts[:, XZ]*.99983 + offset
            if not (np.isfinite(c).all() and np.isfinite(pts).all()):
                continue
            match = {}
            for i, m in batch.items():
                errors = length(c[:, XZ] - given[i][0])
                k = int(errors.argmin())
                if errors[k] < .35 and abs(shots[k, 0]-m['captured_at']/1000) < .1:
                    match[i] = k
            if not match:
                continue
            order = np.argsort(shots[:, 0])
            values, h, audit = stretches(city, walls, c[order], pts)
            inverse = np.argsort(order)
            for i, k in match.items():
                out[i] = [*values[inverse[k]], h, j]
            out['window'+str(j)] = audit
    return out


def solve(job):
    cid, batch, given = job
    file = WORK / 'cloud' / (cid+'.npz')
    dst = WORK / f'fits{VERSION}' / (cid+'.json')
    if not file.exists():
        return False
    if dst.exists():
        old = read(dst)
        if set(batch).issubset(old):
            return True
    obj = fit_cluster(CITY, WALLS, file, batch, given)
    if dst.exists():
        obj = {**read(dst), **obj}
    write(dst, obj)
    return True


def adjustments(meta, given):
    observations = {}
    samples = defaultdict(dict)
    for cid in {m.get("cluster") for m in meta.values()} - {None}:
        f = WORK/f'fits{VERSION}'/(cid+'.json')
        if not f.exists():
            continue
        for i, vals in read(f).items():
            if i not in meta:
                continue
            dx, dz, ax, ay, az, scale, sure, h, j = vals
            if h:
                samples[meta[i]['sequence']][cid, j] = h*(1+scale)
            observations[i] = vals[:7]
    fits = regularise(meta, given, observations)
    heights = {seq: round(float(np.median(list(s.values()))), 3) for seq, s in samples.items()}
    for i, fit in fits.items():
        if meta[i]['sequence'] not in heights:
            fit['sure'] = min(.35, fit['sure'])
    # Preserve independently checked feature ties when another area is fitted.
    for path in WORK.glob('ties[1-4].json'):
        for i, fit in read(path).items():
            if i in given and fits.get(i, {}).get('sure',0.)<.26:
                fits[i] = fit
    apply_landmarks(meta,given,fits,heights)
    return fits, heights


def run(workers=3):
    global CITY, WALLS
    CITY = Map()
    # Reserve complete buildings for a separate, blind corner check.
    WALLS = Walls(CITY.walls[CITY.walls[:,4].astype(int) % 7 != 0])
    meta = records()
    given = raw(meta)
    groups = defaultdict(dict)
    for i, m in meta.items():
        if m.get('cluster'):
            groups[m['cluster']][i] = m
    jobs = ((cid, batch, {i: given[i] for i in batch}) for cid, batch in groups.items())
    done = 0
    print(len(groups), 'clusters to check', flush=True)
    with ProcessPoolExecutor(workers, mp_context=multiprocessing.get_context('fork')) as pool:
        for j, ok in enumerate(pool.map(solve, jobs), 1):
            done += int(ok)
            if j % 200 == 0:
                print(j, "checked,", done, "available", flush=True)
    fits, heights = adjustments(meta, given)
    publish(CITY, meta, given, fits, heights)
    print(len(heights), "sequences with height,", sum(q['sure'] >= .4 for q in fits.values()), "stronger poses")


if __name__ == '__main__':
    run(int(sys.argv[1]) if len(sys.argv) > 1 else 3)
