"""The 17 ground-floor rooms: shops, places to eat and drink, lobbies. 5 m wide, 3.4 m high, 5 m deep."""
import math

import numpy as np

from compose import SKIRT, ceiling, cornice, espresso_small, rail_mould, rose, rug_at, table_lamp_at, wall_panels  # noqa: F401
from furniture import *  # noqa: F401,F403
from kit import *  # noqa: F401,F403

KNITS = [C(x) for x in ('#22262f', '#d9d2c4', '#7a7f84', '#8a3b30', '#3f5244', '#b99a6a', '#51607a', '#e6e1d6', '#5a4238', '#a9a08e')]


def shop_fashion(r):
    r.shell(C('#e9e5dc'), C('#c7a67c'), C('#dedbd3'), front='shop')
    r.mould([(.012, 0), (.012, .09), (0, .09)], WHITE)
    # back wall: lit niches with folded knitwear and bags, till desk in front
    with r.on('back', 0):
        r.box('paint', -2.5, 2.5, 0, .42, 2.62, 3.4, C('#e4e0d6'))
        for i in range(5):
            r.box('wood', -2.5 + i * 1.25 - .03, -2.5 + i * 1.25 + .03, 0, .42, 0, 2.62, C('#b98a58'))
        for i in range(4):
            a, b = -2.47 + i * 1.25, -1.28 + i * 1.25
            for z in ((.55, 1.0, 1.45, 1.9) if i in (0, 3) else (1.45, 2.0)):
                r.box('wood', a, b, 0, .40, z, z + .03, C('#b98a58'))
                r.box('emit', a + .03, b - .03, .36, .375, z - .006, z - .001, mul(SOFT, 13))
                if i in (0, 3) and z < 1.8:
                    folded(r, a, b, .38, z + .03, .36, KNITS)
                else:
                    for k in range(3):
                        x = a + .22 + k * .38
                        w, c = r.u(.11, .15), r.vary(r.pick([C('#5a2f1c'), C('#1d1b1a'), C('#a8784a'), C('#7a2a2a'), C('#c9b79a')]))
                        r.rbox('leather', x - w, x + w, .12, .24, z + .03, z + .03 + w * 1.5, .03, c, .01)
                        r.tube('leather', [(x + w * .6 * math.cos(t), .18, z + .03 + w * 1.5 + w * .9 * math.sin(t)) for t in np.linspace(0, PI, 9)], .008, c)
        with r.at(0, 1.05):
            r.box('gloss', -.95, .95, -.3, .3, 0, 1.0, C('#d9d2c4'))
            r.box('marble', -1.0, 1.0, -.34, .34, 1.0, 1.04, C('#efebe4'))
            with r.at(.5, 0, 1.04, 180):
                monitor(r, 1, .34, 0, False)
            plant(r.at(-.6, 0, 1.04), .5, 'flowers', C('#e6e2da'))
            r.box('cloth', -.1, .14, -.1, .06, 1.04, 1.30, C('#2a2a2c'))
        with r.at(-.35, .62):
            person(r, 'stand', C('#1c1d21'), C('#1c1d21'), arms='table', long_hair=True)
    for wall, pal, kd in (('left', [C(x) for x in ('#d9cfbf', '#c4b49a', '#a8896a', '#7a5a42', '#e6dfd2')], ('dress', 'coat', 'top')),
                          ('right', [C(x) for x in ('#1f2530', '#39465c', '#6a7480', '#a43f34', '#2a2b2e')], ('coat', 'top', 'coat'))):
        for i, s in enumerate((1.35, 3.0)):
            with r.on(wall, s):
                with r.at(0, .32):
                    rail(r, 1.4, 1.62, pal, kd, (.04, .065), (.75, 1.08), False, IRON, 'gloss')
                for x in (-.7, .7):
                    r.tube('gloss', [(x, 0, 1.62), (x, .32, 1.62)], .011, IRON)
                r.box('wood', -.75, .75, 0, .34, 1.98, 2.01, C('#b98a58'))
                for k in range(4):
                    if r.rng.random() < .6:
                        shoe(r, -.55 + k * .35, .18, 2.01, r.pick([C('#5a2f1c'), C('#1d1b1a'), C('#d9d2c4')]), 0, k % 2)
                        shoe(r, -.45 + k * .35, .18, 2.01, r.pick([C('#5a2f1c'), C('#1d1b1a')]), 0, k % 2)
                r.box('wood', -.75, .75, 0, .4, .1, .16, C('#b98a58'))
                for k in range(4):
                    shoe(r, -.6 + k * .38, .22, .16, r.pick([C('#3a2418'), C('#1d1b1a'), C('#a8784a')]), 0, True)
                    shoe(r, -.5 + k * .38, .22, .16, r.pick([C('#3a2418'), C('#1d1b1a')]), 0, True)
    with r.at(-1.45, .62, 0, 168):
        mannequin(r, C('#9a8060'), C('#23262d'), kind='coat', scarf=C('#8a3b30'))
    with r.at(1.42, .66, 0, 195):
        mannequin(r, C('#4a2230'), kind='dress')
    with r.at(0, 2.05):
        table(r, 1.35, .75, .78, C('#b98a58'), 'wood', 'square', .04, IRON)
        folded(r, -.65, .65, .32, .78, .24, KNITS)
        folded(r, -.65, .65, -.02, .78, .20, KNITS)
        r.box('wood', -.6, .6, -.32, .32, .3, .33, C('#b98a58'))
        folded(r, -.55, .55, .2, .33, .3, KNITS)
    rug_at(r, 'rug_modern', -1.1, 1.1, 1.3, 2.9, (.9, .88, .84))
    with ceiling(r):
        track(r, -1.35, .3, -1.35, 4.6, [(-2.45, .9, -1.9), (-1.5, .7, -1.9), (-2.45, 1.9, -1.9), (-2.4, 2.8, -1.9), (-2.4, 3.6, -1.8), (-1.2, 5, -1.7)], 17, SOFT, 50, BLACK, .1)
        track(r, 1.35, .3, 1.35, 4.6, [(2.45, .9, -1.9), (1.5, .7, -1.9), (2.45, 1.9, -1.9), (2.4, 2.8, -1.9), (2.4, 3.6, -1.8), (1.2, 5, -1.7)], 17, SOFT, 50, BLACK, .1)
        track(r, -.5, 1.4, .5, 1.4, [(-.3, 2.05, -2.6), (.3, 2.05, -2.6)], 13, SOFT, 50, BLACK, .1)
        track(r, -1.9, .16, 1.9, .16, [(-1.6, .66, -1.95), (-1.35, .66, -2.3), (1.35, .7, -2.3), (1.6, .7, -1.95)], 11, SOFT, 34, BLACK, .08)


def shop_menswear(r):
    dk = C('#4a2c1c')
    r.shell(C('#39443f'), C('#9a6a3e'), C('#d9d0bc'), fm='parquet', front='shop')
    r.mould([(.025, 0), (.025, .16), (0, .18)], dk, 'varnish')
    cornice(r, C('#d9d0bc'), 1.1)
    # back wall: shoes on lit shelves either side of a cabinet of ties and shirts
    with r.on('back', 0):
        r.box('varnish', -2.5, 2.5, 0, .03, 0, 2.75, dk)
        r.box('varnish', -2.5, 2.5, 0, .44, 2.72, 2.86, dk)
        for i in range(5):
            r.box('varnish', -2.5 + i * 1.25 - .035, -2.5 + i * 1.25 + .035, 0, .42, 0, 2.72, dk)
        for i in range(4):
            a, b = -2.46 + i * 1.25, -1.29 + i * 1.25
            for k, z in enumerate((.42, .85, 1.28, 1.71, 2.14)):
                r.box('varnish', a, b, .03, .38, z, z + .025, C('#6d452a'))
                r.box('emit', a + .02, b - .02, .33, .345, z - .006, z - .001, mul(WARM, 11))
                if i in (0, 3) or z > 1.6:
                    shoes(r, a, b, .36, z + .025, .36)
                else:
                    folded(r, a, b, .36, z + .025, .36, [C(c) for c in ('#e9e6df', '#cfd9e6', '#9fb3cc', '#e6d9dc', '#e9e6df', '#33415c')])
            r.box('emit', a + .02, b - .02, .33, .345, 2.71, 2.715, mul(WARM, 11))
    with r.on('left', 2.3):
        r.box('varnish', -1.9, 1.9, 0, .05, 0, 2.6, dk)
        r.box('varnish', -1.9, 1.9, 0, .5, 2.5, 2.6, dk)
        for x in (-1.9, -.03, 1.84):
            r.box('varnish', x, x + .06, 0, .5, 0, 2.5, dk)
        for x in (-.95, .95):
            with r.at(x, .26):
                rail(r, 1.75, 2.18, [C(c) for c in ('#20242c', '#2c3547', '#4a4a4c', '#5a4a3a', '#39404a', '#6a6358')], ('coat',), (.05, .07), (.72, .82), False, BRASS, 'brass')
            r.box('varnish', x - .9, x + .9, .05, .48, .82, .86, C('#6d452a'))
            folded(r, x - .85, x + .85, .46, .86, .26, KNITS)
            r.box('varnish', x - .9, x + .9, .05, .5, .1, .5, C('#5a3520'))
            for k in (-1, 0, 1):
                r.ball('brass', x + k * .55, .51, .3, .016, BRASS, 8)
            r.box('emit', x - .85, x + .85, .42, .44, 2.488, 2.494, mul(WARM, 12))
    with r.on('right', 2.9):
        r.box('varnish', -1.4, 1.4, 0, .04, 0, 2.6, dk)
        for k, z in enumerate((.5, .92, 1.34, 1.76, 2.18)):
            r.box('varnish', -1.35, 1.35, .04, .34, z, z + .025, C('#6d452a'))
            r.box('emit', -1.32, 1.32, .30, .315, z - .006, z - .001, mul(WARM, 9))
            shoes(r, -1.35, 1.35, .32, z + .025, .36)
    with r.on('right', .85):
        mirror(r, .75, 1.75, .3, BRASS, .05, 'brass')
    with r.at(-.95, .95, 0, 160):
        mannequin(r, C('#2c3547'), C('#3a3a3c'), C('#4a3a2c'), 'top', C('#8a3b30'))
    with r.at(1.2, 1.9, 0, 100):
        sofa(r, 1.5, .8, C('#6a3420'), 'leather', (), 2)
    with r.at(-.15, 2.55):
        table(r, 1.2, .75, .85, C('#5a3520'), 'varnish', 'square')
        for k in range(7):
            with r.at(-.48 + k * .16, .12, .85):
                r.box('fabric', -.04, .04, -.2, .2, 0, .02, r.pick([C('#7a2430'), C('#23344f'), C('#2f4a3a'), C('#b08a3e'), C('#4a4a50')]))
        for k in range(4):
            shoe(r, -.45 + k * .28, -.2, .85, r.pick([C('#6a3420'), C('#1b1614')]), r.u(-20, 20))
    rug_at(r, 'rug:0', -1.1, .9, 1.4, 3.9, (.85, .85, .85), turn=False)
    with ceiling(r):
        for y in (1.5, 3.3):
            with r.at(-.1, y):
                pendant(r, .8, 'cone', C('#1f3a30'), .26, 42, WARM, BRASS)
        for x, y in ((-1.3, .7), (1.3, .7), (0, 4.2)):
            downlight(r, x, y, 13, WARM, 60)
        for x in (-2.0, -.9, 1.9):
            downlight(r, x, .12, 13, WARM, 64, (x * 1.02, .75, -2.6))


