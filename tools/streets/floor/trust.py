"""Where the photograph may lie on the road. It ends along the lane, across it or at the kerb, never in blobs, and it never cuts a word, an arrow or a crossing: neither a photographed nor a drawn one."""
import cv2
import numpy as np

from city import LOW

CELL = .25; REACH = 18.; FADE = .7; STROKES = ('edge', 'lane', 'centre', 'cycle', 'text')


class Strip:
    """The street pulled straight: rows across it, `CELL` metres apart both ways."""
    def __init__(self, axis, patch):
        a = np.array(axis, 'f8'); L = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]; s = np.arange(-REACH, L[-1] + REACH, CELL); inside = np.clip(s, 0, L[-1]); mid = np.column_stack((np.interp(inside, L, a[:, 0]), np.interp(inside, L, a[:, 1])))
        k = int(4 / CELL); soft = cv2.GaussianBlur(mid, (1, 8 * k + 1), sigmaX=1, sigmaY=k, borderType=cv2.BORDER_REPLICATE); t = np.gradient(soft, axis=0); t /= np.linalg.norm(t, axis=1)[:, None].clip(1e-9)
        for end, out in ((s < 0, s), (s > L[-1], s - L[-1])): mid[end] += t[end] * out[end][:, None]
        self.mid, self.t, self.n = mid, t, np.column_stack((-t[:, 1], t[:, 0])); self.s = s; self.half = int(REACH / CELL); d = (np.arange(-self.half, self.half) + .5) * CELL; self.x = mid[:, :1] + d * self.n[:, :1]; self.z = mid[:, 1:] + d * self.n[:, 1:]
        # The way back: for every spot of the patch the nearest place on the line.
        h, w = patch.road.shape; line = np.full((h, w), 255, 'u1'); fine = np.arange(len(s) * 4 - 3) / 4; q = np.column_stack((np.interp(fine, np.arange(len(s)), mid[:, 0]), np.interp(fine, np.arange(len(s)), mid[:, 1]))); c, r = np.floor(q[:, 0] * LOW - patch.c0).astype(int), np.floor(q[:, 1] * LOW - patch.r0).astype(int); ok = (c >= 0) & (r >= 0) & (c < w) & (r < h); line[r[ok], c[ok]] = 0
        _, lab = cv2.distanceTransformWithLabels(line, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); which = np.zeros(lab.max() + 1, 'f4'); which[lab[r[ok], c[ok]]] = fine[ok]; i = which[lab]; X, Z = np.meshgrid((np.arange(w, dtype='f4') + .5 + patch.c0) / LOW, (np.arange(h, dtype='f4') + .5 + patch.r0) / LOW); k = np.clip(np.rint(i).astype(int), 0, len(s) - 1)
        dx, dz = X - mid[k, 0], Z - mid[k, 1]; self.v = np.float32(i); self.u = np.float32((dx * self.n[k, 0] + dz * self.n[k, 1]) / CELL + self.half - .5); self.patch = patch

    def pull(self, a, how=cv2.INTER_LINEAR): return cv2.remap(a, np.float32(self.x * LOW - self.patch.c0 - .5), np.float32(self.z * LOW - self.patch.r0 - .5), how, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    def push(self, a, how=cv2.INTER_LINEAR): return cv2.remap(a, self.u, self.v, how, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def holes(cover, road, most=3.):
    """Small gaps in the photograph with photograph all round, hairlines, and the last hand's breadth at the kerb: they are mended from beside, not left open."""
    gap = road & ~cover; body = cv2.morphologyEx(gap.astype('u1'), cv2.MORPH_OPEN, np.ones((4, 4), 'u1')) > 0; n, lab, stat, _ = cv2.connectedComponentsWithStats(body.astype('u1'), connectivity=4); edge = cv2.dilate((~road).astype('u1'), np.ones((3, 3), 'u1')) > 0; at_kerb = np.zeros(n, bool); at_kerb[np.unique(lab[edge])] = True
    deep = cv2.distanceTransform(road.astype('u1'), cv2.DIST_L2, 5); far = np.zeros(n); np.maximum.at(far, lab[body], deep[body]); small = stat[:, 4] < np.where(at_kerb, np.where(far < .7 * LOW, 1.6, np.where(far < 1.2 * LOW, 1.1, .6)), most) * LOW * LOW; small[0] = True; return gap & small[lab]


def mouths(strip, road, extra=2.5):
    """Side streets belong to their own bake: only so much of them is taken as lies in front of the houses of this one. On the coarse grid."""
    r = strip.pull(road.astype('f4')) > .5; mid = strip.half; n = len(r); lo, hi = np.full(n, np.nan), np.full(n, np.nan)
    for i in range(n):
        near = np.flatnonzero(r[i]);
        if not len(near): continue
        c = near[np.abs(near - mid).argmin()]
        if abs(c - mid) > 4 / CELL: continue
        a = c
        while a > 0 and r[i, a - 1]: a -= 1
        b = c
        while b < r.shape[1] - 1 and r[i, b + 1]: b += 1
        lo[i], hi[i] = a, b
    k = int(28 / CELL); out = np.zeros_like(r); u = np.arange(r.shape[1])
    for i in range(n):
        w = slice(max(0, i - k), i + k + 1)
        if np.isfinite(lo[w]).sum() < 8: out[i] = True; continue
        out[i] = (u > np.nanpercentile(lo[w], 60) - extra / CELL) & (u < np.nanpercentile(hi[w], 40) + extra / CELL)
    return strip.push(out.astype('f4')) > .5


def strokes(lum, road):
    """White paint: far brighter than what lies on either side, a hand's breadth or two wide, a yard to nine long. Nobody paints lines on a footway; a kerb of pale stone is duller and has no end."""
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)); hat = cv2.morphologyEx(lum, cv2.MORPH_TOPHAT, k); n, lab, stat, _ = cv2.connectedComponentsWithStats(((hat > 30) & road).astype('u1'), connectivity=8); r, c = np.nonzero(lab); i = lab[r, c]; m = np.maximum(1, stat[:, 4]); mean = lambda a: np.bincount(i, a, minlength=n) / m
    x, y = mean(c), mean(r); xx, yy, xy = mean((c - x[i]) ** 2), mean((r - y[i]) ** 2), mean((c - x[i]) * (r - y[i])); long = np.sqrt(12 * (.5 * (xx + yy) + np.sqrt(.25 * (xx - yy) ** 2 + xy ** 2))) / LOW; wide = stat[:, 4] / LOW ** 2 / np.maximum(long, .1); on = (long > .9) & (long < 9) & (wide < .4) & (long > 3.5 * wide); on[0] = False; return on[lab]


