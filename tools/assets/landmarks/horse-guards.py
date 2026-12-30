"""Horse Guards, Whitehall (William Kent, 1759), as in 2026. OSGB origin 530088, 180090, 4.04 m OD.
OSM w133153176, turned 12.6 degrees anticlockwise. In that frame x runs to Whitehall and the axis of the arch is y 2.4.
Front ranges x 13.6..25.6 on either side of a court 30.6 m wide, cornice 10.8 and roof 13.3 m; centre block x -23..0
with its cornice at 13.3 m, pavilions with pyramid roofs to 19.6, the octagonal clock tower to 31.3 (1 m laser).
Openings from street photographs of April 2024 and the parade photographs on Commons.
"""
from lib import *

site = Site('horse-guards', 'Horse Guards', 530088, 180090, replaces=['w133153176', [(530108.5, 180086.5), (530115.5, 180086.5), (530115.5, 180093.5), (530108.5, 180093.5)], [(530105.5, 180101.5), (530112.5, 180101.5), (530112.5, 180108.5), (530105.5, 180108.5)]], radius=75)
P, L, S, M, G, D = 'stone-portland', 'lead', 'slate', 'iron-black', 'glass-window', 'stone-dark'
LOW, SIDES = -2.2, (-1, 1)


def sash(x, z, w, h, **kw):
    return Window(x, z, w, h, frame='paint', tint='#e8e6df', reveal=.22, **{'bars': (3, max(2, round(h / .55))), 'sill': .12, **kw})


def rustic(k, w, z0, z1, x=0, y=0., step=.62):
    """Deep joints across a rusticated wall."""
    if k.lod: return
    with k.shade(.38):
        for z in np.arange(z0 + step, z1 - .1, step): k.plate(P, rect(w, .05, x + w / 2, z), y=y - .012)


def cornice(k, ring, z, h=.6, out=.5, closed=True):
    k.moulding(P, ring, z, h, out, 'cornice', closed=closed)
    if k.lod == 0 and out > .4:
        with k.piece() as d: k.box(P, (-.09, .09), (-out * .62, 0), (z + h * .18, z + h * .36), skip='back')
        for a, b in (zip(ring, list(ring[1:]) + [ring[0]]) if closed else zip(ring, ring[1:])):
            w = float(np.hypot(*np.subtract(b, a)))
            if w < 1.5: continue
            with k.on(a, b): k.stamp(d, [(.3 + (w - .6) * i / max(1, round(w / .5)), 0, 0) for i in range(round(w / .5) + 1)])


def venetian(k, x, z, big=True):
    """Kent's three-light window in a blind arch: returns the openings."""
    s = 1 if big else .82
    return [Window(x, z, 1.35 * s, 3.3 * s, 'round', frame='paint', tint='#e8e6df', bars=(3, 5), reveal=.3, surround=.14), sash(x - 1.45 * s, z, .8 * s, 2.45 * s, bars=(2, 4)), sash(x + 1.45 * s, z, .8 * s, 2.45 * s, bars=(2, 4))]


def relief(k, x, z, y=0., big=True):
    if k.lod == 2: return
    s = 1 if big else .82
    k.trim(P, [(x + a, z + 2.45 * s + b) for a, b in head_curve(4.5 * s, 'round', n=k.pick(8, 3, 1))[0]], [(-.05, -.02), (-.05, .1), (.22, .12), (.26, -.02)], y=y)
    for a in (-2.05, -.88, .88, 2.05): k.box(P, (x + a * s - .1, x + a * s + .1), (y - .09, y), (z, z + 2.5 * s), skip='back')
    for a in SIDES: k.box(P, (x + a * 1.45 * s - .72 * s, x + a * 1.45 * s + .72 * s), (y - .16, y), (z + 2.48 * s, z + 2.72 * s), skip='back')


def pyramid(k, ring, z, pitch=24): k.roof(offset(ccw(ring), .1), z, [(S, None, pitch)])


def body(k, x0, x1, y0, y1, z, faces, roof='flat'):
    """A block of the plan; `faces` maps an edge (0 south, 1 east, 2 north, 3 west) to its openings, given its width."""
    ring = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i, w in k.edges(ring):
        os = faces.get(i, lambda w: [])(w); k.wall(P, [(0, LOW), (w, LOW), (w, z), (0, z)], os if k.lod < 2 else [])
        if k.lod == 2:
            for o in os: k.plate(o.fill, rect(o.w, o.h, o.x, o.z), y=-k.air, win=-1 - round(1000 * k.random.random()))
    if roof == 'flat': k.floor(L, ring, z=z)
    return ring


