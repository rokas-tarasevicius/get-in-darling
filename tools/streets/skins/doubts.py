"""What an eye would turn down, looked for in the finished skin itself: a post, a tree, somebody left standing, the sun's edge, sky or the house next door at an end, windows measured on bare wall.

Every check returns a plain number (metres, square metres, a share); `flags` says from where on it is a doubt. Tuned on what inspectors had judged (try.py)."""
import cv2
import numpy as np

import align
from colour import linear
from masks import boxes, foliage
from pieces import panes

NEAR = 60


def finished(layers, gone, patches, shape, ppm, top, length):
    """The skin as it will be worn, at the sharpness the pictures are compared at, and where it is photograph."""
    H, W = shape; out = np.zeros((H, W, 3), np.uint8); on = np.zeros((H, W), bool)
    for p in sorted(patches, key=lambda p: p['layer'] == 'ground'):
        im = layers[p['layer']]; a, b, c, d = p['box']; wide = im.shape[1]; x0, x1 = round(a * W / wide), round(c * W / wide); r0, r1 = (round((top - p['y1'] + v / p['ppm']) * ppm) for v in (b, d)); r1 = min(r1, H); r0 = max(0, r0)
        if x1 - x0 < 2 or r1 - r0 < 2: continue
        out[r0:r1, x0:x1] = cv2.resize(im[b:d, a:c], (x1 - x0, r1 - r0), interpolation=cv2.INTER_AREA); on[r0:r1, x0:x1] = cv2.resize(gone[p['layer']][b:d, a:c].astype(np.float32), (x1 - x0, r1 - r0), interpolation=cv2.INTER_AREA) < .5
    return out, on


