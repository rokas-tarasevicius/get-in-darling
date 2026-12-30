"""Draws every region, packs them and writes the atlas: print.webp of 2048 pixels, which the first street waits for.

--twice FILE writes the same sheet at 4096 pixels instead, every region in the same place as print.json has it now, as a
PNG for tools/assets/textures/pack.py --print. Everything is drawn at four times 2048, so that is real detail.

  PRINT_FONTS=<dir from fetch.py> PRINT_RENDERS=<dir from shots.py> \
    python3 tools/assets/print/atlas.py --out public/textures/city [--only no-entry,poster-3] [--sheet /tmp/sheet.png]

The whole order is: fetch.py, fonts.py, labels.py, shots.py (in Blender), then this and screens.py.
--only redraws those regions and takes the rest from the last run, which is kept in --cache (default: the temp folder).
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import traceback
from multiprocessing import Pool

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402

SIZE, GUTTER = 2048, 6
PARTS = ('roadsigns', 'ironwork', 'street', 'posters', 'pubs')
for part in PARTS:
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), part + '.py')):
        __import__(part)


def draw(job):
    name, k = job
    w, h, fn = kit.REGIONS[name]
    try:
        return name, kit.shrink(fn(w, h), w * k, h * k).astype(np.float32), None
    except Exception:
        return name, None, traceback.format_exc()


def pack(sizes):
    """Skyline packing, best of several orders. Returns {name: (x, y)} with room for a gutter round each region."""
    orders = [lambda n: (-sizes[n][1], -sizes[n][0], n), lambda n: (-max(sizes[n]), -min(sizes[n]), n), lambda n: (-sizes[n][0] * sizes[n][1], n), lambda n: (-sizes[n][0], -sizes[n][1], n)]
    best = None
    for order in orders:
        sky, out, top = [(0, 0, SIZE)], {}, 0
        for name in sorted(sizes, key=order):
            w, h = sizes[name][0] + GUTTER * 2, sizes[name][1] + GUTTER * 2
            spot = None
            for i, (x, _, _) in enumerate(sky):
                if x + w > SIZE:
                    break
                y, waste, right = 0, 0, x
                for sx, sy, sw in sky[i:]:
                    if sx >= x + w:
                        break
                    y = max(y, sy)
                for sx, sy, sw in sky[i:]:
                    if sx >= x + w:
                        break
                    waste += (y - sy) * (min(sx + sw, x + w) - max(sx, x))
                if spot is None or (y + h, waste) < spot[:2]:
                    spot = (y + h, waste, x, y)
            if spot is None:
                break
            bottom, _, x, y = spot
            out[name] = (x + GUTTER, y + GUTTER)
            top = max(top, bottom)
            cut = []
            for sx, sy, sw in sky:
                if sx + sw <= x or sx >= x + w:
                    cut.append((sx, sy, sw))
                else:
                    if sx < x:
                        cut.append((sx, sy, x - sx))
                    if sx + sw > x + w:
                        cut.append((x + w, sy, sx + sw - x - w))
            cut.append((x, bottom, w))
            cut.sort()
            sky = []
            for s in cut:
                if sky and sky[-1][1] == s[1] and sky[-1][0] + sky[-1][2] == s[0]:
                    sky[-1] = (sky[-1][0], s[1], sky[-1][2] + s[2])
                else:
                    sky.append(s)
        if len(out) == len(sizes) and (best is None or top < best[0]):
            best = (top, out)
    return best


def bleed(im, g=GUTTER):
    return np.pad(im, ((g, g), (g, g), (0, 0)), 'edge')


def write_webp(im, path, quality=92):
    """cwebp with exact colour under clear pixels, so nothing dark creeps in from the mip levels."""
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, 'a.png')
        Image.fromarray(im).save(png)
        subprocess.run(['cwebp', '-quiet', '-exact', '-m', '6', '-sharp_yuv', '-q', str(quality), '-alpha_q', '100', png, '-o', path], check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', required=True)
    ap.add_argument('--only', default='')
    ap.add_argument('--cache', default='')
    ap.add_argument('--sheet', default='', help='also write the wanted regions large on grey, to look at')
    ap.add_argument('--twice', default='', help='write the sheet at 4096 pixels to this PNG')
    a = ap.parse_args()
    if a.twice:
        a.cache = os.path.join(a.cache or tempfile.gettempdir(), 'print-cache-twice')
    cache = a.cache or os.path.join(tempfile.gettempdir(), 'print-cache')
    os.makedirs(cache, exist_ok=True)
    os.makedirs(a.out, exist_ok=True)
    wanted = [n for n in kit.REGIONS if any(n == o or (o.endswith('*') and n.startswith(o[:-1])) for o in a.only.split(','))] if a.only else list(kit.REGIONS)
    done, bad = {}, False
    with Pool(min(10, os.cpu_count() or 4)) as pool:
        for name, im, err in pool.imap_unordered(draw, [(n, 2 if a.twice else 1) for n in wanted]):
            if err:
                bad = True
                print(f'{name}:\n{err}', file=sys.stderr)
            else:
                np.save(os.path.join(cache, name + '.npy'), im)
                done[name] = im
    for name, (w, h, _) in kit.REGIONS.items():
        path = os.path.join(cache, name + '.npy')
        if name not in done and os.path.exists(path):
            im = np.load(path)
            if im.shape[:2] == ((2 * h, 2 * w) if a.twice else (h, w)):
                done[name] = im
    if a.sheet:
        contact([(n, done[n]) for n in wanted if n in done], a.sheet)
    missing = [n for n in kit.REGIONS if n not in done]
    if missing:
        sys.exit(f'not drawn yet: {", ".join(missing)}')
    if a.twice:
        with open(os.path.join(a.out, 'print.json'), encoding='utf-8') as f:
            index = json.load(f)
        big, g = np.zeros((index['size'] * 2, index['size'] * 2, 4), np.float32), GUTTER * 2
        for name, (x, y, w, h) in index['regions'].items():
            if done[name].shape[:2] != (2 * h, 2 * w):
                sys.exit(f'{name} has another size than in print.json: write the small sheet first')
            big[2 * y - g:2 * (y + h) + g, 2 * x - g:2 * (x + w) + g] = bleed(bleed(done[name]))
        Image.fromarray((big * 255 + 0.5).astype(np.uint8)[::-1]).save(a.twice)
        return
    sizes = {n: (w, h) for n, (w, h, _) in kit.REGIONS.items()}
    area = sum((w + GUTTER * 2) * (h + GUTTER * 2) for w, h in sizes.values()) / SIZE ** 2
    packed = pack(sizes)
    if not packed or packed[0] > SIZE:
        sys.exit(f'does not fit: {area:.1%} of the atlas is asked for, needs height {packed and packed[0]}')
    atlas = np.zeros((SIZE, SIZE, 4), np.float32)
    regions = {}
    for name, (x, y) in packed[1].items():
        w, h = sizes[name]
        atlas[y - GUTTER:y + h + GUTTER, x - GUTTER:x + w + GUTTER] = bleed(done[name])
        regions[name] = [x, y, w, h]
    write_webp((atlas * 255 + 0.5).astype(np.uint8), os.path.join(a.out, 'print.webp'))
    with open(os.path.join(a.out, 'print.json'), 'w', encoding='utf-8') as f:
        rows = ',\n'.join(f'    {json.dumps(n)}: {json.dumps(regions[n])}' for n in kit.REGIONS)
        f.write('{\n  "size": %d,\n  "regions": {\n%s\n  }\n}\n' % (SIZE, rows))
    print(f'{len(regions)} regions, {area:.1%} asked for, height {packed[0]}, {os.path.getsize(os.path.join(a.out, "print.webp")) / 1e6:.2f} MB')
    if bad:
        sys.exit(1)


def contact(items, path, wide=1900, zoom=1.0):
    """Regions in rows on asphalt grey."""
    x = y = row = 12
    spots, row = [], 0
    for name, im in items:
        h, w = int(im.shape[0] * zoom), int(im.shape[1] * zoom)
        if x + w > wide - 12:
            x, y, row = 12, y + row + 14, 0
        spots.append((x, y, im))
        x, row = x + w + 14, max(row, h)
    sheet = np.ones((y + row + 12, wide, 3), np.float32) * np.array([0.27, 0.27, 0.28], np.float32)
    for x, y, im in spots:
        h, w = im.shape[:2]
        a = im[..., 3:]
        sheet[y:y + h, x:x + w] = im[..., :3] * a + sheet[y:y + h, x:x + w] * (1 - a)
    Image.fromarray((np.clip(sheet, 0, 1) * 255).astype(np.uint8)).save(path)


if __name__ == '__main__':
    main()
