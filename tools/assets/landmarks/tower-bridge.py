"""Tower Bridge, post-restoration blue, white and red paint scheme.

200 ft (60.96 m) clear water, flanked by two 270 ft (82.3 m) suspended spans.
Towers 65 m and high walks 42 m above high water. Check dimensions in OSGB
metres against the 1 m DSM and map, using the centres of the two cutwaters:
    origin E533673 N180265, axis N21.5E, towers at +/-41.3, piers 56.8 x 21.2
    shafts 20 x 10.4, corner turrets 2.7 dia, walks 4.1 wide on 14.7 centres
    walks 45.8-50.9 OD, parapet 53.8, gables 60.8, spires 65.7, ridge 68.4,
    gilded crest ~71 OD. Gatehouse ridges 33 north and 32 south.
Vertical divisions scaled from the west elevation and road arch photographs
(Wikimedia Commons, Tower Bridge London Feb 2006 and Tower Bridge längs).
August 2026 northbound road views (Mapillary, credited in the asset
register): pale blue guard fence about a metre high along the kerb.
All heights below in metres OD. Chainage x increases from the central joint
towards either bank, y runs across the road. In the tower frames y is landward.
"""
from lib import *

site = Site('tower-bridge', 'Tower Bridge', 533673, 180265, radius=175, replaces=[
    'w378541210', 'w367652787', 'w367652791', 'w934173812', 'w367654912', 'w934173814'])
STONE, DRESS, BASE, PAINT = 'stone-granite', 'stone-portland', 'stone-dark', 'iron-painted'
BLUE, WHITE, RED, NAVY = '#128bb9', '#e6e7df', '#c12b32', '#174164'
BOTH = (-1, 1)
TOWER, HINGE = 41.3, 30.5
# Cross sections of the baked sim.blt deckv road triangles. Interpolate through
# the two missing spans (36.2 to 46.5, behind each arch). The wearing course
# stays just below the map material so its own markings and kerbs still show.
LEVELS = {
    1: [(0,13.56),(5,13.55),(10,13.52),(20,13.43),(30.5,13.35),(35,13.30),
        (50,12.80),(55,12.85),(65,12.78),(90,12.38),(115,11.95),(135,11.67),(145,11.54),(155,11.20)],
    -1: [(0,13.56),(5,13.54),(10,13.49),(20,13.37),(30.5,13.24),(35,13.19),
         (50,12.86),(55,12.79),(65,12.61),(100,11.70),(135,10.76),(145,10.44),(150,10.24),(155,9.70)]
}


def level(s, x):
    return float(np.interp(x, *zip(*LEVELS[s])))


def edges(s, x):
    # The mapped deck swings 1.8 m east approaching the south bank.
    if s > 0:
        return (-9.19 + .001*x, 9.39 + .004*x) if x < 41.4 else (-9.15 - .0025*(x-41.4), 9.55 - .0016*(x-41.4))
    return -9.39 + .0046*min(41.6,x) + .019*max(0,x-41.6), 9.19 + .001*min(41.6,x) + .019*max(0,x-41.6)


def lintel(k, material, half, depth, spring, rise, top):
    curve, _ = head_curve(2*half, 'round', rise, k.pick(14, 7, 3))
    # Leave the jambs to the piers either side.
    ring = [(-half, top), (half, top)] + [(x, spring+z) for x,z in curve]
    k.extrude(material, ring, (-depth, depth), skip='')


def roof(k, z, w, d, h, ridge, flat, material='slate'):
    rings = [[(x,y,b) for x,y in rect(a,t,0,-t/2)] for a,t,b in ((w,d,z),(ridge,flat,z+h))]
    k.loft(material, rings, angle=20)


# The ashlar is grey Cornish granite, with bright Portland dressings. Layers
# run through the round shafts, interrupted by the two high walks.
COURSES = (24.45, 26.25, 31.55, 33.85, 40.1, 42.1, 51.9)


def turret(k):
    n = k.pick(16,8,5)
    k.lathe(STONE,[(1.5,12.45),(1.5,14.3),(1.38,14.6),(1.38,52.3)] if k.lod!=2 else [(1.38,12.45),(1.38,52.3)],n=n)
    k.lathe(DRESS,[(1.38,51.9),(1.56,52.55),(1.56,57.85)],n=min(n,8),angle=25)
    if k.lod==2:
        k.lathe('slate',[(1.62,57.8),(0,65.7)],n=n,angle=18)
        return
    k.lathe('slate',[(1.54,57.73),(1.73,58.27),(.14,63.98),(0,64.15)],n=8,angle=18)
    k.lathe(DRESS,[(.13,63.8),(.12,65.34),(0,65.74)],n=6)
    if k.lod: return
    k.lathe(DRESS,[(1.55,57.08),(1.7,57.45),(1.7,57.63),(1.54,57.71)],n=8)
    k.lathe(STONE,[(1.49,13.86),(1.68,14.02),(1.68,14.26),(1.39,14.56)],n=n)
    for z in COURSES:
        k.lathe(STONE,[(1.37,z-.12),(1.56,z+.07),(1.56,z+.28),(1.37,z+.45)],n=n)
    for a in range(0,360,45):
        with k.at(yaw=a):
            k.tube('lead',[(0,-1.71,58.2),(0,-.15,63.98)],.05,n=4,caps=False)
            with k.soot(.68): k.plate(DRESS,arch(.61,3.35,'pointed',.57,3,z=53.13,cusps=1),y=-1.456)
            k.trim(DRESS,arch(.65,3.4,'pointed',.6,3,z=53.1),[(0,0),(.07,.1),(.11,0)],y=-1.44,closed=True)
    k.box(DRESS,(-.53,.53),(-.11,.11),(64.68,64.92))
    k.ball('gilt',.21,z=65.64,n=6)


