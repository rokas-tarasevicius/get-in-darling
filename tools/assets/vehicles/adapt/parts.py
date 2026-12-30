"""Pieces shared by the recipes: choosing geometry by place, and handing it to the right node and finish."""
import numpy as np
from mesh import Mesh, empty

SIDES = [(-1, 'L'), (1, 'R')]
def zone(x=(-9, 9), y=(-9, 9), z=(-9, 9)):
    """Triangles whose middle lies in a box."""
    return lambda c: (c[:, 0] > x[0]) & (c[:, 0] < x[1]) & (c[:, 1] > y[0]) & (c[:, 1] < y[1]) & (c[:, 2] > z[0]) & (c[:, 2] < z[1])
def small(x=(-9, 9), y=(-9, 9), z=(-9, 9)):
    """A connected piece lying wholly inside a box: badges, letters, stray parts."""
    return lambda lo, hi: lo[0] > x[0] and hi[0] < x[1] and lo[1] > y[0] and hi[1] < y[1] and lo[2] > z[0] and hi[2] < z[1]

def strip(s, *boxes, mat='', node=''):
    """Take off every loose piece lying inside these boxes (x, y, z ranges): badges, letters, brackets."""
    for x, y, z in boxes: s.take(mat, node, piece=small(x, y, z))

def corners(g, mesh, material, hubs, keep=1.):
    """Share a run of wheel parts between the four hubs by position. hubs: front z, rear z, half track, axle height."""
    for end, z in (('F', hubs[0]), ('R', hubs[1])):
        for s, side in SIDES:
            part = mesh.only((np.sign(mesh.c[:, 0]) == s) & (np.abs(mesh.c[:, 2] - z) < .75)) if mesh else mesh
            g.put('Wheel' + end + side, material, part, keep=keep, pivot=(s * hubs[2], hubs[3], z))

def lamps(g, name, material, mesh, keep=1.):
    """A lamp on each side, under its own node so the view can light it."""
    for s, side in SIDES: g.put(name + side, material, mesh.only(np.sign(mesh.c[:, 0]) == s) if mesh else mesh, keep=keep)

