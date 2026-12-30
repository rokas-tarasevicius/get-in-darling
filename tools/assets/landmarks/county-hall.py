"""County Hall, the original riverside block only (OSM r1789966).
225.7 m between end walls on a bearing of 009.418 degrees. Width 77.5 m on
Westminster Bridge Road, 106.3 at Jubilee Gardens. The measured frontage
of each river wing has 15 sash bays between the end and centre pavilions.
The colonnade fits a circle of radius 30.36 m about (-2.28,56.53) in this
frame, sweeping 129 degrees between the pavilions. Rear court about 44 m.
Heights above 2.77 OD from 1 m first returns, with floor bands scaled on
the views from Victoria Embankment, the river and Forum Magnum Square.
Podium 6.1, wing cornice 24.8, tile ridges 35.1, parapet to the crescent
28.6, curved ridge 38.4, chimneys 39–41, copper lantern to 55.2 m.
"""
from lib import *

site = Site('county-hall','County Hall',530663.3,179791.6,radius=148,replaces=['r1789966','w315860437'])
STONE, DARK, ROOF, COPPER = 'stone-portland','stone-granite','tile-red','copper-green'
IRON, GLASS = 'iron-black','glass-window'
LOW = -4.8
SIDES = (-1,1)
ARC = np.linspace(71,-58,18)
COURTS = [
    [(-99,-26),(-83,-26),(-83,26),(-99,26)],
    [(-70,-20),(-36,-22),(-36,23),(-70,20)],
    [(-22,-30),(22,-30),(22,16),(-22,16)],
    [(37,-26),(58,-27),(58,28),(37,27)],
    [(73,-30),(94,-31),(94,34),(73,32)]]
SW, SE, NE, NW = (-112.7,38.7),(-112.7,-38.8),(112.9,-53.2),(112.9,53.2)
# The long axis runs north. Positive y points to the Thames.
WEST = [NW,(41.5,48.6),(41.2,53.1),(27.6,52.3)]
SOUTH = [(-27.4,48.9),(-42.9,47.9),(-42.8,42.3),SW]
EAST = [SE,(-36,-43.7),(-21.5,-45.5),(-21.4,-43.3),
        (21.8,-46),(21.7,-48.3),(36.1,-49.1),NE]


def arc(a,r=30.36):
    return (-2.28+r*sin(radians(a)),56.53-r*cos(radians(a)))


def rect(x,z,w,h):
    return [(x-w/2,z),(x+w/2,z),(x+w/2,z+h),(x-w/2,z+h)]


def opening(x,z,w,h,**kw):
    return Window(x,z,w,h,reveal=.29,frame=None,**kw)


def wall(k,w,windows=(),top=24.8,bottom=LOW):
    face = rect(w/2,bottom,w,top-bottom)
    if not k.lod or any(o.fill is None for o in windows):
        k.wall(STONE,face,windows)
        if k.lod: return
        for o in windows:
            if o.fill!=GLASS or o.head!='flat': continue
            with k.tint('#deded5'):
                k.box('paint',(o.x-.034,o.x+.034),(o.reveal-.065,o.reveal+.01),
                      (o.z,o.z+o.h),skip='top bottom back')
                z = o.z+o.h*.5
                k.box('paint',(o.x-o.w/2,o.x+o.w/2),(o.reveal-.055,o.reveal+.01),
                      (z-.035,z+.035),skip='left right back')
            k.box(STONE,(o.x-o.w/2-.111,o.x+o.w/2+.111),(-.147,.049),
                  (o.z-.132,o.z+.01),skip='back')
        return
    k.plate(STONE,face)
    for o in windows:
        if k.lod==2 and o.h<3 and o.z>10: continue
        k.window(STONE,replace(o,reveal=0),y=-k.air*1.15)


def ledger(k,w,z,h,d,mat=STONE):
    k.box(mat,(0,w),(-d,.029),(z,z+h),skip='back left right')


