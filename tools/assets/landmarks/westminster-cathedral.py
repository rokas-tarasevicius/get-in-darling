"""Westminster Cathedral (John Francis Bentley, 1903): striped red brick and Portland stone, the campanile, the great west arch, three green saucer domes in a row.
Origin on the axis at the foot of the west front, 5.4 m OD, turned -146.3 degrees: x runs to the south-west along the front, y into the church. Plan from the map (w10810446 and its
parts), heights from the laser: domes 35.2 with their foot at 29.3 and 9.2 in radius at y 20, 40.3, 60.9, the fourth at 81.2; galleries 25, chapels 11, transepts 24.3, the tower
9.8 square, its shoulder at 76.6 and the top of its dome at 84. Storeys of the front from a photograph square to it.
"""
from lib import *

parts = ['w316505885', 'w316505886', 'w1149738194', 'w1149738195', 'w1149738196', 'w629765611', 'r6679854', 'r19693992', 'w1436670422', 'w1436670424'] + [f'w4502152{i:02d}' for i in (4, 5, 8, 10, 11, 12, 13, 14, 18, 19, 20, 22)]
site = Site('westminster-cathedral', 'Westminster Cathedral', 529221.4, 179119.0, 5.4, replaces=['w10810446', *parts], radius=95)
R, S, C, L, D = 'brick-red', 'stone-portland', 'copper-green', 'lead', 'iron-black'
BRICK, FAR, DOME = '#cdc29e', '#e8d8c0', '#b9c7d6'
YAW = -146.3


def bands(k, ring, z0, z1, step=1.15, h=.42, closed=True):
    """The white courses round a body, as thin strips."""
    if k.lod == 2: return
    e = k.air; every = k.pick(1, 2, 1); hh = h * k.pick(1, 1.7, 1)
    for z in np.arange(z0 + step * .6, z1 - h, step * every): k.sweep(S, ring, [(e, 0), (e, hh)], z, closed=closed, caps=False)


def body(k, ring, z0, z1, step=1.15, top=True, cap=.35, deep=None):
    """A mass of striped brick with a stone coping."""
    with k.stain(BRICK if k.lod < 2 else FAR): k.prism(R, ring, (z0, z1), skip='bottom top')
    if top: k.floor(L, ring, z=z1 - (.0 if k.lod == 2 else .1))
    bands(k, ring, max(z0, 2.2), z1 - .3, step)
    if k.lod < 2:
        if z0 < 0: k.sweep(S, ring, [(.12, z0), (.12, 1.9), (0, 2.05)], 0)
        if cap: k.moulding(S, ring, z1 - .45, .5, cap, 'coping')


def face(k, w, z0, z1, windows=(), step=1.15, mat=R, cuts=None):
    """One flat striped wall with openings, x from the middle."""
    with (k.stain(BRICK if k.lod < 2 else FAR) if mat == R else k._set()): k.plate(mat, rect(w, z1 - z0, 0, z0), [k._ring(o) for o in windows if k.shows(min(o.w, o.h) * 1.4)])
    for o in windows:
        if k.shows(min(o.w, o.h) * 1.4): k.window(S, o)
    if k.lod == 2 or mat != R: return
    cuts = [(o.x - o.w / 2 - .3, o.x + o.w / 2 + .3, o.z - .2, o.z + o.h + .3) for o in windows] if cuts is None else cuts; every = k.pick(1, 2, 1)
    for z in np.arange(z0 + step * .6, z1 - .3, step * every):
        x = -w / 2
        for a, b, c, d in sorted(cuts) + [(w / 2, w / 2, -1e9, 1e9)]:
            if d <= z or c >= z + .42: continue
            if a - x > .1: k.plate(S, rect(a - x, .42 * k.pick(1, 1.7, 1), (a + x) / 2, z), y=-k.air)
            x = max(x, b)


def oct_(r, x=0., y=0., turn=22.5): return [(x + r * cos(radians(turn + 45 * i)), y + r * sin(radians(turn + 45 * i))) for i in range(8)]


