"""The short hand of a building card: lines a worker reads in the dossier and hands in again, and the card the game reads (`src/contracts/card.ts`).

Metres in a frame of the building's own: u to the right and v up on the plan, 0,0 at its lower left corner. `A:` lines are parts, `face x:` lines are faces."""
import json
import math
import re

import numpy as np

SIDES = 'nesw'; KINDS = ('windows', 'frame', 'bands', 'curtain', 'decks', 'blank', 'louvres'); ROOFS = ('flat', 'gable', 'hip', 'mansard', 'pyramid', 'dome', 'slope'); GROUNDS = ('glass', 'shops', 'wall', 'columns', 'same'); RAILS = ('glass', 'bars', 'solid', 'inset')
STYLES = ('georgian-brick', 'georgian-stucco', 'victorian-brick', 'victorian-stucco', 'mansion-block', 'portland-commercial', 'edwardian-baroque', 'warehouse', 'interwar-stone', 'estate-brick', 'postwar-concrete', 'postwar-office', 'glass-tower', 'modern-glass', 'modern-brick', 'mews', 'pub', 'church', 'station', 'industrial', 'landmark')
STUFF = ('stock-brick', 'red-brick', 'brown-brick', 'dark-brick', 'glazed-brick', 'painted-brick', 'stucco', 'render', 'portland-stone', 'bath-stone', 'red-sandstone', 'granite', 'marble', 'terracotta', 'faience', 'tile', 'concrete', 'glass', 'metal', 'timber', 'cladding')
ALIAS = {'brick': 'brown-brick', 'yellow-brick': 'stock-brick', 'buff-brick': 'stock-brick', 'grey-brick': 'dark-brick', 'black-brick': 'dark-brick', 'white-brick': 'painted-brick', 'stone': 'portland-stone', 'limestone': 'portland-stone', 'sandstone': 'bath-stone', 'steel': 'metal', 'aluminium': 'metal', 'zinc': 'metal', 'copper': 'metal', 'panels': 'cladding', 'panel': 'cladding', 'gRC': 'concrete', 'grc': 'concrete', 'wood': 'timber', 'tiles': 'tile', 'plaster': 'render', 'white-stucco': 'stucco'}
USUAL = {'stock-brick': '#8b7a62', 'red-brick': '#8d5641', 'brown-brick': '#7a5f4c', 'dark-brick': '#4a4643', 'painted-brick': '#d8d5cc', 'stucco': '#dcdad1', 'render': '#d2cfc6', 'portland-stone': '#c1bdb1', 'bath-stone': '#c4b48f', 'red-sandstone': '#a06a52', 'granite': '#8a8784', 'marble': '#d6d4cf', 'terracotta': '#b06a4a', 'faience': '#c9c2ae', 'tile': '#b9b4a8', 'concrete': '#a29e95', 'glass': '#5c6e78', 'metal': '#9a9d9f', 'timber': '#8a6a4a', 'cladding': '#b4b4b0', 'glazed-brick': '#c9c4b4'}


class Wrong(Exception): pass


class Frame:
    """The building's own frame. `axis`: bearing of the v direction, -45 to 45; x, z: world metres of u = v = 0."""
    def __init__(self, x, z, axis): self.x, self.z, self.axis = x, z, axis; a = math.radians(axis); self.u, self.v = np.array([math.cos(a), math.sin(a)]), np.array([math.sin(a), -math.cos(a)])
    def world(self, p): p = np.asarray(p, float).reshape(-1, 2); return np.array([self.x, self.z]) + p[:, :1] * self.u + p[:, 1:] * self.v
    def own(self, w): d = np.asarray(w, float).reshape(-1, 2) - (self.x, self.z); return np.stack([d @ self.u, d @ self.v], 1)


FACEWORDS = {'windows', 'frame', 'bands', 'curtain', 'decks', 'blank', 'louvres', 'old', 'wall', 'panel', 'frames', 'glass', 'bay', 'win', 'sill', 'panes', 'pier', 'slab', 'deep', 'cell', 'shift', 'spandrel', 'fins', 'balcony', 'corners', 'accents', 'street', 'like', 'columns', 'blind'}
HEX = re.compile(r'^#?([0-9a-fA-F]{6})$'); NUM = r'-?(?:\d+\.?\d*|\.\d+)'


