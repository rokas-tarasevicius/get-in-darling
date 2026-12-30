"""Choose clear sight lines first. Keep signed URLs and image buffers in memory only."""
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from math import atan2, cos, degrees, hypot, radians, sin, tan
import json
import os
from pathlib import Path
import threading
import time

import cv2
import numpy as np
import requests
from scipy.spatial import cKDTree
import shapely

from catalog import grid

cv2.setNumThreads(1)
MARGIN = 2
TAN = tan(radians(60))
local = threading.local()


class World:
    def __init__(self, root):
        self.root = root
        self.data = np.load(root / 'photos/catalog.npy', mmap_mode='r')
        self.xy = np.column_stack((self.data['x'], self.data['z']))
        self.tree = cKDTree(self.xy)
        self.corrected = self.xy.copy()
        self.update_positions()
        self.load_walls()

    def update_positions(self):
        # The raw tile point may be inside the wrong block. Apply trajectory
        # corrections before casting even the first ray.
        self.stamps = getattr(self, 'stamps', {})
        for file in (self.root / 'poses').glob('*.json'):
            stamp = file.stat().st_mtime_ns
            if self.stamps.get(file.stem) == stamp:
                continue
            poses = self.poses(file.stem, stamp)
            shots = [key for key in poses if key.isdigit()]
            if shots:
                ids = np.array(shots, dtype=np.int64)
                rows = np.searchsorted(self.data['id'], ids)
                rows = np.minimum(rows,len(self.data)-1)
                ok = self.data['id'][rows] == ids
                pts = np.array([[poses[i]['x'],poses[i]['z']] for i in shots])
                self.corrected[rows[ok]] = pts[ok]
            self.stamps[file.stem] = stamp

    def load_walls(self):
        root = self.root
        with open(root / 'photos/rings.json') as file:
            rings = json.load(file)
        self.walls = shapely.STRtree([shapely.Polygon(np.reshape(b[0], (-1, 2)),
            [np.reshape(h, (-1, 2)) for h in b[1:]]) for b in rings])

    def clear(self, origins, targets):
        lines = shapely.linestrings(np.stack([origins, targets], axis=1))
        ok = np.ones(len(lines), bool)
        ok[self.walls.query(lines, predicate='intersects')[0]] = False
        return ok

    @lru_cache(32)
    def poses(self, seq, modified):
        try:
            return json.loads((self.root / 'poses' / (seq + '.json')).read_bytes())['poses']
        except (OSError, ValueError, KeyError):
            return {}

    def pose(self, seq, image):
        if not seq or not seq.replace('-', '').replace('_', '').isalnum():
            return None
        try:
            stamp = (self.root / 'poses' / (seq + '.json')).stat().st_mtime_ns
        except FileNotFoundError:
            return None
        return self.poses(seq, stamp).get(image)


