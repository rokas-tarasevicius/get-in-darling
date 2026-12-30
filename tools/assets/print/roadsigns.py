"""UK road signs and road paint, drawn to the proportions of the traffic sign regulations."""
import numpy as np
from scipy import ndimage as ndi

from kit import age, cap, noise, region, size_for, smooth, svg, text, tint

RED, BLUE, YELLOW, WHITE, BLACK, GREEN = '#bb1a22', '#124a94', '#efb412', '#f0efe9', '#17181a', '#0b6b3a'


# ------------------------------------------------------------------ little pictures. All fit a 100 x 100 square.

def cycle(fill, sw=5.4):
    wheel = f'fill="none" stroke="{fill}" stroke-width="{sw}"'
    bar = f'fill="none" stroke="{fill}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"'
    return (f'<circle cx="21" cy="63" r="17.5" {wheel}/><circle cx="79" cy="63" r="17.5" {wheel}/>'
            f'<path d="M21 63 L36 36 L66 36 L47 63 Z M47 63 L33 30 M79 63 L63 26 L72 24" {bar}/><path d="M26 29 H40" stroke="{fill}" stroke-width="{sw * 1.15}" stroke-linecap="round"/>')


def bus(fill, hole):
    """Side of a double-decker, no operator."""
    top = ''.join(f'<rect x="{x}" y="25" width="13" height="12" rx="1.6" fill="{hole}"/>' for x in (12, 28, 44, 60, 76))
    low = ''.join(f'<rect x="{x}" y="46" width="13" height="13" rx="1.6" fill="{hole}"/>' for x in (28, 44, 60))
    return (f'<path d="M11 18 H88 Q95 18 95 26 V76 H5 V26 Q5 18 11 18 Z" fill="{fill}"/>{top}{low}<rect x="10" y="46" width="13" height="26" rx="1.6" fill="{hole}"/>'
            f'<rect x="76" y="46" width="15" height="15" rx="1.6" fill="{hole}"/>'
            f'<circle cx="26" cy="77" r="9.5" fill="{hole}"/><circle cx="74" cy="77" r="9.5" fill="{hole}"/><circle cx="26" cy="77" r="6.8" fill="{fill}"/><circle cx="74" cy="77" r="6.8" fill="{fill}"/>')


def car(fill, hole):
    return (f'<path d="M4 66 Q4 52 16 50 L26 32 Q28 28 34 28 H66 Q72 28 74 32 L84 50 Q96 52 96 66 V76 H4 Z" fill="{fill}"/><path d="M32 34 H68 L76 49 H24 Z" fill="{hole}"/>'
            f'<circle cx="17" cy="61" r="5" fill="{hole}"/><circle cx="83" cy="61" r="5" fill="{hole}"/><rect x="9" y="74" width="14" height="13" rx="3" fill="{fill}"/><rect x="77" y="74" width="14" height="13" rx="3" fill="{fill}"/>')


def motorbike(fill, hole):
    return (f'<circle cx="22" cy="68" r="15" fill="none" stroke="{fill}" stroke-width="7"/><circle cx="78" cy="68" r="15" fill="none" stroke="{fill}" stroke-width="7"/>'
            f'<path d="M22 68 L34 46 H58 L70 40 L78 68 M34 46 L46 66 H62 L58 46" fill="none" stroke="{fill}" stroke-width="7" stroke-linejoin="round"/>'
            f'<path d="M30 43 Q34 24 46 22 L60 36 L70 32 L73 38 L58 45 L49 38 L52 52 L62 58 L58 64 L42 56 Z" fill="{fill}"/><circle cx="53" cy="14" r="8" fill="{fill}"/>')


def digger(fill):
    """The man with the shovel (or the umbrella)."""
    return (f'<circle cx="41" cy="20" r="9" fill="{fill}"/><path d="M37 31 Q46 27 52 36 L66 50 L74 47 L77 53 L64 60 L50 48 L48 62 L58 90 H48 L38 68 L26 90 H15 L32 58 L31 44 Q30 34 37 31 Z" fill="{fill}"/>'
            f'<path d="M45 57 L82 74" stroke="{fill}" stroke-width="4.5"/><path d="M66 90 Q80 58 98 90 Z" fill="{fill}"/><path d="M74 66 L86 70 L82 79 L70 74 Z" fill="{fill}"/>')