def cafe(r):
    r.shell(C('#d9d2c0'), C('#a37a50'), C('#33383a'), back=C('#2f4a45'), fm='boards_worn', front='shop')
    r.mould([(.015, 0), (.015, .1), (0, .1)], C('#2a2c2c'))
    with r.on('back', 0):
        r.slab('metro', -2.5, 2.5, 0, .02, .9, 2.25, C('#f2efe6'))
        for i, x in enumerate((-1.62, 0, 1.62)):
            r.box('gloss', x - .78, x + .78, .02, .05, 2.36, 3.2, C('#1b1c1b'))
            r.quad('pic:chalkboard:%d' % i, [(x + .75, .052, 2.39), (x - .75, .052, 2.39), (x - .75, .052, 3.17), (x + .75, .052, 3.17)], (1.1, 1.1, 1.05))
        for z in (1.45, 1.86):
            r.box('wood', -2.3, 2.3, .02, .27, z, z + .035, C('#b9844e'))
            for x in np.linspace(-2.1, 2.1, 5):
                r.box('gloss', x - .01, x + .01, .02, .26, z - .03, z, IRON)
        cups(r, -2.25, -.3, .22, 1.485, .25)
        products(r, -.2, .9, .24, 1.485, .28, [C('#3a2a20'), C('#d9cdb4'), C('#2f4a45'), C('#b56a3a')])
        cups(r, 1.0, 2.2, .22, 1.485, .25)
        bottles(r, -2.25, -1.1, .24, 1.895, .32)
        cups(r, -1.0, .8, .22, 1.895, .25)
        plant(r.at(1.2, .14, 1.895), .42, 'tuft', C('#b56a46'))
        plant(r.at(1.75, .14, 1.895), .5, 'tuft', C('#e4e0d6'))
        r.box('steel', -2.4, 2.4, 0, .6, .86, .90, STEEL)
        r.box('gloss', -2.4, 2.4, 0, .58, 0, .86, C('#2a2c2c'))
        with r.at(-.95, .34, .90, 180):
            espresso(r)
        for x in (-1.75, -1.98):
            r.lathe('plastic', x, .3, [(.08, 0), (.08, .22), (.05, .24), (.11, .42), (.11, .46)], BLACK, 14, .90)
        with r.at(-.3, .82):
            person(r, 'stand', C('#e0dacb'), C('#2a2f33'), arms='table')
            r.box('cloth', -.16, .16, .115, .125, .62, 1.15, C('#3a2a20'))
        with r.at(1.05, .8, 0, 24):
            person(r, 'stand', C('#2a3a42'), C('#23242a'), arms='table', long_hair=True)
    # counter with cake case
    with r.on('back', 0, 0, 1.35):
        r.box('wood', -1.75, 2.1, 0, .62, 0, 1.0, C('#8a5a34'))
        for i in range(22):
            r.box('wood', -1.75 + i * .175 + .004, -1.75 + (i + 1) * .175 - .004, .62, .64, .08, .98, r.vary(C('#a06a3c'), .14))
        r.box('marble', -1.8, 2.15, -.02, .68, 1.0, 1.04, C('#e9e5dc'))
        for z in (1.05, 1.22, 1.39):
            r.box('gloss' if z < 1.1 else 'glass', -1.55, .1, .12, .60, z, z + .012, WHITE if z < 1.1 else (.9, .95, .94))
            if z < 1.35:
                x = -1.45
                while x < .02:
                    c = r.vary(r.pick([C('#b5743a'), C('#5a2f1c'), C('#d9a45c'), C('#c9654a'), C('#e6d3b0'), C('#8a4a24')]), .2)
                    k = r.rng.random()
                    if k < .4:
                        r.lathe('cloth', x + .09, .36, [(.095, 0), (.095, .07), (.08, .085), (0, .09)], c, 14, z + .02)
                        x += .23
                    else:
                        for q in range(3):
                            r.ball('cloth', x + .04, .22 + q * .12, z + .045, .045, r.vary(c, .15), 8, .75)
                        x += .1
        r.quad('glass', [(-1.55, .61, 1.04), (.1, .61, 1.04), (.1, .56, 1.42), (-1.55, .56, 1.42)], (.94, .97, .96))
        r.box('emit', -1.52, .07, .54, .56, 1.38, 1.39, mul(WARM, 24))
        with r.at(.75, .3, 1.04, 180):
            monitor(r, 1, .32, .8)
        r.lathe('glass', 1.25, .36, [(.08, 0), (.09, .2), (.07, .24)], (.9, .95, .95), 14, 1.04)
        for k in range(8):
            r.ball('cloth', 1.25 + r.u(-.05, .05), .36 + r.u(-.05, .05), 1.07 + r.u(0, .12), .032, C('#a8703a'), 7, .5)
        plant(r.at(1.75, .3, 1.04), .4, 'flowers', C('#5a7a78'))
    for i, x in enumerate((-1.2, 0, 1.2)):
        with ceiling(r, x, 3.35):
            pendant(r, 1.05, 'dome', C('#c98a34'), .20, 27, WARM, BLACK)
    for s, wall in ((-1, 'left'), (1, 'right')):
        for i, y in enumerate((.85, 2.15)):
            with r.at(s * 1.85, y):
                table(r, .62, .62, .74, C('#c49a62'), 'wood', 'pedestal', .03, IRON)
                for q in (-1, 1):
                    with r.at(0, q * .52, 0, 0 if q < 0 else 180):
                        chair(r, C('#3a2418') if (i + s) % 2 else C('#8a5a34'), None, 'bent')
                with r.at(.0, .0, .74):
                    cups(r, -.12, .12, .1, 0, .1)
                    r.lathe('glass', .12, -.12, [(.03, 0), (.03, .1), (.015, .13)], (.9, .95, .95), 10)
                    tealight(r, -.14, .12, 0, .5)
        with r.on(wall, 1.5):
            r.box('wood', -1.45, 1.45, 0, .05, .0, 1.05, C('#8a5a34'))
            for k in range(16):
                r.box('wood', -1.45 + k * .181, -1.27 + k * .181 - .006, .05, .065, .03, 1.02, r.vary(C('#9a673c'), .12))
            for k in range(3):
                with r.at(-.95 + k * .95):
                    picture(r, .55, .72, ['poster:3', 'botanical:1', 'poster:15', 'photo:1', 'poster:9', 'botanical:8'][k + (3 if s > 0 else 0)], IRON, 1.78, 'gloss', .02, .05)
    with r.at(1.82, 1.62, 0, 0):
        person(r, 'sit', C('#7a3a30'), C('#2a2f3a'), arms='table', long_hair=True)
    with r.at(-1.86, 2.68, 0, 180):
        person(r, 'sit', C('#4a5a4c'), C('#23242a'), arms='table')
    with ceiling(r):
        for x in (-1.85, 1.85):
            for y in (.85, 2.15):
                with r.at(x, y):
                    pendant(r, 1.35, 'globe', BRASS, .10, 10, WARM, BRASS, 8)
        r.tube('steel', [(-2.1, 0, -.22), (-2.1, 5, -.22)], .12, C('#8f9496'), 18)
        for k in range(3):
            plant(r.at(-.6 + k * .7, 1.7, -.75), .55, 'tuft', C('#3a3d3c'))
            r.tube('plastic', [(-.6 + k * .7, 1.7, 0), (-.6 + k * .7, 1.7, -.7)], .003, BLACK, 4)


def restaurant_italian(r):
    wall = C('#dcc39a')
    r.shell(wall, C('#a06a48'), C('#e9dfc8'), fm='bigtile', bm='brick', back=C('#efd2b2'), front='shop')
    r.mould([(.025, 0), (.025, .14), (0, .16)], C('#4a2a18'), 'varnish')
    for w in ('left', 'right'):
        with r.on(w, 2.5):
            r.box('varnish', -2.5, 2.5, 0, .03, 0, 1.0, C('#5c3018'))
        wall_panels(r, w, 5, .28, .88, C('#6d3a20'), .1, mat='varnish')
    r.mould([(0, 1.0), (.03, 1.01), (.05, 1.05), (0, 1.07)], C('#5c3018'), 'varnish', 'lr')
    for i in range(5):
        r.box('wood', -2.5, 2.5, .5 + i * 1.0, .64 + i * 1.0, 3.2, 3.4, C('#4a2c1c'))
    with r.on('back', -1.45):      # wine wall
        r.box('wood', -.9, .9, 0, .34, 0, 2.7, C('#3a2014'))
        for i in range(9):
            r.box('wood', -.9 + i * .225 - .008, -.9 + i * .225 + .008, .34, .36, 0, 2.7, C('#7a4a28'))
        for j in range(12):
            z = .1 + j * .215
            r.box('wood', -.9, .9, .3, .36, z - .012, z, C('#7a4a28'))
            for i in range(16):
                if r.rng.random() < .85:
                    x = -.9 + .056 + i * .1125
                    with r.at(x, .32, z + .042, 0, -90):
                        r.lathe('gloss', 0, 0, [(.038, -.05), (.038, .0), (.016, .05), (.016, .08), (0, .08)], r.vary(r.pick([C('#16261a'), C('#1c1210'), C('#2f4a2a'), C('#5a1420')])), 9)
        r.box('wood', -.95, .95, 0, .62, 2.70, 2.78, C('#5c3018'))
        for x in (-.6, 0, .6):
            r.light('SPOT', x, .60, 2.68, 34, WARM, .03, (x, .30, 1.2), 74)
            r.ball('glow', x, .58, 2.69, .025, mul(WARM, 16), 8)
    with r.on('back', .95):        # opening to the pass, lit shelves of bottles over a bar
        r.box('varnish', -1.4, 1.4, 0, .5, 0, 1.08, C('#5c3018'))
        r.box('marble', -1.45, 1.45, 0, .58, 1.08, 1.12, C('#e6dfd0'))
        r.box('paint', -1.3, 1.3, 0, .02, 1.3, 2.75, C('#3a2014'))
        for z in (1.42, 1.86, 2.30):
            r.box('wood', -1.3, 1.3, .02, .26, z, z + .03, C('#8a5a34'))
            r.box('emit', -1.28, 1.28, .22, .235, z - .007, z - .001, mul(WARM, 9))
            bottles(r, -1.28, 1.28, .22, z + .03, .38, [C('#16301c'), C('#2f4a2a'), C('#5a1a20'), C('#dfe6d8'), C('#b87a2a')])
        with r.at(.2, .0):
            espresso_small_at(r, .6, .28, 1.12)
        for k in range(6):
            wineglass(r, -1.2 + k * .1, .4, 1.12)
        with r.at(-.35, .32):
            person(r, 'stand', C('#e9e6df'), C('#1d1b1c'), hair=C('#14100e'), arms='down')
    spots = [(-1.72, 1.05), (0.0, 1.25), (1.72, 1.05), (-1.72, 2.65), (1.72, 2.65), (.05, 2.95)]
    for i, (x, y) in enumerate(spots):
        with r.at(x, y):
            cloth_table(r, .43, .75, C('#efe9dc'), .30, True, C('#a83226') if i % 2 else C('#f3efe4'))
            z = .756
            candle(r, 0, 0, z, .14, 1.7, BRASS) if i % 3 else tealight(r, 0, 0, z, 1.3)
            for q, a in ((-1, 0), (1, 180)):
                with r.at(0, 0, 0, a):
                    setting(r, 0, -.26, z, 0, True, C('#efeade') if i % 2 else C('#a83226'), C('#5a0f18') if i % 2 else None)
            if i in (1, 3):
                bottle(r, .2, .08, z, .31, C('#16301c'), 10, C('#e9dfc4'))
            for q in (-1, 1):
                with r.at(0, q * .72, 0, 0 if q < 0 else 180):
                    chair(r, C('#5a2f18'), C('#7a2a20'), 'slat', 'varnish')
    for x, y, a, t, lh in ((-1.72, 3.30, 180, C('#33415c'), 0), (-1.72, 2.0, 0, C('#8a3b30'), 1), (1.72, 3.30, 180, C('#d9d2c4'), 1), (.05, 3.62, 180, C('#2a2c30'), 0)):
        with r.at(x, y, 0, a):
            person(r, 'sit', t, C('#23242a'), arms='table', long_hair=bool(lh))
    for w, sd in (('left', 0), ('right', 3)):
        with r.on(w, 2.4):
            for k in range(4):
                with r.at(-1.75 + k * 1.12):
                    picture(r, r.u(.5, .7), r.u(.42, .62), ['photo:1', 'landscape:4', 'photo:4', 'seascape:1', 'landscape:7', 'photo:2', 'portrait:0'][k + (sd > 0) * 3], C('#3a2014'), 1.86, 'varnish', .03, .05)
            r.box('wood', -2.3, 2.3, 0, .2, 2.45, 2.48, C('#4a2c1c'))
            bottles(r, -2.25, 2.25, .18, 2.48, .34, [C('#16301c'), C('#2f4a2a'), C('#b8a25a')], .9)
    with ceiling(r):
        for x, y in ((-1.72, 1.05), (1.72, 1.05), (-1.72, 2.65), (1.72, 2.65), (0, 2.1)):
            with r.at(x, y):
                pendant(r, 1.05, 'dome', C('#7a2a1c'), .17, 14, WARM, BLACK)
    r.light('POINT', 0, 2.4, 3.0, 9, WARM, .3)


def espresso_small_at(r, x, y, z):
    with r.at(x, y, z):
        espresso_small(r)


