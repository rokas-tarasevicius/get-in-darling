"""Short hand for fronts. A front says what somebody standing opposite sees: x in metres from the left end, y in metres from the pavement, colours as on a dull
dry day. Every field and what it means: src/contracts/front.ts. Leave out what you cannot see.

  front(building, [edge], length, [house, ...], d=6.4)      d: metres from the camera to the wall in the picture you read (the sheet says it)
  dict(x0=0, x1=5.4, top=12.1, wall=W(...), storeys=[S(...), ...], ground=dict(top=3.9, shops=[shop(...)], openings=[w('door', ...)]), bands=[...], uprights=[...], things=[...], roof=dict(...))
  W('red-brick', '#8d5641', .3)                             material, colour, dirt 0 to 1
  S(3.9, 6.3, [windows])                                    a floor from y to y
  w('sash', 1.6, .9, 4.1, 5.7, [2, 2], frame='#e8e8e4')     kind, middle, width, foot, head, panes across and up
  row('sash', [1.6, 3.4], .9, 4.1, 5.7, [2, 2])             the same window several times
  B('cornice', 11.8, .5, .35, '#d9d5c8')                    runs across: kind, y, height, how far it stands out, colour
  U('pipe', 5.2, .1, 3.9, 11.6, '#2a2c2e')                  runs up: kind, middle, width, y to y, colour
  U('column', 4.4, 1.07, 9.4, 19.4, '#c4c1b7', .8, order='ionic', blocks=13)   a column .8 m out from the wall, with square blocks round it up to y 13
  R(.5, 14.8, 9.4, 19.4, 1.9)                               house(recesses=[R(...)]): between x and x, y and y the wall stands back 1.9 m: loggia, arcade, porch. rise=2 gives it an arched head
  T('flag', 3, 5.4, .9, .6, 1.4, stripes=['#20407a', '#e8e6df', '#b8202f'], upright=True)   stripes up and down; flag='union' (or england, scotland) for a flag with a cross
  T('blade', 5.3, 3.2, .6, .6, .75, '#1b1c1f', text='BAR', ink='#f2f2ee')   hangs on it: kind, middle, foot, width, height, how far its far edge stands out, colour
  shop(0, 5.3, 'Prowler', 'fashion', '#1e2023', F(...), glass='full', doors=[D(...)])   x to x, name, kind, colour of the frame, board
  F(3.2, 4.1, '#2b2f34', [L(...)], 'metal')                 the board over the window: y to y, colour, letters, material
  L('PROWLER', 1.1, 4.0, 3.5, 4.0, '#f2f4f4', 'raised', 'sans', 'bold', caps=True)      text, x to x, y to y of the ink itself, colour, kind, face, weight
  D(4.6, .95, 2.4, 'glass', '#1e2023')                      door: middle, width, height, kind, colour
"""


def clean(d): return {k: v for k, v in d.items() if v is not None}
def W(material, colour, dirt=None, second=None, **k): return clean(dict(material=material, colour=colour, dirt=dirt, second=dict(material=second[0], colour=second[1]) if second else None, **k))
def R(x0, x1, y0, y1, deep, **k): return clean(dict(x0=x0, x1=x1, y0=y0, y1=y1, deep=deep, **k))
def A(kind, colour=None): return clean(dict(kind=kind, colour=colour))
def S(y0, y1, windows, **k): return clean(dict(y0=y0, y1=y1, windows=windows, **k))
def w(kind, x, width, y0, y1, panes=None, **k): return clean(dict(x=x, w=width, y0=y0, y1=y1, kind=kind, panes=panes, **k))
def row(kind, xs, width, y0, y1, panes=None, **k): return [w(kind, x, width, y0, y1, panes, **k) for x in xs]
def B(kind, y, h, out=None, colour=None, x0=None, x1=None): return clean(dict(kind=kind, y=y, h=h, out=out, colour=colour, x0=x0, x1=x1))
def U(kind, x, width, y0, y1, colour=None, out=None, **k): return clean(dict(kind=kind, x=x, w=width, y0=y0, y1=y1, colour=colour, out=out, **k))
def T(kind, x, y, width, h, out=None, colour=None, **k): return clean(dict(kind=kind, x=x, y=y, w=width, h=h, out=out, colour=colour, **k))
def F(y0, y1, colour, signs=(), material=None): return clean(dict(y0=y0, y1=y1, colour=colour, material=material, signs=list(signs)))
def L(text, x0, x1, y0, y1, colour, kind=None, face=None, weight=None, **k): return clean(dict(text=text, x0=x0, x1=x1, y0=y0, y1=y1, colour=colour, kind=kind, face=face, weight=weight, **k))
def D(x, width=.95, h=2.25, kind='glass', colour=None): return clean(dict(x=x, w=width, h=h, kind=kind, colour=colour))
def shop(x0, x1, name, kind, frame=None, fascia=None, **k): return clean(dict(x0=x0, x1=x1, name=name, kind=kind, frame=frame, fascia=fascia, **k))
def front(building, edges, length, houses, sure=.9, seen='2026-06', d=None, at=None): return tidy(dict(building=building, edges=edges, length=length, houses=houses, seen=seen, sure=sure, d=d, at=at))


