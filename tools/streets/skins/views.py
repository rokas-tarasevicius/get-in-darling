"""All pictures of one front, tied to each other before anything is asked of them.

Every panorama is laid flat on the wall. Shared detail (not the drawing) puts the pictures on top of each other to a pixel or two, so that whatever stands
before the wall gives itself away: a lamp post, a van or a person is somewhere else in every picture, the wall is not. The drawing is then fitted once, to what
most of the pictures agree on, instead of eight times to pictures with vans in them."""
from dataclasses import dataclass, field

import cv2
import numpy as np

import align
from bench import axes, cameras, pano, project, sharp
from masks import foliage, objects

SIDE, OVER, FOOT = 2.8, 1.2, 1.
#: What the detector sees: from this far below the pavement to this height, in metres, at 32 pixels a metre.
LOW, HIGH, EYE = -2.5, 6.5, 32


@dataclass
class View:
    shot: dict
    photo: np.ndarray
    x: float                         # where the camera stands along the front, and how far from it
    d: float
    res: float                       # pixels a metre straight opposite
    M: np.ndarray = None             # reference pixels to pixels of this picture
    held: int = 0                    # points that agree with the reference
    boxes: tuple = field(default=None)
    off: tuple = (0., 0.)

    @property
    def wide(self):
        """How far to the side it still shows the wall well. A straightened photograph does over all of its length."""
        return 1e3 if 'lens' in self.shot else 2.1 * self.d
    feats: tuple = field(default=None, repr=False)   # its details, found once


def scale_for(front, top):
    return min(36., (3.4e6 / ((front['length'] + 2 * SIDE) * (top + OVER + FOOT))) ** .5)


def load(front, q, shots, ppm, top, limit=10):
    out = []
    x = (np.arange(round((front['length'] + 2 * SIDE) * ppm), dtype=np.float32)[None] + .5) / ppm - SIDE
    y = top + OVER - (np.arange(round((top + OVER + FOOT) * ppm), dtype=np.float32)[:, None] + .5) / ppm
    for shot in cameras(q, shots, limit):
        try: raw = pano(shot)
        except ValueError: continue
        _, _, cx, d = axes(q, shot)
        out.append(View(shot, project(raw, q, shot, x, y), cx, d, sharp(raw, shot, d)))
    return out


AT = 18.                              # pixels a metre at which shared detail is looked for: good to a centimetre or two, for a quarter of the work


def features(view, ppm, top):
    """Places of its details in pixels of the picture, their descriptions and the squares of their lengths."""
    if view.feats is None:
        grey = cv2.cvtColor(view.photo, cv2.COLOR_BGR2GRAY); h, w = grey.shape
        if ppm > 1.15 * AT: grey = cv2.resize(grey, None, fx=AT / ppm, fy=AT / ppm, interpolation=cv2.INTER_AREA)
        ky, kx = grey.shape[0] / h, grey.shape[1] / w; mask = np.zeros_like(grey); mask[:round((top + OVER - (2.4 if top > 6.5 else .4)) * ppm * ky)] = 255
        keys, d = cv2.SIFT_create(2600 if ky == 1 else 1700, contrastThreshold=.018).detectAndCompute(grey, mask)
        at = (np.float32([k.pt for k in keys]).reshape(-1, 2) + .5) / np.float32([kx, ky]) - .5; view.feats = at, d, None if d is None else (d * d).sum(axis=1)
    return view.feats


def nearest(da, na, db, nb):
    """For every detail of one picture the most similar one of the other, where it is clearly more similar than the next. A brute-force matcher, as one multiplication."""
    D = na[:, None] + nb[None] - 2 * (da @ db.T); row = np.arange(len(D)); j = D.argmin(axis=1); first = D[row, j]; D[row, j] = np.inf
    good = np.flatnonzero(np.maximum(first, 0) < .82 ** 2 * np.maximum(D.min(axis=1), 0)); return good, j[good]


def tie(a, b, ppm, size):
    """How to get from picture a to picture b, or nothing. Two drives can be a few metres apart on the bench; further than one metre only a great deal of shared
    detail counts, or the next window along would do."""
    (ka, da, na), (kb, db, nb) = a, b
    if da is None or db is None or len(ka) < 24 or len(kb) < 24: return None, 0
    i, j = nearest(da, na, db, nb)
    if len(i) < 14: return None, 0
    P, R = ka[i], kb[j]
    for reach, least, part in ((.95, 14, .16), (3.2, 34, .3)):
        near = (abs(P[:, 0] - R[:, 0]) < reach * ppm) & (abs(P[:, 1] - R[:, 1]) < min(1.2, .75 * max(1, reach)) * ppm); p, r = P[near], R[near]
        if len(p) < least: continue
        M, ok = cv2.estimateAffine2D(p, r, method=cv2.RANSAC, ransacReprojThreshold=.075 * ppm, maxIters=4000, confidence=.999)
        if M is None: continue
        ok = ok[:, 0] > 0; n = int(ok.sum())
        if n < least or n < part * len(p) or abs(M[0, 0] - 1) > .09 or abs(M[1, 1] - 1) > .09 or abs(M[0, 1]) > .07 or abs(M[1, 0]) > .07: continue
        if np.ptp(p[ok, 0]) < .3 * size[0] or np.ptp(p[ok, 1]) < .16 * size[1]: continue
        return M, n
    return None, 0