def bays(k,w,count,side='river'):
    pitch = w/count
    rows = [(1.58,3.53,2.07),(6.95,3.9,1.78),(12.41,2.98,1.62),
            (16.87,2.46,1.62),(21.1,1.92,1.76)]
    if side=='bridge': rows[0] = (2.11,1.89,1.75)
    if k.lod==2:
        # One continuous wall frees up the faces for the five rows of sash windows.
        k.plate(STONE,rect(w/2,LOW,w,24.8-LOW))
        for j in range(count):
            for z,h,d in rows:
                k.window(STONE,Window((j+.5)*pitch,z,d,h,reveal=0),y=-.146)
        return
    with k.piece() as bay:
        wall(k,pitch,[opening(pitch/2,z,d,h) for z,h,d in rows])
        if not k.lod and side in ('bridge','east','garden'):
            for z,h,w0 in rows:
                if h<2.1: continue
                with k.tint('#e8e7db'):
                    for v in (.25,.75):
                        k.box('paint',((pitch-w0)/2,(pitch+w0)/2),(.231,.32),
                              (z+h*v-.022,z+h*v+.022),skip='back left right')
                    if z<10:
                        for u in (.25,.75):
                            x = (pitch-w0)/2+w0*u
                            k.box('paint',(x-.022,x+.022),(.215,.31),(z,z+h),skip='back bottom top')
            k.box(STONE,(0,pitch),(-.205,.1),(1.28,1.45),skip='back left right')
            if side=='east':
                for j in range(6):
                    for s in SIDES:
                        x = pitch/2+s*(1.13+pitch/2)/2
                        r = (pitch/2-1.13)/2
                        k.box(STONE,(x-r,x+r),(-.15,.11),(1.61+.64*j,2.16+.64*j),skip='back')
    k.stamp(bay,[(pitch*i,) for i in range(count)])
    if k.lod<2:
        for z,h,d in [(5.68,.46,.58),(11.49,.17,.23),(20.43,.17,.22),(23.64,.56,.54)]:
            ledger(k,w,z,h,d)
    with k.piece() as dormer:
        if not k.lod:
            k.dormer(COPPER,COPPER,2.02,2.42,2.34,win=opening(0,.19,1.52,1.98),kind='flat')
        elif k.lod==1:
            k.box(COPPER,(-.98,.98),(0,2.35),(0,2.46),skip='back bottom')
            k.plate(GLASS,rect(0,.22,1.48,1.95),y=-.07,win=-725)
    k.stamp(dormer,[((i+.5)*pitch,.4,24.93) for i in range(count)])
    spacing = 2 if side=='river' else 1
    k.stamp(dormer,[((i+.5)*pitch,2.37,28.12) for i in range(0,count,spacing)])
    if not k.lod:
        for i in range(count):
            with k.at((i+.5)*pitch):
                for x in (-1.08,1.08):
                    k.box(STONE,(x-.094,x+.094),(-.18,.05),(6.69,11.19),skip='back')
                crown = head_curve(2.14,'segment',.58,8)[0]
                path = [(x,z+11.13) for x,z in crown]
                k.trim(STONE,path,[(0,0),(0,.24),(.17,.27),(.22,0)])
                k.extrude(STONE,[(-.38,10.74),(.38,10.74),(.51,11.28),(-.51,11.28)],(-.26,.05))
                for z in (6.55,7.6,8.65,9.7,10.75):
                    for s in SIDES:
                        x = s*(pitch/2+1.2)/2
                        r = (pitch/2-1.24)/2
                        k.box(STONE,(x-r,x+r),(-.15,.05),(z,z+.8),skip='back')
        ledger(k,w,24.32,.49,.72)
        ledger(k,w,6.21,.14,.32)