def restaurant_chinese(r):
    red, gold, dk = C('#9a2a1e'), C('#d9a64a'), C('#3a1610')
    r.shell(C('#d6b06c'), C('#6a2018'), C('#eadcb8'), wm='damask_big', bm='paint', fm='carpet_pub', back=red, front='shop')
    for w in ('left', 'right'):
        with r.on(w, 2.5):
            r.box('varnish', -2.5, 2.5, 0, .03, 0, .95, C('#4a1a12'))
            for i in range(5):
                r.box('varnish', -2.5 + i * 1.25 - .05, -2.5 + i * 1.25 + .05, 0, .06, 0, 3.05, C('#7a1c14'))
    r.mould([(0, .95), (.03, .96), (.04, 1.0), (0, 1.02)], gold, 'gilt')
    r.mould([(0, 3.02), (.05, 3.04), (.07, 3.12), (.14, 3.3), (.14, 3.4)], C('#7a1c14'), 'varnish')
    # kitchen hatch with roast ducks on the left of the back wall
    with r.on('back', -1.42):
        r.slab('metro', -.95, .95, 0, .02, .95, 2.35, WHITE)
        r.box('steel', -.98, .98, 0, .55, 0, .98, C('#c9ccce'))
        r.box('steel', -.98, .98, 0, .50, 2.32, 2.62, C('#c9ccce'))
        for s in (-1, 1):
            r.box('steel', s * .93, s * .98, 0, .5, .98, 2.32, C('#b9bcbe'))
        r.box('emit', -.88, .88, .12, .18, 2.295, 2.315, mul((1, .74, .46), 30))
        r.tube('chrome', [(-.93, .34, 2.18), (.93, .34, 2.18)], .013, STEEL)
        for k in range(8):
            x, c = .78 - k * .222, r.vary(C('#9a3c16') if k < 6 else C('#b0341e'), .14)
            r.tube('chrome', [(x, .34, 2.19), (x, .34, 2.06)], .005, STEEL, 4)
            if k < 6:
                r.lathe('varnish', x, .34, [(.0, 1.40), (.045, 1.43), (.088, 1.54), (.080, 1.70), (.045, 1.82), (.024, 1.90), (.020, 2.04), (0, 2.07)], c, 14, sq=(1, .8))
                r.tube('varnish', [(x, .34, 2.03), (x + .025, .40, 1.99), (x + .03, .45, 1.96)], [.027, .017, .008], c, 8)
                for s in (-1, 1):
                    r.tube('varnish', [(x + s * .06, .34, 1.52), (x + s * .075, .36, 1.40)], [.024, .013], c, 7)
            else:
                r.rbox('varnish', x - .055, x + .055, .30, .38, 1.28, 2.04, .035, c, .012)
        with r.at(-.35, .0):
            r.box('wood', -.3, .3, .1, .45, .98, 1.03, C('#b08a5a'))
            r.lathe('steel', .55, .28, [(.02, 0), (.16, .05), (.17, .09)], STEEL, 18, .98)
        with r.at(.25, .10, 0, 5):
            person(r, 'stand', C('#efeee8'), C('#2a2a2c'), hair=C('#0f0c0b'), arms='table', coat=False)
    # round lattice screen and altar table on the right
    with r.on('back', 1.0):
        for q in (.98, .90):
            r.tube('gilt', [(q * math.cos(t), .05, 1.98 + q * math.sin(t)) for t in np.linspace(0, 2 * PI, 41)], .028, gold, 8)
        with r.at(0, .012, 1.98, 0, -90):
            r.lathe('emit', 0, 0, [(0, 0), (.9, 0)], mul((1, .50, .16), .55), 40)
        for k in range(-4, 5):
            d = k * .2
            l = math.sqrt(max(0, .81 - d * d))
            r.box('varnish', d - .013, d + .013, .03, .055, 1.98 - l, 1.98 + l, dk)
            r.box('varnish', -l, l, .03, .055, 1.98 + d - .013, 1.98 + d + .013, dk)
        cabinet(r, 1.7, .92, .42, C('#5c1c14'), 'varnish', 4, 0, GOLD)
        for s in (-1, 1):
            r.lathe('ceramic', s * .62, .22, [(.07, 0), (.05, .03), (.12, .18), (.11, .30), (.05, .37), (.07, .42)], C('#3f6a9a') if s < 0 else C('#e6e2d6'), 18, .92)
            plant(r.at(s * .62, .22, 1.24), .42, 'tuft', C('#e6e2d6'), .05)
    for i, (x, y, R) in enumerate(((-1.40, 1.35, .62), (1.40, 1.55, .66), (1.35, 3.35, .58), (-.35, 2.95, .55))):
        with r.at(x, y):
            cloth_table(r, R, .75, C('#f3eee2') if i % 2 else C('#c23428'), .42)
            if not i % 2:
                r.cyl('cloth', 0, 0, .751, .756, R * .88, C('#f3eee2'), 32)
            r.cyl('glass', 0, 0, .775, .785, R * .42, (.85, .92, .90), 28)
            r.cyl('chrome', 0, 0, .75, .775, .06, STEEL, 12)
            r.lathe('ceramic', .05, 0, [(.05, 0), (.075, .05), (.07, .10), (.02, .12), (0, .13)], C('#e9e6df'), 14, .785)
            for k in range(3):
                a = k * 2.1 + .5
                r.lathe('ceramic', .16 * math.cos(a), .16 * math.sin(a), [(.03, 0), (.07, .02), (.065, .025), (0, .02)], C('#e9e6df'), 14, .785)
                r.ball('cloth', .16 * math.cos(a), .16 * math.sin(a), .81, .045, r.pick([C('#7a3a18'), C('#c98a34'), C('#4a6a2c')]), 8, .5)
            for k in range(6):
                a = k * PI / 3 + .3
                with r.at((R + .20) * math.cos(a), (R + .20) * math.sin(a), 0, math.degrees(a) + 90 + r.u(-12, 12)):
                    chair(r, dk, C('#9a2a1e'), 'panel', 'varnish', .96)
                r.lathe('ceramic', (R - .14) * math.cos(a), (R - .14) * math.sin(a), [(.04, 0), (.1, .012), (0, .01)], C('#f3f0e8'), 14, .757)
                r.lathe('ceramic', (R - .28) * math.cos(a + .2), (R - .28) * math.sin(a + .2), [(.02, 0), (.035, .05), (0, .02)], C('#c9322a'), 10, .757)
    for x, y, a, t, lh in ((1.35, 4.10, 180, C('#33415c'), 0), (2.12, 3.4, 90, C('#d9d2c4'), 1), (-.35, 3.68, 180, C('#1f2a24'), 0), (-1.08, 2.9, -90, C('#8a7a6a'), 1), (2.2, 1.75, 95, C('#4a5a6a'), 0)):
        with r.at(x, y, 0, a):
            person(r, 'sit', t, C('#1d1b1c'), arms='table', long_hair=bool(lh))
    for w in ('left', 'right'):
        with r.on(w, 1.9):
            for k in range(2):
                with r.at(-.62 + k * 1.25):
                    r.box('gilt', -.42, .42, 0, .04, 1.3, 2.7, gold)
                    r.quad('pic:landscape:%d' % (k + (11 if w == 'left' else 20)), [(.38, .042, 1.34), (-.38, .042, 1.34), (-.38, .042, 2.66), (.38, .042, 2.66)], (1.0, .92, .75))
    with ceiling(r):
        for x, y, q in ((-1.45, 1.25, .22), (1.45, 1.45, .22), (0, .8, .19), (.05, 2.4, .25), (1.35, 3.4, .20), (-1.4, 3.2, .20), (-2.05, 2.3, .15), (2.05, 2.5, .15)):
            with r.at(x, y):
                lantern(r, r.u(.30, .48), q, 6)
        for x, y in ((-1.40, 1.35), (1.4, 1.55), (1.35, 3.35), (-.35, 2.95), (0, 1.9), (-2.1, .5), (2.1, .5), (0, .4)):
            downlight(r, x, y, 17, SOFT, 76)


def pub(r):
    dk, gr = C('#4a2414'), C('#26382c')
    r.shell(gr, C('#c9b9a4'), C('#8f6a3e'), fm='carpet_pub', cm='anaglypta', back=C('#5a1f18'), front='shop')
    for w in ('left', 'right'):
        with r.on(w, 2.5):
            r.box('varnish', -2.5, 2.5, 0, .03, 0, 1.25, dk)
        wall_panels(r, w, 6, .25, 1.1, C('#5f3018'), .08, mat='varnish')
    r.mould([(0, 1.25), (.03, 1.26), (.06, 1.31), (0, 1.33)], dk, 'varnish', 'lr')
    r.mould([(0, 3.1), (.04, 3.12), (.08, 3.22), (.18, 3.34), (.18, 3.4)], C('#6d3a1e'), 'varnish')
    # back-bar: three arches of mirror, bottles, optics
    with r.on('back', 0):
        r.box('varnish', -2.5, 2.5, 0, .04, 0, 3.12, dk)
        r.box('varnish', -2.5, 2.5, 0, .50, 0, .95, C('#5f3018'))
        r.box('varnish', -2.5, 2.5, 0, .54, .95, 1.0, C('#6d3a1e'))
        r.box('varnish', -2.5, 2.5, 0, .42, 2.72, 2.92, C('#5f3018'))
        r.box('varnish', -2.5, 2.5, 0, .48, 2.92, 2.98, C('#6d3a1e'))
        for i in range(5):
            x = -2.44 + i * 1.22
            r.lathe('varnish', x, .30, [(.055, 0), (.055, .08), (.035, .12), (.045, .8), (.035, 1.5), (.055, 1.58), (.055, 1.72)], C('#6d3a1e'), 12, 1.0)
        for i in range(4):
            a, b = -2.38 + i * 1.22, -1.28 + i * 1.22
            r.quad('mirror', [(b, .05, 1.05), (a, .05, 1.05), (a, .05, 2.68), (b, .05, 2.68)], (.62, .58, .50))
            for z in (1.0, 1.42, 1.80):
                if z > 1:
                    r.box('varnish', a, b, .05, .26, z, z + .025, C('#6d3a1e'))
                bottles(r, a, b, .22, z + .025 * (z > 1), .36)
            for k in range(5):          # optics
                x = a + .15 + k * .2
                with r.at(x, .2, 2.62, 0, 180):
                    bottle(r, 0, 0, 0, .30, r.vary(r.pick(GLASSES), .2))
                r.cyl('chrome', x, .2, 2.22, 2.32, .02, STEEL, 8)
            r.box('emit', a + .05, b - .05, .34, .36, 2.70, 2.715, mul(WARM, 24))
        for k in range(9):              # jugs along the top
            r.lathe('ceramic', -2.2 + k * .55, .24, [(.06, 0), (.1, .08), (.08, .18), (.09, .22)], r.vary(r.pick([C('#d9d2c0'), C('#7a4a28'), C('#3f5a78')])), 12, 2.98)
        r.box('gloss', .55, .95, .42, .52, 1.0, 1.32, C('#20221f'))
        r.quad('lit:ui:1', [(.93, .525, 1.02), (.57, .525, 1.02), (.57, .525, 1.30), (.93, .525, 1.30)], (.5, .5, .5))
        with r.at(-1.05, .85):
            person(r, 'stand', C('#23262c'), C('#1c1a1a'), arms='table')
        with r.at(1.35, .82, 0, 10):
            person(r, 'stand', C('#23262c'), C('#1c1a1a'), arms='down', long_hair=True)
    # the bar
    with r.on('back', 0, 0, 1.25):
        counter(r, 4.5, .55, 1.1, C('#5f3018'), 'varnish', C('#7a4424'), 'varnish', 9, IRON, .06)
        r.tube('brass', [(-2.2, .72, .22), (2.2, .72, .22)], .022, BRASS)
        for k, x in enumerate((-.9, -.7, -.5, .35, .55)):
            with r.at(x, .28, 1.1):
                beer_pump(r, BLACK, [C('#c9a24a'), C('#8a1f1a'), C('#2f5a3a'), C('#d9d2c0'), C('#23406a')][k])
        r.box('fabric', -1.1, -.3, .40, .56, 1.10, 1.112, C('#6a1f1a'))
        for x, y in ((-1.7, .3), (-1.55, .42), (1.15, .35), (1.7, .4), (.05, .4)):
            r.lathe('glass', x, y, [(.03, 0), (.042, .15)], (.9, .95, .93), 12, 1.1)
            r.lathe('gloss', x, y, [(0, .005), (.028, .005), (.036, .115), (0, .117)], C('#b5702a'), 12, 1.1)
            r.lathe('cloth', x, y, [(.036, .117), (.038, .135), (0, .137)], C('#efe6cf'), 12, 1.1)
        for x in (-1.7, -.2, 1.0, 1.75):
            with r.at(x, 1.05):
                bar_stool(r, .76, C('#5a1c18'), C('#3a2014'))
        with r.at(-1.42, 1.12, 0, 160):
            person(r, 'stand', C('#3f4a3a'), C('#23303f'), arms='glass')
        with r.at(-.78, 1.18, 0, 205):
            person(r, 'stand', C('#7a6a52'), C('#1f2228'), arms='glass')
        with r.at(1.45, 1.12, 0, 185):
            person(r, 'stand', C('#23344f'), C('#2a2a2c'), arms='glass', long_hair=True)
    # benches and small tables at the sides
    for s, w in ((-1, 'left'), (1, 'right')):
        with r.on(w, 1.35):
            r.box('varnish', -1.2, 1.2, .03, .52, 0, .38, dk)
            r.rbox('leather', -1.2, 1.2, .03, .55, .38, .50, .04, C('#23402f') if s < 0 else C('#5a1c18'), .012)
            for k in range(6):
                r.rbox('leather', -1.2 + k * .4 + .004, -.8 + k * .4 - .004, .03, .13, .55, 1.05, .04, C('#23402f') if s < 0 else C('#5a1c18'), .018, 2)
            for x in (-.6, .6):
                with r.at(x, .85):
                    r.lathe('gloss', 0, 0, [(.22, 0), (.05, .04), (.03, .1), (.03, .68), (.16, .70)], IRON, 16)
                    r.cyl('varnish', 0, 0, .70, .735, .30, C('#6d3a1e'), 24)
                    for k in range(2):
                        q = (.1 * (-1) ** k, .05 * k)
                        r.lathe('gloss', *q, [(0, 0), (.03, 0), (.038, .12), (0, .12)], C('#a8642a') if k else C('#1c0f0a'), 12, .735)
                    tealight(r, -.05, -.14, .735, .5)
                with r.at(x, 1.35, 0, 180):
                    bar_stool(r, .46, C('#5a1c18'), C('#3a2014'))
            for k, im in enumerate(('photo:0', 'landscape:9', 'portrait:3') if s < 0 else ('seascape:4', 'photo:5', 'landscape:1')):
                with r.at(-.95 + k * .85):
                    picture(r, r.u(.42, .62), r.u(.4, .56), im, r.pick([GOLD, C('#1d1512')]), 1.80 + .12 * (k % 2), 'gilt', .04, .03)
            for x in (-1.25, .45, 1.95):
                with r.at(x):
                    sconce(r, 2.32, 9, WARM, C('#f0d59a'), 2)
    with r.on('left', 1.35):
        with r.at(.55, .28):
            person(r, 'sit', C('#6a3a2c'), C('#23242a'), arms='table')
    with r.on('right', 3.55):
        mirror(r, .72, .95, 1.5, C('#5f3018'), .07, 'varnish')
    with ceiling(r):
        for x in (-1.5, 0, 1.5):
            with r.at(x, 3.35):
                pendant(r, .62, 'globe', BRASS, .15, 22, WARM, BRASS, 7)
        for x in (-1.3, 1.3):
            with r.at(x, 1.35):
                pendant(r, .55, 'globe', BRASS, .16, 17, WARM, BRASS, 7)


