"""Cabin: seats, partition, rails, doors and the driver's station. Every anchor and pivot is the
one the views already use."""
import numpy as np
from math import cos, sin, pi
from body import CHARTS, offside
from details import blob, crate
from guides import *
from trim import *
from wheels import sharp, turn

WHEEL, TILT = np.array([.411, .942, -.548]), .431


def pad(g, m, centre, size, crown=(0, 0, 0), edge=.16, level=1, shape=None, cuts=1):
    """Upholstered block: a crate with tight edges, bulged faces and an optional extra shape."""
    k = np.concatenate([[-1, -1 + edge], np.linspace(-1 + edge, 1 - edge, cuts + 2)[1:-1], [1 - edge, 1]])

    def at(x, y, z):
        p = np.array([x, y, z], float)
        q = p.copy()
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3
            q[a] += crown[a] * p[a] * (1 - p[b] ** 2) * (1 - p[c] ** 2)
        q = q * np.array(size) / 2
        return np.array(centre) + (shape(q, p) if shape else q)
    return blob(g, m, *crate(k, k, k, at), level=level)


def tube(g, m, pts, r, n=10, loop=False):
    g.tube(m, sweep_curve(pts, .03) if len(pts) > 2 and not loop else pts, r, n, loop)


# ---- passengers ---------------------------------------------------------------------------------
ACROSS = np.array([(-1., -.150), (-1., -.055), (-.985, -.018), (-.93, .010), (-.80, .021), (-.67, .010), (-.628, -.0045), (-.588, .0015), (-.30, .003), (0, .004)])
ACROSS = np.vstack([ACROSS, ACROSS[-2::-1] * (-1, 1)])
PANEL = 6              # columns inside the groove are the centre panel


