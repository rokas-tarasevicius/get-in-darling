"""The Scalpel, 52 Lime Street, Kohn Pedersen Fox, completed 2018.
190 m high, 38 above-ground levels per planning and map record. 62.9 m
frontage by 44.1 m, from w498820075. OSM parts w659342595–99 encode
the five planes. Viewed from St Andrew Undershaft, the tip is 17 m east
and 24.8 m south of the street corner. The eastern knuckle is +47 m.
The south core rises to +154 m, its roof pitches up to +164 and +190 m.
North glass largely invisible to laser. Peak +186 m. Street datum 16.43 OD
from Leadenhall, not the interpolated ground through the basement excavation.
1.5 m glazing grid and c. 4.15 m floor spacing read against the
Leadenhall elevation. Warm ground floor and bollards from May 2023.
The southwest trees, tenant decoration and lobby interior are omitted.
"""
from lib import *

site=Site('scalpel','The Scalpel',533250,181110,y=16.43,
          radius=64,replaces=['w498820075'])
G,W,A,D,F='glass-curtain','glass-window','aluminium','iron-black','steel'
NW=(-31.4,22.1,0)
TIP=(-14.4,-2.7,189.5)  # the cap adds the final half metre
SW=(-1.3,-21.7,154)
SE=(27.7,-20.7,154)
UP=(25.6,-1,164)
NE=(23.1,22.6,47)
def foot(p,z=0):return (*p[:2],z)

def span(pts,axis,at):
    # Intersect a fold with one plane of the glazing grid.
    hits=[]
    for a,b in zip(pts,np.roll(pts,-1,0)):
        l,r=a[axis],b[axis]
        if min(l,r)<=at<max(l,r):
            hits.append(a+(b-a)*(at-l)/(r-l))
    return hits

def strip(k,mat,a,b,n,width,depth):
    if np.linalg.norm(b-a)<.12:return
    side=unit(np.cross(n,b-a))*width*.5
    head=n*depth
    k.quad(mat,a-side+head,b-side+head,b+side+head,a+side+head)
    if not k.lod:
        k.quad(mat,a-side,b-side,b-side+head,a-side+head)
        k.quad(mat,b+side,a+side,a+side+head,b+side+head)

def skin(k,pts,axis=0,tone=1):
    pts=np.asarray(pts,float)
    n=unit(np.cross(pts[1]-pts[0],pts[-1]-pts[0]))
    with k.shade(tone):
        k.poly(G,pts)
    start,stop=pts.min(0),pts.max(0)
    pitch=k.pick(1.5,3,6)
    for u in np.arange(ceil((start[axis]+.22)/pitch)*pitch,stop[axis]-.22,pitch):
        cut=span(pts,axis,u)
        if len(cut)==2:
            strip(k,D,*cut,n,k.pick(.078,.103,.19),k.pick(.17,.18,.25))
    for i in range(39):
        z=8.6+4.15*i
        if z<start[2]+.1 or z>stop[2]-.2:continue
        if k.lod==2 and i%2:continue
        cut=span(pts,2,z)
        if len(cut)!=2:continue
        a,b=cut
        seed=(i*851+round(stop[0]*11)+round(start[axis]*107))%157
        if seed%4<2 and i<35 and z+3.8<stop[2]:
            high=span(pts,2,z+3.16)
            if len(high)==2 and np.linalg.norm(b-a)>8:
                c,d=high
                if (b-a)@(d-c)<0:c,d=d,c
                left=((seed*37)%59)*.011
                right=left+.11+(seed%5)*.042
                ring=np.array([a+(b-a)*left,a+(b-a)*right,c+(d-c)*right,c+(d-c)*left])
                if np.cross(ring[1]-ring[0],ring[2]-ring[0])@n<0:ring=ring[::-1]
                k.poly(W,ring+n*k.pick(.033,.085,.126),win=-260-(i*7+int(stop[0]))%70)
        strip(k,F,a,b,n,k.pick(.13,.145,.81),k.pick(.21,.22,.371))
        if k.lod<2 and z-.39>start[2]:
            strip(k,D,a-[0,0,.29],b-[0,0,.29],n,.33,k.pick(.068,.113,.24))

