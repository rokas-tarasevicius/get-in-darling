"""The Brunswick Centre, Patrick Hodgkinson 1972, repaired and painted cream in 2006. OSGB w4254051 (O'Donnell Court, east) and
w4254054 (Foundling Court, west), the shops between them and Waitrose. Frame: x runs down the precinct, 68 degrees clockwise from east,
y towards Brunswick Square. Section from the laser at four places: storeys of 2.7 m stepping back to a ridge at 23.2 m, a
terrace at 15.2 m on each street side, shop roofs at 6.1, precinct at 1.8 m. Lift towers to 29 m. 32 bays of 5.5 m."""
from lib import *

site = Site('brunswick', 'Brunswick Centre', 530268, 182270, radius=125, replaces=['w4254051', 'w4254054', 'w33281639', 'w438316788', 'w291643501',
    'w291651302', 'w291651301', 'w291651300', 'w291651299', 'w291651298', 'w291651297', 'w291650383', 'w291650384', 'w291650385', 'w291650386', 'w291650388'])
C, CC, G, GC, ST, SH = 'stucco', 'concrete-board', 'glass-window', 'glass-curtain', 'steel', 'glass-shop'
FL = 2.7
# Each side is a stair: how far the front of a storey is in from the first one, and its floor. The street side has the terrace.
STREET = [(0, 2.2), (1.3, 4.9), (2.6, 7.6), (3.9, 10.3), (5.2, 12.7), (10.3, 15.2), (11.7, 17.9), (13.1, 20.5)]
INNER = [(0, 6.1), (1.3, 8.8), (2.6, 11.5), (3.9, 14.2), (5.2, 16.9), (6.5, 19.6), (7.6, 21.2)]


def bay(k, w, steps, var, street, low=0):
    """One bay of one side, facing the street: x along, y into the building."""
    for j, (y, z) in enumerate(steps):
        if j < low: continue
        h = (steps[j + 1][1] if j + 1 < len(steps) else 23.2) - z; back = y + 1.5; roof_ = (steps[j + 1][0] if j + 1 < len(steps) else y + 2.5)
        k.quad(C, (-w / 2, back, z), (w / 2, back, z), (w / 2, back, z + h), (-w / 2, back, z + h)) if not k.lod else None
        # The parapet leans out: a sloping apron in painted concrete, its back and its top.
        k._quads(C, [[(-w / 2, y + .02, z - .35), (w / 2, y + .02, z - .35), (w / 2, y - .32, z + .15), (-w / 2, y - .32, z + .15)], [(-w / 2, y - .32, z + .15), (w / 2, y - .32, z + .15), (w / 2, y - .1, z + .95), (-w / 2, y - .1, z + .95)], [(-w / 2, y - .1, z + .95), (w / 2, y - .1, z + .95), (w / 2, y + .1, z + .95), (-w / 2, y + .1, z + .95)]])
        k.quad(C, (-w / 2, y, z), (w / 2, y, z), (w / 2, back + .1, z), (-w / 2, back + .1, z))
        if not k.lod: k.quad(C, (w / 2, y + .1, z + .95), (-w / 2, y + .1, z + .95), (-w / 2, y + .1, z), (w / 2, y + .1, z))
        side = 1 if (j + var) % 2 else -1; a, b = sorted((side * .1, side * (w / 2 - .25)))
        # A winter garden in one half of the bay: a leaning glass front with its own ribs.
        q = [(a, y - .05, z + .95), (b, y - .05, z + .95), (b, back + .15, z + h - .1), (a, back + .15, z + h - .1)]
        k.quad(GC if var % 3 else G, *q)
        if not k.lod:
            for t in np.linspace(0, 1, 5): x = a + (b - a) * t; k.quad(C, (x - .035, y - .1, z + .95), (x + .035, y - .1, z + .95), (x + .035, back + .1, z + h - .08), (x - .035, back + .1, z + h - .08))
            k.quad(C, (a, y + .42, z + .95 + (h - 1.05) * .32), (b, y + .42, z + .95 + (h - 1.05) * .32), (b, y + .46, z + 1.02 + (h - 1.05) * .32), (a, y + .46, z + 1.02 + (h - 1.05) * .32))
            for x in (a, b): k.mesh(GC, [(x, y - .05, z + .95), (x, back, z + .95), (x, back, z + h - .1)], [(0, 1, 2), (2, 1, 0)])
        # The other half: a window wall set back behind a small terrace.
        c = -side * w / 4
        k.plate(G, rect(w * .36, h * .62, c, z + .35 * h * .4), y=back - k.air, win=100 + j * 17 + var * 5)
        if not k.lod:
            with k.tint('#e9e8e2'):
                for x in (-w * .18, -.02, w * .18): k.box('paint', (c + x - .03, c + x + .03), (back - .07, back), (z + .3, z + h * .75), skip='back top bottom')
            if (j * 7 + var * 3) % 5 == 0: k.ball('grass', .5, c, y + .35, z + 1.05, n=7, squash=.6)
    if k.lod < 2:    # cross walls, one between bays, with the blade that runs up the face
        ring = [(steps[low][0] - .55, steps[low][1] - .4)]
        for j in range(low, len(steps)):
            y, z = steps[j]; nxt = steps[j + 1][1] if j + 1 < len(steps) else 23.2; ring += [(y - .45, z + 1.05), (y + .55, nxt - .05)]
        ring += [(steps[-1][0] + 2.6, 23.2), (steps[-1][0] + 2.6, steps[low][1] - .4)]
        with k.at(-w / 2, yaw=90): k.extrude(CC, ring, (-.13, .13), skip='')


