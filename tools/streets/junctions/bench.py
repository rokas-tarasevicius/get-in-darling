"""The bench: holds the finished map in memory and answers questions about junctions, each in a process of its own, many at a time.
  bench.py serve            runs until $STREETS/junctions/stop-bench exists; loads the map again when it has been baked anew
  bench.py ask '<json>'     one question, for example {"do": "prepare", "key": "j0001"}"""
import gc
import glob
import json
import math
import os
import pickle
import select
import signal
import socket
import sys
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../..')); sys.path[:0] = [HERE, os.path.join(ROOT, 'tools/map')]
STREETS = os.environ.get('STREETS', 'data/work/streets'); LINE = os.path.join(STREETS, 'junctions'); ITEMS = os.path.join(LINE, 'items'); SAID = os.path.join(LINE, 'accepted'); DOOR = os.path.join(LINE, 'bench.sock'); BACK = os.path.join(LINE, 'bench-prep.sock')
for d in (ITEMS, SAID): os.makedirs(d, exist_ok=True)
base = None
B8 = lambda it, m=0: (it['x'] - it['r'] - m, it['z'] - it['r'] - m, it['x'] + it['r'] + m, it['z'] + it['r'] + m)


def load(p, other=None):
    try: return json.load(open(p))
    except (OSError, ValueError): return other
