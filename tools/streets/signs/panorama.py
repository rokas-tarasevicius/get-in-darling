"""First-pass views of fascia height, directly from the spherical camera images."""
import argparse
import json
import math
import os
import time
import shutil
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
import requests
from scipy.spatial import cKDTree
from sources import DATA, HEADERS, TO

cv2.setNumThreads(1)
BASE = DATA.parent
VIEWS = DATA / 'views'
PPM = 96
MARGIN = 1.5
TOP = 5
BOTTOM = 1.5


def key(f):
    return f"{f['building']}_{f['edge']}"


def jobs(fronts, limit=0, missing_only=False):
    catalogue = np.load(BASE/'photos/catalog.npy', mmap_mode='r')
    rows = catalogue[catalogue['pano'] & (catalogue['time'] > 1672531200000)]
    coords = np.column_stack([rows['x'], rows['z']])
    tree = cKDTree(coords)
    groups = defaultdict(list)
    available = set()
    if missing_only:
        for front in json.loads((BASE/'photos/fronts.json').read_text()):
            path = BASE/'photos'/front['key']/'meta.json'
            if path.exists():
                m = json.loads(path.read_text())
                if m['pictures'] and m['sure'] >= .30 and m['coverage'] >= .4:
                    available.update((front['building'],e) for e in front['edges'])
    for f in fronts:
        if (f['building'],f['edge']) in available or (missing_only and not f['shops']):
            continue
        if missing_only and (VIEWS/'registered'/(key(f)+'.json')).exists():
            continue
        state = VIEWS/(key(f)+'.json')
        if state.exists():
            m = json.loads(state.read_text())
            if (m.get('a'),m.get('b')) == (f['a'],f['b']):
                continue
            raise ValueError('Review changed survey wall '+key(f))
        if f['length'] < 1.8:
            continue
        a, b = np.array(f['a']), np.array(f['b'])
        mid, t = (a+b)/2, (b-a)/f['length']
        near = tree.query_ball_point(mid, 23)
        if not near:
            continue
        v = coords[near]-mid
        depth = v @ [-t[1], t[0]]
        lateral = np.abs(v @ t)
        age = (1798761600000-rows['time'][near])/31557600000
        score = lateral + .6*np.abs(depth-7.5) + 4*age - rows['quality'][near]
        score[(depth < 3) | (depth > 19) | (lateral > depth*1.4)] = 100
        for j in np.argsort(score)[:4]:
            if score[j] >= 100:
                break
            i = str(rows['id'][near[j]])
            failure = DATA/'pano'/(i+'.retry')
            if failure.exists() and time.time()-failure.stat().st_mtime < 6*3600:
                continue
            if limit and len(groups)>=limit and i not in groups:
                break
            groups[i].append(f)
            break
    return groups


def get_image(i):
    for folder in (DATA/'pano', BASE/'read/pano', BASE/'hand/panoramas'):
        file = folder / (i+'.jpg')
        if file.exists() and file.with_suffix('.json').exists():
            return json.loads(file.with_suffix('.json').read_text()), cv2.imread(str(file))
    token = Path(os.environ['MAPILLARY_KEY_FILE']).read_text().strip()
    for retry in range(3):
        try:
            r = requests.get('https://graph.mapillary.com/'+i, headers={**HEADERS, 'Authorization':'OAuth '+token},
                             params={'fields':'id,thumb_original_url,computed_geometry,computed_rotation,creator,captured_at'}, timeout=18)
            r.raise_for_status()
            m = r.json()
            if not m.get('computed_rotation') or not m.get('computed_geometry'):
                return None, None
            img = requests.get(m.pop('thumb_original_url'), headers=HEADERS, timeout=35)
            img.raise_for_status()
            im = cv2.imdecode(np.frombuffer(img.content, np.uint8), cv2.IMREAD_COLOR)
            if im is None:
                continue
            file = DATA/'pano'/(i+'.jpg')
            file.write_bytes(img.content)
            file.with_suffix('.json').write_text(json.dumps(m))
            return m, im
        except (requests.RequestException, KeyError, ValueError):
            time.sleep(1+retry)
    return None, None


def flatten(f, m, im):
    ex, north = TO.transform(*m['computed_geometry']['coordinates'][:2])
    a, b = np.array(f['a']), np.array(f['b'])
    t = (b-a)/f['length']
    c = np.array([ex-530000, 180000-north])
    depth = (c-a) @ [-t[1], t[0]]
    if depth < 2:
        return
    w = int((min(f['length'], 40)+MARGIN*2)*PPM)
    u = np.arange(w, dtype='f')/PPM-MARGIN
    y = TOP-2.3-np.arange(int((TOP-BOTTOM)*PPM), dtype='f')[:, None]/PPM
    x, z = (a-c).astype('f')[:, None]+t.astype('f')[:, None]*u
    angle = math.radians(1.868*math.sin(math.radians(51.513)))
    cos, sin = math.cos(angle), math.sin(angle)
    R = cv2.Rodrigues(np.array(m['computed_rotation'], dtype='d'))[0]
    R = (R @ [[cos, -sin, 0], [-sin, -cos, 0], [0, 0, 1]]).astype('f')
    right, down, forward = [r[0]*x+r[1]*z+r[2]*y for r in R]
    h, width = im.shape[:2]
    sx = width*(.5+np.arctan2(right, forward)/(2*math.pi))
    sy = h*(.5+np.arctan2(down, np.hypot(right, forward))/math.pi)
    flat = cv2.remap(im, sx, sy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
    date = datetime.fromtimestamp(m['captured_at']/1000, timezone.utc).date().isoformat()
    photo = dict(id=str(m['id']), owner=m['creator']['username'], date=date)
    meta = dict(photo=photo, a=f['a'], b=f['b'], depth=float(depth), along=float((c-a)@t), width=width,
                ppm=PPM, margin=MARGIN, top=TOP)
    cv2.imwrite(str(VIEWS/(key(f)+'.jpg')), flat, [cv2.IMWRITE_JPEG_QUALITY, 96])
    (VIEWS/(key(f)+'.json')).write_text(json.dumps(meta))


def render(item, retain=True):
    i, fronts = item
    if shutil.disk_usage(DATA).free < 22*1024**3:
        raise OSError('Shared disk reserve reached')
    path = DATA/'pano'/(i+'.jpg')
    present = path.exists()
    meta, image = get_image(i)
    if image is not None:
        for f in fronts:
            flatten(f, meta, image)
        if not retain and not present:
            path.unlink(missing_ok=True)
            path.with_suffix('.json').unlink(missing_ok=True)
    if image is None or any(not (VIEWS/(key(f)+'.json')).exists() for f in fronts):
        # Let a neighbouring camera try this wall on the next bounded pass.
        path.with_suffix('.retry').touch()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--priority', type=int, default=0)
    parser.add_argument('--limit', type=int, default=0)
    parser.add_argument('--missing-only', action='store_true')
    args = parser.parse_args()
    for folder in [DATA/'pano', VIEWS]:
        folder.mkdir(exist_ok=True)
    groups = jobs((f for f in json.loads((DATA/'streets.json').read_text()) if f['priority'] <= args.priority),
                  args.limit, args.missing_only)
    print(len(groups), 'panoramas', flush=True)
    with ThreadPoolExecutor(3) as pool:
        for j, _ in enumerate(pool.map(lambda job:render(job, not args.missing_only), groups.items())):
            if j % 25 == 0:
                print(j, 'processed', flush=True)