def words(line):
    line = re.sub(r'\([^)]*\)', ' ', line); line = re.sub(r'(?<=\d)\s*(?:metres|metre|m)\b', '', line); line = re.sub(rf'({NUM})\s*[x×]\s*({NUM})', r'\1x\2', line); line = re.sub(rf'({NUM})\s*,\s*({NUM})', r'\1,\2', line); return [w for w in re.split(r'[\s=;]+', line.replace(', ', ' ').strip().rstrip('.,')) if w and w not in ('and', 'with', 'of', 'is', 'the', 'to-the')]


class Tape:
    def __init__(self, line): self.w = words(line); self.i = 0; self.line = line
    def more(self): return self.i < len(self.w)
    def look(self): return self.w[self.i] if self.more() else ''
    def next(self): self.i += 1; return self.w[self.i - 1]
    def num(self, what, other=None):
        if self.more() and re.fullmatch(NUM, self.look()): return float(self.next())
        if other is not None: return other
        raise Wrong(f'{what} wants a number, not "{self.look()}"')
    def isnum(self): return self.more() and re.fullmatch(NUM, self.look()) is not None
    def pair(self, what):
        if self.more() and re.fullmatch(rf'{NUM}[x,]{NUM}', self.look()): return [float(v) for v in re.split('[x,]', self.next())]
        if self.isnum(): a = float(self.next()); return [a, self.num(what)]
        raise Wrong(f'{what} wants two numbers like 1.4x1.9, not "{self.look()}"')
    def hex(self):
        m = HEX.match(self.look()) if self.more() else None
        if m: self.i += 1; return '#' + m[1].lower()
    def stuff(self, what):
        m = ALIAS.get(self.look().lower(), self.look().lower())
        if m in STUFF: self.next(); return dict(material=m, colour=self.hex() or USUAL[m])
        c = self.hex()
        if c: return dict(material='cladding', colour=c)
        raise Wrong(f'{what} wants a material and a colour, like "brown-brick #7a5f4c", not "{self.look()}". Materials: {" ".join(STUFF)}')


def outline(t):
    """box u,v u,v ; or poly u,v u,v u,v …"""
    k = t.next(); p = []
    while t.more() and re.fullmatch(rf'{NUM},{NUM}', t.look()): p.append(t.pair(k))
    if k == 'box':
        if len(p) != 2: raise Wrong('box wants two opposite corners, like "box 0,0 24,18"')
        (a, b), (c, d) = p; p = [[min(a, c), min(b, d)], [max(a, c), min(b, d)], [max(a, c), max(b, d)], [min(a, c), max(b, d)]]
    elif len(p) < 3: raise Wrong('poly wants at least three corners, like "poly 0,0 24,0 24,18 9,18"')
    return p


def roof(t, r, n):
    k = t.look()
    if k in ROOFS: r['kind'] = t.next(); r.pop('was', None)
    elif k in ('pitched', 'gabled'): t.next(); r['kind'] = 'gable'
    elif k in ('spire', 'cone'): t.next(); r['kind'] = 'pyramid'
    else: raise Wrong(f'roof wants one of {" ".join(ROOFS)}, not "{k}"')
    if r['kind'] == 'flat': r.pop('rise', None)
    if t.isnum(): r['rise'] = t.num('rise')


