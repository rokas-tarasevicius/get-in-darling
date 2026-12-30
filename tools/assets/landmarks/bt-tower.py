"""BT Tower, Ministry of Public Building and Works (Eric Bedford, G. R. Yeats), 1964. 177 m to the top of the drum, 189 m with
the aerials. OSGB w5022282 is the neck; the laser sees the head 4 m north-west of its true place, so the map wins.
Radii from the map parts and two photographs scaled on the 177 m: neck 5.9, glass shaft 8.1, head 10.1, drum 6.4 m. Heights
read from Fitzroy Square with straight verticals: collar 31 to 36, glass to 111.6, six open aerial decks to 141, bowl to 148,
restaurant floors to 164, screen to 170, drum to 177. The big horn aerials and dishes left in 2011: the decks are bare."""
from lib import *

site = Site('bt-tower', 'BT Tower', 529225.4, 181922.2, y=26.2, radius=60, replaces=['w5022282', 'w331903528', 'w331903529', 'w331903530', 'w331903531', 'w331901552', 'w192156427'])
C, G, A, I, ST = 'concrete', 'glass-curtain', 'aluminium', 'iron-black', 'steel'
R = 8.1


def n_(k, near=64): return k.pick(near, 32, 14)


def fins(k, r, z0, z1, n, w, d, mat=A):
    """Upright bars round a drum."""
    if k.lod == 2: return
    with k.piece() as p: k.box(mat, (-w / 2, w / 2), (-r - d, -r + .02), (z0, z1), skip='back top bottom')
    k.stamp(p, [(0, 0, 0, 360 * (i + .5) / n) for i in range(n)])


def deck(k, z, r, core=3.9):
    """An open aerial platform: a tapering slab, a solid edge and a rail with odds and ends on it."""
    m = n_(k, 48)
    k.lathe(C, [(core, z - 1.15), (r - .5, z - .55), (r, z - .45), (r, z + .5), (r - .12, z + .5), (r - .12, z), (core, z)], n=m, angle=20)
    if k.lod: return
    k.lathe(ST, [(r - .1, z + 1.25), (r + .02, z + 1.25), (r + .02, z + 1.33), (r - .1, z + 1.33)], n=m); fins(k, r - .1, z + .4, z + 1.3, 32, .05, .06, ST)
    q = random.Random(int(z * 10))
    for _ in range(round(r * 1.6)):
        a = q.uniform(0, 360)
        with k.at(yaw=a), k.at(0, -r + .1, z + .4):
            if q.random() < .4: k.tube(ST, [(0, 0, 0), (0, -.25, 2.6)], .05, n=5); k.box(ST, (-.12, .12), (-.4, -.2), (1.3, 2.7))
            else: k.lathe(A, [(0, .0), (.3, .1), (.42, .3), (.38, .34), (0, .2)], 0, -.2, .5, n=8)


