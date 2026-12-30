"""Lamps, grille, plates, sign, mirrors, handles, wipers and rubbers."""
import numpy as np
from math import cos, sin, pi
from body import CHARTS, offside
from guides import *
from letters import write
from surface import Surface, subdivide
from trim import *
from wheels import sharp, turn

UP = np.array([0, 1., 0])


def blob(g, m, verts, faces, level=2, creases=None):
    """A small closed cage, subdivided. Faces are turned outward whatever the cage's handedness."""
    v = np.array([p for p in verts], float)
    c = v - v.mean(0)
    f = np.array(faces)
    volume = (np.cross(c[f[:, 0]], c[f[:, 1]]) * c[f[:, 2]]).sum() + (np.cross(c[f[:, 0]], c[f[:, 2]]) * c[f[:, 3]]).sum()
    if volume < 0:
        f = f[:, ::-1]
    p, n, q = subdivide(v, f, level, creases)
    g.mesh(m, p, np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), n)
    return p, n, q


def crate(xs, ys, zs, shape=None):
    """Surface grid of a box cut at the given stations; shape(x, y, z) moves the points."""
    index, verts, faces = {}, [], []
    X, Y, Z = len(xs) - 1, len(ys) - 1, len(zs) - 1

    def at(i, j, k):
        if (i, j, k) not in index:
            index[i, j, k] = len(verts)
            p = (xs[i], ys[j], zs[k])
            verts.append(shape(*p) if shape else p)
        return index[i, j, k]
    for i in range(X):
        for j in range(Y):
            faces += [(at(i, j, Z), at(i + 1, j, Z), at(i + 1, j + 1, Z), at(i, j + 1, Z)),
                      (at(i, j, 0), at(i, j + 1, 0), at(i + 1, j + 1, 0), at(i + 1, j, 0))]
    for i in range(X):
        for k in range(Z):
            faces += [(at(i, Y, k), at(i, Y, k + 1), at(i + 1, Y, k + 1), at(i + 1, Y, k)),
                      (at(i, 0, k), at(i + 1, 0, k), at(i + 1, 0, k + 1), at(i, 0, k + 1))]
    for j in range(Y):
        for k in range(Z):
            faces += [(at(X, j, k), at(X, j + 1, k), at(X, j + 1, k + 1), at(X, j, k + 1)),
                      (at(0, j, k), at(0, j, k + 1), at(0, j + 1, k + 1), at(0, j + 1, k))]
    return verts, faces


