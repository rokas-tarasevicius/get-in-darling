"""Street furniture, shop-front hardware, menus, estate boards, stickers, tags and number plates."""

import numpy as np
from scipy import ndimage as ndi

from kit import STROKES, age, arc_text, flat, flypost, grain, noise, over, para, region, rgb, size_for, smooth, svg, text, tint, width
from roadsigns import BLACK, BLUE, RED, WHITE, at, board, bolts, bus

CREAM = '#ece4cd'


def item(name, w, h, vw, vh, body, seed, rivets=(), after=None, **kw):
    @region(name, w, h)
    def draw(w, h):
        im = svg(body() if callable(body) else body, vw, vh, w, h)
        if after:
            im = after(im, seed)
        im = age(im, seed, **kw)
        return bolts(im, seed, rivets) if rivets else im
    return draw


# ------------------------------------------------------------------ on the pavement

item('phonebox-sign', 288, 62, 288, 62, lambda: f'<rect width="288" height="62" fill="#1a1a1a"/><rect x="3" y="3" width="282" height="56" rx="2" fill="{CREAM}"/>'
     + text('humanist', 'TELEPHONE', 144, 44, size_for('humanist', 'TELEPHONE', 236, 0.09), '#141414', 0.09, 1, 'c'), 201, dirt=0.32, edge=0.5, streak=0.35)