def pavilion(k,w,large=False):
    h = 28.6 if large else 24.8
    r = 2.75 if large else 2.48
    wins = [opening(w/2,1.1,4.95,4.32,head='segment',rise=1.5,fill='glass-shop'),
            opening(w/2,6.62,2*r,14.21,head='round'),
            opening(w/2,21.68,3.12,1.5)]
    if large: wins.append(opening(w/2,24.34,5.25,2.84,head='round'))
    wall(k,w,wins,h)
    if k.lod<2:
        for j in (-1,1):
            x = w/2+j*1.01
            k.box(STONE,(x-.16,x+.16),(-.22,.43),(6.58,20.12),skip='back')
        for z in (11.2,15.21):
            with k.soot(.55):
                k.box('timber',(w/2-r,w/2+r),(.06,.34),(z,z+1.23),skip='back')
        if not k.lod:
            with k.at(w/2): k.pediment(STONE,3.67,1.19,10.81,.27,.17,-.32,.76)
            for j in SIDES:
                x=w/2+j*1.54
                k.box(STONE,(x-.21,x+.21),(-.58,.16),(6.41,10.88))
        with k.at(w/2):
            if not k.lod:
                for x in np.arange(-2,2.1,.68):
                    k.box(IRON,(x-.055,x+.055),(.125,.35),(1.1,4.63),skip='top bottom back')
                k.box(IRON,(-2.44,2.44),(.12,.36),(4.1,4.21),skip='left right back')
                k.box(DARK,(-1.95,1.95),(-.22,.18),(.56,1.15),skip='back')
                for j in range(-5,6):
                    x = j*.434
                    k.box('paint',(x-.023,x+.023),(.228,.31),(6.69,20.83-r+sqrt(r*r-x*x)-.06),skip='back top bottom')
                for z in (7.35,8.12,9.62,10.45,13.27,14.53,17.11,18.06,18.56):
                    b = r if z<18 else sqrt(r*r-(z-20.83+r)**2)
                    k.box('paint',(-b,b),(.216,.31),(z,z+.04),skip='back left right')
                if large:
                    for j in range(-4,5):
                        x = j*.51
                        k.box('paint',(x-.025,x+.025),(.204,.33),(24.33,24.52+sqrt(2.62**2-x*x)),skip='back')
                with k.at(y=-.62,z=11.85):
                    k.lathe(STONE,[(.65,0),(.56,.25),(.34,.4),(.37,1.12),(.48,1.54),(.14,1.71)],n=10)
                    k.ball(STONE,.245,z=1.91,squash=1.28,n=10)
                    for s in SIDES:
                        k.tube(STONE,[(.31*s,0,1.48),(.55*s,-.13,.99),(.39*s,-.34,.81)],.124,n=8)
            for j in range(-1,2):
                for z in (8.76,14.11,17.67):
                    k.box('paint',(j*1.73-.68,j*1.73+.68),(.166,.32),(z,z+.083),skip='back')
            if not k.lod:
                arch_edge = head_curve(r*2,'round',n=20)[0]
                for (x,z),(u,v) in zip(arch_edge,arch_edge[1:]):
                    d = 20.83-r
                    k.extrude(STONE,[(x,d+z),(x*1.26,d+z*1.26),(u*1.26,d+v*1.26),(u,d+v)],(-.33,.02))
                for s in SIDES:
                    x = s*3.62
                    k.box(STONE,(x-.13,x+.13),(-.523,.08),(6.7,20.33),skip='back')
    if k.lod==2 and not large: return
    for side in SIDES:
        x = w/2+side*(w*.5-1.18)
        if k.lod<2: k.box(STONE,(x-1.18,x+1.18),(-.44,.06),(5.9,h-1),skip='back')
        if not k.lod:
            for z in np.arange(6.41,h-1.43,.69):
                k.box(STONE,(x-1.19,x+1.19),(-.552,-.4),(z,z+.56),skip='back')
        if large:
            with k.at(w/2+side*3.79,-.84,6.21): order(k,14.42,.79)
    if k.lod<2:
        if not k.lod:
            for s in SIDES:
                x = w/2+s*3.21
                k.box(STONE,(x-.14,x+.14),(-.38,.11),(1.11,5.82))
                k.box(STONE,(x-.29,x+.29),(-.44,.16),(5.19,5.63))
                k.box(STONE,(x-.29,x+.29),(-.44,.16),(.89,1.43))
            for z in np.arange(1.61,5.43,.61):
                for side in SIDES:
                    x0,x1 = sorted((w/2+side*3.6,w/2+side*(w/2)))
                    k.box(STONE,(x0,x1),(-.19,.17),(z,z+.5),skip='back left right')
        for z,b in [(5.63,.64),(20.57,.4),(h-1.12,.67)]:
            ledger(k,w,z,b,.89)


def order(k,h,r):
    if k.lod==2:
        k.lathe(STONE,[(r*1.15,0),(r*1.06,h)],n=4)
    else:
        k.lathe(STONE,[(r*1.32,0),(r*1.32,.41),(r,.7),(r*.85,h-1.05),
                       (r*1.24,h-.47),(r*1.24,h)],n=k.pick(16,7,4))
        k.box(STONE,(-1.1,1.1),(-1.1,1.1),(h-.42,h),skip='top')
        if not k.lod:
            k.lathe(STONE,[(r,.48),(1.23*r,.51),(1.23*r,.67),(r,.82)],n=18)
            for s in SIDES:
                with k.at(s*.779,0,h-.66,tilt=90):
                    k.lathe(STONE,[(0,-.95),(.42,-.95),(.42,.95),(.26,.95),
                                   (.26,.99),(.18,.99),(0,.97)],n=14)