def footway(odds, road, yellow, paint=None, right=1., pale=None):
    """Where the photographs show footway on what the map calls road, at its edge: the real kerb stands further in there. The drawn road stays, with its own lines. In the middle of the road small compact shapes are refuges for people crossing; anything larger must be told from road more clearly, for asphalt can be pale too."""
    # `right`: how often the colours told road from footway where both are known. Where that is little better than a guess, only the clearest colours count. Round white paint it is road whatever its colour, and no footway reaches five metres into the road.
    k = (7, 7); away = cv2.distanceTransform(road.astype('u1'), cv2.DIST_L2, 5) / LOW; walk = np.zeros_like(road); off = lambda: (cv2.blur(np.where(road, odds, 0).astype('f4'), k) / np.maximum(cv2.blur(road.astype('f4'), k), .1) < -.7) & road
    def parts(on): on = cv2.morphologyEx(on.astype('u1'), cv2.MORPH_OPEN, np.ones((5, 5), 'u1')); n, lab, stat, _ = cv2.connectedComponentsWithStats(on); return n, lab, stat[:, 4] / LOW ** 2, stat[:, 2:4] / LOW, np.bincount(lab.ravel(), np.where(road, odds, 0).ravel(), minlength=n) / np.maximum(1, stat[:, 4])
    n, lab, size, side, sum_ = parts(off()); island = (size > .8) & (side.max(axis=1) < 5.5) & (size > .4 * side[:, 0] * side[:, 1]) & (sum_ < -.8); island[0] = False; walk |= island[lab]; odds = odds * float(np.clip((right - .7) / .13, .1, 1)); a = off()
    if pale is not None: a |= pale & road
    if paint is not None: a &= cv2.distanceTransform(1 - paint.astype('u1'), cv2.DIST_L2, 5) > LOW
    n, lab, size, side, sum_ = parts(a & ((away < 5) | (odds < -2))); edge = np.bincount(lab[road & (away < .3)], minlength=n); large = (size > 1.6) & (edge > 6) | (size > 2.2) & (sum_ < -1.6); large[0] = False; walk |= large[lab]
    # A yellow line runs a foot from the real kerb. What it cuts off between itself and the map's kerb is footway too, whatever its colour.
    line = cv2.morphologyEx((yellow & road).astype('u1'), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))); m, bits, size, _ = cv2.connectedComponentsWithStats(line, connectivity=8); long = np.maximum(size[:, 2], size[:, 3]) > 2.5 * LOW; long[0] = False; line = long[bits]
    m, cell, size, _ = cv2.connectedComponentsWithStats((road & ~line).astype('u1'), connectivity=4); rim = np.bincount(cell[road & (away < .3) & ~line], minlength=m); deep = np.zeros(m); np.maximum.at(deep, cell.ravel(), np.where(road, away, 0).ravel()); beside = np.bincount(cell[(cv2.dilate(line.astype('u1'), np.ones((3, 3), 'u1')) > 0) & road & ~line], minlength=m)
    own = np.bincount(cell[road & ~line & (away < .9) & (cv2.dilate(line.astype('u1'), np.ones((7, 7), 'u1')) > 0)], minlength=m) / np.maximum(1, np.bincount(cell[road & ~line & (away < .9)], minlength=m)); cut = (own < .35) & (size[:, 4] < 60 * LOW * LOW) & (size[:, 4] > .4 * LOW * LOW) & (rim > 5) & (deep > .55) & (deep < 5) & (beside > .25 * rim); cut[0] = False; ring = cut[cell]; ring |= line & (cv2.dilate(ring.astype('u1'), np.ones((9, 9), 'u1')) > 0)
    return (cv2.dilate(walk.astype('u1'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))) > 0) | (cv2.dilate(ring.astype('u1'), np.ones((5, 5), 'u1')) > 0)


