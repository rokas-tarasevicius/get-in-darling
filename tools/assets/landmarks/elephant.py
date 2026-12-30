"""Shared by the models round Elephant and Castle: plans in the game's own metres, and the few things they have in common.
Not a landmark itself. `At(x, z)` makes a function from game metres (x east, z south) to the plan of a site that stands there."""
from lib import *


def At(x0, z0): return lambda *p: [(x - x0, z0 - z) for x, z in p]


def spot(x, z): return dict(e=530000 + x, n=180000 - z)


def osgb(*p): return [[530000 + x, 180000 - z] for x, z in p]


def lod_box(k, mat, x, y, z, skip='back'):
    """A box that is only its front at the far level."""
    k.box(mat, x, y, z, skip='back left right top bottom' if k.lod == 2 else skip)


def panes(k, x0, x1, z0, z1, y, cols, rows, bar=.05, frame='aluminium', deep=.04, win=None, glass='glass-window'):
    """Glass with bars: one sheet with its own number, bars only near."""
    k._ids += 1; k.plate(glass, [(x0, z0), (x1, z0), (x1, z1), (x0, z1)], y=y, win=(k._ids if win is None else win) if glass == 'glass-window' else 0)
    if k.lod: return
    for i in range(1, cols): c = x0 + (x1 - x0) * i / cols; k.box(frame, (c - bar / 2, c + bar / 2), (y - deep, y), (z0, z1), skip='back top bottom')
    for i in range(1, rows): c = z0 + (z1 - z0) * i / rows; k.box(frame, (x0, x1), (y - deep, y), (c - bar / 2, c + bar / 2), skip='back left right')
    for a, b in ((x0, x0 + bar), (x1 - bar, x1)): k.box(frame, (a, b), (y - deep * 1.2, y), (z0, z1), skip='back top bottom')
    for a, b in ((z0, z0 + bar), (z1 - bar, z1)): k.box(frame, (x0, x1), (y - deep * 1.2, y), (a, b), skip='back left right')


def board(k, words, x, z, w, h, back, ink, y=0., out=.12, size=None, mat='paint', font=None, lit=False):
    """A flat sign w by h centred on x, standing on z, with raised letters."""
    with k.tint(back): k.box(mat, (x - w / 2, x + w / 2), (y - out, y), (z, z + h), skip='back')
    if words and k.lod == 0:
        with k.tint(ink): k.text('clock-face' if lit else 'paint', words, x, z + h / 2 - (size or h * .5) * .36, size or h * .5, proud=.015, y=y - out, font=font)


def roundel(k, x, z, r, y=0., out=.1, words='UNDERGROUND', sides=1):
    """The Underground's ring and bar, r is the outer radius of the ring."""
    n = k.pick(28, 14, 8); f = y - out
    with k.tint('#d4222a'): k.extrude('paint', circle(r, n, x, z), (f, y), holes=[circle(r * .62, n, x, z)], skip='back')
    with k.tint('#f2f2ee'): k.extrude('paint', circle(r * .62, n, x, z), (f + out * .4, y), skip='back')
    with k.tint('#1c2f8c'): k.box('paint', (x - r * 1.22, x + r * 1.22), (f - .03, y), (z - r * .2, z + r * .2), skip='back')
    if k.lod == 0 and words:
        with k.tint('#ffffff'): k.text('paint', words, x, z - r * .085, r * .24, proud=.01, y=f - .03)


# ---------------------------------------------------------------- blocks of flats, by strips

class Glass:
    """Collects panes on a wall frame and draws them as one: every pane is a cell of its own in the game's pattern of lit rooms
    (`glass-curtain` lights cells of 4.5 by 3.6 m), so light stops at the slab and at the pier. Homes lie left of nought in the pattern and get lamps of their own; `home=False` is an office."""
    def __init__(self, k, seed=1, home=True): self.k, self.rng, self.P, self.U, self.shift = k, np.random.default_rng(seed), [], [], -80 * 4.5 if home else 0.
    def pane(self, x0, x1, z0, z1, y=0.):
        if x1 - x0 < .05 or z1 - z0 < .05: return
        n = max(1, ceil((x1 - x0) / 4.4 - 1e-6)); w = (x1 - x0) / n; h = min(z1 - z0, 3.5)
        for i in range(n):
            a = x0 + i * w; c = self.rng.integers(0, 60, 2) * (4.5, 3.6) + (self.shift + .04, .04); s = h / (z1 - z0)
            self.P += [(a, y, z0), (a + w, y, z0), (a + w, y, z1), (a, y, z1)]; self.U += [c, c + (w, 0), c + (w, (z1 - z0) * max(s, .7)), c + (0, (z1 - z0) * max(s, .7))]
    def draw(self):
        m = len(self.P) // 4; U = np.array(self.U)
        if m and np.linalg.det(self.k.M[:3, :3]) < 0: U = U.reshape(-1, 4, 2)[:, (1, 0, 3, 2)].reshape(-1, 2)    # a front drawn the other way round
        if m: self.k._emit('glass-curtain', self.P, (np.arange(m)[:, None, None] * 4 + np.array([[0, 1, 2], [0, 2, 3]])).reshape(-1, 3), np.tile((0, -1., 0), (4 * m, 1)), uv=U)