def build(k):
    m = n_(k)
    with k.label('shaft'):
        k.lathe(C, [(6.5, -2), (6.5, 8), (5.9, 9), (5.9, 28), (6.1, 29.6), (8.3, 31.2)], n=m)
        if not k.lod:    # the ribs under the collar
            with k.piece() as p: k.mesh(C, [(-.12, -5.9, 27.6), (.12, -5.9, 27.6), (.12, -8.4, 31.2), (-.12, -8.4, 31.2), (-.12, -5.9, 31.2), (.12, -5.9, 31.2)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2)])
            k.stamp(p, [(0, 0, 0, 10 * i) for i in range(36)])
        k.lathe(A, [(8.3, 31.2), (8.65, 31.3), (8.65, 35.6), (8.2, 35.9), (8.0, 35.9)], n=m)
        k.lathe(I, [(7.7, 35.9), (7.7, 37.4)], n=m)
        z0, z1, fl = 37.4, 111.6, 18; h = (z1 - z0) / fl
        k.lathe(G, [(R, z0), (R, z1)], n=m)
        if k.lod == 2:
            for j in range(0, fl + 1, 3): k.lathe(A, [(R + .13, z0 + j * h), (R + .13, z0 + j * h + 1.4)], n=m)
        else:
            for j in range(fl):
                a = z0 + j * h; b = min(a + 1.45, z1 + .5)
                with k.tint('#7f9790'): k.lathe('paint', [(R + .05, a), (R + .09, a), (R + .09, b), (R + .05, b)], n=m)
                k.lathe(A, [(R + .08, b), (R + .22, b), (R + .22, b + .12), (R + .08, b + .12)], n=m)
            fins(k, R, z0, z1, k.pick(64, 32, 0), k.pick(.09, .16, 0), .16)
        k.lathe(C, [(R - .3, z1 - .1), (R + .4, z1 + .3), (R + .4, z1 + .75), (3.5, z1 + .9)], n=m)
        ring = [(-18.2, -1.1), (-6.4, -17), (13.25, 0), (9.9, 2.3), (7, 5.7), (4, 12.5)]    # the bridge between the exchange blocks
        k.prism(C, ring, (13.9, 18.2), skip=''); k.prism(G, offset(ring, .16), (15.0, 17.2), skip='top bottom')
    with k.label('decks'):
        k.lathe(C, [(3.9, z1), (3.9, 141)], n=n_(k, 32))
        for z, r in ((113.6, 7.9), (119.6, 7.9), (124.4, 5.0), (129.1, 7.7), (134.4, 7.9), (139.4, 4.9)): deck(k, z, r)
        if not k.lod:
            for a in (20, 200):
                with k.at(yaw=a):
                    for x in (-.5, .5): k.tube(ST, [(x, -6.8, 112), (x, -6.8, 141)], .06, n=4)
                    for j in range(20): k.tube(ST, [(-.5, -6.8, 112 + j * 1.45), (.5, -6.8, 112.7 + j * 1.45)], .035, n=4)
    with k.label('head'):
        dark = lambda a, b, r: k.lathe(I, [(r, a), (r, b)], n=m)
        k.lathe(C, [(3.5, 139.7), (4.6, 141.0), (8.5, 145.2), (8.75, 145.5), (8.75, 147.4), (8.5, 147.5)], n=m, angle=20)    # the bowl
        dark(147.4, 148.4, 8.1)
        k.lathe(C, [(8.1, 148.3), (8.75, 148.4), (8.75, 149.3), (8.6, 149.3)], n=m); k.lathe(G, [(8.6, 149.3), (8.6, 150.9)], n=m); k.lathe(A, [(8.75, 150.9), (8.75, 152.0), (8.6, 152.0)], n=m); k.lathe(G, [(8.6, 152), (8.6, 153.6)], n=m)
        k.lathe(C, [(8.4, 153.35), (9.6, 153.9), (10.05, 154.3), (10.1, 156.3), (9.9, 156.4)], n=m, angle=20)
        k.lathe(G, [(9.9, 156.4), (9.9, 159.4)], n=m); k.lathe(C, [(9.9, 159.4), (10.1, 159.45), (10.1, 161.1), (9.85, 161.2)], n=m)
        k.lathe('glass-shop', [(9.6, 161.2), (9.6, 162.9)], n=m); k.lathe(A, [(9.6, 162.9), (9.95, 162.9), (9.95, 163.4), (9.6, 163.5)], n=m)
        for r, a, b in ((8.6, 149.3, 153.4), (9.9, 156.4, 159.4), (9.6, 161.2, 162.9)): fins(k, r, a, b, k.pick(56, 28, 0), .1, .16)
        k.lathe(I, [(9.35, 163.4), (9.35, 164.1)], n=m)
        with k.tint('#3f22b4'): k.lathe('screen', [(9.2, 164.0), (9.4, 164.1), (9.4, 170.0), (9.2, 170.1)], n=m); 
        k.lathe(C, [(9.2, 170.1), (5.1, 170.3)], n=m)
        dark(170.2, 171.8, 5.4)
        k.lathe(C, [(5.4, 171.8), (6.35, 171.85), (6.4, 172.0), (6.4, 176.9), (6.1, 177.2), (0, 177.2)], n=m, angle=20); fins(k, 6.4, 172, 176.9, 40, .06, .05, C)
        for a in (25, 145, 265):    # the roundel on the screen, bent round it
            with k.at(yaw=a):
                on = lambda x, z: (9.46 * sin(x / 9.46), -9.46 * cos(x / 9.46), z)
                if k.lod < 2:
                    c = circle(2.05, k.pick(36, 16, 8), 0, 167.05); d = circle(1.8, k.pick(36, 16, 8), 0, 167.05)
                    k.grid('clock-face', [[on(*p) for p in q + q[:1]] for q in (c, d)][::1], angle=80)
                for s in ([[(-1.25, 166.1), (-.95, 166.1), (-.95, 168.0), (-1.25, 168.0)], [(-.95, 166.1), (-.15, 166.1), (-.15, 166.4), (-.95, 166.4)], [(-.95, 166.92), (-.2, 166.92), (-.2, 167.2), (-.95, 167.2)], [(-.95, 167.7), (-.25, 167.7), (-.25, 168.0), (-.95, 168.0)], [(-.2, 166.35), (.08, 166.35), (.08, 167.0), (-.2, 167.0)], [(-.28, 167.1), (0, 167.1), (0, 167.8), (-.28, 167.8)], [(.2, 167.7), (1.35, 167.7), (1.35, 168.0), (.2, 168.0)], [(.62, 166.1), (.93, 166.1), (.93, 167.7), (.62, 167.7)]] if k.lod < 2 else []): k.quad('clock-face', *[on(*p) for p in s])
    with k.label('mast'):
        k.box(ST, (-1.5, 1.5), (-1.5, 1.5), (177, 177.5))
        if k.lod < 2:
            for x in (-1.2, 1.2):
                for y in (-1.2, 1.2): k.tube(ST, [(x, y, 177), (x, y, 183.4)], .08, n=4)
            for j in range(5):
                z = 177.6 + j * 1.25
                for a in range(4):
                    with k.at(yaw=90 * a): k.tube(ST, [(-1.2, -1.2, z), (1.2, -1.2, z + 1.2)], .045, n=4); k.tube(ST, [(-1.2, -1.2, z + 1.2), (1.2, -1.2, z + 1.2)], .045, n=4)
            k.box(ST, (-1.4, 1.4), (-1.4, 1.4), (183.3, 183.5))
        else: k.box(ST, (-.9, .9), (-.9, .9), (177.4, 183.4))
        for x, y, z in ((-.9, .3, 188.9), (.6, -.5, 187.2), (.3, .9, 185.8)): k.tube(ST, [(x, y, 183), (x, y, z)], k.pick(.07, .1, .16))
    # Lamps on the aerial decks shine up under the bowl.
    for a in range(0, 360, 60):
        with k.at(yaw=a): k.flood(0, -7.4, 135.4, (0, -6.2, 145), 3000, 900); k.flood(0, -7.2, 120.3, (0, -6, 128), 3000, 500); k.flood(0, -16, 26, (0, -8, 60), 3000, 3500)


export(site, build, 'With the purple information screen. The exchange at its foot is left to the street builder. [exempt laser: the head is plotted four metres off] [exempt ground: it stands inside the exchange]')
