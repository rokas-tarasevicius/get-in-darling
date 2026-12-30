"""Hanging pub signs: small oil paintings in a gilt frame, varnished, sooty, out in the weather for forty years."""
import math

import numpy as np
from scipy import ndimage as ndi

from kit import SS, age, brushwork, cap, noise, over, region, render, rgb, shade, size_for, smooth, svg, text, tint

W0, H0 = 224, 289
VW, VH = 100, 129
PIC = (7, 7, 86, 92)      # where the painting sits on the board: x, y, w, h


def sky(h, w, stops, seed, cloud='#f3dcae', amount=0.5, base=0.6):
    """Painted weather, lit from low on the left."""
    yy = np.linspace(0, 1, h)[:, None] * np.ones((1, w))
    im = np.ones((h, w, 4), np.float32)
    pos = [p for p, _ in stops]
    for c in range(3):
        im[..., c] = np.interp(yy, pos, [rgb(k)[c] for _, k in stops])
    n = noise((h, w), h * 0.42, seed, 5, (0.55, 1.5))
    body = smooth(0.0, 1.3, n + 0.4 - np.abs(yy - base) * 1.2)
    light = np.clip(shade(ndi.gaussian_filter(n, 6) * h * 0.06, 1.0), 0, 2)
    im = tint(im, cloud, body * amount * np.clip(light, 0.3, 1.4))
    return tint(im, '#2b3340', body * amount * np.clip(1.05 - light, 0, 1) * 1.1)


def subject(name, h, w, scale, cx, cy, lift=1.0, warm=(1, 1, 1)):
    """Places a render on an empty picture. scale is its height as a share of the picture."""
    out = np.zeros((h, w, 4), np.float32)
    path = render(name)
    if not path:
        return out
    from PIL import Image
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
    k = h * scale / im.height
    im = np.asarray(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), np.float32) / 255
    y0, x0 = int(cy * h - im.shape[0] / 2), int(cx * w - im.shape[1] / 2)
    ya, xa = max(0, y0), max(0, x0)
    yb, xb = min(h, y0 + im.shape[0]), min(w, x0 + im.shape[1])
    out[ya:yb, xa:xb] = im[ya - y0:yb - y0, xa - x0:xb - x0]
    out[..., :3] = np.clip(out[..., :3] ** (1 / lift) * np.array(warm, np.float32), 0, 1)
    return out


def under_shadow(im, layer, dx, dy, blur, amount):
    s = ndi.shift(ndi.gaussian_filter(layer[..., 3], blur), (dy, dx))
    return tint(im, '#14110e', s * amount)


