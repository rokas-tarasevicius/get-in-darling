"""Smooth residual drift along a camera run. Match the two street sides together."""
from collections import defaultdict
import sys
import numpy as np
from scipy.interpolate import BSpline
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from fit import VERSION
from pairs import geometry, published, unit
from survey import WORK, ROOT, read, write


def curve(track, mid, normals, setback, strength):
    """Robust cubic spline in chainage. Model a separate common wall setback
    so streets wider than the map do not push cameras towards one side.
    """
    steps = np.linalg.norm(np.diff(track,axis=0),axis=1)
    s = np.r_[0.,np.cumsum(np.minimum(steps,20.))]
    if s[-1]<20 or len(track)<6:
        return
    knots = np.r_[np.zeros(3),np.linspace(0,s[-1],int(s[-1]/18)+2),np.full(3,s[-1])]
    k = len(knots)-4
    spline = BSpline(knots,np.eye(k),3)
    # Match to a segment of the track, not a start or end camera by time.
    u = unit(np.gradient(track,axis=0))
    distance,j = cKDTree(track).query(mid)
    side = np.sum(normals*u[j,::-1]*[-1,1],axis=1)
    keep = (distance<30)&(abs(side)>.65)
    along = np.clip(s[j]+np.sum((mid-track[j])*u[j],axis=1),0,s[-1])
    if min(np.sum(keep & (side<0)),np.sum(keep & (side>0)))<2:
        return
    # Normalise each side locally to keep a long row of small shops from
    # outweighing a single large building opposite.
    delta = abs(along[:,None]-along[None,:])
    weight = np.exp(-.5*(delta/15.)**2)*strength[None,:]*keep[None,:]
    left = (weight*(side[None,:]<0)).sum(1)
    right = (weight*(side[None,:]>0)).sum(1)
    ratio = np.minimum(left,right)/np.maximum(.1,np.where(side<0,left,right))
    base = keep*strength*np.clip(ratio,0,1)
    B = spline(along)
    A = np.hstack([B*normals[:,0:1],B*normals[:,1:2],B])
    # Displacement, slope and curvature priors, including at unsupported ends.
    D = np.diff(np.eye(k),axis=0)
    d2 = np.diff(D,axis=0)
    P = .16*np.eye(k)+.56*(D.T@D)+.42*(d2.T@d2)
    penalty = np.kron(np.eye(3),P)
    x = np.zeros(3*k)
    for band in (1.5,1.,.7,.5,.4):
        w = base / (1+((A@x-setback)/band)**2)
        x = np.linalg.solve(penalty+(A.T*w)@A,(A.T*w)@setback)
    # Only supported lengths of track may move. Taper on approach to an
    # unobserved side street. Camera orientation follows a damped tangent.
    nearby = np.exp(-.5*((s[:,None]-along[None,:])/14.)**2)*base
    cover = np.minimum(nearby[:,side<0].sum(1),nearby[:,side>0].sum(1))
    taper = np.minimum(1.,cover/1.1)
    coeff = x.reshape(3,k)[:2].T
    shift = spline(s)@coeff
    derivative = spline(s,nu=1)@coeff
    yaw = np.sum(derivative*u[:,::-1]*[1,-1],axis=1)
    return shift*taper[:,None],np.clip(yaw*.4,-.026,.026)*taper


def solve(ids, poses, fronts, observed):
    ids = sorted([i for i in ids if poses[i]['method']=='walls'],key=lambda i:poses[i]['captured'])
    train = [(fronts[q['key']],q) for q in observed if q['key'] in fronts
             and fronts[q['key']]['building']%7 != 0 and q['points']>=28 and q['coverage']>.46
             and abs(q['angle'])<5. and abs(q['setback'])<3.5]
    if len(train)<5 or len(ids)<6:
        return {}
    track = np.array([[poses[i]['x'],poses[i]['z']] for i in ids])
    mid = np.array([(np.array(f['a'])+f['b'])/2 for f,q in train])
    normals = np.array([geometry(f)[2] for f,q in train])
    depth = np.array([q['setback'] for f,q in train])
    strength = np.array([min(q['points']/80.,1.)*q['coverage']*min(1.,f['length']/5) for f,q in train])
    result = curve(track,mid,normals,depth,strength)
    if result is None:
        return {}
    shift,yaw = result
    return {i:[*delta,angle] for i,delta,angle in zip(ids,shift,yaw)
            if .015<np.linalg.norm(delta)<2.2}


