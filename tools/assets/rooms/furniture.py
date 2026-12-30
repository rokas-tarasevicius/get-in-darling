"""Parametric furniture, lamps, stock and people for the rooms.

Every piece is drawn in a local frame with z = 0 on the floor (or the shelf, or the ceiling
for hanging things). Things that stand against a wall have the wall at y = 0 and come out
along +y; free things are centred and face +y.
"""
import math

import numpy as np

from kit import (BLACK, BRASS, C, CANDLE, COOL, CREAM, DARKWOOD, GOLD, IRON, NEUTRAL, OAK, PI, PINE, SOFT, STEEL, WALNUT,
                 WARM, WHITE, mix, mul)

BOOKS = [C(x) for x in ('#5a1f1c', '#1f2f4a', '#24402f', '#c9b98f', '#d9cfb4', '#8a6a3a', '#2a2626', '#7a7468', '#a8472c',
                        '#3d5a66', '#b08a3e', '#e4dcc8', '#6a4a5a', '#40382e', '#93a08a', '#c56a3a', '#efe9da', '#7d2f2a')]
LAW = [C(x) for x in ('#7a2a1e', '#8a5a34', '#2a2420', '#5b2018', '#a4805a', '#23352b')]
PACKS = [C(x) for x in ('#c23a2a', '#e0b23a', '#2f6aa0', '#e9e4d8', '#3f8a54', '#d9772c', '#7a3f7a', '#f0ede4', '#1f3f66',
                        '#b9c4c9', '#8c2f3a', '#e6cf8a', '#5fa0b0', '#40302a')]
GLASSES = [C(x) for x in ('#3f6a3a', '#7a4a1c', '#dfe6e0', '#a8642a', '#2a4a34', '#e6d7b0', '#8fb0b8', '#b87a2a')]
SKIN = [C(x) for x in ('#b5866a', '#7d5038', '#c4977c', '#523424', '#a57256')]
HAIR = [C(x) for x in ('#2a1c14', '#14100e', '#6a4526', '#a88a5a', '#4a4542')]


# ---- shelves and what is on them ---------------------------------------------

def books(r, x0, x1, y, z, hmax, pal=BOOKS, fill=.94, sets=.10):
    """A row of spines facing +y at depth y."""
    x = x0
    while x < x1 - .025:
        k = r.rng.random()
        if k > fill:
            w = r.u(.12, .24)
            if x + w < x1:
                if r.rng.random() < .55:
                    zz = z
                    for _ in range(r.rng.randint(2, 5)):
                        t = r.u(.02, .04)
                        r.box('cloth', x + r.u(0, .02), x + w - r.u(0, .03), y - .18, y - r.u(0, .02), zz, zz + t, r.vary(r.pick(pal), .3))
                        zz += t
                else:
                    ornament(r, x + w / 2, y - .1, z, min(hmax * .8, .22))
            x += w
            continue
        n, t, h = 1, r.u(.016, .042), hmax * r.u(.60, .93)
        c = r.vary(r.pick(pal), .3)
        if k < sets:
            n, t, h = r.rng.randint(4, 9), r.u(.03, .045), hmax * r.u(.75, .92)
        for _ in range(n):
            if x + t > x1:
                break
            d = r.u(0, .025)
            r.box('cloth', x, x + t * .95, y - .16, y - d, z, z + h, c)
            if r.rng.random() < .5 or n > 1:
                b = z + h * (.72 if n > 1 else r.u(.5, .8))
                lab = GOLD if n > 1 else mix(c, (.8, .75, .62), .75)
                r.quad('cloth', [(x + .002, y - d + .001, b), (x + t * .93, y - d + .001, b), (x + t * .93, y - d + .001, b + h * .12), (x + .002, y - d + .001, b + h * .12)], lab)
            x += t


def ornament(r, x, y, z, h=.2):
    k = r.rng.randint(0, 4)
    c = r.vary(r.pick([C('#d8d2c4'), C('#35506a'), C('#7a8f7a'), C('#b0653c'), C('#24221f'), C('#c9a250')]), .2)
    if k <= 1:
        r.lathe('ceramic', x, y, [(0, 0), (h * .2, 0), (h * .34, h * .35), (h * .3, h * .6), (h * .12, h * .82), (h * .17, h)], c, 12, z)
    elif k == 2:
        with r.at(x, y, z, rx=8):
            r.box('gloss', -h * .4, h * .4, -.01, .01, 0, h, c)
            r.quad('pic:photo:%d' % r.rng.randint(0, 5), [(h * .32, .012, h * .1), (-h * .32, .012, h * .1), (-h * .32, .012, h * .9), (h * .32, .012, h * .9)], (.9, .9, .9))
    elif k == 3:
        r.box('wood', x - h * .4, x + h * .4, y - .07, y + .07, z, z + h * .5, r.vary(WALNUT))
    else:
        plant(r.at(x, y, z), h * 1.3, 'tuft', c)


def bookcase(r, w=1., h=2.2, d=.28, n=6, col=OAK, mat='wood', pal=BOOKS, fill=.94, sets=.1, z0=.08, stock=books, back=None):
    t = .028
    q = w / 2 - .006        # hidden parts stop short of the outer faces
    r.box(mat, -q, q, .002, .012, .002, h - .01, back or mul(col, .55))
    for s in (-1, 1):
        r.box(mat, s * w / 2, s * (w / 2 - t), 0, d, 0, h, col)
    r.box(mat, -w / 2 - .015, w / 2 + .015, 0, d + .02, h - .04, h, col)
    r.box(mat, -q, q, .002, d - .01, 0, z0, mul(col, .85))
    p = (h - .04 - z0) / n
    for i in range(n):
        z = z0 + p * i
        r.box(mat, -w / 2 + t, w / 2 - t, .01, d - .006, z, z + t * .8, col)
        stock(r, -w / 2 + t + .005, w / 2 - t - .005, d - .03, z + t * .8, p - t, pal, fill, sets)


def bottle(r, x, y, z, h, col, n=9, label=None):
    k = h / .30
    w = .037 * k * r.u(.9, 1.15)
    r.lathe('glass', x, y, [(0, .002), (w, .002), (w, h * .56), (w * .36, h * .74), (w * .32, h * .95), (0, h * .95)], col, n, z)
    if label is not False:
        r.lathe('cloth', x, y, [(w * 1.03, h * .16), (w * 1.03, h * .44)], label or r.vary(r.pick([C('#e9dfc4'), C('#e9dfc4'), C('#1f1d1b'), C('#b98f3e'), C('#8a2a22')]), .2), n, z)
    r.lathe('gloss', x, y, [(w * .38, h * .93), (w * .38, h), (0, h)], r.pick([C('#1c1a18'), C('#b9954a'), C('#7a1f1c'), C('#d8d4c8')]), 7, z)


def bottles(r, x0, x1, y, z, hmax, pal=GLASSES, fill=1., sets=0, rows=1):
    for k in range(rows):
        x = x0 + .045
        while x < x1 - .03:
            if r.rng.random() < fill:
                bottle(r, x, y - .05 - k * .09, z, min(hmax * .93, r.u(.25, .33)), r.vary(r.pick(pal), .2))
            x += r.u(.078, .098)


def products(r, x0, x1, y, z, hmax, pal=PACKS, fill=.95, sets=0):
    """Shop stock: runs of the same packet, tin or bottle."""
    x = x0
    while x < x1 - .05:
        kind, n = r.rng.random(), r.rng.randint(2, 6)
        c, c2 = r.vary(r.pick(pal), .2), r.vary(r.pick(pal), .2)
        w = r.u(.06, .19) if kind < .62 else r.u(.065, .09)
        h = hmax * r.u(.55, .92)
        if kind >= .62:
            h = min(h, w * r.u(1.4, 3.2))
        for _ in range(n):
            if x + w > x1:
                break
            if r.rng.random() < fill:
                if kind < .62:
                    r.box('plastic', x, x + w * .95, y - .22, y, z, z + h, c)
                    f = y + .001
                    a, b = h * .52, h * .84
                    r.quad('plastic', [(x + w * .1, f, z + a), (x + w * .85, f, z + a), (x + w * .85, f, z + b), (x + w * .1, f, z + b)], c2)
                    r.quad('plastic', [(x + w * .2, f, z + h * .12), (x + w * .75, f, z + h * .12), (x + w * .75, f, z + h * .4), (x + w * .2, f, z + h * .4)], mix(c, c2, .5))
                else:
                    q = w * .47
                    r.lathe('plastic', x + w / 2, y - q, [(q, 0), (q, h * .22), (q, h * .24), (q, h * .72), (q, h * .74), (q, h * .9), (q * .5, h), (0, h)], c, 10, z)
                    r.lathe('plastic', x + w / 2, y - q, [(q * 1.02, h * .25), (q * 1.02, h * .7)], c2, 10, z)
            x += w
        x += r.u(.004, .02)


def boxfiles(r, x0, x1, y, z, hmax, pal=None, fill=.95, sets=0):
    pal = pal or [C(x) for x in ('#23262b', '#23262b', '#6a2a26', '#2f4a6a', '#3f5a48', '#8a8478', '#c9b88f')]
    x = x0
    while x < x1 - .07:
        c = r.pick(pal)
        for _ in range(r.rng.randint(1, 6)):
            t, h = r.pick([.072, .075, .05]), min(hmax * .95, .30)
            if x + t > x1:
                break
            if r.rng.random() < fill:
                r.box('plastic', x, x + t * .96, y - .25, y - r.u(0, .02), z, z + h, r.vary(c, .15))
                r.quad('cloth', [(x + t * .14, y + .001, z + h * .5), (x + t * .8, y + .001, z + h * .5), (x + t * .8, y + .001, z + h * .84), (x + t * .14, y + .001, z + h * .84)], r.vary(C('#e8e2d0'), .12))
                r.quad('cloth', [(x + t * .33, y + .001, z + h * .16), (x + t * .62, y + .001, z + h * .16), (x + t * .62, y + .001, z + h * .24), (x + t * .33, y + .001, z + h * .24)], C('#0d0d0d'))
            x += t