def trolley(fill):
    """A man wheeling a sack truck: the loading sign."""
    return (f'<circle cx="30" cy="16" r="9" fill="{fill}"/><path d="M22 28 H38 L56 44 L52 50 L38 40 L38 58 L48 92 H38 L29 66 L18 92 H8 L20 58 V40 Z" fill="{fill}"/>'
            f'<path d="M54 34 L70 84 H92" fill="none" stroke="{fill}" stroke-width="5"/><rect x="66" y="28" width="26" height="20" transform="rotate(-12 79 38)" fill="{fill}"/><rect x="70" y="52" width="26" height="22" transform="rotate(-12 83 63)" fill="{fill}"/><circle cx="72" cy="88" r="7" fill="{fill}"/>')


def camera_mark(fill, hole):
    """The old bellows camera of the speed camera sign."""
    return (f'<path d="M4 30 H30 V22 H46 V30 H56 V74 H4 Z" fill="{fill}"/><path d="M56 40 L66 34 V70 L56 64 Z" fill="{fill}"/><path d="M69 32 L80 26 V78 L69 72 Z" fill="{fill}"/><path d="M83 24 L96 18 V86 L83 80 Z" fill="{fill}"/>'
            f'<circle cx="28" cy="52" r="12" fill="{hole}"/><circle cx="28" cy="52" r="6.5" fill="{fill}"/>')


def at(body, x, y, s, sy=None):
    return f'<g transform="translate({x} {y}) scale({s / 100} {(sy or s) / 100})">{body}</g>'


def arrow_up(x, y, w, h, fill, head=0.44, stem=0.36):
    c, hh = x + w / 2, h * head
    s = w * stem / 2
    return f'<path d="M{c} {y} L{x + w} {y + hh} H{c + s} V{y + h} H{c - s} V{y + hh} H{x} Z" fill="{fill}"/>'


def turn_arrow(fill, left=True):
    """The bent arrow of the banned-turn signs."""
    body = f'<path d="M66 82 V50 Q66 34 50 34 H42 V23 L18 41 L42 59 V48 H48 Q53 48 53 54 V82 Z" fill="{fill}"/>'
    return body if left else f'<g transform="translate(100 0) scale(-1 1)">{body}</g>'


# ------------------------------------------------------------------ boards

def ring(inner, colour=RED, wide=10.5):
    return f'<circle cx="50" cy="50" r="49.4" fill="{WHITE}"/><circle cx="50" cy="50" r="48.4" fill="{colour}"/><circle cx="50" cy="50" r="{48.4 - wide}" fill="{WHITE}"/>{inner}'


def disc(inner, colour):
    return f'<circle cx="50" cy="50" r="49.4" fill="{WHITE}"/><circle cx="50" cy="50" r="47.8" fill="{colour}"/>{inner}'


def board(w, h, fill, inner, edge=None, r=4, line=1.6, inset=1.6):
    e = f'<rect x="{inset}" y="{inset}" width="{w - inset * 2}" height="{h - inset * 2}" rx="{r * 0.75}" fill="none" stroke="{edge}" stroke-width="{line}"/>' if edge else ''
    return f'<rect width="{w}" height="{h}" rx="{r}" fill="{fill}"/>{e}{inner}'


def bolts(im, seed, spots):
    """Rivet heads that hold the plate to its post, with a run of rust below each."""
    h, w = im.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    n = noise((h, w), min(h, w) * 0.08, seed, 3, (4, 1))
    out = im
    for fx, fy in spots:
        cx, cy, r = fx * w, fy * h, min(w, h) * 0.016
        d = np.hypot(xx - cx, yy - cy)
        run = np.exp(-((xx - cx) / (r * 1.1)) ** 2) * smooth(0, r, yy - cy) * np.exp(-np.maximum(yy - cy, 0) / (h * 0.16)) * (0.5 + 0.5 * n)
        out = tint(out, '#6a3a1c', run * 0.5)
        out = tint(out, '#8d8b86', smooth(r, r * 0.8, d))
        out = tint(out, '#3a3835', smooth(r * 1.25, r, d) * smooth(r * 0.7, r, d) * 0.8)
    return out


