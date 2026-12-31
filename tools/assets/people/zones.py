#!/usr/bin/env python3
"""Tells coat, shirt, trousers, skin and hair apart in the photographs that the people of the street wear, so that the game can dye each for itself (src/view/people/dye.ts).

    python3 tools/assets/people/zones.py            every body named below, in public/models/people

Needs numpy, scipy, Pillow and node. A body made anew by build.py has none of this yet: run this after it. One that has it already is left alone.

Into each .glb go two small pictures, in the place of the occlusion of `body` and `head`: red is the top, green what is under it, blue trousers or skirt; for the head red is hair. Beside them,
in `extras.zones`, how bright each of them is in the photograph. The unwrap falls into islands: which bones an island hangs on says whether it is sleeve, leg or shoe, its colour whether it is
skin, and FIX is for the few where that goes wrong. Two marks that could be taken for somebody's trade mark are painted over on the way.
"""
import io,json,os,struct,subprocess,tempfile
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation,distance_transform_edt,gaussian_filter,median_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

HERE=os.path.dirname(os.path.abspath(__file__));P=os.environ.get('PEOPLE',os.path.join(HERE,'../../../public/models/people'))+'/'
B='m7 f9 m12 bf1 m3 f7 m4 bf2 m17 f14 bm2 f5 m1 f8 m8 f11 m9 f3 m6 f17 m15 f1 m11 f2'.split()
# Island: t top, i under it, l legs, k as it is. `tex`: by colour within a box in per cent (box, zone, Lab, how far off).
FIX={
'm7':{22:'i'},
'f9':{13:'i',20:'i',59:'i',69:'i',71:'i',14:'i',15:'i'},
'm3':{9:'t',11:'t'},
'm4':{7:'i',16:'i',6:'i'},
'm17':{7:'t',13:'t',8:'t',14:'t','tex':[((30,70,0,83),'i',(82,0,2),16)]},
'f14':{23:'t'},
'bm2':{38:'i',31:'i',37:'k',36:'k'},
'f8':{21:'k',24:'k'},
'm8':{9:'i'},
'f11':{44:'k',38:'k',39:'k'},
'f3':{20:'t',23:'t',25:'t',26:'t',51:'k',52:'k',53:'k',54:'k',55:'k',56:'k',57:'k',58:'k'},
'm6':{16:'k',17:'k'},
'f17':{30:'k',31:'k'},
'm15':{7:'l',8:'l'},
'f1':{25:'t',26:'t'},
'f2':{20:'l',1:'i',2:'i',5:'i',6:'i'},
}
S=384
def lab(rgb):
    a=np.asarray(rgb)/255.;l=np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4);m=np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]);x=l@m.T/np.array([.9505,1,1.089]);f=np.where(x>.008856,np.cbrt(x),7.787*x+16/116);return np.stack([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])],-1)
R={'hand':0,'neck':1,'torso':2,'arm':3,'thigh':4,'calf':5,'foot':6}
def region(b):
    if 'Finger' in b or 'Hand' in b:return 0
    if b in('Neck','Head') or 'Eye' in b:return 1
    if 'Spine' in b or b=='Pelvis' or 'Clavicle' in b:return 2
    if 'UpperArm' in b or 'Forearm' in b:return 3
    if 'Thigh' in b:return 4
    if 'Calf' in b:return 5
    return 6
def load(k):
    d=json.load(open(D+f'geo/{k}.json'));p=np.array(d['pos']).reshape(-1,3);uv=np.array(d['uv']).reshape(-1,2);J=np.array(d['j']).reshape(-1,4).astype(int);W=np.array(d['w']).reshape(-1,4);t=np.array(d['i']).reshape(-1,3).astype(int)
    rb=np.array([region(b) for b in d['bones']]);rv=np.zeros((len(p),7))
    for c in range(4):np.add.at(rv,(np.arange(len(p)),rb[J[:,c]]),W[:,c])
    n=len(p);g=coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(n,n));_,isl=connected_components(g,False)
    reg=-np.ones((S,S),int);im=-np.ones((S,S),int);hy=np.zeros((S,S))
    for a in t:
        q=uv[a]*S-.5;lo=np.maximum(np.floor(q.min(0)).astype(int),0);hi=np.minimum(np.ceil(q.max(0)).astype(int)+1,S)
        if (hi<=lo).any():continue
        xx,yy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1]));de=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(de)<1e-9:continue
        l0=((q[1,1]-q[2,1])*(xx-q[2,0])+(q[2,0]-q[1,0])*(yy-q[2,1]))/de;l1=((q[2,1]-q[0,1])*(xx-q[2,0])+(q[0,0]-q[2,0])*(yy-q[2,1]))/de;l2=1-l0-l1;m=(l0>=-.02)&(l1>=-.02)&(l2>=-.02)
        if not m.any():continue
        r=(l0[...,None]*rv[a[0]]+l1[...,None]*rv[a[1]]+l2[...,None]*rv[a[2]]).argmax(-1);reg[yy[m],xx[m]]=r[m];im[yy[m],xx[m]]=isl[a[0]];hy[yy[m],xx[m]]=(l0*p[a[0],1]+l1*p[a[1],1]+l2*p[a[2],1])[m]
    tex=np.asarray(Image.open(D+f'tex/{k}-body.webp').convert('RGB').resize((S,S),Image.LANCZOS));return tex,reg,im,hy