def sign(name, seed, title, face, board, ink, sizes=(46, 24, 12, 6), detail=1.0, small=''):
    """Wraps a painting in its board: paint it over with a brush, letter it, frame it, let it weather."""
    def keep(fn):
        @region(name, W0, H0)
        def draw(w, h):
            H, W = h * SS, w * SS
            px, py, pw, ph = [int(round(v)) for v in (PIC[0] / VW * W, PIC[1] / VH * H, PIC[2] / VW * W, PIC[3] / VH * H)]
            art = brushwork(np.clip(fn(ph, pw), 0, 1), seed, sizes, detail)
            im = svg(f'<rect width="{VW}" height="{VH}" fill="{board}"/>', VW, VH, w, h)
            im[py:py + ph, px:px + pw] = art
            x, y, a, b = PIC
            gilt = '#c79a43'
            s = f'<rect x="1.6" y="1.6" width="96.8" height="{VH - 3.2}" fill="none" stroke="{gilt}" stroke-width="1.5"/><rect x="{x}" y="{y}" width="{a}" height="{b}" fill="none" stroke="#1a130a" stroke-width="2.4"/><rect x="{x - 0.5}" y="{y - 0.5}" width="{a + 1}" height="{b + 1}" fill="none" stroke="{gilt}" stroke-width="1.3"/>'
            lines = title if isinstance(title, tuple) else (title,)
            room = 24.5 if not small else 20
            size = min(size_for(face, t, 84, 0.01) for t in lines)
            tall = cap(face, size)
            size *= min(1, room / (len(lines) * 1.28 - 0.28) / tall, 15 / tall)
            tall = cap(face, size)
            top = y + b + (VH - 1.6 - y - b - tall * (len(lines) * 1.28 - 0.28) - (6 if small else 0)) / 2
            for i, t in enumerate(lines):
                yy = top + tall + i * tall * 1.28
                s += text(face, t, 50.5, yy + 0.7, size, '#0c0906', 0.01, 1, 'c') + text(face, t, 50, yy, size, ink, 0.01, 1, 'c')
            if small:
                s += text('roman', small, 50, VH - 4.6, 4.2, ink, 0.14, 1, 'c')
            im = over(im, svg(s, VW, VH, w, h))
            # Varnish: yellowed, cracked, darker round the edge of the picture.
            crack = np.maximum(1 - np.abs(noise((H, W), 60, seed + 4, 3)) * 2.4, 0) ** 14
            im = tint(im, '#1d150b', crack * 0.16)
            yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
            vignette = smooth(0.55, 1.05, np.hypot((xx / W - 0.5) * 1.25, (yy / H - 0.45) * 1.15) * 1.35)
            im = tint(im, '#22160a', vignette * 0.34)
            im[..., :3] *= np.array([1.0, 0.975, 0.90], np.float32)
            return age(im, seed, dirt=0.22, streak=0.34, edge=0.35, fade=0.05, chips=0.10, under='#4a3a28')
        return fn
    return keep


def vector(body, h, w, defs=''):
    """SVG in a 100 x 107 view, at picture size."""
    return svg(body, 100, 107, w, h, defs, ss=1)


