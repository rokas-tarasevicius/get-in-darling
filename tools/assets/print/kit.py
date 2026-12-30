"""Drawing kit for the print atlas: kerned outline text, SVG to pixels, paper, dirt and paint.

Pictures are float arrays, height x width x 4, sRGB 0-1 with straight alpha, drawn at SS times their final size.
"""
import functools
import io
import math
import os
import re
import subprocess
import sys

import numpy as np
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image
from scipy import ndimage as ndi

SS = 4
FONT_DIR = os.environ.get('PRINT_FONTS', '')
RENDER_DIR = os.environ.get('PRINT_RENDERS', '')

# ------------------------------------------------------------------ text as outlines

FACES = {
    'roman': ('marcellus', 'Marcellus-Regular.ttf', {}),
    'garamond': ('cormorantgaramond', 'CormorantGaramond[wght].ttf', {'wght': 700}),
    'didone': ('bodonimoda', 'BodoniModa[opsz,wght].ttf', {'opsz': 28, 'wght': 500}),
    'didoneblack': ('bodonimoda', 'BodoniModa[opsz,wght].ttf', {'opsz': 28, 'wght': 900}),
    'grot': ('archivo', 'Archivo[wdth,wght].ttf', {'wdth': 100, 'wght': 700}),
    'grotblack': ('archivo', 'Archivo[wdth,wght].ttf', {'wdth': 100, 'wght': 900}),
    'grotwide': ('archivo', 'Archivo[wdth,wght].ttf', {'wdth': 125, 'wght': 900}),
    'grotreg': ('archivo', 'Archivo[wdth,wght].ttf', {'wdth': 100, 'wght': 450}),
    'jost': ('jost', 'Jost[wght].ttf', {'wght': 400}),
    'jostbold': ('jost', 'Jost[wght].ttf', {'wght': 700}),
    'gothic': ('leaguegothic', 'LeagueGothic[wdth].ttf', {'wdth': 100}),
    'anton': ('anton', 'Anton-Regular.ttf', {}),
    'humanist': ('cabin', 'Cabin[wdth,wght].ttf', {'wdth': 100, 'wght': 600}),
    'johnston': ('hammersmithone', 'HammersmithOne-Regular.ttf', {}),
    'victorian': ('playfairdisplaysc', 'PlayfairDisplaySC-Black.ttf', {}),
    'fatface': ('abrilfatface', 'AbrilFatface-Regular.ttf', {}),
    'script': ('yesteryear', 'Yesteryear-Regular.ttf', {}),
    'slabfat': ('alfaslabone', 'AlfaSlabOne-Regular.ttf', {}),
    'type': ('courierprime', 'CourierPrime-Bold.ttf', {}),
    'hand': ('amaticsc', 'AmaticSC-Bold.ttf', {}),
    'chalk': ('frederickathegreat', 'FrederickatheGreat-Regular.ttf', {}),
    'marker': ('caveatbrush', 'CaveatBrush-Regular.ttf', {}),
    'scrawl': ('coveredbyyourgrace', 'CoveredByYourGrace.ttf', {}),
    'tag': ('sedgwickavedisplay', 'SedgwickAveDisplay-Regular.ttf', {}),
    'road': ('overpass', 'Overpass[wght].ttf', {'wght': 700}),
    'roadheavy': ('overpass', 'Overpass[wght].ttf', {'wght': 850}),
    'narrow': ('archivonarrow', 'ArchivoNarrow[wght].ttf', {'wght': 700}),
}