def bar_cocktail(r):
    r.shell(C('#1f3236'), C('#4a3020'), C('#15191b'), fm='parquet', back=C('#14181a'), front='shop')
    r.mould([(.02, 0), (.02, .14), (0, .15)], C('#1a1512'), 'varnish')
    with r.on('back', 0):
        r.box('varnish', -2.5, 2.5, 0, .46, 0, .95, C('#1f1410'))
        r.box('marble_dark', -2.5, 2.5, 0, .5, .95, .99, C('#3a3634'))
        r.box('varnish', -2.5, 2.5, 0, .40, 2.86, 3.4, C('#1f1410'))
        for i in range(6):
            r.box('brass', -2.5 + i * 1.0 - .015, -2.5 + i * 1.0 + .015, .0, .36, .99, 2.86, BRASS)
        for j, z in enumerate((1.08, 1.52, 1.96, 2.40)):
            # each bay glows from behind, brighter in the middle and lower down
            for i in range(5):
                a, b = -2.48 + i, -1.52 + i
                g = (1.2 - .10 * abs(i - 2) - .10 * j) * 1.5
                r.quad('lit:backlight', [(b, .02, z), (a, .02, z), (a, .02, z + .43), (b, .02, z + .43)], mul((1, .43, .10), g))
                r.box('glass', a, b, .03, .32, z - .014, z, (.95, .8, .55))
                r.box('brass', a, b, .315, .325, z - .016, z + .004, BRASS)
                bottles(r, a, b, .27, z, .38, [C('#c98a3a'), C('#e6d2a0'), C('#8a3a14'), C('#dfe6e0'), C('#4a7a3a'), C('#e0a040'), C('#a8d0d8')], .96)
        with r.at(-.7, .82):
            person(r, 'stand', C('#e6e1d6'), C('#141414'), hair=C('#14100e'), arms='glass')
            r.box('cloth', -.10, .10, .112, .122, .95, 1.34, C('#141414'))
    with r.on('back', 0, 0, 1.3):
        r.box('varnish', -1.95, 1.95, 0, .55, .1, 1.06, C('#241712'))
        for i in range(26):
            r.box('velvet', -1.95 + i * .15 + .006, -1.95 + (i + 1) * .15 - .006, .55, .585, .16, .98, C('#1d4a4a'))
        r.box('marble_dark', -2.02, 2.02, -.02, .66, 1.06, 1.11, C('#5a5552'))
        r.box('emit', -1.95, 1.95, .60, .615, 1.045, 1.055, mul((1, .5, .18), 9))
        r.tube('brass', [(-1.95, .74, .24), (1.95, .74, .24)], .02, BRASS)
        for x in (-1.5, -.75, 0, .75, 1.5):
            with r.at(x, 1.0):
                bar_stool(r, .78, C('#7a3a24'), BRASS, 'velvet', True)
        for x in (-1.55, 1.6):
            with r.at(x, .25, 1.11):
                table_lamp(r, .36, BRASS, C('#f0c98a'), 6, WARM, 'stick', .7)
        for x, c in ((-1.1, C('#c9402a')), (-.85, C('#e0a040')), (.2, C('#d9d2a0')), (.95, C('#8a1f3a'))):
            r.lathe('glass', x, .42, [(.035, 0), (.005, .006), (.005, .09), (.055, .16)], (.95, .97, .97), 14, 1.11)
            r.lathe('gloss', x, .42, [(0, .10), (.042, .145), (0, .146)], c, 14, 1.11)
            tealight(r, x + .12, .5, 1.11, .5, C('#c97a2a'))
        for x, t, lh, a in ((-1.05, C('#1d2430'), 0, 200), (-.45, C('#5a1f2a'), 1, 165), (1.1, C('#23262a'), 0, 190)):
            with r.at(x, 1.12, 0, a):
                person(r, 'stand', t, C('#17181c'), arms='glass', long_hair=bool(lh))
    for s, w in ((-1, 'left'), (1, 'right')):
        with r.on(w, 1.4):
            r.rbox('velvet', -1.25, 1.25, .02, .62, .12, .46, .05, C('#6a4032'), .015)
            for k in range(10):
                r.rbox('velvet', -1.25 + k * .25 + .003, -1. + k * .25 - .003, .02, .16, .46, 1.12, .04, C('#6a4032'), .02, 2)
            for x in (-.65, .65):
                with r.at(x, .98):
                    r.lathe('brass', 0, 0, [(.2, 0), (.02, .03), (.02, .56), (.1, .58)], BRASS, 18)
                    r.cyl('marble_dark', 0, 0, .58, .61, .27, C('#4a4643'), 28)
                    with r.at(0, 0, .61):
                        table_lamp(r, .30, BRASS, C('#f0c98a'), 5.5, WARM, 'stick', .62)
                    r.lathe('glass', .12, .1, [(.035, 0), (.04, .09)], (.95, .9, .8), 12, .61)
            for k in range(3):
                with r.at(-.9 + k * .9):
                    mirror(r, .5, .8, 1.45, BRASS, .025, 'brass')
            for x in (-1.35, -.45, .45, 1.35):
                with r.at(x):
                    sconce(r, 1.9, 6, WARM, C('#e8b870'), 1)
        with r.on(w, 2.2):
            with r.at(-.35 if s < 0 else .3, .3):
                person(r, 'sit', C('#2a2f3a') if s < 0 else C('#6a5a4a'), C('#17181c'), arms='down', long_hair=s > 0)
    with ceiling(r):
        for x in (-1.2, 0, 1.2):
            with r.at(x, 3.45):
                pendant(r, 1.05, 'cone', BRASS, .12, 16, WARM, BLACK)
        for x, y in ((-1.7, 1.4), (1.7, 1.4), (0, 1.2), (0, 2.6)):
            downlight(r, x, y, 7, WARM, 58, None, 9)


def club_lobby(r):
    mag, blu = (1., .20, .52), (.24, .40, 1.)
    r.shell(C('#5a5058'), C('#6a6264'), C('#3a363c'), fm='bigtile', back=C('#3a3036'), front='shop')
    r.mould([(.02, 0), (.02, .16), (0, .17)], C('#1a1416'), 'varnish')
    # raft ceiling with coloured coves
    r.box('paint', -1.9, 1.9, .5, 4.4, 3.16, 3.24, C('#4a444a'))
    for q, c in (((-1.86, 1.86, .54, .57), mag), ((-1.86, 1.86, 4.33, 4.36), blu), ((-1.88, -1.85, .54, 4.36), mag), ((1.85, 1.88, .54, 4.36), blu)):
        r.box('emit', *q, 3.245, 3.26, mul(c, 15))
    with r.on('back', -.55):       # curtain drawn back from the dance floor
        for s in (-1, 1):
            P = [[(s * (.50 - .16 * math.exp(-((z - 2.75) / .9) ** 2) + t * 1.40), .13 + .05 * math.sin(t * 52) + .02 * math.sin(t * 23), z) for z in np.linspace(2.75, .02, 9)] for t in np.linspace(0, 1, 90)]
            r.sheet('velvet', P, C('#6e242c'))
        r.quad('lit:dance', [(.52, .02, .02), (-.52, .02, .02), (-.52, .02, 2.7), (.52, .02, 2.7)], (1.15, 1.15, 1.2))
        r.tube('brass', [(-1.95, .13, 2.78), (1.95, .13, 2.78)], .022, BRASS)
        r.light('SPOT', 0, 1.6, 3.0, 40, (1, .62, .5), .05, (.9, .1, 1.3), 80)
        r.light('SPOT', 0, 1.6, 3.0, 40, (1, .62, .5), .05, (-.9, .1, 1.3), 80)
    with r.on('right', 3.35):      # cloakroom hatch, lit warm
        r.box('varnish', -1.25, 1.25, 0, .5, 0, 1.06, C('#4a2a1c'))
        for k in range(6):
            r.box('varnish', -1.2 + k * .41, -.85 + k * .41, .5, .515, .2, .95, C('#5c3420'))
        r.box('marble_dark', -1.3, 1.3, 0, .58, 1.06, 1.11, C('#7a7470'))
        r.box('paint', -1.15, 1.15, .0, .012, 1.11, 2.4, C('#a8906c'))
        with r.at(0, .16):
            rail(r, 2.2, 2.2, [C(c) for c in ('#1d1d22', '#3a3a40', '#6a5a48', '#2a3a4c', '#7a3030', '#9a8a6a')], ('coat',), (.05, .08), (.8, 1.0), False, BRASS, 'brass')
        for q in ((-1.25, 1.25, 2.4, 2.56), (-1.25, -1.12, 1.11, 2.4), (1.12, 1.25, 1.11, 2.4)):
            r.box('varnish', q[0], q[1], 0, .34, q[2], q[3], C('#4a2a1c'))
        r.box('emit', -1.1, 1.1, .26, .30, 2.385, 2.398, mul(WARM, 26))
        for x in (-.9, .85):
            with r.at(x, .36, 1.11):
                table_lamp(r, .40, BRASS, C('#f0c98a'), 13, WARM, 'stick', .8)
        with r.at(-.2, .30, 0, 6):
            person(r, 'stand', C('#1a1a1e'), C('#141418'), arms='table', long_hair=True)
    with r.on('left', 2.4):        # framed prints and a banquette
        for k in range(3):
            with r.at(-1.35 + k * 1.2):
                r.box('gloss', -.42, .42, 0, .04, 1.25, 2.45, C('#16141a'))
                r.quad('pic:poster:%d' % (5 + k * 7), [(.38, .042, 1.29), (-.38, .042, 1.29), (-.38, .042, 2.41), (.38, .042, 2.41)], (.9, .9, .9))
                r.light('SPOT', 0, .55, 3.05, 26, SOFT, .03, (0, 0, 1.8), 56)
        r.rbox('velvet', -1.8, 1.8, .02, .62, .10, .46, .05, C('#4c3344'), .015)
        for k in range(12):
            r.rbox('velvet', -1.8 + k * .3 + .003, -1.5 + k * .3 - .003, .02, .16, .46, 1.05, .04, C('#4c3344'), .02, 2)
        with r.at(1.0, .32):
            person(r, 'sit', C('#7a7a86'), C('#1d1f26'), arms='down', long_hair=True)
        with r.at(.35, .32):
            person(r, 'sit', C('#2a3a4c'), C('#1d1f26'), arms='down')
        for x in (-1.2, .2):
            with r.at(x, 1.0):
                r.lathe('brass', 0, 0, [(.2, 0), (.02, .03), (.02, .52), (.1, .54)], BRASS, 18)
                r.cyl('marble_dark', 0, 0, .54, .57, .25, C('#6a6562'), 26)
                tealight(r, 0, 0, .57, 1.4)
    for x, y in ((-.95, 2.2), (-.95, 3.4), (.42, 2.2), (.42, 3.4)):
        r.lathe('brass', x, y, [(.15, 0), (.15, .02), (.03, .04), (.022, .08), (.022, .90), (.045, .93), (.03, .99), (0, 1.02)], BRASS, 16)
    for x in (-.95, .42):
        r.tube('velvet', [(x, 2.2 + 1.2 * t, .88 - .22 * math.sin(PI * t)) for t in np.linspace(0, 1, 14)], .022, C('#8a1a34'), 8)
    with r.at(.85, 3.9, 0, 185):
        person(r, 'stand', C('#141418'), C('#141418'), hair=C('#14100e'), arms='fold', coat=True)
    with r.at(-.15, 3.1, 0, 12):
        person(r, 'stand', C('#8a7a86'), C('#1d2430'), arms='down', long_hair=True)
    with ceiling(r):
        with r.at(-.1, 2.3):       # mirror ball
            r.tube('chrome', [(0, 0, -.2), (0, 0, -.55)], .008, STEEL)
            for i in range(11):
                t0, t1 = PI * i / 11, PI * (i + 1) / 11
                n = max(4, int(24 * math.sin((t0 + t1) / 2)))
                for k in range(n):
                    a0, a1 = 2 * PI * k / n, 2 * PI * (k + .92) / n
                    q = [(.24 * math.sin(t) * math.cos(a), .24 * math.sin(t) * math.sin(a), -.79 + .24 * math.cos(t)) for t, a in ((t0, a0), (t0, a1), (t1 - .02, a1), (t1 - .02, a0))]
                    r.quad('chrome', q, C('#e6e8ea'))
        for x, y, c in ((-1.2, 1.0, mag), (1.2, 1.2, blu), (0, 1.9, (1, .72, .52)), (1.1, 3.4, (1, .72, .52))):
            r.light('SPOT', x, y, -.3, 40, c, .05, (x * .9, y + .3, -3.4), 70)
            r.cyl('gloss', x, y, -.34, -.24, .05, BLACK, 12)
            r.ball('glow', x, y, -.34, .035, mul(c, 7), 8, .4)