@sign('pub-1', 401, 'The Lamplighter', 'victorian', '#14262b', '#d9b25f')
def lamplighter(h, w):
    im = sky(h, w, [(0, '#16263c'), (0.5, '#2f5068'), (0.78, '#8a7a6a'), (1, '#1f2a33')], 11, '#c9b48e', 0.35, 0.7)
    houses = ''
    r = np.random.default_rng(5)
    x = -4
    while x < 104:
        wide, top = r.uniform(9, 16), r.uniform(44, 60)
        houses += f'<path d="M{x:.1f} 107 V{top:.1f} L{x + wide / 2:.1f} {top - r.uniform(2, 7):.1f} L{x + wide:.1f} {top:.1f} V107 Z" fill="#18242f"/><rect x="{x + wide * 0.62:.1f}" y="{top - 9:.1f}" width="2.6" height="9" fill="#18242f"/>'
        for _ in range(3):
            if r.random() < 0.6:
                houses += f'<rect x="{x + r.uniform(1.5, wide - 3.5):.1f}" y="{top + r.uniform(5, 24):.1f}" width="2" height="3" fill="#e8a94a"/>'
        x += wide
    im = over(im, vector(houses, h, w))
    im = tint(im, '#6f7f88', np.clip(0.42 * smooth(0.35, 0.85, np.linspace(0, 1, h))[:, None] + 0.14 * noise((h, w), 260, 12, 4, (0.6, 1.6)), 0, 0.6))
    im = over(im, vector('<path d="M0 107 V94 Q50 88 100 95 V107 Z" fill="#3a3f42"/><path d="M0 99 Q50 93 100 100" stroke="#59605f" stroke-width="0.8" fill="none"/>', h, w))
    # The lamp and its halo.
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.hypot((xx / w * 100 - 53.4), (yy / h * 107 - 27)) / 1.2
    im = tint(im, '#ffcf70', np.exp(-d / 13) * 0.95)
    im = tint(im, '#ffb347', np.exp(-(d / 34) ** 2) * 0.34)
    pool = np.exp(-(((xx / w * 100 - 53) / 30) ** 2 + ((yy / h * 107 - 100) / 6) ** 2))
    im = tint(im, '#f1c06a', pool * 0.6)
    b = '<path d="M58.6 94 L59 33 H61 L61.4 94 Z M56.4 94 H63.6 V97.5 H56.4 Z M57.6 78 H62.4 V80 H57.6 Z M52 40 H68 V41.6 H52 Z" fill="#0d1114"/><path d="M54.8 18.5 H65.2 L63.4 33 H56.6 Z" fill="#fff0b8" stroke="#0d1114" stroke-width="1.3"/><path d="M53.6 18.5 L60 11 L66.4 18.5 Z M59 8 H61 V12 H59 Z" fill="#0d1114"/><path d="M60 18.5 V33" stroke="#0d1114" stroke-width="0.8"/>'
    b += '<path d="M45 95.5 L55.4 40 M51 96.5 L58.4 40.6" stroke="#4d3823" stroke-width="1.5"/>' + ''.join(f'<path d="M{45.4 + i * 1.17:.1f} {92.6 - i * 6.2:.1f} L{51.4 + i * 0.84:.1f} {93.6 - i * 6.2:.1f}" stroke="#4d3823" stroke-width="1.2"/>' for i in range(8))
    # The man: boots on the rungs, one arm up to the glass.
    b += ('<path d="M47.2 78 L45.8 88 L49.6 88.4 L51.4 78.4 L53 70 L55 78.6 L53.6 84.6 L57.4 85 L59 77.6 L56.6 62 L46.8 62 Z" fill="#15181c"/><path d="M46 66 C44.6 56 46 47.6 50 45.4 L56 45.6 C58.6 48 58.6 57 57.4 66 Z" fill="#7a2f24"/>'
          '<path d="M54.6 46.6 C57.6 44 59.4 40 59.6 34.4 L62 34.8 C62.4 42 60.4 48 56.8 51 Z" fill="#7a2f24"/><path d="M59.4 34.8 L60.2 31.6 L62.2 32 L62 35.2 Z" fill="#dfae86"/><path d="M47.4 48.6 C44.6 53 45 58 49 61.4 L52.2 59.6 L49.6 54 Z" fill="#8c3a2c"/>'
          '<path d="M50.2 45.4 C49.4 42 50.2 38.4 53.4 38.2 C56.6 38.2 57.4 41 56.8 43.6 C56.4 45.6 55 46.6 53.4 46.6 Z" fill="#dfae86"/><path d="M48.6 40 L57.8 38.4 L57.4 36.8 L55.2 37 L54.6 31.8 L49.8 32.6 L50.4 37.8 L48.2 38.6 Z" fill="#101316"/><path d="M50 45.2 L55.6 45.6 L55 48 L50.4 47.6 Z" fill="#e8dcc0"/>')
    grow = lambda s: f'<g transform="translate(-26.4 -6.5) scale(1.33)">{s}</g>'
    im = over(im, vector(grow(b), h, w))
    rim = vector(grow('<path d="M57.4 48 C58.4 54 58 60 57.4 66 M56.9 39 C57.4 41 57.2 43 56.4 45 M59 77.6 L57.4 85" fill="none" stroke="#ffc873" stroke-width="1"/>'), h, w)
    return over(im, rim)


