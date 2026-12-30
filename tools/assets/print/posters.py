"""Flyposters, theatre bills and bus-shelter adverts. Every show, band, gallery and brand is invented."""
import math

import numpy as np
from scipy import ndimage as ndi

from kit import SS, age, block, flat, flypost, grain, halftone, load, lum, marquee, noise, over, para, place, ramp, region, render, rgb, saturate, size_for, smooth, svg, text, tint

PW, PH = 212, 300      # flyposters, A-series
TW, TH = 184, 368      # theatre bills, tall
AW, AH = 304, 456      # bus-shelter adverts, 2:3


def poster(name, seed, w=PW, h=PH, wrinkle=0.8, torn=0.55, grime=0.32, sheets=0, ink=0.022):
    """Wraps a drawing in thin wet paper."""
    def keep(fn):
        @region(name, w, h)
        def draw(w, h):
            im = grain(fn(w, h), ink, seed, 0.8)
            return flypost(im, seed, wrinkle, torn, grime, sheets)
        return fn
    return keep


def gradient_map(grey, stops):
    """Prints a grey picture in coloured inks."""
    pos = [p for p, _ in stops]
    im = np.ones(grey.shape + (4,), np.float32)
    for c in range(3):
        im[..., c] = np.interp(grey, pos, [rgb(k)[c] for _, k in stops])
    return im


def picture(name, w, h):
    """A Blender render if there is one, with alpha."""
    path = render(name)
    return load(path, w, h) if path else None


# ------------------------------------------------------------------ flyposters

@poster('poster-1', 301, wrinkle=0.9, sheets=1)
def rat_kings(w, h):
    """Split-fountain day-glo gig bill, wood type, the kind that covers every hoarding in Soho."""
    im = ramp(w, h, [(0, '#f7e13a'), (0.36, '#f9a02c'), (0.66, '#ee4a57'), (1, '#d8357f')])
    ink = '#111012'
    b = text('gothic', 'ONE NIGHT ONLY  ·  ALL STANDING', 50, 10.4, size_for('gothic', 'ONE NIGHT ONLY  ·  ALL STANDING', 88, 0.05), ink, 0.05, 1, 'c')
    b += f'<rect x="6" y="12.6" width="88" height="0.9" fill="{ink}"/>'
    c, y = block('anton', ['THE RAT', 'KINGS'], 6, 15.8, 88, ink, 0.07)
    b += c + f'<rect x="6" y="{y + 0.6:.1f}" width="88" height="5.8" fill="{ink}"/>' + text('gothic', 'WITH  THE SOFT COPPERS  &  DJ AUNTIE PAT', 50, y + 5.0, size_for('gothic', 'WITH  THE SOFT COPPERS  &  DJ AUNTIE PAT', 84, 0.03), '#f9a02c', 0.03, 1, 'c')
    b += text('slabfat', 'FRI 13 NOV', 50, y + 20.5, size_for('slabfat', 'FRI 13 NOV', 88), ink, 0, 1, 'c')
    b += text('gothic', 'THE ALHAMBRA ROOMS, GREEK STREET W1', 50, y + 28.4, size_for('gothic', 'THE ALHAMBRA ROOMS, GREEK STREET W1', 88, 0.02), ink, 0.02, 1, 'c')
    b += text('gothic', 'DOORS 8 TILL LATE   £9 / £7 WITH A WET COAT', 50, y + 34, size_for('gothic', 'DOORS 8 TILL LATE   £9 / £7 WITH A WET COAT', 88, 0.02), ink, 0.02, 1, 'c')
    lay = svg(b, 100, 141, w, h)
    lay[..., 3] *= smooth(-2.1, -1.2, noise(lay.shape[:2], 14, 9, 3)) * (0.94 + 0.06 * noise(lay.shape[:2], 200, 10, 2))
    return over(im, lay)


def leaf(cx, cy, s, turn, fill, lobes=5):
    """One cut-paper frond."""
    d = f'M0 {s * 0.55:.1f} '
    left, right = [], []
    for i in range(lobes):
        y = s * (0.42 - i * 0.98 / lobes)
        r = s * (0.40 - 0.035 * abs(i - 1.6))
        left.append(f'C{-r * 0.4:.1f} {y + s * 0.05:.1f} {-r:.1f} {y + s * 0.03:.1f} {-r:.1f} {y - s * 0.07:.1f} C{-r:.1f} {y - s * 0.15:.1f} {-r * 0.35:.1f} {y - s * 0.09:.1f} {-s * 0.05:.1f} {y - s * 0.05:.1f}')
        right.append((r, y))
    d += ' '.join(left) + f' C{-s * 0.10:.1f} {-s * 0.72:.1f} {s * 0.10:.1f} {-s * 0.72:.1f} {s * 0.05:.1f} {right[-1][1] - s * 0.05:.1f}'
    for r, y in reversed(right):
        d += f' C{r * 0.35:.1f} {y - s * 0.09:.1f} {r:.1f} {y - s * 0.15:.1f} {r:.1f} {y - s * 0.07:.1f} C{r:.1f} {y + s * 0.03:.1f} {r * 0.4:.1f} {y + s * 0.05:.1f} {s * 0.045:.1f} {y + s * 0.05:.1f}'
    return f'<path transform="translate({cx} {cy}) rotate({turn})" d="{d} L0 {s * 0.55:.1f} Z" fill="{fill}"/>'


