"""The ticket hall behind every station door, drawn by rule and not rendered: cream tiles with a blue band, lamps in the ceiling, machines on the left, the map
on the right, the gates at the back with the way down behind them. Writes station_hall.png among the masters and its line in rooms.json; then
  python3 tools/assets/rooms/station.py public/textures/city <masters>
  python3 tools/assets/textures/pack.py --rooms --masters <masters> --out public/textures/city station_hall"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out, masters = sys.argv[1:3]; S, PX = 1024, 200; W, H, D = 4., 3., 4.; rng = np.random.default_rng(7)
new = lambda w, h, c: Image.new('RGB', (round(w * PX), round(h * PX)), c)


class Wall:
    """A flat picture in metres, y up."""
    def __init__(self, w, h, c): self.w, self.h = w, h; self.im = new(w, h, c); self.g = ImageDraw.Draw(self.im); self.glow = Image.new('L', self.im.size, 0); self.l = ImageDraw.Draw(self.glow)
    def box(self, x0, y0, x1, y1, c, light=0, r=0): b = [x0 * PX, (self.h - y1) * PX, x1 * PX, (self.h - y0) * PX]; self.g.rounded_rectangle(b, r * PX, fill=c); light and self.l.rounded_rectangle(b, r * PX, fill=light)
    def grid(self, s, c, y0=0, y1=9, t=1, w=None):
        for x in np.arange(0, self.w, w or s): self.g.line([x * PX, (self.h - min(y1, self.h)) * PX, x * PX, (self.h - y0) * PX], fill=c, width=t)
        for y in np.arange(y0, min(y1, self.h), s): self.g.line([0, (self.h - y) * PX, self.w * PX, (self.h - y) * PX], fill=c, width=t)
    def arrays(self): return np.asarray(self.im.filter(ImageFilter.GaussianBlur(.6)), float) / 255, np.asarray(self.glow, float) / 255


def tiled(w):
    s = Wall(w, H, '#d8d2bf'); s.grid(.1, '#c4bda9', w=.2); s.box(0, 0, w, .22, '#3b3d42'); s.box(0, 2.28, w, 2.5, '#17357f'); s.box(0, 2.25, w, 2.28, '#f0ede2'); s.box(0, 2.5, w, 2.53, '#f0ede2'); return s


left, right, back, floor, roof = tiled(D), tiled(D), tiled(W), Wall(W, D, '#a7a49b'), Wall(W, D, '#d9d8d2')
for k in range(3):  # ticket machines, x runs inwards
    x = .55 + k * 1.05; left.box(x - .02, .1, x + .87, 2.12, '#25282e'); left.box(x + .03, 1.86, x + .82, 2.08, '#2050a8', 190); left.box(x + .12, 1.15, x + .58, 1.62, '#cfe3f2', 230, .02); left.box(x + .15, 1.4, x + .55, 1.58, '#2f73c0', 120); left.box(x + .64, 1.12, x + .78, 1.5, '#e8b820', 60); left.box(x + .12, .55, x + .75, .95, '#3a3e46')
right.box(.5, .75, 1.75, 2.1, '#f4f4f0', 60)       # the map in its frame
for c, p in (('#dc241f', [(.6, 1.4), (1.65, 1.45)]), ('#0f2c86', [(.7, 1.9), (1.2, 1.3), (1.6, .95)]), ('#00782a', [(.6, 1.1), (1.1, 1.1), (1.6, 1.7)]), ('#e8c400', [(.7, 1.0), (1.4, 1.0), (1.6, 1.2)]), ('#9b0056', [(.8, .9), (1.0, 1.7), (1.6, 1.9)]), ('#0098d4', [(.65, 1.7), (1.3, 1.6), (1.6, 1.05)])): right.g.line([(x * PX, (H - y) * PX) for x, y in p], fill=c, width=6)
for x, c, d in ((2.1, '#c7452e', '#f0d9a8'), (3.0, '#1f5a52', '#d8e6d0')): right.box(x, .7, x + .72, 2.05, '#3a3d42'); right.box(x + .04, .75, x + .68, 2.0, c, 110); right.box(x + .12, 1.1, x + .6, 1.5, d, 130)
back.box(.0, 0, 4, 2.2, '#4a4a48'); back.box(.0, .0, 4, .55, '#6f6e69'); back.box(.0, .55, 4, 2.2, '#57554f')
for k in range(9): y = .55 + k * .18; f = (150 - k * 9, 146 - k * 9, 134 - k * 8); back.box(.25 + k * .05, y, 3.75 - k * .05, y + .18, '#%02x%02x%02x' % f)       # the way down, dimmer the further it goes
back.box(1.5, 1.72, 2.5, 1.8, '#fff6dc', 255); back.box(1.65, 1.5, 2.35, 1.55, '#fff2d0', 220)
for k in range(5):  # gates
    x = .1 + k * .92; back.box(x, 0, x + .2, 1.02, '#b9bbbc'); back.box(x + .02, .92, x + .18, 1.02, '#e8c52a', 90); back.box(x + .06, .7, x + .14, .8, '#28c060' if k % 3 else '#e03a2a', 255)
    if k < 4: back.box(x + .2, .32, x + .53, .92, '#8f9496'); back.box(x + .59, .32, x + .92, .92, '#8f9496')
back.box(.5, 2.3, 3.5, 2.48, '#17357f', 90); back.box(1.2, 2.35, 2.8, 2.43, '#e9e9ee', 200)
floor.grid(.6, '#8c897f', t=2); roof.grid(.6, '#c1c0b8', t=2)
for y in (.35, 1.4, 2.45, 3.4):
    for x in (.75, 2.35): roof.box(x, y, x + .9, y + .28, '#fffaf0', 255, .02)
speck = rng.normal(0, .03, (S, S, 1))

v, u = np.meshgrid(1 - (np.arange(S) + .5) / S * 2, (np.arange(S) + .5) / S * 2 - 1, indexing='ij'); t = np.minimum(1., np.minimum(1 / np.maximum(abs(u), 1e-6), 1 / np.maximum(abs(v), 1e-6)) - 1)
X, Y = u * (1 + t), v * (1 + t); img = np.zeros((S, S, 3)); lit = np.zeros((S, S)); side = np.where(t >= 1 - 1e-9, 2, np.where(abs(X) > abs(Y), 0, 1)); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def take(w, a, b, m): A, G = w.arrays(); h, k = A.shape[:2]; i = np.clip(((w.h - b[m]) * PX).astype(int), 0, h - 1); j = np.clip((a[m] * PX).astype(int), 0, k - 1); img[m] = lin(A[i, j]); lit[m] = G[i, j]
x, y, z = (X + 1) * W / 2, (Y + 1) * H / 2, t * D
take(back, x, y, side == 2); take(left, z, y, (side == 0) & (u < 0)); take(right, z, y, (side == 0) & (u > 0)); take(floor, x, z, (side == 1) & (v < 0)); take(roof, x, z, (side == 1) & (v > 0))
# light: lamps overhead, a little less at the door, corners darker, and the lamps again in the polished floor
E = .62 + .3 * np.minimum(1, z / 1.2) - .12 * (z / D) ** 2; E *= np.where(side == 1, np.where(v < 0, .95, .8), .72 + .28 * np.clip(y / H + .25, 0, 1)); edge = np.minimum(np.minimum(x, W - x) / .5, np.minimum(y, H - y) / .5); E *= .72 + .28 * np.clip(np.where(side == 1, np.minimum(x, W - x) / .5, np.where(side == 0, np.minimum(y, H - y) / .5, edge)), 0, 1)
warm = np.array([1., .92, .78]); L = img * E[..., None] * warm + img * lit[..., None] * 1.6; m = (side == 1) & (v < 0); A, G = roof.arrays(); G = np.asarray(Image.fromarray((G * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(24)), float) / 255; j = np.clip((x[m] * PX).astype(int), 0, G.shape[1] - 1); i = np.clip(((D - z[m] * .5) * PX).astype(int), 0, G.shape[0] - 1); L[m] += (G[i, j] * .34)[:, None] * warm
L = L / (1 + .28 * L) * 1.12; c = np.where(L <= .0031308, L * 12.92, 1.055 * np.maximum(L, 1e-9) ** (1 / 2.4) - .055) + speck * .35; im = Image.fromarray((np.clip(c, 0, 1) * 255).astype('uint8')); os.makedirs(masters, exist_ok=True); im.save(f'{masters}/station_hall.png')
avg = [round(float(q), 4) for q in lin(np.asarray(im, float) / 255).reshape(-1, 3).mean(0)]; d = json.load(open(f'{out}/rooms.json')); d['rooms'] = [r for r in d['rooms'] if r['id'] != 'station_hall'] + [dict(id='station_hall', kind='station', avg=avg, w=4., h=3., d=4.)]; print(avg, len(d['rooms'])); json.dump(d, open(f'{out}/rooms.json', 'w'), separators=(',', ':'))
