"""Lambeth Palace as a driver sees it from the river side, and St Mary-at-Lambeth (the Garden Museum) beside it. 2026.
OSGB origin 530600, 179080, 3.88 m OD. Plans from OSM: Morton's Tower (1490) turned 16.5 degrees clockwise, 21.3 m wide,
the gate set back 6.2 m between two towers; the Great Hall (1663) turned 8, 13.6 by 30 m; Lollards' Tower, chapel and
Lauds' Tower; the church turned 7. Heights from the 1 m laser: gate towers 18.3, stair turret 22.3, hall ridge 16.8 and
lantern 23.2, Lollards' Tower 22.5, church tower 27.4. The hall's river front from a street photograph of 2016.
"""
from lib import *
from gothic import *

site = Site('lambeth-palace', 'Lambeth Palace', 530600, 179080, replaces=['w1472868037', 'w1174788216', 'w97809194', 'w97809196', 'w1174788219', 'w1174788217', 'w1174788220', 'w1175214880'], radius=80)
R, D, L, T, G, M = 'brick-red', 'stone-dark', 'lead', 'tile-red', 'glass-window', 'iron-black'
LOW = -1.9


def mullioned(x, z, w, h, **kw): return Window(x, z, w, h, frame=P, bars=(max(2, round(w / .6)), 2), bar=.06, reveal=.22, surround=.16, proud=.05, trim=P, hood=0, **kw)


def quoins(k, x, z0, z1, y=0., way=1):
    """Long and short stones up a corner; way 1 runs to the right."""
    if k.lod == 2: return
    if k.lod: k.box(P, (min(x, x + .4 * way), max(x, x + .4 * way)), (y - .05, y), (z0, z1), skip='back top bottom'); return
    with k.piece() as p:
        for i, w in enumerate((.62, .36)): k.box(P, (min(0, w * way), max(0, w * way)), (-.03, 0), (i * .36, i * .36 + .34), skip='back')
    k.stamp(p, [(x, y, z) for z in np.arange(z0, z1 - .5, .72)])


