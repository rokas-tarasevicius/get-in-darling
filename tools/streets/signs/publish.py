"""Build the per-tile sign overlays and reviewed Mapillary atlases."""
from collections import Counter, defaultdict
import json
import math
from pathlib import Path

import cv2
import numpy as np
from rapidfuzz.fuzz import ratio
from brands import norm, HERE
from panorama import DATA, VIEWS, key
from sources import save
from measurements import accepted, merge
from match import address

OUT = Path('public/textures/signs')
BILLINGS = json.loads((HERE/'billings.json').read_text())['theatres']
REVIEW = json.loads((HERE/'survey.json').read_text())
BOOK = json.loads(Path('content/brands.json').read_text())
cv2.setNumThreads(1)
ALIAS = defaultdict(set)
for alias, ident in BOOK['aliases'].items():
    ALIAS[ident].add(alias)
HIDDEN = {norm(n) for n in BOOK['hide']}
HIDDEN |= {BOOK['aliases'].get(n, n) for n in HIDDEN}


def read_json(path):
    return json.loads(path.read_text()) if path.is_file() else {}


VERIFIED = read_json(DATA/'verified.json')


def relet(note, unit, photo, record):
    """A former sign was removed. A later inspection identified a new tenant at that door."""
    change = note['relet']
    if not (unit['name']==change['previous'] and change['address'] in unit['address']
            and record.get('id')==change['fsa'] and address(record['address'])==change['address']
            and record['name']==note['name'] and record['inspected']==change['inspected']
            and record['inspected']>photo['date']):
        raise ValueError('Review the new tenancy at '+change['address'])
    # No photograph of the new board yet. In particular, do not inherit the old lettering.
    return dict(name=record['name'], kind=note['kind'], source='food', x0=unit['x0'], x1=unit['x1'])


def verified(stem, slot, unit, ocr):
    found = VERIFIED.get(stem+'@'+str(slot))
    if not found or found['was']!=unit['name'] or found['geometry']!=ocr.get('geometry') or found['rank']!=ocr.get('rank'):
        return
    if not reading(found['name'], ocr, unit['x0'], unit['x1']):
        return
    return found


def cut(stem, meta, corners, folder=VIEWS):
    """Only explicitly reviewed quadrilaterals. Test source sampling at the worse end of the sign."""
    poly = np.array(corners, 'f').reshape((4, 2))
    ppm, depth = meta['ppm'], meta['depth']
    dx = poly[:, 0]/ppm-meta['margin']-meta['along']
    dy = meta['top']-poly[:, 1]/ppm-meta.get('eye',2.3)
    density = meta['width']/(2*math.pi)*depth/(depth**2+dx**2+dy**2)
    if min(density) < 60 or ppm < 60:
        return
    scale = min(1, min(density)/ppm)
    a, b, c, d = poly
    w = (math.dist(a,b)+math.dist(c,d))/2
    h = (math.dist(a,d)+math.dist(b,c))/2
    W, H = round(w*scale), round(h*scale)
    if min(W, H) < 20:
        return
    target = np.float32([[0,0], [W-1,0], [W-1,H-1], [0,H-1]])
    im = cv2.imread(str(folder/(stem+'.jpg')))
    if im is None or (poly < 0).any() or (poly >= [im.shape[1],im.shape[0]]).any():
        return
    rect = cv2.warpPerspective(im, cv2.getPerspectiveTransform(poly, target), (W, H), flags=cv2.INTER_CUBIC)
    # Only remove the slow lighting gradient. Leave the gold leaf, signwriter's shadow and edge wear.
    light = cv2.cvtColor(rect, cv2.COLOR_BGR2GRAY).astype('f')
    illumination = cv2.GaussianBlur(light, (0, 0), max(4, H*.7))
    flat = rect*np.clip((light.mean()+32)/(illumination+32), .82, 1.22)[:, :, None]
    flat = np.uint8(np.clip(flat, 0, 255))
    sharp = cv2.addWeighted(flat, 1.45, cv2.GaussianBlur(flat, (0, 0), 1.2), -.45, 0)
    return sharp, dict(w=W, h=H, width=round(w/ppm,2), height=round(h/ppm,2), photos=[meta['photo']])