def zones(k):
    tex,reg,im,hy=load(k);L=lab(tex);z=-np.ones((S,S),int);fix=FIX.get(k,{})
    hand=np.isin(reg,[0])&(L[...,0]>18)
    sk=np.median(L[hand&(np.hypot(L[...,1],L[...,2])>14)],0)
    ids=[i for i in np.unique(im[im>=0])]
    main=None;big=0
    for i in ids:
        m=im==i;c=np.bincount(reg[m],minlength=7).argmax()
        if c in(2,3) and m.sum()>big and c==2:big=m.sum();main=np.median(L[m],0)
    if 'main' in fix:main=np.array(fix['main'],float)
    sd=np.hypot(L[...,1]-sk[1],L[...,2]-sk[2])
    for i in ids:
        m=im==i;c=np.bincount(reg[m],minlength=7).argmax();med=np.median(L[m],0)
        if i in fix:z[m]='tilk'.index(fix[i]);continue
        if c==6 or c==1:z[m]=3
        elif c in(4,5):z[m]=3 if (hy[m].max()<.52 or (np.hypot(med[1]-sk[1],med[2]-sk[2])<10 and abs(med[0]-sk[0])<28 and np.hypot(sk[1],sk[2])>8)) else 2
        else:
            skin=np.hypot(med[1]-sk[1],med[2]-sk[2])<9 and abs(med[0]-sk[0])<26 and np.hypot(sk[1],sk[2])>8
            if c==0 and skin:z[m]=3
            elif skin:z[m]=3
            else:
                near=np.sqrt(((med-main)*[.6,1,1])@((med-main)*[.6,1,1]))
                z[m]=0 if near<fix.get('near',14) else 1
    if fix.get('skintex'): # skin inside the islands of cloth, by colour
        a=(sd<fix['skintex'])&(np.abs(L[...,0]-sk[0])<30)&(im>=0)&np.isin(reg,[2,3,4,5]);a=median_filter(a.astype(np.uint8),5)>0;z[a&(z!=3)]=3
    for r in fix.get('tex',[]): # (box, zone, lab centre, radius)
        (x0,x1,y0,y1),zz,c,rad=r;b=np.zeros((S,S),bool);b[int(y0*S/100):int(np.ceil(y1*S/100)),int(x0*S/100):int(np.ceil(x1*S/100))]=1
        if c is not None:b&=median_filter((np.sqrt((((L-np.array(c))*[.5,1,1])**2).sum(-1))<rad).astype(np.uint8),fix.get('mf',5))>0
        z[b&(im>=0)]='tilk'.index(zz)
    return tex,im,L,z,sk
def lin(a):a=a/255.;return np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
FAIR={'f1','f17','m3','bf2','m12','m4','bf1','m17','m15','f3','f5','f8','f11'};H=256
def hair(k):
    I=Image.open(D+f'tex/{k}-head.webp').convert('RGB').resize((H,H),Image.LANCZOS);t=np.asarray(I);L=lab(t);y,x=np.mgrid[0:H,0:H]/H
    ck=(np.abs(np.abs(x-.5)-.1)<.03)&(np.abs(y-.36)<.03);sk=np.median(L[ck],0)
    oval=((x-.5)/.21)**2+((y-.33)/.205)**2<1; ear=((np.abs(x-.5)-.262)/.05)**2+((y-.35)/.075)**2<1
    used=t.sum(-1)>12
    dark=np.clip((sk[0]*.70-L[...,0])/(sk[0]*.16),0,1)
    red=(L[...,1]>L[...,2]+4)&(L[...,1]>14)
    face=(np.abs(x-.5)<.165)&(y>.243);up=((y<.62)&~face if k[0]=='f' else (y<.5)&~face&~((np.abs(x-.5)<.27)&(y>.43)))&~(ear&(L[...,0]>12)&(L[...,1]>7)); bun=(y>.62)&(x>.21)&((y<.85)|(x>.38))&(k[0]=='f')
    green=L[...,1]<-8
    if k in FAIR:dark=dark*0
    w=dark*(up|bun)*~red*~green; w=np.where(used,w,-1)
    # fill what no triangle shows with its neighbour, then soften
    d=distance_transform_edt(w<0,return_distances=False,return_indices=True);w=w[tuple(d)];w=gaussian_filter(median_filter(w,3),.7)
    l=lin(t)@np.array([.2126,.7152,.0722]);m=(w>.8)&used;mean=float(l[m].mean()) if m.sum()>200 else .02
    return w,mean,sk

