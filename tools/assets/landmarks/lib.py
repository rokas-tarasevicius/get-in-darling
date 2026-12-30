"""The landmark kit. A landmark is `<id>.py`, run by make.mjs inside Blender:

    from lib import *
    site = Site('marble-arch', 'Marble Arch', e=527803, n=180994, replaces=['w4257012'])
    def build(k):                                  # called three times, k.lod = 0, 1, 2
        with k.at(yaw=site.yaw('w4257012')):       # turn the frame to the building
            k.box('stone-portland', (-9, 9), (-4, 4), (-1.5, 12), bevel=.03)
    export(site, build)

FRAME. Metres, z up, origin on the ground at the site. In plan x is east and y is north. On a wall it is Blender's
front view: x runs right along the wall, z goes up, and y goes INTO the wall, so -y sticks out towards the street.
`k.at` moves and turns the frame, `k.on(a, b)` lays it along a wall. Outlines run anticlockwise seen from above.
Rings on a facade are (x, z) points, anticlockwise seen from the street. Profiles are (out, up) points from the bottom up.

You never set normals, UVs or vertex colours: the kit makes metre UVs with level courses, soot from real occlusion,
a random number per window, and flips nothing silently. Every helper thins itself out at lod 1 and 2.
"""
import json, math, os, random, re, shutil, struct, subprocess, sys
from contextlib import contextmanager
from dataclasses import dataclass, replace
from math import acos, asin, atan2, ceil, cos, degrees, hypot, pi, radians, sin, sqrt, tan
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from mathutils.kdtree import KDTree

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
CACHE = Path('/tmp/get-in-darling-landmarks')
MATERIALS = set('''stone-portland stone-bath stone-dark stone-granite brick-stock brick-red brick-glazed terracotta stucco concrete
concrete-board marble slate tile-red lead copper-green gilt iron-black iron-painted steel aluminium glass-window glass-curtain glass-shop
timber paint clock-face screen asphalt paving grass gold-mosaic'''.split())
TINTED = {'iron-painted', 'paint', 'screen'}
BUDGET = (150_000, 20_000, 3_000)
DRAFT = bool(os.environ.get('BL_DRAFT'))


# ================================================================ small maths

def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


def same_rows(a):
    """First of each distinct row of a 32-bit table, and which one every row equals."""
    k = (a.astype('i8').astype('u8') * np.random.default_rng(3).integers(1, 2 ** 63, a.shape[1], 'u8', endpoint=True)).sum(1)
    _, first, back = np.unique(k, return_index=True, return_inverse=True); return first, back.reshape(-1)


def linear(colour):
    """'#1b2f5a' or (r, g, b) in 0-1 screen values to the linear numbers glTF wants."""
    if isinstance(colour, str): colour = [int(colour.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in colour)


def kelvin(k):
    """Screen colour of a lamp by temperature, as a camera set for London at night sees it: half way to white."""
    t = k / 100
    r = 255 if t <= 66 else 329.7 * (t - 60) ** -.1332
    g = 99.47 * math.log(t) - 161.1 if t <= 66 else 288.1 * (t - 60) ** -.0755
    b = 255 if t >= 66 else 0 if t <= 19 else 138.5 * math.log(t - 10) - 305
    return '#%02x%02x%02x' % tuple(int(127 + min(255, max(0, c)) / 2) for c in (r, g, b))


def place(x=0., y=0., z=0., yaw=0., scale=1., tilt=0., roll=0., mirror=False):
    """A frame: turn `yaw` degrees anticlockwise, `tilt` leans it back about its x axis, `roll` turns it in the facade plane."""
    a, b, c = radians(yaw), radians(tilt), radians(roll)
    m = np.eye(4)
    Z = np.array([[cos(a), -sin(a), 0], [sin(a), cos(a), 0], [0, 0, 1]])
    X = np.array([[1, 0, 0], [0, cos(b), -sin(b)], [0, sin(b), cos(b)]])
    Y = np.array([[cos(c), 0, sin(c)], [0, 1, 0], [-sin(c), 0, cos(c)]])
    m[:3, :3] = Z @ X @ Y * scale @ np.diag([-1 if mirror else 1, 1, 1]); m[:3, 3] = x, y, z
    return m


def wall_frame(a, b, z=0.):
    """x along the wall from a to b, y into the building when the outline is anticlockwise."""
    return place(a[0], a[1], z, degrees(atan2(b[1] - a[1], b[0] - a[0])))


def area(ring):
    r = np.asarray(ring, float); return .5 * float(np.sum(r[:, 0] * np.roll(r[:, 1], -1) - r[:, 1] * np.roll(r[:, 0], -1)))


def ccw(ring, way=1):
    """Ring as an array, anticlockwise (way=-1: clockwise), without repeated points."""
    r = np.asarray(ring, float)[:, :2]
    r = r[np.hypot(*(r - np.roll(r, 1, 0)).T) > 1e-6]
    return r if area(r) * way > 0 else r[::-1]


def mitres(path, closed):
    """For each point of a path, the vector to its right that moves both neighbouring edges out by one metre."""
    p = np.asarray(path, float)[:, :2]
    d = unit(np.roll(p, -1, 0) - p); o = np.column_stack([d[:, 1], -d[:, 0]])
    a = np.roll(o, 1, 0)
    if not closed: a[0], o[-1] = o[0], a[-1]
    return (a + o) / np.maximum(.2, 1 + (a * o).sum(1, keepdims=True))


def offset(ring, d):
    """Outline moved out by d metres (in when negative), square corners."""
    r = ccw(ring); return r + mitres(r, True) * d


def rect(w, h, x=0., z=0.):
    """Rectangle ring w by h, standing on z, centred on x."""
    return [(x - w / 2, z), (x + w / 2, z), (x + w / 2, z + h), (x - w / 2, z + h)]


def circle(r, n=24, x=0., z=0., turn=0.):
    return [(x + r * cos(2 * pi * i / n + radians(turn)), z + r * sin(2 * pi * i / n + radians(turn))) for i in range(n)]


def head_curve(w, head='round', rise=None, n=8, cusps=0, depth=None):
    """The top of an arch from its right springing over to its left, springing line at 0. Heads: flat, segment, round, pointed,
    tudor, ogee. `cusps` per side give Gothic foils: 1 is a trefoil, 2 a cinquefoil."""
    a = w / 2
    rise = {'flat': 0, 'segment': .16 * w, 'round': a, 'pointed': .87 * w, 'tudor': .42 * w, 'ogee': .95 * w}[head] if rise is None else rise
    if head == 'flat' or rise <= 0: return [(a, 0.), (-a, 0.)], 0.
    n = max(1, n) * (cusps + 1); s = np.linspace(0, 1, n + 1)
    if head == 'round': half = np.column_stack([a * np.cos(s * pi / 2), rise * np.sin(s * pi / 2)])
    elif head == 'segment':
        R = (a * a + rise * rise) / (2 * rise); t = asin(min(1, a / R)) * (1 - s)
        half = np.column_stack([R * np.sin(t), R * np.cos(t) - R + rise])
    elif head == 'pointed':
        R = (a * a + rise * rise) / (2 * a); t = atan2(rise, R - a) * s
        half = np.column_stack([a - R + R * np.cos(t), R * np.sin(t)])
    elif head == 'tudor':
        r = min(.26 * w, rise * .9); T = min(np.linspace(.2, 1.5, 200), key=lambda t: abs((-(a - r + r * cos(t))) * cos(t) + (rise - r * sin(t)) * sin(t)))
        t = np.minimum(1, s / .6) * T; q = np.maximum(0, (s - .6) / .4)[:, None]
        arc = np.column_stack([a - r + r * np.cos(t), r * np.sin(t)]); half = arc * (1 - q) + np.array([0, rise]) * q
    else:
        q = np.minimum(1, s * 2)[:, None]; u = np.maximum(0, s * 2 - 1)[:, None]; m = np.array([a * .46, rise * .58])
        lo = (1 - q) ** 2 * np.array([a, 0]) + 2 * q * (1 - q) * np.array([a, rise * .45]) + q * q * m
        half = np.where(s[:, None] <= .5, lo, (1 - u) ** 2 * m + 2 * u * (1 - u) * np.array([0, rise * .74]) + u * u * np.array([0, rise]))
    if cusps:
        at = [.44] if cusps == 1 else [.3, .64]; ends = [0, *at, 1]; depth = .15 * w if depth is None else depth
        L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(half, axis=0).T))]); L /= L[-1]
        s2 = np.unique(np.concatenate([L, at])); half = np.column_stack([np.interp(s2, L, half[:, i]) for i in (0, 1)])
        for i, v in enumerate(s2):
            j = min(len(at), sum(v > c for c in at)); lo, hi = ends[j], ends[j + 1]; mid = lo if j == 0 else hi if j == len(at) else (lo + hi) / 2
            reach = abs(v - mid) / max(1e-9, max(mid - lo, hi - mid)); cut = depth * (1 - sqrt(max(0., 1 - reach ** 2)))
            half[i] += unit(np.array([0, rise * .3]) - half[i]) * cut
    half = half.tolist()
    return [tuple(p) for p in half] + [(-x, z) for x, z in half[-2::-1]], rise


def arch(w, h, head='round', rise=None, n=8, x=0., z=0., cusps=0, depth=None):
    """Ring of an opening w wide and h high to its crown, sill at z, centred on x."""
    top, rise = head_curve(w, head, rise, n, cusps, depth); s = z + h - rise
    return [(x - w / 2, z), (x + w / 2, z)] + [(x + p, s + q) for p, q in top]


def tess(rings):
    """Triangles of a flat outline with holes, all anticlockwise."""
    pts = np.vstack(rings)
    if len(rings) == 1 and len(pts) <= 4: t = [(0, i, i + 1) for i in range(1, len(pts) - 1)]
    else: t = tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings])
    t = np.array(t, int).reshape(-1, 3); a, b, c = pts[t].transpose(1, 0, 2)
    s = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    t = np.where(s[:, None] < 0, t[:, ::-1], t)
    return t[np.abs(s) > 1e-8]


# Moulding shapes: (out, up) from the bottom up, both 0-1. The short lists serve lod 1, lod 2 uses a plain slab.
PROFILES = {
    'cornice': ([(0, 0), (.1, 0), (.14, .1), (.27, .2), (.31, .28), (.31, .34), (.74, .37), (.74, .6), (.79, .64), (.84, .74), (.95, .84), (1, .93), (1, 1), (0, 1.04), (-.06, .95)],
                [(0, 0), (.31, .3), (.74, .37), (.74, .62), (1, .93), (1, 1), (0, 1.04), (-.06, .95)]),
    'string': ([(0, 0), (.6, .1), (1, .3), (1, .72), (.8, .84), (0, 1)], [(0, 0), (1, .3), (1, .72), (0, 1)]),
    'architrave': ([(.4, 0), (.4, .28), (.6, .31), (.6, .62), (.78, .65), (.78, .84), (1, .9), (1, 1), (0, 1)], [(.5, 0), (.6, .84), (1, .88), (1, 1), (0, 1)]),
    'plinth': ([(1, 0), (1, .82), (.8, .9), (.5, .94), (0, 1)], [(1, 0), (1, .85), (0, 1)]),
    'coping': ([(0, 0), (1, 0), (1, .55), (.9, .7), (0, 1)], [(0, 0), (1, 0), (1, .6), (0, 1)]),
    'gothic': ([(0, 0), (.45, .06), (.62, .2), (1, .34), (1, .5), (.55, .78), (0, 1)], [(0, 0), (1, .34), (1, .5), (0, 1)]),
    'hood': ([(0, 0), (0, .7), (.45, 1), (.8, .9), (1, .55), (1, 0)], [(0, 0), (0, 1), (1, .7), (1, 0)]),
    'architrave-trim': ([(0, 0), (0, .55), (.3, .6), (.34, .8), (.75, .85), (.8, 1), (1, 1), (1, 0)], [(0, 0), (0, .7), (1, 1), (1, 0)]),
}


@dataclass
class Window:
    """An opening for `k.wall`: x is its centre, z its sill, h its height to the crown."""
    x: float = 0.
    z: float = 0.
    w: float = 1.
    h: float = 2.
    head: str = 'flat'                #: flat, segment, round, pointed, tudor, ogee
    rise: float = None                #: height of the head above the springing
    cusps: int = 0                    #: Gothic foils in the head
    reveal: float = .15               #: how far back the glass sits
    fill: str = 'glass-window'        #: material at the back; None leaves a hole right through
    bars: tuple = (2, 4)              #: panes across and up; (1, 1) for none
    frame: str = 'timber'             #: material of frame and bars; None for none
    bar: float = .035                 #: width of a glazing bar; the frame is twice this
    tint: str = None                  #: colour of a painted frame
    sill: float = 0.                  #: how far a stone sill sticks out
    surround: float = 0.              #: width of a moulded surround
    proud: float = .06                #: how far the surround sticks out
    hood: float = 0.                  #: width of a hood or arch moulding over the head
    keystone: float = 0.              #: width of a keystone
    trim: str = None                  #: material of sill, surround, hood and keystone; the wall's own when None
    jamb: str = None                  #: material of the reveals
    sooty: float = 1.                 #: extra darkness of the glass or fill
    lit: float = None                 #: the glass's own number, 0-1, instead of a random one: 0 is the first to be lit, 1 never is


