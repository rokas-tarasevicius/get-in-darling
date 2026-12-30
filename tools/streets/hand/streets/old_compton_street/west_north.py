"""Old Compton Street, north side, Wardour Street to Dean Street, off panoramas of June 2026.
HEIGHTS_DONE: dormers, ridges and canopies were put right by hand here, before `true_heights` did it."""
from short import *

HEIGHTS_DONE = ('roof', 'canopy')
# 1 corner of Wardour Street: bagel bar under a stone building
corner = front(157779542, [1], 3.0, [dict(x0=0, x1=3.0, top=13.0, wall=W('portland-stone', '#cbc9bd', .5), style='edwardian-baroque',
  storeys=[
    S(3.9, 7.0, [w('sash', 1.35, .8, 4.2, 5.75, [1, 2], frame='#3e4a50')]),
    S(7.0, 9.6, [w('sash', 1.4, .75, 7.65, 9.05, [1, 2], frame='#3e4a50', around=A('plain', '#d3d1c6'))]),
    S(9.6, 12.4, [w('sash', 1.45, .75, 10.05, 11.75, [1, 2], frame='#3e4a50', around=A('plain', '#d3d1c6'))])],
  ground=dict(top=3.85, wall=W('render', '#c9ccca', .3), shops=[dict(x0=0, x1=1.95, name='Bagel Bar', kind='takeaway', frame='#1b1c1e', frameMaterial='metal', glass='full', bars=[], stall=dict(h=.25, colour='#1b1c1e'),
      doors=[dict(x=.45, w=.8, h=2.2, colour='#1b1c1e', kind='glass')], fascia=F(2.75, 3.6, '#1a1b1d', [L('BAGEL BAR', .35, 1.6, 2.98, 3.3, '#f2f2ee', 'raised', 'sans', 'bold', caps=True, lit=True)], 'metal'),
      awning=dict(x0=.55, x1=1.95, y=2.72, out=.8, drop=.45, edge=.18, colour='#1f2022', stripe='#e8e8e4'), signs=[L('fresh', 1.15, 1.7, 1.45, 1.75, '#ffb02a', 'neon', 'script')])]),
  bands=[B('string', 3.85, .14, .06, '#c4c2b6'), B('string', 6.0, .16, .1, '#cfcdc2'), B('dentil', 6.5, .8, .45, '#c6c4b8'), B('string', 12.55, .16, .12, '#bdbbae')],
  uprights=[U('pilaster', .28, .5, 3.95, 6.0, '#cfcdc2'), U('pilaster', 2.55, .6, 3.95, 6.0, '#cfcdc2')],
  things=[T('blade', 2.4, 3.05, .62, .7, .75, '#f2f2ee', text='B', ink='#141414', lit=True), T('screen', 2.45, 1.15, .5, .85, .05, '#2a2c2e', text='BAGELS', ink='#f2efe6')])])

