"""Apsley House, Number One London (Adam 1778, refaced by Wyatt in 1828), and the Hyde Park Screen beside it (Burton 1828), with the
Wellington Monument (Boehm 1888) across the road. 2026.
OSGB origin 528370, 179893, 16.81 m OD. Plans from OSM: house front 30.9 m turned 21 degrees, portico 12.5 m wide standing 1.8 m forward;
screen 51.5 m turned 20.1. Heights by laser and street photographs of 2023 and 2024: giant order from 5.0 to 15.0, cornice 17.6, pediment 20.5;
screen: base 1.9, columns to 7.9, cornice 9.2, side arches 10.2, middle 11.8.
"""
from lib import *
from figures import *

site = Site('apsley-house', 'Apsley House and the Hyde Park Screen', 528370, 179893, replaces=['w120316250', 'w185548919', 'w94207338', 'w559265033'], radius=80)
S, P, G, B = 'stone-bath', 'stone-portland', 'glass-window', 'iron-painted'
GREEN, BRONZE = '#5c8a7d', '#3a3f3a'
LOW = -2.2
HOUSE = site.outline('w120316250')[:-1] if len(site.outline('w120316250')) > 16 else site.outline('w120316250')


def sash(x, z, w, h, **kw): return Window(x, z, w, h, bars=(3, max(3, round(h / .62))), frame='paint', tint='#e4e0d6', reveal=.22, sill=.08, surround=kw.pop('surround', .0), trim=S, **kw)


def windows(xs, low=True):
    q = []
    for x in xs:
        if low: q.append(sash(x, 1.5, 1.15, 2.1))
        q += [sash(x, 6.05, 1.35, 4.1, surround=.18), sash(x, 11.95, 1.25, 1.95, surround=.16)]
    return q


def corner(k, x):
    k.column(S, 10, .52, x, .26, 5.05, 'corinthian', square=True)


def house(k):
    with k.stain('#e6e4cf'): stone(k)


