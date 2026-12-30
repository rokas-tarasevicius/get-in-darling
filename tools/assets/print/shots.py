"""Product photography for the adverts, posters and pub signs. Runs inside Blender.

  Blender -b --factory-startup -P tools/assets/print/shots.py -- --models <Poly Haven glTF folders> --labels <dir from labels.py> --out <dir> [--only bust,ad_radio] [--draft]

Models are CC0 from polyhaven.com, 1k glTF, one folder each. Everything else is built here.
"""
import argparse
import math
import os
import random
import sys

import bpy
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('--models', required=True)
ap.add_argument('--labels', default='')
ap.add_argument('--out', required=True)
ap.add_argument('--only', default='')
ap.add_argument('--draft', action='store_true')
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
SHOTS = {}


def shot(name, w, h, samples=160, clear=False):
    def keep(fn):
        SHOTS[name] = (w, h, samples, clear, fn)
        return fn
    return keep


# ------------------------------------------------------------------ studio

def colour(c, a=1.0):
    """sRGB hex to linear."""
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v], a)


def studio(w, h, samples, clear):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    s.cycles.device = 'GPU'
    s.cycles.samples = 24 if A.draft else samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 14
    s.cycles.transmission_bounces = 14
    s.cycles.transparent_max_bounces = 16
    s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = (w // 2, h // 2) if A.draft else (w, h)
    s.render.film_transparent = clear
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    return s


def world(c='#000000', strength=1.0, hdri=0.0, turn=0.0):
    """A plain colour, with the studio HDRI mixed in for things that need something to reflect."""
    t = bpy.context.scene.world.node_tree
    bg = t.nodes.get('Background') or t.nodes.new('ShaderNodeBackground')
    out = t.nodes.get('World Output') or t.nodes.new('ShaderNodeOutputWorld')
    bg.inputs['Color'].default_value = colour(c)
    bg.inputs['Strength'].default_value = strength
    if not hdri:
        t.links.new(bg.outputs[0], out.inputs['Surface'])
        return
    env = t.nodes.new('ShaderNodeTexEnvironment')
    folder = os.path.join(A.models, 'studio_small_09')
    env.image = bpy.data.images.load(os.path.join(folder, next(f for f in os.listdir(folder) if f.endswith('.hdr'))))
    spin, coord = t.nodes.new('ShaderNodeMapping'), t.nodes.new('ShaderNodeTexCoord')
    spin.inputs['Rotation'].default_value[2] = math.radians(turn)
    t.links.new(coord.outputs['Generated'], spin.inputs[0])
    t.links.new(spin.outputs[0], env.inputs[0])
    two, add = t.nodes.new('ShaderNodeBackground'), t.nodes.new('ShaderNodeAddShader')
    two.inputs['Strength'].default_value = hdri
    t.links.new(env.outputs[0], two.inputs['Color'])
    t.links.new(bg.outputs[0], add.inputs[0])
    t.links.new(two.outputs[0], add.inputs[1])
    t.links.new(add.outputs[0], out.inputs['Surface'])


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()


def camera(at, target, lens=85, fstop=0.0, focus=None):
    cam = bpy.data.cameras.new('c')
    ob = bpy.data.objects.new('c', cam)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = at
    aim(ob, target)
    cam.lens = lens
    cam.clip_start = 0.01
    if fstop:
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = (Vector(focus or target) - ob.location).length
    bpy.context.scene.camera = ob
    return ob


def light(at, target, power, size=1.0, c='#ffffff', size_y=None, kind='AREA', hidden=True):
    data = bpy.data.lights.new('l', kind)
    data.energy = power
    data.color = colour(c)[:3]
    if kind == 'AREA':
        data.size = size
        if size_y:
            data.shape = 'RECTANGLE'
            data.size_y = size_y
    elif kind == 'SPOT':
        data.spot_size, data.spot_blend, data.shadow_soft_size = math.radians(size), 0.5, 0.05
    else:
        data.shadow_soft_size = size
    ob = bpy.data.objects.new('l', data)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = at
    aim(ob, target)
    ob.visible_camera = not hidden
    return ob


def sun(turn, tilt, power, c='#ffffff', soft=0.5):
    data = bpy.data.lights.new('sun', 'SUN')
    data.energy, data.color, data.angle = power, colour(c)[:3], math.radians(soft)
    ob = bpy.data.objects.new('sun', data)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = (math.radians(tilt), 0, math.radians(turn))


def stuff(c='#ffffff', rough=0.5, metal=0.0, **sockets):
    """A Principled material. Extra sockets by name with underscores, e.g. Transmission_Weight=1."""
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = colour(c) if isinstance(c, str) else c
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in sockets.items():
        b.inputs[k.replace('_', ' ')].default_value = colour(v) if isinstance(v, str) else v
    return m


def textured(path, rough=0.4, metal=0.0, **sockets):
    m = stuff('#ffffff', rough, metal, **sockets)
    t = m.node_tree
    img = t.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(path)
    img.extension = 'EXTEND'
    t.links.new(img.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def bump(m, scale, strength, detail=4.0, kind='ShaderNodeTexNoise', distance=0.02):
    t = m.node_tree
    n, b, co = t.nodes.new(kind), t.nodes.new('ShaderNodeBump'), t.nodes.new('ShaderNodeTexCoord')
    n.inputs['Scale'].default_value = scale
    if 'Detail' in n.inputs:
        n.inputs['Detail'].default_value = detail
    b.inputs['Strength'].default_value = strength
    b.inputs['Distance'].default_value = distance
    t.links.new(co.outputs['Object'], n.inputs['Vector'])
    t.links.new(n.outputs[0], b.inputs['Height'])
    t.links.new(b.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
    return m


def mesh(name, verts, faces, mat=None, uvs=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    if uvs:
        layer = me.uv_layers.new()
        for loop in me.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    me.update()
    return ob


def lathe(name, profile, mat, seg=128):
    """Spins (radius, height) points round z. U runs round, V runs up."""
    z0, z1 = min(p[1] for p in profile), max(p[1] for p in profile)
    verts, uvs, faces = [], [], []
    for r, z in profile:
        for i in range(seg + 1):
            a = 2 * math.pi * i / seg
            verts.append((r * math.cos(a), r * math.sin(a), z))
            uvs.append((i / seg, (z - z0) / max(1e-6, z1 - z0)))
    for j in range(len(profile) - 1):
        for i in range(seg):
            a = j * (seg + 1) + i
            faces.append((a, a + 1, a + seg + 2, a + seg + 1))
    return mesh(name, verts, faces, mat, uvs)


def curve_points(points, n=8):
    """Catmull-Rom through (r, z) points, so lathe work has no corners."""
    out = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = points[max(0, i - 1)], points[i], points[i + 1], points[min(len(points) - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t ** 3) for c in (0, 1)))
    return out + [points[-1]]


def cyc(mat, depth=6.0, wide=24.0, tall=16.0, radius=3.0, z=0.0):
    """Floor that bends up into a wall: no horizon."""
    prof = [(-20.0, 0.0), (depth, 0.0)] + [(depth + radius * math.sin(a), radius - radius * math.cos(a)) for a in [math.pi / 2 * i / 24 for i in range(1, 25)]] + [(depth + radius, tall)]
    verts, faces = [], []
    for y, h in prof:
        verts += [(-wide, y, h + z), (wide, y, h + z)]
    for i in range(len(prof) - 1):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    return mesh('cyc', verts, faces, mat)


def model(name, size, at=(0, 0, 0), turn=(0, 0, 0), sit=True, axis=None):
    """Imports a Poly Haven model, scaled so that its longest side (or `axis`) is `size`, standing on `at`."""
    folder = os.path.join(A.models, name)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(folder, next(f for f in os.listdir(folder) if f.endswith('.gltf'))))
    new = [o for o in bpy.data.objects if o not in before]
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    for o in new:
        if o.parent is None:
            o.parent = root
    root.rotation_euler = [math.radians(v) for v in turn]
    bpy.context.view_layer.update()

    def bounds():
        pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
        return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])
    lo, hi = bounds()
    span = hi - lo
    root.scale = [size / (span[axis] if axis is not None else max(span))] * 3
    bpy.context.view_layer.update()
    lo, hi = bounds()
    mid = (lo + hi) / 2
    root.location = Vector(at) - Vector((mid.x, mid.y, lo.z if sit else mid.z))
    bpy.context.view_layer.update()
    return root, [o for o in new if o.type == 'MESH']


