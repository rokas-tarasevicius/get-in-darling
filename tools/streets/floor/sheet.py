"""A contact sheet of a street: pulled straight, the photograph over a plain grey where the drawn road stays, kerbs in red, the drawn markings that remain in white.   python tools/streets/floor/sheet.py <street …>"""
import sys

import cv2
import numpy as np

import trust
from city import BLOCK, GUTTER, HAND, LOW, OUT, PPM, Patch, read
from bake import STORE

SHEETS = OUT / 'sheets'; ROW = 75.; WIDE = 11.; SCALE = 21.


def sheet(name):
    rep = read(OUT / 'reports' / (name + '.json')); st = read(HAND / name.partition('@')[0] / 'street.json')
    if not rep.get('ok') or not rep['blocks']: return None
    b = np.array(rep['blocks']); x0, z0 = b.min(axis=0) * BLOCK; x1, z1 = (b.max(axis=0) + 1) * BLOCK; axis = np.array(st['axis']); patch = Patch(x0 + .01, z0 + .01, x1 - .01, z1 - .01); drawn = np.zeros(patch.road.shape, 'u1'); q = lambda p: tuple(int(v) for v in np.rint((np.asarray(p) * LOW - (patch.c0, patch.r0)) * 16))
    for m in patch.marks:
        p = np.array(m['pts']).reshape(-1, 3)[:, ::2]
        if [round(float(v), 1) for v in p[0]] not in rep['gone'] and len(p) > 1 and p[:, 0].max() > x0 and p[:, 0].min() < x1 and p[:, 1].max() > z0 and p[:, 1].min() < z1:
            for a, c in zip(p[:-1], p[1:]): cv2.line(drawn, q(a), q(c), 255, 1, cv2.LINE_8, 4)
    edge = cv2.morphologyEx(patch.road.astype('u1'), cv2.MORPH_GRADIENT, np.ones((2, 2), 'u1')) * 255; big = {(x, z): (cv2.imread(str(STORE / f'{x}_{z}' / f'{name}.png')), cv2.imread(str(STORE / f'{x}_{z}' / f'{name}-trust.png'), 0)) for x, z in rep['blocks']}
    strip = trust.Strip(st['axis'], patch); rows = []
    for s in np.arange(rep['start'] - 6, rep['start'] + rep['length'] + 6, ROW):
        at, d = (np.arange(int(ROW * SCALE)) + .5) / SCALE + s, (np.arange(int(2 * WIDE * SCALE)) + .5) / SCALE - WIDE; k = np.interp(at, strip.s, np.arange(len(strip.s))); mix = lambda a: a[np.floor(k).astype(int)] * (1 - k % 1)[:, None] + a[np.minimum(len(a) - 1, np.floor(k).astype(int) + 1)] * (k % 1)[:, None]; mid, nor = mix(strip.mid), mix(strip.n); X, Z = mid[None, :, 0] + d[:, None] * nor[None, :, 0], mid[None, :, 1] + d[:, None] * nor[None, :, 1]
        pic = np.full((*X.shape, 3), 74, 'f4'); line = cv2.remap(edge, np.float32(X * LOW - patch.c0 - .5), np.float32(Z * LOW - patch.r0 - .5), cv2.INTER_LINEAR); ink = cv2.remap(drawn, np.float32(X * LOW - patch.c0 - .5), np.float32(Z * LOW - patch.r0 - .5), cv2.INTER_LINEAR); road = cv2.remap(patch.road.astype('u1'), np.float32(X * LOW - patch.c0 - .5), np.float32(Z * LOW - patch.r0 - .5), cv2.INTER_NEAREST) > 0; soft = np.zeros(X.shape, 'f4'); pic[~road] = 40
        for (bx, bz), (rgb, t) in big.items():
            on = (X >= bx * BLOCK) & (X < (bx + 1) * BLOCK) & (Z >= bz * BLOCK) & (Z < (bz + 1) * BLOCK)
            if not on.any() or rgb is None: continue
            u, v = X - bx * BLOCK, Z - bz * BLOCK; c = cv2.remap(cv2.blur(rgb, (2, 2)), np.float32(u * PPM + GUTTER - .5), np.float32(v * PPM + GUTTER - .5), cv2.INTER_LINEAR)[on]; a = cv2.remap(t, np.float32(u * 2 - .5), np.float32(v * 2 - .5), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[on] / 255. * road[on]; pic[on] = pic[on] * (1 - a[:, None]) + c * a[:, None]; soft[on] = a
        if not (soft > .3).any(): continue
        pic[(ink > 90) & (soft < .5) & road] = 215; pic[line > 110] = (70, 70, 230); pic = np.uint8(pic); cv2.putText(pic, f'{s:.0f} m', (6, 18), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA); rows += [pic, np.zeros((5, pic.shape[1], 3), 'u1')]
    if not rows: return None
    head = np.zeros((44, rows[0].shape[1], 3), 'u1'); text = [f"{name}  {rep['length']} m  {rep['pictures']} pictures {', '.join(rep['seen'])}  lanes {rep['lane']:.0%}  match {rep['errorCm']} / {rep['error90Cm']} cm  seams {rep['seam']} / {rep['seam90']}", f"kerb told from road {rep['right']:.0%}, moved {rep['moved']} / {rep['moved90']} m, left over {rep['rest']} / {rep['rest90']} m   sun {rep['sun']:.1%}   footway {rep['foot']:.0%}   {rep['took']} s"]
    for i, t in enumerate(text): cv2.putText(head, t, (6, 17 + 20 * i), cv2.FONT_HERSHEY_SIMPLEX, .5, (230, 230, 230), 1, cv2.LINE_AA)
    SHEETS.mkdir(exist_ok=True, parents=True); out = SHEETS / f'{name}.jpg'; cv2.imwrite(str(out), np.vstack([head, *rows]), [cv2.IMWRITE_JPEG_QUALITY, 90]); return out


if __name__ == '__main__':
    for n in sys.argv[1:]: print(sheet(n))