@poster('poster-2', 302, torn=0.25, grime=0.24)
def paper_gardens(w, h):
    """Museum poster of cut-paper gardens."""
    fields = [(0, 0, 36, 44, '#1f4e8c'), (36, 0, 30, 26, '#e9b83a'), (66, 0, 34, 44, '#efe7d6'), (36, 26, 30, 38, '#d4472f'), (0, 44, 36, 40, '#efe7d6'), (66, 44, 34, 22, '#2d7a55'), (36, 64, 64, 36, '#1f4e8c'), (0, 84, 36, 16, '#e58aa0'), (66, 66, 34, 34, '#e9b83a')]
    b = '<rect width="100" height="141" fill="#f1ead9"/>' + ''.join(f'<rect x="{x}" y="{y}" width="{a + 0.2}" height="{c + 0.2}" fill="{k}"/>' for x, y, a, c, k in fields)
    b += leaf(18, 22, 34, -8, '#efe7d6') + leaf(51, 13, 21, 80, '#1d1d20', 4) + leaf(83, 22, 35, 14, '#d4472f') + leaf(51, 45, 31, 5, '#e9b83a') + leaf(18, 64, 33, 170, '#2d7a55') + leaf(83, 55, 19, -78, '#efe7d6', 4) + leaf(51, 82, 31, 24, '#e58aa0') + leaf(83, 83, 29, -14, '#1d1d20') + leaf(18, 92, 14, 88, '#1f4e8c', 4)
    b += '<rect y="100" width="100" height="41" fill="#f1ead9"/>' + text('jostbold', 'Paper Gardens', 6, 112.5, size_for('jostbold', 'Paper Gardens', 88), '#1d1d20', -0.01)
    b += para('jost', ['Works in cut paper by Odile Marchand', '14 November to 2 March'], 6, 120, 4.9, '#1d1d20', 1.32) + para('jost', ['Halden Gallery, Savile Row W1', 'Free, late on Thursdays'], 6, 133.2, 3.5, '#4a4640', 1.35)
    im = svg(b, 100, 141, w, h)
    # Each sheet of paper is a slightly different tone and throws a hair of shadow.
    g = lum(im)
    edge = np.clip(ndi.shift(ndi.gaussian_filter(g, 2.0), (3, 3)) - ndi.gaussian_filter(g, 1.0), 0, 1)
    im[..., :3] = np.clip(im[..., :3] * (1 - 0.18 * np.abs(edge))[..., None] * (1 + 0.02 * noise(g.shape, 60, 5, 4))[..., None], 0, 1)
    return im


@poster('poster-3', 303, torn=0.7, grime=0.4)
def modular(w, h):
    """Black and white op-art for a night of machines."""
    H, W = h * SS, w * SS
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = xx / W * 100, yy / H * 141
    bump = 13 * np.exp(-(((x - 38) / 17) ** 2 + ((y - 50) / 21) ** 2)) + 10 * np.exp(-(((x - 70) / 14) ** 2 + ((y - 78) / 17) ** 2)) - 7 * np.exp(-(((x - 74) / 11) ** 2 + ((y - 34) / 12) ** 2))
    lines = np.sin((y + bump) * 2 * math.pi / 3.55)
    im = flat(w, h, '#efece2')
    im = tint(im, '#121214', smooth(-0.10, 0.10, lines))
    b = '<rect y="0" width="100" height="19" fill="#efece2"/>' + text('grotwide', 'MODULAR', 5, 14.6, size_for('grotwide', 'MODULAR', 90, -0.02), '#121214', -0.02)
    b += '<rect y="113" width="100" height="28" fill="#e8432e"/>' + para('grot', ['Eleven synthesisers, one plug.', 'Sat 21 Nov, 10 pm to 5 am'], 6, 119.4, 5.0, '#efece2', 1.25) + para('grotreg', ['The Basement, Brewer Street W1', 'Members and their mothers £12'], 6, 129.6, 3.6, '#efece2', 1.28)
    return over(im, svg(b, 100, 141, w, h))


