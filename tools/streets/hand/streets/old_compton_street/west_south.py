"""Old Compton Street, south side, Dean Street to Wardour Street, off panoramas of June 2026.
HEIGHTS_DONE: dormers, ridges and canopies were put right by hand here, before `true_heights` did it."""
from short import *

HEIGHTS_DONE = ('roof', 'canopy')
# 1 brown brick of the thirties: Sandwich Uprising, Amorino, Maoz, Life Four Cuts
ST = '#b8ad9b'
def cr(x, ww, y0, y1, p, a='plain'): return w('casement', x, ww, y0, y1, p, frame='#e6e6df', around=A(a, ST) if a else None)
def floor30(y0, a, b): return [cr(1.5, 1.85, a, b, [4, 2]), cr(5.95, 1.9, a, b, [5, 2], None), cr(8.6, .93, a, b, [2, 2], None), cr(10.6, .95, a, b, [2, 2], None), cr(13.3, 1.95, a, b, [5, 2], None), cr(17.3, 2.05, a, b, [4, 2])]
carve = [T('vent', x, y, .92, 1.05, colour=ST) for y in (4.5, 7.28, 10.0) for x in (4.5, 14.8)]
thirties = front(40858242, [19], 19.9, [dict(x0=0, x1=19.9, top=12.7, wall=W('brown-brick', '#7f5f4d', .35), style='interwar-stone',
  storeys=[S(4.25, 7.0, floor30(4.25, 4.5, 5.6)), S(7.0, 9.7, floor30(7.0, 7.28, 8.4)), S(9.7, 12.3, floor30(9.7, 10.0, 11.2))],
  ground=dict(top=4.2, wall=W('render', '#c9c6c0', .3), shops=[
    dict(x0=.1, x1=4.1, name='Sandwich Uprising', kind='takeaway', frame='#26282a', frameMaterial='metal', glass='full', stall=dict(h=.5, colour='#26282a'), doors=[dict(x=3.2, w=.9, h=2.2, kind='glass', colour='#26282a')], inside=dict(colour='#fff0d8', bright=.6),
      fascia=F(3.2, 4.1, '#bfbdb8', [L('Sandwich [up]rising', 2.05, 3.75, 3.28, 3.42, '#2c2c2c', 'painted', 'sans', 'bold')], 'metal'), awning=dict(x0=.2, x1=4.0, y=3.1, out=1.2, drop=.5, edge=.16, colour='#e4e2dc')),
    dict(x0=4.3, x1=9.45, name='Amorino', kind='cafe', frame='#5a4632', frameMaterial='timber', glass='open', stall=dict(h=.1, colour='#5a4632'), doors=[], inside=dict(colour='#ffc070', bright=1), outside=['tables'],
      fascia=F(3.08, 3.92, '#ece5dc', [L('Amorino', 6.4, 8.3, 3.38, 3.76, '#3a332d', 'raised', 'serif', 'light', lit=True), L('GELATO ITALIANO', 6.35, 8.45, 3.2, 3.28, '#6b6258', 'painted', 'serif', caps=True)], 'metal'),
      awning=dict(x0=4.35, x1=9.4, y=2.98, out=1.3, drop=.52, edge=.26, colour='#dccfb9', stripe='#a99c88', signs=[L('GELATO AL NATURALE', 5.6, 8.1, 2.24, 2.42, '#4a4038', 'painted', 'serif', 'bold', caps=True)])),
    dict(x0=9.65, x1=15.2, name='Maoz', kind='takeaway', frame='#9db81f', frameMaterial='metal', glass='full', bars=[13.6], stall=dict(h=.35, colour='#93ad1d'), doors=[dict(x=12.05, w=.95, h=2.3, kind='glass', colour='#9db81f')], inside=dict(colour='#ffd69a', bright=.7),
      fascia=F(3.12, 4.18, '#262523', [L('maoz', 11.45, 13.2, 3.5, 3.95, '#f0522c', 'raised', 'sans', 'black', lit=True)], 'metal'), awning=dict(x0=9.6, x1=15.25, y=3.08, out=.4, drop=.08, edge=.26, kind='canopy', colour='#232220', signs=[L('maoz', 12.1, 12.85, 2.84, 2.98, '#f0522c', 'painted', 'sans', 'black')])),
    dict(x0=15.35, x1=19.8, name='Life Four Cuts', kind='shop', frame='#c8c5c0', frameMaterial='metal', glass='full', bars=[], stall=dict(h=.12, colour='#c8c5c0'), doors=[dict(x=17.1, w=.95, h=2.3, kind='glass', colour='#c8c5c0')], inside=dict(colour='#ff9fae', bright=1),
      fascia=F(2.75, 4.05, '#cfcdc9', [L('LIFE FOUR CUTS', 16.25, 18.35, 3.38, 3.62, '#c8302e', 'raised', 'sans', 'light', caps=True, lit=True)], 'metal'))]),
  bands=[B('string', 4.15, .2, .35, '#6a6157'), *[B('string', y, .07, .05, '#6c5a4c', 4.0, 15.3) for y in (4.42, 5.62, 7.2, 8.42, 9.92, 11.22)], B('string', 12.55, .15, .08, '#8b7f72')],
  roof=dict(kind='set-back', colour='#a3aa9c', ridge=14.9),
  things=[*carve, T('cable', 9.5, 4.42, 19, .02), T('cable', 14.0, 4.5, .02, 7.6), T('menu', 9.72, 1.2, .24, .8, colour='#8c2320'), T('menu', 15.2, 1.2, .24, .8, colour='#8c2320'), T('alarm', 15.0, 3.35, .2, .4, colour='#e6e6e2'), T('camera', 2.6, 4.0, .1, .1), T('vent', 1.7, 5.75, .28, .22), T('vent', 2.4, 5.75, .28, .22), T('vent', 7.8, 6.0, .28, .22), T('vent', 11.4, 6.1, .28, .22), T('vent', 15.6, 6.2, .28, .22), T('vent', 1.6, 8.6, .28, .22), T('vent', 7.6, 8.7, .28, .22), T('vent', 11.3, 8.9, .28, .22), T('vent', 15.5, 9.1, .28, .22), *[T('lamp', x, 3.98, .14, .2, .4, '#2a2a2a') for x in (11.0, 11.9, 12.8, 13.7)], T('blade', 3.95, 3.05, .75, .5, .85, '#2b2622', text='Amorino', ink='#ece5dc')])])