# 2 no. 76: red brick and stone, a big arch over three storeys of windows
sash = lambda x, y0, y1, k='keystone': w('sash', x, .8, y0, y1, [1, 2], frame='#eceae2', around=A(k, '#e7e1d2') if k else None)
wide = lambda y0, y1, head=None: [w('casement', 3.62, .85, y0, y1, [1, 1], frame='#efece4', head=None), w('casement', 5.05, 1.75, y0, y1, [2, 1], frame='#efece4'), w('casement', 6.48, .85, y0, y1, [1, 1], frame='#efece4')]
arch = front(157779579, [6], 10.7, [dict(x0=0, x1=10.7, top=15.4, wall=W('red-brick', '#94604b', .35, ('portland-stone', '#e2dccd')), style='edwardian-baroque',
  storeys=[
    S(4.2, 7.05, [sash(1.5, 4.6, 6.0), *wide(4.6, 5.95), sash(8.85, 4.6, 6.0)]),
    S(7.05, 9.9, [sash(1.5, 7.25, 8.75), *wide(7.25, 8.7), sash(8.85, 7.25, 8.75)]),
    S(9.9, 12.4, [sash(1.55, 10.1, 11.5), *wide(10.15, 11.75), sash(8.9, 10.1, 11.5)]),
    S(12.4, 15.0, [w('sash', x, .72, 13.0, 14.25, [1, 2], frame='#eceae2') for x in (1.55, 3.7, 5.2, 6.7, 9.0)])],
  ground=dict(top=4.1, wall=W('render', '#dcd8cd', .3), openings=[w('door', 1.5, 1.1, .1, 2.65, None, colour='#4a4d4e', frame='#5d605f'), w('passage', 8.95, 1.75, .02, 2.85)],
    shops=[dict(x0=2.75, x1=7.35, name="Gerry's Wines & Spirits", kind='offlicence', frame='#dcd8cd', frameMaterial='stone', glass='full', bars=[5.05], stall=dict(h=.35, colour='#c9c5ba'), inside=dict(colour='#fff0cf', bright=.9),
      awning=dict(x0=1.9, x1=4.8, y=3.72, out=.75, drop=.62, edge=.16, colour='#cf8a52', signs=[L('HORSE HOME', 2.05, 2.9, 3.22, 3.36, '#7a4a3a', 'painted', 'hand', caps=True)]))]),
  bands=[B('cornice', 3.85, .32, .28, '#ddd8cb'), B('frieze', 6.05, 1.0, .03, '#ece7da', 3.18, 6.93), B('frieze', 8.8, 1.2, .03, '#ece7da', 3.18, 6.93), B('string', 8.95, .22, .13, '#e6e0d1', 0, 3.0), B('string', 8.95, .22, .13, '#e6e0d1', 7.1, 10.7),
    B('frieze', 11.85, .35, .05, '#8a4a38', 3.1, 7.0), B('cornice', 12.2, .75, .5, '#c9b7a0'), B('cornice', 14.95, .4, .3, '#b99a80')],
  uprights=[U('pier', .42, .72, 4.2, 12.1), U('pier', 2.45, .8, 4.2, 12.1), U('pier', 7.7, 1.0, 4.2, 12.1), U('pier', 10.2, .85, 4.2, 12.1)] + [U('quoins', x, .8, 11.4, 12.15, '#dccfbb') for x in (.42, 2.45, 7.7, 10.2)],
  things=[T('mural', 7.65, 3.0, 5.6, .72, .72, '#cf8a52', text='HORSE HOME', ink='#7a4a3a'), T('plaque', 1.5, 3.32, .44, .34, .02, '#dcd8cd', text='76', ink='#6b665c')])])

# 3 brown brick between the wars, grey window surrounds
def cas(x, y0, y1): return w('casement', x, 1.16, y0, y1, [2, 1], frame='#e6e8e6', around=A('plain', '#8f9aa6'))
kissaten = front(157779699, [3], 5.5, [dict(x0=0, x1=5.5, top=15.0, wall=W('red-brick', '#7d5a4d', .3), style='interwar-stone',
  storeys=[S(3.4, 6.4, [cas(1.05, 4.3, 5.7), cas(3.8, 4.3, 5.75)]), S(6.4, 9.25, [cas(1.1, 7.15, 8.55), cas(3.9, 7.2, 8.6)]), S(9.25, 12.1, [cas(1.2, 10.0, 11.45), cas(4.0, 10.1, 11.6)]), S(12.1, 14.7, [cas(1.25, 12.85, 14.25), cas(4.1, 12.95, 14.4)])],
  ground=dict(top=3.4, wall=W('render', '#1e1f21', .2), openings=[w('door', 4.35, .95, .05, 2.6, None, colour='#3d4247', frame='#26282a')],
    shops=[dict(x0=.05, x1=3.75, name='Kissaten', kind='cafe', frame='#1c1d1f', frameMaterial='metal', glass='full', bars=[1.75], stall=dict(h=.18, colour='#1c1d1f'), doors=[dict(x=2.45, w=1.2, h=2.35, kind='glass', colour='#1c1d1f')], inside=dict(colour='#ffe9c4', bright=.9),
      fascia=F(2.5, 3.3, '#1d1e20', [L('KISSATEN', .32, .95, 2.86, 2.97, '#e9e9e6', 'raised', 'sans', 'light', caps=True, lit=True), L('FUYU', 2.3, 2.68, 2.86, 2.97, '#e9e9e6', 'raised', 'sans', 'light', caps=True, lit=True)], 'metal'))]),
  bands=[B('string', 3.3, .12, .08, '#232426')], uprights=[U('pipe', .12, .1, 3.5, 14.6, '#2b2f33')], things=[T('vent', 5.0, 5.85, .3, .3), T('vent', 5.0, 8.9, .3, .3)])])

