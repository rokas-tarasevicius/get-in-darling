"""The photographed road as a driver sees it, before it lands: lays the pages of now beside the loop's (nothing in the repository changes) and drives past them in the game.
  python tools/streets/floor/eye.py high-holborn@1 dean-street@0 …      a picture every 45 m along these sections, in $STREETS/floor/eye.jpg     [--every 30] [--at x,z,look …] [--drawn: without the photographs, below each] [--weather rain --time 21:30] [--landed: the pages of this checkout as they are] [--most 12]
  python tools/streets/floor/eye.py --new                               the sections of `look.py`'s last page"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

import pack
import trust
from city import BLOCK, ROOT, WORK, Patch, bench, read

HERE = Path(__file__).resolve().parents[3]; EYE = WORK / 'eye'; WIDE, HIGH = 960, 540


def lay():
    """All pages as the loop would lay them now, in a folder of our own. They begin as those of this checkout, so that only new ones are packed."""
    dest = EYE / pack.DEST; notes = EYE / 'pages.json'
    if not dest.exists(): dest.parent.mkdir(parents=True); shutil.copytree(HERE / pack.DEST, dest); shutil.copy(WORK / 'pages.json', notes)
    pack.NOTES = notes; pack.thank = lambda *_: None; pack.main(EYE); (EYE / 'pages-next.json').replace(notes); return dest


def poses(name, every):
    """In the lane that has most photograph ahead, on its proper side of the road: left of the middle, the way the traffic goes."""
    r, st = read(WORK / 'reports' / (name + '.json')), bench(name.partition('@')[0]); b = np.array(r['blocks']); x0, z0 = b.min(axis=0) * BLOCK; x1, z1 = (b.max(axis=0) + 1) * BLOCK; patch = Patch(x0 + .01, z0 + .01, x1 - .01, z1 - .01, 2.); strip = trust.Strip(st['axis'], Patch(x0 + .01, z0 + .01, x1 - .01, z1 - .01)); cover = np.zeros(patch.road.shape, 'f4'); out = []
    for x, z in r['blocks']:
        t = cv2.imread(str(pack.STORE / f'{x}_{z}' / f'{name}-trust.png'), 0)
        if t is not None: c, w = x * 64 - patch.c0, z * 64 - patch.r0; cover[max(0, w):w + 64, max(0, c):c + 64] = t[max(0, -w):, max(0, -c):][:cover[max(0, w):w + 64, max(0, c):c + 64].shape[0], :cover[max(0, w):w + 64, max(0, c):c + 64].shape[1]] / 255.
    pull = lambda a: cv2.remap(np.float32(a), np.float32(strip.x * 2 - patch.c0 - .5), np.float32(strip.z * 2 - patch.r0 - .5), cv2.INTER_LINEAR); cover, road = pull(cover * patch.road), pull(patch.road); d = (np.arange(cover.shape[1]) + .5 - strip.half) * trust.CELL
    lane = cv2.blur(cover, (11, 1)); free = cv2.erode(np.uint8(road > .5), np.ones((1, 9), 'u1')) > 0; n = lambda m: int(m / trust.CELL)
    for s in np.arange(r['start'] + every / 2, r['start'] + r['length'], every):
        i = int(np.searchsorted(strip.s, s)); best = (0.,)
        for way in (1, -1):
            j = np.clip(i + way * np.arange(n(3), n(24)), 0, len(strip.s) - 1); score = lane[j].mean(axis=0) * free[np.clip(i, 0, len(free) - 1)] * (.6 + .4 * (d * way < .5)); k = int(score.argmax()); best = max(best, (float(score[k]), way, k))
        if best[0] < .25: continue
        _, way, k = best; t = strip.t[i] * way; out.append(dict(x=round(float(strip.x[i, k]), 2), z=round(float(strip.z[i, k]), 2), look=round(float(np.degrees(np.arctan2(t[0], -t[1]))), 1), of=f'{name} {s:.0f} m'))
    return out


def main():
    a = sys.argv[1:]; opt = lambda k, d: a[a.index(k) + 1] if k in a else d; names = [n for n in a if '@' in n] + (list(read(WORK / 'page.json')) if '--new' in a else []); views = [p for n in names for p in poses(n, float(opt('--every', 45)))]
    for i, k in enumerate(a):
        if k == '--at': x, z, look = map(float, a[i + 1].split(',')); views.append(dict(x=x, z=z, look=look, of=a[i + 1]))
    if not views: print('nothing to see'); return
    if '--most' in a: k = int(opt('--most', 12)); views = [views[int(i)] for i in np.linspace(0, len(views) - 1, min(k, len(views)))]
    pages = HERE / pack.DEST if '--landed' in a else lay()
    with tempfile.TemporaryDirectory(dir=WORK) as tmp:
        Path(tmp, 'job.json').write_text(json.dumps(dict(views=views, pages=str(pages), out=tmp, width=WIDE, height=HIGH, both='--drawn' in a, weather=opt('--weather', 'cloudy'), time=opt('--time', '13:00')))); r = subprocess.run(['node', 'tools/streets/floor/eye.mjs', tmp + '/job.json'], cwd=HERE, timeout=1500); cells = []
        for i, v in enumerate(views):
            for kind in ('real', 'drawn')[:1 + ('--drawn' in a)]:
                p = cv2.imread(f'{tmp}/{i}-{kind}.png')
                if p is None: continue
                cv2.putText(p, f"{v['of']}  {v['x']:.0f},{v['z']:.0f},{v['look']:.0f} {kind}", (8, 20), cv2.FONT_HERSHEY_SIMPLEX, .55, (0, 0, 0), 3, cv2.LINE_AA); cv2.putText(p, f"{v['of']}  {v['x']:.0f},{v['z']:.0f},{v['look']:.0f} {kind}", (8, 20), cv2.FONT_HERSHEY_SIMPLEX, .55, (255, 255, 255), 1, cv2.LINE_AA); cells.append(p[:HIGH])
    if len(cells) % 2: cells.append(np.zeros_like(cells[0]))
    sheet = np.vstack([np.hstack(cells[i:i + 2]) for i in range(0, len(cells), 2)]); cv2.imwrite(str(WORK / 'eye.jpg'), cv2.resize(sheet, None, fx=.75, fy=.75, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 84]); print(WORK / 'eye.jpg', len(views), 'views'); sys.exit(r.returncode)


if __name__ == '__main__': main()