def cups(r, x0, x1, y, z, hmax, pal=None, fill=.95, sets=0):
    x = x0 + .05
    while x < x1 - .04:
        c = r.vary(r.pick(pal or [C('#efeae0'), C('#efeae0'), C('#cfd6d2'), C('#6f8a86'), C('#a4553a')]), .1)
        for k in range(r.rng.randint(1, 3)):
            r.lathe('ceramic', x, y - .06, [(.022, 0), (.036, .035), (.04, .068), (.034, .066), (0, .02)], c, 10, z + k * .045)
        x += .095


def folded(r, x0, x1, y, z, hmax, pal=None, fill=1, sets=0):
    x = x0 + .02
    pal = pal or [C(c) for c in ('#1f2a3c', '#d9d2c4', '#6b6f73', '#7a3a2e', '#3f4a3a', '#b9a07a', '#222226', '#8fa0ae')]
    while x < x1 - .26:
        c, zz = r.pick(pal), z
        for _ in range(r.rng.randint(3, 7)):
            t = r.u(.022, .036)
            if zz + t > z + hmax * .95:
                break
            r.rbox('fabric', x + r.u(0, .012), x + .25 - r.u(0, .012), y - .30, y - r.u(0, .02), zz, zz + t, .012, r.vary(c, .12), 0, 2)
            zz += t
        x += .29


def shoe(r, x, y, z, col, rz=0, boot=False):
    with r.at(x, y, z, rz):
        rings = []
        for yy, w, h in ((-.13, .022, .05), (-.115, .034, .085), (-.05, .036, .088), (.0, .036, .066), (.06, .044, .048), (.11, .038, .036), (.14, .015, .022)):
            rings.append([(w * math.cos(a), yy, .012 + max(0, h * (.5 + .5 * math.sin(a)))) for a in np.linspace(0, 2 * PI, 10, endpoint=False)])
        r.loft('leather', rings, col)
        r.box('plastic', -.034, .034, -.13, .12, 0, .012, C('#1a1512'))
        if boot:
            r.lathe('leather', 0, -.08, [(.034, .05), (.036, .19), (.03, .19), (.02, .08)], col, 10, 0, True, (1, 1.3))


def shoes(r, x0, x1, y, z, hmax, pal=None, fill=1, sets=0):
    pal = pal or [C(c) for c in ('#5a2f1a', '#1b1614', '#7a4a26', '#2a1a14', '#9a6a3c', '#3a2a24')]
    x = x0 + .06
    while x < x1 - .12:
        c, b = r.vary(r.pick(pal), .2), r.rng.random() < .25
        for dx in (0, .095):
            shoe(r, x + dx, y - .15, z, c, r.u(-6, 6), b)
        x += .25


# ---- seats and tables ----------------------------------------------------------

def cushion(r, x, y, z, s=.42, col=CREAM, rz=0, rx=-18, mat='fabric'):
    with r.at(x, y, z, rz, rx):
        r.rbox(mat, -s / 2, s / 2, -.05, .05, 0, s, .045, col, .045, 2, .004)


def sofa(r, w=1.9, d=.9, col=C('#6f7469'), mat='fabric', cush=(), seats=2, throw=None, leg=DARKWOOD):
    a = .17
    r.rbox(mat, -w / 2 + .02, w / 2 - .02, .04, d - .02, .11, .36, .04, mul(col, .92))
    r.rbox(mat, -w / 2 + .05, w / 2 - .05, .0, .24, .25, .80, .08, col, .015)
    sw = (w - 2 * a) / seats
    for s in (-1, 1):
        r.rbox(mat, s * w / 2, s * (w / 2 - a), .02, d - .03, .11, .60, .07, col, .012)
    for i in range(seats):
        x = -w / 2 + a + sw * i
        r.rbox(mat, x + .005, x + sw - .005, .20, d + .01, .34, .49, .05, r.vary(col, .05), .025, 3, .004)
        with r.at(x + sw / 2, .27, .46, rx=-10):
            r.rbox(mat, -sw / 2 + .01, sw / 2 - .01, -.07, .09, 0, .40, .06, r.vary(col, .05), .035, 3, .006)
    for i, c in enumerate(cush):
        x = (-w / 2 + a + .22 + i * (w - 2 * a - .44) / max(1, len(cush) - 1)) if len(cush) > 1 else w / 2 - a - .25
        cushion(r, x, .43, .50, r.u(.38, .46), c, r.u(-14, 14))
    if throw:
        x = -w / 2 + a / 2
        P = [[(x + (a / 2 + .02) * math.sin(t) * 1.02 + (.0), .30 + .4 * v + .02 * math.sin(v * 20 + t), .615 - max(0, abs(t) - 1.2) * .32 + .015 * math.cos(v * 14)) for v in np.linspace(0, 1, 16)] for t in np.linspace(-2.3, 2.3, 18)]
        r.sheet('fabric', P, throw)
    for s in (-1, 1):
        for y in (.09, d - .1):
            r.cyl('wood', s * (w / 2 - .1), y, 0, .12, .018, leg, 8, .026)


def armchair(r, col=C('#7a3b2e'), mat='fabric', wing=False, w=.78, cush=None, leg=DARKWOOD):
    d = .8
    h = 1.08 if wing else .82
    r.rbox(mat, -w / 2 + .03, w / 2 - .03, -d / 2 + .05, d / 2 - .02, .16, .36, .04, mul(col, .9))
    with r.at(0, -d / 2 + .13, .26, rx=8):
        r.rbox(mat, -w / 2 + (.06 if wing else .03), w / 2 - (.06 if wing else .03), -.09, .09, 0, h - .26, .08, col, .03)
    for s in (-1, 1):
        r.rbox(mat, s * w / 2, s * (w / 2 - .13), -d / 2 + .08, d / 2 - .03, .16, .58, .06, col, .012)
        if wing:
            with r.at(s * (w / 2 - .07), -d / 2 + .20, .56, rz=s * 14):
                r.rbox(mat, -.04, .04, -.12, .14, 0, h - .60, .04, col)
    r.rbox(mat, -w / 2 + .135, w / 2 - .135, -d / 2 + .16, d / 2, .34, .48, .05, r.vary(col, .05), .025)
    if cush:
        cushion(r, 0, -.12, .48, .38, cush, 8)
    for x in (-1, 1):
        for y in (-1, 1):
            r.cyl('wood', x * (w / 2 - .08), y * (d / 2 - .1), 0, .17, .013, leg, 8, .022)


def chair(r, col=OAK, seat=None, style='slat', mat='wood', h=.88):
    """Dining chair facing +y."""
    for x in (-1, 1):
        r.tube(mat, [(x * .19, .19, 0), (x * .185, .175, .45)], [.013, .017], col)
        r.tube(mat, [(x * .19, -.23, 0), (x * .185, -.19, .45), (x * .175, -.21, .65), (x * .165, -.26, h)], [.013, .017, .015, .013], col)
        r.tube(mat, [(x * .187, .18, .2), (x * .187, -.2, .2)], .008, col)
    if seat:
        r.rbox('leather', -.21, .21, -.2, .21, .43, .49, .025, seat, .012, 2)
    else:
        r.rbox(mat, -.21, .21, -.2, .21, .435, .465, .012, col, 0, 2)
    if style == 'bent':
        for k in (1., .62):
            r.tube(mat, [(.18 * k * math.cos(t), -.20 - .06 * math.sin(t), .46 + (h - .44) * k * math.sin(t)) for t in np.linspace(0, PI, 14)], .012, col)
    elif style == 'slat':
        for i in range(3):
            z = .58 + i * (h - .62) / 2.3
            y = -.205 - .05 * i / 2
            r.box(mat, -.17, .17, y - .008, y + .008, z, z + .055, col)
    else:
        with r.at(0, -.215, .56, rx=8):
            r.rbox('leather' if seat else mat, -.185, .185, -.02, .02, 0, h - .54, .018, seat or col, .008, 2)


def office_chair(r, col=C('#22252a'), back=C('#2e3238')):
    for i in range(5):
        a = i * 2 * PI / 5 + .3
        r.tube('plastic', [(0, 0, .09), (.28 * math.cos(a), .28 * math.sin(a), .06)], .018, IRON)
        r.ball('plastic', .28 * math.cos(a), .28 * math.sin(a), .03, .03, BLACK, 8)
    r.cyl('chrome', 0, 0, .08, .44, .024, STEEL, 8)
    r.rbox('fabric', -.24, .24, -.22, .25, .44, .52, .04, col, .015, 2)
    r.tube('plastic', [(0, -.18, .46), (0, -.27, .55), (0, -.28, .7)], .02, IRON)
    P = [[(x, -.25 - .05 * (1 - (x / .23) ** 2) + .03 * math.sin(v * 3), .58 + .52 * v) for v in np.linspace(0, 1, 8)] for x in np.linspace(-.23, .23, 9)]
    r.sheet('fabric', P, back)
    for s in (-1, 1):
        r.tube('plastic', [(s * .24, -.1, .5), (s * .28, -.05, .68), (s * .28, .15, .69)], .014, IRON)


def bar_stool(r, h=.76, col=C('#5a1f1c'), leg=IRON, mat='leather', back=False):
    r.cyl(mat, 0, 0, h - .07, h, .175, col, 16)
    r.ball(mat, 0, 0, h - .005, .172, col, 16, .18)
    for i in range(4):
        a = PI / 4 + i * PI / 2
        r.tube('gloss', [(.12 * math.cos(a), .12 * math.sin(a), h - .07), (.20 * math.cos(a), .20 * math.sin(a), 0)], .012, leg)
    r.tube('gloss', [(.172 * math.cos(t), .172 * math.sin(t), .24) for t in np.linspace(0, 2 * PI, 17)], .008, leg)
    if back:
        r.tube('gloss', [(.17 * math.cos(t), -.17 * abs(math.sin(t)) - .01, h + .22 * math.sin(t)) for t in np.linspace(0, PI, 12)], .012, leg)


