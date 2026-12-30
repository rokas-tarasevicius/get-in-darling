"""Admiralty Arch, Sir Aston Webb, 1912. Unwrapped stone elevations as
before the hotel works (Mall and Trafalgar Square photographs 2012–22).
The 2024 street view shows a temporary hoarding over the entire centre.

OSGB 529972.04, 180305.62, 7.49 m OD, centre of w537932905. Local y
runs up The Mall on bearing 054.6. r17074208 measures 96.4 by 55.8 in
these axes. The two curved elevations are NOT concentric. Fits through
the recesses of the mapped wall planes give R25.25 about (0.26,-30.27)
and R26.37 about (-4.56,30.90). Their 3 through roads run on x -7.04,
0, 7.02, but have different vault depths of 10.31, 9.88 and 13.18 m.
Pilasters, parapets and ratios from the frontal views looking along
those roads. Big spans 5.52 m, crown 10.04, small ones 2.34 by 4.63 m.
Six giant-order bays per curved return on The Mall. Main entablature
11.38–13.26, attic cornice 16.19 m. Laser roof 21.7 in the middle and
18.5–19.8 on the wings. Flagstaff rises another 14.3 above the roof.
"""
from lib import *

site=Site('admiralty-arch','Admiralty Arch',529972.04,180305.62,replaces=['r17074208'],radius=94)
P,G,D,L,B,F,W='stone-portland','stone-granite','stone-dark','lead','iron-black','gilt','glass-window'
BASE=-4.55
S=(-1,1)
# Left to right looking up the Mall. Back face remains in the same order.
FRONT=[(-15.28,-10.80),(-10.4,-7.55),(-3.55,-5.16),(3.55,-5.22),(10.66,-7.08),(15.87,-10.73)]
BACK=[(-15.4,6.88),(-10.32,4.66),(-3.55,4.38),(3.55,6.03),(10.19,9.51),(14.58,12.23)]
CENTRES=[-12.82,-7.04,0,7.02,12.95]
SOUTH=[(24.43,-24.51),(30.8,-24.51),(38.3,-6.1),(39.56,-5.9),(40.83,-4.99),
       (41.47,-3.61),(41.37,-1.87),(40.51,-.4),(48.55,19.38),(46.43,23.83),
       (26.12,30.95),(20.79,26.74)]
NORTH=[(-27.11,18.03),(-28.63,17.89),(-47.54,-2.97),(-30.43,-21.69),(-30.05,-23.9),(-24.43,-24.02)]


def box(k,mat,x,y,w,d,z,h,skip='bottom'):
    k.box(mat,(x-w/2,x+w/2),(y-d/2,y+d/2),(z,h),skip=skip)


def line(a,b):
    return hypot(b[0]-a[0],b[1]-a[1])


def arc(a,b,c,n):
    # Interpolate angles, pin both ends exactly to the surveyed returns.
    t0,t1=[atan2(y-c[1],x-c[0]) for x,y in (a,b)]
    return [(c[0]+r*cos(t),c[1]+r*sin(t)) for t,r in
            zip(np.linspace(t0,t1,n+1),np.linspace(line(a,c),line(b,c),n+1))]


def window(x,z,w,h,curve=False):
    return Window(x,z,w,h,'segment' if curve else 'flat',rise=.255 if curve else None,
                  frame=L,bar=.033,bars=(3,6 if h>2.3 else 4),sill=.18,reveal=.266)


def shell(k):
    west=(.26,-30.27)
    east=(-4.56,30.9)
    left=arc(NORTH[-1],FRONT[0],west,6)
    right=arc(FRONT[-1],SOUTH[0],west,6)
    tr=arc(SOUTH[-1],BACK[-1],east,6)
    tl=arc(BACK[0],NORTH[0],east,5)
    plan=left[:-1]+FRONT[:-1]+right[:-1]+SOUTH[:-1]+tr[:-1]+BACK[::-1][:-1]+tl[:-1]+NORTH[:-1]
    return plan,[left,right,tr,tl]