def apply_correction(q, correction):
    x,z,angle = correction
    q['x'] = round(q['x']+x,4)
    q['z'] = round(q['z']+z,4)
    q['R'] = np.round(np.asarray(q['R'])@Rotation.from_rotvec([0.,-angle,0.]).as_matrix(),9).tolist()
    q['curve'] = correction


def run(priorities, commit):
    if commit:
        # Registration republishes whole sequences across area boundaries.
        priorities = sorted(set(priorities).union(
            p for p in range(1,5) if (WORK/f'walls{VERSION}'/str(p)).exists()))
    poses = published()
    groups = defaultdict(list)
    for i,q in poses.items():
        if 'curve' in q:
            apply_correction(q,-np.array(q.pop('curve')))
            del q['curve']
        groups[q.get('cluster')].append(i)
    fronts = {f['key']:f for f in read(ROOT/'photos/fronts.json') if f['priority'] in priorities}
    observed = defaultdict(list)
    for p in priorities:
        for f in (WORK/f'walls{VERSION}'/str(p)).glob('*.json'):
            observed[f.stem].extend(read(f)['walls'])
    fits = {}
    for cid,obs in observed.items():
        fits.update(solve(groups[cid],poses,fronts,obs))
    # Estimate change in held-out wall error without using the wall to fit.
    stats = defaultdict(list)
    for cid,obs in observed.items():
        ids = groups[cid]
        if not ids:
            continue
        track = np.array([[poses[i]['x'],poses[i]['z']] for i in ids])
        tree = cKDTree(track)
        for q in obs:
            f = fronts.get(q['key'])
            if not f or q['coverage']<.55 or q['points']<35:
                continue
            mid = (np.array(f['a'])+f['b'])/2
            j = tree.query(mid)[1]
            if ids[j] not in fits:
                continue
            _,t,n = geometry(f)
            dx,dz,yaw = fits[ids[j]]
            new = q['setback']-np.dot([dx,dz],n)+yaw*np.dot(mid-track[j],t)
            east = -276<mid[0]<-108 and abs(mid[1]+985+.65*(mid[0]+276))<11
            if east:
                stats['eastern block'].append([q['setback'],new])
            if f['building']%7==0:
                stats['held-out'].append([q['setback'],new])
    for name,v in stats.items():
        print(name,len(v),'normal residuals',np.round(np.median(abs(np.array(v)),axis=0),3))
    print(len(fits),'shots with a supported curve',flush=True)
    if not commit:
        return
    from scipy.ndimage import map_coordinates
    grid = read(WORK/'map.json')['grid']
    x,z,nx,nz,step = grid
    heights = np.memmap(WORK/'terrain.f32','f4',mode='r',shape=(nz,nx))
    touched = defaultdict(list)
    for i in fits:
        touched[poses[i]['sequence']].append(i)
    for seq,ids in touched.items():
        path = ROOT/'poses'/(seq+'.json')
        data = read(path)
        for i in ids:
            q = poses[i]
            apply_correction(q,fits[i])
            coords = [[(q['z']-z)/step],[(q['x']-x)/step]]
            q['y'] = round(float(map_coordinates(heights,coords,order=1,mode='nearest')[0])+q['h'],3)
            data['poses'][i] = {k:v for k,v in q.items() if k!='sequence'}
        write(path,data)
    write(WORK/'curves.json',fits)


if __name__=='__main__':
    run(list(map(int,[v for v in sys.argv[1:] if v!='--apply'])), '--apply' in sys.argv)