def river(k):
    bow = [arc(a) for a in ARC]
    path = [*WEST,*bow,*SOUTH]
    for i,(a,b) in enumerate(zip(path,path[1:])):
        w = math.dist(a,b)
        with k.on(a,b):
            if i==0 or i==len(path)-2:
                p = 12.9
                if i==0:
                    pavilion(k,p)
                    with k.at(p): bays(k,w-p,15)
                else:
                    bays(k,w-p,15)
                    with k.at(w-p): pavilion(k,p)
            elif i in (2,len(path)-4): pavilion(k,w,True)
            elif 4<=i<21:
                if i==12: wins=[opening(w/2,6.44,3.6,7.42,head='round'),opening(w/2,16.4,1.91,2.8)]
                else: wins=[opening(w/2,z,1.91,h) for z,h in [(6.82,3.61),(11.94,2.82),(16.36,2.84)]]
                wall(k,w,wins,28.6)
            else: wall(k,w,top=28.6)
    if k.lod==0:
        main = [*WEST[1:],*bow,*SOUTH[:3]]
        k.sweep(STONE,main,[(-.09,0),(.41,0),(.65,.27),(.65,.58),(-.06,.61)],27.98,closed=False)
        for a in (ARC[0],ARC[-1]):
            with k.at(*arc(a,28.85),yaw=a+180):
                k.box(STONE,(-1.32,1.32),(-1.21,1.62),(6.12,28.48),skip='bottom')
        for t,ch in enumerate('COUNTYHALL'):
            a = 6.5+(4.5-t)*3.22+(.78 if t<6 else -.78)
            with k.at(*arc(a,27.68),26.93,yaw=a+180):
                k.text(IRON,ch,0,0,1.21,.224)
    for z,h,d in [(LOW,6.15-LOW,2.73),(20.32,2.06,2.88),(22.34,6.26,2.52)]:
        k.sweep(STONE,bow,[(-.09,0),(d,0),(d,h),(-.07,h)],z,closed=False)
    if k.lod<2:
        for z,h,d in [(5.78,.33,3.01),(21.62,.64,3.29),(22.57,.28,2.79),(28.03,.57,3.11)]:
            k.sweep(STONE,bow,[(2.32,0),(d,0),(d,h),(2.32,h)],z,closed=False)
    for a in ARC[1:-1]:
        with k.at(*arc(a,28.97),6.15,yaw=a+180): order(k,14.25,.81)
        if not k.lod:
            x,y = arc(a,27.69)
            k.tube('steel',[(x,y,28.31),(x,y,34.42)],.048,n=6)
            with k.at(*arc(a,27.61),25.19,yaw=a+180,tilt=90):
                k.lathe(DARK,[(0,-.18),(.88,-.18),(.91,.16),(0,.16)],n=16)
                k.lathe(STONE,[(.83,.14),(.86,.32),(1.13,.32),(1.22,-.1)],n=16)


def terrace(k):
    # The low aquarium entrance shares the river front with the old council chamber.
    a,b=(20.7,53.9),(-24.7,51.6)
    p = [a,b,(-24.37,46.5),(-26,46.3),(-27,40),*[arc(t) for t in ARC[1:-1][::-1]],
         (26.38,46.3),(25.49,49.18),(20.88,49.12)]
    k.floor('paving',p,z=5.98)
    for u,v in zip(p[1:],p[2:]+p[:1]):
        if u in p[5:-4]: continue
        with k.on(u,v): wall(k,math.dist(u,v),top=5.98)
    w = math.dist(a,b)
    with k.on(a,b):
        wall(k,w,[opening(x,.52,3.73,3.68,fill='glass-shop') for x in np.arange(-3,4)*5.65+w/2],top=5.98)
        ledger(k,w,5.55,.47,.46)
        if not k.lod:
            for x in np.arange(-3,4)*5.65+w/2:
                for s in SIDES:
                    k.box(IRON,(x+s*.81-.066,x+s*.81+.066),(.125,.31),(.49,4.19),skip='back')
                k.box(IRON,(x-1.87,x+1.87),(.117,.33),(3.31,3.52),skip='back')
            k.railing(IRON,[(.19,.21),(w-.19,.21)],5.96,spacing=.18,spikes=False)
            with k.soot(.61):
                k.text(STONE,'SEA LIFE',w/2,4.9,.91,.081)
            for s in SIDES:
                with k.at(w/2+s*5.58,-.12):
                    k.lathe('steel',[(.22,5.79),(.18,7.12),(.083,32.75),(0,32.97)],n=8)


def road_end(k,w,bridge):
    end = 12.85
    centre = 11.5 if bridge else 0
    for s in SIDES:
        with k.at(0 if s==-1 else w-end): pavilion(k,end)
        span = w/2-end-centre/2
        with k.at(end if s<0 else (w+centre)/2):
            bays(k,span,6 if bridge else 11,'bridge' if bridge else 'garden')
    if bridge:
        with k.at((w-centre)/2):
            wall(k,centre,[Window(centre/2-.7,-3,6.6,18.05,head='round',reveal=13.75,
                                  fill=None,frame=None),opening(centre/2-.7,17.1,3.1,2.8,head='round'),
                           opening(centre/2-.7,21,3.4,2)])
        if k.lod<2:
            with k.at(w/2-.7): gateway(k)


