"""The skyline beyond the tiles (`public/map/far.blt`) after the cards: the bake made it from the laser of 2020 and knows neither the towers since nor what stands there no longer.
Blocks that stand for a carded building and have the wrong height go, the card's parts of more than 23 m come in their place. Run it again when many cards have landed; twice does no harm.
  THE GAME DOES NOT LOAD THIS FILE ANY MORE (see `public/map/distance.blt`).
  skyline.py look     says what differs        skyline.py     writes the file        skyline.py from <far.blt as the bake made it>     begins again from there: the cleanest"""
import glob
import gzip
import json
import math
import os
import struct
import sys

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Polygon

import city
from bake.blt import Blt

FAR = os.path.join(city.ROOT, 'public/map/far.blt'); TILE = 256; TALL = 23


def read(p):
    raw = gzip.decompress(open(p, 'rb').read()); n = struct.unpack('<I', raw[4:8])[0]; h = json.loads(raw[8:8 + n]); D = raw[8 + n:]; out = {}
    for k, (at, count, w, stride, scale) in h['arrays'].items():
        b = np.frombuffer(D, np.uint8, count * w, at).reshape(w, count) if count else np.zeros((1, 0), np.uint8); z = sum(b[i].astype(np.uint64) << np.uint64(8 * i) for i in range(len(b))); v = (z >> np.uint64(1)).astype(np.int64) ^ -(z & np.uint64(1)).astype(np.int64)
        if stride and count: v = np.cumsum(v.reshape(-1, stride), 0).ravel()
        out[k] = v
    return h, out


def blocks(V, T, chunks):
    """[(i, j, vertices, triangles, outline, foot, top)]: a block is a run of flat triangles and the walls after it."""
    out = []
    for i, j, first, count in chunks:
        t = T[first:first + count]; flat = np.ptp(V[t][:, :, 1], axis=1) == 0; start = np.flatnonzero(flat & ~np.r_[False, flat[:-1]])
        for a, b in zip(start, np.r_[start[1:], len(t)]):
            q = t[a:b]; lo, hi = q.min(), q.max() + 1; f = q[flat[a:b]]; out.append((i, j, V[lo:hi], q - lo, shapely.union_all(shapely.polygons(V[f][:, :, [0, 2]] * .1)).buffer(0), V[lo:hi, 1].min() * .1 + 1, V[f[0, 0], 1] * .1))
    return out


def block(p, base, up):
    """The same as the bake draws it: a lid, and a wall for every edge with the outside to its right."""
    from bake.tiles import triangles
    r, t = triangles(p); y = base + up; e = p.exterior; c = np.asarray(e.coords); c = c[::-1] if shapely.is_ccw(e) else c; a, b = c[:-1], c[1:]; q = len(a)
    lid = np.c_[r[:, 0], np.full(len(r), y), r[:, 1]]; f = np.full(q, base - 1); u = np.full(q, y); w = np.stack([np.c_[a[:, 0], f, a[:, 1]], np.c_[b[:, 0], f, b[:, 1]], np.c_[b[:, 0], u, b[:, 1]], np.c_[a[:, 0], u, a[:, 1]]], 1).reshape(-1, 3); n = len(r) + 4 * np.arange(q)[:, None]
    return np.round(np.r_[lid, w] * 10).astype(np.int64), np.concatenate([t, n + [0, 1, 2], n + [0, 2, 3]])