class Piece:
    """Something built once and stamped many times."""
    def __init__(self): self.chunks, self.lights = [], []


# ================================================================ the kit

class Kit:
    def __init__(self, lod=0, site=None):
        self.lod, self.site, self.M = lod, site, np.eye(4)
        self.parts, self.where, self.nodes, self.lights = {'': []}, '', {}, []
        self._soot, self._shade, self._tint, self._stain, self._label, self._ids = 1., None, (1., 1., 1.), (1., 1., 1.), 'main', 0
        self.random = random.Random(11)

    # ------------------------------------------------ level of detail

    def pick(self, near, mid, far):
        """One of three values by level."""
        return (near, mid, far)[self.lod]

    @property
    def air(self):
        """How far a thin thing must stand off the face behind it at this level, or the depth buffer mixes them up and they shimmer."""
        return (.012, .04, .12)[self.lod]

    def shows(self, size):
        """Is something this many metres across worth drawing at this level? Small landmarks keep smaller things than big ones."""
        s = self.site.size if self.site else 100; return size >= (0, min(.13, max(.05, s * .004)), min(.8, max(.25, s * .02)))[self.lod]

    def round(self, r):
        """Sides for a circle of radius r."""
        s = self.site.size if self.site else 100; tol, lo, hi = ((.008, 8, 72), (min(.05, max(.02, s * .0016)), 6, 36), (min(.3, max(.06, s * .01)), 4, 16))[self.lod]
        return int(min(hi, max(lo, ceil(pi / acos(max(-.5, 1 - tol / max(r, .02)))))))

    # ------------------------------------------------ frames and moods

    @contextmanager
    def _set(self, **kw):
        old = {k: getattr(self, k) for k in kw}
        for k, v in kw.items(): setattr(self, k, v)
        try: yield self
        finally:
            for k, v in old.items(): setattr(self, k, v)

    def at(self, x=0., y=0., z=0., yaw=0., mirror=False, tilt=0., roll=0.):
        """with k.at(10, 5, yaw=30): move the frame, then turn it (degrees anticlockwise). mirror flips x."""
        return self._set(M=self.M @ place(x, y, z, yaw, 1., tilt, roll, mirror))

    def on(self, a, b, z=0.):
        """with k.on(a, b): stand in front of the wall from plan point a to b (building on the left of a to b)."""
        return self._set(M=self.M @ wall_frame(a, b, z))

    def edges(self, ring, z=0.):
        """for i, width in k.edges(outline): the frame sits on each wall in turn."""
        r, old = ccw(ring), self.M
        try:
            for i in range(len(r)):
                a, b = r[i], r[(i + 1) % len(r)]; self.M = old @ wall_frame(a, b, z); yield i, float(np.hypot(*(b - a)))
        finally: self.M = old

    def bays(self, n, width, x=0.):
        """for i in k.bays(7, 3.2): the frame's x = 0 sits on the centre line of each bay. For many bays build a piece and stamp it."""
        old = self.M
        try:
            for i in range(n): self.M = old @ place(x + width * (i + .5)); yield i
        finally: self.M = old

    def soot(self, f):
        """with k.soot(.6): darker than the kit would make it."""
        return self._set(_soot=self._soot * f)

    def shade(self, v):
        """with k.shade(.4): exactly this dark at every level, whatever the kit thinks. For far levels, where a strip of tone stands
        for a rib or a recess, and for the inside of things."""
        return self._set(_shade=v)

    def tint(self, colour):
        """with k.tint('#14284b'): colour of `paint` and `iron-painted`."""
        return self._set(_tint=linear(colour))

    def stain(self, colour):
        """with k.stain('#7a2226'): every other material but glass, multiplied by this colour: oxblood out of white glazed tile, grey
        out of yellow brick. White leaves it alone. Give the colour you want divided by the material's own, or simply look."""
        return self._set(_stain=linear(colour))

    def label(self, name):
        """with k.label('belfry'): groups triangles in the printed budget."""
        return self._set(_label=name)

    @contextmanager
    def node(self, name, kind):
        """A part that moves: with k.node('hour-w', 'clock-hour'). Its pivot is the current origin; it turns about the axis that
        points out of the wall (-y here, +z in the file), clockwise seen from the street. Draw it pointing up."""
        full = f'{name}-{self.lod}' if self.lod else name
        if full in self.nodes: raise ValueError(f'two moving parts are called {full}')
        self.nodes[full] = (kind, self.M.copy()); self.parts[full] = []
        with self._set(where=full, M=np.eye(4)): yield self

    @contextmanager
    def piece(self):
        """with k.piece() as p: ... then k.stamp(p, places). Quicker than drawing the same thing again."""
        p = Piece()
        with self._set(parts={'': p.chunks}, where='', M=np.eye(4), lights=p.lights, _soot=1., _shade=None, _ids=0): yield p

    def stamp(self, piece, places):
        """Places are (x, y, z, yaw, scale) tuples, as many numbers as you need, or frames from `place`, `along`."""
        m = [q if isinstance(q, np.ndarray) and q.shape == (4, 4) else place(*q) for q in places]
        if not m or not piece.chunks: return
        m = self.M @ np.array(m); R, t, k = m[:, :3, :3], m[:, :3, 3], len(m); span = 1 + max(int(max(c['win'].max(), c['poly'].max())) for c in piece.chunks)
        s = np.cbrt(np.abs(np.linalg.det(R)))[:, None, None]; turn = R / s; flip = np.linalg.det(R) < 0
        for c in piece.chunks:
            v = len(c['p']); big = lambda a: np.einsum('kij,vj->kvi', turn, a).reshape(-1, 3)
            f = np.tile(c['f'], (k, 1, 1)); f[flip] = f[flip][:, :, ::-1]
            step = lambda ids: np.where(ids > 0, ids + np.arange(k)[:, None] * span + self._ids, ids).reshape(-1)    # below 0: a number somebody chose
            self.parts[self.where].append(dict(
                mat=c['mat'], label=self._label if c['label'] == 'main' else c['label'], n=big(c['n']), g=big(c['g']), a=big(c['a']),
                p=(np.einsum('kij,vj->kvi', R, c['p']) + t[:, None]).reshape(-1, 3), f=(f + np.arange(k)[:, None, None] * v).reshape(-1, 3),
                uv=np.tile(c['uv'], (k, 1)), c=np.tile(c['c'] * (1, 1, 1, self._soot), (k, 1)), win=step(c['win']), poly=step(c['poly']), fix=np.tile(c['fix'], k)))
        self._ids += k * span
        for q in m:
            for l in piece.lights: self.lights.append({**l, 'p': q[:3, :3] @ l['p'] + q[:3, 3], 'd': unit(q[:3, :3] @ l['d'])})

    def along(self, path, spacing, closed=True, z=0., ends=False, out=0., fit=None):
        """Frames evenly spaced along a plan path, facing out: for dentils, balusters, merlons. `ends` puts one on each corner too;
        `fit` rounds the number of gaps per edge ('even', 'odd')."""
        r = ccw(path) if closed else np.asarray(path, float)[:, :2]; q = []
        for i in range(len(r) if closed else len(r) - 1):
            a, b = r[i], r[(i + 1) % len(r)]; L = float(np.hypot(*(b - a))); n = max(1, round(L / spacing))
            if fit and n % 2 != (fit == 'odd'): n += 1
            f = wall_frame(a, b, z)
            for j in (range(n if closed else n + 1) if ends else range(n)): q.append(f @ place(L * (j if ends else j + .5) / n, -out))
        return q

    def flood(self, x, y, z, aim, k=3000, lumens=6000, colour=None):
        """A floodlight at x, y, z shining at the point `aim`, both in the current frame. Beams are about 60 degrees wide: put
        several small ones up the building rather than one big one at the bottom."""
        p, q = np.array([x, y, z], float), np.array(aim, float)
        self.lights.append(dict(p=self.M[:3, :3] @ p + self.M[:3, 3], d=unit(self.M[:3, :3] @ (q - p)), k=k, lm=lumens, c=colour or kelvin(k)))

    # ------------------------------------------------ raw geometry

    def _emit(self, mat, p, f, n, uv=None, g=None, poly=None, win=0):
        """Everything ends here. p, n per vertex, f triangles. Without uv the face is mapped flat in metres from its normal g."""
        if mat not in MATERIALS: raise ValueError(f'{mat} is not a landmark material; see docs/LANDMARKS.md')
        p, f, n = np.asarray(p, float).reshape(-1, 3), np.asarray(f, int).reshape(-1, 3), np.asarray(n, float).reshape(-1, 3)
        a, b, c = p[f].transpose(1, 0, 2); f = f[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 2e-7]
        if not len(f): return
        R, t = self.M[:3, :3], self.M[:3, 3]; v = len(p)
        if uv is None:
            g = n if g is None else np.asarray(g, float).reshape(-1, 3)
            level = np.hypot(g[:, 0], g[:, 1]) < .06
            ax = np.where(level[:, None], (1., 0, 0), unit(np.column_stack([-g[:, 1], g[:, 0], np.zeros(v)])))
        else: g, ax = np.zeros((v, 3)), np.zeros((v, 3))
        if np.linalg.det(R) < 0: f = f[:, ::-1]
        ids = np.zeros(v, int) if poly is None else np.where(np.asarray(poly) > 0, np.asarray(poly) + self._ids, 0)
        self._ids = max(self._ids, int(ids.max())) + 1
        colour = self._tint if mat in TINTED else (1., 1., 1.) if mat.startswith('glass') or mat in ('clock-face', 'screen') else self._stain
        self.parts[self.where].append(dict(mat=mat, label=self._label, p=p @ R.T + t, n=unit(n @ R.T), g=g @ R.T, a=ax @ R.T, f=f,
            uv=np.zeros((v, 2)) if uv is None else np.asarray(uv, float), c=np.tile((*colour, self._soot if self._shade is None else self._shade), (v, 1)), win=np.full(v, win), poly=ids, fix=np.full(v, self._shade is not None)))

    def _quads(self, mat, q, n=None, win=0):
        """Many separate flat quads (m, 4, 3), corners anticlockwise from outside; n may bend their normals for soft edges."""
        q = np.asarray(q, float).reshape(-1, 4, 3); m = len(q)
        if not m: return
        g = np.repeat(unit(np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])), 4, 0)
        f = (np.arange(m)[:, None, None] * 4 + np.array([[0, 1, 2], [0, 2, 3]])).reshape(-1, 3)
        self._emit(mat, q.reshape(-1, 3), f, g if n is None else np.asarray(n, float).reshape(-1, 3), g=g, poly=np.repeat(np.arange(1, m + 1), 4), win=win)

    def quad(self, mat, a, b, c, d):
        """One flat face through four 3D points, anticlockwise seen from its visible side."""
        self._quads(mat, [a, b, c, d])

    def poly(self, mat, ring, holes=(), win=0):
        """Flat face through any number of 3D points, anticlockwise from its visible side, with holes."""
        r = np.asarray(ring, float); n = unit(np.cross(r, np.roll(r, -1, 0)).sum(0) if len(r) > 3 else np.cross(r[1] - r[0], r[2] - r[0]))
        u = unit((-n[1], n[0], 0)) if hypot(n[0], n[1]) > .06 else np.array((1., 0, 0)); u = unit(u - n * (u @ n)); v = np.cross(n, u)
        rings = [r, *(np.asarray(h, float) for h in holes)]; p = np.vstack(rings)
        self._emit(mat, p, tess([h @ np.column_stack([u, v]) for h in rings]), np.tile(n, (len(p), 1)), poly=np.ones(len(p), int), win=win)

    def plate(self, mat, ring, holes=(), y=0., win=0):
        """Flat face on the wall plane, from (x, z) rings, facing the street."""
        up = lambda r, w: np.insert(ccw(r, w), 1, y, axis=1)
        self.poly(mat, up(ring, 1), [up(h, -1) for h in holes], win)

    def floor(self, mat, ring, holes=(), z=0., down=False):
        """Flat face in plan, from (x, y) rings, facing up (or down)."""
        up = lambda r, w: np.column_stack([ccw(r, w), np.full(len(ccw(r, w)), z)])
        self.poly(mat, up(ring, -1 if down else 1), [up(h, 1 if down else -1) for h in holes])

    def grid(self, mat, P, closed=False, angle=35, flip=False, level=False):
        """Surface through a table of points P[row][column]: rows from the bottom up, columns left to right seen from outside.
        Bends sharper than `angle` degrees stay crisp, gentler ones are shaded round. UVs follow the surface in metres; with
        level=True each facet is mapped on its own instead, which keeps brick courses level round the inside of an arch."""
        P = np.asarray(P, float)
        if flip: P = P[:, ::-1]
        if closed and not np.allclose(P[:, 0], P[:, -1]): P = np.concatenate([P, P[:, :1]], 1)
        cos_hard = cos(radians(angle))
        def faces(P): return np.cross(P[1:, 1:] - P[:-1, :-1], P[1:, :-1] - P[:-1, 1:]) / 2
        def sharp(A, B):
            la, lb = np.linalg.norm(A, axis=-1), np.linalg.norm(B, axis=-1); ok = (la > 1e-8) & (lb > 1e-8)
            return bool(ok.any()) and float(((A * B).sum(-1)[ok] / (la * lb)[ok]).min()) < cos_hard
        F = faces(P); R, C = P.shape[0] - 1, P.shape[1] - 1
        cols = [c for c in range(1, C) if sharp(F[:, c - 1], F[:, c])]; wrap = closed and C > 1 and not sharp(F[:, -1], F[:, 0])
        if wrap and cols:    # start a round shape at one of its crisp edges
            P = np.concatenate([P[:, cols[0]:-1], P[:, :cols[0] + 1]], 1); F = faces(P); wrap = False
            cols = [c for c in range(1, C) if sharp(F[:, c - 1], F[:, c])]
        rows = [0, *(r for r in range(1, R) if sharp(F[r - 1], F[r])), R]; cols = [0, *cols, C]
        flat = []
        for c0, c1 in zip(cols, cols[1:]):
            for r0, r1 in zip(rows, rows[1:]):
                p, fn = P[r0:r1 + 1, c0:c1 + 1], F[r0:r1, c0:c1]
                if r1 - r0 == 1 and c1 - c0 == 1: flat.append((p[0, 0], p[0, 1], p[1, 1], p[1, 0])); continue
                n = np.zeros_like(p)
                for i, j in ((0, 0), (0, 1), (1, 0), (1, 1)): n[i:i + r1 - r0, j:j + c1 - c0] += fn
                if wrap: n[:, 0] = n[:, -1] = n[:, 0] + n[:, -1]
                for i in (0, -1):
                    if np.ptp(p[i], 0).max() < 1e-6: n[i] = n[i].sum(0)
                if level:
                    n = unit(n); self._quads(mat, np.stack([p[:-1, :-1], p[:-1, 1:], p[1:, 1:], p[1:, :-1]], 2).reshape(-1, 4, 3), np.stack([n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]], 2)); continue
                step = np.linalg.norm(np.diff(p, axis=1), axis=2); run = np.concatenate([np.zeros((len(p), 1)), np.cumsum(step, 1)], 1)
                v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=2).max(1))]) + p[0, :, 2].mean()
                a = 0
                while a < r1 - r0:    # rows whose lengths differ get their own strip, so a metre stays a metre up a dome
                    b = a + 1
                    while b < r1 - r0 and run[a:b + 2, -1].max() < 1.3 * max(1e-6, run[a:b + 2, -1].min()): b += 1
                    h, w = b - a + 1, c1 - c0 + 1; uv = np.dstack([np.tile(run[a:b + 1].mean(0), (h, 1)), np.tile(v[a:b + 1, None], (1, w))])
                    i = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)).reshape(-1, 1)
                    self._emit(mat, p[a:b + 1], np.concatenate([i + (0, 1, w + 1), i + (0, w + 1, w)]), unit(n[a:b + 1]), uv=uv.reshape(-1, 2)); a = b
        self._quads(mat, flat)

    def mesh(self, mat, verts, faces, angle=35):
        """Any closed or open mesh from vertex and face lists, smooth below `angle`. For things you work out yourself."""
        me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
        self._from_mesh(mat, me, np.eye(4), angle); bpy.data.meshes.remove(me)

    def object(self, mat, ob, angle=35):
        """A Blender object with its modifiers applied (booleans, bevels, curves, text). It is not kept in the scene."""
        dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); me = ev.to_mesh()
        self._from_mesh(mat, me, np.array(ob.matrix_world), angle); ev.to_mesh_clear()

    def _from_mesh(self, mat, me, m, angle):
        me.set_sharp_from_angle(angle=radians(angle)); me.calc_loop_triangles()
        get = lambda seq, name, k, t='f4': (lambda a: (seq.foreach_get(name, a), a.reshape(-1, k))[1])(np.empty(len(seq) * k, t))
        co, tri = get(me.vertices, 'co', 3), get(me.loop_triangles, 'loops', 3, 'i4')
        if not len(tri): return
        vi, n = get(me.loops, 'vertex_index', 1, 'i4')[:, 0], get(me.corner_normals, 'vector', 3)
        pi_, face = get(me.loop_triangles, 'polygon_index', 1, 'i4')[:, 0], get(me.polygons, 'normal', 3)
        g = np.zeros((len(vi), 3)); g[tri] = face[pi_][:, None]
        poly = np.zeros(len(vi), int); poly[tri] = pi_[:, None] + 1; T, t = m[:3, :3], m[:3, 3]
        self._emit(mat, co[vi] @ T.T + t, tri, n @ T.T, g=g @ T.T, poly=poly)

    # ------------------------------------------------ solids

    def box(self, mat, x, y, z, bevel=0., skip=''):
        """Box between pairs x=(left, right), y=(front, back), z=(bottom, top). skip='back bottom' drops faces nobody sees:
        front back left right top bottom. bevel cuts the edges and shades them round (lod 0 only)."""
        lo, hi = np.array([x[0], y[0], z[0]], float), np.array([x[1], y[1], z[1]], float)
        if (hi - lo).min() <= 0: raise ValueError(f'box with no size: x={x} y={y} z={z}')
        gone = set(skip.split()); name = (('left', 'right'), ('front', 'back'), ('top', 'bottom')[::-1])
        b = min(bevel, .45 * float((hi - lo).min())) if self.lod == 0 else 0.
        def pt(a, s, sides):    # corner of face (axis a, side s), pulled in where the neighbouring face exists
            p = np.where(sides, hi, lo).astype(float)
            for o in range(3):
                if o != a and name[o][sides[o]] not in gone: p[o] += -b if sides[o] else b
            return p
        q, n = [], []
        for a in range(3):
            for s in (0, 1):
                if name[a][s] in gone: continue
                order = ((0, 0), (1, 0), (1, 1), (0, 1))[::1 if s else -1]; e = np.zeros(3); e[a] = 1 if s else -1
                for i, j in order: sd = [0, 0, 0]; sd[a], sd[(a + 1) % 3], sd[(a + 2) % 3] = s, i, j; q.append(pt(a, s, sd)); n.append(e)
        self._quads(mat, q)
        if not b: return
        q, n, tri = [], [], []
        E = np.eye(3)
        for a, c in ((0, 1), (1, 2), (2, 0)):
            w = 3 - a - c
            for s in (0, 1):
                for t in (0, 1):
                    if name[a][s] in gone or name[c][t] in gone: continue
                    side = lambda k: [{a: s, c: t, w: k}[i] for i in range(3)]
                    na, nc = E[a] * (1 if s else -1), E[c] * (1 if t else -1)
                    f = [pt(a, s, side(0)), pt(a, s, side(1)), pt(c, t, side(1)), pt(c, t, side(0))]; m = [na, na, nc, nc]
                    if np.cross(f[2] - f[0], f[3] - f[1]) @ (na + nc) < 0: f, m = f[::-1], m[::-1]
                    q += f; n += m
        self._quads(mat, q, n)
        for i in range(8):
            s = [i & 1, i >> 1 & 1, i >> 2 & 1]
            if any(name[a][s[a]] in gone for a in range(3)): continue
            t = np.array([pt(a, s[a], s) for a in range(3)]); m = np.diag([1 if v else -1 for v in s]).astype(float)
            if np.cross(t[1] - t[0], t[2] - t[0]) @ m.sum(0) < 0: t, m = t[::-1], m[::-1]
            tri.append((t, m))
        for t, m in tri: self._emit(mat, t, [(0, 1, 2)], m, g=np.tile(unit(m.sum(0)), (3, 1)))

    def prism(self, mat, ring, z, holes=(), skip='bottom', bevel=0., angle=35):
        """Upright solid from a plan outline, z=(bottom, top). bevel rounds the top edge."""
        r = ccw(ring); b = bevel if self.lod == 0 and 'top' not in skip else 0.
        side = lambda q, h: np.column_stack([q, np.full(len(q), h)])
        self.grid(mat, [side(r, z[0]), side(r, z[1] - b)], closed=True, angle=angle)
        top = offset(r, -b) if b else r
        if b:
            lo, hi = side(r, z[1] - b), side(top, z[1]); d = unit(np.roll(r, -1, 0) - r); o = np.column_stack([d[:, 1], -d[:, 0], np.zeros(len(r))]); up = np.tile((0, 0, 1.), (len(r), 1))
            self._quads(mat, np.stack([lo, np.roll(lo, -1, 0), np.roll(hi, -1, 0), hi], 1), np.stack([o, o, up, up], 1))
        for h in holes: self.grid(mat, [side(ccw(h, -1), z[0]), side(ccw(h, -1), z[1])], closed=True, angle=angle)
        if 'top' not in skip: self.floor(mat, top, holes, z[1])
        if 'bottom' not in skip: self.floor(mat, r, holes, z[0], down=True)

    def extrude(self, mat, ring, y, holes=(), skip='back', bevel=0., side=None, angle=35):
        """Solid from a facade ring of (x, z) points between depths y=(front, back): gables, tracery, plaques. `side` is the
        material of the edges."""
        r = ccw(ring); b = bevel if self.lod == 0 else 0.; at = lambda q, d: np.insert(np.asarray(q, float), 1, d, axis=1)
        front = offset(r, -b) if b else r
        if 'front' not in skip: self.plate(mat, front, holes, y[0])
        if 'back' not in skip: self.poly(mat, at(r, y[1])[::-1], [at(ccw(h), y[1]) for h in holes])
        for h, q in [(1, r), *((-1, ccw(h, -1)) for h in holes)]: self.grid(side or mat, [at(q, y[1]), at(q, y[0] + (b if h > 0 else 0))], closed=True, angle=angle, level=True)
        if b:
            lo, hi = at(r, y[0] + b), at(front, y[0]); d = unit(np.roll(r, -1, 0) - r); o = np.column_stack([d[:, 1], np.zeros(len(r)), -d[:, 0]]); f = np.tile((0, -1., 0), (len(r), 1))
            self._quads(mat, np.stack([lo, np.roll(lo, -1, 0), np.roll(hi, -1, 0), hi], 1), np.stack([o, o, f, f], 1))

    def sweep(self, mat, path, profile, z=0., closed=True, caps=True, angle=35):
        """Moulding along a plan path with mitred corners. profile is (out, up) points from the bottom up; out is to the right of
        the path, which is outside for an anticlockwise outline. Path points may carry their own height."""
        p = np.asarray(path, float)
        if closed and p.shape[1] == 2: p = ccw(p)
        m = mitres(p, closed); h = p[:, 2] if p.shape[1] > 2 else 0.
        if self.lod == 0:    # a step in the plan narrower than the moulding is deep makes its corners cross
            e = np.roll(p[:, :2], -1, 0) - p[:, :2]; f = e + (np.roll(m, -1, 0) - m) * max(o for o, _ in profile); bad = np.flatnonzero((e * f).sum(1)[:len(p) - (not closed)] < 0)
            if len(bad): print(f'  {self._label}: a moulding {max(o for o, _ in profile):.2f} m deep crosses itself where the plan steps by {np.hypot(*e[bad[0]]):.2f} m, at x {p[bad[0], 0]:.1f}, y {p[bad[0], 1]:.1f}')
        P = [np.column_stack([p[:, :2] + m * o, np.full(len(p), z + u) + h]) for o, u in profile]
        self.grid(mat, P, closed=closed, angle=angle)
        if caps and not closed: self.poly(mat, [r[0] for r in P]); self.poly(mat, [r[-1] for r in P][::-1])

    def trim(self, mat, path, profile, y=0., closed=False, caps=True, angle=35):
        """Moulding along a path of (x, z) points on the wall: arches, surrounds, raking cornices, tracery. profile is
        (across, proud) points; across is to the right of the path, which is outside for an anticlockwise ring."""
        p = np.asarray(path, float); m = mitres(p, closed)
        P = [np.column_stack([p[:, 0] + m[:, 0] * a, np.full(len(p), y - q), p[:, 1] + m[:, 1] * a]) for a, q in profile]
        self.grid(mat, P, closed=closed, flip=True, angle=angle)
        if caps and not closed: self.poly(mat, [r[0] for r in P][::-1]); self.poly(mat, [r[-1] for r in P])

    def moulding(self, mat, path, z, h, out, kind='cornice', closed=True, caps=True):
        """A stock moulding round an outline: cornice, string, architrave, plinth, coping, gothic (see PROFILES)."""
        if not self.shows(out): return
        near, mid = PROFILES[kind]; prof = self.pick(near, mid, [(0, 0), (1, .3), (1, 1), (0, 1)])
        self.sweep(mat, path, [(a * out, b * h) for a, b in prof], z, closed, caps)

    def lathe(self, mat, profile, x=0., y=0., z=0., n=None, turn=None, arc=(0, 360), angle=35):
        """Turned shape from (radius, height) points, bottom up. Small n makes prisms and pyramids; flats then face the axes."""
        r = [p[0] for p in profile]; n = n or self.round(max(r)); full = abs(arc[1] - arc[0]) >= 360
        t0 = radians((180 / n if n <= 8 else 0) if turn is None else turn)
        t = np.linspace(radians(arc[0]), radians(arc[1]), n + 1)[:n if full else n + 1] + (t0 if full else 0)
        self.grid(mat, [np.column_stack([x + q * np.cos(t), y + q * np.sin(t), np.full(len(t), z + h)]) for q, h in profile], closed=full, angle=angle)

    def loft(self, mat, rings, caps=True, angle=35):
        """Skin over a stack of closed 3D rings with equal point counts, anticlockwise from above, bottom ring first."""
        self.grid(mat, rings, closed=True, angle=angle)
        if caps:
            for r in (np.asarray(rings[0])[::-1], np.asarray(rings[-1])):
                if np.ptp(r, 0).max() > 1e-4: self.poly(mat, r)

    def tube(self, mat, pts, r, n=None, closed=False, caps=True, angle=70):
        """Round bar through 3D points; r is a number or one per point."""
        p = np.asarray(pts, float); r = np.broadcast_to(np.asarray(r, float), len(p)); n = n or max(self.pick(6, 4, 3), min(self.pick(20, 8, 4), self.round(float(r.max()))))
        d = unit(np.diff(np.vstack([p, p[:1]]) if closed else p, axis=0)); t = d.copy() if closed else np.vstack([d, d[-1:]])
        t[1:len(d)] = unit(d[:-1] + d[1:]) if not closed else unit(d[1:] + d[:-1]); t[0] = unit(d[0] + d[-1]) if closed else d[0]
        up = np.eye(3)[np.argmin(np.abs(t[0]))]; rows = []
        for q, a, w in zip(p, t, r):
            s = unit(np.cross(up, a)); up = np.cross(a, s); c = np.arange(n) * 2 * pi / n + pi / n
            rows.append(q + w * (np.cos(c)[:, None] * s + np.sin(c)[:, None] * up))
        if closed: rows.append(rows[0])
        self.grid(mat, np.array(rows), closed=True, angle=angle if n > 4 else 35)
        if caps and not closed: self.poly(mat, rows[0][::-1]); self.poly(mat, rows[-1])

    def ball(self, mat, r, x=0., y=0., z=0., n=None, squash=1.):
        n = n or self.round(r); k = max(2, n // 2)
        self.lathe(mat, [(r * sin(pi * i / k), -r * squash * cos(pi * i / k)) for i in range(k + 1)], x, y, z, n, angle=80)

    def skin(self, mat, f, nu, nv, closed=False, angle=35):
        """Curved surface from f(u, v) -> (x, y, z), u left to right and v bottom to top seen from outside, both 0-1."""
        self.grid(mat, [[f(i / nu, j / nv) for i in range(nu if closed else nu + 1)] for j in range(nv + 1)], closed, angle)

    def text(self, mat, words, x, z, size, proud=.03, y=0., align='CENTER', font=None):
        """Raised lettering on a wall, `size` high, standing on z. lod 0 only."""
        if self.lod: return
        cu = bpy.data.curves.new('t', 'FONT'); cu.body, cu.size, cu.align_x, cu.extrude, cu.resolution_u = words, size * 1.4, align, proud / 2, 2
        if font: cu.font = bpy.data.fonts.load(font)
        ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.update()
        with self._set(M=self.M @ place(x, y - proud / 2, z, tilt=90)): self.object(mat, ob)
        bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)

    # ------------------------------------------------ walls and windows

    def _ring(self, o):
        n = max(self.pick(6 if o.w > .8 else 3, 3 if o.w > 1.2 else 2, 1), ceil(self.round(o.w / 2) / 4))
        return arch(o.w, o.h, o.head, o.rise, n, o.x, o.z, o.cusps if self.lod == 0 else 0)

    def wall(self, mat, size, windows=(), y=0.):
        """A flat wall with openings cut out of it: size is (width, height) from the frame's origin, or an (x, z) ring for gables.
        Each opening gets reveals, a sill, frame, bars and glass with its own random number."""
        ring = [(0, 0), (size[0], 0), size, (0, size[1])] if np.ndim(size[0]) == 0 else size
        cut = [o for o in windows if self.shows(min(o.w, o.h) * 1.4)]
        self.plate(mat, ring, [self._ring(o) for o in cut], y)
        for o in cut: self.window(mat, o, y)

    def window(self, mat, o, y=0.):
        """What sits in one opening, without the wall round it."""
        ring = ccw(self._ring(o)); deep = o.reveal if self.lod < 2 or not o.fill else 0.; extra = o.trim or mat; self._ids += 1; number = self._ids if o.lit is None else -1 - round(o.lit * 1000)
        back = np.insert(ring[::-1], 1, y + deep, axis=1)
        if deep: self.grid(o.jamb or mat, [back, np.insert(ring[::-1], 1, y, axis=1)], closed=True, level=True)
        if o.fill:
            with self.soot(o.sooty): self.plate(o.fill, ring, y=y + deep, win=number if o.fill == 'glass-window' else 0)
        if self.lod == 0:
            if o.frame and o.fill:
                with (self.tint(o.tint) if o.tint else self._set()):
                    w, d = o.bar * 2, min(.05, deep * .5); f = y + deep
                    self.trim(o.frame, ring, [(-w, 0), (-w, d), (0, d)], f, closed=True)
                    top = lambda x: float(np.interp(-x, -ring[2:, 0], ring[2:, 1])) if len(ring) > 4 else o.z + o.h
                    spring = float(ring[2, 1]) if len(ring) > 4 else o.z + o.h
                    q = []
                    for i in range(1, o.bars[0]): c = o.x - o.w / 2 + o.w * i / o.bars[0]; q.append((c - o.bar / 2, c + o.bar / 2, o.z + w * .9, top(c) - w * .6))
                    for i in range(1, o.bars[1]):
                        c = o.z + o.h * i / o.bars[1]
                        if c < spring - .05: q.append((o.x - o.w / 2 + w * .9, o.x + o.w / 2 - w * .9, c - o.bar / 2, c + o.bar / 2))
                    for x0, x1, z0, z1 in q: self.box(o.frame, (x0, x1), (f - d * .8, f), (z0, z1), skip='back top bottom' if z1 - z0 > x1 - x0 else 'back left right')
            if o.sill: self.box(extra, (o.x - o.w / 2 - .06, o.x + o.w / 2 + .06), (y - o.sill, y + min(.03, deep)), (o.z - .1, o.z), bevel=.012, skip='back')
        if o.surround and self.shows(o.surround):
            path = np.vstack([ring[1:], ring[:1]]); prof = PROFILES['architrave-trim'][min(self.lod, 1)]
            self.trim(extra, path, [(a * o.surround, b * o.proud) for a, b in prof], y)
        if o.hood and self.shows(o.hood) and len(ring) > 4:
            path = ring[2:] + mitres(ring[2:], False) * o.surround
            self.trim(extra, path, [(a * o.hood, b * max(o.proud, .08) * 1.3) for a, b in PROFILES['hood'][min(self.lod, 1)]], y)
        if o.keystone and self.lod < 2:
            t = o.z + o.h; h = max(.25, o.surround * 1.35); w = o.keystone / 2
            self.extrude(extra, [(o.x - w * .72, t - .02), (o.x + w * .72, t - .02), (o.x + w, t + h), (o.x - w, t + h)], (y - o.proud * 1.6, y), bevel=.01)

    def facades(self, mat, ring, z, bay, rows, skip=()):
        """Walls round an outline from z[0] to z[1], cut into equal bays about `bay` wide, each with the windows in `rows` (their x is
        measured from the bay's centre). Walls narrower than 0.7 of a bay, and edge numbers in `skip`, stay blank."""
        for i, w in self.edges(ring):
            n = 0 if i in skip or w < .7 * bay else max(1, round(w / bay))
            if not n: self.wall(mat, [(0, z[0]), (w, z[0]), (w, z[1]), (0, z[1])]); continue
            b = w / n
            with self.piece() as p: self.wall(mat, [(-b / 2, z[0]), (b / 2, z[0]), (b / 2, z[1]), (-b / 2, z[1])], rows)
            self.stamp(p, [(b * (j + .5),) for j in range(n)])

    def curtain(self, corners, across, floors, glass='glass-curtain', metal='aluminium', mullion=(.06, .14), transom=(.1, .06), spandrel=0., solid=None):
        """Glass wall between four 3D corners (bottom left, bottom right, top right, top left as seen from outside; it may taper or
        lean): one sheet of glass, `across` panes and `floors` storeys, mullions and transoms as (width, depth) fins, and a band
        `spandrel` metres high of `solid` at each floor."""
        a, b, c, d = (np.asarray(q, float) for q in corners); n = unit(np.cross(c - a, d - b))
        at = lambda u, v: (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
        self.quad(glass, a, b, c, d); high = float(np.linalg.norm(d - a))
        if spandrel and solid and self.lod < 2:
            s = spandrel / high; o = n * max(.02, self.air)
            self._quads(solid, [[at(0, j / floors) + o, at(1, j / floors) + o, at(1, j / floors + s) + o, at(0, j / floors + s) + o] for j in range(floors)])
        def fins(lines, w, deep):
            q = []
            for p0, p1 in lines:
                s = unit(np.cross(n, p1 - p0)) * w / 2; o = n * deep
                q += [[p0 - s + o, p0 + s + o, p1 + s + o, p1 - s + o], [p0 - s, p0 - s + o, p1 - s + o, p1 - s], [p0 + s + o, p0 + s, p1 + s, p1 + s + o]]
            q = np.array(q); bad = np.einsum('ij,j->i', np.cross(q[::3, 2] - q[::3, 0], q[::3, 3] - q[::3, 1]), n) < 0
            q[np.repeat(bad, 3)] = q[np.repeat(bad, 3)][:, ::-1]; self._quads(metal, q)
        if self.lod == 2: return
        every = self.pick(1, max(1, round(across / 16)), 1)
        if mullion: fins([(at(i / across, 0), at(i / across, 1)) for i in range(0, across + 1, every)], mullion[0] * every ** .5, mullion[1])
        if transom: fins([(at(0, j / floors), at(1, j / floors)) for j in range(0, floors + 1, self.pick(1, max(1, round(floors / 24)), 1))], *transom)

    # ------------------------------------------------ classical parts

    def column(self, mat, h, r, x=0., y=0., z=0., order='doric', flutes=0, base=True, square=False, half=False):
        """A whole column of height h and foot radius r: order doric, ionic, corinthian or plain. half=True for one engaged in a
        wall behind it; square=True for a pier or pilaster. Real proportions: h is 14 r (doric), 18 r (ionic), 20 r (corinthian)."""
        cap = {'doric': 1.0, 'ionic': .9, 'corinthian': 2.3, 'plain': .5}[order] * r; foot = r if base else 0.; top = r * .84
        n = 4 if square else self.pick(max(12, self.round(r)), 8, 4); arc = (180, 360) if half and not square else (0, 360)
        k = sqrt(2) if square else 1.; turn = 45 if square else 0
        with self.at(x, y, z):
            if self.lod == 2: self.lathe(mat, [(r * k, 0), (top * k, h - cap), (r * 1.2 * k, h), (0, h)], n=4, turn=45); return
            if base:
                if self.lod == 0:
                    self.box(mat, (-1.38 * r, 1.38 * r), (-1.38 * r, 1.38 * r), (0, .34 * r), bevel=.012, skip='bottom')
                    ring = [(1.34, .34), (1.4, .42), (1.4, .54), (1.3, .62), (1.16, .66), (1.12, .74), (1.17, .8), (1.22, .86), (1.2, .93), (1.05, .97), (1.0, 1.0)]
                    self.lathe(mat, [(a * r * k, b * r) for a, b in ring], n=n, turn=turn, arc=arc)
                else: self.lathe(mat, [(1.38 * r * k, 0), (1.38 * r * k, .5 * r), (r * k, r)], n=n, turn=turn, arc=arc)
            rows = [(foot + (h - cap - foot) * t, r - (r - top) * max(0, (t - .3) / .7) ** 1.6) for t in self.pick((0, .33, .62, .84, 1), (0, 1), (0, 1))]
            if flutes and self.lod == 0 and not square:
                m = flutes * 3; t = np.arange(m + 1) * 2 * pi / m; t = t[t <= pi + 1e-6] + pi if half else t[:-1]
                dip = np.where(np.arange(len(t)) % 3 == 0, 0, .075)
                self.grid(mat, [np.column_stack([q * (1 - dip) * np.cos(t), q * (1 - dip) * np.sin(t), np.full(len(t), a)]) for a, q in rows], closed=not half, angle=22)
            else: self.lathe(mat, [(q * k, a) for a, q in rows], n=n, turn=turn, arc=arc)
            with self.at(z=h - cap): self._capital(mat, order, top, cap, n, square, arc, k, turn)

    def giant(self, mat, h, r, x=0., y=0., z=0., order='ionic', flutes=0, half=False, base=True):
        """A column for long colonnades, a third of the triangles of `column`: ionic has plain scrolls, corinthian a bell with two rings of
        leaves. That is all you see from a road."""
        c = .95 if order == 'ionic' else 2.2
        with self.at(x, y, z):
            self.column(mat, h - (c - .05) * r, r, order='plain', flutes=self.pick(flutes, 0, 0), half=half, base=base)
            if self.lod == 2: return
            t = r * .84; b = h - c * r
            if order == 'ionic':
                if self.lod: self.box(mat, (-r * 1.5, r * 1.5), (-r * 1.05, r * 1.05), (b, h - .05), skip='top'); return
                with self.at(z=b):
                    for s in (-1, 1): self.extrude(mat, circle(t * .62, 12, s * t * 1.08, t * .42), (-t * 1.16, t * 1.16), skip='')
                    self.box(mat, (-t * 1.05, t * 1.05), (-t * 1.1, t * 1.1), (t * .45, t * .98), skip='left right'); self.box(mat, (-t * 1.35, t * 1.35), (-t * 1.25, t * 1.25), (t * .95, .95 * r))
                    for s in (-1, 1):
                        for f in (0, 180):
                            with self.at(yaw=f): self.trim(mat, circle(t * .4, 10, s * t * 1.08, t * .42), [(0, 0), (0, .05), (.09, .05), (.09, 0)], -t * 1.16, closed=True, caps=False)
            else:
                g = c * r
                with self.at(z=b):
                    self.lathe(mat, [(t, 0), (t * 1.02, g * .5), (t * 1.35, g * .84)], n=self.pick(10, 5, 4)); self.box(mat, (-t * 1.42, t * 1.42), (-t * 1.42, t * 1.42), (g * .86, g), bevel=.02)
                    if self.lod: return
                    with self.piece() as p: self.mesh(mat, [(-.3 * t, -t, 0), (.3 * t, -t, 0), (.3 * t, -t * 1.2, .3 * g), (-.3 * t, -t * 1.2, .3 * g), (0, -t * 1.55, .36 * g), (0, -t * 1.05, .4 * g)], [(0, 1, 2, 3), (3, 2, 4), (2, 5, 4), (5, 3, 4)], angle=60)
                    self.stamp(p, [(0, 0, g * .02, a * 45) for a in range(8)] + [(0, 0, g * .34, a * 45 + 22.5) for a in range(8)])

    def _capital(self, mat, order, r, h, n, square, arc, k, turn):
        if self.lod == 1 or order == 'plain':
            self.lathe(mat, [(r * k, 0), (r * 1.08 * k, h * .1), (r * 1.3 * k, h * .72)], n=n, turn=turn, arc=arc); self.box(mat, (-r * 1.36, r * 1.36), (-r * 1.36, r * 1.36), (h * .72, h), skip='back' if arc[0] else ''); return
        if order == 'doric':
            self.lathe(mat, [(r * a * k, h * b) for a, b in ((1, 0), (1, .1), (1.07, .12), (1.07, .18), (1, .2), (1, .42), (1.06, .44), (1.06, .5), (1.2, .58), (1.32, .68), (1.36, .74))], n=n, turn=turn, arc=arc)
            self.box(mat, (-r * 1.45, r * 1.45), (-r * 1.45, r * 1.45), (h * .72, h), bevel=.012)
        elif order == 'ionic':
            self.lathe(mat, [(r * k, 0), (r * 1.05 * k, h * .1), (r * 1.05 * k, h * .18), (r * 1.22 * k, h * .4), (r * 1.22 * k, h * .5)], n=n, turn=turn, arc=arc)
            v = r * .62
            for s in (-1, 1):
                c = [(s * r * 1.02 + v * cos(t), h * .86 - v + v * sin(t)) for t in np.arange(16) * 2 * pi / 16]
                self.extrude(mat, c, (-r * 1.12, r * 1.12), skip='')
                for f in (-1, 1):
                    with self.at(y=0, yaw=0 if f < 0 else 180):
                        spiral = [(f * -1 * s * r * 1.02 + v * q * cos(a * -s * -f), h * .86 - v + v * q * sin(a * -s * -f)) for q, a in zip(np.linspace(.94, .22, 22), np.linspace(pi / 2, pi / 2 + 4.2 * pi, 22))]
                        self.trim(mat, spiral, [(-v * .07, 0), (-v * .05, v * .09), (v * .05, v * .09), (v * .07, 0)], -r * 1.12, caps=False)
            self.box(mat, (-r * 1.02, r * 1.02), (-r * 1.08, r * 1.08), (h * .5, h * .86), skip='left right')
            self.box(mat, (-r * 1.3, r * 1.3), (-r * 1.2, r * 1.2), (h * .86, h), bevel=.01)
        else:
            self.lathe(mat, [(r * k, 0), (r * 1.07 * k, h * .02), (r * 1.07 * k, h * .05), (r * .98 * k, h * .07), (r * 1.0 * k, h * .5), (r * 1.18 * k, h * .8), (r * 1.3 * k, h * .86)], n=n, turn=turn, arc=arc)
            def leaf(w, tall, lean):    # a spine that rises, leans out and curls over
                rows = []
                for t in np.linspace(0, 1, 6):
                    o = r * (1.03 + lean * t ** 2.4); up = tall * (sin(t * 2.15) / sin(2.15 * .73)); half = w * (1 - t ** 3 * .75)
                    rows.append([(-half, -o + .02 * r, up), (-half * .5, -o - .05 * r, up), (0, -o - .1 * r, up + .02 * tall), (half * .5, -o - .05 * r, up), (half, -o + .02 * r, up)])
                self.grid(mat, rows, angle=60); self.grid(mat, [[(x, y + .03 * r, z) for x, y, z in q] for q in rows], angle=60, flip=True)
            for tall, lean, half_turn, w in ((h * .36, .34, 0, .3), (h * .64, .44, 22.5, .3)):
                with self.piece() as p: leaf(r * w, tall, lean)
                self.stamp(p, [(0, 0, h * .05, a * 45 + half_turn) for a in range(8) if not arc[0] or abs(((a * 45 + half_turn + 180) % 360) - 180) <= 90])
            with self.piece() as p:
                curl = [(0, -r * (1.0 + .62 * t + .11 * cos(t * 9) * (t > .55)), h * (.5 + .42 * t - (.09 * sin((t - .55) * 9) if t > .55 else 0))) for t in np.linspace(0, 1, 9)]
                self.tube(mat, curl, [r * .1] * 5 + [r * .11, r * .1, r * .09, r * .07], n=5)
            self.stamp(p, [(0, 0, 0, a) for a in (45, 135, 225, 315) if not arc[0] or a in (45, 315)])
            t = np.linspace(-1, 1, 7); q = r * 1.5; edge = [(q * s, -q * (1 - .2 * (1 - s * s))) for s in t]
            ring = [(x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)) for a in (0, pi / 2, pi, 3 * pi / 2) for x, y in edge[:-1]]
            self.prism(mat, ring, (h * .88, h), skip='', bevel=.01)

    def entablature(self, mat, path, z, h, out, closed=True, dentils=True):
        """Architrave, frieze and cornice in one: h high, cornice projecting `out`. Returns the height of its top."""
        self.moulding(mat, path, z, h * .3, out * .14, 'architrave', closed)
        self.sweep(mat, path, [(out * .05, 0), (out * .05, h * .32)], z + h * .3, closed, caps=False)
        self.moulding(mat, path, z + h * .62, h * .38, out, 'cornice', closed)
        if dentils and self.lod == 0:
            w = max(.05, h * .055); r = offset(path, out * .05) if closed else np.asarray(path, float)
            with self.piece() as p: self.box(mat, (-w / 2, w / 2), (-out * .3, 0), (0, h * .078), skip='back top')
            self.stamp(p, self.along(r, w * 1.7, closed, z + h * .68))
        return z + h

    def balustrade(self, mat, path, z, h=1., closed=True, pier=3., spacing=.3, w=.34):
        """Stone balusters between piers on a plinth, with a rail. Centred on the path, seen from both sides."""
        r = ccw(path) if closed else np.asarray(path, float)[:, :2]; slab = lambda a, b, t: [(-t / 2, a), (t / 2, a), (t / 2, b), (-t / 2, b), (-t / 2, a)]
        if self.lod == 2: self.sweep(mat, r, slab(0, h, w * .7), z, closed); return
        self.sweep(mat, r, slab(0, h * .16, w), z, closed)
        self.sweep(mat, r, slab(h * .84, h, w) if self.lod else [(-w * .36, h * .82), (w * .36, h * .82), (w / 2, h * .87), (w / 2, h * .95), (w * .4, h), (-w * .4, h), (-w / 2, h * .95), (-w / 2, h * .87), (-w * .36, h * .82)], z, closed)
        with self.piece() as p: self.box(mat, (-w * .56, w * .56), (-w * .56, w * .56), (0, h * 1.02), bevel=.015, skip='bottom')
        self.stamp(p, self.along(r, pier, closed, z, ends=True))
        if self.lod == 1:
            with self.soot(.62): self.sweep(mat, r, slab(h * .16, h * .84, w * .25), z, closed, caps=False)
            return
        s = h * .68; prof = [(.2, 0), (.24, .04), (.24, .09), (.13, .14), (.19, .26), (.25, .38), (.22, .5), (.12, .72), (.11, .84), (.2, .9), (.2, 1)]
        with self.piece() as p: self.lathe(mat, [(a * w, b * s) for a, b in prof], z=h * .16, n=8, turn=0, angle=50)
        gaps = []
        for i in range(len(r) if closed else len(r) - 1):
            a, b = r[i], r[(i + 1) % len(r)]; L = float(np.hypot(*(b - a))); m = max(1, round(L / pier)); g = L / m; c = max(1, int((g - w) / spacing)); f = wall_frame(a, b, z)
            gaps += [f @ place(g * j + w * .56 + (g - w * 1.12) * (q + .5) / c) for j in range(m) for q in range(c)]
        self.stamp(p, gaps)

    def railing(self, mat, path, z, h=1.1, closed=False, spacing=.13, bar=.018, spikes=True):
        """Iron railings: bars with points, two rails and stouter standards. Only the rails survive at lod 1."""
        if self.lod == 2: return
        r = ccw(path) if closed else np.asarray(path, float)[:, :2]; t = bar * 1.6
        for a in (.1, .86): self.sweep(mat, r, [(-t / 2, 0), (t / 2, 0), (t / 2, t), (-t / 2, t), (-t / 2, 0)], z + h * a, closed)
        if self.lod: return
        s = bar / 2
        with self.piece() as p:
            self.lathe(mat, [(s * 1.4, 0), (s * 1.4, h * .93), *([(s * 2.6, h * .94), (0, h * 1.03)] if spikes else [(0, h * .93)])], n=4)
        self.stamp(p, self.along(r, spacing, closed, z))
        with self.piece() as p: self.lathe(mat, [(s * 3, 0), (s * 3, h), (s * 4, h * 1.01), (0, h * 1.12)], n=4)
        self.stamp(p, self.along(r, 2.4, closed, z, ends=True))

    def pediment(self, mat, w, rise, z, out, h, y=0., deep=.25):
        """Triangular gable w wide standing on z, with a raking cornice h high that sticks out `out`. The wall inside is recessed."""
        ring = [(-w / 2, z), (w / 2, z), (0, z + rise)]; self.plate(mat, ring, y=y + (deep if self.lod < 2 else 0))
        near, mid = PROFILES['cornice']; prof = self.pick(near, mid, mid[:1] + mid[-4:])
        self.trim(mat, [(w / 2 + out * .6, z), (0, z + rise + out * .6 * rise * 2 / w), (-w / 2 - out * .6, z)], [(-h + b * h, a * out - deep * (i == 0)) for i, (a, b) in enumerate(prof)], y)

    # ------------------------------------------------ Gothic parts

    def crockets(self, mat, a, b, spacing, size, out):
        """Leaf bumps up a sloping edge from 3D point a to b; `out` is the plan direction they point to."""
        if not self.shows(size * 1.2) or self.lod == 2: return
        a, b = np.asarray(a, float), np.asarray(b, float); L = float(np.linalg.norm(b - a)); n = max(1, int(L / spacing)); yaw = degrees(atan2(out[0], -out[1]))
        with self.piece() as p:
            if self.lod == 0: self.mesh(mat, [(-.3, 0, -.25), (.3, 0, -.25), (.3, 0, .35), (-.3, 0, .35), (-.42, -.62, .1), (.42, -.62, .1), (.3, -.85, .5), (-.3, -.85, .5), (0, -1.05, .18), (0, -.4, .62)],
                                    [(0, 1, 5, 4), (4, 5, 8), (5, 6, 8), (7, 4, 8), (6, 7, 8), (1, 2, 9, 6, 5), (3, 0, 4, 7, 9), (2, 3, 9), (6, 9, 7)], angle=60)
            else: self.mesh(mat, [(-.4, 0, -.3), (.4, 0, -.3), (0, 0, .5), (0, -1, .25)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)])
        self.stamp(p, [(*(a + (b - a) * (i + .5) / n), yaw, size) for i in range(n)])

    def spire(self, mat, r, h, x=0., y=0., z=0., sides=8, curve=0., crockets=None, spacing=.6, size=.16, tip=0., foot=0.):
        """Pointed roof with flat sides r from the centre. curve > 0 sweeps it out at the foot; crockets names their material."""
        k = 1 / cos(pi / sides); m = self.pick(7, 4, 2) if curve else 1
        prof = [((tip + (r - tip) * ((1 - t) * (1 - curve) + curve * (1 - t) ** 2)) * k, z + foot + h * t) for t in np.linspace(0, 1, m + 1)]
        self.lathe(mat, ([(r * k, z)] if foot else []) + prof, x, y, n=sides, angle=18)
        if crockets:
            for i in range(sides):
                a = 2 * pi * (i + .5) / sides; d = (cos(a), sin(a))
                for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
                    if r1 > size * .5 or m == 1: self.crockets(crockets, (x + d[0] * r0, y + d[1] * r0, z0), (x + d[0] * r1, y + d[1] * r1, z1), spacing, size, d)

    def pinnacle(self, mat, w, h, x=0., y=0., z=0., gilt=None):
        """Square shaft with little gables, a crocketed spirelet and a finial: w wide, h high in all."""
        if not self.shows(w * 1.3): return
        s = h * .42
        with self.at(x, y, z):
            if self.lod == 2: self.lathe(mat, [(w * .7, 0), (w * .7, s), (0, h)], n=4); return
            self.box(mat, (-w / 2, w / 2), (-w / 2, w / 2), (0, s), bevel=.02, skip='bottom top' if self.lod == 0 else 'bottom')
            if self.lod == 0:
                with self.piece() as p:
                    g = w * .56; self.extrude(mat, [(-g, s - g * .5), (g, s - g * .5), (0, s + g * 1.1)], (-w * .57, 0), skip='back')
                    self.trim(mat, [(-w * .2, s * .12), (w * .2, s * .12), (w * .2, s * .66), (0, s * .8), (-w * .2, s * .66)], [(0, 0), (.02, .03), (.06, .03), (.06, 0)], -w / 2, closed=True)
                self.stamp(p, [(0, 0, 0, a) for a in (0, 90, 180, 270)])
            self.spire(mat, w * .42, h * .5, z=s, sides=4, crockets=mat, spacing=h * .1, size=w * .3, tip=w * .05)
            self.lathe(gilt or mat, [(0, h * .9), (w * .1, h * .905), (w * .2, h * .935), (w * .08, h * .96), (w * .1, h * .975), (0, h)], n=self.pick(8, 4, 4))

    # ------------------------------------------------ roofs

    def roof(self, ring, z, slopes, top=None, gables=(), gable='brick-stock', rolls=None, roll=.07):
        """Roof over any simple outline (no courtyards). slopes is [(material, how far in or None for all the way, pitch in degrees)]:
        [('slate', None, 38)] is a hipped roof, [('slate', 1.1, 72), ('lead', None, 12)] a mansard, [('slate', 2, 50)] with
        top='lead' stops at a flat. Edge numbers in `gables` stay upright. rolls names the material of ridge and hip rolls.
        Returns the height of the highest point."""
        r = ccw(ring); stops, rises, h = [], [0.], 0.
        reach = float(np.hypot(*np.ptp(r, 0)))
        for m, run, pitch in slopes: run = reach if run is None else run; stops.append((stops[-1] if stops else 0.) + run); h += run * tan(radians(pitch)); rises.append(h)
        at = lambda t: z + float(np.interp(t, [0, *stops], rises)); pieces, lines, rest = shrink(r, stops, set(gables)); peak = z
        by = {}
        for e, t0, a0, b0, t1, a1, b1 in pieces:
            i = min(len(slopes) - 1, int(np.searchsorted(stops, (t0 + t1) / 2))); m = gable if e in gables else slopes[i][0]
            by.setdefault(m, []).append([(*a0, at(t0)), (*b0, at(t0)), (*b1, at(t1)), (*a1, at(t1))]); peak = max(peak, at(t1))
        for m, q in by.items(): self._roof_faces(m, q)
        if top:
            for loop in rest: self.floor(top, loop, z=at(stops[-1]))
        if rolls and self.lod == 0:
            for (p, s), (q, t) in lines:
                if hypot(p[0] - q[0], p[1] - q[1]) > .05: self.tube(rolls, [(*p, at(s)), (*q, at(t))], roll, n=6)
        return peak

    def _roof_faces(self, mat, q):
        for f in q:
            f = np.array(f); keep = [i for i in range(4) if np.linalg.norm(f[i] - f[i - 1]) > 1e-4]
            if len(keep) > 2: self.poly(mat, f[keep])

    def dormer(self, wall, roof, w, h, deep, x=0., y=0., z=0., win=None, kind='gable'):
        """Window standing out of a roof slope: front at y, running back `deep` metres into it. kind: gable, flat, round."""
        t = w * .5 if kind == 'gable' else w * .28 if kind == 'round' else 0.
        with self.at(x, y, z):
            top = {'gable': [(w / 2, h), (0, h + t), (-w / 2, h)], 'flat': [(w / 2, h), (-w / 2, h)]}.get(kind) or [(px, h + pz) for px, pz in head_curve(w, 'segment', t, self.pick(5, 2, 1))[0]]
            o = win or Window(0, h * .12, w * .72, h * .8, reveal=.06, bars=(2, 2))
            self.wall(wall, [(-w / 2, 0), (w / 2, 0), *top], [o])
            for s in (-1, 1): self.quad(wall, *[(s * w / 2, a, b) for a, b in ((0, 0), (deep, 0), (deep, h), (0, h))][::s])
            e = .08; path = [(top[0][0] + e, top[0][1]), *top[1:-1], (top[-1][0] - e, top[-1][1])]
            self.trim(roof, path, [(0, -deep), (0, .1), (.06, .1), (.06, -deep)])

    def chimney(self, mat, w, d, h, x=0., y=0., z=0., pots=4):
        """Stack with an oversailing cap and clay pots in a row."""
        with self.at(x, y, z):
            self.box(mat, (-w / 2, w / 2), (-d / 2, d / 2), (0, h * .86), skip='bottom top'); self.box(mat, (-w / 2 - .06, w / 2 + .06), (-d / 2 - .06, d / 2 + .06), (h * .86, h), bevel=.02)
            if self.lod == 0:
                with self.piece() as p: self.lathe('terracotta', [(.13, 0), (.15, .06), (.11, .1), (.1, .5), (.13, .54), (.12, .6), (.08, .6), (.08, .3)], n=8, turn=0)
                self.stamp(p, [(w * ((i + .5) / pots - .5), 0, h) for i in range(pots)])

    def dome(self, mat, r, h=None, x=0., y=0., z=0., ribs=0, rib=(.22, .09), rib_mat=None, start=0., stop=90.):
        """Dome of radius r and height h between two angles of elevation, with raised ribs."""
        h = h or r; m = self.pick(14, 7, 4); a = np.radians(np.linspace(start, stop, m + 1)); prof = [(r * cos(t), h * sin(t)) for t in a]
        self.lathe(mat, prof, x, y, z)
        if ribs and self.lod < 2:
            w, o = rib; q = [(p[0] + o * cos(t), p[1] + o * sin(t)) for p, t in zip(prof, a)]
            with self.piece() as p: self.grid(rib_mat or mat, [[(-w / 2, -i[0], i[1]), (-w / 2, -j[0], j[1]), (w / 2, -j[0], j[1]), (w / 2, -i[0], i[1])] for i, j in zip(prof, q)][::1], angle=50)
            self.stamp(p, [(x, y, z, 360 * i / ribs) for i in range(ribs)])

    def steps(self, mat, w, n, x=0., y=0., z=0., rise=.15, going=.32):
        """n steps rising into the wall, the top one level with z, spreading towards the street."""
        for i in range(n): self.box(mat, (x - w / 2, x + w / 2), (y - going * (n - i), y - going * (n - i - 1)), (z - rise * n - 1.5, z - rise * (n - i - 1)), bevel=.012, skip='back bottom')

    # ------------------------------------------------ clocks

    def numeral(self, mat, text, size, proud=.03, y=0., weight=.17):
        """Roman numeral centred on the origin, `size` high: strokes with serifs."""
        proud = max(proud, self.air)
        glyph = {'I': .3, 'V': .74, 'X': .74}; w = sum(glyph[c] for c in text) * size; x = -w / 2; t = size * weight; s = size / 2
        for c in text:
            g = glyph[c] * size; m = x + g / 2; x += g
            bars = {'I': [(0, 0, t)], 'V': [(-g * .3, 0, t), (g * .3, 0, t * .5)], 'X': [(-g * .3, g * .3, t), (g * .3, -g * .3, t * .5)]}[c]
            for a, b, wide in bars:
                l0, r0, r1, l1 = m + b - wide / 2, m + b + wide / 2, m + a + wide / 2, m + a - wide / 2; f = y - proud
                self._quads(mat, [[(l0, f, -s), (r0, f, -s), (r1, f, s), (l1, f, s)], [(l0, y, -s), (l0, f, -s), (l1, f, s), (l1, y, s)], [(r0, f, -s), (r0, y, -s), (r1, y, s), (r1, f, s)]])
            if self.lod == 0:
                for z in (-s, s - size * .07): self.box(mat, (m - g * .48, m + g * .48), (y - proud - .004, y), (z, z + size * .07), skip='back left right')

    def hands(self, name, hour, minute, mat='iron-black', y=0., gap=.12, style='plain'):
        """Hour and minute hands on the origin, as moving parts `hour-<name>` and `minute-<name>`. `hour`, `minute` are lengths."""
        for kind, L, w, d in (('hour', hour, hour * .13, gap), ('minute', minute, minute * .055, gap * 2)):
            with self.at(y=y - d), self.node(f'{kind}-{name}', f'clock-{kind}'):
                tail = L * .22
                ring = [(-w * .55, -tail), (w * .55, -tail), (w * .5, 0), (w * .3, L * .9), (0, L), (-w * .3, L * .9), (-w * .5, 0)] if style == 'plain' else style(kind, L)
                self.extrude(mat, ring, (-gap * .22, gap * .22), skip='' if self.lod == 0 else 'back', bevel=.012)
                if self.lod == 0: self.extrude(mat, circle(w * .62, 16), (-gap * .4, gap * .3), skip='', bevel=.01)

    # ------------------------------------------------ finishing

    def finish(self, near=None):
        """Join by material, map, shade. `near` is the finished lod 0, which hands its soot and window numbers on."""
        out = {}
        for name, chunks in self.parts.items():
            if not chunks: continue
            base, count = 0, []
            for c in chunks: count.append(base); base += len(c['p'])
            j = {q: np.concatenate([c[q] for c in chunks]) for q in ('p', 'n', 'g', 'a', 'uv', 'c', 'win', 'poly', 'fix')}
            j['f'] = np.concatenate([c['f'] + b for c, b in zip(chunks, count)])
            j['mat'] = np.concatenate([np.full(len(c['f']), c['mat'], object) for c in chunks]); j['label'] = np.concatenate([np.full(len(c['f']), c['label'], object) for c in chunks])
            flat = np.abs(j['g']).sum(1) > 0
            u, v = (j['p'] * j['a']).sum(1), (j['p'] * np.cross(j['g'], j['a'])).sum(1); j['uv'][flat] = np.column_stack([u, v])[flat]
            out[name] = j
        body = out.get('') or sys.exit('build(k) drew nothing')
        self._lit(body)
        for name, j in out.items():
            glass = np.zeros(len(j['p']), bool); glass[j['f'][j['mat'] == 'glass-window']] = True
            exact = j['c'][:, 3].copy()
            if near is None or name: j['c'][:, 3] *= self._occlusion(j, body if name == '' else None)
            if near is None: ids = j['win'][glass]; j['c'][glass, 0] = np.where(ids < 0, (-1 - ids) / 1000, np.modf(np.sin(ids * 127.1 + 11.7) * 43758.5453)[0] % 1); j['c'][glass, 1:3] = 1
            elif not name: self._inherit(j, near[''], glass)
            j['c'][j['fix'], 3] = exact[j['fix']]
            glow = np.zeros(len(j['p']), bool); glow[j['f'][np.isin(j['mat'], ('clock-face', 'screen'))]] = True; j['c'][glow, 3] = 1    # these light themselves
        return out

    def _lit(self, j):
        """The game works floodlight out at the corners of the triangles, so a big flat wall would stay dark in the middle: cut the
        faces a flood reaches into pieces."""
        lights = sorted(self.lights, key=lambda l: -l['lm'])[:32]; most = self.pick(2.6, 5., 30.)
        if not lights: return
        at, way, power = (np.array([l[q] for l in lights], float) for q in ('p', 'd', 'lm'))
        for _ in range(7):
            f = j['f']; e = np.sort(np.concatenate([f[:, (0, 1)], f[:, (1, 2)], f[:, (2, 0)]]), 1); keys, back = np.unique(e, axis=0, return_inverse=True); back = back.reshape(3, -1).T
            a, b = j['p'][keys[:, 0]], j['p'][keys[:, 1]]; q = j['p'][f]; g = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); size = np.linalg.norm(g, axis=1) / 2
            big = np.flatnonzero(size > most * most * .2); n = unit(g[big]); reach = np.zeros(len(big), bool)    # big faces with light falling on some part of their front
            for w in ((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4), (8, 1, 8), (8, 8, 1), (1, 8, 8), (1, 0, 0), (0, 1, 0), (0, 0, 1)):
                d = np.einsum('c,tcx->tx', np.array(w) / sum(w), q[big])[:, None] - at; r2 = (d * d).sum(2) + .001; cone = (d * way).sum(2) / np.sqrt(r2)
                reach |= ((cone > .82) & (power / 1650 / (1 + r2 * .03) * -np.einsum('tlx,tx->tl', d, n) / np.sqrt(r2) > .04)).any(1)
            cut = np.zeros(len(keys), bool); cut[back[big[reach]]] = True; cut &= np.linalg.norm(b - a, axis=1) > most
            if not cut.any(): return
            new = np.full(len(keys), -1); new[cut] = len(j['p']) + np.arange(cut.sum()); one, two = keys[cut].T
            for q in ('p', 'n', 'g', 'a', 'uv', 'c'): j[q] = np.concatenate([j[q], (j[q][one] + j[q][two]) / 2])
            for q in ('win', 'poly', 'fix'): j[q] = np.concatenate([j[q], j[q][one]])
            m = new[back]; n = (m >= 0).sum(1); tri, src = [f[n == 0]], [np.flatnonzero(n == 0)]
            def add(rows, *tris):
                for t in tris: tri.append(np.column_stack(t)); src.append(rows)
            for i in range(3):    # turn each face so that its cut edges come first
                k, l = (i + 1) % 3, (i + 2) % 3
                r = np.flatnonzero((n == 1) & (m[:, i] >= 0)); A, B, C, M = f[r, i], f[r, k], f[r, l], m[r, i]; add(r, (A, M, C), (M, B, C))
                r = np.flatnonzero((n == 2) & (m[:, l] < 0)); A, B, C, M, N = f[r, i], f[r, k], f[r, l], m[r, i], m[r, k]; add(r, (M, B, N), (A, M, N), (A, N, C))
            r = np.flatnonzero(n == 3); A, B, C = f[r].T; M, N, O = m[r].T; add(r, (A, M, O), (M, B, N), (O, N, C), (M, N, O))
            src = np.concatenate(src); j['f'] = np.concatenate(tri); j['mat'], j['label'] = j['mat'][src], j['label'][src]

    def _corners(self, j, inset):
        """A point a little inside the faces that meet at each vertex: a corner on its own is always in some shadow."""
        c = j['p'][j['f']].mean(1); s, k = np.zeros_like(j['p']), np.zeros(len(j['p']))
        for i in range(3): np.add.at(s, j['f'][:, i], c); np.add.at(k, j['f'][:, i], 1)
        return j['p'] + (s / np.maximum(1, k)[:, None] - j['p']) * inset

    def _openness(self, at, n):
        """Share of the sky each point can see, near things counting most. Points 6 cm apart facing the same way share one answer.
        Cycles bakes it: every point becomes a millimetre triangle, which is ten times quicker than casting rays from Python."""
        first, same = same_rows(np.column_stack([np.round(at / .06), np.round(n * 3)]).astype('i4')); at, n, m = at[first], n[first], len(first)
        s = unit(np.cross(np.where(np.abs(n[:, 2:]) < .9, (0, 0, 1.), (1., 0, 0)), n)); t = np.cross(n, s)
        ob = as_object('ask', (at[:, None] + .001 * np.stack([s, -.5 * s + .866 * t, -.5 * s - .866 * t], 1)).reshape(-1, 3), np.arange(3 * m).reshape(-1, 3))
        layer = ob.data.color_attributes.new('open', 'FLOAT_COLOR', 'CORNER'); ob.data.color_attributes.active_color = layer; scene = bpy.context.scene; out = np.zeros(m)
        for o in scene.objects: o.select_set(o is ob)
        bpy.context.view_layer.objects.active = ob
        for reach, share in ((.55, .4), (2.4, .6)):
            scene.world.light_settings.distance = reach; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
            c = np.empty(m * 12, 'f4'); layer.data.foreach_get('color', c); out += share * c.reshape(m, 3, 4)[:, :, 0].mean(1)
        me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
        return out[same]

    def _occlusion(self, j, body):
        if body is None or DRAFT: return np.full(len(j['p']), .95)
        p = np.vstack([body['p'], [(-900, -900, -.02), (900, -900, -.02), (900, 900, -.02), (-900, 900, -.02)]]); b = len(p) - 4; scene = bpy.context.scene
        scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 8; scene.cycles.use_denoising = False; scene.world = scene.world or bpy.data.worlds.new('sky')
        solid = as_object('solid', p, np.vstack([body['f'], [(b, b + 1, b + 2), (b, b + 2, b + 3)]]))
        open_ = self._openness(self._corners(j, .22) + j['n'] * .015, j['n'])
        # Corners say little about a big triangle: ask at four points inside it instead, and give a big flat face one even tone.
        t = j['p'][j['f']]; g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); size = np.linalg.norm(g, axis=1) / 2; big = np.flatnonzero(size > .5)
        if len(big):
            w = np.array([(1 / 3,) * 3, (.62, .19, .19), (.19, .62, .19), (.19, .19, .62)]); q = np.einsum('sc,tcx->tsx', w, t[big]).reshape(-1, 3); n = np.repeat(unit(g[big]), 4, 0)
            o = self._openness(q + n * .015, n).reshape(-1, 4); seen = size.copy(); seen[big] *= o.mean(1) + .001; tone = np.zeros(len(size)); tone[big] = (o * o).sum(1) / (o.sum(1) + 1e-9)    # what hides behind a moulding does not count
            total, near, every = (np.zeros(len(j['p'])) for _ in range(3))
            spot = same_rows(np.column_stack([np.round(j['p'] * 500), np.round(j['n'] * 20)]).astype('i4'))[1][j['f']]    # corners split for their UVs still count as one
            for i in range(3): np.add.at(total, spot[big, i], tone[big] * seen[big]); np.add.at(near, spot[big, i], seen[big]); np.add.at(every, spot[:, i], seen)
            at = np.zeros(len(j['p']), int); at[j['f']] = spot; every = np.maximum(1e-9, every)[at]; open_ = open_ * (1 - near[at] / every) + total[at] / every
        me = solid.data; bpy.data.objects.remove(solid); bpy.data.meshes.remove(me)
        face, ids = np.zeros(int(j['poly'].max()) + 1), j['poly'][j['f'][:, 0]]; np.add.at(face, ids, size)
        v = open_[j['f']].mean(1); w = size * (v + .001); mean = np.bincount(ids, v * w, len(face)) / np.maximum(1e-12, np.bincount(ids, w, len(face)))
        if len(big): v[big] = tone[big]; w = np.where(size > .5, seen, w); mean = np.bincount(ids, v * w, len(face)) / np.maximum(1e-12, np.bincount(ids, w, len(face)))
        keep = np.where(j['poly'] > 0, np.clip(1.15 - face[j['poly']] / 5, .12, 1), 1.); open_ = open_ * keep + mean[j['poly']] * (1 - keep)
        open_ = open_ / (1 - .45 * (1 - open_))    # light that comes back off the walls: a stone recess is never as dark as the sky it cannot see
        return np.clip(.06 + .98 * open_ ** 1.1, 0, 1)

    def _inherit(self, j, near, glass):
        """Take soot and window numbers from lod 0, so nothing changes tone or switches its light when the level changes. Each face
        gets the average of the detail it stands for; open spots count most, because those are the ones you see."""
        rng = np.random.default_rng(5); face = lambda q: np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        def spots(p, f, tri):    # a random point in each of these triangles
            a, b = np.sqrt(rng.random(len(tri))), rng.random(len(tri)); w = np.column_stack([1 - a, a * (1 - b), a * b]); return np.einsum('kc,kcx->kx', w, p[f[tri]]), w
        t, g = near['p'][near['f']], j['p'][j['f']]; nt, ng = face(t), face(g); size, big = np.linalg.norm(nt, axis=1) / 2, np.linalg.norm(ng, axis=1) / 2; run = np.cumsum(size)
        n = int(min(250_000, max(4_000, run[-1] / .09))); tri = np.minimum(np.searchsorted(run, (np.arange(n) + .5) * run[-1] / n), len(run) - 1)    # samples spread evenly over lod 0
        at, w = spots(near['p'], near['f'], tri); shade = np.einsum('kc,kc->k', w, near['c'][near['f'][tri], 3]); facing = unit(nt)[tri]; mat = near['mat'][tri]
        count = np.clip(np.ceil(big / 1.5), 1, 24).astype(int); ask = np.repeat(np.arange(len(g)), count); q, _ = spots(j['p'], j['f'], ask); tone = np.zeros(len(g)); rows = 16
        for m in set(j['mat']):
            pool = np.flatnonzero(mat == m); mine = np.flatnonzero(j['mat'][ask] == m)
            if len(pool) < 4 * rows: pool = np.arange(n)
            tree = KDTree(len(pool))
            for i, v in enumerate(at[pool].tolist()): tree.insert(v, i)
            tree.balance(); hit = pool[np.array([[i for _, i, _ in tree.find_n(v, rows)] for v in q[mine].tolist()])]
            weigh = shade[hit] * np.where(np.einsum('krx,kx->kr', facing[hit], unit(ng)[ask[mine]]) > .2, 1, .01) + 1e-6
            np.add.at(tone, ask[mine], (weigh * shade[hit]).sum(1) / weigh.sum(1) / count[ask[mine]])
        for key in (j['poly'], same_rows(np.column_stack([np.round(j['p'] * 500), np.round(j['n'] * 20)]).astype('i4'))[1]):    # one tone to a flat face, a smooth change round a curved one
            total, share = np.zeros(int(key.max()) + 1), np.zeros(int(key.max()) + 1)
            for i in range(3): np.add.at(total, key[j['f'][:, i]], tone * (big + 1e-6)); np.add.at(share, key[j['f'][:, i]], big + 1e-6)
            even = total / np.maximum(1e-12, share); j['c'][:, 3] = np.where(j['poly'] > 0, j['c'][:, 3], even[key]) if key is not j['poly'] else even[key]
        if glass.any() and (near['mat'] == 'glass-window').any():
            pane = np.flatnonzero(near['mat'] == 'glass-window'); tree = KDTree(len(pane))
            for i, v in zip(pane.tolist(), t[pane].mean(1).tolist()): tree.insert(v, i)
            tree.balance(); ids = j['poly'] * glass; middle = np.column_stack([np.bincount(ids, j['p'][:, x]) for x in range(3)]) / np.maximum(1, np.bincount(ids))[:, None]; number = np.zeros(len(middle))
            for i in set(ids[glass].tolist()): number[i] = near['c'][near['f'][tree.find(middle[i])[1], 0], 0]
            j['c'][glass, 0] = number[ids[glass]]; j['c'][glass, 1:3] = 1