def gatehouse(k):
    """Morton's Tower. x along the front, y into it, both from the front left corner."""
    with k.at(-44.39, -58.31, yaw=-16.5):
        towers = ((0, 6.9), (15.05, 21.3)); H = 17
        for n, (a, b) in enumerate(towers):
            q = [(a, 0), (b, 0), (b, 13.4), (a, 13.4)]
            for i, w in k.edges(q):
                rows = [mullioned(w / 2 + d, z, 1.5, h) for z, h in ((1.2, 1.5), (4.6, 1.7), (8, 1.7), (11.3, 1.6), (14.3, 1.4)) for d in ((0,) if i % 2 == 0 else (-3.4, 2.6))]
                k.wall(R, [(0, LOW), (w, LOW), (w, H), (0, H)], rows if i != (1 if n == 0 else 3) else rows[::2])
                quoins(k, 0, 0, H); quoins(k, w, 0, H, way=-1)
            for z in (4, 7.4, 10.7, 13.9): band(k, q, z, .22, .1)
            band(k, q, 16.9, .3, .22); battlement(k, q, 17.1, 1.3, closed=True, mat=R, gap=.9); k.floor(L, q, z=17)
            if k.lod == 0:
                for i, w in k.edges(q):
                    for j in range(round(w / 1.8)): k.box(P, (w / round(w / 1.8) * (j + .22), w / round(w / 1.8) * (j + .78)), (-.05, .47), (18.4, 18.5))
        # the gate between them
        with k.at(0, 6.2):
            a, b = 6.9, 15.05; c = 11.4
            gate = Window(c, LOW, 3.7, 4.7 - LOW, 'tudor', 1.3, reveal=.9, fill='timber', frame=None, bars=(1, 1), surround=.42, proud=.16, trim=P, jamb=P, sooty=.55)
            post = Window(8.2, LOW, 1.35, 2.7 - LOW, 'tudor', .5, reveal=.6, fill='timber', frame=None, bars=(1, 1), surround=.26, proud=.12, trim=P, jamb=P, sooty=.55)
            big = Window(c - .5, 6.4, 4.4, 2.9, 'tudor', .9, reveal=.3, fill=G, frame=P, bars=(5, 2), bar=.07, surround=.26, proud=.1, trim=P)
            k.wall(R, [(a, LOW), (b, LOW), (b, 12.6), (a, 12.6)], [gate, post, big, mullioned(c - .5, 10.2, 1.7, 1.5)])
            if k.lod < 2: k.box(P, (c - 2.5, c + 2.5), (-.14, 0), (4.95, 5.12), skip='back'); [k.box(P, (c + s * 2.4 - .09, c + s * 2.4 + .09), (-.14, 0), (2.6, 5), skip='back') for s in SIDES]
            if k.lod == 0:
                for x in np.arange(c - 1.5, c + 1.6, .5): k.box(M, (x - .02, x + .02), (.86, .9), (0, 3.6), skip='back')
                k.box('timber', (c - .05, c + .05), (.8, .9), (LOW, 4.6), skip='back')
            band(k, [(a, 0), (b, 0)], 5.6, .25, .12, closed=False); band(k, [(a, 0), (b, 0)], 12.5, .3, .2, closed=False)
            battlement(k, [(a, 0), (b, 0)], 12.7, 1.2, mat=R, gap=.8); k.floor(L, [(a, 0), (b, 0), (b, 7.2), (a, 7.2)], z=12.6); k.wall(R, [(-b, LOW), (-a, LOW), (-a, 12.6), (-b, 12.6)]) if False else None
        with k.at(11, 13.4, yaw=180): k.wall(R, [(-4.1, LOW), (4.1, LOW), (4.1, 13.6), (-4.1, 13.6)], [Window(0, LOW, 3.7, 4.7 - LOW, 'tudor', 1.3, reveal=.6, fill='timber', frame=None, bars=(1, 1), surround=.4, trim=P, sooty=.5)])
        with k.at(5.6, 14.2): k.lathe(R, [(1.95, LOW), (1.95, 20.8)], n=8, turn=22.5); k.lathe(P, [(1.95, 20.7), (2.2, 20.9), (2.2, 21.2), (1.9, 21.3)], n=8, turn=22.5); k.lathe(R, [(2, 21.2), (2, 22.3), (1.6, 22.3)], n=8, turn=22.5)
        for x in (1.7, 19.6): k.chimney(R, 1.6, .9, 3.4, x, 10, 17, pots=3 if k.lod == 0 else 0)


