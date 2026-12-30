"""Join current measurements to the camera bench for the same tile and ordered edges."""
import hashlib
import json
import os
import sys
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
import re

import cv2
import numpy as np

sys.path.append(str(Path(__file__).resolve().parent.parent/'hand'))
from lens import inside, through

ROOT = Path(os.environ['STREETS'])
WORK = ROOT/'skins'
TILE = re.compile(r'(-?\d+_-?\d+)(?:\..+)?\.json')
FIRST = {
    'greek-street': ['279088481/0','279322539/2','279541961/4','279541965/3','279541968/5','279171107/2','279541960/3'],
    'regent-street': ['290477751/7','210449303/6','289668446/16'],
}


def read(p):
    return json.loads(p.read_bytes())


def write(p,data):
    p.parent.mkdir(parents=True,exist_ok=True)
    tmp = p.with_name(f'.{p.name}.{os.getpid()}')
    tmp.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')
    tmp.replace(p)


def signature(data):
    return hashlib.sha256(json.dumps(data,sort_keys=True,separators=(',',':')).encode()).hexdigest()


def key(f):
    return str(f['building'])+'/'+str(f['edges'][0])


def measurements():
    # Match the hand reader's precedence without writing its conflicts report.
    found,claimed = {},set()
    paths = [p for p in (ROOT/'read/hand').glob('*.json') if TILE.fullmatch(p.name)]
    for p in sorted(paths,key=lambda p:(p.stat().st_mtime_ns,p),reverse=True):
        data = read(p)
        assert data['v']==1 and TILE.fullmatch(p.name)[1]==data['tile']
        for f in data['fronts']:
            edges = {(f['building'],e) for e in f['edges']}
            if edges & claimed: continue
            found[(data['tile'],key(f))]=f
            claimed.update(edges)
    return found


def axes(q,shot):
    start = np.array(q['a'])
    along = np.subtract(q['b'],start)
    along /= np.linalg.norm(along)
    normal = np.array([-along[1],along[0]])
    v = np.array([shot['x'],shot['z']])-start
    return along,normal,float(v@along),float(v@normal+q['push'])


def picture(shot):
    """Panoramas lie together; an ordinary photograph says itself where it is."""
    return ROOT/shot['file'] if 'file' in shot else ROOT/'hand/panoramas'/(shot['id']+'.jpg')


def sharp(image, shot, d):
    """Pixels a metre straight opposite, d metres away."""
    return min(shot.get('sharp',1e9),shot['lens']['f']*max(image.shape[:2])/d) if 'lens' in shot else image.shape[1]/(2*np.pi*d)


def shows(q, shot, x, y):
    """Where on the wall a picture has anything at all: a panorama everywhere, a straightened photograph only the stretch it was made for."""
    if 'lens' not in shot: return True
    return (x > shot['span'][0]) & (x < shot['span'][1]) if 'span' in shot else True


def cameras(q, shots, limit=10):
    """The nearest pictures, spread along the front, and of every drive the best two: another day has other people, other vans and other light."""
    choices = []
    for shot in shots:
        if shot['day'] < q.get('since', '2024-01') or shot.get('unfitted') or not shot.get('by') or not picture(shot).is_file(): continue
        if shot.get('front', q.get('key')) != q.get('key'): continue
        _, _, x, d = axes(q, shot)
        if 2.2 < d < q.get('far', 24) and -1.3*d < x < q['length']+1.3*d: choices.append((shot, x, d))
    L = q['length']; rate = lambda c, u: abs(c[1]-L*u)+abs(c[2]-7)*.25+c[0].get('late', 0); picked = []
    def take(c): choices.remove(c); picked.append(c)
    for u in (.5, .22, .78):
        if choices: take(min(choices, key=lambda c: rate(c, u)))
    runs = {}
    for c in choices: runs.setdefault(c[0].get('run') or c[0]['day'], []).append(c)
    for group in sorted(runs.values(), key=lambda g: min(rate(c, .5) for c in g))[:4]:
        if len(picked) < limit-2 and not any((p[0].get('run') or p[0]['day']) == (group[0][0].get('run') or group[0][0]['day']) for p in picked):
            for c in sorted(group, key=lambda c: rate(c, .5))[:2]: take(c)
    for u in (.5, .04, .96, .5, .3, .7, .5):
        if choices and len(picked) < limit: take(min(choices, key=lambda c: rate(c, u)))
    return [c[0] for c in picked]


@lru_cache(maxsize=16)
def bench_of(name, at): return read(ROOT/'hand'/name/'street.json')['shots']


def others(streets, own):
    """The pictures of other benches a front lies on as well: on a corner, on a square, or where a street was opened twice. A long front needs all there are."""
    have, out = {s.get('id') for s in own}, []
    for name in streets:
        try: shots = bench_of(name, (ROOT/'hand'/name/'street.json').stat().st_mtime)
        except (OSError, ValueError): continue
        for s in shots:
            if s['id'] not in have and not s.get('unfitted') and s.get('by'): have.add(s['id']); out.append(dict(s, late=s.get('late', 0)+1.5))
    return out


def project(image,q,shot,x,y,out=0.):
    """Sample the registered panorama at actual measured surface depth. Positive out faces the street."""
    t,n,camera,depth=axes(q,shot)
    u=x-camera
    d=out-depth
    v=y-shot['h']
    a,b = u*t[0]+d*n[0],u*t[1]+d*n[1]
    X,Y,Z = (r[0]*a+r[1]*v+r[2]*b for r in shot['R'])
    if 'lens' in shot: return through(image,shot['lens'],X,Y,Z)
    h,w=image.shape[:2]
    col=(.5+np.arctan2(X,Z)/(2*np.pi))*w-.5
    row=(.5+np.arctan2(Y,np.hypot(X,Z))/np.pi)*h-.5
    return cv2.remap(image,col.astype(np.float32),row.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)


_images=OrderedDict(); CACHE=int(os.environ.get('SKINS_CACHE', 344))


def pano(shot):
    file = picture(shot)
    ident=(file,file.stat().st_mtime_ns)
    if ident in _images:
        _images.move_to_end(ident)
        return _images[ident]
    data = cv2.imread(str(file),cv2.IMREAD_COLOR|cv2.IMREAD_IGNORE_ORIENTATION)
    if data is None: raise ValueError('unreadable panorama')
    # The same JPEG supplies the alignment probe, both resolutions and
    # adjacent houses. Keep only a small street-local working set.
    data.setflags(write=False)
    _images[ident]=data
    while sum(i.nbytes for i in _images.values())>CACHE*1024**2:
        _images.popitem(last=False)
    return data


def skin_key(front):
    """Exactly skinKey in src/contracts/skins.ts, including JS rounding at half a centimetre."""
    from math import floor
    values=[front['length']]
    for h in front['houses']:
        values.extend([h['x0'],h['x1'],h['top'],h['ground']['top']])
        for storey in h['storeys']:
            for window in storey['windows']:
                values.extend(window[k] for k in ('x','w','y0','y1'))
    a=0x811c9dc5
    for value in values:
        n=floor(value*100+.5)
        for shift in (0,8,16,24):
            a=((a^((n>>shift)&255))*0x01000193)&0xffffffff
    return f'{a:08x}'