def tower(k):
    skin(k,[NW,TIP,NE],tone=.97)
    skin(k,[TIP,UP,NE],tone=.8)
    skin(k,[foot(NE),NW,NE])
    skin(k,[NW,foot(SW),SW,TIP],1)
    skin(k,[foot(SW),foot(SE),SE,SW])
    skin(k,[foot(SE),foot(UP),UP,SE],1,.8)
    skin(k,[foot(UP),foot(NE),NE,UP],1,.79)
    skin(k,[TIP,SW,UP],tone=.83)
    skin(k,[SW,SE,UP],tone=.74)
    for a,b in [(NW,TIP),(TIP,NE),(TIP,UP),(NE,NW),(UP,NE),(SE,UP),(TIP,SW),(SW,SE)]:
        k.tube(A,[a,b],.106 if (a,b)==(TIP,NE) else .78,n=4)
    for p in [SW,SE,NE]:
        k.tube(A,[foot(p,-17),p],.63,n=4)

def lobby(k):
    # Lime Street Square lies over a hollow in the elevation grid.
    paving=[(-33.2,21.4),(-29.8,3.4),(-24.8,-6.9),(-16.1,-12.9),
            (-9,-17.9),(-3.6,-21.2),(1.34,-19.36),(-8.6,6),(-25,22.6)]
    k.prism('stone-granite',paving,(-21,.26),bevel=.06)
    with k.on(NW[:2],SW[:2]):
        k.box(F,(0,53.13),(-.29,.05),(-19,.54))
        k.box(F,(0,53.13),(-.31,.04),(8.37,8.63))
        for x in np.arange(1.4,53,2.113):
            k.box(D,(x-.048,x+.048),(-.263,.01),(.38,8.56))
        for x in [4.6,12.4,20.2,28,35.8,43.6,50]:
            k.box(D,(x-.18,x+.18),(-.64,.01),(.24,8.58))
            k.box(A,(x-.09,x+.09),(-.782,-.62),(.24,8.58))
        for x in (6.7,10.32,14.13,17.94,37.72,41.55,45.32,49.13):
            k.plate('glass-shop',[(x-1.78,.51),(x+1.78,.51),(x+1.78,7.96),(x-1.78,7.96)],y=-k.pick(.084,.092,.125))
        if k.lod==2:return
        k.box(D,(19.66,36.04),(-3.1,.41),(4.14,4.44),bevel=.055)
        for x in (22.24,27.53,32.8):
            k.lathe('glass-shop',[(1.836,.22),(1.836,3.94)],x,-.45,n=24)
            k.lathe(F,[(1.87,.06),(1.87,.57)],x,-.45,n=24)
            k.lathe(F,[(1.87,3.88),(1.87,4.17)],x,-.45,n=24)
            for t in np.linspace(-1.43,1.43,7):
                k.lathe(D,[(.06,.31),(.06,4.01)],x+1.844*sin(t),-.45-1.844*cos(t),n=7)
            k.lathe(F,[(1.869,1.22),(1.869,1.285)],x,-.45,n=24)
            if not k.lod:
                k.flood(x,-2.79,4.01,[x,-1.34,.94],3280,2100)
                k.box('clock-face',(x-1.76,x+1.76),(-2.95,-2.77),(4.11,4.17))
        k.box(D,(24.25,30.73),(-.81,.03),(5.07,6.2))
        k.text(A,'52 LIME STREET',27.52,5.36,.41,y=-.84)
        for x in np.arange(1,49,2.45):
            if 19.5<x<37:continue
            k.lathe(F,[(.125,-17),(.125,1.27),(.109,1.308),(0,1.308)],x,-3.74,n=10)
            k.lathe(D,[(.13,1.14),(.13,1.19)],x,-3.74,n=10)
    with k.on(NE[:2],NW[:2]):
        k.box(F,(0,54.5),(-.24,.04),(-17,.43))
        for x in np.arange(1.39,54.3,1.55):
            k.box(D,(x-.053,x+.053),(-.183,.02),(.38,min(8.24,(55-x)*.85+.46)))
        for j in range(9):
            x=3.2+j*5.99
            if j not in (2,6):
                height=6.91 if j not in (1,4,7) else 3.72
                k.plate('glass-shop',[(x-2.84,.44),(x+2.84,.44),
                                      (x+2.84,height),(x-2.84,height)],y=-.074)
                if not k.lod:
                    for d in (-2.61,2.61):
                        k.box(F,(x+d-.04,x+d+.04),(-.28,-.01),(.35,height))
                    k.box(F,(x-2.84,x+2.84),(-.226,.01),(1.14,1.2))
                    if j%2==1:
                        k.box(D,(x-2.78,x+2.78),(-.177,-.048),(.39,.85))
            else:
                k.box(D,(x-2.28,x+2.28),(-.59,.02),(3.61,3.94))
                k.plate(W,[(x-2.1,.4),(x+2.1,.4),(x+2.1,3.63),(x-2.1,3.63)],y=-.128,win=-279-j)
                k.box('clock-face',(x-1.96,x+1.96),(-.564,-.45),(3.58,3.68))
                for dx in (-2.17,0,2.17):
                    k.box(F,(x+dx-.09,x+dx+.09),(-.27,.02),(.32,3.68))
                for dx in (-.24,.24):
                    k.box(A,(x+dx-.037,x+dx+.037),(-.335,-.02),(.92,1.98))