def side(k, x0, x1, y, facing, steps, street, gap=None):
    if k.lod == 2:
        with k.at(0, y, yaw=0 if facing < 0 else 180):
            for a, b in ([(x0, gap[0]), (gap[1], x1)] if gap else [(x0, x1)]):
                if facing > 0: a, b = -b, -a
                for j, (d, z) in enumerate(steps):
                    n = steps[j + 1] if j + 1 < len(steps) else (d + 1.4, 23.2); k.quad(C, (a, d, z - .3), (b, d, z - .3), (b, d - .1, z + 1.0), (a, d - .1, z + 1.0)); k.quad(GC, (a, d - .1, z + 1.0), (b, d - .1, z + 1.0), (b, n[0] + .4, n[1] - .2), (a, n[0] + .4, n[1] - .2))
                    k._quads(CC, [[(x - .3, d - .5, z), (x + .3, d - .5, z), (x + .3, n[0] - .3, n[1]), (x - .3, n[0] - .3, n[1])] for x in np.arange(a, b + .1, 11)])
        return
    n = round((x1 - x0) / 5.5); w = (x1 - x0) / n
    for var in range(3):
        at = [i for i in range(n) if k.lod or i % 3 == var]
        if not at: continue
        if k.lod and var: continue
        for low, pick in ((0, [i for i in at if not gap or not gap[0] < x0 + w * (i + .5) < gap[1]]), (99 if street else 3, [i for i in at if gap and gap[0] < x0 + w * (i + .5) < gap[1]])):
            if not pick or low == 99: continue
            with k.piece() as p: bay(k, w, steps, var, street, low)
            k.stamp(p, [(x0 + w * (i + .5), y, 0, 0) if facing < 0 else (x0 + w * (i + .5), y, 0, 180) for i in pick])


def outline(y, facing, steps):
    """The stair as (y, z) points for the end walls, from its foot to the ridge."""
    r = []
    for j, (d, z) in enumerate(steps): r += [(y - facing * d, z if j else -3), (y - facing * d, (steps[j + 1][1] if j + 1 < len(steps) else 23.2))]
    return r


def court(k, x0, x1, west):
    """One of the two long blocks."""
    if west: outer, inner = (-60.6, -1), (-31.2, 1)
    else: outer, inner = (45.2, 1), (14.8, -1)
    gap = None if west else (31, 50)
    side(k, x0, x1, outer[0], outer[1], STREET, True, gap); side(k, x0, x1, inner[0], inner[1], INNER, False, gap)
    a, b = (-45.5, -40.2) if west else (23.8, 30.6)
    k.box('lead', (x0, x1), (a, b), (22.6, 23.3), skip='bottom'); k.box(C, (x0, x1), (a - .1, a + .15), (23.0, 23.75), skip='bottom'); k.box(C, (x0, x1), (b - .15, b + .1), (23.0, 23.75), skip='bottom')
    y0, y1 = (-60.2, -31.2) if west else (15, 44.8)
    core = [(y0 + 2.4, -3), (y1 - 2.4, -3), (y1 - 2.4, 6), ((b + 6), 15), (b, 22.6), (a, 22.6), (a - 6, 15), (y0 + 2.4, 6)]
    # Ends: blank cream walls cut like the section, with a few slits.
    ring = outline(*((-60.6, -1, STREET) if west else (14.8, -1, INNER))) + outline(*((-31.2, 1, INNER) if west else (45.2, 1, STREET)))[::-1]
    for x, yaw in ((x0, 90), (x1, 90)):
        with k.at(x, 0, yaw=90): k.extrude(C, ring, (-.35, .35), skip='')
        if k.lod < 2:
            for q in range(5):
                with k.at(x + (.36 if x == x1 else -.36), (a + b) / 2 - 4 + q * 1.9, 9 + (q % 3) * 3, yaw=90 if x == x1 else -90):
                    with k.shade(.3): k.plate(G, rect(.35, 1.5, 0, 0), y=-k.air)
    for t in (.12, .37, .62, .87):    # lift towers
        x = x0 + (x1 - x0) * t; y = (a + b) / 2; k.box(CC, (x - 2.6, x + 2.6), (y - 2.4, y + 2.4), (22, 28.9), bevel=.05, skip='bottom'); k.box(C, (x - 2.8, x + 2.8), (y - 2.6, y + 2.6), (28.6, 29.1), bevel=.04)
        if not k.lod: k.plate(G, rect(.6, 4, 0, 23.8), y=0) if False else None


