"""From where the photographs say the kerb is to where the map has it. A drive can be right in itself and a metre off as a whole, and many of the map's widths are guesses.
What is road and what is footway is learned in every street from the map's own first guess; then every stretch of kerb looks for its edge, and one smooth field of small shifts brings all of them together."""
import cv2
import numpy as np
from scipy.sparse import coo_matrix, diags, vstack
from scipy.sparse.linalg import spsolve

from city import LOW

GRID = 2.          # metres between the knots of the field
WIDE = 3.6         # how far around a kerb is looked


def features(truth, votes):
    """Brightness, two tints, roughness: soft over a hand's breadth or three."""
    ok = votes > 1.2; w = cv2.blur(ok.astype('f4'), (3, 3)); t = cv2.blur(np.where(ok[..., None], truth, 0), (3, 3)) / np.maximum(w, .1)[..., None]; b, g, r = cv2.split(t); l = (b + g + r) / 3
    wide = lambda a: cv2.blur(np.where(ok, a, 0).astype('f4'), (9, 9)) / np.maximum(cv2.blur(ok.astype('f4'), (9, 9)), .1)
    rough = np.sqrt(np.maximum(0, wide(l * l) - wide(l) ** 2)); yellow = r + g - 2 * b
    return np.dstack([l, r - b, g - (r + b) / 2, np.minimum(rough, .3), wide(l), wide(r - b)]), ok & (w > .5), yellow - wide(yellow)


def learn(f, ok, road, away, path):
    """How much more likely road than footway, from -3 to 3. `away`: metres from the nearest kerb of the map, as it lies now; `path`: metres from where the cameras drove. That is road for certain, whatever the map says."""
    a, b = ok & (path < 1.8), ok & ~road & (away > .7) & (away < 2.6) & (path > 2.6)
    if min(a.sum(), b.sum()) < 800: return None, 0.
    rng = np.random.default_rng(1); pick = lambda m: f[m][rng.choice(int(m.sum()), min(20000, int(m.sum())), replace=False)].astype('f8'); A, B = pick(a), pick(b); eye = np.diag([4e-4, 1e-4, 1e-4, 2e-4, 4e-4, 1e-4])
    def shape_of(X, wide):
        for _ in range(4):  # what stands about or was painted on the road is not learned from
            m = np.median(X, axis=0); S = np.cov((X - m).T) + eye; near = np.einsum('ni,ij,nj->n', X - m, np.linalg.inv(S), X - m) < 2.4 * f.shape[2]
            if near.sum() > 400: X = X[near]
        return m, np.cov((X - m).T) * wide + eye
    # The road is what looks like the road the cameras drove on, everything else is not: brighter stone as well as a dark shop front.
    (ma, Sa), (mb, Sb) = shape_of(A, 1.7), shape_of(B, 1.2); turn = .5 * (np.linalg.slogdet(Sb)[1] - np.linalg.slogdet(Sa)[1]); far = lambda X, m, S: ((X - m).astype('f4') @ np.linalg.cholesky(np.linalg.inv(S)).astype('f4')) ** 2
    odd = lambda X: .5 * (far(X, mb, Sb).sum(axis=-1) - far(X, ma, Sa).sum(axis=-1)) + turn; odds = np.zeros(ok.shape, 'f4'); odds[ok] = np.clip(odd(f[ok]), -3, 3); return odds, float(.5 * (odd(A) > 0).mean() + .5 * (odd(B) < 0).mean())


def bright(f, ok, path):
    """A third brighter than the road the cameras drove on, and evenly so: stone, concrete or sun, whatever was learned."""
    mine = (ok & (path < 1.8)).astype('f4'); near = lambda a: cv2.GaussianBlur(a, (0, 0), 7 * LOW, borderType=cv2.BORDER_CONSTANT); mid = float(np.median(f[..., 4][mine > 0])); lum = f[..., 4] - mid - near((f[..., 4] - mid) * mine) / np.maximum(near(mine), .02); even = cv2.medianBlur(np.uint8(np.clip((f[..., 0] - 3.2) * 90, 0, 255)), 7) / 90. + 3.2 - f[..., 4]; return ok & (lum + np.minimum(even, 0) > .3) & (f[..., 3] < .13)


