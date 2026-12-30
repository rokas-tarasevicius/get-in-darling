"""One of everything in the kit, to look at and copy from:  node tools/assets/landmarks/make.mjs kit-gallery
It is not a landmark, so its files go to /tmp/get-in-darling-landmarks/out."""
from lib import *

site = Site('kit-gallery', 'Kit gallery', e=529925, n=180020, radius=60)    # the gravel of Horse Guards Parade, which is flat
FOOT = site.lowest(rect(60, 60, 0, -30)) - 1.5                           # every wall starts well below the lowest ground under it


def build(k):
    stone = 'stone-portland'
    with k.label('columns'):
        for i, (order, flutes) in enumerate((('doric', 20), ('ionic', 24), ('corinthian', 24), ('corinthian', 0))):
            k.column(stone, 8, .42, x=-24 + i * 2.6, y=-14, order=order, flutes=flutes)
        k.column(stone, 8, .4, x=-13, y=-14, order='corinthian', square=True)
        k.entablature(stone, [(-25, -14.4), (-12.4, -14.4), (-12.4, -13.6), (-25, -13.6)], 8, 1.9, .8)
        k.box(stone, (-25.2, -12.2), (-14.6, -13.4), (FOOT, 0), bevel=.03)
        k.box(stone, (-24.95, -12.45), (-14.2, -13.8), (7.98, 9.95))    # mouldings are only skins: they need a core behind them
        with k.at(-18.7, -14.4, 0):
            k.pediment(stone, 12.6, 2.6, 9.9, .7, .5); k.extrude(stone, [(-6.3, 9.9), (6.3, 9.9), (0, 12.5)], (.3, .8), skip='front')
            for s in (1, -1): k.quad('lead', *[(s * x, a, b) for x, a, b in ((7.1, -.1, 9.86), (7.1, .8, 9.86), (0, .8, 12.79), (0, -.1, 12.79))][::s])
    with k.label('windows'), k.at(-8, -14):
        heads = [Window(1.5, 1, 1.1, 2.2, bars=(2, 4), sill=.09, tint='#f2efe6', frame='paint'), Window(4.5, 1, 1.2, 2.4, 'segment', bars=(2, 4), keystone=.3, surround=.16, trim='stucco'),
                 Window(7.5, 1, 1.4, 2.8, 'round', bars=(2, 4), surround=.2, hood=.14, trim=stone), Window(10.5, 1, 1.4, 3, 'pointed', cusps=1, bars=(1, 1), hood=.14, trim=stone),
                 Window(13.5, 1, 1.4, 2.7, 'tudor', bars=(2, 3), hood=.14, trim=stone), Window(16.5, 1, 1.4, 3.1, 'ogee', bars=(2, 3), hood=.14, trim=stone), Window(19.5, 0, 1.4, 3.2, 'round', fill=None, reveal=.4)]
        k.wall('brick-stock', (21, 5), heads); k.box('brick-stock', (0, 21), (.4, 1), (0, 5)); k.box('brick-stock', (0, 21), (0, 1), (FOOT, 0), skip='top')
        k.quad('brick-stock', (0, 1, 0), (0, 0, 0), (0, 0, 5), (0, 1, 5)); k.quad('brick-stock', (21, 0, 0), (21, 1, 0), (21, 1, 5), (21, 0, 5))
        k.balustrade(stone, [(0, .5), (21, .5)], 5, closed=False)
        k.text('gilt', 'GET IN, DARLING', 10.5, 3.95, .5)
    with k.label('block'), k.at(-24, 0):
        ring = [(0, 0), (16, 0), (16, 7), (9, 7), (9, 14), (0, 14)]
        k.facades('brick-red', ring, (FOOT, 9.3), 2.4, [Window(0, 1, 1.05, 2, sill=.08, trim=stone), Window(0, 4.4, 1.05, 1.9, 'segment', sill=.08, trim=stone), Window(0, 7.2, 1.05, 1.3, sill=.08, trim=stone)])
        k.moulding(stone, ring, 8.8, .5, .4); k.moulding(stone, ring, 3.6, .22, .1, 'string')
        k.roof(offset(ring, .3), 9.25, [('slate', 1.0, 70), ('lead', None, 14)], rolls='lead')
        k.dormer('paint', 'lead', 1.2, 1.5, 1.4, x=5, y=-.12, z=9.7); k.chimney('brick-red', 1.8, .7, 3, x=1.4, y=7, z=9.5)
        k.box('stone-granite', (-1.1, 17.1), (-1.6, -1.4), (FOOT, .05), bevel=.02); k.railing('iron-black', [(-1, -1.5), (17, -1.5)], .05)
    with k.label('roofs'):
        shapes = {'L': [(0, 0), (8, 0), (8, 3), (4, 3), (4, 9), (0, 9)], 'T': [(0, 0), (9, 0), (9, 3), (6, 3), (6, 8), (3, 8), (3, 3), (0, 3)], 'U': [(0, 0), (10, 0), (10, 8), (7, 8), (7, 3), (3, 3), (3, 8), (0, 8)], 'gable': [(0, 0), (5, 0), (5, 8), (0, 8)],
                  'odd': [(0, 0), (6, -1), (8, 4), (5, 8), (1, 6)]}
        for i, (n, s) in enumerate(shapes.items()):
            with k.at(-24 + i * 11.5, 18): k.prism('stucco', s, (FOOT, 3), skip='top bottom'); k.roof(s, 3, [('tile-red' if i % 2 else 'slate', None, 42)], gables=(0, 2) if n == 'gable' else (), gable='stucco', rolls='lead')
    with k.label('domes'):
        with k.at(3, 6): k.lathe(stone, [(4.4, FOOT), (4.4, 3), (4.6, 3.1), (4.6, 3.4), (4.2, 3.5)]); k.dome('lead', 4.2, 4.6, z=3.5, ribs=16, rib_mat='lead'); k.lathe(stone, [(.8, 7.9), (.8, 9.6), (1, 9.7), (1, 9.9)]); k.dome('gilt', .9, 1, z=9.9); k.ball('gilt', .3, z=11.1)
        with k.at(13, 6): k.box(stone, (-1.6, 1.6), (-1.6, 1.6), (FOOT, 8), bevel=.04); k.spire('lead', 1.6, 9, z=8, sides=8, curve=.35, crockets='gilt')
        for x in (-1.3, 1.3): k.pinnacle(stone, .5, 3, 13 + x, 4.7, 8)
    with k.label('glass'), k.at(18, 2):
        k.curtain([(0, 0, 0), (9, 0, 0), (8, 1.5, 16), (1, 1.5, 16)], 6, 4, spandrel=.7, solid='aluminium'); k.curtain([(9, 0, 0), (9, 8, 0), (8, 6.5, 16), (8, 1.5, 16)], 5, 4)
        k.curtain([(9, 8, 0), (0, 8, 0), (1, 6.5, 16), (8, 6.5, 16)], 6, 4); k.curtain([(0, 8, 0), (0, 0, 0), (1, 1.5, 16), (1, 6.5, 16)], 5, 4); k.quad('concrete', (1, 1.5, 16), (8, 1.5, 16), (8, 6.5, 16), (1, 6.5, 16))
        k.prism('concrete', [(0, 0), (9, 0), (9, 8), (0, 8)], (FOOT, 0), skip='top')
    with k.label('clock'), k.at(18, -14):
        k.box(stone, (-2, 2), (0, 4), (FOOT, 8), bevel=.05)
        with k.at(0, 0, 5.5):
            k.plate('clock-face', circle(1.4, k.round(1.4)), y=-max(.05, k.air)); k.trim('gilt', circle(1.4, k.round(1.4)), [(0, .05), (0, .16), (.12, .16), (.2, 0)], closed=True)
            for i, t in enumerate('XII I II III IV V VI VII VIII IX X XI'.split()):
                with k.at(1.12 * sin(i * pi / 6), 0, 1.12 * cos(i * pi / 6), roll=i * 30): k.numeral('iron-black', t, .32, y=-.05)
            k.hands('g', .8, 1.2, y=-.1)
    k.steps('stone-granite', 6, 5, x=26, y=-10, z=.75); k.box('stone-granite', (23, 29), (-10, -8), (FOOT, .75), bevel=.02)
    k.flood(-18, -20, .3, (-18, -14, 6)); k.flood(3, -4, .3, (3, 6, 6), 4000, 9000)


export(site, build)
