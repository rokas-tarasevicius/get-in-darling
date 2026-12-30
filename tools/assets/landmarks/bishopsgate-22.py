"""22 Bishopsgate. PLP Architecture, 278 m, 62 storeys, 23-sided plan.
OSM w717332347 is 101.2 by 45.7 m, long axis 57.3 degrees from east.
The constituent outlines give the 212 and 220 m shoulders, 260 m plant
deck, and a 12 m undercroft on the north-east corner. The laser reaches
281.5 m over the top screen. Origin 15.97 OD, pavement +0.8 to +0.1 m
along Bishopsgate. Colonnade proportions from July 2024 street views.
The mullions use a nominal 1.52 m pitch and the spandrels a 4.2 m
office module. Door groupings and coloured ceiling panels simplified.
"""
from lib import *

site=Site('bishopsgate-22','22 Bishopsgate',533116,181238,y=15.97,
          radius=76,replaces=['w717332347'])
G,W,A,D,F='glass-curtain','glass-window','aluminium','iron-black','steel'
HALL=12
PARTS={373627:12,373628:212,373629:220,373630:278,374379:260,374380:260}
RINGS={i:site.outline('w717'+str(i)) for i in PARTS}

def skin(k,w,lo,hi):
    n=max(1,round(w/1.52))
    # Keep slab lines continuous across changes of wall direction.
    bands=[z for z in [HALL+i*4.2 for i in range(64)] if lo<=z<hi-.38]
    for a,b in zip([lo]+bands[4::5],bands[4::5]+[hi]):
        k.plate(G,[(0,a),(w,a),(w,b),(0,b)])
        if k.lod==0:
            for x in np.linspace(0,w,n+1):
                k.box(F,(x-.038,x+.038),(-.12,.011),(a,b),skip='back top bottom')
    if k.lod==1:
        for x in np.linspace(0,w,n+1)[::2]:
            k.plate(F,[(x-.064,lo),(x+.064,lo),(x+.064,hi),(x-.064,hi)],y=-.14)
    # Short runs of occupied desks interrupt the reflections at night.
    for j,z in enumerate(bands):
        if w<7 or z+3.91>hi or (j+round(w))%4!=1:continue
        if k.lod==2 and j%3:continue
        span=min(n,4+(j*7+round(w))%7)
        x=((round(w)*3+j*5)%max(1,n-span))*w/n
        end=x+span*w/n
        k.plate(W,[(x,z+1.22),(end,z+1.22),(end,z+3.8),(x,z+3.8)],
                y=-k.pick(.036,.078,.14),win=-253-(round(w)*33+j*11)%74)
    k.box(F,(0,w),(-.2,.02),(hi-.32,hi),skip='bottom left right')
    slots=[(138,146.4),(217.8,226.2),(hi-8.3,hi-.32)]
    if k.lod==2:
        for a,b in slots:
            if a>=lo and b<=hi:
                with k.shade(.56):
                    k.plate(F,[(0,a),(w,a),(w,b),(0,b)],y=-.37)
        # Retain the total dark area with one transom for three floors.
        for z in bands[1::3]:
            b=min(hi-.32,z+1.14)
            if z<b and not any(a<=b and stop>=z for a,stop in slots):
                k.plate(D,[(0,z),(w,z),(w,b),(0,b)],y=-.18)
        return
    for z in bands:
        k.plate(D,[(0,z),(w,z),(w,z+.43),(0,z+.43)],y=-.07)
        if not k.lod:
            k.box(F,(0,w),(-.168,.02),(z+.18,z+.26),skip='left right back')

    for a,b in slots:
        if a<lo or b>hi or (a<hi-8.3 and b>hi-8.3):continue
        k.plate(D,[(0,a),(w,a),(w,b),(0,b)],y=-.24)
        for j in range(n):
            x=(j+.5)*w/n
            if k.lod==0:
                k.box(F,(x-.34,x+.34),(-.35,-.19),(a,b),skip='back top bottom')
            else:k.plate(F,[(x-.34,a),(x+.34,a),(x+.34,b),(x-.34,b)],y=-.37)

