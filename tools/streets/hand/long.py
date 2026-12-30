"""Where a long front is cut into sections. Nobody can see fifty metres of wall from one spot in the street: near the camera it is sharp, at its ends it is a smear. So a front
longer than LONG is read and baked in sections of 8 to 20 metres, each before the pictures that stand opposite it.

A cut lies on an upright that is there in the drawing and in the photograph: the joint between two houses, a pilaster, the blank wall between two columns of windows; in a glass front
on a bar between two panes. Never through a window, a board or a door, as long as there is any other way.

  sections(48.2, front=front, stands=[(x, d), …])                 a measured front: from the drawing
  sections(48.2, photos=pictures(q, shots, top, folder), top=top, stands=stands(q, shots))      one that nobody has read yet: from the pictures before it
  cuts(…)                                                         the same as places and what each of them is
  part(front, x0, x1), bench(q, x0, x1)                           the drawing of one stretch and its place in the street, both counted from x0"""
import copy

import cv2
import numpy as np

LONG = 18.                                 # up to here one good picture carries a front
LEAST, MOST, BEST = 8., 20., 13.
STEP = .05


def _spread(x, a, b, soft=.12):
    """1 inside a..b, falling to 0 over the next few centimetres: a cut right beside a window frame is a bad one too."""
    return np.clip(1 - np.maximum(np.maximum(a - x, x - b), 0) / soft, 0, 1)


def drawn(front, x):
    """What a cut at each x would go through, 0 for bare wall from top to bottom; and what stands there, by name."""
    up, low, name = np.zeros(len(x)), np.zeros(len(x)), np.full(len(x), 'blank', object); room = np.full(len(x), 9.)
    for h in front['houses']:
        here = (x >= h['x0']) & (x <= h['x1']); tall = max(1., h['top'] - h['ground']['top'])
        for s in h['storeys']:
            for w in s['windows']:
                a, b = w['x'] - w['w'] / 2, w['x'] + w['w'] / 2; k = _spread(x, a, b); n = (w.get('panes') or [1, 1])[0]
                # A wall of glass has no wall to cut. The bar between two panes is the next best upright.
                if b - a > 3.2 and n > 1:
                    for i in range(1, n): k = np.where(np.abs(x - a - (b - a) * i / n) < .06, np.minimum(k, .3), k)
                    if k[here].size: name[(k == .3) & here] = 'bar'
                up += here * k * (w['y1'] - w['y0']) / tall; room = np.minimum(room, np.maximum(np.maximum(a - x, x - b), 0))
        g = h['ground']
        for o in g.get('openings', []): low = np.maximum(low, _spread(x, o['x'] - o['w'] / 2, o['x'] + o['w'] / 2) * (.5 if o['w'] > 3.2 else 1.))
        for s in g.get('shops', []):
            # Through the board of a shop only where there is no other way, through its letters never.
            wide = .5 * _spread(x, s['x0'] + .15, s['x1'] - .15, .05)
            for b in s.get('bars') or []: wide = np.where(np.abs(x - b) < .06, .35, wide)
            low = np.maximum(low, wide)
            for t in [*(s.get('fascia') or {}).get('signs', []), *(s.get('signs') or [])]: low = np.maximum(low, 1.4 * _spread(x, t['x0'], t['x1'], .3))
            for d in s.get('doors', []): low = np.maximum(low, _spread(x, d['x'] - d['w'] / 2, d['x'] + d['w'] / 2))
        for t in h.get('things', []):
            if t['kind'] in ('canopy', 'screen', 'mural', 'clock'): low = np.maximum(low, .5 * _spread(x, t['x'] - t['w'] / 2, t['x'] + t['w'] / 2))
        for u in h.get('uprights', []):
            near = np.abs(x - u['x']) <= max(u['w'] / 2, STEP); name[near & (up < .2)] = 'pilaster'
    cost = np.minimum(up, 1.2) + .8 * low + .25 * np.exp(-room / .35)
    for a, b in zip(front['houses'], front['houses'][1:]):
        i = int(round(b['x0'] / STEP))
        if 0 < i < len(x) and abs(a['x1'] - b['x0']) < .3: name[i] = 'joint'; cost[i] = min(cost[i], .1) - .35          # what is one window across a joint was measured wrong
    return cost, name