def pack(tile, contents):
    if not contents:
        return {}
    size = 1024
    atlas = np.zeros((size,size,3), dtype='uint8')
    x, y, row = 0, 0, 0
    result = {}
    for ident, (im, data) in sorted(contents.items(), key=lambda item: -item[1][1]['h']):
        h, w = im.shape[:2]
        if x+w+4 > size:
            x, y, row = 0, y+row, 0
        if w+4 > size or y+h+4 > size:
            raise ValueError('Sign atlas full for '+tile)
        atlas[y:y+h+4, x:x+w+4] = cv2.copyMakeBorder(im, 2, 2, 2, 2, cv2.BORDER_REPLICATE)
        result[ident] = dict(x=x+2, y=y+2, **data)
        x += w+4
        row = max(row, h+4)
    image = atlas[:y+row, :max(v['x']+v['w']+2 for v in result.values())]
    path = OUT/(tile+'.webp')
    if not cv2.imwrite(str(path), image, [cv2.IMWRITE_WEBP_QUALITY, 96]):
        raise IOError(tile)
    return result


def reading(name, ocr, x0, x1):
    # Reject clipped text, posters, tiny type, adjacent shops and generic words.
    full = norm(name)
    brand = BOOK['aliases'].get(full)
    allowed = {full}
    if brand and not BOOK['brands'][brand].get('operator'):
        allowed.add(norm(BOOK['brands'][brand]['shop']['fascia']['signs'][0]['text']))
        allowed.update(ALIAS[brand])
    if full.startswith('the') and len(full)>8:
        allowed.add(full[3:])
    for suffix in ('london','soho','restaurant','kitchen','coffee','hotel','bakery','pizzeria','cafe','pub','brasserie','bar','ramen'):
        if full.endswith(suffix) and len(full)-len(suffix)>=5:
            allowed.add(full[:-len(suffix)])
    def confidence(r):
        x, y, end, top = r['box']
        text = norm(r['text'])
        if (r['score'] < .78 or len(text) < 4 or text in {'shop','cafe','hotel','london','open','restaurant','bar','coffee'}
                or x < x0-.2 or end > x1+.2 or y < 2.4 or top-y < .15 or top-y > 1.25):
            return 0
        exact = text in allowed
        if not exact and (min(len(text),len(full))<5 or r['score']<.83):
            return 0
        return 100 if exact else ratio(full, text)
    row = max(ocr.get('boxes', []), key=confidence, default=None)
    if row and confidence(row) >= 82:
        return row


def paint(shop, label, box, board, ink, face=None, weight=None, lit=None):
    start, bottom, end, top = box
    x0, x1 = shop['x0'], shop['x1']
    w = min(x1-x0-.08, end-start)
    left = max(x0+.04, min(x1-w-.04, start))
    sign = dict(text=label, colour=ink, x0=round(left,2), x1=round(left+w,2), y0=bottom, y1=top)
    if face:
        sign.update(face=face, weight=weight, caps=label.isupper(), kind={
            'neon':'neon','box':'box','none':'painted','halo':'halo'}.get(lit,'raised'))
    if lit:
        shop['lit'] = lit
        sign['lit'] = lit in ('neon','face')
    shop['fascia'] = dict(y0=round(bottom-.12,2), y1=round(top+.12,2), colour=board, signs=[sign])
    return sign