# 4 green slate, three ribbons of windows
rib = lambda y0, y1: w('strip', 2.6, 3.6, y0, y1, [3, 2], frame='#e6e8e6')
thai = front(157779549, [5], 5.15, [dict(x0=0, x1=5.15, top=11.6, wall=W('cladding', '#7f8c88', .25), style='modern-brick',
  storeys=[S(3.4, 6.2, [rib(3.65, 5.0)]), S(6.2, 9.0, [rib(6.45, 7.85)]), S(9.0, 11.3, [rib(9.2, 10.65)])],
  ground=dict(top=3.35, wall=W('render', '#26407a', .2), openings=[w('door', 4.05, .85, .05, 2.2, None, colour='#dfe0de', frame='#dfe0de')],
    shops=[dict(x0=.05, x1=3.55, name='The Great Thai Kitchen', kind='restaurant', frame='#26407a', frameMaterial='timber', glass='full', bars=[], stall=dict(h=.55, colour='#a9b7a4'), doors=[dict(x=2.8, w=.85, h=2.25, kind='glass', colour='#e6e7e5')], inside=dict(colour='#ffd9a0', bright=.8))]),
  bands=[B('frieze', 2.3, 1.0, .1, '#e6e7e6')],
  things=[T('plaque', .72, 2.45, .6, .64, .03, '#1e2a5c', text='Great\nTHAI\nKitchen', ink='#f1f1f1'), T('mural', 3.45, 2.42, 1.9, .34, .13, '#1e2a5c', text='Thailand Street Food', ink='#f4f4f4'), T('blade', 5.05, 2.5, .62, .7, .75, '#1e2a5c', text='Great\nTHAI', ink='#f1f1f1')])])

# 5 stock brick house over a red tea shop
def gs(x, y0, y1): return w('sash', x, .82, y0, y1, [2, 2], frame='#e8e8e2', around=A('brick-arch', '#a9563d'))
chatra = front(157779655, [2], 4.4, [dict(x0=0, x1=4.4, top=11.9, wall=W('stock-brick', '#7d7060', .55), style='georgian-brick',
  storeys=[S(3.3, 5.95, [gs(.85, 3.55, 5.15), gs(2.85, 3.55, 5.15)]), S(5.95, 8.6, [gs(.92, 6.4, 7.9), gs(2.95, 6.4, 7.95)]), S(8.6, 11.0, [gs(1.0, 9.0, 10.2), gs(3.05, 9.05, 10.3)])],
  ground=dict(top=3.25, wall=W('timber', '#d5381f', .2), shops=[dict(x0=0, x1=4.4, name='ChaTraMue', kind='cafe', frame='#d5381f', frameMaterial='timber', glass='bays', bars=[1.55, 2.95], stall=dict(h=.75, colour='#d5381f'),
      doors=[dict(x=.48, w=.85, h=2.2, kind='timber', colour='#cf351d'), dict(x=2.28, w=.95, h=2.25, kind='glass', colour='#d5381f')], inside=dict(colour='#ffdba6', bright=1),
      fascia=F(2.4, 3.15, '#8c1c18', [L('ChaTraMue', 1.6, 2.68, 2.7, 2.98, '#f2e6c8', 'raised', 'serif', 'bold', lit=True), L('Brand', 2.4, 2.66, 2.58, 2.66, '#f2e6c8', 'painted', 'serif')]))]),
  things=[T('alarm', .2, 3.5, .24, .22, colour='#efefec'), T('cable', 2.2, 3.36, 4.3, .02), T('cable', 1.9, 3.4, .02, 8.3)])])

