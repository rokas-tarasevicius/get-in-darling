"""Find verticals in four ordinary views around the panorama to check its pitch and roll."""
import cv2
import numpy as np

import lens


def vertical(normals, length):
    """The common direction of upright lines, using great circles through each line."""
    if len(normals) < 12:
        return
    # Each line and the camera centre define a plane. Two such planes
    # intersect in the direction of gravity, unrelated to focal length or wall depth.
    rng = np.random.default_rng(0)
    a,b = rng.integers(0,len(normals),size=(2,256))
    up = np.cross(normals[a],normals[b])
    strength = np.linalg.norm(up,axis=1)
    pick = (strength>.25) & (abs(up[:,1]) > .72*strength)
    if not pick.any():
        return
    up = up[pick]/strength[pick,None]
    up *= np.sign(up[:,1,None])
    up = np.vstack(([0.,1.,0.],up))
    distance = normals @ up.T
    votes = length @ np.maximum(0,1-(distance/.035)**2)
    best = votes.argmax()
    if not best or votes[best] < max(1.2*votes[0],.28*length.sum()):
        return
    v = up[best]
    for limit in (.035,.023,.016):
        keep = abs(normals @ v) < limit
        if keep.sum() < 9:
            return
        n = normals[keep]
        values, vectors = np.linalg.eigh((n.T*length[keep])@n)
        if values[1] < .08*values[2]:
            return
        v = vectors[:,0]*np.sign(vectors[1,0])
    return v


def level(shot):
    """Adjust only a strongly supported discrepancy. Keep the original yaw."""
    image = lens.grey(shot['id'])
    detector = cv2.createLineSegmentDetector(cv2.LSD_REFINE_NONE)
    size = 256
    v,u = np.mgrid[:size,:size].astype('f')
    normals, lengths = [], []
    for dx,dz in [(0,-1),(1,0),(0,1),(-1,0)]:
        def rays(col,row):
            x,y = (col-127.5)/124,(160-row)/124
            return dx-dz*x,y,dz+dx*x
        view = lens.look(image,shot['R'],*rays(u,v)).astype(np.uint8)
        lines = detector.detect(view)[0]
        if lines is None:
            continue
        a,b,c,d = lines.reshape(-1,4).T
        select = (abs(d-b) >= 13) & (abs(d-b) > abs(c-a)*.92)
        if not select.any():
            continue
        normals.extend(np.cross(np.array(rays(a,b)).T,np.array(rays(c,d)).T)[select])
        lengths.extend(np.minimum(70,np.hypot(c-a,d-b)[select]))
    if len(normals)<12:
        return shot
    n = np.array(normals,dtype=float)
    up = vertical(n/np.linalg.norm(n,axis=1)[:,None],np.array(lengths))
    if up is None:
        return shot
    angle = np.arccos(np.clip(up[1],-1.,1.))
    if not .01 < angle < .78:
        return shot
    axis = np.cross([0,1,0],up)
    rotation = cv2.Rodrigues(axis * angle / np.linalg.norm(axis))[0]
    return dict(shot,R=(np.array(shot['R'])@rotation).tolist(),level=round(float(np.degrees(angle)),2))