def keystones(k,w,top,small):
    # Radiating, channelled rustication between the archivolt and cornice.
    if k.lod==2: return
    r=w/2
    z=top-(1.17 if small else 2.76)
    cap=top+(.53 if small else 1.27)
    n=k.pick(11 if small else 15,9,5)
    for i in range(n):
        def pt(j,outer):
            t=(j*pi/n)
            x,h=cos(t),sin(t)
            d=r+.035 if not outer else min((cap-z)/max(.01,h),(r+.37)/max(.01,abs(x)))
            return (x*d,z+h*d*(top-z)/r)
        a,b=i+.043,i+.957
        key=i==n//2
        ring=[pt(a,False),pt(a,True),pt(b,True),pt(b,False)]
        k.extrude(P,ring,(-(.32 if key else .171),.01),skip='back')
    if k.lod: return
    with k.shade(.39):
        path=arch(w+.369,top+2.181,n=28,z=-2)[2:]
        k.trim(P,path,[(-.18,.043),(.158,.043)],caps=False)
    for side in S:
        for j,h in enumerate(np.arange(.12,z-.07,.391)):
            box(k,P,side*(r+.291),-.061,.534,.193,h,min(h+.349,z),skip='back')
        box(k,D,side*(r+.211),-.027,.39,.099,0,z,skip='back')
        for t in np.arange(.067,pi/2,.174):
            u=side*(r+.021)*cos(t)
            v=z+(top-z)*sin(t)
            with k.at(u,-.165,v,roll=side*(90-degrees(t))):
                k.plate(D,rect(.026,.468,0,.036))
    if not small:
        k.lathe(P,[(.07,top+.23),(.32,top+.51),(.26,top+.822),(.16,top+.94)],0,-.234,n=10)
        for x in [-.14,.14]:
            k.ball(P,.07,x,-.46,top+.69)
        with k.soot(.58): box(k,P,0,-.401,.24,.176,top+.4,top+.491,skip='')


def portal(k,face,i,reverse):
    a,b=face[i:i+2]
    small=i in (0,4)
    centre=CENTRES[i]
    length=line(a,b)
    scale=length/(b[0]-a[0])
    cx=(centre-a[0])*scale
    if reverse: a,b=b,a;cx=length-cx
    r=1.17 if small else 2.76
    top=4.63 if small else 10.04
    seg=k.pick(18,10,5)
    # The end curves are skew cuts through a single round barrel.
    ring=[(cx+x*scale,z) for x,z in arch(2*r,top+3.91,z=-3.91,n=seg)]
    panes=[window(length*.5,13.63,1.06,1.94)] if small else [
           window(length*t,13.63,1.08,1.94) for t in (.173,.5,.827)]
    if small: panes.extend([window(cx,5.85,1.28,2.65,True),window(cx,9.07,1.28,1.81)])
    with k.on(a,b):
        holes=[ring]+[arch(o.w,o.h,o.head,o.rise,n=k.pick(4,3,2),x=o.x,z=o.z) if o.head=='flat' else k._ring(o) for o in panes]
        k.plate(P,rect(length,16.23-BASE,length/2,BASE),holes=holes)
        for o in panes: k.window(P,o)
        with k.at(cx):
            keystones(k,2*r*scale,top,small)
            if k.lod!=2:
                if small:
                    for o in panes:
                        box(k,P,0,-.121,o.w+.75,.26,o.z+o.h,o.z+o.h+.23,skip='back')
                    for sign in S:
                        for j in range(14):
                            box(k,P,sign*(r*scale+.224),-.1,.579,.226,4.886+j*.438,5.267+j*.438,skip='back')
                else:
                    for t in (.33,.67):
                        for z in np.arange(13.44,15.88,.391):
                            box(k,P,(t-.5)*length,-.076,.56,.171,z,z+.33,skip='back')
                if not k.lod:
                    k.flood(0,-4.19,.374,(0,0,8.81),3070,4090)
    if not reverse: return [(a[0]+x/scale,a[1]+x*(b[1]-a[1])/length,z) for x,z in ring]
    return [(a[0]-x/scale,a[1]+x*(b[1]-a[1])/length,z) for x,z in ring][::-1]


def pier(k,point,az):
    with k.at(*point,yaw=az):
        box(k,G,0,-.062,1.69,1.29,BASE,1.61)
        if k.lod!=2:
            box(k,P,0,-.062,1.78,1.39,1.58,1.831,skip='')
        k.column(P,9.64,.494,0,-.342,1.74,order='corinthian' if not k.lod else 'plain')


