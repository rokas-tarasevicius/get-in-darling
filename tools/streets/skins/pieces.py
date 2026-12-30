"""The parts of a front that are never mixed from two pictures, and where one picture may end and the next begin."""
import numpy as np


def panes(front):
    """Windows with their frames: left, foot, right, head."""
    for h in front['houses']:
        for floor in (*h['storeys'], h['ground']):
            for w in floor.get('windows', floor.get('openings', [])):
                yield w['x'] - w['w'] / 2 - .06, w['y0'] - .06, w['x'] + w['w'] / 2 + .06, w['y1'] + .06


def above(front, top):
    """Where the ground floor ends: over the highest board. A section of a long front ends it where all of the front does."""
    if 'split' in front: return min(front['split'], top)
    y = max(h['ground']['top'] for h in front['houses'])
    for h in front['houses']:
        for s in h['ground'].get('shops', []):
            if s.get('fascia'): y = max(y, s['fascia']['y1'])
    return min(y + .04, top)


def units(front, split):
    """Boards, awnings, panes between doors, doors."""
    for h in front['houses']:
        g = h['ground']
        for o in g.get('openings', []): yield o['x'] - o['w'] / 2 - .06, max(0, o['y0'] - .06), o['x'] + o['w'] / 2 + .06, o['y1'] + .06
        for s in g.get('shops', []):
            b, a, foot = s.get('fascia'), s.get('awning'), g['top']
            if b: yield s['x0'], b['y0'], s['x1'], min(split, b['y1'] + .02); foot = min(foot, b['y0'])
            if a and a.get('out', 0) > .2:
                low = a['y'] - a.get('drop', a['out'] * .42) - a.get('edge', .15); yield a['x0'], low, a['x1'], a['y']
            cuts = [s['x0']]
            for d in sorted(s.get('doors', []), key=lambda d: d['x']): cuts += [d['x'] - d['w'] / 2, d['x'] + d['w'] / 2]
            cuts.append(s['x1'])
            for l, r in zip(cuts, cuts[1:]):
                if r - l > .2: yield l, 0., r, foot


def columns(front, split):
    """Shop by shop, house by house: each may end at a height of its own."""
    cuts = {0., front['length']}
    for h in front['houses']:
        cuts |= {h['x0'], h['x1']}
        for s in h['ground'].get('shops', []): cuts |= {s['x0'], s['x1']}
        o = sorted((w['x'] - w['w'] / 2, w['x'] + w['w'] / 2) for w in h['ground'].get('openings', []))
        if not h['ground'].get('shops') and h['x1'] - h['x0'] > 7: cuts |= {(a[1] + b[0]) / 2 for a, b in zip(o, o[1:]) if b[0] - a[1] > .3}
    out = []
    for c in sorted(min(front['length'], max(0., c)) for c in cuts):
        if not out or c - out[-1] > .7: out.append(c)
    out[-1] = front['length']
    return list(zip(out, out[1:]))


def level(front, y, split):
    """The nearest height at or above y at which no window of the upper floors is cut."""
    w = [(o['y0'] - .1, o['y1'] + .14) for h in front['houses'] for s in h['storeys'] for o in s['windows']]
    for _ in range(12):
        cut = [b for a, b in w if a < y < b - .001]
        if not cut: break
        y = max(cut)
    return max(y, split)


def piers(front, split):
    """Stretches of the upper floors between two uprights that cut no window: the columns of windows, and the wall between them."""
    spans = sorted((o['x'] - o['w'] / 2 - .08, o['x'] + o['w'] / 2 + .08) for h in front['houses'] for s in h['storeys'] for o in s['windows']); joined = []
    for a, b in spans:
        if joined and a <= joined[-1][1] + .1: joined[-1][1] = max(joined[-1][1], b)
        else: joined.append([a, b])
    cuts = sorted({0., front['length'], *(min(front['length'], max(0., v)) for j in joined for v in j)})
    return list(zip(cuts, cuts[1:]))


def clean(front, split, x0, x1, y):
    """Where a ground floor that is hidden below y ends: never through letters, and not with a sliver of a door, a window or an awning showing."""
    for a, b, c, d in sorted(units(front, split), key=lambda u: u[3]):
        if min(c, x1) - max(a, x0) < .3 * min(c - a, x1 - x0) or not b + .03 < y < d - .03: continue
        board = b > 1.6 and d > split - .3 and c - a > .8; alone = any(abs(o['x'] - (a + c) / 2) < .02 for h in front['houses'] for o in h['ground'].get('openings', []))
        if d - y < (.78 if board else .5 if alone else .3) * (d - b): y = d
    return y


def limit_cm(front):
    """Ten centimetres in the middle are more than an eye in a cab can see. Fifteen on a big stone front, whose windows are twice the size."""
    if 'limit' in front: return front['limit']
    widths = [w['w'] for h in front['houses'] for s in h['storeys'] for w in s['windows']]
    stone = any(h['wall'].get('material') in ('stone', 'ashlar', 'portland', 'portland-stone', 'limestone') for h in front['houses'])
    return 15 if front['length'] >= 12 and max(h['top'] for h in front['houses']) >= 16 and stone and widths and np.median(widths) >= 1.2 else 10