@sign('pub-2', 402, 'The Good Intent', 'garamond', '#1c2b3f', '#ecd59c', (40, 18, 8, 4), 2.2)
def good_intent(h, w):
    im = sky(h, w, [(0, '#5d7f93'), (0.35, '#a9b9b2'), (0.62, '#ecd3a0'), (0.72, '#d9b27a'), (1, '#1f4650')], 21, '#fbf0d6', 0.85, 0.42)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    y = yy / h
    boat = subject('ship', h, w, 0.90, 0.50, 0.435, 1.9, (1.08, 1.0, 0.88))
    im = over(im, boat)
    swell = noise((h, w), h * 0.22, 22, 4, (0.34, 1.5))
    line = 0.745 + 0.016 * noise((1, w), w * 0.3, 23, 3) + 0.0 * y
    sea = smooth(0, 0.012, y - line)
    light = shade(ndi.gaussian_filter(swell, 3) * h * 0.05, 1.3, (-0.7, -0.6))
    water = np.ones((h, w, 4), np.float32)
    water[..., :3] = (rgb('#1c4a55') * (1 - (y[..., None] - 0.7) * 1.1)) * np.clip(light, 0.25, 1.9)[..., None]
    water[..., 3] = sea
    im = over(im, np.clip(water, 0, 1))
    foam = smooth(0.95, 1.7, swell + 0.35 * noise((h, w), h * 0.06, 24, 3, (0.5, 1.4))) * sea
    im = tint(im, '#efe9d6', foam * 0.75)
    bow = np.exp(-(((xx / w - 0.47) / 0.20) ** 2 + ((y - 0.765) / 0.016) ** 2)) * smooth(-0.6, 0.6, noise((h, w), h * 0.05, 25, 3))
    im = tint(im, '#f7f1df', bow * 0.95)
    gulls = '<path d="M16 24 q3 -3.4 5 0 q2.4 -3.6 5.4 -0.4 M76 15 q2.4 -2.8 4 0 q2 -3 4.4 -0.4 M84 27 q1.8 -2 3 0 q1.6 -2.2 3.4 -0.2" fill="none" stroke="#f8f5ea" stroke-width="1.1"/>'
    return over(im, vector(gulls, h, w))


@sign('pub-3', 403, ('The Lion', '& Comet'), 'victorian', '#3d1519', '#e0b75f')
def lion_comet(h, w):
    im = sky(h, w, [(0, '#0e1730'), (0.6, '#28405f'), (1, '#43597a')], 31, '#6f86a6', 0.35, 0.8)
    r = np.random.default_rng(6)
    dots = ''.join(f'<circle cx="{r.uniform(2, 98):.1f}" cy="{r.uniform(2, 70):.1f}" r="{r.uniform(0.35, 0.95):.2f}" fill="#f6e7b8"/>' for _ in range(42))
    tail = ''.join(f'<path d="M86 14 Q{52 + i * 2.2:.1f} {5 + i * 2.0:.1f} {8 + i * 3:.1f} {17 + i * 5.2:.1f}" fill="none" stroke="#f9d884" stroke-opacity="{0.75 - i * 0.07:.2f}" stroke-width="{2.4 - i * 0.18:.2f}"/>' for i in range(9))
    star = ''.join(f'<path transform="rotate({i * 45} 86 14)" d="M86 {5.4 if i % 2 == 0 else 8.4} L87.7 12.3 H84.3 Z" fill="#fff0bf"/>' for i in range(8)) + '<circle cx="86" cy="14" r="3.7" fill="#fff7da"/>'
    im = over(im, vector(dots + tail + star, h, w))
    head = subject('lion', h, w, 1.02, 0.5, 0.60, 1.65, (1.22, 0.98, 0.56))
    im = under_shadow(im, head, 10, 12, 16, 0.6)
    im = over(im, head)
    crown = ('<path d="M33 28 L30 10 L40 18 L50 6 L60 18 L70 10 L67 28 Q50 23 33 28 Z" fill="#e2b04a" stroke="#7b5216" stroke-width="1"/><path d="M33 28 Q50 23 67 28 L66.4 32.4 Q50 27.4 33.6 32.4 Z" fill="#c78f2e" stroke="#7b5216" stroke-width="0.9"/>'
             '<circle cx="30" cy="9.6" r="2.3" fill="#f3d27c"/><circle cx="50" cy="5.4" r="2.6" fill="#f3d27c"/><circle cx="70" cy="9.6" r="2.3" fill="#f3d27c"/><circle cx="50" cy="19" r="2.7" fill="#b3202c"/><circle cx="40.4" cy="22.4" r="1.9" fill="#1f7a56"/><circle cx="59.6" cy="22.4" r="1.9" fill="#1f7a56"/><path d="M34 12 L36.6 24" stroke="#f9e3a0" stroke-width="1"/>')
    return over(im, vector(crown, h, w))


