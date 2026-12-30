"""Metropolitan Tabernacle, Spurgeon's church. William Willmer Pocock, 1861; the portico survived fire and bombs, the hall behind is of 1957.

Plan by map outline w27018154: front 41.7 m, portico 18.7 m wide and 7.7 m deep. Heights by the laser over a pavement of 3.0 m:
pediment 18.1, hall 16.6, wings 15.6 with their cornice. The front was laid flat from the panorama 3984573608537605 of
29 April 2025 with its camera put right: six Corinthian columns 3.14 m apart, 8.9 m high on a terrace of 2.9 m, wings with three
windows over a gateway and two arches. Gates and lattice railings after panoramas of August 2023.
"""
from elephant import *

DEEP = -3.4    # the ground falls by more than a metre towards the back
X0, Z0 = 1918., 1053.
site = Site('metropolitan-tabernacle', 'Metropolitan Tabernacle', **spot(X0, Z0), y=3.0, radius=45, replaces=['w27018154'])
at = At(X0, Z0)
S, N, NB, SB = at((1929.9, 1073.8), (1927.3, 1032.1), (1920.0, 1032.7), (1922.9, 1074.2))
ST, FW, PX, TER = 'stone-bath', 41.78, 21.9, 2.9      # stone, length of the front, middle of the portico, height of the terrace
CORN, TOPW = 14.3, 15.6


def upper(x): return Window(x, 8.75, 1.6, 2.75, bars=(4, 6), frame='paint', tint='#d8d5cb', surround=.3, proud=.1, reveal=.28, sill=.22)
def lower(x, z=3.95): return Window(x, z, 1.62, 2.45, head='round', bars=(4, 5), frame='paint', tint='#d8d5cb', reveal=.35)


def wing(k, x0, x1, gate, wins):
    """One wing on the frame of the front: rusticated below 7.2 m, smooth above."""
    ops = [Window(gate, -.3, 2.5, 6.9, head='round', fill=None, frame=None, reveal=1.2)] + [lower(x) for x in wins[1:]]
    k.wall(ST, [(x0, DEEP), (x1, DEEP), (x1, 7.2), (x0, 7.2)], ops); k.wall(ST, [(x0, 7.2), (x1, 7.2), (x1, CORN), (x0, CORN)], [upper(x) for x in wins])
    if k.lod < 2:
        with k.shade(.42):    # joints of the rustication
            for z in np.arange(.55, 7.0, .52):
                cuts = sorted([(gate - 1.25, gate + 1.25)] if z < 6.6 else []) + sorted((x - 1.2, x + 1.2) for x in wins[1:] if 3.7 < z < 6.9)
                a = x0
                for u, v in sorted(cuts) + [(x1, x1)]:
                    if u - a > .15: k.box(ST, (a, u), (-.012 - k.air * .3, 0), (z, z + .05), skip='back left right')
                    a = v
        for x, w, z in [(gate, 2.5, 5.35)] + [(x, 1.62, 5.6) for x in wins[1:]]: k.trim(ST, [(x + w / 2 * cos(t), z + w / 2 * sin(t)) for t in np.linspace(0, pi, k.pick(13, 7, 4))], [(0, 0), (0, .09), (.42, .09), (.42, 0)], 0)
    with k.soot(.8):
        k.box(ST, (x0, x1), (-.14, 0), (7.1, 7.38), skip='back'); k.box(ST, (x0, x1), (-.1, 0), (13.35, 13.62), skip='back')
    # the gateway goes through to the yard behind
    with k.shade(.22): k.quad('concrete', (gate - 1.25, 1.2, -.3), (gate + 1.25, 1.2, -.3), (gate + 1.25, 1.2, 6.7), (gate - 1.25, 1.2, 6.7))
    if k.lod == 0:
        for i in range(-3, 4):
            for s in (-1, 1): k.tube('iron-black', [(gate + i * .36, .3, .15 if s > 0 else 3.6), (gate + i * .36 + .36 * s * .98 * (1 if abs(i) < 3 else -1), .3, 3.6 if s > 0 else .15)], .02, n=4)
        for z in (.15, 1.9, 3.6): k.box('iron-black', (gate - 1.25, gate + 1.25), (.27, .33), (z - .03, z + .03), skip='')