def water():
    return stuff('#ffffff', 0.0, 0.0, Transmission_Weight=1.0, IOR=1.33)


# ------------------------------------------------------------------ things that are not at Poly Haven

CAN_R, CAN_H = 0.33, 1.26


def can(label, at=(0, 0, 0), turn=0.0, lean=0.0, drops=900, seed=1):
    """A slim drinks can with a printed wrap, covered in condensation."""
    root = bpy.data.objects.new('can', None)
    bpy.context.scene.collection.objects.link(root)
    skin = textured(label, 0.22, 0.35, Coat_Weight=0.6, Coat_Roughness=0.06)
    side = [(CAN_R, z) for z in (0.07, 0.3, 0.6, 0.9, 1.10)]
    body = lathe('body', side, skin)
    alu = stuff('#d9dcdf', 0.22, 1.0)
    base = lathe('base', curve_points([(0.0, 0.03), (0.20, 0.02), (0.245, 0.0), (0.27, 0.012), (0.318, 0.05), (CAN_R, 0.07)], 6), alu)
    neck = lathe('neck', curve_points([(CAN_R, 1.10), (0.322, 1.135), (0.272, 1.205), (0.266, 1.225)], 6) + [(0.276, 1.236), (0.278, 1.25), (0.270, 1.257), (0.260, 1.25), (0.252, 1.225), (0.235, 1.222), (0.0, 1.224)], alu)
    tab = lathe('tab', [(0.0, 1.228), (0.07, 1.228), (0.074, 1.236), (0.07, 1.243), (0.0, 1.243)], alu, 32)
    tab.scale = (1.5, 0.9, 1)
    parts = [body, base, neck, tab]
    r = random.Random(seed)
    wet = water()
    bead = bpy.data.meshes.new('bead')
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
    bm.to_mesh(bead)
    bm.free()
    bead.polygons.foreach_set('use_smooth', [True] * len(bead.polygons))
    bead.materials.append(wet)
    for _ in range(drops):
        a, z = r.uniform(0, 2 * math.pi), r.uniform(0.09, 1.08)
        s = min(0.026, 0.0035 + r.expovariate(1 / 0.0052))
        d = bpy.data.objects.new('drop', bead)
        bpy.context.scene.collection.objects.link(d)
        d.location = ((CAN_R + s * 0.10) * math.cos(a), (CAN_R + s * 0.10) * math.sin(a), z)
        d.rotation_euler = (0, 0, a)
        d.scale = (s * 0.55, s * r.uniform(0.85, 1.15), s * r.uniform(0.95, 1.5))
        parts.append(d)
    for p in parts:
        p.parent = root
    root.location = at
    root.rotation_euler = (0, math.radians(lean), math.radians(turn))
    return root


