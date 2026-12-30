"""Room kit: a transform stack, mesh primitives batched by material, materials and lights.

Room space: x right, y away from the window (0 at the glass, D at the back wall), z up,
metres. Colours are linear tuples, C('#rrggbb') converts; emission colours may exceed 1.
"""
import math
import random
from contextlib import contextmanager

import bpy
import numpy as np
from mathutils import Matrix, Vector

import tex

PI = math.pi


def C(h, k=1.):
    h = h.lstrip('#')
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) * k for x in v)


def mul(c, k):
    return tuple(x * k for x in c[:3])


def mix(a, b, t):
    return tuple(x * (1 - t) + y * t for x, y in zip(a, b))


# Lamp colours as a camera balanced for street light sees them.
CANDLE, WARM, SOFT = (1, .56, .23), (1, .70, .40), (1, .78, .53)
NEUTRAL, COOL, DAY = (1, .90, .76), (.93, 1, .95), (.80, .92, 1)

WHITE, CREAM, BLACK = C('#e9e6df'), C('#e6dcc4'), C('#161514')
OAK, WALNUT, MAHOG, PINE, DARKWOOD = C('#b98a58'), C('#6d452a'), C('#5c2a18'), C('#d0a06a'), C('#3a2418')
GOLD, BRASS, STEEL, IRON = C('#d9a94e'), C('#c99a4a'), C('#b9bcc0'), C('#26262a')


# ---- materials --------------------------------------------------------------

def _p(**k):
    return k


MATS = {
    'paint': _p(rough=.85, var=.10, vs=1.6),
    'plaster': _p(rough=.92, var=.28, vs=1.1),
    'gloss': _p(rough=.32, var=.05, vs=3),
    'ceramic': _p(rough=.12, spec=.6),
    'plastic': _p(rough=.4),
    'fabric': _p(rough=1, sheen=.25, var=.22, vs=26, bump=.25),
    'velvet': _p(rough=.8, sheen=.6, var=.22, vs=9),
    'leather': _p(rough=.38, var=.25, vs=14, bump=.12),
    'carpet': _p(rough=1, var=.38, vs=90, sheen=.2),
    'cloth': _p(rough=.95, var=.12, vs=20),
    'skin': _p(rough=.55),
    'wood': _p(tex='wood', size=(1.3, .55), rough=.42, bump=.1),
    'varnish': _p(tex='wood', size=(1.3, .55), rough=.16, coat=.5),
    'boards': _p(tex='boards', size=(2.4, 2.24), rot=90, rough=.36, bump=.12),
    'boards_worn': _p(tex='boards', size=(2.4, 2.24), rot=90, rough=.6, bump=.2, var=.35, vs=1.4),
    'parquet': _p(tex='herring', size=(.9, .9), rot=45, rough=.24, bump=.05),
    'metro': _p(tex='metro', size=(1.2, 1.2), rough=.10, bump=.35),
    'squares': _p(tex='squares', size=(1.0, 1.0), rough=.12, bump=.3),
    'bigtile': _p(tex='squares:3', size=(4.8, 4.8), rough=.16, bump=.05, var=.10, vs=1.2),
    'checker': _p(tex='checker', size=(1.6, 1.6), rough=.12),
    'checker_big': _p(tex='checker:5', size=(2.4, 2.4), rough=.09),
    'brick': _p(tex='brick', size=(1.8, 1.8), rough=.92, bump=.6),
    'marble': _p(tex='marble', size=(1.7, 1.7), rough=.14),
    'marble_dark': _p(tex='marble:9', size=(1.4, 1.4), rough=.12),
    'ashlar': _p(tex='ashlar', size=(2.8, 2.8), rough=.42),
    'terrazzo': _p(tex='terrazzo', size=(1.1, 1.1), rough=.28),
    'ceiling_grid': _p(tex='ceiling_grid', size=(2.4, 2.4), rough=.95),
    'damask': _p(tex='damask', size=(.42, .60), rough=.7),
    'damask_big': _p(tex='damask', size=(.62, .88), rough=.55),
    'anaglypta': _p(tex='damask', size=(.30, .30), rough=.32, bump=.6),
    'stripes': _p(tex='stripes', size=(.28, 1), rough=.75),
    'leaves': _p(tex='leaves', size=(.85, .85), rough=.8),
    'carpet_pub': _p(tex='carpet_pub', size=(1.3, 1.3), rough=1, var=.25, vs=80),
    'steel': _p(rough=.26, metal=1, var=.12, vs=5),
    'chrome': _p(rough=.07, metal=1),
    'brass': _p(rough=.22, metal=1, var=.15, vs=7),
    'gilt': _p(rough=.36, metal=.85, var=.4, vs=18, bump=.3),
    'mirror': _p(kind='mirror'),
    'glass': _p(kind='glass'),
    'shade': _p(kind='shade'),
    'lining': _p(kind='shade', t=.24),
    'paper': _p(kind='paper'),
    'leaf': _p(kind='leaf'),
    'emit': _p(kind='emit'),
    'glow': _p(kind='glow'),
}