def tiles(numbers, x, y, w, h, cols, gap=2.0, fill=RED, ink=WHITE):
    out = ''
    for i, n in enumerate(numbers):
        cx, cy = x + (i % cols) * (w + gap), y + (i // cols) * (h + gap)
        night = n.startswith('N')
        out += f'<rect x="{cx}" y="{cy}" width="{w}" height="{h}" rx="1" fill="{"#1a2350" if night else fill}"/>' + text('road', n, cx + w / 2, cy + h * 0.74, h * 0.72, ink, 0, 1, 'c')
    return out


def flag():
    b = f'<rect width="100" height="126" rx="3" fill="{WHITE}"/><path d="M0 3 Q0 0 3 0 H97 Q100 0 100 3 V58 H0 Z" fill="#c01820"/>'
    b += at(bus(WHITE, '#c01820'), 25, 4, 50) + f'<rect y="58" width="100" height="14" fill="{BLACK}"/>'
    b += text('humanist', 'Bus stop', 6, 68.6, 10.4, WHITE) + text('humanist', 'G', 94, 68.6, 10.4, '#f2c21a', 0, 1, 'r')
    b += text('humanist', 'Soho', 6, 84.5, 13.6, BLACK) + text('humanist', 'towards Aldwych', 6, 93, 6.6, '#3a3a3a')
    b += tiles(['7', '22', '61', '94', '138', 'N7', 'N22', 'N94'], 6, 97.5, 20.4, 11.2, 4)
    return b


item('busstop-flag', 144, 182, 100, 126, flag, 202, dirt=0.28, streak=0.4)


def timetable():
    r = np.random.default_rng(7)
    b = f'<rect width="100" height="158" fill="#33363a"/><rect x="3" y="3" width="94" height="152" fill="#f1efe8"/><rect x="3" y="3" width="94" height="14" fill="#c01820"/>'
    b += text('humanist', 'Buses from Soho', 7, 12.8, 7.6, WHITE) + text('humanist', 'G', 93, 12.8, 7.6, '#f2c21a', 0, 1, 'r')
    y = 21
    for route, place, colour in (('7', 'Holborn - Paddington', '#c01820'), ('22', 'Aldwych - Fulham', '#c01820'), ('N94', 'Piccadilly - Acton', '#1a2350')):
        b += f'<rect x="6" y="{y}" width="13" height="8" rx="1" fill="{colour}"/>' + text('road', route, 12.5, y + 6, 5.4, WHITE, 0, 1, 'c') + text('humanist', place, 22, y + 5.8, 4.6, BLACK)
        b += f'<path d="M6 {y + 10.4} H94" stroke="{BLACK}" stroke-width="0.4"/>'
        for col, (head, n) in enumerate((('Mon - Fri', 9), ('Saturday', 6), ('Sunday', 5))):
            x = 6 + (0, 42, 69)[col]
            b += text('humanist', head, x, y + 14.4, 3.1, BLACK)
            for row in range(9):
                minutes = sorted(r.choice(60, n - 2, replace=False))
                line = f'{(5 + row * 2) % 24:02d}  ' + ' '.join(f'{m:02d}' for m in minutes)
                b += text('grotreg', line, x, y + 18 + row * 2.35, 1.95, '#2c2c2c')
        y += 44
    return b


item('busstop-panel', 128, 202, 100, 158, timetable, 203, dirt=0.24, edge=0.4, streak=0.3)


def machine():
    b = '<linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#25282b"/><stop offset="0.12" stop-color="#4a4f53"/><stop offset="0.9" stop-color="#3b4044"/><stop offset="1" stop-color="#202326"/></linearGradient>'
    b += '<rect width="100" height="170" rx="4" fill="url(#g)"/>' + f'<rect x="8" y="6" width="84" height="25" rx="2" fill="{BLUE}"/>' + text('roadheavy', 'P', 21, 26, 23, WHITE, 0, 1, 'c') + text('road', 'Pay here', 33, 23.5, 12.6, WHITE)
    b += '<rect x="13" y="37" width="74" height="34" rx="2" fill="#101214"/><rect x="17" y="40.5" width="66" height="27" fill="#8fa38a"/>'
    b += para('type', ['WELCOME', 'INSERT CARD', '09:41'], 20, 48, 6.4, '#1c2a1e', 1.35)
    for r in range(4):
        for c in range(3):
            b += f'<rect x="{15 + c * 11}" y="{78 + r * 9.4}" width="9" height="7.4" rx="1.4" fill="#b9bab6"/>' + text('road', '123456789C0#'[r * 3 + c], 19.5 + c * 11, 83.8 + r * 9.4, 5.6, BLACK, 0, 1, 'c')
    b += f'<circle cx="71" cy="85" r="7" fill="#1e7a44"/><circle cx="71" cy="102" r="7" fill="#a8201f"/><rect x="55" y="112.5" width="32" height="4.4" rx="1.6" fill="#0b0c0d"/>'
    b += f'<rect x="13" y="121" width="74" height="24" rx="2" fill="{WHITE}"/>' + para('road', ['Tariff', 'Up to 1 hour    £7.40', 'Up to 2 hours  £14.80'], 17, 128, 5.4, BLACK, 1.32)
    b += '<rect x="24" y="150" width="52" height="13" rx="2" fill="#0a0b0c"/><rect x="24" y="150" width="52" height="3" fill="#6b7074"/>'
    return b


item('parking-machine', 120, 204, 100, 170, machine, 204, dirt=0.35, scratch=1.2, chips=0.1)


def collection():
    b = f'<rect width="100" height="122" rx="2" fill="#a01c20"/><rect x="5" y="5" width="90" height="112" rx="1.5" fill="#f0ede2"/>'
    b += text('humanist', 'Collection times', 50, 17, 9, BLACK, 0, 1, 'c') + f'<rect x="10" y="21" width="80" height="0.8" fill="{BLACK}"/>'
    for i, (d, t) in enumerate((('Monday to Friday', ''), ('9.00 am', '5.30 pm'), ('Saturday', '12.00 noon'), ('Sunday', 'none'))):
        y = 33 + i * 11.6
        b += text('road', d, 11, y, 7.4, BLACK) + (text('road', t, 89, y, 7.4, BLACK, 0, 1, 'r') if t else '')
    b += f'<rect x="10" y="74" width="80" height="0.8" fill="{BLACK}"/>' + para('grotreg', ['A later collection is made from the', 'sorting office in Rathbone Yard at 6.45 pm.', 'Please do not post cash.'], 11, 82, 4.0, '#2b2b2b', 1.45)
    b += f'<rect x="28" y="98" width="44" height="14" rx="1" fill="{BLACK}"/>' + text('roadheavy', 'FRI', 50, 109, 11.5, WHITE, 0.05, 1, 'c')
    return b


item('pillarbox-plate', 116, 142, 100, 122, collection, 205, dirt=0.3, edge=0.45, streak=0.35)
item('tube-sign', 336, 60, 336, 60, lambda: '<rect width="336" height="60" fill="#d8d6cc"/><rect x="2.5" y="2.5" width="331" height="55" fill="#17246b"/>'
     + text('johnston', 'UNDERGROUND', 168, 43.4, size_for('johnston', 'UNDERGROUND', 292, 0.06), '#f2f1ea', 0.06, 1, 'c'), 206, dirt=0.22, edge=0.35)


def bin_front():
    b = '<linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#101212"/><stop offset="0.2" stop-color="#34383a"/><stop offset="0.55" stop-color="#1d2021"/><stop offset="1" stop-color="#0c0d0d"/></linearGradient>'
    b += '<path d="M4 14 Q50 -6 96 14 V150 H4 Z" fill="url(#g)"/><path d="M4 20 Q50 2 96 20" fill="none" stroke="#b08a3a" stroke-width="1.6"/>'
    b += '<rect x="17" y="30" width="66" height="25" rx="5" fill="#020202"/><rect x="17" y="30" width="66" height="25" rx="5" fill="none" stroke="#4a4e50" stroke-width="1.6"/>'
    b += text('roman', 'LITTER', 50, 76, size_for('roman', 'LITTER', 58, 0.08), '#c39a45', 0.08, 1, 'c')
    b += '<rect x="13" y="86" width="74" height="56" rx="2" fill="none" stroke="#b08a3a" stroke-width="1.2"/>'
    b += '<ellipse cx="50" cy="114" rx="27" ry="17" fill="none" stroke="#b08a3a" stroke-width="1.4"/><rect x="4" y="147" width="92" height="4" fill="#3c4042"/>'
    b += text('roman', 'SOHO', 50, 119.4, size_for('roman', 'SOHO', 36, 0.08), '#c39a45', 0.08, 1, 'c')
    return b


item('litter-bin', 120, 182, 100, 152, bin_front, 207, dirt=0.4, scratch=1.4, chips=0.12, edge=0.3)


def rank():
    cab = ('<path d="M3 34 V24 Q3 20 8 19.5 L15 18 L20 7.5 Q21.5 4.5 25 4.5 H50 Q54 4.5 55.5 8 L59 17 L68 19.5 Q72 20.5 72 25 V34 H64 A7 7 0 0 0 50 34 H25 A7 7 0 0 0 11 34 Z" fill="#17181a"/>'
           '<path d="M23.4 9.4 H34 V17.5 H19.6 Z M37 9.4 H49 Q51 9.4 52 12 L54 17.5 H37 Z" fill="#f0efe9"/><circle cx="18" cy="34.5" r="5.2" fill="#17181a"/><circle cx="57" cy="34.5" r="5.2" fill="#17181a"/><circle cx="18" cy="34.5" r="2.2" fill="#f0efe9"/><circle cx="57" cy="34.5" r="2.2" fill="#f0efe9"/><rect x="31" y="0.8" width="12" height="4" rx="1" fill="#e08a1a"/>')
    return board(160, 88, WHITE, f'<g transform="translate(12 16) scale(0.8)">{cab}</g>' + text('roadheavy', 'TAXIS', 78, 43, 25, BLACK, 0.01) + f'<rect x="10" y="55" width="140" height="1.1" fill="{BLACK}"/>'
                 + text('road', 'Rank for 5 taxis   At any time', 80, 72.5, 9.8, BLACK, 0, 1, 'c'), BLACK, 3, 1.4)


item('taxi-rank', 188, 104, 160, 88, rank, 208, rivets=((0.5, 0.04), (0.5, 0.96)))


# ------------------------------------------------------------------ on the wall

def alarm():
    b = '<linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f4f1e6"/><stop offset="1" stop-color="#d2cdbc"/></linearGradient>'
    b += '<path d="M8 6 Q8 2 13 2 H87 Q92 2 92 6 L98 92 Q98 97 92 98 L72 112 H28 L8 98 Q2 97 2 92 Z" fill="url(#g)"/><path d="M28 112 H72 L66 124 Q64 127 60 127 H40 Q36 127 34 124 Z" fill="#2160b8"/><path d="M34 114 H66 L63 119 H37 Z" fill="#6da2e6"/>'
    b += f'<path d="M50 16 L76 25 V46 Q76 66 50 77 Q24 66 24 46 V25 Z" fill="#b3201f"/>' + text('grotblack', 'S', 50, 57, 36, '#f4f1e6', 0, 1, 'c') + text('grotblack', 'SENTINEL', 50, 91, 12.6, '#1b1c1e', 0.02, 1, 'c')
    return b


item('alarm-box', 76, 97, 100, 128, alarm, 211, dirt=0.4, streak=0.5, edge=0.4)


def intercom():
    b = '<rect width="60" height="124" rx="3" fill="#9a9b99"/>' + ''.join(f'<rect x="{9 + c * 5.2}" y="{9 + r * 4.4}" width="3.4" height="1.8" rx="0.9" fill="#1b1b1b"/>' for r in range(5) for c in range(8))
    for i, n in enumerate(('5  Studio Fenn', '4  Marrable', '3  Kite Films', '2  R. Okafor', '1  Reception')):
        y = 37 + i * 15.4
        b += f'<rect x="7" y="{y}" width="34" height="10" rx="1" fill="#efe9d2"/>' + text('type', n, 9, y + 6.6, 3.9, '#1c1c1c') + f'<circle cx="49" cy="{y + 5}" r="4.4" fill="#2b2c2d"/><circle cx="49" cy="{y + 5}" r="3.4" fill="#c4c5c2"/>'
    return b + '<circle cx="5" cy="5" r="1.6" fill="#4b4b4a"/><circle cx="55" cy="5" r="1.6" fill="#4b4b4a"/><circle cx="5" cy="119" r="1.6" fill="#4b4b4a"/><circle cx="55" cy="119" r="1.6" fill="#4b4b4a"/>'


def brushed(im, seed):
    n = noise(im.shape[:2], 60, seed, 5, (0.04, 1.4))
    out = im.copy()
    out[..., :3] = np.clip(out[..., :3] * (1 + 0.07 * n)[..., None], 0, 1)
    return out


item('intercom', 60, 124, 60, 124, intercom, 212, after=brushed, dirt=0.3, edge=0.4)


def letters():
    b = '<linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e2bf72"/><stop offset="0.35" stop-color="#b98e3e"/><stop offset="0.7" stop-color="#8d6726"/><stop offset="1" stop-color="#c79d4e"/></linearGradient>'
    b += '<rect width="140" height="52" rx="6" fill="url(#g)"/><rect x="3.5" y="3.5" width="133" height="45" rx="4" fill="none" stroke="#5f4516" stroke-width="1.4"/><rect x="17" y="12" width="106" height="28" rx="2.5" fill="#6f5220"/><rect x="18" y="12" width="104" height="25.5" rx="2" fill="url(#g)"/>'
    return b + text('roman', 'LETTERS', 70, 30.4, size_for('roman', 'LETTERS', 66, 0.12), '#33240a', 0.12, 1, 'c') + '<circle cx="10" cy="26" r="2.4" fill="#5f4516"/><circle cx="130" cy="26" r="2.4" fill="#5f4516"/>'


item('letterbox', 124, 46, 140, 52, letters, 213, after=brushed, dirt=0.35, edge=0.5, scratch=0.6)


def notice():
    b = f'<rect width="100" height="141" fill="#f3f1e9"/><rect x="0" width="100" height="17" fill="#f0c72e"/>' + text('grotblack', 'PLANNING NOTICE', 50, 11.6, size_for('grotblack', 'PLANNING NOTICE', 86), BLACK, 0, 1, 'c')
    lines = ['Town and Country Planning', 'Notice of application', '', 'Take notice that an application has been made', 'for the following at the address below:', '']
    b += para('grot', lines[:2], 7, 25.5, 5.4, BLACK, 1.35) + para('grotreg', lines[3:5], 7, 40, 3.6, '#222', 1.4)
    b += f'<rect x="7" y="48" width="86" height="26" fill="none" stroke="{BLACK}" stroke-width="0.6"/>' + para('type', ['Change of use of basement from', 'cobbler to cocktail bar. New', 'extract duct to rear. Retention', 'of one (1) neon flamingo.'], 10, 54, 3.9, BLACK, 1.42)
    body = ['Anyone wishing to comment should write within 21 days', 'of the date of this notice, giving the reference number.', 'Letters are open to public inspection. Drawings may be', 'viewed at the One Stop Desk between 9 am and 5 pm.', '', 'Ref 26/04417/FULL', 'Officer: M. Threlfall']
    b += para('grotreg', body, 7, 82, 3.35, '#222', 1.5) + f'<path d="M58 120 q6 -9 9 0 t9 -2 t8 1 q3 -6 6 0" fill="none" stroke="#1d2c7a" stroke-width="0.9"/>' + text('grotreg', 'Head of Development Control', 7, 133, 3.3, '#222')
    return b


@region('notice', 100, 141)
def draw_notice(w, h):
    im = flypost(svg(notice(), 100, 141, w, h), 214, wrinkle=0.7, torn=0.0, grime=0.3)
    # Cable ties and the shine of a plastic sleeve.
    sheen = smooth(0.4, 1.6, noise(im.shape[:2], 260, 215, 3, (3, 1)))
    im = tint(im, '#ffffff', sheen * 0.22)
    return over(im, svg('<path d="M50 0 V6 M50 135 V141" stroke="#1a1a1a" stroke-width="3"/>', 100, 141, w, h))


# ------------------------------------------------------------------ chalk and menus

def chalk(im, seed, tooth=0.6):
    """Turns flat lettering into chalk: broken by the grain of the board, dusty round the edges."""
    h, w = im.shape[:2]
    g = noise((h, w), 5, seed, 2) * 0.7 + noise((h, w), 36, seed + 1, 3) * 0.6
    keep = smooth(-1.1, 0.2, g + 0.55 - tooth * 0.5)
    out = im.copy()
    dust = ndi.gaussian_filter(im[..., 3], 9) * 0.09
    out[..., 3] = np.clip(im[..., 3] * keep + dust, 0, 1)
    out[..., :3] = np.where(im[..., 3:] > 0.02, im[..., :3], 0.85)
    return out


def slate(w, h, seed, frame='#5d3b22'):
    """A blackboard with old chalk wiped into it, in a wooden frame."""
    im = flat(w, h, '#1d1f1f')
    H, W = im.shape[:2]
    a = noise((H, W), H * 0.35, seed, 4, (0.5, 1.6))
    im = tint(im, '#8d908c', 0.05 + 0.10 * smooth(-0.4, 1.8, a) + 0.06 * smooth(0.4, 1.8, noise((H, W), H * 0.1, seed + 1, 3, (0.3, 2))))
    if frame:
        t = int(0.045 * W)
        yy, xx = np.mgrid[0:H, 0:W]
        edge = (xx < t) | (xx >= W - t) | (yy < t) | (yy >= H - t)
        wood = np.where((xx < t) | (xx >= W - t), noise((H, W), 60, seed + 2, 4, (6, 0.25)), noise((H, W), 60, seed + 3, 4, (0.25, 6)))
        col = rgb(frame) * (1 + 0.22 * wood[..., None])
        im[..., :3] = np.where(edge[..., None], np.clip(col, 0, 1), im[..., :3])
        inner = (np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) - t)
        im[..., :3] *= np.where((inner >= 0) & (inner < 14), 0.55 + 0.45 * inner / 14, 1)[..., None]
    return im