@poster('poster-4', 304, torn=0.3)
def tide_table(w, h):
    """A play about lighthouse keepers: moon, sea, very little else."""
    im = ramp(w, h, [(0, '#0d1b2c'), (0.45, '#17384a'), (0.58, '#2d5a62'), (0.585, '#0c2230'), (1, '#060d15')])
    H, W = im.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = xx / W * 100, yy / H * 141
    d = np.hypot(x - 50, y - 50)
    crater = noise((H, W), 260, 41, 5)
    disc = smooth(23.2, 22.9, d)
    im[..., :3] += (np.exp(-np.maximum(d - 23, 0) / 14) * 0.17 * (1 - disc))[..., None] * np.array([1.0, 0.85, 0.6])
    moon = np.clip(0.93 + 0.05 * crater, 0, 1)[..., None] * np.array([1.0, 0.90, 0.70])
    im[..., :3] = im[..., :3] * (1 - disc[..., None]) + moon * disc[..., None]
    # The moon's path on the water: broken strokes that widen towards you.
    sea = smooth(82.2, 82.6, y)
    depth = np.clip((y - 82.4) / 58, 0, 1)
    wave = noise((H, W), 34, 42, 3, (0.10, 1.8))
    path = smooth(0.0, 0.5, wave + 1.05 - np.abs(x - 50) / (6 + 34 * depth) * 1.7) * sea
    im = tint(im, '#ffe3a8', path * (0.88 - 0.35 * depth) * (1 - 0.86 * smooth(106, 113, y)))
    b = f'<path d="M46.8 82.4 L48.6 66 H51.4 L53.2 82.4 Z" fill="#081019"/><rect x="48.1" y="62" width="3.8" height="4" fill="#ffd98a"/><path d="M47.2 62.2 L50 59 L52.8 62.2 Z" fill="#081019"/><path d="M0 82.6 L30 82.3 Q42 80 50 81 Q60 80.4 66 82.4 L100 82.6 V83 H0 Z" fill="#081019"/>'
    b += text('garamond', 'THE TIDE TABLE', 50, 17, size_for('garamond', 'THE TIDE TABLE', 84, 0.06), '#f3e6c8', 0.06, 1, 'c') + text('garamond', 'a new play by Maud Ferrier', 50, 24, 5.2, '#cfc3a4', 0.03, 1, 'c')
    b += para('garamond', ['Two keepers. One lamp.', 'Nobody has come to relieve them.'], 50, 118, 5.4, '#f3e6c8', 1.3, 'c', 0.01) + text('roman', 'THE COLONNADE, ST MARTIN’S COURT  ·  UNTIL 30 JANUARY', 50, 134, size_for('roman', 'THE COLONNADE, ST MARTIN’S COURT  ·  UNTIL 30 JANUARY', 82, 0.05), '#cfc3a4', 0.05, 1, 'c')
    return over(np.clip(im, 0, 1), svg(b, 100, 141, w, h))


@poster('poster-5', 305, torn=0.45, grime=0.28)
def marble(w, h):
    """Museum blockbuster: a marble head in two inks."""
    pic = picture('bust', w, h)
    H, W = h * SS, w * SS
    if pic is None:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        pic = np.ones((H, W, 4), np.float32) * np.clip(1 - np.hypot((xx / W - 0.5) * 1.5, yy / H - 0.5), 0, 1)[..., None]
    g = np.clip(lum(pic) * 1.05, 0, 1)
    body = gradient_map(g, [(0, '#2a1145'), (0.35, '#a5265f'), (0.68, '#ff8a6b'), (1, '#fff1dc')])
    back = flat(w, h, '#ff5a3c')
    body[..., 3] = pic[..., 3]
    im = over(back, body)
    b = text('didoneblack', 'Marble', 50, 27, size_for('didoneblack', 'Marble', 92), '#fff1dc', -0.02, 1, 'c')
    under = svg(b, 100, 141, w, h)
    im = over(over(back, under), body)
    c = text('jostbold', 'Faces that would not look away', 50, 124, size_for('jostbold', 'Faces that would not look away', 86), '#fff1dc', -0.005, 1, 'c') + para('jost', ['Sculpture, 1760 to 1840', 'Halden Gallery, until 11 April'], 50, 130.6, 4.1, '#fff1dc', 1.3, 'c')
    return over(im, svg('<linearGradient id="f" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a1145" stop-opacity="0"/><stop offset="1" stop-color="#2a1145" stop-opacity="0.9"/></linearGradient><rect y="100" width="100" height="41" fill="url(#f)"/>' + c, 100, 141, w, h))


