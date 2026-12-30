"""Fit the street wall with a plane sweep on the upper floors of adjacent panoramas."""
import math
import cv2
import numpy as np

from cameras import MARGIN, TAN
from render import patch

# Test the same physical 4-11 m strip from each camera, without the pavement
# and shop awnings. Positive depth is further into the mapped building.
DENSITY = 16
DEPTHS = np.arange(-3., 4.01, .2)


def project_edges(view, img, wall):
    start = round((view.left + MARGIN) * DENSITY)
    end = round((view.right + MARGIN) * DENSITY)
    if end - start < DENSITY:
        return None
    face = patch(view, img, DENSITY, start, end, 15*DENSITY)
    grey = cv2.cvtColor(face, cv2.COLOR_BGR2GRAY)
    colour = cv2.GaussianBlur(grey, (5,5), .8)
    edges = cv2.Sobel(colour, cv2.CV_32F, 1,0)
    # Signed horizontal gradients discriminate the left and right sides of a window.
    strength = cv2.blur(np.abs(edges), (15,15))
    edges = np.clip(edges / (strength + 15), -3,3)
    x = (np.arange(start,end) + .5) / DENSITY - MARGIN
    edges[:,np.interp(x,view.sample,view.clear) < .5] = 0
    return edges, start


def score_pair(first, second, samples, wall):
    start = max(first.left, second.left, -.6)
    stop = min(first.right, second.right, wall.length + .6)
    if stop - start < 1.5:
        return None
    if stop - start > 10:
        start += (stop-start-10)/2
        stop = start + 10
    y = min(11, wall.height - 2)
    if y < 5.8:
        return None
    size = (round((stop-start)*DENSITY), round((y-4)*DENSITY))

    def at(view, depth):
        # The same ray crosses the zero plane by this homothety about the camera.
        plane, offset = samples[view.id]
        scale = view.d / (view.d + depth)
        u = view.x + (start - view.x)*scale
        v = view.h + (y - view.h)*scale
        affine = np.array([[scale,0,(u+MARGIN)*DENSITY-offset],[0,scale,(15-v)*DENSITY]])
        return cv2.warpAffine(plane, affine, size, flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)

    def score(depth):
        if min(first.d,second.d) + depth < 1.35:
            return -1.
        a, b = at(first,depth), at(second,depth)
        energy = math.sqrt(float(np.sum(a*a)) * float(np.sum(b*b)))
        return float(np.sum(a*b)) / energy if energy > .028*a.size else -1.

    values = [score(d) for d in DEPTHS]
    best = int(np.argmax(values))
    if best in (0,len(values)-1) or values[best] < .23:
        return None
    d = DEPTHS[best]
    other = max(v for depth,v in zip(DEPTHS,values) if abs(depth-d) > .55)
    if values[best] < other + .06:
        return None
    strength, depth = max((score(dd),dd) for dd in np.arange(d-.15,d+.16,.05))
    return dict(ids=[first.id,second.id], setback=round(float(depth),2),
                score=round(strength,3), atOutline=round(values[15],3))


def sweep(wall, views, source):
    group = []
    for v in views:
        if not v.pano or not any(o.seq == v.seq and abs(o.x-v.x) > 1.35 for o in views):
            continue
        group.append(v)
        if len(group) == 3:
            break
    if len(group) < 2:
        return [], None
    samples = {}
    for v in group:
        img = source.decode(v.id)
        if img is not None:
            samples[v.id] = project_edges(v,img,wall)
    results = []
    for i, a in enumerate(group):
        for b in group[i+1:]:
            if not samples.get(a.id) or not samples.get(b.id) or abs(a.x-b.x) < 1.35:
                continue
            if a.seq != b.seq and min(a.sure,b.sure) < .45:
                continue
            pair = score_pair(a,b,samples,wall)
            if pair:
                results.append(pair)
    if not results:
        return [], None
    best = max(results,key=lambda q:q['score'])
    close = [r for r in results if abs(r['setback']-best['setback']) < .38]
    if len(close) == 1 and best['score'] < .38:
        return results, None
    depth = round(float(np.median([r['setback'] for r in close])),2)
    return results, depth


def move_plane(wall, view, setback):
    """Reproject at the recovered distance while preserving the outline for visibility tests."""
    if not 1.35 <= view.d + setback <= 35:
        return False
    depth = view.d + setback
    reach = min(TAN * depth, math.sqrt(1225 - depth**2))
    start, end = max(-MARGIN,view.x-reach), min(wall.length+MARGIN,view.x+reach)
    if start >= end:
        return False
    sample = np.linspace(start,end,max(3,math.ceil((end-start)*4)+1))
    rays = view.x + (sample-view.x)*view.d/depth
    clear = np.interp(rays,view.sample,view.clear,left=0,right=0) > .5
    if not np.any(clear):
        return False
    view.origin -= setback * (view.R @ [wall.n[0],0,wall.n[1]])
    view.left, view.right, view.d = start, end, depth
    view.sample, view.clear = sample, clear
    return True


def boundaries(flat, wall):
    """Report candidate party-wall positions in the margins, never crop to these guesses."""
    band = flat[-550:-200]
    if len(band) < 80:
        return [None,None]
    gray = cv2.cvtColor(band, cv2.COLOR_BGR2GRAY)
    change = np.abs(cv2.Sobel(gray, cv2.CV_32F, 1,0))
    good = cv2.erode((gray > 3).view(np.uint8),np.ones((3,7),np.uint8))
    signal = cv2.blur(np.minimum(change,90)*good,(5,1)).mean(axis=0)
    answer = []
    for x in [0,wall.length]:
        center = round((x+MARGIN)*50)
        r = min(72, round(20*wall.length))
        data = signal[center-r:center+r+1]
        peak = int(np.argmax(data))
        if data[peak] < max(17,np.median(data)*1.6) or r < 12:
            answer.append(None)
        else:
            answer.append(round((peak-r)/50,2))
    return answer
