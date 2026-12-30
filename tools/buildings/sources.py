"""What others know about the buildings of Zone 1, fetched once into $STREETS/cards/sources: when the laser flew where (Environment Agency, OGL), heights and
floors in Overture's buildings (ODbL) and in Wikidata (CC0).    python tools/buildings/sources.py [laser] [wikidata] [overture]"""
import io
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import requests

OUT = os.path.join(os.environ['STREETS'], 'cards', 'sources'); os.makedirs(OUT, exist_ok=True)
HEAD = {'User-Agent': 'map-build/1.0'}; BOX = (524600, 176600, 534600, 183900); LONLAT = (-0.2075, 51.473, -0.058, 51.542)


def save(name, v): p = os.path.join(OUT, name); json.dump(v, open(p + '.new', 'w'), ensure_ascii=False); os.replace(p + '.new', p); print(name, len(v))


def laser():
    """The surveys the composite was made of. Where two lie over each other the newer one won."""
    u = 'https://environment.data.gov.uk/spatialdata/survey-index-files/wfs'; q = dict(service='WFS', version='2.0.0', request='GetFeature', typeNames='dataset-9f0fa3fc-a860-4729-adc9-47fe53f658d0:LIDAR_Composite_1m_Last_Return_DSM_2022_extents', outputFormat='application/json', srsName='EPSG:27700', bbox=','.join(map(str, BOX)) + ',EPSG:27700')
    f = requests.get(u, params=q, headers=HEAD, timeout=120).json()['features']; save('laser.json', [dict(flown=x['properties']['ed_flown'][:10], polygon=x['properties']['polygon_id'], shape=x['geometry']) for x in f])
    for x in f: print(x['properties']['polygon_id'], x['properties']['sd_flown'][:10], x['properties']['ed_flown'][:10])


def wikidata():
    s = '''SELECT ?i ?iLabel ?c ?h ?u ?f ?d ?end ?pic ?osm WHERE { SERVICE wikibase:box { ?i wdt:P625 ?c . bd:serviceParam wikibase:cornerSouthWest "Point(%s %s)"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(%s %s)"^^geo:wktLiteral . }
      OPTIONAL { ?i p:P2048/psv:P2048 [ wikibase:quantityAmount ?h ; wikibase:quantityUnit ?u ] } OPTIONAL { ?i wdt:P1101 ?f } OPTIONAL { ?i wdt:P571 ?d } OPTIONAL { ?i wdt:P576 ?end } OPTIONAL { ?i wdt:P18 ?pic }
      FILTER(BOUND(?h) || BOUND(?f) || BOUND(?pic) || BOUND(?d)) SERVICE wikibase:label { bd:serviceParam wikibase:language "en" } }''' % LONLAT
    r = requests.get('https://query.wikidata.org/sparql', params=dict(query=s, format='json'), headers=HEAD, timeout=120).json()['results']['bindings']; out = {}
    for b in r:
        v = {k: x['value'] for k, x in b.items()}; i = v['i'].rsplit('/', 1)[1]; lon, lat = map(float, v['c'][6:-1].split()); o = out.setdefault(i, dict(id=i, name=v.get('iLabel', ''), lon=lon, lat=lat))
        if v.get('h'): o['height'] = round(float(v['h']) * (.3048 if v.get('u', '').endswith('Q3710') else 1), 1)
        if v.get('f'): o['floors'] = float(v['f'])
        if v.get('d'): o['year'] = v['d'][:4]
        if v.get('end'): o['gone'] = v['end'][:4]
        if v.get('pic'): o['pic'] = v['pic'].rsplit('/', 1)[1]
    save('wikidata.json', list(out.values())); print(sum('height' in o for o in out.values()), 'with a height')


def overture():
    import pyarrow.parquet as pq
    host = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'; S = requests.Session()
    class Remote(io.RawIOBase):
        def __init__(self, key, size): self.key, self.size, self.pos = key, size, 0
        def seekable(self): return True
        def readable(self): return True
        def tell(self): return self.pos
        def seek(self, p, w=0): self.pos = (0, self.pos, self.size)[w] + p; return self.pos
        def readinto(self, buf): d = self.read(len(buf)); buf[:len(d)] = d; return len(d)
        def read(self, n=-1):
            a = self.pos; b = self.size if n < 0 else min(self.size, a + n)
            if b <= a: return b''
            r = S.get(host + self.key, headers={**HEAD, 'Range': f'bytes={a}-{b - 1}'}, timeout=120); r.raise_for_status(); self.pos = b; return r.content
    import re
    rel = sorted(re.findall(r'<Prefix>release/([^/<]+)/</Prefix>', S.get(host + '?list-type=2&prefix=release/&delimiter=/', headers=HEAD, timeout=60).text))[-1]; print('release', rel); keys, token = [], ''
    while True:
        t = S.get(host + f'?list-type=2&prefix=release/{rel}/theme=buildings/type=building/' + (f'&continuation-token={requests.utils.quote(token, safe="")}' if token else ''), headers=HEAD, timeout=60).text; keys += [(k, int(s)) for k, s in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', t)]; m = re.search(r'<NextContinuationToken>([^<]+)<', t)
        if not m: break
        token = m[1]
    print(len(keys), 'files'); x0, y0, x1, y1 = LONLAT
    def hit(ks):
        k, size = ks
        try: f = pq.ParquetFile(io.BufferedReader(Remote(k, size), 1 << 20))
        except Exception as e: return k, None, f'{type(e).__name__} {str(e)[:80]}'
        md = f.metadata; names = {md.row_group(0).column(c).path_in_schema: c for c in range(md.num_columns)}; good = []
        for g in range(md.num_row_groups):
            st = {n: md.row_group(g).column(names['bbox.' + n]).statistics for n in ('xmin', 'xmax', 'ymin', 'ymax')}
            if st['xmin'].min <= x1 and st['xmax'].max >= x0 and st['ymin'].min <= y1 and st['ymax'].max >= y0: good.append(g)
        return k, (size, good), ''
    rows = []
    with ThreadPoolExecutor(16) as ex: found = [r for r in ex.map(hit, keys)]
    for k, v, e in found:
        if e: print(k, e)
        if not v or not v[1]: continue
        f = pq.ParquetFile(io.BufferedReader(Remote(k, v[0]), 1 << 22))
        for g in v[1]:
            t = f.read_row_group(g, columns=['id', 'bbox', 'height', 'num_floors', 'sources', 'names', 'class', 'facade_material', 'facade_color', 'roof_shape', 'geometry']).to_pylist()
            for r in t:
                b = r['bbox']
                if b['xmin'] < x0 or b['xmax'] > x1 or b['ymin'] < y0 or b['ymax'] > y1: continue
                src = r.get('sources') or []; rows.append(dict(id=r['id'], lon=(b['xmin'] + b['xmax']) / 2, lat=(b['ymin'] + b['ymax']) / 2, height=r['height'], floors=r['num_floors'], name=((r.get('names') or {}).get('primary')), osm=next((s['record_id'] for s in src if s['dataset'] == 'OpenStreetMap'), None), of=sorted({s['dataset'] for s in src}), by={s['property']: s['dataset'] for s in src if s.get('property')}))
        print(k[-40:], len(v[1]), 'groups', len(rows), 'rows', flush=True)
    save('overture.json', rows); from collections import Counter; print(Counter(tuple(r['of']) for r in rows).most_common(6), sum(r['height'] is not None for r in rows), 'heights', Counter(str(r['by']) for r in rows if r['height'] is not None).most_common(5))


for name in sys.argv[1:] or ('laser', 'wikidata', 'overture'): globals()[name]()