def save(p, v): t = f'{p}.{os.getpid()}'; json.dump(v, open(t, 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(t, p)


_items = None
def item(key):
    global _items
    if _items is None: _items = {i['key']: i for i in load(os.path.join(LINE, 'items.json'), [])}
    return _items[key]
def accepted(): return {os.path.basename(f)[:-5]: load(f) for f in glob.glob(os.path.join(SAID, 'j*.json'))}


def tracks(it, patches=()):
    from bake import osm; from bake.tiles import cycle_tracks, seen_tracks
    keep = osm._o
    try: osm._o = base.cut_osm(B8(it, 5)); return [g for _, g in seen_tracks(cycle_tracks(B8(it, 5)), [g for p in patches for g in p.get('tracks') or []])]
    finally: osm._o = keep


def drawn(it, sc, how, path, photo=None, tr=None):
    import plan
    from items import arms
    tr = tracks(it) if tr is None else tr; S = plan.Sheet(it, photo)
    if how == 'game': plan.ground(S, sc, tr)
    elif how == 'both': plan.outlines(S, sc, tr)
    S.grid(); S.names(*arms(base, it['nodes']), base.G); return S.save(path)


def do_prepare(q):
    """Everything a worker needs to see of one junction."""
    import cv2, numpy as np; from shapely.geometry import Point
    import align, houses, meaning, photo; from bake import junctions
    it = item(q['key']); x, z, r = it['x'], it['z'], it['r']; d = os.path.join(ITEMS, it['key']); os.makedirs(d, exist_ok=True); t0 = time.time(); place = meaning.Place(base, it); sc = junctions.scene(base, B8(it, 11)); tr = tracks(it); meta = dict(key=it['key'], at=time.time()); [os.remove(f) for f in glob.glob(d + '/*.jpg') + glob.glob(d + '/eyes.done')]
    ids = [c[0] for c in photo.choose(x, z, r)]; shots = photo.fetch(ids); cover = 0.0
    if len(shots) >= 2:
        round_ = junctions.scene(base, (x - 60, z - 60, x + 60, z + 60)); H = align.Heights(x, z); off, _ = align.frame(round_['houses'], x, z)
        def sky(l): v = align.by_sky(l, H, base.ground, off, reach=9.0); return v and (v[0] - off, 1.0 if v[3] > .9 and v[2] < 5.5 else 1.8 if v[3] > .4 else 3.5)
        w = houses.settle(shots, photo.fetch(photo.company(x, z, r, ids), wide=2048), round_['houses'], round_['road'], x, z, r, base.ground, sky) or align.settle(shots, sc, x, z, r, base.ground); meta['stand'] = w
        if shots:
            im, who = photo.above(shots, x, z, r, base.ground); g = (np.arange(im.shape[0]) + .5) / 20 - r; X, Z = np.meshgrid(x + g, z + g); import shapely; near = np.hypot(X - x, Z - z) < r * .85; road = shapely.contains_xy(sc['road'], X[::8, ::8], Z[::8, ::8]) & near[::8, ::8]; cover = float((who[::8, ::8] >= 0)[road].mean()) if road.any() else 0.0
            if cover > .3: cv2.imwrite(d + '/raw.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 90]); drawn(it, sc, 'photo', d + '/1-ground.jpg', im, tr); drawn(it, sc, 'both', d + '/3-both.jpg', im, tr)
    meta['cover'] = round(cover, 2); drawn(it, sc, 'game', d + '/2-game.jpg', None, tr); used = {p['id']: p for p, _ in shots}; eyes = []
    order = sorted((a for a in place.arms if (base.E[a[1]].fwd if a[2] == 1 else base.E[a[1]].back)), key=lambda a: ('trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential').index(base.E[a[1]].cls) if base.E[a[1]].cls in ('trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential') else 9)[:3]
    for a, i, k, _ in order:  # what a driver sees who comes in from here
        p = base.G['C'][i] if k == 0 else base.G['C'][i][::-1]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; m = min(s[-1], 21); e = np.array([np.interp(m, s, p[:, 0]), np.interp(m, s, p[:, 1])]); best = min(shots, key=lambda c: math.hypot(c[0]['x'] - e[0], c[0]['z'] - e[1]) + .8 * (max([v[0]['year'] for v in shots]) - c[0]['year']), default=None)
        if best is None or math.hypot(best[0]['x'] - e[0], best[0]['z'] - e[1]) > 9: continue
        c, im = best; inner = p[0]; yaw = math.degrees(math.atan2(inner[0] - c['x'], -(inner[1] - c['z']))); see(im, c, yaw, d + f'/cab-{a}-photo.jpg'); eyes.append(dict(arm=a, x=c['x'], z=c['z'], height=c['h'], yaw=yaw, pitch=-7, fov=84, seen=c['seen'], id=c['id'], by=c['by']))
    if not eyes: eyes = flats(it, place, d)
    meta.update(eyes=eyes, by=sorted({p['by'] for p in used.values() if p['by']} | {e['by'] for e in eyes if e.get('by')}), ids=sorted(used)[:40], seen=sorted({p['seen'][:7] for p in used.values()}), kind='ground' if cover > .3 else 'eyes' if eyes else 'blind', sure=meta.get('stand', {}).get('sure', 9))
    head = [f"{it['key']}  {it['name']}", ('The ground was photographed ' + ', '.join(meta['seen'][-4:]) + f"; {round(cover * 100)} % of the road is seen. {'The photograph lies on the house walls' if meta['sure'] < 1 else 'The photograph may lie ' + str(meta['sure']) + ' m beside the house walls'}." if cover > .3 else 'Nobody has photographed the ground here from close by. There are only views along the street: ' + ', '.join(sorted({e['seen'][:7] for e in eyes})) if eyes else 'No photographs.'), 'What the game has now:']
    open(d + '/facts.txt', 'w').write('\n'.join(head + ['  ' + l for l in meaning.facts(place, sc)]) + '\n'); joined(d, meta); save(d + '/meta.json', meta); return dict(ok=True, kind=meta['kind'], cover=meta['cover'], sure=meta['sure'], eyes=len(eyes), seconds=round(time.time() - t0, 1))


def see(im, c, yaw, path, pitch=-7, fov=84, w=900, h=506):
    """A plain picture out of a 360 degree one."""
    import cv2, numpy as np, photo
    f = w / 2 / math.tan(math.radians(fov / 2)); u, v = np.meshgrid(np.arange(w) - w / 2 + .5, np.arange(h) - h / 2 + .5); y, p = math.radians(yaw), math.radians(pitch); X, Y, Z = u, -v * math.cos(p) + f * math.sin(p), f * math.cos(p) + v * math.sin(p); dx, dz = math.cos(y) * X + math.sin(y) * Z, math.sin(y) * X - math.cos(y) * Z
    a, b = photo.look(c, im.shape[1], im.shape[0], dx.astype(np.float32), Y.astype(np.float32), dz.astype(np.float32)); cv2.imwrite(path, cv2.remap(im, a, b, cv2.INTER_AREA, borderMode=cv2.BORDER_WRAP), [cv2.IMWRITE_JPEG_QUALITY, 80])


def flats(it, place, d):
    """Ordinary photographs that look into the junction, where no 360 degree camera has been."""
    import cv2, numpy as np, photo
    from source import download
    q = photo.around(it['x'], it['z'], 42, pano=False); out = []
    if not len(q): return out
    dist = np.hypot(q['x'] - it['x'], q['z'] - it['z']); yaw = np.degrees(np.arctan2(it['x'] - q['x'], -(it['z'] - q['z']))); off = np.abs((q['angle'] - yaw + 180) % 360 - 180); year = 1970 + q['time'] / photo.YEAR; ok = np.nonzero((dist > 9) & (off < 34))[0]; ok = ok[np.argsort(-(year[ok] - .02 * off[ok] - .03 * np.abs(dist[ok] - 20)))]; pick = []
    for k in ok:
        if all(abs((yaw[k] - yaw[o] + 180) % 360 - 180) > 45 for o in pick): pick.append(k)
        if len(pick) == 4: break
    if not pick: return out
    try: info = photo.ask([str(q['id'][k]) for k in pick], 'id,captured_at,creator,computed_geometry,thumb_1024_url')
    except RuntimeError: return out
    for k in pick:
        m = info.get(str(q['id'][k])); a = min(place.arms, key=lambda a: abs((a[3] - (yaw[k] + 180) + 180) % 360 - 180))[0]
        if not m or not m.get('thumb_1024_url'): continue
        try: im = cv2.imdecode(np.frombuffer(download(m['thumb_1024_url']), np.uint8), 1)
        except RuntimeError: continue
        name = a + ''.join('2' for o in out if o['arm'][0] == a); im = cv2.resize(im, (900, round(900 * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA)[-600:]; cv2.imwrite(d + f'/cab-{name}-photo.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, 80]); out.append(dict(arm=name, x=float(q['x'][k]), z=float(q['z'][k]), height=1.7, yaw=float(q['angle'][k]), pitch=0, fov=70, seen=time.strftime('%Y-%m-%d', time.gmtime(m['captured_at'] / 1000)), id=m['id'], by=(m.get('creator') or {}).get('username', '')))
    return out


def joined(d, meta):
    """Photograph above, the game from the same eye below, where the game's view has been drawn already."""
    import cv2, numpy as np
    for n, e in enumerate(meta['eyes']):
        a, b = (cv2.imread(f) if os.path.exists(f) else None for f in (f"{d}/cab-{e['arm']}-photo.jpg", f"{d}/cab-{e['arm']}-game.jpg"))
        if a is None: continue
        im = a
        if b is not None: b = cv2.resize(b, (900, round(900 * b.shape[0] / b.shape[1]))); im = np.vstack([a, np.full((6, 900, 3), 255, np.uint8), b])
        cv2.rectangle(im, (0, 0), (330, 24), (0, 0, 0), -1); cv2.putText(im, f"from {e['arm']}, {e['seen'][:7]}" + ('; below: the game' if b is not None else ''), (6, 17), cv2.FONT_HERSHEY_SIMPLEX, .5, (255, 255, 255), 1, cv2.LINE_AA)
        for q in (80, 70, 60, 50, 40, 30):
            ok, j = cv2.imencode('.jpg', im, [cv2.IMWRITE_JPEG_QUALITY, q])
            if len(j) < 148_000: break
        open(f"{d}/{4 + n}-from-{e['arm']}.jpg", 'wb').write(j.tobytes())
def do_join(q): d = os.path.join(ITEMS, q['key']); m = load(d + '/meta.json'); joined(d, m); open(d + '/joined.done', 'w').write(str(m['at'])); return dict(ok=True)
def do_hold(q):
    """An accepted answer cut out of the map again, after the map was baked anew."""
    A = accepted(); s = A.get(q['key'])
    if not s: return dict(ok=False)
    p, *_ = made(q['key'], s, A); hold(q['key'], s, p); return dict(ok=True)


def made(key, said, others):
    """The patch for one junction, with what has been said about its neighbours in mind. Returns (patch, view, objections of the translation, Place)."""
    import meaning, shapely; from bake import junctions; from shapely.geometry import Point
    it = item(key); E = meaning.edits.Edits(); shapes, no, all_ = [], [], []
    # Everybody's drawings go down in one and the same order, the oldest first: where two people have drawn the same stretch of kerb, the patches of both then say the same about it.
    for k, s in junctions.beside(it, {**{k: s for k, s in others.items() if k != key}, key: dict(said, at=said.get('at', 9e9))}):
        p = meaning.Place(base, it if k == key else item(k)); p.shift = tuple(s['shift']); _, sh, ex, n_ = meaning.mean(p, s['ops'], p.shift, E); shapes += sh; all_.append((p, ex))
        if k == key: place, mine, no = p, ex, n_
    ex = mine; spots = [Point(*p).buffer(2.5) for _, p, _ in ex['posts']] + [Point(x, z).buffer(2.5) for x, z, _ in ex['gone']] + [l.buffer(2.5) for l in ex['bollards'] + ex['railings']] + [g.buffer(1.5) for _, g in ex['materials']] + [g.buffer(.5) for g in ex['tracks']]; boxes = [E.boxes[n] for n in it['nodes'] if E.boxes.get(n) is not None]
    p, v = junctions.small(base, it['nodes'], E, shapes, force=any(o[0] in ('box', 'no box') for o in said['ops']), also=shapely.union_all(spots + [g.buffer(1) for g in boxes]) if spots or boxes else None)
    if p is not None:
        for q, e in all_:
            if q is not place: e = dict(e, posts=[o for o in e['posts'] if p['area'].contains(Point(*o[1]))], gone=[g for g in e['gone'] if p['area'].contains(Point(g[0], g[1]))], bollards=[l for l in e['bollards'] if p['area'].contains(l)], railings=[l for l in e['railings'] if p['area'].contains(l)], materials=[m for m in e['materials'] if m[1].intersects(p['area'])], tracks=[g for g in e['tracks'] if g.intersects(p['area'])])
            keep = (p.get('rails') or [], p.get('materials') or [], p.get('gone') or [], p.get('tracks') or []); n = meaning.furnish(q, p, dict(v, out=None), e); p['rails'], p['materials'], p['gone'], p['tracks'] = keep[0] + p['rails'], keep[1] + p['materials'], keep[2] + p['gone'], keep[3] + p['tracks']; no += n if q is place else []
        meaning.out_of_the_way(place, p, junctions.scene(base, B8(it, 9), [p]), ex)
    return p, v, no, place


def on_edge(im, it, pts, shift):
    """How far a line drawn along a kerb lies beside the strongest edge in the photograph: (metres, to which side, how clear)."""
    import cv2, numpy as np
    g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.6); p = np.asarray(pts, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    if s[-1] < 2.5: return None
    u = np.arange(.4, s[-1] - .3, .25); q = np.stack([np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])], 1); d = np.gradient(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1); t = np.arange(-1.3, 1.31, .05); P = q[:, None] + n[:, None] * t[None, :, None]; X, Y = ((P[..., 0] + it['r']) * 20).astype(np.float32), ((it['r'] - P[..., 1]) * 20).astype(np.float32); v = cv2.remap(g, X, Y, cv2.INTER_LINEAR, borderValue=0); e = np.abs(np.gradient(v, axis=1)); e[v < 4] = 0; e = np.clip(e / (np.percentile(e, 92) + 1), 0, 1); m = cv2.GaussianBlur(e.mean(0).reshape(1, -1), (0, 0), 1.6)[0]; m = m * np.exp(-(t / 1.1) ** 2); k = int(m.argmax()); return float(t[k]), n[len(n) // 2], float(m[k] / (np.median(m) + 1e-6))


def do_submit(q):
    import cv2; import numpy as np; import meaning, words; from bake import junctions
    t0 = time.time(); it = item(q['key']); d = os.path.join(ITEMS, it['key']); place = meaning.Place(base, it); S = words.parse(q['text'], list(place.end))
    if S.wrong and not q.get('final'): return dict(ok=False, hard=['NOT READ ' + w for w in S.wrong[:8]], soft=[], seconds=round(time.time() - t0, 1))
    if not S.ops and not S.fine and any(S.shift) and os.path.exists(d + '/raw.jpg'):  # only a look: how does the photograph lie then?
        near = [w for k, s in accepted().items() if math.hypot(s['x'] - it['x'], s['z'] - it['z']) < 130 for w in [cached(k)] if w is not None]; sc = junctions.scene(base, B8(it, 9), near); drawn(shifted(it, S.shift), sc, 'both', d + '/result.jpg', cv2.imread(d + '/raw.jpg'), tracks(it, near)); return dict(ok=False, look=True, hard=[], soft=[], picture=True, seconds=round(time.time() - t0, 1))
    if not S.ops and S.fine and not q.get('final') and os.path.exists(d + '/raw.jpg'): return dict(ok=False, hard=['Really everything? Follow the pink line all the way round in 3-both: is it nowhere more than half a metre off the photographed kerb for more than three metres? Every island, crossing, lane and arrow there? Then send ok again with --final behind the item. If not, say what differs.'], soft=[], seconds=0)
    if not S.ops and not S.fine: return dict(ok=False, hard=['Nothing was said. If everything is right already: ok'], soft=[], seconds=0)
    said = dict(key=it['key'], who=q['who'], text=q['text'][:6000], ops=S.ops, shift=S.shift, notes=S.notes, x=it['x'], z=it['z'], nodes=it['nodes'], at=time.time())
    if not S.ops: return dict(ok=True, hard=[], soft=[], same=True, said=said, seconds=round(time.time() - t0, 1))
    others = accepted(); p, v, no, place = made(it['key'], said, others)
    if p is None: return dict(ok=not no, hard=no, soft=[] if no else ['nothing in the game changes by this: it was like that already'], same=True, said=said, seconds=round(time.time() - t0, 1))
    b = B8(it, 9); near = [w for k in others if k != it['key'] and math.hypot(others[k]['x'] - it['x'], others[k]['z'] - it['z']) < 130 for w in [cached(k)] if w is not None]; before = junctions.scene(base, b, near); sc = junctions.scene(base, b, near + [p]); hard, soft = meaning.objections(place, sc, before, v['R']['road'], S.ops, bool(q.get('final'))); cut = lost_streets([p])
    if cut: hard.append('no cab can get to or from ' + ', '.join(cut[:4]) + ' any more')
    raw = cv2.imread(d + '/raw.jpg'); (soft if q.get('final') else hard).extend(no)   # what cannot be built is left out then, and the rest is kept
    if raw is not None:
        for o in S.ops:
            if o[0] not in ('kerb', 'island'): continue
            f = on_edge(raw, it, list(o[1]) + ([o[1][0]] if o[0] == 'island' else []), S.shift)
            if o[0] == 'kerb' and f and f[2] > 3.2 and abs(f[0]) > .3: m = f[1] * f[0]; soft.append(f"the kerb from ({o[1][0][0]:g}, {o[1][0][1]:g}): the edge in the photograph runs about {abs(f[0]):.1f} m further {'east' if m[0] > .1 else 'west' if m[0] < -.1 else ''}{' and ' if min(abs(m)) > .1 else ''}{'north' if m[1] > .1 else 'south' if m[1] < -.1 else ''}")
    after = d + '/result.jpg'; tr = tracks(it, near + [p])
    if raw is not None: drawn(shifted(it, S.shift), sc, 'both', after, raw, tr)
    else: drawn(it, sc, 'game', after, None, tr)
    drawn(it, sc, 'game', d + '/result-plan.jpg', None, tr)
    ok = not hard and not S.wrong
    if ok: hold(it['key'], said, p)
    return dict(ok=ok, hard=hard, soft=soft, said=said, facts=meaning.facts(place, sc), change=change(before, sc), picture=True, seconds=round(time.time() - t0, 1))


def shifted(it, s): return dict(it, x=it['x'] + s[0], z=it['z'] - s[1])


def change(a, b):
    """What a worker's words did, in a few numbers."""
    c = lambda s: {k: sum(m['kind'] == k for m in s['marks']) for k in ('zebra', 'stop', 'giveway', 'arrow', 'box')}; x, y = c(a), c(b); post = lambda s: sum(p['kind'] == 'signal' for p in s['props']); return ', '.join([f"road +{b['road'].difference(a['road']).area:.0f} -{a['road'].difference(b['road']).area:.0f} m2", f"islands {a['islands'].area:.0f} -> {b['islands'].area:.0f} m2"] + [f'{k} {x[k]} -> {y[k]}' for k in x if x[k] != y[k]] + ([f'signals {post(a)} -> {post(b)}'] if post(a) != post(b) else []))


def lost_streets(patches):
    """Names of streets a cab could reach before and cannot now, asked of the whole map."""
    import numpy as np; from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import connected_components
    G = base.G; gone = {g for p in patches for g in p['edges']}; nodes = {n for p in patches for n in p['nodes']}; ids, ok, name = {}, [], []
    def add(g, d, i, live): ids[g, d, i] = len(ok); ok.append(live); name.append(g)
    for k, l in enumerate(G['lanes']):
        if l['edge'] not in gone: add(l['edge'], l['dir'], l['index'], bool(G['live']['cab'][k]))
    for p in patches:
        for (g, d), ls in p['lanes'].items(): [add(g, d, l['index'], bool(p['edge'][g]['cab' if d == 1 else 'cab_back'])) for l in ls]
    a = [(ids[x, d, i], ids[x, d, i + 1]) for (x, d, i) in ids if (x, d, i + 1) in ids]; a += [(v, u) for u, v in a]; key = lambda k: (G['lanes'][k]['edge'], G['lanes'][k]['dir'], G['lanes'][k]['index'])
    a += [(ids[key(k['frm'])], ids[key(k['to'])]) for k in G['links'] if k['cab'] and k['node'] not in nodes and key(k['frm']) in ids and key(k['to']) in ids] + [(ids[k['frm']], ids[k['to']]) for p in patches for k in p['links'] if k['cab'] and k['frm'] in ids and k['to'] in ids]; ok = np.array(ok); a = [(u, v) for u, v in a if ok[u] and ok[v]]; n = len(ok); _, lab = connected_components(csr_matrix((np.ones(len(a)), np.array(a).T), shape=(n, n)), directed=True, connection='strong'); main = np.bincount(lab[ok]).argmax(); bad = {name[k] for k in np.nonzero(ok & (lab != main))[0]}; shut = {g for p in patches for g in p['edges'] if not (p['edge'][g]['cab'] or p['edge'][g]['cab_back'])}
    return sorted({base.E[g].name or base.E[g].cls for g in bad - shut})


def hold(key, said, p): os.makedirs(os.path.join(LINE, 'patches'), exist_ok=True); t = os.path.join(LINE, 'patches', key + f'.{os.getpid()}'); pickle.dump(dict(base=base.made, at=said['at'], patch=p), open(t, 'wb'), 5); os.replace(t, os.path.join(LINE, 'patches', key + '.pkl'))
def cached(key):
    try: q = pickle.load(open(os.path.join(LINE, 'patches', key + '.pkl'), 'rb'))
    except (OSError, EOFError, pickle.UnpicklingError): return None
    return q['patch'] if q['base'] == base.made else None


def do_refresh(q):
    """The game's side of a dossier again, with everything in it that has been accepted round about."""
    import cv2; import meaning; from bake import junctions
    it = item(q['key']); d = os.path.join(ITEMS, it['key']); place = meaning.Place(base, it); near = [p for k, s in accepted().items() if s and math.hypot(s['x'] - it['x'], s['z'] - it['z']) < 130 for p in [cached(k)] if p is not None]; sc = junctions.scene(base, B8(it, 9), near); tr = tracks(it, near); raw = cv2.imread(d + '/raw.jpg') if os.path.exists(d + '/raw.jpg') else None; drawn(it, sc, 'game', d + '/2-game.jpg', None, tr)
    if raw is not None: drawn(it, sc, 'both', d + '/3-both.jpg', raw, tr)
    head = open(d + '/facts.txt').read().split('What the game has now:')[0]; mine = load(os.path.join(SAID, it['key'] + '.json')); back = None if mine else load(os.path.join(LINE, 'refused', it['key'] + '.json')); open(d + '/facts.txt', 'w').write(head + 'What the game has now:\n' + '\n'.join('  ' + l for l in meaning.facts(place, sc)) + '\n' + (f"Somebody has said before:\n{mine['text'].strip()}\n" if mine else '') + (f"Somebody has said before (with the shift in it):\n{back['text'].strip()}\nBut on the finished map {local(it, back)}. Keep what is right in it, mend what causes that, and hand in the whole list.\n" if back else '')); return dict(ok=True)


def local(it, back):
    """Why the tests of the map sent an answer back, with the places on the worker's own grid."""
    why, _, at = str(back.get('why')).partition(' @ ')
    try: q = sorted({(round(x - it['x'] - back['shift'][0]), round(it['z'] - z - back['shift'][1])) for x, z in json.loads(at)})
    except (ValueError, KeyError, TypeError): q = []
    return why + (' at ' + ' '.join(f'({x}, {y})' for x, y in q[:6]) if q else '')


def do_facts(q): import meaning; from bake import junctions; it = item(q['key']); return dict(ok=True, facts=meaning.facts(meaning.Place(base, it), junctions.scene(base, B8(it, 9))))
def do_ping(q): return dict(ok=True, made=base.made, pid=os.getppid())


AT_ONCE, PREPS, NEED = int(os.environ.get('BENCH_AT_ONCE', 6)), int(os.environ.get('BENCH_PREPS', 3)), float(os.environ.get('BENCH_NEED', 4))
def free(): return next(int(l.split()[1]) for l in open('/proc/meminfo') if l.startswith('MemAvailable')) / 1e6   # GB


def serve():
    global base
    from bake import junctions; import align, houses, photo
    stop = os.path.join(LINE, 'stop-bench'); os.path.exists(stop) and os.remove(stop); [os.remove(d) for d in (DOOR, BACK) if os.path.exists(d)]; signal.signal(signal.SIGCHLD, signal.SIG_DFL); tiles = os.path.join(junctions.common.WORK, 'tiles_zone1.pkl')
    base = junctions.Base(); photo.catalogue(); photo.poses(); align.field(); houses.table(); gc.collect(); gc.freeze(); doors = {d: socket.socket(socket.AF_UNIX) for d in (BACK, DOOR)}; [(s.bind(d), os.chmod(d, 0o660), s.listen(64), s.setblocking(False)) for d, s in doors.items()]; json.dump(os.getpid(), open(os.path.join(LINE, 'bench.pid'), 'w')); print(time.strftime('%H:%M:%S'), 'the bench is open', flush=True); kids = {}
    while not os.path.exists(stop):
        for k in list(kids):
            if os.waitpid(k, os.WNOHANG)[0]: kids.pop(k)
        if abs(os.path.getmtime(tiles) - base.made) > 1 and time.time() - os.path.getmtime(tiles) > 60: print(time.strftime('%H:%M:%S'), 'the map was baked anew: loading it', flush=True); os.execv(sys.executable, [sys.executable, '-W', 'ignore', os.path.abspath(__file__), 'serve'])
        # Workers first. Preparing goes on behind them, a few at a time, and only while there is memory: a preparation needs 1 GB of its own (measured), the map 2.5 once for all; the others wait at the door.
        n = sum(d == BACK for d in kids.values()); open_ = [d for d, ok in ((DOOR, len(kids) - n < AT_ONCE), (BACK, n < PREPS and len(kids) < AT_ONCE + 2 and free() > (NEED + 2 if n else NEED))) if ok]; ready = select.select([doors[d] for d in open_], [], [], .5)[0] if open_ else time.sleep(.2) or []
        d = next((d for d in open_ if doors[d] in ready), None)
        if not d: continue
        try: c, _ = doors[d].accept()
        except BlockingIOError: continue
        pid = os.fork()
        if pid: kids[pid] = d; c.close(); continue
        try:
            [s.close() for s in doors.values()]; c.settimeout(900); os.nice(5 if d == BACK else 0); f = c.makefile('rw'); q = json.loads(f.readline())
            try: a = globals()['do_' + q['do']](q)
            except Exception as e: a = dict(ok=False, error=f'{type(e).__name__}: {e}', trace=traceback.format_exc()[-1500:])
            f.write(json.dumps(a, default=float, ensure_ascii=False) + '\n'); f.flush()
        except Exception: traceback.print_exc()
        finally: os._exit(0)


def ask(q, wait=900):
    """One question, asked again when the bench was closed over it to load a new map."""
    for left in (3, 2, 1, 0):
        try: return ask_once(q, wait)
        except (ConnectionResetError, BrokenPipeError, EOFError):
            if not left: raise RuntimeError('the bench gave no answer')
            time.sleep(3)


def ask_once(q, wait):
    for n in range(150):  # it takes a minute or two to load the map
        try: s = socket.socket(socket.AF_UNIX); s.settimeout(wait); s.connect(BACK if q['do'] in ('prepare', 'hold', 'join') else DOOR); break
        except (FileNotFoundError, ConnectionRefusedError): time.sleep(2)
    else: raise RuntimeError('the bench is closed: tools/streets/junctions/service.sh start bench')
    f = s.makefile('rw'); f.write(json.dumps(q, ensure_ascii=False) + '\n'); f.flush(); a = f.readline()
    if not a.strip(): raise EOFError  # its child was killed, for want of memory
    return json.loads(a)


if __name__ == '__main__':
    if sys.argv[1:2] == ['serve']: serve()
    elif sys.argv[1:2] == ['ask']: print(json.dumps(ask(json.loads(sys.argv[2])), ensure_ascii=False, indent=1))
    else: print(__doc__)
