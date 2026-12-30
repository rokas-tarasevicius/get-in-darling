"""Measure parallax between views and choose real pixels from registered photographs."""
import math
import cv2
from cameras import MARGIN
import numpy as np

from planes import sweep, move_plane, boundaries
from foreground import balance, obstacles
from render import context, patch, width

# Use a smaller working grid for measuring agreement and choosing the source.
PPM = 25


def width_px(wall):
    return width(wall, PPM)


def fit(first, second):
    """Track structure in the overlap. Return camera-to-camera translation in working pixels."""
    lo = max(first.left, second.left)
    hi = min(first.right, second.right)
    if hi - lo < 35:
        return None
    a = first.grey[:,lo-first.left:hi-first.left]
    b = second.grey[:,lo-second.left:hi-second.left]
    mask = first.valid[:,lo-first.left:hi-first.left].copy()
    mask &= second.valid[:,lo-second.left:hi-second.left]
    mask = cv2.erode(mask, np.ones((9,9), np.uint8))
    p = cv2.goodFeaturesToTrack(a, 200, .012, 6, mask=mask)
    if p is None or len(p) < 10:
        return None
    lk = dict(winSize=(19,19), maxLevel=3, criteria=(3, 15, .03))
    q, ok, err = cv2.calcOpticalFlowPyrLK(a, b, p, None, **lk)
    back, rev, _ = cv2.calcOpticalFlowPyrLK(b, a, q, None, **lk)
    keep = ((ok & rev).ravel() > 0) & (err.ravel() < 33) & (np.linalg.norm(p - back,axis=2).ravel() < 1.7)
    p, q = p[keep,0], q[keep,0]
    if len(p) < 9:
        return None
    delta = p - q
    shift = np.median(delta, axis=0)
    inlier = np.linalg.norm(delta - shift, axis=1) < 3.2
    if inlier.sum() < 8 or np.mean(inlier) < .45 or np.linalg.norm(shift) > PPM * 1.8:
        return None
    shift = np.median(delta[inlier], axis=0)
    error = np.linalg.norm(delta[inlier] - shift, axis=1) / PPM
    # Intersect corresponding sight lines away from the assumed plane.
    x1, x2 = (p[:,0] + lo) / PPM - MARGIN, (q[:,0] + lo) / PPM - MARGIN
    divisor = (x2 - second.view.x) / second.view.d - (x1 - first.view.x) / first.view.d
    valid = np.abs(divisor) > .33
    depths = (x1[valid] - x2[valid]) / divisor[valid]
    depth = None
    if len(depths) >= 12 and np.median(np.abs(depths - np.median(depths))) < .32:
        depth = round(float(np.median(depths)), 3)
    return dict(shift=shift, after=round(float(np.median(error)), 3),
                before=round(float(np.median(np.linalg.norm(delta, axis=1))) / PPM, 3),
                matches=int(inlier.sum()), depth=depth,
                nonPlanar=round(float(np.mean(~inlier)), 3))


def conflicting(first, second):
    """Don't splice two unrelated walls when an independent pose misses the target."""
    lo = max(first.left, second.left)
    hi = min(first.right, second.right)
    if hi - lo < PPM:
        return False
    a = slice(lo-first.left,hi-first.left)
    b = slice(lo-second.left,hi-second.left)
    # Ignore high sky, shop traffic and the extrapolated area beyond each lens.
    band = slice(-11*PPM,-2*PPM)
    mask = (first.valid[band,a] & second.valid[band,b]) > 0
    total = min(first.valid[band].sum(),second.valid[band].sum())
    if mask.sum() < max(400,.36 * total):
        return False
    left = cv2.blur(first.grey[band,a],(9,9))[mask].astype(np.float32)
    right = cv2.blur(second.grey[band,b],(9,9))[mask].astype(np.float32)
    # A large colour change alone is normal across seasons and exposures.
    fraction = np.mean(np.abs(left-right) < 30)
    left -= left.mean()
    right -= right.mean()
    energy = math.sqrt(float(left@left)*float(right@right))
    return bool(energy > len(left)*100 and left@right < energy*.14 and fraction < .49)


