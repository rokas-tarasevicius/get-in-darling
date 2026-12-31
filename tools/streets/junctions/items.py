"""The list of junctions, most driven first.   items.py            writes $STREETS/junctions/items.json; numbers already given out are kept"""
import json
import math
import os
import re
import sys

import numpy as np
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); sys.path[:0] = [HERE, os.path.join(ROOT, 'tools/map')]
STREETS = os.environ.get('STREETS', 'data/work/streets'); FILE = os.path.join(STREETS, 'junctions/items.json')
SIDE = ('service', 'pedestrian')


def arms(base, nodes):
    """Streets that lead away from a junction, lettered clockwise from north, and the short ones inside it, numbered."""
    ns = set(nodes); c = np.mean([base.G['pos'][n] for n in nodes], 0); out, ins = [], []
    for i in sorted({i for n in nodes for i, _ in base.at[n]}):
        e, line = base.E[i], base.G['C'][i]
        if e.a in ns and e.b in ns: ins.append(i); continue
        k = 0 if e.a in ns else 1; p = line if k == 0 else line[::-1]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; at = min(14.0, s[-1]); q = np.array([np.interp(at, s, p[:, 0]), np.interp(at, s, p[:, 1])]) - c
        out.append((math.degrees(math.atan2(q[0], -q[1])) % 360, i, k))
    names = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
    return [(names[n] if n < len(names) else names[n % len(names)] * 2, i, k, b) for n, (b, i, k) in enumerate(sorted(out))], [(str(n + 1), i) for n, i in enumerate(ins)]


def title(base, nodes):
    seen = {}
    for n in nodes:
        for i, _ in base.at[n]:
            e = base.E[i]
            if e.name: seen[e.name] = max(seen.get(e.name, 0), {'trunk': 7, 'primary': 6, 'secondary': 5, 'tertiary': 4}.get(e.cls, 3 if e.cls not in SIDE else 1))
    return ' x '.join(sorted(seen, key=lambda q: (-seen[q], q))[:4]) or 'nameless'


def build(base):
    E, pos = base.E, base.G['pos']; cab = lambda e: e.cab or e.cab_back; main = lambda e: cab(e) and e.cls not in SIDE
    J = [n for n, l in base.at.items() if sum(main(E[i]) for i, _ in l) >= 3 and n in pos]; J = [n for n in J if all(abs(E[i].layer) == 0 and not E[i].tunnel for i, _ in base.at[n]) or any(E[i].layer == 0 for i, _ in base.at[n])]
    walls = json.load(open(os.path.join(STREETS, 'queue/walls.json'))); W = np.array([[w[2], w[3], w[4] * w[5]] for w in walls]); tree = cKDTree(W[:, :2]); xy = {n: np.asarray(pos[n]) for n in J}
    places = np.array([[p['at'][0] - 530000, 180000 - p['at'][1]] for p in json.load(open(os.path.join(ROOT, 'content/places.json'))) if p.get('at')]); stops = cKDTree(places)
    size = {'trunk': 1.5, 'primary': 1.4, 'secondary': 1.25, 'tertiary': 1.1}
    def worth(n):
        w = float(W[tree.query_ball_point(xy[n], 45), 2].sum()) + 5; d = stops.query(xy[n])[0]
        return w * max(size.get(E[i].cls, 1.0) for i, _ in base.at[n]) * (2.0 if d < 90 else 1.3 if d < 200 else 1) * (1.3 if n in base.node_group else 1)
    value = {n: worth(n) for n in J}; T = cKDTree(np.array([xy[n] for n in J])); done, out = set(), []
    for n in sorted(J, key=lambda n: -value[n]):
        if n in done: continue
        group = [n]; todo = [n]; g = base.node_group.get(n)
        while todo:  # what belongs to it: nodes a short street away, or under the same lights, as long as it fits on one picture
            a = todo.pop()
            for i, _ in base.at[a]:
                b = base.other(i, a)
                if b in xy and b not in done and b not in group and (base.G['S'][i][-1] < 19 or g is not None and base.node_group.get(b) == g) and max(np.hypot(*(xy[b] - xy[m])) for m in group) < 34: group.append(b); todo.append(b)
        done.update(group); c = np.mean([xy[m] for m in group], 0); r = max(np.hypot(*(xy[m] - c)) for m in group)
        out.append(dict(nodes=sorted(group), x=round(float(c[0]), 1), z=round(float(c[1]), 1), r=int(min(34, max(24, math.ceil(r + 18)))), name=title(base, group), worth=round(max(value[m] for m in group) + 0.15 * sum(value[m] for m in group), 1)))
    return out


def main():
    from bake import junctions
    base = junctions.Base(); new = build(base); old = json.load(open(FILE)) if os.path.exists(FILE) else []; known = {tuple(o['nodes']): o['key'] for o in old}; used = {o['key'] for o in old}; n = 0
    for it in new:
        k = known.get(tuple(it['nodes']))
        while not k:
            n += 1; k = f'j{n:04d}'
            if k in used: k = None
        it['key'] = k; used.add(k)
    os.makedirs(os.path.dirname(FILE), exist_ok=True); json.dump(new, open(FILE + '.new', 'w'), ensure_ascii=False); os.replace(FILE + '.new', FILE); print(len(new), 'junctions;', [(i['key'], i['name'], i['worth']) for i in new[:12]])


if __name__ == '__main__': main()