def chalk_board(name, w, h, body, seed, frame='#5d3b22'):
    @region(name, w, h)
    def draw(w, h):
        im = over(slate(w, h, seed, frame), chalk(svg(body(), 100, 150, w, h), seed + 4))
        return age(im, seed + 9, dirt=0.18, streak=0.35, edge=0.2, fade=0.02)
    return draw


CW, CY, CP = '#f1eee4', '#f3d36a', '#f0a3a0'


def menu_one():
    b = text('chalk', 'Pie & Pint', 50, 24, size_for('chalk', 'Pie & Pint', 78), CW, 0, 1, 'c') + text('scrawl', 'every monday', 50, 34, 9.5, CY, 0.02, 1, 'c')
    b += f'<path d="M12 39 q19 -4 38 0 t38 0" fill="none" stroke="{CW}" stroke-width="1"/>'
    # A pie with steam coming off it.
    b += f'<path d="M25 72 L30 84 Q50 89 70 84 L75 72 Z" fill="none" stroke="{CW}" stroke-width="1.5"/><path d="M22 72 Q50 78 78 72 Q80 68 76 66 Q50 48 24 66 Q20 68 22 72 Z" fill="none" stroke="{CW}" stroke-width="1.5"/>'
    b += f'<path d="M30 68 q3 -4 6 0 t6 0 t6 0 t6 0 t6 0 t6 0" fill="none" stroke="{CY}" stroke-width="1.1"/><path d="M42 55 q-4 -5 0 -9 M51 53 q-4 -5 0 -9 M60 55 q-4 -5 0 -9" fill="none" stroke="{CW}" stroke-width="1.1" stroke-linecap="round"/>'
    for i, (a, p) in enumerate((('Steak & ale', '14.5'), ('Chicken & leek', '13.5'), ('Butter bean', '12'))):
        b += text('hand', a, 12, 103 + i * 12.5, 12, CW) + text('hand', p, 88, 103 + i * 12.5, 12, CY, 0, 1, 'r')
    return b + text('scrawl', 'mash & gravy, obviously', 50, 141, 7.8, CP, 0.01, 1, 'c')