def gateway(k):
    # Portal through the bridge wing. Stepped voussoirs and two pedestrian lobbies.
    if k.lod==0:
        # Oval hotel blade hangs inside the arch, behind the radial stone joints.
        oval = [(1.6*cos(a),13.57+.71*sin(a)) for a in np.arange(32)*pi/16]
        k.extrude(IRON,oval,(.17,.4),skip='')
        k.trim('steel',oval,[(-.049,0),(-.049,.05),(.012,.05),(.012,0)],.17,closed=True)
        for x in (-.62,.62):
            k.tube(IRON,[(x,.28,14.11),(x,.28,15.14)],.031,n=5)
        with k.tint('#bb2037'):
            k.text('paint','Marriott',0,13.56,.697,.047,.164)
        for i in range(23):
            a,b = (pi*(i+j)/23 for j in (.025,.975))
            def point(t,r): return (cos(t)*r,11.75+sin(t)*r)
            k.extrude(STONE,[point(a,3.3),point(a,5.13),point(b,5.13),point(b,3.3)],(-.31,.042))
        for i in range(1,5):
            path=[(x,z+11.75) for x,z in head_curve(6.6,'round',n=18)[0]]
            k.trim(STONE,path,[(-.17,0),(-.17,.38),(.07,.38),(.07,0)],i*3.25)
        k.trim(STONE,[(1.87*cos(a),18.3+1.55*sin(a)) for a in np.arange(28)*pi/14],
               [(-.19,0),(-.19,.17),(0,.32),(.25,.35),(.34,.02)],closed=True)
        for x in np.arange(-1.25,1.26,.42):
            k.box('paint',(x-.032,x+.032),(.14,.31),(17.12,18.41+sqrt(2.41-x*x)),skip='back')
        for z in (17.81,18.49):
            k.box('paint',(-1.47,1.47),(.12,.31),(z,z+.051),skip='back')
        k.extrude(STONE,[(-.38,19.75),(.38,19.75),(.56,21.49),(-.56,21.49)],(-.67,0))
        for s in SIDES:
            k.box(STONE,(s*2.11-.17,s*2.11+.17),(-.35,.09),(17.55,20.67))
            k.ball(STONE,.39,s*2.11,-.22,20.43,n=10)
        for y in (2.2,6.4,10.8):
            k.tube(IRON,[(0,y,15.04),(0,y,13.71)],.055,n=6)
            k.lathe(IRON,[(.37,13.69),(.49,13.88),(.16,14.15)],y=y,n=12)
            k.ball('clock-face',.34,y=y,z=13.63,n=10)
    for s in SIDES:
        x = s*5.67
        for j in SIDES:
            a = x+j*1.32
            k.box(DARK,(a-.55,a+.55),(-1.52,.13),(LOW,7.44),skip='bottom back')
        k.box(STONE,(x-1.91,x+1.91),(-1.62,.14),(7.42,8.22))
        if not k.lod:
            for j in SIDES:
                a = x+j*1.32
                k.box(STONE,(a-.6,a+.6),(-1.64,.1),(6.93,7.35))
                k.box(STONE,(a-.61,a+.61),(-1.59,.05),(1.14,1.36))
            k.box(STONE,(x-1.64,x+1.64),(-1.53,.13),(8.12,8.34))
        k.box(IRON,(x-.83,x+.83),(-.27,.14),(-.55,7.48),skip='back')
        k.lathe(IRON,[(.48,8.16),(.48,8.43),(.16,8.73),(.092,12.94),(.19,13.21),(0,13.46)],
                x=x,y=-.87,n=k.pick(10,5,3))
        if not k.lod:
            for z in np.arange(7.83,11.63,.47):
                x0,x1 = sorted([s*3.31,s*5.16])
                k.box(STONE,(x0,x1),(-.34,.09),(z,z+.38),skip='back')
            k.box(IRON,(x+s*1.32-.39,x+s*1.32+.39),(-1.61,-1.46),(3.81,4.94))
            for z in (3.99,4.18):
                k.box('gilt',(x+s*1.32-.26,x+s*1.32+.26),(-1.635,-1.59),(z,z+.046),skip='back')
            k.lathe(IRON,[(.094,12.64),(.082,15.65),(0,15.83)],x=x,y=-.87,n=8)
            k.box(STONE,(x-2.18,x+2.18),(-1.71,.1),(7.35,7.56),skip='back')
            for dx in (-1.39,1.39):
                k.box(STONE,(x+dx-.62,x+dx+.62),(-1.69,.09),(6.62,6.85),skip='back')
            for f in SIDES:
                k.tube(IRON,[(x,-.93,8.63),(x+f*1.41,-.93,9.37),
                            (x+f*1.41,-.93,10.43)],.087,n=6)
                k.ball('clock-face',.28,x+f*1.41,-.93,10.45,n=10)