def vaults(k):
    for i,x in enumerate(CENTRES):
        front=portal(k,FRONT,i,False)
        back=portal(k,BACK,i,True)
        # Put the reverse ring back on the same jamb as the front.
        back=back[-2:]+back[:-2]
        k.grid(P,[back[::-1],front[::-1]],closed=True,angle=31,level=True)
        small=i in (0,4)
        if k.lod==2: continue
        top=4.63 if small else 10.04
        r=1.17 if small else 2.76
        # Transverse ribs and engaged piers break up each barrel.
        for y in ((-5,1.44,4) if small else (-3.6,0,3.53)):
            path=arch(2*r,top+2,z=-2,n=k.pick(20,8,5),x=x)[2:]
            k.trim(P,path,[(-.08,-.11),(-.08,.11),(.035,.16),(.035,-.16)],y)
            for s in S:
                box(k,P,x+s*(r-.012),y,.174,.33,BASE,top-r+.042,skip='')
        if not k.lod:
            for s in S:
                u=x+s*r
                for h in np.arange(.217,top-r-.15,.4):
                    box(k,P,u-s*.012,0,.064,7.63,h,h+.36,skip='')
                box(k,P,u-s*.07,0,.187,8.02,top-r-.37,top-r-.08,skip='')
            if not small:
                for y in (-1.87,1.87):
                    for dx in S:
                        with k.at(x+dx*(r-.1),y,yaw=-90*dx):
                            k.plate(D,arch(2.61,4.36,z=.09,n=9),y=-.012)
                            k.trim(P,arch(2.61,4.36,z=.09,n=9)[2:],[(0,.09),(0,.15),(.18,.177),(.3,0)])
                k.flood(x,0,top-.61,(x,0,0),2770,2360)
        if i in (1,3):
            with k.at(x,0,6.93): lamp(k,3.16)
            if not k.lod:
                for angle1 in np.linspace(-74,74,7):
                    with k.at(x,0,7.28,roll=angle1):
                        box(k,P,0,0,.079,8.66,2.661,2.75,skip='')
                for s in S:
                    with k.at(x+s*(r-.081),0,yaw=-90*s):
                        for y in (-1.87,1.87):
                            k.plate(B,arch(2.287,4.206,z=-.03,n=9,x=y),y=-.06)
                            for j in range(-5,6):
                                box(k,L,y+j*.194,-.119,.044,.051,.031,3.01+sqrt(1.283-(j*.194)**2),skip='')
                            for z in (.379,2.818,3.07): box(k,L,y,-.132,2.354,.076,z,z+.077,skip='')
    for face in (FRONT,BACK):
        for j in (1,2,3,4):
            a,b=face[j-1],face[j+1]
            az=degrees(atan2(b[1]-a[1],b[0]-a[0]))+(180 if face==BACK else 0)
            pier(k,face[j],az)
            if not k.lod and j in (2,3):
                with k.at(*face[j],yaw=az):
                    directions(k,(j==2)==(face==FRONT))
                    k.flood(0,-4.9,.63,(0,0,5.31),2980,2840 if face==FRONT else 1860)


def lamp(k,length):
    k.lathe(B,[(.048,1.16),(.048,length)],n=5)
    k.lathe(B,[(0,0),(.162,.16),(.164,.25),(.281,.88),(.351,.94),(.114,1.15),(.058,1.27)],n=6)
    if not k.lod:
        k.lathe('clock-face',[(.184,.261),(.29,.86)],n=6)
        for a in range(30,360,60):
            with k.at(yaw=a): k.tube(B,[(.184,0,.211),(.307,0,.90)],.024,n=4)


def gates(k):
    # Ceremonial centre passage is closed, through traffic uses the outer two.
    if k.lod==2:
        with k.shade(.44): k.plate(B,arch(5.48,10.02,n=6))
        return
    for y in (-4.47,3.68):
        for x in np.linspace(-2.68,2.68,k.pick(37,13,5)):
            z=7.28+sqrt(2.76**2-x*x)
            box(k,B,x,y,.049 if k.lod==0 else .089,.073,-.82,z,skip='')
        for z,h in [(.16,.25),(.84,.91),(5.79,5.87),(6.53,6.68),(7.06,7.31)]:
            box(k,B,0,y,5.56,.16,z,h,skip='')
        for x in (-2.57,-.127,.127,2.57): box(k,B,x,y,.13,.184,-.39,7.27,skip='')
        for a in (0,180):
            with k.at(0,y,8.27,yaw=a):
                badge(k)


