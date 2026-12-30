"""Traffic finishes and GLB export with vertex occlusion. The cab keeps its own palette."""
from collections import defaultdict
import json
import struct
import numpy as np
from geometry import Model, unit, materials as base

materials = base.copy()
def finish(name, rgb, metal=0., rough=.45, alpha=1., glow=0, coat=0):
    colour = [((v/255+.055)/1.055)**2.4 if v>10 else v/3294.6 for v in bytes.fromhex(rgb)]
    m = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=colour+[alpha],
             metallicFactor=metal, roughnessFactor=rough))
    if alpha<1:
        m.update(alphaMode='BLEND', doubleSided=True)
    if glow:
        m['emissiveFactor'] = [c*glow for c in colour]
    if coat:
        m['extensions'] = dict(KHR_materials_clearcoat=dict(clearcoatFactor=coat, clearcoatRoughnessFactor=.035))
    materials[name] = m

for line in """Paint 14171a .22 .42 1 0 1
Skin bf8564 0 .75
Hair 302620 0 .86
Legs 252931 0 .78
Jacket 39475a 0 .83
Ochre 9f6033 0 .82
Umber 7b4830 0 .76
Wine 732f3a 0 .83
VanPanel d5d6d3 .03 .46 1 0 .42
BusRed b81722 .13 .36 1 0 .86
BusGlass 030608 0 .07 .58
Moquette 263451 0 .88
BusLining b9b8a6 0 .7
BusRail e2b143 .28 .42
BusStrip e9ebdc .06 .3
Gloss 08090a .0 .4 1 0 1
Plastic 1c1d1f 0 .66
Satin b9bcbf .9 .34
Rim bfc2c5 .88 .27
RimDark 26282b .62 .33 1 0 .5
Tyre 151617 0 .84
Disc 96999c .92 .38
Caliper 3a3c3f .4 .5
Reflector eceef0 .96 .14
Lens 040505 0 .02 .06
Glass 050706 0 .02 .3
Privacy 050606 0 .02 .74
Cabin 2f2f31 0 .82
Seat 47474a 0 .78
Headlining 8f8a80 0 .9
RedLens 5d0a0d 0 .12 1 0 1
RedGlass 4a0407 0 .03 .5
Dome 3fd6c4 0 .2
Blue 0a3fc4 0 .1 1 0 1
WhitePaint e9eae8 0 .42 1 0 1
RedPaint b0141c .05 .4 1 0 1
BlackPaint 0a0b0d .1 .42 1 0 1
SilverPaint aeb2b6 .55 .38 1 0 1
Fluor e4ee22 0 .5 1 0 .7
Green 0a7a3f 0 .45 1 0 .7
Navy 0d3a94 0 .42 1 0 .7
Amber2 f07a10 0 .4
SirenBlue 1c62e6 0 .12 1 0 1
Pane 0b0f11 .1 .06 1 0 1
Tint 0c1012 .1 .05 1 0 1""".splitlines():
    name, rgb, *args = line.split()
    finish(name, rgb, *map(float,args))

class TrafficModel(Model):
    def save(self,path):
        data = bytearray()
        doc = dict(asset=dict(version='2.0',generator='Get In, Darling coachworks'),scene=0,scenes=[dict(nodes=[])],
                   nodes=[],meshes=[],materials=[],buffers=[],bufferViews=[],accessors=[])
        used = []
        def array(values,typ,component,dtype):
            a = np.asarray(values,dtype=dtype)
            i = len(doc['accessors'])
            doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes,
                                            target=34963 if component==5125 else 34962))
            data.extend(a.tobytes())
            acc = dict(bufferView=i,componentType=component,count=len(a),type=typ)
            if typ=='VEC3':
                acc.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
            doc['accessors'].append(acc)
            return i
        count = 0
        for part,pivot in self.pivots.items():
            node = dict(name=part,translation=[float(v) for v in pivot])
            doc['scenes'][0]['nodes'].append(len(doc['nodes']))
            doc['nodes'].append(node)
            primitives = []
            for mat,chunks in self.parts[part].items():
                if mat not in used:
                    used.append(mat)
                    doc['materials'].append(materials[mat])
                offset = 0
                faces = []
                for pos,_,f in chunks:
                    faces.append(f+offset)
                    offset += len(pos)
                p = np.vstack([c[0] for c in chunks]).round(5)
                n = np.vstack([c[1] for c in chunks]).round(5)
                f = np.vstack(faces)
                a,b,c = p[f].transpose(1,0,2)
                f = f[np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-10]
                # Remove unreferenced points, including degenerate corner triangles.
                active,indices = np.unique(f.ravel(),return_inverse=True)
                count += len(f)
                n = unit(n[active])
                n[np.linalg.norm(n,axis=1)<.99] = (0,1,0)
                attributes = dict(POSITION=array(p[active],'VEC3',5126,'<f4'),NORMAL=array(n,'VEC3',5126,'<f4'))
                shade = getattr(self,'open',{}).get((part,mat))
                if shade is not None:
                    attributes['_AO'] = array(np.round(shade[active]*63)/63,'SCALAR',5126,'<f4')
                primitives.append(dict(attributes=attributes,indices=array(indices,'SCALAR',5125,'<u4'),
                    material=used.index(mat)))
            if primitives:
                node['mesh'] = len(doc['meshes'])
                doc['meshes'].append(dict(name=part,primitives=primitives))
        doc['buffers'].append(dict(byteLength=len(data)))
        header = json.dumps(doc,separators=(',',':')).encode()
        header += b' '*(-len(header)%4)
        path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(data),len(header),b'JSON')
                          +header+struct.pack('<I4s',len(data),b'BIN\0')+data)
        print(path.name,count,'triangles',flush=True)
        return count
