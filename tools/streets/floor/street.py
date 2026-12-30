"""One street: its cameras laid flat, put on each other, then on the map."""
import itertools
import os
import sys
import time
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context

import cv2
import numpy as np

import flat
import tie
from city import HAND, LOW, PANOS, OUT, PPM, Patch, read

SCRATCH = OUT / 'scratch'; SINCE, OLDER, FEW = '2025-01', '2024-01', 8


class Alone:
    """A pool of one: the loop runs several sections side by side, each in a process of its own."""
    @staticmethod
    def map(f, jobs, chunksize=1): return map(f, jobs)



def parts(length): return max(1, int(np.ceil((length - 40) / 260)))


def cameras(name):
    """Good pictures of one section of a street ('high-holborn@2'), without the ones taken standing at a light, those before 2025 only where there are next to none since. The section's own metres come with it."""
    name, _, k = name.partition('@'); k = int(k or 0); st = read(HAND / name / 'street.json'); n = parts(st['length']); own = (-1e3 if k == 0 else st['length'] * k / n, 1e4 if k == n - 1 else st['length'] * (k + 1) / n); st['own'] = own; out, last = [], {}
    fine = [p for p in st['shots'] if not p.get('unfitted') and p.get('by') and p['day'] >= OLDER and 1. < p['h'] < 4.5 and own[0] - 15 < p['s'] < own[1] + 15 and (PANOS / (p['id'] + '.jpg')).is_file()]; since = SINCE if sum(p['day'] >= SINCE for p in fine) >= FEW else OLDER
    for p in sorted((p for p in fine if p['day'] >= since), key=lambda p: (p.get('run', ''), p.get('at', 0), p['s'])):
        q = last.get(p['run'])
        if q and np.hypot(p['x'] - q['x'], p['z'] - q['z']) < 2.2: continue
        last[p['run']] = p; out.append(p)
    return st, out


def _flat(job):
    name, shot, box = job; cv2.setNumThreads(1); path = SCRATCH / name / (shot['id'] + '.npy')
    if not path.exists():
        r = flat.REACH + 1; patch = Patch(shot['x'] - r, shot['z'] - r, shot['x'] + r, shot['z'] + r, 8.); view = flat.flatten(shot, flat.load(shot), flat.surface(patch), (patch.c0, patch.r0), patch.ppm); t = path.with_name(f'.{shot["id"]}.{os.getpid()}.npy'); np.save(t, view); t.replace(path)
    return shot['id']


def _match(job):
    name, pairs = job; cv2.setNumThreads(1); out, have = [], {}
    for i, j, a, b, delta, same in pairs:
        for k in (a, b):
            if k not in have: have[k] = tie.spots(np.load(SCRATCH / name / (k + '.npy')))
        m = tie.match(have[a], have[b], delta, same)
        if m is not None: out.append(np.column_stack((np.full(len(m), i), np.full(len(m), j), m)))
        for k in [k for k in have if k not in (a, b)][:-6]: del have[k]
    return np.vstack(out) if out else np.zeros((0, 6))


def lay(name, pool, say=print):
    """All of a street's pictures flat, and what ties neighbours together."""
    t = time.time(); st, shots = cameras(name); (SCRATCH / name).mkdir(parents=True, exist_ok=True); centres = np.array([[p['x'], p['z']] for p in shots])
    for _ in pool.map(_flat, [(name, p, None) for p in shots], chunksize=2): pass
    say(name, len(shots), 'pictures flat', round(time.time() - t), 's'); near = []
    for i, j in itertools.combinations(range(len(shots)), 2):
        d = centres[j] - centres[i]; far = np.hypot(*d); same = shots[i]['run'] == shots[j]['run']
        if .6 < far < (13 if same else 9): near.append((far, i, j, shots[i]['id'], shots[j]['id'], d, same))
    # Every picture with its nearest dozen or so: enough to hold together, without all pairs of a busy crossing.
    count = Counter(); keep = []
    for far, i, j, *rest in sorted(near, key=lambda n: n[0] + 2.5 * n[6]):
        if min(count[i], count[j]) < 9: keep.append((i, j, *rest)); count[i] += 1; count[j] += 1
    keep.sort(); size = max(8, len(keep) // 40); ties = [r for r in pool.map(_match, [(name, keep[k:k + size]) for k in range(0, len(keep), size)])]; ties = np.vstack(ties) if ties else np.zeros((0, 6))
    say(name, len(keep), 'pairs', len(ties), 'ties', round(time.time() - t), 's'); np.save(SCRATCH / name / 'ties.npy', ties); return st, shots, centres, ties


def low(view, fit, grid, centre, reach=flat.REACH):
    """A camera's flat picture on the world's coarse grid: its corner there, colour, what stands in the way, metres from the camera."""
    x, z = centre + fit[:2]; c0, r0 = int(np.floor((x - reach) * LOW)), int(np.floor((z - reach) * LOW)); n = int(np.ceil(2 * reach * LOW)) + 1
    u, v = np.meshgrid((np.arange(n, dtype='f4') + .5 + c0) / LOW - centre[0], (np.arange(n, dtype='f4') + .5 + r0) / LOW - centre[1]); a, b = tie.undo(fit, grid, u, v); k = int(round(PPM / LOW)); small = cv2.blur(view, (k, k))
    small[:, :, 3] = cv2.dilate(view[:, :, 3], np.ones((k + 2, k + 2), 'u1')); out = cv2.remap(small, a * PPM + flat.HALF - .5, b * PPM + flat.HALF - .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 255))
    return (c0, r0), out, cv2.magnitude(a, b)
