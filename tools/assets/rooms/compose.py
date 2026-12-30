"""The 34 rooms, composed from kit.py and furniture.py. One function per id in catalog.py.

Upper-floor rooms are looked into from the street below, so ceilings, cornices, tall shelves
and hanging lamps carry most of what is seen.
"""
import math

import numpy as np

from furniture import *  # noqa: F401,F403
from kit import *  # noqa: F401,F403

SKIRT = [(.022, 0), (.022, .15), (.012, .17), (0, .18)]


def cornice(r, col=WHITE, s=1.):
    H = r.H
    r.mould([(0, H - .20 * s), (.02 * s, H - .20 * s), (.025 * s, H - .16 * s), (.05 * s, H - .14 * s), (.075 * s, H - .09 * s), (.13 * s, H - .055 * s), (.14 * s, H - .03 * s), (.17 * s, H - .02 * s), (.17 * s, H)], col)


def rose(r, x=0, y=None, R=.34, col=WHITE):
    y = r.D / 2 if y is None else y
    r.lathe('gloss', x, y, [(R, 0), (R * .97, -.02), (R * .86, -.028), (R * .8, -.014), (R * .55, -.016), (R * .5, -.035), (R * .36, -.04), (R * .3, -.02), (.05, -.05), (0, -.05)], col, 36, r.H)
    for i in range(12):
        a = i * PI / 6
        r.ball('gloss', x + R * .68 * math.cos(a), y + R * .68 * math.sin(a), r.H - .018, R * .085, col, 8, .4)


def rail_mould(r, z, col=WHITE, s=1., mat='gloss'):
    r.mould([(0, z), (.018 * s, z + .008), (.03 * s, z + .03), (.018 * s, z + .05), (0, z + .055)], col, mat)


def wall_panels(r, wall, n, z0, z1, col, m=.12, w=None, mat='gloss'):
    """Raised moulding frames on a wall."""
    L = w or (r.W if wall == 'back' else r.D)
    c = 0 if wall == 'back' else r.D / 2
    with r.on(wall, c):
        for i in range(n):
            a, b = -L / 2 + i * L / n + m, -L / 2 + (i + 1) * L / n - m
            for q in ((a, b, z0, z0 + .03), (a, b, z1 - .03, z1), (a, a + .03, z0, z1), (b - .03, b, z0, z1)):
                r.box(mat, q[0], q[1], 0, .022, q[2], q[3], col)


def rug_at(r, name, x0, x1, y0, y1, col=(.95, .95, .95), z=.012, turn=False):
    uv = ((0, 0), (1, 0), (1, 1), (0, 1)) if not turn else ((0, 0), (0, 1), (1, 1), (1, 0))
    r.box('carpet', x0, x1, y0, y1, 0, z - .001, mul(col, .4))
    r.quad('rugpic:' + name, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], col, uv)


def ceiling(r, x=0, y=0):
    return r.at(x, y, r.H)


# ---- homes ---------------------------------------------------------------------------

def home_georgian(r):
    wall = C('#5f6e58')
    r.shell(wall, C('#a87a4c'), C('#e6e2d6'))
    r.mould(SKIRT, CREAM)
    cornice(r, C('#ece8dc'))
    rail_mould(r, 2.42, CREAM, .9)
    rose(r)
    # chimney breast, fireplace, overmantel mirror
    b = .30
    r.box('paint', -.86, .86, 4 - b, 4, 0, 3, wall)
    r.box('gloss', -.88, .88, 4 - b - .02, 4, 0, .17, CREAM)
    r.box('gloss', -.88, .88, 4 - b - .10, 4 - b, 2.86, 3, C('#ece8dc'))
    with r.on('back', 0, 0, b):
        fireplace(r)
        mantel_things(r, 1.16)
        mirror(r, .96, 1.02, 1.36, GOLD, .08, 'gilt', True)
    for s in (-1, 1):
        with r.on('back', s * 1.43):
            cabinet(r, 1.08, .82, .36, C('#cfd0bf'), 'gloss', 2, 0)
            with r.at(0, 0, .82):
                bookcase(r, 1.08, 1.62, .27, 5, C('#cfd0bf'), 'gloss', z0=.02, back=C('#4a5646'))
    with r.on('back', -1.52, .82, .30):
        table_lamp(r, .56, C('#c9c3b2'), power=15)
    with r.on('left', 2.1):
        sofa(r, 1.95, .88, C('#8c5a3c'), 'velvet', (C('#c9b48a'), C('#3f5a5e'), C('#a8472c')), 2, C('#b9ab8d'))
    with r.on('left', 2.75):
        picture(r, .78, .58, 'landscape:0', z=1.82)
    with r.on('left', 1.75):
        picture(r, .52, .66, 'portrait:1', z=1.86)
    with r.on('left', 1.05):
        picture(r, .44, .56, 'botanical:1', C('#2a2018'), 1.80, 'gloss', .03, .05)
    with r.at(1.30, 2.35, 0, 118):
        armchair(r, C('#3f5560'), 'velvet', True, cush=C('#c9a25a'))
    with r.at(1.70, 3.12):
        floor_lamp(r, 1.62, power=24)
    with r.on('right', 1.2):
        cabinet(r, 1.15, .82, .42, WALNUT, 'varnish', 2, 1)
    with r.on('right', .92, .82, .2):
        table_lamp(r, .54, C('#39506a'), power=14)
    with r.on('right', 1.45, .82, .2):
        plant(r.at(), .5, 'flowers', C('#dfe3e2'))
    with r.on('right', 1.2):
        picture(r, 1.0, .72, 'seascape:2', z=1.92)
    with r.on('right', 2.55):
        picture(r, .42, .52, 'portrait:4', z=1.75)
        picture(r, .36, .28, 'landscape:4', C('#2a2018'), 2.22, 'gloss', .03)
    rug_at(r, 'rug:0', -1.05, 1.05, .55, 3.25)
    with r.at(0, 1.75):
        table(r, 1.0, .55, .40, C('#5a3520'), 'varnish', 'taper')
        with r.at(-.2, 0, .40):
            stack(r, C('#8a8270'), 4, .28, .22, .12)
    drapes(r, C('#8b7b52'), .32, 'velvet', BRASS)


def home_flat_tv(r):
    r.shell(C('#cfc4ae'), C('#8f7352'), C('#dcd8cd'), fm='carpet')
    r.mould(SKIRT, WHITE)
    r.mould([(0, 2.94), (.05, 2.96), (.06, 3)], WHITE)
    with r.on('back', .55):
        cabinet(r, 1.6, .46, .4, C('#d9d6cf'), 'gloss', 3, 0, IRON)
        with r.at(0, .2, .46):
            tv(r, 1.12, 7.)
        with r.at(-.66, .2, .46):
            r.box('plastic', -.09, .09, -.1, .1, 0, .22, C('#161719'))
    with r.on('back', -1.25):
        bookcase(r, .78, 1.55, .36, 4, C('#e4e1d8'), 'gloss', PACKS, .7, 0, .02)
        with r.at(-.05, .18, 1.55):
            plant(r.at(), .42, 'tuft', C('#b56a46'))
    with r.on('back', .55):
        for i, (x, z, s) in enumerate(((.62, 1.75, 2), (.12, 1.88, 6), (-.36, 1.72, 11))):
            with r.at(x, 0, 0):
                picture(r, .32, .42, 'poster:%d' % s, C('#1d1d1f'), z, 'gloss', .018, .03)
    with r.on('left', 1.85):
        sofa(r, 2.0, .9, C('#7d8086'), 'fabric', (C('#d9a23a'), C('#3a5a6a')), 3, C('#c4684a'))
    with r.on('left', 1.95, 0, .40), r.at(0, 0, 0, 22):
        person(r, 'sit', C('#5a6a5c'), C('#2a3140'), arms='down')
    with r.at(-1.66, 3.22):
        floor_lamp(r, 1.52, C('#f2dfb6'), 17, WARM, IRON, 'gloss')
    with r.on('left', 1.6):
        picture(r, .95, .62, 'abstract:1', C('#d0b48a'), 1.78, 'wood', .02)
    with r.on('right', 2.5):
        radiator(r, 1.2, .58)
        for i, c in enumerate(('#3a5170', '#d8d2c6', '#8a3a36')):
            r.rbox('fabric', -.5 + i * .34, -.22 + i * .34, .03, .14, .34 + .04 * i, .75, .02, C(c), .004)
    with r.on('right', 1.1):
        with r.at(0, .1, 0, 0):
            bike(r, C('#a8402c'))
    rug_at(r, 'rug_modern', -1.0, 1.15, .9, 3.1)
    with r.at(.1, 1.85):
        table(r, 1.0, .5, .38, C('#c9a26c'), 'wood', 'taper')
        with r.at(.2, 0, .38):
            cups(r, -.1, .1, .1, 0, .2)
        with r.at(-.2, .05, .38):
            papers(r, 3, .05, .03)
            r.box('plastic', -.05, 0, -.1, .1, .01, .03, BLACK)
    with ceiling(r, 0, 2):
        r.cyl('gloss', 0, 0, -.03, 0, .05, WHITE)
        r.tube('plastic', [(0, 0, 0), (0, 0, -.45)], .004, WHITE)
        r.lathe('shade', 0, 0, [(.05, .0), (.2, -.08), (.24, -.2), (.2, -.32), (.05, -.4)], C('#e9e4d6'), 20, -.40)
    drapes(r, C('#6a7078'), .30, 'fabric', IRON)