def dark(lum, road):
    """Far darker than the road round about, and more than a hand's breadth of it: the shadow under a kerb or a car, the foot of an island, a hole. No road, wherever it lies."""
    d = lum.astype('i2') - cv2.medianBlur(lum, 61); n, lab, stat, _ = cv2.connectedComponentsWithStats(((d < -32) & road).astype('u1'), connectivity=8); big = stat[:, 4] > .22 * LOW * LOW; big[0] = False
    return cv2.dilate(big[lab].astype('u1'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0


def sides(strip, road):
    """The first kerb of the map on either side of the middle, station by station. Mouths of side streets are bridged."""
    r = strip.pull(road.astype('f4')) > .5; n, w = r.shape; lo, hi = np.full(n, np.nan), np.full(n, np.nan)
    for i in range(n):
        near = np.flatnonzero(r[i])
        if not len(near): continue
        c = near[np.abs(near - strip.half).argmin()]
        if abs(c - strip.half) > 4 / CELL: continue
        left, right = np.flatnonzero(~r[i, :c]), np.flatnonzero(~r[i, c:]); lo[i], hi[i] = left[-1] + 1 if len(left) else 0, c + right[0] - 1 if len(right) else w - 1
    k = int(7 / CELL); got = np.isfinite(lo)
    if not got.any(): return None
    wide = lambda a, q: np.array([np.nanpercentile(a[max(0, i - k):i + k + 1], q) if np.isfinite(a[max(0, i - k):i + k + 1]).any() else np.nan for i in range(n)])
    return wide(lo, 65), wide(hi, 35)


def follow(s, jump=14.):
    """The best way along a street through `s` (stations by offsets), one step to the side at most from station to station."""
    n, m = s.shape; best, back = np.zeros((n, m), 'f4'), np.zeros((n, m), 'i1'); best[0] = s[0]
    for i in range(1, n):
        p = np.pad(best[i - 1], 1, constant_values=-1e9); c = np.stack((p[1:-1], p[:-2] - jump, p[2:] - jump)); w = c.argmax(axis=0); best[i] = s[i] + c[w, np.arange(m)]; back[i] = np.array((0, -1, 1), 'i1')[w]
    k = np.zeros(n, int); k[-1] = best[-1].argmax()
    for i in range(n - 1, 0, -1): k[i - 1] = k[i] + back[i, k[i]]
    return k


def inner(lum, yellow, odds, seen, road, strip, reach=4.5, look=False):
    """The real kerb where it stands inside the map's road. Its shadow is a thin dark line many metres long, and a yellow line runs a foot beside it. Both are followed along either side of the street, so that a gap does no harm.
    What lies between them and the map's kerb is footway, whatever it looks like, and photographed yellow lines go with it: the drawn ones stand there."""
    e = sides(strip, road)
    if e is None: return np.zeros_like(road)
    three = np.ones((3, 3), 'u1'); known = cv2.erode(seen.astype('u1'), np.ones((9, 9), 'u1')); hat = np.minimum(cv2.morphologyEx(lum, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))), cv2.subtract(cv2.medianBlur(lum, 25), lum)); dark = strip.pull(cv2.dilate(hat * known, three)).astype('f4');  # darker than what lies beside it and than the road round it: no gap between two painted lines
    gold = strip.pull(cv2.dilate(yellow.astype('u1') * known, three).astype('f4')); tell = strip.pull(odds.astype('f4')); n, w = dark.shape; out = np.zeros((n, w), 'f4'); rows = np.arange(n)[:, None]; far = np.arange(-3, int(reach / CELL)); notes = []
    along = lambda a, m: cv2.blur(a.astype('f4').reshape(-1, 1), (1, int(m / CELL) | 1)).ravel()
    most = .4 * (e[1] - e[0])  # beyond that it is the other side's
    for edge, way in zip(e, (1, -1)):
        on = np.isfinite(edge); at = np.rint(np.where(on, edge, 0)).astype(int); cols = np.clip(at[:, None] + way * far, 0, w - 1)
        for pull, scale, least, more in ((dark, 1., 17., .3), (gold, 60., 24., .3)):
            s = np.minimum(pull[rows, cols] * scale, 70) * (on[:, None] & (far[None] < np.nan_to_num(most)[:, None])); k = follow(s - .4 * np.abs(far)); force = along(s[rows[:, 0], k], 5); inside = far[k] * CELL; calm = along(np.abs(np.diff(k, prepend=k[:1])), 4) < .3
            beyond = np.array([tell[i, np.clip(at[i] + way * np.arange(0, max(1, far[k[i]])), 0, w - 1)].mean() for i in range(n)]); beyond = along(beyond, 8); beside = along(np.array([gold[i, np.clip(at[i] + way * np.arange(far[k[i]], far[k[i]] + 5), 0, w - 1)].max() > .5 for i in range(n)]), 12)
            sure = on & calm & (force > least) & (inside > .4) & ((beyond < .2) | (scale == 1) & ((force > 36) | (beside > .4)) & (beyond < 1.5))
            # Footway can be as grey as the road. A steady line that goes on for many metres is a kerb all the same; only the yellow cage of a bus stop lies further out than two metres and a half.
            m, run, stat, _ = cv2.connectedComponentsWithStats((on & calm & (force > .8 * least) & (inside > .4) & (beyond < 1.3) & ((scale == 1) | (inside < 2.4))).astype('u1').reshape(-1, 1), connectivity=8); run = run.ravel(); mean = np.bincount(run, force, minlength=m) / np.maximum(1, stat[:, 4]); held = np.bincount(run, sure, minlength=m); long = (stat[:, 4] * CELL > 9) & (mean > 1.1 * least) | (held * CELL > 3) & (stat[:, 4] * CELL > 5); long[0] = False; sure |= long[run]
            sure = cv2.morphologyEx(cv2.morphologyEx(sure.astype('u1').reshape(-1, 1), cv2.MORPH_CLOSE, np.ones((int(4 / CELL) | 1, 1), 'u1')), cv2.MORPH_OPEN, np.ones((int(5 / CELL) | 1, 1), 'u1')); sure = cv2.dilate(sure, np.ones((int(2 / CELL) | 1, 1), 'u1')).ravel() > 0
            extra = np.where(beside > .25, .95, more); to = at + way * np.rint((inside + extra) / CELL).astype(int); u = np.arange(w)[None]; out = np.maximum(out, sure[:, None] & ((u < to[:, None]) if way == 1 else (u > to[:, None]))); notes.append((way, scale, at, k, force, inside, beyond, beside, sure))
    walk = (strip.push(out) > .5) & road; return (walk, notes) if look else walk


