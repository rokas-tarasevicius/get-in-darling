"""What is really there: 1 m laser heights and map outlines round one place, in local metres.

Runs with the main checkout's .venv (Blender has no GIS libraries). lib.py, check.mjs and preview.mjs call it for you.

  make.mjs find  "Marble Arch"             outlines by name: id, centre, size, tags
  make.mjs sheet E N RADIUS [OUT.png]      site sheet: plan with outline ids, four elevations, a table of heights
  make.mjs photos "Marble Arch London"     eight photographs from Wikimedia Commons on one sheet, to look at and measure from
  make.mjs lidar                           fetches the laser squares the raw data lacks (the service is slow and drops requests: run it again)
  reference.py patch E N RADIUS            writes the patch the other tools read and prints its path

E and N are OSGB metres. Raw data is found through git in the main checkout (or BL_RAW). Everything it writes is a cache
in /tmp/get-in-darling-landmarks; the first run on a machine reads the whole map once (about a minute).
"""
import json, math, os, pickle, subprocess, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
CACHE = Path('/tmp/get-in-darling-landmarks')
E0, E1, N0, N1 = 524000, 535000, 176000, 184000
AREA_KEYS = ('building', 'building:part', 'man_made', 'historic', 'bridge', 'amenity', 'tourism', 'railway', 'leisure', 'place', 'natural')
ROADS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian',
         'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'}
DROP = ('name:', 'alt_name', 'old_name', 'source', 'wiki', 'image', 'note', 'fixme', 'addr:', 'ref:', 'contact:', 'website', 'phone', 'subject:', 'was:', 'check_date', 'mapillary')


def raw():
    git = subprocess.run(['git', '-C', str(HERE), 'rev-parse', '--path-format=absolute', '--git-common-dir'], capture_output=True, text=True).stdout.strip()
    for p in (os.environ.get('BL_RAW'), HERE.parents[2] / 'data/raw', Path(git).parent / 'data/raw' if git else None):
        if p and (Path(p) / 'lidar').is_dir(): return Path(p)
    sys.exit('No raw data: set BL_RAW to the folder that holds lidar/ and greater-london.osm.pbf')


# ---------------------------------------------------------------- map

def scan_map():
    """Every building, structure and road in Zone 1, once per machine."""
    import osmium
    from pyproj import Transformer
    out = CACHE / 'map.pkl'
    if out.exists(): return pickle.loads(out.read_bytes())
    print('reading the map once, about a minute', file=sys.stderr)
    keep = osmium.filter.KeyFilter(*AREA_KEYS, 'highway')
    box = (-0.2150, 51.4690, -0.0500, 51.5430)
    inside = lambda p: box[0] < p[0] < box[2] and box[1] < p[1] < box[3]
    coords, rings, items = [], [0], []
    def add(kind, ids, tags, lists):
        start = len(rings) - 1
        for pts in lists:
            coords.extend(pts); rings.append(len(coords))
        items.append((kind, ids, {k: v for k, v in tags if not k.startswith(DROP)}, start, len(rings) - 1))
    fp = osmium.FileProcessor(str(raw() / 'greater-london.osm.pbf')).with_locations().with_areas(osmium.filter.KeyFilter(*AREA_KEYS)).with_filter(keep)
    for o in fp:
        if o.is_area():
            outer = [[(q.lon, q.lat) for q in r] for r in o.outer_rings()]
            if not outer or not inside(outer[0][0]): continue
            inner = [[(q.lon, q.lat) for q in h] for r in o.outer_rings() for h in o.inner_rings(r)]
            add('area', ('w' if o.from_way() else 'r', o.orig_id(), len(outer)), [(t.k, t.v) for t in o.tags], outer + inner)
        elif o.is_way() and o.tags.get('highway') in ROADS:
            pts = [(q.lon, q.lat) for q in o.nodes if q.location.valid()]
            if len(pts) > 1 and inside(pts[0]): add('road', ('w', o.id, 0), [(t.k, t.v) for t in o.tags], [pts])
    e, n = Transformer.from_crs('EPSG:4326', 'EPSG:27700', always_xy=True).transform(*np.array(coords).T)
    xy = np.column_stack([e, n])
    data = dict(xy=xy, rings=np.array(rings), items=items,
                boxes=np.array([(*xy[rings[a]:rings[b]].min(0), *xy[rings[a]:rings[b]].max(0)) for *_, a, b in items]))
    CACHE.mkdir(exist_ok=True)
    tmp = out.with_suffix(f'.{os.getpid()}'); tmp.write_bytes(pickle.dumps(data)); tmp.rename(out)
    return data