# ---------------------------------------------------------------- parts

def wing(k, s):
    """The range on Whitehall, mirrored for the north one: x 13.7..25.6, 18.5 m along the street."""
    y0, y1, front = 15.2, 33.8, 41.4
    arch3 = lambda w, n=7: [Window(w * (i + .5) / n, 1.1, 1.55, 2.6, 'round', frame='paint', tint='#e8e6df', bars=(4, 5), reveal=.35) for i in range(n)]
    up = lambda w, n: [sash(w * (i + .5) / n, 5.7, 1.3, 2.75) for i in range(n)]
    street = lambda w: arch3(w) + [sash(x, 5.7, 1.3, 2.75, surround=.17, proud=.1) for x in (2, 5.6, w / 2 - 3.1, w / 2, w / 2 + 3.1, w - 5.6, w - 2)]
    end = lambda w: arch3(w, 3) + up(w, 3)
    ring = body(k, 13.7, 25.6, y0, front, 10.4, {0: end, 1: street, 2: end, 3: lambda w: up(w, 5) + [sash(w * (i + .5) / 5, 1.2, 1.2, 2) for i in range(5)]}, roof='')
    k.moulding(P, ring, 4.45, .35, .16, 'string'); k.moulding(P, ring, 5.35, .22, .1, 'string'); cornice(k, ring, 10.2, .65, .5)
    k.roof(offset(ring, .25), 10.8, [(S, None, 21)])
    with k.on((25.6, y0), (25.6, front)):
        w = front - y0; c = w / 2
        for x in (c - 5.3, c + 5.3): k.box(P, (x - .4, x + .4), (-.12, 0), (4.8, 10.2), skip='back')
        with k.at(c): k.pediment(P, 11.4, 2.3, 10.85, .5, .4, y=-.1)
        k.extrude(S, [(c - 5.7, 10.9), (c + 5.7, 10.9), (c, 13.1)], (.2, 6), skip='back front')
        with k.shade(.3): k.plate(D, [(c + .5 * cos(a), 11.75 + .5 * sin(a)) for a in np.linspace(0, 2 * pi, 13)[:-1]], y=.1 - k.air)
        rustic(k, w, LOW, 4.4)
        if k.lod < 2:
            for x in (c - 3.1, c, c + 3.1):
                k.box(P, (x - 1.05, x + 1.05), (-.36, 0), (8.72, 8.9), skip='back')
                k.extrude(P, [(x - 1.05, 8.9), (x + 1.05, 8.9), (x, 9.4)], (-.34, 0))
                if k.lod == 0: k.balustrade(P, [(x - .8, -.24), (x + .8, -.24)], 5.0, .68, closed=False, pier=2, spacing=.22, w=.2)
            for x in (0, w): k.box(P, (x - .42, x + .42), (-.05, .3), (4.8, 10.2), skip='back bottom')
    for x, y in ((19.6, y0 + 4), (19.6, front - 4)): k.chimney(P, 2.6, 1, 3.6, x, y, 11.2, pots=0)
    # low range behind it, and the link to the centre block
    ring = body(k, 4.4, 13.7, y0, y1, 9.6, {0: lambda w: [sash(w * (i + .5) / 3, z, 1.15, h) for i in range(3) for z, h in ((1.1, 2), (5.6, 2.3))]}, roof=''); k.roof(offset(ring, .15), 9.9, [(S, None, 20)]); cornice(k, ring, 9.4, .5, .35)
    ring = body(k, -17.7, 4.4, y0, y1, 12.9, {0: lambda w: [sash(w * .9, z, 1.15, h) for z, h in ((1.1, 2), (5.6, 2.6), (10, 1.3))], 3: lambda w: [sash(w * (i + .5) / 5, z, 1.2, h) for i in range(5) for z, h in ((1.1, 2), (5.6, 2.6), (10, 1.3))]}, roof='')
    k.roof(offset(ring, .15), 13.2, [(S, 3.4, 30)], top=L); cornice(k, ring, 12.7, .55, .42)
    k.moulding(P, ring, 4.6, .3, .14, 'string')
    # end pavilions on the parade with their own pediments
    ring = body(k, -23, -6.6, y1, 46.8, 12.9, {3: lambda w: venetian(k, w / 2, 5.5) + [Window(w / 2 + d, 0, 1.6, 3, 'round', bars=(3, 4), frame='paint', tint='#e8e6df', reveal=.4) for d in (-3.6, 0, 3.6)] + [sash(w / 2 + d, 5.6, 1.2, 2.5) for d in (-4.6, 4.6)], 2: lambda w: up(w, 5) + arch3(w)}, roof='')
    cornice(k, ring, 12.7, .55, .42)
    with k.on((-23, 46.8), (-23, y1)): w = 13; relief(k, w / 2, 5.5); k.pediment(P, w, 2.4, 13.2, .5, .4); k.moulding(P, [(0, 0), (w, 0)], 4.6, .3, .14, 'string', closed=False)
    q = [(-23, y1), (-6.6, y1), (-6.6, 46.8), (-23, 46.8)]; k.roof(q, 13.2, [(S, None, 20)], gables=(3,), gable=P)