def plinth(k):
    """Below the flats: the podium wall to each street, its car park grilles, and the portal to Brunswick Square."""
    for x0, x1, y, s in ((-94, 82.5, -61.3, -1), (-94, 31, 45.9, 1), (50, 88, 45.9, 1)):
        with k.at(x0 if s < 0 else x1, y, yaw=0 if s < 0 else 180):
            L = x1 - x0; k.box(CC, (0, L), (0, 6), (-5.2, 2.0), skip='bottom'); k.railing(ST, [(0, .15), (L, .15)], 2.0, 1.05, spacing=.16, spikes=False)
            if k.lod < 2:
                n = round(L / 5.5)
                with k.piece() as p:
                    with k.shade(.35): k.plate(G, rect(4.2, .95, 0, .15), y=-k.air)
                    if not k.lod:
                        for j in range(6): k.box(CC, (-2.1, 2.1), (-.06, 0), (.2 + j * .15, .28 + j * .15), skip='back')
                k.stamp(p, [(L * (j + .5) / n,) for j in range(n)])
    # Above the portal the back of the flats shows: open decks one over the other behind tall fins.
    with k.at(50.4, 33.4, yaw=180):
        with k.shade(.45): k.plate(CC, rect(19.6, 21.2, 9.8, 2), y=2.4)
        for z in (7.4, 10.1, 12.8, 15.5, 18.2, 20.9): k.box(C, (0, 19.6), (0, 2.5), (z - .3, z + .85), skip='back left right' if k.lod else 'left right')
        for i in range(6): k.extrude_(i) if False else k.box(CC, (i * 3.84 - .22, i * 3.84 + .22), (-1.3, 2.4), (-2, 23.2), bevel=.04, skip='back bottom')
        k.box(C, (0, 19.6), (-.6, 9), (22.9, 23.5), skip='')
    # The portal: five tall legs a side, steps down to the square, the cinema's sign.
    for i in range(5):
        x = 32.4 + i * 4.1
        for y in (18.5, 27): k.box(CC, (x - .4, x + .4), (y - .9, y + .9), (-2, 15.2), bevel=.05, skip='bottom top')
    k.box(C, (31, 50.2), (15, 33), (6.3, 6.9), skip=''); k.box('paving', (31, 50.2), (-2, 44.5), (-3, 1.85), skip='bottom')
    with k.at(40.6, 44.5, yaw=180): k.steps('stone-granite', 18.5, k.pick(12, 6, 2), z=1.85, rise=.155 * 12 / k.pick(12, 6, 2), going=.36 * 12 / k.pick(12, 6, 2))
    for x in (31, 50.2): k.box(C, (x - .2, x + .2), (16, 44), (-4, 14.8), skip='bottom top')
    
    with k.at(50, 32, yaw=180): k.box('iron-black', (1, 8), (-.3, .2), (4.4, 5.6)); k.text('clock-face', 'CURZON', 4.5, 4.7, .75, .08, -.3)
    k.box(CC, (30.6, 38), (45, 46.5), (-4, 2.6), skip='bottom')