def doors(k,main):
    for s in SIDES:
        x = s*.721
        with k.soot(.37):
            k.box(IRON,(x-.707,x+.707),(.136,.32),(1.39,5.66),skip='back')
        k.box('glass-shop' if main else 'glass-curtain',(x-.57,x+.57),(.064,.18),(1.87,4.48),skip='back')
        k.box(IRON,(x-.59,x+.59),(.051,.16),(1.62,1.97),skip='back')
        k.box('glass-shop' if main else 'glass-curtain',(x-.58,x+.58),(.062,.18),(4.61,5.48),skip='back')
        k.box(IRON,(x-.65,x+.65),(.032,.166),(3.76,3.85),skip='back')
        k.box('gilt',(s*.183-.038,s*.183+.038),(-.023,.147),(2.42,2.96))
        k.box(STONE,(s*1.58-.12,s*1.58+.12),(-.15,.06),(1.42,5.78),skip='back')
        if main: continue
        with k.at(s*2.08,-.31,4.2):
            k.box(IRON,(-.13,.13),(-.11,.37),(-.44,-.21))
            k.lathe('clock-face',[(.14,-.22),(.24,.36)],n=6)
            k.lathe(IRON,[(.26,.32),(.26,.4),(.05,.55),(0,.72)],n=6)
    k.box(STONE,(-1.84,1.84),(-.34,.12),(5.61,5.84),skip='back')
    if not main: return
    for s in SIDES:
        with k.at(s*3.39,-.4,4.16,tilt=90), k.tint('#244c86'):
            k.lathe('paint',[(0,-.42),(.319,-.42),(.319,.04),(0,.04)],n=22)
            for i in range(-2,3):
                r = .18-.028*abs(i)
                k.box(STONE,(-r,r),(.05*i-.01,.05*i+.01),(.037,.057),skip='bottom')
    k.box(IRON,(-2.47,-1.76),(-2.73,-2.48),(1.76,5.93))
    for z in np.arange(2.17,5.78,.413):
        k.box(STONE,(-2.36,-1.91),(-2.757,-2.71),(z,z+.045),skip='back')
    with k.soot(.71):
        k.box(STONE,(-1.88,1.88),(-2.53,-.12),(5.4,6.32))
    k.text('gilt','COUNTY HALL',0,5.81,.398,.059,-2.526)


def east(k):
    for i,(a,b) in enumerate(zip(EAST,EAST[1:])):
        w = math.dist(a,b)
        with k.on(a,b):
            if i in (0,6):
                end = 13.24
                if i==0:
                    pavilion(k,end)
                    with k.at(end): bays(k,w-end,17,'east')
                else:
                    bays(k,w-end,17,'east')
                    with k.at(w-end): pavilion(k,end)
            elif i in (1,5): pavilion(k,w,True)
            elif i==3:
                for j in range(5):
                    with k.at(j*w/5):
                        wall(k,w/5,[opening(w/10,1.48,2.91,4.24,fill='timber'),
                                    *[opening(w/10+x,6.74,1.33,12.96) for x in (-1.7,0,1.7)]],28.6)
                for j in range(6):
                    for s in SIDES:
                        if (j==0 and s<0) or (j==5 and s>0): continue
                        with k.at(j*w/5+s*1.02,-.91,6.39): order(k,14,.79)
                k.box(STONE,(0,w),(-2.02,.14),(22.41,28.39),skip='back')
                if k.lod<2:
                    ledger(k,w,22.28,.67,2.38)
                    ledger(k,w,26.91,.26,2.27)
                    with k.at(w/2):
                        k.box(STONE,(-3.12,3.12),(-2.44,.22),(6.3,6.67))
                        k.extrude(STONE,[(-3.11,6.51),(3.11,6.51),(0,8.1)],(-2.35,.12))
                        k.pediment(STONE,6.32,1.56,6.52,.21,.31,-2.38,2.58)
                        for s in SIDES:
                            k.box(STONE,(s*2.24-.49,s*2.24+.49),(-2.58,.11),(LOW,6.62),skip='bottom')
                        k.steps(DARK,7.6,4,y=-.12,z=1.83)
                    for j in range(5):
                        x = (j+.5)*w/5
                        with k.soot(.38):
                            k.box('timber',(x-2.64,x+2.64),(.04,.31),(15.48,16.99),skip='back')
                        if not k.lod:
                            with k.at(x):
                                doors(k,j==2)
                                for dx in (-1.7,0,1.7):
                                    for z in (7.61,8.54,9.63,12.89,13.87,14.67,17.89,18.71):
                                        k.box('paint',(dx-.65,dx+.65),(.217,.34),(z,z+.04),
                                              skip='back left right')
                                for z in (10.73,12.19,15.46,16.91):
                                    k.box(STONE,(-2.68,2.68),(-.21,.17),(z,z+.156),skip='back')
                    for z in np.arange(2.2,5.89,.62):
                        for j in range(1,5):
                            k.box(STONE,(j*w/5-2.35,j*w/5+2.35),(-.39,.13),(z,z+.5),skip='back')
                for z,h in [(5.9,.54),(20.32,2.12),(27.84,.85)]: ledger(k,w,z,h,2.16)
            else: wall(k,w,top=28.6)


