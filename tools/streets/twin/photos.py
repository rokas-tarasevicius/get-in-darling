"""Reproject Mapillary spheres into the same rectilinear lens as camera.ts."""
import concurrent.futures
import datetime
import json
import math
import os
from pathlib import Path
import time
import urllib.request

import cv2
import numpy as np

cv2.setNumThreads(1)
HERE = Path(__file__).parent
ROOT = Path(os.environ.get('TWIN_DIR', 'data/work/twin')).resolve()
W, H = 960, 540
VIEWS = json.loads((HERE / 'views.json').read_text())
FIELDS = 'id,thumb_original_url,computed_geometry,computed_rotation,captured_at,sequence,camera_type,creator'


def fetch(i):
    # Keep signed URLs in memory. Never include the access header on the CDN request.
    key = Path(os.environ['MAPILLARY_KEY_FILE']).read_text().strip()
    req = urllib.request.Request(f'https://graph.mapillary.com/{i}?fields={FIELDS}',
                                 headers={'User-Agent': 'Mozilla/5.0', 'Authorization': 'OAuth ' + key})
    with urllib.request.urlopen(req, timeout=25) as response:
        meta = json.load(response)
    url = meta.pop('thumb_original_url')
    if not url.startswith('https://') or meta['camera_type'] not in ('spherical', 'equirectangular'):
        raise ValueError('Expected a panorama')
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=60) as response:
        pano = cv2.imdecode(np.frombuffer(response.read(), np.uint8), cv2.IMREAD_COLOR)
    if pano is None or abs(pano.shape[1] / pano.shape[0] - 2) > .03:
        raise ValueError('Bad panorama')
    return meta, pano


def freeze(p, m):
    # The first survey freezes the registration too. Never change a benchmark
    # camera behind the judge's back when a sequence is surveyed again.
    from pyproj import Transformer
    lon, lat = m['computed_geometry']['coordinates']
    e, n = Transformer.from_crs(4326, 27700, always_xy=True).transform(lon, lat)
    x, z = e - 530000, 180000 - n
    a = math.radians((lon + 2) * math.sin(math.radians(lat)))
    c, s = math.cos(a), math.sin(a)
    # Grid east, up, south -> true east, north, up -> OpenSfM right, down, forward.
    R = cv2.Rodrigues(np.array(m['computed_rotation'], dtype=float))[0] @ [[c, 0, -s], [-s, 0, -c], [0, 1, 0]]
    h, method = (1.8 if p['foot'] else 2.3), 'estimated'
    poses = ROOT.parent / 'poses' / (m['sequence'] + '.json')
    if poses.exists():
        r = json.loads(poses.read_text())['poses'].get(p['id'])
        if r and r['sure'] >= .4:
            x, z, h, R, method = r['x'], r['z'], r['h'], np.array(r['R']), r['method']
    return dict(key=p['key'], group=p['group'], street=p['name'], landmark=p['landmark'],
                id=p['id'], date=datetime.datetime.fromtimestamp(m['captured_at']/1000, datetime.UTC).date().isoformat(),
                x=round(x, 3), z=round(z, 3), height=round(h, 3), registration=method, yaw=p['yaw'],
                R=R.round(8).tolist())


def perspective(pano, rotation, yaw, pitch, roll=0, fov=75):
    # Pixel centres on the image plane. Positive pitch is up, positive roll
    # lowers the camera's right edge. Three uses -Z forward and YXZ rotations.
    a, b, r = np.deg2rad([yaw, pitch, roll])
    c, s, u, v = np.cos(a), np.sin(a), np.cos(b), np.sin(b)
    basis = np.array([[c, -s*v, s*u], [0, u, v], [s, c*v, -c*u]])
    basis = basis @ [[np.cos(r), np.sin(r), 0], [-np.sin(r), np.cos(r), 0], [0, 0, 1]]
    transform = (rotation @ basis).astype(np.float32)
    f = W / (2 * math.tan(math.radians(fov)/2))
    x = (np.arange(W, dtype=np.float32) + .5 - W/2) / f
    y = (H/2 - .5 - np.arange(H, dtype=np.float32)[:, None]) / f
    right, down, front = [x*i + y*j + k for i, j, k in transform]
    h, w = pano.shape[:2]
    mx = (.5 + np.arctan2(right, front) / (2*np.pi)) * w - .5
    my = (.5 + np.arctan2(down, np.hypot(right, front)) / np.pi) * h - .5
    return cv2.remap(pano, mx, np.clip(my, 0, h-1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def build(p):
    directory = ROOT / 'photos' / p['id']
    directory.mkdir(exist_ok=True, parents=True)
    stamp = directory / 'source.json'
    if stamp.exists() and all((directory / (k+'.jpg')).exists() for k, *_ in VIEWS):
        old = json.loads(stamp.read_text())['camera']
        if p.get('R') and old == p:
            return old
        if 'R' not in p and old['key'] == p['key'] and old['yaw'] == p['yaw']:
            return old
    for attempt in range(3):
        try:
            m, pano = fetch(p['id'])
            camera = p if 'R' in p else freeze(p, m)
            for k, angle, pitch in VIEWS:
                view = perspective(pano, np.array(camera['R']), camera['yaw'] + angle, pitch)
                if not cv2.imwrite(str(directory / (k+'.jpg')), view, [cv2.IMWRITE_JPEG_QUALITY, 94]):
                    raise OSError('Could not write photo')
            source = dict(camera=camera, owner=m['creator']['username'], sequence=m['sequence'],
                          url='https://www.mapillary.com/app/?pKey='+p['id'],
                          licence='CC BY-SA 4.0', changes='Rectilinear crops from panorama')
            stamp.write_text(json.dumps(source, ensure_ascii=False))
            return camera
        except Exception as error:
            if attempt == 2:
                print(p['key'], p['id'], type(error).__name__, getattr(error, 'code', ''), flush=True)
                return None
            time.sleep(2**attempt)


def prepare(rows):
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        for n, row in enumerate(pool.map(build, rows), 1):
            if n % 10 == 0:
                print(f'{n}/{len(rows)} photos checked', flush=True)
            yield row


if __name__ == '__main__':
    import sys
    rows = json.loads((HERE / 'places.json').read_text())
    if None in list(prepare([p for p in rows if len(sys.argv)==1 or p['key'] in sys.argv[1:]])):
        raise SystemExit('Photo unavailable. Check MAPILLARY_KEY_FILE and retry.')