def directions(k,left):
    with k.at(0,-.803,1.093):
        k.extrude(B,circle(.432,24),(-.071,.109),skip='')
        with k.tint('#314f89' if left else '#b53732'):
            k.plate('paint',circle(.401,24),y=-.09)
        if left:
            k.plate(P,[(.233,.161),(.159,.241),(-.148,-.062),(-.15,.086),(-.248,-.009),
                       (-.24,-.239),(-.017,-.248),(.082,-.15),(-.068,-.15)],y=-.118)
        else: k.plate(P,rect(.607,.124,0,-.062),y=-.118)


def badge(k):
    k.extrude(B,[(-.57,.62),(-.54,-.28),(0,-.73),(.54,-.28),(.57,.62)],(-.21,.01))
    if k.lod: return
    k.trim(B,circle(.724,25),[(-.059,.182),(-.066,.241),(.054,.256),(.102,.158)],closed=True)
    k.extrude(B,[(-.4,.61),(-.52,.99),(0,.819),(.52,.99),(.39,.61)],(-.264,.08))
    for a in range(0,360,30):
        with k.at(roll=a): k.plate(F,rect(.048,.099,0,.664),y=-.278)
    for s in S:
        with k.at(mirror=s<0):
            k.tube(B,[(.3,-.071,-.871),(.77,-.071,-.656),(.97,-.09,-.189),(.829,-.094,.201),
                      (.844,-.1,.66),(1.23,-.081,.46),(1.343,-.08,.221)],.108,n=6)
            k.tube(F,[(.816,-.195,-.43),(1.023,-.189,.016),(.944,-.215,.432)],.031,n=5)
            k.ball(B,.18,.88,-.11,.51)
            for z in (-.232,.079,.363):
                k.plate(F,[(.067,z),(.254,z+.09),(.386,z+.021),(.269,z-.043)],y=-.242)
    for t in range(11):
        k.trim(B,circle(.206,12,x=(t-5)*.48,z=-2.09),[(-.021,0),(0,.11),(.031,.075)],closed=True)


def order(k,x,w=.734):
    box(k,P,x,-.14,w,.329,1.56,11.39,skip='back bottom')
    if k.lod==2: return
    for a,b,s in ((1.58,1.74,1.4),(1.74,1.95,1.22),(10.59,10.67,1.12),(11.17,11.38,1.38)):
        box(k,P,x,-.15,s*w,.454,a,b,skip='back')
    if not k.lod:
        for j in range(-2,3):
            u=x+j*w*.197
            k.extrude(P,[(u-.039,10.618),(u+.039,10.618),(u+.118,11.04),(u,11.199),(u-.118,11.04)],
                      (-.409,-.244),skip='back')
        for s in S:
            with k.at(x+s*w*.52,-.315,11.018):
                k.extrude(P,circle(.134,8),(-.114,.139))


def wing(k,path):
    for i,(a,b) in enumerate(zip(path,path[1:])):
        w=line(a,b)
        with k.on(a,b):
            width=min(1.34,w*.46)
            obs=[window(w/2,z,width,h,z==5.54) for z,h in ((2.39,2.48),(5.54,2.72),(8.66,2.4),(13.66,1.86))]
            k.wall(P,rect(w,18.28-BASE,w/2,BASE),obs)
            if k.lod==2: continue
            order(k,0)
            if i==len(path)-2: order(k,w)
            if k.lod==0:
                box(k,P,w/2,-.175,width+.34,.366,4.98,5.127,skip='back')
                for d in S:
                    box(k,P,w/2+.38*d,-.105,.205,.27,5.06,5.54,skip='back')
                k.trim(P,arch(width,2.72,'segment',.255,5,w/2,5.54)[2:],[(0,0),(0,.113),(.168,.227),(.207,.031)])
                box(k,P,w/2,-.104,.25,.287,8.13,8.44,skip='back')
                if i%2==0:
                    k.flood(w/2,-5.56,1.84,(w/2,0,7.21),3570,5200)
                    k.flood(w/2,-4.32,7.41,(w/2,0,3.716),3170,1240)
                for sign in S:
                    for z in (4.84,8.33):
                        box(k,P,w/2+sign*.418,-.202,.16,.46,z,z+.189,skip='back')
    if k.lod!=2:
        k.moulding(G,path,1.11,.63,.466,'plinth',False)
        k.moulding(P,path,8.436,.142,.136,'string',False)
        with k.shade(.6):
            k.sweep(P,path,[(.067,16.58),(.067,17.57)],closed=False,caps=False)
        parapet(k,path,16.28)