@poster('poster-6', 306, torn=0.4)
def late_set(w, h):
    """Jazz residency, in the manner of a 1950s record sleeve."""
    b = '<rect width="100" height="141" fill="#e9dfc8"/>'
    # Piano keys sliding off the page, one of them wrong.
    for i in range(9):
        x = 4 + i * 10.4
        top = 16 + 8 * math.sin(i * 0.9)
        b += f'<rect x="{x:.1f}" y="{top:.1f}" width="9.6" height="{72 - i * 2.6:.1f}" fill="{"#d8432c" if i == 5 else "#14181f"}"/>'
        if i in (0, 1, 3, 4, 7):
            b += f'<rect x="{x + 6.6:.1f}" y="{top:.1f}" width="6" height="{38 - i * 1.4:.1f}" fill="#e9dfc8"/>'
    b += '<circle cx="79" cy="23" r="14.5" fill="#2f7f8c"/><circle cx="79" cy="23" r="4.6" fill="#e9dfc8"/>'
    b += text('gothic', 'the late set', 4, 107.5, size_for('gothic', 'the late set', 92), '#14181f', -0.01)
    b += text('grot', 'Dot Farrow Quartet', 4.6, 116.5, 6.3, '#d8432c') + para('grotreg', ['Every Tuesday from eleven', 'The Tangerine, Frith Street W1'], 4.6, 123, 4.4, '#14181f', 1.35) + text('grotreg', 'piano / bass / drums / regret', 95.4, 135.5, 3.6, '#14181f', 0, 1, 'r')
    im = svg(b, 100, 141, w, h)
    miss = smooth(-2.0, -1.0, noise(im.shape[:2], 18, 61, 3))
    paper = flat(w, h, '#e9dfc8')
    return over(paper, np.concatenate([im[..., :3], (im[..., 3] * (0.55 + 0.45 * miss))[..., None]], 2))


@poster('poster-7', 307, torn=0.6, grime=0.38)
def night_bus(w, h):
    """Photocopied club flyer blown up to a wall."""
    H, W = h * SS, w * SS
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = xx / W * 100, yy / H * 141
    pic = picture('cat', w, h)
    if pic is None:
        g = np.clip(1.1 - np.hypot((x - 50) / 45, (y - 72) / 52), 0, 1)
    else:
        pic = place(pic, 0.90, 0.0, 0.045)
        g = np.clip(lum(pic) * 1.45 - 0.10, 0, 1) * pic[..., 3] + (1 - pic[..., 3]) * np.clip(0.98 - np.hypot(x - 50, y - 62) / 95, 0.1, 1)
    dots = halftone(np.clip(g, 0, 1), 8.5, 45)
    im = flat(w, h, '#b9f24a')
    im = tint(im, '#101208', 1 - dots)
    b = '<rect width="100" height="24" fill="#101208"/>' + text('grotblack', 'NO DOGS', 50, 18.8, size_for('grotblack', 'NO DOGS', 91, -0.02), '#b9f24a', -0.02, 1, 'c')
    b += '<rect x="4" y="112" width="92" height="25" fill="#b9f24a"/>' + text('grotblack', 'garage + disco + soup', 50, 120.4, size_for('grotblack', 'garage + disco + soup', 84), '#101208', 0, 1, 'c') + text('type', 'last sat of the month. under the arches, SE1', 50, 127, size_for('type', 'last sat of the month. under the arches, SE1', 84), '#101208', 0, 1, 'c') + text('type', 'bring a spoon', 50, 133.6, 5, '#101208', 0, 1, 'c')
    return over(im, svg(b, 100, 141, w, h))