def menu_two():
    b = text('marker', 'the good', 50, 21, size_for('marker', 'the good', 60), CW, 0, 1, 'c') + text('marker', 'COFFEE', 50, 40, size_for('marker', 'COFFEE', 76), CY, 0.02, 1, 'c')
    b += f'<path d="M30 54 H66 V70 Q66 86 48 86 Q30 86 30 70 Z M66 58 Q78 57 77 67 Q76 76 65 75" fill="none" stroke="{CW}" stroke-width="1.8"/><path d="M22 90 H74" stroke="{CW}" stroke-width="1.8" stroke-linecap="round"/><path d="M48 62 q-7 -6 -7 1 q0 5 7 9 q7 -4 7 -9 q0 -7 -7 -1 Z" fill="{CP}"/>'
    b += text('scrawl', 'too wet to walk.', 50, 108, 11.5, CW, 0, 1, 'c') + text('scrawl', 'come in & drip', 50, 120.5, 11.5, CW, 0, 1, 'c') + text('scrawl', 'on our floor', 50, 133, 11.5, CW, 0, 1, 'c')
    return b + f'<path d="M20 140 H72 M66 135.5 L73 140 L66 144.5" fill="none" stroke="{CY}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'


chalk_board('menu-1', 156, 234, menu_one, 221)
chalk_board('menu-2', 156, 234, menu_two, 225, '#23272a')