def lights(k, x, z, width, height, count, head='flat', rise=0):
    """One mullioned opening, cut into its wall at street level. At distance
    put the dark glass on the face and retain the light divider strokes."""
    if k.lod:
        with k.shade(.44): k.plate(STONE,rect(width,height,x,z),y=-k.air)
        if k.lod==1:
            for j in range(1,count):
                k.plate(DRESS,rect(.16,height,x+width*(j/count-.5),z),y=-.12)
        return []
    r = arch(width,height,head,rise,6,x,z)
    k.trim(DRESS,r,[(0,-.08),(0,.085),(.13,.15),(.18,.08),(.2,0)],closed=True)
    k.box(DRESS,(x-width/2-.26,x+width/2+.26),(-.25,.04),(z-.19,z+.015),bevel=.04,skip='back')
    xs = [x+width*(j/count-.5) for j in range(1,count)]
    for u in xs:
        h = height-rise+rise*sqrt(max(0,1-(2*(u-x)/width)**2))
        k.box(DRESS,(u-.086,u+.086),(-.106,.29),(z,z+h),skip='bottom top')
    transom = z+height*.55
    k.box(DRESS,(x-width/2,x+width/2),(-.073,.26),(transom-.071,transom+.071),skip='left right')
    if height>2:
        for j in range(count):
            w = width/count
            u = x+(j-(count-1)*.5)*w
            h = height-rise+rise*sqrt(max(0,1-(2*(u-x)/width)**2))
            c,_ = head_curve(w-.095,'pointed',min(w*.66,.69),2,1)
            k.trim(DRESS,[(u+d,z+h-min(w*.66,.69)+v) for d,v in c],[(-.036,-.19),(0,.043),(.07,.075),(.1,-.15)],caps=False)
    return [Window(x,z,width,height,head,rise,reveal=.32,bars=(count*2,4),frame='iron-black',bar=.037)]


def shelf(k,x,z,w,depth,n):
    """Corbel table below a projecting oriel."""
    with k.at(x,0,z):
        k.box(DRESS,(-w/2,w/2),(-depth,.08),(-.28,0),skip='back')
        if k.lod: return
        for dx in np.linspace(.32-w/2,w/2-.32,n):
            with k.at(dx,0,0,90):
                k.extrude(DRESS,[(0,-1.43),(-.19,-1.23),(-depth*.68,-.76),(-depth,-.65),(-depth,-.27),(0,-.27)],(-.15,.15),skip='')
                k.box(STONE,(-depth-.08,.01),(-.22,.22),(-.5,-.36))


def face(k,side):
    w = 10.4 if side else 20
    holes = []
    if side:
        for z,h in ((26.85,3.38),(34.45,3.26),(46.72,4.25)):
            holes += lights(k,0,z,4.85,h,4)
        if not k.lod:
            shelf(k,0,46.42,5.76,.83,6)
            shelf(k,0,39.83,5.66,.53,8)
    else:
        for x in (-4.02,0,4.02):
            holes += lights(k,x,26.9,4.66 if not x else 2.5,3.82 if not x else 3.35,4 if not x else 3)
            holes += lights(k,x*1.19,34.58,5.48 if not x else 2.18,5.02 if not x else 3.27,
                            5 if not x else 2,'round' if not x else 'flat',1.66 if not x else 0)
            holes += lights(k,x*.91,46.93,2.98,3.88,2)
        if k.lod<2:
            shelf(k,0,33.77,5.51,1.09,5)
            shelf(k,0,46.43,11.37,.83,7)
        if not k.lod:
            with k.tint(NAVY):
                k.railing(PAINT,[(-2.58,0),(-2.58,-.94),(2.58,-.94),(2.58,0)],33.76,.94,spacing=.18,spikes=False)
    k.wall(STONE,rect(w,28.6,0,24.05),holes)
    if k.lod==2: return
    for z in COURSES if not k.lod else (24.45,33.85,42.1,51.9):
        k.sweep(STONE,[(-w/2,0),(w/2,0)],[(0,0),(.21,.09),(.21,.29),(0,.42)],z,closed=False)
    if not k.lod:
        for j in BOTH:
            for i in range(2):
                u = j*(w/2-1.03-i*.74)
                with k.soot(.58): k.plate(STONE,arch(.54,3.97,'pointed',1.2,3,u,35.94),y=-.02)
        for z in (26.31,42.16,52.04):
            k.box(DRESS,(-w/2,w/2),(-.228,-.05),(z+.055,z+.142),skip='back')


