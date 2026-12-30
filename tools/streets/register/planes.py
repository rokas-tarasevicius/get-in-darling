"""Plane sweep on the upper floors, avoiding moving traffic and signs."""
import cv2
import numpy as np


def sweep(f, cams, flats, start, top, ppm):
    """Reuse the face-on image. A parallel displacement is a homothety
    about the projection of each camera onto the original wall.
    """
    a = np.array(f['a'])
    t = (np.array(f['b'])-a)/f['length']
    n = np.array([-t[1], t[0]])
    along, depth, height = np.array([[(c[[0,2]]-a)@t,(c[[0,2]]-a)@n,c[1]-f['pavement']] for c,R in cams]).T
    if depth.min() < 2.8 or f['length'] < 2:
        return {}
    # Compare the same width of the front at every hypothesised depth.
    w = min(10, f['length']-.3)
    ymax = min(top-1, 11., max(6., f['eaves']-f['pavement']-.5))
    u = np.arange(-w/2, w/2, .085, dtype='f4') + f['length']/2
    y = np.arange(4, ymax, .085, dtype='f4')
    setback = np.arange(-2., 3.51, .1, dtype='f4')
    sample = []
    mask = []
    for i, im in enumerate(flats):
        zoom = depth[i]/(depth[i]+setback)
        x = (along[i]+zoom[:, None]*(u-along[i])-start)*ppm
        z = (top-height[i]-zoom[:, None]*(y-height[i]))*ppm-.5
        xx = np.repeat(x, len(y), axis=0).astype('f4')
        yy = np.broadcast_to(z.reshape(-1,1), xx.shape).astype('f4')
        valid = (xx>2)&(xx<im.shape[1]-3)&(yy>2)&(yy<im.shape[0]-3)
        # Signed horizontal gradients favour window jambs over horizontal bands.
        grad = cv2.Sobel(im, cv2.CV_32F, 1, 0, ksize=3)
        grad = np.clip(cv2.GaussianBlur(grad,(5,5),1), -110, 110)
        sample.append(cv2.remap(grad,xx,yy,cv2.INTER_LINEAR).reshape(len(setback),-1))
        mask.append(valid.reshape(len(setback),-1))
    keep = mask[0]&mask[1]
    x,z = [v*keep for v in sample]
    corr = (x*z).sum(1)/np.sqrt((x*x).sum(1)*(z*z).sum(1)+1)
    corr[keep.mean(1) < .68] = -1
    j = int(corr.argmax())
    if j == 0 or j+1 == len(corr) or corr[j] < .2:
        return {}
    gap = corr[j]-corr[abs(setback-setback[j])>.35].max()
    return dict(setback=round(float(setback[j]),2), correlation=round(float(corr[j]),3),
                prominence=round(float(gap),3))


def skyline(f, flats, ppm, top):
    """Visible eaves candidates only. Both images must show a sky-to-wall
    transition and agree in metres. Exclude slivers and sloping roofs.
    """
    left = max(0., (f['length']-18)/2)
    span = min(f['length'], 18.)
    if span < 3. or left > 0:
        return []
    count = max(1, round(span/1.1))
    cuts = np.linspace(0, span, count+1)
    scores = []
    for im in flats:
        # Require bright, quiet sky above a sustained drop in luminance.
        smooth = cv2.GaussianBlur(im,(5,5),1).astype(float)
        bright = (smooth > 155) & (np.abs(cv2.Sobel(smooth, cv2.CV_64F, 1, 0)) < 36)
        sky = np.cumprod(bright, axis=0).sum(axis=0)
        cols = []
        for lo,hi in zip(cuts,cuts[1:]):
            s = sky[int((1+lo)*ppm):int((1+hi)*ppm)]
            median = np.median(s)
            cols.append(top-median/ppm if median>ppm*.5 and np.mean(abs(s-median)<.32*ppm)>.56 else np.nan)
        scores.append(np.array(cols))
    h = np.mean(scores, axis=0)
    h[abs(scores[0]-scores[1])>.45] = np.nan
    h[h<4] = np.nan
    pieces = []
    start = 0
    while start < count:
        if not np.isfinite(h[start]):
            start += 1
            continue
        end = start+1
        while end < count and abs(h[end]-np.median(h[start:end])) < .55:
            end += 1
        if cuts[end]-cuts[start] >= 2.7:
            pieces.append([round(float(cuts[start]),2),round(float(cuts[end]),2),round(float(np.median(h[start:end])),2)])
        start = end
    return pieces
