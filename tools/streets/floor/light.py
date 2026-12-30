"""One light for all pictures of a street: what every camera run does to brightness and tint round itself is taken out, and neighbours are brought to one exposure. Everything in logarithms of the sRGB value."""
import cv2
import numpy as np
from scipy.sparse import csr_matrix, diags

from city import LOW

RINGS = np.float32([1.6, 2.6, 4., 6., 8.5, 11.5]); TERMS = 3 * len(RINGS)
GREY = np.log(np.float32([103, 102, 101]) + 4)  # dull, dry asphalt, blue green red


def logs(rgb): return np.log(np.asarray(rgb, 'f4') + 4)


def basis(r, phi):
    """Rings about the camera, each with a brighter side: hats that add up to one."""
    k = np.clip(np.interp(r, RINGS, np.arange(len(RINGS))), 0, len(RINGS) - 1.001); i = k.astype(int); f = (k - i).astype('f4'); hats = np.zeros((*np.shape(r), len(RINGS)), 'f4')
    np.put_along_axis(hats, i[..., None], (1 - f)[..., None], -1); np.put_along_axis(hats, i[..., None] + 1, f[..., None], -1)
    return np.concatenate([hats, hats * np.cos(phi)[..., None], hats * np.sin(phi)[..., None]], -1)


class Low:
    """A camera's flat picture on the coarse grid of the world."""
    __slots__ = ('c', 'r', 'rgb', 'ok', 'd', 'phi', 'run', 'head')

    def __init__(self, corner, pic, d, centre, head, run):
        self.c, self.r = corner; n = len(pic); self.rgb = pic[:, :, :3]; self.d = d; self.run = run; self.head = head
        u, v = np.meshgrid((np.arange(n, dtype='f4') + .5 + self.c) / LOW - centre[0], (np.arange(n, dtype='f4') + .5 + self.r) / LOW - centre[1]); self.phi = np.arctan2(u, -v) - head; self.ok = (pic[:, :, 3] < 40) & (d > 1.7) & (d < 11)


def overlap(a, b):
    c0, r0, c1, r1 = max(a.c, b.c), max(a.r, b.r), min(a.c + a.ok.shape[1], b.c + b.ok.shape[1]), min(a.r + a.ok.shape[0], b.r + b.ok.shape[0])
    if c1 <= c0 or r1 <= r0: return None
    return np.s_[r0 - a.r:r1 - a.r, c0 - a.c:c1 - a.c], np.s_[r0 - b.r:r1 - b.r, c0 - b.c:c1 - b.c], (c0, r0)


def balance(lows, road, corner, reach=7., per=260, seed=1):
    """What to add to the logarithm of every picture: one number a colour for each, and one gentle pattern round the camera for every run. `road` says on the coarse grid where the carriageway is."""
    rng = np.random.default_rng(seed); n = len(lows); runs = sorted({l.run for l in lows}); at = {r: n + TERMS * k for k, r in enumerate(runs)}; m = n + TERMS * len(runs); rows, vals, I, J = [], [], [], []; mid = np.array([[l.c + l.ok.shape[1] / 2, l.r + l.ok.shape[0] / 2] for l in lows]) / LOW
    def sheet(l): y, x = l.r - corner[1], l.c - corner[0]; h, w = l.ok.shape; out = np.zeros((h, w), bool); a, b, c, d = max(0, y), max(0, x), min(road.shape[0], y + h), min(road.shape[1], x + w); out[a - y:c - y, b - x:d - x] = road[a:c, b:d]; return out
    on = [l.ok & sheet(l) for l in lows]; level = np.array([np.median(logs(l.rgb[o]), axis=0) if o.sum() > 300 else GREY for l, o in zip(lows, on)])
    for i in range(n):
        for j in range(i + 1, n):
            if np.hypot(*(mid[i] - mid[j])) > reach or not (o := overlap(lows[i], lows[j])): continue
            both = np.flatnonzero(on[i][o[0]] & on[j][o[1]])
            if len(both) < 150: continue
            k = rng.choice(both, min(per, len(both)), replace=False); a, b = lows[i], lows[j]; pick = lambda l, s, q: q[s].reshape(-1, *q.shape[2:])[k]
            vals.append(logs(pick(a, o[0], a.rgb)) - logs(pick(b, o[1], b.rgb))); rows.append((basis(pick(a, o[0], a.d), pick(a, o[0], a.phi)), basis(pick(b, o[1], b.d), pick(b, o[1], b.phi)))); I.append(np.full(len(k), i)); J.append(np.full(len(k), j))
    add = np.zeros((m, 3), 'f8')
    if vals:
        diff = np.concatenate(vals); A = np.concatenate([r[0] for r in rows]); B = np.concatenate([r[1] for r in rows]); I, J = np.concatenate(I), np.concatenate(J); ra, rb = np.array([at[l.run] for l in lows])[I], np.array([at[l.run] for l in lows])[J]
        q = np.arange(len(diff)); t = np.arange(TERMS); each = np.repeat(q, TERMS)
        M = csr_matrix((np.concatenate([np.ones(len(q)), -np.ones(len(q)), A.ravel(), -B.ravel()]), (np.concatenate([q, q, each, each]), np.concatenate([I, J, (ra[:, None] + t).ravel(), (rb[:, None] + t).ravel()]))), shape=(len(q), m)); M.eliminate_zeros()
        ridge = np.zeros(m); ridge[:n] = .02 * per; ridge[n:] = .05 * len(diff) / max(1, len(runs)) / 40; want = np.zeros((m, 3)); want[:n] = (GREY - level) * .02 * per; w = np.ones(len(diff), 'f4')
        for _ in range(5): Mw = (diags(w) @ M).tocsr(); add = np.linalg.solve((M.T @ Mw).toarray() + np.diag(ridge), want - Mw.T @ diff); e = np.abs(M @ add + diff).max(axis=1); w = np.float32(1 / (1 + (e / .07) ** 2))
    else: add[:n] = GREY - level
    return add[:n].astype('f4'), {r: add[at[r]:at[r] + TERMS].astype('f4') for r in runs}


def even(rgb, d, phi, gain, shade):
    """The logarithm of a picture in the common light."""
    return logs(rgb) + gain + basis(d, phi) @ shade
