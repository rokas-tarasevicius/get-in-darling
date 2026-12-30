"""A long front, section by section (`tools/streets/hand/long.py` says where it is cut). Each section is laid flat and fitted for itself on the pictures that stand before it, with everything
`bake.py` knows. Then all of them go on one drawing: neighbours meet at the cut to a few centimetres, one light and one curve of colour runs through the whole front, and every
section is judged by itself: a good one is worn, a bad one stays drawn.

The report of the front has `sections`, its patches say to which one they belong, and every section keeps a report and pictures of its own in s0, s1, … beside it."""
import shutil
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

import align
import bake
from bench import axes, cameras, key, picture, read, signature, skin_key, write
from colour import curve, lit
from long import LONG, bench, cuts, part, stands
from masks import foliage
from pieces import above, limit_cm
from proof import beyond, elevation, font
from surface import raster
from views import OVER, SIDE, Frame

EDGE = 1.5                                 # metres of its neighbours every section sees, so that both know the wall at the cut
BEND, LIFT = .45, .3                       # further apart than this, along and up, nothing is bent: one of the two is in the wrong place, or the drawing is
MOST = 10                                  # patches on one stretch of wall (src/view/city/build/worn.ts)
WIDE = 2032                                # pixels of a page (codec.INNER)
BUSY = .1                                  # of it has strong edges where there are windows; bare brick and stone have a third of that
DOUBT = 4.5                                # a section the machine's doubts weigh more against is proposed to stay drawn (opinion.py)


def load(p):
    try: return read(p)
    except (OSError, ValueError): return None


class Lean:
    """A plan that is moved a little at its two ends, so that it meets the plans beside it."""
    def __init__(self, plan, x0, x1): self.plan, self.x0, self.x1, self.left, self.right = plan, float(x0), float(x1), [0., 0.], [0., 0.]
    def at(self, x, y):
        u, v = self.plan.at(x, y); k = np.clip((x - self.x0) / (self.x1 - self.x0), 0, 1); return u + self.left[0] * (1 - k) + self.right[0] * k, v + self.left[1] * (1 - k) + self.right[1] * k
    def shift(self): return self.plan.shift()


class Section:
    def __init__(self, n, front, q, x0, x1):
        L = front['length']; self.n, self.x0, self.x1 = n, float(x0), float(x1); self.a = float(max(0., np.floor((x0 - EDGE) * 4) / 4)) if x0 > 0 else 0.; self.b = float(min(L, np.ceil((x1 + EDGE) * 4) / 4)) if x1 < L else L
        self.front = part(front, self.a, self.b); self.q = bench(q, self.a, self.b); self.got = None; self.tried = []; self.common = None; self.now = 0

    def reach(self, shots):
        # Few pictures of today, or none within the width of an ordinary street: from further away, then older ones. (Those say nothing about the shops, see `steps`.)
        x = [(axes(self.q, s), s) for s in shots if s.get('by') and not s.get('unfitted') and s.get('front', self.q.get('key')) == self.q.get('key') and picture(s).is_file()]; M = self.b - self.a; new = self.q.get('since', '2024-01')
        near = lambda far, since: sum(2.2 < d < far and -.8 * d < u < M + .8 * d and s['day'] >= since for (_, _, u, d), s in x)
        if near(24, new) < 2: self.q['far'] = max(42, self.q.get('far', 0))          # the search has found some of them from the other side of a square
        if near(self.q.get('far', 24), new) < 2: self.q['since'] = '2015-01'

    def settle(self, shots, top):
        self.reach(shots)
        def lay(front, views, found, flat, ppm, top): self.tried, self.common = bake.tries(front, views, found, flat, ppm, top); return self.tried[0][2], {}
        self.got = bake.settle(self.front, self.q, shots, top, lay=lay)
        if self.got: self.ppm, self.views, _, _, self.mark, self.flat = self.got; self.front['seen'] = min(self.front['seen'], max(v.shot['day'][:7] for v in self.views))

    def meets(self, plan, other, plan_, x, top):
        """How far to the right and up the section on the right has the same spot of the wall, asked of the pictures both of them look at. None when there is none."""
        y = np.linspace(min(3.2, .4 * top), top - .6, 7, dtype=np.float32); out, w = [], []; f, g = Frame(self.q, top, self.ppm, plan), Frame(other.q, top, other.ppm, plan_)
        for v in self.views:
            for t in other.views:
                if v.shot is not t.shot: continue
                a, b = f.metres(v, np.full_like(y, x - self.a), y), g.metres(t, np.full_like(y, x - other.a), y); out.append((float(np.median(b[0] + other.a - a[0] - self.a)), float(np.median(b[1] - a[1])))); w.append(1 / (1 + abs(v.x + self.a - x) / v.d))
        if not out: return None
        o, w = np.array(out), np.array(w); mid = []
        for k in (0, 1): i = np.argsort(o[:, k]); c = np.cumsum(w[i]); mid.append(float(o[i[np.searchsorted(c, c[-1] / 2)], k]))
        return mid

    def seen(self, plan, top):
        y1 = top + OVER; j = align.judge(self.front, self.common, self.ppm, SIDE, y1, plan); best = self.tried[self.now]; rest = [t[0] for i, t in enumerate(self.tried) if i != self.now and abs(t[1] - best[1]) > .5]
        return dict(j, panes=bake.doubts.places(self.front, self.common, self.ppm, SIDE, y1, plan), bench=round(float(np.median([best[1] + v.off[0] for v in self.views])), 2), lead=round(best[0] - max(rest), 3) if rest else 1.)


    def busy(self, front, top):
        """How much of the wall above the ground floor has edges as windows have them, whatever the drawing says."""
        p, high = self.ppm, max(h['top'] for h in front['houses'] if h['x1'] > self.x0 and h['x0'] < self.x1); u, _ = self.plan.at(np.float32([self.x0 - self.a, self.x1 - self.a]), np.float32([6., 6.])); a, b = (max(0, round((v + SIDE) * p)) for v in u); wall = self.common[max(0, round((top + OVER - high + .5) * p)):max(0, round((top + OVER - self.front['split'] - .4) * p)), a:b]
        if wall.size < 1200: return 0.
        gx, gy = align.gradients(wall); return round(float((np.maximum(gx, gy) > 60).mean()), 3)


