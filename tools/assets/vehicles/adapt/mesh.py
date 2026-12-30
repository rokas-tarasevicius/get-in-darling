"""Bring outside models into our frame: metres, +Y up, -Z forward, tyres on y=0, centred on their length."""
from collections import defaultdict
from pathlib import Path
import ctypes
import json
import re
import struct
import subprocess
import sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from geometry import Model, unit  # noqa: E402

scratch = here.parents[3] / 'data/work/fleet'      # ignored by git
sources = scratch / 'source'

class Mesh:
    """Positions, normals and triangles. Everything returns a new Mesh."""
    def __init__(self, p, n, f):
        self.p, self.n, self.f = np.asarray(p, float).reshape(-1, 3), np.asarray(n, float).reshape(-1, 3), np.asarray(f, int).reshape(-1, 3)
    def __len__(self): return len(self.f)
    def __bool__(self): return len(self.f) > 0
    def __add__(self, o): return Mesh(np.vstack((self.p, o.p)), np.vstack((self.n, o.n)), np.vstack((self.f, o.f + len(self.p))))
    @property
    def c(self): return self.p[self.f].mean(1) if len(self.f) else np.zeros((0, 3))
    @property
    def box(self):
        q = self.p[np.unique(self.f)]
        return q.min(0), q.max(0)
    @property
    def middle(self): lo, hi = self.box; return (lo + hi) / 2
    def only(self, mask):
        if callable(mask): mask = mask(self.c)
        f = self.f[mask]; u, inv = np.unique(f, return_inverse=True)
        return Mesh(self.p[u], self.n[u], inv.reshape(-1, 3))
    def split(self, mask):
        if callable(mask): mask = mask(self.c)
        return self.only(mask), self.only(~mask)
    def weld(self, eps=2e-5, crease=.02):
        key = np.hstack((np.round(self.p / eps), np.round(self.n / crease))).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        f = inv.reshape(-1)[self.f]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
        return Mesh(self.p[first], self.n[first], f)
    def islands(self, eps=1e-4):
        """Label of the connected piece each triangle belongs to."""
        if not len(self.f): return np.zeros(0, int)
        _, inv = np.unique(np.round(self.p / eps).astype(np.int64), axis=0, return_inverse=True)
        f = inv.reshape(-1)[self.f]; n = inv.max() + 1
        g = coo_matrix((np.ones(2 * len(f)), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n))
        return connected_components(g, False)[1][f[:, 0]]
    def pieces(self, test):
        """Mask of triangles whose connected piece passes test(lo, hi)."""
        lab = self.islands(); out = np.zeros(len(self.f), bool); q = self.p[self.f]
        for k in range(lab.max() + 1 if len(lab) else 0):
            m = lab == k; v = q[m].reshape(-1, 3)
            if test(v.min(0), v.max(0)): out |= m
        return out
    def slice(self, way, at):
        """Cut every triangle that crosses a plane, so colours can change exactly along it. way: an axis, or a direction."""
        for v in np.atleast_1d(at): self = Mesh(*cut(self.p, self.n, self.f, way, v)[:3])
        return self
    def move(self, fn): return Mesh(fn(self.p.copy()), self.n, self.f)
    def hit(self, axis, a, b, first=True):
        """Where a line along an axis meets this mesh: the lowest crossing, or the highest."""
        i, j = [k for k in range(3) if k != axis]; q = self.p[self.f]; A, B, C = q[:, 0], q[:, 1], q[:, 2]
        d = (B[:, i] - A[:, i]) * (C[:, j] - A[:, j]) - (C[:, i] - A[:, i]) * (B[:, j] - A[:, j]); d = np.where(np.abs(d) < 1e-12, np.nan, d)
        u = ((a - A[:, i]) * (C[:, j] - A[:, j]) - (C[:, i] - A[:, i]) * (b - A[:, j])) / d; v = ((B[:, i] - A[:, i]) * (b - A[:, j]) - (a - A[:, i]) * (B[:, j] - A[:, j])) / d
        k = (u >= 0) & (v >= 0) & (u + v <= 1); w = A[k, axis] * (1 - u - v)[k] + B[k, axis] * u[k] + C[k, axis] * v[k]
        return (w.min() if first else w.max()) if len(w) else None
    def face_at(self, x, y, front=True): return self.hit(2, x, y, front)
    def top_at(self, x, z): return self.hit(1, x, z, False)
    def dice(self, longest):
        """Split long edges until none is left, so a flat piece can follow a curve."""
        p, n, f = self.p, self.n, self.f
        while True:
            e = p[f[:, [1, 2, 0]]] - p[f]; size = np.linalg.norm(e, axis=2); k = size.argmax(1); r = np.nonzero(size.max(1) > longest)[0]
            if not len(r): return Mesh(p, n, f)
            k = k[r]; a, b, c = f[r, k], f[r, (k + 1) % 3], f[r, (k + 2) % 3]; m = len(p) + np.arange(len(r)); p = np.vstack((p, (p[a] + p[b]) / 2)); n = np.vstack((n, unit(n[a] + n[b])))
            f = np.vstack((np.delete(f, r, 0), np.stack((a, m, c), 1), np.stack((m, b, c), 1)))
    def curve(self):
        """Split every triangle in four and round it by its own normals, so a coarse original loses its corners."""
        _, at = np.unique(np.round(self.p / 1e-4).astype(np.int64), axis=0, return_inverse=True); at = at.reshape(-1)
        a, b = self.f.ravel(), self.f[:, [1, 2, 0]].ravel(); P, N = self.p, self.n; d = P[b] - P[a]
        mid = (P[a] + P[b]) / 2 + (-(d * N[a]).sum(1, keepdims=True) * N[a] + (d * N[b]).sum(1, keepdims=True) * N[b]) / 8
        nn = unit(N[a] + N[b])
        lo, hi = np.minimum(at[a], at[b]), np.maximum(at[a], at[b]); _, e = np.unique(lo * (at.max() + 1) + hi, return_inverse=True); e = e.reshape(-1)
        mid = np.stack([np.bincount(e, mid[:, k]) for k in range(3)], 1)[e] / np.bincount(e)[e][:, None]    # both sides of an edge agree
        m = len(P) + np.arange(len(a)).reshape(-1, 3); f = self.f
        faces = np.vstack([np.stack((f[:, 0], m[:, 0], m[:, 2]), 1), np.stack((m[:, 0], f[:, 1], m[:, 1]), 1), np.stack((m[:, 2], m[:, 1], f[:, 2]), 1), m])
        return Mesh(np.vstack((P, mid)), np.vstack((N, nn)), faces).weld()
    def turn(self, a, origin=(0, 0, 0), axis='y'):
        c, s = np.cos(a), np.sin(a)
        m = dict(y=[[c, 0, s], [0, 1, 0], [-s, 0, c]], x=[[1, 0, 0], [0, c, -s], [0, s, c]], z=[[c, -s, 0], [s, c, 0], [0, 0, 1]])[axis]
        m = np.array(m).T; o = np.array(origin)
        return Mesh((self.p - o) @ m + o, self.n @ m, self.f)
    def scale(self, k, origin=(0, 0, 0)):
        k = np.broadcast_to(np.asarray(k, float), 3); o = np.array(origin)
        f = self.f if np.prod(k) > 0 else self.f[:, ::-1]
        return Mesh((self.p - o) * k + o, unit(self.n / k), f)
    def mirror(self): return self.scale((-1, 1, 1))
    def shift(self, d): return Mesh(self.p + np.array(d), self.n, self.f)
    def smooth(self, angle=35):
        """Fresh angle-limited normals, for sources whose own shading is faceted or broken."""
        _, inv = np.unique(np.round(self.p / 3e-5).astype(np.int64), axis=0, return_inverse=True); inv = inv.reshape(-1)
        a, b, c = self.p[self.f].transpose(1, 0, 2); fn = np.cross(b - a, c - a); area = np.linalg.norm(fn, axis=1); fu = unit(fn)
        corner = inv[self.f].ravel(); face = np.repeat(np.arange(len(self.f)), 3); order = np.argsort(corner, kind='stable')
        cs, fs = corner[order], face[order]; start = np.r_[0, np.nonzero(np.diff(cs))[0] + 1, len(cs)]
        out = np.zeros((len(corner), 3)); lim = np.cos(np.radians(angle))
        for s, e in zip(start, start[1:]):
            k = fs[s:e]; d = fu[k] @ fu[k].T; w = (d > lim) * area[k][None]
            out[order[s:e]] = w @ fu[k]
        return Mesh(self.p[self.f].reshape(-1, 3), unit(out), np.arange(len(corner)).reshape(-1, 3)).weld()

