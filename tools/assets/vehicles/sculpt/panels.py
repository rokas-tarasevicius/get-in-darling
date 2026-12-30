"""Panels, glass, rubbers and inner trims, cut from the shell into a Coach model."""
import numpy as np
from body import CHARTS, GAP, WHERE
from trim import *


def flat(a):
    return np.zeros((len(a), 2))


class Cutter:
    def __init__(self, g, shell):
        self.g, self.shell = g, shell
        self.loops = shell.panels()

    def panel(self, name, material='Paint', level=2, holes=(), gap=GAP, roll=.0026, depth=.013, lift=0., tol=.00030,
              hole_gap=0., longest=.085, lining=None, chart=None, skin=True, jamb=None):
        """One panel with rolled edges. Returns its region for reuse."""
        g, s = self.g, self.shell
        chart = chart or CHARTS[name]
        base = s.base[level]
        loops = orient([self.loops[name], *holes], chart, base)
        inner = [inset(s.surface, l, roll + (gap if i == 0 else hole_gap)).simplified(tol, longest) for i, l in enumerate(loops)]
        inner = [untangle(l, 12, chart) for l in inner]
        p, n, f = region(base, inner, chart, WHERE.get(name))
        if skin:
            rolls = sum(len(l) for l in inner) * 6 if roll else 0
            print(f'  {name:9} level {level} skin {len(f):6} edges {rolls:5} {"x2" if g.both else ""}')
        if lift:
            p = p + lift * n
        if skin:
            g.mesh(material, p, f, n)
        if roll and skin:
            for l in inner:
                l = Line(l.p + lift * l.n, l.n, True)
                q, m, t = edge(l, roll, depth, 2)
                g.mesh(material, q, t, m)
        if lining:
            kind, d, keep = lining
            use = keep(p[f].mean(1)) if keep else np.ones(len(f), bool)
            g.mesh(kind, p - d * n, f[use][:, ::-1], -n)
            for l in inner[1:] if jamb else ():
                # window return, sharing its inner edge with the lining
                a, b = l.p - .010 * l.n, l.p - d * l.n
                g.mesh(jamb, np.vstack([a, b]), strip([a, b]), np.tile(-l.left(), (2, 1)))
        return p, n, f

    def reveal(self, line, chart, depth=.040, material='Trim', start=.010, tol=.0003):
        """Return flange from a window opening into the car."""
        l = orient([line], chart, self.shell.base[1])[0].simplified(tol, .09)
        a, b = l.p - start * l.n, l.p - depth * l.n
        self.g.mesh(material, np.vstack([a, b]), strip([a, b])[:, ::-1], np.tile(l.left(), (2, 1)))

    def pane(self, line, chart, level=1, grow=.007, sink=.0045, where=None, material='Glass', frit=0., tol=.0002):
        """Glass following the surface just below the metal, with an optional printed border."""
        s = self.shell
        base = s.base[level]
        l = orient([line], chart, base)[0]
        rim = inset(s.surface, l, -grow).simplified(tol, .08)
        rim = clear = untangle(rim, 12, chart)
        if frit:
            clear = inset(s.surface, l, frit).simplified(tol, .08)
            p, n, f = region(base, [rim, clear.reversed()], chart, where)
            self.g.mesh('Frit', p - sink * n, f, n)
            self.g.mesh('Seal', p - (sink + .0035) * n, f[:, ::-1], -n)
        p, n, f = region(base, [clear], chart, where)
        self.g.mesh(material, p - sink * n, f, n)
        return p - sink * n, n, f

    def rubber(self, line, profile, material='Seal', tol=.0002, longest=.07, side=1, base=1):
        l = line.simplified(tol, longest)
        p, n, f = bead(l, profile)
        self.g.mesh(material, p, f, n)