# 6 white painted front over a turquoise shop
def wh(x, y0, y1, ww=.8): return w('sash', x, ww, y0, y1, [2, 2], head='segment', frame='#dfe3e2')
runway = front(157779646, [11], 4.95, [dict(x0=0, x1=4.95, top=12.1, wall=W('painted-brick', '#e6e9e8', .25), style='georgian-brick',
  storeys=[S(3.9, 6.3, [wh(1.55, 4.0, 5.5), wh(3.6, 4.0, 5.5, .85)]), S(6.3, 9.0, [wh(1.58, 6.65, 8.2), wh(3.65, 6.7, 8.3, .85)]), S(9.0, 11.5, [wh(1.62, 9.3, 10.65), wh(3.72, 9.4, 10.8, .85)])],
  ground=dict(top=3.85, wall=W('render', '#8d8f8e', .3), shops=[dict(x0=.42, x1=4.4, name='Runway East', kind='office', frame='#3a3e41', frameMaterial='metal', glass='full', bars=[], stall=dict(h=.22, colour='#3a3e41'), doors=[dict(x=3.85, w=.8, h=2.35, kind='glass', colour='#3a3e41')], inside=dict(colour='#fff4e0', bright=.6),
      fascia=F(2.85, 3.78, '#2bb7b2', [L('RUNWAY', 1.38, 2.62, 2.96, 3.44, '#1c2122', 'painted', 'condensed', 'black', caps=True), L('EAST', 3.62, 4.3, 2.96, 3.44, '#1c2122', 'painted', 'condensed', 'black', caps=True)], 'metal'))]),
  uprights=[U('pipe', 4.72, .1, 4.1, 11.7, '#e4e6e5')], things=[T('mural', 3.1, 2.95, .95, .5, .125, '#1c2122', text='Soho', ink='#cfe9e7'), T('cable', 2.6, 3.92, 4.8, .02), T('camera', .3, 2.95, .1, .1), T('alarm', 4.62, 1.35, .1, .16, colour='#3a3a3a'), T('mural', 4.45, 4.2, .3, .24, .03, '#c9a98a'), T('blade', .05, 3.3, .62, .62, .7, '#2bb7b2', text='RUNWAY\nEAST', ink='#1c2122')])])

# 7 no. 64
def w3(y0, y1): return w('casement', 2.4, 2.15, y0, y1, [3, 1], frame='#e8e8e3')
sixty4 = front(157779538, [2], 4.4, [dict(x0=0, x1=4.4, top=11.7, wall=W('stock-brick', '#8b7461', .4), style='interwar-stone',
  storeys=[S(3.8, 6.3, [w3(3.9, 5.35)]), S(6.3, 8.9, [w3(6.55, 8.0)]), S(8.9, 11.2, [w3(9.2, 10.4)])],
  ground=dict(top=3.8, wall=W('timber', '#7e1d1d', .2), shops=[dict(x0=0, x1=4.4, name='64 Old Compton Street', kind='restaurant', frame='#7e1d1d', frameMaterial='timber', glass='open', stall=dict(h=.1, colour='#5c1517'), doors=[dict(x=3.6, w=.85, h=2.2, kind='glass', colour='#5c1517')], inside=dict(colour='#ffb873', bright=.8), outside=['tables'],
      fascia=F(2.75, 3.78, '#97302c', [L('64', .4, 1.1, 3.02, 3.6, '#f3cf7a', 'neon', 'script'), L('OLD COMPTON STREET', .37, 1.1, 2.9, 2.98, '#e7cf94', 'raised', 'serif', caps=True, lit=True), L('ITALIAN RESTAURANT & BAR', 3.0, 4.32, 2.82, 2.93, '#3a0f10', 'painted', 'serif', caps=True)]),
      awning=dict(x0=-.1, x1=4.5, y=2.68, out=1.25, drop=.5, edge=.16, colour='#2f55b4'))]),
  things=[T('lamp', .55, 3.72, .16, .22, .45, '#b08a3e'), T('lamp', 2.4, 3.72, .16, .22, .45, '#b08a3e'), T('lamp', 4.15, 3.72, .16, .22, .45, '#b08a3e'), T('floodlight', .7, 4.15, .46, .56), T('floodlight', 4.05, 4.1, .46, .56), T('menu', 4.12, 1.25, .28, .5, lit=True), T('cable', 1.0, 4.0, .02, 6.4), T('cable', 1.15, 4.0, .02, 4.2), T('cable', 2.2, 3.86, 4.2, .02), T('blade', 4.3, 2.95, .6, .42, .72, '#97302c', text='64', ink='#f3cf7a')])])