class Face:
    def __init__(self, folder, name, axes):
        font = TTFont(os.path.join(FONT_DIR, folder, name))
        self.font = instancer.instantiateVariableFont(font, axes, inplace=True) if axes else font
        self.glyphs = self.font.getGlyphSet()
        self.cmap = self.font.getBestCmap()
        self.upm = self.font['head'].unitsPerEm
        self.pairs = self._pairs()

    def _pairs(self):
        if 'GPOS' not in self.font:
            return []
        table = self.font['GPOS'].table
        if not table.LookupList:
            return []
        wanted = sorted({i for r in table.FeatureList.FeatureRecord if r.FeatureTag == 'kern' for i in r.Feature.LookupListIndex})
        subs = [getattr(s, 'ExtSubTable', s) for i in wanted for s in table.LookupList.Lookup[i].SubTable]
        return [(s, {g: k for k, g in enumerate(s.Coverage.glyphs)}) for s in subs if s.LookupType == 2]

    @functools.lru_cache(maxsize=None)
    def kern(self, a, b):
        for s, cover in self.pairs:
            if a not in cover:
                continue
            if s.Format == 1:
                for rec in s.PairSet[cover[a]].PairValueRecord:
                    if rec.SecondGlyph == b:
                        return getattr(rec.Value1, 'XAdvance', 0) or 0
            else:
                rec = s.Class1Record[s.ClassDef1.classDefs.get(a, 0)].Class2Record[s.ClassDef2.classDefs.get(b, 0)]
                value = getattr(rec.Value1, 'XAdvance', 0) or 0
                if value or b in s.ClassDef2.classDefs:
                    return value
        return 0

    def place(self, text, tracking=0.0):
        """[(glyph, x)] and the ink box, all in em with y up."""
        x, out, prev, box = 0.0, [], None, [1e9, 1e9, -1e9, -1e9]
        for ch in text:
            g = self.cmap.get(ord(ch)) or self.cmap.get(ord('?'))
            if prev:
                x += self.kern(prev, g) / self.upm + tracking
            out.append((g, x))
            pen = BoundsPen(self.glyphs)
            self.glyphs[g].draw(pen)
            if pen.bounds:
                b = [v / self.upm for v in pen.bounds]
                box = [min(box[0], x + b[0]), min(box[1], b[1]), max(box[2], x + b[2]), max(box[3], b[3])]
            x += self.glyphs[g].width / self.upm
            prev = g
        return out, box if box[2] > box[0] else [0, 0, x, 0]


@functools.lru_cache(maxsize=None)
def face(name):
    return Face(*FACES[name])


def width(font, text, size, tracking=0.0):
    b = face(font).place(text, tracking)[1]
    return (b[2] - b[0]) * size


def cap(font, size, sample='H'):
    b = face(font).place(sample)[1]
    return b[3] * size


def outline(font, text, x, y, size, tracking=0.0, sx=1.0, at='l'):
    """SVG path data with the ink starting, centred or ending at x and the baseline at y."""
    f = face(font)
    placed, box = f.place(text, tracking)
    ink = (box[2] - box[0]) * size * sx
    left = {'l': x, 'c': x - ink / 2, 'r': x - ink}[at] - box[0] * size * sx
    pen = SVGPathPen(f.glyphs, ntos=lambda v: f'{v:.2f}')
    k = size / f.upm
    for g, gx in placed:
        f.glyphs[g].draw(TransformPen(pen, (k * sx, 0, 0, -k, left + gx * size * sx, y)))
    return pen.getCommands()


def text(font, s, x, y, size, fill='#000', tracking=0.0, sx=1.0, at='l', extra=''):
    return f'<path d="{outline(font, s, x, y, size, tracking, sx, at)}" fill="{fill}" {extra}/>'


def size_for(font, s, wide, tracking=0.0, tall=None):
    """The font size that makes the ink `wide` across, and its capitals no more than `tall`."""
    b = face(font).place(s, tracking)[1]
    size = wide / max(1e-6, b[2] - b[0])
    return min(size, tall / max(1e-6, b[3])) if tall else size


def block(font, lines, x, y, wide, fill='#000', gap=0.18, tracking=0.0, at='l', tall=None, extra=''):
    """Lines each blown up to the same width, stacked from y downwards. Returns the SVG and the y below the last line."""
    out = []
    for line in lines:
        size = size_for(font, line, wide, tracking, tall)
        b = face(font).place(line, tracking)[1]
        y += b[3] * size
        out.append(text(font, line, {'l': x, 'c': x + wide / 2, 'r': x + wide}[at], y, size, fill, tracking, 1, at, extra))
        y += max(0, -b[1]) * size + gap * b[3] * size
    return ''.join(out), y


def para(font, lines, x, y, size, fill='#000', lead=1.3, at='l', tracking=0.0):
    return ''.join(text(font, line, x, y + i * size * lead, size, fill, tracking, 1, at) for i, line in enumerate(lines) if line)