# 2 red brick with arches: Puffy, no. 47, junk; then a gap with a black door
def ar(x, y0, y1): return w('sash', x, 1.02, y0, y1, [1, 2], frame='#5f6463', around=None)
def sm(x, y0): return w('casement', x, 1.35, y0, y0 + .42, [2, 1], frame='#5a4f47')
def lu(y0, r): return w('fixed', 6.75, 2.0, y0, y0 + r, [3, 1], head='round', frame='#6a5a50', around=A('brick-arch', '#a9583c'))
RB = W('red-brick', '#a35d47', .25)
puffy = front(40858241, [2], 16.0, [dict(x0=0, x1=13.9, top=12.3, wall=RB, style='modern-brick',
  storeys=[S(3.75, 6.4, [ar(1.35, 4.2, 5.8), ar(12.1, 4.3, 5.95), sm(3.7, 5.1), sm(9.7, 5.3), lu(3.8, 1.0)]), S(6.4, 9.0, [ar(1.35, 6.75, 8.35), ar(12.1, 6.95, 8.55), sm(3.7, 7.62), sm(9.7, 7.92), lu(5.75 + .68, 1.05)]), S(9.0, 12.0, [ar(1.35, 9.35, 10.95), ar(12.1, 9.6, 11.2), sm(3.7, 10.2), sm(9.7, 10.55), lu(9.02, 1.05)])],
  ground=dict(top=3.75, wall=RB, openings=[w('door', 6.3, .8, .05, 2.65, [1, 2], colour='#2c3032'), w('door', 7.15, .8, .05, 2.65, [1, 2], colour='#2c3032')], shops=[
    dict(x0=.0, x1=5.4, name='Puffy', kind='cafe', frame='#ddd3ba', frameMaterial='timber', glass='bays', bars=[2.45], stall=dict(h=.2, colour='#ddd3ba'), doors=[dict(x=4.75, w=.8, h=2.15, kind='glass', colour='#c88a4c')], inside=dict(colour='#ffc27a', bright=1),
      fascia=F(2.62, 3.45, '#cdc6b4', [L('Puffy', 4.25, 5.28, 2.74, 3.18, '#5c4326', 'halo', 'slab', 'black', lit=True)], 'metal'), signs=[L('A taste of\nsummer', .75, 2.1, 1.15, 1.62, '#f0ece0', 'vinyl', 'slab', 'black')]),
    dict(x0=8.1, x1=13.85, name='junk', kind='takeaway', frame='#d9dad8', frameMaterial='metal', glass='full', bars=[], stall=dict(h=.25, colour='#d9dad8'), doors=[dict(x=8.6, w=.85, h=2.25, kind='glass', colour='#d9dad8'), dict(x=12.1, w=1.0, h=2.35, kind='glass', colour='#d9dad8')], inside=dict(colour='#ffd08a', bright=1),
      fascia=F(2.75, 3.72, '#a7acae', [L('junk', 11.9, 12.68, 3.08, 3.5, '#35332f', 'halo', 'script', 'bold', lit=True)], 'metal'))]),
  things=[T('canopy', 6.72, 2.95, 2.65, .72, 1.1, '#454a4d', lit=True), T('mural', 7.5, 3.12, .36, .24, 1.115, '#454a4d', text='47', ink='#b9bab6'), T('blade', 13.6, 3.15, .5, .6, .7, '#f4dd8a', text='junk', ink='#35332f', lit=True), T('camera', 13.3, 2.7, .1, .1), T('cable', 7.0, 3.86, 13.5, .02), *[T('vent', x, y, .2, .12, colour='#5a3a30') for y in (4.4, 6.9, 9.3) for x in (2.55, 4.95, 8.55, 10.95)], T('alarm', 5.0, 4.25, .22, .42, colour='#a9aaa6'), T('menu', 5.6, 1.2, .3, .42), T('alarm', 4.95, 4.3, .24, .4, colour='#8d8d88')]),
 dict(x0=13.9, x1=16.0, top=3.7, wall=W('render', '#26282a', .3), storeys=[], ground=dict(top=3.6, openings=[w('door', 14.95, 1.1, .05, 2.75, None, colour='#1c1d1e', frame='#1c1d1e')], shops=[]), things=[T('mural', 14.95, 1.6, .75, .7, -.1, '#1c1d1e', text='adior', ink='#c9c9c6')])])