def quality(pic, visible):
    """Discard dark frames, clipped blanks and views without usable local detail."""
    grey = cv2.cvtColor(pic, cv2.COLOR_BGR2GRAY)
    valid = (grey > 1) & visible[None,:]
    region = valid[-8*PPM:]
    values = grey[-8*PPM:][region]
    if values.size < 120 or values.mean() < 38 or values.std() < 13 or np.mean(values < 24) > .68:
        return None
    # Only count edges away from the lens boundary. Isolated rain streaks and
    # large out-of-focus droplets contribute little sustained high frequency.
    lap = cv2.convertScaleAbs(cv2.Laplacian(grey, cv2.CV_16S))
    interior = cv2.erode(valid.view(np.uint8), np.ones((5,5),np.uint8))
    detail = cv2.blur(lap, (15,15))
    edges = detail[interior > 0]
    if edges.size < 50 or edges.mean() < 4.2 or np.mean(edges > 8) < .14:
        return None
    return grey, valid.view(np.uint8), detail, float(edges.mean())


class Layer:
    def __init__(self, wall, view, img, weights):
        self.view = view
        self.left = round((view.left + MARGIN) * PPM)
        self.right = round((view.right + MARGIN) * PPM)
        self.dx = self.dy = 0.
        self.usable = False
        if self.right - self.left < 5:
            return
        rgb = patch(view, img, PPM, self.left, self.right, round(max(6,wall.height) * PPM))
        x = (np.arange(self.left,self.right) + .5) / PPM - MARGIN
        sight = np.interp(x, view.sample, view.clear) > .5
        q = quality(rgb, sight)
        if q is None:
            return
        self.grey, self.valid, detail, self.sharpness = q
        occ = obstacles(rgb, PPM, weights, view, img, self.left)
        foot = occ[-6*PPM:, (x>=0) & (x<wall.length)]
        if not foot.size or np.mean(foot == 2) > 1/3:
            return
        self.valid[occ > 0] = 0
        # Exclude featureless bright sky connected to the top edge. Trees
        # and windows have much more local texture than an overcast sky.
        sky = ((self.grey > 170) & (detail < 6)).view(np.uint8)
        _, components = cv2.connectedComponents(sky)
        touched = np.unique(components[0])
        self.valid[np.isin(components, touched[touched > 0])] = 0
        self.gain, self.reference, self.sun = balance(rgb, self.valid, x, wall, PPM)
        self.usable = bool(np.count_nonzero(self.valid) > 100 and np.mean(self.valid) > .07)
        self.measure = None
        self.ppm = img.shape[1] * (1 / (2*np.pi) if view.pano else view.params[0]) / view.d

    def register(self, earlier, max_shift=None):
        # Prefer direct ties to the best registered photograph over a chain of offsets.
        anchors = sorted(earlier, key=lambda layer:
                         min(layer.right, self.right) - max(layer.left, self.left) + layer.view.sure * PPM,
                         reverse=True)
        for ref in anchors[:2]:
            tie = fit(ref, self)
            if not tie:
                continue
            shift = tie.pop('shift')
            if max_shift is not None and math.hypot(ref.dx+shift[0], ref.dy+shift[1]) > max_shift*PPM:
                continue
            self.dx = float(ref.dx + shift[0])
            self.dy = float(ref.dy + shift[1])
            self.measure = dict(tie, ref=ref.view.id, dx=round(self.dx/PPM,3), dy=round(-self.dy/PPM,3))
            return True
        if anchors and conflicting(anchors[0], self):
            return False
        return True

    def place(self, width):
        # Translate all measurement maps once, retaining an unrounded shift for output.
        start = max(0,self.left + round(self.dx))
        end = min(width,self.right + round(self.dx))
        source = start - self.left - round(self.dx)
        if start >= end:
            return False
        self.span = slice(start,end)
        def moved(mat):
            piece = mat[:,source:source+end-start]
            return cv2.warpAffine(piece, np.array([[1.,0,0],[0,1.,self.dy]]), (piece.shape[1],len(mat)),
                                  flags=cv2.INTER_NEAREST)
        self.valid = moved(self.valid)
        self.grey = moved(self.grey)
        return True


def compare(layers, shape):
    """Robust luminance and cross-view agreement, measured only where views overlap."""
    sums = np.zeros(shape, np.float32)
    count = np.zeros(shape, np.uint16)
    for layer in layers:
        span = layer.span
        layer.smooth = cv2.convertScaleAbs(cv2.GaussianBlur(layer.grey, (7,7), 1.8), alpha=layer.gain.mean())
        sums[:,span] += layer.smooth * layer.valid
        count[:,span] += layer.valid
    mean = np.divide(sums, np.maximum(count, 1), out=sums)
    agree = overlap = 0
    for layer in layers:
        n = count[:,layer.span]
        valid = (n > 1) & (layer.valid > 0)
        err = np.abs(layer.smooth - mean[:,layer.span]) * (n / np.maximum(n.astype(np.float32) - 1, 1))
        agree += np.count_nonzero(valid & (err < 28))
        overlap += np.count_nonzero(valid)
        # A narrow, unshared vertical line crossing multiple storeys is often a pole.
        edge = cv2.convertScaleAbs(cv2.Sobel(layer.grey, cv2.CV_16S, 1,0))
        pole = cv2.blur(((edge > 65) & (err > 37) & (n > 2) & valid).astype(np.float32), (3,100)) > .55
        layer.valid[cv2.dilate(pole.view(np.uint8), np.ones((9,6), np.uint8)) > 0] = 0
        del layer.grey, layer.smooth
    return round(agree/max(1,overlap), 3), round(float(np.mean(count > 1)), 3)