def cap(k, r, x, y, z, h=None, mat=L, colour=DOME, tip=1.2):
    """A little dome with ribs and a stone finial."""
    h = h or r * .95
    with k.stain(colour): k.lathe(mat, [(r * cos(t), h * sin(t)) for t in np.linspace(0, pi / 2 * .94, k.pick(7, 4, 3))] + [(0, h)], x=x, y=y, z=z, n=k.pick(16, 8, 6))
    if k.lod < 2: k.lathe(S, [(.16 * r, h * .96), (.26 * r, h + .25 * tip), (.1 * r, h + .5 * tip), (0, h + tip)], x=x, y=y, z=z, n=6)


def tower(k):
    """The campanile, frame at its centre."""
    q = 4.92; sq = lambda r: [(-r, -r), (r, -r), (r, r), (-r, r)]
    body(k, sq(q), -2.9, 68.6, 1.4, top=False, cap=0)
    if k.lod < 2:                                                       # flat corner strips and the slits up each face
        for a in range(4):
            with k.at(yaw=90 * a), k.at(0, -q):
                for s in (-1, 1):
                    with k.stain(BRICK): k.box(R, (s * (q - 1.0) - 1.0, s * (q - 1.0) + 1.0), (-.28, 0), (2, 65.6), skip='back bottom')
                    for z in np.arange(2.2 + 1.4 * .6, 65, 1.4 * k.pick(1, 2, 1)): k.box(S, (s * (q - 1.0) - 1.0 - .02, s * (q - 1.0) + 1.0 + .02), (-.28 - k.air, 0), (z, z + .42 * k.pick(1, 1.7, 1)), skip='back top bottom')
                for z in (12, 21, 30, 39, 48, 57):
                    k.box(S, (-.75, .75), (-.12, 0), (z - .3, z + 3.0), skip='back')
                    k.plate('glass-window', arch(.72, 2.4, 'round', x=0, z=z, n=k.pick(4, 2, 1)), y=-.12 - k.air, win=1)
                k.box(S, (-1.9, 1.9), (-.9, 0), (62.0, 62.5), skip='back'); k.box(S, (-1.5, 1.5), (-.14, 0), (62.5, 66.0), skip='back')
                with k.shade(.25):
                    for s in (-.68, .68): k.plate(D, arch(.95, 2.7, 'round', x=s, z=62.7, n=k.pick(4, 2, 1)), y=-.14 - k.air)
    # the belvedere under the crown: three open arches a side between striped piers
    k.prism(S, sq(q + .55), (68.4, 69.3), skip=''); r = q + .25
    with k.shade(.22): k.prism(D, sq(q - .7), (69.3, 75.4), skip='top bottom')
    for a in range(4):
        with k.at(yaw=90 * a), k.at(0, -r):
            holes = [Window(x, 70.1, 1.75, 4.3, 'round', reveal=.5, fill=None) for x in (-2.35, 0, 2.35)]
            if k.lod == 2:
                with k.stain(FAR): k.plate(R, rect(2 * r, 6.4, 0, 69.3))
                for o in holes:
                    with k.shade(.2): k.plate(D, rect(1.7, 4.0, o.x, o.z), y=-k.air)
                continue
            face(k, 2 * r, 69.3, 75.8, holes, 1.25)
            for x in (-3.5, -1.17, 1.17, 3.5): k.lathe(S, [(.22, 70.1), (.16, 70.4), (.16, 72.9), (.28, 73.3)], x=x, y=-.12, n=k.pick(8, 4, 3))
            k.box(S, (-r, r), (-.35, 0), (69.9, 70.15), skip='back')
    k.prism(S, sq(r + .5), (75.7, 76.4), skip=''); 
    if k.lod < 2:
        for s in (-1, 1):
            for t in (-1, 1): k.box(S, (s * 4.3 - .6, s * 4.3 + .6), (t * 4.3 - .6, t * 4.3 + .6), (76.4, 77.6), skip='bottom'); cap(k, .75, s * 4.3, t * 4.3, 77.6, .8, tip=.8)
    # the octagon and its dome
    o = oct_(3.7); 
    with k.stain(BRICK if k.lod < 2 else FAR): k.prism(R, o, (76.4, 80.6), skip='bottom')
    bands(k, o, 76.6, 80.4, .95, .32)
    if k.lod < 2:
        for i, w in k.edges(o):
            with k.at(w / 2), k.shade(.25): k.plate(D, arch(1.1, 2.6, 'round', x=0, z=77.3, n=3), y=-k.air * 2)
    k.prism(S, oct_(4.1), (80.4, 80.9), skip='')
    cap(k, 3.35, 0, 0, 80.9, 3.1, tip=.7)
    k.lathe('gilt', [(.09, 84.3), (.09, 87.2), (0, 87.25)], n=k.pick(4, 4, 3))
    if k.lod < 2: k.box('gilt', (-.75, .75), (-.09, .09), (86.0, 86.25))