def side_door(k):
    holes = lights(k,0,17.29,3.16,5.68,3)
    for i in BOTH:
        for z in (17.29,20.83):
            holes += lights(k,i*2.36,z,1.0,2.03,1)
    if not k.lod:
        door = Window(0,12.96,2.41,3.78,'round',1.08,reveal=.46,fill='timber',frame=None,surround=.24,proud=.14)
        holes.append(door)
        k.trim(DRESS,arch(2.95,4.06,'round',1.35,8,z=12.96)[1:]+[(-1.475,12.96)],[(0,0),(.07,.26),(.22,.25),(.42,0)])
        for u in (-.58,.58):
            k.plate('glass-window',rect(.83,1.71,u,13.78),y=.433,win=-801)
    k.wall(STONE,rect(10.4,11.6,0,12.45),holes)


def gable(k):
    outline = [(-2.63,52.4),(2.63,52.4),(2.63,57.8),(0,61.51),(-2.63,57.8)]
    if k.lod==2:
        k.extrude(DRESS,outline,(0,3.58),skip='')
        return
    holes = []
    for x in (-1.03,1.03):
        holes += lights(k,x,53.54,1.55,4.45,2,'pointed',1.13)
    k.wall(DRESS,outline,holes)
    k.extrude(DRESS,outline,(0,5.04),skip='front')
    k.trim(DRESS,outline[2:],[(0,0),(0,.22),(.18,.25),(.31,-.04)])
    if not k.lod:
        for x,z,r in ((0,59.4,.41),(-.59,58.72,.28),(.59,58.72,.28)):
            k.plate(STONE,circle(r,8,x,z),y=-.03)
            k.trim(DRESS,circle(r,8,x,z),[(0,.02),(.07,.14),(.12,0)],closed=True)
        for i in BOTH:
            k.lathe(DRESS,[(.18,52.4),(.19,57.81),(.23,58),(0,59.62)],x=i*2.57,n=5)


def portal(k):
    with k.label('road arches'):
        if k.lod==2: return
        arc = arch(10.8,8.92,'round',4.25,k.pick(14,7,3),z=12.93)
        path = arc[1:]+arc[:1]
        # Deep blue parallel cast ribs are visible all the way through.
        profile = [(-.23,0),(-.23,.12),(.06,.12),(.06,-.12),(-.23,-.12),(-.23,0)]
        with k.piece() as rib, k.tint(BLUE):
            k.trim(PAINT,path,profile,caps=False)
        k.stamp(rib,[(0,y) for y in np.linspace(-4.45,4.45,8 if not k.lod else 4)])
        for i in BOTH:
            with k.at(yaw=90*i):
                with k.tint(NAVY):
                    k.box(PAINT,(-5.2,5.2),(-5.38,-5.02),(12.89,14.06))
                    k.box(PAINT,(-5.2,5.2),(-5.33,-5.21),(15.96,16.17))
                if not k.lod:
                    with k.tint('#2385aa'):
                        k.box(PAINT,(-5.19,5.19),(-5.364,-5.26),(13.82,17.43),skip='front bottom')
                    with k.tint('#339bc3'):
                        for x in np.linspace(-4.45,4.45,8):
                            k.box(PAINT,(x-.137,x+.137),(-5.24,-5.08),(13.29,16.92),skip='front bottom')
                            k.box(PAINT,(x-.201,x+.201),(-5.24,-5.01),(16.76,17.08),skip='front')
                        for z in (13.55,16.9):
                            k.box(PAINT,(-5.2,5.2),(-5.27,-5.11),(z,z+.19),skip='front')
                    for z in (14.1,15.8):
                        with k.tint(BLUE): k.box(PAINT,(-5.2,5.2),(-5.24,-5.07),(z,z+.14))
            with k.at(0,-i*5.2,yaw=0 if i==1 else 180):
                k.trim(STONE,path,[(0,0),(.12,.22),(.37,.25),(.68,0)],caps=False)
                if k.lod: continue
                k.trim(DRESS,path,[(.37,.2),(.48,.29),(.53,.29),(.6,.04)],caps=False)
                k.trim(STONE,path,[(.68,0),(.77,.13),(.87,.11),(.96,0)],caps=False)
                shelf(k,0,24.33,15.65,.61,19)
                for j in BOTH:
                    with k.at(6.79*j):
                        k.box(STONE,(-.73,.73),(-.57,.05),(12.69,14.18),bevel=.055,skip='back')
                        k.box(DRESS,(-.81,.81),(-.61,.03),(14.17,14.36),bevel=.036,skip='back')
                        # Projecting blue Gothic housings over the portals.
                        with k.tint(BLUE):
                            k.extrude(PAINT,[(-.63,21.54),(.63,21.54),(.63,23.13),(0,24.13),(-.63,23.13)],(-1.15,.08),bevel=.045)
                            for u in (-.51,0,.51):
                                k.box(PAINT,(u-.05,u+.05),(-1.06,.05),(21.08,21.6))
                        with k.tint(NAVY): k.plate(PAINT,arch(.94,1.98,'pointed',.76,3,z=21.72,cusps=1),y=-1.18)
                        k.lathe('iron-black',[(.24,16.7),(.29,16.82),(.3,17.43),(0,17.82)],y=-.27,n=6)
                        k.lathe('clock-face',[(.255,16.82),(.32,17.37)],y=-.27,n=6)
                for j in range(-6,7):
                    with k.at(x=j*.96,z=25.52):
                        k.trim(DRESS,circle(.46,4),[(-.085,.019),(-.035,.13),(.06,.018)],closed=True)
                        k.plate(STONE,circle(.21,8),y=-.055)
                        k.plate(DRESS,circle(.105,4),y=-.122)


