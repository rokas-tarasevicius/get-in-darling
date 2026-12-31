"""From a worker's words to the map: corrections for the bake's own steps, new kerbs, posts; and what can be said against them in seconds."""
import math
import os
import sys

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); sys.path[:0] = [HERE, os.path.join(ROOT, 'tools/map')]
import items  # noqa: E402
from bake import edits, junctions  # noqa: E402

heading = lambda d: math.atan2(d[0], -d[1])
POST = {'signal': ('post', .09, 3.2), 'signal-ped': ('post', .09, 3.0), 'belisha': ('post', .08, 3.2), 'bollard': ('bollard', .09, 1.0), 'lamp': ('post', .09, 7.0), 'bin': ('post', .25, 1.1), 'bench': None}


class Place:
    """One junction: its arms by letter, and the way from the picture's grid to the map."""
    def __init__(self, base, it):
        self.base, self.it = base, it; self.arms, self.ins = items.arms(base, it['nodes']); self.end = {a: (i, k) for a, i, k, _ in self.arms}; self.end.update({n: (i, None) for n, i in self.ins}); self.nodes = set(it['nodes'])
    def world(self, p, shift=(0, 0)): return np.array([self.it['x'] + p[0] + shift[0], self.it['z'] - p[1] - shift[1]])
    def grid(self, x, z): return round(float(x - self.it['x']), 1), round(float(self.it['z'] - z), 1)
    def at(self, x, z): return '(%g, %g)' % self.grid(x, z)
    def ways(self, a):
        """(edge, direction in, direction out). For a short piece inside, in is from its first end to its second."""
        i, k = self.end[a]; return (i, 1, -1) if k in (1, None) else (i, -1, 1)
    def name(self, i, d=None):
        for a, j, k, _ in self.arms:
            if j == i: return a
        return next((n for n, j in self.ins if j == i), None)


def rounded(line, most=1.6, turns=2):
    """A kerb somebody has given corner by corner, with its corners cut the way kerbs are laid. Its ends stay, and nothing moves more than a hand or two."""
    p = np.asarray(line.coords)
    for _ in range(turns):
        q = [p[0]]
        for a, b, c in zip(p, p[1:], p[2:]):
            u, v = a - b, c - b; m, n = float(np.hypot(*u)), float(np.hypot(*v))
            if min(m, n) < .3 or u @ v > .35 * m * n: q.append(b); continue  # a sharp nose is meant to be one
            q += [b + u / m * min(most, .3 * m), b + v / n * min(most, .3 * n)]
        p = np.array(q + [p[-1]])
    out = LineString(p); return out if out.is_simple else line


def one_line(ops):
    """Two kerbs that begin or end in the same point are one kerb round a corner."""
    K = [list(map(tuple, o[1])) for o in ops if o[0] == 'kerb']; n = 0
    while n < len(K):
        for m in range(n + 1, len(K)):
            a, b = min(((a, b) for a in (K[n], K[n][::-1]) for b in (K[m], K[m][::-1])), key=lambda v: math.hypot(v[0][-1][0] - v[1][0][0], v[0][-1][1] - v[1][0][1]))
            if math.hypot(a[-1][0] - b[0][0], a[-1][1] - b[0][1]) < .4 and LineString(j := a + b[1:]).is_simple and j[0] != j[-1]: K[n] = j; K.pop(m); break
        else: n += 1
    return [('kerb', k) for k in K] + [o for o in ops if o[0] != 'kerb']