def arc_text(font, s, cx, cy, r, size, fill, mid=-90, tracking=0.0, inside=False):
    """Text round a circle, centred on the angle `mid` (degrees, clockwise from east)."""
    f = face(font)
    placed, box = f.place(s, tracking)
    total = (box[2] - box[0]) * size
    out = []
    for i, (g, gx) in enumerate(placed):
        w = f.glyphs[g].width / f.upm
        along = ((gx - box[0] + w / 2) * size - total / 2) / r
        a = math.radians(mid) + (-along if inside else along)
        turn = math.degrees(a) + (-90 if inside else 90)
        px, py = cx + r * math.cos(a), cy + r * math.sin(a)
        pen = SVGPathPen(f.glyphs, ntos=lambda v: f'{v:.2f}')
        k = size / f.upm
        f.glyphs[g].draw(TransformPen(pen, (k, 0, 0, -k, -w * size / 2, 0)))
        out.append(f'<path transform="translate({px:.2f},{py:.2f}) rotate({turn:.2f})" d="{pen.getCommands()}" fill="{fill}"/>')
    return ''.join(out)


# An alphabet as centre lines on a 36 x 65 grid for a 14 wide pen: the one British number plates use. Also good for lightbulbs.
STROKES = {
    'A': 'M-1 66 L14.5 0 H21.5 L37 66 M7 47 H29', 'B': 'M0 0 H20 Q34 0 34 15 Q34 30 20 30 H0 M20 30 Q36 30 36 47 Q36 65 20 65 H0 M0 -7 V72', 'C': 'M35 17 Q35 0 18 0 Q0 0 0 18 V47 Q0 65 18 65 Q35 65 35 48', 'D': 'M0 0 H16 Q36 0 36 20 V45 Q36 65 16 65 H0 M0 -7 V72',
    'E': 'M36 0 H0 V65 H37 M0 31 H31', 'F': 'M36 0 H0 V72 M0 31 H30', 'G': 'M35 17 Q35 0 18 0 Q0 0 0 18 V47 Q0 65 18 65 Q36 65 36 47 V36 H20', 'H': 'M0 -7 V72 M36 -7 V72 M0 31 H36', 'J': 'M34 -7 V47 Q34 65 17 65 Q0 65 0 47', 'K': 'M0 -7 V72 M35 -8 L3 38 M13 25 L37 73',
    'L': 'M0 -7 V65 H36', 'M': 'M0 72 V0 L18 34 L36 0 V72', 'N': 'M0 72 V-7 M0 0 L36 65 M36 72 V-7', 'O': 'M0 17 Q0 0 18 0 Q36 0 36 17 V48 Q36 65 18 65 Q0 65 0 48 Z', 'P': 'M0 72 V0 H19 Q36 0 36 18 Q36 36 19 36 H0', 'R': 'M0 72 V0 H19 Q36 0 36 17 Q36 34 19 34 H0 M20 34 L36 73',
    'S': 'M34 16 Q34 0 18 0 Q1 0 1 16 Q1 29 18 32 Q36 35 36 49 Q36 65 18 65 Q0 65 0 49', 'T': 'M-5 0 H41 M18 0 V72', 'U': 'M0 -7 V47 Q0 65 18 65 Q36 65 36 47 V-7', 'V': 'M-1 -8 L15.5 65 H20.5 L37 -8', 'W': 'M-4 -8 L6.5 65 H10 L18 24 L26 65 H29.5 L40 -8', 'X': 'M0 -8 L36 73 M36 -8 L0 73', 'Y': 'M-1 -8 L18 36 L37 -8 M18 34 V72',
    '0': 'M0 17 Q0 0 18 0 Q36 0 36 17 V48 Q36 65 18 65 Q0 65 0 48 Z', '3': 'M1 14 Q3 0 18 0 Q34 0 34 15 Q34 30 17 30 Q36 30 36 47 Q36 65 18 65 Q1 65 0 50', '4': 'M27 72 V0 H24 L0 46 H41', '8': 'M18 30 Q2 30 2 15 Q2 0 18 0 Q34 0 34 15 Q34 30 18 30 Q0 30 0 47 Q0 65 18 65 Q36 65 36 47 Q36 30 18 30 Z',
    '!': 'M18 -7 V42 M18 64 V65', '9': 'M1 50 Q3 65 18 65 Q36 65 36 43 V19 Q36 0 18 0 Q0 0 0 19 Q0 37 18 37 Q32 37 36 27',
}