def as_object(name, p, f):
    """Vertices and triangles as a Blender object in the scene."""
    me = bpy.data.meshes.new(name); m = len(f); me.vertices.add(len(p)); me.vertices.foreach_set('co', np.asarray(p, 'f4').ravel()); me.loops.add(3 * m); me.loops.foreach_set('vertex_index', np.asarray(f, 'i4').ravel())
    me.polygons.add(m); me.polygons.foreach_set('loop_start', np.arange(m, dtype='i4') * 3); me.update(calc_edges=True)
    me.materials.append(bpy.data.materials.get('plain') or bpy.data.materials.new('plain')); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob


def shrink(ring, stops, still=()):
    """Straight skeleton: every edge of an anticlockwise outline moves in at one metre a second (edges in `still` do not), corners
    meet, edges vanish, the outline splits. Returns flat pieces (edge, t0, a0, b0, t1, a1, b1), hip and ridge lines, and what is
    left of the outline at the last stop."""
    P = [np.array(p, float) for p in ring]; m = len(P)
    D = [unit(P[(i + 1) % m] - P[i]) for i in range(m)]; N = [np.array([-d[1], d[0]]) for d in D]; W = [0. if i in still else 1. for i in range(m)]
    pieces, lines, rest, now, stops = [], [], [], 0., sorted(stops)
    class V: pass
    def vert(p, l, r):
        v = V(); v.p, v.l, v.r, v.t0, v.o, v.ot = p, l, r, None, p, now; a, b = N[l], N[r]; det = a[0] * b[1] - a[1] * b[0]; dot = a @ b
        v.tip = abs(det) < 1e-7 and dot < 0; v.v = np.zeros(2) if v.tip else a * W[l] if abs(det) < 1e-7 else np.array([(W[l] * b[1] - W[r] * a[1]) / det, (a[0] * W[r] - b[0] * W[l]) / det])
        v.reflex = D[l][0] * D[r][1] - D[l][1] * D[r][0] < -1e-7; return v
    def cut(loop, i):
        v, w = loop[i % len(loop)], loop[(i + 1) % len(loop)]
        if v.t0 is not None and now - v.t0 > 1e-7: pieces.append((v.r, v.t0, v.a0, v.b0, now, v.p.copy(), w.p.copy()))
        v.t0 = None
    def end(v):
        if not v.reflex and now - v.ot > 1e-6: lines.append(((v.o, v.ot), (v.p.copy(), now)))
    def birth(loop):
        for i, v in enumerate(loop):
            if v.t0 is None: v.t0, v.a0, v.b0 = now, v.p.copy(), loop[(i + 1) % len(loop)].p.copy()
    def tidy(loop):
        while len(loop) > 2:
            for i in range(len(loop)):
                a, b = loop[i], loop[(i + 1) % len(loop)]; k = len(loop)
                if np.hypot(*(a.p - b.p)) < 1e-5:
                    for q in (i - 1, i, i + 1): cut(loop, q)
                    end(a); end(b); loop[i] = vert(a.p, a.l, b.r); loop.pop((i + 1) % k); break
                if a.tip:
                    p = loop[i - 1]; back = np.hypot(*(p.p - a.p)) <= np.hypot(*(b.p - a.p)); q = p if back else b
                    for s in (i - 2, i - 1, i, i + 1): cut(loop, s)
                    lines.append(((a.p.copy(), now), (q.p.copy(), now))); end(q)
                    loop[i] = vert(q.p, p.l, a.r) if back else vert(q.p, a.l, b.r); loop.pop((i - 1) % k if back else (i + 1) % k); break
            else: birth(loop); return loop
        for i in range(len(loop)): cut(loop, i)
        for v in loop: end(v)
        if len(loop) == 2 and np.hypot(*(loop[0].p - loop[1].p)) > 1e-4: lines.append(((loop[0].p, now), (loop[1].p, now)))
        return None
    loops = [q for q in [tidy([vert(P[i], (i - 1) % m, i) for i in range(m)])] if q]
    for _ in range(40 * m + 40):
        if not loops: break
        best = (stops[0] - now, None)
        for loop in loops:
            for i, a in enumerate(loop):
                b = loop[(i + 1) % len(loop)]; d = D[a.r]; rate = (b.v - a.v) @ d
                if rate < -1e-9: best = min(best, (max(0., (b.p - a.p) @ d / -rate), (loop, i, None)), key=lambda q: q[0])
                if a.reflex:
                    for j, c in enumerate(loop):
                        e = c.r; f = loop[(j + 1) % len(loop)]
                        if e in (a.l, a.r) or f is a or c is a: continue
                        close = W[e] - a.v @ N[e]; gap = (a.p - c.p) @ N[e]
                        if close < 1e-9 or gap < -1e-6: continue
                        t = max(0., gap / close)
                        if t >= best[0] - 1e-9: continue
                        q, A, B = a.p + a.v * t, c.p + c.v * t, f.p + f.v * t
                        if -1e-6 <= (q - A) @ D[e] <= (B - A) @ D[e] + 1e-6: best = (t, (loop, i, j))
        dt, event = best; now += dt
        for loop in loops:
            for v in loop: v.p = v.p + v.v * dt
        if event is None:
            for loop in loops:
                for i in range(len(loop)): cut(loop, i)
                birth(loop)
            stops.pop(0)
            if not stops:
                for loop in loops:
                    for v in loop: end(v)
                    rest.append([tuple(v.p) for v in loop])
                break
            continue
        loop, i, j = event
        if j is None: loop[(i + 1) % len(loop)].p = loop[i].p.copy(); new = [tidy(loop)]
        else:
            k = len(loop); a = loop[i]
            for q in (i - 1, i, j): cut(loop, q)
            one = [vert(a.p.copy(), a.l, loop[j].r)] + [loop[(j + 1 + s) % k] for s in range((i - j - 1) % k)]
            two = [vert(a.p.copy(), loop[j].r, a.r)] + [loop[(i + 1 + s) % k] for s in range((j - i) % k)]
            new = [tidy(one), tidy(two)]
        loops = [q for q in loops if q is not loop] + [q for q in new if q]
    return pieces, lines, rest