def rows(z0, z1, h): return [z0 + i * h for i in range(int(round((z1 - z0) / h)))]


DEEP = -2.2    # walls start here: the ground round the junction falls by half a metre


def pier(k, x0, x1, z0, z1, tint, out=.12, mat='paint', thick=0.):
    out = max(out, k.air * 1.08)
    with (k.tint(tint) if mat in TINTED else k.stain(tint)): k.box(mat, (x0, x1), (-out, thick), (z0, z1), skip='bottom' if thick else 'back bottom' if k.lod < 2 else 'back bottom top')


def strip_glass(k, g, x0, x1, z0, z1, h, metal='#3c4247', slab=.34, slab_tint='#9ea3a4', cols=0, y=0.):
    """A strip of glass between slabs: a pane a floor, a thin band at each, mullions near."""
    if k.lod == 2: [g.pane(x0, x1, z, min(z1, z + 4 * h), y - .02) for z in np.arange(z0, z1 - .5, 4 * h)]; return
    for z in rows(z0, z1, h): g.pane(x0, x1, z + slab, z + h, y)
    if slab:
        with k.tint(slab_tint): k._quads('paint', [[(x0, y - .03, z), (x1, y - .03, z), (x1, y - .03, z + slab), (x0, y - .03, z + slab)] for z in rows(z0, z1, h)])
    if k.lod == 0:
        with k.tint(metal):
            for i in range(1, cols): x = x0 + (x1 - x0) * i / cols; k.box('paint', (x - .035, x + .035), (y - .1, y), (z0, z1), skip='back top bottom')


def balconies(k, g, x0, x1, z0, z1, h, out=1.6, slab_tint='#b9b9b4', back='#6d7274', rail='#6b8390', cols=4, first=True, deep=0.):
    """A bay of balconies: glass wall behind, a slab every floor that sticks out, a glass balustrade with its rail."""
    w = x1 - x0; zs = rows(z0, z1, h)
    if k.lod == 2: [g.pane(x0, x1, z, min(z1, z + 3 * h), deep - .02) for z in np.arange(z0, z1 - .5, 3 * h)]
    else: [g.pane(x0, x1, z + .25, z + h - .05, deep) for z in zs]
    with k.tint(back): k._quads('paint', [[(x0, deep - .02, z), (x1, deep - .02, z), (x1, deep - .02, z + .25), (x0, deep - .02, z + .25)] for z in zs]) if k.lod < 2 else None
    if k.lod == 2:
        zs = zs[0 if first else 1:][::2]    # every other slab, twice as strong
        for c, t, q in ((.9, slab_tint, lambda z: [(x0, -out, z - .35), (x1, -out, z - .35), (x1, -out, z + .15), (x0, -out, z + .15)]), (.9, rail, lambda z: [(x0, -out, z + .15), (x1, -out, z + .15), (x1, -out, z + 1.1), (x0, -out, z + 1.1)]),
                        (.3, slab_tint, lambda z: [(x0, 0, z - .35), (x1, 0, z - .35), (x1, -out, z - .35), (x0, -out, z - .35)]), (.5, rail, lambda z: [(x0, -out, z + 1.1), (x1, -out, z + 1.1), (x1, 0, z + 1.1), (x0, 0, z + 1.1)])):
            with k.tint(t), k.shade(c): k._quads('paint', [q(z) for z in zs])
        return
    with k.piece() as p:
        with k.tint(slab_tint): k.box('paint', (x0, x1), (-out, deep), (-.24, 0), skip='back')
        q = [[(x0, -out + .04, 0), (x1, -out + .04, 0), (x1, -out + .04, 1.1), (x0, -out + .04, 1.1)], [(x1, -out + .08, 0), (x0, -out + .08, 0), (x0, -out + .08, 1.1), (x1, -out + .08, 1.1)],
             [(x0 + .02, 0, 0), (x0 + .02, -out, 0), (x0 + .02, -out, 1.1), (x0 + .02, 0, 1.1)], [(x1 - .02, -out, 0), (x1 - .02, 0, 0), (x1 - .02, 0, 1.1), (x1 - .02, -out, 1.1)]]
        with k.tint(rail): k._quads('paint', q[:1] + q[2:] if k.lod else q)
        if k.lod == 0:
            with k.tint('#5a6064'): k.box('paint', (x0, x1), (-out, -out + .1), (1.08, 1.14), skip='bottom')
            with k.tint('#474d51'):
                for i in range(1, cols): x = x0 + w * i / cols; k.box('paint', (x - .04, x + .04), (deep - .08, deep), (.25, h - .24), skip='back top bottom')
    k.stamp(p, [(0, 0, z) for z in zs[0 if first else 1:]])