def pavilion(k, x0, x1, y0, y1, front, z=18.7):
    """Four storeys under a pyramid roof. `front` is the edge with the Venetian window."""
    def show(w): return venetian(k, w / 2, 5.5, False) + [sash(w / 2, 1, 1.25, 2.1), sash(w / 2, 10.55, 1.2, 1.35, bars=(3, 2)), sash(w / 2, 15, 1.2, 1.7)]
    plain = lambda w: [sash(w / 2, 15, 1.2, 1.7), sash(w / 2, 10.55, 1.2, 1.35, bars=(3, 2)), sash(w / 2, 5.7, 1.2, 2.5)]
    ring = body(k, x0, x1, y0, y1, z, {i: show if i == front else plain for i in range(4)}, roof='')
    for zz, h, o in ((4.6, .3, .14), (13.1, .6, .45), (13.9, .3, .1)): (cornice if o > .4 else lambda k, r, a, b, c: k.moulding(P, r, a, b, c, 'string'))(k, ring, zz, h, o)
    cornice(k, ring, z - .2, .55, .42); pyramid(k, ring, z + .3, 21)
    a, b = ring[front], ring[(front + 1) % 4]
    with k.on(a, b):
        w = float(np.hypot(*np.subtract(b, a))); relief(k, w / 2, 5.5, big=False); rustic(k, w, LOW, 4.5)


def centre(k):
    """The middle: three arches right through the building, the Venetian window over them, a pediment with the royal arms."""
    half, c = 6.15, 0
    def openings(w):
        m = w / 2
        return [Window(m, LOW, 3.4, 4.05 - LOW, 'round', fill=None, frame=None, bars=(1, 1), reveal=1.2, surround=.3, keystone=.5), *[Window(m + d, LOW, 1.7, 3.3 - LOW, 'round', fill=None, frame=None, bars=(1, 1), reveal=1.2, surround=.2) for d in (-4.1, 4.1)],
                *venetian(k, m, 5.6), *[sash(m + d, 5.7, 1.25, 2.6) for d in (-4.4, 4.4)], *[sash(m + d, 10.5, 1.2, 1.35, bars=(3, 2)) for d in (-4.4, 0, 4.4)]]
    for x, yaw in ((0, 90), (-23.2, -90)):
        with k.at(x, 0, yaw=yaw), k.at(-half):
            w = half * 2; k.wall(P, [(0, LOW), (w, LOW), (w, 13.2), (0, 13.2)], openings(w)); rustic(k, w, LOW, 4.5); relief(k, half, 5.6)
            k.moulding(P, [(0, 0), (w, 0)], 4.6, .35, .2, 'string', closed=False); cornice(k, [(0, 0), (w, 0)], 12.7, .6, .5, closed=False)
            if k.lod < 2: k.box(P, (half - 3, half + 3), (-.5, 0), (4.95, 5.1), skip='back')
            if k.lod == 0: k.balustrade(P, [(half - 2.9, -.3), (half + 2.9, -.3)], 5.1, .75, closed=False, pier=3, spacing=.25, w=.24)
        if yaw == 90:
            with k.at(x, 0, yaw=yaw):
                k.pediment(P, w, 2.6, 13.3, .5, .42, deep=.3)
                if k.lod < 2:
                    k.lathe(P, [(.75, -.12), (.62, .1), (0, .2)], n=k.pick(14, 6, 4)) if False else k.ball(P, .75, 0, .25, 14.35, n=k.pick(12, 6, 4))
                    for s in SIDES:
                        for x1, r in ((1.35, .5), (2.1, .38), (2.75, .27)): k.ball(P, r, s * x1, .25, 14.05 - .12 * x1, n=k.pick(8, 5, 4))
                k.extrude(S, [(-6.4, 13.4), (6.4, 13.4), (0, 16)], (.3, 14), skip='back front')
        else:
            with k.at(x, 0, yaw=yaw): k.box(P, (-half, half), (0, .4), (13.2, 14.3), skip='bottom')
    # the passage: side walls and a vault, so that the park shows through
    for m, r, h in ((0, 1.7, 4.05), (-4.1, .85, 3.3), (4.1, .85, 3.3)):
        n = k.pick(10, 5, 2); arc = [(m + r * cos(pi * i / n), h - r + r * sin(pi * i / n)) for i in range(n + 1)]
        path = [(m + r, LOW)] + arc + [(m - r, LOW)]
        with k.shade(.42): k.grid(P, [[(-22, a, b) for a, b in path], [(-1.2, a, b) for a, b in path]][::1], level=True); k.quad('paving', (-22, m - r, .02), (-1.2, m - r, .02), (-1.2, m + r, .02), (-22, m + r, .02))
    k.floor(L, [(-23, -9.5), (0, -9.5), (0, 9.5), (-23, 9.5)], z=13.3)