def tower(k):
    # Expose the tops of shared walls only where the parapets step.
    edges={(tuple(a),tuple(b)):PARTS[i] for i,r in RINGS.items()
           for a,b in zip(r,np.roll(r,-1,0))}
    for i,r in RINGS.items():
        h=PARTS[i]
        k.floor(F,r,z=h)
        if h==HALL:continue
        for j,w in k.edges(r):
            lo=edges.get((tuple(r[(j+1)%len(r)]),tuple(r[j])),HALL)
            if h>lo: skin(k,w,lo,h)

def soffit(k):
    # The NE cantilever straddles the turn towards Undershaft.
    for x,y in [(16.7,40.3),(10.4,47.9),(16.3,48.2)]:
        k.lathe(F,[(.75,-4),(.75,1.5),(.64,1.7),(.64,HALL)],x,y,n=k.pick(14,10,6))
    if k.lod==2:return
    for y in np.linspace(34,49,8):
        x=14.9-(y-34)*.52
        end=min(18.66,15.7+(y-34)*.46)
        k.box(F,(x,end),(y-.07,y+.07),(11.49,11.74))
        if not k.lod:
            k.lathe('clock-face',[(0,11.45),(.195,11.45),(.195,11.52)],(x+end)/2,y,n=10)
    for u,v,tip in [(-36.88,-15.99,-22.55),(-12.76,8.31,-21.24),(11.74,33.43,-20.25)]:
        k.box(A,(tip,-15.96),(u,v),(11.42,11.75))
        k.box(F,(tip-.042,tip+.18),(u,v),(11.33,11.61),skip='back')
        if k.lod:continue
        for y in np.linspace(u+.2,v-.2,15):
            k.box(F,(tip+.03,-15.93),(y-.013,y+.013),(11.379,11.61))
        for y in np.linspace(u+1.1,v-1.1,6):
            k.lathe(F,[(.238,11.31),(.238,11.47)],-17.72,y,n=10)
            k.lathe('clock-face',[(0,11.28),(.183,11.28),(.183,11.33)],-17.72,y,n=10)
    # Coloured glazing between the pale soffit panels.
    for y,x in ((-14.4,-21.13),(10.05,-20.34),(34.85,-19.0)):
        k.box(D,(x,-15.93),(y-1.46,y+1.49),(11.33,11.69))
        if not k.lod:
            for i in range(5):
                for j in range(3):
                    c=x+.04+i*(-16-x)/5
                    d=y-1.4+j*.944
                    with k.tint(['#ba394d','#dc8f31','#985342','#e1b25d','#9c5e72'][(i+j*3)%5]):
                        k.box('paint',(c,c+(-16-x)/5-.07),(d,d+.88),(11.28,11.37),skip='top')

def hall(k):
    a=radians(33)
    ring=site.outline('w717332347')@np.array([[cos(a),sin(a)],[-sin(a),cos(a)]])
    podium=ring[[0,1,2,3,4,5,6,7,12,13,14,15,16,21,22]].copy()
    podium[podium[:,0]<-16,0]=-16
    podium[-1]=(-18.58,-43.74)
    podium=np.vstack([podium,(-16.56,-47.81)])
    k.prism(G,podium,(-4,HALL-.29),skip='bottom top')
    for y in np.arange(-32.6,33.2,8.2):
        k.lathe('stone-portland',[(.74,-4),(.74,HALL)],-19.28,y,n=k.pick(18,10,6))
    k.prism(A,ring,(HALL-.29,HALL),skip='top')
    soffit(k)
    for i,w in k.edges(podium):
        if i==11:
            k.extrude(F,[(0,-3),(w,-3),(w,.96),(0,.39)],(-.217,.08))
        else:k.box(F,(0,w),(-.18,.05),(-3,-.86 if i in (3,4,5,6) else -.32))
        if k.lod==2: continue
        if i in (3,4,5,6,7,8,9,0) and w>6:
            for j in range(1,round(w/3)):
                x=j*w/round(w/3)
                k.plate('glass-shop',[(x-1.41,-1.19),(x+1.41,-1.19),(x+1.41,2.4),(x-1.41,2.4)],y=-.088)
                k.box(F,(x-1.46,x+1.46),(-.9,.04),(2.4,2.604))
                k.box(F,(x-.054,x+.054),(-.248,.03),(-2,2.42))
                if not k.lod:
                    k.box('clock-face',(x-.85,x+.85),(-.84,-.73),(2.367,2.415))
                    for dx in (-1.41,1.41):
                        k.box(A,(x+dx-.059,x+dx+.059),(-.27,.07),(-3,2.42))
                    for dx in (-.13,.13):
                        k.box(A,(x+dx-.027,x+dx+.027),(-.3,-.08),(-.38,.65))
        if i not in (11,12) and not k.lod:
            for j in range(int(w/3.12)):
                x=(j+.5)*w/int(w/3.12)
                k.box(F,(x-.057,x+.057),(-.38,.04),(-3,11.63),skip='back')
                if j%3==2:
                    for z in (4.12,7.16):
                        k.plate(W,[(x-1.49,z),(x+1.49,z),(x+1.49,z+2.18),(x-1.49,z+2.18)],
                                y=-.084,win=-270-(i*19+j*13)%47)
        for x in np.linspace(0,w,round(w/1.64)+1):
            k.box(D,(x-.063,x+.063),(-.17,.02),(-4,HALL-.22),skip='back')
        for z in (3.72,6.7,9.6):
            k.box(F,(0,w),(-.24,.01),(z-.063,z+.063))

    if not k.lod:
        with k.at(x=-16,yaw=-90):entrance(k)