def cabin(k):
    with k.label('watch houses'):
        plan = [(-2.36,-2.31),(1.14,-2.31),(2.3,-1.34),(2.3,1.44),(1.31,2.25),(-2.36,2.25)]
        k.prism(STONE,plan,(12.36,14.47))
        k.prism('glass-curtain',offset(plan,-.09),(14.45,16.47))
        k.prism('lead',offset(plan,.34),(16.42,16.77),skip='')
        with k.tint(NAVY):
            k.sweep(PAINT,plan,[(0,0),(.15,.05),(.15,.2),(-.12,.2)],14.38)
            if not k.lod:
                with k.piece() as post: k.box(PAINT,(-.067,.067),(-.11,.16),(14.44,16.47),skip='bottom top')
                k.stamp(post,k.along(plan,1.03,ends=True))
                k.sweep(PAINT,plan,[(-.17,0),(.04,0),(.04,.096),(-.17,.096)],15.95)
                k.lathe(PAINT,[(.064,16.6),(.045,21.38),(0,21.45)],n=6)


def tower(k):
    portal(k)
    with k.label('tower'):
        lintel(k,STONE,5.4,5.2,17.6,4.25,24.05)
        for i in BOTH:
            k.box(STONE,(i*7.7-2.3,i*7.7+2.3),(-5.2,5.2),(12.45,24.05),skip=('right' if i>0 else 'left'))
            with k.at(i*10,yaw=i*90): side_door(k)
        k.floor(STONE,rect(20,10.4,0,-5.2),z=52.65)
        with k.piece() as spire: turret(k)
        k.stamp(spire,[(x*9.62,y*5.06) for x in BOTH for y in BOTH])
    with k.label('bays'):
        for side in (False,True):
            with k.piece() as bays: face(k,side)
            d = 10 if side else 5.2
            k.stamp(bays,[(d,0,0,90),(-d,0,0,270)] if side else [(0,-d),(0,d,0,180)])
    with k.label('roofs'):
        roof(k,52.53,19.59,10.3,15.83,4.21,1.4)
        k.box('lead',(-2.33,2.33),(-.94,.94),(68.21,68.74))
        with k.piece() as dormer: gable(k)
        k.stamp(dormer,[(0,-5.43),(0,5.43,0,180),(10.23,0,0,90),(-10.23,0,0,270)])
        if k.lod<2:
            k.sweep(DRESS,rect(20,10.4,0,-5.2),[(0,0),(.18,.25),(.18,.88),(-.34,.88),(-.34,0)],52.34)
            for x in (-1,1):
                for j in range(4):
                    for y in BOTH:
                        k.box(DRESS,(x*(3.3+1.33*j)-.37,x*(3.3+1.33*j)+.37),(y*5-.29,y*5+.29),(53.2,53.94),skip='bottom')
        with k.shade(.94):
            for i in (0,) if k.lod==2 else (0,-1,1):
                k.lathe('gilt',[(.105,68.7),(.125,70.95-abs(i)),(0,71.25-abs(i))],x=i*1.88,n=5)
            if not k.lod:
                for j in range(6):
                    x = -1.89+j*.63
                    for i in BOTH:
                        k.tube('gilt',[(x,0,69.16+.46*i),(x+.63,0,69.16-.46*i)],.066,n=5)
                    k.ball('gilt',.14,x=x+.32,z=69.79,n=6)