def table(r, w=1.2, d=.7, h=.74, col=OAK, mat='wood', legs='square', t=.035, leg=None):
    r.box(mat, -w / 2, w / 2, -d / 2, d / 2, h - t, h, col)
    lc, lm = leg or mul(col, .85), 'gloss' if leg else mat
    x, y = w / 2 - .05, d / 2 - .05
    if legs == 'pedestal':
        r.lathe('gloss', 0, 0, [(0, 0), (.21, 0), (.2, .02), (.03, .05), (.028, h - t), (.1, h - t)], leg or IRON, 14)
        return
    for sx in (-1, 1):
        for sy in (-1, 1):
            if legs == 'taper':
                r.tube(lm, [(sx * (x + .02), sy * (y + .02), 0), (sx * x, sy * y, h - t)], [.013, .022], lc)
            else:
                r.box(lm, sx * x - .025, sx * x + .025, sy * y - .025, sy * y + .025, 0, h - t, lc)
    if legs == 'square':
        for sy in (-1, 1):
            r.box(lm, -x, x, sy * y - .012, sy * y + .012, h - t - .08, h - t, lc)


def cloth_table(r, R=.45, h=.75, col=WHITE, drop=.42, sq=False, over=None):
    """Table under a cloth with soft folds; sq makes it square."""
    n = 64
    th = np.linspace(0, 2 * PI, n, endpoint=False)

    def rad(t):
        return R / max(abs(math.cos(t)), abs(math.sin(t))) if sq else R
    ph = r.u(0, 6)
    k = 4 if sq else r.rng.randint(9, 12)
    rings = [[(.02 * math.cos(t), .02 * math.sin(t), h) for t in th]]
    for q, dz, amp in ((.6, 0, 0), (.97, 0, 0), (1., -.012, 0), (1.02, -.06, .02), (1.04, -drop * .5, .05), (1.07, -drop, .085)):
        rings.append([((rad(t) * q * (1 + amp * math.sin(k * t + ph) + amp * .4 * math.sin((k + 5) * t))) * math.cos(t),
                       (rad(t) * q * (1 + amp * math.sin(k * t + ph) + amp * .4 * math.sin((k + 5) * t))) * math.sin(t), h + dz) for t in th])
    r.loft('cloth', rings, col, False)
    r.lathe('gloss', 0, 0, [(.2, 0), (.03, .05), (.03, h - .05)], IRON, 10)
    if over:
        with r.at(0, 0, .003, 45):
            q = R * .8
            r.box('cloth', -q, q, -q, q, h, h + .003, over)


def wineglass(r, x, y, z, wine=None):
    r.lathe('glass', x, y, [(.03, 0), (.004, .005), (.004, .08), (.034, .12), (.036, .15), (.028, .19)], C('#e9f0ee'), 10, z)
    if wine:
        r.lathe('gloss', x, y, [(0, .095), (.032, .125), (0, .127)], wine, 10, z)


def setting(r, x, y, z, rz=0, glass=True, napkin=C('#efeade'), wine=None):
    with r.at(x, y, z, rz):
        r.lathe('ceramic', 0, 0, [(0, .004), (.08, .004), (.125, .016), (.13, .018), (.08, .008)], C('#f3f0e8'), 18)
        r.box('cloth', -.03, .03, -.07, .07, .01, .024, napkin)
        for s in (-.16, .16):
            r.box('chrome', s - .007, s + .007, -.09, .09, 0, .004, STEEL)
        if glass:
            wineglass(r, .13, -.15, 0, wine)


def bed(r, w=1.5, l=2.0, duvet=C('#dcd6ca'), pillow=WHITE, throw=C('#8a4a34'), head=C('#6f7a80'), hh=1.15, style='fabric', scatter=()):
    r.rbox('fabric', -w / 2, w / 2, .06, l, .08, .32, .03, mul(head, .8), 0, 2)
    r.rbox('cloth', -w / 2, w / 2, .06, l, .30, .52, .05, WHITE, 0, 2)
    r.rbox('cloth', -w / 2 - .06, w / 2 + .06, .62, l + .04, .28, .61, .09, duvet, .03, 4, .012)
    r.rbox('cloth', -w / 2 - .055, w / 2 + .055, .50, .82, .34, .635, .05, mix(duvet, pillow, .6), .015, 3, .008)
    for i, s in enumerate((-1, 1)):
        for k in (0, 1):
            with r.at(s * w * .25, .16 + .15 * k, .53 - .0 * k, rx=-62 + 8 * k, rz=r.u(-5, 5)):
                r.rbox('cloth', -.34, .34, -.07, .07, 0, .44, .06, pillow if k else mix(pillow, duvet, .5), .055, 3, .008)
    for i, c in enumerate(scatter):
        cushion(r, (i - (len(scatter) - 1) / 2) * .42, .46, .60, .38, c, r.u(-10, 10), -28)
    if throw:
        r.rbox('fabric', -w / 2 - .075, w / 2 + .075, l - .72, l - .18, .26, .655, .08, throw, .02, 3, .008)
    if style == 'fabric':
        n = max(3, round(w / .42))
        for i in range(n):
            a = -w / 2 - .06 + i * (w + .12) / n
            r.rbox('fabric', a + .003, a + (w + .12) / n - .003, 0, .09, .2, hh, .035, r.vary(head, .04), .015, 2)
    elif style == 'wood':
        r.box('wood', -w / 2 - .04, w / 2 + .04, 0, .05, .2, hh, head)
        r.box('wood', -w / 2 - .06, w / 2 + .06, 0, .07, hh - .06, hh, mul(head, .9))
    elif style == 'iron':
        for s in (-1, 1):
            r.tube('gloss', [(s * w / 2, .04, 0), (s * w / 2, .04, hh)], .02, head)
            r.ball('brass', s * w / 2, .04, hh + .02, .035, BRASS, 10)
        for i in range(1, 9):
            x = -w / 2 + i * w / 9
            r.tube('gloss', [(x, .04, .4), (x, .04, hh - .06)], .008, head)
        r.tube('gloss', [(-w / 2, .04, hh - .06), (w / 2, .04, hh - .06)], .013, head)


def cabinet(r, w=1., h=.8, d=.45, col=WALNUT, mat='wood', doors=2, drawers=0, knob=BRASS, feet=.08, top=None):
    r.box(mat, -w / 2, w / 2, .0, d - .02, feet, h - .025, mul(col, .8))
    r.box(mat, -w / 2 - .012, w / 2 + .012, 0, d + .012, h - .028, h, top or col)
    n = doors or 1
    zd = feet + .02
    hh = h - .05 - zd
    dh = hh * (.28 if drawers and doors else 1.) if drawers else 0
    for i in range(n):
        a, b = -w / 2 + i * w / n + .008, -w / 2 + (i + 1) * w / n - .008
        if doors:
            r.box(mat, a, b, d - .02, d, zd, zd + hh - dh - .008, r.vary(col, .05))
            r.ball('brass', (b - .05) if i % 2 == 0 else (a + .05), d + .012, zd + (hh - dh) * .6, .014, knob, 8)
        if drawers:
            for k in range(drawers):
                z0 = zd + hh - dh + k * dh / drawers
                r.box(mat, a, b, d - .02, d, z0 + .004, z0 + dh / drawers - .004, r.vary(col, .05))
                r.ball('brass', (a + b) / 2, d + .012, z0 + dh / drawers / 2, .013, knob, 8)
    for s in (-1, 1):
        for y in (.04, d - .06):
            r.box(mat, s * (w / 2 - .04) - .02, s * (w / 2 - .04) + .02, y, y + .04, 0, feet, mul(col, .7))


# ---- walls -----------------------------------------------------------------------

def picture(r, w, h, img, frame=GOLD, z=1.5, mat='gilt', fw=.05, mount=0., tilt=1.5):
    """Hung with its centre at height z."""
    with r.at(0, .012, z - h / 2, rx=-tilt):
        a, b = w / 2 + fw, h + fw
        r.box(mat, -a, a, 0, .03, -fw, 0, frame)
        r.box(mat, -a, a, 0, .03, h, b, frame)
        for s in (-1, 1):
            r.box(mat, s * a, s * w / 2, 0, .03, 0, h, frame)
        if mount:
            r.quad('cloth', [(w / 2, .012, 0), (-w / 2, .012, 0), (-w / 2, .012, h), (w / 2, .012, h)], C('#efe9da'))
        p, q = w / 2 - mount, h - mount
        r.quad('pic:' + img, [(p, .016, mount), (-p, .016, mount), (-p, .016, q), (p, .016, q)], (.92, .92, .92))


def mirror(r, w, h, z, frame=GOLD, fw=.07, mat='gilt', arch=False):
    r.box('mirror', -w / 2, w / 2, .005, .02, z, z + h, (.80, .82, .80))
    r.box(mat, -w / 2 - fw, w / 2 + fw, 0, .05, z - fw, z, frame)
    r.box(mat, -w / 2 - fw, w / 2 + fw, 0, .05, z + h, z + h + fw, frame)
    for s in (-1, 1):
        r.box(mat, s * w / 2, s * (w / 2 + fw), 0, .05, z - fw, z + h + fw, frame)
    if arch:
        r.lathe(mat, 0, .03, [(.0, 0), (.16, .02), (.12, .10), (.05, .16), (0, .18)], frame, 14, z + h + fw, True, (1, .25))
        for s in (-1, 1):
            r.tube(mat, [(s * (.14 + .28 * t * w), .03, z + h + fw + .07 * (1 - t) + .02 * math.sin(t * 9)) for t in np.linspace(0, 1, 9)], .022, frame)


