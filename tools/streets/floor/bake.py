"""One section of a street of real road, from panoramas to blocks in the store.   python tools/streets/floor/bake.py <street>[@section] …"""
import json
import math
import os
import shutil
import sys
import time

import cv2
import numpy as np

import choose
import flat
import kerb
import light
import paint
import tie
import trust
from city import BLOCK, LOW, OUT, PPM, Patch, print_of, write
from street import SCRATCH, Alone, lay, low

VERSION = 7; STORE = OUT / 'store'; SIZE, PAD = 504, 90
_open = {}


def say(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)


def _low(job):
    name, shot, fit, grid, centre = job; cv2.setNumThreads(1); corner, v, d = low(np.load(SCRATCH / name / (shot['id'] + '.npy')), fit, grid, centre); f = np.array(shot['R'])[2]
    return light.Low(corner, v, d, centre + fit[:2], math.atan2(f[0], -f[2]), shot['run'])


class Sight:
    """All pictures of a street on the coarse grid, in one light."""
    def __init__(self, lows, gain, shade, corner, shape):
        self.lows, self.corner, self.shape = lows, corner, shape; self.even = [light.even(l.rgb, l.d, l.phi, g, shade[l.run]).astype('f2') for l, g in zip(lows, gain)]

    def parts(self):
        H, W = self.shape
        for r in range(0, H, SIZE):
            for q in range(0, W, SIZE):
                r0, c0, r1, c1 = max(0, r - PAD), max(0, q - PAD), min(H, r + SIZE + PAD), min(W, q + SIZE + PAD); inn = np.s_[r - r0:min(H, r + SIZE) - r0, q - c0:min(W, q + SIZE) - c0]; pics, ids = [], []
                for i, l in enumerate(self.lows):
                    o = choose.window(l, self.corner[0] + c0, self.corner[1] + r0, c1 - c0, r1 - r0)
                    if o: pics.append((o[0], self.even[i][o[1]].astype('f4'), l.ok[o[1]], l.d[o[1]])); ids.append(i)
                if pics: yield np.s_[r:min(H, r + SIZE), q:min(W, q + SIZE)], inn, pics, ids, c1 - c0, r1 - r0

    def own(self, truth, votes, road):
        """What always disagrees at the same place round the camera is the camera's own: helmet, handlebar, bonnet. It is not looked at again."""
        found = {}; H, W = self.shape
        for run in {l.run for l in self.lows}:
            pile = np.zeros((2, 60, 48)); mine = [i for i, l in enumerate(self.lows) if l.run == run]; cell = lambda l: (np.minimum(59, (l.d * 8).astype(int)), ((l.phi / (2 * np.pi) % 1) * 48).astype(int) % 48)
            for i in mine[::max(1, len(mine) // 80)]:
                l = self.lows[i]; o = choose.window(l, *self.corner, W, H); e = choose.error(self.even[i][o[1]].astype('f4'), truth[o[0]], votes[o[0]] > 1.4); ok = l.ok[o[1]] & (votes[o[0]] > 1.4) & road[o[0]] & (l.d[o[1]] < 7.5); a, b = (c[o[1]][ok] for c in cell(l)); np.add.at(pile[0], (a, b), np.minimum(e[ok], .5)); np.add.at(pile[1], (a, b), 1)
            m = np.where(pile[1] > 40, pile[0] / np.maximum(pile[1], 1), 0); usual = float(np.median(m[m > 0])) if (m > 0).any() else 0.; m = np.maximum.reduce([m, np.roll(m, 1, 1), np.roll(m, -1, 1)]); own = m > max(.17, 1.7 * usual); own[45:] = False; found[run] = (int(own.sum()), round(usual, 3))
            for i in mine: l = self.lows[i]; l.ok = l.ok & ~own[cell(l)]
        return found


def sunny(truth, votes, road):
    """Bright warm patches on a dull road, or cold dark ones on a sunny road: the smaller part goes. So does dappled light, where whatever is brighter is also warmer."""
    ok = road & (votes > 1.4); lum = truth.mean(axis=2); tint = truth[..., 2] - truth[..., 0]
    if ok.sum() < 500: return np.zeros_like(ok), 0.
    def mean(a, on, k): w = cv2.blur(on.astype('f4'), (k, k)); return cv2.blur(np.where(on, a, 0).astype('f4'), (k, k)) / np.maximum(w, .1)
    L, T = mean(lum, ok, 9), mean(tint, ok, 9); l0, t0 = np.median(L[ok]), np.median(T[ok]); hot = ok & (L > l0 + .3) & (T > t0 + .05); cold = ok & (L < l0 - .36) & (T < t0 - .05); bad = np.zeros_like(ok)
    bare = ok & (lum - mean(lum, ok, 25) < .13) & (tint - mean(tint, ok, 25) < .11); l, t = mean(lum, bare, 3) - mean(lum, bare, 25), mean(tint, bare, 3) - mean(tint, bare, 25); k = 31; ll, tt, lt = mean(l * l, bare, k), mean(t * t, bare, k), mean(l * t, bare, k); dapple = ok & (ll > .055 ** 2) & (lt > .55 * np.sqrt(ll * tt)) & (tt > .018 ** 2)
    for a, least in ((hot, 2.5), (cold, 2.5), (dapple, 12)):
        a = cv2.morphologyEx(a.astype('u1'), cv2.MORPH_OPEN, np.ones((5, 5), 'u1')); n, lab, stat, _ = cv2.connectedComponentsWithStats(a); big = stat[:, 4] > least * LOW * LOW; big[0] = False; bad |= big[lab]
    return cv2.dilate(bad.astype('u1'), np.ones((9, 9), 'u1')) > 0, float(bad.sum() / max(1, ok.sum()))


def plain(sight, who, truth, votes):
    """Only one picture saw it: believed where it looks like bare road, or like paint on it, with nothing coloured or dark standing about."""
    H, W = who.shape; e = np.zeros((H, W, 3), 'f4')
    for i in np.unique(who[who >= 0]): o = choose.window(sight.lows[i], *sight.corner, W, H); m = who[o[0]] == i; e[o[0]][m] = sight.even[i][o[1]][m]
    on = who >= 0; lum = e.mean(axis=2); tint = np.abs(e - lum[..., None] - (light.GREY - light.GREY.mean())).max(axis=2); odd = on & ((tint > .13) | (lum < light.GREY.mean() - .5)); return on & ~(cv2.dilate(cv2.morphologyEx(odd.astype('u1'), cv2.MORPH_OPEN, np.ones((2, 2), 'u1')), np.ones((11, 11), 'u1')) > 0)


def calm(truth, votes, road):
    """The broad drift of brightness and tint along a street is the camera's, the sky's and the houses', seldom the road's. Small drifts go altogether, big ones (a red bus lane, new black asphalt) stay but for that much."""
    ok = (road & (votes > 1.4)).astype('f4'); near = lambda a, s: cv2.GaussianBlur(a.astype('f4'), (0, 0), s); w = near(ok, 2.2 * LOW); mid = np.median(truth[ok > 0], axis=0) if ok.any() else light.GREY; dev = near((truth - mid) * ok[..., None], 2.2 * LOW) / np.maximum(w, .02)[..., None]; dev *= np.minimum(1, w / .1)[..., None]
    lum = dev.mean(axis=2, keepdims=True); tint = dev - lum; size = np.abs(tint).max(axis=2, keepdims=True); return -(np.clip(lum, -.16, .16) * .8 + tint * np.minimum(1, .09 / np.maximum(size, 1e-4)) * .9 + (mid - light.GREY)).astype('f4')


def _block(job):
    name, bx, bz = job; cv2.setNumThreads(1); d = SCRATCH / name
    if name not in _open:
        _open.clear(); z = dict(np.load(d / 'plan.npz', allow_pickle=False)); f = kerb.Field(z['box']); f.move = z['move']; _open[name] = (z, f, np.load(d / 'who.npy', mmap_mode='r'), np.load(d / 'truth.npy', mmap_mode='r'), json.loads((d / 'plan.json').read_text()))
    z, field, who, truth, plan = _open[name]; have = {}
    def view(i):
        s = plan['shots'][i]; g, sh, turn = z['gain'][i], z['shade'][plan['runs'].index(s['run'])], s['turn']; ok = np.load(d / f'{s["id"]}.ok.npy')
        return dict(at=z['centres'][i], fit=z['fit'][i], grid=z['grid'][i], pic=np.load(d / (s['id'] + '.npy'), mmap_mode='r')[:, :, :3].copy(), corner=s['corner'], ok=ok, light=lambda r, u, v: g + light.basis(r, np.arctan2(u - z['fit'][i][0], -(v - z['fit'][i][1])) - turn) @ sh)
    pic = paint.block(bx, bz, who, tuple(z['corner']), truth, view, field, None, np.load(d / 'open.npy', mmap_mode='r'), np.load(d / 'calm.npy', mmap_mode='r'), np.load(d / 'keep.npy', mmap_mode='r')); out = STORE / f'{bx}_{bz}'; out.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(out / f'.{name}.png'), pic, [cv2.IMWRITE_PNG_COMPRESSION, 3]); (out / f'.{name}.png').replace(out / f'{name}.png')
    a = np.load(d / 'trust.npy', mmap_mode='r'); s = LOW * .5; c, r = np.meshgrid((bx * 64 + np.arange(64) + .5) * s - z['corner'][0] - .5, (bz * 64 + np.arange(64) + .5) * s - z['corner'][1] - .5); soft = cv2.remap(cv2.blur(np.asarray(a[max(0, int(r.min()) - 6):int(r.max()) + 8, max(0, int(c.min()) - 6):int(c.max()) + 8]), (3, 3)), np.float32(c - max(0, int(c.min()) - 6)), np.float32(r - max(0, int(r.min()) - 6)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0); cv2.imwrite(str(out / f'{name}-trust.png'), np.uint8(np.rint(soft * 255))); return bx, bz


def bake(name, pool, keep=False):
    t0 = time.time(); st, shots, centres, ties = lay(name, pool, say)
    if len(ties) < 60: return dict(v=VERSION, street=name, ok=False, why='pictures share too little', pictures=len(shots))
    fit, err, train = tie.solve(centres, [p['run'] for p in shots], ties, np.ones(len(ties))); grid, left = tie.bend(centres, fit, ties, err, train); test = left[~train]
    lows = list(pool.map(_low, [(name, p, fit[i], grid[i], centres[i]) for i, p in enumerate(shots)], chunksize=4)); c = centres + fit[:, :2]; patch = Patch(*(c.min(axis=0) - 13), *(c.max(axis=0) + 13)); corner = (patch.c0, patch.r0); H, W = patch.h, patch.w
    gain, shade = light.balance(lows, patch.road, corner); sight = Sight(lows, gain, shade, corner, (H, W)); say(name, 'one light', round(time.time() - t0), 's'); truth = np.tile(light.GREY, (H, W, 1)).astype('f4'); votes, who, cost = np.zeros((H, W), 'f4'), np.full((H, W), -1, 'i2'), np.full((H, W), 99., 'f4')
    for out, inn, pics, ids, w, h in sight.parts(): t, v, n = choose.agree(pics, w, h); truth[out] = np.where((v > .5)[..., None], t, light.GREY)[inn]; votes[out] = v[inn]
    own = sight.own(truth, votes, patch.road)
    for out, inn, pics, ids, w, h in sight.parts():
        t, v, n = choose.agree(pics, w, h); t = np.where((v > .5)[..., None], t, light.GREY); lab, best, _ = choose.carry(pics, [0 if shots[i]['day'] >= '2026' else .5 for i in ids], t, v, w, h); truth[out] = t[inn]; votes[out] = v[inn]; g = lab[inn]; who[out] = np.where(g >= 0, np.array(ids, 'i2')[g], -1); cost[out] = best[inn]
    say(name, 'chosen', round(time.time() - t0), 's'); tracks = [np.array([c[i] for i, p in enumerate(shots) if p['run'] == r]) for r in sorted({p['run'] for p in shots})]; field, fits = kerb.tie(truth, votes, patch, corner, [q for t in tracks for q in np.split(t, np.flatnonzero(np.hypot(*np.diff(t, axis=0).T) > 14) + 1)], lambda *a: None)
    if field is None: return dict(v=VERSION, street=name, ok=False, pictures=len(shots), **fits)
    odds, pale = fits.pop('odds'), fits.pop('bright'); fits.pop('points_at'); write(OUT / 'kerbs' / (name + '.json'), kerb.measured(odds, truth, votes, corner, patch, field)); mx, my = field.grid(corner, W, H, 1); there = cv2.remap(patch.road.astype('u1'), *field.grid(corner, W, H, -1), cv2.INTER_NEAREST) > 0; sun, share = sunny(truth, votes, there)
    good = (who >= 0) & (cost < 3.2) & ((votes > 1.4) | (cost < 1.6) & plain(sight, who, truth, votes)) & ~sun; ground = lambda a, how=cv2.INTER_NEAREST: cv2.remap(a, mx, my, how, borderMode=cv2.BORDER_CONSTANT, borderValue=0); road = patch.road; strip = trust.Strip(st['axis'], patch); seen = (ground(good.astype('u1')) > 0) & trust.mouths(strip, road) & road; lum = ground(np.uint8(np.clip((truth.mean(axis=2) - 3.2) * 90, 0, 255))); guess, yellow = ground(odds, cv2.INTER_LINEAR), ground((kerb.features(truth, votes)[2] > .07).astype('u1')) > 0; walk = trust.footway(guess, road, yellow, trust.strokes(lum, road), fits['right'], ground(pale.astype('u1')) > 0) | trust.inner(lum, yellow, guess, ground((votes > .5).astype('u1')) > 0, road, strip); foot = float((seen & walk).sum() / max(1, seen.sum())); cover = seen & ~walk & ~trust.dark(lum, road); gaps = trust.holes(cover, road)
    soft = trust.shape(cover | gaps, road, strip, [trust.drawn(patch.marks, patch, ('zebra', 'box'))[0], trust.painted(lum, road)]); here = np.interp(strip.v, np.arange(len(strip.s)), strip.s); soft *= np.float32(np.clip(np.minimum(here - st['own'][0], st['own'][1] - here) / .8 + 1, 0, 1)); gone = trust.twins(*trust.drawn(patch.marks, patch, ('text', 'arrow', 'cycle', 'stop', 'giveway')), soft, road); mine = (here > st['own'][0]) & (here < st['own'][1])
    lanes = road & (cv2.distanceTransform(road.astype('u1'), cv2.DIST_L2, 5) > .5 * LOW) & (np.abs(strip.u - strip.half) * trust.CELL < 13) & mine
    if os.environ.get('FLOOR_DEBUG'): np.savez(SCRATCH / name / 'dbg.npz', cost=cost, votes=votes, odds=odds, sun=sun.astype('u1'), pale=pale.astype('u1'))
    # Where seams run, how much do the two pictures differ?
    steps = []
    for a, b, ax in ((np.s_[:, :-1], np.s_[:, 1:], 1), (np.s_[:-1], np.s_[1:], 0)):
        ys, xs = np.nonzero((who[a] != who[b]) & (who[a] >= 0) & (who[b] >= 0) & (cv2.distanceTransform(patch.road.astype('u1'), cv2.DIST_L2, 5)[a] > 12)); pick = np.random.default_rng(1).permutation(len(ys))[:4000]
        for y, x in zip(ys[pick], xs[pick]):
            i, j = who[y, x], who[y + (ax == 0), x + (ax == 1)]; one, two = lows[i], lows[j]; p, q = y + corner[1] - two.r, x + corner[0] - two.c
            if 0 <= p < two.ok.shape[0] and 0 <= q < two.ok.shape[1] and two.ok[p, q]: steps.append(float(np.abs(sight.even[i][y + corner[1] - one.r, x + corner[0] - one.c] - sight.even[j][p, q]).mean()))
    d = SCRATCH / name; np.save(d / 'who.npy', who); np.save(d / 'truth.npy', truth); np.save(d / 'trust.npy', soft); np.save(d / 'open.npy', (gaps & road).astype('u1')); np.save(d / 'calm.npy', calm(truth, votes, there)); np.save(d / 'keep.npy', cv2.dilate((road & (soft > .01)).astype('u1'), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))); runs = sorted(shade)
    np.savez(d / 'plan.npz', corner=corner, box=patch.box, move=field.move, gain=gain, shade=np.array([shade[r] for r in runs]), centres=centres, fit=fit, grid=grid); write(d / 'plan.json', dict(runs=runs, shots=[dict(id=p['id'], run=p['run'], turn=l.head, corner=[l.c, l.r]) for p, l in zip(shots, lows)]))
    for p, l in zip(shots, lows): np.save(d / f'{p["id"]}.ok.npy', l.ok)
    size = PPM and 252; want = []
    for bz in range(corner[1] // size, (corner[1] + H) // size + 1):
        for bx in range(corner[0] // size, (corner[0] + W) // size + 1):
            s = np.s_[max(0, bz * size - corner[1]):max(0, (bz + 1) * size - corner[1]), max(0, bx * size - corner[0]):max(0, (bx + 1) * size - corner[0])]
            if (road[s] & (soft[s] > .02)).sum() > .5 * LOW * LOW: want.append((name, bx, bz))
    for old in [*STORE.glob(f'*/{name}.png'), *STORE.glob(f'*/{name}-trust.png')]: old.unlink()
    done = list(pool.map(_block, want)); used = np.unique(who[(who >= 0) & (votes > 0)]); by = sorted({shots[i]['by'] for i in used}); seen = sorted({shots[i]['day'][:7] for i in used}, reverse=True); area = float(road[soft > .5].sum() / LOW ** 2)
    report = dict(v=VERSION, street=name, ok=True, at=round(time.time(), 1), took=round(time.time() - t0), pictures=len(shots), length=round(min(st['own'][1], st['length']) - max(0, st['own'][0])), start=round(max(0, st['own'][0])), ties=len(ties), errorCm=round(float(np.median(test)) * 100, 1), error90Cm=round(float(np.percentile(test, 90)) * 100, 1), seam=round(float(np.median(steps)), 3) if steps else 0., seam90=round(float(np.percentile(steps, 90)), 3) if steps else 0., lane=round(float((soft[lanes] > .5).mean()), 3), area=round(area), sun=round(share, 3), foot=round(foot, 3), own=own, blocks=[[x, z] for x, z in done], gone=gone, box=[round(float(v), 2) for v in patch.box], map=print_of([round(float(v), 2) for v in patch.box]), by=by, seen=seen, **fits)
    np.savez_compressed(d / 'look.npz', road=road, soft=np.uint8(soft * 255)); write(OUT / 'reports' / (name + '.json'), report)
    if not keep: shutil.rmtree(d)
    say(name, {k: v for k, v in report.items() if k not in ('blocks', 'by', 'own', 'gone', 'box', 'map')}); return report


if __name__ == '__main__':
    cv2.setNumThreads(2)
    for n in sys.argv[1:]:
        if not n.startswith('--'): bake(n, Alone, keep='--keep' in sys.argv)
