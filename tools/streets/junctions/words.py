"""The short language in which a worker says what a junction really looks like, and what it means for the map. Coordinates are metres on the picture's grid: x to the east, y to the north."""
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); sys.path[:0] = [HERE, os.path.join(ROOT, 'tools/map')]
NUM = r'[-+−]?\d+(?:\.\d+)?'
POINT = re.compile(rf'\(?\s*({NUM})\s*,\s*({NUM})\s*\)?')
VERBS = set('ok fine good same note shift arm middle kerb kerbs island islands no remove road pave pavement cycle track grass box lanes lane turns turn arrows stop stopline crossings crossing zebra lights light signals way post posts signal bollard bollards lamp bin bench belisha railing railings'.split())
POSTS = {'signal': 'signal', 'signals': 'signal', 'light': 'signal', 'ped': 'signal-ped', 'signal-ped': 'signal-ped', 'belisha': 'belisha', 'bollard': 'bollard', 'lamp': 'lamp', 'bin': 'bin', 'bench': 'bench'}
AREAS = ('island', 'road', 'pave', 'cycle', 'grass', 'box')
HELP = {'kerb': 'kerb 12,3 10,1.5 9,-2   (the true kerb line, two points or more)', 'island': 'island 3,1 5,1 5,4 3,4   (its outline, three points or more)', 'lanes': 'lanes A in 2 out 1', 'arm': 'arm B 12,-1 20,2.5 wide 6.5', 'middle': 'middle A 12,3   (a point on the line between the two directions of A)', 'turns': 'turns A LS R   (left kerb lane first)', 'stop': 'stop A 12.5,-3   (a point on the stop line)',
        'crossings': 'crossings A signal 14,2   or   crossings A zebra 14,2, signal 22,5   or   crossings A none', 'way': 'way A in | out | both | shut', 'turn': 'no turn A>C   or   turn A>C', 'post': 'post signal 4,5 faces A   or   no post 4,5', 'box': 'box 0,1 5,1 5,6 0,6   or   no box', 'lights': 'lights yes | no', 'shift': 'shift 0.8 -0.3'}


class Said:
    """One worker's answer, taken apart. `wrong` holds what could not be understood, in plain words."""
    def __init__(self): self.ops, self.wrong, self.fine, self.shift, self.notes = [], [], None, (0.0, 0.0), []


def points(t):
    """Points out of a line, and the words that are left."""
    p = [(float(a.replace('−', '-')), float(b.replace('−', '-'))) for a, b in POINT.findall(t)]; return p, POINT.sub(' ', t)


def parse(text, arms):
    """`arms` are the letters and numbers the junction has."""
    S = Said(); names = {a.upper(): a for a in arms}; talking = False
    for raw in text.replace('\r', '').split('\n'):
        for line in raw.split(';'):
            line = re.sub(r'^[\s\-*•>]+(?=[a-zA-Z])', '', line).split('#')[0].strip().rstrip('.')
            if not line or line.startswith('```'): continue
            first = re.split(r'[\s:,]', line.lower(), maxsplit=1)[0]
            if talking and first not in VERBS and S.notes: S.notes[-1] = (S.notes[-1] + ' ' + line)[:600]; continue  # a note may run over several lines
            talking = first in ('note', 'ok')
            if first == 'ok': S.notes.append(line[2:].strip(' :-,'))
            try: one(S, line, names)
            except ValueError as e: S.wrong.append(f'"{line[:70]}": {e}')
    return S


