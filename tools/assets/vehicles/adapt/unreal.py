"""Read uncooked Unreal 4.26 packages from the CARLA content repository: skeletal meshes, static meshes and textures.
Only geometry, slot names, bones and colour pictures are read, and written out again as plain GLB and PNG."""
import io
import json
import re
import struct
import zlib
import numpy as np

class Reader:
    def __init__(self, b, o=0): self.b, self.o = b, o
    def u(self, f):
        v = struct.unpack_from('<' + f, self.b, self.o); self.o += struct.calcsize('<' + f)
        return v if len(v) > 1 else v[0]
    def text(self):
        n = self.u('i')
        if n < 0: t = self.b[self.o:self.o - 2 * n].decode('utf-16le', 'replace'); self.o -= 2 * n
        else: t = self.b[self.o:self.o + n].decode('latin-1'); self.o += n
        return t.rstrip('\0')

class Package:
    """Name, import and export tables. Export data stays where it is."""
    def __init__(self, path):
        b = self.b = open(path, 'rb').read(); r = Reader(b)
        assert r.u('I') == 0x9E2A83C1, 'not an Unreal package'
        r.u('i'); r.u('i'); self.version = r.u('i'); r.u('i')
        for _ in range(r.u('i')): r.u('4I'); r.u('i')
        r.u('i'); r.text(); flags = r.u('I'); n, names = r.u('2i')
        if not flags & 0x80000000 and self.version >= 516: r.text()
        r.u('2i'); exports, eo, imports, io_, depends = r.u('5i')
        r = Reader(b, names); self.names = []
        for _ in range(n): self.names.append(r.text()); r.u('I')
        step = (eo - io_) // imports if imports else 28; self.imports = []
        for k in range(imports):
            r = Reader(b, io_ + step * k); r.u('2i'); kind = self.name(r); r.u('i'); self.imports.append((kind, self.name(r)))
        step = (depends - eo) // exports; self.exports = []
        for k in range(exports):
            r = Reader(b, eo + step * k); kind = r.u('i'); r.u('3i'); name = self.name(r); r.u('I'); size, at = r.u('2q')
            self.exports.append((self.imports[-kind - 1][1] if kind < 0 else '', name, at, size))
    def name(self, r):
        i, n = r.u('2i'); return (self.names[i] if 0 <= i < len(self.names) else '?') + (f'_{n - 1}' if n else '')

def inflate(b):
    """Every zlib bulk-data block in a package."""
    for m in re.finditer(re.escape(b'\xc1\x83\x2a\x9e\0\0\0\0'), b):
        chunk, packed, full = struct.unpack_from('<3q', b, m.start() + 8)
        if chunk != 131072 or not 0 < packed < len(b): continue
        n = (full + chunk - 1) // chunk; p = m.start() + 32 + 16 * n; out = bytearray()
        for k in range(n): c = struct.unpack_from('<q', b, m.start() + 32 + 16 * k)[0]; out += zlib.decompress(b[p:p + c]); p += c
        yield bytes(out)

def picture(path):
    from PIL import Image
    b, g, r, _ = Image.open(io.BytesIO(max(inflate(open(path, 'rb').read()), key=len))).convert('RGBA').split()  # blue comes first
    return Image.merge('RGB', (r, g, b))

def ours(p):
    """Unreal's centimetres, X forward, Y right, Z up to our metres, -Z forward, +X right, +Y up."""
    return np.stack((p[:, 1], p[:, 2], -p[:, 0]), 1)

def face_out(p, n, f):
    a, b, c = p[f].transpose(1, 0, 2); fn = np.cross(b - a, c - a)
    return f[:, ::-1] if ((fn * n[f].mean(1)).sum(1) < 0).mean() > .5 else f

def slots(pkg, at, size):
    """Material slots: object index, slot name, flag, imported name, streaming data. 48 bytes each."""
    best = []; b = pkg.b
    for o in range(at, at + min(size, 200000)):
        n = struct.unpack_from('<i', b, o)[0]
        if not len(best) < n <= 40 or o + 4 + 48 * n > len(b): continue
        out = []
        for k in range(n):
            i, a, d = struct.unpack_from('<3i', b, o + 4 + 48 * k)
            if not (i == 0 or 0 < -i <= len(pkg.imports) and 'Material' in pkg.imports[-i - 1][0]) or not 0 < a < len(pkg.names) or not 0 <= d < 500: break
            out.append(pkg.imports[-i - 1][1] if i else pkg.names[a])
        if len(out) == n: best = out
    return best