def sign(name, w, h, vw, vh, body, seed, dirt=0.24, rivets=(), **kw):
    @region(name, w, h)
    def draw(w, h):
        im = age(svg(body() if callable(body) else body, vw, vh, w, h), seed, dirt=dirt, **kw)
        return bolts(im, seed, rivets) if rivets else im
    return draw


ROUND = 148
sign('no-entry', ROUND, ROUND, 100, 100, disc(f'<rect x="12" y="41.5" width="76" height="17" fill="{WHITE}"/>', RED), 11, scratch=0.5)
sign('no-left', ROUND, ROUND, 100, 100, ring(at(turn_arrow(BLACK, True), 9, 8, 84) + f'<path d="M77 16.5 L83.5 23 L23 83.5 L16.5 77 Z" fill="{RED}"/>'), 12)
sign('no-right', ROUND, ROUND, 100, 100, ring(at(turn_arrow(BLACK, False), 7, 8, 84) + f'<path d="M23 16.5 L16.5 23 L77 83.5 L83.5 77 Z" fill="{RED}"/>'), 13)
sign('limit-20', ROUND, ROUND, 100, 100, lambda: ring(text('roadheavy', '20', 50, 66.5, 46.5, BLACK, -0.01, 1, 'c')), 14)
sign('keep-left', ROUND, ROUND, 100, 100, disc(f'<g transform="rotate(-135 50 50)">{arrow_up(26, 13, 48, 74, WHITE, 0.46, 0.40)}</g>', BLUE), 15, scratch=0.8)
sign('congestion-charge', ROUND, ROUND, 100, 100,
     f'<circle cx="50" cy="50" r="49.4" fill="{WHITE}"/><circle cx="50" cy="50" r="47.6" fill="{RED}"/><path d="M69 36 A24 24 0 1 0 69 64" fill="none" stroke="{WHITE}" stroke-width="12.5"/>', 16)


def triangle(up, inner):
    pts = 'M50 3 L97 84.5 H3 Z' if up else 'M50 85 L3 3.5 H97 Z'
    core = 'M50 21.5 L80.5 74.6 H19.5 Z' if up else 'M50 66.5 L19.5 13.4 H80.5 Z'
    return (f'<path d="{pts}" fill="{WHITE}" stroke="{WHITE}" stroke-width="5.6" stroke-linejoin="round"/><path d="{pts}" fill="{RED}" stroke="{RED}" stroke-width="3.4" stroke-linejoin="round"/>'
            f'<path d="{core}" fill="{WHITE}" stroke="{WHITE}" stroke-width="2" stroke-linejoin="round"/>{inner}')


sign('give-way', ROUND, 132, 100, 88, lambda: triangle(False, text('roadheavy', 'GIVE', 50, 29.5, 13.6, BLACK, 0, 1, 'c') + text('roadheavy', 'WAY', 50, 43.5, 13.6, BLACK, 0, 1, 'c')), 17)
sign('roadworks', ROUND, 132, 100, 88, triangle(True, at(digger(BLACK), 29.5, 32, 42)), 18, dirt=0.38, scratch=1.2)

sign('one-way', 108, 160, 67.5, 100, board(67.5, 100, BLUE, arrow_up(13, 10, 41.5, 80, WHITE, 0.40, 0.42), WHITE), 19, rivets=((0.5, 0.045), (0.5, 0.955)))