class Wall:
    def __init__(self, f):
        self.f = f
        self.a = np.array(f['a'])
        vector = f['b'] - self.a
        self.length = float(np.linalg.norm(vector))
        self.u = vector / self.length
        self.n = np.array([-self.u[1], self.u[0]])
        self.height = max(0.5, f['ridge'] - f['base'], f.get('measuredTop',0)) + 2
        self.mid = self.a + vector / 2

    def candidates(self, world, rough):
        # Each strip needs a view of its own, even on a long or partly hidden wall.
        indices = np.array(world.tree.query_ball_point(self.mid, 40 + self.length / 2), int)
        if not len(indices):
            return []
        xy = world.corrected[indices]
        offset = (xy - self.a) @ self.u
        distance = (xy - self.a) @ self.n
        keep = (distance >= 1.25) & (distance <= 35.4)
        indices, xy, offset, distance = (a[keep] for a in (indices, xy, offset, distance))
        if not len(indices):
            return []
        rows = world.data[indices]
        pano = rows['pano']
        year = (rows['time'] / 31557600000 + 1970)
        angle = np.radians(rows['angle'] - 1.46)
        scores = []
        count = int(np.ceil(self.length / (10 if rough else 7)))
        stations = [self.length * (i + .5) / count for i in range(count)]
        # A corner can hide the centre and still reveal most of the shop from
        # two positions. Check both ends whenever no strip centre was seen.
        for i,x in enumerate(stations + [self.length*.1, self.length*.9]):
            if i == count and scores:
                break
            target = self.a + self.u * x
            along = np.abs(offset - x)
            radius = np.hypot(along, distance)
            facing = ((target[0] - xy[:, 0]) * np.sin(angle) - (target[1] - xy[:, 1]) * np.cos(angle)) / radius
            ok = (along < distance * TAN + .4) & (radius < 35.5) & (pano | (facing > .61))
            # A panorama can see the roof. Favour more recent photographs at street level.
            tier = np.select([pano & (year >= 2024), pano & (year >= 2023),
                              (~pano) & (year >= 2022) & (year < 2023)], [3,2,1])
            bonus = rows['quality'] + np.where(pano, 0, 5 * (facing - 1))
            score = (year - 2026)*.24 + tier*3 + bonus - along/distance - abs(distance-8)*.065
            score -= (distance < 3.5)*18 + (radius > 25)*3
            order = np.argsort(-score)
            order = order[ok[order]][:140]
            if not len(order):
                continue
            visible = world.clear(xy[order], np.tile(target + self.n * .28, (len(order), 1)))
            ranked = order[visible]
            used = []
            for j in ranked:
                if used and np.min(np.linalg.norm(xy[used] - xy[j], axis=1)) < 1.2:
                    continue
                used.append(j)
                if len(used) >= (2 if rough else 5):
                    break
            if not rough and len(ranked):
                for k in [3,2,1,0]:
                    group = ranked[tier[ranked] == k]
                    if len(group):
                        used.append(group[0])
            scores.extend(str(v) for v in rows['id'][used])
        return list(dict.fromkeys(scores))


def request(url, key=None, ids=None):
    if not hasattr(local, 'session'):
        local.session = requests.Session()
        local.session.headers.update({'User-Agent': 'research-script'})
    headers = {'Authorization': 'OAuth ' + key} if key else {}
    params = None
    if ids:
        params = {'image_ids': ','.join(ids), 'fields': 'id,thumb_original_url,computed_geometry,'
                  'computed_rotation,captured_at,sequence,camera_type,camera_parameters,width,height,creator'}
    for attempt in range(3):
        try:
            r = local.session.get(url, headers=headers, params=params, timeout=(6, 18),
                                  allow_redirects=not key)
            if r.status_code == 200:
                return r.json().get('data', []) if ids else r.content
            if r.status_code == 429:
                time.sleep(8 * (attempt + 1))
            elif r.status_code in (400, 401, 403, 404):
                break
        except (ValueError, requests.RequestException):
            pass  # HTTP exceptions can contain signed URLs.
        time.sleep(1 + attempt)
    return None


class Source:
    def __init__(self, threads=6):
        self.key = Path(os.environ['MAPILLARY_KEY_FILE']).read_text().strip()
        self.pool = ThreadPoolExecutor(threads)
        self.meta = OrderedDict()
        self.frames = OrderedDict()
        self.failures = 0
        self.loaded = 0

    def prepare(self, ids):
        missing = [i for i in dict.fromkeys(ids) if i not in self.meta]
        for i in range(0, len(missing), 48):
            chunk = missing[i:i + 48]
            items = request('https://graph.mapillary.com/images', self.key, chunk)
            if items is None:
                raise ConnectionError('Image catalogue unavailable')
            for item in items:
                self.meta[str(item['id'])] = item
            while len(self.meta) > 4000:
                self.meta.popitem(last=False)

    def load(self, image):
        if image not in self.meta:
            return None
        if image in self.frames:
            self.frames.move_to_end(image)
        else:
            url = self.meta[image].get('thumb_original_url')
            if not url or not url.startswith('https://'):
                return None
            self.frames[image] = self.pool.submit(request, url)
            while len(self.frames) > 44:
                self.frames.popitem(last=False)
        return self.frames[image]

    @lru_cache(4)
    def decode(self, image):
        data = self.load(image)
        buf = data and data.result()
        if not buf:
            self.failures += 1
            return None
        self.loaded += 1
        width = self.meta[image].get('width') or 0
        flags = cv2.IMREAD_REDUCED_COLOR_2 if width > 8300 else cv2.IMREAD_COLOR
        return cv2.imdecode(np.frombuffer(buf, np.uint8), flags | cv2.IMREAD_IGNORE_ORIENTATION)