def quilt(g, rows, shut=None):
    """Sew a grid of points into leather with a fabric centre. Both share the grid's normals."""
    rows = np.asarray(rows)
    h, w, _ = rows.shape
    n = np.zeros_like(rows)
    du, dv = np.gradient(rows, axis=1), np.gradient(rows, axis=0)
    n = unit(np.cross(du, dv))
    if n[h // 2, w // 2] @ np.array([0, 1., -1.]) < 0:
        n = -n
    for m, keep in (('Leather', lambda i: i < PANEL or i >= w - 1 - PANEL), ('Inset', lambda i: PANEL <= i < w - 1 - PANEL)):
        f = []
        for j in range(h - 1):
            for i in range(w - 1):
                if keep(i):
                    k = j * w + i
                    f += [(k, k + 1, k + w + 1), (k, k + w + 1, k + w)]
        f = np.array(f)
        p = rows.reshape(-1, 3)
        c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
        if (c * n.reshape(-1, 3)[f[:, 0]]).sum() < 0:
            f = f[:, ::-1]
        g.mesh(m, p, f, n.reshape(-1, 3))


def seams(at, half=.010, deep=.0048):
    return [q for z in at for q in ((z - half, 0), (z, -deep), (z + half, 0))]


def seat(g, x, z, w, driver=False):
    top = .729 if driver else .746         # the cushion where one sits
    path = [(-.262, -.150), (-.280, -.085), (-.272, -.034), (-.240, .000), (-.185, .013)]
    path += [(q, .010 - .016 * smooth(-.15, .12, q) + d) for q, d in seams((-.115, -.030, .055, .140))] + [(.205, .000), (.262, .018), (.285, -.030)]
    rows = []
    for dz, dy in path:
        k = np.interp(dz, [-.28, -.20, .20, .285], [.55, 1, 1, .5])
        rows.append([(x + .5 * w * fx * (1 - .02 * (dz < -.25)), max(top + dy + fy * (k if fy > -.02 else 1), top - .160), z + dz) for fx, fy in ACROSS])
    quilt(g, rows)
    # backrest: crease, face, roll over the top. Bolsters reach forward and the shoulders draw in.
    y0, z0 = top - .015, z + .168
    path = [(0., .020), (.035, .000), (.070, -.004)] + [(q, -.004 + d) for q, d in ((q, -d) for q, d in seams((.140, .225, .310, .395)))]
    path += [(.480, -.004), (.525, .004), (.552, .024), (.566, .055), (.566, .085)]
    rows = []
    for t, dz in path:
        u = t / .566
        wide = 1 - .115 * smooth(.50, 1, u)
        lean = .118 * u ** 1.15 - .014 * sin(pi * min(1, u))
        rows.append([(x + .5 * w * fx * wide, y0 + t, z0 + lean + dz - (fy * 1.25 if fy > -.02 else -.105 if fy < -.1 else -.045) * (1 if t < .55 else .4)) for fx, fy in ACROSS])
    rows = np.array(rows)
    rows[-1, :, 2] = np.maximum(rows[-1, :, 2], rows[-1, 0, 2])
    quilt(g, rows)
    back = [[(x + .5 * w * f * (1 - .115 * smooth(.50, 1, t)), y0 + .566 * t, z0 + .112 + .118 * t ** 1.15 - .014 * sin(pi * t)) for f in (1, .6, 0, -.6, -1)] for t in (0, .25, .5, .75, 1)]
    g.grid('Trim', back)
    for s in (-1, 1):
        g.disc('Chrome', (x + .070 * s, top + .555, z + .318), .0062, .10, 'y', 8)
    pad(g, 'Leather', (x, top + .640, z + .310), (.280, .180, .096), (.05, .08, .20), .30, 1, lambda q, p: q + (0, 0, .018 * p[1]), 0)
    # buckle and belt stalk
    g.box('Trim', (x - w * .5 + .03, top + .010, z + .10), (.030, .085, .045), .010, n=2)
    g.box('Hazard', (x - w * .5 + .03, top + .054, z + .10), (.022, .006, .030), .002, n=1)


def passengers(g, shell):
    box = g.box
    g.grid('Carpet', [[(x, .361, z) for x in (-.88, 0, .88)] for z in (1.44, .30, -.78)])
    box('Trim', (0, .364, .824), (1.52, .014, 1.20), .006, n=1)
    for i in range(-11, 12):                       # ribbed rubber mat
        g.grid('Seal', [[(i * .064 + dx, .3712 + dy, z) for z in (.25, 1.40)] for dx, dy in ((-.014, 0), (-.009, .0030), (.009, .0030), (.014, 0))], flip=True)
    seat(g, .411, -.131, .505, True)
    g.node('SeatDriver', (.411, .728, -.135))
    g.node('DriverEye', (.411, 1.407, -.134))
    g.node()
    box('Trim', (.411, .505, -.110), (.430, .180, .440), .040, n=2)
    for i, side in enumerate(['L', 'C', 'R']):
        x = (i - 1) * .513
        seat(g, x, 1.679, .500)
        g.node('Seat' + side, (x, .747, 1.656))
        g.node()
    box('Trim', (0, .480, 1.70), (1.18, .260, .56), .05, n=2)
    # shelf behind the bench up to the tailgate glass
    box('Carpet', (0, 1.02, 2.12), (1.26, .03, .30), .012, n=1)
    # partition: solid below, clear above, framed to the shape of the body
    z = .237
    inner = lambda y: float(shell.surface.cast([(3., y, z)], (-1, 0, 0))[0][0, 0]) - .058
    box('Trim', (0, .640, z), (1.56, .620, .070), .030, n=2)
    box('Leather', (0, .690, z + .040), (1.44, .430, .020), .018, n=2)
    ys = np.array([.93, 1.07, 1.25, 1.45, 1.62])
    side = [(inner(max(y, 1.0)), y) for y in ys]
    top = float(shell.surface.cast([(0, 3., z)], (0, -1, 0))[0][0, 1]) - .062
    ring = side + [(side[-1][0] - .035, top - .035), (side[-1][0] - .10, top - .012), (.35, top), (0, top)]
    ring = ring + [(-x, y) for x, y in ring[-2::-1]]
    pts = np.array([(x, y, z) for x, y in fillet(ring, [.02] + [.2] * (len(ring) - 2) + [.02], step=.12)])
    k = len(pts)
    mid = pts.mean(0)
    g.mesh('Partition', np.vstack([mid, pts]), [(0, i + 1, (i + 1) % k + 1) for i in range(k)])
    for r, m in ((.0125, 'Seal'),):
        g.tube(m, pts, r, 8, True)
    for x in (-.255, .255):
        g.tube('Seal', [(x, .93, z), (x, top, z)], .0105, 8)
    g.tube('Alloy', [(-.80, .945, z + .012), (.80, .945, z + .012)], .010, 10)
    box('Seal', (0, 1.00, z + .02), (.30, .085, .030), .016, n=2)
    for s in (-1, 1):
        # tip-ups, folded against the partition
        x = s * .396
        pad(g, 'Leather', (x, .930, .318), (.430, .500, .075), (0, 0, .25), .18, 1)
        g.node('TipUp' + ('L' if s < 0 else 'R'), (x, .716, .415))
        pad(g, 'Inset', (x, .905, .440), (.420, .400, .070), (0, 0, .2), .18, 1)
        box('Trim', (x, .905, .480), (.395, .375, .022), .018, n=2)
        box('Grip', (x, 1.035, .494), (.110, .026, .010), .008, n=2)
        g.node()
        for t in (-1, 1):
            g.disc('Steel', (x + t * .205, .716, .416), .030, .030, 'x', 16)
        # yellow grab rails by the doors
        a = inner(1.45) - .045
        tube(g, 'Grip', [(a, .700, .300), (a + .004, .735, .420), (a, .820, .452), (a - .012, 1.10, .452), (a - .036, 1.44, .446), (a - .060, 1.60, .405), (a - .072, 1.70, .310)]
             if s > 0 else [(-a, .700, .300), (-a - .004, .735, .420), (-a, .820, .452), (-a + .012, 1.10, .452), (-a + .036, 1.44, .446), (-a + .060, 1.60, .405), (-a + .072, 1.70, .310)], .0155, 12)
        r = lambda zz: float(shell.surface.cast([(3., 1.70, zz)], (-1, 0, 0))[0][0, 0]) - .085
        tube(g, 'Grip', [(s * (r(.72) + .03), 1.725, .720), (s * r(.74), 1.668, .745), (s * r(.80), 1.655, .800), (s * r(1.0), 1.655, 1.0), (s * r(1.06), 1.668, 1.055), (s * (r(1.08) + .03), 1.725, 1.080)], .0125, 10)
        # belts on the rear quarters
        q = lambda y, zz, d=.055: s * (float(shell.surface.cast([(3., y, zz)], (-1, 0, 0))[0][0, 0]) - d)
        g.tube('Trim', [(q(1.52, 1.98), 1.52, 1.98), (s * .735, 1.24, 1.885), (s * .752, .74, 1.60)], .016, 6)
        box('Trim', (q(1.54, 1.98, .062), 1.54, 1.98), (.030, .075, .050), .012, n=2)
        # wheel boxes with an armrest
        box('Carpet', (s * .690, .560, 1.55), (.150, .420, .86), .070, 'x', 4)
        box('Leather', (s * .700, .800, 1.52), (.135, .070, .560), .030, 'x', 3)
        # reading lights
        box('Dial', (s * .40, 1.785, 1.10), (.055, .008, .16), .02, 'y', 3)


# ---- skins ---------------------------------------------------------------------------------------
def linings(cutter):
    """Second skins inside the glasshouse, set in from the metal, and a dark backing to every panel."""
    c, g, s = cutter, cutter.g, cutter.shell
    high = lambda q: q[:, 1] > 1.055
    inside = lambda m, d, keep=None: dict(skin=False, lining=(m, d, keep), tol=.0006, longest=.12)
    back = lambda name, *holes: c.panel(name, level=0, holes=holes, skin=False, lining=('Gap', .015, None), tol=.0015, longest=.16)
    g.both = False
    c.panel('roof', level=1, **inside('Lining', .034))
    c.panel('gate', level=1, holes=[s.glass_t], jamb='Trim', **inside('Trim', .040))
    for name in ('bonnet', 'nose', 'scuttle', 'roof', 'tail', 'apron_f', 'apron_r'):
        back(name, *([s.grille] if name == 'nose' else []))
    back('gate', s.glass_t)
    g.both = True
    c.panel('side', level=1, holes=[s.glass_q], jamb='Lining', **inside('Lining', .042, high))
    c.panel('side', level=0, holes=[s.glass_q], **inside('Trim', .060, lambda q: (q[:, 1] < 1.10) & (q[:, 1] > .72) & (q[:, 2] > 1.3)))
    back('side', s.glass_q)
    back('wing')
    back('sill')
    g.node('DoorFR')
    c.panel('door_f', level=1, holes=[s.glass_f], jamb='Trim', **inside('Trim', .036, high))
    back('door_f', s.glass_f)
    g.node('DoorRR')
    c.panel('door_r', level=1, holes=[s.glass_r], jamb='Trim', **inside('Trim', .036, high))
    back('door_r', s.glass_r)
    g.node('Body')
    g.both = False


def doors(g, shell):
    """Cards inside the two offside doors, shaped to the door skin. Call with g.both set."""
    for node, a, b, front in (('DoorFR', -.985, -.118, True), ('DoorRR', -.075, 1.325, False)):
        g.node(node)
        zs = np.linspace(a, b, 14 if not front else 11)
        # card: armrest swells out of a flat panel
        ys = np.array([.375, .40, .50, .62, .690, .725, .765, .800, .840, .90, .98, 1.040, 1.075, 1.086, 1.080])
        off = np.array([.060, .068, .076, .084, .112, .150, .162, .150, .104, .086, .076, .066, .056, .040, .022])
        skin = shell.surface.cast(np.stack([np.full(len(zs), 3.), np.full(len(zs), .70), zs], 1), (-1, 0, 0))[0][:, 0]
        waist = shell.surface.cast(np.stack([np.full(len(zs), 3.), np.full(len(zs), 1.10), zs], 1), (-1, 0, 0))[0][:, 0]
        rows = []
        for y, o in zip(ys, off):
            t = smooth(.80, 1.08, y)
            w = np.clip(np.minimum(zs - a, b - zs) / .16, 0, 1)
            o_ = .060 + (o - .060) * (w if .66 < y < .86 else 1)
            x = skin * (1 - t) + (waist + .022) * t - o_
            cut = np.where((y < .74) & (not front) & (zs > 1.05), .06, 0)
            rows.append(np.stack([x - cut, np.full(len(zs), y), zs], 1))
        rows = np.array(rows)
        k = 9
        g.grid('Leather', rows[:k + 1], flip=False)
        g.grid('Trim', rows[k:], flip=False)
        mid = .5 * (a + b)
        x = float(np.interp(mid, zs, rows[6][:, 0]))
        g.box('Trim', (x + .02, .800, mid - .05), (.085, .016, .30), .012, 'x', 2)
        for j in range(3):
            g.box('Seal', (x + .010, .811, mid - .13 + j * .045), (.030, .010, .030), .004, n=2)
        # pull and speaker
        g.box('Alloy', (float(np.interp(a + .22, zs, rows[10][:, 0])) - .010, .955, a + .22), (.018, .030, .120), .012, 'x', 3)
        c = np.array([float(np.interp(a + .17, zs, rows[2][:, 0])) - .004, .520, a + .19])
        turn(g, 'Trim', c, [(-.004, .001), (-.004, .066), (-.008, .072), (-.006, .078), (.004, .080)][::-1], 28)
        if not front:
            tube(g, 'Grip', [(x + .03, .905, .790), (x - .012, .885, .775), (x - .016, .800, .735), (x + .02, .775, .720)], .0145, 10)
    g.node()


def tub(g, shell):
    """Everything that closes the cabin: pillar trims, sills, kick panels and the walls beside the bench. Call with g.both set."""
    def skin(y, z):
        x = shell.surface.cast([(3., max(y, .42), z)], (-1, 0, 0))[0][0, 0]
        return x if np.isfinite(x) else .922           # inside a wheel arch there is no skin
    ys = np.array([.372, .55, .80, .98, 1.06, 1.12, 1.30, 1.50, 1.66, 1.735])
    for z0, half in ((-.0955, .050), (1.3425, .046)):
        rows = []
        for dz, dx in ((-half, .046), (-half + .004, .062), (-half + .016, .069), (0, .071), (half - .016, .069), (half - .004, .062), (half, .046)):
            rows.append([(skin(y, z0 + dz) - dx, y, z0 + dz) for y in ys])
        g.grid('Trim', rows, flip=True)
    # sill plate, bright strip let into it
    g.grid('Trim', [[(x, y, z) for z in (-1.02, .2, 1.36)] for x, y in ((.905, .366), (.890, .384), (.800, .386), (.786, .376), (.782, .358))])
    g.grid('Alloy', [[(x, .3866, z) for z in (-.86, -.24)] for x in (.872, .822)])
    g.grid('Alloy', [[(x, .3866, z) for z in (.06, 1.22)] for x in (.872, .822)])
    # kick panel ahead of the door, up to the foot of the screen
    g.grid('Trim', [[(skin(y, min(z, -1.02)) - .075, y, z) for z in (-.955, -1.06, -1.20)] for y in (.355, .55, .75, .95, 1.055)])
    # quarter panels beside and behind the bench
    g.grid('Trim', [[(x - .05 * (y > 1), y, z) for x, z in ((.815, 1.30), (.815, 1.75), (.786, 2.03), (.670, 2.235))] for y in (.355, .70, 1.0, 1.045)])
    g.grid('Trim', [[(x, y, 2.235) for x in (.670, 0)] for y in (.355, 1.03)], flip=True)


def floor(g):
    box = g.box
    box('Gap', (0, .245, 0), (1.52, .11, 2.02), .03, n=1)
    box('Gap', (0, .330, -1.62), (.84, .16, 1.30), .05, n=1)
    box('Gap', (0, .330, 1.66), (1.06, .16, 1.34), .05, n=1)
    # firewall, toe board and the sides of the footwell
    p = [(-.780, .361), (-.900, .366), (-1.000, .400), (-1.090, .500), (-1.165, .640), (-1.185, 1.000)]
    g.grid('Carpet', [[(x, y, z) for x in (-.88, 0, .88)] for z, y in p])


# ---- driving station --------------------------------------------------------------------------------
def dash(g, shell):
    box = g.box
    glass = lambda x: A_BASE - SCREEN_BOW * (1 - (x / .848) ** 2)
    hood = lambda x: smooth(.300, .168, np.abs(np.asarray(x) - .411))
    xs = np.unique(np.concatenate([np.linspace(-.84, .08, 17), np.linspace(.10, .72, 45), [.76, .80, .84]]))
    X = xs
    H = hood(X)
    front_z, front_y = -.772 + .134 * H, 1.018 + .068 * H
    front_z = front_z + .022 * smooth(.55, .80, np.abs(X))
    rows = []
    for t in (0, .06, .16, .30, .46, .62, .78, .90, .97, 1):
        z = (glass(X) + .012) * (1 - t) + front_z * t
        y = 1.052 * (1 - t) + front_y * t + .010 * sin(pi * t) - .016 * (1 - t) ** 6
        y = y - (1 - H) * .010 * t ** 6
        rows.append(np.stack([X, y, z], 1))
    # cowl: black felt between the pad and the foot of the screen
    g.grid('Gap', [rows[0] + (0, -.02, .02), rows[0] + (0, .004, -.012), rows[0] + (0, .034, -.030)], flip=False)
    g.grid('Gap', [rows[0] + (0, .034, -.030), rows[0] + (0, .004, -.012), rows[0] + (0, -.02, .02)], flip=False)
    r = .013
    for a in (25, 50, 75, 100, 130):           # rolled front edge
        a = np.radians(a)
        rows.append(np.stack([X, front_y - .010 * (1 - H) - r * (1 - cos(a)), front_z + r * sin(a)], 1))
    last = rows[-1]
    rows.append(last + np.array([0, -.004, -.045]) * np.stack([np.ones_like(X), np.ones_like(X), .35 + .65 * H], 1))
    g.grid('Dash', rows, flip=True)
    # twin stitching set back from the edge
    for d in (.030, .036):
        t = 1 - d / .45
        z = (glass(X) + .012) * (1 - t) + front_z * t
        y = 1.052 * (1 - t) + front_y * t + .010 * sin(pi * t) - (1 - H) * .010 * t ** 6 + .0006
        line = np.stack([X, y, z], 1)
        run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
        for s in np.arange(.02, run[-1] - .02, .0092):
            a, b = (np.array([np.interp(q, run, line[:, i]) for i in range(3)]) for q in (s, s + .0060))
            e = np.array([0, 0, .0009])
            g.mesh('Stitch', [a - e, b - e, b + e, a + e], [(0, 2, 1), (0, 3, 2)], np.tile((0, 1., 0), (4, 1)))
    # fascia: a shelf, a pale strip and a knee roll; it dips behind the cluster
    F = np.unique(np.concatenate([np.linspace(-.80, -.14, 12), np.linspace(-.12, .12, 9), np.linspace(.16, .66, 21), [.72, .80]]))
    Hf = hood(F)
    ends = .022 * smooth(.55, .80, np.abs(F))
    prof = [(1.000, -.800), (.985, -.772), (.965, -.762), (.935, -.752), (.905, -.744), (.8745, -.738)]
    low = [(.8405, -.734), (.815, -.731), (.770, -.729), (.725, -.732), (.690, -.742), (.655, -.762), (.610, -.800), (.560, -.870), (.500, -.980)]
    make = lambda p: [np.stack([F, np.full(len(F), y), np.full(len(F), z) + ends - .03 * Hf * (y > .86)], 1) for y, z in p]
    g.grid('Leather', make(prof), flip=True)
    g.grid('Leather', make(low), flip=True)
    strip_ = [(.8745, -.738), (.8735, -.7335), (.8690, -.7315), (.8460, -.7295), (.8415, -.7305), (.8405, -.734)]
    g.grid('Alloy', make(strip_), flip=True)
    # glovebox: shut line and pull
    for a, b in (((-.72, .815), (-.26, .815)), ((-.72, .815), (-.72, .690)), ((-.26, .815), (-.26, .690))):
        q = lambda p: (p[0], p[1], float(np.interp(-p[1], [-.815, -.770, -.725, -.690], [-.731, -.729, -.732, -.742])) + .0006 + .022 * float(smooth(.55, .80, abs(p[0]))))
        g.tube('Gap', [q(p) for p in np.linspace(a, b, 5)], .0014, 5)
    box('Alloy', (-.49, .800, -.7245), (.095, .013, .007), .004, 'z', 2)
    # vents
    for x, w, h, y in ((-.735, .085, .060, .925), (.752, .080, .060, .925), (-.158, .046, .150, .905), (.110, .046, .150, .905)):
        z = -.748 + .022 * float(smooth(.55, .80, abs(x))) - .03 * float(hood(x))
        tall = h > w
        ring = np.array([(x + a, y + b, z + .006) for a, b in fillet([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], .012, step=.03)])
        l = Line(ring, np.tile((0, 0, 1.), (len(ring), 1)), True)
        p, n, f = bead(l, [(-.006, -.012), (-.0055, .0012), (-.002, .0030), (.003, .0022), (.0055, -.004)])
        g.mesh('Alloy', p, f, n)
        box('Gap', (x, y, z - .010), (w, h, .004), .010, n=2)
        count = 5 if tall else 6
        for i in range(count):
            u = (i + .5) / count - .5
            if tall:
                box('Trim', (x + u * w * .9, y, z + .001), (.0035, h * .94, .012), .0012, 'y', 1)
            else:
                box('Trim', (x, y + u * h * .9, z + .001), (w * .94, .0035, .012), .0012, 'x', 1)
        box('Alloy', (x, y - (h * .18 if tall else 0), z + .008), (.010 if tall else .022, .022 if tall else .008, .008), .003, n=2)
    # centre screen, portrait, leaning back
    screen(g, (-.024, .905, -.7095), .172, .232, .16, (0, .5, .36, 1), .013)
    box('Gap', (-.024, .890, -.752), (.150, .180, .036), .02, n=1)
    # climate row and hazard switch
    for i in range(6):
        box('Trim', (-.099 + i * .030, .7625, -.7225), (.027, .020, .010), .004, 'z', 2)
        box('Hazard' if i == 2 else 'Dial', (-.099 + i * .030, .7625, -.7168), (.009, .002, .0012))
    for x in (-.083, .035):
        turn(g, 'Alloy', (x, .712, -.735), sharp([(.0, .021), (.020, .0205), (.0235, .0180), (.0230, .0165)], 1), 28, frame=np.eye(3)[[2, 0, 1]])
        turn(g, 'Trim', (x, .712, -.735), [(.0230, .0165), (.0215, .0001)], 28, frame=np.eye(3)[[2, 0, 1]])
    # meter on its own foot
    pad(g, 'Trim', (-.029, 1.080, -.888), (.292, .124, .092), (0, 0, 0), .10, 2)
    box('Trim', (-.029, 1.030, -.905), (.11, .05, .07), .02, n=2)
    g.node('MeterScreen', (-.029, 1.08, -.836))
    box('Display', (-.029, 1.081, -.8425), (.272, .101, .010), .010)
    g.node()


def screen(g, c, w, h, lean, uv, border):
    """Glass-fronted display. uv is the patch of the screen map."""
    c = np.array(c)
    up, out = np.array([0, cos(lean), -sin(lean)]), np.array([0, sin(lean), cos(lean)])
    at = lambda x, y, z: c + np.array([x, 0, 0]) + y * up + z * out
    W, H = w / 2 + border, h / 2 + border
    ring = np.array([at(x, y, .0015) for x, y in fillet([(-W, -H), (W, -H), (W, H), (-W, H)], .014, step=.05)])
    k = len(ring)
    g.mesh('Gloss', np.vstack([at(0, 0, .0015), ring]), [(0, i + 1, (i + 1) % k + 1) for i in range(k)], np.tile(out, (k + 1, 1)))
    p, n, f = bead(Line(ring, np.tile(out, (k, 1)), True), [(-.0008, 0), (.0012, -.0008), (.0022, -.003), (.0022, -.012)])
    g.mesh('Gloss', p, f, n)
    u0, v0, u1, v1 = uv
    g.mesh('Screen', [at(-w / 2, -h / 2, .0019), at(w / 2, -h / 2, .0019), at(w / 2, h / 2, .0019), at(-w / 2, h / 2, .0019)],
           [(0, 1, 2), (0, 2, 3)], np.tile(out, (4, 1)), [(u0, v1), (u1, v1), (u1, v0), (u0, v0)])


def binnacle(g):
    """Digital cluster under the brow. The needles sweep over the printed scales."""
    c = np.array([.411, .979, -.661])
    W, H = .201, .092
    ring = [(c[0] + x, c[1] + y, c[2] - .004) for x, y in fillet([(-W, -H), (W, -H), (W, H), (-W, H)], .030, step=.05)]
    l = Line(np.array(ring), np.tile((0, 0, 1.), (len(ring), 1)), True)
    p, n, f = bead(l, [(-.004, .0005), (.002, .0045), (.012, .0085), (.022, .0050), (.028, -.020), (.030, -.075)])
    g.mesh('Trim', p, f, n)
    k = len(ring)
    pts = np.array(ring) + (0, 0, .001)
    tex = np.stack([(pts[:, 0] - c[0]) / (2 * W) + .5, .5 - .5 * ((pts[:, 1] - c[1]) / (2 * H) + .5)], 1)
    g.mesh('Screen', np.vstack([c + (0, 0, -.003), pts]), [(0, i + 1, (i + 1) % k + 1) for i in range(k)], np.tile((0, 0, 1.), (k + 1, 1)),
           np.vstack([[.5, .25], tex]))
    for x, name in ((.303, 'SpeedNeedle'), (.519, 'PowerNeedle')):
        g.disc('Trim', (x, .979, -.6345), .0105, .010, 'z', 20)
        g.node(name, (x, .979, -.633))
        d = unit(np.array([-.044, -.038, 0]))
        e = np.array([-d[1], d[0], 0])
        a, b = np.array([x, .979, -.6330]) + d * .012, np.array([x, .979, -.6330]) + d * .066
        g.mesh('Needle', [a - e * .0016, b - e * .0006, b + e * .0006, a + e * .0016], [(0, 1, 2), (0, 2, 3)], np.tile((0, 0, 1.), (4, 1)))
        g.node()
    g.node('GearCursor', (.403, .957, -.639))
    g.box('Needle', (.4035, .957, -.6560), (.0022, .0105, .001))
    g.node()


def column(g):
    c = WHEEL
    axis = np.array([0, sin(TILT), cos(TILT)])
    fr = np.stack([axis, (1, 0, 0), np.cross(axis, (1, 0, 0))])
    turn(g, 'Trim', c, [(-.020, .040), (-.030, .052), (-.060, .058), (-.110, .064), (-.175, .070)][::-1], 28, frame=fr)
    turn(g, 'Trim', c, [(-.020, .040), (-.020, .001)], 28, frame=fr)
    g.node('IndicatorStalk', (.363, .933, -.558))
    # indicator stalk left of the wheel, wiper stalk on the column stays with the body
    for s in (-1, 1):
        a = np.array([.411 + s * .050, .920, -.610])
        tube(g, 'Trim', [a, a + (s * .050, .012, .004), a + (s * .105, .026, .010)], .0068, 10)
        pad(g, 'Trim', a + (s * .128, .031, .012), (.058, .019, .017), (.05, .1, .1), .3, 1)
        if s < 0:
            g.node()


def steering(g):
    """Leather rim with thumb rests, three spokes, a soft boss and switch pads."""
    g.node('SteeringWheel', tuple(WHEEL))
    x0 = WHEEL[0]

    def tilt(x, y, z):
        return (x, y * cos(TILT) + z * sin(TILT) + WHEEL[1], z * cos(TILT) - y * sin(TILT) + WHEEL[2])
    g.transform = tilt
    N, M = 88, 14
    rim = []
    for i in range(N):
        a = 2 * pi * i / N
        fat = 1 + .16 * sum(np.exp(-((np.angle(np.exp(1j * (a - b)))) / .16) ** 2) for b in (np.radians(32), np.radians(148)))
        r = .0152 * fat
        rim.append([(x0 + cos(a) * (.183 + r * 1.02 * cos(t)), sin(a) * (.183 + r * 1.02 * cos(t)), r * 1.10 * sin(t)) for t in np.linspace(0, 2 * pi, M + 1)[:-1]])
    g.grid('Wheel', rim, closed=True, loop=True, flip=True)
    for i in range(150):                      # thread on the inside of the rim
        a = 2 * pi * i / 150
        r = .183 - .0157
        p = lambda t, z: (x0 + cos(a + t) * r, sin(a + t) * r, z)
        g.mesh('Stitch', [p(-.004, -.0030), p(.004, .0030), p(.0075, .0030), p(-.0005, -.0030)], [(0, 1, 2), (0, 2, 3)])
    # spokes blend from the boss into the rim
    for ang, wide, end in ((8, .034, .023), (172, .034, .023), (270, .030, .022)):
        a = np.radians(ang)
        d, e = np.array([cos(a), sin(a), 0]), np.array([-sin(a), cos(a), 0])
        rows = []
        for t in np.linspace(0, 1, 7):
            c = d * (.050 + .124 * t) + np.array([x0, 0, -.012 * sin(pi * t) + .010 * (1 - t)])
            w = wide * (1 - t) + end * t - .006 * sin(pi * t)
            rows.append([c + e * w * u + np.array([0, 0, h]) for u, h in ((-1, -.007), (-1, .001), (-.86, .0065), (0, .0085), (.86, .0065), (1, .001), (1, -.007))])
        g.grid('Trim', rows, flip=True)
        if ang != 270:
            rows = []
            for t in np.linspace(.18, .86, 6):
                c = d * (.050 + .124 * t) + np.array([x0, 0, -.012 * sin(pi * t) + .010 * (1 - t) + .0088])
                w = (wide * (1 - t) + end * t - .006 * sin(pi * t)) * .72
                rows.append([c + e * w * u + np.array([0, 0, h]) for u, h in ((-1, -.002), (-.94, .0012), (0, .0018), (.94, .0012), (1, -.002))])
            g.grid('Gloss', rows, flip=True)
            for j in (-1, 0, 1):
                c = d * .118 + e * j * .0115 + np.array([x0, 0, .0085])
                g.box('Dial', tuple(c), (.0060, .0022, .0008))
            for v in (-.0062, .0062):
                a_, b_ = d * .080 + e * v + np.array([x0, 0, .0092]), d * .150 + e * v + np.array([x0, 0, .0020])
                g.tube('Gap', [a_, .5 * (a_ + b_) - (0, 0, .001), b_], .0005, 4)
        else:
            for v in (-.012, .012):
                g.tube('Alloy', [d * .058 + e * v + np.array([x0, 0, .012]), d * .110 + e * v + np.array([x0, 0, -.001]), d * .160 + e * v + np.array([x0, 0, .003])], .0022, 6)
    # boss
    th = np.linspace(0, 2 * pi, 41)[:-1]
    lobe = lambda t, e: np.sign(t) * np.abs(t) ** (2 / e)
    rows = []
    for k, z in ((1.02, -.010), (1.02, .008), (1.0, .015), (.955, .0205), (.86, .0245), (.62, .0275), (.30, .0290), (.02, .0295)):
        rows.append([(x0 + .066 * k * lobe(cos(t), 2.7), .054 * k * lobe(sin(t), 2.7) - .004 - .006 * k * (sin(t) < 0) * abs(sin(t)), z) for t in th])
    g.grid('Wheel', rows, closed=True)
    ring = [(x0 + .030 * cos(t), .030 * sin(t) * .62 - .002, .0290 - .012 * .1) for t in th]
    g.tube('Alloy', ring, .0008, 5, True)
    g.transform = None
    g.node()


def overhead(g, shell):
    """Mirror, visors, pods and pedals."""
    box = g.box
    tube(g, 'Seal', [(0, 1.735, -.870), (0, 1.690, -.835), (0, 1.625, -.742)], .0085, 10)
    pad(g, 'Trim', (0, 1.722, -.868), (.085, .035, .085), (0, 0, 0), .25, 1)
    g.node('RearViewMirror', (0, 1.595, -.711))
    pad(g, 'Trim', (0, 1.595, -.7345), (.322, .108, .040), (.02, .04, .25), .22, 2)
    box('Mirror', (0, 1.595, -.713), (.300, .090, .006), .020, n=5)
    g.node()
    for s in (-1, 1):
        lining = lambda x, zz: float(shell.surface.cast([(x, 3., zz)], (0, -1, 0))[0][0, 1]) - .034
        c = np.array([s * .400, 0, -.690])
        pad(g, 'Lining', c, (.400, .013, .150), (0, .2, 0), .12, 1, lambda q, p: np.array([q[0], q[1] + lining(c[0] + q[0], max(-.755, c[2] + q[2])) - .0135 - .020 * smooth(-.755, -.79, c[2] + q[2]), q[2]]), 1)
        g.tube('Trim', [(s * .195, lining(.195, -.70) - .010, -.735), (s * .605, lining(.605, -.70) - .010, -.735)], .0045, 6)
        g.disc('Steel', (.435 + s * .083, .488, -.783), .005, .03, 'z', 8)
        pad(g, 'Rubber', (.435 + s * .070, .470, -.800), (.062, .100, .022), (0, 0, .1), .2, 1, lambda q, p: q + np.array([0, 0, -.25 * q[1]]))
    y = float(shell.surface.cast([(0, 3., -.62)], (0, -1, 0))[0][0, 1]) - .050
    pad(g, 'Trim', (0, y, -.625), (.250, .034, .150), (0, .1, 0), .20, 1)
    for x in (-.060, .060):
        box('Dial', (x, y - .0175, -.612), (.056, .004, .030), .008, 'y', 2)
        for q in (-.014, .014):
            box('Seal', (x + q, y - .0172, -.660), (.022, .005, .012), .002, 'y', 1)
