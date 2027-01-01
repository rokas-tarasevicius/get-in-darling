"""Small first copies of the large sheets every street shares: public/textures/first/*.webp.
The front page waits for these alone (0.35 MB instead of 3.2); the large ones take their place right behind it (`src/view/core/textures.ts`, `src/view/cab/index.ts`).
Run it again when one of the large ones has changed: python3 tools/assets/first.py
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '../../public')
OUT = os.path.join(ROOT, 'textures/first')
# name, where from, across, quality of the colours, quality of what can be seen through (None: nothing can)
SHEETS = [('macro', 'textures/city/macro.webp', 512, 86, None), ('leaves', 'textures/city/leaves.webp', 768, 72, 70), ('print', 'textures/city/print.webp', 768, 74, 70),
          ('screens', 'textures/city/screens.webp', 512, 78, None), ('surface', 'models/vehicles/surface.webp', 256, None, None)]


def smaller(im, w):
    """Colours count as much as they can be seen, so that nothing dark creeps in from under the holes."""
    h = round(im.height * w / im.width)
    if im.mode != 'RGBA':
        return im.convert('RGB').resize((w, h), Image.LANCZOS)
    a = np.asarray(im, np.float32); k = a[..., 3:] / 255
    size = lambda x: np.stack([np.asarray(Image.fromarray(x[..., c]).resize((w, h), Image.BOX if im.width % w == 0 else Image.LANCZOS)) for c in range(x.shape[-1])], -1)
    rgb, thick, plain = size(a[..., :3] * k), size(k), size(a[..., :3].copy())
    seen = np.where(thick > 0.004, rgb / np.maximum(thick, 0.004), plain)
    return Image.fromarray(np.concatenate([seen, thick * 255], -1).round().clip(0, 255).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, path, w, q, alpha in SHEETS:
        im, to = smaller(Image.open(os.path.join(ROOT, path)), w), os.path.join(OUT, f'{name}.webp')
        im.save(to, 'WEBP', method=6, exact=True, **(dict(lossless=True, quality=100) if q is None else dict(quality=q, alpha_quality=alpha or 100)))
        print(f'{name}.webp {im.size} {os.path.getsize(to) / 1e3:.0f} kB')