def thistle(x, y, s, turn=0):
    leaves = ('<path d="M0 6 C-10 4 -16 -4 -22 -3 C-18 -8 -22 -13 -27 -14 C-19 -17 -14 -13 -11 -8 C-11 -13 -14 -17 -13 -21 C-7 -17 -3 -10 0 -1 Z" fill="#3f7a4c"/><path d="M0 6 C10 4 16 -4 22 -3 C18 -8 22 -13 27 -14 C19 -17 14 -13 11 -8 C11 -13 14 -17 13 -21 C7 -17 3 -10 0 -1 Z" fill="#4f8f58"/>'
              '<path d="M0 6 C-8 2 -13 -4 -18 -6 M0 6 C8 2 13 -4 18 -6" fill="none" stroke="#a9cc8a" stroke-width="0.8"/>')
    bulb = '<path d="M0 -10 V34" stroke="#3f6b3f" stroke-width="2.6"/><path d="M-9.4 -21 Q-10.4 -9 0 -8 Q10.4 -9 9.4 -21 Q0 -26 -9.4 -21 Z" fill="#5d8f52"/>' + ''.join(f'<path d="M{-8 + i * 4} {-20 + j * 4} l2 3.4 l2 -3.4" fill="none" stroke="#dbe6a8" stroke-width="0.8"/>' for j in range(3) for i in range(4))
    tuft = ''.join(f'<path d="M{-8 + i * 1.6:.1f} -21 Q{-10 + i * 2:.1f} -32 {-14 + i * 2.8:.1f} {-39 + 5 * abs(i - 5) / 5:.1f}" fill="none" stroke="{("#8b4aa0", "#b56fc4", "#6d3486")[i % 3]}" stroke-width="2"/>' for i in range(11))
    return f'<g transform="translate({x} {y}) rotate({turn}) scale({s})">{bulb.split("/>", 1)[0]}/>{leaves}{bulb.split("/>", 1)[1]}{tuft}</g>'


@sign('pub-4', 404, ('The Crown', '& Thistle'), 'victorian', '#12352b', '#dcb65f', detail=1.4)
def crown_thistle(h, w):
    im = sky(h, w, [(0, '#8c1f26'), (0.5, '#a42a2b'), (1, '#5d1218')], 41, '#c84a3a', 0.4, 0.4)
    b = '<defs><linearGradient id="au" x1="0" x2="1"><stop offset="0" stop-color="#8b5c16"/><stop offset="0.28" stop-color="#f6d884"/><stop offset="0.52" stop-color="#cf9430"/><stop offset="0.78" stop-color="#f1cb6a"/><stop offset="1" stop-color="#7d5012"/></linearGradient><radialGradient id="vl" cx="0.4" cy="0.3" r="0.9"><stop offset="0" stop-color="#3a63a8"/><stop offset="1" stop-color="#132a57"/></radialGradient></defs>'
    b += thistle(50, 78, 1.28) + thistle(25, 82, 0.92, -20) + thistle(75, 82, 0.92, 20)
    b += '<path d="M22 44 C16 30 26 16 50 15 C74 16 84 30 78 44 Z" fill="url(#vl)"/>'
    b += '<path d="M50 16 C44 24 43 34 45 45 H55 C57 34 56 24 50 16 Z M22 44 C15 28 26 15 48 14 L49 18 C32 19 24 29 28 44 Z M78 44 C85 28 74 15 52 14 L51 18 C68 19 76 29 72 44 Z" fill="url(#au)" stroke="#5e3b0b" stroke-width="0.7"/>'
    b += '<path d="M19 42 Q50 34 81 42 L79 54 Q50 46 21 54 Z" fill="url(#au)" stroke="#5e3b0b" stroke-width="0.9"/><path d="M21 54 Q50 46 79 54 L78.6 58 Q50 50 21.4 58 Z" fill="#f4efe2"/>'
    b += ''.join(f'<path d="M{23 + i * 5.4:.1f} {55.8 - 6 * math.sin((i + 0.5) / 10 * math.pi):.1f} l1.4 2.6" stroke="#1d1a17" stroke-width="1.3"/>' for i in range(10))
    b += ''.join(f'<circle cx="{x}" cy="{y}" r="2.5" fill="{c}" stroke="#5e3b0b" stroke-width="0.7"/><circle cx="{x - 0.8}" cy="{y - 0.9}" r="0.7" fill="#ffffff"/>' for x, y, c in ((30, 45.6, '#1f8a5a'), (40, 43.4, '#c3202e'), (50, 42.6, '#2b62c4'), (60, 43.4, '#c3202e'), (70, 45.6, '#1f8a5a')))
    b += '<circle cx="50" cy="10.6" r="4.2" fill="url(#au)" stroke="#5e3b0b" stroke-width="0.7"/><path d="M48.8 1.4 H51.2 V3.6 H53.4 V5.8 H51.2 V8 H48.8 V5.8 H46.6 V3.6 H48.8 Z" fill="url(#au)" stroke="#5e3b0b" stroke-width="0.5"/>'
    b += ''.join(f'<circle cx="{x}" cy="{y}" r="1.15" fill="#fdf8ea"/>' for x, y in ((27, 22), (32, 18.4), (38, 16), (62, 16), (68, 18.4), (73, 22), (24, 27), (76, 27), (22.6, 33), (77.4, 33)))
    lay = vector(b, h, w)
    return over(under_shadow(im, lay, 9, 12, 12, 0.55), lay)