def marks():
    rng=np.random.default_rng(1)
    for k,boxes in {'m17':[(52.4,49.4,57.2,52.6)],'m9':[(43,52.5,60.5,69),(54,77.5,63.5,85.6)]}.items():
        im=Image.open(D+'tex/'+k+'-body.webp').convert('RGB');W=im.width;a=np.asarray(im).astype(float).copy()
        for b in boxes:
            x0,y0,x1,y1=[int(q*W/100) for q in b];r=a[y0:y1,x0:x1];h,w=r.shape[:2]
            if k=='m17': m=binary_dilation(r.min(-1)>52,iterations=2);r[m]=(24,24,26)
            else:
                L=gaussian_filter(a[y0:y1,x0-7:x0-1].mean(1),(2,0));R=gaussian_filter(a[y0:y1,x1+1:x1+7].mean(1),(2,0));t=np.linspace(0,1,w)[None,:,None];r[:]=L[:,None]*(1-t)+R[:,None]*t+rng.normal(0,1.6,(h,w,1))
        o=Image.fromarray(a.clip(0,255).astype(np.uint8));o.save(D+'tex/'+k+'-body-clean.webp',quality=84,method=6)
Z=256
def pic(a):
    b=io.BytesIO();Image.fromarray(a).save(b,'WEBP',lossless=True,quality=100,method=6);return b.getvalue()
def zone(k):
    tex,im,L,z,sk=zones(k);d=distance_transform_edt(z<0,return_distances=False,return_indices=True);f=z[tuple(d)]
    big=np.asarray(Image.open(D+f'tex/{k}-body.webp').convert('RGB').resize((S,S),Image.LANCZOS));l=lin(big)@np.array([.2126,.7152,.0722])
    mean=[float(np.mean(l[z==i])) if (z==i).sum()>40 else .2 for i in range(3)]
    w=np.stack([np.asarray(Image.fromarray(gaussian_filter((f==i).astype(float),.8)).resize((Z,Z),Image.BOX)) for i in range(3)],-1)
    return pic(((np.clip(w,0,1)*15).round()*17).astype(np.uint8)),[round(x,4) for x in mean]

def unpack():
    for k in B:
        b=open(P+k+'.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];d=json.loads(b[20:20+n]);o=28+n
        for m in d['materials']:
            t=d['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']];v=d['bufferViews'][d['images'][t['extensions']['EXT_texture_webp']['source']]['bufferView']];at=o+v.get('byteOffset',0)
            open(D+f'tex/{k}-{m["name"]}.webp','wb').write(b[at:at+v['byteLength']])
def main():
    for k in B:
        raw=open(P+k+'.glb','rb').read();n=struct.unpack('<I',raw[12:16])[0];d=json.loads(raw[20:20+n]);bn=raw[28+n:]
        if any('occlusionTexture' in m for m in d['materials']):print(k,'has them already');continue
        cl=D+f'tex/{k}-body-clean.webp'
        if os.path.exists(cl):
            data=open(cl,'rb').read();m=next(m for m in d['materials'] if m['name']=='body');ti=d['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']];v=d['bufferViews'][d['images'][ti['extensions']['EXT_texture_webp']['source']]['bufferView']];o=v.get('byteOffset',0);assert len(data)<=v['byteLength'],(len(data),v['byteLength']);bn=bn[:o]+data+bytes(v['byteLength']-len(data))+bn[o+v['byteLength']:];v['byteLength']=len(data)
        zb,mean=zone(k);hw,hm,_=hair(k);hb=pic((np.repeat(np.clip(hw,0,1)[...,None],3,-1)*255).round().astype(np.uint8));dyed=hw.max()>.5
        for name,data,extra in(('body',zb,{'zones':mean}),('head',hb if dyed else None,{'zones':[round(hm,4),0,0]})):
            m=next(m for m in d['materials'] if m['name']==name)
            if data is None:continue
            bn+=b'\0'*(-len(bn)%4);d['bufferViews'].append({'buffer':0,'byteOffset':len(bn),'byteLength':len(data)});bn+=data
            d['images'].append({'mimeType':'image/webp','bufferView':len(d['bufferViews'])-1,'name':'zones'});t=dict(d['textures'][0]);t.pop('source',None);t['extensions']={'EXT_texture_webp':{'source':len(d['images'])-1}};d['textures'].append(t);m['occlusionTexture']={'index':len(d['textures'])-1};m['extras']=extra
            if name=='head' and dyed:
                o=next((m for m in d['materials'] if m['name']=='opacity'),None)
                if o:
                    a=np.asarray(Image.open(D+f'tex/{k}-opacity.webp').convert('RGBA'));q=a[...,3]>120;o['extras']={'zones':[round(float((lin(a[...,:3].astype(float))@np.array([.2126,.7152,.0722]))[q].mean()),4),0,0]}
        bn+=b'\0'*(-len(bn)%4);d['buffers'][0]['byteLength']=len(bn);j=json.dumps(d,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
        open(P+k+'.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(bn))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(bn),b'BIN\0')+bn);print(k,mean,round(hm,3),dyed,len(zb))

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as t:
        D=t+'/';os.mkdir(D+'tex');os.mkdir(D+'geo');subprocess.run(['node',HERE+'/zones.mjs',P,D+'geo'],check=True);unpack();marks();main()
