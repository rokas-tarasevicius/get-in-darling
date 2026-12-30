"""Coordinates and the atomic sequence hand-off. All matrices act on columns."""
import re
from collections import defaultdict

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial.transform import Rotation

from survey import WORK, ROOT, read, write, world


def frame(lon, lat):
    # True east points slightly north of grid east here. OpenSfM uses east/north/up.
    a = np.radians((lon+2) * np.sin(np.radians(lat)))
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0., -s], [-s, 0., -c], [0., 1., 0.]])


class Map:
    def __init__(self):
        data = read(WORK / 'map.json')
        x, z, nx, nz, self.step = data['grid']
        self.origin = np.array([x, z])
        self.y = np.memmap(WORK/'terrain.f32', 'f4', mode='r', shape=(nz, nx))
        self.walls = np.array(data['walls'])
        self.roads = data['roads']

    def ground(self, xz):
        return map_coordinates(self.y, ((xz - self.origin)/self.step).T[::-1], order=1, mode='nearest')


def records(tags=None, only=None):
    meta = {}
    for folder in sorted((WORK/'meta').iterdir()):
        if tags and folder.name not in tags:
            continue
        for f in sorted(folder.glob('*.json')):
            for m in read(f):
                if only is not None and m["id"] not in only:
                    continue
                if m.get('computed_rotation') and m.get('computed_geometry') and m.get('sequence'):
                    meta[m['id']] = m
    return meta


def raw(meta):
    loc = np.array([m["computed_geometry"]["coordinates"] for m in meta.values()])
    if not len(loc):
        return {}
    matrices = Rotation.from_rotvec([m["computed_rotation"] for m in meta.values()]).as_matrix()
    return {i: (c, r @ frame(*ll)) for i, c, r, ll in zip(meta, world(loc), matrices, loc)}


def publish(city, meta, raw_poses, fits, heights):
    groups = defaultdict(dict)
    for i, m in meta.items():
        xz, R = raw_poses[i]
        seq = m["sequence"]
        h = heights.get(seq, 2.3)
        fit = fits.get(i, {})
        pos = np.array(fit.get('xz', xz))
        lens = dict(type=m.get("camera_type"), width=m.get("width"), height=m.get("height"),
                    parameters=m.get("camera_parameters", []))
        groups[seq][i] = dict(x=float(pos[0]), z=float(pos[1]), h=h, R=fit.get('R', R),
                              lens=lens, sure=fit.get("sure", 0.12), method=fit.get("method", "raw"),
                              cluster=m.get("cluster"), captured=m["captured_at"])
        if 'anchor' in fit:
            groups[seq][i].update(anchor=fit['anchor'],scale=fit['scale'])
    for seq, batch in groups.items():
        if not re.fullmatch(r'[A-Za-z0-9_-]+', seq):
            continue
        name = ROOT / 'poses' / (seq+'.json')
        obj = read(name) if name.exists() else dict(v=1, sequence=seq, poses={})
        ground = city.ground(np.array([[q['x'], q['z']] for q in batch.values()]))
        for (i, q), g in zip(batch.items(), ground):
            if q['method'] == 'raw' and obj['poses'].get(i, {}).get('method', 'raw') != 'raw':
                continue
            q.update(x=round(q['x'], 4), z=round(q['z'], 4), y=round(float(g)+q["h"], 3),
                     R=np.round(q["R"], 9).tolist())
            obj['poses'][i] = q
        write(name, obj)
    print("published", len(meta), "poses in", len(groups), "sequences,", len(fits), "adjustments", flush=True)


if __name__ == '__main__':
    m = records()
    publish(Map(), m, raw(m), {}, {})
