"""Lower-confidence fallback when the computed imagery does not see a street."""
from datetime import datetime, timezone
from fractions import Fraction
from functools import lru_cache
import math
import requests
from pyproj import Transformer

from cameras import View
from catalog import grid

to_geo = Transformer.from_crs(27700,4326,always_xy=True)


def query(url, params):
    try:
        r = requests.get(url,params=params,headers={'User-Agent':'research-script'},timeout=(4,12))
        if r.status_code == 200:
            return r.json()
    except (ValueError,requests.RequestException):
        pass
    return {}


def record(provider, uid, url, src, handle, license, coords, bearing, date, dims, focal):
    # An image without a known field of view or direction is not a measurement.
    width, height = map(int,dims)
    if not handle or width <= height or bearing is None or not src.startswith('https://'):
        return None
    if license != ('CC BY-SA 4.0' if provider == 'Panoramax' else 'CC BY-SA 2.0'):
        return None
    f = float(Fraction(str(focal))) / 36
    if not .3 < f < 3:
        return None
    x, n = grid.transform(*coords[:2])
    return dict(id=uid,provider=provider,url=url,licence=license,creator={'username':handle},
                thumb_original_url=src,point=[x-530000,180000-n],bearing=float(Fraction(str(bearing))),
                captured_at=round(date.timestamp()*1000),width=width,height=height,
                camera_type='perspective',camera_parameters=[f,0.,0.])


@lru_cache(128)
def catalog(provider,i,j):
    x = i*400 + 530000
    n = 180000 - j*400
    found = []
    if provider == 'Panoramax':
        bbox = [*to_geo.transform(x-50,n-450), *to_geo.transform(x+450,n+50)]
        result = query('https://api.panoramax.xyz/api/search',
                       {'bbox':','.join(map(str,bbox)), 'limit':300})
        for item in result.get('features',[]):
            try:
                p = item['properties']
                shot = record(provider,'pm-'+item['id'],'https://panoramax.xyz/#pic='+item['id'],
                              item['assets']['hd']['href'],p['geovisio:producer'],
                              p['license'].replace('CC-BY-SA-', 'CC BY-SA ').replace('CC-BY-', 'CC BY '),
                              item['geometry']['coordinates'],p['view:azimuth'],datetime.fromisoformat(p['datetime']),
                              p['pers:interior_orientation']['sensor_array_dimensions'],
                              p['exif']['Exif.Photo.FocalLengthIn35mmFilm'])
                if shot:
                    found.append(shot)
            except (KeyError, TypeError, ValueError, ZeroDivisionError):
                continue
    else:
        lon,lat = to_geo.transform(x+200,n-200)
        result = query('https://commons.wikimedia.org/w/api.php',dict(
            action='query',generator='geosearch',ggscoord=f'{lat}|{lon}',ggsradius=350,ggsnamespace=6,
            ggslimit=50,prop='imageinfo|coordinates',iiprop='metadata|extmetadata|url|size|user',
            iiextmetadatafilter='LicenseShortName|Credit|ImageDescription|Artist',format='json'))
        for item in result.get('query',{}).get('pages',{}).values():
            try:
                photo = item['imageinfo'][0]
                extra = photo['extmetadata']
                if 'geograph.org.uk' not in str(extra):
                    continue
                exif = {a['name']:a['value'] for a in photo['metadata']}
                pos = item['coordinates'][0]
                date = datetime.strptime(exif['DateTimeOriginal'], '%Y:%m:%d %H:%M:%S').replace(tzinfo=timezone.utc)
                # Use only records with an explicit credit, never substitute the uploader.
                import re
                owner = re.sub('<[^>]+>', '',extra['Artist']['value']).strip()
                shot = record(provider,'geo-'+str(item['pageid']),photo['descriptionurl'],photo['url'],
                              owner, extra['LicenseShortName']['value'],[pos['lon'],pos['lat']],
                              exif['GPSImgDirection'],date,[photo['width'],photo['height']],exif['FocalLengthIn35mmFilm'])
                if shot:
                    found.append(shot)
            except (KeyError, TypeError, ValueError, IndexError, ZeroDivisionError):
                continue
    return found


def fallback(world, wall, source):
    for provider in ['Panoramax','Geograph']:
        candidates = []
        for shot in catalog(provider,math.floor(wall.mid[0]/400),math.floor(wall.mid[1]/400)):
            try:
                v = View(world,wall,shot)
            except ValueError:
                continue
            aim = v.origin + v.dx*wall.length/2 + v.dy*2
            if aim[2] < .1 or abs(aim[0])*v.params[0] > .46*aim[2]:
                continue
            source.meta[v.id] = shot
            candidates.append(v)
        if candidates:
            yield sorted(candidates,key=lambda v:v.date,reverse=True)[:3]
