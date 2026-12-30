"""Compare the same hand-picked wall patches in independent views, before and after paint balance."""
import argparse
from pathlib import Path
import sys

import cv2
import numpy as np

from cache import load, save
from score import RULER

# Use the exact estimator of `photos`, camera model and one-image projection.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"photos"))
from cameras import MARGIN, Source, View, Wall, World
from foreground import balance
from render import choose, patch


def collect(root):
    data = root/"read"
    target = data/"colour"
    target.mkdir(exist_ok=True)
    world, source = World(root), Source(threads=2)
    try:
        for ref in load(RULER):
            name = str(ref["id"])
            if (target/(name+".json")).exists():
                continue
            folder = data/"reference"/name
            meta = load(folder/"meta.json")
            meta.setdefault("pavement", meta["base"])
            wall = Wall(meta)
            ids = wall.candidates(world, False)
            source.prepare(ids)
            sequences = {p.get("sequence") for p in meta["pictures"]}
            views = []
            for key in ids:
                if key in ref["photos"]:
                    continue
                try:
                    v = View(world, wall, source.meta[key])
                except (ValueError, KeyError, TypeError):
                    continue
                if v.pano and v.seq not in sequences and abs(v.x-wall.length/2)<=v.d and v.d>=3:
                    views.append(v)
            for v in choose(views, wall, False):
                image = source.decode(v.id)
                if image is None:
                    continue
                h,w = cv2.imread(str(folder/"flat.jpg")).shape[:2]
                start = round((MARGIN-meta["margin"])*meta["ppm"])
                other = patch(v,image,meta["ppm"],start,start+w,h)
                if cv2.imwrite(str(target/(name+".jpg")),other):
                    save(target/(name+".json"),dict(id=v.id,seen=v.date))
                del image
                break
            source.decode.cache_clear()
            source.frames.clear()
    finally:
        source.pool.shutdown()


def register(a,b):
    """Require a spatially distributed set of matching features before sampling a second image."""
    detector = cv2.SIFT_create(nfeatures=1800)
    k,u = detector.detectAndCompute(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY),None)
    l,v = detector.detectAndCompute(cv2.cvtColor(b,cv2.COLOR_BGR2GRAY),None)
    if u is None or v is None or min(len(u),len(v))<8:
        return
    matches = [x for x,y in cv2.BFMatcher().knnMatch(u,v,k=2) if x.distance<.74*y.distance]
    if len(matches)<8:
        return
    p = np.float32([k[m.queryIdx].pt for m in matches])
    q = np.float32([l[m.trainIdx].pt for m in matches])
    matrix,mask = cv2.findHomography(p,q,cv2.RANSAC,4)
    if matrix is None or mask.sum()<8 or (np.ptp(p[mask.ravel()!=0],axis=0)<80).any():
        return
    return matrix


def paint(im,m):
    p = m["ppm"]
    wall = Wall(m)
    wall.length = m["length"]
    return balance(im,im.max(2)>15,(np.arange(im.shape[1])+.5)/p-m["margin"],wall,p)


def sample(im,x,y):
    i,j = round(x),round(y)
    if min(i,j)<7 or i+7>im.shape[1] or j+7>im.shape[0]:
        return
    return np.median(im[j-7:j+7,i-7:i+7].reshape(-1,3),axis=0)


def compare(root):
    data = root/"read"
    target = data/"colour"
    results = []
    for f in load(RULER):
        name = str(f["id"])
        folder = data/"reference"/name
        if not (target/(name+".json")).exists():
            continue
        m = load(folder/"meta.json")
        a = cv2.imread(str(folder/"flat.jpg"))
        b = cv2.imread(str(target/(name+".jpg")))
        matrix = register(a,b)
        if matrix is None:
            continue
        gain_a,white_a,sun_a = paint(a,m)
        gain_b,white_b,sun_b = paint(b,m)
        for h in f["houses"]:
            u,v = h["patch"]
            x,y = (u+m["margin"])*m["ppm"],a.shape[0]-v*m["ppm"]
            q = matrix@np.array([x,y,1])
            if abs(q[2])<1e-6:
                continue
            pa,pb = sample(a,x,y),sample(b,q[0]/q[2],q[1]/q[2])
            if pa is None or pb is None or min(pa.max(),pb.max())<15:
                continue
            raw = np.linalg.norm(pa-pb)
            corrected = np.linalg.norm(np.clip(pa*gain_a,0,255)-np.clip(pb*gain_b,0,255))
            results.append([f["id"],bool(white_a and white_b),sun_a or sun_b,
                            round(float(raw),1),round(float(corrected),1)])
    save(target/"scores.json",results)
    for name,test in [("all",lambda r:True),("two whites",lambda r:r[1]),
                      ("two whites without sun flag",lambda r:r[1] and not r[2])]:
        rows = [r for r in results if test(r)]
        if rows:
            print(name,len(rows),np.median([r[-2:] for r in rows],axis=0),
                  sum(r[-1]<r[-2] for r in rows),"improved")


if __name__=="__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root",type=Path)
    parser.add_argument("--collect",action="store_true",help="fetch missing alternate views")
    args = parser.parse_args()
    if args.collect:
        collect(args.root)
    compare(args.root)