def carte():
    b = '<rect width="100" height="141" fill="#f4eedd"/><rect x="4" y="4" width="92" height="133" fill="none" stroke="#6d1f26" stroke-width="0.8"/><rect x="5.6" y="5.6" width="88.8" height="129.8" fill="none" stroke="#6d1f26" stroke-width="0.3"/>'
    b += text('didone', 'Trattoria Lucia', 50, 19, size_for('didone', 'Trattoria Lucia', 62), '#6d1f26', 0, 1, 'c') + text('garamond', 'dal 1967', 50, 25, 4.6, '#444', 0.05, 1, 'c')
    y = 34
    for head, rows in (('Antipasti', (('Burrata, peaches, basil', '11'), ('Fritto misto, lemon', '13'), ('Vitello tonnato', '14'))), ('Primi', (('Bucatini all’amatriciana', '16'), ('Pappardelle, hare ragù', '19'), ('Risotto alla milanese', '17'), ('Vongole', '21'))),
                       ('Secondi', (('Saltimbocca alla romana', '26'), ('Whole sea bream, fennel', '28'), ('Bistecca, for two', '74')))):
        b += text('garamond', head.upper(), 50, y, 5.2, '#6d1f26', 0.2, 1, 'c')
        for i, (a, p) in enumerate(rows):
            yy = y + 6.4 + i * 5.9
            b += text('garamond', a, 13, yy, 4.9, '#25211c') + text('garamond', p, 87, yy, 4.9, '#25211c', 0, 1, 'r')
            x0, x1 = 15 + width('garamond', a, 4.9), 85 - width('garamond', p, 4.9)
            b += f'<path d="M{x0:.1f} {yy} H{x1:.1f}" stroke="#7a7265" stroke-width="0.4" stroke-dasharray="0.4 1.2"/>'
        y += 6.4 + len(rows) * 5.9 + 5.4
    return b + text('garamond', 'Service is not included, but it is noticed.', 50, 131, 3.9, '#444', 0.02, 1, 'c')