def entrance(k):
    # West, looking in from Bishopsgate. Positive x runs south.
    for x in np.arange(32.6,-33.3,-8.2):
        k.lathe(A,[(.78,-3),(.78,.62+x*.01),(.747,.69+x*.01)],x,-3.28,n=16)
        k.lathe(A,[(.776,11.57),(.776,11.75)],x,-3.28,n=16)
    for x in (-28.9,-12.5,3.9,20.3):
        # Pairs of weather lobbies with curved stainless caps.
        for u in (x-1.64,x+1.64):
            k.lathe('glass-shop',[(1.44,-3.1),(1.44,3.52)],u,-.39,n=20)
            k.lathe(A,[(1.47,3.49),(1.47,3.74),(0,3.74)],u,-.39,n=20)
            k.lathe(D,[(1.468,-3.2),(1.468,.73+u*.011)],u,-.39,n=20)
            for t in np.linspace(-1.48,1.48,7):
                k.lathe(F,[(.049,-3),(.049,3.58)],u+1.45*sin(t),-.39-1.45*cos(t),n=6)
            k.lathe(A,[(1.456,1.58+u*.01),(1.456,1.649+u*.01)],u,-.39,n=20)
        k.box(F,(x-3.67,x+3.67),(-2.23,.12),(3.78,3.93),bevel=.04)
        k.box('clock-face',(x-3.55,x+3.55),(-2.24,-2.09),(3.79,3.84))
        k.flood(x,-2.24,5.42,[x,-1.35,1.58],3300,3700)
    for x in np.arange(-32,34,2.0):
        h=1.35+.01*x
        k.lathe(D,[(.145,-3),(.145,h),(.121,h+.09),(0,h+.09)],x,-4.63,n=10)
        k.lathe(F,[(.15,h-.11),(.15,h-.038)],x,-4.63,n=10)
    for x in (-20.7,-4.3,12.1,28.5):
        for z in (1.24,3.8,6.54,9.24):
            k.plate(W,[(x-2.76,z),(x+2.76,z),(x+2.76,z+2.32),(x-2.76,z+2.32)],
                    y=-.074,win=-269-int(abs(x*7+z))%49)
        k.box(D,(x-2.82,x+2.82),(-.33,.1),(1.06,1.26))
    k.box(D,(-34,-31.98),(-2.83,-2.31),(-2.87,11.82))
    for j in range(5):
        x=-33.83
        z=2.08+j*1.92
        with k.tint(['#ba3846','#dea833','#754559','#c65732','#b3823a'][j]):
            k.box('paint',(x,x+1.69),(-2.94,-2.74),(z,z+1.8))
        k.box(D,(x-.09,x+1.78),(-3.16,-2.41),(z-.14,z))
    k.text(A,'22',-33,1.17,.64,y=-2.86)
    for x in (-30,-15,0,15,30):
        k.flood(x,-4.45,11.42,[x,-.27,5.2],4120,5800)

def build(k):
    with k.label('Facets'):tower(k)
    with k.at(yaw=-33),k.label('Galleria'):hall(k)

export(site,build,'Faceted office tower and the public frontage on Bishopsgate.')