def shape(cover, road, strip, whole):
    """`cover`: a good photograph is there. `whole`: pieces that must not be cut, as label pictures. The opacity on the coarse grid, 0 to 1, running on past the kerb."""
    ok = strip.pull(cover.astype('f4')) > .5; r = strip.pull(road.astype('f4')) > .5; m = lambda a, b: np.ones((max(1, int(round(a / CELL))) | 1, max(1, int(round(b / CELL))) | 1), 'u1'); extra = np.zeros_like(r); most = 45.
    _, near = cv2.distanceTransformWithLabels((~r).astype('u1'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); away = cv2.distanceTransform((~r).astype('u1'), cv2.DIST_L2, 5) * CELL; line = np.zeros(near.max() + 1, 'f4')
    for turn in range(5):
        bad = (r & ~ok) | extra; bad = cv2.dilate(bad.astype('u1'), m(1., .3)) > 0
        good = (r & ~bad).astype('u1'); good = cv2.morphologyEx(good, cv2.MORPH_OPEN, m(6, .3)); good = cv2.morphologyEx(good, cv2.MORPH_OPEN, m(1, 1.2))
        n, lab, stat, _ = cv2.connectedComponentsWithStats(good, connectivity=4); keep = stat[:, 4] > most / CELL ** 2; keep[0] = False; good = keep[lab]
        far = cv2.distanceTransform((~(r & ~good)).astype('u1'), cv2.DIST_L2, 5) * CELL; soft = np.where(good, np.clip((far - .1) / FADE, 0, 1), 0).astype('f4'); line[:] = 0; line[near[r]] = soft[r]; soft = np.where(r, soft, np.where(away < 2.6, line[near], 0)).astype('f4'); more = False
        flat = strip.push(soft)
        for lab in whole:
            n = int(lab.max()) + 1
            if n < 2: continue
            on = (lab > 0) & road; c = np.bincount(lab[on], minlength=n); a = np.bincount(lab[on], flat[on] > .5, minlength=n); cut = (a > .04 * c) & (a < .96 * c) & (c > 0); cut[0] = False
            if cut.any(): extra |= strip.pull(cv2.dilate(cut[lab].astype('u1'), np.ones((3, 3), 'u1')).astype('f4')) > .3; more = True
        if not more: break
    # A word that stays out must not shine through the soft edge either.
    ghost = np.zeros(road.shape, 'u1')
    for lab in whole:
        n = int(lab.max()) + 1
        if n < 2: continue
        on = (lab > 0) & road; c = np.bincount(lab[on], minlength=n); a = np.bincount(lab[on], flat[on] > .5, minlength=n); faint = np.bincount(lab[on], flat[on] > .03, minlength=n); out = (a < .5 * c) & (faint > 0); out[0] = False; ghost |= out[lab].astype('u1')
    if ghost.any(): away = cv2.distanceTransform(1 - ghost, cv2.DIST_L2, 5) / LOW; flat = flat * np.clip((away - .15) / .4, 0, 1)
    return flat.astype('f4')


def drawn(marks, patch, kinds):
    """Markings of the map, each a number on the coarse grid, with the first points of what belongs to it. Measured words and signs come as single strokes: those that lie together are one."""
    lab = np.zeros(patch.road.shape, 'i4'); ink = np.zeros(patch.road.shape, 'u1'); q = lambda p: tuple(int(v) for v in np.rint((np.asarray(p) * LOW - (patch.c0, patch.r0)) * 16)); first = [None]; loose = []; x0, z0, x1, z1 = patch.box
    for m in marks:
        p = np.array(m['pts']).reshape(-1, 3)[:, ::2]; stroke = 'text' in kinds and m['kind'] in STROKES and np.hypot(*np.diff(p, axis=0).T).sum() < 2.4
        if not stroke and m['kind'] not in kinds or p[:, 0].max() < x0 or p[:, 0].min() > x1 or p[:, 1].max() < z0 or p[:, 1].min() > z1: continue
        at = [round(float(v), 1) for v in p[0]]
        if stroke:
            loose.append((q(p[len(p) // 2]), at))
            for a, b in zip(p[:-1], p[1:]): cv2.line(ink, q(a), q(b), 1, 2, cv2.LINE_8, 4)
            continue
        first.append([at]); n = len(first) - 1
        if m['kind'] == 'box' and len(p) > 2: cv2.fillPoly(lab, [np.array([q(a) for a in p], 'i4')], n, cv2.LINE_8, 4); continue
        for a, b in zip(p[:-1], p[1:]): cv2.line(lab, q(a), q(b), n, max(3, int((m['width'] or .5) * LOW)), cv2.LINE_8, 4)
    n, part = cv2.connectedComponents(cv2.morphologyEx(ink, cv2.MORPH_CLOSE, np.ones((7, 7), 'u1'))); base = len(first) - 1; lab = np.where((part > 0) & (lab == 0), part + base, lab); first += [[] for _ in range(n - 1)]
    for (x, y), at in loose:
        c = part[max(0, y // 16 - 2):y // 16 + 3, max(0, x // 16 - 2):x // 16 + 3]
        if c.size and c.max() > 0: first[base + int(c.max())].append(at)
    return lab, first


def twins(lab, first, soft, road):
    """Words, arrows and signs of the map that are not under the photograph although it shows the road round them: it has the same ones a little further on."""
    if len(first) < 2: return []
    k = (int(8 * LOW), int(8 * LOW)); share = cv2.blur(((soft > .5) & road).astype('f4'), k) / np.maximum(cv2.blur(road.astype('f4'), k), .02); n = len(first); on = (lab > 0) & road; c = np.bincount(lab[on], minlength=n); under = np.bincount(lab[on], soft[on] > .5, minlength=n) / np.maximum(c, 1); round_ = np.bincount(lab[on], share[on], minlength=n) / np.maximum(c, 1)
    return [p for i in range(1, n) if c[i] and under[i] < .98 and (under[i] > .1 or round_[i] > .4) for p in first[i]]


def painted(lum, road):
    """Photographed words, arrows and covers on the coarse grid, each a number: what stands out within a few metres."""
    base = cv2.medianBlur(lum, 25); out = cv2.morphologyEx(((lum.astype('i2') - base > 16) & road).astype('u1'), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); n, lab, stat, _ = cv2.connectedComponentsWithStats(out, connectivity=8); keep = (stat[:, 4] > 25) & (np.maximum(stat[:, 2], stat[:, 3]) < 6.5 * LOW); keep[0] = False; new = np.zeros(n, 'i4'); new[keep] = np.arange(1, keep.sum() + 1); return new[lab]