def courts(k):
    for i,p in enumerate(COURTS):
        low = [0,0,15.7,1.2,.28][i]
        if i>1: k.floor('lead',p,z=low)
        for j,(a,b) in enumerate(zip(p,p[1:]+p[:1])):
            with k.on(b,a):
                w = math.dist(a,b)
                if i in (0,1):
                    openings = []
                    if j in (1,3) and not (i==1 and j==1):
                        x = w/2+(.65 if j==3 else -.65)
                        deep = 13.04 if i==0 and j==1 else .12
                        openings.append(Window(x,-3,6.6,18.05,head='round',reveal=deep,fill=None,frame=None))
                    if not k.lod:
                        for x in np.arange(2.19,w-1,3.92):
                            middle = abs(x-w/2)<5.4 and j in (1,3)
                            for z in (2.7,7.4,12.65,17.73,21.67,26.61,30.31):
                                if middle and z<16: continue
                                openings.append(opening(x,z,1.62,2 if z>20 else 2.94))
                    wall(k,w,openings,33.2,LOW)
                else:
                    wall(k,w,top=33.2,bottom=low-.16)
    if not k.lod:
        with k.at(-50.7,.48):
            for j in range(6):
                k.lathe('grass',[(6.77-.47*j,.15+.21*j),(6.77-.47*j,.39+.21*j),
                                 (0,.39+.21*j)],n=32)
            k.lathe(STONE,[(1.92,1.38),(1.92,1.85),(1.52,2.03),(0,2.03)],n=20)

    k.lathe(STONE,[(12.8,15.5),(12.8,22.34),(11.62,23.73),(0,23.73)],x=2.7,y=.15,n=8)
    k.lathe(STONE,[(10.1,LOW),(10.1,26.14),(9.11,28.82),(0,28.82)],x=84.1,y=.64,n=10)


def roofs(k):
    # Sloping pantiles, a shallow lead roof behind each ridge and five courts.
    p = [SW,SE,NE,NW]
    q = [(-106.5,32.9),(-106.5,-33.1),(106.7,-46.64),(106.7,46.53)]
    with k.soot(.118):
        k.grid(ROOF,[[(x,y,z) for x,y in path] for path,z in [(p,24.78),(q,35.1)]])
    k.grid(ROOF,[[(x,y,z) for x,y in q] for z in [35.1,33.2]])
    # Bend the river roof over the arcade.
    bow = [arc(a,36.05) for a in ARC]
    ridge = [q[0],q[1],q[2],q[3],(37,42.2),*bow,(-38,36.85)]
    k.floor('lead',ridge,COURTS,z=33.2)
    k.grid(ROOF,[[(x,y,z) for x,y in bow] for z in [38.4,33.2]])
    with k.soot(.118): k.grid(ROOF,[[(*arc(a,r),z) for a in ARC] for r,z in [(27.71,28.54),(36.05,38.4)]])
    for a,b,c,d in [(NW,WEST[1],(37,42.2),q[3]),(SOUTH[2],SW,q[0],(-38,36.85))]:
        with k.soot(.118): k.poly(ROOF,[(*a,24.78),(*b,24.78),(*c,35.1),(*d,35.1)])
    for a,b,c,d in [(WEST[2],WEST[3],bow[0],(37,42.2)),(SOUTH[0],SOUTH[1],(-38,36.85),bow[-1])]:
        with k.soot(.118): k.poly(ROOF,[(*a,28.58),(*b,28.58),(*c,38.4),(*d,38.4)])
    # Hips running into the high returns beside the two central pavilions.
    with k.soot(.118):
        for a,b,c,d in [(WEST[3],arc(71,27.71),bow[0],arc(71)),
                        (arc(-58,27.71),SOUTH[0],bow[-1],arc(-58))]:
            k.poly(ROOF,[(*a,28.6),(*b,28.6),(*c,38.4)])
            k.floor(STONE,[a,b,d],z=28.6)
        for i,(a,b,c) in enumerate([(WEST[1],WEST[2],(37,42.2)),
                                    (SOUTH[2],SOUTH[1],(-38,36.85))]):
            side = [(*a,28.6),(*b,28.6),(*c,38.4),(*c,35.1),(*a,24.78)]
            for j in (1,2,3):
                k.poly(ROOF,[side[0],side[j],side[j+1]][::-1 if i else 1])
        for a,b,z,h in [(q[3],(37,42.2),35.1,35.1),((37,42.2),bow[0],38.4,38.4),
                        (bow[-1],(-38,36.85),38.4,38.4),((-38,36.85),q[0],35.1,35.1)]:
            k.poly(ROOF,[(*a,z),(*b,h),(*b,33.2),(*a,33.2)])
    # Belvedere Road parapet runs back into the roof slope.
    k.floor(STONE,[*EAST[1:-1],(36,-44),(-36,-39)],z=28.57)
    for i,(a,b) in enumerate(zip(p,p[1:]+p[:1])):
        w = math.dist(a,b)
        with k.on(a,b):
            pos = (8.4,24, w-24,w-8.4) if i%2==0 else [12,34,46,69,111,146,164,185,204,215]
            if i==3: pos=[11,32.7,44,69,157,180,191.5,214]
            for j,x in enumerate(pos):
                h = 39.23 if j in (0,len(pos)-1) else 40.62
                k.box(STONE,(x-.94,x+.94),(4.08,6.06),(31,h),skip='bottom')
                if not k.lod:
                    k.box(STONE,(x-1.02,x+1.02),(4.0,6.14),(h-4.77,h-4.46),skip='bottom')
                    k.box(DARK,(x-.88,x+.88),(4.12,6.02),(h+.045,h+.31),skip='bottom')
                if k.lod<2:
                    k.box(STONE,(x-1.11,x+1.11),(3.91,6.23),(h-.54,h+.06))


