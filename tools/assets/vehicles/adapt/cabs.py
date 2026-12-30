"""Other cabbies. The player's cab and its cabin are built separately."""
from functools import partial
import numpy as np
from cab import cab
from fittings import plate

def build(g, classic=False):
    cab(g, traffic=True)
    close = g.lod == 0
    if g.lod < 2:
        for key, mats in g.parts.items():
            if key.startswith('Head') or 'Tint' not in mats: continue
            mats['Privacy' if key.startswith('DoorR') else 'Glass'] = mats.pop('Tint')
        # Driver's seat, partition, facing tip-ups and three rear cushions.
        box = lambda m,p,size: g.box(m,p,size,.034 if close else 0.,n=2,bevel=0)
        box('Cabin',(0,.7,-1.021),(1.72,.577,.37))
        box('Cabin',(0,.78,.046),(1.73,.76,.108))
        box('Privacy',(0,1.42,.048),(1.72,.608,.055))
        box('Seat',(.413,.95,-.195),(.512,.631,.166))
        box('Seat',(.413,1.356,-.198),(.257,.196,.087))
        box('Cabin',(0,.69,1.731),(1.6,.33,.582))
        box('Seat',(0,1.038,1.991),(1.584,.631,.167))
        for x in [-.545,0,.545]:
            box('Seat',(x,1.438,1.974),(.273,.2,.118))
        if close:
            g.ring('Plastic',(.413,1.096,-.853),.171,.018,'z',22,5)
            for s in [-1,1]:
                g.tube('Seal',[(s*.407+.12,1.054,-1.282),(.12,1.091,-1.265),(s*.317-.28,1.108,-1.26)],.01,5)

    # Seat the hire lamp flush with the crown.
    g.box('Seal',(0,1.857,-.589),(.498,.073,.181),.032,n=2,bevel=0)
    if classic:
        # Steeper windscreen and a high, round crown tapering into a short boot.
        for part,mats in g.parts.items():
            if part.startswith('Wheel'): continue
            for chunks in mats.values():
                for p,n,f in chunks:
                    x,y,z=(p+g.pivots[part]).T
                    height=np.clip((y-1.)/.8,0,1)
                    p[:,0]-=.069*x*height**2
                    p[:,1]+=height*(.086-.094*x*x-.035*np.square(z-.57))
                    p[:,2]-=height*(.129+.17*np.maximum(z-1.,0))
                    p[:,2]+=.079*np.clip((-z-1.26)/.895,0,1)
        if g.lod<2:
            # Full black bumper and smaller chrome radiator with transverse slats.
            g.box('Plastic',(0,.387,-2.376),(1.841,.192,.182),.074,n=3,bevel=0)
            g.box('Chrome',(0,.717,-2.369),(.822,.529,.054),.058,n=3,bevel=0)
            g.box('Plastic',(0,.717,-2.397),(.752,.471,.023),.048,n=2,bevel=0)
            for j in range(9):
                g.box('Chrome',(0,.522+j*.048,-2.413),(.716,.014,.011))
            for s in (-1,1):
                g.tube('Plastic',[(s*.946,.653,-1.087),(s*.946,.653,1.105)],.034,6)
                g.tube('Seal',[(s*.89,1.04,.956),(s*.795,1.821,.956)],.024,5)
                if close:
                    for end in 'FR':
                        key='Wheel'+end+('L' if s<0 else 'R')
                        x,y,z=g.pivots[key]
                        g.node(key)
                        g.disc('Steel',(s*.938,y,z),.221,.014,'x',26)
                        g.disc('Satin',(s*.953,y,z),.103,.023,'x',18)
                        for j in range(9):
                            t = 2*np.pi*j/9
                            g.disc('Trim',(s*.951,y+.147*np.sin(t),z+.147*np.cos(t)),.024,.014,'x',6)
                        g.ring('Steel',(s*.949,y,z),.183,.013,'x',24,4)
                        g.node()

    for front,z,y in [(True,-2.477 if classic else -2.439,.381 if classic else .435),(False,2.435,.718)]:
        key = 'PlateFront' if front else 'PlateRear'
        del g.parts[key],g.pivots[key]
        plate(g,z,y,front,'LQ12 HXM' if classic else 'LQ24 GXB')

fleet = {'taxi': build, 'taxi-old': partial(build,classic=True)}
