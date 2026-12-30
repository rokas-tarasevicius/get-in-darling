"""The colours of a dull, dry day. One smooth curve for the whole front, never one for each house: a step at a party wall that is not there shows at once."""
import cv2
import numpy as np


def linear(s):
    s = np.asarray(s, dtype=np.float32) / 255
    return np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)


def srgb(v):
    return np.uint8(np.clip(np.rint(255 * np.where(v <= .0031308, 12.92 * v, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - .055)), 0, 255))


def sunlit(pic, keep, front, x, y, paint, ppm, split):
    """How much of the front has the sun's edge across it, 0 to 1. Looked for upright strip by upright strip, because above and below each other a wall has one colour:
    a bright, warm part and a dull one with one clear edge between them."""
    f = max(1, round(ppm * .12)); H, W = keep.shape; size = (max(2, W // f), max(2, H // f)); bare = ((paint.min(axis=2) > 0) & keep & (y > split)).astype(np.float32)
    lin = linear(cv2.GaussianBlur(pic, (3, 3), 0)) / np.maximum(linear(paint), .01); den = cv2.resize(bare, size, interpolation=cv2.INTER_AREA); num = cv2.resize(lin.astype(np.float32) * bare[..., None], size, interpolation=cv2.INTER_AREA)
    ok = den > .3; spot = np.log(num / np.maximum(den, .01)[..., None] + 2e-3); lum = spot @ np.float32([.1, .6, .3]); warm = spot[..., 2] - spot[..., 0]; n = max(1, round(.5 / .12)); hit = seen = 0.
    for c in range(0, size[0] - n + 1, n):
        o = ok[:, c:c + n]; rows = np.flatnonzero(o.sum(axis=1) >= max(1, n // 3))
        if len(rows) < 12: continue
        l = np.array([np.median(lum[r, c:c + n][o[r]]) for r in rows]); w = np.array([np.median(warm[r, c:c + n][o[r]]) for r in rows]); seen += 1; best = (0., 0., 0.)
        for k in range(3, len(rows) - 4):
            a, b = l[:k], l[k:]; step = a.mean() - b.mean(); s = abs(step) * (k * (len(l) - k)) ** .5 / len(l) / (np.sqrt((a.var() * k + b.var() * (len(l) - k)) / len(l)) + .05)
            if s > best[0]: best = (s, step, (w[:k].mean() - w[k:].mean()) * np.sign(step))
        if best[0] > 1.05 and abs(best[1]) > .5 and (best[2] > .1 or abs(best[1]) > 1.1 and best[2] > 0): hit += 1
    return round(hit / seen, 2) if seen else 0.


def curve(pic, keep, front, x, y, paint):
    """The curve that brings the bare walls to the colours the surveyor wrote down, as far as is safe: he had white paint to go by, a camera has not."""
    bare = cv2.erode(((paint.min(axis=2) > 0) & keep).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0; bare &= (y > 3.5) & (pic.max(axis=2) < 250); pairs = []
    for h in front['houses']:
        s = bare & (x >= h['x0']) & (x < h['x1'])
        if s.sum() < 150: continue
        lum = pic[s].mean(axis=1); lo, hi = np.percentile(lum, [30, 75]); mid = (lum >= lo) & (lum <= hi)
        pairs.append((float(s.sum()) ** .5, linear(np.median(pic[s][mid], axis=0)), linear(np.median(paint[s], axis=0))))
    if not pairs: return dict(gain=1., gamma=1., tint=[1., 1., 1.])
    w = np.array([p[0] for p in pairs]); w /= w.sum(); seen, want = np.stack([p[1] for p in pairs]) + 2e-3, np.stack([p[2] for p in pairs]) + 2e-3
    grey = np.array([.07, .72, .21]); ratio = np.log(want / seen); r = float((w * np.log((want @ grey) / (seen @ grey))).sum()); r = np.clip(r, -.85, .8)
    tint = np.exp(np.clip((w[:, None] * ratio).sum(axis=0) - r, -.13, .13)); tint /= tint @ grey
    # Half of it as more or less light, half as contrast, so that white stays white.
    a = float((w * (seen @ grey)).sum()); share = .6 if a < .5 else 1.; r = r if a < .5 else np.clip(r, -.3, .2); gamma = 1 + np.clip(r * (1 - share) / np.log(max(1e-3, min(.6, a)) / .85), -.25, .35)
    return dict(gain=round(float(np.exp(r * share)), 4), gamma=round(float(gamma), 4), tint=np.round(tint, 4).tolist())


def lit(pic, x, c):
    """The picture before its curve. A section of a long front is brought to the light of its neighbours first: so much brighter at its left end, so much at its right, evenly between."""
    if 'ramp' in c: a, b = np.float32(c['ramp']); k = np.clip(np.asarray(x, np.float32).reshape(-1) / x.max(), 0, 1)[None, :, None]; pic = pic * np.exp(a * (1 - k) + b * k)
    return np.uint8(np.clip(pic, 0, 255))


def apply(pic, c):
    v = linear(np.arange(256)); out = c['gain'] * .85 * (v / .85) ** c['gamma']; out = np.where(out > .72, .72 + .28 * (1 - np.exp(-(out - .72) / .28)), out)
    white = np.clip((out - .45) / .4, 0, 1); lut = np.stack([srgb(out * (t + (1 - t) * white)) for t in c['tint']], axis=1)
    return cv2.LUT(pic, lut.reshape(1, 256, 3))