class Details:
    def __init__(self, g, shell, cutter):
        self.g, self.s, self.c = g, shell, cutter
        self.base = shell.base[2]

    # ---- helpers ----------------------------------------------------------------------------------
    def moulding(self, p):
        """Arc length round the car and height, in metres: the grid the lamp optics are moulded on."""
        q = np.stack([np.abs(p[:, 0]), p[:, 2]], 1)
        i = np.argmin(((q[:, None] - contour.p[None, ::4]) ** 2).sum(-1), axis=1)
        s = contour.s[::4][i]
        return np.stack([np.where(p[:, 0] < 0, 2 * contour.length - s, s) if p[:, 2].mean() > 0 else np.where(p[:, 0] < 0, -s, s), p[:, 1]], 1)

    def cushion(self, material, line, chart, lift, roll, depth, level=2, inner=0., tol=.00015, longest=.03, where=offside):
        """A lens or pad that follows the body, standing proud of it with a soft edge."""
        s = self.s
        base = s.base[level]
        l = orient([line], chart, base)[0]
        l = untangle(inset(s.surface, l, inner + roll).simplified(tol, longest), 12, chart)
        p, n, f = region(base, [l], chart, where)
        self.g.mesh(material, p + lift * n, f, n, self.moulding(p))
        q, m, t = edge(Line(l.p + lift * l.n, l.n, True), roll, depth, 2)
        self.g.mesh(material, q, t, m, self.moulding(q))

    def ring(self, material, line, chart, profile, shift=0., tol=.0001, longest=.04):
        """Moulding swept round an opening; out points away from the opening."""
        l = orient([line], chart, self.base)[0]
        l = untangle(inset(self.s.surface, l, shift).simplified(tol, longest), 12, chart)
        p, n, f = bead(l, profile)
        self.g.mesh(material, p, f, n)
        return l

    def well(self, material, line, drop):
        """Wall of an opening, seen from outside. drop is a depth or a vector."""
        d = -drop * line.n if np.isscalar(drop) else np.broadcast_to(drop, line.p.shape)
        a, b = line.p, line.p + d
        self.g.mesh(material, np.vstack([a, b]), strip([a, b])[:, ::-1], np.tile(line.left(), (2, 1)))

    # ---- front ------------------------------------------------------------------------------------
    def headlamp(self):
        g, s = self.g, self.s
        chart = CHARTS['wing']
        circle = s.lamp(0, 360 - 7.5)
        circle = Line(circle.p, circle.n, True)
        c, u, v, w = s.lamp_frame
        frame = np.stack([w, u, v])
        g.node('HeadR', (.66, .723, -2.411))
        r0 = .1178
        o = c - .034 * w
        lens = lambda k: orient([inset(s.surface, orient([circle], chart, self.base)[0], k)], chart, self.base)[0]
        # bright bezel on the metal, then a black wall down to the reflector plane
        self.ring('Chrome', circle, chart, [(-.0062, -.010), (-.0062, .0012), (-.0045, .0034), (-.0018, .0044), (.0006, .0036), (.0022, .0012), (.0024, -.004)], .0024)
        rim = lens(.0078).simplified(.0001, .02)
        flat_ = np.array([o + unit_in(p - o, w) * .1085 for p in rim.p])
        m = len(rim)
        out = -unit(np.array([unit_in(p - o, w) for p in rim.p]))
        g.mesh('Black', np.vstack([rim.p - .002 * rim.n, flat_]), strip([rim.p, flat_])[:, ::-1], np.vstack([out, out]))
        q = lambda *prof: [(h, r) for h, r in prof]
        T = lambda m, prof, n=48, glow=None: turn(g, m, o, prof, n, frame=frame, glow=glow)
        T('Black', sharp(q((.0000, .1090), (.0000, .1055), (-.0060, .1045)), 1))
        T('Daylight', q((-.0060, .1045), (.0010, .1036), (.0034, .1002), (.0034, .0962), (.0010, .0928), (-.0060, .0920)), glow=(.25, .62, 1, 1, .62, .25))
        T('Black', sharp(q((-.0060, .0920), (-.0085, .0900), (-.0085, .0840)), 1))
        T('Chrome', q((-.0085, .0840), (-.0070, .0822), (-.0100, .0802), (-.0190, .0760), (-.0300, .0690), (-.0400, .0600), (-.0465, .0510), (-.0490, .0455)))
        T('Black', sharp(q((-.0490, .0455), (-.0230, .0450), (-.0190, .0432), (-.0190, .0405), (-.0240, .0390)), 0, 1))
        T('Head', q((-.0240, .0392), (-.0150, .0372), (-.0075, .0325), (-.0025, .0255), (.0005, .0165), (.0016, .0080), (.0018, .0001)), 32, glow=(.12, .25, .55, .9, 1.25, 1.5, 1.6))
        # dip beam cut-off shield and high beam below, both behind the cover glass
        l = lens(.0056).simplified(.00012, .02)
        l = untangle(l, 12, chart)
        p, n, f = region(self.base, [l], chart, offside)
        rho = np.linalg.norm((p - c) - ((p - c) @ w)[:, None] * w, axis=1) / .112
        dome = np.clip(1 - rho ** 2, 0, 1)
        p = p + (.0008 + .0105 * dome)[:, None] * w
        tilt = ((p - c) - ((p - c) @ w)[:, None] * w) / .112
        g.mesh('Lens', p, f, unit(n + .19 * tilt))
        # indicator on the bumper shelf
        g.node('IndicatorFR', (.66, .512, -2.367))
        self.ring('Seal', s.amber, CHARTS['nose'], [(-.004, .0008), (.0, .0030), (.0035, .0020), (.0045, -.002)])
        self.cushion('Amber', s.amber, CHARTS['nose'], .0052, .0045, .006, inner=.0005)
        g.node()

    def grille(self):
        g, s = self.g, self.s
        chart = CHARTS['nose']
        self.ring('Chrome', s.grille, chart, [(-.0150, -.030), (-.0150, .0010), (-.0142, .0062), (-.0115, .0105), (-.0070, .0135), (0, .0146),
                                              (.0070, .0132), (.0112, .0098), (.0136, .0050), (.0140, -.004)])
        l = orient([s.grille], chart, self.base)[0]
        l = untangle(inset(s.surface, l, .013).simplified(.0002, .05), 12, chart)
        k = np.array([0, 0, 1.])
        self.well('Black', l, .075 * k)
        p, n, f = region(s.base[1], [l], chart, lambda q: q[:, 2] < -1.5)
        g.mesh('Black', p + .075 * k, f, n)
        count = 17
        for i in range(count):
            x = (i - (count - 1) / 2) * .0474
            ys = np.linspace(.518, .893, 9)
            line = throw(s.surface, 'front', np.stack([np.full(9, x), ys], 1), step=.06)
            # keep the run that lies inside the frame
            flat2 = chart(line.p)
            ok = winding(flat2, chart(inset(s.surface, orient([s.grille], chart, self.base)[0], -.004).p))
            line = Line(line.p[ok], line.n[ok])
            if len(line) < 2:
                continue
            edge_ = [(-.0030, -.0052), (-.0024, -.0040), (0, -.0034), (.0024, -.0040), (.0030, -.0052)]
            body = [(-.0062, -.036), (-.0060, -.0125), (-.0030, -.0052)]
            for m, prof in (('Chrome', edge_), ('Vane', body), ('Vane', [(-x, y) for x, y in body[::-1]])):
                p, n, f = bead(line, prof)
                g.mesh(m, p, f, n)
        # a slim tie bar part way up
        for y in (.700,):
            line = throw(s.surface, 'front', [(-.425, y), (.425, y)], step=.05)
            p, n, f = bead(line, [(-.0045, -.030), (-.0045, -.013), (0, -.0115), (.0045, -.013), (.0045, -.030)])
            g.mesh('Vane', p, f, n)

    def bumper(self):
        g, s = self.g, self.s
        chart = CHARTS['nose']
        l = orient([s.intake], chart, self.base)[0].simplified(.0002, .05)
        self.well('Black', l, np.array([0, 0, .09]))
        p, n, f = region(s.base[1], [l], chart, lambda q: q[:, 2] < -1.5)
        g.mesh('Black', p + (0, 0, .09), f, n)
        for y in (.290, .304, .318):
            line = throw(s.surface, 'front', [(-.355, y), (.355, y)], step=.05)
            p, n, f = bead(line, [(.0028, -.030), (.0030, -.0085), (0, -.0070), (-.0030, -.0085), (-.0028, -.030)][::-1])
            g.mesh('Trim', p, f, n)

    def fog(self):
        g, s = self.g, self.s
        chart = CHARTS['nose']
        c = s.fog.p.mean(0)
        w = unit(s.fog.n.mean(0) + (0, 0, -1.2))
        u = unit(np.cross(UP, w))
        frame = np.stack([w, u, np.cross(w, u)])
        T = lambda m, prof, n=28: turn(g, m, c - .010 * w, prof, n, frame=frame)
        self.ring('Chrome', s.fog, chart, [(-.0040, -.006), (-.0040, .0012), (-.0022, .0030), (.0008, .0030), (.0028, .0010), (.0030, -.003)], .001)
        T('Black', [(.004, .0415), (-.010, .0350), (-.012, .0320)])
        T('Chrome', [(-.012, .0320), (-.024, .0270), (-.034, .0160), (-.036, .0040)])
        T('Lens', [(-.0060, .0380), (.0010, .0330), (.0055, .0230), (.0075, .0110), (.0080, .0001)])

    def plates(self):
        g = self.g
        for front, y, z in ((True, .435, -2.4405), (False, .742, 2.4095)):
            d = -1 if front else 1
            g.node('PlateFront' if front else 'PlateRear', (0, .435, -2.439) if front else (0, .718, 2.435))
            g.box('Black', (0, y, z - d * .010), (.534, .124, .019), .007, n=2)
            g.box('PlateWhite' if front else 'PlateYellow', (0, y, z + d * .0010), (.520, .111, .0032), .006, n=3, bevel=.0008)
            face = z + d * .0030
            write(g, 'PlateBlack', 'DA26 LNG', lambda a, b, h: (-a if front else a, y + b, face + d * h), .079, .050, .0142, .011, .62)
            for x in (-.20, .20):
                g.disc('Chrome', (x, y + .0455, face), .0042, .002, 'z', 10)
        g.node()

    # ---- rear -------------------------------------------------------------------------------------
    def tail_lamp(self):
        g, s = self.g, self.s
        chart = CHARTS['side']
        l = orient([s.tail_lamp], chart, self.base)[0]
        self.ring('Chrome', s.tail_lamp, chart, [(-.010, -.010), (-.010, .002), (-.008, .005), (0, .005), (.003, .002), (.003, -.004)], .0020)
        # dark tub behind the lens
        t = untangle(inset(s.surface, l, .0115).simplified(.00012, .03), 12, chart)
        self.well('Black', t, .026)
        p, n, f = region(self.base, [t], chart, offside)
        g.mesh('Black', p - .026 * n, f, n)
        pivots = dict(Tail=(.786, .609, 2.442), Brake=(.786, .929, 2.442), IndicatorR=(.786, .768, 2.442), Reverse=(.786, .471, 2.442))
        # Separate rolled red light guide and deep silver reflector tray.
        # The four switching cells sit behind the continuous guide.
        g.node('TailR', pivots['Tail'])
        self.ring('Tail', s.tail_lamp, chart, [(-.042, -.014), (-.041, -.005),
                  (-.036, -.002), (-.024, -.001), (-.014, -.002), (-.010, -.005), (-.009, -.015)])
        g.node()
        self.ring('Alloy', s.tail_lamp, chart, [(-.049, -.018), (-.048, -.007),
                  (-.043, -.005), (-.040, -.006), (-.039, -.015)])
        for name, line in s.cells.items():
            g.node(name + 'R', pivots[name])
            kind = 'Amber' if name == 'IndicatorR' else name
            self.cushion(kind, line, chart, -.007, .005, .016)
        g.node()
        q = untangle(inset(s.surface, l, .011).simplified(.00012, .03), 12, chart)
        p, n, f = region(self.base, [q], chart, offside)
        g.mesh('Lens', p + .0012 * n, f, n)

    def rear_bits(self):
        g, s = self.g, self.s
        chart = CHARTS['tail']
        g.both = True
        self.ring('Black', s.reflector, chart, [(-.003, .0004), (0, .0022), (.0028, .0012), (.0034, -.002)])
        self.cushion('Reflector', s.reflector, chart, .0030, .0030, .004)
        g.both = False
        gate = CHARTS['gate']
        # bright bar over the plate, with the handle and lamps under it
        line = throw(s.surface, 'rear', np.stack([np.linspace(-.315, .315, 13), .838 + .004 * (1 - np.linspace(-1, 1, 13) ** 2)], 1), step=.06)
        p, n, f = bead(line, [(-.0165, -.004), (-.0160, .0060), (-.0125, .0125), (-.0060, .0160), (.0020, .0165), (.0095, .0140), (.0145, .0080), (.0165, -.004)][::1])
        g.mesh('Chrome', p, f, n)
        for sg in (-1, 1):
            ends = Line(line.p[[0, 0]] if sg < 0 else line.p[[-1, -1]], line.n[[0, 0]])
            c = line.p[0] if sg < 0 else line.p[-1]
            nn = line.n[0] if sg < 0 else line.n[-1]
            prof = np.array([(-.0165, -.004), (-.0160, .0060), (-.0125, .0125), (-.0060, .0160), (.0020, .0165), (.0095, .0140), (.0145, .0080), (.0165, -.004)])
            t = np.array([1., 0, 0])
            e = -np.cross(nn, t)
            cap = [c + a_ * e + b_ * nn for a_, b_ in prof]
            g.mesh('Chrome', cap, [(0, i, i + 1) if sg > 0 else (0, i + 1, i) for i in range(1, len(cap) - 1)])
        # washer and wiper
        y = 1.092
        hub, hn = (q[0] for q in throw(s.surface, 'rear', [(0, y)] * 2).__dict__.values() if hasattr(q, 'shape'))
        fr = np.stack([hn, *np.linalg.svd(hn[None])[2][1:]])
        turn(g, 'Trim', hub, sharp([(-.004, .0190), (.0085, .0180), (.0125, .0145), (.0135, .0001)], 0, 1), 20, frame=fr)
        arm = throw(s.surface, 'rear', [(-.016, y + .002), (-.20, 1.128), (-.330, 1.146)], step=.06)
        p, n, f = bead(arm, [(-.0068, .0055), (-.0055, .0100), (0, .0115), (.0055, .0100), (.0068, .0055)])
        g.mesh('Trim', p, f, n)
        blade = throw(s.surface, 'rear', [(-.105, 1.140), (-.515, 1.152)], step=.07)
        p, n, f = bead(blade, [(-.0045, -.003), (-.0040, .0090), (0, .0120), (.0040, .0090), (.0045, -.003)])
        g.mesh('Seal', p, f, n)
        # parking sensors
        g.both = True
        for x in (.22, .56):
            c, n = (q[0] for q in (lambda l: (l.p, l.n))(self.s.belt([(float(contour.tail(x)), .415), (float(contour.tail(x)) + .001, .415)])))
            turn(g, 'Gloss', c, sharp([(-.003, .0112), (.0006, .0108), (.0012, .0095), (.0010, .0001)], 1), 14, frame=np.stack([n, *np.linalg.svd(n[None])[2][1:]]))
        g.both = False
        # licence plate, nearside
        plate = lambda pts, k: [(lambda q, m: q + (.0020 + k) * m)(*(v[0] for v in (lambda l: (l.p, l.n))(throw(s.surface, 'rear', [(x - .455, y_ + .735)] * 2)))) for x, y_ in pts]
        edge_ = fillet([(-.080, -.055), (.080, -.055), (.080, .055), (-.080, .055)], .014, step=.2)
        pts = plate(edge_, 0)
        g.mesh('PlateWhite', [np.mean(pts, 0)] + pts, [(0, i + 1, (i + 1) % len(pts) + 1) for i in range(len(pts))])
        flat_y = lambda a_, b_, k: plate([(a_, b_)], .0006 + k)[0]
        write(g, 'PlateBlack', '48215', lambda a_, b_, k: flat_y(a_, b_ - .014, k), .040, .022, .0068, .006)
        write(g, 'PlateBlack', 'LICENSED TAXI', lambda a_, b_, k: flat_y(a_, b_ + .034, k), .0125, .0078, .0020, .0026)
        # aerial
        z0 = 1.66
        roof_ = lambda x, z: float(s.surface.cast([(x, 3, z)], (0, -1, 0))[0][0, 1])
        rows = []
        for t in (0, .12, .35, .6, .82, .95, 1):
            a_, b_ = .080 * (1 - t) ** .75 + .004, .021 * (1 - t) ** .6 + .0016
            rows.append([(b_ * cos(v), roof_(0, z0) - .004 + .058 * t, z0 + .042 * t + a_ * sin(v) * (1.25 if sin(v) < 0 else .75)) for v in np.linspace(0, 2 * pi, 25)[:-1]])
        g.grid('Gloss', rows, closed=True, flip=True)
        g.node('BrakeHigh', (0, 1.72, 2.24))
        self.ring('Black', s.brake_high, CHARTS['gate'], [(-.003, .0004), (0, .0020), (.0028, .0012), (.0034, -.002)])
        self.cushion('Brake', s.brake_high, CHARTS['gate'], .0022, .0025, .004, where=lambda q: q[:, 2] > 1.5)
        g.node()

    # ---- roof sign --------------------------------------------------------------------------------
    def sign(self):
        """Light box on the leading edge of the roof: amber faces front and back in a black shell."""
        g = self.g
        z0, W, H, T = -.600, .285, .112, .064
        roof = lambda x, z: float(self.s.surface.cast([(x, 3, z)], (0, -1, 0))[0][0, 1])
        y0 = roof(0, z0 - T) + .012
        front = lambda x, y: z0 - T + .026 * (x / W) ** 2 + .16 * (y - y0)
        rear = lambda x, y: z0 + T - .026 * (x / W) ** 2 - .10 * (y - y0)

        def outline(inset, foot=0.):
            """Rounded rectangle with a fixed number of points, anticlockwise from the lower right."""
            w, lo, hi = W - inset, y0 + inset - foot, y0 + H - inset
            out = []
            for cx, cy, r, a in ((w, lo, .010, -90), (w, hi, .034, 0), (-w, hi, .034, 90), (-w, lo, .010, 180)):
                r = max(r - inset, .003)
                c = np.array([cx - np.sign(cx) * r, cy + (r if a in (-90, 180) else -r)])
                out += [c + r * np.array([cos(t), sin(t)]) for t in np.radians(np.linspace(a, a + 90, 5))]
                if a in (0, 180):                  # break the long edges, which are bowed in plan
                    x1 = -cx + np.sign(cx) * r
                    out += [np.array([c[0] + (x1 - c[0]) * t, cy]) for t in np.linspace(0, 1, 12)[1:-1]]
            return np.array(out)
        rows = []
        for inset, foot, dz, face in ((.0125, 0, .0040, front), (.0105, 0, -.0004, front), (.0030, .010, 0, front), (.0008, .024, .0014, front), (0, .030, .0050, front),
                                      (0, .030, -.0050, rear), (.0008, .024, -.0014, rear), (.0030, .010, 0, rear), (.0105, 0, .0004, rear), (.0125, 0, -.0040, rear)):
            o = outline(inset, foot)
            rows.append([(x, y, face(x, max(y, y0)) + dz) for x, y in o])
        g.node('RoofLight', (0, 1.95, -.589))
        g.grid('Gloss', rows, closed=True)
        us, vs = np.linspace(-1, 1, 15), np.linspace(0, 1, 5)
        w, lo, h = W - .0118, y0 + .0118, H - .0236
        for face, sg in ((front, -1), (rear, 1)):
            pts, uv = [], []
            for v in vs:
                for u in us:
                    x, y = u * w, lo + v * h
                    pts.append((x, y, face(x, y) + sg * (.0034 * (1 - u ** 4) * (1 - (2 * v - 1) ** 2) - .0022)))
                    uv.append((u, v))
            m = len(us)
            f = [t for j in range(len(vs) - 1) for i in range(m - 1) for t in ((j * m + i, j * m + i + 1, j * m + m + i + 1), (j * m + i, j * m + m + i + 1, j * m + m + i))]
            g.mesh('Hire', pts, f if sg > 0 else [t[::-1] for t in f], None, uv)
        L, C, S, G = .066, .062, .0170, .040
        shapes = {'T': [[(0, L - S), (C, L - S), (C, L), (0, L)], [((C - S) / 2, 0), ((C + S) / 2, 0), ((C + S) / 2, L - S), ((C - S) / 2, L - S)]],
                  'I': [[(0, 0), (S, 0), (S, L), (0, L)]],
                  'X': [[(0, 0), (S * 1.24, 0), (C, L), (C - S * 1.24, L)], [(C - S * 1.24, 0), (C, 0), (S * 1.24, L), (0, L)]],
                  'A': [[(0, 0), (S * 1.14, 0), (C / 2 + S * .10, L), (C / 2 - S * .62, L)], [(C - S * 1.14, 0), (C, 0), (C / 2 + S * .62, L), (C / 2 - S * .10, L)],
                        [(C * .24, L * .17), (C * .76, L * .17), (C * .69, L * .17 + S * .80), (C * .31, L * .17 + S * .80)]]}
        size = {'I': S}
        total = sum(size.get(c, C) for c in 'TAXI') + 3 * G
        for face, sg in ((front, -1), (rear, 1)):
            x = -total / 2
            for c in 'TAXI':
                for layer, quad in enumerate(shapes[c]):
                    # follow the bowed lens: split each stroke into short lengths
                    q = np.array(quad)
                    ends = [(q[0] + (q[3] - q[0]) * t, q[1] + (q[2] - q[1]) * t) for t in np.linspace(0, 1, 5)]
                    if c == 'T' and layer == 0 or c == 'A' and layer == 2:
                        ends = [(q[1] + (q[0] - q[1]) * t, q[2] + (q[3] - q[2]) * t) for t in np.linspace(1, 0, 5)]
                    pts = []
                    for a_, b_ in (p for pair in ends for p in pair):
                        px, py = (x + a_) * sg, y0 + H * .5 - L / 2 + b_
                        u, v = px / w, (py - lo) / h
                        pts.append((px, py, face(px, py) + sg * (.0034 * (1 - u ** 4) * (1 - (2 * v - 1) ** 2) - .0022 + .0007 + layer * 2e-5)))
                    p = np.array(pts)
                    faces = [t for i in range(4) for t in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]
                    a_, b_, c_ = p[faces[0][0]], p[faces[0][1]], p[faces[0][2]]
                    if np.cross(b_ - a_, c_ - a_)[2] * sg < 0:
                        faces = [t[::-1] for t in faces]
                    g.mesh('SignBlack', p, faces)
                x += size.get(c, C) + G
        g.node()

    def chassis(self):
        """What shows from kerb height: battery tray, subframes, arms, springs, silencer."""
        g = self.g
        box = g.box
        # ribbed battery tray between the sills
        prof = [(-.700, .262), (-.690, .200), (-.660, .180), (.660, .180), (.690, .200), (.700, .262)]
        zs = [-1.02, -1.00, -.985, .985, 1.00, 1.02]
        lift = [.050, .018, 0, 0, .018, .050]
        g.grid('Liner', [[(x, y + (e if y < .25 else 0), z) for x, y in prof] for z, e in zip(zs, lift)], flip=True)
        for z in np.linspace(-.78, .78, 7):
            box('Pocket', (0, .178, z), (1.26, .012, .034), .004, 'z', 1)
        for x in (-.22, .22):
            box('Pocket', (x, .178, 0), (.030, .010, 1.84), .003, 'x', 1)
        # undertray, crossmembers and rear subframe
        g.grid('Liner', [[(x, y, z) for x in (-.62, 0, .62)] for z, y in ((-2.34, .262), (-2.24, .226), (-1.92, .220), (-1.06, .222))], flip=True)
        g.grid('Liner', [[(x, y, z) for x in (-.60, 0, .60)] for z, y in ((1.05, .222), (1.42, .262), (1.90, .300), (2.30, .280), (2.38, .300))], flip=True)
        g.both = True
        for z, s in ((FRONT_AXLE, 1), (REAR_AXLE, -1)):
            for dz in (-.17, .15):
                g.tube('Pocket', [(.30, .238, z + dz), (.52, .226, z + dz * .55), (.715, .236, z + .01)], .019, 6)
            box('Pocket', (.30, .245, z), (.10, .060, .52), .018, 'z', 2)
            # coil and damper leaning in
            top, foot = np.array([.545, .770, z + .05 * s]), np.array([.635, .285, z + .05 * s])
            g.tube('Steel', [foot, foot + (top - foot) * .55], .022, 8)
            t = np.linspace(0, 1, 34)
            ax = unit(top - foot)
            u = unit(np.cross(ax, (0, 0, 1.)))
            v = np.cross(ax, u)
            g.tube('Vane', [foot + (top - foot) * (.24 + .74 * k) + .052 * (cos(11 * pi * k) * u + sin(11 * pi * k) * v) for k in t], .0065, 4)
        g.both = False
        # silencer across the tail, its pipe turned down behind the bumper
        g.lathe('Steel', (.10, .300, 2.02), [(-.30, .010), (-.30, .070), (-.285, .082), (.285, .082), (.30, .070), (.30, .010)], 'x', 14)
        g.tube('Steel', [(.38, .300, 2.02), (.50, .290, 2.05), (.555, .272, 2.16), (.560, .262, 2.30), (.562, .238, 2.345)], .024, 10)

    # ---- side -------------------------------------------------------------------------------------
    def handle(self, line, chart):
        """Dished recess with a bar across it."""
        g, s = self.g, self.s
        l = orient([line], chart, s.base[1])[0]
        l = inset(s.surface, l, .0026).simplified(.0001, .03)
        c = l.p.mean(0)
        rows = [l.p - .0026 * l.n]
        for k, d in ((.93, .010), (.78, .019), (.42, .024)):
            q = c + (l.p - c) * (k, k, k)
            rows.append(np.stack([l.p[:, 0] - d, q[:, 1], q[:, 2]], 1))
        g.mesh('Paint', np.vstack(rows + [rows[-1].mean(0)[None]]), np.vstack([strip(rows)[:, ::-1],
               [((len(rows) - 1) * len(l) + i, (len(rows) - 1) * len(l) + (i + 1) % len(l), len(rows) * len(l)) for i in range(len(l))]]))
        z = np.array([-.106, -.098, -.060, 0, .060, .098, .106])
        x = c[0]
        def bar(a, y, b):
            t = abs(a) / .106
            bow = .013 * (1 - t ** 2.4)
            return (x + bow - .004 + (0 if b == 0 else .0135) - (.006 if abs(a) > .1 else 0), c[1] + .002 + y * (1 - .25 * t ** 3), c[2] + a)
        verts, faces = crate(z, np.array([-.0125, -.0085, .0085, .0125]), [0, 1], lambda a, y, b: bar(a, y, b))
        blob(g, 'Chrome', verts, faces, level=1)

    def brightwork(self):
        # The belt break follows the door joints so the strips leave with
        # the doors. The lower kick strip is fixed to the sill.
        g = self.g
        for node, a, b, y, h in (('DoorFR', -1.063, -.100, 1.081, .009),
                                  ('DoorRR', -.091, 1.338, 1.081, .009),
                                  ('Body', 1.347, 2.005, 1.081, .009),
                                  ('Body', -1.040, 1.057, .312, .015)):
            g.node(node)
            z = np.linspace(a, b, 15)
            rows = []
            for u, d in ((1, -.001), (.78, .004), (-.40, .005), (-1, -.001)):
                origins = np.stack([np.full_like(z, 3.), np.full_like(z, y + h*u), z], 1)
                rows.append(self.s.surface.cast(origins, (-1, 0, 0))[0] + (d, 0, 0))
            g.grid('Chrome', rows)

    def mirror(self):
        """Door mirror: a full, rounded shell on a short arm."""
        g = self.g
        c = np.array([1.058, 1.208, -.948])
        th = np.linspace(0, 2 * pi, 41)[:-1]
        lobe = lambda t, e: np.sign(t) * np.abs(t) ** (2 / e)

        def section(z, a, b, dx, dy, e):
            x, y = a * lobe(np.cos(th), e), b * lobe(np.sin(th), e)
            return c + np.stack([x + dx, y * (1 - .55 * x) + dy, z + .10 * x * smooth(-.02, .05, z)], 1)
        body = [(-.0660, .004, .004, -.020, .004, 2), (-.0652, .022, .018, -.020, .004, 2), (-.0615, .042, .034, -.019, .004, 2.1), (-.0530, .063, .051, -.016, .003, 2.3),
                (-.0380, .083, .067, -.011, .002, 2.6), (-.0150, .0985, .0800, -.005, .001, 3.0), (.0150, .1065, .0870, -.001, 0, 3.4),
                (.0400, .1090, .0895, 0, 0, 3.7), (.0480, .1085, .0890, 0, 0, 3.7), (.0520, .1065, .0870, 0, 0, 3.7), (.0530, .1035, .0840, 0, 0, 3.7)]
        g.grid('Paint', [section(*q) for q in body], closed=True)
        g.grid('Seal', [section(.0530, .1035, .0840, 0, 0, 3.7), section(.0505, .1020, .0825, 0, 0, 3.7), section(.0420, .1010, .0815, 0, 0, 3.7)], closed=True)
        pane = section(.0445, .1010, .0815, 0, 0, 3.7)
        mid = pane.mean(0)
        q = np.vstack([mid, pane])
        n = unit(np.array([-.22, .100, 1.]) + (q - mid) * (.75, .75, 0))
        g.mesh('Mirror', q, [(0, i + 1, (i + 1) % 40 + 1) for i in range(40)], n)
        # arm from the sail panel into the shell
        a, b, e = np.array([.880, 1.140, -.975]), np.array([.945, 1.142, -.972]), np.array([1.010, 1.172, -.955])
        rows = []
        for t in np.linspace(0, 1, 8):
            q = (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * e
            wide, tall = .036 + .016 * (1 - t) ** 2, .017 + .016 * (1 - t) ** 2 + .008 * t ** 2
            rows.append([q + np.array([-.35 * sin(v) * tall, sin(v) * tall, cos(v) * wide]) for v in np.linspace(0, 2 * pi, 21)[:-1]])
        g.grid('Trim', rows, closed=True, flip=True)
        # repeater let into the leading edge
        rows = []
        for y in (-.0065, -.0050, 0, .0050, .0065):
            row = []
            for x in np.linspace(.010, .088, 9):
                k = 1 - (abs(x - .049) / .039) ** 6 * .6
                z = np.interp(np.hypot((x + .012) / .098, .06), [0, .22, .43, .64, .84, 1, 1.08], [-.066, -.0652, -.0615, -.053, -.038, -.015, .015])
                row.append(c + (x, y * k - .012, z - .0016 * (1 - (y / .0068) ** 2) + .001))
            rows.append(row)
        g.grid('AmberDim', rows)

    def sail(self):
        """Black corner panel the mirror is mounted on."""
        s = self.s
        l = throw(s.surface, 'side', fillet([(-1.040, 1.110), (-.917, 1.110), (-.917, 1.248), (-.950, 1.248)][:3], [.006, .010, .012]), closed=True)
        base = s.base[2]
        chart = CHARTS['door_f']
        self.cushion('Trim', l, chart, .0040, .003, .006, tol=.0002)

    def wipers(self):
        g, s = self.g, self.s
        axis = unit(np.array([0, .45, -.89]))
        for side, x0 in (('L', -.185), ('R', .639)):
            pivot = np.array([x0, 1.065, -1.274 + .116 * x0 ** 2])
            g.node('Wiper' + side, pivot)
            xs = np.linspace(x0 - .555, x0 + .060, 15)
            o = np.stack([xs, np.full(15, 1.128), np.full(15, -3.)], 1)
            p, n = s.surface.cast(o, (0, 0, 1))
            blade = Line(p, n)
            foot = [(-.0032, .0010), (-.0016, .0085), (-.0062, .0100), (-.0066, .0150), (-.0030, .0200), (.0030, .0200), (.0066, .0150), (.0062, .0100), (.0016, .0085), (.0032, .0010)]
            q, m, f = bead(blade, foot)
            g.mesh('Seal', q, f, m)
            mid = p[6] + .024 * n[6]
            hub = pivot + .040 * axis
            elbow = hub + (mid - hub) * .30 + .006 * axis
            pts = [hub, elbow, hub + (mid - hub) * .72 + .004 * axis, mid]
            rows = []
            path = np.array(pts)
            for i, q in enumerate(path):
                t = unit(path[min(i + 1, 3)] - path[max(i - 1, 0)])
                b = unit(np.cross(axis, t))
                w, h = ((.0120, .0070), (.0100, .0050), (.0055, .0030), (.0048, .0028))[i]
                rows.append([q + b * w * cv + axis * h * sv for cv, sv in ((1, -.6), (.85, .7), (.4, 1), (-.4, 1), (-.85, .7), (-1, -.6))])
            g.grid('Trim', rows, flip=False, caps=False)
            u = unit(np.cross(axis, (1, 0, 0)))
            fr = np.stack([axis, u, np.cross(axis, u)])
            turn(g, 'Trim', pivot, sharp([(.0, .0150), (.030, .0150), (.0315, .0135), (.0320, .0001)], 1), 14, frame=fr)
            turn(g, 'Steel', pivot, sharp([(.0310, .0085), (.0400, .0085), (.0412, .0070), (.0414, .0001)], 1), 6, frame=fr)
            g.box('Trim', p[6] + .019 * n[6], (.044, .012, .010), .003, n=1)
        g.node()

    # ---- rubbers and backing ------------------------------------------------------------------------
    def seals(self):
        g, s = self.g, self.s
        side = CHARTS['side']
        lip = [(-.0110, -.0036), (-.0105, .0002), (-.0070, .0022), (-.0020, .0022), (.0014, .0006), (.0016, -.004)]
        g.both = True
        for line, node, chart in ((s.glass_f, 'DoorFR', 'door_f'), (s.glass_r, 'DoorRR', 'door_r'), (s.glass_q, 'Body', 'side')):
            g.node(node)
            self.ring('Seal', line, CHARTS[chart], lip, .0004, tol=.0002, longest=.09)
        g.node('Body')
        g.both = False
        self.ring('Seal', s.glass_t, CHARTS['gate'], lip, .0004, tol=.0002, longest=.09)
        self.ring('Seal', s.screen, radial((0, 1.2, 0), (0, .3, -1)), [(-.0075, -.004), (-.0068, .0002), (-.0030, .0016), (.0012, .0004), (.0020, -.005)], .0004, tol=.0002, longest=.09)

    def backing(self):
        """Dark strips behind the shut lines so no light shows through."""
        g, s = self.g, self.s
        def tape(l, w=.010, d=.0125, out=0.):
            l = l.simplified(.0004, .08)
            p, n, f = bead(l, [(out - w, -d), (out + w, -d)])
            g.mesh('Gap', p, f, n)
        for l in (s.lip, s.cowl):
            tape(l)
            tape(s.mirrored(l))
        tape(s.gate)
        g.both = True
        for l in (s.valley, s.wing_low, s.f_low, s.r_low, s.sill_top, s.door_f, s.frame_f, s.door_top_f, s.door_top_r, s.door_b, s.door_r,
                  s.bumper_top, s.ditch, s.pillar_foot, s.scuttle_end):
            tape(l)
        g.both = False


def unit_in(v, w):
    q = v - (v @ w) * w
    return q / np.linalg.norm(q)
