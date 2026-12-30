"""Turns the store into pages: every block laid together from its streets, four on a page, neighbours side by side, one picture of trust a tile. Pages whose blocks have not changed are never touched again.
One at a time, in a checkout of its own: nothing else writes `public/textures/floor`.   python tools/streets/floor/pack.py [checkout]"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np

from city import BLOCK, ROOT, TILE, WORK, Patch, ranks, read, write
from street import parts

DEST = Path('public/textures/floor'); STORE = WORK / 'store'; NOTES = WORK / 'pages.json'; CACHE = WORK / 'cache'; LIMIT, PAGE, QUALITY = 100_000_000, 2048, 128
CODEC = ROOT / 'skins/bin/basisu'; PLACES = ((8, 8), (1032, 8), (8, 1032), (1032, 1032))


def accepted():
    """Streets whose numbers are good and that nobody has turned down, most seen first. `verdicts.json`: {"street": "no why"}, or {"street": ["but", [x, z], …]} without single blocks, or with [x, z, r] without a round spot, in metres. Blocks and spots count for every bench that lies there: they hold the same photographs."""
    votes = read(WORK / 'verdicts.json') if (WORK / 'verdicts.json').exists() else {}; out = []; cuts = [tuple(b) for v in votes.values() if isinstance(v, list) for b in v[1:]]; blocks, spots = {b for b in cuts if len(b) == 2}, sorted(b for b in cuts if len(b) == 3)
    for name in (f'{street}@{k}' for _, street, length, _ in ranks() for k in range(parts(length))):
        p = WORK / 'reports' / (name + '.json')
        if not p.exists(): continue
        r = read(p); v = votes.get(name)
        if not r.get('ok') or not passes(r)[0] or isinstance(v, str) and v.startswith('no'): continue
        r['out'], r['spots'] = blocks, spots; out.append(r)
    return out


def passes(r):
    """The numbers a street must have before anybody looks at it."""
    for bad, why in ((r['errorCm'] > 4.5, 'pictures do not fit each other'), (r['error90Cm'] > 28, 'some pictures do not fit'), (r['rest90'] > .75, 'kerbs do not fit the map'), (r['moved90'] > 4.5, 'lies far from the map'), (r['seam'] > .11 or r['seam90'] > .32, 'seams show'), (r['sun'] > .185, 'too much sun'), (r.get('foot', 1) > .3, 'footway where the map has road'), (r['lane'] < .08, 'hardly anything to be seen')):
        if bad: return False, why
    return True, ''


def cut(spots, bx, bz): return [s for s in spots if abs(s[0] - bx * BLOCK - BLOCK / 2) < BLOCK / 2 + s[2] + 1 and abs(s[1] - bz * BLOCK - BLOCK / 2) < BLOCK / 2 + s[2] + 1]


def merged(bx, bz, streets, spots):
    """One block from all its streets, the most seen on top. Picture of 1024 by 1024 and trust of 64 by 64."""
    pic, trust = np.full((1024, 1024, 3), 100, 'f4'), np.zeros((64, 64), 'f4'); any_ = False
    for n in reversed(streets):
        p = STORE / f'{bx}_{bz}' / f'{n}.png'; a = cv2.imread(str(p), 1); t = cv2.imread(str(p.with_name(n + '-trust.png')), 0)
        if a is None or t is None: continue
        t = t.astype('f4') / 255; X, Z = np.meshgrid(bx * BLOCK + np.arange(64) / 2 + .25, bz * BLOCK + np.arange(64) / 2 + .25)
        for x, z, r in cut(spots.get(n, []), bx, bz): t = t * np.float32(np.clip((np.hypot(X - x, Z - z) - r) / .7, 0, 1))
        wide = cv2.resize(cv2.copyMakeBorder(t, 1, 1, 1, 1, cv2.BORDER_REPLICATE), None, fx=15.75, fy=15.75, interpolation=cv2.INTER_LINEAR); m = (wide.shape[0] - 1024) // 2; wide = wide[m:m + 1024, m:m + 1024, None]
        pic = a * wide + pic * (1 - wide) if any_ else a.astype('f4'); trust = t + trust * (1 - t); any_ = True
    return np.uint8(np.rint(pic)), np.uint8(np.rint(trust * 255))


def encode(pic, path):
    """A page that was encoded before, in a packing that was cut short for instance, is taken from `cache`."""
    CACHE.mkdir(exist_ok=True); kept = CACHE / (hashlib.sha1(pic.tobytes() + bytes([QUALITY])).hexdigest()[:20] + '.ktx2')
    if kept.exists(): Path(path).write_bytes(kept.read_bytes()); os.utime(kept); return
    with tempfile.TemporaryDirectory(dir=WORK) as tmp:
        cv2.imwrite(tmp + '/a.png', pic, [cv2.IMWRITE_PNG_COMPRESSION, 1]); r = subprocess.run([CODEC, '-ktx2', '-mipmap', '-mip_smallest', '64', '-max_threads', '3', '-no_alpha', '-q', str(QUALITY), '-comp_level', '2', '-file', tmp + '/a.png', '-output_file', tmp + '/a.ktx2'], capture_output=True, timeout=500)
        if r.returncode: raise RuntimeError('basisu: ' + r.stderr.decode()[-300:])
        Path(path).write_bytes(Path(tmp + '/a.ktx2').read_bytes()); t = kept.with_suffix('.new'); shutil.copy(tmp + '/a.ktx2', t); t.replace(kept)


def near(b): return sum((((b[0] & 7) >> i & 1) << 2 * i) | (((b[1] & 7) >> i & 1) << 2 * i + 1) for i in range(3))


def main(root=Path('.')):
    dest = root / DEST; dest.mkdir(parents=True, exist_ok=True); notes = read(NOTES) if NOTES.exists() else {}; streets = accepted(); blocks = defaultdict(list); info = {r['street']: r for r in streets}
    for r in streets:
        for b in map(tuple, r['blocks']):
            if b not in r['out']: blocks[b].append(r['street'])
    tiles = defaultdict(dict)
    for b, names in blocks.items(): tiles[f'{b[0] // 8}_{b[1] // 8}'][b] = (names, hashlib.sha1(json.dumps([QUALITY, [(n, info[n]['at'], *cut(info[n]['spots'], *b)) for n in names]]).encode()).hexdigest()[:12])
    changed, thanks = [], set()
    for tile in sorted(set(tiles) | {p.stem for p in dest.glob('*_*.json')}):
        want = tiles.get(tile, {}); old = read(dest / (tile + '.json')) if (dest / (tile + '.json')).exists() else None; note = notes.get(tile, {}); marks = {tuple(map(int, k.split(','))): v for k, v in note.get('of', {}).items()}; empty = {tuple(map(int, k.split(','))) for k in note.get('empty', [])}
        if not want and old is None or {b: v[1] for b, v in want.items()} == marks and old: continue
        live = {b for b in want if marks.get(b) != want[b][1]}; keep = []
        if old:
            for i, p in enumerate(old['pages']):
                on = [q for q in old['blocks'] if q['page'] == i]; at = [(q['x'] // BLOCK, q['z'] // BLOCK) for q in on]
                if len(on) == 4 and all(b in want and b not in live for b in at): keep.append((p, on))
        held = {(q['x'] // BLOCK, q['z'] // BLOCK) for _, on in keep for q in on}; pages, out, n = [p for p, _ in keep], [dict(q, page=i) for i, (_, on) in enumerate(keep) for q in on], note.get('n', -1); fresh, flat = [], np.zeros((512, 512), 'u1'); i0, j0 = map(int, tile.split('_')); road = Patch(i0 * TILE + .01, j0 * TILE + .01, (i0 + 1) * TILE - .01, (j0 + 1) * TILE - .01, 2.).road; empty -= live
        for b in sorted(want, key=near):
            pic, t = merged(*b, want[b][0], {n: info[n]['spots'] for n in want[b][0]}); u, v = (b[0] & 7) * 64, (b[1] & 7) * 64; here = road[v:v + 64, u:u + 64]; real = float((t[here] / 255.).mean()) if here.any() else 0.; flat[v:v + 64, u:u + 64] = t
            if real <= .004 or (t[here] > 127).sum() < 12: flat[v:v + 64, u:u + 64] = 0; empty.add(b); continue
            for q in out:
                if (q['x'] // BLOCK, q['z'] // BLOCK) == b: q['real'] = round(min(1., real), 3)
            if b not in held: fresh.append((b, pic, round(min(1., real), 3)))
        for k in range(0, len(fresh), 4):
            n += 1; sheet = np.full((PAGE, PAGE, 3), 100, 'u1')
            for (b, pic, real), (u, v) in zip(fresh[k:k + 4], PLACES): sheet[v - 8:v + 1016, u - 8:u + 1016] = pic; out.append(dict(x=b[0] * BLOCK, z=b[1] * BLOCK, page=len(pages), u=u, v=v, real=real))
            one = dict(file=f'{tile}-{n}.ktx2', half=f'{tile}-{n}-half.ktx2'); encode(sheet, dest / one['file']); encode(cv2.resize(sheet, (PAGE // 2, PAGE // 2), interpolation=cv2.INTER_AREA), dest / one['half']); pages.append(one)
        names = sorted({m for v in want.values() for m in v[0]}); gone = sorted({tuple(g) for m in names for g in info[m]['gone'] if int(g[0] // TILE) == i0 and int(g[1] // TILE) == j0 and flat[min(511, int((g[1] - j0 * TILE) * 2)), min(511, int((g[0] - i0 * TILE) * 2))] < 255}); by = sorted({a for m in names for a in info[m]['by']}); seen = sorted({a for m in names for a in info[m]['seen']}, reverse=True); used = {p[x] for p in pages for x in ('file', 'half')}
        for p in (old['pages'] if old else []):
            for x in ('file', 'half'):
                if p[x] not in used: (dest / p[x]).unlink(missing_ok=True)
        if out: cv2.imwrite(str(dest / f'{tile}-trust.webp'), flat, [cv2.IMWRITE_WEBP_QUALITY, 101]); write(dest / (tile + '.json'), dict(v=1, tile=tile, pages=pages, trust=f'{tile}-trust.webp', blocks=out, **(dict(gone=gone) if gone else {}), by=by, seen=seen)); thanks |= set(by)
        else: (dest / (tile + '.json')).unlink(missing_ok=True); (dest / f'{tile}-trust.webp').unlink(missing_ok=True)
        notes[tile] = dict(n=n, of={f'{b[0]},{b[1]}': v[1] for b, v in want.items()}, empty=[f'{b[0]},{b[1]}' for b in empty]); changed.append(tile); print(f'{tile}: {len(out)} blocks on {len(pages)} pages, {len(fresh)} new', flush=True)
    write(dest / 'index.json', dict(v=1, tiles=sorted(p.stem for p in dest.glob('*_*.json')))); size = sum(p.stat().st_size for p in dest.iterdir())
    if thanks: thank(root, thanks)
    if size > LIMIT: raise SystemExit(f'{size / 1e6:.0f} MB of road is more than {LIMIT / 1e6:.0f}')
    for p in CACHE.glob('*.ktx2'): p.stat().st_mtime < time.time() - 86400 and p.unlink()
    write(NOTES.with_name('pages-next.json'), notes); km = sum(r['length'] for r in streets) / 1000; print(f'{len({r["street"].partition("@")[0] for r in streets})} streets, {km:.1f} km, {sum(r["area"] for r in streets) / 1e4:.1f} hectares of road, {size / 1e6:.1f} MB'); return changed


def thank(root, names):
    """Whose photographs these are: every name on the credits page, one line in the credits for the whole road."""
    path = root / 'public/photographers.json'; data = json.loads(path.read_text()); l = data if isinstance(data, list) else data['photographers']; new = sorted({n for n in names if n not in l and not re.search(r'[/@\n]', n)}, key=str.lower)
    if new: at = max((i for i, x in enumerate(l) if isinstance(x, str)), default=-1) + 1; l[:at] = sorted([x for x in l[:at] if isinstance(x, str)] + new, key=lambda x: (x.lower(), x)); path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    path = root / 'public/credits.json'; raw = path.read_text(); name = 'Road surfaces from street photographs'
    if f'"{name}"' in raw: return
    one = dict(name=name, author="Mapillary's contributors, named under Photographers", source='https://www.mapillary.com', licence='CC BY-SA 4.0', notice='Laid flat from 360° panoramas, traffic and people taken out, colours matched. The road pages are CC BY-SA 4.0 too.'); end = raw.rfind(']'); path.write_text(raw[:end].rstrip() + ',\n    ' + json.dumps(one, ensure_ascii=False) + '\n  ' + raw[end:]); json.loads(path.read_text())


if __name__ == '__main__': main(Path(sys.argv[1]) if len(sys.argv) > 1 else Path('.'))
