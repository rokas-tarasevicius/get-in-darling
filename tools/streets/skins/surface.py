"""Rasterise the measured house in metres, including the relief seen by each camera."""
import cv2
import numpy as np


def raster(f,ppm,y0,y1):
    h,w=round(ppm*(y1-y0)),round(ppm*f['length'])
    out=np.zeros((h,w),np.float32)
    solid=np.zeros((h,w),np.uint8)
    paint=np.zeros((h,w,3),np.uint8)
    x=(np.arange(w,dtype=np.float32)+.5)*f['length']/w
    y=y1-(np.arange(h,dtype=np.float32)+.5)*(y1-y0)/h
    # Only unadorned masonry is evidence for matching the surveyor's colour.
    def rect(a,b,c,d,z=0.,col=None):
        l,r=x.searchsorted([a,c])
        top,bot=(-y).searchsorted([-d,-b])
        if l>=r or top>=bot: return
        if z is not None:
            out[top:bot,l:r]=z
        paint[top:bot,l:r]=list(bytes.fromhex(col[1:]))[::-1] if col else 0
        return np.s_[top:bot,l:r]
    for house in f['houses']:
        a,c,t=house['x0'],house['x1'],house['top']
        area=rect(a,0,c,t,col=house['wall']['colour'])
        if area is None:continue
        solid[area]=1
        base=house['ground']
        rect(a,0,c,base['top'],col=(base.get('wall') or house['wall'])['colour'])
        for storey in house['storeys']:
            if storey.get('wall'):
                rect(a,storey['y0'],c,storey['y1'],col=storey['wall']['colour'])
        for r in house.get('recesses',[]):
            arch=r.get('rise',0.)
            box=rect(r['x0'],r['y0'],r['x1'],r['y1']-arch,-r['deep'])
            if arch and box:
                ix=box[1]
                u=(x[ix]-r['x0'])*2/(r['x1']-r['x0'])-1
                cap=r['y1']-arch+arch*np.sqrt(np.maximum(0,1-u*u))
                mask=(y[:,None] <= cap)&(y[:,None]>r['y1']-arch)
                out[:,ix][mask]=-r['deep']
                paint[:,ix][mask]=0
        def setback(xmid,ymid):
            return next((-r['deep'] for r in house.get('recesses',[])
                         if r['x0']<=xmid<r['x1'] and r['y0']<=ymid<r['y1']),0.)
        for storey in [*house['storeys'],base]:
            for o in storey.get('windows',storey.get('openings',[])):
                bay=o['kind'] in ('bay','oriel')
                z=setback(o['x'],(o['y0']+o['y1'])/2)
                l,r=o['x']-o['w']/2,o['x']+o['w']/2
                if bay:
                    rect(l,storey.get('y0',0),r,storey.get('y1',base['top']),z+o.get('out',.45))
                else:
                    # Standard reveal where only the opening, not its depth, was surveyed.
                    rect(l,o['y0'],r,o['y1'],z-.12 if o['kind']!='blind' else z)
                    if o['kind'] in ('casement','sash','fixed'):
                        rect(l-.05,o['y0']-.06,r+.05,o['y0'],z+.05)
        for b in house.get('bands',[]):
            rect(b.get('x0',a),b['y'],b.get('x1',c),b['y']+b['h'],b.get('out',.05))
        for u in house.get('uprights',[]):
            rect(u['x']-u['w']/2,u['y0'],u['x']+u['w']/2,u['y1'],u.get('out',.08))
        for shop in base.get('shops',[]):
            l,r=shop['x0'],shop['x1']
            z=setback((l+r)/2,base['top']/2)
            rect(l,0,r,base['top'],None)
            fascia=shop.get('fascia')
            if fascia:
                depth=.05 if fascia.get('material') in ('stone','tile') else .12
                rect(l,fascia['y0'],r,fascia['y1'],z+depth)
            aw=shop.get('awning')
            if aw:
                drop=aw.get('drop',aw['out']*.42)
                area=rect(aw['x0'],aw['y']-drop-aw.get('edge',.15),aw['x1'],aw['y'],aw['out'])
                if area is not None:
                    out[area]=np.clip((aw['y']-y[area[0],None])/max(.001,drop),0,1)*aw['out']
        for t in house.get('things',[]):
            if t['kind'] in ('mural','screen','plaque','canopy','menu','vent','street-plate','clock','aircon'):
                rect(t['x']-t['w']/2,t['y'],t['x']+t['w']/2,t['y']+t['h'],t.get('out',.04))
    return x[None,:],y[:,None],out,solid,paint