def hall(k):
    """Juxon's Great Hall: brick and stone, round-headed Gothic windows between quoined buttresses, balls on the parapet, the great lantern."""
    with k.at(yaw=-8):
        x0, x1, y0, y1 = -11.2, 2.6, -37.8, -8.2; H = 9.4
        win = lambda x: Window(x, 2.6, 2.5, 5.4, 'round', 1.25, reveal=.35, fill=G, frame=None, bars=(1, 1), surround=.24, proud=.07, trim=P, lit=dark())
        def lights(o):
            tracery(k, o, 3, (4.1,), 'perp', y=.35)
        ring4 = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for i, w in k.edges(ring4):
            n = 5 if w > 20 else 2; off = 5.9 if i == 3 else 5.9
            xs = [off + (w - 2 * off) * (j + .5) / 4 for j in range(4)] if w > 20 else [w * .28, w * .72]
            os = [win(x) for x in xs]; k.wall(R, [(0, LOW), (w, LOW), (w, H), (0, H)], os); [lights(o) for o in os]
            if w > 20:
                for j in range(5):
                    x = off + (w - 2 * off) * j / 4; bx(k, P, x, 1.05, -.75, 0, LOW, H - .6, skip='bottom back'); bx(k, P, x, 1.35, -.95, .3, H - .7, H + .1)
                    if k.lod == 0:
                        with k.tint('#8c4634'): [k.box('brick-red', (x - .36, x + .36), (-.79, -.75), (z, z + .42), skip='back') for z in np.arange(1.2, 7.6, .86)]
                    bx(k, P, x, .8, -.75, .1, H + .1, H + 1.9, skip='bottom'); k.ball(P, .42, x, -.35, H + 2.45, n=k.pick(12, 6, 4)); k.lathe(P, [(.35, 0), (.16, .2)], x, -.35, H + 1.9, n=6)
        # the pedimented end bays towards the river
        for a, b in ((y0, y0 + 5.9), (y1 - 5.9, y1)):
            with k.on((x0 - 1.9, b), (x0 - 1.9, a)):
                w = b - a; o = win(w / 2); k.wall(R, [(0, LOW), (w, LOW), (w, H), (0, H)], [o]); lights(o); quoins(k, 0, 0, H - .6); quoins(k, w, 0, H - .6, way=-1)
                k.pediment(P, w + .3, 1.5, H + .1, .3, .3, y=0) if False else None
                with k.at(w / 2): k.pediment(P, w, 1.5, H, .3, .28)
                for s in (0, w): k.ball(P, .42, s, .5, H + 1.6, n=k.pick(12, 6, 4)); bx(k, P, s, .8, .1, .9, H, H + 1.2, skip='bottom')
                for s in (0, w):
                    with k.on((s, 1.9) if s == 0 else (s, 0), (s, 0) if s == 0 else (s, 1.9)): k.wall(R, [(0, LOW), (1.9, LOW), (1.9, H), (0, H)])
                k.floor(L, [(0, 0), (w, 0), (w, 1.9), (0, 1.9)], z=H)
        k.moulding(P, ring4, H - .75, .75, .5, 'cornice'); battlement(k, ring4, H, 1.45, closed=True, mat=R, gap=1.1)
        top = k.roof(offset(ring4, -.4), H - .1, [(T, None, 46)], rolls=T)
        c = ((x0 + x1) / 2, (y0 + y1) / 2 + 1)
        with k.at(*c):
            k.lathe(L, [(2.5, 13.4), (2.1, 15.2), (1.9, 15.6), (1.9, 16)], n=6)
            k.lathe('aluminium' if False else P, [(1.75, 15.9), (1.75, 18.6), (2.15, 18.8), (2.15, 19.1), (1.5, 19.3)], n=6); k.lathe(P, [(1.35, 19.2), (1.35, 21), (1.65, 21.2), (1.65, 21.4)], n=6); k.lathe(L, [(1.6, 21.4), (1.1, 22), (.35, 22.4), (.12, 23.4), (0, 24)], n=6)
            for i in range(6):
                with k.at(yaw=60 * i + 30):
                    for z, h, w, r in ((16.3, 2.1, 1.25, 1.75), (19.5, 1.3, .9, 1.35)):
                        with k.shade(.7): k.plate(G, rect(w, h, 0, z), y=-r * .866 - k.air, win=-400)
                        if k.lod == 0: [k.box(P, (x - .03, x + .03), (-r * .866 - .06, -r * .866), (z, z + h), skip='back') for x in (-w / 4, 0, w / 4)]
            k.tube('gilt', [(0, 0, 23.8), (0, 0, 25.4)], .05, n=4)


def court_gate(k):
    """The brick range with a stone oriel over an arch, between the hall and Morton's Tower."""
    with k.at(yaw=-6):
        q = [(-12.2, -47.2), (.2, -47.2), (.2, -38.3), (-12.2, -38.3)]
        for i, w in k.edges(q):
            k.wall(R, [(0, LOW), (w, LOW), (w, 11), (0, 11)], [Window(w / 2, LOW, 2.8, 4 - LOW, 'tudor', 1, reveal=.8, fill='timber' if i % 2 else None, frame=None, bars=(1, 1), surround=.3, trim=P, sooty=.5), mullioned(w / 2, 5.6, 2.4, 2.4)] if i == 3 else [mullioned(w * f, z, 1.5, 1.6) for f in (.28, .72) for z in (5.6, 8.6)])
        band(k, q, 10.8, .3, .2); battlement(k, q, 11, 1.2, closed=True, mat=R, gap=.8); k.floor(L, q, z=11)