def one(S, line, names):
    low = line.lower(); w = low.split(); verb = w[0].rstrip(':'); no = verb in ('no', 'remove', 'not')
    if verb in ('ok', 'fine', 'good', 'same'): S.fine = line[len(w[0]):].strip(' :-') or 'as it is'; return
    if verb == 'note': S.notes.append(line[len(w[0]):].strip(' :')[:300]); return
    rest = line[len(w[0]):].strip(' :'); verb = (w[1].rstrip(':') if len(w) > 1 else '') if no else verb
    if no: rest = line.split(None, 2)[2] if len(w) > 2 else ''
    verb = {'crossing': 'crossings', 'lane': 'lanes', 'pavement': 'pave', 'pav': 'pave', 'zebra': 'crossings', 'islands': 'island', 'light': 'lights', 'signals': 'lights', 'track': 'cycle', 'kerbs': 'kerb', 'posts': 'post', 'stopline': 'stop', 'turnings': 'turns', 'arrows': 'turns'}.get(verb, verb); pts, left = points(rest)
    def arm(t):
        for q in re.findall(r'[A-Za-z0-9]+', t):
            if q.upper() in names: return names[q.upper()]
        raise ValueError(f'which arm? This junction has {" ".join(names.values())}')
    ask = lambda: ValueError('write it like this: ' + HELP.get(verb, HELP['kerb']))
    if verb == 'shift':
        v = [float(q.replace('−', '-')) for q in re.findall(NUM, rest)]
        if len(v) < 2: raise ask()
        if max(abs(v[0]), abs(v[1])) > 8: raise ValueError('more than 8 m is not a shift: give the junction up')
        S.shift = (v[0], v[1])
    elif verb in AREAS:
        if verb == 'box' and (no or re.search(r'\b(none|no)\b', left.lower())): S.ops.append(('no box',)); return
        if no:
            if not pts: raise ValueError(f'say where: no {verb} 3,4')
            if verb != 'island': raise ValueError('only islands can be taken away; draw the ground that is there instead (road …, pave …)')
            S.ops.append(('no island', pts[0])); return
        if len(pts) < 3: raise ask() if verb in HELP else ValueError(f'an area needs three points or more: {verb} 0,0 4,0 4,3')
        S.ops.append((verb, pts))
    elif verb == 'kerb':
        if len(pts) < 2: raise ask()
        S.ops.append(('kerb', pts))
    elif verb == 'arm':
        w = re.search(rf'\bwide\s*[:=]?\s*({NUM})', low)
        if len(pts) < 2 or not w: raise ValueError('write it like this: arm B 12,-1 20,2.5 wide 6.5   (the middle of its carriageway, two points or more, and how wide from kerb to kerb)')
        if not 2.6 <= float(w[1]) <= 26: raise ValueError('a carriageway is between 2.6 and 26 m wide')
        S.ops.append(('arm', arm(re.sub(r'\bwide\b.*', '', left)), pts, float(w[1])))
    elif verb == 'middle':
        if not pts: raise ask()
        S.ops.append(('middle', arm(left), pts))
    elif verb == 'lanes':
        a = arm(re.split(r'\b(in|out)\b', left.lower())[0] or left); q = {k: int(v) for k, v in re.findall(r'\b(in|out)\s*[:=]?\s*(\d)', left.lower())}
        if not q: raise ask()
        if max(q.values()) > 6: raise ValueError('more than six lanes?')
        bus = {k: not n for n, k in re.findall(r'\b(no\s+)?bus\s+(in|out)\b', left.lower())}; S.ops.append(('lanes', a, q.get('in'), q.get('out'), bus))
    elif verb == 'turns':
        t = re.findall(r'[A-Za-z0-9]+', left); a = arm(t[0] if t else ''); m = [q.upper().replace('A', 'S') for q in t[1:] if q.lower() not in ('in', 'left', 'to', 'right')]
        m = [''.join(c for c in 'LSRU' if c in q) for q in m if set(q) <= set('LSRU')]
        if not m or len(m) != len(t[1:]): raise ask()
        S.ops.append(('turns', a, m))
    elif verb == 'stop':
        a = arm(left); d = re.search(rf'({NUM})\s*(?:m\b|$)', left)
        if pts: S.ops.append(('stop', a, pts[0] if len(pts) == 1 else (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))))
        elif d and float(d[1]) > 0: S.ops.append(('stop', a, float(d[1])))
        else: raise ask()
    elif verb == 'crossings':
        a = arm(re.sub(r'\b(zebra|signal|signals|plain|none|at)\b', ' ', left.lower())); kinds = re.findall(r'\b(zebra|signal|plain|lights|pelican|puffin|toucan)s?\b', line.lower())
        if no or re.search(r'\bnone\b', left.lower()): S.ops.append(('crossings', a, [])); return
        kinds = [{'lights': 'signal', 'pelican': 'signal', 'puffin': 'signal', 'toucan': 'signal'}.get(k, k) for k in kinds]
        if not kinds or len(kinds) != len(pts): raise ask()
        S.ops.append(('crossings', a, list(zip(kinds, pts))))
    elif verb == 'lights': S.ops.append(('lights', not (no or re.search(r'\b(no|none|off)\b', left.lower()))))
    elif verb == 'way':
        k = re.search(r'\b(in|out|both|shut|closed|two)\b', left.lower())
        if not k: raise ask()
        S.ops.append(('way', arm(left[:k.start()] or left), {'closed': 'shut', 'two': 'both'}.get(k[1], k[1])))
    elif verb == 'turn':
        q = re.findall(r'([A-Za-z0-9]+)\s*(?:>|->|→|to)\s*([A-Za-z0-9]+)', left)
        if not q: raise ask()
        for a, b in q:
            if a.upper() not in names or b.upper() not in names: raise ValueError(f'which arms? This junction has {" ".join(names.values())}')
            S.ops.append(('turn', names[a.upper()], names[b.upper()], not no))
    elif verb == 'post' or verb in POSTS:
        if not pts: raise ValueError(HELP['post'])
        if no: S.ops.append(('no post', pts[0])); return
        kind = next((POSTS[q] for q in [verb, *left.lower().split()] if q in POSTS), None)
        if not kind: raise ValueError('which kind? ' + ', '.join(sorted(set(POSTS.values()))))
        f = re.search(r'faces?\s+([A-Za-z0-9]+)', left); face = None
        if f: face = names.get(f[1].upper()) or (float(f[1]) if re.fullmatch(NUM, f[1]) else None)
        if kind.startswith('signal') and face is None: raise ValueError('a signal looks at the arm it is for: post signal 4,5 faces A')
        for p in pts: S.ops.append(('post', kind, p, face))
    elif verb in ('railing', 'railings', 'bollards'):
        if len(pts) < 2: raise ValueError(f'{verb} needs a line: {verb} 1,2 6,4')
        S.ops.append(('railing' if verb != 'bollards' else 'bollards', pts))
    else: raise ValueError(f'"{verb}" is not one of the words: ok, shift, arm, middle, kerb, island, no island, road, pave, cycle, lanes, turns, stop, crossings, lights, way, turn, no turn, box, no box, post, no post, bollards, railing, note')
