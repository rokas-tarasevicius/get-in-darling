"""Buckingham Palace and Victoria Memorial, looking down The Mall.
OSGB 529066.66 179676.58. Ground on the forecourt 5.85–6.46 m OD.
Frame turned 124.7 degrees, x along the east elevation, y towards the
gardens. Survey origin below Winged Victory at 529157.1 179739.2.
EA 1 m first returns, r5208404 and the separate roof polygons. The
107.8 m east range (w1226754902) is about 14 m deep between pavilions.
Balcony block 18.8 m wide, 2.4 m forward of the wings. Each wing has
seven bays at 4.43 m from the square-on view behind the bronze lions.
3+7+3+7+3 bays in all. Balcony at 7.35 m above the yard, main cornice
22.45 m, roof balustrade 24.1, pavilion roofs 26.0, central attic 27.7.
Outer gates at x -46 and 47.6, middle at .84. The laser puts their piers on
the line y 62.0, 37.6 m from the recessed wings and 62 m from the statue.
Lamp tops on the centre gate 10.7 m high. The court behind the palace
measures 74 by 70. Garden range projects to 225 m, offices reach 242 m.
The memorial steps span 57.3 m (w167059075), with two 48 m water basins
(w374945230 and w374945232), platform 1.84 m above the road, plinth
15.0 m across (w374945234), crown 26 m including the gilded Victory.
"""
from lib import *

# Independent ranges around the courts. The building relation's outside
# ring alone would fill in the entire quadrangle and both service courts.
ROOFS = dict(zip([f'w1226754{i}' for i in range(887,902)],
                 [20.67,8,7.82,8.92,8.08,9.12,6.94,8.68,14.14,9.17,7.56,18.71,23.28,24.42,19.14]))
ROOFS.update({'w1037796041':20.49,'w1213040567':9.57,'w1226905189':26.22})
site = Site('buckingham-palace','Buckingham Palace and the Victoria Memorial',
            529066.66,179676.58,y=5.85,replaces=[*ROOFS,'w1226754902','w374945234',
            'w554703202','w554703203','w554703204','w554703205'],radius=225)
P, B, M, G = 'stone-portland','stone-bath','marble','stone-granite'
I, GOLD, BRONZE = 'iron-black','gilt','iron-painted'
SIDES = (-1,1)
FACES = (0,90,180,270)


def box(k,m,x,y,w,d,z,h,skip='bottom',bevel=0):
    k.box(m,(x-w/2,x+w/2),(y-d/2,y+d/2),(z,h),skip=skip,bevel=bevel)


def band(k,m,x,w,z,h,d,y=0):
    box(k,m,x,y-d/2+.02,w,d+.05,z,z+h,'back')


def ranges(k):
    c,s=cos(radians(124.7)),sin(radians(124.7))
    for id,h in ROOFS.items():
        ring=site.outline(id) @ np.array([[c,-s],[s,c]]) + (0,110)
        if k.lod==2:
            # Preserve the indentations of the courts and the stepped skyline.
            # Drop a corner only when its error from the chord is below 1.2 m.
            while len(ring)>4:
                a=np.roll(ring,1,axis=0)
                v=np.roll(ring,-1,axis=0)-a
                t=np.clip(((ring-a)*v).sum(1)/np.maximum((v*v).sum(1),1e-8),0,1)
                miss=np.linalg.norm(ring-a-v*t[:,None],axis=1)
                if min(miss)>1.2: break
                ring=np.delete(ring,np.argmin(miss),axis=0)
        k.prism(B,ring,(-4,h+.16),skip='bottom top')
        k.floor('lead',ring,z=h+.16)
        if not k.lod:
            for i,w in k.edges(ring):
                if w<4: continue
                band(k,B,w/2,w,h-1.31,.4,.41)
                if h>15 and min(ring[i,1],ring[(i+1)%len(ring),1])>214 and w>9:
                    count=round(w/4.12)
                    for z,th in [(6.92,.64),(17.41,.62)]: band(k,B,w/2,w,z,th,.64)
                    for j in k.bays(count,w/count):
                        for z,wh in [(1.58,2.3),(7.53,4.61),(15.59,1.69)]:
                            k.plate('glass-window',rect(1.82,wh,0,z),y=-.08,win=int(5*z+13*j))
                            k.trim(B,rect(1.82,wh,0,z),[(0,.06),(0,.33),(.22,.37),(.22,0)],closed=True)
                        if j==0 or j==count-1:
                            x=(1 if j else -1)*(w/count/2-.66)
                            k.lathe(B,[(.69,7.18),(.56,17.38),(.82,17.86)],x,-.23,n=10)
                elif h<13 or id in ('w1226754898','w1226754901'):
                    for j in k.bays(round(w/4.2),w/round(w/4.2)):
                        for z in np.arange(1.73,h-3.13,5.13):
                            k.plate('glass-window',rect(1.4,2.37,0,z),y=-.039,win=13*i+j)
                            if z<3: band(k,B,0,1.75,z-.17,.16,.16)
    if k.lod==2: return
    # The laser shows two high end roofs above the lower picture gallery.
    for x in (-23.56,24.12):
        box(k,B,x,206.5,6.46,8.36,22.61,26.03)
        box(k,'lead',x,206.5,6.65,8.56,25.97,26.4)
    box(k,'lead',.5,201.14,42,2.14,20.32,23.38)
    for x in (-47,47.5):
        box(k,'lead',x,154,7,64,18.36,19.95)
    k.lathe('copper-green',[(7,25.98),(5.2,26.65),(0,27.5)],.8,218,n=k.pick(32,16,8))