def part(line, p):
    t = Tape(line)
    while t.more():
        k = t.look().lower()
        if k in ('box', 'poly'): p['shape'] = outline(t); p.pop('piece', None)
        elif k in ('whole', 'everything'): t.next(); p['shape'] = 'whole'; p.pop('piece', None)
        elif k == 'same': t.next()
        elif k in ('base', 'top'): t.next(); p[k] = t.num(k)
        elif k == 'height': t.next(); p['top'] = p.get('base', 0) + t.num(k)
        elif k in ('floors', 'storeys', 'levels'): t.next(); p['floors'] = int(round(t.num(k)))
        elif k in ('ground', 'first'): t.next(); p['first'] = t.num(k)
        elif k == 'roof': t.next(); roof(t, p.setdefault('roof', {'kind': 'flat'}), p)
        elif k in ('rise', 'plant', 'screen', 'crown'): t.next(); p.setdefault('roof', {'kind': 'flat'})['screen' if k == 'crown' else k] = t.num(k)
        elif k == 'to' or k == 'high': t.next(); p.setdefault('roof', {'kind': 'slope'})['to'] = side(t.next())
        elif k == 'lit': t.next(); p.setdefault('roof', {'kind': 'flat'})['lit'] = t.hex() or '#fff2dc'
        elif k in ('colour', 'color'): t.next(); c = t.hex(); p.setdefault('roof', {'kind': 'flat'})['colour'] = c or no('colour wants something like #5a5d60')
        elif k == 'face': t.next(); p['look'] = t.next().lower(); p['sides'] = {}
        elif k in ('n', 'e', 's', 'w', 'north', 'east', 'south', 'west'): t.next(); p.setdefault('sides', {})[k[0]] = t.next().lower()
        else: raise Wrong(f'I do not know "{t.look()}" in a part. It has: box, poly or whole, base, top, floors, ground, roof, rise, plant, screen, lit, colour, face, n e s w')
    return p


def no(s): raise Wrong(s)
def side(s): s = s.lower(); return s[0] if s[:1] in SIDES else no(f'a side is n, e, s or w, not "{s}"')