def slits(k, g, x0, x1, z0, z1, h, tint, at_, w=.62, tall=2.1, out=.05, groove=0.):
    """A panel with narrow upright windows, one a floor at each x in `at_`."""
    pier(k, x0, x1, z0, z1, tint, out)
    y = -max(out, k.air * 1.08) - max(.012, k.air)
    for j, z in enumerate(rows(z0, z1, h)):
        if k.lod == 2 and j % 4: continue
        for x in at_: g.pane(x - w / 2, x + w / 2, z + .55, z + .55 + (tall if k.lod < 2 else 3.2 * h), y)
    if groove and k.lod == 0:
        with k.shade(.35), k.tint(tint):
            for x in np.arange(x0 + groove, x1 - .1, groove): k.box('paint', (x - .02, x + .02), (-out - .01, -out), (z0, z1), skip='back top bottom')


def frame_box(k, x0, x1, y0, y1, z0, z1, r=.16, tint='#6a7074'):
    """An open steel frame standing on a roof."""
    with k.tint(tint):
        for x in (x0, x1):
            for y in (y0, y1): k.box('paint', (x - r, x + r), (y - r, y + r), (z0, z1), skip='bottom')
        for z in ((z1,) if k.lod == 2 else (z1, (z0 + z1) / 2)):
            for x in (x0, x1): k.box('paint', (x - r, x + r), (y0, y1), (z - r, z + r), skip='')
            for y in (y0, y1): k.box('paint', (x0, x1), (y - r, y + r), (z - r, z + r), skip='')


def punched(k, g, w, z0, z1, cols, h, wall, win=(1.5, 1.9), sill=.6, reveal=.28, frame='#2b2f33', skip=lambda c, r: False, open_=lambda c, r: False, x0=0., mat='paint', band=0., bronze=None):
    """A precast wall with a grid of openings: `cols` bays across w, a storey every h. skip leaves a cell blank, open_ makes it a
    loggia. Near it has real reveals; far away dark panes lie on the wall."""
    n = int(round((z1 - z0) / h)); b = (w - x0) / cols; ww, wh = win
    cell = lambda c, r: (x0 + b * (c + .5), z0 + r * h + sill)
    tone = k.tint(wall) if mat in TINTED else k.stain(wall)
    holes = [(c, r) for r in range(n) for c in range(cols) if not skip(c, r)]
    if k.lod == 2:
        with tone: k.plate(mat, [(0, z0), (w, z0), (w, z1), (0, z1)])
        for c in range(cols):
            for r in range(0, n, 2):
                if skip(c, r): continue
                x, z = cell(c, r); g.pane(x - ww / 2, x + ww / 2, z, min(z1 - .1, z + wh + (h * .55)), -k.air * 1.08)
        return
    # one strip of wall a storey, with its holes: flat quads round each opening are cheaper than one big face with holes
    q, side = [], []
    for r in range(n):
        lo, hi = z0 + r * h, z0 + (r + 1) * h; xs = [0.]
        q0 = [cell(c, r) for c in range(cols) if not skip(c, r)]
        if not q0: q.append([(0, 0, lo), (w, 0, lo), (w, 0, hi), (0, 0, hi)]); continue
        a, t = q0[0][1], q0[0][1] + wh
        q += [[(0, 0, lo), (w, 0, lo), (w, 0, a), (0, 0, a)], [(0, 0, t), (w, 0, t), (w, 0, hi), (0, 0, hi)]]
        edge = [0.] + [v for x, _ in q0 for v in (x - ww / 2, x + ww / 2)] + [w]
        q += [[(u, 0, a), (v, 0, a), (v, 0, t), (u, 0, t)] for u, v in zip(edge[::2], edge[1::2]) if v - u > .01]
        for c in range(cols):
            if skip(c, r): continue
            x, z = cell(c, r); d = 1.5 if open_(c, r) else reveal; L, Rr, B, T = x - ww / 2, x + ww / 2, z, z + wh
            side += [[(L, 0, B), (L, d, B), (L, d, T), (L, 0, T)], [(Rr, d, B), (Rr, 0, B), (Rr, 0, T), (Rr, d, T)], [(L, 0, B), (Rr, 0, B), (Rr, d, B), (L, d, B)], [(L, d, T), (Rr, d, T), (Rr, 0, T), (L, 0, T)]]
            g.pane(L, Rr, B, T, d)
            if k.lod == 0:
                with k.tint(frame):
                    if open_(c, r): k.box('paint', (L, Rr), (.02, .06), (B + .0, B + .08), skip='back'); k.box('paint', (L, Rr), (.02, .06), (B + 1.02, B + 1.1), skip='back')
                    else:
                        m = L + ww * .36; k._quads('paint', [[(m - .03, d - .03, B), (m + .03, d - .03, B), (m + .03, d - .03, T), (m - .03, d - .03, T)], [(L, d - .03, B), (Rr, d - .03, B), (Rr, d - .03, B + .07), (L, d - .03, B + .07)], [(L, d - .03, T - .07), (Rr, d - .03, T - .07), (Rr, d - .03, T), (L, d - .03, T)]])
    with tone: k._quads(mat, q)
    with (k.tint(bronze or frame) if True else k._set()): k._quads('paint', side)