def hubs_of(tyres):
    """Front and rear axle, half track and radius, read off the tyres themselves."""
    front, rear = tyres.split(tyres.c[:, 2] < 0)
    lo, hi = front.only(front.c[:, 0] > 0).box; ro, ri = rear.only(rear.c[:, 0] > 0).box
    return (lo[2] + hi[2]) / 2, (ro[2] + ri[2]) / 2, (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2

def dress(g, s, table):
    """Rows of (material, node, ours, keep, levels). A row with no finish throws geometry away; `levels` drops it further off."""
    for mat, node, ours, keep, levels in table:
        m = s.take(mat, node)
        if ours and g.lod < levels: g.put('Body', ours, m, keep=keep)

def clear(g, mesh, privacy=False):
    """Window glass: clear while the cabin behind it is drawn, dark once it is not."""
    g.put('Body', ('Privacy' if privacy else 'Glass') if g.lod < 2 else 'Tint', mesh)

def rolling(g, s, rows, hubs):
    """Wheels far away are the plain ones from fittings: a loft and a painted face."""
    for mat, node, ours, keep, levels in rows:
        m = s.take(mat, node)
        if ours and g.lod < min(levels, 2): corners(g, m, ours, hubs, keep)
    if g.lod == 2: far_wheels(g, hubs)

def far_wheels(g, hubs, width=.21):
    from fittings import wheel
    front, rear, half, r = hubs[:4]
    for end, z in (('F', front), ('R', rear)):
        for sgn, side in SIDES: wheel(g, sgn, half, r, z, r, width, end + side)

def tyres(g, hubs, rim, width, disc=.62, twin=0.):
    """Clean tyres for originals whose own are cut into thousands of tread blocks: bead, bulging wall, squared shoulder, two grooves.
    rim: radius of the wheel inside it. disc: size of the brake behind the spokes, as a share of the tyre's radius. twin: a second tyre this far inside each rear one."""
    front, rear, half, r = hubs[:4]; n = [36, 18, 10][g.lod]; h = r - rim; w = width / 2
    wall = [(-.88, 0), (-1, .35), (-.97, .7), (-.82, .94), (-.62, 1)] if not g.lod else [(-.9, 0), (-1, .4), (-.8, .95)]
    grooves = [(k + d, y) for k in (-.25, .25) for d, y in ((-.06, 1.01), (-.045, .92), (.045, .92), (.06, 1.01))] if not g.lod else [(0, 1.01)]
    a = np.arange(n) * 2 * np.pi / n; turn = lambda line: np.array([[(x, y * np.sin(t), y * np.cos(t)) for t in a] for x, y in line])
    for end, z in (('F', front), ('R', rear)):
        for s, side in SIDES:
            p = np.array((s * half, r, z)); g.node('Wheel' + end + side, tuple(p))
            for q in [p] + ([p - (s * twin, 0, 0)] if twin and end == 'R' else []): g.grid('Tyre', turn([(x * w, rim + h * y) for x, y in wall + grooves + [(-x, y) for x, y in wall[::-1]]]) + q, True, flip=True)
            if disc and g.lod < 2: g.grid('Disc', turn([(s * w * .2, r * disc), (s * w * .2, r * .2)]) + p, True, flip=s > 0)
            g.node()

class Frame:
    """The outline and bow of an old grille, read off its frame, for building something new in its place."""
    def __init__(self, mesh, inset=.02):
        self.p, (lo, hi) = mesh.p, mesh.box; self.lo, self.hi, self.wide = lo[1], hi[1], hi[0]
        x, y, z = self.p.T; self.fit = np.linalg.lstsq(np.stack((np.ones_like(x), np.abs(x), x * x, y), 1), z + inset, rcond=None)[0]
    def z(self, x, y): return self.fit @ np.stack(np.broadcast_arrays(1., np.abs(x), np.square(x), y))
    def half(self, y):
        """Inner edge of the frame at this height."""
        near = self.p[(np.abs(self.p[:, 1] - y) < .014) & (np.abs(self.p[:, 0]) > self.wide * .3)]
        return np.abs(near[:, 0]).min() - .004 if len(near) else self.wide * .8

def cover(g, frame, material, inset=.02, spill=.02, rows=7):
    """A smooth closed panel across an old grille opening."""
    k = Frame(frame, inset); n = [17, 9, 4][g.lod]; ys = np.linspace(k.lo + .012, k.hi - .012, [rows, 4, 2][g.lod])
    g.grid(material, [[(x, y, k.z(x, y)) for x in np.linspace(-1, 1, n) * (k.half(y) + spill)] for y in ys], flip=True)

def slats(g, frame, material='Gloss', back='Plastic', bars=5, height=.012, depth=.03, inset=.02):
    """New horizontal bars inside an old grille frame, with darkness behind them."""
    k = Frame(frame, inset); n = [13, 7, 3][g.lod]; cover(g, frame, back, inset + depth)
    for y in np.linspace(k.lo, k.hi, bars + 2)[1:-1]:
        xs = np.linspace(-1, 1, n) * k.half(y); front, rear = [k.z(x, y) for x in xs], [k.z(x, y) + depth for x in xs]
        for (a, za), (b, zb) in (((-.5, rear), (-.5, front)), ((-.5, front), (.5, front)), ((.5, front), (.5, rear))):  # underside, face, top
            g.grid(material, [[(x, y + a * height, z) for x, z in zip(xs, za)], [(x, y + b * height, z) for x, z in zip(xs, zb)]], flip=True)

def ring(m, hubs, lo, hi):
    """The part of a wheel between two distances from its hub."""
    z = np.where(m.c[:, 2] < 0, hubs[0], hubs[1]); d = np.hypot(m.c[:, 1] - hubs[3], m.c[:, 2] - z)
    return m.only((d >= lo) & (d < hi)) if m else m

def shrink_wheels(m, hubs, k):
    """Smaller wheels on the same axles, still standing on the road."""
    z = np.where(m.p[:, 2] < 0, hubs[0], hubs[1]); p = m.p.copy(); p[:, 1] *= k; p[:, 2] = (p[:, 2] - z) * k + z
    return Mesh(p, m.n, m.f)

def cabin(g, z, half, seat):
    """Four seats, a dash and a wheel, for bodies that came without a cabin. The driver sits on the right."""
    box = g.box
    box('Cabin', (0, .42, z + .1), (2 * half * .86, .12, 2.5), .04); box('Cabin', (0, seat + .16, z - .98), (2 * half * .84, .3, .42), .1)
    for x in (-.37, .37):
        for dz in (-.28, .72):
            box('Seat', (x, seat - .02, z + dz), (.5, .16, .5), .06); box('Seat', (x, seat + .3, z + dz + .27), (.48, .58, .13), .06); box('Seat', (x, seat + .66, z + dz + .3), (.25, .16, .09), .04)
    if g.lod == 0: g.ring('Cabin', (.37, seat + .27, z - .72), .175, .014, 'z', 24, 6)

def combined_lamp(g, end, name, material, glass, cut, keep=1.):
    """Split a combination light across the lens. Its horizontal amber strip blinks independently."""
    signal, main = glass.slice(1, cut).split(lambda p: (p[:,1] > cut[0]) & (p[:,1] < cut[1]))
    lamps(g, 'Indicator'+end, 'Amber', signal, 2.)
    lamps(g, name, material, main, keep)