def drapes(r, col=C('#8c8676'), w=.34, mat='fabric', pole=None, top=None, folds=4, sheer=False):
    """Curtains drawn back at both edges of the window; the street sees the pale lining, lit from behind."""
    top = top or r.H - .16
    col = C('#efeade') if sheer else mix(C('#d6cbb2'), col, .38)
    mat = 'shade' if sheer else 'lining'
    for s in (-1, 1):
        ph = r.u(0, 6)
        P = []
        for t in np.linspace(0, 1, folds * 9):
            col_ = []
            for v in np.linspace(0, 1, 9):
                sq = 1 - .30 * math.exp(-((v - .62) / .16) ** 2)      # tied back at two thirds down
                x = r.W / 2 - .012 - t * w * sq
                y = .11 + .045 * math.sin(t * folds * 2 * PI + ph) * (.8 + .4 * v)
                col_.append((s * x, y, top + (.02 - top) * v))
            P.append(col_)
        r.sheet(mat, P, col)
    if pole:
        r.tube('gloss' if pole != BRASS else 'brass', [(-r.W / 2 + .02, .11, top + .02), (r.W / 2 - .02, .11, top + .02)], .012, pole)


def door(r, w=.82, h=2.04, col=C('#dcd7ca'), panels=4, knob=BRASS, glass=None, arch=None, mat='gloss'):
    arch = arch or col
    for s in (-1, 1):
        r.box(mat, s * w / 2, s * (w / 2 + .09), 0, .035, 0, h + .09, arch)
    r.box(mat, -w / 2, w / 2, 0, .035, h, h + .09, arch)
    r.box(mat, -w / 2, w / 2, 0, .006, 0, h, mul(col, .62))
    st, f = .11, .02
    for s in (-1, 1):
        r.box(mat, s * w / 2, s * (w / 2 - st), 0, f, 0, h, col)
    zs = [(0, .2), (.86, .98), (h - .12, h)] if panels == 4 else [(0, .2), (.72, .82), (1.42, 1.52), (h - .12, h)]
    for a, b in zs:
        r.box(mat, -w / 2, w / 2, 0, f, a, b, col)
    r.box(mat, -.05, .05, 0, f, 0, h, col)
    if glass:
        for s in (-1, 1):
            r.quad('emit', [(s * .055, .012, 1.0), (s * (w / 2 - st), .012, 1.0), (s * (w / 2 - st), .012, h - .13), (s * .055, .012, h - .13)], glass)
    r.ball('brass', w / 2 - .055, .055, 1.0, .028, knob, 10)


def radiator(r, w=1., h=.55, z=.14, col=C('#eceae3')):
    r.box('gloss', -w / 2, w / 2, .05, .10, z, z + h, col)
    n = int(w / .045)
    for i in range(n):
        x = -w / 2 + (i + .5) * w / n
        r.box('gloss', x - .013, x + .013, .10, .112, z + .03, z + h - .03, col)
    for s in (-1, 1):
        r.tube('gloss', [(s * (w / 2 + .03), .075, 0), (s * (w / 2 + .03), .075, z + .05), (s * w / 2, .075, z + .05)], .009, col)


def fireplace(r, w=1.36, h=1.16, col=C('#e9e5da'), mat='marble', fire=1., d=.16):
    r.box('marble_dark', -w / 2 - .12, w / 2 + .12, 0, .48, 0, .03, C('#4a4846'))
    o, oz = w / 2 - .26, h - .34
    for s in (-1, 1):
        r.box(mat, s * w / 2, s * (w / 2 - .20), 0, d, .03, h - .05, col)
        r.box(mat, s * (w / 2 + .015), s * (w / 2 - .215), 0, d + .015, .03, .16, col)
        r.box(mat, s * (w / 2 + .01), s * (w / 2 - .21), 0, d + .02, h - .24, h - .20, col)
        r.box('gloss', s * (w / 2 - .20), s * o, 0, d - .05, .03, h - .22, IRON)
    r.box(mat, -w / 2, w / 2, 0, d - .01, h - .24, h - .05, col)
    r.box(mat, -.17, .17, 0, d + .012, h - .215, h - .075, col)
    r.box(mat, -w / 2 - .09, w / 2 + .09, 0, d + .10, h - .05, h, col)
    r.box('gloss', -o, o, 0, d - .05, oz, h - .22, IRON)
    r.quad('paint', [(-o, .004, .03), (o, .004, .03), (o, .004, oz), (-o, .004, oz)], C('#0c0a09'))
    for i in range(6):
        r.box('gloss', -o + .03 + i * (2 * o - .06) / 5 - .008, -o + .03 + i * (2 * o - .06) / 5 + .008, d - .06, d - .04, .08, .24, IRON)
    if fire:
        for i in range(60):
            r.ball('glow', r.u(-o * .8, o * .8), r.u(.02, .10), r.u(.09, .20), r.u(.012, .03), mul((1, .20, .03), r.u(.05, 1.6) ** 2 * fire), 6, .8)
        for i in range(9):
            x, b, q = r.u(-o * .6, o * .6), r.u(.5, 1.), r.u(.10, .24)
            r.lathe('glow', x, .06, [(.0, 0), (.020 * b, q * .2), (.013 * b, q * .5), (.0, q)], mul((1, .36, .07), r.u(.8, 2.4) * fire), 7, .17)
        r.light('POINT', 0, .16, .24, 5 * fire, (1, .40, .12), .07)


def mantel_things(r, z, d=.16):
    r.box('marble_dark', -.10, .10, d - .12, d, z, z + .2, C('#2c2a2a'))
    r.lathe('ceramic', 0, d - .055, [(0, 0), (.055, 0), (.055, .012), (0, .012)], C('#efe9d8'), 14, z + .1)
    for s in (-1, 1):
        r.lathe('brass', s * .5, d - .05, [(.045, 0), (.012, .03), (.012, .17), (.02, .19)], BRASS, 10, z)
        r.cyl('cloth', s * .5, d - .05, z + .19, z + .38, .011, C('#ece3cb'), 8)
        ornament(r, s * .3, d - .05, z, .2)


# ---- things with screens -----------------------------------------------------------

def monitor(r, seed=0, w=.54, k=1.4, on=True):
    h = w * .58
    r.box('plastic', -.1, .1, -.12, .06, 0, .012, C('#1c1d20'))
    r.box('plastic', -.02, .02, -.05, -.03, .01, .2, C('#1c1d20'))
    r.box('plastic', -w / 2 - .01, w / 2 + .01, -.03, -.002, .11, .13 + h, C('#121315'))
    q = [(w / 2, 0, .12), (-w / 2, 0, .12), (-w / 2, 0, .12 + h), (w / 2, 0, .12 + h)]
    if on:
        r.quad('lit:ui:%d' % (seed % 8), q, (k, k, k))
    else:
        r.quad('ceramic', q, C('#0b0c0e'))


def laptop(r, seed=0, k=1.3):
    r.box('steel', -.16, .16, -.11, .11, 0, .016, C('#8a8c90'))
    r.box('plastic', -.14, .14, -.08, .03, .016, .018, C('#18191b'))
    with r.at(0, -.11, .014, rx=14):
        r.box('steel', -.16, .16, -.006, 0, 0, .21, C('#8a8c90'))
        r.quad('lit:ui:%d' % (seed % 8), [(.15, .002, .01), (-.15, .002, .01), (-.15, .002, .2), (.15, .002, .2)], (k, k, k))


def papers(r, n=6, sx=.25, sy=.15, z=0):
    for i in range(n):
        with r.at(r.u(-sx, sx), r.u(-sy, sy), z + i * .003, r.u(-25, 25)):
            r.box('cloth', -.105, .105, -.148, .148, 0, .002, r.vary(C('#eeeadd'), .08))


def tv(r, w=1.05, k=5.):
    h = w * .57
    r.box('plastic', -w / 2 - .012, w / 2 + .012, -.03, -.002, .07, .094 + h, C('#0c0d0f'))
    r.quad('lit:tv', [(w / 2, 0, .082), (-w / 2, 0, .082), (-w / 2, 0, .082 + h), (w / 2, 0, .082 + h)], (k * .75, k * .95, k * 1.25))
    r.box('plastic', -.2, .2, -.1, .06, 0, .012, C('#0c0d0f'))
    r.box('plastic', -.04, .04, -.03, -.01, 0, .08, C('#0c0d0f'))


# ---- lamps -------------------------------------------------------------------------

def bulb(r, x, y, z, rad=.028, col=WARM, k=22):
    r.ball('glow', x, y, z, rad, mul(col, k), 10)


def shade(r, x, y, z, r0, r1, h, col, n=24):
    r.lathe('shade', x, y, [(r0, 0), (r1, h)], col, n, z)
    for q, zz in ((r0, 0), (r1, h)):
        r.lathe('cloth', x, y, [(q * 1.005, zz - .004), (q * 1.005, zz + .004)], mul(col, .8), n, z)


def table_lamp(r, h=.52, base=C('#4a6a72'), sh=C('#f3e2bd'), power=16, col=WARM, kind='jar', size=1.):
    hb = h - .20 * size
    if kind == 'jar':
        r.lathe('ceramic', 0, 0, [(.05, 0), (.055, .015), (.045, .03), (.085, hb * .42), (.08, hb * .62), (.03, hb * .85), (.02, hb)], base, 16)
    elif kind == 'stick':
        r.lathe('brass', 0, 0, [(.07, 0), (.07, .012), (.012, .03), (.011, hb * .5), (.02, hb * .52), (.011, hb * .56), (.011, hb)], base, 12)
    else:
        r.lathe('gloss', 0, 0, [(.055, 0), (.055, hb * .8), (.02, hb)], base, 14)
    r.tube('brass', [(0, 0, hb - .01), (0, 0, h - .1 * size)], .006, BRASS)
    shade(r, 0, 0, h - .19 * size, .165 * size, .105 * size, .21 * size, sh)
    bulb(r, 0, 0, h - .09 * size, .028, col)
    r.light('POINT', 0, 0, h - .09 * size, power, col, .032)


def floor_lamp(r, h=1.6, sh=C('#f1dfb8'), power=26, col=WARM, metal=BRASS, mat='brass'):
    r.lathe(mat, 0, 0, [(.14, 0), (.14, .015), (.02, .035), (.012, .06), (.012, h - .12)], metal, 16)
    shade(r, 0, 0, h - .26, .21, .15, .27, sh)
    bulb(r, 0, 0, h - .13, .03, col)
    r.light('POINT', 0, 0, h - .13, power, col, .035)