def slice_of(name, path, r, thick, at, turn):
    """A round of citrus: printed faces and a peel edge."""
    face = textured(path, 0.25, 0.0, Subsurface_Weight=0.35, Subsurface_Scale=0.03, Coat_Weight=0.5, Coat_Roughness=0.1)
    seg = 96
    verts, uvs, faces = [], [], []
    for z in (-thick / 2, thick / 2):
        verts.append((0, 0, z))
        uvs.append((0.5, 0.5))
        for i in range(seg):
            a = 2 * math.pi * i / seg
            verts.append((r * math.cos(a), r * math.sin(a), z))
            uvs.append((0.5 + 0.495 * math.cos(a), 0.5 + 0.495 * math.sin(a)))
    for i in range(seg):
        j = (i + 1) % seg
        faces += [(0, 1 + j, 1 + i), (seg + 1, seg + 2 + i, seg + 2 + j), (1 + i, 1 + j, seg + 2 + j, seg + 2 + i)]
    ob = mesh(name, verts, faces, face, uvs, smooth=False)
    ob.location = at
    ob.rotation_euler = [math.radians(v) for v in turn]
    return ob


def box(w, d, h, bevel, mat, at=(0, 0, 0)):
    verts = [(x * w / 2, y * d / 2, z * h) for z in (0, 1) for y in (-1, 1) for x in (-1, 1)]
    ob = mesh('box', verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], mat)
    m = ob.modifiers.new('b', 'BEVEL')
    m.width, m.segments = bevel, 8
    ob.location = at
    return ob


def swirl(mat, turns=3.6, r0=0.50, tube0=0.30, height=1.25, lobes=9):
    """Soft-serve: a fluted rope wound into a cone."""
    steps, ring = 520, 72
    verts, faces = [], []
    for i in range(steps + 1):
        t = i / steps
        a = t * turns * 2 * math.pi
        rad = r0 * (1 - t) ** 0.85 * (1 if t < 0.93 else max(0.0, (1 - t) / 0.07) ** 0.5)
        tube = tube0 * (1 - 0.72 * t) * (1 if t < 0.95 else max(0.01, ((1 - t) / 0.05) ** 0.7))
        z = height * t ** 0.92 + tube0 * 0.55
        centre = Vector((rad * math.cos(a), rad * math.sin(a), z))
        out = Vector((math.cos(a), math.sin(a), 0))
        up = Vector((0, 0, 1))
        for k in range(ring):
            b = 2 * math.pi * k / ring + a * 0.5
            flute = 1 + 0.115 * math.cos(lobes * b)
            verts.append(centre + (out * math.cos(b) + up * math.sin(b) * 0.92) * tube * flute)
    for i in range(steps):
        for k in range(ring):
            j = (k + 1) % ring
            faces.append((i * ring + k, i * ring + j, (i + 1) * ring + j, (i + 1) * ring + k))
    return mesh('swirl', verts, faces, mat)