def cut(p, n, f, way, at):
    """New points, normals, triangles, and which old triangle each came from."""
    d = (p[:, way] if np.isscalar(way) else p @ np.asarray(way, float)) - at; s = d[f] > 0; cross = s.any(1) & ~s.all(1); parent = np.nonzero(cross)[0]
    if not len(parent): return p, n, f, np.arange(len(f))
    c = f[cross]; side = s[cross]; lone = np.where(side.sum(1) == 1, side.argmax(1), (~side).argmax(1)); r = np.arange(len(c)); o = len(p)
    a, b, e = c[r, lone], c[r, (lone + 1) % 3], c[r, (lone + 2) % 3]; u, w = (d[a] / (d[a] - d[b]))[:, None], (d[a] / (d[a] - d[e]))[:, None]; ab, ae = o + r, o + len(c) + r
    return (np.vstack((p, p[a] * (1 - u) + p[b] * u, p[a] * (1 - w) + p[e] * w)), np.vstack((n, unit(n[a] * (1 - u) + n[b] * u), unit(n[a] * (1 - w) + n[e] * w))),
            np.vstack((f[~cross], np.stack((a, ab, ae), 1), np.stack((ab, b, e), 1), np.stack((ab, e, ae), 1))), np.r_[np.nonzero(~cross)[0], parent, parent, parent])