def shops(k):
    """Two rows of shops under a shared white canopy, facing each other across the precinct."""
    k.box('paving', (-48, 88), (-17, 0), (-4, 1.82), skip='bottom')
    with k.at(88, -9, yaw=90): k.steps('stone-granite', 15, k.pick(10, 5, 2), z=1.82, rise=.18 * 10 / k.pick(10, 5, 2), going=.38 * 10 / k.pick(10, 5, 2))
    for y0, y1, face, x0, x1 in ((-38, -16.6, 0, -47.5, 83), (-.8, 16.5, 180, -47, 31), (-2.8, 16.5, 180, 50, 88)):
        k.box(C, (x0, x1), (y0 + (0 if face == 0 else .0), y1), (4.9, 6.15)); k.box(C, (x0, x1), (y0 + .6, y1 - (.7 if face == 0 else 0)) if face == 0 else (y0 + .7, y1), (-4, 5), skip='bottom')
        L = x1 - x0
        with (k.at(x1, y1, yaw=180) if face == 0 else k.at(x0, y0)):    # fronts look into the precinct
            n = round(L / 6.1); w = L / n; r = random.Random(int(L))
            for j in range(n):
                x = w * (j + .5); k.plate(SH, rect(w - .35, 2.9, x, 1.85), y=.68)
                if k.lod < 2:
                    with k.tint(r.choice(('#1d1f22', '#a3262a', '#0f5b4d', '#e8e6df', '#27375e', '#c9512b', '#3b3b3b'))): k.box('paint', (x - w / 2 + .2, x + w / 2 - .2), (.45, .7), (3.95, 4.65), skip='back')
                    k.box(ST, (x - w / 2 - .12, x - w / 2 + .12), (.2, .7), (1.8, 4.95), skip='back bottom')
                if not k.lod:
                    with k.shade(1): k.box('clock-face', (x - w * .25, x + w * .2), (.42, .46), (4.18, 4.42), skip='back')
            P = [[(0, .5 - 3.1 * v, 4.95 + .75 * sin(v * pi * .62)), (L, .5 - 3.1 * v, 4.95 + .75 * sin(v * pi * .62))] for v in np.linspace(1, 0, k.pick(7, 4, 3))]
            with k.tint('#eef0ee'): k.grid('paint', P); k.grid('paint', [[(x, y, z - .05) for x, y, z in q] for q in P], flip=True); k.tube('paint', [(0, -2.6, 5.7), (L, -2.6, 5.7)], .09, n=k.pick(6, 4, 3))
            if k.lod < 2:
                with k.piece() as p: k.tube(ST, [(0, .5, 4.1), (0, -1.3, 5.3)], .05, n=4); k.tube(ST, [(0, .5, 4.85), (0, -1.0, 5.55), (0, -2.55, 5.65)], .06, n=4)
                k.stamp(p, [(w * j,) for j in range(1, n)])
        if face == 0:
            for x in range(-40, 84, 14): k.flood(x, -11.5, 2.0, (x, -14.5, 5.2), 3400, 500)
    # Bernard Street end: a big board on the wall and a lip over it.
    with k.at(83, -36, yaw=90):
        with k.tint('#17191c'): k.box('paint', (2, 8.5), (-.12, .02), (1.4, 5.2), skip='back')
        if not k.lod:
            for i, t in enumerate(('THE', 'BRUNSWICK', 'CENTRE')): k.text('clock-face', t, 5.2, 4.4 - i * .5, .3, .02, -.12)
        for z in (3.0, 5.6): k.box(CC, (0, 19.4), (-.03, .02), (z, z + .05), skip='back')
        for x in (6.4, 12.8): k.box(CC, (x, x + .05), (-.03, .02), (-2, 6), skip='back')
    # Waitrose closes the north end.
    k.box(C, (-94.3, -47.5), (-36.4, 16.2), (-3, 7.6), skip='bottom'); k.box(SH, (-47.6, -47.2), (-16, 0), (1.8, 5.0), skip='bottom left'); k.box('lead', (-90, -52), (-30, 10), (7.5, 9.3), skip='bottom')
    with k.at(-47.2, -8, yaw=90):
        k.box(C, (-8.5, 8.5), (-.3, .2), (5, 8.2), bevel=.04)
        with k.shade(1), k.tint('#5b8a2d'): k.text('clock-face', 'WAITROSE', 0, 5.8, 1.1, .1, -.32)
    # The totem on Bernard Street.
    with k.at(90.5, -17.4, yaw=90):
        with k.tint('#15181a'): k.box('paint', (-1, 1), (-.25, .25), (-1, 6.2), bevel=.03, skip='bottom')
        if k.lod < 2:
            for z, c in ((1.2, '#2aa6a0'), (2.3, '#e8e6df'), (3.6, '#2b7fb8')):
                with k.tint(c): k.box('paint', (-.85, .85), (-.28, 0), (z, z + .9), skip='back')
            k.text('clock-face', 'THE BRUNSWICK', 0, 5.3, .16, .02, -.26); k.text('clock-face', 'WAITROSE', 0, 4.75, .16, .02, -.26)


def build(k):
    with k.at(yaw=-68):
        with k.label('west'): court(k, -94.6, 82.6, True)
        with k.label('east'): court(k, -94.4, 88.2, False)
        with k.label('plinth'): plinth(k)
        with k.label('shops'): shops(k)
        for x in (34, 40.6, 47): k.flood(x, 40, 2, (x, 38, 13), 3400, 1500)


export(site, build, 'Shop names are left out except Waitrose and the Curzon.')
