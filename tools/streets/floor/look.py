"""Many sections on one page, for the eye that has the last word: only the stretches that carry a photograph, over plain grey, with the map's kerbs, and thin blue lines with the numbers of the blocks (x z, as `verdicts.json` wants them).
  python tools/streets/floor/look.py          the next page of sections that nobody has looked at (prints its path and what is on it)
  python tools/streets/floor/look.py where 812 640 …   which section, spot and block that is on the last page, in its own pixels, as `verdicts.json` wants them
  python tools/streets/floor/look.py ok       all of the last page is good; what is not goes into verdicts.json first"""
import sys

import cv2
import numpy as np

import trust
from city import BLOCK, GUTTER, LOW, OUT, PPM, WORK, Patch, bench, read, write
from bake import STORE, VERSION

SCALE, PAGE, WIDE, HIGH = 5.5, 1400, 8., 1450


def pieces(name, rep):
    """The street pulled straight, cut into the stretches where something is to be seen: picture, x, z."""
    st = bench(name.partition('@')[0]); b = np.array(rep['blocks']); x0, z0 = b.min(axis=0) * BLOCK; x1, z1 = (b.max(axis=0) + 1) * BLOCK; patch = Patch(x0 + .01, z0 + .01, x1 - .01, z1 - .01); strip = trust.Strip(st['axis'], patch); edge = cv2.morphologyEx(patch.road.astype('u1'), cv2.MORPH_GRADIENT, np.ones((2, 2), 'u1')) * 255
    at, d = np.arange(rep['start'] - 4, rep['start'] + rep['length'] + 4, 1 / SCALE), (np.arange(int(2 * WIDE * SCALE)) + .5) / SCALE - WIDE; k = np.interp(at, strip.s, np.arange(len(strip.s))); i = np.floor(k).astype(int); j = np.minimum(len(strip.s) - 1, i + 1); mix = lambda a: a[i] * (1 - k % 1)[:, None] + a[j] * (k % 1)[:, None]; mid, nor = mix(strip.mid), mix(strip.n); X, Z = mid[None, :, 0] + d[:, None] * nor[None, :, 0], mid[None, :, 1] + d[:, None] * nor[None, :, 1]
    pic = np.full((*X.shape, 3), 40, 'f4'); u, v = np.float32(X * LOW - patch.c0 - .5), np.float32(Z * LOW - patch.r0 - .5); road = cv2.remap(patch.road.astype('u1'), u, v, cv2.INTER_NEAREST) > 0; pic[road] = 74; seen = np.zeros(X.shape, bool); bx, bz = np.floor(X / BLOCK).astype(int), np.floor(Z / BLOCK).astype(int)
    for x, z in rep['blocks']:
        on = (bx == x) & (bz == z)
        if not on.any(): continue
        rgb, t = cv2.imread(str(STORE / f'{x}_{z}' / f'{name}.png')), cv2.imread(str(STORE / f'{x}_{z}' / f'{name}-trust.png'), 0)
        if rgb is None or t is None: continue
        p, q = X - x * BLOCK, Z - z * BLOCK; c = cv2.remap(cv2.blur(rgb, (5, 5)), np.float32(p * PPM + GUTTER - .5), np.float32(q * PPM + GUTTER - .5), cv2.INTER_LINEAR)[on]; a = cv2.remap(t, np.float32(p * 2 - .5), np.float32(q * 2 - .5), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[on] / 255. * road[on]; pic[on] = pic[on] * (1 - a[:, None]) + np.clip(c * 1.25, 0, 255) * a[:, None]; seen[on] = a > .5
    line = np.zeros(X.shape, bool); line[:, 1:] |= (bx[:, 1:] != bx[:, :-1]) | (bz[:, 1:] != bz[:, :-1]); pic[line] = pic[line] * .5 + np.float32([130, 60, 20]); pic[cv2.remap(edge, u, v, cv2.INTER_LINEAR) > 120] = (70, 70, 230); pic = np.uint8(pic).copy(); mark = X.shape[0] - 5
    some = cv2.dilate((seen.sum(axis=0) > .8 * SCALE).astype('u1').reshape(1, -1), np.ones((1, int(8 * SCALE) | 1), 'u1')).ravel() > 0; ends = np.flatnonzero(np.diff(np.r_[False, some, False].astype(int))); out = []
    for a, b in zip(ends[::2], ends[1::2]):
        for c in range(a, b, PAGE): out.append((pic[:, c:min(b, c + PAGE)].copy(), X[:, c:min(b, c + PAGE)], Z[:, c:min(b, c + PAGE)], bx[mark, c:min(b, c + PAGE)], bz[mark, c:min(b, c + PAGE)]))
    for k, (p, _, _, x, z) in enumerate(out):
        for c in np.flatnonzero(np.r_[True, (np.diff(x) != 0) | (np.diff(z) != 0)]):
            if c < p.shape[1] - 30: cv2.putText(p, f'{x[c]} {z[c]}', (int(c) + 2, mark), cv2.FONT_HERSHEY_SIMPLEX, .33, (240, 170, 100), 1, cv2.LINE_AA)
        text = f"{name} {rep['lane']:.0%}" if not k else '..'
        for thick, ink in ((3, (0, 0, 0)), (1, (255, 255, 255))): cv2.putText(p, text, (3, 10), cv2.FONT_HERSHEY_SIMPLEX, .36, ink, thick, cv2.LINE_AA)
    return [o[:3] for o in out]


def page(sections):
    """As many sections as go on a page, piece beside piece. Picture, places, and which sections."""
    high = int(2 * WIDE * SCALE); shelf = lambda: [np.full((high + 3, PAGE, 3), 0, 'u1'), np.zeros((high + 3, PAGE), 'f4'), np.zeros((high + 3, PAGE), 'f4'), np.full((high + 3, PAGE), -1, 'f4')]; shelves, free, on = [], [], []
    for r in sections:
        got = pieces(r['street'], r); places, room = [], list(free)
        for p, _, _ in got:
            w = p.shape[1]; k = next((k for k, f in enumerate(room) if f + w <= PAGE), None)
            if k is None: k = len(room); room.append(0)
            places.append((k, room[k])); room[k] += w + 4
        if on and len(room) * (high + 3) > HIGH: break
        shelves += [shelf() for _ in range(len(room) - len(free))]; free = room
        for (p, X, Z), (k, c) in zip(got, places):
            for a, b in zip(shelves[k], (p, X, Z, np.full(X.shape, len(on)))): a[:high, c:c + p.shape[1]] = b
        on.append(r)
    return [np.vstack([s[i] for s in shelves]) if shelves else None for i in range(4)], on


def main():
    from pack import accepted
    note = OUT / 'looked.json'; done = read(note) if note.exists() else {}
    if 'ok' in sys.argv:
        for n, at in read(OUT / 'page.json').items(): done[n] = at
        write(note, done)
    if 'where' in sys.argv:
        at, p = np.load(OUT / 'page.npz'), [int(v) for v in sys.argv[2:]]; names = list(read(OUT / 'page.json'))
        for u, v in zip(p[::2], p[1::2]): x, z, n = (at[k][v // 2, u // 2] for k in 'xzn'); print(u, v, names[int(n)] if n >= 0 else 'nothing', f'[{x:.1f}, {z:.1f}]', 'block', [int(x // BLOCK), int(z // BLOCK)])
        return
    new = [r for r in accepted() if done.get(r['street']) != r['at'] and r['v'] == VERSION]  # what an older baker made comes again anyway
    # What lies under better seen sections of the same road is hardly ever to be seen: ticked off without a look.
    top, hidden = {}, []
    for r in accepted():
        own = more = 0
        for b in map(tuple, r['blocks']):
            t = cv2.imread(str(STORE / f'{b[0]}_{b[1]}' / f"{r['street']}-trust.png"), 0)
            if t is None: continue
            t = t > 127; own += t.sum(); more += (t & ~top.get(b, np.zeros_like(t))).sum(); top[b] = t | top.get(b, np.zeros_like(t))
        if more < .25 * own: hidden.append(r['street'])
    for r in new: done.update({r['street']: r['at']} if r['street'] in hidden else {})
    write(note, done); new = [r for r in new if r['street'] not in hidden]
    (pic, X, Z, N), on = page(new)
    if not on: print('nothing new'); return
    write(OUT / 'page.json', {r['street']: r['at'] for r in on})
    if pic is not None: np.savez_compressed(OUT / 'page.npz', x=X[::2, ::2], z=Z[::2, ::2], n=N[::2, ::2]); cv2.imwrite(str(OUT / 'page.jpg'), pic, [cv2.IMWRITE_JPEG_QUALITY, 82])
    print(OUT / 'page.jpg', len(new) - len(on), 'more after', *(r['street'] for r in on))


if __name__ == '__main__': main()