def takeaway(r):
    r.shell(C('#f4f3ec'), C('#c4beb0'), C('#f4f3ee'), fm='squares', wm='metro', cm='ceiling_grid', front='shop')
    red = C('#a8241c')
    with r.on('back', 0):
        r.box('gloss', -2.5, 2.5, 0, .10, 2.28, 2.36, red)
        r.box('gloss', -2.5, 2.5, 0, .10, 3.12, 3.2, red)
        for i in range(4):
            a, b = -2.46 + i * 1.24, -1.26 + i * 1.24
            r.box('gloss', a, b, 0, .12, 2.36, 3.12, C('#d9d9d4'))
            r.quad('lit:menu:%d' % i, [(b - .03, .122, 2.39), (a + .03, .122, 2.39), (a + .03, .122, 3.09), (b - .03, .122, 3.09)], (3.1, 3.1, 3.0))
        r.box('steel', -2.4, 1.3, 0, .62, .86, .9, STEEL)
        r.box('steel', -2.4, 1.3, 0, .60, 0, .86, C('#a9acae'))
        r.box('steel', -2.3, -.1, 0, .7, 1.95, 2.25, C('#b9bcbe'))       # extraction hood
        for x in (-1.85, -1.3):                                         # fryers
            r.box('steel', x - .23, x + .23, .06, .56, .90, 1.02, STEEL)
            r.box('gloss', x - .17, x + .17, .12, .5, 1.02, 1.03, C('#8a5a1c'))
            r.tube('chrome', [(x, .5, 1.05), (x, .8, 1.14)], .01, STEEL)
        with r.at(-.62, .34, .9):                                       # rotisserie
            r.box('steel', -.27, .27, -.28, -.22, 0, .98, STEEL)
            for k in range(4):
                r.box('emit', -.10, .10, -.215, -.21, .17 + k * .2, .20 + k * .2, (2.6, .42, .06))
            r.lathe('leather', 0, 0, [(.05, .06), (.10, .10), (.125, .25), (.12, .3), (.145, .42), (.14, .47), (.168, .62), (.17, .78), (.05, .84)], C('#b8733c'), 20)
            r.tube('chrome', [(0, 0, 0), (0, 0, .95)], .012, STEEL)
            r.cyl('steel', 0, 0, 0, .05, .19, STEEL, 18)
            r.light('POINT', 0, .1, .5, 3, (1, .4, .12), .1)
        r.box('steel', .2, 1.2, .05, .5, .90, 1.35, C('#b9bcbe'))
        for k in range(3):
            r.box('gloss', .24 + k * .32, .52 + k * .32, .5, .51, .95, 1.30, C('#1d1e20'))
        for x in (.35, .75, 1.05):
            r.box('cloth', x, x + .22, .1, .4, 1.35, 1.35 + r.u(.15, .4), r.vary(C('#efe9dc'), .1))
        with r.at(-1.05, .92, 0, 12):
            person(r, 'stand', red, C('#1d1e22'), arms='table')
            r.box('cloth', -.17, .17, .118, .126, .5, 1.2, C('#efeae0'))
        with r.at(.55, .95, 0, -14):
            person(r, 'stand', C('#1d1e22'), C('#1d1e22'), arms='down')
        with r.at(1.88, 0):
            fridge(r, 1.05, 2.05, .62, [C(c) for c in ('#b81c1c', '#1f4f9a', '#e0862a', '#2f8a4a', '#d9d9d9', '#111214')], cans, 13, red)
    with r.on('back', -.35, 0, 1.5):        # counter with heated glass display
        r.box('steel', -2.1, 1.75, 0, .6, 0, 1.0, C('#b9bcbe'))
        r.box('gloss', -2.1, 1.75, .6, .62, .1, .92, red)
        r.box('gloss', -2.1, 1.75, .62, .626, .42, .54, C('#e6b83a'))
        r.box('steel', -2.14, 1.79, -.02, .66, 1.0, 1.04, STEEL)
        r.box('steel', -1.9, .2, .08, .55, 1.40, 1.44, STEEL)
        r.quad('glass', [(-1.9, .56, 1.04), (.2, .56, 1.04), (.2, .50, 1.40), (-1.9, .50, 1.40)], (.95, .97, .96))
        r.box('emit', -1.85, .15, .26, .30, 1.385, 1.395, mul((1, .62, .28), 40))
        for k in range(8):
            x = -1.78 + k * .245
            r.box('steel', x - .115, x + .115, .12, .48, 1.045, 1.08, STEEL)
            for q in range(9):
                r.ball('cloth', x + r.u(-.08, .08), r.u(.17, .43), 1.10, r.u(.025, .045), r.vary([C('#c98a34'), C('#a8562a'), C('#6a8a34'), C('#d9b45a'), C('#c23a24'), C('#e6d9b8'), C('#8a4a24'), C('#c98a34')][k], .2), 7, .7)
        with r.at(.62, .3, 1.04, 180):
            monitor(r, 1, .34, 1.4)
        for k in range(5):
            r.lathe('plastic', 1.0 + k * .11, .42, [(.028, 0), (.03, .14), (.01, .18), (0, .2)], [C('#b81c1c'), C('#e6c23a'), C('#efeae0'), C('#6a3a1c'), C('#b81c1c')][k], 10, 1.04)
        r.box('cloth', 1.55, 1.7, .2, .4, 1.04, 1.18, WHITE)
        with r.at(.85, 1.15, 0, 175):
            person(r, 'stand', C('#33404a'), C('#23303f'), arms='down')
    with r.on('left', 1.6):
        r.box('gloss', -1.3, 1.3, 0, .32, 1.0, 1.04, red)
        for x in (-.8, 0, .8):
            with r.at(x, .55):
                bar_stool(r, .72, red, STEEL)
        for k in range(2):
            r.box('gloss', -.95 + k * 1.1, -.05 + k * 1.1, 0, .06, 1.5, 2.3, C('#1d1e20'))
            r.quad('lit:menu:%d' % (k + 1), [(-.09 + k * 1.1, .062, 1.54), (-.91 + k * 1.1, .062, 1.54), (-.91 + k * 1.1, .062, 2.26), (-.09 + k * 1.1, .062, 2.26)], (1.5, 1.5, 1.45))
        with r.at(-.6, .1, 1.04):
            products(r, -.1, .3, .1, 0, .2, [C('#b81c1c'), C('#e6c23a')])
    with r.on('right', 1.5):
        r.box('gloss', -.5, .5, 0, .06, 1.45, 2.3, C('#1d1e20'))
        r.quad('lit:menu:3', [(.46, .062, 1.49), (-.46, .062, 1.49), (-.46, .062, 2.26), (.46, .062, 2.26)], (1.5, 1.5, 1.45))
        r.box('plastic', .75, 1.25, .02, .42, 0, .95, C('#3a3d40'))
        r.box('plastic', .85, 1.15, .42, .425, .7, .85, BLACK)
    with ceiling(r):
        for x in (-1.2, 1.2):
            for y in (1.2, 3.0):
                panel(r, x, y, .6, 1.2, 12, C('#f2fbff'))


def cans(r, x0, x1, y, z, hmax, pal=PACKS, fill=.95, sets=0):
    """Chilled drinks: cans and small bottles in runs."""
    x = x0 + .035
    while x < x1 - .03:
        c, tall = r.vary(r.pick(pal), .15), r.rng.random() < .5
        for _ in range(r.rng.randint(2, 4)):
            if x > x1 - .03:
                break
            for k in range(2):
                if tall:
                    r.lathe('ceramic', x, y - .04 - k * .08, [(.03, 0), (.031, hmax * .55), (.013, hmax * .75), (.013, hmax * .86), (0, hmax * .86)], c, 9, z)
                    r.lathe('plastic', x, y - .04 - k * .08, [(.0315, hmax * .2), (.0315, hmax * .46)], mix(c, WHITE, .7), 9, z)
                else:
                    r.lathe('steel', x, y - .04 - k * .08, [(.027, 0), (.032, .008), (.032, .112), (.027, .122), (0, .12)], c, 10, z)
                    r.lathe('steel', x, y - .04 - k * .08, [(.032, .125), (.032, .235), (.027, .243), (0, .24)], c, 10, z) if hmax > .27 else None
            x += .069