def parapet(k,path,z):
    k.moulding(P,path,z,.314,.29,'plinth',False)
    k.moulding(P,path,z+1.27,.422,.383,'coping',False)
    for a,b in zip(path,path[1:]):
        w=line(a,b)
        with k.on(a,b):
            n=max(1,round(w/2.87))
            for i in k.bays(n,w/n):
                box(k,P,-.5*w/n,-.155,.597,.547,z+.18,z+1.61,skip='back')
                if not k.lod:
                    for u in np.linspace(-w/n/2+.465,w/n/2-.465,5):
                        k.lathe(P,[(.129,.278),(.102,.549),(.143,.706),(.077,1.096),(.118,1.28)],
                                u,-.24,z,n=5)


def side(k,a,b,n,door=False):
    w=line(a,b)
    with k.on(a,b):
        if k.lod==2:
            k.plate(P,rect(w,18.44-BASE,w/2,BASE))
            for x in ((i+.5)*w/n for i in range(n)):
                for z in (0,2.72,5.98,9.09,13.56): k.plate(W,rect(1.28,2.08,x,z),y=-.143)
            return
        if n==0:
            k.plate(P,rect(w,18.44-BASE,w/2,BASE))
            return
        obs=[]
        for i in range(n):
            x=w*(i+.5)/n
            for z,h in ((-.27,2.13),(2.63,2.46),(5.98,2.48),(9.09,2.39),(13.56,1.92)):
                if door and i==n//2 and z<3:
                    if z<0: obs.append(Window(x,-1.45,2.35,6.32,'round',fill='timber',frame=B,bars=(2,3),bar=.11,reveal=.58))
                else: obs.append(window(x,z,min(1.31,w/n*.46),h))
            if k.lod==0:
                for z in (2.41,8.79):
                    box(k,P,x,-.092,1.73,.243,z,z+.166,skip='back')
                if i%3==1: k.flood(x,-3.01,1.66,(x,0,8.11),3020,2450)
                if i and i%3==0:
                    order(k,x-.5*w/n)
                if not door or i!=n//2:
                    k.trim(P,[(x-.689,8.59),(x,8.861),(x+.689,8.59)],[(0,0),(0,.169),(.114,.229),(.154,0)])
        k.wall(P,rect(w,18.49-BASE,w/2,BASE),obs)
        if k.lod==2: return
        for x in (0,w):
            box(k,P,x,-.08,.45,.58,BASE,16.41,skip='back')
        for z,h in ((2.1,.32),(11.79,.305),(15.91,.483),(18.21,.34)):
            k.moulding(P,[(0,0),(w,0)],z,h,.296,'string',False)
        if door and not k.lod:
            k.trim(P,arch(2.35,6.32,n=12,x=w*.5,z=-1.45)[2:],[(0,0),(0,.34),(.4,.41),(.65,0)])
            for s in S: order(k,w*.5+s*1.52)


def effigy(k):
    # Seated figure and drapery in each terminal niche, beneath the trophy.
    k.lathe(P,[(.81,2.14),(.79,2.32),(.59,2.61),(.68,2.97),(.45,3.26),(.32,3.96),(.44,4.41),(.12,4.59)],n=9)
    k.ball(P,.29,0,-.052,4.836,squash=1.281)
    if k.lod: return
    k.lathe(P,[(.31,5.03),(.27,5.162),(.11,5.34),(0,5.38)],n=9)
    for s in S:
        k.tube(P,[(.37*s,0,4.29),(.591*s,-.09,3.71),(.39*s,-.581,3.51)],[.178,.134,.127],n=6)
        k.tube(P,[(s*.241,-.058,3.31),(s*.27,-.655,3.352),(s*.39,-.76,2.335),
                  (s*.39,-1,2.267)],[.274,.252,.15,.138],n=7)
        for u in (.09,.19,.29):
            k.tube(P,[(s*u,-.34,3.981),(s*u*1.52,-.627,3.291),(s*u*1.68,-.747,2.45)],[.051,.086,.079],n=5)
        k.tube(P,[(.2*s,0,8.58),(.78*s,0,9.21),(.759*s,0,9.93)],.183,n=7)
    k.extrude(P,[(-.51,9.94),(-.48,9.19),(0,8.955),(.48,9.19),(.51,9.94)],(-.31,.38))
    k.trim(P,circle(.836,24,z=9.45),[(-.051,0),(0,.181),(.092,.119),(.118,0)],closed=True)


