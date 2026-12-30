"""Keep adjacent elevations together. The gutter belongs to each patch at every mip level."""
from dataclasses import dataclass,field
from PIL import Image
import math
import numpy as np

from codec import PAGE,PAD,INNER


@dataclass
class Layout:
    free:list=field(default_factory=lambda:[(0,0,PAGE,PAGE)])
    placed:list=field(default_factory=list)

    def add(self,w,h,payload):
        # A guillotine cut has disjoint free rectangles. Keep a complete column
        # for the next neighbour when its height is likely to match.
        dx,dy=((s+2*PAD+3)//4*4 for s in (w,h))
        options=[(a*b-dx*dy,v,u,i) for i,(u,v,a,b) in enumerate(self.free) if a>=dx and b>=dy]
        if not options:return False
        _,_,_,index=min(options)
        u,v,a,b=self.free.pop(index)
        if a-dx >= b-dy:
            cuts=[(u+dx,v,a-dx,b),(u,v+dy,dx,b-dy)]
        else:
            cuts=[(u+dx,v,a-dx,dy),(u,v+dy,a,b-dy)]
        self.free.extend(c for c in cuts if min(c[2:])>2*PAD)
        self.placed.append((u+PAD,v+PAD,w,h,payload))
        return True


def cuts(width,height):
    """Use adjacent cuts at exact shared texel boundaries, never squash an oversize front."""
    nx,ny=math.ceil(width/INNER),math.ceil(height/INNER)
    for j in range(ny):
        for i in range(nx):
            yield (round(width*i/nx),round(height*j/ny),round(width*(i+1)/nx),round(height*(j+1)/ny))


def arrange(rows):
    pages=[]
    for w,h,obj in rows:
        if w<1 or h<1 or w>INNER or h>INNER:raise ValueError('Invalid patch size')
        # The page before the last one may still have a corner for something small.
        if not any(p.add(w,h,obj) for p in pages[-2:]):
            pages.append(Layout())
            assert pages[-1].add(w,h,obj)
    return pages


def compose(page,load):
    canvas=Image.new('RGB',(PAGE,PAGE),'#807b72')
    for x,y,w,h,payload in page.placed:
        pic=load(payload)
        if pic.size!=(w,h):raise ValueError('Wrong patch size')
        padded=np.pad(np.asarray(pic.convert('RGB')),((PAD,PAD),(PAD,PAD),(0,0)),mode='edge')
        canvas.paste(Image.fromarray(padded),(x-PAD,y-PAD))
    return canvas