def together(views, ppm, top):
    """Puts every picture that shows the same wall on one of them. The others are let go: a picture nobody can vouch for mends nothing."""
    if not views: return []
    size = views[0].photo.shape[1::-1]; feats = [features(v, ppm, top) for v in views]; links = {}
    def tied(i, j):
        if (i, j) not in links: M, n = links[i, j] = tie(feats[i], feats[j], ppm, size); links[j, i] = (None if M is None else cv2.invertAffineTransform(M)), n
        return links[i, j]
    # The sharpest one that most others can be tied to. When all of them hold on to one, no sharper one can have more.
    best, most = 0, (-1, 0.)
    for i in sorted(range(len(views)), key=lambda i: -views[i].res)[:5]:
        n = sum(tied(i, j)[1] > 0 for j in range(len(views)) if j != i)
        if (n, views[i].res) > most: best, most = i, (n, views[i].res)
        if n == len(views) - 1: break
    for j, v in enumerate(views): v.M, v.held = (np.float64([[1, 0, 0], [0, 1, 0]]), 9999) if j == best else tied(best, j)
    kept = sorted((v for v in views if v.M is not None), key=lambda v: -v.held)
    for v in kept:
        # Where the bench puts this picture, seen from the reference: metres along and up.
        c = np.array([size[0] / 2, size[1] / 2, 1.]); m = v.M @ c; v.off = ((m[0] - c[0]) / ppm, -(m[1] - c[1]) / ppm)
    return kept


class Frame:
    """From the drawing's metres to every picture's own."""
    def __init__(self, q, top, ppm, fit):
        self.q, self.top, self.ppm, self.fit = q, top, ppm, fit

    def metres(self, view, x, y):
        """Where a point of the drawing lies in the plane of this picture."""
        u, v = self.fit.at(x, y); p, M = self.ppm, view.M
        a, b = (u + SIDE) * p - .5, (self.top + OVER - v) * p - .5
        i, j = M[0, 0] * a + M[0, 1] * b + M[0, 2], M[1, 0] * a + M[1, 1] * b + M[1, 2]
        return ((i + .5) / p - SIDE).astype(np.float32), (self.top + OVER - (j + .5) / p).astype(np.float32)

    def picture(self, view, x, y):
        u, v = self.metres(view, x, y)
        return project(pano(view.shot), self.q, view.shot, u, v), abs(u - view.x) < view.wide


def nothing(view, photo, ppm):
    """Where a straightened photograph is black because no picture had that part of the wall. A panorama has everything."""
    if 'lens' not in view.shot: return np.zeros(photo.shape[:2], bool)
    dark = (photo.max(axis=2) < 6).astype(np.uint8); k = np.ones((max(3, round(.5 * ppm)),) * 2, np.uint8); return cv2.dilate(cv2.morphologyEx(cv2.copyMakeBorder(dark, *(k.shape[0],) * 4, cv2.BORDER_REPLICATE), cv2.MORPH_OPEN, k), np.ones((5, 5), np.uint8))[k.shape[0]:-k.shape[0], k.shape[0]:-k.shape[0]] > 0


def flatten(image, valid, ppm):
    """The picture without its light: every spot against its surroundings, so that a bright day and a dull one can be compared."""
    f = image.astype(np.float32) + 6; m = valid.astype(np.float32); s = 1.1 * ppm
    # A blur this wide is the same at a quarter of the size.
    h, w = m.shape; small = (max(1, w // 4), max(1, h // 4)); k = max(1., s / 4)
    top = cv2.GaussianBlur(cv2.resize(f * m[..., None], small, interpolation=cv2.INTER_AREA), (0, 0), k)
    low = cv2.GaussianBlur(cv2.resize(m, small, interpolation=cv2.INTER_AREA), (0, 0), k)
    base = cv2.resize(top / np.maximum(low, .02)[..., None], (w, h), interpolation=cv2.INTER_LINEAR)
    return np.clip(110 * f / np.maximum(base, 4), 0, 330)


def crowd(front, q, view):
    """What the detector finds before the wall in this picture, in the picture's own metres: big vehicles, and everything else."""
    if view.boxes is None:
        left = -max(3., (17. - front['length']) / 2); pad = round(.12 * EYE)
        x = (np.arange(round((front['length'] - left * 2) * EYE), dtype=np.float32)[None] + .5) / EYE + left
        y = HIGH - (np.arange(round((HIGH - LOW) * EYE), dtype=np.float32)[:, None] + .5) / EYE
        hits = objects(project(pano(view.shot), q, view.shot, x, y), EYE); masks = np.zeros((2, y.shape[0], x.shape[1]), np.uint8)
        for a, b, c, d, kind in hits: masks[0 if kind in (5, 6, 7) or c - a > 2.6 * EYE else 1, max(0, b - pad):d + pad, max(0, a - pad):c + pad] = 1
        view.boxes = (masks, left)
    return view.boxes


def standing(front, q, frame, view, x, y):
    masks, left = crowd(front, q, view); u, v = frame.metres(view, x, y)
    return [cv2.remap(m, (u - left) * EYE - .5, (HIGH - v) * EYE - .5, cv2.INTER_NEAREST) > 0 for m in masks]


def apart(a, b, r=2):
    """How far picture a is from picture b where neither may be blamed for lying a pixel or two beside the other."""
    k = np.ones((2 * r + 1, 2 * r + 1), np.uint8)
    return cv2.blur(np.maximum(np.maximum(a - cv2.dilate(b, k), cv2.erode(b, k) - a), 0).mean(axis=2), (3, 3))


def grow(mask, r):
    r = max(1, round(r)); return cv2.dilate(mask.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))) > 0