# 8 Balans No. 60
def bw(x, y0, y1): return w('casement', x, 2.15, y0, y1, [2, 2], frame='#eceeed')
def sp(x, y0, y1): return w('louvre', x, 2.15, y0, y1, None, colour='#7f8a92')
cx = (2.48, 5.1, 7.8)
balans = front(157779602, [9], 9.4, [dict(x0=0, x1=9.4, top=12.6, wall=W('concrete', '#d3d0c8', .3), style='postwar-office',
  storeys=[S(4.1, 6.4, [bw(x, 4.5, 6.0) for x in cx] + [sp(x, 4.12, 4.46) for x in cx]), S(6.4, 9.1, [bw(x, 7.22, 8.78) for x in cx] + [sp(x, 6.5, 7.18) for x in cx]), S(9.1, 12.0, [bw(x, 10.0, 11.55) for x in cx] + [sp(x, 9.25, 9.95) for x in cx])],
  ground=dict(top=4.08, wall=W('render', '#45494d', .25), openings=[w('door', 6.45, .85, .08, 2.1, None, colour='#4a4f53', frame='#3b3f42'), w('door', 8.2, .85, .08, 2.1, None, colour='#4a4f53', frame='#3b3f42')],
    shops=[dict(x0=.1, x1=5.75, name='Balans No. 60', kind='restaurant', frame='#3c4043', frameMaterial='timber', glass='open', stall=dict(h=.35, colour='#3c4043'), bars=[], doors=[dict(x=3.75, w=.95, h=2.3, kind='glass', colour='#34383b')], inside=dict(colour='#ffc386', bright=.8), outside=['tables'],
      fascia=F(3.12, 4.05, '#565c61', [L('BALANS No.60', .48, 3.62, 3.5, 3.92, '#e8654c', 'raised', 'hand', 'bold', lit=True)]), awning=dict(x0=-1.1, x1=2.45, y=3.08, out=1.3, drop=.42, edge=.24, colour='#43484c', signs=[L('HAVEN FOR THE CONVIVIAL', -.35, 1.6, 2.5, 2.62, '#d8c9ae', 'painted', 'condensed', caps=True)]))]),
  bands=[B('frieze', 3.12, .93, .12, '#565c61', 5.75, 9.4)],
  things=[T('canopy', 4.55, 2.6, 2.9, .34, 1.25, '#43484c', text='ALL DAY ALL NIGHT', ink='#d8c9ae'), T('bulbs', 4.75, 4.02, 9.2, .1), T('bulbs', 4.75, 3.16, 9.2, .1), T('lamp', .75, 4.02, .16, .2, .42, '#b08a3e'), T('lamp', 2.1, 4.02, .16, .2, .42, '#b08a3e'), T('lamp', 3.5, 4.02, .16, .2, .42, '#b08a3e'), T('menu', 3.0, 1.3, .32, .5), T('camera', 5.95, 2.3, .1, .1), T('alarm', 7.35, 1.35, .14, .3, colour='#5b6064'), T('cable', 6.6, 4.2, .02, 5.5)])])

