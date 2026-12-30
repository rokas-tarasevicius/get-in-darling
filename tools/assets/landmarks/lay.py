"""lay.py angles OUT ID YAW PITCH FOV            crop with a grid of true bearings (yaw from north, pitch)
   lay.py solve ID NAME=yaw,pitch:X,Z,H ...      camera from known points (pitch may be '-'), saved for `wall`
   lay.py wall OUT ID AX,AZ BX,BZ H0 H1 [PXM]     the wall from A to B (left to right as seen) laid flat, metre grid, heights above road"""
import sys,os,json,math,numpy as np,cv2; os.makedirs('/tmp/get-in-darling-landmarks',exist_ok=True)
sys.path[:0]=['tools/assets/landmarks','tools/streets/twin']
import beside,photos
CAM='/tmp/get-in-darling-landmarks/cams.json'; cams=json.load(open(CAM)) if os.path.exists(CAM) else {}
def load(id):
    m,p=photos.fetch(id); c=photos.freeze(dict(key=id,group='',name='',landmark='',id=id,foot=False,yaw=0),m); return m,p,c
def sample(p,R,D):
    """world directions (east, north, up) -> pixels, by the twin's own convention: checked with perspective()"""
    d=D@np.asarray(R).T; H,W=p.shape[:2]
    lon=np.arctan2(d[...,0],d[...,2]); lat=np.arctan2(-d[...,1],np.hypot(d[...,0],d[...,2]))
    return cv2.remap(p,((lon/(2*np.pi)+.5)*W).astype('f4')%W,((.5-lat/np.pi)*H).astype('f4').clip(0,H-1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
cmd=sys.argv[1]
if cmd=='angles':
    out,id=sys.argv[2:4]; yaw,pitch,fov=map(float,sys.argv[4:7]); m,p,c=load(id); W,H=1500,1000
    im=photos.perspective(p,np.array(c['R']),yaw,pitch,fov=fov,**({}))
    im=cv2.resize(im,(1500,round(im.shape[0]*1500/im.shape[1]))); H,W=im.shape[:2]
    f=W/2/math.tan(math.radians(fov)/2); y,q=math.radians(yaw),math.radians(pitch)
    F=np.array([math.sin(y)*math.cos(q),math.cos(y)*math.cos(q),math.sin(q)]); Rr=np.array([math.cos(y),-math.sin(y),0]); U=np.cross(Rr,F)
    def px(b,e):
        b,e=math.radians(b),math.radians(e); d=np.array([math.sin(b)*math.cos(e),math.cos(b)*math.cos(e),math.sin(e)]); z=d@F
        return None if z<.05 else (W/2+f*(d@Rr)/z,H/2-f*(d@U)/z)
    for b in range(int(yaw-fov),int(yaw+fov)+1,2):
        pts=[px(b,e) for e in range(-30,86,2)]; pts=[(int(a),int(b_)) for a,b_ in filter(None,pts) if abs(a)<9999 and abs(b_)<9999]
        if len(pts)>1: cv2.polylines(im,[np.array(pts)],False,(0,255,255) if b%10==0 else (120,160,160),1)
        k=px(b,pitch); 
        if k and 0<k[0]<W: cv2.putText(im,str(b),(int(k[0])+2,int(H/2)),0,.45,(0,0,255),1)
    for e in range(-30,86,5):
        pts=[px(b,e) for b in np.arange(yaw-fov,yaw+fov,1.)]; pts=[(int(a),int(b_)) for a,b_ in filter(None,pts) if abs(a)<9999 and abs(b_)<9999]
        if len(pts)>1: cv2.polylines(im,[np.array(pts)],False,(255,200,0) if e%10==0 else (150,130,90),1)
        k=px(yaw,e)
        if k and 0<k[1]<H: cv2.putText(im,str(e),(int(W/2)+3,int(k[1])-2),0,.45,(255,80,0),1)
    cv2.imwrite(out,im); print(out,im.shape,'camera',c['x'],c['z'],c['height'],m.get('captured_at'))
elif cmd=='solve':
    from scipy.optimize import least_squares
    id=sys.argv[2]; m,p,c=load(id); P=[]
    for a in sys.argv[3:]:
        n,r=a.split('='); o,g=r.split(':'); yw,pt=o.split(','); P.append((n,float(yw),None if pt=='-' else float(pt),*map(float,g.split(','))))
    def res(v,full=False):
        x,z,h,dy=v; r=[]
        for n,yw,pt,X,Z,H in P:
            b=math.degrees(math.atan2(X-x,-(Z-z)))-(yw+dy); r.append((b+180)%360-180)
            if pt is not None: r.append(math.degrees(math.atan2(H-h,math.hypot(X-x,Z-z)))-pt)
        return np.array(r+[] if full else r+[(h-2.2)*.5,dy*.05])
    s=least_squares(res,[c['x'],c['z'],2.2,0],loss='soft_l1'); print(id,'was',round(c['x'],1),round(c['z'],1),'now x %.2f z %.2f h %.2f turn %.2f'%tuple(s.x),'left',np.round(res(s.x,True),2))
    cams[id]=list(s.x); json.dump(cams,open(CAM,'w'))
elif cmd=='wall':
    out,id=sys.argv[2:4]; A=np.array(list(map(float,sys.argv[4].split(',')))); B=np.array(list(map(float,sys.argv[5].split(',')))); h0,h1=map(float,sys.argv[6:8]); s=float(sys.argv[8]) if len(sys.argv)>8 else 24
    m,p,c=load(id); x,z,h,dy=cams.get(id,[c['x'],c['z'],c['height'],0]); L=np.hypot(*(B-A)); W,H=int(L*s),int((h1-h0)*s)
    u,v=np.meshgrid((np.arange(W)+.5)/s,h1-(np.arange(H)+.5)/s); X=A[0]+(B-A)[0]*u/L-x; Z=A[1]+(B-A)[1]*u/L-z
    t=math.radians(-dy); E,N=X,-Z; D=np.stack([E*math.cos(t)+N*math.sin(t),v-h,E*math.sin(t)-N*math.cos(t)],-1); D/=np.linalg.norm(D,axis=-1,keepdims=True)
    im=sample(p,c['R'],D)
    for k in range(int(L)+1): cv2.line(im,(int(k*s),0),(int(k*s),H if k%5==0 else 6),(0,255,255),1); (k%5==0) and cv2.putText(im,str(k),(int(k*s)+2,12),0,.42,(0,0,255),1)
    for k in range(math.ceil(h0),int(h1)+1): y=int((h1-k)*s); cv2.line(im,(0,y),(W if k%5==0 else 6,y),(255,200,0),1); (k%5==0) and cv2.putText(im,str(k),(2,y-2),0,.42,(255,60,0),1)
    cv2.imwrite(out,im); print(out,im.shape)