def winners(layers, shape, ground):
    # Keep one coherent section per photograph. Fill only missing pixels with
    # the next best observation. Do not let isolated contrast win a shop sign.
    winner = np.zeros((min(6*PPM,shape[0]) if ground else shape[0],shape[1]), np.uint16)
    ranking = []
    for i, layer in enumerate(layers,1):
        view = layer.view
        valid = layer.valid[-6*PPM:] if ground else layer.valid
        coverage = np.count_nonzero(valid) / valid.size
        width = (layer.span.stop - layer.span.start) / shape[1]
        year = int(view.date[:4]) + int(view.date[5:7])/12
        score = 1.8*width + 1.6*coverage + .5*view.sure
        score -= .33*abs(view.x - (shape[1]/PPM/2 - MARGIN))/view.d
        score += .18*min(layer.ppm/120,1.35) + (.48 if i == 1 else .14 if layer.measure else 0.)
        score += (year - 2026) * (.86 if ground else .08)
        score += min(1,layer.sharpness/32) * (.22 if ground else .68)
        # A new date cannot establish that a mismatched pose shows the same shop.
        if i != 1 and not layer.measure:
            score -= .7 if view.sure < .4 else .25
        ranking.append(((not layer.sun, view.d >= 3.5,score),i))
    for _, i in sorted(ranking,reverse=True):
        layer = layers[i-1]
        area = winner[:,layer.span]
        take = (layer.valid[-len(area):] > 0) & (area == 0)
        if not np.any(take):
            continue
        area[take] = i
    return winner


def paint(wall, layers, source, upper_idx, ground_idx, ppm):
    """Decode each contributing photograph once for both crops and the reference."""
    canvases = []
    for choices, density, height in [(upper_idx,50,wall.height), (ground_idx,ppm,6.)]:
        size = width(wall,density), round(height*density)
        out = np.zeros((size[1],size[0],3),np.uint8)
        index = cv2.resize(choices[-round(height * PPM):],size,interpolation=cv2.INTER_NEAREST)
        canvases.append((out,index,density,set()))
    contributions = np.bincount(ground_idx.ravel(), minlength=len(layers)+1)
    best, street = -1, None
    for i, layer in enumerate(layers,1):
        image = None
        view = layer.view
        for out,index,density,used in canvases:
            left = max(0,round(layer.span.start*density/PPM)-3)
            right = min(out.shape[1],round(layer.span.stop*density/PPM)+3)
            mask = index[:,left:right] == i
            if not np.any(mask):
                continue
            if image is None:
                image = source.decode(view.id)
                if image is None:
                    break
                if contributions[i] > best:
                    best = contributions[i]
                    street = context(view,image,wall)
            # v increases up while image rows increase down.
            saved = view.origin
            view.origin = saved - view.dx * (layer.dx / PPM) + view.dy * (layer.dy / PPM)
            crop = patch(view,image,density,left,right,len(out))
            view.origin = saved
            gain = np.clip(np.arange(256)[:,None] * layer.gain,0,255).astype(np.uint8)
            crop = cv2.LUT(crop,gain.reshape(256,1,3))
            cv2.copyTo(crop,mask.view(np.uint8),out[:,left:right])
            used.add(i)
    (flat,_,_,upper), (ground,_,_,lower) = canvases
    order = sorted(upper | lower,key=lambda i:(-int(contributions[i]),i))
    return flat,ground,street,upper,lower,[layers[i-1] for i in order]