def bones(pkg, at, size):
    b = pkg.b
    for o in range(at, at + min(size, 400000)):
        n = struct.unpack_from('<i', b, o)[0]
        if not 2 <= n <= 300: continue
        r = Reader(b, o + 4); names, parents = [], []
        for k in range(n):
            i, num, up = r.u('3i')
            if not (0 <= i < len(pkg.names) and 0 <= num < 1000 and (up == -1 if k == 0 else 0 <= up < k)): break
            names.append(pkg.names[i]); parents.append(up)
            m = struct.unpack_from('<i', b, r.o)[0]     # editor packages keep an export name too
            if 0 <= m < 200 and (m == 0 or b[r.o + 3 + m] == 0): r.o += 4 + m
        if len(names) < n or r.u('i') != n: continue
        world = []
        for k in range(n):
            t = r.u('10f'); q, p = np.array(t[:4]), np.array(t[4:7])
            if parents[k] >= 0:
                Q, P = world[parents[k]]; u, w = Q[:3], Q[3]; p = P + p + 2 * np.cross(u, np.cross(u, p) + w * p)
                q = np.r_[w * q[:3] + q[3] * u + np.cross(u, q[:3]), w * q[3] - u @ q[:3]]
            world.append((q, p))
        return names, [p for _, p in world]
    return [], []

def skeletal(path):
    """Level 0 of a skeletal mesh as (bone, slot, positions, normals, uv, triangles), split by the bone that owns each triangle."""
    pkg = Package(path); _, name, at, size = max(pkg.exports, key=lambda e: e[3]); b = pkg.b; end = at + size
    a = np.frombuffer(b, np.uint8).astype(np.int64); i32 = lambda o: a[o] | a[o + 1] << 8 | a[o + 2] << 16 | a[o + 3] << 24
    found = []
    for lo in range(at, end - 200, 4000000):        # a vertex array is a count, 124 bytes a vertex, then flag, bone map and the count again
        o = np.arange(lo, min(lo + 4000000, end - 200)); c = i32(o); k = (c >= 3) & (c < 400000); o, c = o[k], c[k]
        f = o + 4 + 124 * c; k = f + 16 < end; o, c, f = o[k], c[k], f[k]; flag, nb = i32(f), i32(f + 4)
        k = (flag <= 1) & (nb >= 1) & (nb <= 1024) & (f + 12 + 2 * nb < end); o, c, f, nb = o[k], c[k], f[k], nb[k]
        k = i32(f + 8 + 2 * nb) == c; found += zip(o[k].tolist(), c[k].tolist(), f[k].tolist(), nb[k].tolist())
    parts, last = [], 0
    for o, c, f, nb in sorted(found):
        if o < last: continue
        base = struct.unpack_from('<I', b, o - 4)[0]
        if base == 0 and parts: break               # the next level of detail begins
        slot, first, tris = struct.unpack_from('<HII', b, o - 23); raw = np.frombuffer(b, np.uint8, 124 * c, o + 4).reshape(c, 124); v = raw[:, :88].copy().view('<f4')
        owner = raw[:, 88:112].copy().view('<u2')[np.arange(c), raw[:, 112:].argmax(1)]; owner = np.frombuffer(b, '<u2', nb, f + 8)[np.minimum(owner, nb - 1)]
        parts.append((slot, first, tris, base, v, owner)); last = f
    total = 3 * sum(p[2] for p in parts); most = max(p[3] + len(p[4]) for p in parts)
    for o in range(last, end - 4 * total - 4):
        if struct.unpack_from('<i', b, o)[0] == total:
            index = np.frombuffer(b, '<u4', total, o + 4)
            if index.max() < most: break
    names, where = bones(pkg, at, size); mats = slots(pkg, at, size); out = []
    for slot, first, tris, base, v, owner in parts:
        f = index[first:first + 3 * tris].astype(int).reshape(-1, 3) - base; p, n = ours(v[:, :3]) / 100, ours(v[:, 9:12]); f = face_out(p, n, f)
        for k in np.unique(owner[f[:, 0]]): out.append((names[k] if names else str(k), mats[slot] if slot < len(mats) else str(slot), p, n, v[:, 13:15], f[owner[f[:, 0]] == k]))
    return out, dict(zip(names, (ours(np.array([w]))[0] / 100 for w in where)))