@region('menu-3', 156, 220)
def draw_carte(w, h):
    """In a brass case on the wall with a lamp at the top."""
    im = svg(carte(), 100, 141, w, h)
    H, W = im.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    light = 0.62 + 0.52 * np.exp(-((xx / W - 0.5) / 0.55) ** 2 - ((yy / H) / 0.62) ** 2)
    im[..., :3] = np.clip(im[..., :3] * light[..., None] * np.array([1.03, 0.99, 0.90]), 0, 1)
    im = grain(im, 0.012, 3)
    d = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) / W
    brass = np.array([0.66, 0.50, 0.25]) * (0.75 + 0.5 * np.abs(np.sin(d * 160)))[..., None] * (1 + 0.06 * noise((H, W), 50, 4, 3))[..., None]
    im[..., :3] = np.where((d < 0.03)[..., None], np.clip(brass, 0, 1), im[..., :3] * smooth(0.02, 0.055, d)[..., None] ** 0.35)
    return im


# ------------------------------------------------------------------ estate agents

def estate(name, w, h, body, seed, slip=None):
    @region(name, w, h)
    def draw(w, h):
        im = svg(body(), 100, 134, w, h)
        if slip:
            word, colour, turn = slip
            s = svg(f'<g transform="rotate({turn} 50 97)"><rect x="-6" y="84" width="112" height="25" fill="{colour}"/>' + text('grotblack', word, 50, 104.4, size_for('grotblack', word, 78, 0, 17), WHITE, 0, 1, 'c') + '</g>', 100, 134, w, h)
            shadow = s.copy()
            shadow[..., :3] = 0
            shadow[..., 3] = ndi.shift(ndi.gaussian_filter(s[..., 3], 5), (6, 3)) * 0.5 * im[..., 3]
            im = over(over(im, shadow), s)
        return age(im, seed, dirt=0.3, streak=0.45, edge=0.25, fade=0.12)
    return draw


estate('estate-1', 148, 198, lambda: f'<rect width="100" height="134" fill="#123a30"/><rect x="4" y="4" width="92" height="126" fill="none" stroke="#c7a55b" stroke-width="0.9"/>' + text('didone', 'TO LET', 50, 38, size_for('didone', 'TO LET', 76), '#f0e9d6', 0, 1, 'c')
       + text('garamond', 'Shop & basement', 50, 52, 8.6, '#f0e9d6', 0.01, 1, 'c') + text('garamond', '1,140 sq ft', 50, 61.5, 8.6, '#f0e9d6', 0.01, 1, 'c') + '<path d="M36 71 H64" stroke="#c7a55b" stroke-width="0.8"/>'
       + text('roman', 'HARGREAVE', 50, 89, size_for('roman', 'HARGREAVE', 72, 0.06), '#c7a55b', 0.06, 1, 'c') + text('roman', '& LOFT', 50, 101, 11.4, '#c7a55b', 0.06, 1, 'c') + text('garamond', 'Chartered Surveyors  ·  Mount Row', 50, 116, 5.4, '#f0e9d6', 0.02, 1, 'c'), 231)
estate('estate-2', 148, 198, lambda: f'<rect width="100" height="134" fill="#efede6"/><rect width="100" height="50" fill="#d9482b"/>' + text('jostbold', 'For Sale', 50, 34, size_for('jostbold', 'For Sale', 78), WHITE, -0.01, 1, 'c')
       + text('jostbold', 'pellman', 50, 71, 22, '#1c1c1c', -0.02, 1, 'c') + text('jost', 'quine', 50, 127, 11, '#1c1c1c', 0.02, 1, 'c'), 232, ('SOLD', '#1c1c1c', -7))
estate('estate-3', 148, 198, lambda: f'<rect width="100" height="134" fill="#17264e"/><circle cx="50" cy="30" r="19" fill="none" stroke="#e9c94a" stroke-width="2"/>' + text('fatface', 'M', 50, 38.5, 25, '#e9c94a', 0, 1, 'c') + text('grot', 'MOUNTJOY', 50, 63, size_for('grot', 'MOUNTJOY', 78, 0.04), WHITE, 0.04, 1, 'c')
       + text('grotreg', 'Residential Lettings', 50, 73, 7.4, WHITE, 0, 1, 'c') + f'<rect y="82" width="100" height="30" fill="#e9c94a"/>' + text('grotblack', 'TO LET', 50, 104.5, size_for('grotblack', 'TO LET', 74), '#17264e', 0, 1, 'c') + text('grot', 'Second-floor flat', 50, 124.5, 7.4, WHITE, 0, 1, 'c'), 233)