def stone(k):
    a, b, c, d = np.array((.39, -9.38)), np.array((29.25, 1.73)), np.array((24.21, 29.2)), np.array((-9.42, 16.84))
    body = [(-9.42, 16.84), (.39, -9.38), (29.6, 1.85), (25.2, 13.0), (29.76, 14.74), (24.21, 29.2), (13.43, 25), (15.2, 20.22)]
    main = [(-9.42, 16.84), (.39, -9.38), (29.6, 1.85), (24.9, 14.1), (19.3, 27.4), (13.43, 25), (15.2, 20.22)]
    T = 15.05
    with k.on(a, b):                                                         # the front to Piccadilly
        w = float(np.hypot(*(b - a))); x0, x1 = 9.25, 21.8; c0 = (x0 + x1) / 2
        side = [2.4, 6.1, w - 6.1, w - 2.4]
        with k.soot(.6): k.wall(S, [(0, LOW), (w, LOW), (w, T), (0, T)], windows(side) + [sash(c0 + s, 6.05, 1.5, 4.3, surround=.2) for s in (-3.9, 0, 3.9)] + [sash(c0 + s, 11.95, 1.3, 1.95, surround=.16) for s in (-3.9, 0, 3.9)])
        for x in (.55, x0 - .5, x1 + .5, w - .55): corner(k, x)
        # arcade of the portico: three arches, rusticated
        arches = [Window(c0 + s, LOW, 2.1, 3.9 - LOW, 'round', 1.05, reveal=2.2, fill='timber' if s == 0 else 'glass-window', frame=None, bars=(1, 1), surround=.0, trim=S, sooty=.6, lit=.9) for s in (-3.9, 0, 3.9)]
        with k.at(0, -2.3): k.wall(S, [(x0, LOW), (x1, LOW), (x1, 5.0), (x0, 5.0)], arches)
        for x, m in ((x0, 1), (x1, 0)):
            with k.on((x, -.0) if m else (x, -2.3), (x, -2.3) if m else (x, 0)): k.wall(S, [(0, LOW), (2.3, LOW), (2.3, 5), (0, 5)])
        k.box(S, (x0 - .15, x1 + .15), (-2.45, .1), (4.72, 5.05), skip='back', bevel=.03)
        for s in (-5.55, -1.95, 1.95, 5.55): k.column(S, 10, .55, c0 + s, -1.55, 5.05, 'corinthian', flutes=24 if k.lod == 0 else 0)
        # portico entablature and pediment
        r = [(x0 - .1, .3), (x0 - .1, -2.15), (x1 + .1, -2.15), (x1 + .1, .3)]; k.floor(S, r, z=T, down=True); k.entablature(S, r, T, 2.55, .85, closed=False); k.prism(S, offset(r, -.2), (T + .02, T + 2.5), skip='bottom')
        with k.at(c0, -2.15): k.pediment(S, x1 - x0 + .2, 2.35, T + 2.5, .8, .55)
        z = T + 2.35; h = 2.3
        for s in (-1, 1): k.poly('lead', [(c0, -2.9, z + h), (c0 + s * 7.0, -2.9, z), (c0 + s * 7.0, 2, z), (c0, 2, z + h)][::s])
        if k.lod < 2:
            for z in (.9, 1.8, 2.7, 3.6, 4.45):                              # rustic joints
                with k.shade(.5): k.box(S, (0, x0), (-k.air, 0), (z, z + .05), skip='back'); k.box(S, (x1, w), (-k.air, 0), (z, z + .05), skip='back'); k.box(S, (x0, x1), (-2.3 - k.air, -2.3), (z, z + .05), skip='back') if z > 3.7 else [k.box(S, (p, q), (-2.3 - k.air, -2.3), (z, z + .05), skip='back') for p, q in ((x0, c0 - 5.1), (c0 - 2.7, c0 - 1.2), (c0 + 1.2, c0 + 2.7), (c0 + 5.1, x1))]
        if k.lod == 0: k.railing('iron-black', [(x0 + .3, -2.1), (x1 - .3, -2.1)], 5.05, .95, spikes=False)
    with k.on(d, a):                                                         # west front, seen over the screen
        w = float(np.hypot(*(a - d))); n = 7; xs = [w - 2.4 - i * 3.72 for i in range(n)]
        k.wall(S, [(0, LOW), (w, LOW), (w, T), (0, T)], windows(xs))
        for x in (.55, w - .55): corner(k, x)
        if k.lod < 2:
            k.box(S, (w - 19, w - 8.6), (-1.35, 0), (4.72, 5.05), skip='back'); k.railing('iron-black', [(w - 19, -.1), (w - 19, -1.25), (w - 8.6, -1.25), (w - 8.6, -.1)], 5.05, 1.0, spikes=False)
            for z in (.9, 1.8, 2.7, 3.6, 4.45):
                with k.shade(.5): k.box(S, (0, w), (-k.air, 0), (z, z + .05), skip='back')
    for p, q in zip(main[2:], main[3:] + main[:1]):                          # the other sides, plainer
        with k.on(p, q): w = float(np.hypot(q[0] - p[0], q[1] - p[1])); n = max(1, int(w / 3.7)); k.wall(S, [(0, LOW), (w, LOW), (w, T), (0, T)], windows([w * (i + .5) / n for i in range(n)]))
    k.entablature(S, main, T, 2.55, .8); k.prism(S, main, (T, T + 2.5), skip='bottom'); k.prism(S, offset(main, -.5), (T + 2.4, 18.35), skip='bottom')
    if k.lod < 2:
        for z, h, o in ((4.72, .33, .12), (11.3, .22, .09)): k.sweep(S, main, [(0, z), (o, z + .04), (o, z + h), (0, z + h + .03)], caps=False)
    m = np.array(main).mean(0)
    for x, y, w in ((-3, 8, 2.6), (8, 12, 2.4), (16, 6, 2.6), (3, 2, 1.8)): 
        with k.at(x, y, yaw=20): k.chimney(S, w, 1, 2.6 if k.lod == 0 else 2.95, 0, 0, 17.4, pots=4 if k.lod == 0 else 0)


U = 51.5