def pavilion(k,a,b):
    w=line(a,b)
    with k.on(a,b), k.at(w/2):
        k.plate(P,rect(w,19.55-BASE,0,BASE))
        box(k,P,0,0,w-.79,.72,19.34,20.18,skip='')
        if k.lod==2: return
        with k.soot(.64): k.plate(P,rect(2.34,9.631,0,1.28),y=-.087)
        for sign in S:
            x=sign*(w+2.3)/4
            box(k,P,x,-.16,(w-2.3)*.5,.382,BASE,11.47,skip='back')
            if not k.lod:
                for z in np.arange(1.19,11.27,.423):
                    box(k,P,x,-.263,(w-2.3)*.501,.289,z,z+.39,skip='back')
        with k.at(y=-.39): effigy(k)
        box(k,P,0,-.61,2.97,1.251,BASE,2.19,skip='')
        k.entablature(P,[(-w/2,-.25),(w/2,-.25)],11.36,1.928,.645,closed=False)
        for z,h in ((1.63,.54),(11.01,.67),(16.06,.45),(19.13,.38)):
            k.moulding(P,[(-w/2,-.245),(w/2,-.245)],z,h,.427,closed=False)
        k.pediment(P,w,1.84,13.11,.564,.432,y=-.255,deep=.14)
        k.extrude(P,[(-w/2,13.06),(w/2,13.06),(0,14.96)],(-.064,.31),skip='back')
        if not k.lod: k.flood(0,-5.36,.68,(0,-.17,7.12),3390,3670)


def attic(k,path):
    # Parapet and flanking raised dies on both inscriptions.
    centre=path[1:-1]
    if not k.lod:
        with k.shade(.43): k.sweep(P,centre,[(.06,16.54),(.06,17.59)],closed=False,caps=False)
    if k.lod!=2:
        parapet(k,path[1:-1],16.23)
        k.moulding(P,path,20.8,.684,.541,closed=False)
        if not k.lod:
            k.sweep(P,path,[(0,16.124),(.413,16.124),(.435,16.293),(.392,16.413),(-.438,16.413)],closed=False)
    for i,(a,b) in enumerate(zip(path,path[1:])):
        w=line(a,b)
        with k.on(a,b):
            k.plate(P,rect(w,5.73,w/2,16.09))
            if i in (0,len(path)-2):
                box(k,P,w*.5,-.254,w,.67,16.2,21.87,skip='')
                box(k,P,w*.5,-.134,w*.796,.88,21.73,22.21,skip='')
                if k.lod<2:
                    for z,h in ((17.22,.34),(20.46,.48),(21.49,.31)):
                        k.moulding(P,[(0,-.55),(w,-.55)],z,h,.436,closed=False)
                    with k.at(w/2,-.618,19.29):
                        k.extrude(P,circle(.923,k.pick(24,10,6)),(-.08,.13))
                        k.trim(P,circle(.994,k.pick(24,10,6)),[(-.065,.05),(0,.17),(.08,.15),(.13,0)],closed=True)
                        if not k.lod:
                            for a1 in range(0,360,15):
                                with k.at(roll=a1):
                                    k.plate(D,[(-.053,.48),(.051,.48),(.087,.79),(0,.835),(-.071,.76)],y=-.103)
                            k.extrude(P,[(-.45,.332),(-.356,-.188),(0,-.559),(.35,-.188),(.422,.332)],(-.254,-.042))
                            k.extrude(P,[(-.425,.397),(-.503,.746),(0,.545),(.481,.742),(.394,.397)],(-.198,-.045))
            elif not k.lod and i%3==2:
                k.flood(w/2,-6.23,15.74,(w/2,0,19.37),3410,2990)
    if not k.lod: inscription(k,path)