def water_side(k):
    """Lollards' Tower in ragstone, the brick stair tower beside it, the chapel with its lancets."""
    for ring_, H, mat in (([(-24.84, 17.57), (-14.07, 16.21), (-12.62, 26.66), (-23.48, 27.83)], 20.8, D), ([(-26.01, 8.41), (-15.24, 7.05), (-14.07, 16.21), (-24.84, 17.57)], 16.4, R)):
        for i, w in k.edges(ring_):
            k.wall(mat, [(0, LOW), (w, LOW), (w, H), (0, H)], [mullioned(w * f, z, 1.3, 1.7) for f in (.3, .7) for z in np.arange(3.2, H - 2.5, 3.9)] if k.lod < 2 or i in (0, 3) else []); quoins(k, 0, 0, H); quoins(k, w, 0, H, way=-1)
        band(k, ring_, H - .1, .3, .2); battlement(k, ring_, H + .1, 1.3, closed=True, mat=mat, gap=.8); k.floor(L, ring_, z=H)
    k.lathe(D, [(1.9, LOW), (1.9, 23)], -15.5, 27.8, n=8); k.lathe(L, [(2, 23), (0, 24.6)], -15.5, 27.8, n=8)
    q = [(-9.6, 15.6), (7.52, 13.05), (10.18, 23.5), (-7.6, 25.9)]
    for i, w in k.edges(q):
        k.wall(D, [(0, LOW), (w, LOW), (w, 13), (0, 13)], [gothic(w * (j + .5) / 4 + d, 5 if d else 4.6, .8, 5 if d else 6, reveal=.4, lit=1) for j in range(4) for d in (-1, 0, 1)] if w > 14 else [gothic(w / 2 + d, 5, 1, 5.5, reveal=.4, lit=1) for d in (-2.6, -1.2, 0, 1.2, 2.6)])
    battlement(k, q, 13, 1.2, closed=True, mat=D, gap=.9); k.roof(offset(q, -.4), 13, [(L, None, 38)], gables=(1, 3), gable=D)
    # cloister range between hall and chapel, brick with mullioned windows
    q = [(-19.72, -6.7), (-10.47, -7.6), (-8.9, 5.3), (-15.24, 7.05), (-18.34, 3.65)]
    for i, w in k.edges(q): k.wall(R, [(0, LOW), (w, LOW), (w, 9), (0, 9)], [mullioned(w * (j + .5) / max(1, round(w / 3.2)), z, 1.4, 1.6) for j in range(max(1, round(w / 3.2))) for z in (1.6, 5.4)] if w > 3 else [])
    k.roof(offset(q, .1), 9, [(T, None, 40)])