def apart(e): return .5 if e is None else .22 * min(1., abs(e[0]) / .7) + .22 * min(1., abs(e[1]) / .35)


def agree(secs, top):
    """Which of its possible places every section takes: beginning with the surest one, each neighbour the one that looks right and lies right. A row of equal windows looks right in several
    places; only one of them goes on from the wall beside it."""
    have = [s for s in secs if s.got]
    if not have: return
    first = max(have, key=lambda s: s.tried[0][0]); done = [first]
    for way in (range(first.n + 1, len(secs)), range(first.n - 1, -1, -1)):
        last = first
        for n in way:
            s = secs[n]
            if not s.got: continue
            if abs(s.n - last.n) == 1:
                x = max(s.x0, last.x0); plan = last.tried[last.now][2]
                def off(t): e = last.meets(plan, s, t[2], x, top) if s.n > last.n else s.meets(t[2], last, plan, x, top); return e if e is None or s.n > last.n else [-e[0], -e[1]]
                gaps = [off(t) for t in s.tried]
                if gaps[0] is not None and min(abs(g[0]) for g in gaps) > .3:
                    # None of its own places goes on from the wall beside it: what would it look like if it did?
                    t = s.tried[0]; dx, dy = t[2].fit.dx - gaps[0][0], t[2].fit.dy - gaps[0][1]
                    if abs(dx) < SIDE - .3 and abs(dy) < OVER - .3:
                        near = bake.places(s.front, s.views, s.ppm, top, at=[(dx, dy)])
                        if near: more, _ = bake.tries(s.front, s.views, near, s.flat, s.ppm, top); s.tried += more; gaps += [off(t) for t in more]
                s.now = max(range(len(s.tried)), key=lambda i: s.tried[i][0] - apart(gaps[i]))
            last = s; done.append(s)