def convenience(r):
    r.shell(C('#e4e4de'), C('#d6d4cc'), C('#eeeee8'), fm='bigtile', cm='ceiling_grid', front='shop')
    # wall of fridges at the back
    with r.on('back', 0):
        cp = [C(c) for c in ('#b81c1c', '#1f4f9a', '#e0862a', '#2f8a4a', '#e6e6e6', '#111214', '#7a3a8a', '#e0c23a')]
        for i in range(4):
            with r.at(-1.86 + i * 1.24, 0):
                fridge(r, 1.22, 2.1, .62, cp, cans if i % 2 else products, 15, C('#3a3f44'), 2, C('#2f7a4a') if i < 2 else C('#23527a'))
        r.box('gloss', -2.5, 2.5, 0, .5, 2.1, 2.5, C('#e9e9e4'))
        r.box('gloss', -2.5, 2.5, .5, .51, 2.2, 2.42, C('#c23a24'))
        for k in range(9):
            r.box('cloth', -2.4 + k * .54, -2.0 + k * .54, .1, .45, 2.5, 2.5 + r.u(.2, .5), r.vary(r.pick([C('#b08a5a'), C('#a07a4c'), C('#d9d2c4')])))
    for i in range(3):
        with r.on('left', .85 + i * 1.28):
            gondola(r, 1.26, 2.15, .42, 6, header=C('#c23a24'))
            r.quad('cloth', [(.55, .062, 2.18), (-.55, .062, 2.18), (-.55, .062, 2.34), (.55, .062, 2.34)], C('#f2efe4'))
        if i:
            with r.on('right', .85 + i * 1.28):
                gondola(r, 1.26, 2.15, .42, 6, header=C('#23527a'))
    # till counter, front right, with the cigarette gantry closed behind it
    with r.on('right', .95):
        r.box('gloss', -.85, .75, 0, .3, 1.15, 2.35, C('#d9dad6'))
        for k in range(5):
            r.box('gloss', -.83 + k * .315, -.53 + k * .315, .3, .31, 1.2, 2.3, r.vary(C('#c9cbc8'), .04))
        r.box('gloss', -.85, .75, 0, .34, 2.35, 2.6, C('#c23a24'))
        with r.at(0, .95):
            r.box('gloss', -.9, .85, 0, .5, 0, .95, C('#cfcfc9'))
            r.box('wood', -.94, .89, -.03, .54, .95, .99, C('#b98a58'))
            for j in range(3):
                products(r, -.88, .8, .62, .2 + j * .25, .22, [C(c) for c in ('#7a2f8a', '#c23a24', '#e6b83a', '#5a2a18', '#2f6aa0')])
                r.box('gloss', -.9, .85, .5, .64, .18 + j * .25, .2 + j * .25, C('#dcdcd6'))
            with r.at(.35, .2, .99, 0):
                monitor(r, 1, .34, 1.4)
            products(r, -.8, -.1, .4, .99, .22)
        with r.at(.0, .62, 0, 10):
            person(r, 'stand', C('#3a5a7a'), C('#23242a'), arms='table')
    # low centre gondola and fruit by the door
    with r.at(-.05, 2.55):
        for a in (0, 180):
            with r.at(0, 0, 0, a + 90):
                gondola(r, 2.3, 1.12, .36, 3)
        products(r, -.3, .3, .1, 1.12, .24)
    with r.at(-.6, .75):
        for j in range(2):
            for i in range(3):
                x, y, z = -.62 + i * .42, .0 - j * .30, .62 - j * .16
                r.box('wood', x, x + .4, y - .14, y + .15, z - .12, z, C('#8a6a3c'))
                c = [C('#c9382a'), C('#d98a24'), C('#6a9a34'), C('#e0c23a'), C('#7a3a5a'), C('#a8c24a')][i + 3 * j]
                for _ in range(26):
                    r.ball('gloss', x + r.u(.05, .35), y + r.u(-.10, .11), z + r.u(0, .03), .037, r.vary(c, .2), 8)
        r.box('wood', -.62, .64, -.45, .15, 0, .30, C('#6a5232'))
    with r.at(1.05, 3.2, 0, 20):
        person(r, 'stand', C('#6a5a3a'), C('#23303f'), arms='table')
    with ceiling(r):
        for y in (.22, 1.6, 2.9, 4.2):
            for x in (-1.25, 1.25):
                batten(r, x, y, 1.5, 28, C('#f4fbff'))
        for x in (-.9, .1, 1.0):
            r.tube('plastic', [(x, 1.7, 0), (x, 1.7, -.5)], .002, WHITE, 3)
            r.box('cloth', x - .22, x + .22, 1.695, 1.70, -.8, -.5, r.pick([C('#e6c23a'), C('#c23a24')]))


def pharmacy(r):
    gr = C('#2f9a5c')
    r.shell(C('#eef0ec'), C('#dfe0da'), C('#f4f5f1'), fm='bigtile', cm='ceiling_grid', front='shop')
    pp = [C(c) for c in ('#f3f4f1', '#f3f4f1', '#dfe9f0', '#cfe3d6', '#f0e6d9', '#8fb8d0', '#e9d3d6', '#5fa07a', '#f3f4f1', '#c9a0b0', '#3f6f9a')]
    with r.on('back', 0):
        r.box('gloss', -2.5, 2.5, 0, .35, 2.35, 3.0, gr)
        for q in ((-.10, .10, 2.46, 2.90), (-.22, .22, 2.58, 2.78)):
            r.box('emit', q[0], q[1], .35, .375, q[2], q[3], (.9, 1.35, 1.0))
        for i in range(5):
            r.box('gloss', -2.5 + i * 1.25 - .02, -2.5 + i * 1.25 + .02, 0, .32, .9, 2.35, WHITE)
        for j in range(6):
            z = .95 + j * .235
            r.box('gloss', -2.5, 2.5, 0, .30, z - .015, z, WHITE)
            products(r, -2.46, 2.46, .28, z, .21, pp, .97)
            r.box('emit', -2.46, 2.46, .27, .28, z - .02, z - .016, mul(NEUTRAL, 3.5))
        r.box('gloss', -2.5, 2.5, 0, .36, 0, .9, WHITE)
        with r.at(-.45, .75):
            person(r, 'stand', C('#f0f1ee'), C('#3a4652'), arms='table', long_hair=True)
        with r.at(1.35, .7, 0, -12):
            person(r, 'stand', C('#f0f1ee'), C('#23303f'), arms='down')
    with r.on('back', 0, 0, 1.35):
        r.box('gloss', -1.9, 1.9, 0, .5, 0, 1.02, C('#f1f2ee'))
        r.box('gloss', -1.9, 1.9, .5, .512, .52, .66, gr)
        r.box('emit', -1.9, 1.9, .5, .508, .10, .112, (.4, 1.6, .8))
        r.box('gloss', -1.95, 1.95, -.03, .55, 1.02, 1.06, C('#f7f7f4'))
        with r.at(-1.1, .25, 1.06, 180):
            monitor(r, 2, .4, 1.6)
        with r.at(.95, .25, 1.06, 180):
            monitor(r, 1, .4, 1.6)
        products(r, -.4, .4, .4, 1.06, .2, pp)
        for k in range(3):
            r.quad('glass', [(-1.85 + k * 1.3, .52, 1.06), (-.75 + k * 1.3, .52, 1.06), (-.75 + k * 1.3, .52, 1.75), (-1.85 + k * 1.3, .52, 1.75)], (.96, .98, .97))
    for w in ('left', 'right'):
        for i in range(3):
            with r.on(w, .72 + i * 1.2):
                gondola(r, 1.18, 2.15, .38, 6, WHITE, pp, products, 5., gr)
                r.box('emit', -.55, .55, .06, .066, 2.19, 2.33, (.85, .95, .88))
    with r.at(0, 1.75):
        for a in (0, 180):
            with r.at(0, 0, 0, a):
                gondola(r, 1.5, 1.05, .32, 3, WHITE, pp)
        r.box('gloss', -.76, .76, -.33, .33, 1.05, 1.08, gr)
        products(r, -.7, .7, .2, 1.08, .2, pp)
    with ceiling(r):
        for x in (-1.5, -.3, .9):
            for y in (.6, 1.8, 3.0):
                panel(r, x + .3, y + .3, .6, .6, 13, C('#f6fbff'))


def bookshop(r):
    oak = C('#8a5a34')
    r.shell(C('#5f6a58'), C('#a87a4c'), C('#e2dac6'), front='shop')
    cornice(r, C('#e2dac6'))
    for i in range(4):
        if i == 2:
            continue
        with r.on('back', -1.86 + i * 1.24):
            bookcase(r, 1.23, 3.0, .34, 9, oak, 'wood', fill=.96, sets=.06)
    with r.on('back', .62):       # doorway of shelves through to a lit back room
        r.box('wood', -.62, .62, 0, .34, 2.35, 3.0, oak)
        books(r, -.6, .6, .32, 2.45, .33)
        r.quad('emit', [(.5, .01, 0), (-.5, .01, 0), (-.5, .01, 2.35), (.5, .01, 2.35)], mul(WARM, .30))
        for k in range(6):
            r.box('cloth', -.5, .5, .012, .02, .1 + k * .36, .13 + k * .36, C('#3a2414'))
            books(r, -.48, .48, .05, .13 + k * .36, .30)
        for s in (-1, 1):
            r.box('wood', s * .62, s * .5, 0, .34, 0, 2.35, oak)
    for w in ('left', 'right'):
        for i in range(4):
            if w == 'right' and i == 0:
                continue
            with r.on(w, .64 + i * 1.22):
                bookcase(r, 1.21, 3.0, .32, 9, oak, 'wood', fill=.96, sets=.06)
    with r.on('right', .64):
        with r.at(0, .55, 0, 0):
            armchair(r, C('#7a3b2e'), 'leather', True, .74, C('#c9a25a'))
        with r.at(-.42, .25):
            floor_lamp(r, 1.6, power=17)
        picture(r, .5, .7, 'poster:13', C('#3a2414'), 1.95, 'wood', .03, .05)
    # ladder on the left shelves
    with r.on('left', 2.9):
        for x in (-.2, .2):
            r.tube('wood', [(x, .95, 0), (x, .40, 2.55)], .02, C('#c08e58'), 6)
        for k in range(8):
            t = (k + .6) / 8.4
            r.tube('wood', [(-.2, .95 - .55 * t, 2.55 * t), (.2, .95 - .55 * t, 2.55 * t)], .014, C('#c08e58'), 6)
        r.tube('brass', [(-2.4, .36, 2.55), (2.0, .36, 2.55)], .012, BRASS)
    # tables of piles
    for x, y, w, d in ((-.35, 1.35, 1.5, .85), (.15, 3.05, 1.5, .8)):
        with r.at(x, y):
            table(r, w, d, .78, C('#9a6a3e'), 'wood', 'square', .04)
            r.box('wood', -w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06, .22, .25, C('#9a6a3e'))
            for i in range(int(w / .2)):
                for j in range(3):
                    for z, hm in ((.78, .20), (.25, .3)):
                        with r.at(-w / 2 + .13 + i * .19, -d / 2 + .16 + j * .27, z, r.u(-5, 5)):
                            c, n = r.vary(r.pick(BOOKS), .25), r.rng.randint(2, 8)
                            h = min(hm, n * .026)
                            r.box('cloth', -.075, .075, -.115, .115, 0, h, mix(c, WHITE, .5))
                            r.box('cloth', -.077, .077, -.117, .117, h - .02, h, c)
                            r.box('cloth', -.05, .05, r.u(-.06, 0), r.u(.02, .06), h, h + .001, mix(c, WHITE, .75))
    with r.at(1.15, 3.55, 0, 215):
        person(r, 'stand', C('#5a4a3a'), C('#23303f'), arms='table')
    with r.at(-1.35, 3.6, 0, 60):
        person(r, 'stand', C('#33415c'), C('#2a2a2c'), arms='table', long_hair=True)
    rug_at(r, 'rug:2', -1.5, 1.2, .5, 4.2, (.8, .8, .8))
    with ceiling(r):
        for x, y in ((-1.1, 1.3), (1.1, 1.3), (-1.1, 3.2), (1.1, 3.2)):
            with r.at(x, y):
                pendant(r, .75, 'dome', C('#23463a'), .23, 40, WARM, BRASS)
        r.light('POINT', 0, 2.4, -.8, 12, WARM, .3)
        for x in (-2.0, -.6, .8):
            downlight(r, x, .10, 15, WARM, 66, (x * 1.05, .8, -2.6))


def salon(r):
    r.shell(C('#e4ddd2'), C('#d9d5cc'), C('#ece9e2'), fm='checker_big', back=C('#4a5f5c'), front='shop')
    r.mould([(.012, 0), (.012, .1), (0, .1)], WHITE)
    for w in ('left', 'right'):
        for i in range(3):
            with r.on(w, .8 + i * 1.32):
                r.box('gloss', -.5, .5, 0, .03, .82, 2.22, C('#1c1c1e'))
                r.box('mirror', -.45, .45, .03, .036, .87, 2.17, (.86, .88, .87))
                for s in (-1, 1):
                    for k in range(5):
                        r.ball('glow', s * .475, .045, .95 + k * .28, .027, mul(SOFT, 13), 8)
                r.light('AREA', -.475, .07, 1.5, 8, SOFT, .05, (-.3, 1, 1.5), sy=1.2)
                r.light('AREA', .475, .07, 1.5, 8, SOFT, .05, (.3, 1, 1.5), sy=1.2)
                r.box('marble', -.52, .52, 0, .30, .78, .82, C('#e9e6df'))
                for k in range(7):
                    r.lathe('plastic', -.42 + k * .13, .1 + .06 * (k % 2), [(.022, 0), (.024, .13), (.008, .15), (.01, .19)], r.vary(r.pick([C('#1c1c1e'), C('#d9c9b4'), C('#b98a4a'), C('#8fb0a8'), C('#e9e6df')])), 9, .82)
                with r.at(0, .98, 0, 180):
                    salon_chair(r)
    with r.on('back', -.7):        # basins
        for k in range(2):
            with r.at(-.62 + k * 1.15, 0):
                r.rbox('ceramic', -.28, .28, .1, .62, .82, 1.02, .08, C('#17181a'))
                r.box('gloss', -.2, .2, .1, .5, 0, .84, C('#1d1e20'))
                r.tube('chrome', [(0, .1, 1.0), (0, .12, 1.25), (0, .3, 1.22)], .012, STEEL)
                r.rbox('leather', -.27, .27, .72, 1.25, .38, .52, .05, C('#1c1c1e'), .02)
        for z in (1.55, 1.95, 2.35):
            r.box('wood', -1.5, 1.5, 0, .22, z, z + .03, C('#b98a58'))
            products(r, -1.45, 1.45, .2, z + .03, .28, [C(c) for c in ('#1c1c1e', '#e9e6df', '#d9b98a', '#8fb0a8', '#e9e6df', '#a8604a', '#c9ccd0')], .95)
            r.box('emit', -1.45, 1.45, .18, .195, z - .007, z - .001, mul(SOFT, 8))
    with r.on('back', 1.55):       # reception
        r.box('gloss', -.72, .72, 1.0, 1.5, 0, 1.08, C('#e9e6df'))
        r.box('marble', -.76, .76, .96, 1.54, 1.08, 1.12, C('#efece6'))
        with r.at(-.2, 1.2, 1.12, 180):
            monitor(r, 3, .4, 1.4)
        plant(r.at(.45, 1.25, 1.12), .55, 'flowers', C('#4a5f5c'))
        mirror(r, .7, .7, 1.75, BRASS, .03, 'brass')
        with r.at(.2, .62):
            person(r, 'stand', C('#1c1c1e'), C('#1c1c1e'), arms='table', long_hair=True)
    with r.on('left', 2.12):
        with r.at(0, .62, 0, 60):
            person(r, 'sit', C('#23242a'), C('#23303f'), arms='down', long_hair=True)
            r.lathe('cloth', 0, .06, [(.36, .42), (.33, .62), (.24, .82), (.15, .98), (.07, 1.04)], C('#1d1e20'), 22)
        with r.at(-.52, 1.0, 0, 130):
            person(r, 'stand', C('#2a2c30'), C('#1c1c1e'), arms='table')
    with r.at(.05, 1.55):
        r.lathe('plastic', 0, 0, [(.18, .05), (.2, .08), (.02, .1), (.02, .72)], C('#1c1c1e'), 10)
        r.box('steel', -.2, .2, -.16, .16, .72, .75, C('#2a2c30'))
        for k in range(5):
            r.lathe('plastic', r.u(-.15, .15), r.u(-.1, .1), [(.02, 0), (.02, .14), (.006, .17)], r.vary(r.pick([C('#b98a4a'), C('#d9d2c4'), C('#a8604a')])), 8, .75)
    with ceiling(r):
        for x, y in ((-.75, 1.0), (.75, 1.0), (-.75, 2.6), (.75, 2.6)):
            with r.at(x, y):
                pendant(r, .7, 'globe', BRASS, .16, 24, SOFT, BRASS, 7)
        for x in (-1.7, 0, 1.7):
            downlight(r, x, 4.3, 12, SOFT, 62)