# 9 L'ETO: a white frame round a steel and glass wall
g7 = lambda y0, y1: w('curtain-wall', 5.2, 8.75, y0, y1, [7, 1], frame='#5d6b75')
leto = front(566772376, [1], 10.7, [dict(x0=0, x1=10.7, top=13.2, wall=W('render', '#dcd9d1', .25), style='postwar-office',
  storeys=[S(3.6, 6.0, [g7(4.3, 5.92)]), S(6.0, 9.6, [g7(7.22, 8.9)]), S(9.6, 13.0, [w('strip', 5.35, 8.75, 10.25, 12.0, [7, 1], frame='#5d6b75')])],
  ground=dict(top=3.6, wall=W('render', '#3d4144', .2), shops=[
    dict(x0=.75, x1=2.25, name='', kind='empty', frame='#c58d88', frameMaterial='timber', glass='full', stall=dict(h=.7, colour='#c58d88'), doors=[], fascia=F(2.7, 3.55, '#3f4346', [], 'metal')),
    dict(x0=2.3, x1=10.65, name="L'ETO", kind='cafe', frame='#e8c92c', frameMaterial='timber', glass='full', bars=[], stall=dict(h=1.2, colour='#e3c430'), doors=[dict(x=8.65, w=.95, h=2.35, kind='glass', colour='#c9ccca')], inside=dict(colour='#ffd59b', bright=1),
      fascia=F(2.68, 3.58, '#ecca2a', [L("L'ETO", 3.65, 4.88, 2.94, 3.2, '#2a2a24', 'raised', 'sans', 'light', caps=True), L('COMPTON EDITION', 3.65, 4.88, 2.79, 2.88, '#2a2a24', 'painted', 'hand', caps=True)], 'metal'),
      signs=[L("L'ETO", 4.72, 5.45, 1.98, 2.18, '#48c8ff', 'neon', 'sans', caps=True), L('LUNCH\nDINNER\nCOCKTAILS\nCAKES', 2.52, 3.05, 1.45, 2.0, '#5d5524', 'painted', 'hand', caps=True), L('LUNCH\nDINNER\nCOCKTAILS\nCAKES', 9.8, 10.35, 1.25, 1.8, '#5d5524', 'painted', 'hand', caps=True)])]),
  bands=[B('frieze', 5.95, 1.25, -.02, '#7b8b97', .85, 9.55), B('string', 3.6, .6, .04, '#cfccc4', .7, 9.7), B('string', 9.0, .16, .1, '#8b8c88', .7, 9.75)], uprights=[U('fin', .8, .1, 4.2, 9.1, '#7f8586'), U('fin', 9.6, .1, 4.2, 9.1, '#7f8586')],
  things=[T('alarm', 9.95, 5.35, .24, .34, colour='#e9e9e6')])])
# the big window is one pane of steel from the first floor to the second: what lies between is grey glass
leto['houses'][0]['storeys'][0]['windows'].append(w('strip', 5.2, 8.75, 5.98, 7.18, [7, 1], frame='#5d6b75')); leto['houses'][0]['bands'] = [b for b in leto['houses'][0]['bands'] if b['kind'] != 'frieze']
leto['houses'][0]['storeys'][0]['windows'] = [g7(4.3, 5.92)]; leto['houses'][0]['storeys'][1]['windows'] = [w('blind', 5.2, 8.75, 6.0, 7.18, None, colour='#7b8b97'), g7(7.22, 8.9)]; leto['houses'][0]['storeys'][1]['wall'] = None

# 10 ROBATA
def rs(x, y0, y1): return w('sash', x, .98, y0, y1, [3, 4], frame='#e9eae6', around=A('plain', '#c9c1b0'))
robata = front(157779667, [3], 5.65, [dict(x0=0, x1=5.65, top=13.5, wall=W('brown-brick', '#92806f', .25), style='georgian-brick',
  storeys=[S(3.6, 7.0, [rs(1.85, 4.35, 6.2), rs(3.78, 4.35, 6.15)]), S(7.0, 10.0, [rs(1.92, 7.7, 9.25), rs(3.85, 7.65, 9.15)]), S(10.0, 13.0, [rs(2.0, 10.7, 12.2), rs(3.95, 10.6, 12.05)])],
  ground=dict(top=3.6, wall=W('granite', '#8c8a85', .3), openings=[w('door', 4.45, .85, .1, 2.9, [1, 2], colour='#222326')],
    shops=[dict(x0=.1, x1=3.95, name='ROBATA', kind='restaurant', frame='#1f2126', frameMaterial='metal', glass='full', bars=[], stall=dict(h=.75, colour='#8c8a85', material='granite'), doors=[dict(x=.85, w=1.0, h=2.5, kind='recessed', colour='#26231f')], inside=dict(colour='#ffc98c', bright=.75),
      fascia=F(3.0, 3.5, '#20284a', [L('ROBATA', .95, 2.45, 3.12, 3.32, '#f0cf8a', 'raised', 'sans', 'bold', caps=True, lit=True), L('居酒屋', 2.58, 3.3, 3.12, 3.32, '#f0cf8a', 'raised', 'sans', 'bold', lit=True)], 'metal'))]),
  things=[T('blade', -.0, 3.05, .62, .85, .72, '#20284a', text='ROB\nATA', ink='#f0cf8a', lit=False), T('street-plate', 5.2, 3.0, .4, .2)])])

