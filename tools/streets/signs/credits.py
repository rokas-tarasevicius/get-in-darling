"""Refresh just the sign credits, preserving all other entries."""
from collections import defaultdict
import json
from pathlib import Path
from sources import DATA
from licensed import OPEN

PREFIX = 'London signs — '
NOTICE = 'The trade marks belong to their respective owners. Appearance on the street implies no affiliation or endorsement.'
MAPILLARY = 'https://www.mapillary.com/app/?pKey='
CHANGES = 'Rectified from street photographs, cropped, exposure balanced and sharpened. Original photographs and these adaptations are CC BY-SA 4.0. https://creativecommons.org/licenses/by-sa/4.0/'


def credit(name, author, source, licence, notice):
    return dict(name=PREFIX+name, author=author, source=source, licence=licence, notice=notice)


def update():
    path = Path('public/credits.json')
    doc = json.loads(path.read_text())
    entries = [r for r in doc['assets'] if not r['name'].startswith(PREFIX)]
    entries.extend([
        credit('business names, brands and house numbers', 'OpenStreetMap contributors',
               'https://www.openstreetmap.org/copyright', 'ODbL 1.0',
               'Derived from the Greater London extract of 23 December 2026. https://opendatacommons.org/licenses/odbl/1-0/'),
        credit('food business names and addresses', 'Food Standards Agency and participating local authorities',
               'https://ratings.food.gov.uk/open-data', 'Open Government Licence v3.0',
               'Contains public sector information licensed under the Open Government Licence v3.0. Extracted on 24 December 2026.'),
        credit('business address cross-checks', 'Overture Maps Foundation and Places contributors',
               'https://docs.overturemaps.org/attribution/', 'CDLA Permissive 2.0',
               'Places release 2026-12-16.0 used to verify matches. No Places records distributed.'),
        credit('brand wordmarks and transport symbols in textures/signs/brands', 'The makers of this game and the sign font authors',
               'tools/streets/signs/draw.py', 'Own drawings and OFL lettering',
               'The sign lettering uses the fonts credited in fonts/signs/LICENSES.txt. '+NOTICE),
    ])
    book = json.loads(Path('content/brands.json').read_text())
    entries[-1]['files'] = [b['logo'] for b in book['brands'].values() if b['art']!='licensed']
    entries[-1]['files'].extend(book['brands']['underground']['stationBoards'].values())
    for ident, info in OPEN.items():
        asset = book['brands'][ident]
        entries.append(credit(asset['logo'], info['author'], info['source'], info['licence'],
                              'Prepared for a transparent background. '+info['link']+' '+NOTICE))
    observations = json.loads((DATA/'sources.json').read_text())
    photos = {i:p for i,p in observations.items() if isinstance(p,str)}
    if photos:
        entries.append(credit('shopfront observations', ', '.join(sorted(set(photos.values())))+' on Mapillary',
                              'https://www.mapillary.com/', 'CC BY-SA 4.0',
                              'Source image links by contributor in textures/signs/photographs.json. https://creativecommons.org/licenses/by-sa/4.0/'))
    folder = Path('public/textures/signs')
    by_author = defaultdict(list)
    for i, name in sorted(photos.items()):
        assert i.isdigit()
        by_author[name].append(MAPILLARY+i)
    for i, info in sorted(observations.items()):
        if isinstance(info,str):
            continue
        assert info['provider'] in ('Geograph', 'Panoramax') and info['url'].startswith('https://')
        assert info['licence'] in ('CC BY-SA 2.0','CC BY-SA 4.0')
        entries.append(credit('shopfront observation '+i, info['owner']+' on '+info['provider'],
                              info['url'], info['licence'], 'Name and lettering measured from a street photograph.'))
        by_author[info['owner']+' on '+info['provider']].append(info['url'])
    (folder/'photographs.json').write_text(json.dumps(by_author, indent=2, ensure_ascii=False)+'\n')
    for atlas in sorted(folder.glob('*.webp')):
        pictures = json.loads(atlas.with_suffix('.json').read_text())['pictures']
        for image, data in pictures.items():
            for p in data['photos']:
                entries.append(credit(f'{atlas.name} ({image})', p['owner']+' on Mapillary',
                                      MAPILLARY+p['id'], 'CC BY-SA 4.0', CHANGES))
    doc['assets'] = entries
    path.write_text(json.dumps(doc, indent=2, ensure_ascii=False)+'\n')


if __name__ == '__main__':
    update()
