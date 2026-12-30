"""Eight adverts for the big curved screen: public/textures/city/screens.webp, 2048 x 1024, 4 across and 2 down.

  PRINT_FONTS=<dir> PRINT_RENDERS=<dir from shots.py> python3 tools/assets/print/screens.py --out public/textures/city [--sheet /tmp/s.png]

They light a whole wet junction, so each one is a single strong colour with very few words. All brands are invented.
"""
import argparse
import math
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402
from kit import SS, cap, grain, load, marquee, noise, over, place, ramp, render, rgb, size_for, smooth, svg, text, tint  # noqa: E402

N = 512
SCREENS = []


def screen(fn):
    SCREENS.append(fn)
    return fn


def shot(name):
    path = render(name)
    return load(path, N, N) if path else np.zeros((N * SS, N * SS, 4), np.float32)


def words(body, defs=''):
    return svg(body, 100, 100, N, N, defs)


def drop(im, layer, dx, dy, blur, amount, c='#000000'):
    return tint(im, c, ndi.shift(ndi.gaussian_filter(layer[..., 3], blur), (dy, dx)) * amount)


@screen
def brio():
    """Fizz: sun, a cold can, the name big enough to read from Regent Street."""
    im = ramp(N, N, [(0, '#ffd21f'), (1, '#ffae00')])
    H = N * SS
    yy, xx = np.mgrid[0:H, 0:H].astype(np.float32) / H
    a = np.arctan2(yy - 0.66, xx - 0.5)
    im = tint(im, '#ffe97a', smooth(-0.04, 0.04, np.sin(a * 14)) * 0.55)
    size = size_for('grotblack', 'BRIO', 95, -0.03)
    im = over(im, words(text('grotblack', 'BRIO', 50, 5 + cap('grotblack', size), size, '#ff4312', -0.03, 1, 'c')))
    can = place(shot('scr_brio'), 1.27, 0.0, 0.135)
    im = drop(im, can, 24, 36, 40, 0.32, '#a03a00')
    return over(im, can)


@screen
def isola():
    im = shot('scr_isola')
    b = text('jostbold', 'ISOLA', 50, 22.5, size_for('jostbold', 'ISOLA', 80, 0.08), '#ffffff', 0.08, 1, 'c') + text('jostbold', 'It is not raining there.', 50, 93.5, size_for('jostbold', 'It is not raining there.', 74), '#ffffff', 0, 1, 'c')
    lay = words(b)
    return over(drop(im, lay, 6, 10, 14, 0.35, '#035a6e'), lay)


@screen
def rouge():
    im = shot('scr_rouge')
    return over(im, words(text('didone', 'Vermille', 50, 24.5, size_for('didone', 'Vermille', 88), '#ffffff', -0.01, 1, 'c')))


@screen
def ollo():
    """A phone network: long curls of green paper in daylight."""
    H = N * SS
    yy, xx = np.mgrid[0:H, 0:H].astype(np.float32) / H
    bend = noise((H, H), H * 0.9, 84, 1)
    t = xx * 0.86 + yy * 0.52 + 0.10 * bend + 0.10 * np.sin(yy * 3.4 - 0.6)
    # Each strip curls: bright on its shoulder, dark where it tucks under the next one.
    k = t * 5.2
    strip, f = np.floor(k), k % 1
    slope = np.cos(np.clip(f, 0, 1) * math.pi * 0.96)
    light = np.clip(0.60 + 0.42 * slope, 0, 1)
    tuck = 1 - 0.55 * smooth(0.12, 0.0, f)
    shine = np.exp(-((f - 0.17) / 0.055) ** 2)
    greens = np.stack([rgb(c) for c in ('#00a35c', '#22c55e', '#8fe04a', '#00b887', '#d8f05a', '#16b364', '#00a37a', '#6fdc5a')])
    base = greens[(strip.astype(int) % len(greens))]
    im = np.ones((H, H, 4), np.float32)
    im[..., :3] = np.clip(base * (0.52 + 0.66 * light)[..., None] * tuck[..., None] + (shine * 0.30)[..., None], 0, 1)
    lay = words(text('jostbold', 'hello, you.', 50, 55, size_for('jostbold', 'hello, you.', 84), '#ffffff', -0.03, 1, 'c') + text('jostbold', 'ollo', 50, 92, 14, '#ffffff', -0.03, 1, 'c'))
    return over(drop(im, lay, 5, 9, 16, 0.40, '#00492c'), lay)


@screen
def churn():
    im = ramp(N, N, [(0, '#ff6aa6'), (1, '#ff8dba')])
    im = over(im, words('<circle cx="50" cy="55" r="40" fill="#ff3d86"/>' + text('fatface', 'Churn', 50, 34, size_for('fatface', 'Churn', 93, -0.01), '#fff3e4', -0.01, 1, 'c')))
    cone = place(shot('scr_churn'), 1.02, 0.0, 0.14)
    im = drop(im, cone, 34, 34, 36, 0.34, '#a30a4a')
    im = over(im, cone)
    return over(im, words(text('fatface', 'even', 6, 90, 9.6, '#fff3e4', 0) + text('fatface', 'now', 94, 90, 9.6, '#fff3e4', 0, 1, 'r')))