# ================================================================ the place

def main_checkout():
    git = subprocess.run(['git', '-C', str(HERE), 'rev-parse', '--path-format=absolute', '--git-common-dir'], capture_output=True, text=True).stdout.strip()
    return Path(git).parent if git else REPO


class Site:
    """Where a landmark stands. e, n are OSGB metres of its origin; y its ground height (laser ground there when None).
    replaces lists map ids from reference.py ('w123', 'r45') or outlines of [e, n]."""
    def __init__(self, id, name, e, n, y=None, replaces=(), radius=80):
        self.id, self.name, self.e, self.n, self.radius = id, name, float(e), float(n), int(ceil(radius))
        base = CACHE / 'ref' / f'{self.e * 10:.0f}_{self.n * 10:.0f}_{self.radius}'
        if not base.with_suffix('.json').exists():
            r = subprocess.run([str(main_checkout() / '.venv/bin/python'), str(HERE / 'reference.py'), 'patch', str(self.e), str(self.n), str(self.radius)], capture_output=True, text=True)
            print(r.stderr.strip())
            if r.returncode: sys.exit('reference.py failed')
        m = self.meta = json.loads(base.with_suffix('.json').read_text())
        self.top, self.last, self.bare = np.fromfile(base.with_suffix('.f32'), '<f4').reshape(3, m['h'], m['w'])
        self.y = float(self.bare[m['n0'] + m['h'] - 1 - int(self.n // 1), int(self.e // 1) - m['e0']]) if y is None else float(y)
        self.replaces = [self.outline(r) + (self.e, self.n) if isinstance(r, str) else np.asarray(r, float) for r in replaces]
        self.size = max([20., *(float(np.ptp(r, 0).max()) for r in self.replaces), *(self._tallest(r) for r in self.replaces)])    # its longest side or its height

    def _cell(self, a, x, y):
        m = self.meta; c, r = int(math.floor(x + self.e - m['e0'])), int(m['n0'] + m['h'] - 1 - math.floor(y + self.n - m['n0']) - m['n0'])
        return float(a[r, c]) - self.y if 0 <= r < m['h'] and 0 <= c < m['w'] else float('nan')

    def _tallest(self, ring):
        """Highest laser cell inside an outline of [e, n]."""
        m = self.meta; y, x = np.mgrid[0:m['h'], 0:m['w']]; x, y = x + m['e0'] + .5, m['n0'] + m['h'] - y - .5; into = np.zeros(x.shape, bool)
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            if a[1] != b[1]: into ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
        v = self.top[into]; v = v[np.isfinite(v)]; return float(v.max()) - self.y if len(v) else 0.

    def height(self, x, y):
        """Laser height of whatever is on top at a local plan point, above the origin."""
        return self._cell(self.top, x, y)

    def ground(self, x, y):
        """Laser ground level at a local plan point, relative to the origin."""
        return self._cell(self.bare, x, y)

    def lowest(self, ring):
        """Lowest ground under an outline: start walls 1.5 m below it."""
        return min(self.ground(*p) for p in np.asarray(ring, float)[:, :2])

    def outline(self, id):
        """Map outline by id or name, local metres, anticlockwise. The biggest ring when there are several."""
        hit = [o for o in self.meta['outlines'] if o['id'] == id or o['name'] == id]
        if not hit: raise KeyError(f'{id} is not within {self.radius} m; try reference.py find')
        return ccw(max((r for o in hit for r in o['rings']), key=lambda r: abs(area(r))))

    def yaw(self, id):
        """Turn of a building: degrees anticlockwise from east of the walls of its outline, between -45 and 45."""
        r = self.outline(id) if isinstance(id, str) else ccw(id); d = np.roll(r, -1, 0) - r; L = np.hypot(*d.T); a = 4 * np.arctan2(d[:, 1], d[:, 0])
        return degrees(atan2((L ** 2 * np.sin(a)).sum(), (L ** 2 * np.cos(a)).sum()) / 4)

    def section(self, a, b, step=1.):
        """Laser heights along a line between two local points: a quick way to read a roof."""
        a, b = np.array(a, float), np.array(b, float); n = max(1, round(float(np.hypot(*(b - a))) / step))
        return [round(self.height(*(a + (b - a) * i / n)), 1) for i in range(n + 1)]


# ================================================================ files

def _glb(path, levels, kits):
    doc = dict(asset=dict(version='2.0', generator='Get In, Darling landmark kit'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
    data, names = bytearray(), []
    axes = lambda a: np.column_stack([a[:, 0], a[:, 2], -a[:, 1]])
    def put(a, kind, comp, dtype):
        a = np.ascontiguousarray(a, dtype); view = dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes, target=34963 if kind == 'SCALAR' else 34962)
        acc = dict(bufferView=len(doc['bufferViews']), componentType=comp, count=len(a), type=kind)
        if kind == 'VEC3': acc.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        doc['bufferViews'].append(view); data.extend(a.tobytes()); doc['accessors'].append(acc); return len(doc['accessors']) - 1
    def mesh(j):
        prims = []
        for mat in sorted(set(j['mat'])):
            if mat not in names: names.append(mat); doc['materials'].append(dict(name=mat, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.8)))
            f = j['f'][j['mat'] == mat]; used, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3)
            c = j['c'][used].copy(); c[:, 3] = np.round(c[:, 3] * 28) / 28    # soot in 28 steps: neighbours can then share corners
            t = np.column_stack([axes(j['p'][used]).round(3), axes(j['n'][used]).round(2), j['uv'][used].round(2), (c * 255).round() / 255]).astype('f4') + 0.
            first, back = same_rows(t.view('i4')); t = t[first]; f = back[f]
            f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
            prims.append(dict(material=names.index(mat), indices=put(f.ravel(), 'SCALAR', 5125, '<u4'), attributes=dict(POSITION=put(t[:, :3], 'VEC3', 5126, '<f4'),
                NORMAL=put(unit(t[:, 3:6]), 'VEC3', 5126, '<f4'), TEXCOORD_0=put(t[:, 6:8], 'VEC2', 5126, '<f4'), COLOR_0=put(t[:, 8:], 'VEC4', 5126, '<f4'))))
        doc['meshes'].append(dict(primitives=prims)); return len(doc['meshes']) - 1
    for lod, (parts, k) in enumerate(zip(levels, kits)):
        top = dict(name=f'lod{lod}', mesh=mesh(parts['']), children=[]); doc['nodes'].append(top); doc['scenes'][0]['nodes'].append(len(doc['nodes']) - 1)
        for name, (kind, M) in k.nodes.items():
            if name not in parts: continue
            a = atan2(M[1, 0], M[0, 0])    # moving parts keep their own frame: only a turn about the vertical is allowed
            doc['nodes'].append(dict(name=name, mesh=mesh(parts[name]), translation=[float(M[0, 3]), float(M[2, 3]), float(-M[1, 3])], rotation=[0, sin(a / 2), 0, cos(a / 2)])); top['children'].append(len(doc['nodes']) - 1)
        if not top['children']: del top['children']
    doc['buffers'].append(dict(byteLength=len(data))); head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(head) + len(data), len(head), b'JSON') + head + struct.pack('<I4s', len(data), b'BIN\0') + data)