def front(k):
    wl = [2.5, 6.7, 10.8]; wr = [FW - 2.4, FW - 5.7, FW - 8.9]
    wing(k, 0, 12.6, wl[0], wl); wing(k, 31.3, FW, wr[0], wr)
    # wall behind the columns: five arches below, niches above
    xs = [PX + (i - 2) * 3.14 for i in range(5)]
    k.wall(ST, [(12.6, DEEP), (31.3, DEEP), (31.3, 7.2), (12.6, 7.2)], [replace(lower(x, 3.1), h=3.3, bars=(4, 6)) if i in (0, 2, 4) else Window(x, 2.95, 1.7, 3.5, head='round', fill='timber', frame=None, reveal=.4) for i, x in enumerate(xs)])
    k.wall(ST, [(12.6, 7.2), (31.3, 7.2), (31.3, CORN), (12.6, CORN)], [Window(x, 8.4, 1.5, 3.0, head='round', fill=ST, frame=None, reveal=.3, surround=.22, sooty=.8) for x in xs])
    k.box(ST, (12.6, 31.3), (-.14, 0), (7.1, 7.38), skip='back')
    # cornice of the wings and their blocking course
    for a, b in ((-.3, 12.4), (31.5, FW + .3)):
        k.sweep(ST, [(a, 0), (b, 0)], [(0, 0), (.12, .05), (.16, .5), (.5, .56), (.62, .75), (.72, 1.0), (.72, 1.08), (0, 1.2)] if k.lod < 2 else [(0, 0), (.7, .6), (.7, 1.08), (0, 1.2)], CORN, closed=False)
        k.box(ST, (a + .3, b - .3 if a < 0 else b - .3), (0, .5), (CORN + 1.1, TOPW + .15), skip='bottom')
        if k.lod == 0:
            with k.piece() as p: k.box(ST, (-.11, .11), (-.5, 0), (0, .2), skip='back')
            k.stamp(p, [(x, 0, CORN + .36) for x in np.arange(a + .3, b - .1, .62)])


def portico(k):
    """Columns 7.2 m in front of the wall, entablature with the name, pediment."""
    y = -7.15; half = 9.05; xs = [PX + (i - 2.5) * 3.14 for i in range(6)]; r = .44; top = 12.0
    with k.piece() as p: k.column(ST, top - TER, r, order='corinthian')
    k.stamp(p, [(x, y, TER) for x in xs] + [(xs[i], y + 3.3, TER) for i in (0, 5)])
    for x in (xs[0], xs[5]): k.box(ST, (x - .42, x + .42), (-.3, 0), (TER, top), skip='back')    # pilasters where the sides meet the wall
    a, b = PX - half + .55, PX + half - .55
    path = [(a, 0), (a, y - .45), (b, y - .45), (b, 0)]
    ent = [(0, 0), (.03, .5), (.08, .52), (.08, .82), (0, .86), (0, 1.62), (.1, 1.66), (.14, 1.95), (.52, 2.02), (.62, 2.25), (.72, 2.5), (.72, 2.6), (0, 2.68)] if k.lod < 2 else [(0, 0), (0, 1.7), (.7, 2.1), (.7, 2.6), (0, 2.68)]
    k.sweep(ST, path, ent, top, closed=False)
    k.floor(ST, [(a, 0), (a, y - .45), (b, y - .45), (b, 0)], z=top, down=True)    # ceiling
    k.floor('lead', [(a, 0), (a, y - .45), (b, y - .45), (b, 0)], z=top + 2.66)
    if k.lod == 0:
        with k.piece() as p: k.box(ST, (-.11, .11), (-.42, 0), (0, .2), skip='back')
        k.stamp(p, [(x, y - .45, top + 1.8) for x in np.arange(a + .2, b, .62)] + [(a, v, top + 1.8, -90) for v in np.arange(y, -.2, .62)] + [(b, v, top + 1.8, 90) for v in np.arange(y, -.2, .62)])
        with k.shade(.55): k.text(ST, 'METROPOLITAN  TABERNACLE', PX, top + 1.02, .5, proud=.05, y=y - .45)
    # pediment and the roof that runs back from it
    z = top + 2.6; rise = 18.1 - z; w = b - a + 1.3
    with k.at(PX): k.pediment(ST, w - .2, rise - .35, z, .62, .55, y=y - .45, deep=.45)
    for s in (-1, 1): k.quad('slate', *[(PX + s * (w / 2 + .25), y - .9, z - .05), (PX + s * (w / 2 + .25), 1.2, z - .05), (PX, 1.2, z + rise), (PX, y - .9, z + rise)][::s])
    k.poly(ST, [(PX + w / 2, 1.2, z), (PX - w / 2, 1.2, z), (PX, 1.2, z + rise)])