def anglepoise(r, power=7, col=WARM, c=C('#1d1f22')):
    r.cyl('gloss', 0, 0, 0, .025, .08, c, 14)
    r.tube('gloss', [(0, 0, .02), (-.10, 0, .26), (.16, .05, .46)], .008, c)
    with r.at(.18, .06, .44, 0, 0, -38):
        r.lathe('gloss', 0, 0, [(.075, -.10), (.07, -.06), (.03, 0), (.02, .03)], c, 14)
        bulb(r, 0, 0, -.06, .022, col, 16)
        r.light('SPOT', 0, 0, -.05, power * 4, col, .02, (0, 0, -1), 110, .7)


def bankers_lamp(r, power=9):
    r.lathe('brass', 0, 0, [(.085, 0), (.085, .015), (.02, .035), (.012, .06), (.012, .30)], BRASS, 14)
    n = 10
    P = [[(x, .09 * math.cos(t), .33 + .065 * math.sin(t)) for t in np.linspace(-.1, PI + .1, n)] for x in np.linspace(-.14, .14, 7)]
    r.sheet('shade', P, C('#1e7a4a'))
    P = [[(x, .088 * math.cos(t), .331 + .062 * math.sin(t)) for t in np.linspace(-.1, PI + .1, n)] for x in (-.14, .14)]
    r.sheet('glow', P, C('#2fae6a', 1.5))
    r.light('AREA', 0, 0, .335, power, WARM, .24, None, sy=.05)
    r.light('POINT', 0, 0, .34, power * .4, WARM, .02)


def pendant(r, drop=.8, kind='dome', col=C('#1b1c1e'), size=.18, power=22, lcol=WARM, cord=BLACK, k=9):
    """Hangs from the ceiling at z = 0."""
    r.cyl('gloss', 0, 0, -.025, 0, .045, cord if kind != 'globe' else col, 12)
    r.tube('plastic', [(0, 0, 0), (0, 0, -drop)], .004, cord, 5)
    if kind == 'dome':
        pr = [(size, -size * .75), (size * .96, -size * .5), (size * .75, -size * .2), (size * .3, -.01), (.03, .03), (.0, .05)]
        r.lathe('gloss', 0, 0, pr, col, 22, -drop)
        r.lathe('gloss', 0, 0, [(a * .97, b - .004) for a, b in pr], C('#efe9da'), 22, -drop)
        bulb(r, 0, 0, -drop - size * .45, .035, lcol)
        r.light('POINT', 0, 0, -drop - size * .5, power, lcol, .04)
    elif kind == 'cone':
        pr = [(size, -size * .9), (size * .25, -.01), (.02, .04)]
        r.lathe('gloss', 0, 0, pr, col, 22, -drop)
        r.lathe('gloss', 0, 0, [(a * .97, b - .004) for a, b in pr], C('#efe9da'), 22, -drop)
        bulb(r, 0, 0, -drop - size * .6, .035, lcol)
        r.light('POINT', 0, 0, -drop - size * .62, power, lcol, .04)
    elif kind == 'globe':
        r.cyl('brass', 0, 0, -drop - .01, -drop + .04, .04, BRASS, 12)
        r.ball('glow', 0, 0, -drop - size, size, mul(lcol, k * .35), 20)
        r.light('POINT', 0, 0, -drop - size, power, lcol, size)
    elif kind == 'drum':
        shade(r, 0, 0, -drop - size * .8, size, size, size * .9, col, 28)
        bulb(r, 0, 0, -drop - size * .4, .035, lcol)
        r.light('POINT', 0, 0, -drop - size * .4, power, lcol, .05)
    elif kind == 'bulb':
        r.cyl('brass', 0, 0, -drop - .06, -drop, .02, col, 10)
        bulb(r, 0, 0, -drop - .10, .042, lcol, 14)
        r.light('POINT', 0, 0, -drop - .10, power, lcol, .045)