def lean(secs, top):
    """Neighbours that are a little apart meet in the middle, nearer to the one that fits its drawing better. Returns the gap at each cut, along and up, before that."""
    gaps = []
    for s in secs:
        if s.got: s.plan = Lean(s.tried[s.now][2], s.x0 - s.a, s.x1 - s.a); j = s.tried[s.now][3]; s.weight = .05 + (j['within10'] / j['tested'] if j['tested'] else 0.)
    for s, t in zip(secs, secs[1:]):
        e = s.meets(s.plan, t, t.plan, s.x1, top) if s.got and t.got else None; gaps.append(None if e is None else [round(v, 3) for v in e])
        if e is None: continue
        k = t.weight / (s.weight + t.weight)
        for i, most in ((0, BEND), (1, LIFT)):
            if abs(e[0]) < BEND and abs(e[1]) < LIFT: s.plan.right[i] += float(k * e[i]); t.plan.left[i] -= float((1 - k) * e[i])
    return gaps


def light(secs, tops):
    """One light for the whole front: how much brighter each section has to be at its left end and at its right so that the wall goes on over the cuts. `tops`: the floors above of every
    section, still in the light of their own photographs."""
    n = len(secs); rows, want = [], []; joined = []
    def say(w, value, **k): r = np.zeros(2 * n + 1); [r.__setitem__(int(i[1:]), v) for i, v in k.items()]; rows.append(r * w); want.append(np.asarray(value, float) * w)
    for i in range(n): say(1., [0, 0, 0], **{f'g{2 * i}': 1, f'g{2 * i + 1}': -1}); say(.12, [0, 0, 0], **{f'g{2 * i}': 1}); say(.12, [0, 0, 0], **{f'g{2 * i + 1}': 1})
    for i, t in enumerate(tops):
        # A section that hangs on to no other has only its drawing to say how bright it is; `k` is what all of them are off by, and the curve sees to that.
        if not t: continue
        m = t[1] & (t[0].paint.min(axis=2) > 0) & (t[0].pic.max(axis=2) < 246)
        if m.sum() > 2 * t[0].ppm ** 2: c = float(np.clip(np.median(np.log(t[0].paint[m].astype(np.float32).mean(axis=1) + 4) - np.log(t[0].pic[m].mean(axis=1) + 4)), -1.2, 1.2)); say(.5, [c] * 3, **{f'g{2 * i}': .5, f'g{2 * i + 1}': .5, f'k{2 * n}': 1})
    for i in range(n - 1):
        if not tops[i] or not tops[i + 1]: joined.append(None); continue
        (A, ka), (B, kb) = tops[i], tops[i + 1]; s, t = secs[i], secs[i + 1]; U = A.ppm; x0, x1 = max(s.a, t.a), min(s.b, t.b); a, b = round((x0 - s.a) * U), round((x0 - t.a) * U); w = min(round((x1 - x0) * U), A.shape[1] - a, B.shape[1] - b)
        m = ka[:, a:a + w] & kb[:, b:b + w] & (A.paint[:, a:a + w].min(axis=2) > 0)
        if m.sum() < .3 * U * U: joined.append(None); continue
        # The same bricks differ by the same amount everywhere. A tree before one of the two, or two different stretches of wall, do not, and say little about the light.
        e = np.log(A.pic[:, a:a + w][m] + 4) - np.log(B.pic[:, b:b + w][m] + 4); d = np.median(e, axis=0); loose = float(np.median(abs(e - d))); sure = float(np.clip((.42 - loose) / .2, .03, 1)) * (1. if min(s.mark, t.mark) >= .2 else .3)
        d = np.clip(d.mean(), -.8, .8) + np.clip(d - d.mean(), -.15, .15) * (sure > .5); joined.append([*(round(float(v), 3) for v in d), round(sure, 2)]); say(4. * sure, d, **{f'g{2 * i + 2}': 1, f'g{2 * i + 1}': -1})
    g = np.linalg.lstsq(np.array(rows), np.array(want), rcond=None)[0]; return np.clip(g[:-1].reshape(n, 2, 3), -.9, .9), joined


def measured_wrong(r, s):
    """Whether it is the drawing's fault that a section does not fit: the photographs are there, sharp, agree with each other and are not hidden, but the windows are somewhere else."""
    way = (r.get('left') or {}).get('up', 0.); none, every, col, row = (r.get('panes') or (0, 0, 1., 1.)); fine = r.get('views', 0) >= 2 and r.get('sharp', 0) >= 26 and way < .22 and s.got
    if not fine: return ''
    if 'windows that are not drawn' in r['failed']: return 'windows that are not drawn'
    if r['mark'] < .27: return 'looks like something else'
    if every >= 4 and none > .4 * every: return f'{none} of {every} windows are somewhere else'
    if r['errorCm'] is not None and r['errorCm'] > r['limitCm'] and r['support'] >= 6: return f"windows {r['errorCm']:.0f} cm off"
    return ''