def material(name):
    """Build (once) the material called name. 'pic:<tex>' is a picture, 'rugpic:' a woven one, 'lit:' a lit one."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_fake_user = True
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new('ShaderNodeOutputMaterial')

    def node(t, **kw):
        n = N.new('ShaderNode' + t)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    col = node('Attribute', attribute_name='Col').outputs['Color']

    def image(texname, size=None, rot=0):
        t = node('TexImage', image=tex.get(texname), extension='REPEAT' if size else 'EXTEND')
        uv = node('UVMap', uv_map='UVMap').outputs['UV']
        if size:
            r = node('Mapping')
            r.inputs['Rotation'].default_value = (0, 0, math.radians(rot))
            L.new(uv, r.inputs['Vector'])
            s = node('Mapping')
            s.inputs['Scale'].default_value = (1 / size[0], 1 / size[1], 1)
            L.new(r.outputs[0], s.inputs['Vector'])
            uv = s.outputs[0]
        L.new(uv, t.inputs['Vector'])
        return t

    def times(a, b):
        n = node('MixRGB', blend_type='MULTIPLY')
        n.inputs[0].default_value = 1
        L.new(a, n.inputs[1])
        L.new(b, n.inputs[2])
        return n.outputs[0]

    if name.startswith('lit:'):
        e = node('Emission')
        L.new(times(col, image(name[4:]).outputs['Color']), e.inputs['Color'])
        L.new(e.outputs[0], out.inputs['Surface'])
        return m
    if name.startswith(('pic:', 'rugpic:')):
        p = dict(rough=.35 if name[0] == 'p' else 1., tex=name.split(':', 1)[1], size=None)
    else:
        p = MATS[name]
    kind = p.get('kind', 'pbr')

    if kind == 'emit':
        e = node('Emission')
        L.new(col, e.inputs['Color'])
        L.new(e.outputs[0], out.inputs['Surface'])
    elif kind == 'glow':      # seen by the camera and in reflections, throws no light itself
        e = node('Emission')
        L.new(col, e.inputs['Color'])
        lp = node('LightPath')
        a = node('Math', operation='MAXIMUM')
        L.new(lp.outputs['Is Camera Ray'], a.inputs[0])
        g = node('Math', operation='MULTIPLY')
        L.new(lp.outputs['Is Glossy Ray'], g.inputs[0])
        g.inputs[1].default_value = .3
        L.new(g.outputs[0], a.inputs[1])
        L.new(a.outputs[0], e.inputs['Strength'])
        L.new(e.outputs[0], out.inputs['Surface'])
        m.cycles.emission_sampling = 'NONE'
    elif kind == 'paper':     # lit paper lantern: bright where it faces us, deep at the rim
        e, d, ad = node('Emission'), node('BsdfDiffuse'), node('AddShader')
        lw = node('LayerWeight')
        lw.inputs['Blend'].default_value = .5
        k = node('MapRange')
        k.inputs['To Min'].default_value, k.inputs['To Max'].default_value = 1., .10
        L.new(lw.outputs['Facing'], k.inputs['Value'])
        L.new(col, e.inputs['Color'])
        L.new(k.outputs[0], e.inputs['Strength'])
        L.new(col, d.inputs['Color'])
        L.new(e.outputs[0], ad.inputs[0])
        L.new(d.outputs[0], ad.inputs[1])
        L.new(ad.outputs[0], out.inputs['Surface'])
        m.cycles.emission_sampling = 'NONE'
    elif kind == 'mirror':
        g = node('BsdfAnisotropic')
        g.inputs['Roughness'].default_value = .02
        L.new(col, g.inputs['Color'])
        L.new(g.outputs[0], out.inputs['Surface'])
    elif kind == 'glass':     # thin tinted glass without caustics
        t, g, mx = node('BsdfTransparent'), node('BsdfAnisotropic'), node('MixShader')
        L.new(col, t.inputs['Color'])
        g.inputs['Roughness'].default_value = .04
        lw = node('LayerWeight')
        lw.inputs['Blend'].default_value = .22
        L.new(lw.outputs['Fresnel'], mx.inputs[0])
        L.new(t.outputs[0], mx.inputs[1])
        L.new(g.outputs[0], mx.inputs[2])
        L.new(mx.outputs[0], out.inputs['Surface'])
    elif kind in ('shade', 'leaf'):
        d, t, mx = node('BsdfDiffuse'), node('BsdfTranslucent'), node('MixShader')
        L.new(col, d.inputs['Color'])
        L.new(col, t.inputs['Color'])
        mx.inputs[0].default_value = p.get('t', .5 if kind == 'shade' else .25)
        L.new(d.outputs[0], mx.inputs[1])
        L.new(t.outputs[0], mx.inputs[2])
        L.new(mx.outputs[0], out.inputs['Surface'])
    else:
        b = node('BsdfPrincipled')
        b.inputs['Roughness'].default_value = p.get('rough', .5)
        b.inputs['Metallic'].default_value = p.get('metal', 0)
        b.inputs['Specular IOR Level'].default_value = p.get('spec', .4)
        b.inputs['Sheen Weight'].default_value = p.get('sheen', 0)
        b.inputs['Coat Weight'].default_value = p.get('coat', 0)
        base, height = col, None
        if p.get('tex'):
            t = image(p['tex'], p.get('size'), p.get('rot', 0))
            base, height = times(col, t.outputs['Color']), t.outputs['Alpha']
        if p.get('var'):
            n = node('TexNoise')
            n.inputs['Scale'].default_value = p['vs']
            n.inputs['Detail'].default_value = 4
            L.new(node('NewGeometry').outputs['Position'], n.inputs['Vector'])
            r = node('MapRange')
            r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = .25, .75
            r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = 1 - p['var'], 1 + p['var'] * .4
            L.new(n.outputs[0], r.inputs['Value'])
            base = times(base, r.outputs[0])
            height = height or n.outputs[0]
        L.new(base, b.inputs['Base Color'])
        if p.get('sheen'):                    # pile picks up some of its own colour
            half = node('MixRGB')
            half.inputs[0].default_value = .5
            half.inputs[2].default_value = (.30, .29, .28, 1)
            L.new(base, half.inputs[1])
            L.new(half.outputs[0], b.inputs['Sheen Tint'])
        if p.get('bump') and height:
            u = node('Bump')
            u.inputs['Strength'].default_value = p['bump']
            u.inputs['Distance'].default_value = .01
            L.new(height, u.inputs['Height'])
            L.new(u.outputs[0], b.inputs['Normal'])
        L.new(b.outputs[0], out.inputs['Surface'])
    return m


# ---- the room ---------------------------------------------------------------

class Room:
    def __init__(self, W, H, D, seed=0):
        self.W, self.H, self.D = W, H, D
        self.rng = random.Random(seed)
        self.m = Matrix.Identity(4)
        self.b = {}

    # placement
    @contextmanager
    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, s=1):
        """Nested local frame; angles in degrees."""
        old = self.m
        r = math.radians
        self.m = (old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(r(rz), 4, 'Z')
                  @ Matrix.Rotation(r(ry), 4, 'Y') @ Matrix.Rotation(r(rx), 4, 'X') @ Matrix.Scale(s, 4))
        try:
            yield self
        finally:
            self.m = old

    def on(self, wall, s=0, z=0, out=0):
        """Frame on a wall: x along it, y out of it. s is room x on the back wall, depth on the sides."""
        if wall == 'back':
            return self.at(s, self.D - out, z, 180)
        if wall == 'left':
            return self.at(-self.W / 2 + out, s, z, -90)
        return self.at(self.W / 2 - out, s, z, 90)

    def u(self, a, b):
        return self.rng.uniform(a, b)

    def pick(self, seq):
        return self.rng.choice(seq)

    def vary(self, c, k=.15):
        f = 1 + self.u(-k, k)
        return tuple(max(0, x * f * (1 + self.u(-k, k) * .25)) for x in c[:3])

    # raw geometry
    def add(self, mat, v, f, uv=None, col=WHITE, smooth=False):
        b = self.b.setdefault(mat, dict(v=[], n=0, f=[], uv=[], c=[], s=[]))
        M = np.array(self.m)
        v = np.asarray(v, float).reshape(-1, 3)
        b['v'].append(v @ M[:3, :3].T + M[:3, 3])
        o = b['n']
        b['n'] += len(v)
        each = isinstance(col, list)
        for i, face in enumerate(f):
            b['f'].append([j + o for j in face])
            c = col[i] if each else col
            b['c'].extend([(c[0], c[1], c[2], 1.)] * len(face))
            b['s'].append(smooth)
        if uv is None:
            uv = [(v[j][0], v[j][2]) for face in f for j in face]
        b['uv'].extend(uv)

    def quad(self, mat, p, col=WHITE, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        self.add(mat, p, [(0, 1, 2, 3)], list(uv), col)

    def box(self, mat, x0, x1, y0, y1, z0, z1, col=WHITE):
        if x1 < x0: x0, x1 = x1, x0
        if y1 < y0: y0, y1 = y1, y0
        if z1 < z0: z0, z1 = z1, z0
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        ax = [(0, 1), (0, 1), (0, 2), (1, 2), (0, 2), (1, 2)]
        d = (x1 - x0, y1 - y0, z1 - z0)
        ou, ov = self.u(0, 9), self.u(0, 9)
        uv = []
        for face, (a, b) in zip(f, ax):
            if d[b] > d[a]:
                a, b = b, a       # grain follows the longer side
            uv += [(v[j][a] + ou, v[j][b] + ov) for j in face]
        self.add(mat, v, f, uv, col)

    def slab(self, mat, x0, x1, y0, y1, z0, z1, col=WHITE):
        """A box whose texture stays in room metres, for tiles and brick."""
        v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        ax = [(0, 1), (0, 1), (0, 2), (1, 2), (0, 2), (1, 2)]
        self.add(mat, v, f, [(v[j][a], v[j][b]) for face, (a, b) in zip(f, ax) for j in face], col)

    def rbox(self, mat, x0, x1, y0, y1, z0, z1, r=.04, col=WHITE, puff=0., seg=3, lump=0.):
        """Rounded box; puff swells the faces like a cushion."""
        c = np.array([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2])
        h = np.array([abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2])
        r = min(r, *(h * .999))
        ls = []
        for a in h:
            e = np.linspace(-a, -a + r, seg + 1)
            mid = np.linspace(-a + r, a - r, 5)[1:-1]
            ls.append(np.concatenate([e, mid, -e[::-1]]))
        vs, fs = [], []
        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            A, B = np.meshgrid(ls[i], ls[j], indexing='ij')
            na, nb = A.shape
            for sgn in (-1, 1):
                p = np.zeros((na, nb, 3))
                p[..., i], p[..., j], p[..., k] = A, B, sgn * h[k]
                sw = puff * (1 - (A / h[i]) ** 2) * (1 - (B / h[j]) ** 2) * sgn
                q = np.clip(p, -(h - r), h - r)
                d = p - q
                ln = np.linalg.norm(d, axis=-1, keepdims=True)
                p = q + d / np.maximum(ln, 1e-9) * r
                p[..., k] += sw
                o = sum(len(x) for x in vs)
                vs.append(p.reshape(-1, 3))
                for a in range(na - 1):
                    for b in range(nb - 1):
                        q4 = [a * nb + b + o, (a + 1) * nb + b + o, (a + 1) * nb + b + 1 + o, a * nb + b + 1 + o]
                        fs.append(q4 if sgn > 0 else q4[::-1])
        v = np.concatenate(vs)
        key, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True)
        inv = np.asarray(inv).reshape(-1)
        fs = [[int(inv[i]) for i in f] for f in fs]
        fs = [f for f in fs if len(set(f)) == 4]
        if lump:
            ph = [self.u(0, 6) for _ in range(6)]
            n = key / np.maximum(np.linalg.norm(key, axis=1, keepdims=True), 1e-6)
            w = np.sin(key[:, 0] * 17 + ph[0]) * np.sin(key[:, 1] * 13 + ph[1]) + np.sin(key[:, 0] * 31 + key[:, 1] * 23 + ph[2]) * .5
            key = key + n * (w * lump)[:, None]
        v = key + c
        self.add(mat, v, fs, [(v[j][0], v[j][1] + v[j][2]) for f in fs for j in f], col, True)

    def lathe(self, mat, x, y, prof, col=WHITE, n=16, z=0, smooth=True, sq=(1, 1)):
        """Turned shape from (radius, height) pairs, bottom to top."""
        a = np.linspace(0, 2 * PI, n, endpoint=False)
        v = [(x + max(r, 1e-4) * sq[0] * math.cos(t), y + max(r, 1e-4) * sq[1] * math.sin(t), z + h) for r, h in prof for t in a]
        f, uv = [], []
        for i in range(len(prof) - 1):
            for j in range(n):
                k = (j + 1) % n
                f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
                r = max(prof[i][0], prof[i + 1][0])
                for q, h in ((j, prof[i][1]), (j + 1, prof[i][1]), (j + 1, prof[i + 1][1]), (j, prof[i + 1][1])):
                    uv.append((q / n * 2 * PI * r, h))
        self.add(mat, v, f, uv, col, smooth)

    def cyl(self, mat, x, y, z0, z1, r, col=WHITE, n=14, r1=None):
        r1 = r if r1 is None else r1
        self.lathe(mat, x, y, [(0, z0), (r, z0), (r1, z1), (0, z1)], col, n)

    def ball(self, mat, x, y, z, r, col=WHITE, n=14, sz=1., sy=1.):
        k = max(5, n // 2)
        self.lathe(mat, x, y, [(r * math.sin(PI * i / k), -r * sz * math.cos(PI * i / k)) for i in range(k + 1)], col, n, z, True, (1, sy))

    def tube(self, mat, pts, r=.012, col=IRON, n=6):
        """Round bar through the points."""
        P = [Vector(p) for p in pts]
        vs, up = [], None
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])
            d = d.normalized() if d.length > 1e-9 else Vector((0, 0, 1))
            if up is None:
                up = d.orthogonal().normalized()
            up = (up - d * up.dot(d))
            up = up.normalized() if up.length > 1e-6 else d.orthogonal().normalized()
            sd = d.cross(up)
            rr = r[i] if isinstance(r, (list, tuple)) else r
            vs += [tuple(p + up * (rr * math.cos(2 * PI * j / n)) + sd * (rr * math.sin(2 * PI * j / n))) for j in range(n)]
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)]
        f += [tuple(range(n))[::-1], tuple(range((len(P) - 1) * n, len(P) * n))]
        self.add(mat, vs, f, None, col, True)

    def sheet(self, mat, P, col=WHITE, uv=None):
        """Smooth surface from an (nu, nv, 3) grid."""
        P = np.asarray(P, float)
        nu, nv = P.shape[:2]
        f = [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)]
        v = P.reshape(-1, 3)
        if uv == 'unit':
            uv = [(i / (nu - 1), j / (nv - 1)) for a in range(nu - 1) for b in range(nv - 1) for i, j in ((a, b), (a + 1, b), (a + 1, b + 1), (a, b + 1))]
        self.add(mat, v, f, uv, col, True)

    def loft(self, mat, rings, col=WHITE, cap=True):
        """Skin over closed rings of equal point count."""
        n = len(rings[0])
        v = [p for r in rings for p in r]
        f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)]
        if cap:
            f += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
        self.add(mat, v, f, None, col, True)

    _blobs = {}

    def blob(self, mat, balls, col, voxel=.022, key=None, smooth=5, fold=0.):
        """Fuse capsules (p0, p1, r0, r1) and ellipsoids (centre, radii) into one soft body."""
        if key is None or key not in Room._blobs:
            import bmesh
            bm = bmesh.new()

            def ell(c, rad):
                g = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
                bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ Matrix.Diagonal((*rad, 1)), verts=g['verts'])
            for q in balls:
                if len(q) == 2:
                    ell(q[0], q[1])
                else:
                    p0, p1, r0, r1 = Vector(q[0]), Vector(q[1]), q[2], q[3]
                    k = max(2, int((p1 - p0).length / (min(r0, r1) * .55)) + 1)
                    for i in range(k + 1):
                        t = i / k
                        r = r0 + (r1 - r0) * t
                        ell(p0.lerp(p1, t), (r, r, r))
            me = bpy.data.meshes.new('blob')
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new('blob', me)
            bpy.context.scene.collection.objects.link(ob)
            md = ob.modifiers.new('r', 'REMESH')
            md.mode, md.voxel_size = 'VOXEL', voxel
            sm = ob.modifiers.new('s', 'SMOOTH')
            sm.iterations, sm.factor = smooth, .5
            if fold:                          # creases in cloth
                t = bpy.data.textures.get('crease') or bpy.data.textures.new('crease', 'CLOUDS')
                t.noise_scale, t.noise_depth = .07, 2
                dp = ob.modifiers.new('d', 'DISPLACE')
                dp.texture, dp.strength, dp.mid_level, dp.texture_coords = t, fold, .5, 'LOCAL'
            dg = bpy.context.evaluated_depsgraph_get()
            ev = ob.evaluated_get(dg)
            m2 = ev.to_mesh()
            data = ([tuple(v.co) for v in m2.vertices], [tuple(p.vertices) for p in m2.polygons])
            ev.to_mesh_clear()
            bpy.data.objects.remove(ob)
            bpy.data.meshes.remove(me)
            if key is not None:
                Room._blobs[key] = data
        else:
            data = Room._blobs[key]
        self.add(mat, data[0], data[1], None, col, True)

    # shell
    def plane(self, wall, mat, col, hole=None, z0=None, z1=None):
        """One of the five surfaces, at its exact place. hole=(a0, a1, z0, z1) in wall coordinates."""
        W, H, D = self.W, self.H, self.D
        z0 = 0 if z0 is None else z0
        z1 = H if z1 is None else z1
        if wall == 'back':
            pt, lo, hi = (lambda a, z: (a, D, z)), -W / 2, W / 2
        elif wall in ('left', 'right'):
            x = -W / 2 if wall == 'left' else W / 2
            pt, lo, hi = (lambda a, z: (x, a, z)), -.03, D
        else:
            z = 0 if wall == 'floor' else H
            pt, lo, hi, z0, z1 = (lambda a, b: (a, b, z)), -W / 2, W / 2, -.03, D
        rects = [(lo, hi, z0, z1)]
        if hole:
            a0, a1, b0, b1 = hole
            rects = [(lo, a0, z0, z1), (a1, hi, z0, z1), (a0, a1, b1, z1), (a0, a1, z0, b0)]
        for a0, a1, b0, b1 in rects:
            if a1 - a0 > 1e-6 and b1 - b0 > 1e-6:
                q = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
                self.quad(mat, [pt(*c) for c in q], col, q)

    def shell(self, wall=CREAM, floor=OAK, ceil=WHITE, wm='paint', fm='boards', cm='paint', back=None, bm=None, front='room', holes={}):
        self.plane('left', wm, wall, holes.get('left'))
        self.plane('right', wm, wall, holes.get('right'))
        self.plane('back', bm or wm, back or wall, holes.get('back'))
        self.plane('floor', fm, floor)
        self.plane('ceil', cm, ceil, holes.get('ceil'))
        # The window side: never seen by the camera, but it bounces light and shows in mirrors.
        W, H = self.W, self.H
        ob = Room(W, H, self.D)
        y = -.03
        X, Z = (lambda t: -W / 2 + t * W), (lambda t: t * H)
        if front == 'room':
            c, d, sashes = .2, .84, ((.13, .39), (.61, .87))
            solid = ((0, .13, 0, 1), (.39, .61, 0, 1), (.87, 1, 0, 1))
        else:
            c, d, sashes = .10, .84, ((.06, .94),)
            solid = ((0, .06, 0, 1), (.94, 1, 0, 1))
        for x0, x1, z0, z1 in solid + tuple(q for a, b in sashes for q in ((a, b, 0, c), (a, b, d, 1))):
            ob.quad('paint', [(X(x0), y, Z(z0)), (X(x1), y, Z(z0)), (X(x1), y, Z(z1)), (X(x0), y, Z(z1))], wall)
        for a, b in sashes:
            ob.quad('pic:shopfront', [(X(a), y, Z(c)), (X(b), y, Z(c)), (X(b), y, Z(d)), (X(a), y, Z(d))], (1, 1, 1))
        for o in ob.flush():
            o.visible_camera = o.visible_shadow = False

    def mould(self, prof, col=WHITE, mat='gloss', walls='lbr'):
        """Run a (out, height) profile round the walls with mitred corners: skirtings, rails, cornices."""
        W, D = self.W / 2, self.D
        for (o0, z0), (o1, z1) in zip(prof, prof[1:]):
            for w in walls:
                if w == 'l':
                    p = [(-W + o0, 0, z0), (-W + o0, D - o0, z0), (-W + o1, D - o1, z1), (-W + o1, 0, z1)]
                elif w == 'b':
                    p = [(-W + o0, D - o0, z0), (W - o0, D - o0, z0), (W - o1, D - o1, z1), (-W + o1, D - o1, z1)]
                else:
                    p = [(W - o0, D - o0, z0), (W - o0, 0, z0), (W - o1, 0, z1), (W - o1, D - o1, z1)]
                self.add(mat, p, [(0, 1, 2, 3)], None, col)
        for s in ([-1] if 'l' in walls else []) + ([1] if 'r' in walls else []):
            pts = [(s * (W - o), .001, z) for o, z in prof]
            self.add(mat, pts + [(s * W, .001, prof[-1][1]), (s * W, .001, prof[0][1])], [tuple(range(len(pts) + 2))], None, col)

    # lights
    def light(self, kind, x, y, z, power, col=WARM, r=.05, to=None, angle=60, blend=.6, sy=None):
        """kind: POINT, SPOT or AREA. Lights are never drawn themselves."""
        l = bpy.data.lights.new('l', kind)
        l.color, l.energy = col[:3], power
        if kind == 'AREA':
            l.shape, l.size, l.size_y = 'RECTANGLE', r, sy or r
        else:
            l.shadow_soft_size = r
        if kind == 'SPOT':
            l.spot_size, l.spot_blend = math.radians(angle), blend
        o = bpy.data.objects.new('l', l)
        o.location = self.m @ Vector((x, y, z))
        if kind != 'POINT':
            d = (self.m @ Vector(to)) - o.location if to else self.m.to_3x3() @ Vector((0, 0, -1))
            o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        o.visible_camera = False
        o.visible_glossy = kind == 'AREA'
        bpy.context.scene.collection.objects.link(o)
        return o

    def front_fill(self, power, col):
        """What the window side gives back: shop-window lamps and the lit street, very soft."""
        self.light('AREA', 0, -1.6, self.H * .6, power * 2, col, self.W * .8, (0, self.D, self.H * .4), sy=self.H * .7)

    def flush(self):
        """Turn the batches into one object per material."""
        out = []
        for name, b in self.b.items():
            me = bpy.data.meshes.new(name)
            me.from_pydata(np.concatenate(b['v']).tolist(), [], b['f'])
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.asarray(b['uv'], 'f').ravel())
            me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', np.asarray(b['c'], 'f').ravel())
            me.polygons.foreach_set('use_smooth', b['s'])
            if any(b['s']):
                me.set_sharp_from_angle(angle=math.radians(42))
            me.materials.append(material(name))
            ob = bpy.data.objects.new(name, me)
            bpy.context.scene.collection.objects.link(ob)
            out.append(ob)
        self.b = {}
        return out