def turret(k, x, y, r, z0, z1, dome=True, open_=0.):
    """An eight-sided striped turret with arched openings under its dome."""
    o = oct_(r / cos(pi / 8), x, y); body(k, o, z0, z1, 1.0, top=False, cap=.25)
    if open_ and k.lod < 2:
        for i, w in k.edges(o):
            with k.at(w / 2):
                k.box(S, (-w * .36, w * .36), (-.06, 0), (z1 - open_ - 1.0, z1 - .75), skip='back')
                with k.shade(.22): k.plate(D, arch(w * .5, open_, 'round', x=0, z=z1 - open_ - .8, n=3), y=-.06 - k.air)
    k.prism(S, oct_(r / cos(pi / 8) + .3, x, y), (z1 - .1, z1 + .3), skip='bottom'); cap(k, r * .97, x, y, z1 + .3)


def column(k, x, y, z0, z1, r):
    if k.lod == 2: return
    k.lathe(S, [(r * 1.5, z0), (r * 1.4, z0 + r), (r, z0 + r * 1.6), (r * .94, z1 - r * 2.2), (r * 1.5, z1 - r * .3), (r * 1.55, z1)], x=x, y=y, n=k.pick(9, 5, 4))


def portal(k):
    """The west front to the first balustrade: a deep round arch over three doors, stone with thin brick courses."""
    H, top, r, zs, d = 9.0, 14.3, 5.35, 7.9, 2.6; N = k.pick(18, 9, 5)
    arc = lambda q, z=zs: [(q * cos(t), z + q * sin(t)) for t in np.linspace(0, pi, N)]
    k.plate(S, [(-H, -1.6), (-r, -1.6), *arc(r)[::-1], (r, -1.6), (H, -1.6), (H, top), (-H, top)])
    for s in (-1, 1): k.quad(S, *[(s * H, 0, -1.6), (s * H, 4.4, -1.6), (s * H, 4.4, top), (s * H, 0, top)][::s])
    path = [(r, -.2), *arc(r), (-r, -.2)]
    steps = k.pick(4, 2, 1)
    for i in range(steps):                                              # the arch steps back, brick and stone in turn
        a, b = r - i * .27, r - (i + 1) * .27; y0, y1 = d * i / steps, d * (i + 1) / steps
        pa, pb = [(a, -.2), *arc(a), (-a, -.2)], [(b, -.2), *arc(b), (-b, -.2)]
        with (k.stain(BRICK) if i % 2 == 0 and k.lod < 2 else k._set()): k.grid(R if i % 2 == 0 and k.lod < 2 else S, [[(x, y0, z) for x, z in pa], [(x, y1, z) for x, z in pa]], angle=30)
        k.grid(S, [[(x, y1, z) for x, z in pa], [(x, y1, z) for x, z in pb]], angle=30)
    b = r - steps * .27
    # voussoirs: a ring of brick in the stone face
    if k.lod < 2:
        with k.stain(BRICK): k.grid(R, [[(x, -k.air, z) for x, z in arc(r + 1.05)], [(x, -k.air, z) for x, z in arc(r + .55)]], angle=30, flip=False)
        k.trim(S, arc(r), [(-.05, 0), (0, .18), (.45, .22), (.5, 0)], 0); k.trim(S, arc(r + 1.05), [(0, 0), (0, .16), (.28, .22), (.3, 0)], 0)
    # tympanum: gold mosaic with the five figures, over a stone lintel
    with k.at(0, d):
        k.plate('gold-mosaic', [(b, zs), *arc(b)[1:-1], (-b, zs)])
        if k.lod < 2:
            for x, h, w, c in ((0, 3.3, 1.5, '#8a2f33'), (-1.75, 2.3, .8, '#2f4e7d'), (1.75, 2.3, .8, '#2f4e7d'), (-3.05, 1.75, .8, '#54663f'), (3.05, 1.75, .8, '#54663f')):
                with k.tint(c): k.plate('paint', [(x - w / 2, zs + .15), (x + w / 2, zs + .15), (x + w * .42, zs + h * .72), (x - w * .42, zs + h * .72)], y=-k.air * 1.5)
                with k.tint('#d9b69a'): k.plate('paint', circle(.26 if h < 3 else .3, 8, x, zs + h * .82), y=-k.air * 1.5)
                with k.tint('#e9d48c'): k.plate('paint', circle(.42 if h < 3 else .5, 10, x, zs + h * .82), y=-k.air * .8) if k.lod == 0 else None
        k.box(S, (-b, b), (-.35, 0), (6.5, zs), skip='back left right')
        doors = [Window(0, .35, 3.0, 5.4, 'flat', reveal=.6, fill='timber', bars=(2, 1), frame=None, surround=.35, trim=S), *[Window(s * 3.05, .35, 1.7, 3.6, 'flat', reveal=.6, fill='timber', bars=(1, 1), frame=None, surround=.25, trim=S) for s in (-1, 1)]]
        k.plate(S, rect(2 * b, 6.8, 0, -.2), [k._ring(o) for o in doors])
        for o in doors:
            with k.stain('#5b4333'): k.plate('timber', k._ring(o), y=.6)
            k.window(S, Window(o.x, o.z, o.w, o.h, reveal=.6, fill=None, surround=o.surround))
        for x in (-1.95, 1.95, -4.1, 4.1): column(k, x if abs(x) < 4 else x * .97, -.35, .3, 6.5, .22)
    # flanks: paired columns and niches in stone, medallions, the inscription and the balustrade
    for s in (-1, 1):
        if k.lod < 2:
            for x in (6.5, 8.4): column(k, s * x, -.42, 1.4, 7.3, .3); k.box(S, (s * x - .5, s * x + .5), (-.95, 0), (-1.6, 1.4), skip='back bottom')
            k.box(S, sorted((s * 5.9, s * 9.0)), (-.8, 0), (7.3, 8.0), skip='back'); k.box(S, sorted((s * 5.8, s * 9.1)), (-1.0, 0), (8.0, 8.35), skip='back')
            with k.shade(.35): k.plate(D, arch(1.0, 3.2, 'round', x=s * 7.45, z=2.6, n=4), y=-k.air)
            if k.lod == 0:
                k.box('marble', (s * 7.45 - .25, s * 7.45 + .25), (-.3, 0), (2.7, 5.0), skip='back')
                with k.stain(BRICK):
                    for z in np.arange(1.0, 13.4, .9):
                        for x0, x1 in ((6.15, 6.35), (7.0, 7.9), (8.65, 8.95)) if z < 7 else ((7.6 if z < 11.6 else 6.9, 8.95),): k.plate(R, rect(x1 - x0, .28, s * (x0 + x1) / 2, z), y=-k.air)
    if k.lod < 2:
        k.box(S, (-H - .2, H + .2), (-.45, 0), (13.9, 14.5), skip='back')
        k.balustrade(S, [(-H, -.15), (H, -.15)], 14.5, 1.0, closed=False, pier=3.0, spacing=.36, w=.26) if k.lod == 0 else k.box(S, (-H, H), (-.28, -.02), (14.5, 15.5), skip='bottom')
    k.floor(S, [(-H, 0), (H, 0), (H, 4.6), (-H, 4.6)], z=14.5)
    k.steps('stone-granite', 11, 3, x=0, y=0, z=.35)