# ------------------------------------------------------------------ stickers and tags

@region('sticker-1', 84, 84)
def draw_sticker(w, h):
    b = '<circle cx="50" cy="50" r="48" fill="#f4f1e6"/><circle cx="50" cy="50" r="45" fill="#e2562b"/>' + arc_text('grotblack', 'MIND THE', 50, 50, 31, 12.5, '#f4f1e6', -90, 0.06) + arc_text('grotblack', 'PIGEON', 50, 50, 40, 12.5, '#f4f1e6', 90, 0.08, True)
    b += '<path d="M31 56 Q33 46 45 45 Q50 36 58 36 Q64 36 66 41 L71 43.5 L65.5 45 Q66 57 54 61 L52.5 69 H50 L51 61.5 H47 L45.5 69 H43 L44 60.5 L25 64 Z" fill="#f4f1e6"/><circle cx="60.5" cy="41.5" r="1.5" fill="#e2562b"/>'
    im = svg(b, 100, 100, w, h)
    return age(flypost(im, 241, wrinkle=0.5, torn=0.0, grime=0.2), 242, dirt=0.3, scratch=1.0)


def spray(mask, seed, drips=6, soft=5.0):
    """Paint from a can: a soft edge, a mist of specks and runs where the hand slowed down."""
    h, w = mask.shape
    r = np.random.default_rng(seed)
    core = smooth(0.30, 0.62, ndi.gaussian_filter(mask, soft))
    mist = ndi.gaussian_filter(mask, soft * 4.5) * 0.9
    specks = (r.random((h, w)) < mist * 0.10).astype(np.float32)
    out = np.maximum(core, ndi.gaussian_filter(specks, 0.9) * 1.6)
    out = np.maximum(out, mist * 0.16)
    ys, xs = np.nonzero(core > 0.9)
    for _ in range(drips):
        i = r.integers(len(ys))
        x, y, n, t = xs[i], ys[i], int(r.uniform(0.10, 0.42) * h), r.uniform(2.2, 4.2)
        yy, xx = np.mgrid[y:min(h, y + n), max(0, x - 12):min(w, x + 13)]
        fall = (yy - y) / n
        line = smooth(t + 1, t - 1, np.abs(xx - x - np.sin(yy * 0.02) * 1.5) * (1 + 0.35 * fall)) * (1 - 0.35 * fall)
        out[y:y + yy.shape[0], max(0, x - 12):max(0, x - 12) + yy.shape[1]] = np.maximum(out[y:y + yy.shape[0], max(0, x - 12):max(0, x - 12) + yy.shape[1]], line)
    return np.clip(out, 0, 1)


def wobble(mask, seed, much=6.0, cell=150):
    """Bends lettering so that no two letters match."""
    h, w = mask.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return ndi.map_coordinates(mask, [yy + noise((h, w), cell, seed, 2) * much, xx + noise((h, w), cell, seed + 1, 2) * much], order=1)


def tag(name, w, h, body, colour, seed, drips=5, much=7.0, soft=4.0):
    @region(name, w, h)
    def draw(w, h):
        mask = wobble(svg(body(), 200, 200 * h / w, w, h)[..., 3], seed, much)
        im = np.empty(mask.shape + (4,), np.float32)
        im[..., :3] = rgb(colour) * (1 + 0.05 * noise(mask.shape, 80, seed + 2, 3))[..., None]
        im[..., 3] = spray(mask, seed + 3, drips, soft) * 0.96
        return np.clip(im, 0, 1)
    return draw


def stroke(d, w):
    return f'<path d="{d}" fill="none" stroke="#000" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'


# Four hands: a one-line tag, a marker scrawl, a chrome throw-up and a crown.
tag('graffiti-1', 232, 124, lambda: stroke('M22 70 L30 24 M31 42 L58 22 M32 44 L60 72 M96 27 C70 20 62 66 88 66 C98 66 102 60 104 54 M68 45 L98 41 M132 27 C112 22 106 42 122 47 C138 52 130 74 106 66 M164 25 C140 24 138 72 160 69 C182 66 184 28 162 25', 5.2)
    + stroke('M12 84 C60 72 130 92 190 78 L178 72', 3.6) + stroke('M184 18 L186 30 M178 22 L192 26', 2.6), '#17181b', 251, 6)
tag('graffiti-2', 232, 100, lambda: f'<g transform="rotate(-6 100 45)">{text("tag", "mudlark", 100, 58, size_for("tag", "mudlark", 168), "#000", 0.01, 1, "c")}</g>' + stroke('M28 74 C70 62 130 76 178 58', 3), '#b7233a', 252, 4, 5, 2.6)