def build(f, images, credit, changes, inspections):
    stem = key(f)
    ocr = read_json(DATA/'ocr'/(stem+'.json'))
    if ocr and (ocr.get('geometry') != [f['a'], f['b']] or ocr['date'] < '2023-01-01'):
        ocr = {}
    review = REVIEW.get(stem)
    shops = []
    units = list(f['shops'])
    if not units and (review or stem+'@0' in VERIFIED):
        units = [dict(name='',x0=0,x1=f['length'],kind='shop',source='photo',brand='')]
    for j, unit in enumerate(units):
        ref = stem if review and j==review.get('slot',0) else stem+'@'+str(j)
        note = REVIEW.get(ref)
        if note:
            folder = VIEWS/'registered' if note.get('registered') else VIEWS
            sample = note.get('sample',stem)
            photo = read_json(folder/(sample+'.json'))
            if photo.get('photo',{}).get('id') != note['id']:
                raise ValueError('Missing or changed source for '+ref)
            if sample!=stem:
                # Registration slipped one door. A reviewed nearby picture can supply a
                # known sign's appearance only. Never transfer its tenant or wall position.
                if (norm(unit['name'])!=norm(note['name']) or unit['kind']=='empty'
                        or max(math.dist(photo[k],f[k]) for k in ('a','b'))>15):
                    raise ValueError('Review displaced sign '+ref)
            elif photo.get('a')!=f['a'] or photo.get('b')!=f['b']:
                raise ValueError('Changed survey wall '+ref)
            if 'relet' in note:
                change = note['relet']
                if ocr.get('date','') > change['inspected']:
                    raise ValueError('Check the newer view of '+ref)
                new = relet(note, unit, photo['photo'], inspections.get(change['fsa'],{}))
                changes.append(dict(edge=stem, was=unit['name'], now=new['name'], photo=note['id'], evidence=change))
                credit[note['id']] = photo['photo']['owner']
                if norm(new['name']) not in HIDDEN:
                    shops.append(new)
                continue
        elif (found := verified(stem, j, unit, ocr)):
            if unit['name']:
                changes.append(dict(edge=stem,was=unit['name'],now=found['name'],evidence=found['reference'],
                                    photos=[p['id'] for p in ocr['photos']]))
            unit = dict(unit, name=found['name'],kind=found['kind'],brand='')
        name = note['name'] if note else unit['name']
        ident = BOOK['aliases'].get(norm(name))
        operator = BOOK['aliases'].get(norm(unit['brand']))
        if not note and operator and (BOOK['brands'][operator].get('operator') or not ident):
            ident = operator
        if not name or norm(name) in HIDDEN or ident in HIDDEN or operator in HIDDEN:
            continue
        if not note and unit['kind']=='empty':
            # The extract retains former business names on some disused shops.
            # Explicitly clear these so consumers do not fall back to the old sign.
            changes.append(dict(edge=stem, was=unit['name'], now='', evidence='map vacancy'))
            shops.append(dict(name='',kind='empty',x0=unit['x0'],x1=unit['x1'],source='osm'))
            continue
        shop = dict(name=name, x0=unit['x0'], x1=unit['x1'], kind=note['kind'] if note else unit['kind'], source=unit['source'])
        if ident:
            shop['brand'] = ident
        row = reading(name, ocr, shop['x0'], shop['x1'])
        if note:
            if unit['name'] and (unit['kind']=='empty' or norm(unit['name']) != norm(name)):
                changes.append(dict(edge=stem, was=unit['name'], now=name, photo=note['id']))
            photos = [photo['photo']]
            bg, ink, face, weight, lit = note['style'].split()
            box = row['box'] if row else [shop['x0']+.25, 2.9, shop['x1']-.25, 3.45]
            if 'corners' in note:
                coord = np.array(note['corners']).reshape(4,2)
                x, y = (coord.max(0)+coord.min(0))/2
                w, h = (coord.max(0)-coord.min(0))/photo['ppm']
                centre = min(shop['x1']-w/2, max(shop['x0']+w/2, x/photo['ppm']-photo['margin']))
                if sample!=stem:
                    centre = (shop['x0']+shop['x1'])/2
                v = photo['top']-y/photo['ppm']
                box = [round(q,2) for q in (centre-w/2, v-h/2, centre+w/2, v+h/2)]
            sign = paint(shop, note['label'], box, '#'+bg, '#'+ink, face, weight, lit)
            shop['frame'] = '#'+bg
            if note.get('awning'):
                shop['awning'] = dict(x0=shop['x0'],x1=shop['x1'],y=shop['fascia']['y0'],out=1,kind='sloped',colour='#'+note['awning'])
                if note.get('stripe'):
                    shop['awning']['stripe'] = '#'+note['stripe']
            if 'corners' in note:
                result = cut(sample, photo, note['corners'], folder)
                if result:
                    images[ref] = result
                    sign['picture'] = ref
        elif row:
            photos = ocr['photos']
            label = name.upper() if row['text'].isupper() else name
            if norm(row['text']) != norm(name):
                words = name.split()
                for i in range(len(words)):
                    for end in range(i+1,len(words)+1):
                        part = ' '.join(words[i:end])
                        if norm(part)==norm(row['text']):
                            label = part.upper() if row['text'].isupper() else part
            paint(shop, label, row['box'], row['bg'], row['ink'])
        else:
            photos = []
        if photos:
            shop['source'] = 'photo'
            shop['seen'] = max(p['date'] for p in photos)[:7]
            for p in photos:
                credit[str(p['id'])] = p if 'provider' in p else p['owner']
        billing = BILLINGS.get(str(f['building']))
        if billing and norm(billing[0]) == norm(name):
            shop.update(show=billing[1], lit='box')
        shops.append(shop)
    return shops