def screen(k):
    """x from the west end to the east, the street in front."""
    with k.at(-55.18, -27.28, yaw=20.1):
        side_c, mid = (6.7, 44.7), 25.8
        blocks = [(s - 4.4, s + 4.4, -2.05, .9) for s in side_c] + [(mid - 5.35, mid + 5.35, -2.05, .9)]
        E0, E1, Q = 7.9, 9.2, 1.9
        for n, (a, b, f, r) in enumerate(blocks):
            c = (a + b) / 2; big = n == 2; ow, crown_, col = (4.9, 7.65, (3.45, 4.72)) if big else (4.2, 7.2, (2.85, 3.95))
            for flip in (False, True):
                with k.at(c, (f + r) / 2, yaw=180 if flip else 0):
                    d = (r - f) / 2; w = b - a; y = -d + (.95 if not flip else .3)
                    k.wall(P, [(-w / 2 + .1, LOW), (w / 2 - .1, LOW), (w / 2 - .1, E0), (-w / 2 + .1, E0)], [Window(0, LOW, ow, crown_ - LOW, 'round', ow / 2, reveal=(d * 2 - 1.25) if not flip else 0, fill=None, surround=.42, proud=.1, frame=None)], y=y)
                    for s in (-1, 1):
                        x0, x1 = sorted((s * (ow / 2 + .12), s * (w / 2 + .02))); k.box(P, (x0, x1), (-d - .1, y + .1), (LOW, Q - .25), skip='back bottom', bevel=.03); k.box(P, (x0 - .06, x1 + .06), (-d - .18, y + .1), (Q - .25, Q), skip='back', bevel=.03)
                        if k.lod < 2 or not flip:
                            k.column(P, E0 - Q, .42, s * col[0], -d + .42, Q, 'ionic', flutes=24 if k.lod == 0 else 0); k.column(P, E0 - Q, .42, s * col[1], -d + .42, Q, 'ionic', flutes=24 if k.lod == 0 and big else 0, square=not big)
                    if k.lod < 2: k.box(P, (-.28, .28), (y - .3, y), (crown_ - .1, E0), skip='back', bevel=.02)
            for x in (a + .1, b - .1):
                with k.on((x, r - .3) if x < c else (x, f + .95), (x, f + .95) if x < c else (x, r - .3)): k.wall(P, [(0, LOW), (r - f - 1.25, LOW), (r - f - 1.25, E0), (0, E0)])
            ring = [(a, f), (b, f), (b, r), (a, r)]; k.floor(P, ring, z=E0, down=True); k.entablature(P, ring, E0, E1 - E0, .5, dentils=False); k.prism(P, offset(ring, -.12), (E0 + .01, E1 - .02), skip='bottom')
            top = 11.8 if big else 10.2; at = offset(ring, -.35); k.prism(P, offset(at, .1), (E1 - .05, E1 + .3), skip='bottom'); k.prism(P, at, (E1 + .2, top), skip='bottom'); k.moulding(P, at, top - .32, .3, .2, 'cornice')
            if big:                                                          # horsemen after the Parthenon
                k.moulding(P, at, E1 + .3, .2, .1, 'architrave')
                if k.lod == 0:
                    with k.piece() as p, k.shade(.95):
                        k.tube(P, [(-.62, 0, .75), (0, -.02, .8), (.35, 0, .72), (.6, 0, 1.12), (.8, 0, .98)], [.17, .17, .18, .1, .06], n=6); k.tube(P, [(-.05, -.04, .85), (0, -.05, 1.25), (.02, -.04, 1.42)], [.12, .11, .08], n=6)
                        for p0, p1, p2 in (((.35, .7), (.7, .55), (.55, .25)), ((.3, .65), (.4, .35), (.25, .08)), ((-.55, .7), (-.35, .4), (-.6, .1)), ((-.6, .7), (-.75, .4), (-.85, .08))): k.tube(P, [(p0[0], 0, p0[1]), (p1[0], -.03, p1[1]), (p2[0], 0, p2[1])], .045, n=4)
                        k.tube(P, [(-.75, 0, .85), (-.95, 0, .5)], .04, n=4)
                    k.stamp(p, [f @ place(0, .06, 0, 0, .86) for f in k.along(at, 1.0, z=E1 + .62)])
                    with k.shade(.72): k.sweep(P, at, [(.012, E1 + .55), (.012, top - .4)], caps=False)
        for a, b in ((side_c[0] + 4.4, mid - 5.35), (mid + 5.35, side_c[1] - 4.4)):
            w = b - a; k.box(P, (a, b), (-1.05, .15), (LOW, 1.65), skip='bottom left right'); k.box(P, (a, b), (-1.15, .25), (1.65, Q), skip='left right', bevel=.03)
            for i in range(5): k.column(P, E0 - Q, .42, a + .48 + (w - .96) * i / 4, -.45, Q, 'ionic', flutes=18 if k.lod == 0 else 0)
            q = [(a, -.95), (b, -.95), (b, .05), (a, .05)]; k.floor(P, q, z=E0, down=True); k.prism(P, q, (E0 + .01, E1), skip='bottom')
            k.entablature(P, [(a, -.95), (b, -.95)], E0, E1 - E0, .42, closed=False, dentils=False); k.entablature(P, [(b, .05), (a, .05)], E0, E1 - E0, .42, closed=False, dentils=False)
            with k.tint(GREEN):
                if k.lod < 2: k.railing(B, [(a, -2.6), (b, -2.6)], -.1, 1.95, spacing=.17, bar=.024)
        for a, b in ((-.3, 2.3), (49.1, 51.7)):                              # little gates for people on foot at either end
            c = (a + b) / 2; k.wall(P, [(a, LOW), (b, LOW), (b, 4.4), (a, 4.4)], [Window(c, LOW, 1.3, 3.2 - LOW, reveal=.9, fill=None, frame=None)], y=-1.0)
            with k.at(c, -.1, yaw=180): k.wall(P, [(a - c, LOW), (b - c, LOW), (b - c, 4.4), (a - c, 4.4)], [Window(0, LOW, 1.3, 3.2 - LOW, reveal=0, fill=None, frame=None)])
            r = [(a, -1), (b, -1), (b, -.1), (a, -.1)]; k.moulding(P, r, 4.1, .45, .25, 'cornice'); k.floor(P, r, z=4.5)
            for x, way in ((a, 1), (b, 0)):
                with k.on((x, -.1) if way else (x, -1), (x, -1) if way else (x, -.1)): k.wall(P, [(0, LOW), (.9, LOW), (.9, 4.5), (0, 4.5)])
        with k.tint(GREEN):                                                  # iron gates of 1828, open in the west arch, shut in the others
            for c, ow, shut in ((side_c[0], 4.2, False), (mid, 4.9, True), (side_c[1], 4.2, True)):
                if k.lod == 2: continue
                if shut: k.railing(B, [(c - ow / 2, -.6), (c + ow / 2, -.6)], -.2, 3.1, spacing=.16, bar=.03)
                for s in (-1, 1):
                    if not shut:
                        for x in (0,): k.box(B, (c + s * (ow / 2 - .1) - .05, c + s * (ow / 2 - .1) + .05), (-1.9, .1), (0, 4.9), skip='bottom')