def home_bedroom(r):
    r.shell(C('#8c9a92'), C('#b9ab93'), C('#e4e1d8'), fm='carpet', bm='leaves', back=(.95, .95, .95))
    r.mould(SKIRT, WHITE)
    cornice(r, WHITE, .7)
    rose(r, R=.24)
    with r.on('back', -.15):
        bed(r, 1.55, 2.0, C('#e3dccf'), WHITE, C('#9a5a48'), C('#4d5f63'), 1.28, scatter=(C('#b98a5a'), C('#5c6f63')))
    for s, on in ((-1, 1), (1, 1)):
        with r.on('back', -.15 + s * 1.12):
            cabinet(r, .46, .56, .4, C('#e2dccd'), 'gloss', 0, 2)
            with r.at(0, .2, .56):
                table_lamp(r, .5, C('#a9b7a8') if s < 0 else C('#a9b7a8'), power=20 if s < 0 else 7, kind='jar')
            with r.at(.12 * s, .3, .56):
                stack(r, C('#7a5a4a'), 3, .13, .19, .07)
    with r.on('back', -.15):
        picture(r, .86, .60, 'photo:3', C('#c8a56a'), 1.86, 'gilt', .025, .08)
    with r.on('right', 2.1):
        for i in range(3):
            shaker(r, -.95 + i * .63, -.95 + (i + 1) * .63, .1, 2.35, .56, C('#dfdacb'), BRASS)
        r.box('gloss', -.95, .94, 0, .54, 0, 2.42, C('#d6d0c0'))
        r.box('gloss', -.98, .97, 0, .60, 2.42, 2.5, C('#dfdacb'))
        for i in range(3):
            r.rbox('cloth', -.8 + i * .55, -.4 + i * .55, .08, .48, 2.5, 2.5 + r.u(.16, .32), .02, r.vary(r.pick([C('#b89a74'), C('#8a8f94'), C('#d9d2c2')])))
    with r.on('left', 1.7):
        cabinet(r, 1.2, .86, .45, C('#b98f62'), 'wood', 0, 3)
        with r.at(-.05, 0):
            mirror(r, .8, .8, 1.12, C('#c8a56a'), .03, 'gilt')
        with r.at(.42, .22, .86):
            plant(r.at(), .5, 'flowers', C('#cfd8d6'))
        with r.at(-.4, .22, .86):
            for k in range(6):
                r.lathe('ceramic', r.u(-.12, .12), r.u(-.1, .1), [(.02, 0), (.022, .06), (.01, .09), (.012, .12)], r.vary(r.pick([C('#d9b8a4'), C('#e6e0d2'), C('#b0883e')])), 8)
    with r.on('left', 3.1):
        r.cyl('wood', 0, .02, 1.72, 1.76, .02, OAK)
        with r.at(0, .10, 1.78, 0):
            garment(r, C('#6a4a5c'), 1.0, .44, 'dress')
    with r.at(.95, 1.15, 0, -60):
        armchair(r, C('#b98f7a'), 'velvet', False, .7, C('#e3dccf'))
    rug_at(r, 'rug:1', -1.35, 1.05, .8, 2.7, (.9, .9, .9))
    with ceiling(r, 0, 2):
        pendant(r, .42, 'drum', C('#e6dcc6'), .24, 5, WARM, WHITE)
    drapes(r, C('#9d8d84'), .36, 'velvet', BRASS)


def home_kitchen(r):
    wall = C('#e4dcc6')
    r.shell(wall, C('#f2efe6'), C('#e9e7df'), fm='checker')
    r.mould([(.015, 0), (.015, .1), (0, .11)], WHITE)
    unit, w = C('#5f7a78'), 2.95
    with r.on('back', -.45):
        r.box('gloss', -w / 2, w / 2, 0, .54, 0, .1, IRON)
        r.box('gloss', -w / 2, w / 2, 0, .57, .1, .87, mul(unit, .8))
        for i in range(5):
            a = -w / 2 + i * w / 5
            if i == 1:      # washing machine
                r.box('gloss', a + .005, a + w / 5 - .005, 0, .59, .1, .87, C('#eef0ee'))
                with r.at(a + w / 10, .59, .44, 0, -90):
                    r.lathe('gloss', 0, 0, [(.19, 0), (.19, .02), (.15, .03)], C('#c3c7c8'), 22)
                    r.lathe('ceramic', 0, 0, [(.15, .02), (.12, .035), (0, .04)], C('#1a1e22'), 20)
                r.box('plastic', a + .03, a + w / 5 - .03, .59, .594, .75, .83, C('#cfd3d2'))
            elif i == 3:    # oven
                r.box('gloss', a + .005, a + w / 5 - .005, 0, .59, .1, .87, C('#1b1d1f'))
                r.quad('ceramic', [(a + .06, .592, .2), (a + w / 5 - .06, .592, .2), (a + w / 5 - .06, .592, .62), (a + .06, .592, .62)], C('#0a0a0b'))
                r.tube('chrome', [(a + .06, .63, .67), (a + w / 5 - .06, .63, .67)], .01, STEEL)
            else:
                shaker(r, a, a + w / 5, .1, .87, .59, unit)
        r.box('wood', -w / 2 - .01, w / 2 + .01, 0, .62, .87, .91, C('#b9874f'))
        r.slab('metro', -w / 2, w / 2, 0, .012, .91, 1.48, C('#f0eee4'))
        for i in range(5):  # wall units, open shelf in the middle, hood
            a = -w / 2 + i * w / 5
            if i == 3:
                r.box('steel', a + .01, a + w / 5 - .01, 0, .44, 1.62, 1.70, STEEL)
                r.box('steel', a + .14, a + w / 5 - .14, 0, .28, 1.70, 2.5, STEEL)
            elif i == 2:
                for z in (1.50, 1.84):
                    r.box('wood', a, a + w / 5, 0, .26, z, z + .03, C('#b9874f'))
                cups(r, a, a + w / 5, .2, 1.53, .2)
                bottles(r, a, a + w / 5, .2, 1.87, .3, GLASSES, .9)
            else:
                r.box('gloss', a, a + w / 5, 0, .30, 1.48, 2.30, mul(unit, .85))
                shaker(r, a, a + w / 5, 1.48, 2.30, .32, unit)
        r.box('gloss', -w / 2, -w / 2 + 2 * w / 5, 0, .35, 2.30, 2.36, unit)
        r.box('emit', -w / 2 + .1, -w / 2 + 1.1, .1, .13, 1.465, 1.475, mul(SOFT, 14))
        # on the worktop
        r.lathe('chrome', -.95, .3, [(.08, 0), (.085, .1), (.06, .2), (.02, .23)], STEEL, 14, .91)
        r.box('chrome', -.62, -.36, .15, .32, .91, 1.10, STEEL)
        with r.at(-.1, .2, .91):
            for k in range(5):
                r.tube('wood', [(r.u(-.02, .02), 0, .02), (r.u(-.08, .08), r.u(-.03, .03), .30)], .007, PINE)
            r.cyl('ceramic', 0, 0, 0, .15, .055, C('#d9d2c0'))
        r.box('steel', .1, .55, .1, .5, .905, .915, STEEL)
        r.tube('chrome', [(.32, .08, .91), (.32, .08, 1.18), (.32, .2, 1.24), (.32, .27, 1.16)], .012, STEEL)
        r.lathe('gloss', .78, .3, [(.1, 0), (.115, .12), (.12, .13), (0, .14)], C('#a8372a'), 16, .925)
        plant(r.at(1.28, .2, .91), .34, 'tuft', C('#b56a46'))
    with r.on('back', 1.52):    # fridge
        r.rbox('gloss', -.31, .31, .02, .64, .03, 1.86, .03, C('#e9e8e2'))
        r.box('plastic', -.31, .31, .636, .643, 1.18, 1.19, C('#8a8a86'))
        for k in range(12):
            a, z = r.u(-.24, .2), r.u(1.25, 1.75)
            r.box('cloth', a, a + r.u(.04, .1), .64, .645, z, z + r.u(.05, .12), r.pick(PACKS + [WHITE, WHITE]))
        for k in range(3):
            r.box('cloth', -.25 + k * .17, -.1 + k * .17, .1, .4, 1.86, 1.86 + r.u(.1, .26), r.vary(r.pick(PACKS)))
    with r.on('left', 1.35):
        with r.at(0, .42):
            table(r, 1.15, .72, .74, PINE, 'wood', 'taper')
            with r.at(.1, 0, .74):
                r.lathe('ceramic', 0, 0, [(.05, 0), (.13, .06), (.125, .06), (.04, .01)], C('#e4e0d4'), 18)
                for k in range(6):
                    r.ball('gloss', r.u(-.06, .06), r.u(-.06, .06), .07, .035, r.pick([C('#d8892a'), C('#a8b83a'), C('#c0392a')]), 10)
            with r.at(-.32, .05, .74):
                papers(r, 4, .08, .06)
            for s in (-1, 1):
                with r.at(s * .78, 0, 0, s * 90):
                    chair(r, C('#d9d3c2'), None, 'slat', 'gloss')
    with r.on('left', 1.5):
        for k, z in enumerate((1.55, 1.92)):
            r.box('wood', -.6, .6, 0, .2, z, z + .025, PINE)
            products(r, -.58, .0, .17, z + .025, .26)
            if k:
                bottles(r, .02, .58, .17, z + .025, .3)
            else:
                books(r, .05, .58, .17, z + .025, .26)
    with r.on('left', 3.0):
        r.lathe('gloss', 0, .02, [(0, 0), (.14, 0)], WHITE, 24, 2.0)
        with r.at(0, .02, 2.02, 0, -90):
            r.lathe('gloss', 0, 0, [(0, .012), (.13, .012), (.15, .03), (.15, 0)], C('#22303a'), 28)
            r.lathe('cloth', 0, 0, [(0, .016), (.128, .016)], WHITE, 28)
            r.box('gloss', -.004, .004, 0, .09, .018, .02, BLACK)
            r.box('gloss', 0, .06, -.004, .004, .018, .02, BLACK)
    with r.on('right', 1.6):
        radiator(r, .9, .58)
        picture(r, .42, .56, 'poster:7', C('#c9a26c'), 1.72, 'wood', .02, .03)
    with r.on('right', .85):
        picture(r, .3, .38, 'poster:12', C('#c9a26c'), 1.70, 'wood', .02, .02)
    with r.on('right', 2.7):
        door(r, .8, 2.04, C('#e4e0d4'))
    with ceiling(r, -.1, 1.9):
        batten(r, 0, 0, 1.45, 30, C('#f3f7ea'))
    drapes(r, C('#cdbf9a'), .20, 'cloth', None, 2.7, 3)