def church(k):
    """St Mary-at-Lambeth: Kentish rag with pale dressings, a stair turret on the tower."""
    with k.at(-18, -71.2, yaw=-6.5):
        h = 3.7; q = rect(2 * h, 2 * h, 0, -h)
        for i, w in k.edges(q):
            os = [gothic(w / 2, 19.6, 1.9, 4, rise=1.3, reveal=.4, fill=M, sooty=.4), Window(w / 2, 11.5, .9, 1.9, 'pointed', .6, reveal=.3, frame=None, bars=(1, 1), lit=1)] + ([gothic(w / 2, LOW, 2, 3.2 - LOW, reveal=.6, fill='timber'), gothic(w / 2, 5.2, 2.4, 4.6, reveal=.4)] if i == 3 else [])
            k.wall(D, [(0, LOW), (w, LOW), (w, 26), (0, 26)], os); tracery(k, os[0], 2, (), 'geo')
            quoins(k, 0, 0, 26); quoins(k, w, 0, 26, way=-1)
            if k.lod < 2:
                for x in (.5, w - .5): bx(k, D, x, 1, -.9, 0, LOW, 9, skip='bottom back'); bx(k, D, x, .9, -.55, 0, 9, 17.5, skip='bottom back')
        for z in (4.4, 10.5, 18.4): band(k, q, z, .3, .16)
        band(k, q, 25.8, .35, .25); battlement(k, q, 26.1, 1.4, closed=True, mat=D, gap=.8); k.floor(L, q, z=26)
        k.lathe(D, [(1.35, LOW), (1.35, 29)], 3.4, 3.4, n=8, turn=22.5); k.lathe(P, [(1.35, 28.9), (1.6, 29.1), (1.6, 29.4), (1.2, 29.5)], 3.4, 3.4, n=8, turn=22.5); k.lathe(L, [(1.3, 29.4), (0, 31)], 3.4, 3.4, n=8)
    with k.at(0, 0, yaw=-6.5):       # nave and two aisles, gabled to the river
        for y0, y1, x0, z, top in ((-70.2, -63.3, -9.8, 11.5, 17.6), (-63.3, -57.6, -11.8, 7.2, 11.6), (-76.8, -70.2, -5.7, 7.2, 11.6)):
            x1 = 20.5; c = (y0 + y1) / 2
            k.quad('slate', (x0, y0, z), (x1, y0, z), (x1, c, top), (x0, c, top)); k.quad('slate', (x1, y1, z), (x0, y1, z), (x0, c, top), (x1, c, top))
            for a, b, x in (((x0, y1), (x0, y0), -1), ((x1, y0), (x1, y1), 1)):
                with k.on(a, b):
                    w = y1 - y0; o = gothic(w / 2, 3.2, w * .52, z - 1.6, reveal=.4, lit=.3)
                    k.wall(D, [(0, LOW), (w, LOW), (w, z), (w / 2, top + .3), (0, z)], [o]); tracery(k, o, 4 if w > 6 else 3, (), 'geo')
                    if k.lod < 2: k.trim(P, [(w, z), (w / 2, top + .3), (0, z)], [(0, -.4), (0, .12), (.25, .12), (.25, -.4)]); bx(k, D, 0, .9, -.9, 0, LOW, z - 1.5, skip='bottom back')
        for y, yaw in ((-76.8, 0), (-57.6, 180)):
            with k.at(7.4, y, yaw=yaw):
                k.wall(D, [(-13.1, LOW), (13.1, LOW), (13.1, 7.3), (-13.1, 7.3)], [gothic(-10.4 + 5.2 * i, 2.2, 2.4, 4.2, reveal=.4, lit=.3) for i in range(5)])
                if k.lod < 2: [bx(k, D, -13 + 5.2 * i, .8, -1, 0, LOW, 5.8, skip='bottom back') for i in range(6)]; band(k, [(-13.1, 0), (13.1, 0)], 7, .3, .2, closed=False)


def build(k):
    level(k)
    with k.label('gatehouse'): gatehouse(k)
    with k.label('hall'): hall(k)
    with k.label('court gate'): court_gate(k)
    with k.label('water side'): water_side(k)
    with k.label('church'): church(k)
    for c in k.parts['']: 
        c['c'][:, 3] *= {R: .42, T: .34, D: .52, P: .9}.get(c['mat'], 1)     # old brick is plum, not orange; rag is grey
        if c['mat'] == D: c['mat'] = P
    if k.lod: return
    for x, y, aim in ((-46, -70, (-41, -60, 8)), (-30, -74, (-27, -63, 8)), (-37, -72, (-33, -55, 6)), (-30, -26, (-13, -24, 7)), (-34, -70, (-21, -71, 14))): k.flood(x, y, .4, aim, 3000, 8000)


export(site, build, "Morton's Tower, the Great Hall, Lollards' Tower and St Mary-at-Lambeth. 2026. [exempt laser: battlements and finials]")