def salon_chair(r):
    """Faces +y."""
    r.cyl('chrome', 0, 0, 0, .025, .28, STEEL, 26)
    r.cyl('chrome', 0, 0, .02, .42, .04, STEEL, 12)
    c = C('#2a1c18')
    r.rbox('leather', -.27, .27, -.25, .28, .42, .54, .05, c, .02)
    with r.at(0, -.25, .5, rx=8):
        r.rbox('leather', -.27, .27, -.06, .05, 0, .5, .05, c, .02)
    for s in (-1, 1):
        r.rbox('leather', s * .27, s * .34, -.22, .2, .62, .68, .025, c, 0, 2)
        r.box('chrome', s * .30 - .01, s * .30 + .01, -.05, .05, .5, .63, STEEL)
    r.box('chrome', -.2, .2, .42, .52, .16, .18, STEEL)
    r.tube('chrome', [(0, .1, .3), (0, .46, .17)], .015, STEEL)


def bank_lobby(r):
    st = C('#e6ddca')
    r.shell(st, C('#e2dccd'), C('#efece4'), wm='ashlar', fm='marble', front='shop')
    # wood fins behind the desk with light grazing down them
    with r.on('back', 0):
        r.box('wood', -1.7, 1.7, 0, .05, 0, 3.05, C('#6d452a'))
        for i in range(38):
            x = -1.7 + i * .0905
            r.box('wood', x, x + .045, .05, .13, 0, 3.05, r.vary(C('#9a6a40'), .1))
        r.box('emit', -1.7, 1.7, .16, .22, 3.06, 3.07, mul(SOFT, 26))
        r.box('paint', -1.75, 1.75, .28, .32, 2.98, 3.4, C('#efece4'))
        with r.at(0, .15, 2.15, 0, -90):
            for q in (.34, .22):
                r.tube('brass', [(q * math.cos(t), q * math.sin(t), 0) for t in np.linspace(0, 2 * PI, 33)], .018, BRASS, 8)
        for s in (-1, 1):
            with r.at(s * 2.1):
                r.box('steel', -.36, .36, 0, .03, 0, 2.3, C('#a9acae'))
                r.box('steel', -.005, .005, .03, .032, 0, 2.3, IRON)
                r.box('steel', -.42, .42, 0, .05, 2.3, 2.38, C('#8f9294'))
                r.box('glow', -.05, .05, .05, .055, 2.32, 2.36, (1.6, .5, .1))
        with r.at(-.45, .72):
            person(r, 'stand', C('#23262e'), C('#23262e'), arms='table', long_hair=True)
        with r.at(.65, .72):
            person(r, 'stand', C('#2a2e38'), C('#23262e'), arms='down')
    with r.on('back', 0, 0, 1.1):
        r.box('marble', -1.55, 1.55, .08, .72, .10, 1.08, C('#f3efe6'))
        r.box('marble_dark', -1.5, 1.5, .1, .66, 0, .10, C('#3a3634'))
        r.box('emit', -1.5, 1.5, .70, .715, .085, .098, mul(SOFT, 26))
        r.box('marble', -1.62, 1.62, .0, .8, 1.08, 1.13, C('#faf7f0'))
        for x in (-.6, .5):
            with r.at(x, .2, .98, 180):
                monitor(r, 2, .46, 0, False)
        plant(r.at(1.25, .45, 1.13), .75, 'flowers', C('#2c2a28'))
    # speed gates and bench
    for x in (.95, 1.75):
        r.rbox('steel', x - .1, x + .1, 2.0, 3.2, 0, .98, .03, C('#b9bcbe'))
        r.box('glow', x - .03, x + .03, 1.998, 2.0, .80, .86, (.15, 1.6, .5))
    for a, b in ((1.05, 1.35), (1.36, 1.65)):
        r.quad('glass', [(a, 2.6, .25), (b, 2.6, .25), (b, 2.6, 1.15), (a, 2.6, 1.15)], (.88, .94, .93))
    with r.on('left', 1.55):
        r.rbox('leather', -1.05, 1.05, .08, .72, .22, .46, .05, C('#8a5a3c'), .02)
        for s in (-.8, .8):
            r.box('steel', s - .02, s + .02, .15, .65, 0, .22, STEEL)
        picture(r, 1.9, 1.25, 'abstract:0', C('#1d1a18'), 1.86, 'gloss', .02, 0, 0)
        r.light('SPOT', 0, 1.1, 3.25, 95, SOFT, .04, (0, 0, 1.8), 62)
        with r.at(.55, .4):
            person(r, 'sit', C('#5a5f68'), C('#23262e'), arms='down')
    with r.on('left', 3.5):
        plant(r.at(0, .5), 2.3, 'ficus', C('#d9d3c6'), .24)
    with r.on('right', .75):
        plant(r.at(0, .45), 2.0, 'palm', C('#d9d3c6'), .24)
    with r.on('right', 3.4):
        r.box('steel', -.9, .9, 0, .02, 1.3, 2.3, C('#2a2c2e'))
        r.quad('lit:slide', [(.86, .022, 1.33), (-.86, .022, 1.33), (-.86, .022, 2.27), (.86, .022, 2.27)], (.9, .95, 1.0))
    with ceiling(r):
        r.box('paint', -2.5, -2.1, 0, 5, -.12, 0, C('#efece4'))
        r.box('paint', 2.1, 2.5, 0, 5, -.12, 0, C('#efece4'))
        for s in (-1, 1):
            r.box('emit', s * 2.10, s * 2.08, .1, 4.9, -.05, -.03, mul(SOFT, 12))
        for k in range(3):
            y = .9 + k * 1.25
            r.box('gloss', -1.25, 1.25, y - .09, y + .09, -.02, 0, C('#cfccc4'))
            r.box('emit', -1.22, 1.22, y - .06, y + .06, -.024, -.021, mul(SOFT, 15))
        for x in (-2.28, 2.28):
            for y in (.6, 1.7, 2.8, 3.9):
                downlight(r, x, y, 9, SOFT, 60)


def hotel_lobby(r):
    r.shell(C('#d9c9a4'), C('#efeae0'), C('#efe6d0'), wm='damask_big', fm='checker_big', front='shop')
    trim = C('#efe6d0')
    r.mould([(.04, 0), (.04, .22), (.02, .25), (0, .26)], C('#5c2a18'), 'varnish')
    cornice(r, trim, 1.6)
    rail_mould(r, .98, trim)
    for w in ('left', 'right'):
        with r.on(w, 2.5):
            r.box('varnish', -2.5, 2.5, 0, .02, .26, .98, C('#6d3a20'))
    # coffer beams
    for x in (-1.25, 1.25):
        r.box('gloss', x - .11, x + .11, 0, 5, 3.22, 3.4, trim)
    for y in (.6, 3.4):
        r.box('gloss', -2.5, 2.5, y - .11, y + .11, 3.22, 3.4, trim)
    # reception
    with r.on('back', 0):
        r.box('varnish', -1.75, 1.75, 0, .08, 0, 2.75, C('#6d3a20'))
        r.box('varnish', -1.85, 1.85, 0, .22, 2.75, 2.92, C('#5c2a18'))
        for i in range(11):
            r.box('varnish', -1.65 + i * .3 - .012, -1.65 + i * .3 + .012, .08, .26, 1.35, 2.55, C('#8a4a28'))
        for j in range(6):
            z = 1.35 + j * .24
            r.box('varnish', -1.65, 1.35, .08, .26, z - .01, z + .01, C('#8a4a28'))
            if j < 5:
                for i in range(10):
                    if r.rng.random() < .55:
                        r.box('cloth', -1.62 + i * .3, -1.62 + i * .3 + r.u(.08, .24), .1, .22, z + .02, z + r.u(.05, .15), r.vary(C('#efe6d0'), .1))
                    r.ball('brass', -1.5 + i * .3, .265, z + .2, .014, BRASS, 7)
        r.box('emit', -1.7, 1.7, .24, .26, 2.72, 2.735, mul(WARM, 17))
        for x, lh in ((-.7, 0), (.55, 1)):
            with r.at(x, .55):
                person(r, 'stand', C('#23262e'), C('#1d1d20'), arms='table', long_hair=bool(lh))
        for s in (-1, 1):
            with r.at(s * 2.12):
                r.lathe('marble', 0, .22, [(.2, 0), (.2, .12), (.15, .18), (.14, 1.4), (.125, 2.75), (.15, 2.8), (.2, 2.95), (.2, 3.1)], C('#e9d9b8'), 26)
    with r.on('back', 0, 0, .95):
        counter(r, 3.0, .55, 1.08, C('#6d3a20'), 'varnish', C('#efeae0'), 'marble', 6, IRON, .07)
        r.box('gilt', -1.52, 1.52, .53, .545, .98, 1.02, GOLD)
        for x in (-1.2, 1.2):
            with r.at(x, .25, 1.08):
                table_lamp(r, .56, BRASS, C('#f3e0b8'), 17, WARM, 'stick')
        r.lathe('brass', .1, .4, [(.045, 0), (.04, .03), (0, .045)], BRASS, 14, 1.08)
    # round table with flowers under the chandelier
    with r.at(0, 2.25):
        r.lathe('varnish', 0, 0, [(.28, 0), (.22, .04), (.06, .10), (.08, .4), (.05, .62), (.18, .72)], C('#5c2a18'), 22)
        r.cyl('varnish', 0, 0, .72, .76, .52, C('#6d3a20'), 40)
        r.lathe('ceramic', 0, 0, [(.08, 0), (.06, .03), (.16, .2), (.14, .34), (.09, .40)], C('#3f5f86'), 22, .76)
        plant(r.at(0, 0, .98), .95, 'flowers', C('#3f5f86'), .11)
    for s, w in ((-1, 'left'), (1, 'right')):
        with r.on(w, 1.7):
            with r.at(-.62 * s, .62, 0, 25 * s):
                armchair(r, C('#8a2a24') if s < 0 else C('#3f5a4a'), 'velvet', True, .78, C('#c9a25a'))
            with r.at(.72 * s, .62, 0, -25 * s):
                armchair(r, C('#8a2a24') if s < 0 else C('#3f5a4a'), 'velvet', True, .78, C('#c9a25a'))
            with r.at(.05 * s, .35):
                table(r, .5, .42, .58, C('#5c2a18'), 'varnish', 'taper')
                with r.at(0, 0, .58):
                    table_lamp(r, .54, C('#c9c3b2'), C('#f3e0b8'), 17, WARM, 'jar')
            picture(r, 1.25, .92, 'landscape:%d' % (1 if s < 0 else 7), GOLD, 2.02, 'gilt', .10)
        with r.on(w, 3.5):
            mirror(r, .85, 1.35, 1.25, GOLD, .10, 'gilt', True)
        for y in (.55, 2.75):
            with r.on(w, y):
                sconce(r, 2.05, 13, WARM, C('#f3e0b8'), 2, GOLD)
    with r.on('left', 1.7):
        with r.at(.62, .72, 0, -25):
            person(r, 'sit', C('#4a4f58'), C('#23262e'), arms='down')
    rug_at(r, 'rug:0', -1.25, 1.25, .75, 3.75)
    with ceiling(r, 0, 2.0):
        chandelier(r, .95, .56, 12, 185, SOFT, GOLD, True, 2)
        with r.at(0, 0, -r.H):
            rose(r, 0, 0, .55, trim)