# ------------------------------------------------------------------ the shots

@shot('bust', 1224, 1728, 128, True)
def bust():
    world('#000000', 0.0)
    model('marble_bust_01', 2.0, axis=2, turn=(0, 0, -28))
    light((-3.4, -2.2, 3.4), (0, 0, 1.2), 420, 1.2)
    light((3.2, 1.6, 2.2), (0, 0, 1.2), 230, 0.7)
    light((0.6, -4, 0.2), (0, 0, 1.0), 26, 3)
    camera((0, -7.2, 1.28), (0, 0, 0.86), 92)


@shot('cat', 1224, 1728, 96, True)
def cat():
    world('#ffffff', 0.05)
    model('concrete_cat_statue', 2.0, axis=2, turn=(0, 0, 0))
    light((-1.6, -3.4, 3.2), (0, 0, 1.1), 330, 0.6)
    light((2.8, 1.8, 2.4), (0, 0, 1.2), 260, 0.8)
    camera((0, -7.0, 1.2), (0, 0, 0.78), 82)


@shot('ad_tonic', 1152, 1728, 220)
def ad_tonic():
    world('#d8f0b8', 0.18, 0.5, 40)
    cyc(stuff('#8fc63d', 0.55), 1.4, radius=2.6)
    can(os.path.join(A.labels, 'tonic.png'), (0.02, 0, 0), 7, 0, 1100)
    model('food_lime_01', 0.40, (-0.62, 0.12, 0), (0, 0, 20))
    model('food_lime_01', 0.38, (0.60, 0.26, 0), (0, 70, 60))
    model('food_lime_01', 0.36, (0.46, -0.36, 0), (90, 10, 140))
    slice_of('s', os.path.join(A.labels, 'lime.png'), 0.185, 0.045, (-0.44, -0.40, 0.17), (76, 8, -24))
    light((-2.6, -2.2, 3.2), (0, 0, 0.6), 180, 1.6)
    light((2.4, 0.6, 1.6), (0, 0, 0.6), 90, 0.5, '#f4ffd8', 2.4)
    light((-1.9, 0.8, 0.9), (0, 0, 0.6), 50, 0.35, '#ffffff', 2.2)
    camera((0, -5.4, 0.94), (0, 0, 0.90), 88)


@shot('ad_watch', 1152, 1728, 220)
def ad_watch():
    world('#0d1a16', 0.25, 0.28, 120)
    cloth = bump(stuff('#12352a', 0.9, 0.0, Sheen_Weight=0.9, Sheen_Roughness=0.35), 1.6, 0.85, 3, distance=0.5)
    mesh('cloth', [(-8, -8, 0), (8, -8, 0), (8, 8, 0), (-8, 8, 0)], [(0, 1, 2, 3)], cloth)
    model('vintage_pocket_watch', 2.35, (0, 0.10, 0.02), (-90, 0, 14))
    light((-2.4, 2.2, 2.2), (0, 0, 0), 210, 0.8, '#ffe2b0')
    light((2.8, -0.8, 1.2), (0, 0, 0), 60, 0.5, '#cfe4ff', 2.6)
    light((0.5, 3.6, 3.2), (0, 0, 0), 90, 1.8, '#fff0d8')
    camera((0.2, -2.6, 6.2), (0, -0.02, 0), 84, 5.6, (0, -0.1, 0.16))


@shot('ad_radio', 1152, 1728, 160)
def ad_radio():
    world('#ff9a10', 0.42, 0.10, 200)
    cyc(stuff('#ff9500', 0.7, 0.0, Specular_IOR_Level=0.1), 1.6, radius=2.4)
    model('boombox', 1.62, (0, 0, 0), (0, 0, -16), axis=0)
    light((-3.2, -3.4, 4.2), (0, 0, 0.5), 360, 0.30, '#fff1d8')
    light((3, 0.4, 2.0), (0, 0, 0.5), 60, 1.2, '#ffd2a0')
    light((0, -5, 1.4), (0, 0, 0.5), 120, 2.4)
    camera((0, -6.4, 1.15), (0, 0, 0.60), 86)


