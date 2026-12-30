"""Neighbouring pictures put on each other by the ground they both saw: distinctive spots matched, followed to a fraction of a pixel, then all cameras of a street solved together.
Every fifth match is kept out of the solving and says afterwards how good it is."""
import cv2
import numpy as np
from scipy.sparse import coo_matrix, diags, vstack
from scipy.sparse.linalg import spsolve

from flat import DIST, HALF, REACH
from city import PPM

STEP = .5; MID = int(round((REACH + 1) / STEP)); SIZE = 2 * MID + 1


def spots(view):
    gray = cv2.cvtColor(view[:, :, :3], cv2.COLOR_BGR2GRAY); local = cv2.createCLAHE(clipLimit=2., tileGridSize=(10, 10)).apply(gray)
    mask = (DIST > 1.65) & (DIST < 8.6) & (view[:, :, 3] == 0); kp, desc = cv2.SIFT_create(nfeatures=1100, contrastThreshold=.018).detectAndCompute(local, mask.astype('u1'))
    fine = cv2.addWeighted(gray, 1.35, cv2.blur(gray, (15, 15)), -1.35, 128)
    return (np.float32([k.pt for k in kp]).reshape(-1, 2) + .5 - HALF) / PPM, desc, fine


def match(one, two, delta, same):
    """Pairs of spots that fit one gentle shift, turn and stretch, in metres from each camera."""
    a, p, ga = one; b, q, gb = two
    if min(len(a), len(b)) < 4: return None
    m = cv2.BFMatcher(); fwd, rev = m.knnMatch(p, q, k=2), m.knnMatch(q, p, k=1)
    links = [(l[0].queryIdx, l[0].trainIdx) for l in fwd if len(l) == 2 and l[0].distance < .8 * l[1].distance and rev[l[0].trainIdx][0].trainIdx == l[0].queryIdx]
    if len(links) < 4: return None
    i, j = np.array(links).T; a, b = a[i], b[j]; _, u = np.unique(np.round(a * 12), axis=0, return_index=True); a, b = a[u], b[u]
    near = np.linalg.norm(a - b - delta, axis=1) < (2. if same else 5.5); a, b = a[near], b[near]
    if len(a) < 4: return None
    fit, ok = cv2.estimateAffinePartial2D(a, b, ransacReprojThreshold=.16, maxIters=400)
    if fit is None or abs(fit[0, 0] - 1) > .2 or abs(fit[1, 0]) > .2 or ok.sum() < (4 if same else 6): return None
    on = ok.ravel() > 0; a, b = a[on], b[on]; s, t = np.float32(a * PPM + HALF - .5), np.float32(b * PPM + HALF - .5)
    flow = lambda x, y, start, end: cv2.calcOpticalFlowPyrLK(x, y, np.ascontiguousarray(start), np.ascontiguousarray(end).copy(), winSize=(13, 13), maxLevel=1, flags=cv2.OPTFLOW_USE_INITIAL_FLOW)
    f, ok1, err = flow(ga, gb, s, t); back, ok2, _ = flow(gb, ga, f, s)
    good = (ok1.ravel() > 0) & (ok2.ravel() > 0) & (np.linalg.norm(back - s, axis=1) < .85) & (err.ravel() < 26) & (np.linalg.norm(f - t, axis=1) < 5.5)
    return np.column_stack((a[good], (f[good] - HALF + .5) / PPM)) if good.sum() >= 3 else None


def terms(p):
    """How the six numbers of a camera move a spot at `p` metres from it: shift, height, heading and two tilts, all about as big as metres at four metres."""
    x, y = p.T; o, n = np.ones(len(p)), np.zeros(len(p))
    return np.array([[o, n, x / 4, -y / 4, x * x / 16, x * y / 16], [n, o, y / 4, x / 4, x * y / 16, y * y / 16]]).transpose(2, 0, 1)


def matrix(rows, idx, n):
    m = len(rows); r, c = np.broadcast_arrays(np.arange(2 * m).reshape(m, 2, 1), idx[:, None, None] * 6 + np.arange(6)); return coo_matrix((rows.ravel(), (r.ravel(), c.ravel())), shape=(2 * m, n * 6)).tocsr()