def mean(place, ops, shift=(0, 0), into=None):
    """The words as corrections. Returns (Edits, shapes, extras, objections)."""
    B, it, E = place.base, place.it, into or edits.Edits(); shapes, no = [], []; extra = dict(posts=[], gone=[], bollards=[], railings=[], materials=[], tracks=[]); W = lambda p: place.world(p, shift); poly = lambda pts: Polygon([W(p) for p in pts]); C, S = B.G['C'], B.G['S']
    along = lambda i, p: float(np.interp(LineString(C[i]).project(Point(*W(p))), np.r_[0, np.cumsum(np.hypot(*np.diff(C[i], axis=0).T))], S[i])); off = lambda i, p: LineString(C[i]).distance(Point(*W(p)))
    for o in one_line(ops):
        k = o[0]
        if k in ('island', 'road', 'pave', 'grass', 'cycle', 'box'):
            g = poly(o[1]); g = g if g.is_valid else g.buffer(0)
            if g.is_empty or g.geom_type != 'Polygon' or g.area < .4: no.append(f'the outline of "{k}" at {o[1][0]} crosses itself or is empty: give its corners in order, one after the other round it'); continue
            if g.area > 1500: no.append(f'"{k}" covers {g.area:.0f} m2: too big'); continue
            if k == 'box': [E.boxes.__setitem__(n, g) for n in it['nodes']]; continue
            if k == 'cycle': extra['tracks'].append(g); continue
            if k == 'grass': shapes.append(('pave', g)); extra['materials'].append(('grass', g)); continue
            shapes.append((k, g)); k == 'island' and E.islands.append(g)
        elif k == 'no box': [E.boxes.__setitem__(n, None) for n in it['nodes']]
        elif k == 'no island': shapes.append(('tarmac', Point(*W(o[1])).buffer(1.0)))
        elif k == 'kerb':
            g = LineString([W(p) for p in o[1]])
            if not g.is_simple: no.append(f'the kerb from {o[1][0]} crosses itself'); continue
            g = rounded(g)
            shapes.append(('kerb', g))
        elif k == 'arm':
            i = place.end[o[1]][0]
            if max(off(i, p) for p in o[2]) > 14: no.append(f'arm {o[1]} does not run there: its middle is more than 14 m away'); continue
            shapes.append(('arm', (i, np.array([W(p) for p in o[2]]), o[3])))
        elif k == 'middle':
            i = place.end[o[1]][0]
            if max(off(i, p) for p in o[2]) > 11: no.append(f'the middle of {o[1]} does not run there: that is more than 11 m beside it'); continue
            E.middles[i] = [tuple(W(p)) for p in o[2]]
        elif k == 'lanes':
            i, a, b = place.ways(o[1]); e = B.E[i]
            for d, n, w in ((a, o[2], 'in'), (b, o[3], 'out')):
                if n is None: continue
                has = e.fwd if d == 1 else e.back
                if n == 0: E.ways[i, d] = False; continue
                if not has and E.ways.get((i, d)) is None: E.ways[i, d] = True
                E.lanes[i, d] = (n, o[4].get(w))
        elif k == 'turns': i, a, b = place.ways(o[1]); E.turns[i, a] = [set(m) for m in o[2]]
        elif k == 'stop':
            i, a, b = place.ways(o[1]); end = place.end[o[1]][1]; end = 1 if end is None else end; L = float(S[i][-1])
            if isinstance(o[2], float): d = o[2]
            else:
                if off(i, o[2]) > 12: no.append(f'the stop line of {o[1]} at {o[2]} is not on that arm'); continue
                s = along(i, o[2]); d = L - s if end == 1 else s
            E.stop[i, end] = max(.6, d)
        elif k == 'crossings':
            i, a, b = place.ways(o[1]); end = place.end[o[1]][1]; L = float(S[i][-1]); line = C[i]; far = np.maximum(np.abs(line[:, 0] - it['x']), np.abs(line[:, 1] - it['z'])) <= it['r']; sin = S[i][far] if far.any() else np.array([0, L]); lo, hi = (0.0, float(sin.max()) + 3) if end in (0, None) else (float(sin.min()) - 3, L); lo, hi = max(0.0, lo), min(L, hi); walks = []
            for kind, p in o[2]:
                if off(i, p) > 14: no.append(f'the crossing at {p} is not on arm {o[1]}'); continue
                walks.append((along(i, p), kind))
            e = B.E[i]
            for q, n in ((0, e.a), (1, e.b)):  # a push-button crossing of its own at the end of the street: the road is cut there
                at_end = 0.0 if q == 0 else L
                if n in place.nodes or n not in B.G['mid'] or not lo - .1 <= at_end <= hi + .1: continue
                near = [w for w in walks if w[1] == 'signal' and abs(w[0] - at_end) < 7]; beside = [(j, m) for j, m in B.at[n] if j != i]; bare = lambda: [E.walks.setdefault(j, []).append((0, 1, []) if m == 0 else (float(S[j][-1]) - 1, float(S[j][-1]), [])) for j, m in beside]
                if not near: E.lights[n] = False; bare(); continue
                w = min(near, key=lambda w: abs(w[0] - at_end)); p = next(p for kind, p in o[2] if kind == 'signal' and abs(along(i, p) - w[0]) < 1e-6); far_ = 0.0
                if abs(w[0] - at_end) > .7: bare(); continue        # nearer than the map has it: the lights stay where the road is cut, the crossing and its stop line move
                if beside: j, m = beside[0]; far_ = along(j, p) if m == 0 else float(S[j][-1]) - along(j, p)
                walks = [w for w in walks if w not in near]
                if .7 < far_ < 7: E.walks.setdefault(j, []).append((0, far_ + 1.5, [(far_, 'signal')]) if m == 0 else (float(S[j][-1]) - far_ - 1.5, float(S[j][-1]), [(float(S[j][-1]) - far_, 'signal')]))  # further out
                else: lo, hi = (max(lo, 1.0), hi) if q == 0 else (lo, min(hi, L - 1.0))
            E.walks.setdefault(i, []).append((lo, hi, sorted(walks)))
        elif k == 'lights': E.lights.update({n: o[1] for n in it['nodes']})
        elif k == 'way':
            i, a, b = place.ways(o[1]); E.ways[i, a] = o[2] in ('in', 'both'); E.ways[i, b] = o[2] in ('out', 'both')
        elif k == 'turn':
            (i, p), (j, q) = place.end[o[1]], place.end[o[2]]; ends = lambda x, y: {B.E[x].a, B.E[x].b} & place.nodes if y is None else {B.E[x].b if y else B.E[x].a}; A, D = ends(i, p), ends(j, q); same = A & D
            if same: E.bans += [(i, n, j, o[3]) for n in same]; continue
            mid = [m for _, m in place.ins if {B.E[m].a, B.E[m].b} & A and {B.E[m].a, B.E[m].b} & D]
            if mid: E.through += [(i, m, j, o[3]) for m in mid]
            else: no.append(f'{o[1]}>{o[2]} takes more than one short piece inside the junction: say it for the pieces ({", ".join(n for n, _ in place.ins)})')
        elif k == 'post': extra['posts'].append((o[1], W(o[2]), o[3]))
        elif k == 'no post': extra['gone'].append((*W(o[1]), 1.2))
        elif k in ('bollards', 'railing'): extra['bollards' if k == 'bollards' else 'railings'].append(LineString([W(p) for p in o[1]]))
    # A crossing with lights at the mouth of a junction means that the junction has lights.
    if not any(o[0] == 'lights' for o in ops) and not any(n in B.node_group for n in it['nodes']):
        for o in ops:
            if o[0] == 'crossings' and any(k == 'signal' and min(np.hypot(*(W(p) - B.G['pos'][n][:2])) for n in it['nodes']) < 16 for k, p in o[2]) and not any(B.at[m] and m in B.G['mid'] and min(np.hypot(*(W(p) - B.G['pos'][m][:2])) for k, p in o[2] if k == 'signal') < 9 for m in (B.E[place.end[o[1]][0]].a, B.E[place.end[o[1]][0]].b)): E.lights.update({n: True for n in it['nodes']}); break
    return E, shapes, extra, no