@region('graffiti-3', 264, 136)
def throwup(w, h):
    """Fat chrome letters with a black outline, done in two minutes with one eye on the road."""
    shapes = ['M30 84 C12 86 8 62 18 44 C26 28 44 22 52 30 C60 38 50 46 44 46 C58 46 64 60 54 72 C48 80 40 84 30 84 Z', 'M64 82 C52 80 56 40 62 30 C68 22 80 24 80 34 C80 44 76 52 76 60 C86 56 96 60 94 72 C92 84 76 86 64 82 Z',
              'M100 80 C88 74 92 36 104 28 C118 18 136 28 132 40 C130 48 120 46 120 50 C132 48 136 60 130 68 C136 72 132 84 122 84 C114 84 108 84 100 80 Z', 'M142 82 C130 78 134 40 144 30 C152 20 162 28 160 38 L158 46 C166 40 178 44 178 54 C188 60 184 82 172 82 C164 82 166 74 164 70 C162 82 152 86 142 82 Z']
    body = ''.join(f'<path d="{d}" fill="#000"/>' for d in shapes)
    fill = wobble(svg(body, 194, 100, w, h)[..., 3], 253, 6)
    lines = svg(''.join(stroke(d, 4.6) for d in shapes) + stroke('M34 60 q6 -4 10 0', 3) + stroke('M112 60 q5 -3 8 1', 3), 194, 100, w, h)[..., 3]
    lines = wobble(lines, 253, 6)
    H, W = fill.shape
    chrome = np.ones((H, W, 4), np.float32)
    t = np.linspace(0, 1, H)[:, None] + 0.05 * noise((H, W), 200, 254, 3)
    chrome[..., :3] = (0.60 + 0.20 * np.cos(t * 9) + 0.05 * noise((H, W), 30, 255, 3))[..., None] * np.array([0.97, 1.0, 1.04])
    chrome[..., 3] = spray(ndi.maximum_filter(fill, 9), 256, 3, 6) * 0.92
    ink = np.zeros((H, W, 4), np.float32)
    ink[..., :3] = rgb('#14151a')
    ink[..., 3] = spray(lines, 257, 5, 3.6)
    return np.clip(over(chrome, ink), 0, 1)


tag('graffiti-4', 200, 124, lambda: stroke('M30 60 L38 30 L52 48 L66 22 L80 48 L96 28 L98 60 Z', 4.6) + stroke('M36 74 C40 66 48 66 50 74 L48 92 M62 72 L58 94 M62 72 C78 66 78 84 60 82 M96 70 L84 92 M90 70 L104 90 M118 68 L114 92 L128 92 M146 68 C130 70 134 82 144 82 C154 84 148 96 132 92', 4.4)
    + stroke('M160 40 L172 28 M160 28 L172 40', 3.4), '#d9d7cf', 258, 5, 5, 3.6)


# ------------------------------------------------------------------ number plates

def plate_text(reg, x, y, k):
    out, pen = '', 0.0
    for c in reg:
        if c == ' ':
            pen += 22
            continue
        out += f'<path transform="translate({x + (pen + 7) * k:.2f} {y + 7 * k:.2f}) scale({k})" d="{STROKES[c]}" fill="none" stroke="#121212" stroke-width="13.6" stroke-miterlimit="6"/>'
        pen += 61
    return out


def number_plate(name, reg, back, seed, band=False, dirt=0.4):
    """The year numbers here have not been issued, so none of these belongs to a real car."""
    def body():
        k = 0.93 if band else 1.0
        inner = (sum(22 if c == ' ' else 61 for c in reg) - 11) * k
        x = 260 - inner / 2 + (16 if band else 0)
        b = f'<rect width="520" height="111" rx="7" fill="{back}"/><rect x="2.5" y="2.5" width="515" height="106" rx="5" fill="none" stroke="#2a2a28" stroke-width="1.6"/>'
        if band:
            b += '<path d="M3 8 Q3 3 8 3 H46 V108 H8 Q3 108 3 103 Z" fill="#1b3f94"/>' + text('grot', 'UK', 24.5, 98, 22, '#ffffff', 0, 1, 'c')
        return b + plate_text(reg, x, 55.5 - 40 * k, k) + text('grotreg', 'BLACKFRIARS PLATE CO.', 260, 107, 6.2, '#3a3a38', 0.05, 1, 'c')

    @region(name, 212, 46)
    def draw(w, h):
        im = svg(body(), 520, 111, w, h)
        H, W = im.shape[:2]
        low = np.linspace(0, 1, H)[:, None] ** 2
        im = age(im, seed, dirt=dirt, streak=0.2, edge=0.35)
        return tint(im, '#4b4337', dirt * low * (0.45 + 0.3 * noise((H, W), 90, seed + 5, 4)))
    return draw


number_plate('numberplate-1', 'LK38 VBO', '#efeee6', 261)
number_plate('numberplate-2', 'LR83 TGE', '#e9ae12', 262, dirt=0.55)
number_plate('numberplate-3', 'GX39 HDU', '#efeee6', 263, True, 0.3)
number_plate('numberplate-4', 'LC88 WNP', '#e9ae12', 264, True, 0.35)