def bus_lane():
    b = text('road', 'Bus lane', 50, 17, 14.4, WHITE, 0, 1, 'c')
    b += at(bus(WHITE, BLUE), 6, 24, 42) + at(cycle(WHITE, 6), 53, 27, 40) + text('road', 'taxi', 73.5, 78, 14.4, WHITE, 0, 1, 'c') + text('road', 'Local', 27, 78, 11.5, WHITE, 0, 1, 'c')
    b += f'<rect x="7" y="86" width="86" height="1.2" fill="{WHITE}"/>'
    b += text('road', 'Mon - Fri', 50, 101, 11.6, WHITE, 0, 1, 'c') + text('road', '7 am - 7 pm', 50, 115.5, 11.6, WHITE, 0, 1, 'c')
    b += text('road', 'Sat', 50, 128.5, 9.4, WHITE, 0, 1, 'c') + text('road', '8 am - 6 pm', 50, 139, 9.4, WHITE, 0, 1, 'c')
    return board(100, 148, BLUE, b, WHITE)


sign('bus-lane', 124, 184, 100, 148, bus_lane, 20, rivets=((0.5, 0.03), (0.5, 0.97)))

sign('no-waiting', 132, 100, 100, 76, lambda: board(100, 76, '#f2c21a', (
    f'<circle cx="24" cy="25" r="17" fill="{RED}"/><circle cx="24" cy="25" r="12.6" fill="{BLUE}"/><path d="M14.5 13.2 L35.8 34.5 L33.5 36.8 L12.2 15.5 Z" fill="{RED}"/>'
    + text('road', 'At any', 47, 24, 15, BLACK) + text('road', 'time', 47, 39.5, 15, BLACK) + f'<rect x="7" y="48" width="86" height="1" fill="{BLACK}"/>'
    + f'<path d="M12 61.5 L24 54 V58.6 H76 V54 L88 61.5 L76 69 V64.4 H24 V69 Z" fill="{BLACK}"/>'), BLACK, 3, 1.1), 21, dirt=0.34, rivets=((0.5, 0.06), (0.5, 0.94)))


def parking(title, lines, extra=''):
    def body():
        b = f'<rect x="8" y="8" width="26" height="30" rx="2" fill="{BLUE}"/>' + text('roadheavy', 'P', 21.4, 33, 28, WHITE, 0, 1, 'c')
        b += ''.join(text('road', t, 39, 17 + i * 11.2, 10, BLACK) for i, t in enumerate(title))
        b += f'<rect x="8" y="44" width="84" height="0.9" fill="{BLACK}"/>'
        for i, (t, size) in enumerate(lines):
            b += text('road', t, 50, 57 + i * 12.8, size, BLACK, 0, 1, 'c')
        return board(100, 140, WHITE, b + extra, BLACK, 3, 1.1)
    return body


sign('parking-permit', 112, 157, 100, 140, parking(['Permit', 'holders', 'only'], [('Zone F', 13), ('Mon - Fri', 11), ('8.30 am - 6.30 pm', 9.6), ('Sat', 11), ('8.30 am - 1.30 pm', 9.6), ('No return within 1 hour', 6.8)]), 22, rivets=((0.5, 0.03), (0.5, 0.97)))
sign('parking-meter', 112, 157, 100, 140, parking(['Pay at', 'machine', ''], [('Display ticket', 11), ('Mon - Sat', 11), ('8.30 am - 6.30 pm', 9.6), ('Max stay 2 hours', 10), ('No return within', 9), ('1 hour', 9), ('Bay no. 4471', 7)]), 23, rivets=((0.5, 0.03), (0.5, 0.97)))


def ped_zone():
    b = f'<rect x="3" y="3" width="94" height="37" rx="2" fill="{BLACK}"/>' + text('roadheavy', 'PEDESTRIAN', 50, 18.5, size_for('roadheavy', 'PEDESTRIAN', 82), WHITE, 0, 1, 'c') + text('roadheavy', 'ZONE', 50, 34.5, 15.5, WHITE, 0.02, 1, 'c')
    b += at(ring(at(motorbike(BLACK, WHITE), 27, 15, 46) + at(car(BLACK, WHITE), 27, 46, 46, 40)), 24, 45, 52)
    b += text('road', 'Except for loading', 50, 108.5, 9.2, BLACK, 0, 1, 'c') + text('road', 'Mon - Sat', 50, 120, 9.2, BLACK, 0, 1, 'c') + text('road', '4 am - 11 am', 50, 130.4, 9.2, BLACK, 0, 1, 'c')
    return board(100, 138, WHITE, b, BLACK, 3, 1.1)