def furnish(place, patch, view, extra):
    """Posts, bollards and railings somebody has seen, into the patch. A signal that is given for an arm replaces the machine's own ones for it."""
    B, G, of, no = place.base, view['G'], view['of'], []; T = B.ground; road = view['F']['road']; out = view['out']
    if patch is None: return no
    patch['rails'], patch['materials'], patch['tracks'] = [], list(extra['materials']), []
    for g in extra['tracks']:  # painted where it lies on the road, a track of its own beside it
        on, off = shapely.set_precision(g.intersection(road), .01), g.difference(road.buffer(.12))
        if on.area > .5: patch['materials'].append(('cycle', junctions.polys(on)))
        patch['tracks'] += [q for q in junctions.poly_parts(off) if q.area > 1]
    patch['gone'] = [tuple(float(v) for v in g) for g in extra['gone']]
    def stand(kind, p, h, variant=0, **more):
        if road.intersects(Point(*p).buffer(.12)): no.append(f'the {kind} at {place.at(*p)} stands in the road'); return
        y = float(T(np.array([p[0]]), np.array([p[1]]))[0]) + .12; patch['props'].append(dict(kind=kind, x=float(p[0]), z=float(p[1]), y=y, heading=float(h), variant=variant, **more))
        if POST.get(kind): s = POST[kind]; patch['solids'].append((s[0], float(p[0]), float(p[1]), s[1], s[2], y))
    given = {}
    for kind, p, face in extra['posts']:
        if kind != 'signal' and kind != 'signal-ped' or not isinstance(face, str):
            if kind.startswith('signal'): no.append('a signal has to face an arm: post signal 4,5 faces A'); continue
            stand(kind, p, math.radians(face) if isinstance(face, float) else 0.0, **({'length': 7.0} if kind == 'lamp' else {})); continue
        i, d, _ = place.ways(face); ls = [k for k, l in enumerate(G['lanes']) if view['sub'][l['edge']] == i and l['dir'] == d]; sig = [k for k in G['links'] if k['frm'] in ls and k['signal'] >= 0]
        if not sig: no.append(f'there are no lights for {face} in the game: say "lights yes" as well'); continue
        g = tuple(sorted(G['signals'][sig[0]['signal']]['nodes'])); l = G['lanes'][ls[0]]['pts']; way = l[-1][[0, 2]] - l[-2][[0, 2]]; phase = len(G['signals'][sig[0]['signal']]['phases']) - 1 if kind == 'signal-ped' else int(math.log2(sig[0]['phases'])) if sig[0]['phases'] else 0
        if (kind, face) not in given:
            given[kind, face] = 1; stop = l[-1][[0, 2]]; drop = [q for q in patch['props'] if q['kind'] == kind and q.get('group') == g and q['phase'] == phase and math.hypot(q['x'] - stop[0], q['z'] - stop[1]) < 18] if kind == 'signal' else []
            dead = {(round(q['x'], 2), round(q['z'], 2)) for q in drop}; patch['props'] = [q for q in patch['props'] if not any(q is r for r in drop)]; patch['solids'] = [s for s in patch['solids'] if (round(s[1], 2), round(s[2], 2)) not in dead]
        n = len(patch['props']); stand(kind, p, heading(-way) if kind == 'signal' else heading(way)); [q.update(group=g, phase=phase) for q in patch['props'][n:]]
    for l in extra['bollards']:
        for s in np.arange(0, l.length + .01, 1.5): q = l.interpolate(s); stand('bollard', np.array([q.x, q.y]), 0.0)
    for l in extra['railings']:
        c = np.asarray(l.coords)
        for a, b in zip(c, c[1:]):
            L = float(np.hypot(*(b - a))); m = max(1, math.ceil(L / 6)); d = (b - a) / max(L, 1e-6); n = np.array([-d[1], d[0]])
            for q in range(m if L > .4 else 0):
                p = a + d * L * (q + .5) / m
                if road.intersects(LineString([p - d * L / m / 2, p + d * L / m / 2])): no.append(f'the railing at {place.at(*p)} stands in the road'); continue
                y = float(T(np.array([p[0]]), np.array([p[1]]))[0]); patch['props'].append(dict(kind='railing', x=float(p[0]), z=float(p[1]), y=y + .12, heading=float(heading(n)), variant=0, length=L / m)); patch['rails'].append(('railing', float(p[0]), float(p[1]), L / m / 2, 1.2, float(heading(n)), y))
    return no