def tidy(v):
    if isinstance(v, dict): return {k: tidy(x) for k, x in v.items() if x is not None}
    if isinstance(v, (list, tuple)): return [tidy(x) for x in v]
    return round(v, 2) if isinstance(v, float) else v


def true_heights(f, done=()):
    """A flat picture is only right for what lies in the plane of the wall. Whatever stands out hangs lower than it looks, whatever stands back is higher and wider.
    Survey files hold what the grid says; this turns it into metres. A file whose author has done that by hand names it in HEIGHTS_DONE: 'awning', 'canopy', 'roof', 'recess'."""
    d, eye = f.pop('d', None) or 5.6, 1.85; at = lambda y, back: round(eye + (y - eye) * (d + back) / d, 2); wide = lambda v, back: round(v * (d + back) / d, 2)
    for h in f['houses']:
        for q in h['ground'].get('shops', []):
            a = q.get('awning')
            if a and a['out'] > .3 and 'awning' not in done:
                drop = a.get('drop', a['out'] * .42); a['drop'] = round(max(.03, a['y'] - at(a['y'] - drop, -a['out'])), 2)
                for g in a.get('signs', []): low = round(a['drop'] - drop, 2); g['y0'], g['y1'] = round(g['y0'] - low, 2), round(g['y1'] - low, 2)
        for t in h.get('things', []):
            if t['kind'] == 'canopy' and t.get('out', 0) > .3 and 'canopy' not in done: foot = at(t['y'], -t['out']); t['h'] = round(at(t['y'] + t['h'], -t['out']) - foot, 2); t['y'] = foot
        for r in h.get('recesses', []):
            if 'recess' in done or r['deep'] < .3: break
            inside = lambda o: r['x0'] < o['x'] < r['x1'] and r['y0'] < (o['y0'] + o['y1']) / 2 < r['y1']
            for o in [w for s in h['storeys'] for w in s['windows']] + h['ground'].get('openings', []):
                if inside(o): o['y0'], o['y1'], o['w'] = (0 if o['y0'] < .3 else at(o['y0'], r['deep'])), min(r['y1'] - .02, at(o['y1'], r['deep'])), wide(o['w'], r['deep'])
        r = h.get('roof')
        if r and 'roof' not in done and r['kind'] not in ('gable', 'dutch-gable'):
            if 'ridge' in r: r['ridge'] = at(r['ridge'], 2.5)
            for q in r.get('dormers', []): q['y0'], q['y1'], q['w'] = at(q['y0'], .9), at(q['y1'], .9), wide(q['w'], .9)
            for q in r.get('chimneys', []): q['top'], q['w'] = at(q['top'], 2.4), wide(q['w'], 2.4)
    return f


def again(f, q):
    """The same front, everything on it q times as big: for one that was read off a wall laid too far away, when the bricks show it afterwards."""
    tall = lambda v: 1.85 + (v - 1.85) * q
    def go(v, up=False):
        if isinstance(v, list): return [go(x, up) for x in v]
        if not isinstance(v, dict): return v
        return {k: tall(x) if k in ('y', 'y0', 'y1', 'top', 'ridge') or k == 'h' and up else x * q if k in ('x', 'x0', 'x1', 'w', 'h', 'length', 'drop', 'edge', 'stripes') and isinstance(x, (int, float)) else [b * q for b in x] if k == 'bars' else go(x, k in ('stall', 'doors')) for k, x in v.items()}
    return tidy(go(f))