def tower(k, x):
    n = 8
    with k.at(x, 0):
        k.lathe(P, [(5, 13), (5, 15.4), (5.25, 15.6), (5.25, 15.9), (4.75, 16.1)], n=n, angle=20)
        k.lathe(P, [(4.55, 16), (4.55, 22.6), (4.95, 22.9), (5, 23.3), (4.6, 23.4)], n=n, angle=20)
        k.lathe(L, [(4.75, 23.3), (4.5, 24), (3.9, 25), (2.9, 25.8), (2.3, 26)], n=n, angle=20)
        k.lathe(P, [(2.2, 25.8), (2.2, 26.4)], n=n)
        for i in range(8):
            with k.at(yaw=45 * i + 22.5): k.box(P, (-.32, .32), (-2.12, -1.5), (26.4, 28.7), skip='bottom top')
        k.lathe(P, [(2.05, 28.4), (2.05, 28.8), (2.4, 29), (2.4, 29.25), (2.05, 29.3)], n=n, angle=20)
        with k.shade(.25): k.lathe(P, [(1.35, 26.4), (1.35, 28.6)], n=n)
        k.lathe(L, [(2.1, 29.25), (1.9, 29.9), (1.2, 30.5), (.3, 30.8), (.2, 31.1)], n=k.pick(16, 8, 8))
        with k.shade(.95):
            k.ball('gilt', .3, 0, 0, 31.35, n=k.pick(10, 5, 4)); k.tube('gilt', [(0, 0, 31.5), (0, 0, 33.2)], .05, n=4)
            if k.lod < 2: k.box('gilt', (-.02, .02), (-.75, .55), (32.5, 32.85))
        f = 4.55 * cos(pi / 8)
        for i in range(8):
            with k.at(yaw=45 * i):
                if i % 2 == 0:      # dials to the four sides, black figures on stone, the mark at two o'clock
                    c = [(1.05 * cos(a), 20.2 + 1.05 * sin(a)) for a in np.linspace(0, 2 * pi, k.pick(33, 17, 9))[:-1]]
                    k.trim(P, c, [(0, 0), (0, .16), (.28, .2), (.36, 0)], y=-f, closed=True)
                    with k.shade(.96): k.plate('marble', c, y=-f - .05 - k.air)
                    if k.lod == 0:
                        for j in range(12):
                            a = radians(90 - 30 * j)
                            with k.at(.8 * cos(a), -f - .07, 20.2 + .8 * sin(a)): k.numeral(M, 'XII I II III IV V VI VII VIII IX X XI'.split()[j], .3, proud=.01)
                        with k.shade(.05): k.plate(M, [(.62 + .09 * cos(a), 20.56 + .09 * sin(a)) for a in np.linspace(0, 2 * pi, 9)[:-1]], y=-f - .07)
                    if k.lod < 2:
                        with k.at(0, -f - .07, 20.2): k.hands(f'hg{i}', .5, .82, M, gap=.05)
                    with k.shade(.35): k.plate(D, arch(1.3, .9, 'round', n=4, z=16.7), y=-f - k.air)
                else:
                    with k.shade(.3): k.plate(D, [(.55 * cos(a), 20.2 + .55 * sin(a)) for a in np.linspace(0, 2 * pi, 13)[:-1]], y=-f - k.air)
                    if k.lod < 2: k.trim(P, [(.6 * cos(a), 20.2 + .6 * sin(a)) for a in np.linspace(0, 2 * pi, 13)[:-1]], [(0, 0), (0, .1), (.18, .1), (.18, 0)], y=-f, closed=True)