def out_of_the_way(place, patch, sc, extra):
    """Posts the machine or the map put where a cab now drives step aside, on to the pavement or the refuge beside them; what finds no room there goes. The ones a worker
    has given stay, and are objected to."""
    given = [p for _, p, _ in extra['posts']]; posts = [s for s in sc['solids'] if s[0] in ('post', 'bollard') and shapely.contains_xy(patch['area'], s[1], s[2]) and not any(math.hypot(s[1] - g[0], s[2] - g[1]) < .4 for g in given)]
    if not posts: return
    ways = [g for l in paths(place, sc).values() for p in l[:4] for g in [sweep(p)] if g is not None]
    if not ways: return
    ways = shapely.union_all(ways).buffer(.12); road = sc['road']; spot = lambda x, z: (round(x, 2), round(z, 2)); to = {}
    for s in posts:
        q = Point(s[1], s[2])
        if not ways.contains(q): continue
        here = np.array([s[1], s[2]]); best = None
        for r in np.arange(.2, 3.1, .2):
            for t in np.arange(0, 2 * math.pi, .35):
                g = here + r * np.array([math.cos(t), math.sin(t)]); G = Point(*g)
                if not ways.contains(G) and road.distance(G) > .16 and not any(h.distance(G) < .15 for h in sc['houses']) and shapely.contains_xy(patch['area'], *g): best = g; break
            if best is not None: break
        to[spot(s[1], s[2])] = best
    if not to: return
    own = {spot(q['x'], q['z']) for q in patch['props']} | {spot(s[1], s[2]) for s in patch['solids']}; props = []
    for q in patch['props']:
        k = spot(q['x'], q['z'])
        if k in to and to[k] is None: continue
        props.append(dict(q, x=float(to[k][0]), z=float(to[k][1])) if k in to else q)
    solids = [(s[0], float(to[k][0]), float(to[k][1]), *s[3:]) if k in to else s for s in patch['solids'] for k in [spot(s[1], s[2])] if not (k in to and to[k] is None)]
    for q in sc['props']:  # and what the map had here already
        k = spot(q['x'], q['z'])
        if k in to and k not in own and to[k] is not None: props.append(dict(q, x=float(to[k][0]), z=float(to[k][1]))); solids += [(s[0], float(to[k][0]), float(to[k][1]), *s[3:]) for s in posts if spot(s[1], s[2]) == k][:1]
    patch['props'], patch['solids'] = props, solids; patch['gone'] = list(patch.get('gone') or []) + [(x, z, .08) for x, z in to if (x, z) not in own]


