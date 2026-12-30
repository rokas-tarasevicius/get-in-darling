"""Fail closed on dangling assets, stale map references, out-of-range crops and hidden shops."""
from collections import Counter
import json
from pathlib import Path
import re
from xml.etree import ElementTree as ET
from PIL import Image
from brands import norm, DATA

ROOT = Path('public/textures/signs')
BOOK = json.loads(Path('content/brands.json').read_text())
HIDE = {norm(s) for s in BOOK['hide']}
HIDE.update(BOOK['aliases'].get(s,s) for s in list(HIDE))
COLOUR = re.compile('#[0-9a-fA-F]{6}')


def check():
    counts = Counter()
    for ident, b in BOOK['brands'].items():
        assert ident == norm(b['name'])
        assert b['shop']['fascia']['signs'][0]['text']
        assert COLOUR.fullmatch(b['shop']['frame'])
        if b['logo'].endswith('.png'):
            with Image.open(Path('public')/b['logo']) as im:
                assert im.mode=='RGBA' and im.getchannel('A').getextrema()==(0,255)
            counts[b['art']] += 1
            continue
        svg = ET.parse(Path('public')/b['logo'])
        assert svg.getroot().get('viewBox') and all(el.tag.split('}')[-1] in
            ['svg','title','g','path','ellipse','circle','rect','polygon'] for el in svg.iter())
        assert all('href' not in attr for el in svg.iter() for attr in el.attrib)
        counts[b['art']] += 1
    assert set(BOOK['aliases'].values()) <= BOOK['brands'].keys()
    lengths = {(e['tile'],e['building'],e['edge']):e['length'] for e in json.loads((DATA/'streets.json').read_text())}
    credits = json.loads(Path('public/credits.json').read_text())['assets']
    refs = {e['source'] for e in credits}
    listed = {file for e in credits for file in e.get('files',[])}
    listed.update(e['name'].removeprefix('London signs — ') for e in credits)
    assert all(b['logo'] in listed for b in BOOK['brands'].values())
    for name,path in BOOK['brands']['underground']['stationBoards'].items():
        assert name and path in listed and ET.parse(Path('public')/path).getroot().get('viewBox')
        counts['stationBoards'] += 1
    for path in ROOT.glob('*_*.json'):
        f = json.loads(path.read_text())
        assert f['v']==1 and f['tile']==path.stem
        uses = set()
        for edge in f['fronts']:
            length = lengths[path.stem,edge['building'],edge['edge']]
            previous = 0
            for s in edge['shops']:
                assert previous <= s['x0'] < s['x1'] <= length+.01, (edge, length)
                previous = s['x1']
                if s['kind']=='empty':
                    assert not s['name'] and 'brand' not in s and 'fascia' not in s
                    counts['vacant'] += 1
                    continue
                assert s['name'] and norm(s['name']) not in HIDE
                if 'brand' in s:
                    assert s['brand'] in BOOK['brands'] and s['brand'] not in HIDE
                counts[s['source']] += 1
                if 'fascia' not in s:
                    continue
                board = s['fascia']
                assert COLOUR.fullmatch(board['colour'])
                for sign in board['signs']:
                    assert sign['text'] and COLOUR.fullmatch(sign['colour'])
                    assert s['x0'] <= sign['x0'] < sign['x1'] <= s['x1']
                    assert board['y0'] <= sign['y0'] < sign['y1'] <= board['y1']
                    if 'picture' in sign:
                        uses.add(sign['picture'])
        assert uses == set(f['pictures'])
        if uses:
            with Image.open(path.with_suffix('.webp')) as atlas:
                for item in f['pictures'].values():
                    assert 0 <= item['x'] < item['x']+item['w'] <= atlas.width
                    assert 0 <= item['y'] < item['y']+item['h'] <= atlas.height
                    assert min(item['w']/item['width'],item['h']/item['height'])>=59
                    assert item['photos'] and all(p['owner'] and 'https://www.mapillary.com/app/?pKey='+p['id'] in refs for p in item['photos'])
                    counts['pictures'] += 1
        counts['tiles'] += 1
    print(counts)


if __name__ == '__main__':
    check()