def trace(d, step):
    """Points every `step` along SVG path data made of M, L, H, V, Q and Z. One list per stroke."""
    tokens = re.findall(r'[MLHVQZ]|-?[\d.]+', d)
    runs, at, start, i, cmd = [], (0.0, 0.0), (0.0, 0.0), 0, 'M'
    while i < len(tokens):
        if tokens[i].isalpha():
            cmd = tokens[i]
            i += 1
        take = {'M': 2, 'L': 2, 'H': 1, 'V': 1, 'Q': 4, 'Z': 0}[cmd]
        v = [float(t) for t in tokens[i:i + take]]
        i += take
        if cmd == 'M':
            at = start = (v[0], v[1])
            runs.append([at])
            cmd = 'L'
            continue
        end = {'L': lambda: (v[0], v[1]), 'H': lambda: (v[0], at[1]), 'V': lambda: (at[0], v[0]), 'Q': lambda: (v[2], v[3]), 'Z': lambda: start}[cmd]()
        for k in range(1, 25):
            t = k / 24
            if cmd == 'Q':
                runs[-1].append(tuple((1 - t) ** 2 * at[c] + 2 * t * (1 - t) * v[c] + t * t * end[c] for c in (0, 1)))
            else:
                runs[-1].append(tuple(at[c] + (end[c] - at[c]) * t for c in (0, 1)))
        at = end
    out = []
    for run in runs:
        p = np.array(run)
        far = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        n = max(1, round(far[-1] / step))
        s = np.linspace(0, far[-1], n + 1)
        out.append(np.stack([np.interp(s, far, p[:, 0]), np.interp(s, far, p[:, 1])], 1))
    return out


# ------------------------------------------------------------------ pixels

def svg(body, vw, vh, w, h, defs='', ss=SS):
    """Renders SVG with a vw x vh view box to a picture of w x h final pixels."""
    doc = f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {vw} {vh}" width="{w * ss}" height="{h * ss}" preserveAspectRatio="none"><defs>{defs}</defs>{body}</svg>'
    out = subprocess.run(['rsvg-convert', '--unlimited', '-w', str(w * ss), '-h', str(h * ss)], input=doc.encode(), stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if out.returncode:
        sys.exit(out.stderr.decode()[:2000] + doc[:600])
    return np.asarray(Image.open(io.BytesIO(out.stdout)).convert('RGBA'), np.float32) / 255


def flat(w, h, colour, alpha=1.0, ss=SS):
    im = np.empty((h * ss, w * ss, 4), np.float32)
    im[..., :3] = rgb(colour)
    im[..., 3] = alpha
    return im


def rgb(c):
    return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32) if isinstance(c, str) else np.asarray(c, np.float32)


def over(under, top, opacity=1.0):
    """Paints `top` on `under`."""
    a = top[..., 3:] * opacity
    ua = under[..., 3:]
    alpha = a + ua * (1 - a)
    out = np.empty_like(under)
    out[..., :3] = (top[..., :3] * a + under[..., :3] * ua * (1 - a)) / np.maximum(alpha, 1e-6)
    out[..., 3:] = alpha
    return out


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def lum(im):
    return im[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)


def noise(shape, cell, seed, octaves=4, stretch=(1, 1), gain=0.5):
    """Fractal noise, mean 0, about -1 to 1. `cell` is the coarsest feature in pixels; `stretch` is (down, across)."""
    r = np.random.default_rng(seed)
    out = np.zeros(shape, np.float32)
    amp, total = 1.0, 0.0
    for _ in range(octaves):
        cy, cx = max(1.0, cell * stretch[0]), max(1.0, cell * stretch[1])
        gh, gw = int(shape[0] / cy) + 4, int(shape[1] / cx) + 4
        grid = r.normal(size=(gh, gw)).astype(np.float32)
        yy = np.arange(shape[0], dtype=np.float32) / cy + 1
        xx = np.arange(shape[1], dtype=np.float32) / cx + 1
        rows = ndi.map_coordinates(grid, np.meshgrid(yy, np.arange(gw), indexing='ij'), order=3, mode='nearest', prefilter=False)
        out += amp * ndi.map_coordinates(rows, np.meshgrid(np.arange(shape[0]), xx, indexing='ij'), order=3, mode='nearest', prefilter=False)
        total += amp * amp
        amp *= gain
        cell /= 2
    return out / math.sqrt(total) / 1.1


