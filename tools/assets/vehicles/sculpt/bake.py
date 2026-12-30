"""Light reaching every vertex from an even sky, path traced with the car standing on the road.

An open surface gets 1. The road is lit by the same sky, so sills and tyres see the car's own
shadow. Stored as vertex colour and used for reflections as well as diffuse light."""
import bpy
import numpy as np

ALBEDO = dict(Lining=.55, Paint=.02, Trim=.05, Leather=.05, Inset=.07, Carpet=.05, Seal=.03, Rubber=.04, Chrome=.6, Alloy=.6,
              Cast=.5, Barrel=.35, Disc=.5, Grip=.5, Black=.01, Gap=.01, Liner=.03, Glass=(.80, .40), Lens=.92)
SKIP = ('Partition',)
INSIDE = ('Dash', 'Leather', 'Inset', 'Lining', 'Carpet', 'Wheel', 'Stitch', 'Grip', 'Alloy', 'Hazard')
FLOOR = dict(Disc=.42, Barrel=.16, Cast=.5, Steel=.3, Mirror=.9)      # light an even sky misses: bright metal near the open
ROAD = (1.75, 3.30, 100, 188)     # half width and half length of the shadow print, and its points


def shader(name, kind, value):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    b = n.new('ShaderNodeBsdfTransparent' if kind == 'clear' else 'ShaderNodeBsdfDiffuse')
    b.inputs['Color'].default_value = (value, value, value, 1)
    m.node_tree.links.new(b.outputs[0], out.inputs['Surface'])
    return m


def mesh(name, p, n, f, material, colour=False):
    me = bpy.data.meshes.new(name)
    v = p[:, [0, 2, 1]] * (1, -1, 1)
    me.from_pydata(v.tolist(), [], f.tolist())
    me.normals_split_custom_set_from_vertices((n[:, [0, 2, 1]] * (1, -1, 1)).tolist())
    if colour:
        a = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = a
        me.color_attributes.render_color_index = 0
    for x in material if isinstance(material, list) else [material]:
        me.materials.append(x)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def light_of(ob, k):
    """Irradiance reaching each vertex of one object, 1 under an open sky."""
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    b = bpy.context.scene.render.bake
    b.target = 'VERTEX_COLORS'
    b.use_pass_direct = b.use_pass_indirect = True
    b.use_pass_color = False
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS', use_clear=True)
    raw = np.empty(k * 4, np.float32)
    ob.data.color_attributes['AO'].data.foreach_get('color', raw)
    return np.clip(raw.reshape(-1, 4)[:, :3].mean(1), 0, 1).astype(float)


