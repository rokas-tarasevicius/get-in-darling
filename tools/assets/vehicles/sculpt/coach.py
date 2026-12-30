"""Model with texture coordinates, baked light, mirrored parts and per-vertex finishes.

Opaque materials without a shader of their own are written as one primitive a node, called Parts. Its COLOR_0 is
colour times baked light, so any viewer shows it correctly, with alpha 1 for what stands outdoors; COLOR_1 holds
light, roughness, metalness and grain. Every other material has its baked light in COLOR_0. Lamps use that for how
brightly each point shines."""
import json
import struct
import numpy as np
from geometry import Model, materials, unit

SWAP = {'L': 'R', 'R': 'L'}
SOLID = {}             # name: (colour bytes, roughness, metalness, grain)
LAMPS = ('Head', 'Daylight', 'Tail', 'Brake', 'Reverse', 'Amber', 'Hire', 'Reflector')


def solid(name, rgb, metal=0., rough=.5, grain=0.):
    SOLID[name] = tuple(bytes.fromhex(rgb)), rough, metal, grain


class Coach(Model):
    def __init__(self, lod=0):
        super().__init__(lod)
        self.both = False         # draw the offside, get the nearside free
        self.outdoors = False     # what is drawn now gets wet and dusty

    def other(self, name):
        return name[:-1] + SWAP[name[-1]] if name[-1] in SWAP and name != 'Body' else name

    def node(self, name='Body', pivot=(0, 0, 0)):
        super().node(name, pivot)
        if self.both:
            x, y, z = self.pivots[name]
            self.pivots.setdefault(self.other(name), (-x, y, z))

    def mesh(self, m, pos, faces, normals=None, uv=None, glow=None):
        p = np.asarray(pos, float).reshape(-1, 3)
        f = np.asarray(faces, int).reshape(-1, 3)
        assert np.isfinite(p).all(), (self.part, m, p[~np.isfinite(p).all(1)][:3])      # a line drawn off the edge of the body
        if normals is not None:
            normals = np.asarray(normals, float).reshape(-1, 3)
        part = self.parts[self.part][m]
        super().mesh(m, p, f, normals)
        p, n, f = part.pop()
        uv = np.zeros((len(p), 2)) if uv is None else np.asarray(uv, float)
        info = np.stack([np.full(len(p), float(self.outdoors)), np.ones(len(p)) if glow is None else np.asarray(glow, float)], 1)
        part.append((p, n, f, uv, info))
        if self.both:
            flip = (-1, 1, 1)
            # lettering in the maps must read the right way round on both sides
            self.parts[self.other(self.part)][m].append((p * flip, n * flip, f[:, ::-1], uv * ((-1, 1) if m == 'Rubber' else 1), info))

    def merged(self):
        """{(node, material): [positions, normals, faces, uv, info]} with unused points dropped."""
        out = {}
        for part, mats in self.parts.items():
            for m, chunks in mats.items():
                k, faces = 0, []
                for c in chunks:
                    faces.append(c[2] + k)
                    k += len(c[0])
                if not faces:
                    continue
                p, n, uv, info = (np.vstack([c[i] for c in chunks]) for i in (0, 1, 3, 4))
                f = np.vstack(faces)
                a, b, c = p[f].transpose(1, 0, 2)
                f = f[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-10]
                active, index = np.unique(f.ravel(), return_inverse=True)
                n = unit(n[active])
                n[np.linalg.norm(n, axis=1) < .99] = (0, 1, 0)
                out[part, m] = [p[active], n, index.reshape(-1, 3), uv[active], info[active]]
        return out

    def triangles(self):
        return sum(len(v[2]) for v in self.merged().values())

    def primitives(self, parts, shade):
        """Final vertex data by node: solids joined, colours filled in."""
        out = {part: {} for part in self.pivots}
        for (part, m), (p, n, f, uv, info) in parts.items():
            light = info[:, 1] if m in LAMPS else np.ones(len(p)) if shade is None else shade[part, m]
            if m in SOLID:
                rgb, rough, metal, grain = SOLID[m]
                v = np.array(rgb) / 255
                tint = np.where(v > .04045, ((v + .055) / 1.055) ** 2.4, v / 12.92)
                light = np.maximum(light, .006)
                a = np.column_stack([light[:, None] * tint, info[:, 0]])
                b = np.column_stack([light, np.full(len(p), rough), np.full(len(p), metal), np.full(len(p), grain)])
                q = out[part].setdefault('Parts', [np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int), None, np.zeros((0, 4)), np.zeros((0, 4))])
                q[2] = np.vstack([q[2], f + len(q[0])])
                for i, x in ((0, p), (1, n), (4, a), (5, b)):
                    q[i] = np.vstack([q[i], x])
            else:
                a = np.column_stack([light, light, light, np.ones(len(p))])
                out[part][m] = [p, n, f, uv if np.abs(uv).max() > 0 else None, a, None]
        return out

    def save(self, path, shade=None, parts=None):
        """shade: {(node, material): light 0..1 per vertex}."""
        prims = self.primitives(parts or self.merged(), shade)
        data = bytearray()
        doc = dict(asset=dict(version='2.0', generator='Get In, Darling coachworks'), scene=0, scenes=[dict(nodes=[])],
                   nodes=[], meshes=[], materials=[], buffers=[], bufferViews=[], accessors=[])
        used = []

        def array(values, typ, component, dtype, normalized=False):
            a = np.asarray(values, dtype=dtype)
            doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes,
                                           byteStride=a.nbytes // len(a), target=34963 if typ == 'SCALAR' else 34962))
            data.extend(a.tobytes())
            data.extend(b'\0' * (-len(data) % 4))
            acc = dict(bufferView=len(doc['bufferViews']) - 1, componentType=component, count=len(a), type=typ)
            if normalized:
                acc['normalized'] = True
            if typ == 'VEC3' and component == 5126 and not normalized:
                acc.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
            doc['accessors'].append(acc)
            return len(doc['accessors']) - 1
        byte = lambda x: np.clip(np.round(x * 255), 0, 255).astype('u1')
        word = lambda x: np.clip(np.round(x * 65535), 0, 65535).astype('<u2')
        count = 0
        for part, pivot in self.pivots.items():
            node = dict(name=part, translation=[float(v) for v in pivot])
            doc['scenes'][0]['nodes'].append(len(doc['nodes']))
            doc['nodes'].append(node)
            primitives = []
            for mat, (p, n, f, uv, a, b) in prims[part].items():
                if not len(f):
                    continue
                if mat not in used:
                    used.append(mat)
                    doc['materials'].append(materials.get(mat) or dict(name=mat, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=.5)))
                count += len(f)
                attributes = dict(POSITION=array(p.round(5), 'VEC3', 5126, '<f4'), NORMAL=array(n.round(5), 'VEC3', 5126, '<f4'),
                                  COLOR_0=array(byte(a), 'VEC4', 5121, 'u1', True) if b is None else array(word(a), 'VEC4', 5123, '<u2', True))
                if uv is not None:
                    attributes['TEXCOORD_0'] = array(uv.round(5), 'VEC2', 5126, '<f4')
                if b is not None:
                    attributes['COLOR_1'] = array(byte(b), 'VEC4', 5121, 'u1', True)
                primitives.append(dict(attributes=attributes, indices=array(f.ravel(), 'SCALAR', 5125, '<u4'), material=used.index(mat)))
            if primitives:
                node['mesh'] = len(doc['meshes'])
                doc['meshes'].append(dict(name=part, primitives=primitives))
        doc['buffers'].append(dict(byteLength=len(data)))
        header = json.dumps(doc, separators=(',', ':')).encode()
        header += b' ' * (-len(header) % 4)
        path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(header) + len(data), len(header), b'JSON')
                         + header + struct.pack('<I4s', len(data), b'BIN\0') + data)
        print(path.name, count, 'triangles', sum(len(v) for v in prims.values()), 'draws', flush=True)
        return count