def static(path):
    """The source mesh of a static mesh (FMeshDescription): (group, positions, normals, uv, triangles)."""
    d = max(inflate(open(path, 'rb').read()), key=len); o = 0
    def bits(o):
        n = struct.unpack_from('<i', d, o)[0]; w = (n + 31) // 32
        return np.nonzero(np.unpackbits(np.frombuffer(d, np.uint8, 4 * w, o + 4), bitorder='little')[:n])[0], n, o + 4 + 4 * w
    _, nv, o = bits(o); ids, ni, o = bits(o); corner = np.full(ni, -1); corner[ids] = np.frombuffer(d, '<i4', len(ids), o); o += 4 * len(ids)
    edges, _, o = bits(o); o += 8 * len(edges); polys, np_, o = bits(o); group = {}
    for k in polys: n = struct.unpack_from('<i', d, o)[0]; o += 4 + 4 * n; group[int(k)] = struct.unpack_from('<i', d, o)[0]; o += 4
    def array(name, count, width):
        k = o
        while (k := d.find(name, k + 1)) > 0:
            q = d.find(struct.pack('<2i', 4 * width, count), k, k + 64)
            if q > 0: return np.frombuffer(d, '<f4', count * width, q + 8).reshape(-1, width)
    P, N, T = array(b'Position', nv, 3), array(b'Normal', ni, 3), array(b'TextureCoordinate', ni, 2)
    for q in range(o, len(d) - 20):                 # triangles: three corners and their polygon
        n = struct.unpack_from('<i', d, q)[0]
        if not len(polys) <= n <= 4 * len(polys) + 4 or q + 4 + (n + 31) // 32 * 4 > len(d): continue
        ids, _, s = bits(q)
        if len(ids) < len(polys) or s + 16 * len(ids) > len(d): continue
        t = np.frombuffer(d, '<i4', 4 * len(ids), s).reshape(-1, 4)
        if t.min() >= 0 and t[:, :3].max() < ni and t[:, 3].max() < np_: break
    p, n = ours(P[corner]) / 100, ours(N); g = np.array([group[int(k)] for k in t[:, 3]])
    return [(k, p, n, T, face_out(p, n, t[g == k][:, :3])) for k in np.unique(g)]

def write(path, parts, note):
    """parts: (node, material, positions, normals, uv, triangles)."""
    data = bytearray(); g = dict(asset=dict(version='2.0', extras=note), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[{}]); mats = {}
    def put(a, kind, code):
        a = np.ascontiguousarray(a); g['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes)); data.extend(a.tobytes())
        g['accessors'].append(dict(bufferView=len(g['bufferViews']) - 1, componentType=code, count=len(a), type=kind, **(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if kind == 'VEC3' else {}))); return len(g['accessors']) - 1
    for node, mat, p, n, uv, f in parts:
        u, f = np.unique(f, return_inverse=True); m = mats.setdefault(mat, len(mats))
        if m == len(g['materials']): g['materials'].append(dict(name=mat))
        g['meshes'].append(dict(primitives=[dict(attributes=dict(POSITION=put(p[u].astype('<f4'), 'VEC3', 5126), NORMAL=put(n[u].astype('<f4'), 'VEC3', 5126), TEXCOORD_0=put(uv[u].astype('<f4'), 'VEC2', 5126)), indices=put(f.ravel().astype('<u4'), 'SCALAR', 5125), material=m)]))
        g['scenes'][0]['nodes'].append(len(g['nodes'])); g['nodes'].append(dict(name=node, mesh=len(g['meshes']) - 1))
    g['buffers'][0]['byteLength'] = len(data); j = json.dumps(g).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(j) + len(data), len(j), b'JSON') + j + struct.pack('<I4s', len(data), b'BIN\0') + data)