sign('pedestrian-zone', 124, 172, 100, 138, ped_zone, 24, rivets=((0.5, 0.012), (0.5, 0.985)))
sign('loading-only', 124, 124, 100, 100, lambda: board(100, 100, WHITE, at(trolley(BLACK), 9, 8, 40) + text('road', 'Loading', 53, 24, 11.4, BLACK) + text('road', 'only', 53, 37, 11.4, BLACK) + f'<rect x="8" y="53" width="84" height="0.9" fill="{BLACK}"/>'
     + text('road', 'Mon - Sat', 50, 65.5, 10, BLACK, 0, 1, 'c') + text('road', '7 am - 7 pm', 50, 77.5, 10, BLACK, 0, 1, 'c') + text('road', 'Max 20 mins', 50, 89.5, 10, BLACK, 0, 1, 'c'), BLACK, 3, 1.1), 25, rivets=((0.5, 0.03), (0.5, 0.97)))
sign('camera', 132, 100, 100, 76, board(100, 76, WHITE, at(camera_mark(BLACK, WHITE), 14, 2, 72), RED, 3, 3.4, 3), 26, rivets=((0.5, 0.02), (0.5, 0.98)))
sign('cycle-route', 140, 100, 100, 71.5, lambda: board(100, 71.5, BLUE, at(cycle(WHITE), 4, 3, 38) + text('road', 'Soho', 47, 22, 11.5, WHITE) + text('road', '½', 94, 22, 11.5, WHITE, 0, 1, 'r') + text('road', 'Strand', 47, 37.5, 11.5, WHITE)
     + text('road', '1', 94, 37.5, 11.5, WHITE, 0, 1, 'r') + f'<path d="M12 57.5 L25 49.5 V54.5 H90 V60.5 H25 V65.5 Z" fill="{WHITE}"/>', WHITE, 3), 27, rivets=((0.08, 0.5), (0.92, 0.5)))
sign('road-closed', 184, 92, 100, 50, lambda: board(100, 50, RED, text('roadheavy', 'ROAD', 50, 22.5, 20, WHITE, 0.01, 1, 'c') + text('roadheavy', 'CLOSED', 50, 42.5, 20, WHITE, 0.01, 1, 'c'), WHITE, 2, 1.3), 28, dirt=0.5, scratch=2, edge=0.4)
sign('diversion', 184, 92, 100, 50, lambda: board(100, 50, YELLOW, text('roadheavy', 'Diversion', 50, 21.5, 18.4, BLACK, 0, 1, 'c') + f'<path d="M88 35.5 L72 26 V31.5 H14 V39.5 H72 V45 Z" fill="{BLACK}"/>', BLACK, 2, 1.3), 29, dirt=0.5, scratch=2, edge=0.4)


# ------------------------------------------------------------------ paint on the road

def worn(im, seed, wear=0.5):
    """Thermoplastic after a few winters of buses: chipped along the edges, rubbed thin, aggregate showing through."""
    h, w = im.shape[:2]
    big = min(h, w)
    stone = noise((h, w), 13, seed, 2)
    chip = noise((h, w), 40, seed + 3, 4, gain=0.7)
    patch = noise((h, w), big * 0.5, seed + 1, 3)
    solid = np.pad(im[..., 3] > 0.5, 1)
    rim = np.exp(-ndi.distance_transform_edt(solid)[1:-1, 1:-1] / 7)
    # How much of the paint is gone here: in patches, more at the rims, in the shape of the stones below.
    gone = wear * (0.55 + 0.5 * patch) + rim * (0.25 + 0.7 * wear)
    left = smooth(-0.16, 0.16, 1.55 - gone * 1.35 + 0.62 * chip + 0.42 * stone - 0.35)
    # Long hairline cracks run across the direction of travel.
    crack = 1 - np.abs(noise((h, w), 150, seed + 2, 4, (0.45, 1.7))) * 5.5
    left *= 1 - 0.7 * wear * smooth(0.72, 0.95, crack) * smooth(-0.2, 0.9, patch)
    out = im.copy()
    grime = 0.075 * smooth(-0.4, 1.6, patch) + 0.05 * smooth(0.0, 1.5, stone)
    out[..., :3] = np.clip(0.955 - grime, 0, 1)[..., None] * np.array([1.0, 0.99, 0.965], np.float32)
    out[..., 3] = im[..., 3] * np.clip(left * (0.97 - 0.12 * smooth(0, 1.6, patch)), 0, 1)
    return out