def publish():
    (DATA/'tiles').mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    counts, changes, photos = Counter(), [], {}
    files = defaultdict(list)
    for f in json.loads((DATA/'matched.json').read_text()):
        files[f['tile']].append(f)
    keys = {key(f):max(1,len(f['shops'])) for group in files.values() for f in group}
    for ref, note in REVIEW.items():
        if note.get('slot',0) >= keys.get(ref.partition('@')[0],0):
            raise ValueError('Survey edge or shop no longer present: '+ref)
    readings = accepted()
    ids = {v['relet']['fsa'] for v in REVIEW.values() if 'relet' in v}
    inspections = {v['id']:v for v in read_json(DATA/'food.json') if v['id'] in ids}
    for tile, rows in files.items():
        fronts, images = [], {}
        for f in rows:
            shops = build(f, images, photos, changes, inspections)
            front = readings.get((tile,f['building'],f['edge']))
            if front:
                prior = [s['name'] for s in shops if s['name']]
                shops = merge(front, f['length'], shops, BOOK, HIDDEN)
                current = [s['name'] for s in shops if s['name']]
                if current != prior:
                    changes.append(dict(edge=key(f), was=prior, now=current, evidence='measured front',seen=front['seen']))
            if shops:
                fronts.append(dict(building=f['building'],edge=f['edge'],shops=shops))
                counts.update(s['source'] for s in shops)
                counts['branded'] += sum('brand' in s for s in shops)
        pictures = pack(tile, images)
        counts['pictures'] += len(pictures)
        if fronts:
            blob = json.dumps(dict(v=1,tile=tile,fronts=fronts,pictures=pictures),ensure_ascii=False,separators=(',',':'))+'\n'
            for folder in (DATA/'tiles', OUT):
                temp = folder/(tile+'.tmp')
                temp.write_text(blob)
                temp.replace(folder/(tile+'.json'))
            counts['vacant'] += sum(s['kind']=='empty' for e in fronts for s in e['shops'])
        else:
            for folder in (DATA/'tiles', OUT):
                (folder/(tile+'.json')).unlink(missing_ok=True)
        if not pictures:
            (OUT/(tile+'.webp')).unlink(missing_ok=True)
    for folder in (DATA/'tiles', OUT):
        for path in folder.glob('*_*.json'):
            if path.stem not in files:
                path.unlink()
                path.with_suffix('.webp').unlink(missing_ok=True)
    save('changes', changes)
    save('sources', photos)
    print(counts)


if __name__ == '__main__':
    publish()