def front(k):
    portal(k)
    # second storey: an arcade of five windows, set back
    with k.at(0, 4.3):
        wins = [Window(x, 15.6, 1.35, 2.9, 'round', reveal=.4, bars=(2, 3), tint='#2f3a33', surround=k.pick(.18, 0, 0)) for x in (-6.4, -3.3, 0, 3.3, 6.4)]
        face(k, 21, 9, 19.6, wins, 1.1); k.box(S, (-10.5, 10.5), (-.4, 0), (19.2, 19.8), skip='back')
        if k.lod < 2:
            k.box(S, (-10.5, 10.5), (-.12, 0), (14.6, 15.4), skip='back')
            for x in (-4.9, -1.65, 1.65, 4.9): column(k, x, -.2, 15.5, 18.0, .2)
        for s in (-1, 1): k.quad(R, *[(s * 10.5, 0, 9), (s * 10.5, 5, 9), (s * 10.5, 5, 19.6), (s * 10.5, 0, 19.6)][::s])
    k.floor(S, [(-10.5, 4.3), (10.5, 4.3), (10.5, 10), (-10.5, 10)], z=19.7)
    # third: the segmental gallery in front of the great lunette
    with k.at(0, 6.4):
        a = [(-6.6, 19.7), (6.6, 19.7), (6.6, 21.6), *[(6.6 * cos(t), 21.6 + 2.0 * sin(t)) for t in np.linspace(.25, pi - .25, k.pick(11, 6, 4))], (-6.6, 21.6)]
        with k.stain(BRICK if k.lod < 2 else FAR): k.extrude(R, a, (0, .8), side=S)
        if k.lod < 2:
            for z in (20.4, 21.5): k.plate(S, rect(12.8, .34, 0, z), y=-k.air)
            k.trim(S, a[2:], [(-.1, -.1), (-.1, .2), (.35, .25), (.35, -.8)], 0)
            with k.shade(.25):
                for x in (-4.4, -2.2, 0, 2.2, 4.4): k.plate(D, arch(1.1, 1.75 - abs(x) * .12, 'round', x=x, z=20.75, n=4), y=-k.air * 2)
    # the nave gable with its thermal window between the two stair turrets
    with k.at(0, 9.6):
        lune = Window(0, 22.6, 11.0, 5.4, 'round', rise=5.4, reveal=.7, bars=(1, 1), frame=None)
        face(k, 15, 19, 30.0, [lune], 1.15, cuts=[(-6.2, 6.2, 22.4, 28.6)])
        if k.lod < 2:
            for t in (45, 78, 102, 135): k.box(S, (5.5 * cos(radians(t)) - .22, 5.5 * cos(radians(t)) + .22), (.1, .5), (22.6, 22.6 + 5.3 * sin(radians(t))), skip='back bottom top')
            k.trim(S, [(5.5 * cos(t), 22.6 + 5.4 * sin(t)) for t in np.linspace(0, pi, k.pick(15, 7, 3))], [(0, 0), (0, .2), (.6, .25), (.6, 0)], 0)
        k.box(S, (-7.5, 7.5), (-.35, .4), (29.6, 30.2), skip='back')
    for s in (-1, 1):
        x = s * 8.3; q = 1.75; sq = [(x - q, 7.6), (x + q, 7.6), (x + q, 11.1), (x - q, 11.1)]
        body(k, sq, 14, 27.4, 1.0, top=True, cap=.3)
        if k.lod < 2:
            with k.shade(.25): k.plate(D, arch(.7, 2.2, 'round', x=x, z=22.5, n=3), y=7.6 - k.air * 2)
        turret(k, x, 9.35, 1.6, 27.3, 31.2, open_=2.2)
        # the domed turrets that flank the portal, and the lower blocks beside them
        turret(k, s * 12.2, 3.4, 2.75, -1.6, 19.0, open_=2.5)
        if k.lod < 2:
            with k.at(s * 12.2, 3.4 - 2.75):
                for z in (3.2, 8.2): k.plate('glass-window', arch(.7, 2.0, 'round', x=0, z=z, n=3), y=-k.air * 2, win=1); k.trim(S, arch(.7, 2.0, 'round', x=0, z=z, n=3)[1:], [(0, 0), (0, .1), (.2, .1), (.2, 0)], 0)
    body(k, [(-25.0, 4.2), (-9.5, 4.2), (-9.5, 11.4), (-25.0, 11.4)], -2.9, 12.8); body(k, [(9.5, 4.2), (21.8, 4.2), (21.8, 24), (9.5, 24)], -2.9, 13.6)
    for c, w in ((-20.2, 9.0), (18.2, 7.0)):
        with k.at(c, 4.2 - 2.6 * k.air):
            for x in ((-2.6, 0, 2.6) if w > 8 else (-1.3, 1.3)): k.window(S, Window(x, 2.6, 1.0, 2.7, 'round', reveal=0, bars=(1, 1), frame=None, surround=.22)); k.window(S, Window(x, 8.2, 1.0, 2.4, 'round', reveal=0, bars=(1, 1), frame=None, surround=.22))
    with k.at(21.8 + 2.6 * k.air, 14, yaw=90):
        for x in (-7, -3.5, 0, 3.5, 7): k.window(S, Window(x, 8.0, 1.1, 2.8, 'round', reveal=0, bars=(1, 1), frame=None, surround=.22))


