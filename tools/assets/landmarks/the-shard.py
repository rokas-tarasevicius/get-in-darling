"""The Shard with the London Bridge concourse and Guy's Tower, metres.

The Shard, 309.6 m architectural height. Level 68 at 224, open viewing
gallery on level 72 at 244. The top 66 m are ventilated steelwork and fins.
Station forecourt 11.25 OD, St Thomas Street 2.52-2.89 OD at main entrance.
The site datum 3.30 OD is the survey height at the forecourt approach. Plan 74 x 94 with
the two station-side shoulders to 70 and 74. Eight planes measured from
OSM parts w666124825-32, checked against the published floor plan for L11.
The DSM misses most of the glass (median return 22.6 OD within w31110737).
Guy's: axis -26.86 degrees, ward block 51.2 x 29, main roof 121 OD,
plant parapet 125 OD, service block 30.3 x 22.9 to 140, top of shaft
~149 above the street in the survey. The original 34-floor tower is 142.6 m.
"""
from lib import *

site=Site('the-shard','The Shard and Guy’s Tower',532905,180118,y=3.3,radius=165,
          replaces=['w31110737','w952004363','w1380025073'])
G,A,F,D='glass-curtain','aluminium','steel','iron-black'
BOTTOM=-8.35
HUB=np.array([-2.5,9.1])
# The long planes run past one another, with recessed winter gardens between.
# Anticlockwise from the western corner. No common apex.
FACES=[
    ((-36.8,-1.4),(-17.6,-13.0),235),
    ((-18.1,-13.2),(2.5,-26.1),309.6),
    ((2.5,-26.1),(19.3,-14.7),254),
    ((20.6,-13.3),(30.7,18.6),290),
    ((30.3,19.7),(13.8,34.4),308.4),
    ((14.3,35.1),(-5.3,46.6),252),
    ((-5.3,46.6),(-28.4,25.2),306.9),
    ((-26.8,22.4),(-36.2,0),260)]
BASE=np.array([a for a,b,h in FACES])
GALLERY=244.


def strut(k,mat,p,q,r):
    # Intermediate vertices on long members also sample light and dirt.
    n=1 if k.lod else ceil(np.linalg.norm(np.subtract(p,q))/17)
    k.tube(mat,np.linspace(p,q,n+1),r,n=4)


def plan(z):
    return HUB+(BASE-HUB)*(1-z/352)


def core(k):
    bottom,top=plan(11),plan(GALLERY)
    with k.shade(.57):
        k.grid(D,[[(x,y,z) for x,y in (HUB+(r-HUB)*s)] for z,r,s in
                              ((11,bottom,.94),(GALLERY,top,.88))],closed=True,angle=2,level=True)
    k.floor(F,HUB+(top-HUB)*.88,z=GALLERY)
    k.prism(D,HUB+(bottom-HUB)*.87,(BOTTOM,11.22))
    k.prism(F,bottom,(10.97,11.68),skip='')