def palace(k):
    # Left, right and front edge of each section, then the number of lights.
    for a,b,y,n in [(-53.6,-39.9,98,3),(-39.9,-8.4,99.55,7),(-8.4,10.4,97.24,3),
                    (10.4,40.95,99.7,7),(40.95,54.2,98.25,3)]:
        w=b-a
        centre=w>16 and n==3
        h=27.7 if centre else 26 if n==3 else 24.25
        with k.at((a+b)/2,y):
            d=(116 if centre else 122 if n==3 else 113.6)-y
            box(k,P,0,(d+1.02)/2,w,d-1.02,-4,22.99)
            if n==3:
                box(k,P,0,(d+.58)/2,w-.08,d-.58,22.42,h)
                if k.lod<2:
                    box(k,'lead',0,(d+.56)/2,w+.26,d-.25,h-.32,h+.06,'')
                    box(k,P,0,(d+.56)/2,w+.34,d-.15,h-.63,h-.31,'')
                    for s in SIDES:
                        band(k,P,s*(w/2-1.2),1.02,22.49,h-22.88,.17,.54)
            else:
                box(k,'lead',0,9,w-1.4,8.4,22.91,24.24)
                box(k,P,11.3 if a>0 else -11.3,11.3,4.46,2.53,23.42,27.74)
            with k.label('east range'):
                elevation(k,w,n,centre)
                if k.lod==2 and n==3:
                    with k.shade(.53):
                        k.plate(P,[(-w*.42,22.69),(w*.42,22.69),(0,25.59 if centre else 24.53)],y=-.87)
                for z,dep,th in [(7.1,.52,.54),(21.65,.74,.81)]:
                    band(k,P,0,w+.24,z,th,dep)
                if n==3:
                    rise=3.82 if centre else 2.74
                    k.extrude(P,[(-w/2-.35,22.42),(w/2+.35,22.42),(0,22.42+rise)],(-.69,.74))
                    if k.lod<2:
                        k.pediment(P,w+.93,rise,22.54,.52,.53,-1.05)
                if n==3 and not centre:
                    stack=-1.03 if a>0 else 1.03
                    box(k,P,stack,12.1,3.6,2.36,25.43,28.07)
                    box(k,'lead',stack,12.1,3.76,2.52,27.88,28.25)
                if centre:
                    k.lathe('steel',[(.123,h-.3),(.078,37.25)],0,7,n=k.pick(10,7,4))
                    k.ball(GOLD,.19,0,7,37.25,n=6)
                    flag(k)
    with k.label('garden range'):
        ranges(k)
        returns(k)
    with k.tint('#af8173'):
        box(k,'paint',.3,81.5,140,39,.05,.55,'bottom')
    for x in (-51,-44,-37,-30,-24,-17,-11,-6,0,6,11,17,24,30,37,44,51):
        pavilion=abs(x)<9 or abs(x)>40
        k.flood(x,91.6,2.68,(x,98,14 if pavilion else 8.35),2800 if pavilion else 3400,
                14300 if pavilion else 3150)
    for x in (-8,0,8):
        k.flood(x,-11,2.2,(0,0,11),3000,8200)
    for x in (-11,11):
        k.flood(x,6,3.66,(0,0,9.85),3200,3750)
    for x in (-4,4):
        k.flood(x,5,12,(0,0,23),2900,12500)


def balusters(k,w,z,y,top):
    box(k,P,0,y,w,.52,z,z+.17,'')
    box(k,P,0,y,w+.09,.58,top-.16,top,'')
    if k.lod==2: return
    for i,x in enumerate(np.linspace(-w/2+.14,w/2-.14,round(w/k.pick(.33,.9,1))+1)):
        if not i%11 or k.lod:
            box(k,P,x,y,.32 if not i%11 else .16,.38,z+.14,top-.1,'top bottom')
        else:
            k.lathe(P,[(.11,z+.14),(.126,z+.42),(.064,top-.33),(.095,top-.13)],x,y,n=4)


def giant_order(k,x,pier):
    if pier:
        band(k,P,x,1.56,7.6,12.58,.23)
    elif k.lod==2:
        k.lathe(P,[(.66,7.6),(.56,20.56)],x,-.5,n=5)
    else:
        box(k,P,x,-.41,1.49,1.47,7.58,8.16)
        k.lathe(P,[(.69,8.12),(.71,8.32),(.59,8.51),(.51,18.76),
                   (.57,18.91),(.67,19.77),(.87,20.3)],x,-.52,n=k.pick(18,8,4))
    if k.lod==2: return
    y=-.27 if pier else -.58
    box(k,P,x,y,1.76,.59 if pier else 1.73,20.08,20.4,'')
    if k.lod: return
    if pier:
        for j in range(-3,4):
            with k.soot(.68):
                k.plate(P,rect(.085,10.72,x+j*.18,8.17),y=-.25)
    for h in [7.96,18.65]:
        box(k,P,x,y,1.63,.62 if pier else 1.49,h,h+.21,'')
    for j in range(-2,3):
        px=x+.29*j
        py=-.39 if pier else y-sqrt(.67**2-(px-x)**2)
        k.lathe(P,[(.063,18.95),(.19,19.63),(.095,19.8)],px,py,n=6)
        k.ball(P,.165,px,py-.13,19.77,n=8,squash=1.29)