@poster('poster-8', 308, torn=0.35, grime=0.26)
def herbarium(w, h):
    """A linocut fox in a botanical border: a storyteller's night."""
    cream, night, rust = '#efe4cb', '#16302b', '#c5572c'
    b = f'<rect width="100" height="141" fill="{night}"/><rect x="4.5" y="4.5" width="91" height="132" fill="none" stroke="{cream}" stroke-width="0.9"/>'
    r = np.random.default_rng(80)
    stems = ''
    for side in (-1, 1):
        for i in range(9):
            y = 128 - i * 11.5
            x = 50 + side * (39 - 3 * math.sin(i * 0.8))
            stems += leaf(x, y, 11.5 + 2 * r.random(), side * (28 + 14 * r.random()), cream if i % 3 else rust, 3)
    b += stems
    b += f'<circle cx="50" cy="53" r="24" fill="{cream}"/>'
    # The fox, sitting, looking back over its shoulder.
    b += f'<path d="M36 84 C33 70 38 60 46 55 C44 50 43 45 44 38 L49 43 H55 L60 38 C61.5 46 60 51 57 54 C64 60 66 72 63 84 Z" fill="{rust}"/><path d="M62 84 C74 86 82 76 78 64 C76 58 71 58 70 63 C69 70 66 72 60 76 Z" fill="{rust}"/><path d="M78 64 C76 58 71 58 70 63 C72 66 76 67 78 64 Z" fill="{cream}"/>'
    b += f'<path d="M46.5 49 L52 57 L57.5 49 L54.6 47.5 L52 50.5 L49.4 47.5 Z M43 84 C42 74 46 66 51 63 C56 68 57 76 56 84 Z" fill="{cream}"/><circle cx="48.9" cy="46.4" r="1" fill="{night}"/><circle cx="55.2" cy="46.4" r="1" fill="{night}"/><path d="M50.8 55.4 H53.2 L52 57.4 Z" fill="{night}"/>'
    b += ''.join(f'<path d="M{38 + i * 1.7:.1f} {80 - i * 2.4:.1f} q1.6 -2.2 3.4 -2.6 M{60 - i * 0.4:.1f} {80 - i * 3:.1f} q1.2 -1.6 2.6 -1.4" stroke="{night}" stroke-width="0.7" fill="none"/>' for i in range(7))
    b += f'<rect x="15" y="92" width="70" height="38" fill="{night}"/>' + text('fatface', 'A Fox Walks', 50, 102.5, size_for('fatface', 'A Fox Walks', 62), cream, 0, 1, 'c') + text('fatface', 'into Soho', 50, 111.6, size_for('fatface', 'into Soho', 46), cream, 0, 1, 'c')
    b += text('garamond', 'Tales told in the dark, Sundays at eight', 50, 119.5, size_for('garamond', 'Tales told in the dark, Sundays at eight', 62), cream, 0, 1, 'c') + text('roman', 'THE PARLOUR, MEARD STREET', 50, 126.2, size_for('roman', 'THE PARLOUR, MEARD STREET', 54, 0.05), rust, 0.05, 1, 'c')
    im = svg(b, 100, 141, w, h)
    ink = noise(im.shape[:2], 11, 81, 3)
    return tint(im, '#5a6a60', smooth(1.1, 2.2, ink) * 0.35)


# ------------------------------------------------------------------ West End, tall, in lit frames so clean

def bill(name, seed):
    def keep(fn):
        @region(name, TW, TH)
        def draw(w, h):
            im = grain(fn(w, h), 0.012, seed, 0.8)
            return age(im, seed, dirt=0.10, streak=0.06, edge=0.12, fade=0.03)
        return fn
    return keep


def glow(mask, colour, reach, strength):
    """Light around a mask, as a layer to add."""
    g = sum(ndi.gaussian_filter(mask, reach * k) * a for k, a in ((0.25, 0.5), (0.7, 0.32), (1.6, 0.28)))
    return g[..., None] * rgb(colour) * strength


def quote(lines, who, y, fill, size=6.4, face='garamond'):
    out = para(face, lines, 50, y, size, fill, 1.2, 'c')
    return out + text('jostbold', who, 50, y + len(lines) * size * 1.2 + 0.6, size * 0.62, fill, 0.08, 1, 'c')


def stars(cx, y, r, fill, n=5):
    out = ''
    for i in range(n):
        x = cx + (i - (n - 1) / 2) * r * 2.5
        pts = ' '.join(f'{x + (r if k % 2 == 0 else r * 0.42) * math.sin(k * math.pi / 5):.2f},{y - (r if k % 2 == 0 else r * 0.42) * math.cos(k * math.pi / 5):.2f}' for k in range(10))
        out += f'<polygon points="{pts}" fill="{fill}"/>'
    return out


@bill('theatre-1', 321)
def spangle(w, h):
    """The big one: a name in lightbulbs against a red curtain."""
    H, W = h * SS, w * SS
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    x, y = xx / W * 100, yy / H * 200
    fold = np.sin(x * 0.62 + 1.3 * np.sin(x * 0.21) + 0.3 * noise((H, W), 500, 11, 2, (6, 1)))
    light = np.exp(-((x - 50) / 42) ** 2 - ((y - 92) / 74) ** 2)
    lit = (0.16 + 0.46 * (fold * 0.5 + 0.5) ** 1.6 + 0.10 * np.maximum(fold, 0) ** 10) * (0.25 + 1.15 * light)
    im = np.ones((H, W, 4), np.float32)
    im[..., :3] = np.clip(lit[..., None] * np.array([1.05, 0.085, 0.10]) + (np.maximum(fold, 0) ** 14 * light * 0.16)[..., None] * np.array([1, 0.5, 0.4]), 0, 1)
    im = marquee(im, ['SPAN', 'GLE!'], (9, 65, 82), (100, 200), 1.12, heat='#ffb558', power=0.8)
    b = text('jostbold', 'THE ALL-SINGING, ALL-SLIPPING', 50, 56, size_for('jostbold', 'THE ALL-SINGING, ALL-SLIPPING', 80, 0.06), '#ffd98f', 0.06, 1, 'c') + text('script', 'the musical', 50, 142.6, 13, '#ffe6b4', 0, 1, 'c')
    b += stars(50, 152.5, 2.6, '#ffd98f') + quote(['“I laughed until my', 'interval ice cream fell”'], 'THE EVENING LAMP', 162, '#ffe6b4', 5.8)
    b += text('jostbold', 'ALHAMBRA THEATRE', 50, 187, size_for('jostbold', 'ALHAMBRA THEATRE', 74, 0.05), '#fff3da', 0.05, 1, 'c') + text('jost', 'Now booking until the roof gives way', 50, 193.4, 4.6, '#ffd98f', 0, 1, 'c')
    return over(im, svg(b, 100, 200, w, h))