def face(line, f):
    t = Tape(line); walled = False  # the wall of this line has been named: a second one, after `street`, is the ground floor's
    while t.more():
        k = t.look().lower()
        if k in KINDS: t.next(); f['kind'] = k; f.pop('style', None)
        elif k in ('grid',): t.next(); f['kind'] = 'frame'; f.pop('style', None)
        elif k in ('ribbon', 'ribbons'): t.next(); f['kind'] = 'bands'; f.pop('style', None)
        elif k in ('old', 'style'):
            t.next(); s = t.next().lower(); f['style'] = s if s in STYLES else no(f'I do not know the style "{s}". There are: {" ".join(STYLES)}'); f.pop('kind', None)
        elif k in STYLES: t.next(); f['style'] = k; f.pop('kind', None)
        elif k in ('columns', 'order', 'pilasters'): t.next(); f['order'] = True
        elif k == 'blind': t.next(); f['blind'] = 'panels' if t.next() in ('panels', 'panel', 'windows') else 'arches'; f['kind'] = 'blank'; f.pop('style', None)
        elif k == 'like': t.next(); f['like'] = t.next().lower()
        elif k == 'wall': t.next(); f['wall'] = t.stuff('wall'); walled = True
        elif k in ('panel', 'panels', 'trim'): t.next(); f['panel'] = t.stuff(k)
        elif k in ('frames', 'mullions', 'window-frames'): t.next(); f['frame'] = t.hex() or no(f'{k} wants a colour like #2c2e30')
        elif k == 'glass': t.next(); f['glass'] = t.hex() or no('glass wants a colour like #5c6e78')
        elif k in ('bay', 'pier', 'slab', 'deep', 'spandrel', 'shift'): t.next(); f[k] = t.num(k)
        elif k == 'cell': t.next(); f['cell'] = int(t.num(k))
        elif k in ('win', 'window'): t.next(); a = t.pair('win'); f['win'] = [a[0], a[1], f.get('win', [0, 0, .5])[2]]
        elif k == 'sill': t.next(); s = t.num(k); f['win'] = [*f.get('win', [1.5, 1.9, 0])[:2], s]
        elif k == 'panes': t.next(); f['panes'] = [max(1, int(v)) for v in t.pair('panes')]
        elif k in ('fins', 'fin'):
            t.next(); q = dict(out=t.num('fins', .3))
            while t.more():
                if t.look() == 'every': t.next(); q['every'] = int(t.num('every'))
                elif HEX.match(t.look()): q['colour'] = t.hex()
                else: break
            f['fins'] = q
        elif k in ('balcony', 'balconies'):
            t.next(); r = t.look().lower()
            if r in ('none', 'no'): t.next(); f.pop('balcony', None); continue
            q = dict(kind=t.next().lower() if r in RAILS else 'glass')
            while t.more():
                w = t.look().lower()
                if w in ('every', 'at'): t.next(); q[w] = int(t.num(w))
                elif w in ('wide', 'out'): t.next(); q[w] = t.num(w)
                elif HEX.match(w): q['colour'] = t.hex()
                else: break
            f['balcony'] = q
        elif k in ('corners', 'corner'):
            t.next(); r = t.look().lower()
            if r in ('none', 'no'): t.next(); f.pop('corners', None); continue
            q = dict(kind=t.next().lower() if r in RAILS[:3] else 'glass', wide=3.)
            if t.look().lower() in ('balcony', 'balconies'): t.next()
            while t.more():
                w = t.look().lower()
                if w == 'wide': t.next(); q['wide'] = t.num(w)
                elif t.isnum(): q['wide'] = t.num('corners')
                elif HEX.match(w): q['colour'] = t.hex()
                else: break
            f['corners'] = q
        elif k in ('split', 'strips'):
            t.next(); q = []
            while t.more() and re.fullmatch(r'[A-Za-z][\w-]*', t.look()):
                n = t.w[t.i + 1] if t.i + 1 < len(t.w) else ''
                if re.fullmatch(NUM, n): q.append(dict(look=t.next().lower(), w=t.num('split')))
                elif t.look().lower() not in FACEWORDS: q.append(dict(look=t.next().lower(), w=1.))
                else: break
            if len(q) < 2: raise Wrong('split wants the strips from left to right, each with its width: "split white 8 blue 9 white 8"')
            f['split'] = q
        elif k in ('accents', 'accent'):
            t.next(); f['accents'] = []
            while t.more() and HEX.match(t.look()): f['accents'].append(t.hex())
        elif k in ('shopfront', 'street', 'foot'):
            t.next(); w = t.next().lower(); q = dict(kind=w if w in GROUNDS else no(f'{k} wants one of {" ".join(GROUNDS)}, not "{w}"'))
            stuff = lambda w: ALIAS.get(w.lower(), w.lower()) in STUFF or HEX.match(w)
            if walled and t.look().lower() == 'wall' and t.i + 1 < len(t.w) and stuff(t.w[t.i + 1]): t.next()  # "wall red-brick … street shops wall metal"
            if t.more() and stuff(t.look()): q['wall'] = t.stuff(k)
            f['ground'] = q
        else: raise Wrong(f'I do not know "{t.look()}" in a face. It has: {" ".join(KINDS)}, old <style>, wall, panel, frames, glass, bay, win, sill, panes, pier, slab, deep, cell, shift, spandrel, fins, balcony, corners, split, accents, street, like')
    return f