def elevation(k,w,n,centre):
    pitch=(3.54 if centre else 3.37) if n==3 else w/7
    positions=(np.arange(n)-(n-1)/2)*pitch
    openings=[]
    for x in positions:
        portal=abs(x)<.1 and (centre or n==7)
        for z,h,span in [(1.68,2.51,1.55),(5.38,.81,1.31),(8.12,3.85,1.58),
                         (14.31,2.94,1.51),(19.14,.8,1.62)]:
            if z<7 and portal: continue
            if z<7 and n==3 and not centre and abs(x)<.1 and z<4:
                z,h=.61,3.89
            if k.lod==2:
                if h>1: k.plate('glass-window',rect(span,h,x,z),y=-k.air,win=int(134+x*3+z))
                continue
            openings.append(Window(x,z,span,h,bars=(2,3 if h>1 else 1),reveal=.24,
                                   frame='paint',tint='#dad5c7',bar=.049,lit=.59 if z>18 else None))
            if k.lod and z<7: continue
            if z>7 and h>1:
                band(k,P,x,span+.67,z-.23,.2,.22)
                cap=z+h+.2
                band(k,P,x,span+.74,cap,.18,.23)
                if not k.lod:
                    k.trim(P,rect(span,h,x,z),[(0,0),(0,.072),(.14,.115),(.19,.07),(.19,0)],closed=True)
                if z<12:
                    with k.at(x):
                        k.extrude(P,[(-1.29,cap+.15),(1.29,cap+.15),(0,cap+.73)],(-.21,.07))
                        if not k.lod:
                            k.trim(P,[(1.34,cap+.07),(0,cap+.68),(-1.34,cap+.07)],
                                   [(0,.15),(0,.34),(.14,.39),(.14,0)])
                            k.ball(P,.21,0,-.19,cap+.31,n=8)
        if portal:
            if k.lod==2:
                k.plate(I,arch(3.82,4.95,x=x,z=.45,n=4),y=-k.air)
            else:
                openings.append(Window(x,.41,3.82,5.04,head='round',fill=I,frame=None,
                                       reveal=.86,surround=.26,proud=.16,keystone=.6))
                if not k.lod:
                    for a in np.linspace(.1,pi-.1,13):
                        k.tube(P,[(r*cos(a),-.1,3.54+r*sin(a)) for r in [2.08,2.66]],[.066,.12],n=4)
    if k.lod==2:
        box(k,P,0,.57,w,1.14,-4,22.42)
    else:
        with k.soot(.91):
            k.wall(P,rect(w,26.47,0,-4),openings)
        for s in SIDES:
            box(k,P,(w/2-.07)*s,.56,.14,1.12,-4,22.41)
        for z,dep,th in [(.57,.32,.82),(4.66,.12,.16),(6.42,.21,.29),(18.55,.28,.17),
                         (20.4,.41,.22),(21.43,.53,.21),(22.42,.89,.16)]:
            band(k,P,0,w,z,th,dep)
    if not k.lod:
        for z in np.arange(1.48,6.4,.384):
            for x in positions:
                gap=2.15 if abs(x)<.1 and (centre or n==7) else .92
                if gap>pitch/2: continue
                for s in SIDES:
                    band(k,P,x+s*(pitch/2+gap)/2,pitch/2-gap-.025,z,.318,.106)
                    with k.shade(.54):
                        k.plate(P,rect(pitch/2-gap-.022,.064,x+s*(pitch/2+gap)/2,z-.065),y=-.021)
        for x in np.arange(-w/2+.16,w/2,.34):
            box(k,P,x,-.68,.2,.34,21.52,21.82,'top back')
    for x in (np.arange(n+1)-n/2)*pitch:
        if n==7 and abs(x)>w/2-.1: continue
        giant_order(k,x,n==7)
    if n==3:
        for s in SIDES:
            x=(w/2-(1.24 if centre else .57))*s
            band(k,P,x,2.43 if centre else 1.18,7.63,12.77,.82)
            if not k.lod and centre:
                k.trim(P,circle(.68,18,x,17.03),[(0,0),(0,.17),(.17,.2),(.21,0)],-.81,closed=True)
            if not k.lod:
                band(k,P,x,2.52 if centre else 1.32,18.76,1.49,.93)
    if centre:
        with k.label('balcony'):
            box(k,P,0,-1,12.5,2.27,6.87,7.61,'')
            balusters(k,12.43,7.58,-2,8.56)
            for s in SIDES:
                box(k,P,s*6.05,-1,.38,2.02,7.61,8.5)
                for x in (2.31,5.58):
                    k.extrude(P,[(s*x-.33,5.61),(s*x+.33,5.61),(s*x+.46,6.9),(s*x-.46,6.9)],(-1.48,.12),skip='')
    elif k.lod<2:
        balusters(k,w-.1,7.61,-.37,8.41)
    if n==7:
        balusters(k,w-.05,22.85,.27,24.27)
    else:
        if k.lod<2:
            band(k,P,0,w,27.34 if centre else 25.68,.31,.06,y=.61)
            with k.soot(.73):
                k.plate(P,[(-w*.39,22.67),(w*.39,22.67),(0,25.59 if centre else 24.52)],y=-.762)
            k.extrude(P,circle(.74 if centre else .54,k.pick(18,8,4),0,23.67),(-1.01,-.67))
        if not k.lod:
            for s in SIDES:
                for i in range(3):
                    x=s*(.88+i*.6)
                    k.ball(P,.43-.06*i,x,-.81,23.48-.11*i,n=10)
                    k.tube(P,[(x,-.93,23.22),(x+s*.6,-.91,23.02),(x+s*1.12,-.83,23.08)],.104,n=6)


def flag(k):
    with k.at(0,7,35.51):
        for s in SIDES:
            with k.at(mirror=s<0,yaw=0 if s>0 else 180):
                def stripe(tint,x0,z0,x1,z1,h,y):
                    with k.tint(tint):
                        k.plate('paint',[(x0,z0),(x1,z1),(x1,z1+h),(x0,z0+h)],y=-y)
                stripe('#233151',0,0,2.53,-.69,1.52,.017)
                if k.lod==2: continue
                for colour,w,dep in [('#e8dfce',.21,.044),('#af343b',.102,.062)]:
                    for i in SIDES:
                        stripe(colour,0,.76-w/2+i*.64,2.53,.07-w/2-i*.64,w,dep)
                    stripe(colour,0,.76-w,2.53,.07-w,2*w,dep+.034)
                    stripe(colour,1.25-w,-.34,1.25+w,-.34,1.5,dep+.034)