def inscription(k,path):
    # Set the two lines continuously across the three stones. The different
    # widths of the voussoirs on the two faces must not break a word.
    pieces=list(zip(path[1:-2],path[2:-1]))
    cuts=np.cumsum([0]+[line(a,b) for a,b in pieces])
    for z,words,margin in ((19.416,'ANNO : DECIMO : EDWARDI : SEPTIMI : REGIS',1.51),
                           (18.588,'VICTORIÆ : REGINÆ : CIVES : GRATISSIMI : MDCCCCX',.409)):
        with k.piece() as letters:
            with k.shade(.435): k.text(B,words,0,z,.582,proud=.049)
        if not letters.chunks: continue
        width=np.ptp(np.vstack([obj['p'] for obj in letters.chunks])[:,0])
        scale=(cuts[-1]-margin*2)/width
        for obj in letters.chunks:
            p=obj['p']
            u=p[:,0]*scale+cuts[-1]*.5
            for j,(a,b) in enumerate(pieces):
                mask=(u>=cuts[j])&(u<cuts[j+1])
                M=wall_frame(a,b)
                p[mask,0]=u[mask]-cuts[j]
                p[mask,1]-=.099
                p[mask]=p[mask]@M[:3,:3].T+M[:3,3]
                for key in ('n','g','a'): obj[key][mask]=obj[key][mask]@M[:3,:3].T
        k.stamp(letters,[(0,0)])



def top(k,plan,paths):
    left,right,tr,tl=paths
    # The vault faces are chords. Above the cornice the parapet and
    # inscription follow a continuous arc, including above the keystones.
    def bend(path,centre):
        if k.lod: return path
        return [path[0],*arc(path[1],path[-2],centre,9),path[-1]]
    front=bend(FRONT,(.26,-30.27))
    rear=bend(BACK[::-1],(-4.56,30.9))
    crown=front+rear
    if not k.lod:
        k.prism(L,offset(plan,.135),(18.206,18.54),skip='')
        k.prism(L,offset(crown,.136),(21.784,21.934),skip='')
    else:
        k.floor(L,plan,z=18.26)
        k.floor(L,crown,z=21.78)
    for a,b in ((FRONT[-1],BACK[-1]),(BACK[0],FRONT[0])):
        with k.on(a,b):
            w=line(a,b)
            k.plate(P,rect(w,3.71,w/2,18.11))
            if k.lod<2:
                k.moulding(P,[(0,0),(w,0)],20.86,.661,.457,closed=False)
                for x in np.linspace(2,w-2,5): k.plate(W,rect(.86,1.42,x,18.85),y=-.136)
    for path in (front,rear): attic(k,path)
    for path in (left[:-1]+FRONT[:-1]+right,tr[:-1]+BACK[::-1][:-1]+tl):
        if k.lod==2:
            k.sweep(P,path,[(0,12.64),(.59,12.66),(.59,13.25),(0,13.27)],closed=False)
        else:
            k.entablature(P,path,11.37,1.87,.717,closed=False)
            k.moulding(P,path,15.81,.483,.379,closed=False)
    # Set-back roofs behind the balustrade, tall paired stacks.
    for a,b,n in [((-41.38,-3.06),(-29.53,9.78),2),((31.19,-14.74),(43.12,17.31),3),((41.31,19.79),(26.16,24.73),1)]:
        w=line(a,b)
        with k.on(a,b):
            k.roof(rect(w,6.53,w*.5,-3.26),18.18,[(L,None,23)])
            for j in range(n):
                u=(j+.46)*w/n
                box(k,P,u,0,2.12,1.87,18.21,20.287)
                if k.lod!=2: box(k,P,u,0,2.39,2.12,20.21,20.49,skip='')
    k.lathe(P,[(.147,21.69),(.108,28.27),(.069,36.05),(0,36.19)],n=k.pick(9,6,4))
    if k.lod<2:
        for x in (-4,4): k.tube(B,[(x,0,21.72),(0,0,27.188)],.023,n=4)



def embankment(k,path):
    # A raised walkway holds the wings up to the level of The Mall while
    # the pavement round the outside drops towards Spring Gardens.
    line1=np.array(path)+mitres(path,False)*1.28
    k.sweep(G,path,[(-.25,BASE),(1.66,BASE),(1.66,.19),(-.25,.19)],closed=False)
    if k.lod==2: return
    k.sweep(P,line1,[(-.28,.18),(.28,.18),(.28,.434),(-.28,.434)],closed=False)
    k.sweep(P,line1,[(-.24,1.179),(.24,1.179),(.293,1.298),(.27,1.427),(-.27,1.427),(-.24,1.179)],closed=False)
    for x,y in line1:
        box(k,P,x,y,.481,.48,.16,1.389,skip='bottom top')
    if k.lod==1:
        with k.shade(.631): k.sweep(P,line1,[(0,.418),(0,1.194)],closed=False,caps=False)
        return
    with k.piece() as urn:
        k.lathe(P,[(.118,.39),(.097,.57),(.125,.715),(.083,.858),(.067,1.012),(.105,1.20)],n=5)
    k.stamp(urn,k.along(line1,.364,False))