# 3 Comptons of Soho, and the first bay of the brick terrace beside it
CS = '#ddd6c6'
def by(x, y0, y1, up): return w('bay', x, 2.8, y0, y1, [4, up], out=.8, colour=CS, frame='#ebe7dc', around=A('plain', CS))
TB = W('stock-brick', '#946e57', .35)
def ts(x, y0, y1): return w('sash', x, 1.05, y0, y1, [2, 2], frame='#e6e6e0')
def terrace(xs): return [S(3.4, 5.6, [ts(x, 3.7, 4.95) for x in xs]), S(5.6, 8.3, [ts(x, 6.4, 7.75) for x in xs]), S(8.3, 11.0, [ts(x, 9.1, 10.45) for x in xs])]
def dorm(xs): return [dict(x=x, w=1.75, y0=12.75, y1=14.25) for x in xs]
def fish(x0, x1, board, doors, **k): return dict(x0=x0, x1=x1, name="Poppie's Fish and Chips", kind='restaurant', frame='#2b2c2e', frameMaterial='timber', glass='bays', stall=dict(h=.55, colour='#2b2c2e'), doors=doors, inside=dict(colour='#ffb060', bright=.8), fascia=F(2.55, 3.3, "#202022", board), awning=dict(x0=x0 + .2, x1=x1 - .2, y=2.5, out=.45, drop=.14, edge=.12, colour='#1b1b1d'), **k)
GOLD = '#f0c050'
comptons = front(567181383, [3], 12.0, [dict(x0=0, x1=9.5, top=11.9, wall=W('red-brick', '#a06049', .3, ('portland-stone', CS)), style='pub',
  storeys=[S(4.6, 7.9, [by(1.67, 4.95, 7.2, 3), by(7.88, 4.95, 7.2, 3), w('casement', 4.62, 1.05, 4.75, 7.5, [2, 4], frame='#efeadd'), w('blind', 4.62, 1.15, 7.62, 8.5, None, head='round', colour=CS, around=A('brick-arch', '#ddcfc0'))]), S(7.9, 10.9, [by(1.67, 8.85, 10.35, 2), by(7.88, 8.85, 10.35, 2), w('casement', 4.55, 1.1, 9.2, 10.8, [2, 2], frame='#efeadd', around=A('pediment', CS))])],
  ground=dict(top=4.62, wall=W('render', '#d3cbb8', .3), shops=[dict(x0=.15, x1=9.35, name='Comptons', kind='pub', frame='#d3cbb8', frameMaterial='timber', glass='bays', bars=[2.2, 4.0, 5.4, 7.2], stall=dict(h=.85, colour='#2a2724'), doors=[dict(x=3.1, w=1.0, h=2.4, kind='recessed', colour='#2a2724'), dict(x=6.3, w=1.0, h=2.4, kind='recessed', colour='#2a2724')], inside=dict(colour='#ffb468', bright=.6),
      fascia=F(3.72, 4.55, '#211f1c', [L('COMPTONS', 3.42, 6.95, 4.0, 4.38, GOLD, 'raised', 'serif', 'black', caps=True, lit=True)]))]),
  bands=[B('frieze', 3.0, .7, .05, '#d3cbb8', .15, 9.35), B('string', 11.0, .16, .1, CS, 3.0, 6.0), B('cornice', 11.75, .3, .2, CS)],
  uprights=[U('pier', 3.15, .2, 4.7, 11.4, '#e6e0d2'), U('pier', 5.8, .2, 4.7, 11.4, '#e6e0d2'), U('pipe', 6.15, .1, 4.8, 11.3, '#2a2c2c'), U('pipe', 9.38, .1, 4.8, 11.3, '#2a2c2c')],
  roof=dict(kind='dutch-gable', colour='#5d5f63', ridge=13.6, dormers=[dict(x=1.0, w=1.62, y0=12.4, y1=14.35), dict(x=2.62, w=1.62, y0=12.4, y1=14.35), dict(x=6.92, w=1.62, y0=12.4, y1=14.35), dict(x=8.54, w=1.62, y0=12.4, y1=14.35)], chimneys=[dict(x=3.0, w=.55, top=14.3), dict(x=5.95, w=.6, top=14.4)]),
  things=[*[T('lamp', x, 4.42, .16, .3, .42, '#c3a45c') for x in (3.05, 3.75, 4.45, 5.15, 5.85, 6.55, 7.25)], T('flag', .4, 5.4, .95, .9, 1.6, stripes=['#5bcefa', '#f5a9b8', '#ffffff', '#f5a9b8', '#5bcefa']), T('flag', 7.9, 5.6, 1.0, .9, 1.6, stripes=['#d8232a', '#f08a1d', '#f6d92c', '#1f9a48', '#2457b5', '#6d2c86']), T('banner', 3.55, 4.95, .85, 1.35, 1.2, '#2b2f3a', text='COMPTONS\nOF SOHO', ink='#e0c885'),
    *[T('basket', x, 3.2, .55, .5) for x in (.3, 9.2)], T('cable', 4.75, 4.66, 9.3, .02), T('menu', 2.55, 1.3, .3, .42, colour='#2a2724'), T('menu', 6.95, 1.3, .3, .42, colour='#2a2724'), T('lantern', 4.0, 2.95, .26, .5), T('lantern', 5.4, 2.95, .26, .5), *[T('basket', x, 4.75, .5, .4) for x in (2.9, 4.6, 6.2)]]),
 dict(x0=9.5, x1=12.0, top=11.6, wall=TB, style='georgian-brick', storeys=terrace([1.55 + 9.5]), ground=dict(top=3.4, wall=W('render', '#2b2c2e', .2), shops=[fish(9.55, 12.0, [], [])]), uprights=[U('pipe', 10.15, .1, 3.5, 11.2, '#2a2c2e')], roof=dict(kind='mansard', colour='#56585c', ridge=14.7, dormers=dorm([11.2])))])