def paint(name, w, h, vw, vh, body, seed, wear=0.5):
    @region(name, w, h)
    def draw(w, h):
        return worn(svg(body() if callable(body) else body, vw, vh, w, h), seed, wear)
    return draw


W1 = '#ffffff'


def look(word, right):
    def body():
        size = size_for('roadheavy', f'LOOK {word}', 190)
        long = cap('roadheavy', size)
        x = 5 if right else 255 - 190
        b = text('roadheavy', f'LOOK {word}', x, 24 + long / 2, size, W1)
        a = f'<path d="M255 24 L236 9.5 V18.6 H204 V29.4 H236 V38.5 Z" fill="{W1}"/>'
        return b + (a if right else f'<g transform="translate(260 0) scale(-1 1)">{a}</g>')
    return body


paint('look-right', 416, 77, 260, 48, look('RIGHT', True), 31, 0.45)
paint('look-left', 416, 77, 260, 48, look('LEFT', False), 32, 0.6)


def tall(word, w, h, tracking=0.05):
    """Road lettering is drawn out so that it reads square from a driver's seat."""
    def body():
        size = size_for('narrow', word, w - 6, tracking)
        long = cap('narrow', size)
        return f'<g transform="translate(0 {h - 3}) scale(1 {(h - 6) / long:.4f})">{text("narrow", word, 3, 0, size, W1, tracking)}</g>'
    return body


paint('bus-stop-text', 304, 150, 200, 100, tall('BUS STOP', 200, 100), 33, 0.7)
paint('taxi-text', 232, 150, 153, 100, tall('TAXIS', 153, 100, 0.07), 34, 0.55)
paint('slow-text', 220, 150, 146, 100, tall('SLOW', 146, 100, 0.07), 35, 0.6)
paint('keep-clear', 368, 128, 288, 100, tall('KEEP CLEAR', 288, 100, 0.06), 36, 0.65)
paint('arrow-ahead', 92, 300, 60, 196, f'<path d="M30 3 L55 66 H37.5 V193 H22.5 V66 H5 Z" fill="{W1}"/>', 37, 0.6)
LEFT = f'<path d="M4 58 L40 14 V42 Q86 42 86 92 V193 H71 V96 Q71 72 40 72 V102 Z" fill="{W1}"/>'
paint('arrow-left', 140, 300, 91.5, 196, LEFT, 38, 0.6)
paint('arrow-right', 140, 300, 91.5, 196, f'<g transform="translate(91.5 0) scale(-1 1)">{LEFT}</g>', 39, 0.5)


def cycle_mark():
    """The cycle lane symbol: seen from above, wheels stacked along the lane."""
    ring_ = f'fill="none" stroke="{W1}" stroke-width="7"'
    bar = f'fill="none" stroke="{W1}" stroke-width="7" stroke-linecap="square" stroke-linejoin="miter"'
    return (f'<g transform="translate(0 6) scale(1 1.62)"><circle cx="25" cy="67" r="19" {ring_}/><circle cx="85" cy="67" r="19" {ring_}/>'
            f'<path d="M25 67 L41 36 H73 L53 67 Z M53 67 L37 26 M85 67 L68 18 H79" {bar}/><path d="M28 24 H46" stroke="{W1}" stroke-width="8"/></g>')


paint('cycle-symbol', 132, 184, 110, 154, cycle_mark, 40, 0.6)