# --------------------------------------------------------------------------------------- the machine's reading, spelt out for somebody to put right

def _args(o, names): return [repr(o.get(n)) for n in names]
def _rest(o, names): return ''.join(f', {k}={_say(k, v)}' for k, v in o.items() if k not in names)


def _call(fn, o, names, over=None):
    a = [(over or {}).get(n) or repr(o.get(n)) for n in names]
    while a and a[-1] == 'None': a.pop()
    return f"{fn}({', '.join(a)}{_rest(o, names)})"


def _wall(o): s = o.get('second'); return _call('W', o, ('material', 'colour', 'dirt', 'second'), {'second': repr((s['material'], s['colour'])) if s else None})


def _windows(l):
    groups = []
    for o in l:
        k = {a: b for a, b in o.items() if a != 'x'}
        if groups and groups[-1][0] == k: groups[-1][1].append(o['x'])
        else: groups.append((k, [o['x']]))
    one = lambda k, x: _call('w', {**k, 'x': x}, ('kind', 'x', 'w', 'y0', 'y1', 'panes')); return ' + '.join('row' + one(k, xs)[1:] if len(xs) > 1 else f'[{one(k, xs[0])}]' for k, xs in groups) or '[]'


def _say(key, v):
    if key in ('wall',): return _wall(v)
    if key == 'around': return _call('A', v, ('kind', 'colour'))
    if key == 'storeys': return '[\n    ' + ',\n    '.join(f"S({s['y0']}, {s['y1']}, {_windows(s['windows'])}{_rest(s, ('y0', 'y1', 'windows'))})" for s in v) + ']'
    if key == 'openings': return _windows(v)
    if key == 'bands': return '[' + ', '.join(_call('B', o, ('kind', 'y', 'h', 'out', 'colour', 'x0', 'x1')) for o in v) + ']'
    if key == 'uprights': return '[' + ', '.join(_call('U', o, ('kind', 'x', 'w', 'y0', 'y1', 'colour', 'out')) for o in v) + ']'
    if key == 'recesses': return '[' + ', '.join(_call('R', o, ('x0', 'x1', 'y0', 'y1', 'deep')) for o in v) + ']'
    if key == 'things': return '[' + ', '.join(_call('T', o, ('kind', 'x', 'y', 'w', 'h', 'out', 'colour')) for o in v) + ']'
    if key == 'signs': return '[' + ', '.join(_call('L', o, ('text', 'x0', 'x1', 'y0', 'y1', 'colour', 'kind', 'face', 'weight')) for o in v) + ']'
    if key == 'doors': return '[' + ', '.join(_call('D', o, ('x', 'w', 'h', 'kind', 'colour')) for o in v) + ']'
    if key == 'fascia': return _call('F', v, ('y0', 'y1', 'colour', 'signs', 'material'), {'signs': _say('signs', v.get('signs', []))})
    if key == 'shops': return '[' + ',\n      '.join(_call('shop', o, ('x0', 'x1', 'name', 'kind', 'frame', 'fascia'), {'fascia': _say('fascia', o['fascia']) if o.get('fascia') else None}) for o in v) + ']'
    if isinstance(v, dict): return 'dict(' + ', '.join(f'{k}={_say(k, x)}' for k, x in v.items()) + ')'
    return repr(v)


def spell(f, read, d):
    """One front as text: what the machine read, or as much as the map knows."""
    if read: length, houses, seen = read['length'], read['houses'], read.get('seen', '2026-06')
    else:
        n, top = max(1, f['levels']), max(3.2, f['height']); g = min(4., top / n + .7) if n > 1 else top - .4; h = (top - .5 - g) / max(1, n - 1); length, seen = f['length'], '2026-06'
        houses = [dict(x0=0, x1=length, top=round(top, 1), wall=dict(material='stock-brick', colour='#8b7461'), storeys=[dict(y0=round(g + h * i, 2), y1=round(g + h * (i + 1), 2), windows=[]) for i in range(n - 1)], ground=dict(top=round(g, 2), shops=[dict(x0=0, x1=length, name=s, kind='shop') for s in f['shops'][:1]]))]
    body = ',\n  '.join(_say('house', h) for h in houses); return f"FRONTS.append(front({f['building']}, {f['edges']}, {round(length, 2)}, [\n  {body}], d={d}, seen='{seen}', at={[round(v, 1) for v in f['a']]}))"