# --- objections

def paths(place, sc):
    """Every way a cab can drive through the junction, from arm to arm: {(A, B): [points]}."""
    ins = {i for _, i in place.ins}; name = {i: a for a, i, _, _ in place.arms}; out = {}
    def follow(key, line, seen, a):
        for n in place.nodes:
            for k in sc['links'].get(n, []):
                if k['frm'] != key or not k['cab'] or k['turn'] == 'uturn': continue
                to = k['to']; l = next((q for q in sc['lanes'].get(to[:2], []) if q['index'] == to[2]), None)
                if l is None: continue
                p = np.concatenate([line, k['pts'][:, [0, 2]]])
                if to[0] in ins:
                    if to in seen: continue
                    follow(to, np.concatenate([p, l['pts'][:, [0, 2]]]), seen | {to}, a)
                elif to[0] in name: out.setdefault((a, name[to[0]]), []).append(np.concatenate([p, l['pts'][:, [0, 2]][:max(2, len(l['pts']) // 2)]]))
    for a, i, k, _ in place.arms:
        d = place.ways(a)[1]
        for l in sc['lanes'].get((i, d), []):
            if l['cab']: follow((i, d, l['index']), l['pts'][:, [0, 2]], set(), a)
    return out


def sweep(p, half=.95, ahead=.85, base=2.9, tail=.8):
    """The ground a cab covers along a path: its back wheels cut the corner."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; keep = np.r_[True, np.diff(s) > 1e-3]; p, s = p[keep], s[keep]
    if len(p) < 2 or s[-1] < 2: return None
    u = np.arange(0, s[-1], .5); f = np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], 1); d = p[1] - p[0]; r = f[0] - d / max(1e-6, np.hypot(*d)) * base; quads = []
    for q in f:
        v = q - r; L = float(np.hypot(*v)); v = v / max(L, 1e-6); r = q - v * base; n = np.array([-v[1], v[0]]) * half; quads.append(Polygon([q + v * ahead + n, q + v * ahead - n, r - v * tail - n, r - v * tail + n]))
    return shapely.union_all(quads[int(2 * base):] or quads)


def objections(place, sc, before, wanted, ops, final=False):
    """(hard, soft): what must not land, and what a worker should look at. `wanted` is the road as the worker drew it, before lanes were given their room."""
    it = place.it; hard, soft = [], []; b = shapely.box(it['x'] - it['r'], it['z'] - it['r'], it['x'] + it['r'], it['z'] + it['r']); now, was = paths(place, sc), paths(place, before); shut = {(o[1], o[2]) for o in ops if o[0] == 'turn' and not o[3]}; closed = {o[1] for o in ops if o[0] in ('way', 'lanes', 'turns')}
    if wanted is not None:
        room = sc['road'].difference(wanted.buffer(.12)).intersection(b); mine = shapely.union_all([LineString([place.world(p, place.shift) for p in [*o[1], *(o[1][:1] if o[0] != 'kerb' else [])]]).buffer(2.5) for o in ops if o[0] in ('kerb', 'island', 'road', 'pave', 'cycle') and len(o[1]) > 1])
        for g in sorted(shapely.get_parts(room), key=lambda g: -g.area)[:4]:
            if g.geom_type != 'Polygon' or g.area < 1.2 or g.buffer(-.28).is_empty: continue
            c = g.representative_point(); near = [(LineString(l['pts'][:, [0, 2]]).distance(c), place.name(k[0]), 'in' if place.name(k[0]) and place.ways(place.name(k[0]))[1] == k[1] else 'out') for k, ls in sc['lanes'].items() for l in ls if len(l['pts']) > 1 and l['cab'] and place.name(k[0])]
            who = min(near, default=(9, None, None))
            if not g.intersects(mine) and not (who[0] < 2.2 and closed): continue   # tarmac the game had there already, where nobody has said anything
            wide = 2 * g.area / max(.1, g.length); text = f"the kerb at {place.at(c.x, c.y)} lies in the way of " + (f"the lanes of {who[1]} {who[2]}" if who[1] and who[0] < 2.2 else "a turn") + f" (by about {max(wide, .3):.1f} m, {g.area:.0f} m2)"; bad = (wide > 1.1 or wide > .6 and g.area > 9) and not (final and wide < 3.5); (hard if bad else soft).append(text + (': wrong kerb, too many lanes, or does the arm run elsewhere (arm B x,y x,y wide 6.5)? If the photograph shows it plainly, send the same list with --final behind the item: the kerb stays yours and gives way only where a cab passes' if bad else '. It gave way that much; fine if the rest is right'))
    for o in ops:
        if o[0] != 'island': continue
        g = Polygon([place.world(p, place.shift) for p in o[1]]); g = g if g.is_valid else g.buffer(0); left = g.intersection(sc['islands']).area / max(.1, g.area)
        if left < .35 and final: soft.append(f'the island at {place.at(g.centroid.x, g.centroid.y)} is left out: cabs drive there')
        elif left < .35: hard.append(f'the island at {place.at(g.centroid.x, g.centroid.y)} lies in the path of cabs and is driven over: is it in the right place, or do the lanes beside it run somewhere else (arm B x,y x,y wide 6.5)? With --final behind the item the rest is taken without it')
        elif left < .75: soft.append(f'the island at {place.at(g.centroid.x, g.centroid.y)} was cut down to {left * 100:.0f} % because a lane passes there')
    for a, d in was:
        if (a, d) in now or (a, d) in shut or a == d or {a, d} & closed: continue
        soft.append(f'one could drive {a}>{d} before and cannot now')
    for a in {k[0] for k in was}:
        if not any(k[0] == a for k in now) and not any(o[0] == 'way' and o[1] == a and o[2] in ('out', 'shut') or o[0] == 'lanes' and o[1] == a and o[2] == 0 for o in ops): hard.append(f'whoever comes in from {a} cannot get out of the junction any more')
    solids = [s for s in sc['solids'] if s[0] in ('post', 'bollard', 'tree')]; tree = STRtree([Point(s[1], s[2]) for s in solids] or [Point(1e7, 1e7)]); full = sc['road'].union(shapely.union_all([g for g, lv in sc['over'].get('crossing', []) if lv < 0] or [Polygon()])).buffer(.15); told = 0
    for (a, d), l in now.items():
        for p in l[:3]:
            g = sweep(p)
            if g is None: continue
            g = g.intersection(b); up = polys_(g.difference(full)); hit = [solids[k] for k in tree.query(g, predicate='intersects')] if solids else []
            if hit and told < 3: hard.append(f'a cab going {a}>{d} hits the post at {place.at(hit[0][1], hit[0][2])}'); told += 1; break
            if up is not None and up.area > 2.2 and told < 3:
                old = max((polys_(sweep(q).intersection(b).difference(before['road'].buffer(.15))).area for q in was.get((a, d), [])[:3] if sweep(q) is not None and polys_(sweep(q).intersection(b).difference(before['road'].buffer(.15))) is not None), default=0)
                if up.area > old + 1.5: c = up.representative_point(); soft.append(f'a cab going {a}>{d} rubs the kerb at {place.at(c.x, c.y)}'); told += 1; break
    own = {i for _, i, _, _ in place.arms} | ins_(place); dark = [c for i in own for c in sc['walks'].get(i, []) if c['kind'] == 'signal' and (not c['group'] if 'group' in c else c['signal'] < 0)]
    for c in dark[:2]: hard.append(f"the crossing at {place.at((c['a'][0] + c['b'][0]) / 2, (c['a'][1] + c['b'][1]) / 2)} has two rows of studs but no lights belong to it: has the junction lights (lights yes)? If it stands alone in the street, leave it out and write a note")
    for o in ops:
        if o[0] == 'turns':
            i, d, _ = place.ways(o[1]); n = len(sc['lanes'].get((i, d), []))
            if n and n != len(o[2]): soft.append(f'{o[1]} has {n} lanes in, but you gave arrows for {len(o[2])}')
        if o[0] == 'lanes':
            i, a, _ = place.ways(o[1])
            for d, n, w in ((a, o[2], 'in'), (-a, o[3], 'out')):
                ls = sc['lanes'].get((i, d), [])
                if n and len(ls) != n: soft.append(f'{o[1]} {w}: the street carries {len(ls)} lanes in the game, not {n}')
                if n and len(ls) > 1: w_ = float(np.hypot(*(ls[0]['pts'][-1] - ls[1]['pts'][-1])[[0, 2]])); w_ < 2.25 and soft.append(f'the lanes of {o[1]} {w} come out only {w_:.1f} m wide: move the kerb or count again')
    return hard, soft


def ins_(place): return {i for _, i in place.ins}
def polys_(g): g = [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and not p.buffer(-.12).is_empty]; return shapely.union_all(g) if g else None


def facts(place, sc):
    """What the game thinks, as a short text."""
    B, it, out = place.base, place.it, []; G = B.G; way = paths(place, sc); deg = lambda b: 'N NE E SE S SW W NW'.split()[int((b + 22.5) // 45) % 8]
    for a, i, k, b in place.arms:
        e = B.E[i]; f, r, bf, br, cab, car, cb, crb, one = sc['sizes'][i]; n_in, n_out = (f, r) if k == 1 else (r, f); bus_in, bus_out = (bf, br) if k == 1 else (br, bf); cab_in, cab_out = (cab, cb) if k == 1 else (cb, cab); ls = sc['lanes'].get((i, place.ways(a)[1]), []); turn = []
        for l in ls:
            t = {q['turn'] for n in place.nodes for q in sc['links'].get(n, []) if q['frm'] == (i, l['dir'], l['index']) and q['turn'] != 'uturn'}; turn.append(''.join(c for c, w in (('L', 'left'), ('S', 'straight'), ('R', 'right')) if w in t) or '-')
        s = f"{a} {e.name or e.cls} ({deg(b)}{', ' + e.cls if e.cls == 'service' else ''}): " + (f"in {n_in}{' (kerb lane bus)' if bus_in else ''}" + ('' if cab_in else ' [no cabs]') if n_in else 'in 0') + ', ' + (f"out {n_out}{' (kerb lane bus)' if bus_out else ''}" + ('' if cab_out else ' [no cabs]') if n_out else 'out 0')
        if ls: p = ls[0]['pts'][-1]; s += f"; stops at {place.at(p[0], p[2])}, turns {' '.join(turn)}"
        w = [c for c in sc['walks'].get(i, []) if c['kind'] != 'informal' and max(abs((c['a'][0] + c['b'][0]) / 2 - it['x']), abs((c['a'][1] + c['b'][1]) / 2 - it['z'])) < it['r']]; s += '; crossings: ' + (', '.join(f"{c['kind']} {place.at((c['a'][0] + c['b'][0]) / 2, (c['a'][1] + c['b'][1]) / 2)}" for c in w) or 'none')
        out.append(s)
    for n, i in place.ins:
        e = B.E[i]; p, q = G['C'][i][0], G['C'][i][-1]; f, r = sc['sizes'][i][:2]; w = [c for c in sc['walks'].get(i, []) if c['kind'] != 'informal']; out.append(f"{n} inside, {e.name or e.cls}: from {place.at(*p)} to {place.at(*q)}: in {f}, out {r}" + (''.join(f"; {c['kind']} crossing {place.at((c['a'][0] + c['b'][0]) / 2, (c['a'][1] + c['b'][1]) / 2)}" for c in w)))
    lit = any(sc['groups'].get(n) is not None for n in it['nodes']); box = any(m['kind'] == 'box' and max(abs(m['pts'][:, 0].mean() - it['x']), abs(m['pts'][:, 2].mean() - it['z'])) < it['r'] * .7 for m in sc['marks']); isl = [p for p in shapely.get_parts(sc['islands']) if p.geom_type == 'Polygon' and p.area > .8 and max(abs(p.centroid.x - it['x']), abs(p.centroid.y - it['z'])) < it['r']]
    out += [f"Lights: {'yes' if lit else 'no'}. Yellow box: {'yes' if box else 'no'}. Islands: " + (', '.join(f"{place.at(p.centroid.x, p.centroid.y)} {p.area:.0f} m2" for p in isl[:8]) or 'none') + '.']
    every = [a for a, *_ in place.arms]; ins = [a for a in every if any(k[0] == a for k in way)]; outs = sorted({k[1] for k in way}); lost = [f'{a}>{d}' for a in ins for d in outs if a != d and (a, d) not in way]; out.append('Turns a cab can make: ' + ('all of ' + ' '.join(ins) + ' > ' + ' '.join(outs) + (f', except {" ".join(lost[:14])}' if lost else '') if way else 'none') + '.'); return out
