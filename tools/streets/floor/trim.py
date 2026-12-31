"""Takes trust away from photographed road that shows something the map has not got, half of it, with a torn edge. Run it after a bake; running it twice does no harm.

    python3 tools/streets/floor/trim.py

Each cut is a line along the street in world metres, x and z: left of it, going from its first point to its last, the drawn road stays, for `reach` metres.
"""
import json, math, pathlib
from PIL import Image

FLOOR = pathlib.Path(__file__).resolve().parents[3] / 'public/textures/floor'
CUTS = [
    # Regent Street by Piccadilly Circus: the raised island of pale stone built in 2026, cut off half way across and at both ends
    dict(reach=9, line=[(-541, -643.6), (-534.6, -645.7), (-529.4, -647.1), (-523.2, -649.3), (-514, -652.7), (-511.5, -653.7), (-509, -654.9), (-504, -657.4), (-497, -660.4)]),
    # Kensington Gore by the Albert Hall: low sun burnt into the picture in orange and brown stripes, all across the road
    dict(reach=25, line=[(-3370, 360), (-3323, 358)]),
    # Ludgate Hill: the pavement is wider there than on the map, so the picture showed its kerb and pale flags in the middle of the lane towards St Paul's
    dict(reach=9, line=[(1700, -1168.5), (1716, -1168.2), (1727, -1166.3), (1736, -1162.2)]),
    dict(reach=9, line=[(1740, -1163.6), (1745.8, -1163), (1756.8, -1160.4), (1769.3, -1157.6), (1776, -1155.9), (1789.5, -1154.9), (1804.9, -1152.7), (1816.5, -1152), (1826, -1150.3), (1843.4, -1147), (1862.6, -1144.4), (1878, -1142.8), (1891.5, -1141.7)]),
]
SOFT = 1.4  # metres over which the photograph comes back


def beside(line, x, z):
    """How far right of the line a point is, or None past its ends."""
    best = None
    for (ax, az), (bx, bz) in zip(line, line[1:]):
        dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz); t = ((x - ax) * dx + (z - az) * dz) / L
        if -.3 < t < L + .3:
            d = ((z - az) * dx - (x - ax) * dz) / L
            if best is None or abs(d) < abs(best): best = d
    return best


for cut in CUTS:
    xs, zs = [p[0] for p in cut['line']], [p[1] for p in cut['line']]; r = cut['reach']
    for i in range(int((min(xs) - r) // 256), int((max(xs) + r) // 256) + 1):
        for j in range(int((min(zs) - r) // 256), int((max(zs) + r) // 256) + 1):
            about = FLOOR / f'{i}_{j}.json'
            if not about.exists(): continue
            path = FLOOR / json.loads(about.read_text())['trust']; im = Image.open(path).convert('L'); px, n = im.load(), 0
            for u in range(max(0, int((min(xs) - r - i * 256) * 2)), min(512, int((max(xs) + r - i * 256) * 2))):
                for v in range(max(0, int((min(zs) - r - j * 256) * 2)), min(512, int((max(zs) + r - j * 256) * 2))):
                    d = beside(cut['line'], i * 256 + (u + .5) / 2, j * 256 + (v + .5) / 2)
                    if d is None or d < -r: continue
                    most = round(255 * max(0, min(1, (d - .3) / SOFT)))
                    if px[u, v] > most: px[u, v] = most; n += 1
            if n: im.save(path, lossless=True); print(path.name, n)