def shape(lod, draw):
    """Whatever draw(model) draws, as one Mesh: for hand-made panels that are to be cut, painted and shaded like the rest."""
    m = Model(lod); draw(m); parts = [Mesh(p + np.array(m.pivots[k]), n, f) for k, mats in m.parts.items() for l in mats.values() for p, n, f in l]
    out = parts[0]
    for x in parts[1:]: out = out + x
    return out

empty = Mesh(np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int))
kinds = {5120: '<i1', 5121: '<u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
wide = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)

def read_glb(path):
    b = Path(path).read_bytes(); n = struct.unpack_from('<I', b, 12)[0]
    g, base = json.loads(b[20:20 + n]), 28 + n
    def array(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; w = wide[a['type']]; t = np.dtype(kinds[a['componentType']])
        o = base + v.get('byteOffset', 0) + a.get('byteOffset', 0); step = v.get('byteStride') or w * t.itemsize
        if step == w * t.itemsize: out = np.frombuffer(b, t, a['count'] * w, o).reshape(-1, w)
        else: out = np.ndarray((a['count'], w), t, b, o, (step, t.itemsize)).copy()
        if a.get('normalized'): out = out / np.iinfo(t).max
        return out
    out = []
    def visit(i, m):
        d = g['nodes'][i]
        if 'matrix' in d: k = np.array(d['matrix'], float).reshape(4, 4).T
        else:
            x, y, z, w = d.get('rotation', (0, 0, 0, 1)); k = np.eye(4)
            k[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) * np.array(d.get('scale', (1, 1, 1)))
            k[:3, 3] = d.get('translation', (0, 0, 0))
        m = m @ k
        if 'mesh' in d:
            for p in g['meshes'][d['mesh']]['primitives']:
                if p.get('mode', 4) != 4: continue
                at = p['attributes']; pos = array(at['POSITION']).astype(float)
                f = array(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(pos)).reshape(-1, 3)
                q = pos @ m[:3, :3].T + m[:3, 3]
                if 'NORMAL' in at: nn = unit(array(at['NORMAL']).astype(float) @ np.linalg.inv(m[:3, :3]))
                else:
                    a, bb, c = q[f].transpose(1, 0, 2); fn = np.cross(bb - a, c - a); nn = np.zeros_like(q)
                    for j in range(3): np.add.at(nn, f[:, j], fn)
                    nn = unit(nn)
                if np.linalg.det(m[:3, :3]) < 0: f = f[:, ::-1]
                uv = array(at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else np.zeros((len(q), 2))
                mat = g['materials'][p['material']].get('name', '') if 'material' in p else ''
                out.append(dict(node=d.get('name', ''), mat=mat, p=q, n=nn, f=f, uv=uv, m=p.get('material', 0)))
        for c in d.get('children', []): visit(c, m)
    for i in g['scenes'][g.get('scene', 0)]['nodes']: visit(i, np.eye(4))
    return out, g, b, base

skin = re.compile(r'paint|glass|chrome|lamp|light|head|tail|gloss|varnish|window|rubber|reflector', re.I)
inner = re.compile(r'seat|dash|console|shell|steer|cloth|couch|floor|tire|tyre|pneumatic|disc|caliper|bolt|sew|speaker|pedal|belt|wood|plastic45|whiteplastic|griglia', re.I)
def master(name, most=420000):
    """Some originals run to millions of triangles. Keep one lighter copy beside them, close enough that no eye could tell."""
    full, light = sources / f'{name}.glb', sources / f'{name}-light.glb'
    if light.exists(): return light       # the heavy original may be deleted once this is made
    prims, *_ = read_glb(full); total = sum(len(q['f']) for q in prims)
    if total <= most * 1.4: return full
    import unreal
    every = np.vstack([q['p'] for q in prims]); unit_ = np.ptp(every, axis=0).max() / 4.5   # what a metre is in this file
    keep = [.25 if inner.search(q['node'] + q['mat']) else 6 if skin.search(q['mat']) else 1 for q in prims]
    out = simplify([(Mesh(q['p'] / unit_, q['n'], q['f']), k, False) for q, k in zip(prims, keep)], most, name=f'{name} master', max=.05)
    unreal.write(light, [(q['node'], q['mat'], q['p'], q['n'], q['uv'], f) for q, f in zip(prims, out) if len(f)], dict(source=name)); return light

def simplify(items, budget, name='model', **options):
    """items: (mesh, keep, fixed). Returns new triangles for each, sharing one error across them all."""
    head = dict(name=name, budget=budget, parts=[dict(verts=len(m.p), count=m.f.size, keep=k, fixed=x) for m, k, x in items], **{'scale': 1., **options})
    j = json.dumps(head).encode(); j += b' ' * (-len(j) % 4); a, b = scratch / 'reduce-in.bin', scratch / 'reduce-out.bin'
    with open(a, 'wb') as f:
        f.write(struct.pack('<I', len(j)) + j)
        for m, _, _ in items: f.write(m.p.astype('<f4').tobytes() + m.n.astype('<f4').tobytes() + m.f.astype('<u4').tobytes())
    subprocess.run(['node', '--max-old-space-size=8000', str(here / 'simplify.mjs'), str(a), str(b)], check=True)
    d = b.read_bytes(); n = struct.unpack_from('<I', d)[0]; counts = json.loads(d[4:4 + n]); o = 4 + n; out = []
    for c in counts: out.append(np.frombuffer(d, '<u4', c, o).reshape(-1, 3).astype(int)); o += 4 * c
    a.unlink(); b.unlink(); return out

class Source:
    """One outside model, already scaled, turned and grounded. `take` hands geometry over once, so leftovers show."""
    def __init__(self, name, turn=0, length=None, drop=None, flip=False, ground=None, squash=(1, 1, 1), lift=0, axes=None, aside=0):
        self.name = name
        prims, self.doc, self.raw, self.base = read_glb(master(name))
        if axes is not None:
            for q in prims: q['p'], q['n'] = q['p'] @ np.array(axes, float).T, q['n'] @ np.array(axes, float).T
        rx = re.compile(drop, re.I) if drop else None
        self.prims = [q for q in prims if not (rx and rx.search(q['node'] + '|' + q['mat']))]
        a = np.radians(turn); c, s = np.cos(a), np.sin(a); r = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T
        for q in self.prims: q['p'], q['n'] = q['p'] @ r, q['n'] @ r
        every = np.vstack([q['p'][np.unique(q['f'])] for q in self.prims]); lo, hi = every.min(0), every.max(0)
        k = length / (hi[2] - lo[2]) if length else 1
        mid = np.array(((lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2))
        low = lo[1]
        if ground:
            g = re.compile(ground, re.I); low = min(q['p'][:, 1].min() for q in self.prims if g.search(q['node'] + '|' + q['mat']))
        mid[1] = low; k = np.array(squash) * k
        if flip: k = k * (-1, 1, 1)
        for q in self.prims:
            q['p'] = (q['p'] - mid) * k + (aside, lift, 0); q['n'] = unit(q['n'] / k); q['f0'], q['id'] = q['f'], np.arange(len(q['f']))
            if flip: q['f'] = q['f'][:, ::-1]
        self.size = (hi - lo) * np.abs(k)
    def look(self):
        for q in self.prims:
            if len(q['f']):
                v = q['p'][np.unique(q['f'])]; print(f"  {q['node'][:44]:44} {q['mat'][:26]:26} {len(q['f']):7} {np.round(v.min(0), 2)} {np.round(v.max(0), 2)}")
    def rgb(self, q):
        """Mean colour under each triangle, 0 to 255, from the picture that came with the material."""
        if 'rgb' not in q:
            from PIL import Image
            f = sources / f"{self.name}-{q['mat']}.png"
            im = np.asarray((Image.open(f) if f.exists() else self.image(q['mat'])).convert('RGB').resize((1024, 1024), 0)).astype(float)
            uv = q['uv']; c = uv[q['f0']].mean(1, keepdims=True); s = np.concatenate((c, uv[q['f0']] * .7 + c * .3), 1) % 1
            q['rgb'] = np.median(im[np.minimum((s[..., 1] * 1024).astype(int), 1023), np.minimum((s[..., 0] * 1024).astype(int), 1023)], axis=1)
        return q['rgb'][q['id']]
    def take(self, mat='', node='', where=None, piece=None, keep=False, colour=None):
        m, d = re.compile(mat, re.I), re.compile(node, re.I); out = []
        for q in self.prims:
            if not len(q['f']) or not m.search(q['mat']) or not d.search(q['node']): continue
            part = Mesh(q['p'], q['n'], q['f']); mask = np.ones(len(q['f']), bool)
            if where is not None: mask &= where(part.c)
            if colour is not None and mask.any(): mask &= colour(*self.rgb(q).T)
            if piece is not None and mask.any():
                sub = part.only(mask); mask[np.nonzero(mask)[0]] = sub.pieces(piece)
            if not mask.any(): continue
            out.append(part.only(mask))
            if not keep: q['f'], q['id'] = q['f'][~mask], q['id'][~mask]
        r = empty
        if out:
            o, ps, ns, fs = 0, [], [], []
            for x in out: ps.append(x.p); ns.append(x.n); fs.append(x.f + o); o += len(x.p)
            r = Mesh(np.vstack(ps), np.vstack(ns), np.vstack(fs)).weld()
        return r
    def cut(self, way, at):
        """Slice the whole source along a plane before sharing it out."""
        for q in self.prims:
            if len(q['f']): q['p'], q['n'], q['f'], old = cut(q['p'], q['n'], q['f'], way, at); q['id'] = q['id'][old]
    def image(self, material, channel='baseColorTexture'):
        """The decoded base colour picture of a material, for sources that keep their livery in a texture."""
        import io
        from PIL import Image
        m = next(x for x in self.doc['materials'] if x.get('name') == material)
        t = m['pbrMetallicRoughness'][channel]['index']; im = self.doc['images'][self.doc['textures'][t]['source']]
        v = self.doc['bufferViews'][im['bufferView']]; o = self.base + v.get('byteOffset', 0)
        return Image.open(io.BytesIO(self.raw[o:o + v['byteLength']]))

def library():
    """Build the small native occlusion baker once per change."""
    src, lib = here / 'occlude.cpp', scratch / ('occlude.dylib' if sys.platform == 'darwin' else 'occlude.so')
    if not lib.exists() or lib.stat().st_mtime < src.stat().st_mtime:
        subprocess.run(['c++', '-O3', '-std=c++17', '-shared', '-fPIC', '-o', str(lib), str(src)], check=True)
    return ctypes.CDLL(str(lib))

def seen(tri_p, tri_f, p, f, rays=72, far=9., low=.35, high=7.):
    """Whether somebody standing or driving nearby could see the front of each triangle."""
    ptr = lambda a, t: a.ctypes.data_as(ctypes.POINTER(t)); F, U = ctypes.c_float, ctypes.c_uint32
    tri_p, p = (np.ascontiguousarray(a, np.float32) for a in (tri_p, p)); tri_f, f = (np.ascontiguousarray(a, np.uint32) for a in (tri_f, f)); out = np.zeros(len(f), np.int32)
    library().seen(ptr(tri_p, F), ptr(tri_f, U), len(tri_f), ptr(p, F), ptr(f, U), len(f), rays, F(far), F(low), F(high), ptr(out, ctypes.c_int32)); return out > 0

def occlusion(tri_p, tri_f, p, n, rays=64, reach=1.1, bias=.0035, road=0.):
    ptr = lambda a, t: a.ctypes.data_as(ctypes.POINTER(t))
    tri_p, p, n = (np.ascontiguousarray(a, np.float32) for a in (tri_p, p, n)); tri_f = np.ascontiguousarray(tri_f, np.uint32); out = np.zeros(len(p), np.float32)
    f = library().occlude; F = ctypes.c_float
    f(ptr(tri_p, F), ptr(tri_f, ctypes.c_uint32), len(tri_f), ptr(p, F), ptr(n, F), len(p), rays, F(reach), F(bias), F(road), ptr(out, F))
    return out

from export import TrafficModel

class Kit(TrafficModel):
    """A Model that also accepts outside meshes, reduces them together to a budget and shades its own hollows."""
    see_through = ('Glass', 'Lens', 'Privacy', 'RedGlass', 'BusGlass')
    # How much an error shows, against the same error in the paint: nobody studies a tyre or the far side of a seat.
    worth = dict(Glass=.8, Privacy=.8, Tint=.8, Lens=.4, Tyre=.3, Rim=.5, RimDark=.4, Disc=.12, Caliper=.12, Cabin=.12, Seat=.14, Headlining=.12, Reflector=.25, Head=.35, Tail=.4, Brake=.4, Amber=.3, Reverse=.3, RedLens=.35, RedGlass=.4, Plastic=.4, Gloss=.5, Satin=.6, Chrome=.6, Mirror=.4)
    def __init__(self, lod):
        super().__init__(lod); self.raw = defaultdict(lambda: defaultdict(list)); self.extra = {}
    def put(self, part, material, mesh, keep=1., fixed=False, pivot=None):
        if not mesh: return
        self.pivots.setdefault(part, tuple(np.round(mesh.middle if pivot is None else pivot, 4)) if part != 'Body' else (0, 0, 0))
        self.raw[part][material].append((mesh, keep * self.worth.get(material, 1), fixed))
    def slide(self, dz):
        """Move the finished vehicle along the road, so its middle is at nought."""
        self.pivots = {k: (x, y, z + dz) if k != 'Body' else (x, y, z) for k, (x, y, z) in self.pivots.items()}
        for part, mats in self.raw.items():
            for l in mats.values(): l[:] = [(m.shift((0, 0, dz)), k, x) for m, k, x in l]
        for mats in [self.parts['Body']]:
            for l in mats.values(): l[:] = [(p + np.array((0, 0, dz)), n, f) for p, n, f in l]
    def built(self): return sum(len(f) for p in self.parts.values() for c in p.values() for _, _, f in c)
    def reduce(self, budget, **options):
        """`budget` counts the whole model, including what was drawn by hand. What nobody can see goes first."""
        items = [(part, mat, m, keep, fixed) for part, mats in self.raw.items() for mat, l in mats.items() for m, keep, fixed in l]
        solid = [m for _, mat, m, _, _ in items if mat not in self.see_through]; at = np.cumsum([0] + [len(m.p) for m in solid])
        if solid and self.lod == 0:
            P, F = np.vstack([m.p for m in solid]), np.vstack([m.f + o for m, o in zip(solid, at)])
            # Trace every part together. Rebuilding the same tree for each piece of trim
            # took longer than tracing the rays. Moving wheels must stay complete.
            static = [m for a, _, m, _, _ in items if not a.startswith('Wheel')]
            if static:
                offsets = np.cumsum([0] + [len(m.p) for m in static])
                visible = seen(P, F, np.vstack([m.p for m in static]),
                               np.vstack([m.f + o for m, o in zip(static, offsets)]))
                mask = iter(np.split(visible, np.cumsum([len(m) for m in static])[:-1]))
                items = [(a, b, m if a.startswith('Wheel') else m.only(next(mask)), k, x)
                         for a, b, m, k, x in items]
        items = [(a, b, m.weld(), k, x) for a, b, m, k, x in items if m]
        if not items: return
        faces = simplify([(m, k, x) for _, _, m, k, x in items], max(300, budget - self.built()), **options)
        tally = defaultdict(lambda: [0, 0])
        for (part, mat, m, _, _), f in zip(items, faces):
            tally[mat][0] += len(m); tally[mat][1] += len(f)
            if not len(f): continue
            u, inv = np.unique(f, return_inverse=True)
            self.parts[part][mat].append((m.p[u] - np.array(self.pivots[part]), m.n[u], inv.reshape(-1, 3)))
        self.raw.clear(); print('   ', ' '.join(f'{k} {b}/{a}' for k, (a, b) in sorted(tally.items(), key=lambda t: -t[1][1])))
    def shade(self, rays=64, reach=1.1, road=0., floor=.0):
        """Per-vertex openness to the sky, stored beside each chunk and written as _AO."""
        ps, fs, o = [], [], 0
        for part, mats in self.parts.items():
            for mat, chunks in mats.items():
                if mat in self.see_through: continue
                for p, _, f in chunks: ps.append(p + self.pivots[part]); fs.append(f + o); o += len(p)
        P, F = np.vstack(ps), np.vstack(fs)
        groups = {(part, mat): chunks for part, mats in self.parts.items() for mat, chunks in mats.items()}
        p = np.vstack([v + self.pivots[part] for (part, _), chunks in groups.items() for v, _, _ in chunks])
        n = np.vstack([vn for chunks in groups.values() for _, vn, _ in chunks])
        shade = np.maximum(floor, occlusion(P, F, p, n, rays, reach, road=road))
        sizes = [sum(len(v) for v, _, _ in chunks) for chunks in groups.values()]
        self.open = dict(zip(groups, np.split(shade, np.cumsum(sizes)[:-1])))