def pier(k):
    with k.label('cutwaters'):
        # The narrow beaks flatten out into the tide-stained plinth. Above the
        # break the round ends stop short, leaving a sloping granite glacis.
        def outline(reach):
            q = [(14.8+reach*cos(t),10.6*sin(t)) for t in np.linspace(-pi/2,pi/2,k.pick(15,9,5))]
            return q+[(-x,-y) for x,y in q]
        ring = outline(7.1)
        if k.lod==2:
            k.grid(STONE,[[(x,y,z) for x,y in outline(r)] for z,r in ((-2.6,13.6),(6.3,13.6),(10.8,7.1),(12.54,7.1))],closed=True)
            k.floor(STONE,ring,z=12.54)
        else:
            k.prism(STONE,ring,(-2.6,12.54))
            k.moulding(DRESS,ring,11.91,.6,.25,'coping')
            k.prism(BASE,offset(outline(13.6),.23),(-2.7,4.6),bevel=.14)
            k.grid(STONE,[[(x,y,z) for x,y in outline(r)] for z,r in ((4.45,13.6),(6.3,13.6),(10.8,6.9))],closed=True,level=True)
            k.sweep(BASE,ring,[(0,0),(.09,.04),(.09,.23),(0,.27)],11.54)
            for i in BOTH:
                with k.at(yaw=0 if i>0 else 180):
                    k.prism('paving',[(9.77,-10.6),*ring[:len(ring)//2],(9.77,10.6)],(12.46,13.13))
                    with k.tint(NAVY):
                        k.railing(PAINT,[(9.1,-10.6),*ring[:len(ring)//2],(9.1,10.6)],13.1,1.02,spacing=.31,bar=.033,spikes=False)


def gate(k,s):
    # Anchorage buildings span the approaches, with a much flatter arch
    # than the main towers. The taller southern abutment sits over Shad Thames.
    with k.label('anchorage'):
        z = level(s,139)
        for i in BOTH:
            k.box(STONE,(i*9.25-2.45,i*9.25+2.45),(-3.85,3.85),(-3,z+14.8))
        lintel(k,STONE,6.8,3.85,z+5.9,4.1,z+14.8)
        roof(k,z+14.7,21,7.5,6.6,15.5,.6)
        k.extrude(DRESS,[(-1.7,z+14),(1.7,z+14),(1.7,z+17),(0,z+19.5),(-1.7,z+17)],(-4,4),skip='')
        for i in BOTH:
            k.lathe(STONE,[(2.32,z+8),(2.32,z+16.1),(2.62,z+16.7),(0,z+16.7)],x=i*9.94,n=k.pick(8,6,4))
            if k.lod==2: continue
            with k.at(x=i*9.94):
                k.lathe(DRESS,[(2.42,z+14.05),(2.42,z+14.4),(2.16,z+14.71)],n=8)
                if not k.lod:
                    for a in range(0,360,45):
                        with k.at(y=-2.12*cos(radians(a)),x=2.12*sin(radians(a)),yaw=a):
                            k.box(DRESS,(-.51,.51),(-.29,.42),(z+16.64,z+17.39))
                            k.plate(STONE,arch(.44,1.4,'pointed',.54,3,z=z+14.78),y=-.041)
            with k.at(yaw=0 if i==1 else 180), k.at(y=-3.85):
                path = arch(13.6,10,'round',4.1,k.pick(16,6,2),z=z)
                k.trim(DRESS,path[1:]+path[:1],[(0,0),(.1,.36),(.46,.4),(.63,0)])
                k.box(DRESS,(-11.83,11.83),(-.31,.06),(z+13.31,z+13.78))
                for j in BOTH:
                    k.box(STONE,(j*9.74-1.07,j*9.74+1.07),(-.45,.2),(z-.19,z+13.35))
                if k.lod: continue
                for j in range(-8,9):
                    k.box(STONE,(j*1.31-.41,j*1.31+.41),(-.11,.54),(z+14.74,z+15.43),skip='bottom')
                for j in (-6,-4,0,4,6):
                    win = arch(.84,1.85,'pointed',.75,5,j,z+(15.6 if j==0 else 11.2))
                    k.trim(DRESS,win,[(0,0),(0,.24),(.14,.29),(.25,0)],closed=True)
                    k.plate('glass-window',win,y=-.19,win=-751)
                for j in BOTH:
                    k.box(STONE,(j*6.49-.37,j*6.49+.37),(.78,1.63),(z+16.1,z+20.01))
                    k.box(DRESS,(j*6.49-.49,j*6.49+.49),(.65,1.75),(z+19.71,z+20.14))
                    k.lathe('lead',[(.27,z+20.14),(.27,z+20.65),(0,z+20.65)],x=6.49*j,y=1.15,n=8)
        if not k.lod:
            with k.at(z=z):
                for j in BOTH:
                    # Perspective from the wharf exposes the whole return wall.
                    with k.at(x=11.7*j,yaw=90*j):
                        k.box(STONE,(-4.11,4.11),(-.33,.4),(-8,1.4),bevel=.1)
                        k.box(DRESS,(-4.24,4.24),(-.51,.69),(1.24,1.62))
                        for x in (-3.32,-2.26,2.26,3.32):
                            for h in (3.36,9.83):
                                ring = rect(.58,1.79,x,h)
                                k.plate('glass-window',ring,y=-.04,win=-715)
                                k.trim(DRESS,ring,[(0,0),(.08,.18),(.16,0)],closed=True)


def shields(k,x):
    # White shields with a scarlet cross at the quarters. At midspan a
    # taller gilded frame, crown and supporters stand above the roof line.
    with k.at(x,-2.31,49.06):
        with k.tint(WHITE):
            k.extrude(PAINT,[(-.73,.98),(-.73,-.42),(0,-1.2),(.73,-.42),(.73,.98)],(-.12,.02))
        with k.tint(RED):
            k.plate(PAINT,rect(.23,2.06,0,-1.09),y=-.16)
            k.plate(PAINT,rect(1.45,.24,0,.06),y=-.16)
        if x: return
        with k.shade(.92):
            k.trim('gilt',circle(1.32,16),[(0,0),(.09,.25),(.25,0)],closed=True)
            for i in BOTH:
                k.tube('gilt',[(i*1.81,0,-1.47),(i*1.56,-.31,-.73),(i*1.68,-.32,.04),(i*1.41,-.24,.85)],.21,n=6)
                k.ball('gilt',.32,x=i*1.49,y=-.28,z=1.03,n=8)
                k.tube('gilt',[(i*1.14,-.25,.85),(i*1.88,-.16,1.54)],.109,n=4)
            k.extrude('gilt',[(-1.02,1.34),(1.02,1.34),(1.27,2.3),(.44,1.89),(0,2.79),(-.46,1.87),(-1.22,2.3)],(-.25,.22),skip='')
            k.lathe('gilt',[(.11,2.44),(.11,3.05),(0,3.34)],n=6)


def walk(k):
    with k.label('walkways'):
        with k.tint(BLUE): k.box(PAINT,(-36.4,36.4),(-2,2),(45.8,47.15))
        with k.tint('#304956'): k.box(PAINT,(-36.4,36.4),(-1.72,1.72),(47.1,50.52))
        with k.tint(WHITE): k.box(PAINT,(-36.4,36.4),(-1.95,1.95),(50.48,50.92))
        if k.lod==2:
            # Broad crossed strokes keep the high walks light at skyline scale.
            for i in BOTH:
                with k.at(yaw=0 if i==1 else 180), k.tint(WHITE):
                    for x in np.linspace(-33.7,33.7,15):
                        for j in BOTH:
                            k.plate(PAINT,[(x-2.44,48.74-j*1.51),(x-2.44,49.21-j*1.51),
                                           (x+2.44,49.21+j*1.51),(x+2.44,48.74+j*1.51)],y=-1.92)
            return
        with k.piece() as panel:
            with k.tint(WHITE):
                for s in BOTH:
                    k.tube(PAINT,[(-1.68,-1.89+s*.09,48.78-s*1.64),(1.68,-1.89+s*.09,48.78+s*1.64)],.17,n=4,caps=False)
            if not k.lod:
                with k.tint(BLUE):
                    k.box(PAINT,(-1.72,1.72),(-2.08,-1.79),(46.66,47.26))
                    k.box(PAINT,(-1.72,1.72),(-2.06,-1.78),(50.18,50.6))
                with k.tint(WHITE):
                    k.box(PAINT,(-1.68,1.68),(-2.07,-1.98),(46.13,46.46))
                    k.plate(PAINT,rect(2.84,.24,0,46.84),y=-2.1)
        for i in BOTH:
            with k.at(yaw=0 if i==1 else 180):
                k.stamp(panel,[((j-10.5)*3.3,0) for j in range(22)])
                for x in (-18,0,18):
                    w = 3.85 if x==0 else 2.05
                    with k.tint(BLUE): k.box(PAINT,(x-w/2,x+w/2),(-2.19,-1.63),(46.66,51.15))
                    with k.tint(WHITE): k.box(PAINT,(x-w*.42,x+w*.42),(-2.27,-2.09),(47.44,50.85))
                    if not k.lod: shields(k,x)


def ribbon(k, mat, stations, bottom, top):
    """A road or girder section lofted along the span. Each row is x,y1,y2,h."""
    rings = [[(x,y,z+h) for y,h in ((l,bottom),(r,bottom),(r,top),(l,top))] for x,l,r,z in stations]
    k.loft(mat,rings,angle=25)


def standard(k):
    """Lantern with a flared cast foot and hexagonal cap."""
    with k.tint(NAVY):
        if k.lod:
            k.lathe(PAINT,[(.14,0),(.08,4.34)],n=4)
        else:
            k.lathe(PAINT,[(.22,0),(.22,.22),(.16,.28),(.14,1.1),(.21,1.19),(.103,1.34),(.062,3.98),(.17,4.15),(.14,4.32)],n=8)
            k.box(PAINT,(-.56,.56),(-.051,.051),(3.69,3.78))
            k.lathe(PAINT,[(.36,4.91),(.37,5.01),(.094,5.2),(0,5.53)],n=6)
            for a in range(0,360,60):
                with k.at(yaw=a+30): k.tube(PAINT,[(.17,0,4.27),(.333,0,4.99)],.029,n=4,caps=False)
    k.lathe('clock-face',[(.15,4.26),(.32,4.97),(0,5.02)],n=6)


def parapet(k,s,i,a,b):
    # The 9 ft panels have a pair of white saltires between broad blue posts.
    # Group the posts and rails on the actual grade of each approach.
    idx = int(i>0)
    n = round((b-a)/2.75)
    dx = (b-a)/n
    xs = np.linspace(a,b,n+1)
    rail = [(x,edges(s,x)[idx],level(s,x)) for x in xs]
    with k.label('railings'):
        with k.tint(BLUE):
            for bot,top,w in ((.07,.35,.115),(1.17,1.31,.13)):
                ribbon(k,PAINT,[(x,y-w,y+w,z) for x,y,z in rail],bot,top)
        with k.piece() as panel:
            with k.tint(NAVY):
                k.box(PAINT,(-.089,.089),(-.105,.105),(.25,1.265),skip='top bottom')
            if not k.lod:
                with k.tint(WHITE):
                    for j in BOTH:
                        for h in (0,.5):
                            k.tube(PAINT,[(dx*h+.07,j*.025,.769+j*.43),(dx*(h+.5)-.07,j*.025,.769-j*.43)],.055,n=4,caps=False)
                with k.tint(BLUE):
                    k.box(PAINT,(dx*.5-.055,dx*.5+.055),(-.075,.075),(.29,1.23),skip='bottom top')
                    for x in (.25*dx,.75*dx):
                        k.tube(PAINT,[(x,-.098,.78),(x,.098,.78)],.15,n=6)
        k.stamp(panel,[place(x,y,z,yaw=degrees(atan2(v-y,u-x)),roll=-degrees(atan2(h-z,u-x)))
                       for (x,y,z),(u,v,h) in zip(rail,rail[1:])])
        x,y,z = rail[-1]
        with k.tint(NAVY): k.box(PAINT,(x-.08,x+.08),(y-.115,y+.115),(z+.21,z+1.31))
    if b-a>40:
        with k.label('lamps'):
            with k.piece() as lamp: standard(k)
            k.stamp(lamp,[(x,edges(s,x)[idx]-i*.19,level(s,x)) for x in (60,77.5,95.2,113,130.8)])


def guard(k,s,i,a,b):
    """Inner pedestrian guard, on the pavement side of the granite kerb.
    Moving panels stay on their own leaf. Keep the first 1.36 m behind
    each pivot free for the top rail when the bridge stands open.
    """
    y=i*4.81
    xs=[a]+[x for x,z in LEVELS[s] if a<x<b]+[b]
    with k.tint('#48a6cf'), k.label('kerb guards'):
        if k.lod:xs=[a,20,b] if a<HINGE else [a,74,107,b]
        ribbon(k,PAINT,[(x,y-.044,y+.044,level(s,x)) for x in xs],1.09,1.164)
        if k.lod:
            for x in xs:k.lathe(PAINT,[(.085,.08),(.085,1.12)],x=x,y=y,z=level(s,x),n=3)
            return
        ribbon(k,PAINT,[(x,y-.024,y+.024,level(s,x)) for x in xs],.188,.235)
        n=max(1,round((b-a)/2.92))
        with k.piece() as post:
            k.box(PAINT,(-.029,.029),(-.034,.034),(.079,1.113),skip='bottom top')
            k.box(PAINT,(-.09,.09),(-.083,.083),(.072,.111),skip='bottom')
        k.stamp(post,[(x,y,level(s,x)) for x in np.linspace(a,b,n+1)])
        # Narrow railings have a triangular section so both sides catch light.
        with k.piece() as bar:
            k.lathe(PAINT,[(.021,.222),(.021,1.098)],n=3)
        m=round((b-a)/n/.184)
        k.stamp(bar,[(x,y,level(s,x)) for j,x in enumerate(np.linspace(a,b,m*n+1)) if j%m])


def deck(k,s,leaf):
    a,b = (.024,HINGE) if leaf else (HINGE,155)
    xs = [a]+[x for x,z in LEVELS[s] if a<x<b]+[b]
    if k.lod==2: xs = [a,b] if leaf else [a,55,135,b]
    path = [(x,*edges(s,x),level(s,x)) for x in xs]
    with k.label('road'):
        ribbon(k,'asphalt',path,-.57,-.035)
        for i in BOTH:
            edge = [(x,l if i<0 else r,z) for x,l,r,z in path]
            with k.tint(BLUE):
                ribbon(k,PAINT,[(x,y-.14,y+.14,z) for x,y,z in edge],-1.1,1.1 if k.lod==2 else .09)
            if k.lod==2:
                ribbon(k,'paving',[(x,l if i<0 else 4.57,-4.57 if i<0 else r,z) for x,l,r,z in path],-.125,.127)
                continue
            with k.tint(NAVY):
                ribbon(k,PAINT,[(x,y-.19,y+.19,z) for x,y,z in edge],-.82,-.15)
            kerb = 4.57
            ribbon(k,'paving',[(x,l if i<0 else kerb,-kerb if i<0 else r,z) for x,l,r,z in path],-.12,.085)
            if not k.lod:
                # Raised granite kerbs flank the carriageway.
                ribbon(k,STONE,[(x,i*4.63-.113,i*4.63+.113,z) for x,y,z in edge],-.07,.108)
            if leaf:
                guard(k,s,i,a+.12,b-.21)
                parapet(k,s,i,a+.09,b-.12)
            else:
                if not k.lod:guard(k,s,i,HINGE+1.36,35.81)
                guard(k,s,i,49.35,133.47)
                parapet(k,s,i,51.78,135.12)
                parapet(k,s,i,142.36,155)
        if not k.lod and leaf:
            k.box('steel',(.026,.22),(-9,9),(13.33,13.55))
            for i in BOTH:
                with k.tint(BLUE):
                    k.box(PAINT,(.035,.225),(i*9.19-.18,i*9.19+.18),(13.51,14.89))


def suspension(k,s,i):
    """Two linked pairs of chains. Each stiffened section pinches in at
    the centre pin, then spreads out again on the climb to the abutment."""
    with k.label('chains'):
        def point(t):
            x = 46+89*t
            return x, edges(s,x)[int(i>0)], 16.2+69*(t-.65)**2

        def web(t,d):
            x,y,z = point(t)
            spread = .39+1.52*sin(pi*t/.65) if t<.65 else .39+.94*sin(pi*(t-.65)/.35)
            return x,y,z+d*spread

        n = k.pick(40,20,9)
        for j in BOTH:
            seq = []
            for t in np.linspace(0,1,n+1):
                x,y,z = web(t,j)
                seq.append((x,y-.34,y+.34,z))
            with k.tint(BLUE): ribbon(k,PAINT,seq,-.36,.36)
            if k.lod==0:
                with k.tint(WHITE): ribbon(k,PAINT,[(x,l-.035,r+.035,z) for x,l,r,z in seq],-.13,.13)
                with k.tint(NAVY): ribbon(k,PAINT,[(x,l-.045,r+.045,z) for x,l,r,z in seq],-.05,.05)
        x,y,h = point(1)
        with k.tint(BLUE):
            k.tube(PAINT,[(x+6,y,h),(155,y,level(s,155))],.64,n=4)
        with k.tint(WHITE):
            for j in range(1,10):
                t = j/10
                x,y,z = web(t,-1)
                k.tube(PAINT,[(x,y,level(s,x)),(x,y,z)],.091,n=k.pick(6,4,3),caps=False)
            if k.lod<2:
                for j in range(20):
                    # Warren bracing, with a post at each hanger.
                    top = 1 if j%2 else -1
                    k.tube(PAINT,[web(j/20,top),web((j+1)/20,-top)],.16,n=4,caps=False)
                    if j%2==0: k.tube(PAINT,[web(j/20,-1),web(j/20,1)],.125,n=4,caps=False)
        if k.lod<2:
            x,y,z = point(.65)
            with k.tint(WHITE): k.tube(PAINT,[(x,y-.52,z),(x,y+.52,z)],1.05,n=k.pick(24,10,4))
            with k.tint(RED): k.tube(PAINT,[(x,y-.65,z),(x,y+.65,z)],.61,n=k.pick(20,8,4))


def truss(k,s):
    with k.label('bascules'):
        def arc(x): return 12.34-4.05*(x/HINGE)**2
        for i in BOTH:
            y = i*8.72
            xs = np.linspace(.122,HINGE-.138,k.pick(16,8,4))
            with k.tint(BLUE): ribbon(k,PAINT,[(x,y-.33,y+.33,arc(x)) for x in xs],-.33,.33)
            with k.tint(WHITE):
                for j,(a,b) in enumerate(zip(xs,xs[1:])):
                    k.tube(PAINT,[(a,y,arc(a)),(b,y,level(s,b)-.61)],.21,n=4,caps=False)
                    if k.lod<2:
                        k.tube(PAINT,[(b,y,arc(b)),(b,y,level(s,b)-.6)],.19,n=4,caps=False)
                        if not k.lod: k.tube(PAINT,[(a,y,level(s,a)-.61),(b,y,arc(b))],.15,n=4,caps=False)
            if k.lod==0 and i==1:
                with k.tint(NAVY):
                    for x in xs[1:]:
                        k.box(PAINT,(x-.10,x+.10),(-8.72,8.72),(level(s,x)-.85,level(s,x)-.56))


def floodlighting(k):
    # Warm wash from balustrades and cornices. The suspended spans have a
    # cooler line of light, picking out the white faces of the chain links.
    for a in (0,180):
        with k.at(yaw=a):
            for i in BOTH:
                k.flood(41.3,i*21.65,13.62,(41.3,i*10,26.5),3080,27800)
                k.flood(41.3,i*11,53.59,(41.3,i*4,65.7),5600,4900,'#d7eaff')
                k.flood(38.4,i*22.38,12.63,(41.85,i*21.65,10.51),2800,650)
                k.flood(41.3,i*5,14.31,(41.3,i*5.42,19),6200,3900,'#9edaff')
                k.flood(129,i*9,14.46,(136,i*8.5,21.3),2900,6800)
                k.flood(79,i*8.87,13.92,(67,i*9.28,28),5300,45000,'#c7edff')
                k.flood(112,i*8.81,13.48,(99,i*9.22,16.7),5200,9300)
                k.flood(18*i,9.86,49.78,(0,9.54,49.15),3250,9200)
            for j in BOTH:
                for i in BOTH:
                    k.flood(41.3+j*19,i*9.21,14.21,(41.3+j*5,i*3,31.7),3300,30500)
                    k.flood(41.3+j*5.55,i*4.32,53.9,(41.3+j*2.4,i*3,64),5350,9100,'#c2e2fc')


def build(k):
    with k.at(z=-site.y,yaw=68.5):
        if not k.lod: floodlighting(k)
        with k.piece() as main:
            pier(k)
            tower(k)
            if k.lod<2:
                with k.piece() as control: cabin(k)
                k.stamp(control,[(17.9,-4.96),(-17.9,-4.96,0,180)])
        k.stamp(main, [(s*TOWER,0,0,-90*s) for s in BOTH])
        with k.piece() as high: walk(k)
        k.stamp(high, [(0,s*7.35) for s in BOTH])
        if not k.lod:
            with k.label('walkways'):
                # Flagstaffs on the outer parapet, above the smaller escutcheons.
                for i in BOTH:
                    for j in BOTH:
                        k.lathe('lead',[(.11,50.45),(.059,58.17),(0,58.23)],x=18*i,y=9.25*j,n=6)
                        k.ball('gilt',.14,x=18*i,y=9.25*j,z=58.16,n=6)
                for i in BOTH:
                    for j in range(-10,11):
                        with k.tint(NAVY):
                            k.box(PAINT,(j*3.31-.09,j*3.31+.09),(i*7.35-2,i*7.35+2),(45.57,45.82))
        for s,name in ((1,'bascule-n'),(-1,'bascule-s')):
            with k.at(yaw=0 if s==1 else 180):
                with k.at(138.3 if s>0 else 139, 0 if s>0 else 1.45, yaw=-90):
                    gate(k,s)
                deck(k,s,False)
                for i in BOTH: suspension(k,s,i)
                # Each leaf lies along its own -x, so a clockwise turn round
                # glTF +z raises both tips, irrespective of the bank.
                z = level(s,HINGE)-.035
                with k.at(HINGE,0,z), k.node(name,name), k.at(-HINGE,0,-z):
                    deck(k,s,True)
                    truss(k,s)


export(site,build,'Central span 60.96 m. Road skin 35 mm below mapped asphalt. Hide the map deck between the hinges during lifts. Clockwise rotation about each local +z raises the two leaves (maximum 86 degrees).')
