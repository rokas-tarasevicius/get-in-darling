"""Catmull-Clark limit surfaces and exact lookups on them. Runs inside Blender."""
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def subdivide(verts, faces, level, creases=None):
    """Limit positions, area-weighted normals and quads of a cage."""
    me = bpy.data.meshes.new('cage')
    me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces])
    if creases:
        index = {tuple(sorted(e.vertices)): e.index for e in me.edges}
        layer = me.attributes.new('crease_edge', 'FLOAT', 'EDGE')
        for (a, b), w in creases.items():
            layer.data[index[tuple(sorted((a, b)))]].value = w
    ob = bpy.data.objects.new('cage', me)
    bpy.context.scene.collection.objects.link(ob)
    mod = ob.modifiers.new('limit', 'SUBSURF')
    mod.levels = mod.render_levels = level
    mod.use_limit_surface = True
    mod.quality = 4
    mod.boundary_smooth = 'PRESERVE_CORNERS'
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    m = ev.to_mesh()
    p = np.empty(len(m.vertices) * 3, np.float32)
    m.vertices.foreach_get('co', p)
    n = np.empty(len(m.vertices) * 3, np.float32)
    m.vertex_normals.foreach_get('vector', n)
    q = np.empty(len(m.loops), np.int32)
    m.loops.foreach_get('vertex_index', q)
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(me)
    return p.reshape(-1, 3).astype(float), n.reshape(-1, 3).astype(float), q.reshape(-1, 4)


class Surface:
    """A dense limit mesh with interpolated normals, looked up by ray or by nearest point."""

    def __init__(self, p, n, q):
        self.p, self.n = p, n
        self.tri = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        self.tree = BVHTree.FromPolygons(p.tolist(), self.tri.tolist(), all_triangles=True)

    def _normal(self, hit, index):
        a, b, c = self.tri[index]
        pa, pb, pc = self.p[a], self.p[b], self.p[c]
        v0, v1, v2 = pb - pa, pc - pa, np.asarray(hit) - pa
        d00, d01, d11 = v0 @ v0, v0 @ v1, v1 @ v1
        d20, d21 = v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01
        if den < 1e-18:
            return self.n[a]
        v, w = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        m = self.n[a] * (1 - v - w) + self.n[b] * v + self.n[c] * w
        return m / np.linalg.norm(m)

    def nearest(self, pts):
        """Closest surface points and their normals."""
        pts = np.asarray(pts, float).reshape(-1, 3)
        pos, nrm = np.empty_like(pts), np.empty_like(pts)
        for i, x in enumerate(pts):
            hit, _, index, _ = self.tree.find_nearest(Vector(x))
            pos[i], nrm[i] = hit, self._normal(hit, index)
        return pos, nrm

    def cast(self, origins, direction, reach=20.):
        """First hit along a direction. Misses come back as nan."""
        origins = np.asarray(origins, float).reshape(-1, 3)
        d = np.broadcast_to(np.asarray(direction, float), origins.shape)
        pos, nrm = np.full_like(origins, np.nan), np.full_like(origins, np.nan)
        for i, (o, v) in enumerate(zip(origins, d)):
            hit, _, index, _ = self.tree.ray_cast(Vector(o), Vector(v), reach)
            if hit is not None:
                pos[i], nrm[i] = hit, self._normal(hit, index)
        return pos, nrm
