"""Grade the linear renders, write the masters and rooms.json, draw a contact sheet.

  python3 -I tools/assets/rooms/finish.py RAW_DIR OUT_DIR --masters DIR [--sheet sheet.png] [--ids a,b] [--sheet-only]
  BASISU=… python3 tools/assets/textures/pack.py --rooms --masters DIR

OUT_DIR receives rooms.json, DIR a PNG for each room; pack.py makes rooms/<size>/<id>.ktx2 of them. Exposure is set per room from a luminance
percentile, then a soft shoulder keeps lamps from clipping hard; a little glow and grain.
"""
import argparse
import importlib.util
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
_s = importlib.util.spec_from_file_location('catalog', os.path.join(HERE, 'catalog.py'))
catalog = importlib.util.module_from_spec(_s)
_s.loader.exec_module(catalog)
SIZE = 1024
LUM = np.array([.2126, .7152, .0722])


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def to_linear(x):
    return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)


def shoulder(x, k=.52):
    """Straight up to k, then rolls off towards 1."""
    return np.where(x < k, x, k + (1 - k) * (1 - np.exp(-(np.maximum(x, k) - k) / (1 - k))))


def blur(a, sig):
    return np.stack([gaussian_filter(a[..., c], sig) for c in range(3)], -1)


def grade(a, q, seed):
    """Linear render in, SIZE x SIZE sRGB picture out."""
    a = np.maximum(a.astype('f8'), 0) * np.array(q['wb'])
    ref = np.percentile(a @ LUM, q['pct'])
    a *= float(to_linear(np.array(q['key']))) / max(ref, 1e-6)
    # lens glow round the lamps
    hot = np.minimum(np.maximum(a - 1., 0), 6.)
    s = a.shape[0] / 512      # the glow is as wide as it was when the pictures were 512
    for sig, w in ((3, .05), (11, .045), (34, .03)):
        a += w * blur(hot, sig * s)
    # shoulder mostly on brightness, partly per channel so bright colour washes out like film
    lum = (a @ LUM)[..., None]
    by_lum = a * shoulder(lum) / np.maximum(lum, 1e-6)
    x = np.clip(.45 * np.minimum(by_lum, 1.) + .55 * shoulder(a), 0, 1)
    if a.shape[0] != SIZE:        # oversampled renders come down after the curve, so lamps get no dark rims
        x = np.stack([np.asarray(Image.fromarray(x[..., c].astype('f4')).resize((SIZE, SIZE), Image.BICUBIC)) for c in range(3)], -1)
    y = to_srgb(x)
    y = y + np.clip(.32 * (y - blur(y, .8)), -.025, .035)      # a lens is sharper than a denoiser
    rng = np.random.default_rng(seed)
    n = gaussian_filter(rng.standard_normal(y.shape[:2]), .55) * 1.6
    y = y + (n * .0075)[..., None] * (1 - .5 * y)
    return np.clip(y, 0, 1)


def put(path, data):
    """Write whole files in one step; others may be reading or re-checking out this folder."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.tmp', 'wb') as f:
        f.write(data)
    os.replace(path + '.tmp', path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('raw')
    ap.add_argument('out')
    ap.add_argument('--masters', required=True)
    ap.add_argument('--sheet')
    ap.add_argument('--sheet-only', action='store_true')
    ap.add_argument('--ids', default='')
    ap.add_argument('--cell', type=int, default=320)
    ap.add_argument('--cols', type=int, default=6)
    ap.add_argument('--true-shape', action='store_true', help='draw the sheet at the real W:H instead of square')
    a = ap.parse_args()
    os.makedirs(a.masters, exist_ok=True)
    ids = [i for i in a.ids.split(',') if i]
    rows, tiles = [], []
    for i, q in enumerate(catalog.ROOMS):
        p = os.path.join(a.raw, q['id'] + '.npy')
        if not os.path.exists(p):
            print('missing', q['id'])
            continue
        im = Image.fromarray((grade(np.load(p), q, i) * 255 + .5).astype('u1'))
        if not a.sheet_only:
            im.transpose(Image.FLIP_TOP_BOTTOM).save(os.path.join(a.masters, q['id'] + '.png'))     # rows run upwards on the chip
        avg = to_linear(np.asarray(im, 'f8') / 255).mean((0, 1))
        rows.append(dict(id=q['id'], kind=q['kind'], avg=[round(float(v), 4) for v in avg], w=q['w'], h=q['h'], d=q['d']))
        if not ids or q['id'] in ids:
            w = a.cell
            h = round(w * q['h'] / q['w']) if a.true_shape else w
            t = Image.new('RGB', (w, (round(w * .75) if a.true_shape else w) + 16))
            t.paste(im.resize((w, h), Image.LANCZOS), (0, 16))
            ImageDraw.Draw(t).text((3, 2), '%d %s' % (i, q['id']), fill=(255, 255, 255))
            tiles.append(t)
    if not a.sheet_only:
        put(os.path.join(a.out, 'rooms.json'), ('{ "rooms": [\n' + ',\n'.join('  ' + json.dumps(r) for r in rows) + '\n] }\n').encode())
    if a.sheet and tiles:
        n = min(a.cols, len(tiles))
        w, h = tiles[0].size
        sheet = Image.new('RGB', (n * w, -(-len(tiles) // n) * h), (20, 20, 20))
        for k, t in enumerate(tiles):
            sheet.paste(t, (k % n * w, k // n * h))
        sheet.save(a.sheet)
        print('sheet', a.sheet, sheet.size)


main()