def features(m, e0, n0, e1, n1):
    b = m['boxes']
    for i in np.flatnonzero((b[:, 0] < e1) & (b[:, 2] > e0) & (b[:, 1] < n1) & (b[:, 3] > n0)):
        kind, (t, id, outer), tags, a, z = m['items'][i]
        lists = [m['xy'][m['rings'][j]:m['rings'][j + 1]] for j in range(a, z)]
        yield kind, f'{t}{id}', outer, tags, lists


# ---------------------------------------------------------------- laser

def square(name):
    """A laser square, from the raw data or from the squares that `make.mjs lidar` fetched to fill its gaps. None when neither has it."""
    return next((f for f in (raw() / 'lidar' / name, CACHE / 'lidar' / name) if f.exists()), None)


def mosaic(product, e0, n0, w, h, gaps):
    """Heights for the box, row 0 north. Tiles that are missing come back as NaN and are named in `gaps`."""
    import tifffile
    a = np.full((h, w), np.nan, 'f4')
    for te in range(e0 // 1000 * 1000, e0 + w, 1000):
        for tn in range(n0 // 1000 * 1000, n0 + h, 1000):
            f = square(name := f'{product}_{te}_{tn}.tif')
            if not f: gaps.append(name); continue
            t = tifffile.imread(f)
            x0, x1, y0, y1 = max(e0, te), min(e0 + w, te + 1000), max(n0, tn), min(n0 + h, tn + 1000)
            a[n0 + h - y1:n0 + h - y0, x0 - e0:x1 - e0] = t[tn + 1000 - y1:tn + 1000 - y0, x0 - te:x1 - te]
    return a


def patch(e, n, radius):
    """Top surface, last return and bare ground on a 1 m grid, plus outlines and roads. Returns (meta, layers)."""
    from scipy import ndimage
    e, n, radius = float(e), float(n), int(math.ceil(float(radius)))
    base = CACHE / 'ref' / f'{e * 10:.0f}_{n * 10:.0f}_{radius}'
    if base.with_suffix('.json').exists() and not any(square(f) for f in json.loads(base.with_suffix('.json').read_text()).get('gaps', [])):    # a gap filled since: read again
        meta = json.loads(base.with_suffix('.json').read_text())
        return meta, np.fromfile(base.with_suffix('.f32'), 'f4').reshape(3, meta['h'], meta['w']), base
    e0, n0 = int(math.floor(e - radius)), int(math.floor(n - radius)); w = h = 2 * radius + 1
    gaps = []; first, last, ground = (mosaic(p, e0, n0, w, h, gaps) for p in ('dsm_first', 'dsm_last', 'dtm'))
    if np.isnan(first).all() and np.isnan(last).all() or any(f'dsm_last{f[9:]}' in gaps for f in gaps if f.startswith('dsm_first')): print(f'part of this place has no laser heights: run  node {HERE.relative_to(HERE.parents[2])}/make.mjs lidar', file=sys.stderr)
    top = np.where(np.isnan(first), last, first); last = np.where(np.isnan(last), first, last)
    if np.isnan(ground).any():
        low = np.where(np.isnan(last), np.inf, last)
        ground = np.where(np.isnan(ground), ndimage.uniform_filter(ndimage.minimum_filter(low, 31), 15), ground)
        if not np.isfinite(ground).any(): sys.exit('No laser data here at all')
        ground = np.where(np.isfinite(ground), ground, np.nanmedian(ground[np.isfinite(ground)]))
    meta = dict(e=e, n=n, radius=radius, e0=e0, n0=n0, w=w, h=h, gaps=gaps, outlines=[], roads=[])
    for kind, id, outer, tags, lists in features(scan_map(), e - radius, n - radius, e + radius, n + radius):
        local = [np.round(r - (e, n), 2).tolist() for r in lists]
        if kind == 'road': meta['roads'].append(dict(id=id, name=tags.get('name', ''), kind=tags['highway'], layer=int(float(tags.get('layer', 0) or 0)), tunnel='tunnel' in tags, pts=local[0]))
        else: meta['outlines'].append(dict(id=id, name=tags.get('name', ''), tags=tags, rings=local[:outer], holes=local[outer:]))
    base.parent.mkdir(parents=True, exist_ok=True)
    np.stack([top, last, ground]).astype('<f4').tofile(base.with_suffix('.f32'))
    base.with_suffix('.json').write_text(json.dumps(meta))
    return meta, np.stack([top, last, ground]), base


# ---------------------------------------------------------------- site sheet

def rectangle(ring):
    """Smallest rectangle round an outline: centre, long side, short side, and the turn of its long side (degrees anticlockwise from east)."""
    from shapely.geometry import MultiPoint
    c = np.array(MultiPoint(ring).minimum_rotated_rectangle.exterior.coords)[:4]
    a, b = c[1] - c[0], c[2] - c[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, a
    yaw = math.degrees(math.atan2(a[1], a[0])); yaw = (yaw + 90) % 180 - 90
    return c.mean(0), float(np.hypot(*a)), float(np.hypot(*b)), yaw


def table(meta, layers, limit=40):
    from shapely.geometry import Polygon
    from shapely import contains_xy
    yy, xx = np.mgrid[0:meta['h'], 0:meta['w']]
    x, y = xx + meta['e0'] + .5 - meta['e'], meta['n0'] + meta['h'] - yy - .5 - meta['n']
    rows = []
    for o in meta['outlines']:
        ring = max(o['rings'], key=lambda r: Polygon(r).area)
        if len(ring) < 4: continue
        p = Polygon(ring).buffer(0)
        c, a, b, yaw = rectangle(ring)
        inside = contains_xy(p, x, y) if p.area > 0 else np.zeros_like(x, bool)
        rise = (layers[0] - layers[2])[inside]; rise = rise[np.isfinite(rise)]
        q = np.percentile(rise, (50, 95, 100)) if len(rise) else (np.nan,) * 3
        kind = next((f'{k}={o["tags"][k]}' for k in AREA_KEYS if k in o['tags']), '')
        rows.append((p.area, o['id'], o['name'], kind, c, a, b, yaw, q, {k: v for k, v in o['tags'].items() if k in ('height', 'min_height', 'building:levels', 'roof:shape', 'roof:height', 'building:material', 'start_date')}))
    rows.sort(key=lambda r: -r[0])
    print(f'{"id":>12} {"area":>6} {"centre x,y":>14} {"long x short":>14} {"turn":>6}  rise above ground: middle / 95% / top')
    for area, id, name, kind, c, a, b, yaw, q, tags in rows[:limit]:
        print(f'{id:>12} {area:6.0f} {c[0]:7.1f},{c[1]:6.1f} {a:7.1f} x{b:5.1f} {yaw:6.1f}  {q[0]:5.1f} {q[1]:5.1f} {q[2]:5.1f}  {name} [{kind}] {tags or ""}')
    return rows


def sheet(e, n, radius, out):
    from PIL import Image, ImageDraw
    meta, layers, _ = patch(e, n, radius)
    e, n = meta['e'], meta['n']
    top, ground = layers[0], layers[2]
    g0 = float(ground[meta['h'] // 2, meta['w'] // 2])
    rows = table(meta, layers)
    rise = np.nan_to_num(top - ground)
    print(f'ground at the origin {g0:.2f} m above datum, {np.nanmin(ground) - g0:+.1f} to {np.nanmax(ground) - g0:+.1f} m around it; tallest thing here {np.nanmax(top) - g0:.1f} m')
    S = 1000; s = S / meta['w']
    gy, gx = np.gradient(np.nan_to_num(top, nan=g0))
    shade = np.clip((gx * .5 + gy * .6 + 2.4) / np.sqrt(gx ** 2 + gy ** 2 + 5.8), 0, 1)
    hi = max(8., np.nanpercentile(rise, 99.5)); t = np.clip(rise / hi, 0, 1)[..., None]
    rgb = (np.array((38, 46, 60)) * (1 - t) + np.array((250, 196, 110)) * t) * (.35 + .65 * shade[..., None])
    plan = Image.fromarray(rgb.astype('u1')).resize((S, S), Image.NEAREST)
    im = Image.new('RGB', (S + 1020, S), (18, 21, 26)); im.paste(plan, (0, 0)); d = ImageDraw.Draw(im)
    px = lambda x, y: ((x + e - meta['e0']) * s, (meta['n0'] + meta['h'] - y - n) * s)
    step = next(k for k in (5, 10, 20, 50, 100) if radius / k <= 8)
    for k in range(-int(radius) // step * step, int(radius) + 1, step):
        d.line([px(k, -radius), px(k, radius)], fill=(90, 90, 90) if k else (200, 60, 60)); d.line([px(-radius, k), px(radius, k)], fill=(90, 90, 90) if k else (200, 60, 60))
        d.text((px(k, 0)[0] + 2, S - 12), str(k), fill=(230, 230, 230)); d.text((2, px(0, k)[1] - 11), str(k), fill=(230, 230, 230))
    for r in meta['roads']:
        if not r['tunnel'] and r['kind'] != 'service': d.line([px(*p) for p in r['pts']], fill=(120, 170, 255), width=2)
    names = 0
    for area, id, name, *_ in rows[::-1]:
        o = next(o for o in meta['outlines'] if o['id'] == id)
        part = 'building:part' in o['tags'] and 'building' not in o['tags']
        for ring in o['rings'] + o['holes']: d.line([px(*p) for p in ring], fill=(70, 220, 150) if part else (255, 255, 255), width=1 if part else 2)
        if area > (radius / 14) ** 2 * (4 if part else 1): x, y = px(*np.mean(o['rings'][0], 0)); d.text((x - 24, y - 6), f'{id} {name[:18]}', fill=(255, 255, 0))
    # Four elevations: the tallest thing in each 1 m column, seen from each side.
    # The building at the origin stands out from its neighbours.
    from shapely import contains_xy
    from shapely.geometry import Point, Polygon
    d.rectangle([S, 0, S + 1020, S], fill=(18, 21, 26)); H = max(20., float(np.nanmax(top)) - g0) * 1.06; ew, eh = 500, S // 2
    homes = [(o, Polygon(max(o['rings'], key=len)).buffer(0)) for o in meta['outlines'] if 'building' in o['tags'] and len(max(o['rings'], key=len)) > 3]
    mine = min(homes, key=lambda h: (h[1].distance(Point(0, 0)), h[1].area), default=None); yy, xx = np.mgrid[0:meta['h'], 0:meta['w']]
    own = contains_xy(mine[1], xx + meta['e0'] + .5 - e, meta['n0'] + meta['h'] - yy - .5 - n) if mine else np.zeros(top.shape, bool)
    if mine: print(f'bright in the elevations: {mine[0]["id"]} {mine[0]["name"]}')
    for i, (label, a, flip) in enumerate((('from the south, east is right', 0, False), ('from the north, west is right', 0, True), ('from the east, north is right', 1, True), ('from the west, south is right', 1, False))):
        line, self_ = (np.nan_to_num(np.nanmax(np.where(m, top, g0), axis=a) - g0)[::-1 if flip else 1] for m in (np.ones_like(own), own))
        k = min((eh - 46) / H, (ew - 40) / len(line)); x0, y0 = S + 12 + ew * (i % 2), eh * (i // 2 + 1) - 24
        for l, colour in ((line, (84, 78, 68)), (self_, (226, 180, 104))): d.polygon([(x0, y0)] + [q for j, v in enumerate(l) for q in ((x0 + j * k, y0 - max(0, v) * k), (x0 + (j + 1) * k, y0 - max(0, v) * k))] + [(x0 + len(l) * k, y0)], fill=colour)
        for v in range(0, int(H) + 1, 2 if H < 25 else 5 if H < 60 else 10 if H < 130 else 25): d.line([(x0, y0 - v * k), (x0 + len(line) * k, y0 - v * k)], fill=(70, 74, 82)); d.text((x0 + len(line) * k + 3, y0 - v * k - 6), str(v), fill=(220, 220, 220))
        for v in range(-int(radius) // step * step, int(radius) + 1, step): u = x0 + (v + radius) * k; d.line([(u, y0), (u, y0 + 4)], fill=(220, 220, 220)); d.text((u - 6, y0 + 5), str(-v if flip else v), fill=(170, 170, 170))
        d.text((x0, eh * (i // 2) + 3), label, fill=(255, 255, 255))
    im.save(out); print('site sheet', out)


def shift(e, n, radius):
    """How far the map sits from the laser here: slide the building outlines over the raised ground and keep the best fit."""
    from PIL import Image, ImageDraw
    meta, layers, _ = patch(e, n, radius)
    im = Image.new('L', (meta['w'] * 4, meta['h'] * 4)); d = ImageDraw.Draw(im)
    for o in meta['outlines']:
        if 'building' in o['tags']:
            for ring in o['rings']: d.polygon([((x + meta['e'] - meta['e0']) * 4, (meta['n0'] + meta['h'] - y - meta['n']) * 4) for x, y in ring], fill=255)
    a = np.asarray(im, 'f4') / 255; b = np.kron((np.nan_to_num(layers[0] - layers[2]) > 3).astype('f4'), np.ones((4, 4), 'f4'))
    best = max((float((np.roll(a, (-dy, dx), (0, 1)) * b).sum()), dx / 4, dy / 4) for dx in range(-12, 13) for dy in range(-12, 13))
    print(f'the laser sits {best[1]:+.2f} m east, {best[2]:+.2f} m north of the map outlines here')


def find(text):
    m = scan_map(); hits = 0
    for kind, id, outer, tags, lists in features(m, E0, N0, E1, N1):
        if kind == 'area' and text.lower() in tags.get('name', '').lower():
            r = max(lists[:outer], key=len); c = (r.min(0) + r.max(0)) / 2; hits += 1
            what = next((f'{k}={tags[k]}' for k in AREA_KEYS if k in tags), '')
            print(f'{id:>12}  E {c[0]:.1f} N {c[1]:.1f}  {np.ptp(r[:, 0]):.0f} x {np.ptp(r[:, 1]):.0f} m  {tags["name"]} [{what}]' + (f' height={tags["height"]}' if 'height' in tags else ''))
    print(hits, 'found')


def photos(words, count=6, width=1280):
    """Photographs to look at and measure from. They stay in /tmp: nothing of them goes into a model or the repo."""
    import re, time, urllib.parse, urllib.request
    from PIL import Image, ImageDraw
    def get(url):
        for wait in (0, 3, 8, 20):
            time.sleep(wait)
            try: return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (reference viewer)'}), timeout=40).read()
            except OSError as e: err = e
        sys.exit(f'Wikimedia Commons: {err}')
    ask = dict(action='query', format='json', generator='search', gsrsearch=f'{words} filetype:bitmap', gsrnamespace=6, gsrlimit=count, prop='imageinfo', iiprop='url|size|extmetadata', iiurlwidth=width)
    for wait in (2, 4, 8, 15, 25, 0):    # their search is often "too busy" for a moment
        found = json.loads(get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(ask)))
        if 'error' not in found or not wait: break
        time.sleep(wait)
    if 'error' in found: sys.exit(f"Wikimedia Commons: {found['error'].get('info', 'no answer')}")
    pages = found.get('query', {}).get('pages', {}).values()
    folder = CACHE / 'photos' / re.sub(r'\W+', '-', words.lower()).strip('-'); folder.mkdir(parents=True, exist_ok=True); shots = []
    for i, q in enumerate(sorted(pages, key=lambda q: q['index']), 1):
        info = q['imageinfo'][0]; f = folder / f'{i}.jpg'
        if not f.exists(): f.write_bytes(get(info.get('thumburl') or info['url'])); time.sleep(2.5)
        try: im = Image.open(f).convert('RGB')
        except OSError: f.unlink(); continue
        shots.append((i, im)); print(f"{f}  {im.width}x{im.height}  {info['extmetadata'].get('LicenseShortName', {}).get('value', '')}  {q['title'][5:]}")
    if not shots: sys.exit(f'nothing on Commons for "{words}"; try fewer words')
    cols = min(4, len(shots)); w, h = 500, 500; page = Image.new('RGB', (cols * w, -(-len(shots) // cols) * h), (18, 21, 26)); d = ImageDraw.Draw(page)
    for j, (i, im) in enumerate(shots): im.thumbnail((w - 4, h - 4)); x, y = j % cols * w, j // cols * h; page.paste(im, (x, y)); d.text((x + 6, y + 6), str(i), fill=(255, 255, 0), font_size=30, stroke_width=3, stroke_fill=(0, 0, 0))
    page.save(folder / 'sheet.jpg', quality=85); print('all of them:', folder / 'sheet.jpg')


if __name__ == '__main__':
    cmd, *a = sys.argv[1:] or ['help']
    if cmd == 'find': find(' '.join(a))
    elif cmd == 'patch': print(patch(*a[:3])[2])
    elif cmd == 'photos': photos(' '.join(a))
    elif cmd == 'lidar':
        (CACHE / 'lidar').mkdir(parents=True, exist_ok=True); r = subprocess.run([sys.executable, str(HERE.parents[2] / 'tools/map/fetch_lidar.py'), str(CACHE / 'lidar'), '--have', str(raw() / 'lidar')], stderr=subprocess.PIPE, text=True)
        print('\n'.join(l for l in r.stderr.splitlines() if 'GDAL_NODATA' not in l), file=sys.stderr); sys.exit(r.returncode)
    elif cmd == 'sheet': sheet(float(a[0]), float(a[1]), float(a[2]), a[3] if len(a) > 3 else '/tmp/get-in-darling-landmarks/site.png'); shift(*map(float, a[:3]))
    else: print(__doc__)