# 4 the rest of the terrace: Poppie's and All'Antico Vinaio. T counts from the wall of Comptons, 2.5 m further left
t = lambda x: round(x - 2.5, 2)
terr = front(567181384, [3], 18.5, [
  dict(x0=0, x1=t(15.85), top=11.9, wall=TB, style='georgian-brick', storeys=terrace([t(x) for x in (4.05, 6.85, 9.05, 12.2, 14.45)]),
    ground=dict(top=3.4, wall=W('render', '#2b2c2e', .2), shops=[
      fish(0, t(6.0), [L('FISH AND CHIPS', t(2.65), t(4.95), 2.72, 3.02, '#f0f0ee', 'raised', 'sans', 'bold', caps=True, lit=True)], [dict(x=t(3.1), w=.95, h=2.15, kind='timber', colour='#55585b')]),
      fish(t(6.0), t(11.05), [L('Poppies', t(7.95), t(9.2), 2.68, 3.18, '#e23a2e', 'neon', 'script', 'bold')], [dict(x=t(9.6), w=1.1, h=2.2, kind='glass', colour='#2b2c2e')]),
      fish(t(11.05), t(15.8), [L('FISH AND CHIPS', t(12.05), t(15.05), 2.86, 3.2, '#f0f0ee', 'raised', 'sans', 'bold', caps=True, lit=True)], [dict(x=t(13.0), w=1.0, h=2.2, kind='recessed', colour='#2b2c2e')], signs=[L('Poppies', t(11.6), t(12.4), 1.75, 2.05, '#ff4030', 'neon', 'script')])]),
    uprights=[U('pipe', t(x), .1, 3.5, 11.3, '#2a2c2e') for x in (5.9, 11.05)], roof=dict(kind='mansard', colour='#56585c', ridge=14.7, dormers=dorm([t(x) for x in (4.6, 7.2, 9.3, 12.2, 14.2)])),
    things=[T('cable', 6.5, 3.52, 13, .02), T('cable', t(8.0), 3.6, .02, 2.4), T('menu', t(6.35), 1.15, .42, .4, lit=True), T('camera', t(6.2), 3.6, .1, .1), T('alarm', t(5.6), 3.62, .26, .22, colour='#d9d9d4'), T('plaque', t(13.5), 3.95, .46, .46, .03, '#2f6350'), T('street-plate', t(9.9), 2.9, .4, .6)]),
  dict(x0=t(15.85), x1=18.5, top=12.0, wall=TB, style='georgian-brick', storeys=terrace([t(16.9), t(19.4)]),
    ground=dict(top=3.7, wall=W('render', '#d3ccbc', .3), openings=[w('door', t(20.3), .8, .05, 2.4, None, colour='#1e1f20', frame='#1e1f20')], shops=[dict(x0=t(16.55), x1=t(19.75), name="All'Antico Vinaio", kind='takeaway', frame='#a52826', frameMaterial='timber', glass='open', stall=dict(h=.12, colour='#a52826'), doors=[dict(x=t(19.0), w=.85, h=2.2, kind='glass', colour='#5a3a26')], inside=dict(colour='#ffbf78', bright=1), outside=['queue-rope'])]),
    bands=[B('string', 3.6, .12, .1, '#2c2c2c')], uprights=[U('pipe', t(16.0), .1, 2.9, 11.4, '#2a2c2e')], roof=dict(kind='mansard', colour='#56585c', ridge=14.7, dormers=dorm([t(16.7), t(19.0)])),
    things=[T('menu', t(19.72), 1.15, .28, .34), T('cable', t(18.4), 3.78, 5.0, .02), T('mural', t(18.7), 2.72, 4.3, .68, .06, '#c6c8dc', text="All'Antico Vinaio", ink='#8c3a40'), T('blade', t(18.6), 4.0, .62, .62, .75, '#f0ece4', text='AV', ink='#8c2a2c', lit=True)])])