def coloured(odds, f, ok, path):
    """What needs no learning. Asphalt comes in many shades: darker than where the cameras drove is no footway; what is redder without being yellower is a bus or cycle lane; what is evenly paler is stone or concrete, and no lane (paint is not even)."""
    mine = (ok & (path < 1.8)).astype('f4'); s = 7 * LOW; near = lambda a: cv2.GaussianBlur(a, (0, 0), s, borderType=cv2.BORDER_CONSTANT); w = near(mine)
    def off(k): mid = float(np.median(f[..., k][mine > 0])); return f[..., k] - mid - near((f[..., k] - mid) * mine) / np.maximum(w, .02)
    lum, warm, green = off(4), off(5), off(2); mid = cv2.medianBlur(np.uint8(np.clip((f[..., 0] - 3.2) * 90, 0, 255)), 7) / 90. + 3.2 - f[..., 4]; pale = ok & (mid + lum > .15) & (f[..., 3] < .13); odds = np.where(ok & (odds < 0) & ~((lum > .09) | (warm > .05)), 0, odds); red = ok & (green < -.02) & (warm > .045) & (lum < .16); return np.where(red, np.maximum(odds, 1), np.where(pale | ok & (lum > .24), np.minimum(odds, -1.5), odds)).astype('f4')


def at(a, x, y): return cv2.remap(a, np.float32(x), np.float32(y), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def chains(kerbs, box, step=1.5):
    """The map's kerbs inside the box as points a metre and a half apart, each with the way out to the footway."""
    for k in kerbs:
        p = k[:, ::2]
        if len(p) < 2 or p[:, 0].max() < box[0] or p[:, 0].min() > box[2] or p[:, 1].max() < box[1] or p[:, 1].min() > box[3]: continue
        d = np.diff(p, axis=0); L = np.hypot(*d.T); s = np.r_[0, np.cumsum(L)]
        if s[-1] < 3: continue
        t = np.linspace(0, s[-1], max(3, int(s[-1] / step) + 1)); q = np.column_stack((np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1]))); g = np.gradient(cv2.blur(q.astype('f8'), (1, 3), borderType=cv2.BORDER_REPLICATE), axis=0); g /= np.linalg.norm(g, axis=1)[:, None].clip(1e-6)
        yield q, np.column_stack((-g[:, 1], g[:, 0]))   # road on the left of the line, seen from above with z to the south