def read(text, draft, whole=None):
    """What a worker handed in, laid over the draft: (sheet, what could not be read, notes). A sheet: {parts: {A: …}, faces: {…}, gone, name}. `whole`: what the outline "whole" stands for."""
    s = json.loads(json.dumps(draft)); bad, notes = [], dict(sure=[], fine=False); s.pop('gone', None)
    text = re.sub(r'(?m)\s*(?:\s#(?![0-9a-fA-F]{6}\b)|//).*$', '', text)  # remarks, but not colours
    for line in text.split('\n'):
        l = line.strip().strip('`').strip().lstrip('-*• ')
        if not l: continue
        m = re.match(r'(?i)^(?:part\s+)?([A-Z])(\d?)\s*[: ]\s*(.*)$', l) if re.match(r'^(?:[Pp]art\s+)?[A-Z]\d?\s*(:|\s)', l) else None
        try:
            if re.match(r'(?i)^(fine|ok|as it is|right)\b', l): notes['fine'] = True
            elif re.match(r'(?i)^gone\b', l): s['gone'] = 'fenced' if re.search(r'(?i)hoard|fence|boards|building site|works', l) else True; s['parts'] = {}
            elif re.match(r'(?i)^sure\b', l): notes['sure'].append(re.sub(r'(?i)^sure\W*', '', l))
            elif re.match(r'(?i)^name\b', l): s['name'] = re.sub(r'(?i)^name\W*', '', l)[:60]
            elif re.match(r'(?i)^over\b', l): w = l[4:].lower().replace(':', ' '); s['over'] = [] if re.search(r'\bno(ne)?\b', w) else list(SIDES) if re.search(r'\b(all|everywhere)\b', w) else sorted({x[0] for x in re.findall(r'\b(n|e|s|w|north|east|south|west)\b', w)}, key=SIDES.index) or no('over wants the sides whose measured front is wrong, like: over n e')
            elif re.match(r'(?i)^only\b', l): keep = {x.upper() for x in re.findall(r'\b([A-Za-z]\d?)\b', l[4:])}; s['parts'] = {k: v for k, v in s['parts'].items() if k in keep}
            elif re.match(r'(?i)^drop\b', l):
                for x in re.findall(r'\b([A-Za-z]\d?)\b', l[4:]):
                    if x.upper() in s['parts']: del s['parts'][x.upper()]
                    elif x.lower() not in ('part', 'parts', 'and'): bad.append(f'drop: there is no part {x}')
            elif re.match(r'(?i)^face\s+', l):
                q = re.match(r'(?i)^face\s+([\w-]+)\s*:?\s*(.*)$', l); n = q[1].lower(); f = face(q[2], dict(s['faces'].get(n, {})) if not re.search(r'\blike\b', q[2]) else {}); base = f.pop('like', None)
                if base is not None: f = {**(s['faces'].get(base) or no(f'like: there is no face "{base}"')), **f}
                if f.get('kind') and f.get('style'): f.pop('style')
                s['faces'][n] = f
            elif m: n = (m[1] + m[2]).upper(); s['parts'][n] = part(m[3], dict(s['parts'].get(n, {})))
            else: bad.append(f'"{l[:60]}": a line begins with A:, face name:, drop, only, over, gone, sure or fine')
        except Wrong as e: bad.append(f'"{l[:40]}…": {e}')
        except (IndexError, ValueError): bad.append(f'"{l[:60]}": something is missing at the end')
    for n, f in s['faces'].items():
        for q in f.get('split', []):
            if q['look'] not in s['faces']: bad.append(f'face {n}: split names "{q["look"]}", and there is no such face. Write a line "face {q["look"]}: …"')
    for n, p in s['parts'].items():
        for w in [p.get('look'), *p.get('sides', {}).values()]:
            if w and w not in s['faces']: bad.append(f'part {n}: there is no face "{w}". Write a line "face {w}: …"')
        if p.get('shape') == 'whole': p.pop('shape'); p.update(whole or {})
        if 'top' not in p: bad.append(f'part {n}: top is missing')
        if 'shape' not in p and 'piece' not in p: bad.append(f'part {n}: a new part wants an outline, box or poly')
    return s, bad, notes


def g(v): return f'{round(float(v), 2):g}'


def tell(s, own=None):
    """A sheet as lines. `own(piece)` gives the corners of a piece of the map, for the plan."""
    out = []
    for n, p in s['parts'].items():
        l = f'{n}:'
        if 'shape' in p:
            q = p['shape']; xs, ys = sorted({round(a, 1) for a, _ in q}), sorted({round(b, 1) for _, b in q}); l += f' box {g(xs[0])},{g(ys[0])} {g(xs[1])},{g(ys[1])}' if len(q) == 4 and len(xs) == 2 and len(ys) == 2 else ' poly ' + ' '.join(f'{g(a)},{g(b)}' for a, b in q) if len(q) < 11 else f' (outline as on the plan, {len(q)} corners)'
        if p.get('base'): l += f' base {g(p["base"])}'
        l += f' top {g(p["top"])}'
        if p.get('floors'): l += f' floors {p["floors"]}'
        if p.get('first'): l += f' ground {g(p["first"])}'
        r = p.get('roof') or {}; l += f' roof {r.get("kind", "flat")}' + (f' rise {g(r["rise"])}' if r.get('rise') else '') + (f' to {r["to"]}' if r.get('to') else '') + ''.join(f' {k} {g(r[k])}' for k in ('plant', 'screen') if r.get(k)) + (f' colour {r["colour"]}' if r.get('colour') else '') + (f' lit {r["lit"]}' if r.get('lit') else '')
        if p.get('look'): l += f' face {p["look"]}' + ''.join(f' {a} {b}' for a, b in p.get('sides', {}).items())
        out.append(l)
    return '\n'.join(out + [f'face {n}: {tell_face(f)}' for n, f in s['faces'].items()] + (['over ' + ' '.join(s['over'])] if s.get('over') else []))