# 11 the Admiral Duncan
def ad(x, y0, y1, ww=.92): return w('sash', x, ww, y0, y1, [4, 4], frame='#eef0ee', around=A('brick-arch', '#b0664a'))
duncan = front(157779526, [0], 5.1, [dict(x0=0, x1=5.1, top=12.35, wall=W('dark-brick', '#6b5348', .4), style='pub',
  storeys=[S(3.9, 6.3, [ad(1.1, 4.15, 5.65), ad(2.42, 4.12, 5.6), ad(3.72, 4.1, 5.58)]), S(6.3, 9.0, [ad(1.15, 6.75, 8.3), ad(2.5, 6.72, 8.25), ad(3.8, 6.68, 8.2)]), S(9.0, 11.7, [ad(1.25, 9.5, 10.75), ad(2.6, 9.48, 10.7), ad(3.92, 9.45, 10.65)])],
  ground=dict(top=3.85, wall=W('timber', '#1c4a96', .2), shops=[dict(x0=0, x1=5.05, name='Admiral Duncan', kind='pub', frame='#1c4a96', frameMaterial='timber', glass='small-panes', bars=[2.35], stall=dict(h=1.35, colour='#1c4a96'), doors=[dict(x=.75, w=.95, h=2.3, kind='recessed', colour='#1c4a96'), dict(x=4.1, w=.9, h=2.25, kind='timber', colour='#1c4a96')], inside=dict(colour='#ff9d5c', bright=.6),
      fascia=F(2.68, 3.82, '#1f55ab', [L('ADMIRAL DUNCAN', .15, 4.68, 2.98, 3.58, '#d9cfb8', 'raised', 'serif', 'bold', caps=True, lit=True)]), awning=dict(x0=.05, x1=4.95, y=2.62, out=.35, drop=.12, edge=.1, colour='#e8e6e0'))]),
  things=[T('flag', 4.75, 4.0, 1.0, .95, 1.75, stripes=['#d8232a', '#f08a1d', '#f6d92c', '#1f9a48', '#2457b5', '#6d2c86']), T('banner', 3.15, 4.05, .75, 1.25, 1.05, '#3a2a30', text='ADMIRAL\nDUNCAN', ink='#d9cfb8'), T('alarm', .2, 4.05, .26, .26, colour='#efefec'), T('cable', 2.6, 3.95, 5.0, .02), T('menu', .12, 1.75, .16, .24), T('menu', .12, 2.1, .16, .2), T('lamp', 2.9, 4.6, .16, .24, .5), T('lamp', 3.5, 4.6, .16, .24, .5)])])