def combine(wall, views, source, *, registered=None):
    # A street fit already fixes the camera track and wall distances.
    evidence, depth = sweep(wall, views, source) if registered is None else ([], registered)
    measured = {v.id:v.record() for v in views if any(v.id in pair['ids'] for pair in evidence)}
    if depth is not None:
        views = [v for v in views if move_plane(wall, v, depth)]
    shape = (round(max(6,wall.height) * PPM), width_px(wall))
    coverage = np.zeros(shape[1], np.uint16)
    layers = []
    for view in sorted(views, key=lambda v: v.d < 3.5):
        start, end = round((view.left+MARGIN)*PPM), round((view.right+MARGIN)*PPM)
        # Extra cameras aimed only at the decorative margins add no wall data.
        inside = coverage[max(start, MARGIN*PPM):min(end,shape[1]-MARGIN*PPM)]
        if view.d < 3.5 and layers and inside.size and np.mean(inside > 0) > .75:
            continue
        if end <= start or (inside.size and np.mean(inside >= 3) > .95):
            continue
        preview = getattr(source,'preview',None)
        image = (preview or source.decode)(view.id)
        if image is None:
            continue
        layer = Layer(wall, view, image, source.weights)
        if not layer.usable:
            continue
        if preview:
            layer.ppm *= 2
        layers.append(layer)
        if not layer.sun:
            coverage[start:end] += layer.valid[-6*PPM:].mean(axis=0) > .45
    layers.sort(key=lambda l: l.view.sure - 10*l.sun + .24*l.view.pano + .15*min(1, l.sharpness/24)
                - .32*abs(l.view.x - wall.length/2) / max(wall.length,l.view.d)
                + .55*(l.right-l.left)/shape[1] + .12*(int(l.view.date[:4])-2026), reverse=True)
    aligned = []
    conflicts = []
    for layer in layers:
        if layer.register(aligned, None if registered is None else .3):
            aligned.append(layer)
        else:
            conflicts.append(layer.view.id)
    ends = None
    if registered is not None and aligned:
        from seams import consensus
        ends = consensus(aligned, wall.length, PPM)
        if ends and ends['correction']:
            for layer in aligned:
                layer.dx -= ends['correction'] * PPM
    layers = [layer for layer in aligned if layer.place(shape[1])]
    agreement, overlap = compare(layers, shape)
    ground_idx = winners(layers, shape, True)
    upper_idx = winners(layers, shape, False)
    upper_idx[-6*PPM:] = ground_idx[-6*PPM:]
    ppm = min(120, max(50, round(max((l.ppm for l in layers), default=50))))
    flat, ground, street, upper, lower, used = paint(wall,layers,source,upper_idx,ground_idx,ppm)
    # Every contributing frame, including frames used only to disambiguate an obstruction.
    records = [dict(l.view.record(), tie=l.measure, sharpness=round(l.sharpness,2),
                    pixels=l in used, street=bool(used and l is used[0]), sunLikely=l.sun,
                    balance=dict(method='wall-paint' if l.reference else 'none',
                                 applied=bool(l.reference and l in used),
                                 referenceRGB=l.reference, targetRGB=[231,231,226],
                                 gainRGB=np.round(l.gain[::-1],5).tolist()),
                    flat=i in upper, ground=i in lower) for i,l in enumerate(layers,1)]
    records.extend(dict(rec,pixels=False,depthOnly=True) for key,rec in measured.items()
                   if key not in {layer.view.id for layer in layers})
    offsets = boundaries(flat, wall)
    offset = None
    if depth is not None and abs(depth) > .6 and sum(
            abs(p['setback']-depth)<.38 for p in evidence) >= 2:
        offset = depth
    seen = np.count_nonzero(flat[100:,50*MARGIN:-50*MARGIN,1]) / flat[100:,50*MARGIN:-50*MARGIN,1].size
    pose = used[0].view.sure if used else 0
    sure = seen * (.13 + .48*pose + .39*agreement*min(1,overlap/.55))
    if used and (used[0].view.d < 3.5 or used[0].view.d > 25 or used[0].view.date < '2023'):
        sure *= .72
    if pose < .4 or offset is not None or conflicts or (len(used) > 1 and not any(l.measure for l in used)):
        sure = min(.39, sure)
    extra = dict(sure=round(sure,3), pictures=records, agreement=agreement, overlap=overlap,
                 conflicts=conflicts, poseSure=pose, setback=depth, outlineWarning=offset, sweep=evidence,
                 depth=round(used[0].view.d,3) if used else None, edgeOffsets=offsets,
                 alongOffset=offsets[0], changes='Reprojected, registered and masked. See pictures for wall paint corrections',
                 nonPlanar=[l.view.id for l in layers if l.measure and l.measure['nonPlanar'] > .28])
    if registered is not None:
        extra['divisions'] = ends
        extra['levelDegrees'] = {l.view.id:l.view.level for l in layers if getattr(l.view,'level',0)}
    if not used:
        extra['pictures'] = []
    return flat, ground, street, [l.view for l in used], extra