@shot('ad_duck', 1152, 1728, 200)
def ad_duck():
    world('#cfeefa', 0.5, 0.35, 60)
    pool = bump(stuff('#2d9ec4', 0.03, 0.0, IOR=1.33, Specular_IOR_Level=0.6), 1.35, 0.55, 2.0, distance=0.35)
    mesh('pool', [(-9, -9, 0), (9, -9, 0), (9, 12, 0), (-9, 12, 0)], [(0, 1, 2, 3)], pool)
    model('rubber_duck_toy', 1.22, (0, 0, -0.12), (0, 0, 24))
    r = random.Random(4)
    film = stuff('#ffffff', 0.02, 0.0, Transmission_Weight=1.0, IOR=1.03, Thin_Film_Thickness=420.0, Thin_Film_IOR=1.35)
    for _ in range(70):
        a, d, s = r.uniform(0, 2 * math.pi), r.uniform(0.52, 1.5), 0.02 + r.expovariate(1 / 0.045)
        s = min(s, 0.17)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=s, location=(math.cos(a) * d, math.sin(a) * d * 0.8, s * 0.25))
        bpy.ops.object.shade_smooth()
        bpy.context.object.data.materials.append(film)
    light((-2.4, -1.6, 4.4), (0, 0, 0.3), 300, 2.2)
    light((2.6, 2.6, 2.6), (0, 0, 0.5), 160, 1.4, '#e9fbff')
    camera((0, -5.6, 2.75), (0, 0, 0.36), 74)


@shot('horse', 1040, 1040, 128, True)
def horse():
    world('#9fb4c8', 0.35)
    model('horse_statue_01', 2.0, turn=(0, 0, 0))
    light((-3, -3, 3.4), (0, 0, 0.9), 520, 1.6, '#ffe3b8')
    light((3, 2, 2.2), (0, 0, 0.9), 240, 1, '#a8c8ff')
    camera((0, -7, 1.35), (0, 0, 0.95), 88)


@shot('lion', 1040, 1040, 128, True)
def lion():
    world('#6b5a48', 0.4)
    model('lion_head', 2.0, turn=(0, 0, 0))
    light((-2.6, -3, 3.2), (0, 0, 1), 900, 1.4, '#ffe0a8')
    light((3, -1.4, 1.4), (0, 0, 1), 420, 1.0, '#ffc27a')
    camera((0, -7, 1.1), (0, 0, 1.0), 92)


@shot('ship', 1040, 1040, 128, True)
def ship():
    world('#b9c8d2', 0.6)
    model('dutch_ship_large_01', 2.4, turn=(0, 0, 62))
    light((-4, -3, 4), (0, 0, 1), 1500, 1.2, '#ffe2b0')
    light((3, 3, 2), (0, 0, 1), 400, 2, '#a8c8ff')
    camera((0, -8.4, 1.1), (0, 0, 1.12), 92)


# ---- for the big screen. Square.

@shot('scr_brio', 1024, 1024, 220, True)
def scr_brio():
    world('#ffe9a0', 0.35, 0.8, 30)
    can(os.path.join(A.labels, 'brio.png'), (0, 0, 0), -9, 9, 1300, 5)
    model('lemon', 0.44, (-0.58, -0.10, 0.02), (0, 0, 30))
    model('lemon', 0.40, (0.66, 0.02, 0.10), (0, 60, -50))
    slice_of('a', os.path.join(A.labels, 'orange.png'), 0.24, 0.05, (0.42, -0.42, 0.18), (74, -12, 26))
    slice_of('b', os.path.join(A.labels, 'orange.png'), 0.20, 0.045, (-0.40, -0.44, 0.14), (64, 14, -34))
    light((-2.4, -2.4, 2.8), (0, 0, 0.6), 190, 1.4)
    light((2.2, 0.8, 1.4), (0, 0, 0.6), 110, 0.4, '#ffffff', 2.4)
    light((-1.8, 1.0, 0.8), (0, 0, 0.6), 70, 0.3, '#fff2c0', 2.2)
    camera((0, -5.2, 0.86), (0, 0, 0.62), 82)


