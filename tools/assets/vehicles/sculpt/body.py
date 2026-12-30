"""Shut lines, panels, glass and rubbers of the cab body.

Lines are drawn once on the offside and shared by the panels on either side of the gap."""
import numpy as np
from cage import Cage
from guides import *
from surface import Surface, subdivide
from trim import *

GAP = .0022            # half a shut line
SILL = .340            # paint above, black cladding below
FOOT = .247
LAMP = dict(centre=(.652, .738), r=.120, yaw=np.radians(17), pitch=np.radians(5))
DOOR_B, DOOR_REAR = -.0955, 1.3425


def deg(*a):
    return np.radians(a if len(a) > 1 else a[0])


class Shell:
    """The finished surface with every named line on it."""

    def __init__(self, fine=4):
        verts, faces, _ = Cage().full()
        self.cage = verts, faces
        self.surface = Surface(*subdivide(verts, faces, fine))
        self.base = {}
        for level in (0, 1, 2):
            p, _, q = subdivide(verts, faces, max(level, 1)) if level else (None, None, None)
            if not level:
                v = np.array(verts)
                p, q = v, np.array(faces)
            p, n = self.surface.nearest(p)
            self.base[level] = p, n, q
        self.lines()

    # ---- drawing ----------------------------------------------------------------------------------
    def draw(self, view, pts, r=None, curve=False):
        pts = np.asarray(pts, float)
        if curve:
            pts = sweep_curve(pts)
        elif r is not None:
            pts = fillet(pts, r, closed=False)
        return throw(self.surface, view, pts)

    def near(self, pts):
        return Line(*self.surface.nearest(sweep_curve(pts)))

    def belt(self, pts, r=None, curve=False):
        """Curve in (arc length round the car, height)."""
        pts = np.asarray(pts, float)
        pts = sweep_curve(pts) if curve else fillet(pts, r or 0, closed=False)
        o = contour.point(pts[:, 0], pts[:, 1], np.full(len(pts), -.6))
        n = contour.at(pts[:, 0])[1]
        d = np.stack([-n[:, 0], np.zeros(len(n)), -n[:, 1]], 1)
        return Line(*self.surface.cast(o, d))

    def arch(self, axle, a, b, r=ARCH):
        t = np.linspace(a, b, max(3, int(abs(b - a) / .02)))
        return throw(self.surface, 'side', np.stack([axle + r * np.cos(t), AXLE_Y + r * np.sin(t)], 1), step=.05)

    def lamp(self, a, b=None, r=LAMP['r']):
        """Arc of the headlamp opening, seen along the lamp's axis. 0 outboard, 90 up."""
        yaw, pitch = LAMP['yaw'], LAMP['pitch']
        axis = np.array([np.sin(yaw) * np.cos(pitch), np.sin(pitch), -np.cos(yaw) * np.cos(pitch)])
        u = np.array([np.cos(yaw), 0, np.sin(yaw)])
        v = np.cross(u, axis) * -1
        v = v if v[1] > 0 else -v
        c = throw(self.surface, 'front', [LAMP['centre']] * 2).p[0]
        t = np.radians([a] if b is None else np.linspace(a, b, max(3, int(abs(b - a) / 3))))
        o = c + r * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v) + .5 * axis
        self.lamp_frame = c, u, v, axis
        return Line(*self.surface.cast(o, -axis))

    def mirrored(self, line):
        flip = np.array([-1, 1, 1])
        return Line(line.p[::-1] * flip, line.n[::-1] * flip, line.closed)

    def symmetric(self, *lines, r=.009):
        """Close an offside chain that starts and ends on the centre line."""
        half = join(self.surface, *lines, r=r, closed=False)
        half.p[[0, -1], 0] = 0
        half.n[[0, -1], 0] = 0
        half.n[[0, -1]] = unit(half.n[[0, -1]])
        other = self.mirrored(half)
        return Line(np.vstack([half.p, other.p[1:-1]]), np.vstack([half.n, other.n[1:-1]]), True)

    @staticmethod
    def cut(line, a, b):
        """Stretch of a line between the points nearest to a and b, in travel order."""
        i, j = (int(np.argmin(np.linalg.norm(line.p - np.asarray(q, float), axis=1))) for q in (a, b))
        if line.closed and j < i:
            ids = np.r_[i:len(line), 0:j + 1]
        else:
            ids = np.r_[i:j + 1] if i <= j else np.r_[j:i + 1][::-1]
        return Line(line.p[ids], line.n[ids])

    # ---- the lines --------------------------------------------------------------------------------
    def lines(self):
        Sz, Sn, St = contour.side, contour.nose, contour.tail
        low = np.arcsin((AXLE_Y - SILL) / ARCH)
        foot = np.arcsin((AXLE_Y - FOOT) / ARCH)
        dz, fz = ARCH * np.cos(low), ARCH * np.cos(foot)
        F, R = FRONT_AXLE, REAR_AXLE

        def on_arch(y):
            return np.arcsin((y - AXLE_Y) / ARCH)
        # black band
        self.f_low = self.belt([(Sz(F - dz), SILL), (Sz(-2.02), .343), (Sn(.790), .357), (Sn(.748), .440), (Sn(.690), .464),
                                (Sn(.592), .464), (Sn(.520), .400), (Sn(.44), .370), (0, .366)], r=.045)
        self.r_low = self.belt([(Sz(R + dz), SILL), (Sz(2.1), .341), (St(.70), .345), (contour.length, .345)], r=.05)
        self.f_foot = self.belt([(Sz(F - fz), FOOT), (0, FOOT)])
        self.r_foot = self.belt([(Sz(R + fz), FOOT), (contour.length, FOOT)])
        self.sill_top = self.draw('side', [(F + dz, SILL), (R - dz, SILL)])
        self.sill_foot = self.draw('side', [(F + fz, FOOT), (R - fz, FOOT)])
        # wing to bumper
        a, b = self.lamp(-40).p[0], .588
        self.wing_low = self.belt([(Sn(a[0]), a[1]), (Sn(.79), .628), (Sz(-2.04), .603),
                                   (Sz(F - ARCH * np.cos(on_arch(b))), b)], curve=True)
        t0, t1, t2 = np.pi - on_arch(b), np.pi + low, np.pi + foot
        self.arch_f = dict(nose=self.arch(F, t1, t0), wing=self.arch(F, t0, -low), apron=self.arch(F, t2, t1),
                           sill=self.arch(F, -low, -foot))
        # bonnet
        a = self.lamp(118).p[0]
        self.valley = self.near([a, (.594, .900, -2.262), (.594, .950, -2.205), (.601, .975, -2.10), (.613, .995, -2.0),
                                 (.637, 1.030, -1.70), (.658, 1.057, -1.42), (.668, 1.068, -1.25)])
        a = self.lamp(152).p[0]
        self.lip = self.draw('front', [a[:2], (.522, .846), (.488, .905), (.40, .926), (.20, .934), (0, .936)], r=.05)
        self.cowl = self.draw('top', [(0, -1.352), (.25, -1.341), (.45, -1.314), (.60, -1.276), (.668, -1.250)], curve=True)
        # screen
        half = [(0, 1.094), (.35, 1.0945), (.768, 1.098), (.700, 1.722), (.35, 1.742), (0, 1.748)]
        ring = half + [(-x, y) for x, y in half[-2:0:-1]]
        rr = [0, .4, .045, .06, .8, 0, .8, .06, .045, .4]
        self.screen = throw(self.surface, 'front', fillet(ring, rr), closed=True)
        J, D0 = (.758, 1.106, -1.12), (.684, 1.710, -.83)
        self.J = self.cut(self.screen, J, J).p[0]
        self.D0 = self.cut(self.screen, D0, D0).p[0]
        self.screen_side = self.cut(self.screen, J, D0)
        self.screen_top = self.cut(self.screen, D0, (0, 1.748, -.88))
        self.screen_foot = self.cut(self.screen, (0, 1.094, -1.24), J)
        self.scuttle_end = self.near([self.cowl.p[-1], (.72, 1.080, -1.195), self.J])
        # doors
        self.door_f = self.draw('side', [(-1.002, SILL), (-1.003, .50), (-1.011, .66), (-1.029, .82), (-1.055, .96),
                                         (-1.083, 1.066)], curve=True)
        pillar = lambda y, k: A_BASE + (A_TOP - A_BASE) / (rail_y(A_TOP) - WAIST) * (y - WAIST) + k
        top = lambda z: float(rail_y(z)) - .031
        zt = pillar(top(-.74), .048)
        self.frame_f = self.draw('side', [(-1.083, 1.066), (pillar(1.09, .048) + .004, 1.09), (zt, top(zt))])
        self.door_top_f = self.draw('side', [(zt, top(zt)), (-.42, top(-.42)), (DOOR_B, top(DOOR_B))], curve=True)
        self.door_top_r = self.draw('side', [(DOOR_B, top(DOOR_B)), (.35, top(.35)), (.85, top(.85)), (DOOR_REAR, top(DOOR_REAR))], curve=True)
        self.door_b = self.draw('side', [(DOOR_B, top(DOOR_B)), (DOOR_B, SILL)])
        t3 = np.pi - np.arccos((R - DOOR_REAR) / ARCH)
        self.door_r = self.draw('side', [(DOOR_REAR, top(DOOR_REAR)), (DOOR_REAR, AXLE_Y + ARCH * np.sin(t3))])
        c = .562
        t4 = on_arch(c)
        self.arch_r = dict(door=self.arch(R, t3, np.pi + low), side=self.arch(R, t4, t3), bumper=self.arch(R, -low, t4),
                           apron=self.arch(R, -foot, -low), sill=self.arch(R, np.pi + low, np.pi + foot))
        side = lambda z0, z1: self.draw('side', [(z0, SILL), (z1, SILL)])
        self.foot_wing, self.foot_f, self.foot_r = side(F + dz, -1.002), side(-1.002, DOOR_B), side(DOOR_B, R - dz)
        self.pillar_foot = self.near([self.J, (.812, 1.082, -1.142), (.848, 1.071, -1.120), self.door_f.p[-1]])
        # roof ditch and tailgate
        half = [(0, .574), (.35, .574), (.690, .574), (.697, .80), (.695, 1.06), (.674, 1.28), (.636, 1.55), (.606, 1.722), (.30, 1.748), (0, 1.754)]
        ring = half + [(-x, y) for x, y in half[-2:0:-1]]
        rr = [0, 0, .05, .5, .5, .6, .8, .05, .8, 0, .8, .05, .8, .6, .5, .5, .05, 0]
        self.gate = throw(self.surface, 'rear', fillet(ring, rr), closed=True)
        TC, BC = (.600, 1.716, 2.20), (.676, .588, 2.37)
        self.TC, self.BC = (self.cut(self.gate, q, q).p[0] for q in (TC, BC))
        self.gate_side = self.cut(self.gate, TC, BC) if self._order(self.gate, TC, BC) else self.cut(self.gate, BC, TC).reversed()
        self.gate_top = self.cut(self.gate, TC, (0, 1.754, 2.2))
        self.gate_foot = self.cut(self.gate, (0, .574, 2.4), BC)
        self.ditch = self.near([self.D0, (.676, 1.752, -.795), (.670, 1.800, -.70), (.667, 1.822, -.55), (.670, 1.838, 0), (.670, 1.846, .6),
                                (.667, 1.838, 1.2), (.655, 1.818, 1.7), (.632, 1.785, 2.03), self.TC])
        self.bumper_top = self.belt([(Sz(R + ARCH * np.cos(t4)), c), (Sz(2.05), .564), (St(.79), .568), (St(self.BC[0]), self.BC[1] - .006)], curve=True)
        # side glass
        s = self
        s.glass_f = throw(self.surface, 'side', fillet([(-.905, 1.104), (pillar(1.29, .094) - .0, 1.29), (pillar(1.694, .094), 1.694),
                                                        (-.40, 1.713), (-.142, 1.719), (-.142, 1.104)],
                                                       [.012, .05, .045, .5, .022, .022]), closed=True)
        s.glass_r = throw(self.surface, 'side', fillet([(-.049, 1.104), (-.049, 1.720), (.6, 1.724), (1.290, 1.716), (1.290, 1.104)],
                                                       [.022, .022, .5, .035, .035]), closed=True)
        s.glass_q = throw(self.surface, 'side', fillet([(1.398, 1.104), (1.398, 1.713), (1.905, 1.697), (2.058, 1.104)],
                                                       [.035, .035, .085, .085]), closed=True)
        half = [(0, 1.108), (.35, 1.109), (.622, 1.118), (.548, 1.655), (.28, 1.676), (0, 1.682)]
        ring = half + [(-x, y) for x, y in half[-2:0:-1]]
        rr = [0, .5, .06, .07, .6, 0, .6, .07, .06, .5]
        s.glass_t = throw(self.surface, 'rear', fillet(ring, rr), closed=True)
        self.openings()

    def openings(self):
        """Holes for the grille, lamps and handles."""
        S, sn, st = self.surface, contour.nose, contour.tail
        half = [(0, .899), (.24, .897), (.452, .884), (.408, .524), (.2, .514), (0, .512)]
        ring = half + [(-x, y) for x, y in half[-2:0:-1]]
        self.grille = throw(S, 'front', fillet(ring, [0, 1., .078, .062, 1., 0, 1., .062, .078, 1.]), closed=True)
        self.intake = throw(S, 'front', fillet([(.36, .336), (-.36, .336), (-.33, .272), (.33, .272)], .022), closed=True)
        t = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        self.fog = throw(S, 'front', np.stack([.655 + .040 * np.cos(t), .403 + .040 * np.sin(t)], 1), closed=True)
        c = float(st(.808))
        box = lambda c, w, y0, y1, r: self.belt_loop(fillet([(c - w, y0), (c + w, y0), (c + w, y1), (c - w, y1)], r))
        # The upper edge climbs out towards the rear quarter. Widths follow
        # the curved skin, which foreshortens them in the rear elevation.
        def cluster(w, bottom, top, r, drop):
            return self.belt_loop(fillet([(c - w, bottom), (c + w, bottom),
                                          (c + w, top - drop), (c - w, top)], r))
        self.tail_lamp = cluster(.099, .617, 1.034, [.029, .032, .067, .019], .080)
        self.cells = {k: box(c, .049, y0, y1, .008) for k, y0, y1 in
                      (('Reverse', .662, .711), ('Tail', .718, .774), ('IndicatorR', .781, .840))}
        self.cells['Brake'] = cluster(.049, .847, .966, [.009, .009, .023, .008], .047)
        self.reflector = box(float(st(.690)), .084, .405, .431, .009)
        self.brake_high = throw(S, 'rear', fillet([(-.17, 1.706), (.17, 1.706), (.17, 1.726), (-.17, 1.726)], .009), closed=True)
        self.amber = box(float(sn(.655)), .078, .546, .568, .009)
        for name, z in (('grip_f', -.232), ('grip_r', .041)):
            setattr(self, name, throw(S, 'side', fillet([(z - .098, .878), (z + .098, .878), (z + .098, .938), (z - .098, .938)], .029), closed=True))

    def belt_loop(self, pts):
        l = self.belt(pts)
        return Line(l.p, l.n, True)

    @staticmethod
    def _order(line, a, b):
        i, j = (int(np.argmin(np.linalg.norm(line.p - np.asarray(q, float), axis=1))) for q in (a, b))
        return ((j - i) % len(line)) < len(line) / 2

    # ---- panel loops --------------------------------------------------------------------------------
    def loop(self, *lines, r=.009):
        return join(self.surface, *lines, r=r)

    def panels(self):
        s, rev = self, Line.reversed
        lamp = self.lamp
        out = {}
        out['bonnet'] = s.symmetric(rev(s.lip), lamp(152, 118), s.valley, rev(s.cowl))
        out['wing'] = s.loop(s.door_f, rev(s.pillar_foot), rev(s.scuttle_end), rev(s.valley), lamp(118, -40), s.wing_low,
                             s.arch_f['wing'], s.foot_wing, r=[.014, .012, .012, .009, .004, .010, .010, .010])
        out['nose'] = s.symmetric(rev(s.f_low), s.arch_f['nose'], rev(s.wing_low), lamp(-40, -208), s.lip, r=.010)
        out['scuttle'] = s.symmetric(s.cowl, s.scuttle_end, rev(s.screen_foot), r=.012)
        out['side'] = s.loop(s.screen_side, s.ditch, s.gate_side, rev(s.bumper_top), s.arch_r['side'], rev(s.door_r),
                             rev(s.door_top_r), rev(s.door_top_f), rev(s.frame_f), rev(s.pillar_foot),
                             r=[.010, .010, .010, .010, .010, .012, 0.0, .045, .022, .010])
        out['roof'] = s.symmetric(rev(s.screen_top), s.ditch, s.gate_top, r=.010)
        out['gate'] = s.gate
        out['tail'] = s.symmetric(rev(s.r_low), s.arch_r['bumper'], s.bumper_top, rev(s.gate_foot), r=.010)
        out['door_f'] = s.loop(s.door_f, s.frame_f, s.door_top_f, s.door_b, rev(s.foot_f), r=[.022, .045, .012, .014, .030])
        out['door_r'] = s.loop(rev(s.door_b), s.door_top_r, s.door_r, s.arch_r['door'], rev(s.foot_r), r=[.012, .012, .010, .010, .014])
        out['apron_f'] = s.symmetric(rev(s.f_foot), s.arch_f['apron'], s.f_low, r=.010)
        out['apron_r'] = s.symmetric(rev(s.r_foot), s.arch_r['apron'], s.r_low, r=.010)
        out['sill'] = s.loop(s.sill_top, s.arch_r['sill'], rev(s.sill_foot), rev(s.arch_f['sill']), r=.010)
        return out


CHARTS = {
    'bonnet': radial((0, .2, -1.75), (0, 1, 0), (0, 0, 1)),
    'wing': radial((.30, .55, -1.55), (.8, .45, -.4)),
    'nose': radial((0, .55, -1.2), (0, 0, -1)),
    'scuttle': radial((0, .2, -.9), (0, 1, -.5), (0, 0, 1)),
    'side': radial((-.2, 1.0, .5), (1, .25, 0)),
    'roof': radial((0, .4, .6), (0, 1, 0), (0, 0, 1)),
    'gate': radial((0, 1.1, 1.0), (0, 0, 1)),
    'tail': radial((0, .5, 1.3), (0, 0, 1)),
    'door_f': radial((-.6, .95, -.5), (1, 0, 0)),
    'door_r': radial((-.6, .95, .6), (1, 0, 0)),
    'apron_f': radial((0, .55, -1.2), (0, 0, -1)),
    'apron_r': radial((0, .5, 1.3), (0, 0, 1)),
    'sill': radial((-.8, .3, 0), (1, 0, 0)),
}


def offside(p):
    return p[:, 0] > .05


WHERE = {k: offside for k in ('wing', 'side', 'door_f', 'door_r', 'sill')}