def returns(k):
    if k.lod==2: return
    for side in SIDES:
        # The north and south returns are visible beyond the end gates.
        with k.at(54.2 if side>0 else -53.6,110.15,yaw=90*side):
            for z,d,h in [(1,.33,.43),(7.08,.49,.57),(18.47,.28,.25),(21.7,.68,.76),(25.54,.29,.46)]:
                band(k,P,0,23.86,z,h,d)
            for x in range(-10,11,4):
                for z,h in [(1.68,2.52),(8.2,3.76),(14.28,2.94),(19.14,.8)]:
                    k.plate('glass-window',rect(1.57,h,x,z),y=-k.air,win=72+int(x*4+z))
                    if not k.lod and h>1:
                        k.trim(P,rect(1.57,h,x,z),[(0,.02),(0,.18),(.19,.23),(.19,.01)],closed=True)
                        band(k,P,x,2.15,z+h+.2,.17,.35)
                        k.plate(P,rect(.084,h,x,z),y=-.074)
                if not k.lod: band(k,P,x-1.82,1.19,7.41,12.96,.28)
        with k.at(73*side,120.36 if side>0 else 119.96):
            band(k,P,0,39,6.82,.58,.53)
            for x in np.linspace(-16.5,16.5,9):
                k.plate('stone-dark',arch(3.39,5.62,rise=.65,n=4,x=x,z=.25),y=-.15)
                if not k.lod:
                    band(k,P,x-1.85,.61,.37,6.51,.71)
                    band(k,P,x-1.85,.81,6.26,.41,.88)
                    k.plate('glass-window',rect(1.66,2.6,x,1.4),y=-.21,win=int(96+x))
    if k.lod: return
    with k.at(.8,216.6,yaw=180):
        for a in range(-75,76,30):
            with k.at(y=-1.4,yaw=a):
                k.lathe(B,[(.68,7.01),(.52,17.19),(.76,17.7)],0,-7.32,n=12)
                box(k,B,0,-6.68,1.9,1.76,7.03,12.39)
                k.plate('glass-window',rect(1.59,4.73,0,7.45),y=-7.62,win=263+a)


def lantern(k,x,z,large=False):
    r=.325 if large else .23
    k.lathe(I,[(.07,z-.32),(.105,z),(.93*r,z+.11),(r,z+.18)],x,0,n=6)
    k.lathe('clock-face',[(r*.73,z+.16),(r*.95,z+.71)],x,0,n=6)
    k.lathe(I,[(r*1.12,z+.7),(1.19*r,z+.8),(.08,z+.98),(0,z+1.12)],x,0,n=6)
    if k.lod: return
    for i in range(6):
        a=pi*(i+.5)/3
        k.tube(I,[(x+r*f*cos(a),r*f*sin(a),z+h) for f,h in [(.77,.13),(1,.76)]],.027,n=4,caps=False)
    k.ball(GOLD,.057,x,0,z+1.05,n=6)


def gatepost(k,main,plain):
    h=6.57 if main else 4.52
    w=1.77 if main else 1.17
    box(k,P,0,0,w,w+.23,-4,h)
    box(k,P,0,0,w+.45,w+.64,h-.32,h+.03,'')
    if k.lod==2 and not main: return
    if k.lod==1:
        high=h+(3 if main else 1.6)
        k.lathe(I,[(.19,h),(.12,high),(.34,high+.7),(0,high+.93)],n=5)
        if main:
            for s in SIDES:
                k.tube(I,[(0,0,h+1.75),(s*.73,0,h+2.03),(s*.73,0,h+2.31)],.085,n=4)
                k.lathe(I,[(.16,h+2.25),(.27,h+2.96),(0,h+3.2)],s*.73,n=4)
        return
    if k.lod==2:
        k.lathe(I,[(.32,h),(.18,h+2.4),(.39,h+3),(0,h+3.5)],n=4)
        return
    box(k,P,0,0,w+.32,w+.5,-1,1.04,'bottom',.048)
    box(k,P,0,0,w+.16,w+.37,1.01,1.25,'')
    if not k.lod:
        box(k,P,0,0,w+.25,w+.48,h-.55,h-.41,'')
        # Recessed panels and pendant oak leaves.
        with k.at(y=-(w+.23)/2):
            with k.soot(.89):
                k.plate(P,rect(w-.43,h-2.32,0,1.51),y=-.02)
            k.trim(P,rect(w-.44,h-2.32,0,1.51),[(0,.01),(0,.081),(.078,.094),(.1,0)],closed=True)
            k.ball(P,w*.19,0,-.1,h-1.43,n=10,squash=1.17)
            for s in SIDES:
                for i in range(4):
                    k.extrude(P,[(s*.09,h-1.6-.19*i),(s*(.54-.04*i),h-1.23-.26*i),
                                 (s*.29,h-1.76-.21*i)],(-.29,-.06))
            k.trim(P,circle(.37,14,0,h-1.45),[(0,.11),(.059,.24),(.11,.07)],closed=True)
            for s in SIDES:
                k.tube(P,[(s*x,-.17,h-z) for x,z in [(.15,1.22),(.29,1.99),(.17,2.34),(0,2.53)]],
                       [.11,.141,.089,.054],n=5)
            k.lathe(P,[(.033,h-2.95),(.1,h-2.47),(.07,h-2.12)],0,-.114,n=6)
        if main:
            a=arch(w+.23,.69,rise=.61,z=h-.16,n=8)
            k.extrude(P,a,(-1.29,1.29),skip='')
            k.trim(P,a[2:],[(0,0),(0,.14),(.17,.18),(.24,.04)],-1.29)
    if plain:
        k.lathe(I,[(.34,h),(.19,h+.36),(.47,h+.79),(.28,h+1.16),(0,h+1.43)],n=8)
    elif main:
        k.lathe(I,[(.45,h+.21),(.23,h+.95),(.28,h+1.11),(.11,h+1.33),(.099,h+2.84)],n=8)
        lantern(k,0,h+2.97,True)
        for s in SIDES:
            k.tube(I,[(0,0,h+1.74),(s*.56,0,h+1.85),(s*.76,0,h+2.29)],.072,n=k.pick(6,4,3))
            lantern(k,s*.76,h+2.24)
    else:
        k.lathe(I,[(.35,h),(.19,h+.33),(.095,h+1.17)],n=8)
        lantern(k,0,h+1,True)