def somebody(layers, gone, patches, top, length):
    """Square metres of people, cars, bicycles and road signs that a detector still finds in the finished ground floor, looked at from near by, and how sure it is of the surest."""
    high = min(top, 5.); pic, on = finished(layers, gone, patches, (round(top * NEAR), round(length * NEAR)), NEAR, top, length); low = round(high * NEAR); pic, on = pic[-low:], on[-low:]; big, sure = 0., 0.
    if not on.any(): return 0., 0.
    for width in (4 * NEAR, 8 * NEAR):
        w = min(width, pic.shape[1])
        for start in sorted(set(range(0, pic.shape[1] - w, w // 2)) | {pic.shape[1] - w}):
            for a, b, c, d, kind, score in boxes(pic[:, start:start + w], True):
                z = on[b:d, start + a:start + c]
                if z.size and z.mean() > .3 and (d - b) > .45 * NEAR and z.sum() < 9 * NEAR ** 2: big = max(big, float(z.sum()) / NEAR ** 2); sure = max(sure, score)
        if w == pic.shape[1]: break
    return round(big, 2), round(sure, 2)


def green(pic, on, ppm):
    """Tallest patch of leaves, in metres, and its size. A window box is low."""
    n, lab, st, _ = cv2.connectedComponentsWithStats((foliage(pic, ppm).astype(bool) & on).astype(np.uint8)); st = st[1:]
    if not len(st): return 0., 0.
    k = st[:, 4].argmax(); return round(float(st[:, 3].max()) / ppm, 2), round(float(st[k, 4]) / ppm ** 2, 2)


def thin(pic, ppm):
    """Upright things a hand to a foot wide: how much brighter or darker than the wall on both sides, as an eye sees it over half a metre of height."""
    g = cv2.blur(cv2.cvtColor(pic, cv2.COLOR_BGR2GRAY).astype(np.float32), (1, max(3, round(.4 * ppm)))); d = max(2, round(.24 * ppm)); a, b = np.roll(g, d, axis=1), np.roll(g, -d, axis=1); a[:, :d] = g[:, :d]; b[:, -d:] = g[:, -d:]
    u, v = g - a, g - b; return np.where(np.sign(u) == np.sign(v), np.sign(u) * np.minimum(abs(u), abs(v)), 0)


def upright(front, pic, on, bare, views, D, ok, ppm, top):
    """The longest upright line on bare wall that the drawing does not know, in metres, and how much of it the pictures from other places show at the very same spot: a drainpipe stays
    where it is, a lamp post moves against the wall."""
    T = thin(pic, ppm); H, W = on.shape; ends = [v for h in front['houses'] for v in (h['x0'], h['x1'])] + [u['x'] + s * u['w'] / 2 for h in front['houses'] for u in h.get('uprights', []) for s in (-1, 0, 1)]; best = (0., 1., 0.)
    free = bare & on; count = free.sum(axis=0); others = [thin(d, ppm) for d in D]
    for sign in (1, -1):
        hit = (T * sign > 11) & free; hit = cv2.dilate(hit.astype(np.uint8), np.ones((1, 3), np.uint8)) > 0; long = (hit & free).sum(axis=0) / ppm
        for c in np.argsort(-long)[:12]:
            if long[c] < 1.6 or long[c] <= best[0] or (hit & free)[:, c].sum() < .3 * count[c]: continue
            x = c / ppm
            if any(abs(x - e) < .22 for e in ends) or not .25 < x < W / ppm - .25: continue
            rows = np.flatnonzero((hit & free)[:, c]); shows = []
            for v, t, o in zip(views, others, ok):
                r = rows[o[rows, c]]
                if len(r) < .5 * len(rows): continue
                shows.append((v.x / max(1., v.d), float((t[r][:, max(0, c - 1):c + 2] * sign > 5).any(axis=1).mean())))
            stays = float(np.median([s for _, s in shows])) if len(shows) > 1 else 0.; best = (float(long[c]), stays, x)
    return [round(v, 2) for v in best]


def light(front, pic, on, bare, paint, ppm, top):
    """The sun's edge: a bright patch and a dull one on wall that the surveyor saw in one colour, both in one piece and with a clear border between them. How many times brighter, the
    share of the smaller one, and how much of the skin is burnt out."""
    f = max(1, round(.15 * ppm)); H, W = on.shape; size = (max(2, W // f), max(2, H // f)); k = (bare & on).astype(np.float32); lin = np.log(linear(cv2.GaussianBlur(pic, (3, 3), 0)) @ np.float32([.1, .6, .3]) + .02)
    den = cv2.resize(k, size, interpolation=cv2.INTER_AREA); val = cv2.resize(lin * k, size, interpolation=cv2.INTER_AREA) / np.maximum(den, .01); hue = cv2.resize(paint, size, interpolation=cv2.INTER_NEAREST).astype(int) @ np.array([1, 256, 65536]); worst = (0., 0., 0.); lab = cv2.cvtColor(np.float32(cv2.GaussianBlur(pic, (3, 3), 0)) / 255, cv2.COLOR_BGR2LAB)[..., 2]; warm = cv2.resize(lab * k, size, interpolation=cv2.INTER_AREA) / np.maximum(den, .01)
    ok = den > .4; soft = cv2.GaussianBlur(val * ok, (0, 0), 2.2) / np.maximum(cv2.GaussianBlur(ok.astype(np.float32), (0, 0), 2.2), .05); ok &= cv2.GaussianBlur(ok.astype(np.float32), (0, 0), 2.2) > .25; near = np.ones((9, 9), np.uint8)
    for tone in np.unique(hue[ok]):
        sel = ok & (hue == tone); v = np.sort(soft[sel])
        if len(v) < 60: continue
        n = np.arange(1, len(v)); s = np.cumsum(v)[:-1]; a, b = s / n, (v.sum() - s) / (len(v) - n); w = n * (len(v) - n) / len(v) ** 2; between = np.where(w > .05, w * (b - a) ** 2, 0); i = between.argmax()
        if between[i] < .6 * v.var(): continue
        high = sel & (soft > v[i]); low = sel & ~high; least = min(high.sum(), low.sum()) / sel.sum(); whole = 1.
        for m in (high, low): c = cv2.connectedComponentsWithStats(cv2.dilate(m.astype(np.uint8), near))[1]; whole = min(whole, np.bincount(c[m]).max() / m.sum())
        if whole < .75: continue
        # The step right at the border, not a slow change from one end to the other.
        rim = cv2.dilate(high.astype(np.uint8), near) & cv2.dilate(low.astype(np.uint8), near) > 0
        if (rim & high).sum() < 8 or (rim & low).sum() < 8: continue
        step = float(np.exp(np.median(soft[rim & high]) - np.median(soft[rim & low])))
        if step > worst[0]: worst = (step, float(least), float(np.median(warm[rim & high]) - np.median(warm[rim & low])))
    burnt = float((pic.min(axis=2) > 240)[on].mean()) if on.any() else 0.; return *(round(v, 2) for v in worst), round(burnt, 3)


def cut(front, r, pic, on, ppm, top):
    """Metres of shop windows, doors and openings of which the skin shows an upper part only, and how strongly something on a board runs on past an end of the front (letters cut)."""
    from pieces import units; ends = 0.; H, W = on.shape
    for a, b, c, d in units(front, top):
        s = on[max(0, round((top - d) * ppm)):round((top - b) * ppm), max(0, round(a * ppm)):round(c * ppm)]
        if s.size: share = float(s.mean()); ends += (c - a) * (.08 < share < .92)
    gx = np.abs(cv2.Sobel(cv2.cvtColor(pic, cv2.COLOR_BGR2GRAY), cv2.CV_32F, 0, 1)); runs = 0.
    for h in front['houses']:
        for s in h['ground'].get('shops', []):
            f = s.get('fascia')
            if not f: continue
            for x, inner in ((s['x0'], 1), (s['x1'], -1)):
                if .1 < x < front['length'] - .1: continue
                rows = np.s_[max(0, round((top - f['y1'] + .06) * ppm)):round((top - f['y0'] - .06) * ppm)]; col = np.clip(round(x * ppm) + (np.arange(2, 5) if inner > 0 else np.arange(-5, -2)), 0, W - 1); z = gx[rows][:, col]
                if z.size and on[rows][:, col].mean() > .6: runs = max(runs, float((z.max(axis=1) > 90).mean()))
    return round(ends, 2), round(runs, 2)


def beside(front, pic, on, bare, paint, ppm):
    """How many metres at an end do not look like the wall they should be (the house next door, the street, sky), and how many square metres of sky the skin wears."""
    H, W = on.shape; lab = cv2.cvtColor(np.float32(cv2.GaussianBlur(pic, (0, 0), max(1, .08 * ppm))) / 255, cv2.COLOR_BGR2LAB); k = bare & on; wide = 0.; step = max(1, round(.15 * ppm))
    for h, end, way in ((front['houses'][0], 0, 1), (front['houses'][-1], W, -1)):
        a, b = round(h['x0'] * ppm), min(W, round(h['x1'] * ppm)); up = np.arange(H) < H - round(4. * ppm); mid = np.zeros(W, bool); mid[a:b] = True; edge = min(b - a, round(1.8 * ppm)); mid[(slice(a, a + edge) if way > 0 else slice(b - edge, b))] = False
        z = k & mid[None] & up[:, None]
        if z.sum() < 200: continue
        own = np.median(lab[z], axis=0); loose = np.median(np.abs(lab[z] - own), axis=0) + np.float32([5, 2, 2]); n = 0
        for i in range(0, edge, step):
            c = slice(a + i, a + i + step) if way > 0 else slice(b - i - step, b - i); s = k[:, c] & up[:, None]
            if s.sum() < .15 * up.sum() * step: n += 0; continue
            if (np.abs(np.median(lab[:, c][s], axis=0) - own) / loose).max() < 3.2: break
            n = i + step
        wide = max(wide, n / ppm)
    hsv = pic.astype(np.int16); b_, g_, r_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]; flat = cv2.blur(np.abs(cv2.Laplacian(cv2.cvtColor(pic, cv2.COLOR_BGR2GRAY), cv2.CV_32F)), (7, 7)) < 5
    pale = paint.min(axis=2) > 185; sky = k & flat & (((b_ - r_ > 16) & (b_ > 150)) | ((pic.min(axis=2) > 222) & ~pale)); sky = cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n, _, st, _ = cv2.connectedComponentsWithStats(sky)
    return round(wide, 2), round(float(st[1:, 4].max()) / ppm ** 2, 2) if n > 1 else 0.


def places(front, common, ppm, left, y1, plan):
    """Windows none of whose edges are where the drawing has them; the worst column of windows: the share of its upright edges that are in place; and the worst row, its heads and its sills each by themselves."""
    seen = [l for l in align.lines(front, common, ppm, left, y1, plan, .3)]; col, row, none, every = {}, {}, 0, 0
    for h in front['houses']:
        for s in h['storeys']:
            for w in s['windows']:
                l, r, m = w['x'] - w['w'] / 2, w['x'] + w['w'] / 2, (w['y0'] + w['y1']) / 2
                mine = [e for e in seen if (e[0] == 0 and abs(e[2] - m) < .05 and min(abs(e[1] - l), abs(e[1] - r)) < .03) or (e[0] == 1 and abs(e[1] - w['x']) < .05 and min(abs(e[2] - w['y0']), abs(e[2] - w['y1'])) < .03)]
                if len(mine) < 3: continue
                good = [e[4] > 14 and e[5] > 24 and abs(e[3]) <= .13 for e in mine]; every += 1; none += sum(good) <= 1
                for e, g in zip(mine, good):
                    if e[0] == 0: col.setdefault((round(w['x'], 1)), []).append(g)
                    else: row.setdefault((h['x0'], round(e[2], 1)), []).append(g)
    return none, every, round(min((float(np.mean(v)) for v in col.values() if len(v) >= 4), default=1.), 2), round(min((float(np.mean(v)) for v in row.values() if len(v) >= 2), default=1.), 2)


def look(front, frame, views, D, ok, layers, gone, r, ppm, top, solid, paint, middle, sure, flatten, apart, way):
    """All of them, for the report."""
    pic, on = finished(layers, gone, r['patches'], solid.shape, ppm, top, front['length']); glass = np.zeros(on.shape, bool)
    if not on.any(): return {}
    for a, b, c, d in panes(front): glass[max(0, round((top - d - .06) * ppm)):round((top - b + .1) * ppm), max(0, round((a - .1) * ppm)):round((c + .1) * ppm)] = True
    bare = (paint.min(axis=2) > 0) & ~glass & solid; tall, leaves = green(pic, on, ppm); line, stays, at = upright(front, pic, on, bare, views, D, ok, ppm, top); step, clear, warm, burnt = light(front, pic, on, bare, paint, ppm, top); wide, sky = beside(front, pic, on, bare, paint, ppm); ends, runs = cut(front, r, pic, on, ppm, top)
    odd = 0.; crowd, seen = somebody(layers, gone, r['patches'], top, front['length'])
    if sure.any():
        m = (apart(flatten(pic, on, ppm), middle.astype(np.float32)) > 24) & sure & on & ~glass; m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, _, st, _ = cv2.connectedComponentsWithStats(m); odd = float(st[1:, 4].max()) / ppm ** 2 if n > 1 else 0.
    return dict(somebody=crowd, seen=seen, tall=tall, leaves=leaves, line=line, stays=stays, at=at, step=step, clear=clear, warm=warm, burnt=burnt, wide=wide, sky=sky, ends=ends, runs=runs, odd=round(odd, 2), sure=round(float(sure[on].mean()), 2), up=way[0], low=way[1], lent=round(1 - max(sum(p['counts'][i] for p in r['patches']) for i in range(len(views))) / max(1, sum(sum(p['counts']) for p in r['patches'])), 2))
