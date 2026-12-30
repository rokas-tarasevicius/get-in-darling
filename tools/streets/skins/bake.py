"""One measured front at a time: the best whole photograph of it, mended with other photographs only where something stands before the wall."""
import re
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

import align
import doubts
from bench import key, signature, skin_key
from colour import apply, curve, lit, sunlit
from long import LONG
from masks import foliage
from pieces import above, clean, columns, level, limit_cm, panes, piers, units
from proof import elevation, pair
from surface import raster
from views import nothing, OVER, SIDE, Frame, apart, flatten, grow, load, posts, scale_for, shut, standing, strangers, together

VERSION = 7
DEBUG = None                                 # a list: every picture with what is thought to stand before the wall goes there


FINE = 12.                                   # pixels a metre at which drawing and photograph are compared as a whole


def sides(im):
    """Upright edges, level edges and colour, softened to a hand's breadth."""
    lab = cv2.cvtColor(np.float32(im) / 255, cv2.COLOR_BGR2LAB); l = cv2.GaussianBlur(lab[..., 0], (0, 0), .6)
    gx, gy = (np.minimum(np.abs(cv2.Sobel(l, cv2.CV_32F, a, 1 - a)), 90) for a in (1, 0))
    return [cv2.GaussianBlur(gx, (0, 0), 1.), cv2.GaussianBlur(gy, (0, 0), 1.), cv2.GaussianBlur(lab * np.float32([.35, 1, 1]), (0, 0), 1.5)]


def places(front, views, ppm, top, at=()):
    """Where along the wall the drawing looks most like the photographs: whole pictures against each other, so that a window too many counts as well as one that
    is missing. Returns the best few places in the reference picture, each with its mark from 0 to 1; with `at` the best one near each of these, a hand's breadth or two around."""
    model = np.asarray(elevation(front, FINE))[..., ::-1]; high = round((top - (2.4 if top > 6.5 else .3)) * FINE); want = [c[:high] for c in sides(model)]
    k = FINE / ppm; mid = [float(np.median([v.off[i] for v in views])) for i in (0, 1)]; reach, lift = round((SIDE - .2) * FINE), round(.75 * FINE); total = 0.; n = 0
    runs, chosen = set(), []
    for v in sorted(views, key=lambda v: abs(v.x - front['length'] / 2) / v.d): run = v.shot.get('run') or v.shot['day']; chosen.append((run in runs, len(chosen), v)); runs.add(run)
    for _, _, v in sorted(chosen, key=lambda c: c[:2])[:4]:
        small = cv2.resize(v.photo, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); have = sides(small); mark = 0.
        for w, a, b in zip((.36, .3, .34), want, have):
            if a.shape[0] > b.shape[0] or a.shape[1] > b.shape[1]: return []
            mark = mark + w * cv2.matchTemplate(b, np.ascontiguousarray(a), cv2.TM_CCOEFF_NORMED)
        # Onto one grid: metres along and up from where the bench puts the front, taken over all pictures.
        x0, y0 = SIDE * FINE + (v.off[0] - mid[0]) * FINE - reach, OVER * FINE - (v.off[1] - mid[1]) * FINE - lift
        total = total + cv2.warpAffine(np.float32(mark), np.float32([[1, 0, x0], [0, 1, y0]]), (2 * reach + 1, 2 * lift + 1), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_CONSTANT, borderValue=-.2); n += 1
    total = total / n; dx = (np.arange(2 * reach + 1) - reach) / FINE; dy = -(np.arange(2 * lift + 1) - lift) / FINE; total = total - .035 * np.abs(dx)[None] - .05 * np.abs(dy)[:, None]; out = []; t = total.copy()
    if len(at):
        for x, y in at:
            z = np.where((abs(dx[None] - x - mid[0]) < .3) & (abs(dy[:, None] - y - mid[1]) < .2), total, -9.); r, c = np.unravel_index(z.argmax(), z.shape)
            if z[r, c] > -.5: out.append((float(dx[c] - mid[0]), float(dy[r] - mid[1]), float(z[r, c])))
        return out
    for _ in range(4):
        r, c = np.unravel_index(t.argmax(), t.shape)
        if t[r, c] < -.5: break
        out.append((float(dx[c] - mid[0]), float(dy[r] - mid[1]), float(t[r, c]))); t[:, max(0, c - round(.55 * FINE)):c + round(.55 * FINE) + 1] = -9
    return out


def tries(front, views, found, flat, ppm, top):
    """The drawing laid on what the pictures agree on, once for every place it could be, best first; and what they agree on."""
    y1 = top + OVER; common = np.uint8(np.clip(np.median(np.stack(flat), axis=0), 0, 255)) if len(flat) > 2 else np.uint8(np.clip(flat[0], 0, 255)); tried = []
    for dx, dy, mark in found or [(0., 0., 0.)]:
        plan = align.refine(front, common, ppm, SIDE, y1, align.Plan(front, align.Fit(dx, dy))); j = align.judge(front, common, ppm, SIDE, y1, plan)
        tried.append((mark + (.22 * j['within10'] / j['tested'] if j['tested'] else 0.), dx, plan, j))
    return sorted(tried, key=lambda t: -t[0]), common