def forecourt(k):
    """Stone piers and high green railings before the house."""
    n = np.array((.357, -.934)); d = np.array((.934, .357)); o = np.array((.39, -9.38))
    p = [tuple(o + n * 1.6 - d * 4.2), tuple(o + n * 5.6 - d * 3.4), tuple(o + n * 5.6 + d * 33), tuple(o + n * 1.5 + d * 35.5), tuple(o - n * 13 + d * 35.5)]
    g = lambda q: max(-1.2, min(1.5, site.ground(*q)))
    for a, b in zip(p, p[1:]):
        L = hypot(b[0] - a[0], b[1] - a[1]); m = max(1, round(L / 4.4))
        for i in range(m + 1):
            q = (a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m); z = g(q)
            with k.at(*q, z, yaw=21): k.box(P, (-.42, .42), (-.42, .42), (-1.5, 2.75), skip='bottom'); k.lod < 2 and (k.box(P, (-.52, .52), (-.52, .52), (2.75, 3.05), skip='', bevel=.04), k.box(P, (-.5, .5), (-.5, .5), (-1.5, .45), skip='bottom'))
            if i < m:
                q2 = (a[0] + (b[0] - a[0]) * (i + 1) / m, a[1] + (b[1] - a[1]) * (i + 1) / m)
                with k.tint(GREEN):
                    k.railing(B, [q, q2], z + .3, 2.35, spacing=.17, bar=.026)
                    if k.lod < 2:                                            # sheeted behind to head height
                        with k.on(q, q2, z): W = hypot(q2[0] - q[0], q2[1] - q[1]); k.box(B, (.4, W - .4), (.06, .1), (.35, 1.9))
                with k.on(q, q2, z): W = hypot(q2[0] - q[0], q2[1] - q[1]); k.box(P, (.3, W - .3), (-.25, .25), (-1.5, .32), skip='bottom left right')


def lodge(k):
    with k.at(-66, -26.7, yaw=17.6):
        q = [(-5.6, -3.2), (5.6, -3.2), (5.6, 3.6), (-5.6, 3.6)]
        for i, w in k.edges(q): k.wall(P, [(0, LOW), (w, LOW), (w, 4.2), (0, 4.2)], [Window(w * f, .6, 1.2, 2.3, bars=(2, 4), surround=.15) for f in ((.2, .5, .8) if w > 8 else (.5,))])
        for x in (-3.9, -1.3, 1.3, 3.9): k.column(P, 4.2, .34, x, -4.0, 0, 'doric', flutes=20 if k.lod == 0 else 0, base=False)
        k.box(P, (-4.6, 4.6), (-4.6, -3), (LOW, .02), skip='bottom'); r = [(-4.6, -4.6), (4.6, -4.6), (4.6, -3.1), (-4.6, -3.1)]; k.floor(P, r, z=4.2, down=True); k.entablature(P, r, 4.2, .85, .3, dentils=False)
        k.entablature(P, q, 4.2, .85, .3, dentils=False); k.prism(P, offset(q, -.05), (4.1, 4.8), skip='bottom'); k.floor('lead', q, z=5.0)
        with k.at(0, -4.6): k.pediment(P, 9.2, 1.15, 5.0, .3, .22)
        for s in (-1, 1): k.poly('slate', [(0, -4.8, 6.25), (s * 4.9, -4.8, 5.03), (s * 4.9, 3.5, 5.03), (0, 3.5, 6.25)][::s])


