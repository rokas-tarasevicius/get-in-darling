"""Seamless WebP packed mask. R road film, G water beads, B hide and plastic grain."""
from PIL import Image
import numpy as np
from pathlib import Path

rng = np.random.default_rng(526)
n = 512
y, x = np.indices((n, n)).astype(float)


def noise(size):
    d = rng.random((size, size))
    u, v = x * size / n, y * size / n
    i, j = u.astype(int), v.astype(int)
    s, t = u - i, v - j
    s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
    a = d[j, i] * (1 - s) + d[j, (i + 1) % size] * s
    b = d[(j + 1) % size, i] * (1 - s) + d[(j + 1) % size, (i + 1) % size] * s
    return a * (1 - t) + b * t


def cells(count):
    """Distance to the nearest and second nearest of a jittered, wrapping set of points."""
    g = np.stack(np.meshgrid(np.arange(count), np.arange(count)), -1).reshape(-1, 2)
    p = (g + rng.random(g.shape)) * n / count
    f1, f2 = np.full((n, n), 1e9), np.full((n, n), 1e9)
    for q in p:
        dx, dy = np.abs(x - q[0]), np.abs(y - q[1])
        d = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy))
        f2 = np.where(d < f1, f1, np.minimum(f2, d))
        f1 = np.minimum(f1, d)
    return f1, f2


film = .34 * noise(6) + .22 * noise(17) + .16 * noise(43) + .14 * noise(118) + .14 * noise(n)
drops = np.zeros((n, n))
for r0, r1, count in ((3.2, 5.2, 70), (1.8, 3.2, 330), (.9, 1.8, 1100)):
    for _ in range(count):
        cx, cy = rng.random(2) * n
        r = rng.uniform(r0, r1)
        k = int(r * 1.5) + 2
        yy, xx = np.mgrid[-k:k + 1, -k:k + 1]
        fx, fy = cx % 1, cy % 1
        h = np.sqrt(np.maximum(0, 1 - ((xx - fx) ** 2 + .72 * (yy - fy) ** 2) / r ** 2)) * r / 5.2
        idx = ((int(cy) + yy) % n, (int(cx) + xx) % n)
        drops[idx] = np.maximum(h, drops[idx])
a, b = cells(46)
hide = np.clip((b - a) / 7.5, 0, 1) ** .55
hide = .72 * hide + .16 * noise(n // 2) + .12 * noise(90)
hide = (hide - hide.min()) / np.ptp(hide)
film = (film - film.min()) / np.ptp(film)
Image.fromarray((np.stack((film, drops, hide), axis=2) * 255).astype('uint8')).save(
    Path('public/models/vehicles/surface.webp'), lossless=True, method=6)