def arms(k,x,z,r):
    # Raised shield, crown and palm branches against a verdigris backing.
    with k.at(x,-.16,z):
        k.extrude(I,circle(r,k.pick(16,9,5)),(-.08,.08),skip='')
        with k.shade(.96):
            k.trim(GOLD,circle(r*.86,k.pick(20,9,5)),[(0,.12),(.056,.16),(.12,.11)],closed=True)
            if k.lod: return
            with k.tint('#446158'):
                k.extrude(BRONZE,[(-.45,.4),(.45,.4),(.39,-.17),(0,-.54),(-.39,-.17)],(-.21,-.067))
            for s in SIDES:
                k.tube(GOLD,[(s*x,-.18,h) for x,h in [(0,-.62),(.48,-.55),(.7,-.32),(.86,.22)]],.044,n=4)
                for i in range(5):
                    k.plate(GOLD,[(s*(.42+.083*i),-.6+.16*i),(s*(1+.034*i),-.41+.197*i),
                                  (s*(.72+.062*i),-.52+.158*i)],y=-.21)
            for w,z0 in [(.04,-.45),(.81,-.019),(.6,.46)]:
                box(k,GOLD,0,-.248,w,.09,z0,z0+(.84 if w<.1 else .085),'back')
            for s in SIDES:
                # Supporters and the small raised quarters of the shield.
                for z0 in (.15,-.19):
                    for i in range(3):
                        k.plate(GOLD,rect(.044,.15,s*(.091+i*.09),z0),y=-.223)
                k.tube(I,[(s*.48,-.22,-.38),(s*.66,-.26,.04),(s*.49,-.21,.34)],
                       [.075,.105,.078],n=6)
                k.ball(GOLD,.105,s*.52,-.24,.35,n=6)
            k.extrude(GOLD,[(-.3,.51),(-.42,.83),(-.17,.69),(0,.91),(.17,.69),(.42,.83),(.3,.51)],(-.2,-.09))


def ironwork(k,w,rise=0):
    # Two heights of spearhead, and the lifted S-curve of the state gates.
    if k.lod==2:
        k.plate(I,rect(w,.59+rise*.52,0,3.29))
        if rise>1.3: box(k,I,0,0,w*.62,.21,.1,4+rise,'')
        return
    base=4.02 if rise else 3.96
    def crown(x):
        return base+rise*(.51+.49*cos(2*pi*x/w))
    if not rise: box(k,G,0,0,w,.58,-4,.69)
    for h in ([.79,1.2,3.29] if not k.lod else [.79,3.29]):
        box(k,I,0,0,w,.14,h,h+.083,'')
    if rise:
        box(k,I,0,0,w,.14,.23,.38,'')
        box(k,I,0,0,.19,.23,.31,crown(0)+.13,'')
        if w>5:
            for x in (-w/4,w/4): arms(k,x,3.8,.86)
        else: arms(k,0,3.47,.74)
    xs=np.linspace(-w/2,w/2,k.pick(21,7,3) if rise else 2)
    for dz,r in [(0,.091),(-.35,.069)]:
        k.tube(I,[(x,0,crown(x)+dz) for x in xs],r,n=5)
    if not k.lod and rise:
        k.tube(I,[(x,-.03,3.81+(rise*.17)*(1-cos(2*pi*x/w))) for x in xs],.037,n=4)
    count=round(w/k.pick(.157,.66,1))
    for i in range(count):
        x=w*((i+.5)/count-.5)
        h=crown(x)
        r=k.pick(.019,.046,.08)
        with k.tint('#343435'):
            box(k,BRONZE,x,0,r*2,.053,.26 if rise else .63,h+.14,'top bottom')
        if not k.lod:
            with k.shade(.96):
                k.lathe(GOLD,[(.018,h+.07),(.066,h+.186),(0,h+.35+.071*(i%5==0))],x,n=4)
        elif not i%3:
            k.lathe(GOLD,[(.105,h+.06),(0,h+.39)],x,n=4)


def gates(k):
    posts=[-70.2,-54.6,-50.05,-41.83,-37.36,-23.76,-6.79,-3.35,5.03,8.56,
           25.17,39.18,43.53,51.6,55.97,71.8]
    for i,x in enumerate(posts):
        with k.at(x,62):
            gatepost(k,i in (2,3,7,8,12,13),i in (0,15))
        if i:
            w=x-posts[i-1]
            with k.at(x-w/2,62):
                ironwork(k,w,2.24 if i in (3,8,13) else 1.27 if i in (2,4,12,14) else 0)
    if k.lod<2:
        for x in (-3.4,5, -46,47.5):
            k.flood(x,57.3,1.15,(x,62,5),2900,5400)
        for x in (-33,-16,17.8,34.4):
            box(k,I,x,95,1.36,1.41,.47,2.92)
            k.extrude(I,[(x-.88,2.89),(x+.88,2.89),(x,3.5)],(94.13,95.84),skip='')
            with k.shade(.18): k.plate(I,rect(1.02,2.17,x,.55),y=94.25)


