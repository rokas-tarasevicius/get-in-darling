"""Read the accepted hand measurements. House and lettering x values share the front's origin."""
import json

from brands import DATA, norm

FRONTS = DATA.parent/'read'/'hand'
DESCRIPTIONS = {'shop','restaurant','cafe','bar','pub','hotel','drycleaners','greekrestaurant','coffee'}


def accepted(folder=FRONTS):
    found = {}
    # Use the readers' originals. The packed game tiles already include this directory's signs.
    for path in sorted(folder.glob('*_*.json'), key=lambda p:p.stat().st_mtime_ns):
        tile = json.loads(path.read_text())
        for f in tile['fronts']:
            # An edge cut through the middle of a word needs a separate decision.
            if f['sure'] < .7 or f['seen']<'2026-01' or len(f['edges'])!=1 or not f['length']:
                continue
            found[tile['tile'], f['building'],f['edges'][0]] = f
    return found


def measure(f, length):
    """Keep only sign data, leaving doors, window frames and architectural details with the city."""
    scale = length/f['length']
    def span(item):
        return {key:round(item[key]*scale,2) for key in ('x0','x1')}
    def words(surface, left, right):
        for sign in surface.get('signs',[]):
            if not sign['text'] or 'picture' in sign:
                continue
            item = dict(sign,**span(sign))
            if left<=item['x0']<item['x1']<=right:
                yield item
    result = []
    for h in f['houses']:
        for original in h['ground']['shops']:
            if not original.get('name'):
                continue
            shop = dict(name=original['name'], kind=original['kind'], **span(original),
                        source='photo',seen=f['seen'])
            if not (0 <= shop['x0'] < shop['x1'] <= length) or result and shop['x0'] < result[-1]['x1']:
                return []
            for key in ['frame','frameMaterial']:
                if key in original:
                    shop[key] = original[key]
            fascia = original.get('fascia')
            if fascia:
                board = dict(fascia,signs=[])
                for item in words(fascia,shop['x0'],shop['x1']):
                    if fascia['y0'] <= item['y0'] < item['y1'] <= fascia['y1']:
                        board['signs'].append(item)
                if board['signs']:
                    shop['fascia'] = board
                    sign = board['signs'][0]
                    if sign.get('kind') in ('box','halo','neon'):
                        shop['lit'] = sign['kind']
                    elif sign.get('lit'):
                        shop['lit'] = 'face'
            if 'awning' in original:
                shade = original['awning']
                item = dict(shade,**span(shade))
                item.setdefault('kind','sloped')
                item['signs'] = list(words(shade,item['x0'],item['x1']))
                if shop['x0']<=item['x0']<item['x1']<=shop['x1']:
                    shop['awning'] = item
            extra = list(words(original,shop['x0'],shop['x1']))
            if extra:
                shop['signs'] = extra
            result.append(shop)
    return result


def merge(front, length, base, book, hidden):
    """Use a checked reading in place of a map guess. Preserve reviewed photo crops."""
    measured = measure(front, length)
    if not measured:
        return base
    # A picture of a different shop must never migrate to this one because their indices agree.
    by_name = {norm(s['name']):s for s in base if s['name']}
    names = {norm(m['name']) for m in measured}
    # "DRY CLEANERS" can be the lettering over the door without being the trading name.
    if (names-by_name.keys()) & DESCRIPTIONS:
        return base
    for key,s in by_name.items():
        if s['source']=='photo' and (s['seen']>front['seen'] or key not in names):
            return base
    primary = {n:max((s for s in measured if norm(s['name'])==n),key=lambda s:s['x1']-s['x0']) for n in names}
    out = []
    for shop in measured:
        name = norm(shop['name'])
        old = by_name.get(name,{})
        brand = old.get('brand') or book['aliases'].get(name)
        if name in hidden or brand in hidden:
            continue
        if brand:
            shop['brand'] = brand
        for field in ('show','lit','frame','frameMaterial'):
            if field in old:
                shop[field] = old[field]
        if primary[name] is not shop:
            out.append(shop)
            continue
        if 'awning' in old and 'awning' not in shop:
            shop['awning'] = dict(old['awning'], x0=shop['x0'], x1=shop['x1'])
        if 'fascia' in old:
            board = old['fascia']
            if 'fascia' not in shop or any('picture' in sign for sign in board['signs']):
                shop['fascia'] = board
                for sign in board['signs']:
                    w = min(shop['x1']-shop['x0'],sign['x1']-sign['x0'])
                    left = min(shop['x1']-w,max(shop['x0'],sign['x0']))
                    sign.update(x0=round(left,2),x1=round(left+w,2))
        out.append(shop)
    return out