@shot('scr_scent', 1024, 1024, 320)
def scr_scent():
    world('#fff0dc', 0.55, 0.5, 300)
    cyc(stuff('#f1dcc0', 0.6), 1.0, radius=2.2)
    outer = box(0.86, 0.36, 0.98, 0.07, stuff('#ffffff', 0.0, 0.0, Transmission_Weight=1.0, IOR=1.5))
    box(0.72, 0.24, 0.80, 0.05, stuff('#e8912a', 0.0, 0.0, Transmission_Weight=1.0, IOR=1.36), (0, 0, 0.07))
    gold = stuff('#e8b765', 0.16, 1.0)
    lathe('collar', [(0.0, 0.975), (0.13, 0.975), (0.13, 1.05), (0.0, 1.05)], gold)
    lathe('cap', curve_points([(0.0, 1.05), (0.165, 1.05), (0.175, 1.06), (0.175, 1.38), (0.165, 1.395), (0.0, 1.40)], 6), gold)
    r = random.Random(3)
    petal = stuff('#fff4e6', 0.5, 0.0, Subsurface_Weight=0.6, Subsurface_Scale=0.05)
    for _ in range(30):
        a, d, s = r.uniform(0, 2 * math.pi), r.uniform(0.66, 1.8), r.uniform(0.13, 0.22)
        verts, faces, n = [], [], 9
        for j in range(n + 1):
            for i in range(n + 1):
                u, v = i / n * 2 - 1, j / n
                w = math.sin(math.pi * min(1, v * 0.95 + 0.04)) ** 0.6
                verts.append((u * w * s * 0.62, (v - 0.5) * s * 1.5, s * (0.22 * u * u + 0.34 * (v - 0.4) ** 2)))
        for j in range(n):
            for i in range(n):
                k = j * (n + 1) + i
                faces.append((k, k + 1, k + n + 2, k + n + 1))
        p = mesh('petal', verts, faces, petal)
        p.location = (math.cos(a) * d, math.sin(a) * d * 0.7 - 0.1, 0.01)
        p.rotation_euler = (r.uniform(-0.25, 0.25), r.uniform(-0.25, 0.25), r.uniform(0, 6.3))
    light((-2.6, 1.8, 1.9), (0, 0, 0.5), 300, 0.35, '#ffe0b8')
    light((2.4, -1.4, 2.6), (0, 0, 0.5), 60, 1.6, '#fff4e4')
    light((0, 2.2, 0.7), (0, 0, 0.55), 70, 1.0, '#ffd9a0')
    camera((0, -5.6, 1.05), (0, 0, 0.66), 74)


@shot('scr_churn', 1024, 1024, 200, True)
def scr_churn():
    world('#ffd6e4', 0.45, 0.45, 80)
    cream = stuff('#fff4e6', 0.32, 0.0, Subsurface_Weight=0.75, Subsurface_Scale=0.10, Coat_Weight=0.35, Coat_Roughness=0.2)
    s = swirl(cream)
    s.location = (0, 0, -0.10)
    s.rotation_euler[2] = math.radians(100)
    waffle = stuff('#d9954a', 0.55, 0.0, Subsurface_Weight=0.2, Subsurface_Scale=0.03)
    verts, faces, seg, rows = [], [], 240, 160
    for j in range(rows + 1):
        v = j / rows
        for i in range(seg):
            a = 2 * math.pi * i / seg
            line = min(abs(((a / (2 * math.pi) * 22 + v * 9) % 1) - 0.5), abs(((a / (2 * math.pi) * 22 - v * 9) % 1) - 0.5))
            rad = 0.05 + 0.72 * v + 0.022 * max(0.0, 1 - line / 0.14)
            verts.append((rad * math.cos(a), rad * math.sin(a), -1.95 + 2.12 * v))
    for j in range(rows):
        for i in range(seg):
            k = (i + 1) % seg
            faces.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    mesh('cone', verts, faces, waffle)
    r = random.Random(8)
    red = stuff('#d7263d', 0.12, 0.0, Coat_Weight=1.0)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.17, location=(0.02, -0.02, 1.41))
    bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(red)
    light((-2.8, -2.6, 3.4), (0, 0, 0.4), 260, 1.0)
    light((2.8, 0.2, 1.6), (0, 0, 0.4), 150, 0.8, '#ffc2d8', 2.6)
    camera((0, -7.6, 0.62), (0, 0, 0.34), 80)