def lunette(k, w=11.6):
    """A dome bay of the side wall: a thermal window under a wide arch."""
    h = w / 2; face_w = 20.4
    lune = Window(0, 16.8, w, h, 'round', reveal=.7, bars=(1, 1), frame=None)
    small = [Window(x, 12.6, 1.1, 2.3, 'round', reveal=.35, bars=(2, 2), tint='#2f3a33') for x in (-6.3, -3.8, -1.3, 1.3, 3.8, 6.3)]
    face(k, face_w, 10.5, 25.0, [lune] + small, 1.25, cuts=[(-h - .7, h + .7, 16.5, 23.4), *[(o.x - .8, o.x + .8, 12.4, 15.1) for o in small]])
    if k.lod < 2:
        for t in (52, 82, 98, 128): k.box(S, (h * cos(radians(t)) - .25, h * cos(radians(t)) + .25), (.05, .5), (16.8, 16.8 + h * sin(radians(t)) * .99), skip='back bottom top')
        k.trim(S, [(h * cos(t), 16.8 + h * sin(t)) for t in np.linspace(0, pi, k.pick(17, 8, 3))], [(0, 0), (0, .2), (.65, .25), (.65, 0)], 0)
    k.box(S, (-face_w / 2, face_w / 2), (-.3, .1), (24.6, 25.2), skip='back')
    for s in (-1, 1):
        with k.stain(BRICK if k.lod < 2 else FAR): k.box(R, (s * 9.5 - .7, s * 9.5 + .7), (-.7, 0), (10.5, 25.9), skip='back bottom')
        if k.lod < 2:
            for z in np.arange(11.4, 25, 1.25 * k.pick(1, 2, 1)): k.box(S, (s * 9.5 - .7 - k.air, s * 9.5 + .7 + k.air), (-.7 - k.air, 0), (z, z + .36), skip='back top bottom')