def shade(height, strength=1.0, light=(-0.6, -0.8)):
    """Light from the top left on a height map: 1 is flat."""
    gy, gx = np.gradient(height)
    return np.clip(1 + strength * -(gx * -light[0] + gy * -light[1]), 0, 2)


def saturate(im, much, gamma=1.0):
    """Deeper colour: `much` pushes away from grey, `gamma` above 1 darkens the middle."""
    out = im.copy()
    grey = lum(im)[..., None]
    out[..., :3] = np.clip(grey + (im[..., :3] - grey) * much, 0, 1) ** gamma
    return out


def tint(im, colour, amount):
    """Mixes a colour in by an amount per pixel."""
    a = np.clip(amount, 0, 1)[..., None]
    out = im.copy()
    out[..., :3] = im[..., :3] * (1 - a) + rgb(colour) * a
    return out


def age(im, seed, dirt=0.3, fade=0.08, streak=0.25, chips=0.0, scratch=0.0, edge=0.25, under='#5a5248'):
    """Weather on enamel, vinyl or painted metal: soot that gathers at the edges and runs down in streaks."""
    h, w = im.shape[:2]
    big = min(h, w)
    out = im.copy()
    grey = lum(im)[..., None]
    out[..., :3] = out[..., :3] * (1 - fade) + (grey * 0.6 + 0.32) * fade
    cloud = noise((h, w), big * 0.5, seed, 5)
    run = noise((h, w), big * 0.05, seed + 1, 3, (12, 1))
    solid = im[..., 3] > 0.5
    depth = ndi.distance_transform_edt(np.pad(solid, 1))[1:-1, 1:-1] / big
    rim = np.exp(-depth / 0.035)
    amount = dirt * (0.30 + 0.55 * smooth(-0.6, 1.4, cloud)) + streak * smooth(0.35, 1.7, run) * (0.4 + 0.6 * smooth(-1, 1, cloud)) + edge * rim * (0.5 + 0.5 * smooth(-1, 1, cloud))
    out = tint(out, '#2f2b25', amount * 0.62)
    if chips:
        flake = smooth(1.55 - chips, 1.75 - chips, noise((h, w), big * 0.06, seed + 2, 4) + rim * 0.9)
        out = tint(out, under, flake * 0.85)
    if scratch:
        line = np.zeros((h, w), np.float32)
        r = np.random.default_rng(seed + 3)
        # Scuffs come in sheaves, where something was dragged past: short, bowed, fading at both ends.
        for _ in range(int(5 * scratch) + 1):
            cx, cy, lean = r.random() * w, r.random() * h, r.normal(0.2, 0.7)
            for _ in range(r.integers(3, 10)):
                n = int(big * r.uniform(0.03, 0.20))
                x, y, a = cx + r.normal(0, big * 0.05), cy + r.normal(0, big * 0.05), lean + r.normal(0, 0.12)
                t = np.arange(n)
                bow = r.normal(0, 0.10) * np.sin(t / max(1, n) * math.pi) * n * 0.2
                xs, ys = (x + t * math.cos(a) - bow * math.sin(a)).astype(int), (y + t * math.sin(a) + bow * math.cos(a)).astype(int)
                ok = (xs >= 0) & (xs < w) & (ys >= 0) & (ys < h)
                line[ys[ok], xs[ok]] = np.maximum(line[ys[ok], xs[ok]], (r.uniform(0.15, 0.9) * np.sin((t + 0.5) / n * math.pi) ** 0.5)[ok])
        out = tint(out, '#cfccc4', np.minimum(ndi.gaussian_filter(line, 0.9) * 1.5, 0.75))
    return out


