"""Render the rooms with Cycles to linear .npy files; finish.py grades them.

  Blender -b --factory-startup -P tools/assets/rooms/render.py -- --out /tmp/rooms [--size 512]
          [--samples 128] [--ids pub,cafe] [--part 0/2] [--contract]

The shipped set: --size 1280 --samples 96 (about 15 minutes on an M3 Pro), then
  python3 -I tools/assets/rooms/finish.py /tmp/rooms public/textures/city --masters /tmp/room-masters
and pack.py, see there.
Everything is drawn by these scripts; no outside models or textures.

Camera contract: the opening W x H fills the frame, the camera is W in front of it, so the
back wall at depth D = W covers exactly the middle half. --contract renders flat coloured
walls and measures that.
"""
import argparse
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import catalog  # noqa: E402
from kit import Room  # noqa: E402


def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'METAL'


def scene(W, H, size, samples):
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.lights, bpy.data.cameras):
        for x in list(coll):
            coll.remove(x)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'GPU'
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = samples, True, .015
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.denoising_input_passes, c.denoising_prefilter = 'RGB_ALBEDO_NORMAL', 'ACCURATE'
    c.denoising_use_gpu = True
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 8, 5, 4
    c.transmission_bounces, c.transparent_max_bounces = 6, 24
    c.sample_clamp_indirect, c.blur_glossy = 6., .6
    c.caustics_reflective = c.caustics_refractive = False
    r = s.render
    r.resolution_x = r.resolution_y = size
    r.resolution_percentage = 100
    r.pixel_aspect_x, r.pixel_aspect_y = W / H, 1.
    r.image_settings.file_format = 'OPEN_EXR'
    r.image_settings.color_depth = '16'
    r.film_transparent = False
    w = bpy.data.worlds.get('dark') or bpy.data.worlds.new('dark')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0
    s.world = w
    cam = bpy.data.cameras.new('cam')
    cam.sensor_fit, cam.sensor_width, cam.lens = 'HORIZONTAL', 36., 36.     # width W at distance W
    cam.clip_start, cam.clip_end = W - .029, 60.      # the side planes run 3 cm out so edge pixels are filled
    o = bpy.data.objects.new('cam', cam)
    o.location = (0, -W, H / 2)
    o.rotation_euler = (math.pi / 2, 0, 0)
    s.collection.objects.link(o)
    s.camera = o
    return s


def shoot(s, path, size):
    s.render.filepath = path + '.exr'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(path + '.exr', check_existing=False)
    a = np.empty(size * size * 4, 'f')
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    os.remove(path + '.exr')
    a = a.reshape(size, size, 4)[::-1, :, :3]
    np.save(path + '.npy', a.astype('f2'))
    return a


def contract(out, size):
    ok = True
    for name, (W, H, D) in (('upper', catalog.UP), ('shop', catalog.SHOP)):
        s = scene(W, H, size, 16)
        s.cycles.use_denoising = False
        r = Room(W, H, D)
        for wall, c in (('left', (1, 0, 0)), ('right', (0, 1, 0)), ('floor', (0, 0, 1)), ('ceil', (1, 1, 0)), ('back', (1, 1, 1))):
            r.plane(wall, 'emit', c)
        r.flush()
        a = shoot(s, os.path.join(out, 'contract_' + name), size)
        white = a.min(-1) > .5
        m = size // 2
        xs, ys = np.where(white[m])[0], np.where(white[:, m])[0]
        e = [xs[0] / size, (xs[-1] + 1) / size, ys[0] / size, (ys[-1] + 1) / size]
        err = max(abs(v - t) * size for v, t in zip(e, (.25, .75, .25, .75)))
        lit = float((a.sum(-1) > .6).mean())
        corner = [a[2, m], a[-3, m], a[m, 2], a[m, -3]]
        sides = [tuple(int(v > .5) for v in c) for c in corner] == [(1, 1, 0), (0, 0, 1), (1, 0, 0), (0, 1, 0)]
        ok &= err <= 2 and lit > .9999 and sides
        print('CONTRACT %s: back wall left %.4f right %.4f top %.4f bottom %.4f, worst %.2f px of %d; frame filled %.5f; ceiling/floor/left/right in place %s'
              % (name, *e, err, size, lit, sides))
    print('CONTRACT', 'OK' if ok else 'FAILED')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--size', type=int, default=512)
    ap.add_argument('--samples', type=int, default=128)
    ap.add_argument('--ids', default='')
    ap.add_argument('--part', default='0/1')
    ap.add_argument('--contract', action='store_true')
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.out, exist_ok=True)
    gpu()
    if a.contract:
        return contract(a.out, a.size)
    import compose
    import compose_shops
    k, n = map(int, a.part.split('/'))
    todo = [q for q in catalog.ROOMS if not a.ids or q['id'] in a.ids.split(',')][k::n]
    for q in todo:
        t = time.time()
        try:
            s = scene(q['w'], q['h'], a.size, a.samples)
            r = Room(q['w'], q['h'], q['d'], seed=sum(map(ord, q['id'])))
            (getattr(compose, q['id'], None) or getattr(compose_shops, q['id']))(r)
            if q['fill']:
                r.front_fill(*q['fill'])
            faces = sum(len(b['f']) for b in r.b.values())
            for o in r.flush():
                if o.name.split('.')[0] == 'glow':
                    o.visible_shadow = o.visible_diffuse = False
            t1 = time.time()
            shoot(s, os.path.join(a.out, q['id']), a.size)
            print('ROOM %-20s faces %7d build %.1fs render %.1fs' % (q['id'], faces, t1 - t, time.time() - t1), flush=True)
        except Exception as e:
            import traceback
            traceback.print_exc()
            print('ROOM %s FAILED %r' % (q['id'], e), flush=True)


main()