def church(k):
    # nave: its roof with the domes, the side walls bay by bay
    for a, b in ((-16.4, -7.5), (7.5, 16.4)):
        with k.at((a + b) / 2, 9.7): face(k, b - a, 8, 25.0); k.box(S, (-(b - a) / 2, (b - a) / 2), (-.3, .1), (24.6, 25.2), skip='back')
    k.floor('stone-portland', [(-16.4, 9.6), (16.4, 9.6), (16.4, 92), (-16.4, 92)], z=25.0)
    body(k, [(-11.2, 10.4), (11.2, 10.4), (11.2, 92), (-11.2, 92)], 24.0, 29.4, 1.25, top=False, cap=.3)
    k.floor('stone-portland', [(-11.2, 9.7), (11.2, 9.7), (11.2, 92), (-11.2, 92)], z=29.3)
    for y, r, top in ((20.0, 9.1, 35.1), (40.3, 9.1, 35.2), (60.9, 9.1, 35.3), (81.2, 8.9, 33.7)):
        h = top - 29.9; R0 = (r * r + h * h) / (2 * h); a0 = asin(min(1, r / R0)); m = k.pick(8, 4, 2)
        k.lathe(S, [(r + .5, 29.2), (r + .5, 29.75), (r, 29.95)], y=y, n=k.pick(36, 18, 10))
        k.lathe(C, [(R0 * sin(a0 * (1 - i / m)), 29.9 + R0 * cos(a0 * (1 - i / m)) - R0 + h) for i in range(m)] + [(0, top)], y=y, n=k.pick(36, 18, 10))
        if k.lod < 2: k.lathe(C, [(.7, -.05), (.7, .35), (0, .6)], y=y, z=top, n=8)
    with k.piece() as p: lunette(k)
    for y in (20.0, 40.3): k.stamp(p, [(16.4, y, 0, 90), (-16.4, y, 0, 270)])
    k.stamp(p, [(16.4, 81.4, 0, 90), (-16.4, 81.4, 0, 270)])
    k.quad(R, (16.4, 92, 0), (-16.4, 92, 0), (-16.4, 92, 25), (16.4, 92, 25))
    # chapels along the sides
    def chapel(side, x0, x1, y0, y1, h, n):
        a, b = sorted((side * x0, side * x1)); body(k, [(a, y0), (b, y0), (b, y1), (a, y1)], -3.4, h, 1.25)
        with k.at(side * (x1 + 2.6 * k.air), (y0 + y1) / 2, yaw=90 * side):
            for i in range(n):
                x = (i + .5 - n / 2) * (y1 - y0) / n
                for z in (3.4, 7.4)[:1 if h < 9 else 2]: k.window(S, Window(x, z, 1.15, 2.3, 'round', reveal=0, bars=(1, 1), frame=None, surround=.24))
    chapel(1, 16, 22.0, 24, 50, 11.0, 6); chapel(1, 16, 22.0, 71, 97, 12.4, 6); chapel(-1, 16, 26.6, 21, 50, 10.9, 7); chapel(-1, 16, 24.0, 72, 93, 12.2, 5)
    # transepts, with a gable, twin arches high up and a pointed stair turret
    for s, x1 in ((1, 22.2), (-1, 27.0)):
        a, b = sorted((s * 11, s * x1)); body(k, [(a, 50), (b, 50), (b, 71.5), (a, 71.5)], -3.4, 24.4)
        with k.at(s * (x1 + .02), 60.8, yaw=90 * s):
            with k.stain(BRICK if k.lod < 2 else FAR): k.extrude(R, [(-6.6, 24.2), (6.6, 24.2), (6.6, 25.6), (0, 29.2), (-6.6, 25.6)], (-.25, .6), side=S)
            if k.lod < 2:
                for z in (24.6, 25.8, 27.0, 28.0): q = min(6.5, (29.2 - z - .42) / 3.6 * 6.6); k.plate(S, rect(2 * q, .42, 0, z), y=-.25 - k.air)
                k.trim(S, [(6.7, 25.5), (0, 29.2), (-6.7, 25.5)], [(-.05, -.1), (-.05, .5), (.3, .55), (.3, -.6)], 0)
            for x in (-3.0, 3.0):
                k.window(S, Window(x, 13.5, 4.0, 7.6, 'round', reveal=0, bars=(1, 1), frame=None, surround=.45), y=-2.6 * k.air)
                if k.lod < 2: k.box(S, (x - .16, x + .16), (-.18, 0), (13.5, 19.4), skip='back'); k.box(S, (x - 2.0, x + 2.0), (-.18, 0), (16.6, 17.0), skip='back')
            for x in (-6, -2, 2, 6): k.window(S, Window(x, 4.0, 1.3, 2.8, 'round', reveal=0, bars=(1, 1), frame=None, surround=.25), y=-2.6 * k.air)
        for y in (51.4, 70.1):
            x = s * (x1 - .6); q = 1.65; body(k, [(x - q, y - q), (x + q, y - q), (x + q, y + q), (x - q, y + q)], -3.4, 27.0, 1.25, top=False)
            with k.stain('#c8ccd2'): k.lathe('slate', [(q * 1.55, 27.0), (0, 32.0)], x=x, y=y, n=4, turn=45)
    # the east end: two round stair turrets and the apse
    for x in (-13.8, 6.8): turret(k, x, 93.4, 2.0, -3.4, 31.6, open_=2.2)
    ring = [(-11.6, 90), (6, 90), *[(-2.8 + 8.4 * cos(t), 98.6 + 8.6 * sin(t)) for t in np.linspace(0, pi, k.pick(17, 9, 5))]]
    body(k, ring, -3.4, 20.3, 1.25, top=False); k.loft(L, [[(x, y, 20.3) for x, y in ring], [(-2.8 + (x + 2.8) * .35, 92 + (y - 92) * .3, 24.2) for x, y in ring]])
    if k.lod < 2:
        for t in (20, 55, 90, 125, 160):
            with k.at(-2.8 + 8.42 * cos(radians(t)), 98.6 + 8.62 * sin(radians(t)), yaw=t + 90): k.window(S, Window(0, 14.0, 1.2, 3.4, 'round', reveal=0, bars=(1, 1), frame=None, surround=.25), y=-k.air * 3)
    body(k, [(8.6, 97.5), (25, 97.5), (25, 109.5), (8.6, 109.5)], -3.4, 11.0); k.roof([(8.6, 97.5), (25, 97.5), (25, 109.5), (8.6, 109.5)], 11.0, [('slate', None, 26)], gables=(1, 3), gable=R)


