"""Vehicle coachwork in metres, +Y up, -Z forward. Independent of Blender UI."""
from math import sin, cos, pi, sqrt, atan2
from collections import defaultdict
from pathlib import Path
import json
import struct
import numpy as np

materials = {}
def finish(name, rgb, metal=0., rough=.45, alpha=1., glow=0):
    colour = [((v/255+.055)/1.055)**2.4 if v>10 else v/3294.6 for v in bytes.fromhex(rgb)]
    m = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=colour+[alpha],
             metallicFactor=metal, roughnessFactor=rough))
    if alpha<1:
        m.update(alphaMode='BLEND', doubleSided=True)
    if glow:
        m['emissiveFactor'] = [c*glow for c in colour]
    materials[name] = m

for line in """Paint 14171a .53 .19
Chrome d6d8d7 .92 .19
Alloy b4b8bc .78 .31
Steel 53565a .71 .38
Rubber 1d1e21 .02 .73
Seal 101114 .03 .47
Black 080a0b .03 .6
Trim 25262a .11 .37
Leather 393736 .03 .51
Inset 514e4b .02 .62
Carpet 27292a .01 .94
Lining bcb4a6 0 .78
Stitch af9680 .03 .64
Grip eeb821 .04 .34
Mirror b4c1c5 .96 .07
Glass 71868b .2 .11 .19
Partition 859497 .13 .12 .12
Tint 22333e .45 .15
White e7e7dd .03 .29
Yellow fbb920 .09 .31
Red ab1721 .23 .25
Head dbf4ff .36 .11 1 .22
Tail a91014 .16 .19 1 .13
Brake b6151b .16 .15
Reverse e7e8df .13 .14
Amber e87707 .12 .17
Hire ff930d .09 .19 1 .85
Blue 1257bf .21 .14
LCD 9de2cf .05 .22 1 .75
Dial ecf1fa .1 .25 1 .48
Display 10171e .05 .2
HiVis e1ee2e .03 .3
Police 134d91 .11 .24
Medic 11945a .08 .27
Bus c31823 .31 .26
BusPane 34434b .44 .153
BusRail 967d47 .48 .21
BusStrip a6b6b4 .32 .17
WhitePaint e5e7e3 .33 .25
Saddle 603728 .02 .55""".splitlines():
    name, rgb, *args = line.split()
    finish(name, rgb, *map(float,args))

def unit(v):
    return v / np.maximum(1e-12, np.linalg.norm(v,axis=-1,keepdims=True))

def basis(axis):
    # (u,v) is the plane normal to the extrusion axis.
    return {'x': ((0,0,-1),(0,1,0),(1,0,0)), 'y': ((1,0,0),(0,0,-1),(0,1,0)),
            'z': np.identity(3)}[axis]

def rect(w,h,r,n):
    if not n or not r:
        return [(.5*w,.5*h),(-.5*w,.5*h),(-.5*w,-.5*h),(.5*w,-.5*h)]
    r = min(r,w*.499,h*.499)
    return [(sx*(w*.5-r)+r*cos((k+i/n)*pi/2), sy*(h*.5-r)+r*sin((k+i/n)*pi/2))
        for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for i in range(n+1)]