def pictured(photos, x, top):
    """The same from pictures laid flat, 0 to 1: (bgr, pixels a metre, x of its left edge, y of its upper edge, where it was taken from, how far away). A pier has no sills and no heads
    of windows; a course of stone runs on through all of it and does not count. Where the wall changes its colour from top to bottom two houses meet. Every picture speaks for
    the wall it stands before; a tree in one of them is somewhere else in the next."""
    total, weight, joint = np.zeros(len(x)), np.full(len(x), 1e-6), np.zeros(len(x))
    for pic, ppm, left, high, u, d in photos:
        k = 14. / ppm; im = cv2.resize(pic, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if abs(k - 1) > .01 else pic; foot = min(4.4, .4 * top); a, b = max(0, round((high - top + .4) * 14)), max(8, round((high - foot) * 14))
        lab = cv2.cvtColor(np.float32(im[a:b]) / 255, cv2.COLOR_BGR2LAB); g = cv2.GaussianBlur(lab[..., 0], (0, 0), .7); w = g.shape[1]; n = 7
        if w < 6 * n: continue
        gy, gx = (np.minimum(np.abs(cv2.Sobel(g, cv2.CV_32F, i, 1 - i)), 60) for i in (0, 1)); runs = np.sort(gy, axis=1)[:, w // 4][:, None]
        e = cv2.GaussianBlur(np.float32(np.maximum(gy - runs, 0).mean(axis=0) + .7 * gx.mean(axis=0))[None], (0, 0), 2.)[0]; wide = np.ones((1, 99), np.uint8); hi, lo = cv2.dilate(e[None], wide)[0], cv2.erode(e[None], wide)[0]
        mean = cv2.blur(lab, (n, 1)); far = np.zeros(w); far[n:-n] = ((np.abs(mean[:, 2 * n:] - mean[:, :-2 * n]) * np.float32([.5, 1, 1])).sum(axis=2) > 9).mean(axis=0)
        peak = ((far > .82) & (far >= cv2.dilate(np.float32(far)[None], np.ones((1, 15), np.uint8))[0] - 1e-6)).astype(np.float32); at = (x - left) * 14 - .5; near = np.clip(1.3 - np.abs(x - u) / max(4., d), 0, 1) * ((at > 0) & (at < w - 1))
        total += near * np.interp(at, np.arange(w), (e - lo) / np.maximum(hi - lo, .5)); joint += near * np.interp(at, np.arange(w), cv2.dilate(peak[None], np.ones((1, 7), np.uint8))[0]); weight += near
    cost = np.where(weight > .05, total / weight, .6); joint = joint / weight > .5; joint &= cost < .7; return cost - .3 * joint, np.where(joint, 'joint', 'pier').astype(object)


def pictures(q, shots, top, folder, most=26):
    """For `pictured`: a front of the bench laid flat from everywhere along it, small and quick. `folder` holds the panoramas."""
    a, along = np.array(q['a'], float), np.subtract(q['b'], q['a']); along = along / np.linalg.norm(along); normal = np.array([-along[1], along[0]]); L = q['length']; rows = []
    for s in shots:
        if s.get('unfitted') or 'lens' in s: continue
        v = np.array([s['x'], s['z']]) - a; u, d = float(v @ along), float(v @ normal + q.get('push', 0.))
        if 2.2 < d < 24 and -d < u < L + d: rows.append((u, d, s))
    pick = []
    for t in np.linspace(0, L, max(2, min(most // 2, round(L / 5) + 1))):
        near = sorted((r for r in rows if not any(r is p for p in pick)), key=lambda r: abs(r[0] - t) + abs(r[1] - 8) * .3)[:1]; runs = {r[2].get('run') for r in near}
        pick += near + sorted((r for r in rows if r[2].get('run') not in runs and not any(r is p for p in pick)), key=lambda r: abs(r[0] - t) + abs(r[1] - 8) * .3)[:1]
    for u, d, s in pick[:most]:
        im = cv2.imread(f"{folder}/{s['id']}.jpg", cv2.IMREAD_REDUCED_COLOR_4 | cv2.IMREAD_IGNORE_ORIENTATION)
        if im is None: continue
        x0, x1 = max(-1., u - 1.3 * d), min(L + 1., u + 1.3 * d); w, h = round((x1 - x0) * 14), round((top + .5) * 14)
        if w < 50: continue
        X, Y = np.meshgrid((np.arange(w) + .5) / 14 + x0 - u, top - (np.arange(h) + .5) / 14 - s['h']); A, B = X * along[0] - d * normal[0], X * along[1] - d * normal[1]; P, Q, R = (r[0] * A + r[1] * Y + r[2] * B for r in s['R']); H, W = im.shape[:2]
        yield cv2.remap(im, np.float32((.5 + np.arctan2(P, R) / (2 * np.pi)) * W - .5), np.float32((.5 + np.arctan2(Q, np.hypot(P, R)) / np.pi) * H - .5), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP), 14., x0, top, u, d


def cuts(length, front=None, photos=None, stands=(), top=None):
    """[(x, what stands there), …] without the two ends. `stands`: along the front and how far away, for every picture there is."""
    if length <= LONG: return []
    x = np.arange(0, length + STEP / 2, STEP); cost = np.zeros(len(x)); name = np.full(len(x), 'blank', object); top = top or (max(h['top'] for h in front['houses']) if front else 15.)
    if photos is not None: c, name = pictured(photos, x, top); cost += c * (.4 if front else 1.)
    if front: c, name = drawn(front, x); cost += c
    if not front and photos is None: raise ValueError('a drawing or a picture, one of them')
    # How well some picture sees each stretch: from one place about as far to both sides as the wall is away.
    near = np.array([[u, max(4., d)] for u, d in stands]) if len(stands) else None; n = len(x); best, back = np.full(n, np.inf), np.zeros(n, int); best[0] = 0.; lo, hi = round(5. / STEP), round(32. / STEP)
    for j in range(lo, n):
        if j != n - 1 and (x[j] < 5. or length - x[j] < 5.): continue
        i = np.arange(max(0, j - hi), j - lo + 1); l = x[j] - x[i]; mid = (x[j] + x[i]) / 2
        c = best[i] + .35 * ((l - BEST) / 6) ** 2 * (l > BEST) + .5 * ((BEST - l) / 5) ** 2 * (l < BEST) + .5 * np.maximum(0, l - MOST) + 1. * np.maximum(0, LEAST - l)
        if near is not None: c = c + .9 * np.clip((np.abs(mid[:, None] - near[None, :, 0]) / near[None, :, 1]).min(axis=1) - .4, 0, 1.5)
        k = int(c.argmin()); best[j] = c[k] + (2.2 * cost[j] if j != n - 1 else 0.); back[j] = i[k]
    out, j = [], n - 1
    while back[j] > 0 and np.isfinite(best[n - 1]): j = back[j]; out.append((round(float(x[j]), 2), str(name[j]) if cost[j] < .45 else 'through'))
    return out[::-1]


def sections(length, front=None, photos=None, stands=(), top=None):
    """[(x0, x1), …] from the left end to the right; one for a front that is short enough."""
    at = [0., *(x for x, _ in cuts(length, front, photos, stands, top)), length]; return list(zip(at, at[1:]))


def stands(q, shots):
    """Where the pictures stand before a front of the bench: metres along it, metres away. As the baker chooses them: nothing nearer than 2.2 metres, further than 24, or past the ends."""
    a, along = np.array(q['a'], float), np.subtract(q['b'], q['a']); along = along / np.linalg.norm(along); out = []
    for s in shots:
        if s.get('unfitted') or s.get('front', q.get('key')) != q.get('key'): continue
        v = np.array([s['x'], s['z']]) - a; u, d = float(v @ along), float(v @ [-along[1], along[0]] + q.get('push', 0.))
        if 2.2 < d < 24 and -6 < u < q['length'] + 6: out.append((round(u, 2), round(d, 2)))
    return out


def bench(q, x0, x1):
    """A stretch of a front as a front of the bench of its own."""
    a, along = np.array(q['a'], float), np.subtract(q['b'], q['a']); along = along / np.linalg.norm(along); return dict(q, a=(a + along * x0).tolist(), b=(a + along * x1).tolist(), length=x1 - x0)


def part(front, x0, x1):
    """The drawing from x0 to x1, counted from x0. What the ends go through is no window any more but a dark field, so that nobody looks for its edges."""
    out = {k: v for k, v in front.items() if k != 'houses'}; out.update(length=x1 - x0, houses=[], part=True)
    def move(o, *names): o.update({n: round(o[n] - x0, 4) for n in names if o.get(n) is not None}); return o
    def clip(o, a='x0', b='x1'): o[a], o[b] = round(max(o.get(a, x0), x0) - x0, 4), round(min(o.get(b, x1), x1) - x0, 4); return o
    def opening(o):
        a, b = max(x0, o['x'] - o['w'] / 2), min(x1, o['x'] + o['w'] / 2)
        if b - a < .06: return None
        if b - a > o['w'] - .02: return move(o, 'x')
        return dict(kind='blind', x=round((a + b) / 2 - x0, 4), w=round(b - a, 4), y0=o['y0'], y1=o['y1'], colour='#37424b')
    for h in front['houses']:
        if min(h['x1'], x1) - max(h['x0'], x0) < .05: continue
        h = clip(copy.deepcopy(h)); g = h['ground']; inside = lambda o: x0 < o['x'] < x1
        for s in h['storeys']: s['windows'] = [w for w in map(opening, s['windows']) if w]
        if 'openings' in g: g['openings'] = [w for w in map(opening, g['openings']) if w]
        shops = []
        for s in g.get('shops', []):
            if min(s['x1'], x1) - max(s['x0'], x0) < .1: continue
            s = clip(s); s['doors'] = [move(d, 'x') for d in s.get('doors', []) if inside(d)]
            if s.get('awning') and min(s['awning']['x1'], x1) - max(s['awning']['x0'], x0) > .1: clip(s['awning'])
            else: s.pop('awning', None)
            shops.append(s)
        if 'shops' in g: g['shops'] = shops
        for n in ('uprights', 'things'):
            if h.get(n): h[n] = [move(o, 'x') for o in h[n] if inside(o)]
        for n in ('bands', 'recesses'):
            if h.get(n): h[n] = [clip(o) if 'x0' in o or 'x1' in o else o for o in h[n] if min(o.get('x1', x1), x1) - max(o.get('x0', x0), x0) > .05]
        out['houses'].append(h)
    # The ends are exact, whatever a house beside them was rounded to.
    out['houses'][0]['x0'], out['houses'][-1]['x1'] = 0., x1 - x0; return out
