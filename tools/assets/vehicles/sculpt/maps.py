"""python3 -B tools/assets/vehicles/sculpt/maps.py
Draws the cab's two maps: tyre relief (half a turn, inner wall to outer wall) and the dashboard screens."""
from pathlib import Path
from math import cos, sin, pi, radians
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = Path(__file__).resolve().parents[4] / 'public/models/vehicles'
S = 2                        # supersampling
FONT = Path(__file__).resolve().parents[4] / 'public/fonts/archivo.woff2'      # Archivo, OFL


def tyre():
    """8-bit relief of half a turn. Rows: 0-.3 inner wall, .3-.7 tread, .7-1 outer wall, 128 is the plain surface.
    Drawn in millimetres: 1120 round the tread, 168 across it, and about 120 up each wall."""
    W, H = 2048, 1024
    X, Y = W * S, H * S
    im = Image.new('L', (X, Y), 128)
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(4)
    kx, top, ky = X / 1120, .3 * Y, .4 * Y / 168
    at = lambda x, y: (x * kx, top + y * ky)
    poly = lambda pts, v: d.polygon([at(*q) for q in pts], fill=v)
    d.rectangle((0, top, X, .7 * Y), fill=200)
    # pitches of unequal length, as on a real tyre, so that the tread does not sing
    pitch = np.tile([30, 33.5, 36, 33.5, 30, 27.5], 6)
    pitch = np.concatenate([[0], np.cumsum(pitch * 1120 / pitch.sum())])
    for x0, x1 in zip(pitch, pitch[1:]):
        w = x1 - x0
        for o in (-1120, 0, 1120):
            u = x0 + o
            for flip in (False, True):
                f = (lambda y: 168 - y) if flip else (lambda y: y)
                c = u + (.5 * w if flip else 0)
                poly([(c, f(-2)), (c + 5.2, f(-2)), (c + 7.4, f(14)), (c + 9.5, f(27)), (c + 6, f(27)), (c + 2.6, f(14))], 24)       # shoulder
                for q in (.36, .68):
                    poly([(c + q * w, f(3)), (c + q * w + 1.1, f(3)), (c + q * w + 4.1, f(25)), (c + q * w + 3, f(25))], 116)
                b = c + .28 * w
                poly([(b, f(36)), (b + 3.4, f(36)), (b + 11, f(49)), (b + 9, f(49))], 40)                                           # second rib
                for q in (.42, .78):
                    poly([(c + q * w, f(38)), (c + q * w + 1, f(38)), (c + q * w + 7, f(58)), (c + q * w + 6, f(58))], 116)
                e = c + .62 * w
                poly([(e, f(69)), (e + 2.6, f(69)), (e + 6.6, f(78)), (e + 5.6, f(78))], 50)                                        # centre rib
            poly([(u + .2 * w, 72), (u + .2 * w + 1, 72), (u + .2 * w + 7, 96), (u + .2 * w + 6, 96)], 116)
    for y, g in ((31, 7.6), (64, 8.2), (104, 8.2), (137, 7.6)):
        poly([(-9, y - g / 2), (1129, y - g / 2), (1129, y + g / 2), (-9, y + g / 2)], 14)
        for e in (-1, 1):
            poly([(-9, y + e * g / 2), (1129, y + e * g / 2), (1129, y + e * (g / 2 + 1)), (-9, y + e * (g / 2 + 1))], 120)
    # one wall, rim at the bottom: 911 mm long at the lettering
    h = int(.3 * Y)
    wall = Image.new('L', (X, h), 128)
    w = ImageDraw.Draw(wall)
    k = X / 911
    row = lambda mm: h - mm * h / 122
    band = lambda a, b, v: w.rectangle((0, row(b), X, row(a)), fill=v)
    band(0, 5, 150)                                    # rim flange, then its guard
    band(7.5, 13, 168)
    band(13, 14, 100)
    band(26, 26.8, 150)
    band(83, 84, 158)
    for i in range(1000):                              # serrated band under the shoulder
        x = i * X / 1000
        w.line([(x, row(86)), (x + 2.2 * k, row(98))], fill=150, width=3)
    band(99, 100.2, 160)
    for x0, x1 in zip(pitch, pitch[1:]):               # shoulder blocks run a little way down the wall
        w.polygon([(x0 * kx, 0), (x0 * kx + 5 * kx, 0), (x0 * kx + 6 * kx, row(108)), (x0 * kx + 1.5 * kx, row(108))], fill=60)

    def font(mm, weight=720, width=88):
        f = ImageFont.truetype(str(FONT), int(mm * h / 122 * 1.42))
        f.set_variation_by_axes([weight, width])
        return f

    def write(x, y, text, mm, v=206, spread=0):
        f = font(mm, 640 if mm < 5 else 760, 100 if mm < 5 else 84)
        px = x * k
        for c in text:
            w.text((px, row(y)), c, font=f, fill=v, anchor='ls')
            px += f.getlength(c) + spread * k
        return px / k
    x = write(30, 47, '215/60 R17', 15, spread=1.6) + 14
    x = write(x, 47, '96H', 15, spread=1.6) + 24
    write(x, 58, 'TUBELESS', 6.6, 190, 1)
    x = write(x, 47, 'STEEL BELTED RADIAL', 6.6, 190, 1) + 34
    x = write(x, 46, 'LONDON', 21, spread=6) + 14
    x = write(x, 46, 'ALL WEATHER', 9.5, 200, spread=2.4) + 26
    write(x, 58, 'M+S', 7.5, 190, 1)
    x = write(x, 47, 'ROTATION', 6.6, 190, 1) + 6
    w.polygon([(x * k, row(51)), ((x + 14) * k, row(51)), ((x + 14) * k, row(55)), ((x + 24) * k, row(49.5)), ((x + 14) * k, row(44)), ((x + 14) * k, row(48)), (x * k, row(48))], fill=190)
    print('lettering ends at', round(x + 24), 'of 911 mm')
    write(60, 30, 'MAX LOAD 710 KG   MAX PRESS 350 KPA   PLIES TREAD 2 POLYESTER 2 STEEL 1 NYLON   SIDEWALL 2 POLYESTER', 4.2, 172, .55)
    # the outer wall reads outwards from the rim at the bottom edge of the map, and mirrored: the wheel is seen from outside
    im.paste(wall.transpose(Image.Transpose.FLIP_LEFT_RIGHT), (0, Y - h))
    im.paste(wall.transpose(Image.Transpose.ROTATE_180).transpose(Image.Transpose.FLIP_LEFT_RIGHT), (0, 0))
    im = im.resize((W, H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.6))
    a = np.asarray(im).astype(float) + rng.normal(0, 1.4, (H, W))
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(out / 'tyre.webp', quality=74, method=6)
    print('tyre.webp', (out / 'tyre.webp').stat().st_size)