def openings(k, g, w, z0, z1, holes, wall, reveal=.4, side=None, side_at='both', mat='paint', soffit='#2a2c2e', cut=0., fill=None):
    """One band of wall from z0 to z1 with openings (x0, x1, lo, hi) from left to right, all with the same lo and hi. Sides may have a
    colour of their own; `fill(x0, x1, lo, hi, y)` draws what stands in an opening, glass otherwise. Far away: plates on a plate."""
    tone = k.tint(wall) if mat in TINTED else k.stain(wall)
    if k.lod == 2 or not holes:
        with tone: k.plate(mat, [(0, z0), (w, z0), (w, z1), (0, z1)])
        for a, b, lo, hi in holes:
            s = (b - a) * .3 if side else 0
            g.pane(a + s, b, lo, hi, -k.air * 1.08)
            if side:
                with k.tint(side): k.plate('paint', [(a, lo), (a + s, lo), (a + s, hi), (a, hi)], y=-k.air * 1.08)
        return
    lo, hi = holes[0][2], holes[0][3]; edge = [0.] + [v for h in holes for v in h[:2]] + [w]
    with tone: k._quads(mat, [[(0, 0, z0), (w, 0, z0), (w, 0, lo), (0, 0, lo)], [(0, 0, hi), (w, 0, hi), (w, 0, z1), (0, 0, z1)]] + [[(u, 0, lo), (v, 0, lo), (v, 0, hi), (u, 0, hi)] for u, v in zip(edge[::2], edge[1::2]) if v - u > .01])
    L = [[(a, 0, lo), (a, reveal, lo), (a, reveal, hi), (a, 0, hi)] for a, b, *_ in holes]; R = [[(b, reveal, lo), (b, 0, lo), (b, 0, hi), (b, reveal, hi)] for a, b, *_ in holes]
    with k.tint(side or soffit): k._quads('paint', L + R)
    with k.tint(soffit): k._quads('paint', [q for a, b, *_ in holes for q in ([(a, 0, lo), (b, 0, lo), (b, reveal, lo), (a, reveal, lo)], [(a, reveal, hi), (b, reveal, hi), (b, 0, hi), (a, 0, hi)])])
    for a, b, *_ in holes: (fill or (lambda a, b, lo, hi, y: g.pane(a, b, lo, hi, y)))(a, b, lo, hi, reveal)


def runs(g, x0, x1, z0, z1, y, cells):
    """One sheet of glass over many rooms of one floor, a room for each of `cells`: cheap, and the lamps still stop at the walls."""
    c = g.rng.integers(0, 60, 2) * (4.5, 3.6) + (g.shift + .04, .04)
    g.P += [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)]; g.U += [c, c + (cells * 4.5 - .08, 0), c + (cells * 4.5 - .08, 2.6), c + (0, 2.6)]


def slab_box(k, x, y, z, tint, mat='paint', skip='bottom', shade=None):
    with k.tint(tint): k.box(mat, x, y, z, skip=skip)