def blade(k,i):
    a,b,peak=FACES[i]
    a,b=np.array(a),np.array(b)
    along=unit(b-a)
    out=np.array((along[1],-along[0]))
    def point(t,z,d=0):
        p=a+(b-a)*t
        return np.r_[HUB+(p-HUB)*(1-z/352)+along*((.5-t)*.49)+out*d,z]
    def panel(z,h,mat,d=0,back=False):
        corners=[point(0,z,d),point(1,z,d),point(1,h,d),point(0,h,d)]
        k.quad(mat,*(corners[::-1] if back else corners))
    with k.shade((.93,.99,.97,.96,.92,.98,.97,.89)[i]):
        panel(11.58,min(peak,GALLERY),G)
    if k.lod<2:
        # Vertical 1.5 m mullion grid. Terminate each at the raking perimeter
        # rather than squeezing all the bays into the top of the pyramid.
        edge=min(peak,GALLERY)
        span=np.linalg.norm(b-a)
        x0=(HUB-a)@along
        def width(z):return span*(1-z/352)-.49
        def xpos(z):return z*x0/352+.245
        def upright(x,z,d):return point((x-xpos(z))/width(z),z,d)
        for x in np.arange(.75,span,1.5 if not k.lod else 4.5):
            if x<=xpos(11.7) or x>=xpos(11.7)+width(11.7):continue
            stop=min(edge,352*(x-.245)/x0 if x0>0 else edge,
                     352*(span-.245-x)/(span-x0) if span>x0 else edge)
            if stop<12:continue
            strut(k,A,upright(x,11.65,.052),upright(x,stop,.052),.059 if not k.lod else .086)
        for t in (0,1):strut(k,A,point(t,11.51),point(t,edge),.152)
        # Floor edges: deep office floors, closer hotel rooms, apartments,
        # then the double-height observation gallery.
        levels=np.r_[np.linspace(11.69,108.35,25),np.linspace(112.3,176,20),
                     np.linspace(179.6,220.5,12),224,228.3,232.2,236.2,240.3]
        for z in levels:
            if z+.8>=edge:break
            with k.shade(.61 if z<107 or z>180 else .46):
                panel(z,z+.68,G,k.pick(.033,.066,.19))
            k.tube(F,[point(0,z+.07,.055),point(1,z+.07,.055)],.092,n=4)
            if not k.lod:panel(z+.68,z+.752,A,.052)
        for z in (104.2,108.4,175.9,223.8):
            panel(z,z+1.35,D,.15)
            if not k.lod:
                for j in range(6):panel(z+j*.23,z+j*.23+.074,F,.19)
    if k.lod==2:
        # Keep the same dark planted floors on the skyline.
        for z in (104.2,108.4,175.9,223.8):panel(z,z+1.35,D,.19)
        for z in np.arange(15.8,231,15.95):panel(z,z+.38,F,.21)
    if peak>GALLERY:
        # Spire: two exposed edges and steel supporting a partial glass skin.
        for t in (0,1):
            k.tube(A,[point(t,GALLERY-.8),point(t,peak)],k.pick(.137,.152,.18),n=4)
        # Split along the open notch. Only the lower bays have full-height glass.
        levels=list(np.arange(GALLERY,peak-.6,4.5))+[peak]
        for j,(z,h) in enumerate(zip(levels,levels[1:])):
            for u,v in ((0,.48),(.55,1)):
                if h>290 and (u>0)==(i in (4,6)):continue
                t=h-.38 if h<282 else h-.91
                corners=[point(u,z),point(v,z),point(v,t),point(u,t)]
                k.quad(G,*corners)
                k.quad(G,*[q-np.r_[out,0]*.148 for q in corners[::-1]])
            k.tube(F,[point(0,z),point(1,z)],.134,n=4)
            if z>250:
                # White linear lighting on the gallery edges above the offices.
                panel(z,z+.24 if z>273 else z+.1,'clock-face',.26)
            if k.lod<2:
                k.tube(A,[point(j%2,z,-.23),point(1-j%2,h,-.23)],.096,n=4)
        if peak>285:
            # Night wash reflected off the exposed decks at the crown.
            for z in np.arange(259.,peak-6,11):
                k.flood(*point(.5,z,2.5),point(.5,z+6),3380,8400)
        if k.lod<2:
            for t in (.24,.51,.76):
                k.tube(A,[point(t,GALLERY,-.11),point(t,peak,-.11)],.096,n=4)
            k.tube(A,[point(0,peak),point(1,peak-.52)],.125,n=4)