def lantern(k):
    with k.at(1.77,21.32,0,yaw=6.5):
        if not k.lod:
            for a in range(0,360,45):
                with k.at(yaw=a):
                    k.tube(COPPER,[(0,-2.73,34.8),(0,-2.35,40.59)],.145,n=7)
                    k.tube(COPPER,[(0,-1.86,43.81),(0,-1.75,49.35)],.15,n=8)
            k.lathe(COPPER,[(2.06,43.17),(2.37,43.32),(2.37,43.61),(1.68,43.97)],n=20)
            k.lathe(COPPER,[(1.18,50.02),(1.62,50.23),(1.59,50.46),(1.21,50.53)],n=20)
            k.tube(COPPER,[(-.78,0,54.47),(.78,0,54.47)],.077,n=6)
        if k.lod==2:
            k.lathe(COPPER,[(2.78,32.65),(2.19,43.63),(1.38,49.64),(1.08,52.84),(0,55.2)],n=6)
            return
        n=k.pick(16,10,6)
        k.lathe(COPPER,[(2.83,32.8),(2.38,40.4),(2.64,40.48),(2.64,40.91),
                        (2.17,41.12),(2.17,43.6),(1.7,44),(0,44)],n=n)
        for a in range(0,360,45):
            with k.at(yaw=a):
                k.lathe(COPPER,[(.32,43.76),(.25,49.36)],y=-1.59,n=k.pick(8,5,3))
        k.lathe(COPPER,[(0,49.2),(2.1,49.2),(2.24,49.7),(1.36,50.38),
                        (1.14,52.33),(.43,53.03),(.14,53.32),(.21,54.65),(0,55.2)],n=n)


def build(k):
    with k.at(yaw=80.582):
        with k.label('embankment'): river(k)
        with k.label('terrace'): terrace(k)
        with k.label('Belvedere'): east(k)
        with k.label('ends'):
            with k.on(SW,SE): road_end(k,math.dist(SW,SE),True)
            with k.on(NE,NW): road_end(k,math.dist(NE,NW),False)
        with k.label('courts'): courts(k)
        with k.label('roofs'): roofs(k)
        with k.label('lantern'): lantern(k)
        if k.lod==0:
            for a in ARC[2:-1:3]:
                k.flood(*arc(a,15.25),6.35,(*arc(a),16.5),8400,28900,'#498bff')
            for x in (-104,-85,-66,-48,-34,34,48,66,85,104):
                y = 45.95+.064*x
                k.flood(x,y+18.5,2.26,(x,y-1,13.2),8400,44000,'#2c63ff')
            for x in (-20,0,20):
                k.flood(x,-51.14-.063*x,1.91,(x,-43-.063*x,10),3100,4300)
            k.flood(-117,.54,.72,(-111,.64,12),3050,3300)
            k.flood(1.8,32.68,29.77,(1.8,21,44.71),8400,34600,'#306aff')


export(site,build,'Original County Hall on the Thames, including the council chamber and the Westminster Bridge Road arch.')