def chandelier(r, drop=.75, R=.36, arms=8, power=70, col=SOFT, metal=GOLD, crystal=True, tiers=1):
    r.lathe('brass', 0, 0, [(.0, -.05), (.05, -.04), (.075, 0)], metal, 14)
    r.tube('brass', [(0, 0, 0), (0, 0, -drop + .1)], .008, metal)
    r.lathe('brass', 0, 0, [(.0, -.20), (.025, -.17), (.05, -.12), (.02, -.05), (.035, .02), (.015, .10), (.03, .16), (.01, .24)], metal, 12, -drop)
    for t in range(tiers):
        rr, zt = R * (1 - .42 * t), -drop + .26 * t
        n = arms if t == 0 else max(4, arms // 2)
        for i in range(n):
            a = 2 * PI * i / n + .2 + t * .3
            ca, sa = math.cos(a), math.sin(a)
            path = [(q * rr * ca, q * rr * sa, zt + h) for q, h in ((.05, -.06), (.35, -.13), (.7, -.11), (.95, -.03), (1., .02))]
            r.tube('brass', path, .008, metal, 6)
            x, y = rr * ca, rr * sa
            r.lathe('brass', x, y, [(.004, 0), (.034, .012), (.036, .02)], metal, 10, zt + .02)
            r.cyl('cloth', x, y, zt + .03, zt + .12, .010, C('#f3ead2'), 8)
            r.ball('glow', x, y, zt + .15, .013, mul(col, 26), 8, 2.1)
            r.light('POINT', x, y, zt + .15, power / (arms * (1 + .5 * (tiers - 1))), col, .02)
            if crystal:
                b = 2 * PI * (i + 1) / n + .2 + t * .3
                for j in range(1, 9):
                    q = j / 9
                    px, py = x * (1 - q) + rr * math.cos(b) * q, y * (1 - q) + rr * math.sin(b) * q
                    r.ball('glow', px, py, zt + .02 - .10 * math.sin(PI * q), .008, mul(col, r.u(.4, 3.2)), 5)
                for j in range(3):
                    r.ball('glow', x, y, zt - .03 - j * .025, .008, mul(col, r.u(.4, 4)), 5, 1.5)
                for j in range(1, 6):
                    q = j / 6
                    r.ball('glow', x * (1 - q), y * (1 - q), zt + .02 + .22 * q ** 1.6 - .03 * math.sin(PI * q), .007, mul(col, r.u(.3, 2.4)), 5)


def sconce(r, z=1.75, power=6, col=WARM, sh=C('#f3e0b8'), arms=1, metal=BRASS):
    r.lathe('brass', 0, .012, [(0, -.1), (.035, -.06), (.03, .02), (.04, .08), (0, .12)], metal, 12, z, True, (1, .35))
    for i in range(arms):
        x = (i - (arms - 1) / 2) * .2
        r.tube('brass', [(0, .02, z - .02), (x * .6, .08, z - .07), (x, .12, z - .02), (x, .12, z + .03)], .007, metal)
        r.cyl('cloth', x, .12, z + .03, z + .08, .010, C('#f3ead2'), 8)
        if sh:
            shade(r, x, .12, z + .06, .065, .042, .10, sh, 16)
        r.ball('glow', x, .12, z + .105, .013, mul(col, 20), 8, 1.8)
        r.light('POINT', x, .12, z + .105, power / arms, col, .018)


def candle(r, x, y, z, h=.12, power=1.1, holder=None):
    if holder:
        r.lathe('brass', x, y, [(.04, 0), (.012, .02), (.012, .05), (.018, .07)], holder, 10, z)
        z += .07
    r.cyl('glow', x, y, z, z + h * .5, .012, (.9, .62, .34), 8)
    r.cyl('glow', x, y, z + h * .5, z + h, .012, (1.5, .95, .45), 8)
    r.ball('glow', x, y, z + h + .02, .0085, mul(CANDLE, 40), 7, 2.4)
    r.light('POINT', x, y, z + h + .025, power, CANDLE, .012)


def tealight(r, x, y, z, power=.8, glass=C('#d8752a')):
    r.lathe('glass', x, y, [(.026, 0), (.034, .07)], glass, 10, z)
    r.ball('glow', x, y, z + .03, .012, mul(CANDLE, 22), 7, 1.6)
    r.light('POINT', x, y, z + .045, power, CANDLE, .012)


def downlight(r, x, y, power=14, col=SOFT, angle=72, to=None, k=20):
    """Recessed; z = 0 is the ceiling."""
    r.lathe('gloss', x, y, [(.035, -.001), (.052, -.006), (.056, -.001)], WHITE, 16)
    r.lathe('glow', x, y, [(0, -.002), (.035, -.002)], mul(col, k), 14)
    r.light('SPOT', x, y, -.02, power * 4, col, .03, to or (x, y, -2), angle, .8)


def track(r, x0, y0, x1, y1, targets, power=14, col=SOFT, angle=46, c=C('#17181a'), drop=.06):
    """A lighting track with one adjustable head per target; z = 0 is the ceiling."""
    r.tube('gloss', [(x0, y0, -.02), (x1, y1, -.02)], .016, c, 4)
    n = len(targets)
    for i, to in enumerate(targets):
        t = (i + .5) / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        z = -drop - .06
        d = np.array(to, float) - (x, y, z)
        d /= np.linalg.norm(d)
        p = np.array((x, y, z))
        r.tube('gloss', [(x, y, -.02), (x, y, z)], .008, c, 5)
        r.tube('gloss', [tuple(p - d * .07), tuple(p + d * .06)], .038, c, 12)
        e = p + d * .063
        r.ball('glow', *e, .028, mul(col, 24), 8)
        r.light('SPOT', *(p + d * .09), power * 4, col, .025, to, angle, .65)


def batten(r, x, y, l=1.2, k=26, col=COOL, rz=0, bare=True):
    """Fluorescent batten on the ceiling."""
    with r.at(x, y, 0, rz):
        r.box('gloss', -l / 2, l / 2, -.03, .03, -.05, 0, WHITE)
        r.tube('emit', [(-l / 2 + .03, 0, -.075), (l / 2 - .03, 0, -.075)], .016, mul(col, k), 8)
        for s in (-1, 1):
            r.box('plastic', s * l / 2, s * (l / 2 - .03), -.02, .02, -.095, -.045, WHITE)


def panel(r, x, y, sx=.6, sy=.6, k=9, col=NEUTRAL, on=True, z=-.004):
    """Lay-in LED panel in a suspended ceiling."""
    q = [(x - sx / 2 + .02, y - sy / 2 + .02, z), (x - sx / 2 + .02, y + sy / 2 - .02, z), (x + sx / 2 - .02, y + sy / 2 - .02, z), (x + sx / 2 - .02, y - sy / 2 + .02, z)]
    r.quad('emit' if on else 'gloss', q, mul(col, k) if on else C('#c9c9c2'))


def bulkhead(r, z=0, R=.14, power=24, col=SOFT, cage=True):
    """Round outdoor-type light on the wall (y out of it)."""
    with r.at(0, 0, z, rx=-90):
        r.lathe('gloss', 0, 0, [(R * 1.12, 0), (R * 1.12, .04), (R, .05)], IRON, 24)
        r.ball('glow', 0, 0, .045, R * .96, mul(col, 5), 20, .5)
        if cage:
            r.box('gloss', -R, R, -.008, .008, .045 + R * .46, .055 + R * .5, IRON)
            r.box('gloss', -.008, .008, -R, R, .045 + R * .46, .055 + R * .5, IRON)
    r.light('POINT', 0, .16, z, power, col, R * .7)


def fairy(r, pts, n=28, power=.5, col=WARM, every=4):
    """Fairy lights strung through the points with a little sag."""
    P = []
    for (a, b) in zip(pts, pts[1:]):
        for t in np.linspace(0, 1, n, endpoint=False):
            P.append(tuple(a[i] * (1 - t) + b[i] * t - (.12 * math.sin(PI * t) if i == 2 else 0) for i in range(3)))
    P.append(tuple(pts[-1]))
    r.tube('plastic', P, .003, C('#2c3a2a'), 4)
    for i, p in enumerate(P[::2]):
        r.ball('glow', p[0], p[1] + .012, p[2] - .012, .011, mul(col, 16), 6)
        if i % every == 0:
            r.light('POINT', p[0], p[1] + .06, p[2], power, col, .03)


def lantern(r, drop=.6, R=.2, power=9, col=C('#c8201a'), light=(1, .50, .25)):
    """Round red paper lantern with gold caps and a tassel."""
    r.tube('plastic', [(0, 0, 0), (0, 0, -drop)], .004, C('#5a1410'), 5)
    c = -drop - R * .82
    n = 22
    pr = [(R * (.28 + .72 * math.sin(PI * (i + .8) / (n + .6))) * (1 if i % 2 else .965), -R * .82 * math.cos(PI * (i + .8) / (n + .6))) for i in range(n)]
    r.lathe('paper', 0, 0, pr, mul(mix(col, (1, .07, .015), .5), .72), 32, c, False)
    for s in (-1, 1):
        r.cyl('gilt', 0, 0, c + s * R * .80 - .015, c + s * R * .80 + .015, R * .34, GOLD, 16)
    r.cyl('fabric', 0, 0, c - R * 1.75, c - R * .85, .016, C('#d2a02c'), 8, .006)
    r.light('POINT', 0, 0, c - R * 1.05, power, light, .05)


# ---- plants --------------------------------------------------------------------------

def leaf_blade(r, base, az, reach, rise, width, col, droop=1.):
    n = 7
    P = []
    ca, sa = math.cos(az), math.sin(az)
    for i in range(n):
        t = i / (n - 1)
        w = width * math.sin(PI * min(1, .12 + .88 * t)) ** .8 + .001
        q, h = reach * t, rise * (t * 1.6 - droop * t * t)
        P.append([(base[0] + q * ca - s * w * sa, base[1] + q * sa + s * w * ca, base[2] + h - abs(s) * w * .35) for s in (-1, 0, 1)])
    r.sheet('leaf', P, col)


def plant(ctx, h=1., kind='palm', pot=C('#c9c4b8'), R=None):
    """ctx is a frame from r.at / r.on."""
    with ctx as r:
        R = R or max(.05, h * .14)
        r.lathe('ceramic', 0, 0, [(0, 0), (R * .72, 0), (R, R * 1.7), (R * .92, R * 1.7), (R * .88, R * 1.5), (0, R * 1.5)], pot, 18)
        r.cyl('carpet', 0, 0, R * 1.4, R * 1.52, R * .88, C('#2a1d14'), 12)
        z = R * 1.5
        g = [C('#3f6a34'), C('#2f5a30'), C('#557a3c'), C('#274a2a')]
        if kind == 'palm':
            for i in range(11):
                a, reach, rise = i * 2.4 + r.u(-.3, .3), r.u(.30, .52) * h, r.u(.62, .98) * h
                ca, sa, c = math.cos(a), math.sin(a), r.vary(r.pick(g), .25)
                stem = [(reach * t ** 1.5 * ca, reach * t ** 1.5 * sa, z + rise * (1.55 * t - .72 * t ** 2.4)) for t in np.linspace(0, 1, 15)]
                r.tube('leaf', stem, .005 * h, C('#5a7a3c'), 4)
                for j in range(5, 15):
                    ln = .30 * h * math.sin(PI * (j - 2.5) / 14) ** .7
                    for s in (-1, 1):
                        leaf_blade(r, stem[j], a + s * r.u(.75, 1.05), ln, ln * r.u(-.10, .12), .011 * h, r.vary(c, .15), 2.2)
        elif kind == 'snake':
            for i in range(16):
                a = r.u(0, 2 * PI)
                leaf_blade(r, (r.u(-R, R) * .5, r.u(-R, R) * .5, z), a, r.u(.03, .14) * h, r.u(1., 1.55) * h * .8, .035 * h, r.vary(r.pick([C('#4a6a3c'), C('#6f8a4a'), C('#33523a')]), .2), .6)
        elif kind == 'tuft':
            for i in range(20):
                leaf_blade(r, (0, 0, z), r.u(0, 2 * PI), r.u(.25, .6) * h, r.u(.3, .8) * h, .07 * h, r.vary(r.pick(g), .25), r.u(.9, 1.5))
        elif kind == 'ficus':
            for i in range(5):
                a = r.u(0, 2 * PI)
                tip = (r.u(.05, .22) * h * math.cos(a), r.u(.05, .22) * h * math.sin(a), h * r.u(.75, 1.))
                r.tube('wood', [(0, 0, z), (tip[0] * .4, tip[1] * .4, (z + tip[2]) * .5), tip], [.014 * h, .009 * h, .004 * h], C('#5a4630'))
                for j in range(26):
                    t = r.u(.35, 1.05)
                    b = (tip[0] * t + r.u(-.1, .1) * h, tip[1] * t + r.u(-.1, .1) * h, z + (tip[2] - z) * t + r.u(-.05, .08) * h)
                    leaf_blade(r, b, r.u(0, 2 * PI), r.u(.09, .15) * h, r.u(-.04, .06) * h, .032 * h, r.vary(r.pick(g), .3), 1.2)
        elif kind == 'monstera':
            for i in range(13):
                a, q, e = r.u(0, 2 * PI), r.u(.1, .32) * h, r.u(.45, .95) * h
                b = (q * math.cos(a), q * math.sin(a), z + e * .8)
                r.tube('leaf', [(0, 0, z), (b[0] * .5, b[1] * .5, z + e * .55), b], .006 * h + .002, C('#4a6a34'), 5)
                leaf_blade(r, b, a + r.u(-.4, .4), r.u(.22, .32) * h, r.u(-.06, .10) * h, r.u(.10, .15) * h, r.vary(r.pick(g), .25), 1.5)
        elif kind == 'flowers':
            fl = r.pick([[C('#efe6da'), C('#e6cfc4'), C('#f0e7c8')], [C('#d48a8a'), C('#efe6da'), C('#b04a4a')], [C('#e6dccb'), C('#d9b36a'), C('#c9714a')]])
            for i in range(64):
                a, e, t = r.u(0, 2 * PI), r.u(.0, 1.) * PI / 2, r.u(.55, 1.)
                p = (.36 * h * math.cos(a) * math.cos(e) * t, .36 * h * math.sin(a) * math.cos(e) * t, z + .06 * h + .60 * h * math.sin(e) * t + .10 * h * t)
                if i % 2 == 0:
                    leaf_blade(r, (p[0] * .5, p[1] * .5, z + (p[2] - z) * .5), a, .22 * h, .10 * h, .035 * h, r.vary(r.pick(g), .3), 1.1)
                    r.tube('leaf', [(p[0] * .1, p[1] * .1, z - .02), (p[0] * .5, p[1] * .5, z + (p[2] - z) * .6), p], .006 * h, C('#4a6a34'), 4)
                r.ball('fabric', *p, r.u(.028, .062) * h, r.vary(r.pick(fl), .15), 8, .75)


# ---- clothes and people -----------------------------------------------------------------

def garment(r, col, l=.72, w=.42, kind='top', fold=5):
    """Hangs from z = 0 (the rail); shoulders along x."""
    ph, n = r.u(0, 6), 18
    rings = []
    for t in np.linspace(0, 1, 9):
        z = -.09 - .02 * (t > 0) - l * t ** 1.15
        sh = min(1., t * 9)
        hw = .05 + (w / 2 - .05) * sh * (1 + (.10 if kind == 'dress' else .02) * t)
        hd = (.018 + .030 * sh) * (1 + (1.1 if kind in ('dress', 'coat') else .5) * t)
        drop = .035 * (1 - sh)
        rings.append([(hw * math.cos(a), hd * math.sin(a) * (1 + .45 * t * math.sin(fold * a + ph)), z + drop - .05 * abs(math.cos(a)) * (t < .15)) for a in np.linspace(0, 2 * PI, n, endpoint=False)])
    r.loft('fabric', rings, col)
    if kind in ('coat', 'top'):
        for s in (-1, 1):
            rr = []
            for t in np.linspace(0, 1, 5):
                c = (s * (w / 2 - .01 + .035 * t), .01, -.17 - (.55 if kind == 'coat' else .42) * t)
                rr.append([(c[0] + .032 * math.cos(a), c[1] + .034 * math.sin(a), c[2]) for a in np.linspace(0, 2 * PI, 8, endpoint=False)])
            r.loft('fabric', rr, mul(col, .93))
    r.tube('chrome', [(0, 0, -.09), (0, 0, -.02), (.012, 0, .008), (.0, 0, .018)], .0035, STEEL, 5)


def rail(r, l=1.4, h=1.5, pal=(), kinds=('top',), gap=(.035, .06), length=(.62, .85), stand=True, metal=STEEL, mat='chrome', fill=1.):
    """Clothes rail along x with its garments."""
    r.tube(mat, [(-l / 2, 0, h), (l / 2, 0, h)], .013, metal, 8)
    if stand:
        for s in (-1, 1):
            r.tube(mat, [(s * l / 2, 0, 0), (s * l / 2, 0, h)], .013, metal, 8)
            r.tube(mat, [(s * l / 2, -.22, .012), (s * l / 2, .22, .012)], .012, metal, 6)
    x, c, k = -l / 2 + .05, None, 0
    while x < l / 2 * (2 * fill - 1) - .04:
        if k <= 0:
            c, k, kd, ln = r.pick(pal), r.rng.randint(2, 7), r.pick(kinds), r.u(*length)
        with r.at(x, 0, h, 90 + r.u(-9, 9)):
            garment(r, r.vary(c, .10), ln, .42, kd)
        x += r.u(*gap)
        k -= 1


def person(r, pose='stand', top=C('#2f3a4a'), low=C('#23242a'), skin=None, hair=None, arms='down', long_hair=False, coat=None):
    """A soft figure facing +y, weight on one leg, for the back of a room."""
    skin, hair = skin or r.pick(SKIN), hair or r.pick(HAIR)
    sit = pose == 'sit'
    w, k = r.u(-1, 1), r.u(.96, 1.05) * (.95 if long_hair else 1.02)
    coat = (not sit and r.rng.random() < .45) if coat is None else coat
    hx, tilt = .030 * w, .014 * w
    with r.at(0, 0, -.42 * k if sit else 0, r.u(-9, 9), s=k):
        # head on a turned neck
        with r.at(hx * .2, .012, 1.465, r.u(-28, 28), -11 if arms == 'table' else r.u(-5, 4), r.u(-5, 5)):
            r.blob('skin', [((0, .012, .118), (.074, .090, .108)), ((0, .034, .058), (.056, .060, .058)), ((0, -.014, -.11), (0, -.008, .05), .064, .058),
                            ((0, .104, .092), (.013, .022, .026)), ((-.076, .0, .108), (.012, .02, .03)), ((.076, .0, .108), (.012, .02, .03))], skin, .011, smooth=3)
            hr = [((0, -.026, .182), (.085, .094, .066)), ((0, -.050, .124), (.086, .066, .100))]
            if long_hair:
                if r.rng.random() < .6:
                    hr += [((s * .062, -.030, .13), (s * .082, -.022, -.11), .042, .046) for s in (-1, 1)] + [((0, -.072, .12), (0, -.092, -.17), .068, .07)]
                else:
                    hr += [((0, -.122, .165), (.05, .05, .052)), ((0, -.09, .10), (.07, .05, .07))]
            elif r.rng.random() < .35:
                r.blob('fabric', [((0, .036, .030), (.061, .064, .040)), ((-.064, .008, .070), (.016, .026, .045)), ((.064, .008, .070), (.016, .026, .045))], mix(hair, skin, .5), .012, smooth=2)
            r.blob('fabric', hr, hair, .013, smooth=2, fold=.012)
            for s in (-1, 1):
                r.ball('skin', s * .031, .092, .120, .0085, mul(skin, .30), 7, .6)
            r.box('skin', -.019, .019, .086, .0945, .041, .046, mix(mul(skin, .55), (.35, .08, .06), .3))
        # jacket or jumper
        body = [((hx * .3, 0, 1.25), (.172, .112, .165)), ((hx * .7, 0, 1.07), (.152, .106, .15)), ((-.168, -.006, 1.385 + tilt), (.168, -.006, 1.385 - tilt), .062, .062),
                ((0, -.004, 1.37), (0, -.006, 1.465), .085, .068), ((hx, 0, .955), (.170, .122, .11))]
        body += [((s * .135, -.010, 1.405 - s * tilt), (s * .03, -.012, 1.462), .058, .058) for s in (-1, 1)]
        if coat:
            body += [((hx, 0, .87), (.185, .135, .16)), ((hx, .0, .74), (.180, .13, .08))]
        A = {'down': [((.222, -.030, 1.12), (.215, .050, .885)), ((.236, -.045, 1.13), (.180, .085, .955))], 'table': [((.226, .07, 1.13), (.13, .32, 1.10)), ((.234, .05, 1.13), (.08, .29, 1.12))],
             'glass': [((.232, .05, 1.12), (.11, .26, 1.24)), ((.224, -.03, 1.12), (.205, .07, .90))], 'fold': [((.245, .05, 1.14), (-.05, .17, 1.15)), ((.245, .05, 1.13), (-.05, .15, 1.12))]}[arms]
        if r.rng.random() < .5:
            A = A[::-1]
        for s, (e, h) in zip((-1, 1), A):
            j = [r.u(-.015, .015) for _ in range(3)]
            S, E, H = (s * .188, -.006, 1.375 - s * tilt), (s * e[0], e[1] + j[0], e[2] + j[1]), (s * h[0], h[1] + j[2], h[2])
            body += [(S, E, .060, .050), (E, H, .049, .039)]
            r.blob('skin', [((H[0], H[1] + .035, H[2] - .012), (.034, .052, .030))], skin, .014, smooth=2)
        r.blob('fabric', body, top, .018, smooth=4, fold=.022)
        # legs
        if sit:
            legs = [((0, 0, .98), (.175, .15, .11))]
            for s in (-1, 1):
                x = s * r.u(.09, .14)
                legs += [((s * .085, .03, .965), (x, .43, .955), .086, .066), ((x, .43, .95), (x + s * .01, r.u(.40, .48), .52), .060, .048)]
        else:
            legs = [((hx, 0, .93), (.168, .122, .12))]
            for s in (-1, 1):
                b = .5 - .5 * s * w
                legs += [((s * .086 + hx, 0, .90), (s * .10 + hx * .5, .02 + .05 * b, .50), .090, .066), ((s * .10 + hx * .5, .02 + .05 * b, .50), (s * (.105 + .05 * b), -.01 + .03 * b, .075), .064, .052)]
        r.blob('fabric', legs, low, .02, smooth=3, fold=.026)
        for s in (-1, 1):
            b = .5 - .5 * s * w
            r.ball('leather', s * (.115 + .05 * b), .50 if sit else .045 + .03 * b, .046 + .42 * sit, .050, C('#15110e'), 10, .85, 2.5)


def mannequin(r, coat=C('#8a7a60'), low=C('#2a2c33'), body=C('#e8e4da'), kind='coat', scarf=None):
    """Shop mannequin on a plate, facing +y: egg head, no features."""
    r.cyl('chrome', 0, 0, 0, .012, .17, STEEL, 24)
    r.tube('chrome', [(0, -.05, 0), (0, -.05, .5)], .008, STEEL)
    r.blob('ceramic', [((0, .01, 1.66), (.068, .088, .115)), ((0, 0, 1.43), (0, .005, 1.6), .046, .042), ((0, 0, 1.28), (.15, .095, .16)),
                       ((-.15, 0, 1.40), (.15, 0, 1.40), .05, .05), ((0, 0, 1.0), (.155, .105, .13))]
           + [q for s in (-1, 1) for q in (((s * .18, 0, 1.39), (s * .225, -.03, 1.13), .045, .036), ((s * .225, -.03, 1.13), (s * .20, .07, .90), .035, .026),
                                            ((s * .197, .09, .85), (.022, .035, .06)),
                                            ((s * .085, 0, .95), (s * .10, .01, .5), .072, .05), ((s * .10, .01, .5), (s * .105, 0, .06), .05, .032), ((s * .11, .05, .035), (.035, .1, .03)))], body, .017, 'mannequin')
    n, ph = 26, r.u(0, 6)
    th = np.linspace(0, 2 * PI, n, endpoint=False)

    def ring(z, a, b, amp=0., k=7):
        return [(a * math.cos(t) * (1 + amp * math.sin(k * t + ph)), b * math.sin(t) * (1 + amp * math.sin(k * t + ph)), z) for t in th]
    if kind == 'dress':
        r.loft('fabric', [ring(.55, .25, .22, .10), ring(.8, .21, .175, .06), ring(1.02, .172, .125, .01), ring(1.12, .145, .108), ring(1.28, .165, .118), ring(1.38, .15, .09), ring(1.42, .10, .06)], coat)
    else:
        z0 = .60 if kind == 'coat' else .86
        r.loft('fabric', [ring(z0, .215, .165, .045, 5), ring(.95, .19, .142, .02, 5), ring(1.12, .172, .13), ring(1.28, .188, .138), ring(1.40, .195, .10), ring(1.455, .10, .075)], coat)
        for s in (-1, 1):
            S, E, H = (s * .195, 0, 1.385), (s * .235, -.03, 1.13), (s * .21, .065, .92)
            r.tube('fabric', [S, E, H], [.066, .054, .046], mul(coat, .94), 12)
        r.quad('cloth', [(.045, .142, 1.12), (-.045, .142, 1.12), (-.055, .115, 1.41), (.055, .115, 1.41)], WHITE)
        for s in (-1, 1):
            r.tube('fabric', [(s * .085, 0, .95), (s * .10, .01, .5), (s * .105, 0, .09)], [.092, .072, .058], low, 14)
    if scarf:
        r.lathe('fabric', 0, 0, [(.085, 1.40), (.10, 1.44), (.085, 1.50)], scarf, 18, 0, True, (1, .9))
        r.box('fabric', -.02, .07, .13, .16, .98, 1.44, scarf)


# ---- counters and bigger fittings -----------------------------------------------------------

def counter(r, w=2., d=.6, h=1.05, col=WALNUT, mat='wood', top=C('#2a2826'), tmat='marble_dark', panels=5, kick=IRON, over=.05):
    """Front faces +y."""
    r.box('gloss', -w / 2 + .03, w / 2 - .03, 0, d - .06, 0, .1, kick)
    r.box(mat, -w / 2, w / 2, 0, d - .02, .1, h - .04, col)
    for i in range(panels):
        a, b = -w / 2 + i * w / panels, -w / 2 + (i + 1) * w / panels
        r.box(mat, a + .05, b - .05, d - .02, d, .2, h - .14, r.vary(col, .06))
    r.box(tmat, -w / 2 - over, w / 2 + over, -.0, d + over, h - .04, h, top)


def shaker(r, x0, x1, z0, z1, d, col, handle=BRASS, mat='gloss', side=1, bar=False):
    """One framed cupboard door at depth d."""
    r.box(mat, x0 + .003, x1 - .003, d - .02, d - .006, z0 + .003, z1 - .003, mul(col, .93))
    f = min(.06, (x1 - x0) * .2)
    for a, b, c, e in ((x0, x0 + f, z0, z1), (x1 - f, x1, z0, z1), (x0, x1, z0, z0 + f), (x0, x1, z1 - f, z1)):
        r.box(mat, a + .003 * (a == x0), b - .003 * (b == x1), d - .01, d, c + .003 * (c == z0), e - .003 * (e == z1), col)
    x = x1 - .035 if side > 0 else x0 + .035
    z = (z0 + z1) / 2
    if bar:
        r.tube('chrome', [(x0 + .1, d + .02, z1 - .04), (x1 - .1, d + .02, z1 - .04)], .006, handle)
    else:
        r.ball('brass', x, d + .012, z, .013, handle, 8)


def espresso(r):
    """Two-group espresso machine, 0.75 m wide, back towards +y."""
    r.rbox('chrome', -.38, .38, -.24, .24, .10, .46, .05, C('#c9cccf'))
    r.box('gloss', -.34, .34, .235, .25, .2, .4, C('#8a1f1a'))
    r.box('chrome', -.36, .36, -.40, .05, .02, .09, STEEL)
    r.box('steel', -.36, .36, -.22, .22, .46, .475, STEEL)
    for x in (-.17, .17):
        r.cyl('chrome', x, -.29, .27, .34, .035, STEEL, 12)
        r.tube('plastic', [(x, -.3, .27), (x, -.46, .25)], .014, BLACK)
    cups(r, -.33, .33, .18, .475, .1)
    cups(r, -.33, .33, .02, .475, .1)


def beer_pump(r, col=C('#1f1a16'), badge=C('#c9a24a')):
    r.lathe('brass', 0, 0, [(.05, 0), (.045, .02), (.025, .06), (.022, .22), (.03, .25)], BRASS, 12)
    r.lathe('gloss', 0, 0, [(.012, .25), (.02, .36), (.014, .44), (.022, .49), (0, .51)], col, 10)
    r.lathe('gloss', 0, .035, [(0, -.045), (.045, 0), (0, .045)], badge, 14, .29, True, (1, .1))
    r.tube('brass', [(0, 0, .2), (0, .09, .2), (0, .12, .13)], .009, BRASS)


def bike(r, col=C('#1f4a4a')):
    """Bicycle along x, leaning on a wall behind it."""
    R = .335
    for x in (-.52, .52):
        r.tube('plastic', [(x + R * math.cos(t), .0, R + R * math.sin(t)) for t in np.linspace(0, 2 * PI, 33)], .014, BLACK, 6)
        r.tube('chrome', [(x + (R - .022) * math.cos(t), .0, R + (R - .022) * math.sin(t)) for t in np.linspace(0, 2 * PI, 33)], .007, STEEL, 5)
        for i in range(12):
            a = i * PI / 6
            r.tube('chrome', [(x, 0, R), (x + (R - .02) * math.cos(a), 0, R + (R - .02) * math.sin(a))], .0014, STEEL, 3)
    B, S, H, F = (-.09, 0, .29), (-.22, 0, .82), (.36, 0, .80), (.52, 0, R)
    for a, b in ((B, S), (S, H), (B, H), (B, (-.52, 0, R)), (S, (-.52, 0, R)), (H, F)):
        r.tube('gloss', [a, b], .015, col, 8)
    r.tube('gloss', [S, (-.24, 0, .95)], .013, STEEL)
    r.rbox('leather', -.37, -.12, -.06, .06, .94, .99, .025, C('#3a2418'), 0, 2)
    r.tube('gloss', [H, (.34, 0, .95), (.40, 0, .97)], .013, STEEL)
    r.tube('gloss', [(.30, .22, .97), (.40, .16, .98), (.42, 0, .97), (.40, -.16, .98), (.30, -.22, .97)], .012, STEEL)
    r.lathe('chrome', -.09, .03, [(0, 0), (.09, 0)], STEEL, 16, .29)


def balusters(r, p0, p1, n, h=.9, col=IRON, rail=WALNUT, kind='iron'):
    """Balustrade from p0 to p1 (feet), n uprights."""
    a, b = np.array(p0, float), np.array(p1, float)
    for i in range(n + 1):
        p = a + (b - a) * i / n
        if kind == 'iron':
            r.tube('gloss', [tuple(p), tuple(p + (0, 0, h))], .009, col, 6)
        else:
            r.lathe('gloss', p[0], p[1], [(.018, 0), (.018, .1), (.011, .16), (.024, .34), (.013, .52), (.016, h - .1), (.018, h)], col, 8, p[2])
    up = np.array((0, 0, h))
    r.tube('varnish', [tuple(a + up), tuple(b + up)], .032, rail, 10)


def gondola(r, w=1.2, h=1.9, d=.42, n=5, col=C('#e8e8e4'), pal=PACKS, stock=products, lit=0., header=None, fill=.95):
    """Shop shelving with price rails."""
    r.box('gloss', -w / 2, w / 2, 0, .03, 0, h, col)
    r.box('gloss', -w / 2, w / 2, 0, d, 0, .12, mul(col, .7))
    p = (h - .12) / n
    for i in range(n):
        z = .12 + p * i
        dd = d if i == 0 else d * .84
        r.box('gloss', -w / 2, w / 2, .02, dd, z, z + .02, col)
        stock(r, -w / 2 + .01, w / 2 - .01, dd - .02, z + .02, p - .05, pal, fill)
        x = -w / 2 + .03
        r.box('gloss', -w / 2, w / 2, dd, dd + .006, z - .015, z + .025, C('#dcdcd6'))
        while x < w / 2 - .06:
            r.box('cloth', x, x + .045, dd + .006, dd + .008, z - .012, z + .022, r.pick([C('#f7f4ea'), C('#f7f4ea'), C('#f2cf3a')]))
            x += r.u(.09, .2)
        if lit and i:
            r.box('emit', -w / 2 + .02, w / 2 - .02, dd - .03, dd - .012, z - .008, z - .002, mul(NEUTRAL, lit))
    if header:
        r.box('gloss', -w / 2, w / 2, 0, .06, h, h + .22, header)


def fridge(r, w=1.2, h=2.0, d=.6, pal=PACKS, stock=products, k=11, col=C('#2a2c30'), doors=2, header=None):
    """Upright display fridge with lit shelves behind glass doors."""
    r.box('gloss', -w / 2, w / 2, 0, .04, 0, h, C('#e9ebec'))
    for s in (-1, 1):
        r.box('gloss', s * w / 2, s * (w / 2 - .03), 0, d, 0, h, col)
    r.box('gloss', -w / 2, w / 2, 0, d, 0, .16, col)
    r.box('gloss', -w / 2, w / 2, 0, d, h - .16, h, header or col)
    n = 5
    p = (h - .36) / n
    for i in range(n):
        z = .18 + p * i
        r.box('gloss', -w / 2 + .03, w / 2 - .03, .04, d - .1, z, z + .012, C('#d8dcde'))
        stock(r, -w / 2 + .04, w / 2 - .04, d - .12, z + .012, p - .04, pal)
    for s in (-1, 1):
        r.box('emit', s * (w / 2 - .035), s * (w / 2 - .055), d - .09, d - .07, .2, h - .2, mul(DAYL, k))
    r.box('emit', -w / 2 + .05, w / 2 - .05, d - .09, d - .06, h - .18, h - .165, mul(DAYL, k))
    for i in range(doors):
        a, b = -w / 2 + i * w / doors, -w / 2 + (i + 1) * w / doors
        for x in (a, b):
            r.box('gloss', max(-w / 2, x - .015), min(w / 2, x + .015), d - .02, d + .005, .16, h - .16, IRON)
        r.tube('chrome', [(b - .05, d + .03, .8), (b - .05, d + .03, 1.3)], .01, STEEL)
    r.quad('glass', [(-w / 2, d - .005, .16), (w / 2, d - .005, .16), (w / 2, d - .005, h - .16), (-w / 2, d - .005, h - .16)], (.93, .96, .96))


DAYL = (.86, .95, 1.)


def extinguisher(r, z=.0):
    r.lathe('gloss', 0, .09, [(0, 0), (.07, .005), (.075, .05), (.075, .40), (.04, .47), (.02, .50)], C('#b01c18'), 14, z)
    r.box('plastic', -.03, .05, .07, .11, z + .5, z + .53, BLACK)


def stack(r, col, n=5, w=.4, d=.3, h=.3, mat='cloth'):
    z = 0
    for i in range(n):
        with r.at(r.u(-.02, .02), r.u(-.02, .02), z, r.u(-5, 5)):
            r.box(mat, -w / 2, w / 2, -d / 2, d / 2, 0, h / n * .98, r.vary(col, .12))
        z += h / n