@sign('pub-5', 405, 'The Grey Mare', 'fatface', '#2a2118', '#ead9ac')
def grey_mare(h, w):
    im = sky(h, w, [(0, '#54606c'), (0.4, '#a8a08c'), (0.62, '#e9cf98'), (0.7, '#8f8a55'), (1, '#39401f')], 51, '#f6e8c6', 0.9, 0.36)
    land = ('<path d="M0 68 C14 60 26 64 38 61 C56 56 70 64 82 60 C90 58 96 60 100 59 V107 H0 Z" fill="#7d8a5a"/><path d="M0 76 C20 68 44 74 62 70 C78 67 90 72 100 69 V107 H0 Z" fill="#5f6d36"/><path d="M0 88 C26 78 60 86 100 80 V107 H0 Z" fill="#454f24"/>'
            '<path d="M6 66 C4 62 6 57 10 57 C12 53 18 54 18 59 C22 60 21 66 18 67 Z M83 63 C80 59 83 53 87 54 C90 50 96 53 95 58 C99 60 97 65 94 65 Z" fill="#3c4a26"/><path d="M60 68 L61 63 H67 L68 68 Z M61.5 63 L64 60.4 L66.5 63 Z" fill="#c9b894"/>')
    im = over(im, vector(land, h, w))
    mare = subject('horse', h, w, 0.93, 0.52, 0.535, 0.95, (0.93, 0.95, 1.0))
    # Leave the porcelain base behind: the grass comes up to the hooves.
    yy = np.linspace(0, 1, h)[:, None]
    mare[..., 3] *= smooth(0.925, 0.895, yy)
    im = under_shadow(im, mare, 12, 10, 18, 0.35)
    im = over(im, mare)
    r = np.random.default_rng(8)
    grass = ''.join(f'<path d="M{x:.1f} {y:.1f} q{r.uniform(-1.5, 1.5):.1f} -4 {r.uniform(-3, 3):.1f} {-r.uniform(5, 11):.1f}" fill="none" stroke="{("#6b7a34", "#8c9446", "#4a5626", "#a7a557")[r.integers(4)]}" stroke-width="0.9"/>' for x, y in zip(r.uniform(0, 100, 260), r.uniform(96, 109, 260)))
    return over(im, vector(grass, h, w))


