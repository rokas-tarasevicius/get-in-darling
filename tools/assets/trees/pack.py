"""Turns the raw renders into public/textures/city/leaves.webp, and leaves.json beside this file. Layout: see cells.py. Colour is bled under the transparent pixels.

python3 tools/assets/trees/pack.py /tmp/raw.png public/textures/city /tmp/bark
/tmp/bark holds two CC0 scans from Poly Haven at 1k: bark_brown_02.jpg (ridges) and bark_platanus.jpg (the rough foot of an old plane).
"""
import json, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
from cells import CELLS, COLS, ROWS, SHORT_B, TWIGS
from twigs import draw

src, out, barks = sys.argv[1:4]
#: The shader brings the greens, golds and browns, so leaves are stored near grey, with this mean.
GREY = .16
LEAVES = ('planeA', 'planeB', 'planeS', 'limeA', 'limeB', 'limeS', 'oak', 'birch', 'ash', 'cherry', 'clump', 'clumpB', 'buds')
load = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
im, nn, ii = load(src), load(src.replace('.png', '-n.png')), load(src.replace('.png', '-i.png')); U = im.shape[1] // COLS; rgb, a = im[..., :3], im[..., 3]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
rgb = lin(rgb); face = nn[..., :3]; one = ii[..., :1]


def bleed(c, a):
    """Push-pull: every empty pixel takes the colour of the nearest leaves at the coarsest level that has any."""
    if min(a.shape) <= 2: return c * a[..., None] / np.maximum(a, 1e-4)[..., None]
    p = c * a[..., None]; h = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4; A = h(a); C = h(p) / np.maximum(A, 1e-5)[..., None]
    lo = bleed(C, np.minimum(1, A * 4)); up = np.repeat(np.repeat(lo, 2, 0), 2, 1); k = np.clip(a * 1.6, 0, 1)[..., None]; return c * k + up * (1 - k)


half = lambda x: (x[::2, ::2] + x[1::2, ::2] + x[::2, 1::2] + x[1::2, 1::2]) / 4
info = {}; data = np.zeros((ROWS * U // 2, COLS * U // 2, 4), np.float32)
for n, (x, y, w, h) in CELLS.items():
    if n in TWIGS: continue
    s = np.s_[y * U:(y + h) * U, x * U:(x + w) * U]; A = a[s]; c = rgb[s]
    if n in LEAVES: k = (A > .5) & (one[s][..., 0] > .06); c = np.where((one[s] > .05), c / c[k].mean(0) * GREY, c)
    if n != 'balls': A = np.clip((A - .5) * 1.12 + .53, 0, 1) * (A > .02)
    edge = np.ones_like(A); m = 3; edge[:m] = edge[:, :m] = edge[:, -m:] = 0
    if n in ('clump', 'clumpB', 'balls', 'carpet'): edge[-m:] = 0
    A = A * edge; solid = a[s] * edge; rgb[s] = bleed(c, solid); a[s] = A; k = A > .5
    info[n] = {'cell': [x, y, w, h], 'cover': round(float(k.mean()), 3), 'mean': [round(float(v), 4) for v in (c[k].mean(0) if k.any() else (0, 0, 0))]}
    d = np.s_[y * U // 2:(y + h) * U // 2, x * U // 2:(x + w) * U // 2]; data[d] = half(np.dstack([bleed(face[s], solid), bleed(one[s], (solid > .6) * 1.)]))
top = np.dstack([enc(np.clip(rgb, 0, 1)), a])
# read back through the same curve as the colours, so stored bent the other way; the number of a leaf sits in alpha, which is kept as it is
low = np.dstack([enc(np.clip(data[..., :2], 0, 1)), np.full(data.shape[:2], .5), np.clip(data[..., 3], 0, 1)])


def bark(name, grey, soft, contrast):
    """A piece of bark without the photograph's own light and shade across it, 496 px that repeat and a rim of 8 px that carries on."""
    c = lin(np.asarray(Image.open(os.path.join(barks, name + '.jpg')).convert('RGB').resize((496, 496), Image.LANCZOS)).astype(np.float32) / 255); l = c @ [.2126, .7152, .0722]
    c = c / np.dstack([gaussian_filter(c[..., i], soft, mode='wrap') for i in range(3)]) * c.mean((0, 1)); g = (c @ [.2126, .7152, .0722])[..., None]; c = g * grey + c * (1 - grey); c = c / c.mean() * .16; c = .16 * (c / .16) ** contrast
    return np.pad(enc(np.clip(c, 0, 1)), ((8, 8), (8, 8), (0, 0)), mode='wrap')


right = np.ones((512, 1024, 4), np.float32); right[:, :512, :3] = bark('bark_brown_02', .8, 26, 1.25); right[:, 512:, :3] = bark('bark_platanus', .72, 60, 1.3)
o = np.vstack([top, np.hstack([low, right])])
for i, (n, (style, metres)) in enumerate(TWIGS.items()):
    x, y, w, h = CELLS.get(n, SHORT_B); t = draw(w * U, h * U, np.random.default_rng(i + 1), metres, style); o[y * U:(y + h) * U, x * U:(x + w) * U] = np.dstack([enc(t[..., :1]).repeat(3, 2), t[..., 1:]]); info[n] = {'cell': [x, y, w, h], 'cover': round(float(t[..., 0].mean()), 3)}
o = (np.clip(o, 0, 1) * 255 + .5).astype(np.uint8); os.makedirs(out, exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    Image.fromarray(o, 'RGBA').save(f'{t}/a.png'); subprocess.run(['cwebp', '-quiet', '-exact', '-q', '70', '-alpha_q', '80', '-m', '6', '-sharp_yuv', f'{t}/a.png', '-o', f'{out}/leaves.webp'], check=True)
json.dump({'size': [o.shape[1], o.shape[0]], 'unit': U, 'cells': info}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'leaves.json'), 'w'), separators=(',', ':')); print(os.path.getsize(f'{out}/leaves.webp') // 1024, 'KB'); [print(k, v) for k, v in info.items()]
