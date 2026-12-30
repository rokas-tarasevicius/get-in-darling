"""Read the newest usable projection once. Raw text is private evidence, never shown without a match."""
import json
import argparse
import math
import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR
from panorama import VIEWS, DATA, key

cv2.setNumThreads(1)


def extract(engine, path, x0, x1, top, ppm):
    im = cv2.imread(str(path))
    if im is None:
        return
    a, b = max(0, round(x0-ppm*.5)), min(im.shape[1], round(x1+ppm*.5))
    y = max(0, int((top-5.4)*ppm))
    im = im[y:int((top-1.85)*ppm), a:b]
    if im.size < 200 or np.count_nonzero(im) < im.size*.3:
        return
    if im.shape[1] > 1350:
        scale = 1350/im.shape[1]
        im = cv2.resize(im, (1350, round(im.shape[0]*scale)), interpolation=cv2.INTER_AREA)
        ppm *= scale
        x0, a = x0*scale, a*scale
        y *= scale
    words, _ = engine(im, use_cls=False)
    boxes = []
    for quad, word, confidence in words or []:
        left, high = np.min(quad, 0)
        right, low = np.max(quad, 0)
        if low-high < .09*ppm or right-left < .15*ppm or len(word) < 2:
            continue
        pad = max(2, int((low-high)*.12))
        pixels = im[max(0, int(high)-pad):int(low)+pad, max(0, int(left)-pad):int(right)+pad].reshape(-1, 3)
        if not len(pixels):
            continue
        light = pixels.mean(1)
        colour = lambda c: '#%02x%02x%02x' % tuple(np.uint8(c[::-1]))
        dark, bright = np.percentile(light, [7, 93])
        bg = np.median(pixels, axis=0)
        ink = np.median(pixels[light >= bright] if bg.mean() < (dark+bright)/2 else pixels[light <= dark], axis=0)
        boxes.append(dict(text=word, score=round(float(confidence), 3), bg=colour(bg), ink=colour(ink),
                          box=[round(float(v), 2) for v in ((left+a-x0)/ppm, top-(low+y)/ppm, (right+a-x0)/ppm, top-(high+y)/ppm)]))
    return boxes


def offset(f, m):
    """A joined wall can start several metres before our edge. Discard changed map outlines."""
    dx, dz = np.subtract(m['b'], m['a'])
    length = math.hypot(dx, dz)
    if length < 1:
        return
    ux, uz = dx/length, dz/length
    def project(p):
        x, z = np.subtract(p, m['a'])
        return x*ux+z*uz, abs(z*ux-x*uz)
    start, left = project(f['a'])
    end, right = project(f['b'])
    if max(left, right) > .6 or start < -.3 or end > length+.3 or end-start < .98*f['length']:
        return
    return start


def available(f, photo):
    for folder, sure in [(VIEWS,.35), (VIEWS/'registered',.66)]:
        path = folder/(key(f)+'.json')
        if path.exists():
            m = json.loads(path.read_text())
            if m.get('a')==f['a'] and m.get('b')==f['b'] and m['photo']['date']>='2023-01-01':
                yield path.with_suffix('.jpg'), m['margin']*m['ppm'], m['top'], m['ppm'], [m['photo']], sure
    if photo:
        folder = DATA.parent/'photos'/photo['key']
        if (folder/'meta.json').exists() and (folder/'ground.jpg').exists():
            m = json.loads((folder/'meta.json').read_text())
            if not m['pictures'] or m['sure'] < .30 or m['coverage'] < .4:
                return
            along = offset(f, m)
            if along is None:
                return
            photos = [dict(id=str(p['id']), date=p['date'], owner=p['owner'],
                           **({k:p[k] for k in ('provider','licence','url')} if p.get('provider','Mapillary')!='Mapillary' else {}))
                      for p in m['pictures']]
            yield folder/'ground.jpg', (m['margin']+along)*m['groundPpm'], 6, m['groundPpm'], photos, m['sure']


def run(limit):
    folder = DATA/'ocr'
    folder.mkdir(exist_ok=True)
    fronts = json.loads((DATA.parent/'photos/fronts.json').read_text())
    by_edge = {(f['building'], e): f for f in fronts for e in f['edges']}
    del fronts
    engine = None
    count = 0
    for f in json.loads((DATA/'streets.json').read_text()):
        target = folder/(key(f)+'.json')
        previous = json.loads(target.read_text()) if target.exists() else {}
        geometry = [f['a'], f['b']]
        if previous and previous.get('geometry') != geometry:
            previous = {}
            target.unlink()
        candidates = []
        for path, x0, top, ppm, photos, sure in available(f, by_edge.get((f['building'], f['edge']))):
            rank = [max(p['date'] for p in photos), sure, ppm, path.stat().st_mtime_ns]
            candidates.append((rank, path, x0, top, ppm, photos))
        if not candidates:
            continue
        rank, path, x0, top, ppm, photos = max(candidates, key=lambda item:item[0])
        if previous and rank == previous.get('rank'):
            continue
        if engine is None:
            engine = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1, det_limit_type='max',
                              det_limit_side_len=1152, det_box_thresh=.42, text_score=.52)
        boxes = extract(engine, path, x0, x0+f['length']*ppm, top, ppm)
        if boxes is None:
            continue
        fresh = dict(boxes=boxes, date=rank[0], photos=photos, geometry=geometry, rank=rank)
        tmp = target.with_suffix('.tmp')
        tmp.write_text(json.dumps(fresh, ensure_ascii=False))
        tmp.replace(target)
        count += 1
        if count % 50 == 0:
            print(count, 'views read', flush=True)
        if limit and count >= limit:
            break
    print(count, 'updated')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--limit', type=int, help='maximum new projections to read this pass')
    run(parser.parse_args().limit)