def bake(parts, pivots, samples=512, gpu=True):
    """Light for every vertex, and the print the cab leaves on the road under an even sky."""
    scene = bpy.context.scene
    # Everything, or the start-up cube stands inside the car and swallows its light.
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene.render.engine = 'CYCLES'
    c = scene.cycles
    c.samples, c.use_denoising, c.max_bounces, c.diffuse_bounces, c.transparent_max_bounces = samples, False, 4, 3, 16
    c.use_adaptive_sampling = False
    c.sample_clamp_indirect = 0
    if gpu:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'METAL'
        c.device = 'GPU'
    world = scene.world or bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 1
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    road = bpy.context.object
    road.data.materials.append(shader('road', 'matt', 1.))
    # everything opaque goes into one object, so one pass covers the car. The roof sign is left out:
    # the roof's points are too far apart to draw its small shadow.
    keys = [k for k in parts if k[1] not in SKIP and k[1] not in ('Glass', 'Lens') and k[0] != 'RoofLight']
    mats, slots = [], {}
    P, N, F, S, start = [], [], [], [], {}
    k = 0
    for key in keys:
        p, n, f = parts[key][:3]
        a = ALBEDO.get(key[1], .1)
        if a not in slots:
            slots[a] = len(mats)
            mats.append(shader(f'matt{a}', 'matt', a))
        start[key] = k
        P.append(p + pivots[key[0]])
        N.append(n)
        F.append(f + k)
        S.append(np.full(len(f), slots[a]))
        k += len(p)
    car = mesh('car', np.vstack(P), np.vstack(N), np.vstack(F), mats, True)
    car.data.polygons.foreach_set('material_index', np.concatenate(S).astype(np.int32))
    for key, (p, n, f, *_) in parts.items():
        if key[1] == 'Lens':
            mesh('lens', p + pivots[key[0]], n, f, shader('lens', 'clear', ALBEDO['Lens']))
        elif key[1] == 'Glass':
            q = p + pivots[key[0]]
            rear = q[f].mean(1)[:, 2] > -.09
            for part, t in ((~rear, 0), (rear, 1)):
                if part.any():
                    mesh('glass', q, n, f[part], shader('glass', 'clear', ALBEDO['Glass'][t]))
    light = light_of(car, k)
    out = {}
    for key in parts:
        p = parts[key][0]
        if key not in start:
            out[key] = np.ones(len(p))
            continue
        a = light[start[key]:start[key] + len(p)]
        if key[0].startswith('Wheel'):         # a wheel turns: share the light round each ring
            ring = np.round(np.stack([p[:, 0], np.hypot(p[:, 1], p[:, 2])], 1) / .002).astype(int)
            _, i = np.unique(ring, axis=0, return_inverse=True)
            i = i.ravel()
            a = (np.bincount(i, a) / np.bincount(i))[i]
        a = settle(a, parts[key][2])
        if key[1] in INSIDE or key[1] in ('Trim', 'Seal', 'Gloss', 'Pocket', 'Chrome') and not parts[key][4][:, 0].any():      # an even sky misses the light that bounces round a real cabin
            a = .05 + .95 * a ** .62
        low = FLOOR.get(key[1], 0)
        out[key] = low + (1 - low) * a
    # the road again, as dark tarmac this time
    bpy.data.objects.remove(road, do_unlink=True)
    w, l, nx, nz = ROAD
    x, z = np.meshgrid(np.linspace(-w, w, nx), np.linspace(-l, l, nz))
    p = np.stack([x.ravel(), np.zeros(nx * nz), z.ravel()], 1)
    i = (np.arange(nz - 1)[:, None] * nx + np.arange(nx - 1)[None]).ravel()
    f = np.concatenate([np.stack([i, i + nx, i + nx + 1], 1), np.stack([i, i + nx + 1, i + 1], 1)])
    ground = mesh('print', p, np.tile((0, 1., 0), (len(p), 1)), f, shader('tarmac', 'matt', .12), True)
    a = settle(light_of(ground, len(p)), f, 1).reshape(nz, nx)
    # fade out before the border
    edge = np.minimum(np.minimum(x + w, w - x) / .55, np.minimum(z + l, l - z) / .55).clip(0, 1)
    return out, 1 - (1 - a) * edge * edge * (3 - 2 * edge)


def settle(a, f, rounds=2):
    """Take the sampling noise out along the mesh, leaving steep edges alone."""
    e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    e = np.vstack([e, e[:, ::-1]])
    for _ in range(rounds):
        w = np.exp(-((a[e[:, 0]] - a[e[:, 1]]) / .06) ** 2)
        s = np.bincount(e[:, 0], w * a[e[:, 1]], len(a)) + a
        a = s / (np.bincount(e[:, 0], w, len(a)) + 1)
    return a


def write_print(a, path):
    """Save the shadow print as an 8-bit grey PNG: white where the road is dark, front of the cab at the top."""
    h, w = a.shape
    im = bpy.data.images.new('print', w, h, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    v = np.repeat((1 - a)[::-1].ravel()[:, None], 4, 1).astype(np.float32)
    v[:, 3] = 1
    im.pixels.foreach_set(v.ravel())
    im.filepath_raw, im.file_format = str(path), 'PNG'
    im.save()