def fit(front, views, found, flat, ppm, top):
    """Lays the drawing on what the pictures agree on."""
    tried, common = tries(front, views, found, flat, ppm, top); _, dx, plan, j = tried[0]; y1 = top + OVER
    return plan, dict(j, panes=doubts.places(front, common, ppm, SIDE, y1, plan), bench=round(float(np.median([dx + v.off[0] for v in views])), 2), lead=round(tried[0][0] - tried[1][0], 3) if len(tried) > 1 else 1.)


class Layer:
    """A stretch of the front at the sharpness it will be published in."""
    def __init__(self, front, frame, views, blocked, people, ppm, y0, y1, base):
        self.x, self.y, _, self.solid, self.paint = raster(front, ppm, y0, y1)
        self.front, self.frame, self.views, self.ppm, self.y1 = front, frame, views, ppm, y1
        h, w = self.solid.shape; g, gy1 = base; self.shape = h, w
        # The masks were made for the whole front at another sharpness.
        col = ((np.arange(w) + .5) / w * blocked[0].shape[1]).astype(int); row = np.clip(((gy1 - self.y[:, 0]) * g).astype(int), 0, blocked[0].shape[0] - 1)
        self.blocked = [b[row][:, col] for b in blocked]; self.crowd = np.any([b[row][:, col] for b in people], axis=0); self.pictures = {}; self.gain = {}
        self.missing = np.zeros((h, w), bool); self.owner = np.zeros((h, w), np.int8)

    def picture(self, i):
        if i not in self.pictures:
            pic, ok = self.frame.picture(self.views[i], self.x, self.y); pic = pic.astype(np.float32)
            if i in self.gain: pic = np.clip(pic * self.gain[i], 0, 255)
            self.pictures[i] = pic; self.blocked[i] = self.blocked[i] | ~np.broadcast_to(ok, self.shape)
        return self.pictures[i]

    def start(self, i): self.pic = self.picture(i).copy(); self.owner[:] = i; self.missing = self.blocked[i] & (self.solid > 0)

    def box(self, a, b, c, d):
        p, (h, w) = self.ppm, self.shape
        return np.s_[max(0, round((self.y1 - d) * p)):min(h, round((self.y1 - b) * p)), max(0, round(a * p)):min(w, round(c * p))]

    def lay(self, i, region, whole=False):
        """Puts picture i where `region` says. Its light is brought to that of the wall around, the seam is as soft as a hand is wide."""
        p = self.ppm; ys, xs = np.nonzero(region)
        if not len(ys): return
        m = round(.9 * p); area = np.s_[max(0, ys.min() - m):ys.max() + m, max(0, xs.min() - m):xs.max() + m]
        r = region[area]; new, old = self.picture(i)[area], self.pic[area]; dx, dy = self.beside(new, old, grow(r, .5 * p) & ~grow(r, .02 * p) & ~self.missing[area] & ~self.blocked[i][area])
        if dx or dy: new = cv2.warpAffine(new, np.float32([[1, 0, dx], [0, 1, dy]]), new.shape[1::-1], flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        ring = grow(r, .28 * p) & ~grow(r, .02 * p) & ~self.missing[area] & ~self.blocked[i][area]
        shift = np.zeros_like(old)
        if ring.sum() > 30:
            d = np.clip(old - new, -70, 70) * ring[..., None]; k = ring.astype(np.float32); left = np.ones(ring.shape, bool)
            for s in (.12, .35, 1.1):
                f = max(1, int(s * p / 5)); size = (max(1, r.shape[1] // f), max(1, r.shape[0] // f)); t = max(.8, s * p / f)
                num = cv2.resize(cv2.GaussianBlur(cv2.resize(d, size, interpolation=cv2.INTER_AREA), (0, 0), t), r.shape[::-1]); den = cv2.resize(cv2.GaussianBlur(cv2.resize(k, size, interpolation=cv2.INTER_AREA), (0, 0), t), r.shape[::-1])
                now = left & (den > .06); shift[now] = num[now] / den[now][:, None]; left &= ~now
            if left.any(): shift[left] = (d.sum(axis=(0, 1)) / max(1, k.sum()))
            shift = cv2.GaussianBlur(shift, (0, 0), .06 * p)
            # A whole pane keeps its own colours: glass that is made to match red brick turns purple.
            if whole: shift = shift.mean(axis=2, keepdims=True) * .7 + shift * .1
        soft = np.clip(cv2.GaussianBlur(grow(r, .03 * p).astype(np.float32), (0, 0), max(.7, .025 * p)) * 1.15, 0, 1)[..., None]
        self.pic[area] = old * (1 - soft) + np.clip(new + shift, 0, 255) * soft
        self.owner[area][r] = i; self.missing[area][r] = self.blocked[i][area][r]

    def beside(self, new, old, ring):
        """How far the lender lies beside the picture it mends, a hand's breadth at most: shops stand a little before or behind the wall the pictures were tied by."""
        k = min(1., 40 / self.ppm); p = self.ppm * k; m = max(2, round(.13 * p)); size = (max(1, round(new.shape[1] * k)), max(1, round(new.shape[0] * k)))
        if min(size) < 4 * m + 8 or ring.sum() * k * k < .25 * p * p: return 0, 0
        def edge(im): g = cv2.GaussianBlur(cv2.resize(cv2.cvtColor(np.float32(im), cv2.COLOR_BGR2GRAY), size, interpolation=cv2.INTER_AREA), (0, 0), .8); return np.minimum(cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)), 160)
        a, b = edge(new), edge(old); w = cv2.resize(ring.astype(np.float32), size, interpolation=cv2.INTER_AREA)[m:-m, m:-m]; t = b[m:-m, m:-m]
        if (t * w).sum() < 6 * w.sum(): return 0, 0
        d = cv2.matchTemplate(a, t, cv2.TM_SQDIFF, mask=np.float32(w > .5)); y, x = np.unravel_index(d.argmin(), d.shape)
        return (0, 0) if d[y, x] > .85 * d[m, m] else ((x - m) / k, (y - m) / k)

    def mend(self, whole, cost, touch=.03, soft=0.):
        """Elements first, each whole from one picture; then the wall between them, spot by spot."""
        order = sorted(self.lend, key=lambda i: cost[i])
        for e in whole:
            s = self.box(*e)
            # A spot on a board or an awning is mended by itself: two whole awnings never hang quite alike.
            if self.missing[s].size == 0 or self.missing[s].mean() <= (soft if soft and e[1] > 1.6 else touch): continue
            for i in order: self.picture(i)
            # How much of it can be seen, from its top down to the first thing in the way: half a door is worse than a hidden one.
            def clear(m): bad = np.flatnonzero(m.mean(axis=1) > .04); return (bad[0] if len(bad) else len(m)) / len(m)
            here = clear(self.missing[s]); burnt = {i: float((self.pictures[i][s].min(axis=2) > 236).mean()) for i in order}; best = max(order, key=lambda i: (round(clear(self.blocked[i][s]) * 8) - 6 * max(0., burnt[i] - burnt[order[0]] - .1), -cost[i]))
            if clear(self.blocked[best][s]) > here + .12 or (clear(self.blocked[best][s]) > .97 > here):
                region = np.zeros(self.shape, bool); region[s] = True; self.lay(best, region, True)
        # What no picture shows without it and what is no person, car or post belongs to the house: a flag, a lamp on its arm, an open window.
        n, lab, st, _ = cv2.connectedComponentsWithStats(self.missing.astype(np.uint8), connectivity=8)
        for c in range(1, n):
            x, y, w, h, area = st[c]; p = self.ppm; s = np.s_[y:y + h, x:x + w]; m = lab[s] == c
            if area > 1.3 * p * p or h > 1.9 * p and w < .7 * p or self.y1 - (y + h) / p < 3.3 or self.crowd[s][m].mean() > .02 or min(self.blocked[i][s][m].mean() for i in order) < .45: continue
            # A lamp has its post under it.
            foot = round((self.y1 - 2.4) * p); under = self.missing[y + h:foot, max(0, x + w // 2 - round(.3 * p)):x + w // 2 + round(.3 * p)]
            if len(under) > .4 * p and under.any(axis=1).mean() > .4: continue
            self.missing[s] &= ~m
        for _ in range(3):
            n, lab, st, _ = cv2.connectedComponentsWithStats(shut(self.missing, .1 * self.ppm).astype(np.uint8) & self.solid, connectivity=8); any_ = False
            for c in range(1, n):
                x, y, w, h, area = st[c]
                if area < 6: continue
                s = np.s_[y:y + h, x:x + w]; m = lab[s] == c
                for i in order: self.picture(i)
                free = [(1 - self.blocked[i][s][m].mean(), -cost[i], i) for i in order]; good = [f for f in free if f[0] > .97]
                f = max(good, key=lambda f: f[1]) if good else max(free)
                if f[0] < .25: continue
                region = np.zeros(self.shape, bool); region[s] = m & ~self.blocked[f[2]][s]; self.lay(f[2], region); any_ = True
            if not any_: break
        # What is left of a gap closes from its edges when it is no wider than two hands.
        n, lab, st, _ = cv2.connectedComponentsWithStats(self.missing.astype(np.uint8), connectivity=8); deep = cv2.distanceTransform(self.missing.astype(np.uint8), cv2.DIST_L2, 3); gap = np.zeros_like(self.missing)
        for c in range(1, n):
            x, y, w, h, area = st[c]; s = np.s_[y:y + h, x:x + w]; m = lab[s] == c
            if deep[s][m].max() < (.05 if area > .15 * self.ppm ** 2 else .11) * self.ppm: gap[s] |= m
        if gap.any(): self.pic = cv2.inpaint(np.uint8(np.clip(self.pic, 0, 255)), grow(gap, .02 * self.ppm).astype(np.uint8), max(2, round(.06 * self.ppm)), cv2.INPAINT_TELEA).astype(np.float32); self.missing &= ~gap


def roof(pic, over, front, ppm, top):
    """Sky inside the measured wall: a hand's breadth is closed with the stone just below it, more is left out. Returns how much to leave out at the top."""
    off = 0.; found, tops = [], []
    for h in front['houses']:
        a, b = max(0, round(h['x0'] * ppm)), min(pic.shape[1], round(h['x1'] * ppm)); r0 = round((top - h['top']) * ppm)
        if b - a < .4 * ppm: continue
        if r0 > 2: over_ = pic[max(0, r0 - round(1. * ppm)):r0, a:b].copy(); tops.append((r0, a, b))
        above_ = over[max(0, len(over) - round(1. * ppm)):, a:b] if r0 <= 2 else over_
        if not above_.size: continue
        sky = np.median(above_.reshape(-1, 3), axis=0); blue = sky[0] - sky[2] > 10
        if sky.min() < 168 and not (blue and sky[0] > 150): continue
        part = pic[r0:r0 + round(2.6 * ppm), a:b]; near = np.abs(part - sky).max(axis=2) < (34 if blue else 20)
        deep = np.where(near.all(axis=0), len(near), (~near).argmax(axis=0)); deep = cv2.medianBlur(deep.astype(np.uint8 if len(near) < 255 else np.int16).astype(np.float32)[None], 5)[0].astype(int)
        share = (deep > .04 * ppm).mean(); most = np.percentile(deep, 88) / ppm
        if share < .12 or (not blue and most > .7): continue
        found.append(most)
        if most > .35:
            if share > .6 and h['x1'] - h['x0'] > .55 * front['length'] and most < 2.5: off = max(off, top - h['top'] + most)
            continue
        for c in np.flatnonzero(deep):
            n = deep[c]; k = slice(r0 + n + max(1, round(.05 * ppm)), r0 + n + max(3, round(.13 * ppm))); pic[r0:r0 + n + max(1, round(.05 * ppm)), a + c] = pic[k, a + c].mean(axis=0)
    for r0, a, b in tops: pic[:r0, a:b] = pic[r0 + max(1, round(.05 * ppm)):r0 + max(3, round(.15 * ppm)), a:b].mean(axis=(0, 1))
    return off, round(max(found), 2) if found else 0.


def settle(front, q, shots, top, limit=10, lay=fit):
    """All pictures of a front on top of each other, and the drawing on top of them. Nothing when no picture can be had."""
    ppm = scale_for(front, top); every = load(front, q, shots, ppm, top, limit); views, best, found = [], -9., []
    # Drives that do not agree with each other: the bench has one of them at the wrong place or distance. The one that looks like the drawing is right.
    for _ in range(3):
        group = together(every, ppm, top)
        if not group: break
        spots = places(front, group, ppm, top); mark = (spots[0][2] if spots else 0.) + .012 * min(len(group), 5)
        if mark > best: views, best, found = group, mark, spots
        every = [v for v in every if not any(v is g for g in group)]
    if not views: return None
    H, W = views[0].photo.shape[:2]; gx = (np.arange(W) + .5) / ppm - SIDE
    warped = [cv2.warpAffine(v.photo, v.M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE) for v in views]
    flat = [flatten(w, np.broadcast_to(abs(gx - v.x) < v.wide, (H, W)), ppm) for w, v in zip(warped, views)]; plan, seen = lay(front, views, found, flat, ppm, top)
    return ppm, views, plan, seen, best, flat


def capture(name, front, q, shots, folder, upper=40, ground=80, avoid=()):
    """One front: a long one section by section (wide.py), any other whole. `avoid`: pictures (or whole drives) that must not carry it, nor lend anything, because an
    inspector turned down what they gave."""
    if front['length'] > LONG and not front.get('part'):
        import wide
        if r := wide.capture(name, front, q, shots, folder, upper, ground, avoid): return r
    whole = dict(sections=None) if front['length'] > LONG else {}
    work = steps(name, front, q, shots, folder, upper, ground, avoid=avoid); say = None
    while True:
        try: work.send(say)
        except StopIteration as end: return dict(end.value[0], **whole)


def steps(name, front, q, shots, folder, upper=40, ground=80, got=None, ppms=None, avoid=()):
    """Stops once, when the floors above are mended but still in the light of their photographs, and goes on with the curve of colour it is sent, or with its own. Returns the
    report, the pictures, and the frame and picture that carry the front."""
    folder = Path(folder); folder.mkdir(parents=True, exist_ok=True); houses = front['houses']; top = front.get('high') or max(h['top'] for h in houses); L = front['length']
    r = dict(v=VERSION, key=key(front), tile=q['tile'], street=name, side=q['side'], s=q['s'], length=L, top=top, revision=signature(front), of=skin_key(front), errorCm=None, limitCm=limit_cm(front), real=0., failed=[], flags=[], patches=[], sources=[])
    if L < .8 or top < 2 or L * top > 3400: r['failed'].append('too small or too big'); return r, {}, None
    got = got or settle(front, q, shots, top)
    if not got: r['failed'].append('no picture'); return r, {}, None
    ppm, views, plan, seen, best, *_ = got; r.update(seen, mark=round(best, 3), shift=plan.shift()); frame = Frame(q, top, ppm, plan)
    # From here on everything is in the drawing's own metres.
    x, y, _, solid, paint = raster(front, ppm, 0., top); solid = solid > 0; bare = paint.min(axis=2) > 0; split = above(front, top); up = (y > split) & solid; low = (y <= split) & solid
    D, ok = [], []
    for v in views:
        u, t = frame.metres(v, x, y); D.append(cv2.remap(v.photo, (u + SIDE) * ppm - .5, (top + OVER - t) * ppm - .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)); ok.append((abs(u - v.x) < v.wide) & solid & ~nothing(v, D[-1], ppm))
    F = [flatten(d, o, ppm) for d, o in zip(D, ok)]; odd, far, sure, middle = strangers(F, ok, ppm); part = np.zeros(solid.shape, np.int32)
    for n, (a, b, c, d) in enumerate([*units(front, split), *panes(front)], 1): part[max(0, round((top - d) * ppm)):round((top - b) * ppm), max(0, round(a * ppm)):round(c * ppm)] = n
    about = np.zeros(solid.shape, np.int32); glass = np.zeros(solid.shape, bool)
    for a, b, c, d in panes(front): glass[max(0, round((top - d) * ppm)):round((top - b) * ppm), max(0, round(a * ppm)):round(c * ppm)] = True
    for n, (a, b, c, d) in enumerate(panes(front), 1): about[max(0, round((top - d - .2) * ppm)):round((top - b + .12) * ppm), max(0, round((a - .16) * ppm)):round((c + .16) * ppm)] = n
    blocked, people, run = [], [], [v.shot.get('run') or v.shot['day'] for v in views]; boxed = [standing(front, q, frame, v, x, y) for v in views]
    # A post stands in nearly every picture. One that a single picture out of four or more shows is a chance line of scraps.
    poles = [posts(m, glass, ppm, top) for m in odd]
    if len(poles) > 3 and sum(bool(m.any()) for m in poles) < 2: poles = [np.zeros_like(m) for m in poles]
    for i, (v, o, m, d, pic) in enumerate(zip(views, ok, odd, far, D)):
        # What differs only inside one pane or one board is a reflection, a curtain or a raised letter, and stays.
        n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8)); keep = np.zeros(n, bool)
        for c in range(1, n): a, b, w, h, area = st[c]; inside = np.bincount(part[b:b + h, a:a + w][lab[b:b + h, a:a + w] == c]); keep[c] = len(inside) < 2 or inside[1:].max() < .88 * area; keep[c] &= h > 1.4 * w or (near_ := np.bincount(about[b:b + h, a:a + w][lab[b:b + h, a:a + w] == c])).size < 2 or near_[1:].max() < .95 * area
        m = keep[lab]
        taken = np.zeros_like(m)
        for big, mask in zip((True, False), boxed[i]):
            n, lab, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
            for c in range(1, n):
                a, b, w, h, _ = st[c]; s = np.s_[b:b + h, a:a + w]; here = lab[s] == c; least = 1.
                # A van moves against the wall from one picture to the next, a red shopfront the detector takes for a bus does not. Somebody at a table sits there in
                # every picture of one drive: only a picture from another drive that shows the same clears him, and then he is a poster or a figure in the window.
                for k in range(len(views)):
                    if k == i or (run[k] == run[i] and not (big and abs(views[k].x - v.x) > 1.5)): continue
                    z = here & ok[k][s]
                    if z.sum() > .7 * here.sum(): least = min(least, float((apart(F[i][s], F[k][s]) > 17)[z].mean()))
                if least > (.12 if big else .06): taken[s] |= here
        green = foliage(pic, ppm).astype(np.uint8) & solid; n, lab, st, _ = cv2.connectedComponentsWithStats(green.astype(np.uint8))
        # A window box grows on the house. A tree is bigger than that.
        tree = np.isin(lab, [c for c in range(1, n) if st[c, 4] > 3.2 * ppm * ppm or st[c, 3] > 2.4 * ppm]) & ~(sure & (cv2.blur(d, (7, 7)) < 22))
        pole = poles[i] & solid & o; blocked.append(m | taken | tree | pole | ~o); people.append(taken | tree | pole)
    cost = []; soft = [cv2.Laplacian(cv2.cvtColor(d, cv2.COLOR_BGR2GRAY), cv2.CV_32F)[up | (low if not up.any() else up)].std() if up.any() else 1. for d in D]; most = max(soft)
    lights = [sunlit(d, ~b & solid, front, x, y, paint, ppm, split) for d, b in zip(D, blocked)]
    for v, d, b, f, s, sun in zip(views, D, blocked, far, soft, lights):
        z = up if up.any() else low; eff = v.res * v.d ** 2 / (v.d ** 2 + (v.x - L / 2) ** 2)
        cost.append(float(2.4 * b[z].mean() + .8 * np.clip(sun - .1, 0, .6) + .35 * (1 - s / max(1e-3, most)) + .12 * abs(v.x - L / 2) / v.d + 1.8 * (d.min(axis=2)[z] > 243).mean() + .07 * (2026 - int(v.shot['day'][:4])) + .5 * max(0, 1 - eff / 45) + f[z].mean() / 160))
    cost = [c + 99 * (v.shot['id'] in avoid or run[i] in avoid) for i, (c, v) in enumerate(zip(cost, views))]
    if min(cost) > 90: r['failed'].append('no other picture'); return r, {}, None
    p = int(np.argmin(cost)); near = [v.res * v.d ** 2 / (v.d ** 2 + (v.x - L / 2) ** 2) for v in views]
    # A blurred picture from afar, or one of last year's shop, mends nothing here.
    lend = [i for i in range(len(views)) if i == p or near[i] > max(20, .45 * min(near[p], 90)) and cost[i] < cost[p] + .6]; v = views[p]; eff = v.res * v.d ** 2 / (v.d ** 2 + (v.x - L / 2) ** 2); r.update(sun=lights[p], sharp=round(eff, 1), views=len(views), primary=v.shot['id'])
    U = int(min(upper, max(24, round(eff * 1.15 / 4) * 4))); G = int(min(ground, max(40 if ground > 48 else 32, round(eff * 1.25 / 4) * 4)))
    if L * top * U * U > 9e6: U = max(20, int((9e6 / (L * top)) ** .5))
    if L * (split + .5) * G * G > 7e6: G = max(24, int((7e6 / (L * (split + .5))) ** .5))
    if ppms: U, G = ppms
    if DEBUG is not None:
        for i, d in enumerate(D):
            e = d.copy(); e[odd[i]] = e[odd[i]] // 2 + np.uint8([0, 0, 127]); e[people[i]] = e[people[i]] // 2 + np.uint8([127, 60, 0]); e[~ok[i]] //= 3; cv2.putText(e, f"{i}{'*' if i == p else ''} {cost[i]:.2f} {views[i].shot['day'][5:]} {run[i][:4]} d{views[i].d:.0f} b{blocked[i][low].mean():.2f}", (4, 16), 0, .45, (0, 255, 255), 1); DEBUG.append(e)
    # The floors above.
    A = Layer(front, frame, views, blocked, people, U, 0., top, (ppm, top)); A.lend = lend
    for i in lend:
        both = bare & up & ~blocked[i] & ~blocked[p]
        if i != p and both.sum() > .5 * ppm * ppm: A.gain[i] = np.clip(np.median(D[p][both].astype(np.float32) + 4, axis=0) / np.median(D[i][both].astype(np.float32) + 4, axis=0), .5, 2.)
    A.start(p)
    A.missing &= A.y > split - .3; pan = [e for e in panes(front) if e[3] > split]; before = A.missing.copy(); A.mend(pan, cost, .05)
    over, _ = frame.picture(v, A.x, top + 1.1 - (np.arange(round(1.1 * U), dtype=np.float32)[:, None] + .5) / U); trimmed, sky = roof(A.pic, over.astype(np.float32), front, U, top)
    keep = ~A.missing & (A.solid > 0); done = np.uint8(np.clip(A.pic, 0, 255)); tone = (yield A, keep) or curve(done, keep, front, A.x, A.y, A.paint); done = apply(lit(A.pic, A.x, tone), tone); r['tone'] = tone
    drawn = np.asarray(elevation(front, U).resize(A.shape[::-1]))[..., ::-1]; hole = A.missing & (A.solid > 0) & (A.y > split); done = np.where(hole[..., None], drawn, done)
    rows = round((top - split) * U); r['hole'] = round(float(hole[:rows].sum()) / U / U, 2) if rows > 0 else 0.
    layers = {}
    if rows > 0:
        # Something hides the lowest windows: the picture ends level above them, and goes on down to the shops beside it. No window is ever cut.
        whole, beside = rows, []; bad = np.flatnonzero(hole[:rows].sum(axis=1) > max(2, .012 * A.shape[1]))
        if len(bad):
            low_, side = level(front, top - bad[0] / U, split), hole[bad[0]:rows].any(axis=0)
            if top - low_ > .45 * (top - split):
                rows = round((top - low_) * U); r['hole'] = 0.
                for a, c in piers(front, split):
                    if side[round(a * U):round(c * U)].any(): continue
                    if beside and beside[-1][2] == round(a * U): beside[-1][2] = min(A.shape[1], round(c * U))
                    else: beside.append([round(a * U), max(0, rows - round(.5 * U)), min(A.shape[1], round(c * U)), whole])
                beside = sorted((b for b in beside if b[2] - b[0] > 1.8 * U), key=lambda b: b[0] - b[2])[:2]
    def share(owner, missing, s): return [int(((owner[s] == i) & ~missing[s]).sum()) for i in range(len(views))]
    if rows > .4 * U:
        r0 = round(min(trimmed, rows / U - .3) * U); s = np.s_[r0:rows, :]; real = float((~A.missing[s] | (A.solid[s] == 0)).mean()); layers['upper'] = done[:whole]
        r['patches'].append(dict(layer='upper', box=[0, r0, A.shape[1], rows], y1=top, ppm=U, real=round(real, 4), counts=share(A.owner, A.missing | (A.solid == 0), s)))
        for b in beside: s = np.s_[b[1]:b[3], b[0]:b[2]]; r['patches'].append(dict(layer='upper', box=b, y1=top, ppm=U, real=round(float((~A.missing[s] | (A.solid[s] == 0)).mean()), 4), counts=share(A.owner, A.missing | (A.solid == 0), s)))
    # The ground floor: the picture with the fewest people and cars in the way, each shop window, board and door whole from whichever shows it best.
    crowded = [float(b[low].mean()) if low.any() else 1. for b in blocked]; today = any(v.shot['day'] >= '2024-01' for v in views); gcost = [c + 1.6 * k + .25 * (2026 - int(v.shot['day'][:4])) + (0 if i in lend else 9) + (20 if today and v.shot['day'] < '2024-01' else 0) for i, (c, k, v) in enumerate(zip(cost, crowded, views))]; g = int(np.argmin(gcost)); y1 = min(top, split + .5)
    B = Layer(front, frame, views, blocked, people, G, 0., y1, (ppm, top))
    for i in range(len(views)):
        both = bare & up & ~blocked[i] & ~blocked[p]
        if i != p and both.sum() > .5 * ppm * ppm: B.gain[i] = np.clip(np.median(D[p][both].astype(np.float32) + 4, axis=0) / np.median(D[i][both].astype(np.float32) + 4, axis=0), .4, 2.5)
    year = lambda i: views[i].shot['day'][:4]; B.lend = [i for i in {*lend, g} if year(i) >= year(g)]; B.start(g); B.mend(units(front, split), gcost, .015, soft=.1)
    if y1 > split + .1:
        # The ground floor's picture was brought to the light of the other by the wall above; a shadow up there makes it far too bright down here. The half metre both show decides.
        n = int((B.y[:, 0] > split).sum()); mx, my = np.broadcast_to(B.x * U - .5, B.shape)[:n].astype(np.float32), np.broadcast_to((top - B.y) * U - .5, B.shape)[:n].astype(np.float32); both = ~B.missing[:n] & (cv2.remap(A.missing.astype(np.uint8), mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE) == 0)
        if both.sum() > .5 * G * G:
            by = np.median(np.log(cv2.remap(A.pic, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[both] + 4) - np.log(B.pic[:n][both] + 4), axis=0)
            if abs(by.mean()) > .08: B.pic = np.clip(B.pic * np.exp(np.clip(by, -.8, .8)), 0, 255)
        # Half a metre of the floors above comes along, and it is the very same picture, mended the same way: no seam runs through the feet of the windows.
        n = int((B.y[:, 0] > split).sum()); mx, my = np.broadcast_to(B.x * U - .5, B.shape)[:n].astype(np.float32), np.broadcast_to((top - B.y) * U - .5, B.shape)[:n].astype(np.float32); k = np.clip((B.y[:n] - split - .02) / .08, 0, 1)[..., None]
        B.pic[:n] = B.pic[:n] * (1 - k) + cv2.remap(A.pic, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) * k; over_ = k[:, 0, 0] > .5; B.missing[:n][over_] = cv2.remap(A.missing.astype(np.uint8), mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)[over_] > 0; B.owner[:n][over_] = cv2.remap(A.owner.astype(np.uint8), mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)[over_]
    pic = apply(lit(B.pic, B.x, tone), tone); drawn = np.asarray(elevation(front, G).resize((B.shape[1], round(top * G))))[..., ::-1][-B.shape[0]:]
    pic = np.where((B.missing & (B.solid > 0))[..., None], drawn, pic); layers['ground'] = pic; high = round((y1 - split) * G)
    for a, c in columns(front, split):
        a, c = round(a * G), min(B.shape[1], round(c * G)); bad = np.flatnonzero(((B.missing & (B.solid > 0))[high:, a:c]).sum(axis=1) > max(1, .012 * (c - a))); end = high + (int(bad[0]) if len(bad) else B.shape[0] - high)
        end = min(end, round((y1 - clean(front, split, a / G, c / G, y1 - end / G)) * G))
        if end < high + .45 * G or c - a < .3 * G: continue
        r['patches'].append(dict(layer='ground', box=[a, 0, c, end], y1=y1, ppm=G))
    join(r['patches'], G)
    if front['seen'] < '2024-01' and not same_shops(front): r['patches'] = [t for t in r['patches'] if t['layer'] != 'ground']
    for t in r['patches']:
        if t['layer'] == 'ground': l, u, c, d = t['box']; s = np.s_[u:d, l:c]; t.update(real=round(float((~B.missing[s]).mean()), 4), counts=share(B.owner, B.missing, s))
    # What the machine thinks of its own work.
    try: r['left'] = doubts.look(front, frame, views, D, ok, layers, dict(upper=A.missing & (A.solid > 0), ground=B.missing & (B.solid > 0)), r, ppm, top, solid, paint, middle, sure, flatten, apart, [round(float((blocked[i] & ok[i])[z].mean()), 3) if z.any() else 0. for i, z in ((p, up), (g, low))])
    except Exception as e: r['left'], r['blind'] = {}, repr(e)[:200]          # the look at the work must not cost the work
    area = sum((t['box'][2] - t['box'][0]) * (t['box'][3] - t['box'][1]) / t['ppm'] ** 2 * t['real'] for t in r['patches']) - sum((t['box'][2] - t['box'][0]) / t['ppm'] * (t['y1'] - split) for t in r['patches'] if t['layer'] == 'ground'); r['real'] = round(min(1., area / max(1, float(solid.sum()) / ppm ** 2)), 3); flags = r['flags']
    if r['errorCm'] is None or r['support'] < max(4, .4 * r['tested']): flags.append('few edges')
    elif any(e > 14 for e in r.pop('houses', [])) or stray(r.get('rows', [])): flags.append('a house off')
    elif r['errorCm'] > r['limitCm'] or r['within%d' % r['limitCm']] < .55 * r['support']: flags.append('edges off')
    if r['sun'] > .25: flags.append('sun')
    if sky > .5: flags.append('sky')
    if r['hole'] > .25: flags.append('hole')
    if len(views) < 3: flags.append('one view' if len(views) == 1 else 'two views')
    if eff < 24: flags.append('soft')
    if front.get('sure', 1) < .4: flags.append('unsure survey')
    if r['lead'] < .05: flags.append('which house?')
    if abs(r['bench']) > 2: flags.append('moved %.1f m' % r['bench'])
    if eff < 13: r['failed'].append('too far away')
    if trimmed > .22 * top or sky > .22 * top or r['mark'] < .2: r['failed'].append('does not look like it')
    elif r['mark'] < .3: flags.insert(0, 'weak match')
    if not r['patches'] or r['real'] < .3: r['failed'].append('hidden')
    if r['errorCm'] is not None and r['errorCm'] > 20 and r['support'] >= 6: r['failed'].append('does not fit')
    r['sources'] = [dict(id=v.shot['id'], by=v.shot['by'], day=v.shot['day'], pixels=sum(t['counts'][i] for t in r['patches'])) for i, v in enumerate(views)]
    for n, im in layers.items(): cv2.imwrite(str(folder / (n + '.jpg')), im, [cv2.IMWRITE_JPEG_QUALITY, 95, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    pair(front, frame, views[p], layers, r, folder / 'look.jpg')
    return r, layers, (frame, views[p])


def same_shops(front):
    """Whether an old picture still shows the shops of today: every name (it comes from the map) is on the board or the glass the surveyor read in the picture."""
    plain = lambda t: re.sub(r'[^a-z0-9]', '', t.lower())
    for s in (s for h in front['houses'] for s in h['ground'].get('shops', [])):
        name = plain(s['name']); read = [plain(l['text']) for l in (s.get('fascia') or {}).get('signs', []) + (s.get('signs') or []) if len(plain(l['text'])) > 2]
        if s.get('unread') or not name or not any(name in t or t in name for t in read): return False
    return True


def stray(rows):
    """A storey whose windows are not where the drawing has them was measured wrong: of its edges (how many, how many seen at all, how many in place) next to none is in place.
    A pale front has few to see, but those are."""
    return [r[3:] for r in rows if r[2] < .2 * r[0] and r[2] <= .5 * r[1]]


def join(patches, ppm):
    """Side by side at nearly the same height is one picture. The game takes six for a stretch of wall, so at most three for a ground floor."""
    def merge(limit):
        done = False; g = [p for p in patches if p['layer'] == 'ground']
        for a, b in zip(g, g[1:]):
            if a['box'][2] == b['box'][0] and abs(a['box'][3] - b['box'][3]) <= limit * ppm: b['box'] = [a['box'][0], 0, b['box'][2], min(a['box'][3], b['box'][3])]; patches.remove(a); done = True; break
        return done
    while merge(.35): pass
    limit = .5
    while sum(p['layer'] == 'ground' for p in patches) > 3 and limit < 6:
        if not merge(limit): limit += .3