def monument(k):
    """The Iron Duke on Copenhagen, facing his house, a soldier at each corner."""
    z0 = site.ground(31.1, -51.3) + .1
    with k.at(31.1, -51.3, z0, yaw=198.4):
        with k.stain('#d8a596'):
            for w, d, a, b in ((2.75, 3.5, -1.5, .35), (2.45, 3.2, .35, .7), (1.75, 2.6, .7, 1.1), (1.35, 2.15, 1.1, 3.9), (1.6, 2.4, 3.9, 4.25)): k.box('stone-granite', (-w, w), (-d, d), (a, b), skip='bottom', bevel=.05)
        with k.tint(BRONZE), k.shade(.9):
            def rider(): return lump(turned(horse(lead=0, neck=.4), scale=1.35), limb([(-.42, -.1, 2.3), (-.62, -.45, 1.75), (-.62, -.3, 1.15)], (.2, .15, .1)), limb([(.42, -.1, 2.3), (.62, -.45, 1.75), (.62, -.3, 1.15)], (.2, .15, .1)), ball((0, .05, 2.65), (.3, .24, .3)), ball((0, .05, 3.1), (.33, .24, .42)), ball((0, 0, 3.68), (.15, .18, .2)), ball((0, 0, 3.86), (.13, .32, .1)), limb([(-.34, .05, 3.3), (-.5, -.1, 2.9), (-.2, -.5, 2.75)], (.12, .1, .08)), limb([(.34, .05, 3.3), (.5, -.1, 2.9), (.2, -.5, 2.75)], (.12, .1, .08)))
            with k.at(0, 0, 4.25): sculpt(k, B, 'duke', rider, fine=.045, tris=(6500, 1100, 160)); k.box(B, (-.9, .9), (-1.7, 1.7), (-.02, .1), skip='bottom')
            for x in (-1, 1) if k.lod < 2 else ():
                for y in (-1, 1):
                    with k.at(x * 2.05, y * 2.75, .7, yaw=0 if y < 0 else 180): sculpt(k, B, 'soldier', lambda: person(2.35, robe=False, helmet=True, arms=((-.16, -.3, 1.0), (.2, -.3, 1.15))) + limb([(-.1, -.32, 0), (-.1, -.3, 1.9)], .045, n=6), fine=.035, tris=(1900, 300, 40))


def build(k):
    for n, f in (('house', house), ('screen', screen), ('forecourt', forecourt), ('lodge', lodge), ('monument', monument)):
        with k.label(n): f(k)
    weather(k, stone_portland=.8, stone_bath=.74)
    with k.at(-55.18, -27.28, yaw=20.1):
        for x, w in ((6.7, 4.6), (25.8, 5.2), (44.7, 4.6), (1, 1.5), (50.4, 1.5)): k.box('paving', (x - w / 2, x + w / 2), (-2.6, 1.4), (-1, max(site.ground(-55.18 + .94 * x + .5, -27.28 + .343 * x - 1), -1.5) + .04), skip='bottom')
    if k.lod: return
    n = np.array((.357, -.934)); d = np.array((.934, .357)); o = np.array((.39, -9.38))
    for t in (3.5, 11, 15.5, 20, 27.5): q = o + d * t + n * 5; k.flood(*q, .4, (*(q - n * 4.6), 10), 2900, 5200)
    with k.at(-55.18, -27.28, yaw=20.1):
        for x in (2.4, 11.2, 15.5, 20.6, 31, 36, 40.5, 49): k.flood(x, -5.5, .3, (x, -1.5, 6.5), 3000, 3200)


export(site, build, 'With the screen, its lodge and the Wellington Monument. 2026. [exempt laser: the survey runs 2 m west of the map here and rounds off the open screen] [exempt normals: the bronzes are melted skins and the railings are open]')