def pools(k):
    paving=.22 if k.lod<2 else .41
    k.lathe(P,[(28.58,-4),(28.58,paving),(0,paving)],y=.73,n=k.pick(120,52,18))
    k.lathe(M,[(15.72,-3),(15.72,1.86),(0,1.86)],n=k.pick(84,36,16))
    if k.lod<2:
        for a in [0,180]:
            with k.at(yaw=a):
                box(k,M,0,-14.44,13.86,7.85,-4,1.79)
                n=k.pick(12,4,2)
                k.steps(M,13.86,n,y=-18.36,z=1.79,rise=1.57/n,going=5.46/n)
                for s in SIDES:
                    with k.at(s*8.03,-18.8,yaw=-s*17):
                        box(k,M,0,0,1.16,10.3,-3,2.29)
                        box(k,M,0,0,1.38,10.4,2.23,2.55,'')
                # These crescent pools open out onto the circular pavement.
                arc=(-67,67)
                slices=k.pick(54,18,6)
                water=[(r*cos(u),r*sin(u)) for r in (26.04,15.69)
                       for u in np.linspace(*np.radians(arc),slices+1)[::1 if r>20 else -1]]
                with k.tint('#779e9c'):
                    k.floor('paint',water,z=1.11)
                k.lathe(M,[(26.53,-3),(26.53,.86),(26.63,1.03),(26.63,1.27),(26.02,1.27),(26.02,.29)],
                        n=slices,arc=arc)
                k.lathe(M,[(15.74,1.7),(15.74,2.89),(15.92,3.06),(15.92,3.28),(15.21,3.28),(15.21,1.76)],
                        n=slices,arc=(-62,62))
                box(k,M,16.71,0,3.45,8.5,-4,3.61)
                box(k,M,16.71,0,3.87,8.78,3.58,3.84,'')
                k.lathe(M,[(3.49,-3),(3.5,1.37),(3.83,1.68),(3.83,1.88),(0,1.88)],16.29,n=k.pick(36,12,6))
                if not k.lod:
                    for i in range(-2,3):
                        k.lathe(M,[(.28,1.65),(.38,2.26),(.24,2.71),(.42,3.53)],18.39,i*1.56,n=12)
                    for s in SIDES:
                        with k.at(17.33,s*2.34,3.77,yaw=s*64+90), k.tint('#3a554e'):
                            allegory(k,BRONZE,2.22,s,False)
                    for u in np.linspace(-1.02,1.02,29):
                        k.tube(M,[(r*cos(u),r*sin(u),z) for r,z in [(15.76,1.88),(15.83,2.33),(15.74,2.96)]],
                               [.21,.09,.19],n=6)
    k.lathe(M,[(12.27,1.78),(12.27,1.99),(11.84,1.99),(11.84,2.11),(0,2.11)],
            y=.64,n=k.pick(72,28,12))


def monument(k):
    # Projecting round pedestals break the square at the four statues.
    near=[(6.08,2),(6.08,2.42),(5.75,2.55),(5.75,2.94),(5.18,4.18),
          (5.04,4.35),(4.76,4.35),(4.76,4.62),(4.53,4.73),(4.42,6.62),
          (4.57,6.75),(4.97,6.94),(4.97,7.21),(4.63,7.39),(4.52,7.62),(0,7.62)]
    stages=k.pick(near,[near[i] for i in (0,3,6,9,12,14,15)],[(5.94,2),(4.4,7.54),(0,7.54)])
    k.lathe(M,[(sqrt(2)*r,z) for r,z in stages],n=4)
    for a in FACES:
        with k.at(yaw=a):
            k.lathe(M,[(max(.04,r-2.59) if r else 0,z) for r,z in stages],0,-4.08,n=k.pick(28,10,6))
            if not k.lod:
                with k.at(4.6,-4.63,4.21,yaw=45):
                    k.lathe(M,[(.82,0),(.93,.43),(.92,.95),(.51,1.87),(.35,2.61)],n=12)
                    k.tube(M,[(0,-.52,1.12),(0,-.85,.78),(0,-1.12,1.14),(0,-.94,1.95)],
                           [.25,.34,.29,.09],n=8)
    box(k,M,0,0,4.26,4.26,7.34,17.36)
    k.lathe(M,[(3.15,16.36),(3.58,16.94),(3.85,17.19),(3.85,17.38),(0,17.38)],n=4)
    k.lathe(M,[(3.04,17.26),(1.95,18.46),(1.67,19.26),(0,19.41)],n=4)
    if k.lod==2: return
    for a in FACES:
        with k.at(yaw=a), k.at(y=-2.13):
            for side in SIDES:
                band(k,M,side*1.87,.65,7.51,8.89,.21)
                if not k.lod:
                    band(k,M,side*1.87,.78,15.91,.58,.39)
                    band(k,M,side*1.87,.87,15.77,.18,.31)
                    band(k,M,side*1.22,.33,8.96,4.41,.37)
            with k.soot(.62):
                k.plate(M,arch(2.42,5.67,x=0,z=8.72,n=9),y=-.064)
            if not k.lod:
                k.trim(M,arch(2.42,5.67,z=8.72,n=10)[1:],
                       [(0,.11),(.05,.32),(.23,.34),(.27,0)],-.01)
                for x in np.linspace(-2.32,2.32,20):
                    band(k,M,x,.14,16.72,.26,.47)
                for z,w,d in [(16.54,4.81,.39),(17.23,5.72,.76),(8.33,5.65,.71)]:
                    band(k,M,0,w,z,.13,d)


def memorial(k):
    with k.label('pools and stairs'): pools(k)
    monument(k)
    with k.label('marbles'): marbles(k)
    with k.label('Victory'), k.shade(.96): victory(k)
    with k.label('bronzes'), k.tint('#343734'):
        for s in SIDES:
            for u in SIDES:
                # Mapped heads at radius 26, 2.45 m beyond each plinth centre.
                x,y={(-1,-1):(-10.6,-23.8),(1,-1):(10.06,-23.93),
                     (-1,1):(-9.66,23.64),(1,1):(10.4,23.78)}[s,u]
                with k.at(x-.96*s,y-2.26*u,yaw=s*23 if u<0 else 180-s*23):
                    box(k,M,0,0,2.81,5.02,-4,2.83)
                    if k.lod<2:
                        box(k,M,0,0,3.07,5.28,2.54,2.95,'')
                        box(k,BRONZE,0,0,2.54,4.93,2.95,3.17)
                        if not k.lod:
                            box(k,M,0,0,3.02,5.24,-4,1.15,'bottom',.04)
                            box(k,M,0,0,2.98,5.19,2.19,2.48,'',.042)
                    with k.at(z=3.11,mirror=s*u<0):
                        lion(k)
                        with k.at(.64,.22): allegory(k,BRONZE,3.16,s*u,True)

def form(k,m,sections,n=12,folds=0):
    # Sew horizontal sections together, twisting the folds down the skirt.
    t=np.arange(n)*2*pi/n
    rings=[]
    for x,y,z,w,d in sections:
        r=1+.14*np.sin(7*t+1.4*z) if folds else 1
        rings.append(np.column_stack([x+w*r*np.cos(t),y+d*r*np.sin(t),np.full(n,z)]))
    k.loft(m,rings,angle=72)