def theatre(r):
    red, gold = C('#7a1a1a'), C('#c9973f')
    r.shell(C('#83302a'), C('#66211f'), C('#e2cf9f'), wm='damask_big', fm='carpet', front='shop')
    r.mould([(.04, 0), (.04, .24), (.02, .27), (0, .28)], C('#4a1a12'), 'varnish')
    cornice(r, C('#dcc48a'), 1.7)
    for i in range(20):
        r.ball('gilt', -2.4 + i * .253, 4.84, 3.11, .035, gold, 8)
        for s in (-1, 1):
            r.ball('gilt', s * 2.34, .1 + i * .25, 3.11, .035, gold, 8)
    r.mould([(0, 1.0), (.03, 1.01), (.05, 1.06), (0, 1.08)], gold, 'gilt')
    # auditorium doors under a gilded arch, curtains drawn back
    with r.on('back', -.0):
        for s in (-1, 1):
            r.lathe('gilt', s * 1.28, .14, [(.17, 0), (.17, .1), (.12, .16), (.115, 1.2), (.105, 2.35), (.15, 2.42), (.19, 2.58), (.19, 2.64)], C('#d9c08a'), 22)
        r.box('gilt', -1.55, 1.55, 0, .28, 2.64, 2.78, gold)
        r.tube('gilt', [(1.18 * math.cos(t), .10, 2.76 + .42 * math.sin(t)) for t in np.linspace(0, PI, 21)], .04, gold, 8)
        for s in (-1, 1):
            r.box('varnish', s * .02, s * .82, .02, .07, 0, 2.3, C('#5a1c14'))
            with r.at(s * .42, .075, 1.55, 0, -90):
                r.lathe('emit', 0, 0, [(0, 0), (.15, 0)], mul(WARM, 1.6), 26)
                r.lathe('brass', 0, 0, [(.15, -.004), (.185, .012), (.19, -.01)], BRASS, 26)
            r.box('brass', s * .06, s * .13, .07, .085, .85, 1.35, BRASS)
            r.box('brass', s * .05, s * .79, .07, .078, .05, .28, BRASS)
            r.box('gilt', s * .82, s * .92, 0, .10, 0, 2.4, gold)
            P = [[(s * (.92 + .30 * t * (1 - .5 * math.exp(-((v - .60) / .16) ** 2))), .17 + .035 * math.sin(t * 30), 2.62 * (1 - v) + .02 * v) for v in np.linspace(0, 1, 12)] for t in np.linspace(0, 1, 30)]
            r.sheet('velvet', P, C('#7c2322'))
        r.box('gilt', -.92, .92, 0, .10, 2.3, 2.42, gold)
        for k in range(5):
            x = -.95 + k * .475
            P = [[(x + (.475 * t - .2375), .20 + .03 * math.sin(v * 9), 2.62 - .06 - (.16 + .24 * math.sin(PI * t)) * v) for v in np.linspace(0, 1, 7)] for t in np.linspace(0, 1, 9)]
            r.sheet('velvet', P, C('#7c2322'))
    # box office window on the left, posters in lit frames on the right
    with r.on('left', 3.3):
        r.box('varnish', -.85, .85, 0, .16, 0, 2.6, C('#5c2414'))
        r.box('gilt', -.92, .92, 0, .2, 2.6, 2.72, gold)
        r.quad('emit', [(.6, .165, 1.15), (-.6, .165, 1.15), (-.6, .165, 2.15), (.6, .165, 2.15)], mul(WARM, 1.05))
        r.quad('pic:poster:8', [(.3, .167, 1.55), (.05, .167, 1.55), (.05, .167, 1.9), (.3, .167, 1.9)], (.9, .9, .9))
        r.box('cloth', -.5, .1, .167, .17, 1.15, 1.34, C('#5c2414'))
        for k in range(9):
            r.tube('brass', [(-.56 + k * .14, .18, 1.15), (-.56 + k * .14, .18, 2.15)], .008, BRASS)
        r.box('marble', -.75, .75, .1, .42, 1.06, 1.11, C('#e6dcc6'))
        for q in ((-.66, .66, 1.11, 1.17), (-.66, .66, 2.13, 2.2), (-.66, -.6, 1.11, 2.2), (.6, .66, 1.11, 2.2)):
            r.box('brass', q[0], q[1], .16, .19, q[2], q[3], BRASS)
    with r.on('right', 2.5):
        for k in range(3):
            with r.at(-1.45 + k * 1.35):
                r.box('gilt', -.5, .5, 0, .06, 1.2, 2.62, gold)
                r.quad('lit:poster:%d' % (4 + k * 5), [(.44, .062, 1.26), (-.44, .062, 1.26), (-.44, .062, 2.56), (.44, .062, 2.56)], (.75, .68, .6))
                for q in range(7):
                    for zz in (1.23, 2.59):
                        r.ball('glow', -.45 + q * .15, .07, zz, .018, mul(WARM, 11), 7)
                r.light('AREA', 0, .3, 2.6, 5, WARM, .9, (0, .1, 1.2), sy=.05)
    for w, ys in (('left', (.75, 2.05)), ('right', (.35, 4.4))):
        for y in ys:
            with r.on(w, y):
                sconce(r, 2.1, 17, WARM, C('#f3dcae'), 3, GOLD)
    with r.on('left', 1.4):
        picture(r, .8, 1.0, 'portrait:4', GOLD, 1.86, 'gilt', .09)
        with r.at(0, .4):
            r.rbox('velvet', -.7, .7, -.26, .26, .26, .46, .06, C('#6e2420'), .02)
            for x in (-.6, .6):
                for y in (-.18, .18):
                    r.lathe('gilt', x, y, [(.02, 0), (.035, .12), (.025, .26)], gold, 10)
    # brass rails and rope posts lead to the doors
    for s in (-1, 1):
        pts = [(s * 1.0, y, 0) for y in (1.5, 2.6, 3.7)]
        for x, y, _ in pts:
            r.lathe('brass', x, y, [(.13, 0), (.13, .02), (.03, .04), (.022, .08), (.022, .92), (.045, .95), (.03, 1.01), (0, 1.04)], BRASS, 16)
        for a, b in zip(pts, pts[1:]):
            r.tube('velvet', [(a[0], a[1] + (b[1] - a[1]) * t, .92 - .2 * math.sin(PI * t)) for t in np.linspace(0, 1, 14)], .022, C('#9a1f1f'), 8)
    r.quad('carpet', [(-.85, 0, .004), (.85, 0, .004), (.85, 5, .004), (-.85, 5, .004)], C('#7c2422'))
    for s in (-1, 1):
        r.quad('fabric', [(s * .85, 0, .006), (s * .80, 0, .006), (s * .80, 5, .006), (s * .85, 5, .006)], gold)
    for x, y, a, t, lh in ((-.35, 3.9, 10, C('#23262e'), 0), (.2, 3.95, -12, C('#4a1f2f'), 1), (1.55, 3.6, 220, C('#6a5a48'), 0)):
        with r.at(x, y, 0, a):
            person(r, 'stand', t, C('#1d1d22'), arms='down', long_hair=bool(lh))
    with ceiling(r, 0, 2.2):
        chandelier(r, .85, .60, 14, 190, WARM, GOLD, True, 2)
    r.lathe('gilt', 0, 2.2, [(.85, 0), (.8, -.03), (.7, -.035), (.62, -.01), (.3, -.02), (.2, -.05), (0, -.06)], C('#d9b86a'), 40, 3.4)


def shop_empty(r):
    r.shell(C('#b9b4a8'), C('#8f8778'), C('#c9c6bc'), fm='boards_worn', wm='plaster', front='shop')
    # pale ghosts of the old shelving and torn paper
    for w in ('left', 'right', 'back'):
        with r.on(w, 0 if w == 'back' else 2.5):
            a = -2.3
            while a < 1.5:
                b, z0, z1 = a + r.u(.7, 1.5), r.u(.2, .7), r.u(1.7, 2.5)
                r.quad('plaster', [(b, .003, z0), (a, .003, z0), (a, .003, z1), (b, .003, z1)], r.vary(C('#c1bcaf'), .05))
                for z in np.arange(z0 + .2, z1, r.u(.33, .5)):
                    if r.rng.random() < .7:
                        for x in (a + .06, b - .06):
                            r.ball('plaster', x, 0, z, .018, C('#5f5b50'), 7, 1., .1)
                        if r.rng.random() < .3:
                            r.quad('plaster', [(b, .004, z), (a, .004, z), (a, .004, z + .02), (b, .004, z + .02)], C('#a29d90'))
                a = b + r.u(.05, .5)
            for k in range(7):
                x, z = r.u(-2.3, 2.3), r.u(.5, 2.8)
                r.ball('plaster', x, 0, z, r.u(.02, .07), C('#e6e2d6'), 8, r.u(.5, 1.4), .03)
    with r.on('back', 1.3):
        door(r, .85, 2.05, C('#8a8678'), 4, STEEL)
    with r.on('back', -.7):
        r.box('gloss', -.75, .75, 0, .5, 0, .95, C('#a39c8c'))
        r.box('wood', -.8, .8, 0, .56, .95, 1.0, C('#8a6a48'))
        with r.at(.4, .3, 1.0):
            stack(r, C('#d9d2c0'), 4, .22, .3, .05)
    with r.on('left', 3.2):        # step ladder
        with r.at(0, .7, 0, 25):
            for s in (-1, 1):
                r.tube('steel', [(s * .24, .28, 0), (s * .17, 0, 1.75)], .018, STEEL, 6)
                r.tube('steel', [(s * .24, -.32, 0), (s * .17, -.02, 1.75)], .014, STEEL, 6)
            for k in range(6):
                t = (k + 1) / 7
                r.box('steel', -.24 + .07 * t, .24 - .07 * t, .28 - .28 * t - .05, .28 - .28 * t + .04, 1.75 * t - .012, 1.75 * t + .012, STEEL)
    for x, y, h, c in ((-1.55, 2.2, .24, '#d9d5c8'), (-1.25, 2.35, .24, '#c9c4b6'), (-1.5, 2.5, .17, '#6a7a86')):
        r.lathe('gloss', x, y, [(0, 0), (.1, 0), (.1, h), (.085, h), (.08, h - .02), (0, h - .02)], C(c), 16)
    r.box('cloth', -1.85, -.9, 1.9, 2.8, 0, .006, C('#b9b3a4'))
    for k in range(9):                 # post behind the door
        with r.at(.9 + r.u(-.5, .5), .45 + r.u(-.25, .3), .003 * k, r.u(0, 180)):
            r.box('cloth', -.11, .11, -.16, .16, 0, .003, r.vary(r.pick([C('#e9e4d6'), C('#d9d2bc'), C('#c23a2a'), C('#e6c84a'), C('#e9e4d6')]), .1))
    for k in range(3):
        with r.at(1.5 + r.u(-.3, .4), 3.6 + r.u(-.3, .3), 0, r.u(0, 40)):
            r.box('cloth', -.25, .25, -.2, .2, 0, r.u(.28, .45), r.vary(C('#a8845a'), .1))
    for x, y in ((-.7, 1.4), (.8, 2.9), (0, 3.6)):     # cut cables where fittings were
        z = r.u(2.7, 3.0)
        r.tube('plastic', [(x, y, 3.4), (x + .02, y, z + .2), (x - .02, y + .02, z)], .006, C('#e6e2d6'), 5)
        r.cyl('gloss', x, y, 3.375, 3.4, .06, C('#d9d6cc'), 14)
    for i in range(3):
        r.box('gloss', -1.8 + i * 1.7, -.6 + i * 1.7, 1.9, 1.96, 3.35, 3.4, C('#a9a69c'))
    with r.on('back', .35, 2.72):      # the one light left on
        r.box('gloss', -.17, .17, 0, .07, -.06, .07, WHITE)
        r.box('glow', -.15, .15, .07, .075, -.045, .05, mul((.92, 1., .90), 7))
        r.light('AREA', 0, .10, 0, 17, (.88, 1., .90), .3, (0, 1.6, -1.6), sy=.1)
    r.light('AREA', 0, .1, 2.6, 2.4, (1., .72, .42), 3.6, (0, 3., .3), sy=1.2)     # street lamp through the glass