@screen
def spangle():
    """The musical from the theatre bill, wide: bulbs and velvet."""
    H = N * SS
    yy, xx = np.mgrid[0:H, 0:H].astype(np.float32) / H * 100
    fold = np.sin(xx * 0.50 + 1.2 * np.sin(xx * 0.17) + 0.35 * noise((H, H), 700, 11, 2, (6, 1)))
    light = np.exp(-((xx - 50) / 48) ** 2 - ((yy - 46) / 48) ** 2)
    lit = (0.32 + 0.62 * (fold * 0.5 + 0.5) ** 1.5) * (0.45 + 0.95 * light)
    im = np.ones((H, H, 4), np.float32)
    im[..., :3] = np.clip(lit[..., None] * np.array([1.12, 0.05, 0.10]) + (np.maximum(fold, 0) ** 12 * light * 0.20)[..., None] * np.array([1, 0.5, 0.45]), 0, 1)
    im = marquee(im, ['SPAN', 'GLE!'], (7, 8.5, 86), (100, 100), 1.08, power=0.95)
    return over(im, words(text('script', 'the musical', 50, 94, 14.5, '#ffe7b0', 0, 1, 'c')))


@screen
def scent():
    im = shot('scr_scent')
    b = text('didone', 'SOLENE', 50, 18.6, size_for('didone', 'SOLENE', 78, 0.12), '#4a2410', 0.12, 1, 'c')
    b += text('didone', 'Solene', 50.2, 61, size_for('didone', 'Solene', 18), '#5a2410', 0, 1, 'c') + text('roman', 'PARFUM', 50.2, 65.2, 2.5, '#5a2410', 0.2, 1, 'c')
    return over(im, words(b))


@screen
def skylark():
    """An airline: above the weather."""
    H = N * SS
    yy, xx = np.mgrid[0:H, 0:H].astype(np.float32) / H
    im = ramp(N, N, [(0, '#0a4fd0'), (0.32, '#1f86f5'), (0.50, '#7cc6ff'), (0.58, '#ffe9c4'), (1, '#ffe0b0')])
    d = np.hypot((xx - 0.80), (yy - 0.545) * 1.25)
    sun = (np.exp(-d / 0.05) * 0.9 + np.exp(-(d / 0.30) ** 2) * 0.34)[..., None] * np.array([1.0, 0.82, 0.48])
    im[..., :3] = np.clip(im[..., :3] + sun, 0, 1)
    clouds = place(shot('scr_clouds'), 1.06, 0.0, 0.125)
    clouds[..., :3] = np.clip(clouds[..., :3] * 1.10 + 0.02, 0, 1)
    im = over(im, clouds)
    # Haze where cloud meets sky, and the sun bleeding over the edge of it.
    haze = np.exp(-((yy - 0.575) / 0.045) ** 2) * 0.55
    im = tint(im, '#fff0d2', haze)
    im[..., :3] = np.clip(im[..., :3] + sun * 0.40, 0, 1)
    plane = ('<path d="M21.6 47.4 L-4 54.6" stroke="#ffffff" stroke-width="0.9" stroke-opacity="0.8"/><path d="M21.8 48.8 L-4 56.2" stroke="#ffffff" stroke-width="0.55" stroke-opacity="0.45"/>'
             '<g transform="translate(21 47.3) rotate(-15) scale(0.20)"><path d="M0 0 L60 -7 Q74 -8 76 -3 Q74 2 62 3 L40 5 L18 30 H10 L22 6 L6 8 L-3 16 H-8 L-4 4 Z M34 -4 L26 -20 H31 L46 -5 Z" fill="#ffffff"/><path d="M0 2 L60 1 Q70 1 76 -3 Q74 2 62 3 L40 5 L22 6 L6 8 L-4 4 Z" fill="#b9cbe8"/></g>')
    return over(im, words(text('jostbold', 'skylark', 50, 25, size_for('jostbold', 'skylark', 84), '#ffffff', -0.04, 1, 'c') + plane))


def draw(i):
    return i, kit.shrink(grain(SCREENS[i](), 0.004, i, 0.8), N, N)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', required=True)
    ap.add_argument('--sheet', default='')
    a = ap.parse_args()
    from atlas import write_webp
    sheet = np.ones((N * 2, N * 4, 4), np.float32)
    with Pool(4) as pool:
        for i, im in pool.imap_unordered(draw, range(len(SCREENS))):
            y, x = i // 4 * N, i % 4 * N
            sheet[y:y + N, x:x + N, :3] = im[..., :3]
    out = (sheet * 255 + 0.5).astype(np.uint8)
    os.makedirs(a.out, exist_ok=True)
    write_webp(out[..., :3], os.path.join(a.out, 'screens.webp'), 90)
    if a.sheet:
        Image.fromarray(out[..., :3]).save(a.sheet)
    print(f'screens.webp {os.path.getsize(os.path.join(a.out, "screens.webp")) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