def cards():
    """[(name, whole outline, foot above datum, [(outline, top)])], one for a building, whatever tiles its card is cut up into."""
    R = city.records(); by = {r['bid']: r for r in R}; own = {R[p]['bid']: k for k, w in city.wholes().items() for p in w['pieces']}; out = {}
    for f in sorted(glob.glob(os.path.join(city.ROOT, 'public/map/cards/*_*.json'))):
        for c in json.load(open(f))['cards']:
            P = [by[i] for i in c['of'] if i in by]
            if not P: continue
            q = out.setdefault(own.get(P[0]['bid'], c['id']), [c.get('name') or f"{P[0]['tags'].get('addr:street', '')} {c['id']}", [], P[0]['ground'], []]); q[1] += [r['poly'] for r in P]
            q[3] += [(shapely.make_valid(Polygon(np.array(p['ring']).reshape(-1, 2)) if p.get('ring') else by[p['piece']]['poly']), p['top'] + (p.get('roof') or {}).get('rise', 0) * .5) for p in c['parts'] if p.get('ring') or p.get('piece') in by]
    return [(n, shapely.union_all(q), g, p) for n, q, g, p in out.values()]


def main(write, source=FAR):
    h, F = read(source); V, T = F['v'].reshape(-1, 3), F['t'].reshape(-1, 3); B = blocks(V, T, h['chunks']); tree = STRtree([b[4] for b in B]); gone, new, said = set(), [], 0; print(len(B), 'blocks'); off = lambda a, b: abs(a - b) > max(5, .13 * max(a, b))
    for name, whole, ground, parts in cards():
        near = [int(k) for k in tree.query(whole, predicate='intersects')]; own = {k for k in near if B[k][4].intersection(whole).area > .6 * B[k][4].area}; parts = [(q, t, q.representative_point()) for q, t in parts if q.area > 45]
        here = lambda p, but=(): max((B[k][6] - ground for k in near if k not in but and B[k][4].covers(p)), default=0)  # how high the skyline is at this point
        tall = [(q, t, p) for q, t, p in parts if t > TALL]; top = max((t for _, t, _ in parts), default=0); was = max((B[k][6] - ground for k in own), default=0)
        if not (any(off(here(p), t) and here(p, own) < t + 5 for _, t, p in tall) or not tall and was > TALL and off(was, top)): continue
        gone |= own; add = [(q, ground, t) for q, t, p in parts if t > 12 and q.area > 70 and here(p, own) < t - 4]; new += add; said += 1; said <= 40 and print(f'{str(name)[:40]:<40} was {was or max((here(p) for *_, p in tall), default=0):5.1f} m, now {top:5.1f} m, {len(own)} blocks go, {len(add)} come')
    print(said, 'buildings,', len(gone), 'blocks go,', len(new), 'come')
    if not write or not said: return
    G = {}
    for k, b in enumerate(B): k in gone or G.setdefault((b[0], b[1]), []).append((b[2], b[3]))
    for q, base, up in new:
        for r in getattr(q, 'geoms', [q]):
            if r.geom_type != 'Polygon' or r.area < 45: continue
            r = Polygon(r.exterior).simplify(1.1); m = r.centroid; G.setdefault((math.floor(m.x / TILE), math.floor(m.y / TILE)), []).append(block(r, base, up))
    vs, ts, chunks, n, m = [], [], [], 0, 0
    for i, j in [*dict.fromkeys([(c[0], c[1]) for c in h['chunks']]), *[k for k in G if k not in {(c[0], c[1]) for c in h['chunks']}]]:
        first = m
        for v, t in G.get((i, j), []): vs.append(v); ts.append(t + n); n += len(v); m += len(t)
        if m > first: chunks.append([i, j, first, m - first])
    f = Blt(**{k: v for k, v in h.items() if k not in ('arrays', 'chunks')}); f.meta['chunks'] = chunks
    for k, (_, _, _, stride, scale) in h['arrays'].items():
        x = np.concatenate(vs) if k == 'v' else np.concatenate(ts) if k == 't' else F[k]; f.add(k, x * scale if scale else x, stride, scale)
    open(FAR, 'wb').write(f.bytes()); print(f'{os.path.getsize(FAR) / 1e6:.2f} MB, {m} triangles')


if __name__ == '__main__': main(sys.argv[1:] != ['look'], sys.argv[2] if sys.argv[1:2] == ['from'] else FAR)