@sign('pub-6', 406, 'The Blind Magpie', 'garamond', '#20261f', '#e9d9ae')
def blind_magpie(h, w):
    im = sky(h, w, [(0, '#c9b98c'), (0.5, '#e4cf9a'), (1, '#a8864f')], 61, '#f7e8bf', 0.5, 0.4)
    b = '<path d="M-2 88 C16 82 30 86 46 79 C62 72 82 78 102 68 L102 74 C84 84 64 80 50 86 C32 94 16 90 -2 96 Z" fill="#4a3524"/><path d="M-2 90 C16 84 30 88 46 81 C62 74 82 80 102 70" fill="none" stroke="#7d5f3f" stroke-width="1"/><path d="M70 77 C76 66 84 62 92 50 M84 62 C90 62 94 60 98 56 M22 86 C16 76 10 72 4 62" fill="none" stroke="#4a3524" stroke-width="2.2"/>'
    for x, y, t, c in ((92, 48, 20, '#a8432b'), (98, 55, 60, '#c56a2c'), (88, 57, -30, '#b5552a'), (4, 60, -10, '#c56a2c'), (9, 69, 40, '#a8432b'), (80, 64, 0, '#c98a35')):
        b += f'<path transform="translate({x} {y}) rotate({t})" d="M0 4 C-5 1 -4.6 -6 0 -10 C4.6 -6 5 1 0 4 Z" fill="{c}"/>'
    # Tail, body, wing, head; the white is left as bare cream.
    b += '<path d="M40 62 C28 76 16 90 9 104 L15 106 C24 97 36 86 50 74 Z" fill="#12201f"/><path d="M42 64 C32 76 22 88 14 101" stroke="#2f7a70" stroke-width="1.8" fill="none"/><path d="M45 68 C36 78 27 87 19 97" stroke="#3a5a9a" stroke-width="1.2" fill="none"/>'
    b += '<path d="M66 28 C75 34 77 48 70 60 C63 71 50 76 40 72 C36 64 38 50 46 40 C52 33 58 28 66 28 Z" fill="#f4eedd"/><path d="M69 27 C77 32 78 42 74 50 C68 48 60 44 54 36 C58 30 63 26 69 27 Z" fill="#101416"/>'
    b += '<path d="M52 40 C40 44 32 56 30 74 C42 74 56 66 62 54 C61 47 58 42 52 40 Z" fill="#14181b"/><path d="M50 46 C42 51 37 60 35 70 M54 48 C48 54 43 61 40 69 M58 51 C54 57 49 62 45 67" stroke="#2d5f8e" stroke-width="2" fill="none"/><path d="M53 40 C48 41 45 44 43 47 C49 47 55 49 60 54 C61 48 58 42 53 40 Z" fill="#f4eedd"/>'
    b += '<path d="M58 34 C56 24 62 15 71 15 C80 15 84 21 83 28 C82 34 77 38 71 39 C66 39 61 38 58 34 Z" fill="#101416"/><path d="M82 22 C90 22 96 25 99 29 C94 31 88 32 82 31 Z" fill="#23282b"/><path d="M83 24 C89 24 93 26 96 28" stroke="#6d7a80" stroke-width="0.9" fill="none"/>'
    # The blindfold, knotted at the back.
    b += '<path d="M57.4 23 C64 20 76 19 84 21.6 L83.6 28 C76 25.8 65 26.4 58 30 Z" fill="#a51f2a"/><path d="M58 25 C52 21 47 21 43 24 C47 25 50 27 51 29 C48 30 45 33 44 37 C50 36 55 33 58.6 29 Z" fill="#8a1822"/><path d="M60 26 C67 23 76 22.4 83.6 24.6" stroke="#d6535a" stroke-width="0.9" fill="none"/>'
    b += '<path d="M54 74 L53 82 M53 82 l-4 2 M53 82 l1 3 M53 82 l4 1 M62 70 L62 78 M62 78 l-4 2 M62 78 l1 3 M62 78 l4.4 1" stroke="#2a2a28" stroke-width="1.5" fill="none"/>'
    lay = vector(b, h, w)
    # One stolen ring hangs from the branch.
    ring = vector('<circle cx="31" cy="98" r="4.4" fill="none" stroke="#e2b04a" stroke-width="1.7"/><path d="M31 88 V93.6" stroke="#6b5a3c" stroke-width="0.6"/><path d="M28.6 92.4 L31 89.8 L33.4 92.4 L31 95.4 Z" fill="#d8f0ee"/>', h, w)
    return over(over(under_shadow(im, lay, 8, 10, 14, 0.3), lay), ring)