def head(k,m,x,y,z,r,crown=False):
    k.ball(m,r,x,y,z,n=k.pick(12,6,4),squash=1.23)
    if k.lod: return
    k.ball(m,1.032*r,x,y+r*.23,z+r*.27,n=10)
    for s in SIDES:
        k.ball(m,.26*r,x+s*.39*r,y-.86*r,z+.22*r,n=6,squash=.61)
        k.ball(m,.27*r,x+s*.9*r,y,z,n=6,squash=1.47)
    k.tube(m,[(x,y-r*.91,z+r*.24),(x,y-1.12*r,z-r*.21)],[r*.136,r*.18],n=6)
    if crown:
        k.lathe(m,[(r*.75,z+r*.76),(r*.91,z+r*1.4),(0,z+r*1.44)],x,y,n=12)
        for a in np.arange(8)*pi/4:
            k.lathe(m,[(r*.27,z+r*1.3),(0,z+r*1.85)],x+r*.74*cos(a),y+r*.74*sin(a),n=5)


def wing(k,m,s,x,y,z,span,rise):
    # High leading edge with overlapping flight feathers.
    def p(u,v): return (x+span*s*u,z+v*rise)
    k.extrude(m,[p(0,0),p(.49,.17),p(.73,.51),p(1,1),p(.39,.73),p(.03,.49)],
              (y-.115,y+.15),skip='')
    if k.lod: return
    for i in range(10):
        u=i/9
        b=p(.26,.29+.14*u)
        tip=p(.51+.48*u,.18+.81*u)
        mid=p(.46+.21*u,.21+.48*u)
        k.tube(m,[(b[0],y-.14,b[1]),(mid[0],y-.18,mid[1]),(tip[0],y-.147,tip[1])],
               [.13,.126,.019],n=6)
    for u in np.arange(1,5)*.12:
        k.ball(m,.158,x+span*s*u,y-.21,z+rise*(.35+u*.47),n=7,squash=1.67)


def allegory(k,m,h,side,bearer):
    if k.lod:
        form(k,m,[(0,0,0,.51,.55),(.08,.06,h*.5,.36,.31),(0,0,h*.78,.46,.26),
                  (.03,0,h,.166,.19)],k.pick(10,6,4))
        if bearer and k.lod==1: k.tube(m,[(.24,0,h*.75),(.91,0,h*.81),(1.15,0,h*1.07)],.115,n=4)
        return
    for s in SIDES:
        x=.19*s
        k.tube(m,[(x,0,h*.51),(x,s*.26,h*.27),(x*1.5,s*.21,.12)],[.189,.171,.114],n=8)
        k.ball(m,.16,x*1.5,s*.21-.091,.105,n=7,squash=.78)
    form(k,m,[(0,.16,.01,.58,.36),(-.084,.21,.76,.46,.37),
              (-.12,.14,h*.47,.41,.32),(0,0,h*.58,.28,.26)],20,True)
    form(k,m,[(0,0,h*.43,.37,.27),(0,0,h*.62,.29,.26),(.04,.016,h*.73,.46,.31),
              (.04,.04,h*.79,.45,.21),(.05,.02,h*.86,.15,.14)],12)
    head(k,m,.08,-.02,.91*h,.078*h)
    right=[(.43,0,.76*h),(.82,-.22,.84*h),(1.03,-.22,h*1.07)] if bearer else [
           (.41,0,.76*h),(.61,-.28,.61*h),(.44,-.48,h*.56)]
    for pts in [right,[(-.34,0,h*.76),(-.63,-.39,h*.68),(-.86,-.84,h*.59)]]:
        k.tube(m,pts,[.143,.119,.076],n=8)
        k.ball(m,.109,*pts[-1],n=8)
    if bearer:
        k.tube(m,[(.41,-.23,h*.91),(1.43,-.23,h*1.19)],.052,n=6)
        if side<0:
            k.lathe(m,[(.1,h*1.17),(.23,h*1.24),(.026,h*1.34)],1.43,-.23,n=7)
        else:
            k.tube(m,[(1.17,-.2,h*1.26),(1.61,-.2,h*1.12)],[.09,.14],n=6)
    elif m==M:
        wing(k,m,side,0,.05,h*.52,1.84,h*.76)


def lion(k):
    # Standing, one paw forward, mane to the foreleg and tail turned up.
    if k.lod:
        form(k,BRONZE,[(-.37,0,0,.49,1.67),(-.37,0,1.42,.71,1.89),
                       (-.46,-1.22,2.12,.59,.63),(-.45,-1.54,2.51,.28,.39)],k.pick(10,7,4))
        return
    with k.at(-.44):
        m=BRONZE
        form(k,m,[(0,-.22,.81,.27,.63),(0,.03,1.11,.54,1.61),
                  (0,0,1.56,.61,1.84),(0,-.08,1.87,.48,1.36),(0,-.52,1.96,.18,.71)],14)
        for s in SIDES:
            for front in [False,True]:
                x=.33*s
                y=-1 if front else 1.14
                d=s*.27 if front else -s*.18
                k.tube(m,[(x,y,1.49),(x,y+(.16 if front else -.36),.91),(x,y+d+.21,.51),(x,y+d,.14)],
                       [.34,.212,.161,.13],n=9)
                k.ball(m,.213,x,y+d-.081,.116,n=9,squash=.66)
                for t in [-1,0,1]:
                    k.ball(m,.08,x+t*.114,y+d-.228,.085,n=6)
        form(k,m,[(0,-1.21,.66,.18,.28),(0,-1.22,1.29,.58,.54),
                  (0,-1.25,1.96,.72,.79),(0,-1.27,2.4,.62,.64),(0,-1.21,2.66,.29,.39)],21,True)
        k.ball(m,.57,0,-1.67,2.09,n=12)
        k.ball(m,.322,0,-2.11,1.94,n=10,squash=.77)
        k.ball(m,.17,0,-2.35,2.06,n=9,squash=.61)
        k.ball(m,.277,0,-2.06,1.73,n=9,squash=.58)
        for s in SIDES:
            k.ball(m,.14,s*.43,-1.56,2.52,n=7,squash=1.25)
            k.ball(m,.071,s*.23,-2.17,2.18,n=7)
            k.tube(m,[(.05*s,-2.21,2.26),(.28*s,-2.19,2.32),(.44*s,-2.01,2.24)],
                   [.042,.089,.044],n=7)
            for i in range(6):
                k.tube(m,[(s*.45,-1.76+.18*i,2.37),(s*.69,-1.72+.16*i,2.09),
                          (s*.59,-1.53+.18*i,1.41+.067*i)],[.12,.18,.035],n=7)
        k.tube(m,[(0,1.41,1.68),(.12,2.02,1.26),(.34,2.22,.83),(.52,1.98,.48),(.48,1.73,.57)],
               [.091,.066,.065,.073,.14],n=8)