def solve(centres, runs, ties, weight, anchors=None):
    """`ties`: i, j, spot from i, spot from j. `anchors`: i, spot from i, where that lies in the world, weight. Six numbers for every camera, and how far off every tie is."""
    n = len(centres); i, j = ties[:, :2].astype(int).T; a, b = ties[:, 2:4], ties[:, 4:6]; diff = centres[j] + b - centres[i] - a; A = matrix(terms(a), i, n) - matrix(terms(b), j, n)
    prior = diags(np.tile([.05, .05, .37, .66, .68, .68], n)); prev, links = {}, []
    for k, run in enumerate(runs):
        l = prev.get(run)
        if l is not None and np.linalg.norm(centres[k] - centres[l]) < 14: links.append((k, l))
        prev[run] = k
    extra = [prior]
    if links:
        k, l = np.array(links).T; m = np.tile([.16, .16, .42, .5, .2, .2], len(k)); r = np.arange(6 * len(k)); c = lambda q: (q[:, None] * 6 + np.arange(6)).ravel()
        extra.append(coo_matrix((np.r_[m, -m], (np.r_[r, r], np.r_[c(k), c(l)])), shape=(6 * len(k), 6 * n)).tocsr())
    P = vstack(extra).tocsr(); H = (P.T @ P).tocsr(); g = np.zeros(6 * n); train = np.arange(len(ties)) % 5 != 0; w = train * weight
    if anchors is not None and len(anchors):
        B = matrix(terms(anchors[:, 1:3]), anchors[:, 0].astype(int), n); want = anchors[:, 3:5] - centres[anchors[:, 0].astype(int)] - anchors[:, 1:3]; wb = np.repeat(anchors[:, 5], 2); H = H + B.T @ diags(wb) @ B; g = B.T @ (wb * want.ravel())
    for scale in (.32, .15, .08, .05, .04, .04):
        Aw = A.T @ diags(np.repeat(w, 2)); fit = spsolve((Aw @ A + H).tocsc(), Aw @ diff.ravel() + g); err = np.linalg.norm((A @ fit).reshape(-1, 2) - diff, axis=1); w = train * weight / (1 + (err / scale) ** 2)
    return fit.reshape(-1, 6), err, train


def put(centres, fit, i, p):
    """Where the spot `p` metres from camera `i` lies in the world after solving."""
    return centres[i] + p + np.einsum('nij,nj->ni', terms(p), fit[i])


def bend(centres, fit, ties, err, train):
    """What is left over after solving, smoothed over about a metre: a small picture of shifts for every camera."""
    n = len(centres); i, j = ties[:, :2].astype(int).T; a, b = ties[:, 2:4], ties[:, 4:6]; p, q = put(centres, fit, i, a), put(centres, fit, j, b); trust = (train & (err < .25)) / (1 + (err / .09) ** 2); grid = np.zeros((n, SIZE, SIZE, 2), 'f4')
    sigma = 1. / STEP
    for _ in range(3):
        delta = q - p
        for k in range(n):
            left, right = i == k, j == k; hit = left | right
            if np.count_nonzero(trust[hit]) < 3: continue
            xy = np.where(left[:, None], a, b)[hit]; want = np.where(left[:, None], delta, -delta)[hit]; t = trust[hit]; pile = np.zeros((SIZE, SIZE, 3), 'f4'); u, v = (xy / STEP + MID).T; c, r = np.floor(u).astype(int), np.floor(v).astype(int); data = np.column_stack((want, np.ones(len(xy)))) * t[:, None]
            for s in (0, 1):
                for o in (0, 1): np.add.at(pile, (r + o, c + s), data * ((1 - abs(c + s - u)) * (1 - abs(r + o - v)))[:, None])
            soft = cv2.GaussianBlur(pile, (0, 0), sigma, borderType=cv2.BORDER_CONSTANT); step = .48 * soft[:, :, :2] / (soft[:, :, 2:] + .6 / (2 * np.pi * sigma * sigma)); grid[k] += step
            move = cv2.remap(step, np.float32(xy / STEP + MID).reshape(-1, 1, 2), None, cv2.INTER_LINEAR)[:, 0]; p[left] += move[left[hit]]; q[right] += move[right[hit]]
    return grid, np.linalg.norm(p - q, axis=1)


def undo(fit, grid, u, v):
    """The other way round: for places `u`, `v` metres from a camera's old position, the spot in its own flat picture."""
    dx, dy, size, turn, tx, ty = (float(f) for f in fit); u, v = u - dx, v - dy; a, b = u, v
    for k in range(5):
        if k > 2: move = cv2.remap(grid, np.float32(a / STEP + MID), np.float32(b / STEP + MID), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        u1, v1 = (u - move[:, :, 0], v - move[:, :, 1]) if k > 2 else (u, v); s = 1 + size / 4 + (tx * a + ty * b) / 16; div = s * s + (turn / 4) ** 2; a, b = (u1 * s + v1 * (turn / 4)) / div, (v1 * s - u1 * (turn / 4)) / div
    return np.float32(a), np.float32(b)