def forecourt(k):
    """Two sentry houses with pediments to the street, the great gates between them, railings to the ranges."""
    for s in SIDES:
        with k.at(0, 7.65 * s, mirror=False), k.at(yaw=90):    # x along the street, y into the court
            with k.at(0, -25.9):
                w, h, deep = 4.6, 4.75, 4.2
                k.wall(P, [(-w / 2, LOW), (w / 2, LOW), (w / 2, h), (-w / 2, h)], [Window(0, LOW, 2.35, 3.95 - LOW, 'round', fill=None, frame=None, bars=(1, 1), reveal=.5, surround=.16)])
                for t in SIDES:
                    with k.on((t * w / 2, 0) if t > 0 else (t * w / 2, deep), (t * w / 2, deep) if t > 0 else (t * w / 2, 0)):
                        k.wall(P, [(0, LOW), (deep, LOW), (deep, h), (0, h)], [Window(deep / 2, .8, 1.5, 2.6, 'round', fill=M, frame=None, bars=(1, 1), reveal=.3, sooty=.5)]); rustic(k, deep, LOW, 4.4, step=.5)
                with k.at(0, deep, yaw=180): k.wall(P, [(-w / 2, LOW), (w / 2, LOW), (w / 2, h), (-w / 2, h)], [Window(0, LOW, 2, 3.7 - LOW, 'round', fill=None, frame=None, bars=(1, 1), reveal=.4)])
                rustic(k, 1.1, LOW, 4.4, -w / 2, step=.5); rustic(k, 1.1, LOW, 4.4, w / 2 - 1.1, step=.5)
                with k.shade(.4): k.box(P, (-w / 2 + .5, -1.15), (.5, deep - .5), (LOW, 3.8), skip='bottom'); k.box(P, (1.15, w / 2 - .5), (.5, deep - .5), (LOW, 3.8), skip='bottom'); k.box(P, (-1.7, 1.7), (.5, deep - .5), (3.75, 4.2))
                ring = [(-w / 2, 0), (w / 2, 0), (w / 2, deep), (-w / 2, deep)]; k.moulding(P, ring, 4.5, .4, .35, 'cornice')
                k.pediment(P, w, 1.15, 4.85, .35, .28); k.extrude(P, [(-w / 2 - .3, 4.9), (w / 2 + .3, 4.9), (0, 6.2)], (.1, deep), skip='bottom')
                if k.lod < 2:
                    with k.tint('#16171a'): k.box('paint', (w / 2 - 1.05 if s < 0 else -w / 2 + .1, w / 2 - .1 if s < 0 else -w / 2 + 1.05), (-.05, 0), (1.5, 2.3), skip='back')
            # railing from the sentry house to the range, with a gate post
            with k.at(0, -25.5):
                a, b = (2.3 * s, 6.9 * s) if s > 0 else (6.9 * s, 2.3 * s)
                k.railing(M, [(a, 0), (b, 0)], 0, 2.9, spacing=.16, bar=.024); k.box(P, (a, b), (-.12, .12), (LOW, .25), skip='bottom')
                a, b = (-5.2, -2.3) if s > 0 else (2.3, 5.2)
                k.railing(M, [(a, 0), (b, 0)], 0, 2.9, spacing=.16, bar=.024); k.box(P, (a, b), (-.12, .12), (LOW, .25), skip='bottom')
        # wrought iron pier with a lantern; the leaf of the gate stands open inwards
        with k.at(25.5, 2.55 * s):
            for a in SIDES:
                for b in SIDES: k.box(M, (a * .42 - .04, a * .42 + .04), (b * .42 - .04, b * .42 + .04), (LOW, 3.5), skip='bottom')
            for z in (.2, 1.2, 2.3, 3.45): k.box(M, (-.5, .5), (-.5, .5), (z, z + .08))
            if k.lod == 0:
                for t in range(4):
                    with k.at(yaw=90 * t):
                        for x in (-.2, 0, .2): k.tube(M, [(x, -.42, .2), (x, -.42, 3.5)], .013, n=4, caps=False)
                        for z in (.75, 1.8, 2.9): k.trim(M, [(.17 * cos(v), z + .3 * sin(v)) for v in np.linspace(0, 2 * pi, 9)[:-1]], [(-.02, 0), (-.02, .03), (.02, .03), (.02, 0)], y=-.41, closed=True)
            elif k.lod == 1:
                with k.shade(.2): k.box(M, (-.4, .4), (-.4, .4), (.2, 3.4), skip='bottom')
            k.lathe(M, [(.4, 3.5), (.12, 3.9), (.07, 4.5), (.2, 4.7)], n=k.pick(8, 6, 4))
            
            with k.shade(.97): k.lathe('clock-face', [(.2, 4.75), (.36, 5.45)], n=4)
            k.lathe(M, [(.42, 5.42), (.42, 5.5), (.16, 5.72), (.1, 5.9), (.14, 5.95), (0, 6.15)], n=4)
            with k.at(0, 0, yaw=180): k.railing(M, [(.5, 0), (2.9, 0)], .1, 2.9, spacing=.16, bar=.024)
    if k.lod < 2: k.box(P, (24.9, 26.1), (-2, 2), (LOW, .06), skip='bottom')


