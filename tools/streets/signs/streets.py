"""Relate road centrelines to front-facing walls, allowing for junctions and parallel streets."""
import json
from collections import Counter
import numpy as np
from scipy.spatial import cKDTree
from sources import DATA, save

FIRST = ['Old Compton Street', 'Dean Street', 'Frith Street', 'Greek Street', 'Wardour Street',
         'Brewer Street', 'Berwick Street', 'Shaftesbury Avenue', 'Charing Cross Road']


def index():
    names, starts, ends = [], [], []
    for name, kind, line in json.loads((DATA/'roads.json').read_text()):
        for a, b in zip(line, line[1:]):
            if a == b:
                continue
            n = 1+int(np.linalg.norm(np.subtract(a, b))/16)
            pts = np.linspace(a, b, n+1)
            names.extend([name]*n)
            starts.extend(pts[:-1])
            ends.extend(pts[1:])
    A, B = np.array(starts), np.array(ends)
    tree = cKDTree((A+B)*.5)
    D = B-A
    L = np.linalg.norm(D, axis=1)
    U = D/L[:, None]
    photos = DATA.parent/'photos'/'fronts.json'
    priority = {}
    if photos.exists():
        for f in json.loads(photos.read_text()):
            for edge in f['edges']:
                priority[f['building'], edge] = f['priority']
    rows = json.loads((DATA/'edges.json').read_text())
    out = []
    for f in rows:
        a, b = np.array(f['a']), np.array(f['b'])
        m = (a+b)*.5
        length = np.linalg.norm(b-a)
        t = (b-a)/length
        normal = np.array([-t[1], t[0]])
        ix = tree.query_ball_point(m, 34)
        if ix:
            v = m-A[ix]
            along = np.clip(np.sum(v*U[ix], axis=1), 0, L[ix])
            offset = along[:, None]*U[ix]-v
            d = np.linalg.norm(offset, axis=1)
            parallel = np.abs(U[ix] @ t)
            score = d+np.abs(offset @ t)*1.7 + 22*(1-parallel)+100*(offset @ normal < 1)
            j = np.argmin(score)
            if score[j] < 38:
                f['street'] = names[ix[j]]
        street = f.get('street', '')
        f['priority'] = priority.get((f['building'], f['edge']), 4)
        f['length'] = round(float(length), 2)
        if street in FIRST and -1050 < m[0] < 350 and -1600 < m[1] < -250:
            f['priority'] = 0
        if f['shops'] or f['priority'] == 0 or (f['priority'] == 1 and length >= 3):
            out.append(f)
    out.sort(key=lambda f: (f['priority'], FIRST.index(f['street']) if f.get('street') in FIRST else 10,
                            f['tile'], f['building'], f['edge']))
    save('streets', out)
    print(Counter(f['street'] for f in out if not f['priority']))


if __name__ == '__main__':
    index()
