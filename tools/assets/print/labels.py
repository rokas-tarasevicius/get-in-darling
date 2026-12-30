"""Flat artwork that shots.py wraps round its models: can labels, citrus slices, a pool floor, a swim ring.

  PRINT_FONTS=<dir> python3 tools/assets/print/labels.py <out dir>
"""
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import noise, rgb, size_for, smooth, svg, text  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'


def save(name, im):
    Image.fromarray((np.clip(im[..., :3], 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.png'))


def wrap(front, back, w=2048, h=1024):
    """A can is 2.07 round for 1.03 of label height, so the artwork is 2:1 and repeats on both sides."""
    return svg(f'<rect width="200" height="100" fill="{back}"/>{front}<g transform="translate(100 0)">{front}</g>', 200, 100, w, h, ss=1)


def tonic():
    f = '<path d="M0 72 Q25 58 50 72 T100 72 V100 H0 Z" fill="#f4f2e6"/><path d="M0 78 Q25 64 50 78 T100 78 V100 H0 Z" fill="#17402c"/>'
    f += text('fatface', 'Pip', 50, 40, 32, '#f4f2e6', -0.01, 1, 'c') + text('fatface', '& Tonic', 50, 58, size_for('fatface', '& Tonic', 40), '#f4f2e6', 0, 1, 'c')
    f += text('jostbold', 'BITTER LIME', 50, 92, 5.2, '#f4f2e6', 0.14, 1, 'c') + '<circle cx="50" cy="10" r="3.4" fill="#d6e85a"/>'
    return wrap(f, '#1f6b3d')


def brio():
    f = ''.join(f'<path d="M{x} 100 L{x + 26} 0 H{x + 39} L{x + 13} 100 Z" fill="{c}"/>' for x, c in ((-26, '#ff9a1f'), (0, '#ffc21c'), (26, '#ff9a1f'), (52, '#ffc21c'), (78, '#ff9a1f')))
    f += '<g transform="rotate(-90 50 50)">' + text('grotblack', 'BRIO', 50, 63.5, 37, '#ffffff', -0.03, 1, 'c') + '</g>'
    return wrap(f, '#ff5a1f')


def citrus(rind, pith, flesh, seed, n=10, size=1024):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    x, y = xx / size * 2 - 1, yy / size * 2 - 1
    r, a = np.hypot(x, y), np.arctan2(y, x)
    a = a + 0.05 * noise((size, size), 400, seed, 2)
    k = a / (2 * math.pi) * n
    off = np.abs(k - np.round(k)) * 2 * math.pi / n * r
    wall = smooth(0.006, 0.018, off - 0.010)
    seg = wall * smooth(0.865, 0.835, r) * smooth(0.05, 0.10, r) * smooth(0.0, 0.05, (0.86 - r) * 2 + off - 0.05)
    # Juice sacs run outwards from the middle.
    sacs = noise((size, size), 60, seed + 1, 3)
    ray = np.sin(a * 90 + sacs * 2.5) * np.sin(r * 26 + sacs * 3)
    tone = 1 + 0.10 * ray + 0.10 * noise((size, size), 160, seed + 2, 3)
    im = np.ones((size, size, 4), np.float32)
    body = rgb(flesh) * tone[..., None]
    body = body * (0.88 + 0.22 * smooth(0.1, 0.8, r))[..., None]
    im[..., :3] = rgb(pith) * (1 - seg[..., None]) + np.clip(body, 0, 1) * seg[..., None]
    skin = smooth(0.915, 0.945, r)[..., None]
    im[..., :3] = im[..., :3] * (1 - skin) + rgb(rind) * skin
    return im


def pool(size=2048):
    """Sunlight through ripples on pale blue tiles."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    wx, wy = noise((size, size), 300, 1, 4) * 74, noise((size, size), 300, 2, 4) * 74
    net = np.zeros((size, size), np.float32)
    r = np.random.default_rng(5)
    for scale, amount in ((8, 0.8), (13, 0.75), (21, 0.35)):
        pts = r.random((scale * scale, 2)) * size
        from scipy.spatial import cKDTree
        tiled = np.concatenate([pts + np.array([i, j]) * size for i in (-1, 0, 1) for j in (-1, 0, 1)])
        d, _ = cKDTree(tiled).query(np.stack([(xx + wx).ravel(), (yy + wy).ravel()], 1), k=2, workers=-1)
        edge = ((d[:, 1] - d[:, 0]) / (size / scale)).reshape(size, size)
        net += amount * (0.75 + 0.45 * noise((size, size), 260, 30 + scale, 2)) * (np.exp(-(edge / 0.075) ** 1.3) + 0.45 * np.exp(-edge / 0.22))
    im = np.ones((size, size, 4), np.float32)
    base = rgb('#19b3c9') * (0.94 + 0.05 * noise((size, size), 700, 3, 3))[..., None]
    t = size / 46
    gx, gy = np.abs(((xx + wx * 0.45) / t) % 1 - 0.5), np.abs(((yy + wy * 0.45) / t) % 1 - 0.5)
    grout = smooth(0.455, 0.485, np.maximum(gx, gy))
    base = base * (1 - 0.10 * grout[..., None])
    im[..., :3] = np.clip(base + (np.clip(net, 0, 2) * 0.36)[..., None] * np.array([0.75, 0.9, 0.85]), 0, 1)
    return im


def ring():
    """Stripes for the inflatable: U runs round it."""
    b = '<rect width="120" height="10" fill="#fdf7ee"/>' + ''.join(f'<rect x="{i * 20}" width="10" height="10" fill="#ff4f7b"/>' for i in range(6))
    return svg(b, 120, 10, 2048, 64, ss=1)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    save('tonic', tonic())
    save('brio', brio())
    save('lime', citrus('#5f9a1f', '#eef3c4', '#b6d84a', 1))
    save('orange', citrus('#ff8a0a', '#fff0cf', '#ff9f1c', 7))
    save('pool', pool())
    save('ring', ring())