def build(k):
    with k.soot(.86), k.at(yaw=12.6), k.at(y=2.4):
        for s in SIDES:
            with k.label('wings'), k.at(mirror=False):
                if s > 0: wing(k, s)
                else:
                    with k.at(0, 0, yaw=180), k.at(mirror=True): wing(k, s)
            with k.label('pavilions'):
                y0, y1 = (9.6, 15.3) if s > 0 else (-15.3, -9.6)
                pavilion(k, -2.4, 4.5, y0, y1, 1); pavilion(k, -25, -17.8, *((8.9, 16.2) if s > 0 else (-16.7, -9.4)), 3)
                a, b = (6.15, 9.6) if s > 0 else (-9.6, -6.15)
                body(k, -22.8, -2.5, a, b, 13.2, {1: lambda w: [sash(w / 2, z, 1.1, h) for z, h in ((1, 2.1), (5.7, 2.5), (10.5, 1.35))], 3: lambda w: [sash(w / 2, z, 1.1, h) for z, h in ((1, 2.1), (5.7, 2.5), (10.5, 1.35))]})
                for x, e in ((-2.5, 1), (-22.8, -1)): cornice(k, [(x, a), (x, b)] if e > 0 else [(x, b), (x, a)], 12.7, .6, .45, closed=False)
                k.chimney(P, 2.2, 1, 4.6, -10, s * 8.2, 13.2, pots=0); k.chimney(P, 1, 1.8, 4.4, -4.4, s * 7.6, 13.2, pots=0)
        with k.label('centre'): centre(k)
        with k.label('tower'): tower(k, -12)
        with k.label('forecourt'): forecourt(k)
        if k.lod: return
        for y in (-4, 4): k.flood(9, y, .5, (0, y * .6, 8), 3000, 9000)
        for s in SIDES: k.flood(11, 11 * s, .5, (4.5, 12.4 * s, 11), 3000, 8000); k.flood(4, 7 * s, 13.6, (-9, s, 22), 3200, 9000); k.flood(33, 22 * s, .4, (25.6, 22 * s, 6), 3000, 5000); k.flood(33, 34 * s, .4, (25.6, 34 * s, 6), 3000, 5000)


export(site, build, 'Whitehall front, forecourt, clock tower and the plain sides to the parade. 2026. [exempt laser: the survey rounds off the parapets and the open court]')