def flypost(im, seed, wrinkle=1.0, torn=0.5, grime=0.35, sheets=0):
    """Thin paper pasted on a wall in the rain: creases, bubbles, torn edges, damp."""
    h, w = im.shape[:2]
    big = min(h, w)
    r = np.random.default_rng(seed)
    ridge = 1 - np.abs(noise((h, w), big * 0.34, seed, 3)) * 1.6
    ridge = np.maximum(ridge, 0) ** 6
    vertical = np.maximum(1 - np.abs(noise((h, w), big * 0.16, seed + 5, 3, (4, 1))) * 1.8, 0) ** 8
    crease = ndi.gaussian_filter(ridge * 0.7 + vertical * 0.5, 1.2) * big * 0.010
    fine = noise((h, w), big * 0.05, seed + 6, 3) * big * 0.0007
    light = shade(crease + fine, 0.55 * wrinkle)
    out = im.copy()
    out[..., :3] = np.clip(out[..., :3] * light[..., None], 0, 1)
    for i in range(sheets):
        y = int(h * (i + 1) / (sheets + 1))
        out[y:y + 3, :, :3] *= 0.72
        out[y - 3:y, :, :3] = np.clip(out[y - 3:y, :, :3] * 1.12, 0, 1)
    damp = smooth(0.1, 1.5, noise((h, w), big * 0.5, seed + 7, 4) + np.linspace(-0.5, 0.7, h)[:, None])
    out = tint(out, '#4d4438', damp * grime * 0.6)
    if torn:
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        dist = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
        cut = (noise((h, w), big * 0.12, seed + 8, 5) + 0.9) * big * 0.010 * torn
        for _ in range(int(2 + torn * 4)):
            side, at, size = r.integers(4), r.random(), r.uniform(0.03, 0.10) * torn
            cx, cy = [(at * w, 0), (at * w, h), (0, at * h), (w, at * h)][side]
            blob = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (size * big) ** 2))
            cut = cut + blob * size * big * (1.3 + 0.5 * noise((h, w), big * 0.05, seed + 20 + side, 3))
        white = smooth(0, big * 0.012, dist - cut)
        out = tint(out, '#d9d2c3', (1 - white) * 0.85)
        out[..., 3] *= smooth(-1.5, 1.5, dist - cut + big * 0.002)
    return out


def halftone(grey, cell, angle=30.0, soft=0.12):
    """Dots whose size follows darkness. Takes and returns 0-1 with 1 = white paper."""
    h, w = grey.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    a = math.radians(angle)
    u, v = (xx * math.cos(a) + yy * math.sin(a)) / cell, (-xx * math.sin(a) + yy * math.cos(a)) / cell
    dot = (np.cos(2 * np.pi * u) + np.cos(2 * np.pi * v)) / 4 + 0.5
    tone = ndi.gaussian_filter(grey, cell * 0.25)
    return smooth(-soft, soft, tone - dot * 0.98)


def grain(im, amount, seed, size=1.0):
    n = np.random.default_rng(seed).normal(size=im.shape[:2]).astype(np.float32)
    if size > 0:
        n = ndi.gaussian_filter(n, size)
        n /= n.std()
    out = im.copy()
    out[..., :3] = np.clip(out[..., :3] + (n * amount)[..., None], 0, 1)
    return out


def ramp(w, h, stops, angle=90.0, ss=SS):
    """Straight gradient. Stops are (position, colour); 90 degrees runs from the top down."""
    yy, xx = np.mgrid[0:h * ss, 0:w * ss].astype(np.float32)
    a = math.radians(angle)
    t = (xx / (w * ss) - 0.5) * math.cos(a) + (yy / (h * ss) - 0.5) * math.sin(a) + 0.5
    im = np.ones((h * ss, w * ss, 4), np.float32)
    pos = [p for p, _ in stops]
    for c in range(3):
        im[..., c] = np.interp(t, pos, [rgb(k)[c] ** 2.2 for _, k in stops]) ** (1 / 2.2)
    return im