@shot('scr_isola', 1024, 1024, 200)
def scr_isola():
    """Straight down on a swimming pool."""
    world('#bfe9ff', 0.6)
    floor = textured(os.path.join(A.labels, 'pool.png'), 0.8)
    mesh('floor', [(-4, -4, -0.75), (4, -4, -0.75), (4, 4, -0.75), (-4, 4, -0.75)], [(0, 1, 2, 3)], floor, [(0, 0), (1, 0), (1, 1), (0, 1)])
    # The surface: mostly clear, with the sky glinting off the ripples.
    m = bpy.data.materials.new('surface')
    m.use_nodes = True
    t = m.node_tree
    out = t.nodes['Material Output']
    clear, shine, mix, fres = t.nodes.new('ShaderNodeBsdfTransparent'), t.nodes.new('ShaderNodeBsdfGlossy'), t.nodes.new('ShaderNodeMixShader'), t.nodes.new('ShaderNodeFresnel')
    clear.inputs[0].default_value = (0.90, 0.99, 1.0, 1)
    shine.inputs['Roughness'].default_value = 0.05
    n, b = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 1.7, 2.0
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = 0.35, 0.25
    co = t.nodes.new('ShaderNodeTexCoord')
    fres.inputs['IOR'].default_value = 1.33
    for a, z in ((co.outputs['Object'], n.inputs['Vector']), (n.outputs[0], b.inputs['Height']), (b.outputs[0], shine.inputs['Normal']), (b.outputs[0], fres.inputs['Normal']), (fres.outputs[0], mix.inputs[0]), (clear.outputs[0], mix.inputs[1]), (shine.outputs[0], mix.inputs[2]), (mix.outputs[0], out.inputs['Surface'])):
        t.links.new(a, z)
    mesh('surface', [(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [(0, 1, 2, 3)], m)
    ring = textured(os.path.join(A.labels, 'ring.png'), 0.12, 0.0, Coat_Weight=1.0, Coat_Roughness=0.03)
    seg, sides, big, small = 160, 48, 0.62, 0.22
    verts, uvs, faces = [], [], []
    for i in range(seg + 1):
        a = 2 * math.pi * i / seg
        for k in range(sides + 1):
            c = 2 * math.pi * k / sides
            verts.append(((big + small * math.cos(c)) * math.cos(a), (big + small * math.cos(c)) * math.sin(a), small * math.sin(c) + 0.08))
            uvs.append((i / seg, k / sides))
    for i in range(seg):
        for k in range(sides):
            q = i * (sides + 1) + k
            faces.append((q, q + sides + 1, q + sides + 2, q + 1))
    mesh('ring', verts, faces, ring, uvs)
    skin = stuff('#b9764f', 0.5)
    flesh = []

    def limb(points, radii):
        for (a, b_), (r0, r1) in zip(zip(points, points[1:]), zip(radii, radii[1:])):
            a, b_ = Vector(a), Vector(b_)
            for q in range(25):
                f = q / 24
                bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r0 + (r1 - r0) * f, location=a.lerp(b_, f))
                flesh.append(bpy.context.object)
    limb([(0.10, -0.30, 0.20), (0.17, -0.74, 0.36), (0.21, -1.22, 0.10), (0.24, -1.38, 0.08)], [0.115, 0.095, 0.062, 0.058])
    limb([(-0.10, -0.30, 0.20), (-0.20, -0.76, 0.34), (-0.12, -1.20, 0.10), (-0.12, -1.36, 0.08)], [0.115, 0.095, 0.062, 0.058])
    limb([(0.22, 0.26, 0.26), (0.62, 0.20, 0.36), (0.94, 0.02, 0.10)], [0.075, 0.056, 0.052])
    limb([(-0.22, 0.26, 0.26), (-0.60, 0.34, 0.36), (-0.92, 0.50, 0.12)], [0.075, 0.056, 0.052])
    # Melt the balls into one body, or every joint shows.
    bpy.ops.object.select_all(action='DESELECT')
    for ob in flesh:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = flesh[0]
    bpy.ops.object.join()
    body = bpy.context.object
    melt = body.modifiers.new('melt', 'REMESH')
    melt.mode, melt.voxel_size, melt.use_smooth_shade = 'VOXEL', 0.011, True
    soft = body.modifiers.new('soft', 'SMOOTH')
    soft.factor, soft.iterations = 0.6, 26
    body.data.materials.append(skin)
    suit = stuff('#e8402c', 0.6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.30, location=(0, -0.05, 0.12))
    torso = bpy.context.object
    torso.scale = (0.78, 1.30, 0.55)
    bpy.ops.object.shade_smooth()
    torso.data.materials.append(suit)
    straw = bump(stuff('#ecd08a', 0.75), 60, 0.35, 2, 'ShaderNodeTexWave', 0.02)
    hat = lathe('hat', curve_points([(0.0, 0.18), (0.10, 0.175), (0.155, 0.13), (0.17, 0.03), (0.20, 0.0), (0.30, -0.012), (0.385, 0.012)], 8), straw)
    hat.location = (0.02, 0.40, 0.34)
    band = lathe('band', [(0.166, 0.03), (0.171, 0.03), (0.168, 0.075), (0.163, 0.075)], stuff('#16181c', 0.6))
    band.location = (0.02, 0.40, 0.34)
    sun(-38, 40, 4.6, '#fff0d2', 0.6)
    camera((0, 0, 11.4), (0, 0, 0), 92).rotation_euler = (0, 0, math.radians(24))


@shot('scr_rouge', 1024, 1024, 220)
def scr_rouge():
    world('#ff4a4a', 0.25, 0.55, 20)
    cyc(stuff('#c80f22', 0.42), 1.2, radius=2.2)
    gold, black = stuff('#e9b766', 0.14, 1.0), stuff('#0d0d10', 0.12, 0.0, Coat_Weight=1.0)
    shades = ['#7d0a1e', '#b80f22', '#e01b24', '#f0452f', '#e8506e']
    for i, c in enumerate(shades):
        x = (i - 2) * 0.47
        y = 0.10 * abs(i - 2)
        for part in (lathe('tube', curve_points([(0.0, 0.0), (0.19, 0.0), (0.2, 0.012), (0.2, 0.50), (0.19, 0.512), (0.0, 0.514)], 5), black), lathe('collar', [(0.165, 0.50), (0.172, 0.505), (0.172, 0.70), (0.166, 0.708), (0.15, 0.708)], gold)):
            part.location = (x, y, 0)
        prof = [(0.146, 0.66), (0.146, 0.9), (0.146, 1.0), (0.146, 1.1), (0.146, 1.2), (0.146, 1.3)]
        prof += [(0.146 * math.cos(q * math.pi / 32), 1.3 + 0.10 * math.sin(q * math.pi / 32)) for q in range(1, 17)]
        wax = stuff(c, 0.24, 0.0, Subsurface_Weight=0.15, Subsurface_Scale=0.02, Coat_Weight=0.35, Coat_Roughness=0.15)
        lip = lathe('wax', prof, wax)
        top = 0.05 * math.sin(i * 2.1)
        for v in lip.data.vertices:
            cut = 1.24 + top + v.co.x * 1.05
            v.co.z = min(v.co.z + top, cut)
        lip.location = (x, y, 0)
        lip.rotation_euler[2] = math.radians(-18)
    light((-2.6, -1.6, 3.0), (0, 0, 0.7), 210, 1.0)
    light((2.6, -0.4, 1.4), (0, 0, 0.8), 90, 0.35, '#ffffff', 2.6)
    light((-2.4, 0.4, 1.0), (0, 0, 0.8), 60, 0.3, '#ffd0c0', 2.4)
    camera((0, -6.0, 1.15), (0, 0, 0.86), 96)


@shot('scr_clouds', 768, 768, 40, True)
def scr_clouds():
    """A sea of cloud from a window seat, low sun ahead and to the right."""
    world('#5fa8ff', 0.75)
    m = bpy.data.materials.new('cloud')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out, vol = t.nodes.new('ShaderNodeOutputMaterial'), t.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (1, 1, 1, 1)
    vol.inputs['Anisotropy'].default_value = 0.35
    co, n, sep, ramp, sub, mul = (t.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeTexNoise', 'ShaderNodeSeparateXYZ', 'ShaderNodeMapRange', 'ShaderNodeMath', 'ShaderNodeMath'))
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = 0.20, 7.0, 0.52
    # The higher up, the denser the noise has to be to count as cloud: that makes the domed tops.
    for name, v in (('From Min', -3.0), ('From Max', 1.6), ('To Min', 0.22), ('To Max', 0.72)):
        ramp.inputs[name].default_value = v
    sub.operation, mul.operation = 'SUBTRACT', 'MULTIPLY'
    mul.use_clamp = False
    mul.inputs[1].default_value = 90.0
    top = t.nodes.new('ShaderNodeMath')
    top.operation = 'MAXIMUM'
    top.inputs[1].default_value = 0.0
    for a, z in ((co.outputs['Object'], n.inputs['Vector']), (co.outputs['Object'], sep.inputs[0]), (sep.outputs['Z'], ramp.inputs['Value']), (n.outputs[0], sub.inputs[0]), (ramp.outputs[0], sub.inputs[1]),
                 (sub.outputs[0], mul.inputs[0]), (mul.outputs[0], top.inputs[0]), (top.outputs[0], vol.inputs['Density']), (vol.outputs[0], out.inputs['Volume'])):
        t.links.new(a, z)
    verts = [(x, y, z) for z in (-3, 1.6) for y in (3, 62) for x in (-34, 34)]
    mesh('air', verts, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], m, smooth=False)
    s = bpy.context.scene
    s.cycles.volume_bounces = 5
    s.cycles.max_bounces = 8
    data = bpy.data.lights.new('sun', 'SUN')
    data.energy, data.color, data.angle = 9.0, colour('#ffdca8')[:3], math.radians(1.5)
    ob = bpy.data.objects.new('sun', data)
    s.collection.objects.link(ob)
    aim(ob, (-0.62, -0.62, -0.52))
    camera((0, -2.5, 3.5), (0, 20, 0.45), 30)


def main():
    wanted = A.only.split(',') if A.only else list(SHOTS)
    os.makedirs(A.out, exist_ok=True)
    for name in wanted:
        w, h, samples, clear, fn = SHOTS[name]
        s = studio(w, h, samples, clear)
        fn()
        s.render.filepath = os.path.join(A.out, name + '.png')
        bpy.ops.render.render(write_still=True)
        print(f'SHOT {name}', flush=True)


main()