def export(site, build, note=''):
    """Build the three levels, write the model and its JSON. `note` is for people; `[exempt laser: why]` in it turns a check
    failure (laser, ground, floating, uv, normals) into a warning when the check is wrong and you can say why."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kits, levels = [], []
    for lod in range(3):
        k = Kit(lod, site); build(k); kits.append(k); levels.append(k.finish(levels[0] if lod else None))
    for lod, parts in enumerate(levels):
        tris = {}; total = 0
        for j in parts.values():
            for l in j['label']: tris[l] = tris.get(l, 0) + 1
            total += len(j['f'])
        most = ', '.join(f'{n} {c}' for n, c in sorted(tris.items(), key=lambda q: -q[1])[:12])
        print(f'lod{lod} {total:>7} of {BUDGET[lod]} triangles{" OVER BUDGET" if total > BUDGET[lod] else ""}  ({most})')
    raw = CACHE / 'build' / f'{site.id}.glb'; _glb(raw, levels, kits)
    p = np.vstack([levels[0]['']['p']]); num = lambda v, d=2: round(float(v), d) + 0.
    info = dict(id=site.id, name=site.name, e=num(site.e), n=num(site.n), y=num(site.y), radius=num(np.hypot(p[:, 0], p[:, 1]).max(), 1),
                replaces=[np.round(r, 2).tolist() for r in site.replaces],
                lights=[dict(x=num(l['p'][0]), y=num(l['p'][2]), z=num(-l['p'][1]), dir=[num(l['d'][0], 3), num(l['d'][2], 3), num(-l['d'][1], 3)], kelvin=l['k'], power=l['lm'], colour=l['c']) for l in kits[0].lights],
                moving=[dict(node=n, kind=kind) for k in kits for n, (kind, _) in k.nodes.items()], note=note)
    out = Path(os.environ.get('BL_OUT') or (CACHE / 'out' if site.id.startswith('kit-') else REPO / 'public/models/landmarks')); out.mkdir(parents=True, exist_ok=True)
    text = json.dumps(info, ensure_ascii=False, indent=1)
    text = re.sub(r'\[\s*(-?[\d.]+),\s+(-?[\d.]+)(?:,\s+(-?[\d.]+))?\s*\]', lambda m: '[' + ', '.join(g for g in m.groups() if g is not None) + ']', text)
    text = re.sub(r'\{\s*\n\s*("(?:x|node)"[^{}]*?)\s*\n\s*\}', lambda m: '{ ' + re.sub(r'\s*\n\s*', ' ', m[1]) + ' }', text)
    (out / f'{site.id}.json').write_text(text + '\n')
    subprocess.run([shutil.which('node') or 'node', str(HERE / 'pack.mjs'), str(raw), str(out / f'{site.id}.glb')], check=True)


__all__ = [n for n in dir() if not n.startswith('_')]