@bill('theatre-2', 322)
def understudy(w, h):
    """A thriller: one lit window, one long shadow."""
    im = ramp(w, h, [(0, '#0b0f16'), (0.7, '#131c26'), (1, '#07090d')])
    b = '<path d="M34 46 H66 V98 H34 Z" fill="#ffcf5e"/><path d="M50 46 V98 M34 71 H66" stroke="#0b0f16" stroke-width="1.8"/><path d="M34 98 H66 L88 200 H6 Z" fill="#ffcf5e" opacity="0.20"/>'
    b += '<path d="M46.4 98 V74 C46.4 70 47 68.6 49 68 C47.4 66.6 46.8 64.8 46.8 62.6 L44 62.2 V61 L47 60.4 L47.6 56.4 H54 L54.6 60.4 L57.6 61 V62.2 L54.8 62.6 C54.8 64.8 54.2 66.6 52.6 68 C56 68.6 57.4 71 57.6 76 L57 98 Z" fill="#0b0f16"/>'
    b += '<path d="M46.4 98 H57 L66 200 H33 Z" fill="#07090d" opacity="0.85"/>'
    glow_ = svg('<path d="M34 46 H66 V98 H34 Z" fill="#000"/>', 100, 200, w, h)[..., 3]
    im[..., :3] = np.clip(im[..., :3] + glow(ndi.gaussian_filter(glow_, 8), '#ffb03a', 90, 0.42), 0, 1)
    im = over(im, svg(b, 100, 200, w, h))
    t = text('gothic', 'THE', 8, 20, 15, '#ffcf5e', 0.02) + block('gothic', ['UNDER', 'STUDY'], 8, 108, 75, '#f4ead2', 0.10)[0]
    t += quote(['“Do not sit near', 'the aisle”'], 'SATURDAY GAZETTE', 27, '#cdbf9c', 6.6)
    t += text('jostbold', 'REGENCY THEATRE', 8, 189, size_for('jostbold', 'REGENCY THEATRE', 58, 0.05), '#ffcf5e', 0.05) + text('jost', 'From 3 February', 8, 194.6, 4.6, '#f4ead2')
    return over(im, svg(t, 100, 200, w, h))


@bill('theatre-3', 323)
def swan(w, h):
    """Ballet: a dancer made of one brush of white feathers."""
    im = ramp(w, h, [(0, '#0f2d3f'), (0.5, '#2f6f86'), (1, '#0d2533')])
    H, W = im.shape[:2]
    r = np.random.default_rng(33)
    layer = np.zeros((H, W), np.float32)
    strokes = ''
    for i in range(260):
        a = r.normal(0, 0.62)
        n = r.uniform(18, 47) * (1 - 0.25 * abs(a))
        x0, y0 = 50 + r.normal(0, 2.4), 106 + r.normal(0, 1.8)
        x1, y1 = x0 + n * math.sin(a) * 1.25, y0 + n * 0.30 + n * 0.28 * math.cos(a * 2.2)
        cx, cy = (x0 + x1) / 2, min(y0, y1) - r.uniform(1, 8)
        strokes += f'<path d="M{x0:.1f} {y0:.1f} Q{cx:.1f} {cy:.1f} {x1:.1f} {y1:.1f}" fill="none" stroke="#fff" stroke-opacity="{r.uniform(0.10, 0.42):.2f}" stroke-width="{r.uniform(0.3, 1.9):.2f}" stroke-linecap="round"/>'
    body = '<path d="M48.6 58 C46.8 55 47.4 50.6 50.4 50 C53.6 49.6 55 53 53.4 56.6 L52.6 60.6 C55.4 62 56.4 64.4 56 68 C55.4 76 54.8 82 54.6 88 C54.6 95 56 100 55.4 107 H46 C45.6 100 47.2 95 47 88 C46.6 80 45 74 45.4 68 C45.6 64.6 46.6 62.4 49 61 Z" fill="#fdf6ea"/>'
    arms = '<path d="M46.4 65 C36 58 30 44 36 27 C38 21.6 42 18 47.6 15.6 M55 65 C65 57 70 43 63 27 C60.6 21.6 56.6 18.4 51.4 16.2" fill="none" stroke="#fdf6ea" stroke-width="2.5" stroke-linecap="round"/>'
    legs = '<path d="M49 106 C48 128 47 146 48.4 166 L49.6 177 L51 166 C52.4 146 53 128 53 106 Z" fill="#fdf6ea"/>'
    fig = svg(legs + arms + body + strokes, 100, 200, w, h)
    im[..., :3] = np.clip(im[..., :3] + glow(fig[..., 3], '#a9e0ee', 70, 0.38), 0, 1)
    im = over(im, fig)
    im[..., :3] *= (1 - 0.35 * smooth(150, 200, np.mgrid[0:H, 0:W][0] / H * 200))[..., None]
    t = text('didone', 'Swansong', 50, 192, size_for('didone', 'Swansong', 88), '#fdf6ea', -0.01, 1, 'c') + text('jost', 'THE KINGSWAY BALLET', 50, 8.6, 4.8, '#d8ecee', 0.22, 1, 'c')
    return over(im, svg(t, 100, 200, w, h))


