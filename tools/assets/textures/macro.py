"""macro.webp: three independent greyscale fields over 8 x 8 m that break up repeats."""
import numpy as np
from PIL import Image
from scipy.stats import rankdata

from lib import Tile, halve, webp

OUT = 1024


def flat(a):
    """Spread values evenly over 0-1, so the range is full and the mean is one half."""
    return rankdata(a.ravel(), method="ordinal").reshape(a.shape) / a.size


def build(out):
    t = Tile("macro", 8.0, 2048)
    # R: runs start at sills and ledges, so their strength comes and goes along the wall
    fine = t.noise(150, 26, 1.0, sy=26)
    wide = t.noise(520, 80, 1.2, sy=11)
    source = t.noise(1500, 300, 1.5, sy=1.8)
    r = flat(0.60 * fine * np.exp(0.35 * source) + 0.70 * wide + 0.55 * source)
    # G: clouds of soot with torn edges
    g = flat(t.noise(2600, 60, 1.6) + 0.45 * t.noise(700, 40, 1.3))
    b = flat(t.noise(620, 45, 1.25))
    img = np.stack([halve(c, OUT) for c in (r, g, b)], -1)
    lo, hi = img.min((0, 1)), img.max((0, 1))
    img = ((img - lo) / (hi - lo) * 255).round().astype(np.uint8)
    path = out / "macro.webp"
    # The lowest bits of a noise are what a lossless picture pays for, and nobody sees them: steps of 5 (3 in blue, which says where a road begins its pattern anew).
    step = np.array([5, 5, 3]); img = np.clip(np.round(img / step) * step, 0, 255).astype(np.uint8)
    webp(Image.fromarray(img), path, 90, lossless=True)
    if path.stat().st_size > 1.5e6:
        webp(Image.fromarray(img), path, 90, sharp=True)
    return path.stat().st_size, (img.mean((0, 1)) / 255).round(3)
