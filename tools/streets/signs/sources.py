"""Collect just trading names, addresses, position and source ids. No contact or account details."""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import osmium
import requests
from pyproj import Transformer

DATA = Path(os.environ['DATA'])
TO = Transformer.from_crs(4326, 27700, always_xy=True)
HEADERS = {'User-Agent': 'research-script'}
BOROUGHS = (533, 506, 508, 519, 520, 522, 528, 530, 532, 512, 513)
TILES = {(t['i'], t['j']) for t in json.load(open('public/map/manifest.json'))['tiles']}


def point(lon, lat):
    if not (-.22 < lon < -.04 and 51.46 < lat < 51.56):
        return
    e, n = TO.transform(lon, lat)
    x, z = round(e-530000, 2), round(180000-n, 2)
    if (x//256, z//256) in TILES:
        return [x, z]


def save(name, rows):
    print(name, len(rows), flush=True)
    file = DATA / (name+'.json')
    tmp = file.with_suffix('.tmp')
    tmp.write_text(json.dumps(rows, ensure_ascii=False, separators=(',', ':')))
    tmp.replace(file)


def fsa():
    rows = []
    for borough in BOROUGHS:
        path = DATA / f'{borough}.xml'
        if not path.exists():
            response = requests.get(f'https://ratings.food.gov.uk/OpenDataFiles/FHRS{borough}en-GB.xml',
                                    headers=HEADERS, timeout=45)
            response.raise_for_status()
            path.write_bytes(response.content)
        root = ET.parse(path)
        for row in root.iter('EstablishmentDetail'):
            if row.findtext('BusinessTypeID') not in ('1', '7843', '7844', '4613', '7842', '7840'):
                continue
            p = point(float(row.findtext('Geocode/Longitude') or 0), float(row.findtext('Geocode/Latitude') or 0))
            if not p:
                continue
            address = ', '.join(filter(None, (row.findtext('AddressLine'+str(i)) for i in range(1, 5))))
            rows.append(dict(id=row.findtext('FHRSID'), name=row.findtext('BusinessName'), p=p, address=address,
                             type=row.findtext('BusinessType'), date=root.findtext('Header/ExtractDate'),
                             inspected=row.findtext('RatingDate') or ''))
    save('food', rows)


def osm(path):
    places, roads, houses = [], [], []
    keys = ('shop', 'amenity', 'tourism', 'leisure', 'office', 'brand', 'addr:housenumber', 'highway', 'disused:shop')
    proc = osmium.FileProcessor(path, osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.KeyFilter(*keys))
    for obj in proc:
        way = obj.is_way()
        if way and (not obj.nodes or not obj.nodes[0].location.valid()):
            continue
        start = obj.nodes[0].location if way else obj.location
        if not point(start.lon, start.lat):
            continue
        t = obj.tags
        if 'highway' in t and way and t.get('name') and t['highway'] not in ('footway', 'cycleway', 'steps', 'path'):
            pts = [point(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
            roads.append([t['name'], t['highway'], list(filter(None, pts))])
            continue
        if way:
            pts = [p for n in obj.nodes if n.location.valid() and (p := point(n.lon, n.lat))]
            if not pts:
                continue
            p = [round(sum(col)/len(col), 2) for col in zip(*pts)]
        else:
            p = point(start.lon, start.lat)
        number, street = t.get('addr:housenumber', ''), t.get('addr:street', '')
        if number and street:
            houses.append([p, number, street, obj.id if way else None])
        if not (t.get('shop') or t.get('disused:shop') or t.get('tourism') in ('gallery', 'hotel', 'hostel')
                or t.get('amenity') in ('restaurant', 'cafe', 'bar', 'pub', 'nightclub', 'fast_food', 'pharmacy',
                                        'bank', 'bureau_de_change', 'theatre', 'cinema', 'ice_cream', 'casino',
                                        'post_office', 'music_venue', 'gambling', 'stripclub')
                or t.get('leisure') in ('fitness_centre', 'adult_gaming_centre') or t.get('office') in ('estate_agent', 'travel_agent')):
            continue
        if not re.search(r'(^|;)0($|;)', t.get('level', '0')) or t.get('indoor') == 'room':
            continue
        name = t.get('name') or t.get('brand') or ''
        places.append(dict(id=('w' if way else 'n') + str(obj.id), name=name, p=p, number=number, street=street,
                           brand=t.get('brand', ''), qid=t.get('brand:wikidata', ''), operator=t.get('operator:brand', ''),
                           type=t.get('shop') or t.get('amenity') or t.get('tourism') or t.get('leisure') or t.get('office') or 'vacant',
                           fsa=t.get('fhrs:id', ''), date=obj.timestamp.date().isoformat()))
    save('osm', places)
    save('roads', roads)
    save('houses', houses)


if __name__ == '__main__':
    if 'osm' in sys.argv:
        osm(sys.argv[sys.argv.index('osm')+1])
    if 'food' in sys.argv:
        fsa()
