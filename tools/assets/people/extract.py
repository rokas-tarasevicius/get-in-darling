"""Run in Blender. Write bind-space vertices (metres, Y up), joints and selected facial deltas."""
import bpy, json, sys
from pathlib import Path
from mathutils import Matrix

# Rebase the skeleton to parallel rest axes. Actor poses can then use anatomical
# rotations without needing an FBX pre-rotation table per body.
axes = Matrix(((1,0,0), (0,0,1), (0,-1,0)))
shapes = {
    'aa':'AA_VI_10_aa', 'ee':'AA_VI_11_E', 'oh':'AA_VI_13_O',
    'press':'AA_VI_01_PP', 'blink':'AU_45_Blink', 'wide':'AU_05_UpperLidRaiser',
    'brow':'AU_01_InnerBrowRaiser', 'knit':'AU_04_BrowLowerer', 'arch':'AU_02_L_OuterBrowRaiser',
    'squint':'AU_44_Squint', 'cheek':'AU_06_CheekRaiser', 'smile':'AU_12_LipCornerPuller',
    'smirk':'AU_12_R_LipCornerPuller', 'frown':'AU_15_LipCornerDepressor',
    'puff':'AU_13_CheekPuffer','pout':'AU_18_LipPuckerer'
}

def short(name):
    return name.split(' ',1)[-1].replace(' ','')

def extract(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path), use_image_search=False, use_anim=False, use_custom_props=False)
    rig = next(a for a in bpy.context.scene.objects if a.type=='ARMATURE')
    bones = {}
    for b in rig.data.bones:
        name = short(b.name)
        # Expressions use shapes. Preserve actual eye pivots for gaze and accessories.
        if b.parent and short(b.parent.name)=='Head' and name not in ('LEye','REye'): continue
        parent = short(b.parent.name) if b.parent else ''
        if parent and parent not in bones: continue
        if name.endswith('Thigh'): parent='Pelvis'
        if name.endswith('Clavicle'): parent='Spine2'
        bones[name] = [parent, list(axes @ (rig.matrix_world @ b.head_local))]
    names = list(bones)
    meshes = []
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH' or 'hipoly' not in obj.name.lower(): continue
        m=obj.data
        m.calc_loop_triangles()
        matrix=axes @ obj.matrix_world.to_3x3()
        normal=matrix.inverted().transposed()
        groups = [names.index(short(g.name)) if short(g.name) in bones else names.index('Head') for g in obj.vertex_groups]
        keys=m.shape_keys and m.shape_keys.key_blocks
        for mi,mat in enumerate(m.materials):
            part = mat.name.lower().split('_',1)[-1].split('.')[0]
            data = dict(POSITION=[],NORMAL=[],TEXCOORD_0=[],JOINTS_0=[],WEIGHTS_0=[])
            morphs = {}
            if keys and part!='body':
                morphs = {name:[] for name,key in shapes.items() if key in keys}
            seen,indices={},[]
            for tri in m.loop_triangles:
                if tri.material_index!=mi:continue
                for loop in tri.loops:
                    vi=m.loops[loop].vertex_index
                    uv=m.uv_layers.active.data[loop].uv
                    n=m.corner_normals[loop].vector
                    token=(vi,tuple(uv),tuple(round(c,4) for c in n))
                    if token not in seen:
                        seen[token]=len(seen)
                        v=m.vertices[vi]
                        data['POSITION'].extend(axes @ (obj.matrix_world @ v.co))
                        data['NORMAL'].extend((normal@n).normalized())
                        data['TEXCOORD_0'].extend((uv.x,1-uv.y))
                        weights={}
                        for g in v.groups:
                            j=groups[g.group]
                            weights[j]=weights.get(j,0)+g.weight
                        blend=sorted(weights.items(),key=lambda p:-p[1])[:4] or [(0,1)]
                        blend+=[(0,0)]*(4-len(blend))
                        s=sum(w for j,w in blend)
                        data['JOINTS_0'].extend(j for j,w in blend)
                        data['WEIGHTS_0'].extend(w/s for j,w in blend)
                        for name,values in morphs.items():
                            delta=matrix @ (keys[shapes[name]].data[vi].co-v.co)
                            values.extend(round(c,5) for c in delta)
                    indices.append(seen[token])
            if indices:
                meshes.append(dict(part=part,data=data,indices=indices,morphs=morphs if any(any(v) for v in morphs.values()) else {}))
    assert meshes and 'LEye' in bones, path
    print(path.name, [(m['part'],len(m['indices'])//3,len(m['morphs'])) for m in meshes],flush=True)
    path.with_suffix('.json').write_text(json.dumps(dict(bones=bones,meshes=meshes),separators=(',',':')))

for arg in sys.argv[sys.argv.index('--')+1:]:
    extract(Path(arg).resolve())