def lamp_standard(k):
    if k.lod:
        k.lathe(B,[(.339,BASE),(.278,1.63),(.112,2.1),(.104,6.24),(.382,6.71),(0,7.22)],n=4)
        return
    k.lathe(B,[(.43,BASE),(.43,.229),(.354,.342),(.256,1.46),(.334,1.56),(.198,1.92),
               (.139,2.16),(.079,5.981),(.134,6.162),(.083,6.33)],n=k.pick(10,6,4))
    for s in S:
        k.tube(B,[(0,0,5.3),(.49*s,0,5.364),(.773*s,0,5.712),(.792*s,0,5.996)],[.091,.068,.051,.048],n=6)
        if not k.lod:
            k.tube(B,[(0,0,5.89),(.268*s,0,5.615),(.404*s,0,5.646),(.572*s,0,5.859),(.792*s,0,5.975)],.046,n=5)
    for x,z in [(0,6.18),(-.779,5.833),(.779,5.833)]:
        k.lathe(B,[(.065,z),(.188,z+.137),(.18,z+.211)],x,n=6)
        k.lathe('clock-face',[(.129,z+.19),(.214,z+.735)],x,n=6)
        k.lathe(B,[(.174,z+.679),(.297,z+.732),(.235,z+.839),(.093,z+.923),(0,z+1.11)],x,n=6)
        if not k.lod:
            for a in range(30,360,60):
                with k.at(x,yaw=a): k.tube(B,[(.139,0,z+.182),(.217,0,z+.72)],.014,n=4,caps=False)
    if not k.lod: k.flood(0,0,6.484,(0,0,0),2830,1450)


def pennant(k):
    # A draped Union Flag on the staff. All three crosses follow the cloth.
    def point(u,v,layer,side):
        return (-2.36*u,.207*sin(8.94*u+.49*v)+.09*u*v+.014*side*layer,35.996-1.21*v-.374*u*u-.172*u*v)
    def stripe(colour,a,b,c,d,layer):
        with k.tint(colour), k.shade(.94):
            for side in S:
                rows=[[(point((1-t)*u+t*x,(1-t)*v+t*y,layer,side)) for t in np.linspace(0,1,k.pick(12,6,3))]
                      for (u,v),(x,y) in ((a,b),(c,d))]
                k.grid('paint',rows,angle=65,flip=side>0)
    stripe('#203c6d',(0,0),(1,0),(0,1),(1,1),0)
    if k.lod<2:
        for side in S:
            for ly,col,h in ((1,'#ede9dd',.095),(2,'#bf303f',.046)):
                a,b=(0,1) if side==1 else (1,0)
                stripe(col,(0,max(0,a-h)),(1,max(0,b-h)),(0,min(1,a+h)),(1,min(1,b+h)),ly)
    for ly,col,h in ((3,'#ede9dd',.152),(4,'#bf303f',.09)):
        stripe(col,(0,.5-h),(1,.5-h),(0,.5+h),(1,.5+h),ly)
        stripe(col,(.5-h/2,0),(.5+h/2,0),(.5-h/2,1),(.5+h/2,1),ly)


def build(k):
    with k.at(yaw=-54.6):
        plan,paths=shell(k)
        with k.label('vaults'):
            vaults(k)
            gates(k)
        with k.label('curved returns'):
            for n,path in enumerate(paths):
                wing(k,path)
                if n<3: embankment(k,path)
            if k.lod<2:
                with k.piece() as standard: lamp_standard(k)
                k.stamp(standard,[(-12.14,-11.74,0),(12.16,-11.86,0),(-12.5,8.51,0,180),(11.61,14.32,0,180)])
        with k.label('Spring Gardens'):
            for path,counts in [(SOUTH,[0,7,0,0,0,0,0,7,1,7,2]),(NORTH,[0,9,8,0,0])]:
                for i,(a,b,n) in enumerate(zip(path,path[1:],counts)):
                    if (path is SOUTH and i==0) or (path is NORTH and i==4):
                        pavilion(k,a,b)
                    else: side(k,a,b,n,i==2 and path is NORTH)
        with k.label('attic'):
            top(k,plan,paths)
            pennant(k)


export(site,build,'The Mall and Trafalgar Square, before the hotel works. [exempt laser: flagpole measured 14.3 m above the 21.8 m roof is absent from the one-metre surface.]')