def home_student(r):
    r.shell(C('#ddd6c6'), C('#7d8189'), C('#dedbd0'), fm='carpet')
    r.mould([(.015, 0), (.015, .1), (0, .11)], WHITE)
    r.mould([(0, 2.95), (.04, 2.97), (.05, 3)], WHITE)
    with r.on('left', 2.75):    # bed along the left wall
        with r.at(0, .02):
            r.box('wood', -1.02, 1.02, 0, .95, .12, .34, PINE)
            r.rbox('cloth', -1., 1., .02, .94, .32, .52, .05, WHITE)
            r.rbox('cloth', -.98, .55, -.0, 1.0, .36, .62, .09, C('#33567a'), .03, 4, .014)
            for k in range(5):
                r.rbox('cloth', -.9 + k * .3, -.78 + k * .3, .0, 1.005, .38, .626, .09, C('#d8b04a'), .03, 4, .014)
            with r.at(.78, .5, .56, 90, -64):
                r.rbox('cloth', -.3, .3, -.07, .07, 0, .42, .06, C('#d9d4c8'), .05, 3, .008)
            cushion(r, .1, .22, .6, .4, C('#c4503a'), 6)
            cushion(r, -.42, .22, .6, .38, C('#4f7a5c'), -8)
        for i, (x, z, s, w, h) in enumerate(((-.75, 1.55, 0, .42, .58), (-.2, 1.72, 3, .5, .7), (.36, 1.52, 8, .4, .56), (.82, 1.74, 14, .42, .6), (.36, 2.16, 5, .34, .44), (-.75, 2.12, 16, .36, .28))):
            r.quad('pic:poster:%d' % s, [(x + w / 2, .006, z - h / 2), (x - w / 2, .006, z - h / 2), (x - w / 2, .006, z + h / 2), (x + w / 2, .006, z + h / 2)], (.9, .9, .9))
        fairy(r, [(-1.2, .03, 2.44), (-.4, .03, 2.52), (.4, .03, 2.46), (1.2, .03, 2.52)], 26, .55)
    with r.on('back', .0):
        fairy(r, [(1.95, .03, 2.5), (1.0, .03, 2.46), (0, .03, 2.54), (-1.0, .03, 2.46), (-1.95, .03, 2.52)], 24, .55)
        for i, (x, z, s, w, h) in enumerate(((.05, 1.75, 1, .6, .84), (.66, 1.62, 9, .42, .56), (-.42, 1.98, 4, .3, .4))):
            r.quad('pic:poster:%d' % s, [(x + w / 2, .006, z - h / 2), (x - w / 2, .006, z - h / 2), (x - w / 2, .006, z + h / 2), (x + w / 2, .006, z + h / 2)], (.9, .9, .9))
        for i in range(12):   # pinned photographs
            x, z = -.95 + (i % 6) * .13, 1.5 + (i // 6) * .19
            r.quad('pic:photo:%d' % (i % 6), [(x + .055, .006, z), (x - .055, .006, z), (x - .055, .006, z + .15), (x + .055, .006, z + .15)], r.vary((.9, .8, .72), .3))
    with r.on('back', -.75, 0, .32):
        table(r, 1.3, .6, .74, C('#e0ddd4'), 'gloss', 'square')
        with r.at(-.05, .02, .74):
            laptop(r, 0, 2.2)
        with r.at(.48, -.1, .74, 180):
            anglepoise(r, 7)
        with r.at(-.48, -.1, .74):
            books(r, -.12, .14, .1, 0, .28)
        with r.at(.26, .1, .74):
            papers(r, 5, .06, .05)
            cups(r, .1, .3, .05, 0, .1)
    with r.at(.7, 2.75, 0, 20):
        office_chair(r, C('#2b2d33'))
        with r.at(0, -.3, .75):
            r.rbox('fabric', -.25, .25, -.05, .06, -.2, .38, .04, C('#6a7a52'), .02)
    with r.on('right', 2.2):
        with r.at(0, .32):
            rail(r, 1.25, 1.6, [C(c) for c in ('#22242a', '#5a6f8a', '#a83a30', '#d9d2c2', '#4a5a3a', '#8a8d92', '#c9973a')], ('top', 'top', 'coat'), (.045, .07), (.6, .8), metal=WHITE, mat='gloss')
            for k in range(3):
                shoe(r, -.4 + k * .3, 0, 0, r.pick([C('#d9d5cc'), C('#23252a'), C('#9a3a30')]), 90)
                shoe(r, -.4 + k * .3, .11, 0, r.pick([C('#d9d5cc'), C('#23252a')]), 86)
    with r.on('right', .95):
        bookcase(r, .8, 1.7, .3, 4, C('#d9b98a'), 'wood', fill=.75)
        plant(r.at(.1, .15, 1.7), .45, 'tuft', C('#e0ddd4'))
    with r.on('right', 2.2):
        r.quad('pic:poster:6', [(.5, .006, 1.8), (-.5, .006, 1.8), (-.5, .006, 2.45), (.5, .006, 2.45)], (.85, .85, .85))
    # laundry basket, bag, rug
    r.lathe('fabric', -.15, 3.55, [(0, 0), (.16, 0), (.2, .42), (.19, .42)], C('#b99a6a'), 16)
    r.ball('cloth', -.15, 3.55, .42, .16, C('#8a8f9a'), 12, .5)
    rug_at(r, 'rug_modern', -.7, .9, 1.1, 2.9, (.8, .55, .42))
    with ceiling(r, 0, 2):
        r.cyl('gloss', 0, 0, -.03, 0, .05, WHITE)
        r.tube('plastic', [(0, 0, 0), (0, 0, -.35)], .004, WHITE)
        r.lathe('shade', 0, 0, [(.04, 0), (.22, -.14), (.25, -.25), (.22, -.36), (.04, -.48)], C('#efeade'), 24, -.32)
        r.light('POINT', 0, 0, -.56, 4, WARM, .2)
    drapes(r, C('#5a6a80'), .28, 'cloth', WHITE)


def home_drawing_room(r):
    wall, trim = C('#a9b8b9'), C('#efece2')
    r.shell(wall, C('#c08e58'), C('#efece4'), fm='parquet')
    r.mould([(.03, 0), (.03, .2), (.015, .23), (0, .24)], trim)
    cornice(r, trim, 1.35)
    for i in range(34):     # dentils
        r.box('gloss', -1.9 + i * .115, -1.9 + i * .115 + .06, 3.88, 3.94, 2.70, 2.745, trim)
        for s in (-1, 1):
            r.box('gloss', s * 1.88, s * 1.94, .02 + i * .115, .08 + i * .115, 2.70, 2.745, trim)
    rail_mould(r, .86, trim)
    wall_panels(r, 'left', 3, 1.04, 2.52, trim)
    wall_panels(r, 'right', 3, 1.04, 2.52, trim)
    wall_panels(r, 'left', 3, .32, .78, trim)
    wall_panels(r, 'right', 3, .32, .78, trim)
    rose(r, 0, 1.9, .46, trim)
    b = .24
    r.box('paint', -.9, .9, 4 - b, 4, 0, 3, wall)
    r.box('gloss', -.93, .93, 4 - b - .16, 4 - b, 2.80, 3, trim)
    with r.on('back', 0, 0, b):
        fireplace(r, 1.5, 1.14, C('#f0ede6'), fire=1.2)
        mirror(r, 1.12, 1.25, 1.24, GOLD, .09, 'gilt', True)
        for s in (-1, 1):
            r.lathe('ceramic', s * .52, .1, [(.05, 0), (.03, .03), (.09, .14), (.085, .24), (.04, .30), (.055, .34)], C('#3f5f86'), 16, 1.14)
        r.lathe('gilt', 0, .1, [(.1, 0), (.09, .06), (.05, .1), (.07, .18), (.04, .26), (0, .30)], GOLD, 14, 1.14)
    for s in (-1, 1):
        with r.on('back', s * 1.45):
            r.box('gloss', -.36, .36, .0, .022, 1.04, 2.52, mul(trim, .95))
            r.box('paint', -.33, .33, .0, .026, 1.07, 2.49, wall)
            sconce(r, 1.85, 9, SOFT, C('#f3e6c8'), 2, GOLD)
            cabinet(r, .7, .84, .36, C('#7a4a28'), 'varnish', 1, 1, GOLD)
            plant(r.at(0, .2, .84), .62, 'flowers', C('#dfe6ea')) if s < 0 else table_lamp_at(r, 0, .2, .84)
    with r.on('left', 2.0):
        sofa(r, 1.95, .86, C('#c9b98f'), 'velvet', (C('#6f8794'), C('#d9cdb0'), C('#6f8794')), 2, None, GOLD)
        picture(r, 1.1, .82, 'landscape:2', GOLD, 1.85, 'gilt', .09)
    with r.on('right', 2.1):
        with r.at(0, .05):
            cabinet(r, 1.3, .86, .42, C('#5c2a18'), 'varnish', 2, 1, GOLD)
            table_lamp_at(r, -.45, .2, .86, C('#d9d2c0'))
            table_lamp_at(r, .45, .2, .86, C('#d9d2c0'))
        picture(r, .82, 1.05, 'portrait:2', GOLD, 1.92, 'gilt', .09)
    with r.at(1.1, 3.0, 0, 150):
        armchair(r, C('#6f8794'), 'velvet', False, .72, None, GOLD)
    with r.at(-1.0, 3.15, 0, 205):
        armchair(r, C('#6f8794'), 'velvet', False, .72, None, GOLD)
    rug_at(r, 'rug:1', -1.15, 1.15, .6, 3.2)
    with r.at(0, 1.7):
        table(r, 1.1, .6, .42, C('#5c2a18'), 'varnish', 'taper')
        plant(r.at(0, 0, .42), .36, 'flowers', C('#e6e2d6'))
    with ceiling(r, 0, 1.9):
        chandelier(r, .72, .40, 10, 95, SOFT, GOLD, True, 2)
    drapes(r, C('#a88a4a'), .40, 'velvet', None, 2.76, 5)
    r.box('velvet', -2, 2, .04, .2, 2.62, 2.8, C('#a88a4a'))
    for i in range(24):
        r.ball('fabric', -1.95 + i * .17, .19, 2.61, .03, GOLD, 8)


def table_lamp_at(r, x, y, z, base=C('#3f5f86'), power=9, h=.52, kind='jar', sh=C('#f3e6c8')):
    with r.at(x, y, z):
        table_lamp(r, h, base, sh, power, SOFT, kind)


def home_hall(r):
    top, low = C('#e2d8bf'), C('#6b3b30')
    r.shell(top, C('#cfc7b6'), C('#e6e2d6'), fm='checker')
    r.plane('left', 'anaglypta', low, z0=0, z1=.98)
    for w in ('left', 'back'):
        L = 4
        with r.on(w, 2 if w == 'left' else 0):
            r.box('anaglypta', -2, 2, 0, .006, 0, .98, low)
    r.mould(SKIRT, C('#4a2a22'))
    rail_mould(r, .98, C('#4a2a22'))
    cornice(r, WHITE, .8)
    with r.on('back', -1.05):
        door(r, .86, 2.05, C('#3e5a50'), 4, BRASS, mul(WARM, 1.2), C('#e6e0d0'))
    # stairs climbing the right side towards the back
    n, x0, x1 = 13, .98, 2.0
    for i in range(n):
        y, z = .75 + i * .25, .19 * (i + 1)
        r.box('gloss', x0, x1, y, y + .25, 0 if i < 1 else z - .45, z, C('#d9d3c4'))
        r.box('carpet', x0 + .18, x1 - .14, y - .012, y + .25, z, z + .012, C('#7a2f2a'))
        r.box('carpet', x0 + .18, x1 - .14, y - .014, y, z - .19, z + .012, C('#7a2f2a'))
        r.tube('brass', [(x0 + .16, y - .016, z - .17), (x1 - .12, y - .016, z - .17)], .008, BRASS)
        for k in (0, 1):
            r.lathe('gloss', x0 + .05, y + .06 + k * .12, [(.018, 0), (.018, .1), (.011, .16), (.024, .32), (.013, .5), (.016, .8), (.018, .86 + k * .095)], C('#e9e4d8'), 8, z)
    r.tube('varnish', [(x0 + .05, .78, .19 + .90), (x0 + .05, .75 + n * .25, .19 * n + .98)], .034, C('#5c2a18'), 10)
    r.box('gloss', x0, x0 + .1, .66, .76, 0, 1.18, C('#5c2a18'))
    r.ball('varnish', x0 + .05, .71, 1.22, .07, C('#5c2a18'), 14)
    # panelled understairs
    P = [(x0 - .001, 1.0, 0), (x0 - .001, 4, 0), (x0 - .001, 4, .19 * 12.6), (x0 - .001, 1.0, .19)]
    r.quad('gloss', P, C('#d9d3c4'))
    with r.on('left', 2.55):     # coat hooks
        r.box('gloss', -.85, .85, 0, .03, 1.72, 1.84, C('#efeade'))
        cols = [C(c) for c in ('#23303f', '#7a6a4a', '#8c2f2a', '#2a2a2c', '#5a6a4c', '#b9a27a', '#3f4a63')]
        for i in range(7):
            x = -.72 + i * .24
            r.tube('brass', [(x, .03, 1.78), (x, .09, 1.76), (x, .10, 1.80)], .008, BRASS)
            if i != 4:
                with r.at(x, .13, 1.80, r.u(-14, 14)):
                    garment(r, cols[i], r.u(.8, 1.08), .40, 'coat')
        r.box('wood', -.8, .8, .0, .30, .42, .45, OAK)
        for s in (-.76, .76):
            r.box('wood', s - .02, s + .02, 0, .28, 0, .42, OAK)
        for i in range(6):
            shoe(r, -.66 + i * .25, .16, r.pick([0, .45]), r.pick([C('#3a2a20'), C('#d6d2c8'), C('#22344a'), C('#1c1a18')]), r.u(-9, 9), i % 3 == 0)
    with r.on('left', 1.15):
        cabinet(r, .8, .8, .28, C('#8a5a34'), 'varnish', 0, 1)
        mirror(r, .5, .72, 1.18, C('#5c2a18'), .05, 'varnish')
        with r.at(.2, .14, .8):
            r.lathe('ceramic', 0, 0, [(.04, 0), (.09, .035), (.085, .035), (0, .01)], C('#4a7080'), 16)
        with r.at(-.18, .14, .8):
            papers(r, 7, .03, .02)
        r.lathe('fabric', .6, .16, [(.1, 0), (.12, .5), (.11, .5), (.1, .4)], C('#7a6a52'), 14)
        for k in range(3):
            r.tube('fabric', [(.6 + r.u(-.04, .04), .16, .05), (.6 + r.u(-.07, .07), .16 + r.u(-.05, .05), .85)], [.02, .012], r.pick([C('#1c1c20'), C('#7a2a2a'), C('#2f4a3a')]))
    with r.on('back', .1):
        picture(r, .44, .58, 'photo:2', IRON, 1.66, 'gloss', .02, .06)
    with r.on('right', 1.9):
        for i in range(4):
            with r.at(-1.0 + i * .62, 0, .5 + i * .47):
                picture(r, .34, .44, ('photo:%d' % i) if i % 2 else 'landscape:%d' % (i + 5), r.pick([IRON, GOLD]), 1.35, 'gloss', .02, .04)
    with ceiling(r, -.35, 1.75):
        r.lathe('gloss', 0, 0, [(.18, 0), (.16, -.02), (.05, -.03), (0, -.04)], WHITE, 24)
        pendant(r, .72, 'bulb', C('#c9a86a'), .1, 46, (1, .74, .45), C('#5a4a34'))


def home_study(r):
    wall = C('#2c3f3a')
    r.shell(wall, C('#7a5230'), C('#b9b4a4'), fm='boards')
    r.mould(SKIRT, wall)
    cornice(r, C('#a9a595'), .8)
    for i in range(3):
        with r.on('back', -1.32 + i * 1.32):
            bookcase(r, 1.30, 2.74, .32, 7, C('#5a3a22'), 'varnish', fill=.95, sets=.2)
    with r.on('left', 2.6):
        bookcase(r, 1.5, 2.74, .3, 7, C('#5a3a22'), 'varnish', LAW + BOOKS, .95, .3)
    with r.at(-.1, 2.35, 0, 180):
        table(r, 1.65, .8, .76, C('#5c2a18'), 'varnish', 'square')
        for s in (-1, 1):
            r.box('varnish', s * .45, s * .78, -.34, .34, .06, .70, C('#5c2a18'))
            for k in range(3):
                r.box('varnish', s * .47, s * .76, .34, .355, .10 + k * .2, .28 + k * .2, C('#6d3420'))
                r.ball('brass', s * .615, .365, .19 + k * .2, .012, BRASS, 8)
        r.box('leather', -.6, .6, -.28, .28, .76, .763, C('#1f3f2c'))
        with r.at(.42, .02, .765, 8):
            bankers_lamp(r, 13)
        with r.at(-.05, -.1, .765):
            papers(r, 6, .14, .08)
        with r.at(-.52, -.05, .765, 20):
            stack(r, C('#6a4a34'), 5, .2, .28, .2)
        with r.at(-.2, .2, .765, 160):
            books(r, -.1, .1, .1, 0, .24)
    with r.at(-.1, 3.05, 0, 180):
        armchair(r, C('#5a2a1a'), 'leather', True, .7)
    with r.on('right', 2.7):
        cabinet(r, 1.2, .86, .42, C('#4a2a18'), 'varnish', 2, 1)
        with r.at(.35, .2, .86):   # globe
            r.lathe('varnish', 0, 0, [(.1, 0), (.09, .02), (.02, .04), (.02, .1)], C('#3a2014'), 14)
            r.ball('gloss', 0, 0, .25, .15, C('#5f7f86'), 20)
            r.tube('brass', [(.17 * math.sin(t), 0, .25 - .17 * math.cos(t)) for t in np.linspace(0, PI, 14)], .006, BRASS)
        with r.at(-.3, .2, .86):
            for k in range(3):
                bottle(r, -.12 + k * .11, 0, 0, .28, r.pick(GLASSES))
        picture(r, .95, .68, 'seascape:5', GOLD, 1.78, 'gilt', .07)
        r.tube('brass', [(-.2, .02, 2.22), (-.2, .16, 2.30), (.2, .16, 2.30), (.2, .02, 2.22)], .008, BRASS)
        r.light('AREA', 0, .17, 2.29, 3.5, WARM, .4, (0, .0, 1.7), sy=.04)
    with r.on('right', 1.25):
        for i in range(4):
            with r.at(-.45 + (i % 2) * .5, 0, 0):
                picture(r, .34, .42, ['botanical:2', 'photo:4', 'landscape:7', 'botanical:9'][i], C('#1d1512'), 1.45 + (i // 2) * .55, 'gloss', .025, .05)
        with r.at(-.1, .45, 0, 0):
            armchair(r, C('#4a5a44'), 'leather', False, .74, C('#a8763a'))
    rug_at(r, 'rug:2', -1.3, 1.1, .7, 3.1, (.85, .85, .85))
    r.light('POINT', -.1, 1.9, 2.2, 2.2, WARM, .4)
    drapes(r, C('#4a3a2a'), .36, 'velvet', BRASS)


def home_dark(r):
    r.shell(C('#8a8f96'), C('#7a5c40'), C('#cfcdc6'), holes={'back': (.35, 1.15, 0, 2.05)})
    r.mould([(.018, 0), (.018, .12), (0, .13)], WHITE, walls='lr')
    r.box('gloss', -2, .26, 3.982, 4, 0, .13, WHITE)
    r.box('gloss', 1.24, 2, 3.982, 4, 0, .13, WHITE)
    cornice(r, WHITE, .6)
    # the lit landing behind the open door
    hall = C('#d9cba8')
    for q in ([(-.6, 4.0, 0), (-.6, 5.6, 0), (-.6, 5.6, 2.7), (-.6, 4.0, 2.7)], [(1.5, 4.0, 0), (1.5, 5.6, 0), (1.5, 5.6, 2.7), (1.5, 4.0, 2.7)],
              [(-.6, 5.6, 0), (1.5, 5.6, 0), (1.5, 5.6, 2.7), (-.6, 5.6, 2.7)], [(-.6, 4, 2.7), (1.5, 4, 2.7), (1.5, 5.6, 2.7), (-.6, 5.6, 2.7)]):
        r.quad('paint', q, hall)
    r.quad('boards', [(-.6, 4, 0), (1.5, 4, 0), (1.5, 5.6, 0), (-.6, 5.6, 0)], C('#9a734a'), ((0, 0), (2.1, 0), (2.1, 1.6), (0, 1.6)))
    with r.at(.9, 5.59, 0, 180):
        picture(r, .5, .62, 'botanical:4', IRON, 1.55, 'gloss', .02, .05)
        r.box('gloss', -1, 1.5, 0, .02, 0, .14, WHITE)
    r.light('POINT', .5, 4.75, 2.45, 75, WARM, .08)
    for x in (.35, 1.15):
        s = -1 if x < 1 else 1
        r.box('gloss', x, x + s * .09, 3.965, 4.0, 0, 2.14, WHITE)
    r.box('gloss', .26, 1.24, 3.965, 4.0, 2.05, 2.14, WHITE)
    with r.at(1.13, 3.97, 0, 100):     # the open door, swung into the room
        with r.at(-.40, -.02):
            door_leaf(r, .78, 2.02, C('#dcd8cc'))
    with r.on('left', 2.1):
        with r.at(0, 0, 0):
            sofa(r, 1.9, .88, C('#5f6672'), 'fabric', (C('#a89a7a'), C('#8a4a3a')), 2, C('#8a8f86'))
        picture(r, .9, .62, 'abstract:0', IRON, 1.72, 'gloss', .02)
    with r.on('right', 1.6):
        cabinet(r, 1.4, .72, .45, C('#6d452a'), 'wood', 2, 1)
        with r.at(.1, .2, .72):
            tv(r, .95, .0)
        with r.at(-.55, .2, .72):
            plant(r.at(), .5, 'tuft')
    with r.on('back', -1.2):
        bookcase(r, 1.1, 2.0, .3, 5, C('#6d452a'))
    with r.at(.0, 1.6):
        table(r, .95, .5, .40, C('#6d452a'), 'wood', 'taper')
        with r.at(.1, 0, .4):
            stack(r, C('#9a8f7c'), 3, .24, .18, .07)
            r.lathe('ceramic', -.3, .05, [(.035, 0), (.04, .09), (.036, .09), (0, .01)], WHITE, 12)
    with r.at(1.35, 3.1, 0, 140):
        floor_lamp_off(r)
    rug_at(r, 'rug:2', -.95, 1.1, .6, 2.8)
    with r.on('left', .75):
        plant(r.at(0, .35), 1.45, 'palm', C('#7a7468'))
    r.light('AREA', 0, .1, 2.6, 2.6, (.62, .72, 1.), 2.4, (0, 2.4, .6), sy=.8)     # street light through the glass
    drapes(r, C('#5a5f68'), .34, 'fabric', IRON)


def floor_lamp_off(r):
    r.lathe('gloss', 0, 0, [(.14, 0), (.14, .015), (.012, .04), (.012, 1.5)], IRON, 14)
    r.lathe('cloth', 0, 0, [(.2, 1.3), (.14, 1.56)], C('#cfc6b0'), 20)


def door_leaf(r, w, h, col):
    r.box('gloss', -w / 2, w / 2, -.018, .018, 0, h, mul(col, .85))
    for f in (-.022, .018):
        for a, b, c, d in ((-w / 2, -w / 2 + .11, 0, h), (w / 2 - .11, w / 2, 0, h), (-.05, .05, 0, h), (-w / 2, w / 2, 0, .2), (-w / 2, w / 2, .86, .98), (-w / 2, w / 2, h - .12, h)):
            r.box('gloss', a, b, f, f + .004, c, d, col)
    for f in (-.05, .05):
        r.ball('brass', -w / 2 + .06, f, 1., .028, BRASS, 10)


def home_modern(r):
    r.shell(C('#eeece6'), C('#c9ab86'), C('#f0eeea'))
    r.mould([(.012, 0), (.012, .07), (0, .07)], WHITE)
    # dropped ceiling with a cove
    r.box('paint', -1.5, 1.5, .5, 3.45, 2.86, 2.93, C('#f0eeea'))
    for q in ((-1.42, 1.42, .55, .58), (-1.42, 1.42, 3.37, 3.40), (-1.45, -1.42, .55, 3.40), (1.42, 1.45, .55, 3.40)):
        r.box('emit', *q, 2.935, 2.945, mul(SOFT, 9))
    with r.on('back', -.1):
        picture(r, 1.9, 1.22, 'abstract:2', C('#1b1b1c'), 1.68, 'gloss', .018, 0, 0)
        cabinet(r, 2.3, .5, .42, C('#8a5a34'), 'wood', 4, 0, IRON, .1)
        with r.at(.85, .2, .5):
            table_lamp(r, .42, C('#d9d5cc'), C('#f6ecd6'), 9, SOFT, 'cyl', .9)
        with r.at(-.8, .2, .5):
            r.lathe('ceramic', 0, 0, [(.06, 0), (.12, .12), (.1, .26), (.03, .34), (.035, .4)], C('#2f3a3c'), 18)
            for k in range(9):
                r.tube('wood', [(0, 0, .36), (r.u(-.14, .14), r.u(-.08, .08), r.u(.75, 1.0))], .003, C('#8a7a5a'), 4)
        with r.at(-.35, .2, .5):
            stack(r, C('#c9c2b4'), 4, .3, .24, .12)
            r.ball('brass', 0, 0, .17, .05, BRASS, 14)
    with r.on('left', 1.95):
        sofa(r, 2.3, .95, C('#a3a19c'), 'fabric', (C('#2f4a5a'), C('#c9733a'), C('#e3ddd0')), 3, None, IRON)
    with r.on('left', 1.95):
        for k in range(2):
            r.box('wood', -.9 + k * 1.0, -.1 + k * 1.0, 0, .2, 1.62 + .28 * k, 1.65 + .28 * k, C('#c08e58'))
            with r.at(-.5 + k * 1.0, 0, 1.65 + .28 * k):
                books(r, -.38, .1, .18, 0, .28, fill=.9)
                ornament(r, .24, .1, 0, .22)
    with r.on('right', 1.5):
        with r.at(0, .45, 0, 0):
            table(r, 1.5, .8, .74, C('#e7e3da'), 'gloss', 'taper', .03, OAK)
            for x in (-.38, .38):
                with r.at(x, .56, 0, 180):
                    chair(r, OAK, C('#3a3d42'), 'panel')
            plant(r.at(.1, 0, .74), .42, 'flowers', C('#b9c4c4'))
    with r.on('right', 1.5):
        picture(r, .62, .82, 'poster:3', C('#c9a26c'), 1.72, 'wood', .02, .05)
    with r.on('right', 3.35):
        plant(r.at(0, .4), 1.9, 'ficus', C('#e4e1da'), .2)
    rug_at(r, 'rug_modern', -1.0, .75, .8, 3.0, (.96, .94, .9))
    with r.at(-.1, 1.9):
        r.lathe('marble', 0, 0, [(0, .34), (.42, .34), (.42, .37), (0, .37)], C('#efece6'), 32)
        for i in range(3):
            a = i * 2.1
            r.tube('gloss', [(.12 * math.cos(a), .12 * math.sin(a), .34), (.32 * math.cos(a), .32 * math.sin(a), 0)], .014, IRON)
        with r.at(.1, 0, .37):
            stack(r, C('#b9b2a4'), 3, .22, .16, .06)
    with ceiling(r):
        for x in (-1.75, 1.75):
            for y in (.6, 1.6, 2.6, 3.6):
                downlight(r, x, y, 7, SOFT, 62, (x * 1.12, y, -2.4))
        for x in (-.7, .5):
            downlight(r, x, 3.62, 10, SOFT, 64, (x, 4, -1.5))
    drapes(r, C('#d9d4c9'), .30, 'fabric', None, 2.95, 6, True)


# ---- work ----------------------------------------------------------------------------

def office_open(r):
    r.shell(C('#d9dbd6'), C('#59626c'), C('#f4f4ee'), fm='carpet', cm='ceiling_grid')
    r.mould([(.012, 0), (.012, .1), (0, .1)], C('#6a6d70'))
    with ceiling(r):
        for x in (-1.5, .3):
            for y in (.3, 1.5, 2.7):
                panel(r, x, y, .6, .6, 11, C('#f4fbff'))
                panel(r, x + .6, y, .6, .6, 11, C('#f4fbff'))
        for x, y in ((-.3, .9), (-.3, 2.1), (1.5, 2.1)):
            for k in range(5):
                r.box('gloss', x - .27, x + .27, y - .22 + k * .1, y - .18 + k * .1, -.012, -.004, C('#a9aaa6'))
        r.lathe('gloss', 1.5, 3.3, [(.06, 0), (.05, -.04), (0, -.05)], WHITE, 14)
        r.box('plastic', -.9, -.5, 3.86, 3.9, -.62, -.42, C('#0f5a36'))
        r.box('glow', -.88, -.52, 3.855, 3.86, -.60, -.44, mul((.05, .9, .35), 1.1))
        r.box('glow', -.84, -.66, 3.85, 3.856, -.55, -.50, (1.3, 1.5, 1.3))
    # desks along both sides and the back, screens facing the aisle
    for wall, n in (('left', 2), ('right', 2)):
        for i in range(n):
            with r.on(wall, .95 + i * 1.5):
                with r.at(0, .42):
                    table(r, 1.42, .8, .73, C('#e9e6de'), 'gloss', 'square', .025, C('#b9bcbf'))
                    r.box('fabric', -.7, .7, -.41, -.38, .73, 1.15, C('#5f7f8a') if wall == 'left' else C('#8a939a'))
                    for k, x in enumerate((-.32, .30)):
                        with r.at(x, -.12, .73, r.u(-10, 10)):
                            monitor(r, r.rng.randint(0, 7), .56, 2.2)
                    with r.at(.0, .18, .73):
                        papers(r, 4, .4, .06)
                        r.box('plastic', -.55, -.12, -.05, .09, .0, .015, C('#24262a'))
                        cups(r, .4, .55, .0, 0, .1)
                with r.at(r.u(-.2, .2), 1.12, 0, 180 + r.u(-35, 35)):
                    office_chair(r, C('#25282d'), r.pick([C('#2f5a6a'), C('#2e3238')]))
    with r.on('back', -1.2):
        for k in range(3):
            with r.at(-.5 + k * .5, 0):
                r.box('gloss', -.24, .24, 0, .45, 0, 1.32, C('#c3c7c6'))
                for j in range(4):
                    r.box('gloss', -.23, .23, .45, .462, .03 + j * .32, .33 + j * .32, r.vary(C('#d2d5d3'), .04))
                    r.box('chrome', -.06, .06, .462, .475, .24 + j * .32, .26 + j * .32, STEEL)
        with r.at(0, 0, 1.32):
            boxfiles(r, -.7, .2, .34, 0, .33)
        plant(r.at(.5, .24, 1.32), .5, 'tuft', C('#e6e4dc'))
    with r.on('back', .55):
        r.box('gloss', -.85, .85, 0, .025, .95, 2.05, C('#b9bcbf'))
        r.box('ceramic', -.82, .82, 0, .03, .98, 2.02, C('#f4f5f3'))
        for i in range(26):
            x, z = r.u(-.75, .55), r.u(1.1, 1.92)
            r.box('cloth', x, x + r.u(.04, .22), .031, .032, z, z + .012, r.pick([C('#1f3f8a'), C('#1a1a1c'), C('#a82a2a'), C('#1a1a1c')]))
        for i in range(11):
            x, z = .42 + (i % 4) * .1 - .1, 1.7 - (i // 4) * .12
            r.box('cloth', -x, -x + .075, .031, .034, z, z + .075, r.pick([C('#f0d84a'), C('#f0a0b0'), C('#a0d8e0')]))
    with r.on('back', 1.68):
        door(r, .5, 2.05, C('#a88054'), 4, STEEL, None, C('#8a8d8f'), 'wood')
    with r.at(.15, 3.35):
        table(r, 1.3, .55, .73, C('#e9e6de'), 'gloss', 'square', .025, C('#b9bcbf'))
        with r.at(-.2, 0, .73, 180):
            laptop(r, 1, 1.6)
    with r.on('left', 3.72):
        plant(r.at(0, .3), 1.5, 'palm', C('#3f4246'))
    r.box('paint', 1.72, 2, 1.55, 1.85, 0, 3, C('#d0d2cd'))      # column
    with r.on('back', 1.22):
        extinguisher(r, .22)


def office_agency(r):
    r.shell(C('#e4e0d6'), C('#c29a68'), C('#3a3b3d'), bm='brick', back=C('#f3e6d8'), fm='boards_worn')
    r.mould([(.015, 0), (.015, .12), (0, .12)], C('#2b2c2e'), walls='lr')
    # exposed services and joists
    for i in range(6):
        r.box('wood', -2, 2, .35 + i * .68, .42 + i * .68, 2.82, 3, C('#6a4a30'))
    r.tube('steel', [(-1.25, -.0, 2.62), (-1.25, 4, 2.62)], .15, C('#c9ccce'), 20)
    for i in range(9):
        r.tube('steel', [(-1.25, .3 + i * .45, 2.62), (-1.25, .32 + i * .45, 2.62)], .158, C('#dcdfe0'), 20)
    r.tube('gloss', [(1.7, 0, 2.7), (1.7, 4, 2.7)], .03, C('#a83a2a'), 8)
    r.tube('steel', [(1.55, 0, 2.74), (1.55, 4, 2.74)], .016, STEEL, 6)
    for y in (.95, 2.05, 3.1):
        for x in (-.45, .45):
            with ceiling(r, x, y):
                pendant(r, .95, 'dome', C('#1d2322') if (x > 0) == (y > 2) else C('#b5522e'), .21, 22, SOFT)
    with r.at(0, 1.95):
        table(r, 1.35, 2.7, .74, C('#c08a52'), 'wood', 'square', .05, IRON)
        for i, y in enumerate((-.95, -.1, .8)):
            for s in (-1, 1):
                with r.at(s * .34, y, .74, 90 * s + r.u(-8, 8)):
                    if (i + (s > 0)) % 3 == 0:
                        monitor(r, i * 2 + (s > 0), .58, 1.8)
                    else:
                        laptop(r, i + 3 * (s > 0), 1.8)
                with r.at(s * .98, y, 0, 90 * s):
                    chair(r, C('#d9a24a') if (i + s) % 3 == 0 else C('#2b2e31'), None, 'panel', 'gloss')
        with r.at(0, .3, .74):
            cups(r, -.12, .16, .02, 0, .1)
            papers(r, 7, .16, .6)
        plant(r.at(0, -.7, .74), .36, 'tuft', C('#e4e0d6'))
    with r.on('back', -1.0):
        for z in (1.35, 1.75, 2.15):
            r.box('wood', -.75, .75, 0, .25, z, z + .035, C('#b9844e'))
            for x in (-.6, .6):
                r.box('gloss', x - .01, x + .01, 0, .24, z - .02, z, IRON)
        books(r, -.72, .1, .22, 1.385, .32)
        ornament(r, .35, .12, 1.385, .26)
        plant(r.at(.6, .13, 1.385), .4, 'tuft', C('#b56a46'))
        boxfiles(r, -.7, .1, .24, 1.785, .33, [C('#d9d4c8'), C('#c98a3c'), C('#2f4a52')])
        plant(r.at(.4, .13, 1.785), .42, 'tuft', C('#e4e0d6'))
        for k in range(4):
            plant(r.at(-.55 + k * .36, .13, 2.185), r.u(.34, .5), r.pick(['tuft', 'snake']), r.pick([C('#e4e0d6'), C('#b56a46'), C('#2f4a52')]))
        cabinet(r, 1.5, .8, .45, C('#e6e2d8'), 'gloss', 3, 0, IRON)
        with r.at(-.4, .22, .8):
            espresso_small(r)
        with r.at(.35, .22, .8):
            stack(r, C('#cfc8ba'), 6, .3, .22, .24)
    with r.on('back', .95):
        r.box('wood', -.8, .8, 0, .03, 1.0, 2.2, C('#c9a26c'))
        for i in range(22):
            x, z, w, h = r.u(-.72, .5), r.u(1.05, 1.95), r.u(.09, .24), r.u(.09, .22)
            k = r.rng.randint(0, 19)
            r.quad(r.pick(['pic:poster:%d' % k, 'pic:photo:%d' % (k % 6), 'cloth']), [(x + w, .034 + i * .0006, z), (x, .034 + i * .0006, z), (x, .034 + i * .0006, z + h), (x + w, .034 + i * .0006, z + h)], r.vary((.85, .82, .76), .15))
    with r.on('left', 1.9):
        for i in range(3):
            with r.at(-1.05 + i * 1.02):
                picture(r, .62, .86, 'poster:%d' % (2 + i * 4), IRON, 1.62, 'gloss', .018, .05)
    with r.on('right', 2.0):
        with r.at(-.2, .14, .02):
            bike(r, C('#2f6a72'))
        r.quad('pic:slide', [(.95, .01, 1.35), (-.55, .01, 1.35), (-.55, .01, 2.2), (.95, .01, 2.2)], (.9, .9, .9))
    with r.on('right', 3.5):
        plant(r.at(0, .4), 2.0, 'monstera', C('#3f4246'), .2)
    with r.on('left', 3.55):
        plant(r.at(0, .4), 1.9, 'ficus', C('#b9a88a'), .19)


def espresso_small(r):
    r.rbox('chrome', -.14, .14, -.18, .18, 0, .36, .03, STEEL)
    r.box('plastic', -.1, .1, .1, .19, .04, .2, BLACK)
    cups(r, .2, .5, .1, 0, .1)


def office_meeting(r):
    r.shell(C('#cfd2ce'), C('#3f4a57'), C('#eeeeea'), fm='carpet', holes={'right': (.12, 3.88, .08, 2.62)})
    r.mould([(.012, 0), (.012, .08), (0, .08)], C('#3a3d40'), walls='lb')
    # glass partition on the right wall plane, corridor behind it
    for y in (.12, 1.06, 2.0, 2.94, 3.88):
        r.box('gloss', 1.965, 2.0, y - .02, y + .02, 0, 2.66, C('#17181a'))
    for z in (.08, 2.1, 2.62):
        r.box('gloss', 1.965, 2.0, 0, 4, z - .02, z + .02, C('#17181a'))
    r.quad('glass', [(1.99, .12, .08), (1.99, 3.88, .08), (1.99, 3.88, 2.62), (1.99, .12, 2.62)], (.86, .90, .90))
    for i in range(9):
        r.quad('shade', [(1.985, .14, 1.02 + i * .06), (1.985, 3.86, 1.02 + i * .06), (1.985, 3.86, 1.05 + i * .06), (1.985, .14, 1.05 + i * .06)], C('#dfe6e6'))
    X = 3.3
    r.quad('paint', [(X, 0, 0), (X, 4.4, 0), (X, 4.4, 2.8), (X, 0, 2.8)], C('#c9c2b2'), ((0, 0), (4, 0), (4, 3), (0, 3)))
    r.quad('carpet', [(2, 0, 0), (X, 0, 0), (X, 4.4, 0), (2, 4.4, 0)], C('#59626c'))
    r.quad('paint', [(2, 0, 2.8), (X, 0, 2.8), (X, 4.4, 2.8), (2, 4.4, 2.8)], C('#e6e4de'))
    r.quad('paint', [(2, 4.4, 0), (X, 4.4, 0), (X, 4.4, 2.8), (2, 4.4, 2.8)], C('#8a939a'))
    for y in (.8, 2.2, 3.6):
        with r.at(2.7, y, 2.8):
            downlight(r, 0, 0, 12, SOFT, 100)
        with r.at(X, y + .3, 0, 90):
            picture(r, .7, .5, 'abstract:%d' % int(y), IRON, 1.6, 'gloss', .02)
    with r.on('back', -.05):
        r.box('fabric', -1.55, 1.55, 0, .04, .1, 2.7, C('#5a6a72'))
        for i in range(5):
            r.box('fabric', -1.54 + i * .62, -.94 + i * .62, .04, .055, .1, 2.7, r.vary(C('#5f7079'), .05))
        r.box('plastic', -.98, .98, .055, .11, 1.02, 2.15, C('#0d0e10'))
        r.quad('lit:slide', [(.95, .112, 1.05), (-.95, .112, 1.05), (-.95, .112, 2.12), (.95, .112, 2.12)], (2.6, 2.7, 2.9))
        r.box('plastic', -.3, .3, .06, .14, .92, .97, C('#111214'))
        r.ball('glow', 0, .1, 2.2, .012, (.1, 1.4, .3), 6)
    with r.at(-.1, 2.0):
        r.rbox('varnish', -.68, .68, -1.55, 1.45, .70, .745, .02, C('#8a5a34'), 0, 2)
        for y in (-.9, .8):
            r.box('gloss', -.3, .3, y - .04, y + .04, 0, .70, C('#1c1d1f'))
        for i, y in enumerate((-1.1, -.35, .4, 1.1)):
            for s in (-1, 1):
                with r.at(s * 1.02, y, 0, 90 * s + r.u(-14, 14)):
                    office_chair(r, C('#20242a'), C('#2f343b'))
        for i in range(6):
            with r.at((-1) ** i * .4, -1.1 + i * .42, .745):
                papers(r, 2, .05, .04)
                if i % 2:
                    r.lathe('glass', .2, .1, [(.03, 0), (.035, .11)], (.9, .95, .95), 10)
                else:
                    with r.at(0, 0, 0, 90 * (-1) ** i):
                        laptop(r, i, 1.4)
        r.lathe('plastic', 0, 0, [(.11, 0), (.1, .03), (.04, .05), (0, .05)], C('#15161a'), 14, .745)
        bottle(r, .05, .5, .745, .3, C('#dfe9ea'), 10, False)
        bottle(r, -.06, .55, .745, .3, C('#4a8a5a'), 10, False)
    with r.on('left', 2.0):
        r.box('ceramic', -1.3, 1.3, 0, .02, .9, 2.15, C('#f2f3f1'))
        r.box('gloss', -1.32, 1.32, 0, .015, .88, 2.17, C('#8a8d90'))
        for i in range(40):
            x, z = r.u(-1.2, 1.0), r.u(1.0, 2.05)
            r.box('cloth', x, x + r.u(.03, .25), .021, .022, z, z + .012, r.pick([C('#1f3f8a'), C('#1a1a1c'), C('#a82a2a'), C('#1f6a3a')]))
        for i in range(18):
            x, z = .35 + (i % 6) * .12, 1.75 - (i // 6) * .15
            r.box('cloth', x, x + .085, .021, .026, z, z + .085, r.pick([C('#f0d84a'), C('#f0a0b0'), C('#a0d8e0'), C('#b8e08a')]))
    with ceiling(r, -.1, 2.0):
        for s in (-1, 1):
            r.tube('plastic', [(s * .0, s * 1.2, 0), (s * .0, s * 1.2, -.72)], .003, BLACK, 4)
        r.box('gloss', -.05, .05, -1.45, 1.45, -.78, -.72, C('#17181a'))
        r.box('emit', -.04, .04, -1.42, 1.42, -.785, -.781, mul(NEUTRAL, 26))
        for x in (-1.5, 1.5):
            for y in (-1.3, 0, 1.3):
                downlight(r, x, y, 5, NEUTRAL, 80, (x * 1.15, y, -2.5))
    with r.on('back', 1.76):
        plant(r.at(0, .3), 1.5, 'snake', C('#22252a'))


def office_solicitor(r):
    pan = C('#5f3a22')
    r.shell(C('#9c8f6c'), C('#6a4a30'), C('#ddd5bd'), wm='stripes', fm='boards')
    r.mould([(.03, 0), (.03, .2), (.015, .22), (0, .22)], pan, 'varnish')
    for w in ('left', 'back', 'right'):
        with r.on(w, 0 if w == 'back' else 2):
            r.box('varnish', -2, 2, 0, .02, 0, 1.0, pan)
        wall_panels(r, w, 5, .3, .9, mul(pan, 1.15), .09, mat='varnish')
    rail_mould(r, 1.0, pan, 1.1, 'varnish')
    cornice(r, C('#e2dac4'))
    rose(r, R=.28, col=C('#e2dac4'))
    with r.on('back', -.95):
        bookcase(r, 1.9, 2.62, .34, 7, C('#4a2a18'), 'varnish', LAW, .97, .55)
    with r.on('back', 1.0):
        fireplace(r, 1.2, 1.12, C('#2f2c2a'), 'marble_dark', 0)
        with r.at(0, 0, 1.12):
            r.box('varnish', -.13, .13, .04, .16, 0, .3, C('#3a2014'))
            with r.at(0, .165, .17, 0, -90):
                r.lathe('ceramic', 0, 0, [(0, .004), (.075, .004)], C('#efe8d2'), 20)
            boxfiles(r, .22, .62, .2, 0, .33)
        picture(r, .72, .92, 'portrait:5', GOLD, 2.02, 'gilt', .08)
    with r.at(.0, 2.35, 0, 180):
        r.box('varnish', -.85, .85, -.42, .42, .72, .77, C('#5c2a18'))
        for s in (-1, 1):
            r.box('varnish', s * .42, s * .82, -.38, .38, .04, .72, C('#5c2a18'))
            for k in range(3):
                r.box('varnish', s * .45, s * .79, .38, .395, .08 + k * .21, .27 + k * .21, C('#6d3420'))
                r.ball('brass', s * .62, .405, .175 + k * .21, .013, BRASS, 8)
        r.box('leather', -.72, .72, -.32, .32, .77, .773, C('#274a32'))
        with r.at(.52, .0, .773, 5):
            bankers_lamp(r, 14)
        for x, y, n, h in ((-.55, .1, 9, .22), (-.25, -.12, 5, .09), (.12, .12, 6, .12), (-.62, -.2, 6, .14)):
            with r.at(x, y, .773, r.u(-8, 8)):
                stack(r, r.pick([C('#e4dcc6'), C('#cdb98c'), C('#d8cfb8')]), n, .24, .32, h)
                r.box('cloth', -.012, .012, -.165, .165, 0, h + .004, C('#b84a62'))
    with r.at(.0, 3.1, 0, 180):
        armchair(r, C('#4a2016'), 'leather', True, .72)
    with r.at(-.45, 1.05, 0, 10):
        chair(r, C('#4a2a18'), C('#274a32'), 'panel', 'varnish')
    with r.at(.5, 1.0, 0, -12):
        chair(r, C('#4a2a18'), C('#274a32'), 'panel', 'varnish')
    with r.on('left', 2.4):
        for k in range(4):
            with r.at(-1.1 + k * .5, 0):
                r.box('gloss', -.235, .235, 0, .6, 0, 1.34, C('#5a6252'))
                for j in range(4):
                    r.box('gloss', -.22, .22, .6, .615, .04 + j * .325, .34 + j * .325, r.vary(C('#667060'), .06))
                    r.box('brass', -.05, .05, .615, .63, .25 + j * .325, .27 + j * .325, BRASS)
                    r.box('cloth', -.05, .05, .615, .618, .29 + j * .325, .32 + j * .325, C('#e9e2cc'))
        with r.at(0, 0, 1.34):
            boxfiles(r, -1.3, -.2, .45, 0, .33)
            for k in range(4):
                with r.at(.0 + k * .26, .3, 0, r.u(-9, 9)):
                    stack(r, r.pick([C('#cdb98c'), C('#e4dcc6'), C('#b89a6c')]), 7, .23, .32, r.u(.16, .42))
        for k in range(3):
            with r.at(-.95 + k * .62):
                picture(r, .42, .34, ['photo:1', 'botanical:7', 'photo:3'][k], C('#1d1512'), 2.15, 'gloss', .025, .05)
    with r.on('right', 1.9):
        for k in range(3):
            r.box('varnish', -.9, .9, 0, .3, 1.15 + k * .42, 1.18 + k * .42, C('#4a2a18'))
            boxfiles(r, -.88, .88, .28, 1.18 + k * .42, .38, None, .93)
        for s in (-.9, .9):
            r.box('varnish', s - .015, s + .015, 0, .3, 1.0, 2.42, C('#4a2a18'))
        for k in range(6):
            with r.at(-.8 + k * .31, .3, 0, r.u(-10, 10)):
                stack(r, r.pick([C('#cdb98c'), C('#b89a6c'), C('#8f7a58')]), r.rng.randint(3, 8), .3, .36, r.u(.2, .7))
    rug_at(r, 'rug:0', -1.2, 1.2, .5, 3.2, (.8, .8, .8))
    with ceiling(r, 0, 1.9):
        pendant(r, .55, 'globe', BRASS, .15, 34, WARM, BRASS, 7)
    drapes(r, C('#5a2a22'), .34, 'velvet', BRASS)


def office_night(r):
    r.shell(C('#c4c9ca'), C('#4c545d'), C('#e9e9e2'), fm='carpet', cm='ceiling_grid')
    r.mould([(.012, 0), (.012, .1), (0, .1)], C('#6a6d70'))
    with ceiling(r):
        for y in (.3, 1.5, 2.7):
            for x in (-1.5, -.9, .3, .9):
                lit = y == 2.7
                panel(r, x, y, .6, .6, 9 if lit else 0, C('#eaf6ff'), lit)
        r.box('plastic', .9, 1.3, 3.86, 3.9, -.62, -.42, C('#0f5a36'))
        r.box('glow', .92, 1.28, 3.855, 3.86, -.60, -.44, mul((.05, .9, .35), .8))
        r.box('glow', .96, 1.14, 3.85, 3.856, -.55, -.50, (1.1, 1.3, 1.1))
    for wall in ('left', 'right'):
        for i in range(2):
            with r.on(wall, .95 + i * 1.5):
                with r.at(0, .42):
                    table(r, 1.42, .8, .73, C('#d9d6ce'), 'gloss', 'square', .025, C('#a9acaf'))
                    r.box('fabric', -.7, .7, -.41, -.38, .73, 1.12, C('#6a7a8a'))
                    for x in (-.3, .32):
                        with r.at(x, -.12, .73, r.u(-12, 12)):
                            monitor(r, 0, .54, 0, False)
                with r.at(r.u(-.3, .3), 1.05, 0, 180 + r.u(-60, 60)):
                    office_chair(r, C('#25282d'))
    with r.on('back', -.9):
        r.box('gloss', -.95, .95, 0, .42, 0, 1.1, C('#aeb4b6'))
        for k in range(4):
            r.box('gloss', -.94 + k * .475, -.48 + k * .475, .42, .43, .03, 1.07, r.vary(C('#b9bfc0'), .05))
        with r.at(0, 0, 1.1):
            boxfiles(r, -.9, -.1, .33, 0, .33)
            with r.at(.4, .2):
                r.box('cloth', -.2, .2, -.15, .15, 0, .28, C('#b08a5a'))
    with r.on('back', .6):
        door(r, .84, 2.05, C('#7a6a58'), 4, STEEL, None, C('#8a8d8f'), 'wood')
    # cleaner's bucket, mop, yellow floor sign, vacuum
    with r.at(.12, 2.55):
        r.lathe('plastic', 0, 0, [(.13, .03), (.17, .34), (.16, .34)], C('#c9a21f'), 16)
        r.tube('wood', [(.02, .02, .1), (.28, .3, 1.42)], .012, PINE)
        r.lathe('fabric', .0, .0, [(.09, .06), (.05, .2)], C('#cfcbbf'), 12)
    with r.at(-.35, 1.65, 0, 12):
        for s in (-1, 1):
            with r.at(0, s * .12, 0, 0, s * 11):
                r.box('plastic', -.14, .14, -.006, .006, 0, .62, C('#e0b820'))
                r.box('plastic', -.07, .07, s * .006, s * .008, .25, .45, C('#1c1a14'))
    with r.at(.55, 1.4, 0, 30):
        r.lathe('plastic', 0, 0, [(.17, .05), (.18, .2), (.14, .32), (0, .36)], C('#a8281f'), 18)
        r.tube('plastic', [(0, .1, .3), (.2, .3, .5), (.3, .3, .2), (.35, .5, .05)], .02, BLACK)
    with r.on('right', 3.4):
        plant(r.at(0, .32), 1.5, 'palm', C('#3f4246'))
    r.light('AREA', 0, .1, 2.4, 1.4, (.6, .72, 1.), 2.6, (0, 2.5, .8), sy=1.)


# ---- hotel bedroom, communal stair ------------------------------------------------------

def hotel_bedroom(r):
    r.shell(C('#9a8f7c'), C('#5f5348'), C('#e8e3d8'), wm='damask', back=C('#6b5a4c'), bm='paint', fm='carpet')
    r.mould([(.02, 0), (.02, .12), (0, .13)], C('#3a2a20'), 'varnish')
    cornice(r, C('#e8e3d8'), .8)
    with r.on('back', 0):
        r.box('varnish', -1.95, 1.95, 0, .03, .18, 1.62, C('#4a2f1e'))
        for i in range(12):
            a = -1.32 + i * .22
            r.rbox('velvet', a + .003, a + .217, .03, .10, .35, 1.50, .03, r.vary(C('#6f8078'), .04), .012, 2)
        r.box('emit', -1.9, 1.9, .012, .03, 1.625, 1.632, mul(WARM, 16))
        with r.at(0, .06):
            bed(r, 1.75, 2.05, C('#efebe2'), WHITE, C('#7a4a34'), C('#6f8078'), .5, scatter=(C('#8a9a90'), C('#b98a4a'), C('#8a9a90')))
        for s in (-1, 1):
            with r.at(s * 1.32, .0):
                cabinet(r, .52, .52, .42, C('#4a2f1e'), 'varnish', 0, 1)
                with r.at(-s * .10, .26, .52):
                    r.lathe('glass', .08, 0, [(.03, 0), (.034, .1)], (.9, .95, .95), 10)
                    r.box('plastic', -.1, 0, -.06, .06, 0, .05, BLACK)
                    r.box('glow', -.09, -.01, .061, .062, .015, .04, (.2, 1.0, .5))
            with r.at(s * 1.32, .24, r.H):
                pendant(r, 1.55, 'drum', C('#f0dfba'), .13, 13, WARM, BRASS)
            r.tube('brass', [(s * .74, .10, 1.32), (s * .74, .2, 1.36), (s * .70, .28, 1.28)], .008, BRASS)
            r.light('SPOT', s * .70, .28, 1.27, 16, WARM, .015, (s * .5, .5, .6), 70)
            r.ball('glow', s * .70, .28, 1.28, .02, mul(WARM, 18), 8)
        picture(r, 1.5, .62, 'abstract:4', GOLD, 2.13, 'gilt', .025, 0)
    with r.on('right', 1.75):
        mirror(r, .8, .95, 1.05, C('#4a2f1e'), .05, 'varnish')
        with r.at(0, .29):
            table(r, 1.5, .55, .75, C('#4a2f1e'), 'varnish', 'square')
            table_lamp_at(r, -.58, .1, .75, C('#b9a27a'), 14, .5, 'stick')
            with r.at(.42, .1, .75):
                r.box('gloss', -.18, .18, -.13, .13, 0, .02, C('#1c1a18'))
                cups(r, -.16, .1, .1, .02, .1)
                r.lathe('chrome', .12, .0, [(.05, 0), (.06, .1), (.03, .18)], STEEL, 12, .02)
            with r.at(0, .1, .75):
                papers(r, 3, .06, .04)
        with r.at(-.05, .92, 0, 180):
            chair(r, C('#4a2f1e'), C('#7a4a34'), 'panel', 'varnish')
    with r.on('left', 1.7):
        cabinet(r, 1.6, .72, .45, C('#4a2f1e'), 'varnish', 3, 0)
        r.box('plastic', -.58, .58, .0, .05, 1.05, 1.72, C('#0c0d0f'))
        r.quad('ceramic', [(.56, .052, 1.07), (-.56, .052, 1.07), (-.56, .052, 1.70), (.56, .052, 1.70)], C('#0d0f12'))
        plant(r.at(.6, .2, .72), .5, 'flowers', C('#2c2a28'))
        table_lamp_at(r, -.62, .2, .72, C('#b9a27a'), 9, .46, 'stick')
    with r.at(1.25, .62, 0, 40):
        armchair(r, C('#8a5a3c'), 'velvet', False, .72, C('#cdbb94'))
    drapes(r, C('#6f8078'), .42, 'velvet', None, 2.8, 5)
    for s in (-1, 1):
        P = [[(s * (1.98 - t * .16), .24 + .02 * math.sin(t * 40), 2.8 - 2.76 * v) for v in (0, 1)] for t in np.linspace(0, 1, 24)]
        r.sheet('shade', P, C('#efeae0'))
    with ceiling(r, 0, 1.6):
        r.lathe('gloss', 0, 0, [(.22, 0), (.22, -.05), (0, -.06)], C('#d9cdb4'), 28)
        r.light('POINT', 0, 0, -.2, 5, WARM, .15)


def stair_communal(r):
    up, lo = C('#e3dbc3'), C('#24483c')
    r.shell(up, C('#d6d0c4'), C('#e8e4d8'), fm='terrazzo')
    for w in ('left', 'back', 'right'):
        with r.on(w, 0 if w == 'back' else 2):
            r.slab('metro', -2, 2, 0, .015, 0, 1.36, lo)
            r.box('ceramic', -2, 2, 0, .03, 1.36, 1.42, C('#7a2a22'))
            r.box('ceramic', -2, 2, 0, .035, 0, .16, C('#17211d'))
    stone = C('#cfc9bc')
    # first flight up the right side to a half landing, second flight back up the left
    n = 9
    for i in range(n):
        y, z = 1.0 + i * .235, .17 * (i + 1)
        r.box('terrazzo', .55, 2, y, y + .26, max(0, z - .34), z, stone)
        r.box('gloss', .55, 2, y - .012, y + .03, z - .035, z + .002, C('#8a857a'))
    zl = .17 * n
    r.box('terrazzo', -2, 2, 1.0 + n * .235, 4, zl - .22, zl, stone)
    for i in range(8):
        y, z = 1.0 + n * .235 - (i + 1) * .235, zl + .17 * (i + 1)
        r.box('terrazzo', -2, -.35, y, y + .26, z - .30, z, stone)
        r.box('gloss', -2, -.35, y + .235, y + .272, z - .035, z + .002, C('#8a857a'))
    r.box('paint', -2, -.35, .98, 1.06, 2.42, 3.0, C('#e8e0ca'))       # the flight goes on up behind this downstand
    # soffit under the second flight
    r.quad('paint', [(-2, 1.0 + n * .235, zl - .22), (-.35, 1.0 + n * .235, zl - .22), (-.35, 1.05, zl + 1.02), (-2, 1.05, zl + 1.02)], C('#e8e4d8'))
    balusters(r, (.58, 1.05, .17), (.58, 1.0 + n * .235, zl), 16, .9, IRON)
    balusters(r, (.58, 1.0 + n * .235, zl), (-.38, 1.0 + n * .235, zl), 7, .95, IRON)
    balusters(r, (-.38, 1.0 + n * .235, zl), (-.38, 1.1, zl + 1.36), 16, .9, IRON)
    r.box('gloss', .54, .62, .96, 1.04, 0, 1.18, IRON)
    r.ball('brass', .58, 1.0, 1.22, .06, BRASS, 14)
    with r.on('back', .35):
        bulkhead(r, 2.42, .15, 24, (1, .82, .56), False)
    with r.on('right', .8):
        door(r, .82, 2.05, C('#7a1f1c'), 4, BRASS, None, C('#e6e0d0'))
        with r.at(.62, 0):
            r.box('brass', -.05, .05, 0, .015, 1.45, 1.55, BRASS)
    with r.on('left', .55):
        r.box('gloss', -.35, .35, 0, .13, 1.5, 2.15, C('#9aa09c'))
        for j in range(3):
            for i in range(4):
                r.box('gloss', -.33 + i * .17, -.175 + i * .17, .13, .14, 1.52 + j * .21, 1.71 + j * .21, r.vary(C('#a9afab'), .05))
                r.box('gloss', -.30 + i * .17, -.21 + i * .17, .14, .143, 1.64 + j * .21, 1.665 + j * .21, IRON)
    with ceiling(r, .4, 1.0):
        r.lathe('gloss', 0, 0, [(.15, 0), (.15, -.03), (.13, -.04)], IRON, 24)
        r.ball('glow', 0, 0, -.03, .13, mul(SOFT, 3.4), 20, .5)
        r.light('POINT', 0, 0, -.18, 26, SOFT, .1)
    with r.on('left', 1.45):
        extinguisher(r, .30)
    r.tube('gloss', [(1.93, .02, 2.75), (1.93, 3.98, 2.75)], .022, C('#d9d2bd'), 8)
    r.tube('gloss', [(1.86, .02, 2.80), (1.86, 3.98, 2.80)], .012, C('#d9d2bd'), 8)
    with r.at(-1.2, .55, 0, 20):
        r.box('cloth', -.2, .2, -.14, .14, 0, .26, C('#b08a5a'))