def detail(k):
    # The opaque south service core. Split the metal skin into narrow
    # cassettes and set the floor vents back between the projecting rails.
    with k.on(SW[:2],SE[:2]):
        k.box(F,(3.04,15.44),(-.34,.04),(-20,153.94))
        if k.lod!=2:
            for j in range(12):
                x=3.08+j*1.11
                k.box(A,(x-.042,x+.042),(-.47,-.28),(-5,154),skip='back')
            for i in range(36):
                z=8.6+i*4.15
                k.box(D,(3.12,15.36),(-.415,-.28),(z-.58,z-.14),skip='back left right')
                if not k.lod:
                    for t in (0,.135,.27):
                        k.box(F,(3.16,15.32),(-.504,-.32),(z-.54+t,z-.51+t),skip='back left right')
    if k.lod==2:return
    with k.on(NW[:2],SW[:2]):
        # Channel sections under the door canopy, and tie rods at its ends.
        for x in np.linspace(19.83,35.84,11):
            k.box(F,(x-.07,x+.07),(-3.05,.04),(4.01,4.24))
            if x<21 or x>35:
                k.tube(F,[(x,-2.91,4.39),(x,-.2,8.4)],.047,n=6)
        for x in np.arange(1,52,2.4):
            k.box(F,(x-.084,x+.084),(-.32,.03),(6.38,6.55))
        if not k.lod:
            for x in np.arange(2,52,2.55):
                k.box('clock-face',(x-.59,x+.59),(-.265,-.13),(7.67,7.76))
            for z in (1.28,3.86,6.48):
                k.box(F,(.85,53),(-.327,.05),(z-.038,z+.038))
            for x in (8.9,16.4,40.3,47.1):
                k.flood(x,-.42,7.6,[x,-.17,1.6],3600,2200)
    with k.on(NE[:2],NW[:2]):
        for z in (3.815,6.93):
            k.box(F,(0,54.12),(-.207,.045),(z-.058,z+.058))
        for x in (2,4,6,8,10,13,18,22,26,30,34,37,42,46,50,52):
            k.box(F,(x-.05,x+.05),(-.19,.05),(.2,8.46))
            if k.lod:continue
            k.box(A,(x-.088,x+.088),(-.25,-.03),(3.68,3.92))
            k.box(A,(x-.071,x+.071),(-.25,-.03),(6.82,7.07))
        if not k.lod:
            for x in (8,13.18,19,23.7,32.3,41.9,47.8,51.45):
                k.box('clock-face',(x-.55,x+.55),(-.261,-.17),(6.59,6.664))
                k.flood(x,-.43,6.45,[x,-.18,.58],3300,1700)
    for i in range(6):
        x=-31.44+1.59*i
        y=16.92-3.33*i
        k.box(F,(x-.14,x+.14),(y-.14,y+.14),(-17,1.26),bevel=.052)
        if not k.lod:
            k.box(A,(x-.147,x+.147),(y-.147,y+.147),(1.15,1.21))

def build(k):
    with k.label("Core and entrances"):detail(k)
    with k.label("Plaza"):lobby(k)
    with k.label('Blade'):tower(k)
    k.prism(D,[p[:2] for p in [NW,SW,SE,UP,NE]],(-21,0),skip='bottom top')
    wing=site.outline('w659342595')
    k.floor(F,wing,z=46.86)
    for i,w in k.edges(wing):
        if i>=2:k.plate(G,[(0,-18),(w,-18),(w,46.86),(0,46.86)])
    if k.lod<2:
        for i,w in k.edges(wing):
            if i<2:continue
            for z in np.arange(8.6,46.8,4.15):
                k.box(F,(0,w),(-.18,.02),(z-.133,z+.13))
            for x in np.linspace(0,w,round(w/1.5)+1):
                k.box(D,(x-.05,x+.05),(-.12,.05),(-2,46.83))
            k.box(A,(0,w),(-.27,.04),(46.36,47))

export(site,build,'52 Lime Street. [exempt laser: the north faces reflect the scan away. The rear roof and crest register at 154–186 m.]')