# 5 Saffron
def sf(x, y0, y1): return w('sash', x, .78, y0, y1, [1, 2], head='segment', frame='#e9e8e2', around=A('plain', '#dcd8ce'))
saffron = front(274456438, [2], 4.85, [dict(x0=0, x1=4.85, top=11.2, wall=W('red-brick', '#8c5d4c', .4), style='victorian-brick',
  storeys=[S(3.35, 5.6, [sf(x, 3.5, 5.05) for x in (1.05, 2.4, 3.75)]), S(5.6, 8.5, [sf(x, 6.15, 7.75) for x in (1.05, 2.4, 3.75)]), S(8.5, 10.7, [w('sash', x, .72, 9.0, 10.2, [1, 2], head='segment', frame='#e9e8e2', flowers=True) for x in (1.05, 2.4, 3.75)])],
  ground=dict(top=3.35, wall=W('render', '#4a1c26', .2), shops=[dict(x0=.05, x1=4.8, name='Saffron', kind='restaurant', frame='#4a1c26', frameMaterial='timber', glass='full', bars=[1.6, 3.2], stall=dict(h=.55, colour='#6a1f24'), doors=[dict(x=.75, w=.95, h=2.0, kind='recessed', colour='#3a161e')], inside=dict(colour='#ff9a50', bright=.5),
      fascia=F(2.42, 3.28, '#642233', [L('Saffron', 1.42, 3.08, 2.78, 3.14, '#f4ecec', 'raised', 'gothic', 'bold', lit=True), L('AUTHENTIC INDIAN CUISINE', 1.15, 3.55, 2.53, 2.64, '#f0dfe0', 'painted', 'sans', 'bold', caps=True)]), awning=dict(x0=.05, x1=4.8, y=2.38, out=.4, drop=.12, edge=.22, colour='#7d2a3c', signs=[L('FULLY LICENSED  TANDOORI  CURRY  EST 1960', .4, 4.5, 2.08, 2.2, '#f0e6e4', 'painted', 'sans', 'bold', caps=True)]),
      signs=[L('SAFFRON SOHO', 2.4, 3.9, .75, .95, '#aeb2b0', 'vinyl', 'sans', caps=True), L('OPEN', 3.4, 3.8, 1.5, 1.68, '#3aff7a', 'neon', 'sans', caps=True)])]),
  things=[T('menu', .42, .75, .4, .6), T('cable', 2.4, 3.42, 4.8, .02), T('lamp', 1.6, 3.2, .14, .2, .35), T('lamp', 3.2, 3.2, .14, .2, .35), T('plaque', .85, 2.6, .52, .52, .1, '#d98a2c'), T('plaque', 3.98, 2.6, .52, .52, .1, '#d98a2c'), T('blade', .1, 3.45, .95, .5, 1.05, '#5a2420', text='Saffron', ink='#f0b04a', lit=False)])])

