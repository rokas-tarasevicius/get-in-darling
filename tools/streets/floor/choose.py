"""What the ground really looks like where pictures agree, and which single picture shows each spot best."""
import cv2
import numpy as np

import light
from city import LOW

DEEP = 7; NEAR = .11   # how many pictures are asked at each spot; how alike, in logarithms, counts as the same


def window(l, c0, r0, w, h):
    """Slices of a picture and of a window on the coarse grid where the two overlap."""
    y, x = l.r - r0, l.c - c0; n, m = l.ok.shape; a, b, c, d = max(0, y), max(0, x), min(h, y + n), min(w, x + m)
    return (np.s_[a:c, b:d], np.s_[a - y:c - y, b - x:d - x]) if c > a and d > b else None


def far(d): return .16 * np.maximum(0, d - 4.2) + .5 * np.maximum(0, 2.5 - d)


def agree(pics, w, h):
    """`pics`: window, evened logarithm, usable, distance. The colour most of the nearest pictures agree on, how many do, and how many looked."""
    val = np.zeros((DEEP, h, w, 3), 'f4'); rank = np.full((DEEP, h, w), 99., 'f4')
    for s, e, ok, d in pics:
        cost = np.where(ok, far(d), 99.).astype('f4'); v = cv2.blur(e, (3, 3))
        for k in range(DEEP):
            use = cost < rank[k][s]
            if not use.any(): continue
            a, b = rank[k][s], val[k][s]; ca, cb = a[use], b[use]; a[use], b[use] = cost[use], v[use]
            cost, v = cost.copy(), v.copy(); cost[use], v[use] = ca, cb
    good = rank < 90; votes = np.zeros((DEEP, h, w), 'f4'); near = np.zeros((DEEP, h, w), 'f4')
    for a in range(DEEP):
        near[a] += good[a]
        for b in range(a + 1, DEEP):
            both = good[a] & good[b]
            if not both.any(): continue
            dif = np.abs(val[a] - val[b]).max(axis=2); same = np.where(both, np.clip(1.5 - dif / NEAR / 1.33, 0, 1), 0); votes[a] += same; votes[b] += same
    best = np.argmax(votes * good - .02 * np.arange(DEEP)[:, None, None] + good * .5, axis=0)[None, :, :]; pick = np.take_along_axis(val, best[..., None].repeat(3, -1), 0)[0]; total, weight = np.zeros((h, w, 3), 'f4'), np.zeros((h, w), 'f4')
    for a in range(DEEP): k = good[a] * np.clip(1.5 - np.abs(val[a] - pick).max(axis=2) / NEAR / 1.33, 0, 1); total += val[a] * k[..., None]; weight += k
    return total / np.maximum(weight, 1e-3)[..., None], weight, good.sum(axis=0)


def error(e, truth, known): return np.where(known, np.abs(cv2.blur(e, (3, 3)) - truth).max(axis=2), .1).astype('f4')


def soft(a, ok, r):
    k = (2 * r + 1, 2 * r + 1); w = cv2.blur(ok.astype('f4'), k); return cv2.blur(np.where(ok, a, 0).astype('f4'), k) / np.maximum(w, .05), w


def carry(pics, bias, truth, votes, w, h):
    """One picture for every spot. Its cost: far away, blurred, unlike what the others saw. Broad patches, and a whole letter, arrow or cover from one picture wherever one has all of it."""
    known = votes > 1.4; best = np.full((h, w), 99., 'f4'); who = np.full((h, w), -1, 'i2'); costs = []
    for k, ((s, e, ok, d), extra) in enumerate(zip(pics, bias)):
        wrong = error(e, truth[s], known[s]); bad = cv2.blur((wrong > .2).astype('f4'), (5, 5)) > .3; ok = ok & ~bad; c, near = soft(far(d) + 9 * np.minimum(wrong, .3), ok, 3); c = np.where(ok & (near > .25), c + extra + .8 * (1 - near), 99.).astype('f4'); costs.append(c); win = c < best[s]; best[s][win] = c[win]; who[s][win] = k
    # Paint and covers: whatever stands out from the road around it, a few metres long at most.
    lum = truth.mean(axis=2); lum[votes < 1.4] = light.GREY.mean(); base = cv2.medianBlur(np.uint8(np.clip((lum - 3.2) * 90, 0, 255)), 25); out = np.abs((lum - 3.2) * 90 - base) > 15; out = cv2.morphologyEx(out.astype('u1'), cv2.MORPH_OPEN, np.ones((2, 2), 'u1')); near = cv2.morphologyEx(out, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    n, lab, stat, _ = cv2.connectedComponentsWithStats(near, connectivity=8)
    for q in range(1, n):
        x, y, a, b, area = stat[q]
        if area < 8 or max(a, b) > 6.5 * LOW: continue
        x0, y0, x1, y1 = max(0, x - 2), max(0, y - 2), min(w, x + a + 2), min(h, y + b + 2); on = cv2.dilate((lab[y0:y1, x0:x1] == q).astype('u1'), np.ones((5, 5), 'u1')) > 0; here = np.unique(who[y0:y1, x0:x1][on])
        if len(here) < 2: continue
        pick = (9., None)
        for k, ((s, e, ok, d), c) in enumerate(zip(pics, costs)):
            sy, sx = s
            if sy.start > y0 or sy.stop < y1 or sx.start > x0 or sx.stop < x1: continue
            t = c[y0 - sy.start:y1 - sy.start, x0 - sx.start:x1 - sx.start][on]
            if (t > 50).mean() > .02: continue
            m = float(np.mean(np.minimum(t, 9)))
            if m < pick[0]: pick = (m, k)
        if pick[1] is not None and pick[0] < float(np.mean(best[y0:y1, x0:x1][on])) + 1.1: who[y0:y1, x0:x1][on] = pick[1]
    return who, best, costs