def shut(mask, r):
    r = max(1, round(r)); return cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))) > 0


def posts(mask, glass, ppm, top):
    """A lamp post shows only in pieces: here it is as dark as the brick behind it, there as bright as a pane. Pieces over each other in one narrow upright line, some of them on
    bare wall, are one post, and all of it goes: its lamp, and its foot down to the pavement. (Window edges that lie a little off are in line too, but never on the wall between.)"""
    h, w = mask.shape; out = np.zeros((h, w), bool); foot = min(h, round((top - 1.2) * ppm)); wide = cv2.morphologyEx(mask.astype(np.uint8), cv2.MORPH_OPEN, np.ones((1, max(3, round(.62 * ppm))), np.uint8))
    thin = (mask & ~grow(wide > 0, .06 * ppm)).astype(np.uint8); reach = max(3, round(.12 * ppm) * 2 + 1); seen = cv2.dilate(thin, np.ones((1, reach), np.uint8))[:foot] > 0; wall = ~glass[:foot]; found = []
    if foot < 3.2 * ppm: return out
    a, b = (np.cumsum(m[::-1], axis=0)[::-1] for m in (seen & wall, wall)); step = max(1, round(.05 * ppm))
    for c in range(round(.1 * ppm), w - round(.1 * ppm), step):
        starts = np.flatnonzero(seen[1:, c] & ~seen[:-1, c]) + 1
        for r in ([0] if seen[0, c] else []) + list(starts):
            tall = foot - r
            if tall < 3.2 * ppm or b[r, c] < .5 * ppm: continue
            share = a[r, c] / b[r, c]; every = seen[r:, c]; pieces = np.count_nonzero(every[1:] & ~every[:-1]) + every[0]
            if share < .27 or every.mean() < .19 or (pieces < 2 and every.mean() < .8): continue
            beside = [seen[r:, k].mean() for k in (c - round(.42 * ppm), c + round(.42 * ppm)) if 0 <= k < w]
            if beside and max(beside) > .6 * every.mean(): continue
            found.append((share * tall, c, r))
    for _, c, r in sorted(found, reverse=True):
        if out[min(h - 1, r + round(.5 * ppm)), c]: continue
        near = [k for s, k, q in found if abs(k - c) < .2 * ppm]; c = int(np.median(near)); p = .19 * ppm
        out[r:, max(0, round(c - p)):round(c + p) + 1] = True; out[max(0, r - round(1.05 * ppm)):r + round(.25 * ppm), max(0, round(c - .46 * ppm)):round(c + .46 * ppm) + 1] = True
    return out


def strangers(stack, valid, ppm):
    """For every picture, what is in it and not in the others. Only where the others agree with each other: a pane that is different in every picture says nothing.
    Returns the masks, how far each picture is from the middle one, where the middle one can be trusted, and the middle one."""
    n = len(stack)
    if n < 3: return [np.zeros(valid[0].shape, bool) for _ in stack], [np.zeros(valid[0].shape, np.float32) for _ in stack], np.zeros(valid[0].shape, bool), np.zeros((*valid[0].shape, 3), np.float32)
    data = np.stack(stack); ok = np.stack(valid)
    masked = np.where(ok[..., None], data, np.nan)
    with np.errstate(all='ignore'):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter('ignore')
            middle = np.nan_to_num(np.nanmedian(masked, axis=0), nan=110.)
            far = [apart(d, middle.astype(np.float32)) for d in data]
            away = np.where(ok, np.stack(far), np.nan)
            spread = np.nan_to_num(np.nanmedian(away, axis=0), nan=99.); loose = np.nan_to_num(np.nanmedian(np.where(ok, np.stack([np.abs(d - middle).mean(axis=2) for d in data]), np.nan), axis=0), nan=99.)
    seen = ok.sum(axis=0) >= 3
    sure = seen & (cv2.blur(loose, (5, 5)) < 18)
    out = []
    for d, o in zip(far, ok):
        m = (d > 19) & (d > 2.6 * spread + 6) & sure & o
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        m = shut(m, .06 * ppm)
        k, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
        big = [i for i in range(1, k) if st[i, 4] > .035 * ppm * ppm and max(st[i, 2], st[i, 3]) > .3 * ppm]
        out.append(grow(np.isin(lab, big), .07 * ppm) if big else np.zeros(m.shape, bool))
    return out, far, sure, middle