# 12 Algerian Coffee Stores
def al(x, y0, y1, head=None, key=True): return w('sash', x, .86, y0, y1, [1, 2], head=head, frame='#cfc9bd', around=None)
alger = front(157779702, [3], 5.45, [dict(x0=0, x1=5.45, top=12.45, wall=W('red-brick', '#955d49', .4, ('portland-stone', '#e8e4d8')), style='victorian-brick',
  storeys=[S(4.1, 6.3, [al(1.65, 4.0, 5.5), al(3.85, 3.95, 5.45)]), S(6.3, 9.3, [al(1.72, 6.75, 8.3), al(3.92, 6.65, 8.2)]), S(9.3, 12.0, [al(1.8, 9.5, 11.0, 'segment'), al(4.0, 9.4, 10.95, 'segment')])],
  ground=dict(top=4.05, wall=W('timber', '#8f1a1a', .3), shops=[dict(x0=0, x1=5.45, name='Algerian Coffee Stores', kind='shop', frame='#98201e', frameMaterial='timber', glass='bays', bars=[1.25, 1.9, 2.65, 3.45], stall=dict(h=.75, colour='#a5211f'), doors=[dict(x=4.45, w=.82, h=2.25, kind='timber', colour='#a5211f')], inside=dict(colour='#ffd8a0', bright=.9), outside=[],
      fascia=F(3.18, 4.0, '#8f1a1a', [L('THE ALGERIAN COFFEE STORES', .7, 4.75, 3.42, 3.66, '#d9b25a', 'painted', 'serif', caps=True)]), awning=dict(x0=.3, x1=4.95, y=3.18, out=.45, drop=.18, edge=.2, colour='#c42a2a', stripe='#ece8e0'))]),
  bands=[B('string', 6.05, .1, .07, '#e8e4d8'), B('string', 9.15, .38, .07, '#e8e4d8'), B('string', 11.45, .16, .08, '#e2d7c6'), B('cornice', 11.75, .55, .28, '#9b6a55')], uprights=[U('pipe', 4.72, .08, 4.3, 11.2, '#5c5f60'), U('pier', .3, .55, 4.1, 12.3), U('pier', 5.2, .5, 4.1, 12.3)],
  things=[T('crest', x, y, .24, .5, .1, '#ece8dc') for x, y in ((1.65, 5.52), (3.85, 5.47), (1.72, 8.32), (3.92, 8.22))])])

# 13 Prowler, corner of Dean Street
def pr(x, y0, y1, k='architrave', p=(1, 4)): return w('sash', x, .86, y0, y1, list(p), frame='#dfe3e4', around=A(k, '#e9eeef'))
prowler = front(157771425, [1], 5.35, [dict(x0=0, x1=5.35, top=14.0, wall=W('stucco', '#dde3e5', .2), style='victorian-stucco',
  storeys=[S(4.5, 7.9, [pr(1.6, 4.9, 6.95, 'pediment'), pr(3.5, 4.9, 6.9, 'pediment')]), S(7.9, 10.9, [pr(1.7, 8.45, 10.05, p=(1, 2)), pr(3.58, 8.42, 9.98, p=(1, 2))]), S(10.9, 13.4, [w('sash', 1.75, .8, 11.75, 12.95, [1, 2], frame='#dfe3e4'), w('sash', 3.68, .82, 11.75, 12.9, [1, 2], frame='#dfe3e4')])],
  ground=dict(top=4.45, wall=W('render', '#23262a', .2), shops=[dict(x0=0, x1=5.3, name='Prowler', kind='fashion', frame='#1e2023', frameMaterial='metal', glass='full', bars=[], stall=dict(h=.55, colour='#1e2023'), doors=[dict(x=4.6, w=.95, h=2.75, kind='glass', colour='#1e2023')], inside=dict(colour='#ffe0b8', bright=.6),
      fascia=F(3.2, 4.3, '#2b2f34', [L('PROWLER', 1.1, 4.05, 3.5, 4.05, '#f2f4f4', 'raised', 'sans', 'bold', caps=True, lit=True)], 'metal'), signs=[L('FETISH\nWEEK\nLONDON', 1.0, 1.75, .85, 1.35, '#f2f4f4', 'vinyl', 'sans', 'black', caps=True)])]),
  bands=[B('string', 4.45, .3, .15, '#dfe3e2'), B('string', 10.45, .16, .08, '#e4e9ea'), B('cornice', 10.75, .75, .5, '#e4e9ea'), B('string', 12.95, .14, .07, '#e4e9ea'), B('modillion', 13.2, .8, .6, '#e4e9ea')],
  uprights=[U('pilaster', .35, .6, 4.8, 10.45, '#e6ebec'), U('pilaster', 4.98, .62, 4.8, 10.45, '#e6ebec'), U('pier', .4, .6, 11.5, 13.1), U('pier', 4.95, .6, 11.5, 13.1)],
  things=[T('mural', 4.45, 3.45, .5, .66, .13, '#a4202a', text='RED', ink='#f2f4f4')])])

FRONTS = [corner, arch, kissaten, thai, chatra, runway, sixty4, balans, leto, robata, duncan, alger, prowler]