def screens():
    """1024 square. Top half: cluster, matched to the needles. Bottom left: centre screen."""
    K = 3
    im = Image.new('RGB', (1024 * K, 1024 * K), (4, 6, 9))
    d = ImageDraw.Draw(im)
    F = lambda px: ImageFont.load_default(px * K)
    ice, dim, green, amber, red = (222, 234, 244), (112, 128, 140), (86, 214, 132), (255, 170, 60), (240, 70, 52)
    # cluster: metres from its centre to pixels
    sx, sy = 1024 / .402, 512 / .184
    P = lambda x, y: ((512 + x * sx) * K, (256 - y * sy) * K)

    def arc(cx, r0, r1, a0, a1, fill):
        n = max(2, int(abs(a1 - a0) / 1.5))
        t = np.radians(np.linspace(a0, a1, n + 1))
        d.polygon([P(cx + r1 * cos(q), r1 * sin(q)) for q in t] + [P(cx + r0 * cos(q), r0 * sin(q)) for q in t[::-1]], fill=fill)

    def tick(cx, a, r0, r1, w, fill):
        a = radians(a)
        e = (-sin(a) * w / 2, cos(a) * w / 2)
        c = lambda r, s: P(cx + r * cos(a) + s * e[0], r * sin(a) + s * e[1])
        d.polygon([c(r0, -1), c(r1, -1), c(r1, 1), c(r0, 1)], fill=fill)
    rest = 180 + np.degrees(np.arctan2(.038, .044))
    speed = lambda mph: rest - np.degrees(mph * .44704 * .112)
    for cx in (-.108, .108):
        arc(cx, .0, .0775, 0, 360, (9, 13, 18))
        arc(cx, .0755, .0775, 0, 360, (46, 56, 64))
    arc(-.108, .0700, .0745, speed(0), speed(90), (30, 38, 46))
    arc(-.108, .0700, .0745, speed(0), speed(20), (52, 92, 112))
    for m in range(0, 91, 2):
        big = m % 10 == 0
        tick(-.108, speed(m), .0600 if big else .0650, .0700, .0011 if big else .0006, ice if big else dim)
    for m in range(0, 91, 10):
        a = radians(speed(m))
        d.text(P(-.108 + .0510 * cos(a), .0510 * sin(a)), str(m), font=F(25 if m % 20 == 0 else 19), fill=ice if m % 20 == 0 else dim, anchor='mm')
    d.text(P(-.108, -.040), 'mph', font=F(20), fill=dim, anchor='mm')
    zero = rest - np.degrees(1.21)
    power = lambda f: zero - np.degrees(3.13) * f
    arc(.108, .0700, .0745, power(0), power(1), (30, 38, 46))
    arc(.108, .0700, .0745, power(0), power(.45), (52, 92, 112))
    arc(.108, .0700, .0745, power(0), zero + np.degrees(1), (44, 104, 66))
    for i in range(0, 21):
        tick(.108, power(i / 20), .0605 if i % 5 == 0 else .0650, .0700, .0011 if i % 5 == 0 else .0006, ice if i % 5 == 0 else dim)
    for i in range(1, 6):
        tick(.108, zero + np.degrees(1) * i / 5, .0650, .0700, .0008, green)
    for f, t in ((.25, '25'), (.5, '50'), (.75, '75'), (1, '100')):
        a = radians(power(f))
        d.text(P(.108 + .0500 * cos(a), .0500 * sin(a)), t, font=F(19), fill=ice, anchor='mm')
    d.text(P(.108, .012), 'POWER', font=F(17), fill=dim, anchor='mm')
    d.text(P(.108, -.040), 'CHARGE', font=F(15), fill=green, anchor='mm')
    for i, c in enumerate('PRND'):
        d.text(P(.003, .020 - .014 * i), c, font=F(27), fill=ice, anchor='mm')
    d.text(P(0, .050), 'READY', font=F(22), fill=green, anchor='mm')
    d.text(P(0, -.044), '142 mi', font=F(23), fill=ice, anchor='mm')
    x0, y0 = P(-.019, -.060)
    x1, y1 = P(.019, -.0665)
    d.rounded_rectangle((x0, y0, x1, y1), 4 * K, outline=dim, width=2 * K)
    d.rounded_rectangle((x0 + 3 * K, y0 + 3 * K, x0 + (x1 - x0) * .72, y1 - 3 * K), 2 * K, fill=green)
    # centre screen: a night map with the cab on it. A picture that never changes: only what is true in every street and on every fare
    W, H = 369, 512
    s_ = Image.new('RGB', (W * K, H * K), (13, 19, 27))
    m = ImageDraw.Draw(s_)
    q = lambda *p: [(x * K, y * K) for x, y in p]
    m.polygon(q((0, 60), (90, 40), (118, 150), (0, 190)), fill=(18, 44, 34))
    m.polygon(q((290, 330), (369, 318), (369, 420), (300, 426)), fill=(18, 44, 34))
    rng = np.random.default_rng(8)
    minor = [((0, 215), (369, 160)), ((0, 262), (369, 214)), ((0, 306), (369, 262)), ((0, 352), (369, 312)), ((0, 398), (369, 366)), ((0, 120), (369, 88)),
             ((40, 40), (92, 470)), ((92, 40), (138, 470)), ((150, 40), (186, 470)), ((196, 40), (232, 470)), ((246, 40), (276, 470)), ((292, 40), (322, 470)), ((336, 40), (362, 470))]
    for a, b in minor:
        m.line(q(a, b), fill=(44, 56, 70), width=6 * K)
    for a, b in ((((0, 440), (369, 408))), ((118, 40), (164, 470)), ((0, 80), (369, 52))):
        m.line(q(a, b), fill=(78, 92, 106), width=11 * K)
    m.ellipse((*q((120, 350))[0], *q((156, 386))[0]), fill=(235, 242, 248))
    m.polygon(q((136, 354), (148, 380), (137, 374), (126, 382)), fill=(40, 120, 230))
    m.rectangle((0, 0, W * K, 40 * K), fill=(8, 11, 15))
    m.text((14 * K, 20 * K), 'TAXI', font=F(17), fill=amber, anchor='lm')
    m.text((W * K - 14 * K, 20 * K), 'London', font=F(16), fill=ice, anchor='rm')
    m.rectangle((0, 462 * K, W * K, H * K), fill=(8, 11, 15))
    m.text((34 * K, 487 * K), '21\u00b0', font=F(24), fill=ice, anchor='mm')
    m.text((335 * K, 487 * K), '21\u00b0', font=F(24), fill=ice, anchor='mm')
    for i in range(5):
        x = 110 + i * 37
        m.rounded_rectangle((*q((x - 11, 477))[0], *q((x + 11, 497))[0]), 4 * K, outline=dim if i != 2 else green, width=2 * K)
        m.line(q((x - 5, 487), (x + 5, 487)), fill=dim if i != 2 else green, width=2 * K)
    im.paste(s_, (0, 512 * K))
    im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
    im.save(out / 'screens.webp', quality=90, method=6)
    print('screens.webp', (out / 'screens.webp').stat().st_size)


if __name__ == '__main__':
    tyre()
    screens()
