"""Blender -b -t 4 -P tools/assets/vehicles/render.py -- cab-0 ...
Renders raw GLBs from build.py in a soft daylight studio."""
import bpy
from mathutils import Vector
from pathlib import Path
import sys, os, math

tmp=Path('/tmp/bl-cars')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.getenv('SAMPLES',6))
scene.cycles.use_denoising=True
scene.cycles.max_bounces=5
scene.cycles.transparent_max_bounces=12
scene.render.resolution_x=int(os.getenv('SIZE',800))
scene.render.resolution_y=int(scene.render.resolution_x*.635)
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Overcast')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.48,.54,.62,1)
bpy.ops.mesh.primitive_plane_add(size=120,location=(0,0,-.006))
ground=bpy.data.materials.new('Ground')
ground.diffuse_color=(.112,.124,.138,1)
bpy.context.object.data.materials.append(ground)

def aim(obj,xyz):
    obj.rotation_euler=(Vector(xyz)-obj.location).to_track_quat('-Z','Y').to_euler()

for loc,w,h,power,color in [
    ((3,2,7),8,4,1250,(1,.93,.84)),((-5,-2,3),7,1.5,610,(.83,.92,1)),
    ((1,-6,4),6,1,420,(1,.98,.89)),((4,6,2.5),8,.75,700,(1,.93,.81)),
    ((-1,4,6),6,3,460,(.91,.96,1))]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    l=bpy.context.object
    l.data.shape='RECTANGLE'
    l.data.size=w
    l.data.size_y=h
    l.data.energy=power
    l.data.color=color
    aim(l,(0,0,1))
bpy.ops.object.camera_add()
cam=scene.camera=bpy.context.object
cam.data.clip_start=.01
for name in sys.argv[sys.argv.index('--')+1:]:
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(tmp/(name+'.glb')))
    objects=set(bpy.data.objects)-before
    bounds = [v.matrix_world@Vector(p) for v in objects if v.type=='MESH' for p in v.bound_box]
    height=max(p.z for p in bounds)
    length=max(p.y for p in bounds)-min(p.y for p in bounds)
    scale=max(height*.61,length/4.8)
    views={
        'front': ((-4.65*scale,6.34*scale,2.81*scale),(0,.16*scale,.46*height),44),
        'rear': ((4.7*scale,-6.5*scale,3.1*scale),(0,-.18*scale,.45*height),45),
        'side': ((-8.42*scale,.02,1.74*scale),(0,0,.5*height),51),
        'driver': ((.411,.134,1.407),(.197,1.41,.985),15),
        'bench': ((0,-.518,1.47),(0,-1.62,1.06),20)
    }
    for view in os.getenv('VIEWS','front rear side').split():
        pos,target,lens=views[view]
        cam.location=pos
        aim(cam,target)
        cam.data.lens=lens
        scene.render.filepath=str(tmp/f'{name}-{view}.png')
        bpy.ops.render.render(write_still=True)
    for obj in objects:
        bpy.data.objects.remove(obj,do_unlink=True)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