def spire(k):
    for z in np.arange(244,306,4.5):
        r=plan(z)
        r=HUB+(r-HUB)*.78
        k.prism(F,r,(z-.36,z-.1),skip='')
        if k.lod<2:
            # Bracing behind the open seams between blades. Leave the last
            # two storeys free so the tips stand against the sky.
            for i in (0,2,4,5):
                if z>297:continue
                u,v=r[i],r[(i+1)%8]
                q=HUB+(plan(z+4.5)-HUB)*.78
                a,b=q[i],q[(i+1)%8]
                k.tube(A,[(*u,z-.2),(*b,z+4.3)],.114,n=4)
                k.tube(F,[(*v,z-.2),(*a,z+4.3)],.092,n=4)
            if not k.lod:
                for i in range(8):
                    k.tube(A,[(*r[i],z-.12),(*r[(i+1)%8],z-.12)],.22,n=4)
    for i in (1,3,4,6):
        k.tube(F,[(*(HUB+(BASE[i]-HUB)*(1-h/352)*.69),h) for h in (243,303)],.22,n=4)


def shoulder(k,id,h):
    ring=site.outline(id)
    k.prism(D,ring,(BOTTOM,11.75))
    if k.lod<2:
        for j,w in k.edges(ring):
            if w>6: frontage(k,w,0,11.55,False)
    k.prism(G,ring,(11.71,h))
    if k.lod==2:return
    for j,w in k.edges(ring):
        for x in np.linspace(.15,w-.15,max(2,round(w/1.52))):
            k.box(A,(x-.057,x+.057),(-.16,.04),(11.71,h),skip='back')
        for z in np.linspace(11.74,h,round((h-11.74)/4)+1):
            k.box(F,(0,w),(-.21,.04),(z-.11,z+.11),skip='back')
            with k.shade(.63):k.plate(G,rect(w,.74,w/2,z-.81),y=-.095)
    k.prism(F,offset(ring,-.46),(h-.1,h+.38))


def wards(k):
    # Precast lips project beyond the ribbons of glazing on the ward block.
    r=rect(28.65,51.13,-1.675,-25.55)
    for j,w in k.edges(r):
        n=round(w/3.54)
        with k.piece() as storey:
            if k.lod==2:
                k.plate('glass-window',rect(w-.58,1.47,w*.5,.36),y=-.25)
            else:
                k.box('concrete',(-.35,w+.35),(-.65,.02),(2.38,3.98),skip='back')
                k.box(A,(-.49,w+.49),(-.81,.02),(2.22,2.47),skip='back')
                if k.lod==1:k.plate('glass-window',rect(w-.47,1.78,w*.5,.44),y=-.24)
                else:
                    for ix in k.bays(n,w/n):
                        k.window('concrete',Window(0,.43,w/n-.2,1.82,bars=(3,1),frame=F,bar=.059,reveal=.13),y=-.36)
                        k.box(A,(-w/n/2-.093,-w/n/2+.093),(-.44,.09),(.22,2.32),skip='back top bottom')
        k.stamp(storey,[(0,0,2+3.96*v) for v in range(29)])
        if k.lod<2:
            for z in (37.51,77.05,116.7):
                k.box('concrete',(-.66,w+.66),(-.99,.07),(z-1.7,z+.58),skip='back')
    # Plant canopies above the wards.
    k.box('concrete',(-16.37,13.11),(-25.91,26.03),(115.88,119.15),skip='bottom')
    k.box(F,(-10,7.3),(13.7,22.85),(118,123.91),skip='bottom')
    k.box('concrete',(-16.42,16.4),(-26.43,-6.85),(119.01,122.19),skip='bottom')
    if k.lod<2:
        for v in range(30):
            z=6.11+v*4.03
            k.box('concrete',(24.74,42.23),(-33.46,-9.34),(z,z+1.03),skip='left right')
        for x in (16.8,23.4,41.89):
            k.box(A,(x,x+.93),(-33.68,-9.26),(BOTTOM,136.86),skip='bottom')
        k.box('glass-shop',(15.53,43.05),(-34.02,-9.11),(109.8,118.54))
        for z in (109.64,114.23,118.56):
            k.box('concrete',(15.01,44.61),(-35.06,-8.69),(z,z+.71))
        for z in np.arange(137.,148.,2.37):
            k.box(F,(14.03,25.21),(-33.83,-9.23),(z,z+.46))
        for x in (17.25,23.89):
            k.lathe(F,[(.17,145.7),(.17,151.33),(0,152.37)],x=x,y=-12,n=5)


