"""The finished picture of one block at full size: every spot from its one picture, fine detail cut sharp at the seams, broad brightness flowing over them."""
import cv2
import numpy as np

import flat
import tie
from city import BLOCK, COARSE, GUTTER, LOW, PIXELS, PPM

LEVELS = 5; EDGE = 72; SPAN = PIXELS + 2 * EDGE; ROUGH = 8


def exact(a, x, y, how=cv2.INTER_LINEAR): return cv2.remap(a, np.float32(x), np.float32(y), how, borderMode=cv2.BORDER_REPLICATE)


def block(bx, bz, who, corner, truth, views, field, road, open_, calm, keep):
    """`views(i)` gives picture, place, fit, grid, evening light and what is usable of camera `i`. `road` where the picture will be seen, `open_` the small gaps to mend, `calm` what is taken off the broad drift of the light; `keep` where the picture can be seen; on the coarse grid. 1024 by 1024 pixels, gutter included."""
    x0, z0 = bx * BLOCK - EDGE / PPM, bz * BLOCK - EDGE / PPM; n = SPAN // ROUGH; at = (np.arange(n + 1) * ROUGH) / PPM; X, Z = np.meshgrid(x0 + at, z0 + at); dx, dz = field(X, Z); X, Z = np.float64(X) + dx, np.float64(Z) + dz
    fine = (np.arange(SPAN) + .5) / ROUGH; FX, FY = np.meshgrid(np.float32(fine), np.float32(fine)); up = lambda a: exact(a.astype('f4'), FX, FY); cx, cy = up(X * LOW - corner[0] - .5), up(Z * LOW - corner[1] - .5)
    near = np.rint(cy).astype(int).clip(0, who.shape[0] - 1), np.rint(cx).astype(int).clip(0, who.shape[1] - 1); inside = (cx > 0) & (cy > 0) & (cx < who.shape[1] - 1) & (cy < who.shape[0] - 1); lab = np.where(inside, who[near], -1); ids, count = np.unique(lab[lab >= 0], return_counts=True)
    base = np.clip(np.exp(exact(truth, cx, cy)) - 4, 0, 255); total = [np.zeros((max(1, SPAN >> k), max(1, SPAN >> k), 3), 'f4') for k in range(LEVELS + 1)]; weight = [np.zeros(t.shape[:2], 'f4') for t in total]
    for i in ids[count > 12]:
        # Seams smooth at full size: the coarse grid's own steps must not show.
        mask = exact((who == i).astype('f4')[max(0, near[0].min() - 2):near[0].max() + 3, max(0, near[1].min() - 2):near[1].max() + 3], cx - max(0, near[1].min() - 2), cy - max(0, near[0].min() - 2)) * inside; mask = np.where(mask > .5, 1, 0).astype('f4'); ys, xs = np.nonzero(mask)
        if len(ys) < 12: continue
        g = 1 << LEVELS; a, b, c, d = max(0, ys.min() - 2 * g) // g * g, max(0, xs.min() - 2 * g) // g * g, min(SPAN, -(-(ys.max() + 2 * g) // g) * g), min(SPAN, -(-(xs.max() + 2 * g) // g) * g); v = views(int(i)); u0, v0 = np.float32(X - v['at'][0]), np.float32(Z - v['at'][1]); p, q = tie.undo(v['fit'], v['grid'], u0, v0); s = np.s_[a:c, b:d]; fx, fy = FX[s], FY[s]
        px, py = exact(p, fx, fy) * PPM + flat.HALF - .5, exact(q, fx, fy) * PPM + flat.HALF - .5; pic = cv2.remap(v['pic'], px, py, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype('f4'); lift = exact(v['light'](np.hypot(p, q), u0, v0).astype('f4'), fx, fy); pic = np.clip((pic + 4) * np.exp(lift) - 4, 0, 255)
        lc, lr = v['corner']; free = cv2.remap(v['ok'].astype('f4'), np.float32(cx[s] + corner[0] - lc), np.float32(cy[s] + corner[1] - lr), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)[..., None]; pic = pic * free + base[s] * (1 - free); m = mask[s]; e = (a, b)
        for k in range(LEVELS + 1):
            if k < LEVELS: small = cv2.pyrDown(pic); band = pic - cv2.pyrUp(small, dstsize=(pic.shape[1], pic.shape[0]))
            else: band = pic
            h, w = m.shape; t = np.s_[e[0] >> k:(e[0] >> k) + h, e[1] >> k:(e[1] >> k) + w]; hh, ww = total[k][t].shape[:2]; total[k][t] += (band * m[..., None])[:hh, :ww]; weight[k][t] += m[:hh, :ww]
            if k < LEVELS: pic = small; m = cv2.pyrDown(m)
    # Under what no picture shows lies the broad colour of its surroundings, so that nothing bleeds in.
    out = None
    for k in range(LEVELS, -1, -1):
        w = weight[k][..., None]; band = total[k] / np.maximum(w, 1e-4)
        if k == LEVELS: f, g = total[k], weight[k]; r = [(f, g)]
        band = band * np.minimum(1, w * 4)
        if out is None:
            f, g = total[k].copy(), weight[k].copy()
            while g.min() < 1e-3 and min(g.shape) > 2: f, g = cv2.pyrDown(f), cv2.pyrDown(g)
            wide = cv2.resize(f / np.maximum(g, 1e-6)[..., None], (total[k].shape[1], total[k].shape[0]), interpolation=cv2.INTER_LINEAR) if g.max() > 0 else np.full(total[k].shape, 100, 'f4'); out = band * np.minimum(1, w * 4) + wide * (1 - np.minimum(1, w * 4)) if g.max() > 0 else wide
        else: out = cv2.pyrUp(out, dstsize=(band.shape[1], band.shape[0])) + band
    out = np.clip((np.clip(out, 0, 255) + 4) * np.exp(exact(calm, cx, cy)) - 4, 0, 255)
    GX, GY = np.meshgrid(np.float32((x0 + (np.arange(SPAN) + .5) / PPM) * LOW - corner[0] - .5), np.float32((z0 + (np.arange(SPAN) + .5) / PPM) * LOW - corner[1] - .5)); gap = exact(open_.astype('f4'), GX, GY) > .35
    out = mend(np.clip(out, 0, 255), cv2.dilate(gap.astype('u1'), np.ones((5, 5), 'u1')) > 0, lab >= 0); show = exact(keep.astype('f4'), GX, GY) > .5; out = plain(out, show); k = EDGE - GUTTER; return np.uint8(np.rint(out))[k:SPAN - k, k:SPAN - k]


def plain(pic, show):
    """Where nobody will see the picture: the broad colour of the road beside it. That costs no bytes and nothing bleeds into the road from it."""
    if show.all(): return pic
    f, g = pic.astype('f4') * show[..., None], show.astype('f4'); down = [(f, g)]
    while min(down[-1][1].shape) > 2: down.append((cv2.pyrDown(down[-1][0]), cv2.pyrDown(down[-1][1])))
    out = down[-1][0] / np.maximum(down[-1][1], 1e-6)[..., None] if down[-1][1].max() > 1e-6 else np.full((*down[-1][1].shape, 3), 100, 'f4')
    for f, g in down[-2::-1]: w = np.clip(g * 2, 0, 1)[..., None]; out = f / np.maximum(g, 1e-6)[..., None] * w + cv2.resize(out, (g.shape[1], g.shape[0]), interpolation=cv2.INTER_LINEAR) * (1 - w)
    return np.where(show[..., None], pic, out)


def mend(pic, gap, have):
    """Small gaps are closed with a piece of road from close by, the one whose rim fits best."""
    n, lab, stat, _ = cv2.connectedComponentsWithStats(gap.astype('u1'))
    for i in range(1, n):
        x, y, w, h, area = stat[i]; p = 10; a, b, c, d = max(0, y - p), max(0, x - p), min(SPAN, y + h + p), min(SPAN, x + w + p); on = lab[a:c, b:d] == i; rim = (cv2.dilate(on.astype('u1'), np.ones((15, 15), 'u1')) > 0) & ~on & have[a:c, b:d] & ~gap[a:c, b:d]
        if rim.sum() < 30: continue
        best = (1e9, None); here = pic[a:c, b:d]
        for r in (1.1, 1.6, 2.3, 3.6, 5.):
            step = max(w, h) * .5 + r * 22
            for t in np.arange(0, 2 * np.pi, np.pi / 12):
                v, u = int(round(a + step * np.sin(t))), int(round(b + step * np.cos(t)))
                if v < 0 or u < 0 or v + c - a > SPAN or u + d - b > SPAN or (gap[v:v + c - a, u:u + d - b] | ~have[v:v + c - a, u:u + d - b]).mean() > .002: continue
                e = float(np.abs(pic[v:v + c - a, u:u + d - b] - here)[rim].mean())
                if e < best[0]: best = (e, (v, u))
        if best[1] is None: continue
        v, u = best[1]; src = pic[v:v + c - a, u:u + d - b].copy(); shift = (here[rim] - src[rim]).mean(axis=0); soft = cv2.GaussianBlur(cv2.dilate(on.astype('u1'), np.ones((5, 5), 'u1')).astype('f4'), (0, 0), 2)[..., None]; pic[a:c, b:d] = here * (1 - soft) + np.clip(src + shift, 0, 255) * soft
    return pic