def brushwork(im, seed, sizes=(26, 13, 7, 4), detail=1.0, bristle=0.05):
    """Repaints a picture with oil strokes that follow its shapes (after Hertzmann 1998), then lights the ridges of the paint."""
    from PIL import ImageDraw
    h, w = im.shape[:2]
    r = np.random.default_rng(seed)
    src = im[..., :3] * im[..., 3:] + (1 - im[..., 3:]) * 0.2
    canvas = Image.fromarray((ndi.gaussian_filter(src, (40, 40, 0)) * 255).astype(np.uint8))
    relief = Image.new('L', (w, h), 128)
    for size in sizes:
        ref = ndi.gaussian_filter(src, (size * 0.5, size * 0.5, 0))
        g = lum(ref)
        gy, gx = ndi.sobel(g, 0), ndi.sobel(g, 1)
        gx, gy = ndi.gaussian_filter(gx, size * 0.8), ndi.gaussian_filter(gy, size * 0.8)
        swirl = noise((h, w), min(h, w) * 0.4, seed + size, 2) * 2.2
        now = np.asarray(canvas, np.float32) / 255
        error = ndi.gaussian_filter(np.abs(now - ref).sum(2), size * 0.5)
        step = max(2, int(size * 0.85))
        ys, xs = np.mgrid[step // 2:h:step, step // 2:w:step]
        spots = np.stack([ys.ravel(), xs.ravel()], 1)
        spots = spots + r.integers(-step // 2, step // 2 + 1, spots.shape)
        spots[:, 0] = np.clip(spots[:, 0], 0, h - 1)
        spots[:, 1] = np.clip(spots[:, 1], 0, w - 1)
        r.shuffle(spots)
        draw, bump = ImageDraw.Draw(canvas), ImageDraw.Draw(relief)
        limit = 0.05 / detail if size != sizes[0] else -1
        for y, x in spots:
            if error[y, x] < limit:
                continue
            colour = np.clip(ref[y, x] + r.normal(0, bristle * 0.5) + r.normal(0, bristle * 0.25, 3), 0, 1)
            pts, px, py, last = [(x, y)], float(x), float(y), None
            for _ in range(5 if size > 6 else 4):
                iy, ix = int(min(h - 1, max(0, py))), int(min(w - 1, max(0, px)))
                dx, dy = -gy[iy, ix], gx[iy, ix]
                n = math.hypot(dx, dy)
                if n < 0.004:
                    a = swirl[iy, ix]
                    dx, dy, n = math.cos(a), math.sin(a), 1.0
                if last and dx * last[0] + dy * last[1] < 0:
                    dx, dy = -dx, -dy
                last = (dx, dy)
                px, py = px + dx / n * size * 0.9, py + dy / n * size * 0.9
                iy, ix = int(min(h - 1, max(0, py))), int(min(w - 1, max(0, px)))
                if np.abs(ref[iy, ix] - ref[y, x]).sum() > 0.35:
                    break
                pts.append((px, py))
            ink = tuple(int(v * 255) for v in colour)
            tone = int(np.clip(128 + r.normal(0, 40), 0, 255))
            if len(pts) > 1:
                draw.line(pts, ink, max(1, int(size * 0.95)), joint='curve')
                bump.line(pts, tone, max(1, int(size * 0.95)), joint='curve')
            rad = size * 0.47
            for qx, qy in (pts[0], pts[-1]):
                draw.ellipse([qx - rad, qy - rad, qx + rad, qy + rad], ink)
                bump.ellipse([qx - rad, qy - rad, qx + rad, qy + rad], tone)
    out = np.ones((h, w, 4), np.float32)
    ridge = ndi.gaussian_filter(np.asarray(relief, np.float32) / 255, 1.0)
    out[..., :3] = np.clip(np.asarray(canvas, np.float32) / 255 * shade(ridge, 0.55)[..., None], 0, 1)
    out[..., 3] = im[..., 3]
    return out


def shrink(im, w, h):
    """To final size with premultiplied alpha, so edges do not pick up dark fringes. Colour under clear pixels is kept."""
    a = im[..., 3:]
    pre = np.concatenate([im[..., :3] * a, a, im[..., :3]], 2)
    out = np.stack([np.asarray(Image.fromarray(pre[..., c]).resize((w, h), Image.LANCZOS)) for c in range(7)], 2)
    alpha = np.clip(out[..., 3:4], 0, 1)
    colour = np.where(alpha > 0.004, out[..., :3] / np.maximum(alpha, 0.004), out[..., 4:7])
    return np.clip(np.concatenate([colour, alpha], 2), 0, 1)


def load(path, w, h, ss=SS):
    """An image file, cropped to the middle to fit w x h."""
    im = Image.open(path).convert('RGBA')
    W, H = w * ss, h * ss
    k = max(W / im.width, H / im.height)
    im = im.resize((max(W, round(im.width * k)), max(H, round(im.height * k))), Image.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    return np.asarray(im.crop((x, y, x + W, y + H)), np.float32) / 255


def render(name):
    """A Blender picture made by shots.py, or None while it has not been rendered yet."""
    path = os.path.join(RENDER_DIR, name + '.png')
    return path if RENDER_DIR and os.path.exists(path) else None


def marquee(im, lines, box, view, tall=1.0, rim='#eeb240', well='#7d0f12', bulb='#fff6dc', heat='#ffb14d', power=1.0, pitch=15.5):
    """A theatre name in lightbulbs: gilt edges, a painted channel, bulbs evenly along every stroke.

    `box` is (x, y, width) in units of `view` = (vw, vh); lines are stacked from y down and all as wide as the box.
    """
    H, W = im.shape[:2]
    vw, vh = view
    x0, y, wide = box
    paths, spots, unit = '', [], 1.0
    trim = lambda d: d.replace('-7', '0').replace('72', '65').replace('-8', '0').replace('73', '65')
    for line in lines:
        k = wide / (61 * len(line) - 11)
        unit = k
        for i, c in enumerate(line):
            tx, ty = x0 + (7 + 61 * i) * k, y + 7 * k * tall
            paths += f'<path transform="translate({tx:.3f} {ty:.3f}) scale({k:.4f} {k * tall:.4f})" d="{trim(STROKES[c])}"/>'
            for run in trace(trim(STROKES[c]), pitch / math.sqrt(tall)):
                spots += [(ty + py * k * tall, tx + px * k) for px, py in run]
        y += (65 * tall + 34) * k
    pen = lambda width, name: svg(f'<g fill="none" stroke="#000" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round">{paths}</g>', vw, vh, W // SS, H // SS)[..., 3]
    outer, inner = pen(19.5, 'rim'), pen(14.0, 'well')
    px = W / vw
    d = max(2.0, unit * px * 2.2)
    im = tint(im, '#22040a', ndi.shift(ndi.gaussian_filter(outer, d), (d * 2.4, d * 1.4)) * 0.85)
    light = shade(ndi.gaussian_filter(outer - 0.6 * inner, d * 0.35) * d * 1.6, 0.9)
    gilt = np.clip(rgb(rim) * light[..., None], 0, 1)
    im = im.copy()
    im[..., :3] = im[..., :3] * (1 - outer[..., None]) + gilt * outer[..., None]
    im = tint(im, well, inner)
    # Drop bulbs that would touch where strokes meet.
    r = unit * px * 4.3
    kept = []
    for v, u in spots:
        v, u = v / vh * H, u * px
        if all((v - a) ** 2 + (u - b) ** 2 > (r * 2.5) ** 2 for a, b in kept):
            kept.append((v, u))
    lamps = np.zeros((H, W), np.float32)
    n = int(r * 1.6) + 2
    for v, u in kept:
        ya, xa = max(0, int(v) - n), max(0, int(u) - n)
        gy, gx = np.mgrid[ya:min(H, int(v) + n + 1), xa:min(W, int(u) + n + 1)]
        lamps[ya:ya + gy.shape[0], xa:xa + gy.shape[1]] = np.maximum(lamps[ya:ya + gy.shape[0], xa:xa + gy.shape[1]], smooth(r * 1.08, r * 0.86, np.hypot(gy - v, gx - u)))
    halo = sum(ndi.gaussian_filter(lamps, r * s) * a for s, a in ((0.8, 0.75), (2.4, 0.95), (7.0, 1.15)))
    im[..., :3] = np.clip(im[..., :3] + halo[..., None] * rgb(heat) * power, 0, 1)
    return tint(im, bulb, lamps)


def place(im, scale, dx, dy):
    """Moves a cut-out about: scale round the middle, then shift by a share of the picture."""
    h, w = im.shape[:2]
    pre = im.copy()
    pre[..., :3] *= pre[..., 3:]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    at = [(yy - h * (0.5 + dy)) / scale + h / 2, (xx - w * (0.5 + dx)) / scale + w / 2]
    out = np.stack([ndi.map_coordinates(pre[..., c], at, order=1) for c in range(4)], 2)
    out[..., :3] /= np.maximum(out[..., 3:], 1e-4)
    return np.clip(out, 0, 1)


REGIONS = {}


def region(name, w, h):
    """Registers a drawing function for one atlas region of w x h pixels."""
    def keep(fn):
        REGIONS[name] = (w, h, fn)
        return fn
    return keep