def guys(k):
    # The lift tower rises above both the ward block and the cantilevered
    # upper storeys of the service wing.
    with k.at(-39.2,-88.3,yaw=-26.86):
        wards(k)
        k.box('concrete',(-16,12.65),(-25.55,25.58),(BOTTOM,117.8),skip='bottom')
        k.box('concrete',(-15.9,15.98),(-25.53,-7.5),(22.4,121.67))
        k.box('concrete',(15.9,25),(-32.73,-9.92),(BOTTOM,142.6),skip='bottom')
        k.box(F,(24.9,41.78),(-32.82,-10.1),(BOTTOM,136.5),skip='bottom')
        k.box('concrete',(41.61,46.32),(-32.77,-10),(BOTTOM,132.32),skip='bottom')
        k.extrude(F,[(16,141),(16,149.24),(25,146.97),(25,141)],(-32.63,-10.02),skip='')
        k.box('concrete',(15.67,42.57),(-33.49,-9.18),(121.52,134.93))
        if k.lod<2:
            for j in range(6):
                k.box(A,(24.83,43.31),(-34.64,-8.28),(124+j*1.8,124.29+j*1.8))
            for j in range(3):
                k.box(F,(26.11+j*5.12,29.97+j*5.12),(-33.85,-8.93),(122.6,132.37))
        k.box('concrete',(12.05,16.14),(-25.34,-10.58),(BOTTOM,112.87),skip='bottom')


def frontage(k,w,z,top,entry):
    # Shop fronts behind the projecting outer face of the double skin.
    with k.at(z=z):
        h=top-z
        n=max(1,round(w/1.66))
        with k.shade(.86):k.plate(G,rect(w,h,0.5*w,0),y=-.16)
        k.box('stone-granite',(0,w),(-.33,.08),(BOTTOM-z,.064 if entry else .44),skip='back bottom')
        k.box(A,(0,w),(-.48,.01),(h-.56,h+.11),skip='back')
        if k.lod:return
        for x in np.linspace(.06,w-.06,n+1):
            k.box(F,(x-.07,x+.07),(-.4,.03),(3.09 if entry and abs(x-w*.5)<5 else .38,h-.31),skip='back top bottom')
        for v in np.arange(3.4,h-.56,2.45):
            k.box(A,(0,w),(-.38,.04),(v,v+.09),skip='back')
        for x in np.linspace(1.2,w-1.2,round(w/5.66)+1):
            if entry and abs(x-w*.5)<5: continue
            k.box(A,(x-.22,x+.22),(-.62,.03),(BOTTOM-z,h-.22),skip='back bottom top',bevel=.052)
        if not entry:return
        with k.at(x=w*.5):
            # Polished revolving doors with a shallow glazed entrance canopy.
            for x in (-3.24,0,3.24):
                with k.at(x,-.24):
                    k.lathe(F,[(1.48,.04),(1.48,.18),(1.41,.2)],n=28,arc=(180,360))
                    k.lathe(F,[(1.47,2.88),(1.53,2.93),(1.53,3.29),(0,3.29)],n=28)
                    for a in (180,307):
                        k.lathe('glass-shop',[(1.43,.15),(1.43,2.95)],n=6,arc=(a,a+53))
                    for a in (181,207,233,307,333,359):
                        k.lathe(A,[(.068,.13),(.068,2.92)],x=1.44*cos(radians(a)),y=1.44*sin(radians(a)),n=6)
                    k.box(F,(-1.37,1.37),(-.52,-.44),(1.03,1.12))
                    k.box(F,(-.068,.068),(-1.41,-.03),(.15,2.91))
                    k.lathe(F,[(.12,.17),(.12,2.94)],y=-1.34,n=8)
            k.box(A,(-6.93,6.93),(-3.65,.41),(3.39,3.6))
            k.box(F,(-6.89,6.89),(-3.62,-.55),(3.32,3.41))
            for x in np.linspace(-6.68,6.68,8):
                k.box(F,(x-.092,x+.092),(-3.8,.05),(3.27,3.52))
                k.tube(A,[(x,-3.54,3.54),(x,-.22,min(h,5.38))],.041,n=6)
            for x in (-5.47,5.47):
                k.lathe(A,[(.15,BOTTOM-z),(.15,3.41)],x=x,y=-2.61,n=10)
            k.box(F,(-6.86,6.86),(-3.67,-3.49),(3.54,3.72))
            k.text(A,'THE SHARD' if z<5 else 'THE SHARD OFFICES',0,3.68,.554,y=-3.66,proud=.094)
            for x in (-4.92,-1.61,1.61,4.92):
                k.lathe(F,[(.122,2.9),(.122,3.42)],x=x,y=-1.47,n=12)
                k.lathe('clock-face',[(0,2.89),(.108,2.89),(.108,2.94)],x=x,y=-1.47,n=10)
            if z<5:
                # Five risers at the pavement. The threshold is 3.17 m OD.
                k.steps('stone-granite',13.65,5,y=-4.32,z=.071,rise=.144,going=.315)
                for x in (-6.78,6.78):
                    k.box('stone-granite',(x-.19,x+.19),(-5.97,-4.26),(BOTTOM,.169))
                    k.tube(F,[(x,-5.76,-.53),(x,-5.76,.51),(x,-4.18,1.037),(x,-3.21,1.037),(x,-3.21,.07)],.054,n=8)
            for x in (-4.62,0,4.62):
                k.flood(x,-3.41,3.21,(x,-2,.09),3680,490)
            k.box('stone-granite',(-6.85,6.85),(-4.33,.02),(BOTTOM-z,.07))
            for x in np.linspace(-6.34,6.34,8):
                k.lathe(F,[(.151,.036),(.14,1.02),(.135,1.06),(0,1.08)],x=x,y=-4.01,n=10)
                k.lathe(A,[(.148,.91),(.148,1.)],x=x,y=-4.01,n=10)