class Model:
    def __init__(self,lod):
        self.lod = lod
        self.pivots = {'Body':(0,0,0)}
        self.parts = defaultdict(lambda:defaultdict(list))
        self.part = 'Body'
        self.transform = None

    def node(self, name='Body', pivot=(0,0,0)):
        self.pivots.setdefault(name,pivot)
        self.part = name

    def mesh(self,m,pos,faces,normals=None):
        p = np.asarray(pos,dtype=float).reshape(-1,3)
        f = np.asarray(faces,dtype=int).reshape(-1,3)
        if self.transform:
            p = np.array([self.transform(*v) for v in p])
        if normals is None or self.transform:
            n = np.zeros_like(p)
            a,b,c = p[f].transpose(1,0,2)
            fn = unit(np.cross(b-a,c-a))
            # Angle weighting keeps highlights centred on triangulated fillets.
            for i,(x,y,z) in enumerate(((a,b,c),(b,c,a),(c,a,b))):
                angle = np.arccos(np.clip((unit(y-x)*unit(z-x)).sum(axis=1),-1,1))
                np.add.at(n,f[:,i],fn*angle[:,None])
            normals = unit(n)
        self.parts[self.part][m].append((p-self.pivots[self.part],np.asarray(normals),f))

    def grid(self,m,rows,closed=False,caps=False,flip=False,loop=False):
        rows = np.asarray(rows)
        h,w,_ = rows.shape
        faces = []
        for j in range(h if loop else h-1):
            for i in range(w if closed else w-1):
                a,b = j*w+i,j*w+(i+1)%w
                c,d = (b+w)%(h*w),(a+w)%(h*w)
                faces.extend(((a,b,c),(a,c,d)))
        self.mesh(m,rows,np.array(faces)[:,::-1] if flip else faces)
        if caps:
            for row in (rows[0][::-1],rows[-1]):
                self.face(m,row[::-1] if flip else row)

    def face(self,m,p):
        self.mesh(m,p,[(0,i,i+1) for i in range(1,len(p)-1)])

    def loft(self,m,p,sections,axis='z',n=None):
        # sequence of (depth, width, height, corner, lateral offset, vertical offset)
        n = [4,1,0][self.lod] if n is None else n
        rows = []
        for d,w,h,r,*xy in sections:
            x,y = xy or (0,0)
            rows.append(np.array([(u+x,v+y,d) for u,v in rect(w,h,r,n)])@basis(axis)+p)
        self.grid(m,rows,True,True)

    def box(self,m,p,size,r=0,axis='z',n=None,bevel=None):
        w,h,t = np.abs(np.array(basis(axis)))@size
        n = [3,1,0][self.lod] if n is None else n
        b = min(r*.48,t*.42,w*.23,h*.23) if bevel is None else bevel
        steps = [(-t/2,0),(t/2,0)]
        if r and b and self.lod==0:
            steps = [(-t*.5,b),(-t*.5+b*.3,b*.3),(-t*.5+b,0),
                     (t*.5-b,0),(t*.5-b*.3,b*.3),(t*.5,b)]
        self.loft(m,p,[(z,w-2*s,h-2*s,max(.00001,r-s)) for z,s in steps],axis,n if r else 0)

    def lathe(self,m,p,profile,axis='x',n=None,loop=False):
        n = n or [40,16,8][self.lod]
        rows = [np.array([(r*cos(i*2*pi/n),r*sin(i*2*pi/n),d) for i in range(n)])@basis(axis)+p
                for d,r in profile]
        self.grid(m,rows,True,not loop,loop=loop)

    def disc(self,m,p,r,t,axis='x',n=None):
        self.lathe(m,p,[(-t/2,r),(t/2,r)],axis,n)

    def tube(self,m,pts,r,n=None,loop=False):
        pts = np.asarray(pts,float)
        n = n or [8,5,3][self.lod]
        forward = unit(np.roll(pts,-1,axis=0)-pts)
        if not loop:
            forward[-1] = forward[-2]
        tangents = unit(forward+np.roll(forward,1,axis=0))
        if not loop:
            tangents[0] = forward[0]
        up = np.eye(3)[np.argmin(abs(tangents[0]))]
        rows = []
        for p,t in zip(pts,tangents):
            side = unit(np.cross(up,t))
            up = np.cross(t,side)
            rows.append([p+r*(side*cos(i*2*pi/n)+up*sin(i*2*pi/n)) for i in range(n)])
        self.grid(m,rows,True,not loop,loop=loop)

    def ring(self,m,p,r,t,axis='x',n=32,k=6):
        self.lathe(m,p,[(t*sin(i*2*pi/k),r+t*cos(i*2*pi/k)) for i in range(k)],axis,n,True)

    def save(self,path):
        data = bytearray()
        doc = dict(asset=dict(version='2.0',generator='Get In, Darling coachworks'),scene=0,scenes=[dict(nodes=[])],
                   nodes=[],meshes=[],materials=[],buffers=[],bufferViews=[],accessors=[])
        used = []
        def array(values,typ,component,dtype):
            a = np.asarray(values,dtype=dtype)
            i = len(doc['accessors'])
            doc['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes,
                                            target=34963 if typ=='SCALAR' else 34962))
            data.extend(a.tobytes())
            acc = dict(bufferView=i,componentType=component,count=len(a),type=typ)
            if typ=='VEC3':
                acc.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
            doc['accessors'].append(acc)
            return i
        count = 0
        for part,pivot in self.pivots.items():
            node = dict(name=part,translation=list(pivot))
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
                primitives.append(dict(attributes=dict(POSITION=array(p[active],'VEC3',5126,'<f4'),
                    NORMAL=array(n,'VEC3',5126,'<f4')),indices=array(indices,'SCALAR',5125,'<u4'),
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