def terrace(k):
    """The stone terrace in front with its wall, the steps at both ends, boards with the times of the services."""
    y = -8.1
    k.box(ST, (PX - 9.3, PX + 9.3), (y, 0), (DEEP, TER), skip='back bottom', bevel=.03); k.box(ST, (PX - 9.4, PX + 9.4), (y - .1, y + .3), (TER - .28, TER + .02), skip='bottom')
    for s in (-1, 1):    # stairs run along the wings up to the terrace
        n = k.pick(17, 17, 1); x = PX + s * 9.3
        if k.lod == 2: k.box(ST, (*sorted((x, x + s * 3.)),), (-3.4, -.2), (DEEP, 1.4), skip='bottom')
        for i in range(n if k.lod < 2 else 0): k.box(ST, (*sorted((x + s * i * .3, x + s * (i + 1) * .3)),), (-3.4, -.2), (DEEP, TER * (1 - (i + 1) / (n + 1))), skip='back bottom')
        k.box(ST, (*sorted((x, x + s * 5.2)),), (-3.75, -3.4), (DEEP, 1.25), skip='bottom')
    if k.lod < 2:
        for x, w, c, words in ((PX - 5.6, 2.3, '#2e4c78', 'Sunday services'), (PX - .3, 2.5, '#b9322c', 'Metropolitan Tabernacle'), (PX + 5.2, 2.2, '#2e4c78', 'Bible study')):
            with k.at(x, y + .15): board(k, '', 0, TER + .05, w, 1.5 if c[1] == 'b' else 1.2, c, '#ffffff', out=.08); board(k, words, 0, TER + .1, w - .2, .55, '#f3f3ef', '#22262c', y=-.09, out=.02, size=.15)
        for a, b in ((PX - 9.2, PX - 7.), (PX + 6.6, PX + 9.2)): k.railing('iron-black', [(a, y + .15), (b, y + .15)], TER, 1.05, spikes=False)
        # lattice railing on the pavement at the north end
        P = [(FW - .2, -1.3), (FW - 6.5, -1.3), (FW - 10.2, -4.2)]
        for a, b in zip(P, P[1:]):
            L = hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / 1.9))
            with k.on(b, a):
                for z in (.12, 1.12): k.box('iron-black', (0, L), (-.03, .03), (z, z + .06), skip='')
                for i in range(n + 1): k.box('iron-black', (L * i / n - .05, L * i / n + .05), (-.05, .05), (DEEP, 1.3), skip='bottom')
                if k.lod == 0:
                    for i in range(n * 3):
                        u, v = L * i / n / 3, L * (i + 1) / n / 3; k.tube('iron-black', [(u, 0, .15), (v, 0, 1.12)], .018, n=4); k.tube('iron-black', [(v, 0, .15), (u, 0, 1.12)], .018, n=4)


def hall(k):
    """Brick hall of 1957 behind, with a row of tall windows under the eaves, by the map outline."""
    P = at((1868.7, 1066.7), (1869.1, 1072.1), (1889.3, 1070.7), (1889.1, 1068.1), (1922.4, 1065.8), (1920.5, 1039.6), (1887.4, 1041.9), (1887.3, 1039.4), (1878.4, 1040.0), (1878.8, 1044.9), (1869.8, 1045.6))
    for i, w in k.edges(P):
        o = [Window(x, 9.4, 1.5, 4.6, bars=(3, 6), frame='paint', tint='#d8d8d2') for x in np.arange(2.6, w - 1.5, 3.7)] if w > 15 else []
        with k.stain('#e4d3b4'): k.wall('brick-stock', [(0, DEEP), (w, DEEP), (w, 16.2), (0, 16.2)], o)
        k.box('concrete', (0, w), (-.12, .4), (16.2, 16.6), skip='bottom')
        if w > 15 and k.lod < 2: k.box('concrete', (.8, w - .8), (-.08, 0), (9.0, 9.3), skip='back')
    k.floor('lead', P, z=16.25)
    # ends and backs of the wings
    for a, b in ((S, SB), (NB, N)):
        a, b = (b, a) if a is S else (b, a)
    R = [S, N, NB, SB]
    for i, w in k.edges(R):
        if i == 0: continue
        k.wall(ST, [(0, DEEP), (w, DEEP), (w, TOPW), (0, TOPW)], [upper(w / 2)] if i != 2 and w > 5 else [])
        if i != 2: k.box(ST, (0, w), (-.5, 0), (CORN + .5, CORN + 1.1), skip='back')
    k.floor('lead', R, z=TOPW - .3)


def build(k):
    with k.on(S, N):
        with k.label('front'): front(k)
        with k.label('portico'): portico(k)
        with k.label('terrace'): terrace(k)
    with k.label('hall'): hall(k)


export(site, build)