def split_up(front, q, shots, **more):
    at = cuts(front['length'], front, stands=stands(q, shots)); ends = [0., *(x for x, _ in at), front['length']]; return at, [Section(n, dict(front, **more), q, a, b) for n, (a, b) in enumerate(zip(ends, ends[1:]))]


def wanted(front, q, shots):
    """The pictures a front will be baked from."""
    if front['length'] <= LONG: return [str(s['id']) for s in cameras(q, shots)]
    out = {}
    for s in split_up(front, q, shots)[1]: s.reach(shots); out.update({str(c['id']): 1 for c in cameras(s.q, shots) if 'id' in c and 'file' not in c})
    return list(out)


def capture(name, front, q, shots, folder, upper=40, ground=80, avoid=()):
    """Like `bake.capture`. Nothing when the front has no place to be cut."""
    L, top = front['length'], max(h['top'] for h in front['houses']); at, secs = split_up(front, q, shots, high=top, split=above(front, top), limit=limit_cm(front))
    if top < 2 or not at: return None
    folder = Path(folder); folder.mkdir(parents=True, exist_ok=True); [shutil.rmtree(p, ignore_errors=True) for p in folder.glob('s[0-9]*') if p.is_dir()]
    r = dict(v=bake.VERSION, key=key(front), tile=q['tile'], street=name, side=q['side'], s=q['s'], length=L, top=top, revision=signature(front), of=skin_key(front), errorCm=None, limitCm=limit_cm(front), real=0., failed=[], flags=[], patches=[], sources=[], sections=[])
    for s in secs: s.settle(shots, top)
    if not any(s.got for s in secs): r['failed'].append('no picture'); return r
    agree(secs, top); gaps = lean(secs, top)
    # One sharpness for the whole front, or its sections could not lie on one picture. A very long one gets a little less: it must not take more pages than the game can hold.
    eff = float(np.median([max(v.res * v.d ** 2 / (v.d ** 2 + (v.x - (s.b - s.a) / 2) ** 2) for v in s.views) for s in secs if s.got])); G = int(min(ground, max(40 if ground > 48 else 32, round(eff * 1.25 / 4) * 4), 4 * WIDE // L // 4 * 4)); U = int(min(upper, max(24, round(eff * 1.15 / 4) * 4), 3 * WIDE // L // 4 * 4)); G = max(G, U)
    work, tops, out = [], [], []
    for s in secs:
        if not s.got or s.mark < .2: work.append(None); tops.append(None); continue          # nothing will mend a wrong drawing: `glance`
        w = bake.steps(name, s.front, s.q, shots, folder / f's{s.n}', upper, ground, got=(s.ppm, s.views, s.plan, s.seen(s.plan, top), s.mark, s.flat), ppms=(U, G), avoid=avoid)
        try: tops.append(next(w)); work.append(w); tops[-1][0].pictures.clear()
        except StopIteration as end: tops.append(None); work.append(None)
    ramps, joined = light(secs, tops); W, H = round(L * U), round(top * U); pic, keep = np.zeros((H, W, 3), np.uint8), np.zeros((H, W), bool)
    for s, t, g in zip(secs, tops, ramps):
        if t and s.mark > .2: a, b = round(s.x0 * U), min(W, round(s.x1 * U)); o = a - round(s.a * U); n = min(b - a, t[0].shape[1] - o); pic[:, a:a + n], keep[:, a:a + n] = lit(t[0].pic, t[0].x, dict(ramp=g))[:, o:o + n], t[1][:, o:o + n]
    x, y, _, _, paint = raster(front, U, 0., top); tone = curve(pic, keep, front, x, y, paint); r['tone'] = tone
    for s, w, t, g in zip(secs, work, tops, ramps):
        if not w: out.append(glance(s, name, top) if s.got and s.mark < .2 else None); continue
        try: w.send(dict(tone, ramp=np.round(g, 4).tolist())); raise RuntimeError('a section that does not end')
        except StopIteration as end: out.append(end.value)
    return whole(front, q, r, secs, out, gaps, joined, folder, U, G, at)


def glance(s, name, top):
    """What is said of a section whose drawing does not look like its photographs, without the long way there. Like `bake.steps`."""
    M = s.b - s.a; eff = [v.res * v.d ** 2 / (v.d ** 2 + (v.x - M / 2) ** 2) for v in s.views]; v = s.views[int(np.argmax(eff))]; p = s.ppm; wall = s.common[round((top + OVER - top) * p):round((top + OVER - s.front['split']) * p), round(SIDE * p):round((SIDE + M) * p)]; up = float(foliage(wall, p).mean()) if wall.size else 0.
    r = dict(s.seen(s.plan, top), v=bake.VERSION, street=name, length=M, top=top, mark=round(s.mark, 3), failed=[*(['too far away'] if max(eff) < 13 else []), 'does not look like it'], flags=[], patches=[], sources=[], real=0., hole=0., sun=0., sharp=round(max(eff), 1), views=len(s.views), primary=v.shot['id'], limitCm=s.front['limit'], left=dict(up=round(up, 3)))
    return r, {}, (Frame(s.q, top, p, s.plan), v)


def whole(front, q, r, secs, out, gaps, joined, folder, U, G, at):
    """All sections on one picture, one report and one sheet."""
    L, top = front['length'], r['top']; size = {}; soft = .12; full = {}
    for layer, g in (('upper', U), ('ground', G)):
        have = [(s, o[1][layer]) for s, o in zip(secs, out) if o and layer in o[1]]
        if not have: continue
        big = np.full((max(i.shape[0] for _, i in have), round(L * g), 3), 128, np.float32); W = big.shape[1]; end = None
        for s, im in have:
            # A hand's breadth over the cut both are mixed: they lie on each other there.
            o = round(s.a * g); a, b = round(s.x0 * g), min(W, round(s.x1 * g)); k = round(soft * g) if end == a else 0; a0, b0 = max(o, a - k), min(W, o + im.shape[1], b + round(soft * g)); new = im[:, a0 - o:b0 - o].astype(np.float32); w = np.ones(b0 - a0, np.float32)
            if k: w[:a - a0 + k] = (np.arange(a - a0 + k) + .5) / (a - a0 + k)
            z = np.s_[:im.shape[0], a0:b0]; big[z] = big[z] * (1 - w[None, :, None]) + new * w[None, :, None]; end = b
        full[layer] = np.uint8(np.clip(big, 0, 255)); size[layer] = W; cv2.imwrite(str(folder / (layer + '.jpg')), full[layer], [cv2.IMWRITE_JPEG_QUALITY, 95, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    x, y, _, _, paint = raster(front, U, 0., top); views = {}
    for s, o in zip(secs, out):
        kind = {x_: k for x_, k in at}; one = dict(x0=s.x0, x1=round(s.x1, 3), ends=[kind.get(s.x0, 'end'), kind.get(s.x1, 'end')], failed=['no picture'], flags=[], mark=0., errorCm=None, real=0.); r['sections'].append(one)
        if not o: continue
        t = o[0]; one.update({k: t.get(k) for k in ('failed', 'flags', 'mark', 'lead', 'errorCm', 'real', 'left', 'sun', 'sharp', 'views', 'hole', 'support', 'tested', 'within10', 'within15', 'panes', 'bench', 'primary')}); one['off'] = [round(v, 3) for v in (*s.plan.left, *s.plan.right)]
        one['busy'] = s.busy(front, top)
        if one['busy'] > BUSY and drawn(front, s.x0, s.x1) < .04: t['failed'].append('windows that are not drawn')
        if why := measured_wrong(t, s): one['wrong'] = why
        own = [dict(p, box=[max(p['box'][0], round((s.x0 - s.a) * p['ppm'])), p['box'][1], min(p['box'][2], round((s.x1 - s.a) * p['ppm'])), p['box'][3]]) for p in t['patches']]; write(folder / f's{s.n}' / 'report.json', dict(t, section=s.n, patches=[p for p in own if p['box'][2] - p['box'][0] > .3 * p['ppm']])); write(folder / f's{s.n}' / 'front.json', s.front); n = 0
        for p in t['patches']:
            g = p['ppm']; o_ = round(s.a * g); a, b = max(p['box'][0] + o_, round(s.x0 * g)), min(p['box'][2] + o_, round(s.x1 * g), size[p['layer']])
            if b - a > .3 * g and not t['failed']: r['patches'].append(dict(p, box=[a, p['box'][1], b, p['box'][3]], section=s.n, main=p['layer'] == 'upper' and n == 0))
            n += p['layer'] == 'upper'
        # How much brighter the bare wall at both ends would have to be to be the drawing's: for the day when the section beside it stays drawn.
        if 'upper' in full:
            meet = []
            for a, b in ((s.x0, s.x0 + 1.6), (s.x1 - 1.6, s.x1)):
                c = np.s_[:full['upper'].shape[0], max(0, round(a * U)):round(b * U)]; m = (paint[c].min(axis=2) > 0) & (full['upper'][c].max(axis=2) < 250); meet.append(np.round(np.clip(np.log((np.median(paint[c][m].astype(float), axis=0) + 4) / (np.median(full['upper'][c][m].astype(float), axis=0) + 4)), -.3, .3), 3).tolist() if m.sum() > .2 * U * U else [0., 0., 0.])
            one['meet'] = meet
        for v in t['sources']: w = views.setdefault(v['id'], dict(v, pixels=0)); w['pixels'] += v['pixels']
    r['gaps'], r['joined'] = gaps, joined; r['sources'] = list(views.values()); good = [s for s in r['sections'] if not s['failed']]; wide = lambda l: sum(s['x1'] - s['x0'] for s in l); mean = lambda k, d: round(float(sum((s.get(k) or d) * (s['x1'] - s['x0']) for s in good) / wide(good)), 3) if good else d
    worst = max(good, key=lambda s: s['x1'] - s['x0'], default={}); e = [s['errorCm'] for s in good if s['errorCm'] is not None]
    r.update(errorCm=round(float(np.median(e)), 1) if e else None, mark=mean('mark', 0.), lead=mean('lead', 0.), sun=mean('sun', 0.), sharp=mean('sharp', 0.), hole=round(sum(s.get('hole') or 0. for s in good), 2), views=min((s['views'] for s in good), default=0), bench=worst.get('bench', 0.), primary=worst.get('primary'), shift=[0., 0.], left={})
    for k in ('support', 'tested', 'within10', 'within15'): r[k] = sum(s.get(k) or 0 for s in good)
    r['real'] = round(sum(s['real'] * (s['x1'] - s['x0']) for s in good) / L, 3); names = [f for s in good for f in s['flags'] if not f.startswith('moved')]; r['flags'] = sorted(set(names), key=lambda f: -names.count(f)); r['again'] = [[s['x0'], s['x1'], s['wrong']] for s in r['sections'] if s.get('wrong')]
    if not good: r['failed'].append(next((f for s in r['sections'] for f in s['failed']), 'hidden'))
    elif wide(good) < .5 * L: r['flags'].insert(0, 'less than half')
    sheet(front, r, secs, out, full, folder / 'look.jpg'); return r


def sheet(front, r, secs, out, full, target):
    """What an inspector sees: above the photographs, each before its own section, below the skin over the drawing. The cuts are numbered; red ones begin a section that stays drawn."""
    top, L = r['top'], front['length']; ppm = min(34, 1590 / (L + 2), 560 / (top + 1.5)); W, H = round((L + 2) * ppm), round((top + 1.5) * ppm); photo = np.full((H, W, 3), 40, np.uint8)
    for s, o in zip(secs, out):
        if not o or not o[2]: continue
        frame, view = o[2]; a, b = round((s.x0 + 1) * ppm) if s.x0 > 0 else 0, round((s.x1 + 1) * ppm) if s.x1 < L else W; x = (np.arange(a, b, dtype=np.float32)[None] + .5) / ppm - 1 - s.a; y = top + 1 - (np.arange(H, dtype=np.float32)[:, None] + .5) / ppm; photo[:, a:b] = frame.picture(view, x, y)[0]
    photo = Image.fromarray(np.ascontiguousarray(photo[..., ::-1])); skin = elevation(front, ppm).convert('RGB')
    for p in sorted(r['patches'], key=lambda p: p['layer'] != 'ground', reverse=True):
        l, t, a, b = p['box']; k = ppm / p['ppm']; im = Image.fromarray(np.ascontiguousarray(full[p['layer']][t:b, l:a, ::-1])); skin.paste(im.resize((max(1, round(a * k) - round(l * k)), max(1, round((b - t) * k))), Image.Resampling.LANCZOS), (round(l * k), round((top - p['y1']) * ppm + t * k)))
    beyond(skin, front, top, ppm); g = ImageDraw.Draw(skin)
    for house in front['houses']:
        for s in house['storeys']:
            for w in s['windows']:
                a, c, d, e = (w['x'] - w['w'] / 2) * ppm, (w['x'] + w['w'] / 2) * ppm, (top - w['y1']) * ppm, (top - w['y0']) * ppm
                for u, v, i, j in ((a, d, 1, 1), (c, d, -1, 1), (a, e, 1, -1), (c, e, -1, -1)): g.line([(u + 3 * i, v), (u, v), (u, v + 3 * j)], fill='#00e5ff', width=1)
    for m in range(1, int(L) + 1): g.line([(m * ppm, skin.height - (11 if m % 5 == 0 else 5)), (m * ppm, skin.height)], fill='#ffd84a', width=2 if m % 5 == 0 else 1)
    for m in range(1, int(top) + 1): g.line([(0, skin.height - m * ppm), (11 if m % 5 == 0 else 5, skin.height - m * ppm)], fill='#ffd84a', width=2 if m % 5 == 0 else 1)
    pic = Image.new('RGB', (W, H + 20 + skin.height), '#22282a'); pic.paste(photo, (0, 0)); pic.paste(skin, (round(ppm), H + 20)); g = ImageDraw.Draw(pic)
    for a in (0, L):
        for t in (0, H - 9): g.line([((a + 1) * ppm, t), ((a + 1) * ppm, t + 9)], fill='#ff2a1a', width=2)
    for n, s in enumerate(r['sections']):
        x, bad = (s['x0'] + 1) * ppm, bool(s['failed']); col = '#ff5a3c' if bad else '#7dff9a'
        if n: g.line([(x, H - 8), (x, H + 20)], fill='#ff00ff', width=2)
        words = [*s['failed'][:1], *(['measured wrong'] if s.get('wrong') else []), *s['flags'][:3]]; size = (s['x1'] - s['x0']) * ppm; text = f"{n + 1}  {s['mark']:.2f}  {'?' if s['errorCm'] is None else round(s['errorCm'])} cm  {', '.join(words)}"; g.text((x + 5, H + 2), text[:max(3, int(size / 6.2))], font=font(12, True), fill=col)
    pic.save(target, quality=90)


def worn(r, vote):
    """What is worn of a long front after everybody has judged: no section somebody turned down (`without`, counted from 1), and neighbours joined, because only MOST patches lie on
    one stretch of wall. Also where a section ends beside a drawn one: there its light goes over into the drawing's."""
    if not r.get('sections'): return r['patches']
    out = set(vote.get('without') or []); bad = {i for i, s in enumerate(r['sections']) if s['failed'] or i + 1 in out}; P = [dict(p, box=list(p['box'])) for p in r['patches'] if p['section'] not in bad and not (vote['verdict'] == 'upper' and p['layer'] == 'ground')]; L = r['length']
    def join(layer, limit):
        l = sorted((p for p in P if p['layer'] == layer and (layer == 'ground' or p['main'])), key=lambda p: p['box'][0])
        for a, b in zip(l, l[1:]):
            g = a['ppm']
            if abs(a['box'][2] - b['box'][0]) < 2 and abs(a['box'][3] - b['box'][3]) <= limit * g and abs(a['box'][1] - b['box'][1]) <= max(.5, limit) * g:
                w, v = (p['box'][2] - p['box'][0] for p in (a, b)); a['real'] = round((a['real'] * w + b['real'] * v) / (w + v), 4); a['box'] = [a['box'][0], max(a['box'][1], b['box'][1]), b['box'][2], min(a['box'][3], b['box'][3])]; P.remove(b); return True
        return False
    count = lambda: sum(-(-(p['box'][2] - p['box'][0]) // WIDE) * -(-(p['box'][3] - p['box'][1]) // WIDE) for p in P); limit = .35
    for layer in ('upper', 'ground'):
        while join(layer, .35): pass
    while count() > MOST and limit < 7:
        if not join('ground', limit) and not join('upper', .5 * limit): limit += .3
    while count() > MOST: P.remove(min(P, key=lambda p: (p.get('main', False), (p['box'][2] - p['box'][0]) * (p['box'][3] - p['box'][1]) / p['ppm'] ** 2)))
    # Metres and light at the ends that meet the drawing.
    fades = [(s['x0'], 1, s['meet'][0]) for i, s in enumerate(r['sections']) if i not in bad and i and i - 1 in bad and s.get('meet')] + [(s['x1'], -1, s['meet'][1]) for i, s in enumerate(r['sections']) if i not in bad and i + 1 in bad and s.get('meet')]
    for p in P: p['fades'] = [f for f in fades if p['box'][0] / p['ppm'] - .2 < f[0] < p['box'][2] / p['ppm'] + .2]
    return P


def faded(im, box, ppm, fades, reach=3.):
    """A piece of a long front as it is worn: within some metres of a section that stays drawn its light becomes the drawing's."""
    if not fades: return im
    x = (box[0] + np.arange(im.width) + .5) / ppm; v = np.zeros((im.width, 3), np.float32)
    for at, way, by in fades: k = np.clip(1 - (x - at) * way / reach, 0, 1) * ((x - at) * way > -.2); v += (k * k * (3 - 2 * k))[:, None] * np.float32(by)
    return Image.fromarray(np.uint8(np.clip(np.asarray(im).astype(np.float32) * np.exp(v)[None], 0, 255)))


def drawn(front, x0, x1):
    """The share of windows in the wall above the ground floor, as it is drawn."""
    n = lambda a, b: max(0., min(b, x1) - max(a, x0)); wall = sum(n(h['x0'], h['x1']) * max(0., h['top'] - (h['ground'].get('top') or 4.)) for h in front['houses'])
    return sum(n(w['x'] - w['w'] / 2, w['x'] + w['w'] / 2) * (w['y1'] - w['y0']) for h in front['houses'] for s in h['storeys'] for w in s['windows']) / max(1., wall)


def stamp(d, r):
    """The sections of a front carry the mark of its baking, so that the machine's eye knows what it has seen."""
    for n, s in enumerate(r.get('sections') or []):
        p = Path(d) / f's{n}' / 'report.json'
        if p.exists(): write(p, dict(read(p), at=r['at']))


def eyes(d, r):
    """What the eye wrote (eye.py), as soon as it has seen every section."""
    for n, s in enumerate(r['sections']):
        if s['failed']: continue
        e = load(d / f's{n}' / 'eye.json')
        if not e or e.get('at') != r['at']: return None
    return dict(at=r['at'])


def opinion(d, r, think):
    """The machine's doubts about a long front (opinion.py), section by section, and which of them it would leave drawn."""
    from opinion import CHECKS
    say, out, weight, clean = [], [], [], []
    for n, s in enumerate(r['sections'], 1):
        if s['failed']: continue
        p = d / f's{n - 1}'; o = None
        if not isinstance(x := think((p, load(p / 'front.json'))), str): o = load(p / 'opinion.json')
        if not o or o.get('at') != r['at']: return f'{d.parent.name}/{d.name}: section {n}: {x!r}'[:200]
        bad = o['weight'] > DOUBT or bool(s.get('wrong')); clean.append(o['clean']); s = s['x1'] - s['x0']; weight.append((s, 0. if bad else o['weight']))
        if bad: out.append(n)
        if o['doubts']: say.append((-o['weight'], f"{n}: {', '.join(o['doubts'][:2])}"))
    if len(out) == len(weight): out = []
    o = dict(doubts=[*([f"without {' '.join(map(str, out))} ?"] if out else []), *(t for _, t in sorted(say)[:6])], without=out, weight=round(sum(s * w for s, w in weight) / max(1e-6, sum(s for s, _ in weight)) + .6 * len(out), 1), trim=None, stops=[], clean=all(clean) and bool(clean))
    write(d / 'opinion.json', dict(o, at=r['at'], c=CHECKS)); return o['clean']