@bill('theatre-4', 324)
def farce(w, h):
    """An old-fashioned farce: doors."""
    b = '<rect width="100" height="200" fill="#f0b63a"/>'
    colours = ['#d8442f', '#1f5a5c', '#f3ead6', '#1f5a5c', '#f3ead6', '#d8442f', '#f3ead6', '#d8442f', '#1f5a5c']
    for i in range(9):
        x, y = 9 + (i % 3) * 28.6, 62 + (i // 3) * 35.6
        c = colours[i]
        ink = '#f3ead6' if c != '#f3ead6' else '#1f5a5c'
        b += f'<rect x="{x - 1.4}" y="{y - 1.4}" width="27.6" height="34" fill="#17191c"/>'
        if i in (1, 5, 6):   # ajar
            b += f'<rect x="{x}" y="{y}" width="24.8" height="32.6" fill="#fbe9b0"/><path d="M{x} {y} L{x + 15} {y + 2.6} V{y + 32.6} H{x} Z" fill="{c}"/><circle cx="{x + 12.4}" cy="{y + 18}" r="1.1" fill="{ink}"/>'
            if i == 1:       # a leg
                b += f'<path d="M{x + 15} {y + 20} C{x + 22} {y + 18} {x + 25} {y + 22} {x + 27.5} {y + 28} L{x + 31} {y + 30.6} L{x + 26} {y + 31} L{x + 21} {y + 25} L{x + 15} {y + 27} Z" fill="#17191c"/>'
            if i == 5:       # a face
                b += f'<circle cx="{x + 19.4}" cy="{y + 12}" r="4.6" fill="#f0b8a0"/><circle cx="{x + 18}" cy="{y + 11.4}" r="0.9" fill="#17191c"/><circle cx="{x + 21.4}" cy="{y + 11.4}" r="0.9" fill="#17191c"/><circle cx="{x + 19.8}" cy="{y + 14.4}" r="1.1" fill="#17191c"/><path d="M{x + 14.8} {y + 10} Q{x + 19} {y + 4} {x + 24} {y + 9} L{x + 23.4} {y + 7} Q{x + 19} {y + 3.4} {x + 15} {y + 7} Z" fill="#17191c"/>'
            if i == 6:       # a hat
                b += f'<path d="M{x + 15} {y + 26} H{x + 25.4} V{y + 28} H{x + 15} Z M{x + 17} {y + 18} H{x + 23.4} V{y + 26} H{x + 17} Z" fill="#17191c"/>'
        else:
            b += f'<rect x="{x}" y="{y}" width="24.8" height="32.6" fill="{c}"/>' + ''.join(f'<rect x="{x + 3.4 + a * 9.6}" y="{y + 3 + d * 14.4}" width="8.4" height="11.8" fill="none" stroke="{ink}" stroke-width="0.8"/>' for a in range(2) for d in range(2)) + f'<circle cx="{x + 22.4}" cy="{y + 17.4}" r="1.1" fill="{ink}"/>'
    b += text('fatface', 'Wrong', 50, 28, size_for('fatface', 'Wrong', 76), '#17191c', -0.01, 1, 'c') + text('fatface', 'Door, Vicar', 50, 48, size_for('fatface', 'Door, Vicar', 84), '#d8442f', -0.01, 1, 'c')
    b += text('jostbold', 'A FARCE IN NINE DOORS', 50, 56.4, 4.4, '#17191c', 0.12, 1, 'c') + text('jostbold', 'ATHENAEUM THEATRE', 50, 181, size_for('jostbold', 'ATHENAEUM THEATRE', 80, 0.03), '#17191c', 0.03, 1, 'c') + text('jost', '“Exhausting” — The Evening Lamp', 50, 190, 5.4, '#17191c', 0, 1, 'c')
    return svg(b, 100, 200, w, h)


# ------------------------------------------------------------------ bus shelters: photographs, few words

def advert(name, seed):
    def keep(fn):
        @region(name, AW, AH)
        def draw(w, h):
            im = grain(fn(w, h), 0.008, seed, 0.8)
            return age(im, seed, dirt=0.07, streak=0.05, edge=0.12, fade=0.02)
        return fn
    return keep


@advert('advert-1', 341)
def tonic(w, h):
    pic = picture('ad_tonic', w, h)
    im = pic if pic is not None else ramp(w, h, [(0, '#d7efa0'), (1, '#5fae3c')])
    b = text('grotblack', 'BITTER', 50, 27, size_for('grotblack', 'BITTER', 88, -0.02), '#ffffff', -0.02, 1, 'c') + text('grotblack', 'AS A MONDAY', 50, 37.4, size_for('grotblack', 'AS A MONDAY', 88, -0.01), '#ffffff', -0.01, 1, 'c')
    return over(im, svg(b + text('jostbold', 'No sugar. No comment.', 50, 45.4, 5.6, '#1c5a2f', 0, 1, 'c'), 100, 150, w, h))


@advert('advert-2', 342)
def watch(w, h):
    pic = picture('ad_watch', w, h)
    im = pic if pic is not None else ramp(w, h, [(0, '#101a17'), (1, '#27463c')])
    if pic is not None:
        # Wipe the lettering that came with the model off the dial.
        H, W = im.shape[:2]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        u, v = xx / W - 0.545, yy / H - 0.566
        c, s = math.cos(-0.24), math.sin(-0.24)
        a, b_ = u * c + v * s * 1.5, -u * s / 1.5 + v * c
        patch = smooth(1.12, 0.9, np.maximum(np.abs(a) / 0.090, np.abs(b_) / 0.0125))
        above, below = np.roll(im, int(0.030 * H), 0), np.roll(im, -int(0.021 * H), 0)
        t = np.clip(b_ / 0.025 + 0.5, 0, 1)[..., None]
        fill = ndi.gaussian_filter(above[..., :3] * (1 - t) + below[..., :3] * t, (3, 9, 0))
        im = im.copy()
        im[..., :3] = im[..., :3] * (1 - patch[..., None]) + fill * patch[..., None]
    b = text('roman', 'HARKER & VANE', 50, 17, size_for('roman', 'HARKER & VANE', 72, 0.10), '#ead9b0', 0.10, 1, 'c') + text('garamond', 'You will be late.', 50, 131, 11.4, '#f3e8cc', 0, 1, 'c') + text('garamond', 'But you will know by exactly how much.', 50, 139, 5.5, '#d8c79a', 0.01, 1, 'c')
    return over(im, svg(b, 100, 150, w, h))


@advert('advert-3', 343)
def radio(w, h):
    pic = picture('ad_radio', w, h)
    im = saturate(pic, 1.42, 1.18) if pic is not None else ramp(w, h, [(0, '#ffb000'), (1, '#ff5a1f')])
    b = block('grotwide', ['LOUDER', 'THAN', 'THE A40'], 6, 8, 88, '#1b0f0a', 0.10)[0]
    return over(im, svg(b + text('grotblack', 'Radio Soho', 6, 137, 11.4, '#fff7ea', -0.01) + text('grot', '94.9, all night', 6, 144.4, 5.8, '#1b0f0a'), 100, 150, w, h))


@advert('advert-4', 344)
def duck(w, h):
    pic = picture('ad_duck', w, h)
    im = pic if pic is not None else ramp(w, h, [(0, '#b7e3ee'), (1, '#4ba3c4')])
    H, W = im.shape[:2]
    im = tint(im, '#6fc3e2', 0.62 * smooth(0.30, 0.04, np.linspace(0, 1, H))[:, None] * np.ones((1, W)))
    b = text('jostbold', 'Been a day?', 50, 21, size_for('jostbold', 'Been a day?', 86), '#10384a', -0.02, 1, 'c') + text('jostbold', 'soak', 50, 136, 19, '#ffffff', -0.03, 1, 'c') + text('jost', 'Baths by the hour. Four minutes from here.', 50, 144, 4.8, '#ffffff', 0, 1, 'c')
    return over(im, svg(b, 100, 150, w, h))