def build(k):
    with k.at(yaw=YAW):
        with k.label('front'): front(k)
        with k.label('church'): church(k)
        with k.label('tower'), k.at(-21.6, 16.2): tower(k)
        if k.lod == 0:
            W = '#ffd2a0'
            for s in (-1, 1):
                k.flood(s * 6, -7, .4, (s * 5, 0, 7), 2900, 6500, W); k.flood(s * 12, -5, .4, (s * 12, 2, 14), 2900, 7000, W); k.flood(s * 5, 2.5, 15.2, (s * 5, 8, 23), 2900, 5000, W); k.flood(s * 8, 5.5, 20.2, (s * 8, 9, 29), 2900, 4500, W)
            k.flood(0, .8, .8, (0, 2.6, 8), 2900, 3500, W)
            for x, y in ((-21.6, 2.5), (-34, 16)): k.flood(x, y, .5, (-21.6, 16, 22), 2900, 22000, W); k.flood(x, y, 1, (-21.6, 16, 48), 2900, 46000, W)
            for x, y in ((-21.6, 6.0), (-31.5, 16.2)): k.flood(x, y, 13.4 if y < 10 else 1, (-21.6, 16.2, 74), 2900, 60000, W)
            k.flood(-21.6, 13, 77, (-21.6, 16.2, 82), 2900, 1500, W)


export(site, build, 'Striped brick and stone; the west front and the campanile are floodlit.')