def marbles(k):
    for a in FACES:
        with k.at(yaw=a):
            box(k,M,0,-3.92,3.37,3.44,7.43,8.65)
            if a:
                if k.lod==2: continue
                with k.at(0,-4.36,8.62):
                    allegory(k,M,3.38,1,False)
                    if not k.lod:
                        for s in SIDES:
                            with k.at(s*1.05,-.41,yaw=s*51):
                                allegory(k,M,1.92,s,False)
                continue
            with k.at(y=-4.2):
                box(k,M,0,.29,3.26,1.82,8.28,10.08)
                n=k.pick(28,8,5)
                form(k,M,[(0,-.54,7.58,2.1,1.21),(.11,-.7,8.64,1.55,1.19),
                          (0,-.45,10.1,1.32,1.04),(0,0,10.6,1.02,.89),
                          (0,.32,11.55,1.17,.67),(0,.26,12.26,.49,.47)],n,k.lod==0)
                head(k,M,0,.16,12.56,.476,True)
                if k.lod: continue
                for s in SIDES:
                    form(k,M,[(s*1.51,-.42,7.57,.61,1.25),(s*1.26,-.05,9.33,.54,1.03),
                              (s*1.39,.04,10.34,.42,.79),(s*.82,.65,11.72,.51,.52)],22,True)
                    k.tube(M,[(s*.82,.24,11.48),(s*1.3,-.23,10.55),
                              (s*.83,-.94,10.32)],[.47,.29,.15],n=10)
                    k.ball(M,.221,s*.79,-1.01,10.37,n=9)
                    k.tube(M,[(.25*s,.29,12.97),(.56*s,.33,12.46),(.85*s,.27,11.51)],
                           [.19,.21,.36],n=8)
                    k.tube(M,[(.23*s,-.52,10.29),(.55*s,-1.31,9.98),(.77*s,-1.72,8.77),(.95*s,-1.98,7.8)],
                           [.32,.47,.39,.17],n=10)
                    k.tube(M,[(.3*s,-.96,10.69),(.51*s,-1.1,10.46),(1.16*s,-.83,10.32)],
                           [.107,.116,.23],n=8)
                k.ball(M,.38,.79,-1.05,10.77,n=12)
                k.tube(M,[(-1.78,-.98,10.81),(.66,-1.48,10.11)],.054,n=6)
                k.lathe(M,[(.34,12.91),(.41,13.13),(.12,13.43),(0,13.58)],0,.16,n=14)


def victory(k):
    k.ball(GOLD,.59,0,0,20.56,n=k.pick(14,8,6))
    k.lathe(GOLD,[(.64,19.25),(.43,20.31)],n=k.pick(12,7,4))
    for s in SIDES:
        if k.lod==2:
            k.lathe(GOLD,[(.76,17.92),(.52,20.16),(0,20.56)],1.18*s,n=5)
        else:
            with k.at(1.32*s,0,17.92,yaw=56*s):
                allegory(k,GOLD,2.67,s,False)
        wing(k,GOLD,s,.21*s,.28,23.24,1.81 if s<0 else 1.93,2.76 if s<0 else 2.19)
    form(k,GOLD,[(0,0,21.03,.61,.41),(-.15,.02,21.74,.74,.5),
                 (.15,.02,22.54,.52,.48),(.09,0,23.14,.37,.34),(.04,0,23.67,.65,.44),
                 (0,0,23.98,.53,.24),(0,0,24.15,.21,.21)],k.pick(28,9,5),not k.lod)
    head(k,GOLD,0,-.06,24.49,.314,True)
    k.tube(GOLD,[(-.45,0,23.81),(-.83,-.11,24.55),(-.89,-.25,25.71),(-.75,-.21,25.93)],
           [.22,.154,.098,.073],n=k.pick(10,5,4))
    k.tube(GOLD,[(.43,0,23.75),(.77,-.27,23.14),(.71,-.43,23.92)],
           [.2,.13,.09],n=k.pick(10,5,4))
    if k.lod: return
    k.tube(GOLD,[(.65,-.4,23.72),(.92,-.4,24.19),(.62,-.4,24.97)],.044,n=6)
    for i in range(7):
        u=i/7
        k.tube(GOLD,[(.8,-.43,23.8+u),(.97-.2*u,-.51,24.1+u),(.8-.17*u,-.47,24.24+u)],
               [.022,.084,.014],n=5)
    k.tube(GOLD,[(-.38,.12,23.19),(-.84,-.11,22.74),(-1.59,.04,22.22),(-1.95,.18,22.47)],
           [.26,.37,.17,.041],n=9)


def build(k):
    with k.at(yaw=124.7), k.at(y=-110):
        palace(k)
        with k.label('forecourt'): gates(k)
        with k.label('memorial'): memorial(k)


export(site,build,'The east front, forecourt gates and Victoria Memorial. Sculpture, garden front and service courts simplified. Still water.')
