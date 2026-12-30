"""Look up Wikimedia references for chain artwork. Keep licence decisions per file."""
from collections import Counter, defaultdict
import json
import re
import time
import requests

from sources import DATA, HEADERS, save


def query(site, **params):
    for n in range(4):
        try:
            r = requests.get(f'https://{site}/w/api.php', headers=HEADERS, timeout=40, params={'format':'json', **params})
            r.raise_for_status()
            return r.json()
        except (ValueError, requests.RequestException):
            time.sleep(3*(n+1))
    return {}


def catalogue():
    rows = json.loads((DATA/'osm.json').read_text())
    counts = Counter(r['brand'] for r in rows if r['brand'])
    ids = defaultdict(Counter)
    for r in rows:
        if counts[r['brand']] >= 3 and re.fullmatch(r'Q\d+', r['qid']):
            ids[r['brand']][r['qid']] += 1
    names = {ids[n].most_common()[0][0]: n for n in sorted(ids, key=counts.get, reverse=True)}
    art = {}
    for start in range(0, len(names), 20):
        batch = list(names)[start:start+20]
        response = query('www.wikidata.org', action='wbgetentities', props='claims', ids='|'.join(batch))
        titles = {}
        for q, e in response.get('entities', {}).items():
            for claim in sorted(e['claims'].get('P154', []), key=lambda x: x['rank']!='preferred'):
                filename = claim['mainsnak'].get('datavalue', {}).get('value')
                if filename and claim['rank'] != 'deprecated' and 'P582' not in claim.get('qualifiers', {}):
                    titles['File:'+filename.replace('_',' ')] = names[q]
                    break
        time.sleep(1)
        if not titles:
            continue
        info = query('commons.wikimedia.org', action='query', titles='|'.join(titles), prop='imageinfo',
                     iiprop='url|extmetadata|mime', iiextmetadatafilter='LicenseShortName|LicenseUrl|Copyrighted|Restrictions')
        for page in info.get('query', {}).get('pages', {}).values():
            if 'imageinfo' not in page or page['title'] not in titles:
                continue
            item = page['imageinfo'][0]
            meta = item['extmetadata']
            art[titles[page['title']]] = dict(source=item['descriptionurl'], url=item['url'],
                licence=meta.get('LicenseShortName', {}).get('value'), mime=item['mime'])
        save('marks', art)
        time.sleep(1)


if __name__ == '__main__':
    catalogue()