def atrium(k):
    # Joiner Street is one level below the raised station forecourt.
    r=HUB+(plan(11)-HUB)*.89
    if k.lod==2:
        k.prism(G,r,(BOTTOM,11.12))
        return
    for j,w in k.edges(r):
        if j in (2,3,4):continue
        z=7.95 if j in (5,6) else (-.2 if j==1 else .12)
        if j in (5,6):
            k.box('stone-granite',(0,w),(-.14,1),(BOTTOM,z),skip='back bottom')
            k.box('paving',(0,w),(-5.04,1.31),(z-.62,z-.07))
        frontage(k,w,z,11.48,j in (1,5))
    if k.lod:return
    for j,w in k.edges(plan(11.1)):
        for x in np.linspace(1.8,w-1.8,round(w/6)):
            if j in (1,5) and abs(x-w*.5)<6:continue
            k.lathe(A,[(.38,BOTTOM),(.38,10.38),(.57,11.12)],x=x,y=.48,n=12)
            k.lathe(F,[(.45,BOTTOM),(.45,.37),(.37,.76)],x=x,y=.48,n=12)


def concourse(k):
    # The raised pedestrian apron runs out to the bus station, above
    # Joiner Street. Limit it to the mapped pedestrian area at this end.
    apron=[(-19.5,36.9),(-9,38.75),(12.58,31.54),(29.8,53.9),(16.4,72.3),
           (3.1,76.7),(-4.3,65.3),(-18.6,47.5),(-23.7,40.6)]
    k.prism('paving',apron,(7.08,7.94),skip='')
    for x,y in ((-15,44),(-6,50),(4,60),(18,55),(7,39),(5,70)):
        k.lathe('concrete',[(.61,BOTTOM),(.61,6.22),(1.37,7.25)],n=k.pick(12,8,4),x=x,y=y)
    if not k.lod:
        k.railing(A,[(-23.42,40.59),(-18.3,47.39),(-4,65.21),(3.31,76.54)],7.9,1.1,closed=False)
    # Join the two collinear map segments to keep the station entrance
    # and its canopy on the long face fronting the bus station.
    r=np.array([q for q in site.outline('w1380025073') if np.linalg.norm(q-[19.6,42.5])>.3])
    k.prism('concrete',r,(BOTTOM,7.94))
    k.prism(G,r,(7.91,16.74))
    k.prism(A,offset(r,.96),(16.67,17.41),skip='')
    if k.lod==2:return
    for i,w in k.edges(r):
        k.box(A,(-.28,w+.28),(-1.06,.1),(15.67,16.73),skip='back')
        k.box(F,(0,w),(-.91,.19),(7.91,8.13),skip='back')
        if k.lod:continue
        for x in np.linspace(.21,w-.21,round(w/2.03)+1):
            k.box(F,(x-.091,x+.091),(-.54,.04),(7.83,15.97),skip='back top bottom')
        for z in (11.12,13.55,15.53):
            k.box(A,(0,w),(-.35,.04),(z,z+.12),skip='back')
        if w<18 or w>25 or r[i,1]<46:continue
        k.box(A,(0,w),(-3.62,.12),(12.47,12.73))
        columns=np.linspace(.81,w-.81,7)
        for x in columns:
            k.box('concrete',(x-.32,x+.32),(-2.23,-1.55),(BOTTOM,12.43),skip='bottom',bevel=.093)
            k.box('concrete',(x-.76,x+.76),(-3.13,-.92),(11.59,12.56),bevel=.15)
            k.box(F,(x-.16,x+.16),(-3.77,.22),(12.15,12.5))
        for x in np.arange(.23,w-.05,.36):
            k.box('timber',(x-.092,x+.092),(-3.58,-.06),(12.34,12.55),skip='top')
        k.box(D,(w*.5-6.85,w*.5+6.85),(-3.78,-3.48),(12.58,13.76))
        k.text('clock-face','London Bridge',w*.5,12.86,.66,y=-3.78)
        for x in (columns[:-1]+columns[1:])/2:
            k.box(A,(x-1.37,x+1.37),(-.78,-.28),(7.92,11.32))
            for j in (-1,1):
                u=x+j*.643
                k.box('glass-shop',(u-.59,u+.59),(-.86,-.71),(8.05,11.18))
                k.box(F,(u-.59,u+.59),(-.97,-.76),(9,9.13))
            k.box('clock-face',(x-.33,x+.33),(-2.84,-2.44),(12.19,12.51))
        k.flood(.5*w,-4.46,12.13,(.5*w,-.86,8.02),4280,1580)
    if not k.lod:
        # Translucent rooflights and single-span trusses along the station axis.
        with k.on((26.3,-19.8),(61.4,23.1)):
            for y in np.arange(2.62,12.9,3.86):
                k.box(G,(1,53.4),(y-1.57,y+1.57),(17.29,17.59))
                for x in np.arange(1,53.4,1.63):
                    k.box(F,(x-.049,x+.049),(y-1.59,y+1.59),(17.51,17.67),skip='bottom')



def build(k):
    with k.label('gallery'):
        core(k)
        spire(k)
    with k.label('shards'):
        for i in range(8):blade(k,i)
    with k.label('podium'):
        for i,h in ((689,74),(690,70)):shoulder(k,'w665171'+str(i),h)
        concourse(k)
    with k.label('entrances'):atrium(k)
    with k.label('hospital'):guys(k)


export(site,build,'The 309.6 m tip and the upper viewing gallery at 244 m are measured from St Thomas Street. '
       '[exempt laser: The laser misses most of the glass. Half the returns inside the Shard are below 23 m OD. '
       'Use the published height and eight mapped glass planes.]')