def tell_face(f):
    l = [f['kind'] if f.get('kind') else 'old ' + f['style'] if f.get('style') else '' if f.get('split') else 'windows']; st = lambda q: f'{q["material"]} {q["colour"]}'
    if f.get('order'): l.append('columns')
    if f.get('blind'): l.append('blind ' + f['blind'])
    if f.get('wall'): l.append('wall ' + st(f['wall']))
    if f.get('panel'): l.append('panel ' + st(f['panel']))
    if f.get('frame'): l.append('frames ' + f['frame'])
    if f.get('glass'): l.append('glass ' + f['glass'])
    for k in ('bay',):
        if f.get(k): l.append(f'{k} {g(f[k])}')
    if f.get('win'): l.append(f'win {g(f["win"][0])}x{g(f["win"][1])} sill {g(f["win"][2])}')
    if f.get('panes'): l.append(f'panes {f["panes"][0]}x{f["panes"][1]}')
    for k in ('pier', 'slab', 'deep', 'cell', 'shift', 'spandrel'):
        if f.get(k) is not None: l.append(f'{k} {g(f[k])}')
    if f.get('fins'): q = f['fins']; l.append(f'fins {g(q["out"])}' + (f' every {q["every"]}' if q.get('every') else '') + (f' {q["colour"]}' if q.get('colour') else ''))
    if f.get('balcony'): q = f['balcony']; l.append(f'balcony {q["kind"]}' + ''.join(f' {k} {g(q[k])}' for k in ('every', 'at', 'wide', 'out') if q.get(k) is not None) + (f' {q["colour"]}' if q.get('colour') else ''))
    if f.get('corners'): q = f['corners']; l.append(f'corners {q["kind"]} {g(q["wide"])}' + (f' {q["colour"]}' if q.get('colour') else ''))
    if f.get('split'): l.append('split ' + ' '.join(f'{q["look"]} {g(q["w"])}' for q in f['split']))
    if f.get('accents'): l.append('accents ' + ' '.join(f['accents']))
    if f.get('ground'): l.append('street ' + f['ground']['kind'] + (' ' + st(f['ground']['wall']) if f['ground'].get('wall') else ''))
    return ' '.join(l).strip()


def faces_used(s):
    used = {w for p in s['parts'].values() for w in [p.get('look'), *p.get('sides', {}).values()] if w}; return used | {q['look'] for w in used for q in s['faces'].get(w, {}).get('split', [])}


def card(s, frame, ids, seen='', sure=.8):
    """The card the game reads."""
    used = faces_used(s); parts = []
    for p in s['parts'].values():
        q = {}
        if 'shape' in p: q['ring'] = [round(float(v), 2) for v in frame.world(p['shape']).ravel()]
        else: q['piece'] = p['piece']
        if p.get('base'): q['base'] = round(p['base'], 2)
        q['top'] = round(p['top'], 2)
        for a in ('floors', 'first'):
            if p.get(a): q[a] = p[a] if a == 'floors' else round(p[a], 2)
        r = {k: v for k, v in (p.get('roof') or {}).items() if v not in (None, 0) and k != 'was'}
        if r: q['roof'] = r
        if p.get('look'): q['look'] = p['look']
        if p.get('sides'): q['sides'] = p['sides']
        parts.append(q)
    return dict(id=ids[0], of=ids, **({'name': s['name']} if s.get('name') else {}), axis=round(frame.axis, 1), parts=parts, **({'fenced': True} if s.get('gone') == 'fenced' and not parts else {}), looks={n: f for n, f in s['faces'].items() if n in used}, **({'seen': seen} if seen else {}), sure=sure)
