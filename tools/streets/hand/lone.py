"""A bench for walls `open` leaves out: chamfers, returns, walls across the street. Afterwards `sheet`, `rows`, `view`, `colour` and `twin` work with it as usual.

  lone.py "<name of your own>" [--since 2025-06] [--reach 24] 0_-6/183366011_1 …      the keys as next-street prints them
"""
import argparse, concurrent.futures as cf, glob, json, math, os, time
import numpy as np
from lens import PANOS, frame, shrink, small_file
from survey import SIDES, along, camera_poses, depth, everywhere, fetch, folder, length, node, strip, Street

P = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); P.add_argument('name'); P.add_argument('keys', nargs='+'); P.add_argument('--since', default='2025-06'); P.add_argument('--reach', type=float, default=24); P.add_argument('--n', type=int, default=9)


def adopt(shots, own):
    """`open` has fitted many of these cameras to the walls of a whole street. Take their places from there, and move the rest of a run by what its nearest fitted neighbours moved: raw positions are metres out."""
    mine, seen = {str(s['id']): s for s in shots}, {}
    for p in glob.glob(os.path.join(os.path.dirname(own), '*', 'street.json')):
        if os.path.dirname(p) == own: continue
        try: other = json.load(open(p))['shots']
        except Exception: continue
        for s in other:
            m = mine.get(str(s['id']))
            if m and not s.get('unfitted') and .05 < math.dist((s['x'], s['z']), (m['x'], m['z'])) < 12: seen.setdefault(str(s['id']), []).append((s['x'] - m['x'], s['z'] - m['z']))
    move = {i: tuple(np.median(np.array(v), axis=0)) for i, v in seen.items()}; raw = {i: (s['x'], s['z'], s['run']) for i, s in mine.items()}
    for i, s in mine.items():
        d = move.get(i)
        if d is None:
            near = sorted((math.dist(raw[i][:2], raw[j][:2]), j) for j in move if raw[j][2] == raw[i][2])[:3]
            if not near or near[0][0] > 40: s['raw'] = True; s['late'] = s.get('late', 0) + 3; continue
            d = tuple(np.average([move[j] for _, j in near], axis=0, weights=[1 / (1 + q) for q, _ in near]))
        s['x'] += float(d[0]); s['z'] += float(d[1])
    return len(move), sum(1 for s in shots if s.get('raw'))


def main():
    a = P.parse_args(); d = folder(a.name); node('tools/run.mjs', 'tools/streets/hand/lone.ts', f'{d}/lone.json', *a.keys); fronts = json.load(open(f'{d}/lone.json')); L = everywhere(); since = time.mktime(time.strptime(a.since + '-01', '%Y-%m-%d')) * 1000; want = {}
    for f in fronts:
        o, t, out = frame(f); f['push'] = 0; f['views'] = 0; parts = max(1, round(f['length'] / 12)); each = max(3, round(a.n / parts))   # a long wall is seen from cameras all along it, not only from those opposite its middle
        for i in range(parts):
            m = o + t * f['length'] * (i + .5) / parts; x, z = L['x'] - m[0], L['z'] - m[1]; far, side = x * out[0] + z * out[1], x * t[0] + z * t[1]; ok = np.where((L['at'] >= since) & (far > 1.5) & (np.hypot(far, side) < a.reach))[0]
            q = ok[np.argsort(np.abs(side[ok]) + np.abs(far[ok] - 7) * .25 - (L['at'][ok] - since) / 3e10)]; [want.setdefault(str(L['id'][j])) for j in q[:each]]; f['views'] = max(f['views'], len(ok))
    key = open(os.environ['MAPILLARY_KEY_FILE']).read().strip()
    with cf.ThreadPoolExecutor(4) as ex: M = [q for q in ex.map(lambda i: fetch(i, key), want) if q]
    shots = camera_poses(M); placed, raw = adopt(shots, os.path.abspath(d)); mids = [((f['a'][0] + f['b'][0]) / 2, (f['a'][1] + f['b'][1]) / 2) for f in fronts]; p, q = max(((p, q) for p in mids for q in mids), key=lambda w: math.dist(*w)); axis = [p, q] if math.dist(p, q) > 1 else [p, (p[0] + 1, p[1])]
    for s in shots: s['s'] = round(along(axis, (s['x'], s['z']))[0], 1)
    for f, m in zip(fronts, mids): f['s'], f['offset'] = (round(v, 1) for v in along(axis, m))
    long = [f for f in fronts if f['length'] > 4]
    if long:
        ks = np.arange(-4, 4.05, .2)
        with cf.ProcessPoolExecutor(3) as pool:
            list(pool.map(shrink, [s['id'] for s in shots])); [f.update(push=round(r[0], 2), sure=True) for f, r in zip(long, pool.map(depth, [(f, shots, ks) for f in long])) if r and r[1] > .25 and r[2] > .04]
        for s in shots:
            if os.path.exists(small_file(s['id'])): os.remove(small_file(s['id']))
    json.dump(dict(name=a.name, axis=axis, length=round(length(axis)), fronts=fronts, shots=shots), open(f'{d}/street.json', 'w')); st = Street(a.name); print(f'{len(shots)} panoramas, {placed} at the place another bench has fitted them to, {raw} only where the camera said it was')
    for f in fronts: c = st.best(f, 0, f['length']); print(f"  {f['key']:<16} {f['side']:<5} {f['length']:>5} m  {f['height']} m high  wall {f['push']:+.1f}{'' if f.get('sure') else ' (map)'}  {f['views']} views, best {c[0][1]['day'] if c else '-'} d {c[0][2] if c else 0:.1f} beside {c[0][3] if c else 0:.1f}  to its left {f['left']}, right {f['right']}  {', '.join(f['shops'])}")


if __name__ == '__main__': main()
