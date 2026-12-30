"""Did the surveyor measure right? Lays each measured front on its registered photographs and says in centimetres where the window edges are off.
Nothing is baked and no browser is opened.   npm run -s survey -- fit "Greek Street" [key …]"""
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

import align
from bake import settle, stray
from bench import ROOT, key, measurements, read
from pieces import limit_cm
from views import OVER, SIDE

FLOORS = ('first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth')


def groups(found, front):
    """Rows and columns of windows that are off together: that is where a number was read wrong."""
    out = []
    for h, house in enumerate(front['houses'], 1):
        name = f'house {h}, ' if len(front['houses']) > 1 else ''; inside = [l for l in found if house['x0'] <= l[1] <= house['x1']]
        for n, floor in enumerate(house['storeys']):
            w = floor['windows']
            if not w: continue
            for what, pick in (('sills', lambda o: o['y0']), ('heads', lambda o: o['y1'])):
                y = {round(pick(o), 2) for o in w}; d = [l[3] for l in inside if l[0] == 1 and any(abs(l[2] - v) < .02 for v in y)]
                if len(d) >= 2 and abs(np.median(d)) >= .07 and np.median(np.abs(np.array(d) - np.median(d))) < .06: out.append((abs(np.median(d)), f"{name}{FLOORS[n] if n < 8 else n + 1} floor {what} {'higher' if np.median(d) > 0 else 'lower'} by {abs(np.median(d)) * 100:.0f} cm"))
        xs = sorted({round(o['x'], 1) for s in house['storeys'] for o in s['windows']})
        for n, x in enumerate(xs, 1):
            wide = next(o['w'] for s in house['storeys'] for o in s['windows'] if round(o['x'], 1) == x) / 2; left, right = ([l[3] for l in inside if l[0] == 0 and abs(l[1] - v) < .08] for v in (x - wide, x + wide)); both = left + right
            if len(both) < 3: continue
            if left and right and np.median(right) - np.median(left) > .12: out.append((np.median(right) - np.median(left), f"{name}window column {n} wider by {(np.median(right) - np.median(left)) * 100:.0f} cm")); continue
            if left and right and np.median(left) - np.median(right) > .12: out.append((np.median(left) - np.median(right), f"{name}window column {n} narrower by {(np.median(left) - np.median(right)) * 100:.0f} cm")); continue
            m = float(np.median(both))
            if abs(m) >= .07 and np.median(np.abs(np.array(both) - m)) < .06: out.append((abs(m), f"{name}window column {n} further {'right' if m > 0 else 'left'} by {abs(m) * 100:.0f} cm"))
    return [t for _, t in sorted(out, key=lambda o: -o[0])[:5]]


def one(job):
    street, k = job; cv2.setNumThreads(1); st = read(ROOT / 'hand' / street / 'street.json'); q = next((q for q in st['fronts'] if key(q) == k), None); f = measurements().get((q['tile'], k)) if q else None
    if not f: return k, 0, 'not measured yet', []
    names = ' · '.join(s['name'] for h in f['houses'] for s in h['ground'].get('shops', []) if s['name'])[:34]; top = max(h['top'] for h in f['houses']); got = settle(f, q, st['shots'] + st.get('squared', []), top, 6) if f['length'] >= .8 and top >= 2 else None
    if not got: return k, q['s'], f'{names}: no usable picture', []
    ppm, views, plan, seen, mark, flat = got; common = np.uint8(np.clip(np.median(np.stack(flat), axis=0), 0, 255)) if len(flat) > 2 else np.uint8(np.clip(flat[0], 0, 255)); e = seen['errorCm']
    if mark < .2: return k, q['s'], f'{names}: DOES NOT LOOK LIKE the photographs (match {mark:.2f}). Wrong house, wrong side, or the pictures lie wrong on the bench', []
    # Shifted as a whole, nothing stretched: what is left over is the surveyor's.
    mid = np.float32(f['length'] / 2); u, v = plan.at(mid, np.float32(6.)); loose = align.Plan(f, align.Fit(float(u - mid), float(v - 6.))); found = [l for l in align.lines(f, common, ppm, SIDE, top + OVER, loose, .42) if l[4] > 20 and l[5] > 32]
    raw = 100 * float(np.median([abs(l[3]) for l in found])) if found else None; limit = limit_cm(f); word = 'good' if raw is not None and raw <= 6 and seen['support'] >= .4 * seen['tested'] else 'fair' if raw is not None and raw <= limit else 'LOOK AGAIN' if raw is not None else 'too few windows to say'
    if mark < .3: word += ', weak match'
    size = [f"{abs(100 * s):.1f} % too {'small' if s > 0 else 'big'} {way}" for s, way in ((plan.a[1], 'in width'), (plan.b[2], 'in height')) if abs(s) > .012]
    return k, q['s'], f"{names}: {word}. Edges {raw:.0f} cm off, {len(found)} seen, match {mark:.2f}, {len(views)} pictures" if raw is not None else f'{names}: {word}, match {mark:.2f}', [f"as a whole {t}" for t in size] + [f"no windows where you have the {FLOORS[j] if j < 8 else j + 1} floor{f' of house {i + 1}' if len(f['houses']) > 1 else ''}: measure its heights again" for i, j in stray(seen['rows'])] + groups(found, f)


def main():
    if len(sys.argv) < 2: raise SystemExit(__doc__)
    slug = re.sub(r'[^a-z0-9]+', '-', sys.argv[1].lower()).strip('-'); keys = sys.argv[2:]; st = read(ROOT / 'hand' / slug / 'street.json')
    if not keys: m = measurements(); keys = [key(q) for q in sorted(st['fronts'], key=lambda q: (q['side'], q['s'])) if (q['tile'], key(q)) in m]
    with ProcessPoolExecutor(min(len(keys) or 1, int(os.environ.get('FIT_WORKERS', '2')))) as pool:
        for k, s, line, more in pool.map(one, [(slug, k) for k in keys]):
            print(f'{k:16} {s:4.0f} m  {line}', flush=True)
            for t in more: print(f"{'':25}the photographs have {t}" if not t.startswith('as a') else f"{'':25}{t}", flush=True)


if __name__ == '__main__': main()