class View:
    def __init__(self, world, wall, m):
        self.wall_length = wall.length
        self.id = str(m['id'])
        self.seq = str(m.get('sequence', ''))
        self.provider = m.get('provider', 'Mapillary')
        self.url = m.get('url', 'https://www.mapillary.com/app/?pKey=' + self.id)
        self.licence = m.get('licence', 'CC BY-SA 4.0')
        self.date = time.strftime('%Y-%m-%d', time.gmtime(m['captured_at'] / 1000))
        self.owner = m['creator']['username']
        if not self.owner:
            raise ValueError('No attribution')
        pose = world.pose(self.seq, self.id)
        self.kind = m['camera_type']
        self.params = m.get('camera_parameters') or []
        self.method, self.sure = 'raw', .2
        if self.provider != 'Mapillary':
            self.C = np.asarray(m['point'])
            self.h, self.sure, self.method = 1.6, .08, 'EXIF'
            t = radians(m['bearing'] - 1.46)
            self.R = np.array([[cos(t),0,sin(t)],[0,-1,0],[sin(t),0,-cos(t)]])
        elif pose:
            self.C = np.array([pose['x'], pose['z']])
            self.h = pose['y'] - wall.f['pavement']
            self.R = np.array(pose['R'], float).reshape(3, 3)
            self.sure, self.method = float(pose['sure']), pose['method']
            lens = pose.get('lens', {})
            self.kind = lens.get('type') or self.kind
            self.params = lens.get('parameters') or self.params
            if not .6 < self.h < 4.5:
                self.h = pose['h'] - .12
                self.sure = min(self.sure, .3)
        else:
            lon, lat = m['computed_geometry']['coordinates']
            e, n = grid.transform(lon, lat)
            self.C = np.array([e - 530000, 180000 - n])
            self.h = 2.18
            t = radians((lon + 2) * sin(radians(lat)))
            self.R = cv2.Rodrigues(np.array(m['computed_rotation'], float))[0] @ np.array(
                [[cos(t), 0, -sin(t)], [-sin(t), 0, -cos(t)], [0, 1, 0]])
        self.pano = self.kind in ('spherical', 'equirectangular')
        if not self.pano and (self.kind not in ('fisheye', 'perspective') or len(self.params) < 3):
            raise ValueError('Unsupported lens')
        self.d = float((self.C - wall.a) @ wall.n)
        self.x = float((self.C - wall.a) @ wall.u)
        if not 1.35 <= self.d <= 35:
            raise ValueError('Wrong side or distance')
        reach = min(TAN * self.d, (35**2 - self.d**2)**.5)
        self.left, self.right = max(-MARGIN, self.x - reach), min(wall.length + MARGIN, self.x + reach)
        if self.left >= wall.length or self.right <= 0:
            raise ValueError('Too oblique')
        self.sample = np.linspace(self.left, self.right, max(3, int((self.right - self.left) * 4) + 1))
        targets = wall.a + wall.n * .28 + self.sample[:, None] * wall.u
        self.clear = world.clear(np.broadcast_to(self.C, targets.shape), targets)
        if not np.any(self.clear & (self.sample > -.15) & (self.sample < wall.length+.15)):
            raise ValueError('Occluded')
        self.dx = self.R @ [wall.u[0], 0, wall.u[1]]
        self.dy = self.R[:, 1]
        self.origin = self.R @ [wall.a[0] - self.C[0], -self.h, wall.a[1] - self.C[1]]

    def record(self):
        inside = self.clear & (self.sample >= 0) & (self.sample <= self.wall_length)
        x = float(np.median(self.sample[inside])) if inside.any() else np.clip(self.x, 0, self.wall_length)
        return dict(id=self.id, owner=self.owner, sequence=self.seq, date=self.date,
                    distance=round(hypot(self.d, self.x - x), 2), angle=round(degrees(atan2(abs(self.x - x), self.d)), 1),
                    x=round(self.x, 2), targetX=round(float(x),2), depth=round(self.d, 2), h=round(self.h, 2), method=self.method, sure=self.sure,
                    provider=self.provider, licence=self.licence, url=self.url, lens=self.kind,
                    balance=dict(method='none',applied=False,gainRGB=[1,1,1]))