# 6 Big Bite, corner of Wardour Street
def bg(y0, y1): return w('casement', 1.48, 1.18, y0, y1, [2, 2], frame='#d9d4c6', around=A('plain', '#bdb6a7'))
bigbite = front(274456437, [2], 3.5, [dict(x0=0, x1=3.5, top=8.75, wall=W('red-brick', '#a4614c', .3, ('bath-stone', '#bdb6a7')), style='victorian-brick',
  storeys=[S(3.7, 5.35, [bg(3.85, 5.25)]), S(5.35, 8.1, [bg(6.45, 7.85)])],
  ground=dict(top=3.72, wall=W('render', '#8f9a76', .5), shops=[dict(x0=.05, x1=3.45, name='Big Bite', kind='supermarket', frame='#c9ccc6', frameMaterial='metal', glass='bays', bars=[1.75], stall=dict(h=.12, colour='#b9bdb8'), doors=[dict(x=2.35, w=.95, h=2.15, kind='glass', colour='#c9ccc6')], inside=dict(colour='#eef6ff', bright=1),
      fascia=F(2.65, 3.42, '#e9ecec', [L('BIG', .12, .9, 2.86, 3.2, '#2f8a3e', 'box', 'sans', 'black', caps=True, lit=True), L('bite', .98, 1.8, 2.88, 3.2, '#2a8fd0', 'box', 'hand', 'black', lit=True), L('ATM MACHINE\nTOBACCO\nSNACK BAR', 2.2, 3.35, 2.86, 3.3, '#4a3f8c', 'box', 'sans', 'bold', caps=True)], 'metal'))]),
  bands=[B('frieze', 5.32, 1.05, .02, '#bdb6a7', .88, 2.08), B('string', 3.45, .28, .14, '#3a3a3a'), B('cornice', 8.15, .65, .5, '#a89f8f')], roof=dict(kind='mansard', colour='#4f4f52', ridge=11.9, dormers=[dict(x=1.5, w=1.7, y0=9.9, y1=11.5)]))])

FRONTS = [thirties, puffy, comptons, terr, saffron, bigbite]
