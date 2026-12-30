"""flat.py OUT.jpg X Z NEAR FAR [N] [YEAR]: ordinary Mapillary photographs that look at game point X, Z, newest first, on one sheet. For looking only."""
import sys,os,json,gzip,math,time,urllib.request,numpy as np
from pathlib import Path
from PIL import Image,ImageDraw
import io
out,x,z,lo,hi=sys.argv[1],*map(float,sys.argv[2:6]); n=int(sys.argv[6]) if len(sys.argv)>6 else 6; y0=int(sys.argv[7]) if len(sys.argv)>7 else 2016
C=Path('/tmp/get-in-darling-landmarks/flat.npz')
if not C.exists():
    from pyproj import Transformer
    rows=[r for r in json.load(gzip.open(os.environ['STREETS']+'/mly_zone1.json.gz')) if not r['is_pano'] and r['compass_angle'] is not None]
    e,nn=Transformer.from_crs(4326,27700,always_xy=True).transform([r['lon'] for r in rows],[r['lat'] for r in rows])
    np.savez(C,x=np.array(e)-530000,z=180000-np.array(nn),id=[r['id'] for r in rows],t=[r['captured_at'] for r in rows],q=[r['quality_score'] or 0 for r in rows],a=[r['compass_angle'] for r in rows])
s=np.load(C); dx,dz=x-s['x'],z-s['z']; d=np.hypot(dx,dz); yaw=np.degrees(np.arctan2(dx,-dz)); off=np.abs((s['a']-yaw+180)%360-180)
i=np.flatnonzero((d>lo)&(d<hi)&(off<28)); yr=1970+s['t'][i]/3.156e10; i=i[yr>y0]; yr=1970+s['t'][i]/3.156e10
o=i[np.argsort(-(yr*.5+3*s['q'][i]-off[off.size and i]/20))]; got=[]
for j in o:
    if all(math.hypot(s['x'][j]-s['x'][k],s['z'][j]-s['z'][k])>9 for k in got): got.append(j)
    if len(got)==n: break
print(len(i),'photographs'); key=Path(os.environ['MAPILLARY_KEY_FILE']).read_text().strip(); ims=[]
for j in got:
    r=json.load(urllib.request.urlopen(urllib.request.Request(f"https://graph.mapillary.com/{s['id'][j]}?fields=thumb_2048_url,creator",headers={'User-Agent':'Mozilla/5.0','Authorization':'OAuth '+key}),timeout=25))
    im=Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(r['thumb_2048_url'],headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read())).convert('RGB'); im.thumbnail((960,720)); ims.append(im); print(s['id'][j],time.strftime('%Y-%m',time.gmtime(s['t'][j]/1000)),r['creator']['username'],round(d[j]),'m from x',round(float(s['x'][j])),'z',round(float(s['z'][j])))
if ims:
    H=max(i.height for i in ims); p=Image.new('RGB',(1920,H*((len(ims)+1)//2)))
    for k,im in enumerate(ims): p.paste(im,(960*(k%2),H*(k//2))); ImageDraw.Draw(p).text((960*(k%2)+8,H*(k//2)+8),str(k),fill=(255,255,0),font_size=40)
    p.save(out,quality=88)