class Field:
    """Where the game's spot (x, z) is to be found in the photographs' own world: x + shift."""
    def __init__(self, box):
        self.x0, self.z0 = box[0], box[1]; self.w, self.h = int((box[2] - box[0]) / GRID) + 2, int((box[3] - box[1]) / GRID) + 2; self.move = np.zeros((self.h, self.w, 2), 'f4')

    def __call__(self, x, z): u, v = np.float32((np.asarray(x) - self.x0) / GRID), np.float32((np.asarray(z) - self.z0) / GRID); s = u.shape; r = cv2.remap(self.move, u.reshape(len(u), -1), v.reshape(len(v), -1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); return r[..., 0].reshape(s), r[..., 1].reshape(s)

    def grid(self, corner, w, h, way):
        """For every spot of the coarse grid its place after the shift (`way` 1), or nearly before it (-1), in pixels. In rows, to be gentle on memory."""
        mx, my = np.zeros((h, w), 'f4'), np.zeros((h, w), 'f4')
        for a in range(0, h, 256):
            b = min(h, a + 256); X, Z = np.meshgrid((np.arange(w) + .5 + corner[0]) / LOW, (np.arange(a, b) + .5 + corner[1]) / LOW); dx, dz = self(X, Z); mx[a:b] = (X + way * dx) * LOW - corner[0] - .5; my[a:b] = (Z + way * dz) * LOW - corner[1] - .5
        return mx, my

    def fit(self, p, n, k, weight, stiff):
        """Smooth shifts that move each point `p` by `k` along its normal; only that direction is known at a kerb. `stiff`: how unwilling to bend."""
        u, v = (p[:, 0] - self.x0) / GRID, (p[:, 1] - self.z0) / GRID; ok = (u >= 0) & (v >= 0) & (u < self.w - 1) & (v < self.h - 1); u, v, n, k, weight = u[ok], v[ok], n[ok], k[ok], weight[ok]; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; m = self.w * self.h; r = np.arange(len(u)); R, C, D = [], [], []
        for q, w in ((j * self.w + i, (1 - a) * (1 - b)), (j * self.w + i + 1, a * (1 - b)), ((j + 1) * self.w + i, (1 - a) * b), ((j + 1) * self.w + i + 1, a * b)):
            for o in (0, 1): R.append(r); C.append(q + o * m); D.append(w * n[:, o])
        A = coo_matrix((np.concatenate(D), (np.concatenate(R), np.concatenate(C))), shape=(len(u), 2 * m)).tocsr(); idx = np.arange(m).reshape(self.h, self.w); reg = []
        for one, two in ((idx[:, :-1], idx[:, 1:]), (idx[:-1], idx[1:])): e = one.size; q = np.arange(e); reg.append(coo_matrix((np.r_[np.ones(e), -np.ones(e)], (np.r_[q, q], np.r_[one.ravel(), two.ravel()])), shape=(e, m)))
        G = vstack(reg).tocsr(); L = (G.T @ G) * stiff + diags(np.full(m, 2e-4)); Z = coo_matrix((m, m)); from scipy.sparse import bmat
        x = spsolve((A.T @ diags(weight) @ A + bmat([[L, Z], [Z, L]])).tocsc(), A.T @ (weight * k)); self.move = np.float32(np.dstack((x[:m].reshape(self.h, self.w), x[m:].reshape(self.h, self.w)))); return self


def seek(odds, yellow, corner, q, n, field, reach, bend):
    """For one line of kerb: at each point, how far out (positive: towards the footway) the photographs have the edge, and how sure that is."""
    u = np.arange(-WIDE, WIDE + .01, .125); t = np.arange(-4, 4.1, .5); tang = np.column_stack((n[:, 1], -n[:, 0])); dx, dz = field(q[:, :1], q[:, 1:]); base = q + np.column_stack((dx[:, 0], dz[:, 0]))
    P = base[:, None, None] + u[None, :, None, None] * n[:, None, None] + t[None, None, :, None] * tang[:, None, None]; X, Y = P[..., 0] * LOW - corner[0] - .5, P[..., 1] * LOW - corner[1] - .5; s = X.shape; flat = lambda a: at(a, X.reshape(s[0], -1), Y.reshape(s[0], -1)).reshape(s)
    o = flat(odds); seen = (np.abs(o) > 1e-3).mean(axis=2); o = o.mean(axis=2); y = np.clip(flat(yellow), -.1, .35).mean(axis=2); k = u[np.abs(u) <= reach + 1e-6]; c = np.pad(np.cumsum(o, axis=1), ((0, 0), (1, 0))) * .125; cs = np.pad(np.cumsum(seen, axis=1), ((0, 0), (1, 0))) * .125
    i = np.searchsorted(u, k); lo, hi = np.maximum(0, i - 14), np.minimum(len(u), i + 11); score = (c[:, i] - c[:, lo]) - (c[:, hi] - c[:, i]); have = np.minimum(cs[:, i] - cs[:, lo], 1.) * np.minimum(cs[:, hi] - cs[:, i], .7) / .7
    line = np.maximum.reduce([y[:, np.maximum(0, i - d)] for d in (2, 3, 4)]); score = score * np.minimum(1, have + .1) + 3 * np.maximum(0, line) * (have > .15) - .12 * np.abs(k)
    # The best way along the kerb: neighbours do not jump.
    jump = bend * (k[:, None] - k[None]) ** 2; total, back = score[0], []
    for r in score[1:]: a = total[None] - jump; b = a.argmax(axis=1); back.append(b); total = a[np.arange(len(k)), b] + r
    path = [int(total.argmax())]
    for b in reversed(back): path.append(int(b[path[-1]]))
    path = np.array(path[::-1]); rows = np.arange(len(q)); top = score[rows, path]; other = np.where(np.abs(k[None] - k[path][:, None]) > .5, score, -9).max(axis=1)
    sure = np.clip((top - other) / .5, 0, 1) * np.clip(top / .8, 0, 1) * (have[rows, path] > .3) * (np.abs(k[path]) < reach - .1); return k[path], sure, top


def tie(truth, votes, patch, corner, tracks, say=print):
    """The field that lays the photographs on the map, and how well the two agree after it."""
    f, ok, yellow = features(truth, votes); field = Field(patch.box); lines = list(chains(patch.kerbs, patch.box)); road = patch.road; away = cv2.distanceTransform(road.astype('u1'), cv2.DIST_L2, 5) / LOW + cv2.distanceTransform((~road).astype('u1'), cv2.DIST_L2, 5) / LOW; stats = {}
    line = np.full(votes.shape, 255, 'u1')
    for t in tracks: cv2.polylines(line, [np.rint((np.asarray(t) * LOW - corner) * 16).astype('i4')], False, 0, 1, cv2.LINE_8, 4)
    path = cv2.distanceTransform(line, cv2.DIST_L2, 5) / LOW
    for reach, bend, stiff in ((2.5, .8, 6.), (1.6, 1.2, 2.), (1., 2., .8), (.7, 3., .5)):
        # The map's road as the photographs would see it: near enough for learning, one step of undoing the field.
        mx, my = field.grid(corner, patch.w, patch.h, -1); r = cv2.remap(road.astype('u1'), mx, my, cv2.INTER_NEAREST) > 0; w = cv2.remap(away.astype('f4'), mx, my, cv2.INTER_LINEAR)
        odds, right = learn(f, ok, r, w, path)
        if odds is None: return None, dict(why='too little to see')
        odds = coloured(odds, f, ok, path)
        P, N, K, S, tops = [], [], [], [], []
        for q, n in lines:
            k, sure, top = seek(odds, yellow, corner, q, n, field, reach, bend); a, b = field(q[:, :1], q[:, 1:]); P.append(q); N.append(n); K.append(k + a[:, 0] * n[:, 0] + b[:, 0] * n[:, 1]); S.append(sure); tops.append(top)
        P, N, K, S = map(np.concatenate, (P, N, K, S))
        if (S > .3).sum() < 12: return None, dict(why='no kerb to be seen', right=right)
        old = field.move.copy(); field.fit(P, N, K, S, stiff); a, b = field(P[:, :1], P[:, 1:]); rest = np.abs(a[:, 0] * N[:, 0] + b[:, 0] * N[:, 1] - K)[S > .3]
        stats = dict(right=round(right, 3), points=int((S > .3).sum()), rest=round(float(np.median(rest)), 3), rest90=round(float(np.percentile(rest, 90)), 3), moved=round(float(np.median(np.hypot(a, b)[S > .3])), 2), moved90=round(float(np.percentile(np.hypot(a, b)[S > .3], 90)), 2)); say(reach, stats)
    return field, dict(stats, odds=odds, bright=bright(f, ok, path), points_at=(P, N, K, S))


def measured(odds, truth, votes, corner, patch, field):
    """For whoever draws the map: how far out from each kerb of the map the photographs have it, wherever they are sure. [x, z, metres towards the footway, how sure]"""
    yellow = features(truth, votes)[2]; out = []
    for q, n in chains(patch.kerbs, patch.box):
        k, sure, _ = seek(odds, yellow, corner, q, n, field, 3.4, 1.5); out += [[round(float(a), 2), round(float(b), 2), round(float(c), 2), round(float(s), 2)] for (a, b), c, s in zip(q, k, sure) if s > .3]
    return dict(points=out)
