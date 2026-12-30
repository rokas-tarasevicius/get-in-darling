"""St Paul's Cathedral, Wren's church after cleaning. All dimensions in metres.

Published length 518 ft (158 m), 365 ft (111 m) to the cross. Map axis 7.6
degrees north of east, origin at the crossing. The nave points down -x.
West face x -86.2, steeple centres (-77.4, +/-20.45), choir ends at 63.2,
apse at 70. Transepts to +/-37.2, round porches to +/-43.3, aisles +/-18.8.
DSM levels: aisles 21.8, screen 32.4, nave ridge 35.0, west tower caps 65.4 (gilt finials 68.1),
Stone Gallery 55.6, dome spring 66, crown 84, Golden Gallery 86; the scan
ends at the lantern cap (102.2). The 32 columns stand on a 39.2 m circle.
The 19 west treads rise to 2.53; 22 curved steps reach the lower south ground.
Other proportions scaled from west front and One New Change photographs.
The map fixes the footprint. The laser elevations are about 2 m to its west.
"""
from lib import *

site = Site('st-pauls', "St Paul's Cathedral", 532056.6,181143,y=16.82,radius=108,replaces=['w369161987'])
S, DARK, ROOF = 'stone-portland', 'stone-dark', 'lead'
BOTH = (-1,1)
FOOT = -3.85


def col(k,r,h):
    """Classical order with simplified bases and capitals up on the skyline."""
    if k.lod==2:
        k.lathe(S,[(r*1.18,0),(r*1.08,h)],n=4)
        return
    if k.lod:
        k.lathe(S,[(r,0),(.84*r,h-1.5*r),(1.24*r,h)],n=6)
        return
    k.box(S,(-1.34*r,1.34*r),(-1.34*r,1.34*r),(0,.43*r),skip='bottom')
    k.lathe(S,[(a*r,b*r) for a,b in ((1.24,.4),(1.33,.7),(1,.95),(1,3.9))]+
            [(.848*r,h-2.03*r),(.98*r,h-1.93*r),(.84*r,h-1.8*r),(1.27*r,h-.43*r)],n=12)
    k.box(S,(-1.35*r,1.35*r),(-1.35*r,1.35*r),(h-.46*r,h),skip='top')


def corinthian(k,r,h):
    """Fluted shaft with entasis and two tiers of leaves under the abacus."""
    k.box(S,(-1.37*r,1.37*r),(-1.37*r,1.37*r),(0,.4*r),skip='bottom')
    k.lathe(S,[(r*a,r*b) for a,b in ((1.27,.36),(1.38,.57),(1.18,.7),(1.24,.86),(.9,1.04))],n=16)
    t=np.arange(72)*pi/36
    q=np.where(np.arange(72)%3==0,r,.94*r)
    k.grid(S,[np.column_stack((q*m*np.cos(t),q*m*np.sin(t),np.full(72,z)))
              for m,z in ((1,.93*r),(1,.34*h),(.84,h-2.12*r))],closed=True,angle=19)
    with k.at(z=h-2.15*r):
        k.lathe(S,[(a*r,b*r) for a,b in ((.8,0),(.97,.06),(.81,.19),(.87,1.23),(1.26,1.91))],n=12)
        with k.piece() as leaf:
            k.loft(S,[[(x*r,y*r,z*r) for x,y in ((-w,-.74),(0,-d),(w,-.74))]
                      for w,d,z in ((.14,.83,.14),(.39,1.17,.9),(.2,1.26,1.11))])
        k.stamp(leaf,[(0,0,z*r,a+turn) for a in range(0,360,45) for z,turn in ((0,0),(.58,22.5))])
        k.box(S,(-1.24*r,1.24*r),(-1.24*r,1.24*r),(1.78*r,2.15*r),skip='top')


def pillars(k,places,r,h):
    with k.piece() as p: col(k,r,h)
    k.stamp(p,places)


def orbit(n,r,z,turn=0):
    return [(x,y,z,turn+i*360/n+90) for i,(x,y) in enumerate(circle(r,n,turn=turn))]


def turned(k,mat,profile,n,y=0,x=0):
    """Project wide horizontal ledges on the plan, keeping the UVs in metres."""
    for end in (0,-1):
        if profile[end][0]==0:
            r,z=profile[1 if end==0 else -2]
            k.floor(mat,circle(r,n,x,y,180/n if n<=8 else 0),z=z,down=end==0)
    k.lathe(mat,[(r,z) for r,z in profile if r],n=n,x=x,y=y)


def gallery(k,r,z,n,h):
    ring=circle(r,n)
    k.sweep(S,ring,[(-.22,0),(.22,0),(.22,.23),(-.22,.23),(-.22,0)],z)
    k.sweep(S,ring,[(-.27,h-.25),(.27,h-.25),(.27,h),(-.27,h),(-.27,h-.25)],z)
    with k.piece() as post: k.box(S,(-.33,.33),(-.29,.29),(.18,h-.18),skip='bottom top')
    k.stamp(post,orbit(n,r,z))
    if not k.lod:
        with k.piece() as spindle: k.lathe(S,[(.166,.2),(.105,h*.47),(.174,h*.65),(.119,h-.2)],n=5)
        k.stamp(spindle,k.along(ring,.55,z=z))


def drum(k):
    if k.lod==2: return
    # Projecting diagonal turrets with round lights below the peristyle.
    with k.piece() as turret:
        k.box(S,(-4.45,4.45),(-22.31,-19.39),(32.6,39.71),skip='back bottom')
        k.plate('iron-black',circle(1.09,12,0,36.54),y=-22.45)
        if not k.lod:
            k.trim(S,circle(1.09,16,0,36.54),[(0,0),(0,.34),(.24,.44),(.42,0)],y=-22.34,closed=True)
            for i in BOTH:
                k.box(S,(i*3.68-.75,i*3.68+.75),(-22.83,-22.23),(32.54,39.72),skip='back bottom')
            for z in (33.1,39.28):k.box(S,(-4.91,4.91),(-23,-19.83),(z,z+.54),skip='back')
    k.stamp(turret,[(0,0,0,a) for a in (45,135,225,315)])
    # Framed square openings in the attic, above the open Corinthian peristyle.
    with k.piece() as attic:
        k.plate('glass-window',rect(1.52,2.05,0,61.51),y=-16.79,win=-891)
        if not k.lod:
            k.trim(S,rect(1.64,2.21,0,61.43),[(0,0),(0,.36),(.16,.42),(.27,.06)],y=-16.64,closed=True)
            k.box(S,(1.34,1.87),(-16.94,-16.55),(56.2,64.68),skip='back top bottom')
            k.box(S,(-1.05,1.05),(-17.12,-16.55),(61.12,61.51),skip='back')
    k.stamp(attic,[(0,0,0,i*11.25) for i in range(32)])
    if k.lod==1: return
    for z,r in ((40.14,20.42),(53.58,20.39),(55.09,20.71),(64.55,16.72),(65.92,17.1)):
        k.lathe(S,[(r-.12,z),(r+.21,z+.09),(r+.21,z+.31),(r-.14,z+.4)],n=72)
    gallery(k,20.47,55.71,32,1.69)
    with k.piece() as niche:
        k.plate(DARK,arch(2.42,8.88,'round',1.18,6,z=42.91),y=-19.55)
        k.trim(S,arch(2.45,8.91,'round',1.19,6,z=42.9),[(0,0),(0,.21),(.17,.33),(.29,0)],y=-19.5,closed=True)
        k.plate(S,rect(2.35,7.3,0,43),y=-19.63)
    k.stamp(niche,[(0,0,0,22.5+45*i) for i in range(8)])
    with k.piece() as window:
        k.plate('glass-window',rect(2.28,6.48,0,41.4),y=-16.89,win=-761)
        k.box(S,(-1.29,1.29),(-17.2,-16.42),(47.81,48.32))
    k.stamp(window,[(0,0,0,45*i+j) for i in range(8) for j in (-11.25,0,11.25)])


def finials(k):
    if k.lod==2: return
    with k.piece() as lucarne:
        k.plate('iron-black',circle(.59,12,0,97.63),y=-2.24)
        if not k.lod:
            k.trim(S,circle(.62,12,0,97.63),[(0,0),(.08,.2),(.23,0)],y=-2.19,closed=True)
            k.lathe(S,[(.23,95.42),(.19,96.7),(0,97.05)],x=1.22,y=-2.86,n=6)
    k.stamp(lucarne,[(0,0,0,45*i) for i in range(8)])
    if not k.lod:
        gallery(k,4.12,86.08,16,1.16)
        k.lathe(DARK,[(16.03,66.24),(16.32,66.43),(16.32,66.78),(16,66.85)],n=72)
        with k.piece() as loop:
            # Scalloped toes of the lead panels.
            k.tube(ROOF,[(1.53*cos(t),-16.03,69.11+1.25*sin(t)) for t in np.linspace(pi,2*pi,11)],.094,n=5,caps=False)
        k.stamp(loop,[(0,0,0,i*11.25+5.625) for i in range(32)])


def clock_face(k,live,face):
    # Only the southern tower has a dial. The matching north oculus is open.
    n=k.pick(40,20,8)
    with k.at(0,-6.66,36.26):
        r=2.69 if live else 1.48
        k.plate('iron-black',circle(r,n),y=-.12)
        if k.lod==2:
            if live:k.hands(f'st-pauls-{face}',1.71,2.43,'gilt',y=-.28,gap=.13)
            return
        k.trim(S,circle(r,n),[(0,.1),(.11,.49),(3.14-r,.22),(3.36-r,0)],closed=True)
        curve=[(3.53*cos(t),3.53*sin(t)) for t in np.linspace(0,pi,19)]
        k.trim(S,curve,[(0,0),(0,.53),(.31,.78),(.57,0)])
        if not live:return
        if not k.lod:
            with k.shade(.93):
                for j,label in enumerate('XII I II III IIII V VI VII VIII IX X XI'.split()):
                    with k.at(roll=30*j), k.at(z=2.11): k.numeral('gilt',label,.58,y=-.16,weight=.11)
                for r in (1.69,2.57):
                    k.trim('gilt',circle(r,40),[(0,.15),(.045,.15)],closed=True)
        k.hands(f'st-pauls-{face}',1.71,2.43,'gilt',y=-.24,gap=.11)


def belfry(k,clock):
    for j in range(4):
        with k.at(yaw=90*j):
            clock_face(k,clock,j)
            if k.lod==2:continue
            k.box(S,(-6.98,6.98),(-7.07,-5.79),(31.65,32.58))
            k.box(S,(-6.75,6.75),(-6.96,-6.45),(38.68,39.31))
            for i in BOTH:
                k.box(S,(i*5.32-.75,i*5.32+.75),(-6.93,-6.45),(32.29,38.79))
                if not k.lod:
                    k.lathe(S,[(.58,39.2),(.44,39.8),(.65,40.27),(.33,40.77),(0,41.34)],x=i*5.11,y=-6.39,n=8)
    if k.lod==2:return
    with k.piece() as slit:
        p=arch(1.24,3.27,'round',.62,k.pick(5,2,1),z=54.19)
        k.plate('iron-black',p,y=-3.4)
        if not k.lod:
            k.trim(S,p,[(0,0),(.03,.31),(.16,.29),(.29,0)],y=-3.24,closed=True)
            k.box(S,(1,1.46),(-3.39,-2.84),(52.15,58.35))
            k.lathe(S,[(.39,52.2),(.3,53.57),(.43,53.9),(0,54.71)],x=1.86,y=-4.9,n=6)
            k.plate(DARK,rect(1.2,1.14,0,59.39),y=-3.35)
            k.pediment(S,4.06,1.34,51.63,.29,.44,y=-5.61)
            k.extrude(S,[(-2,51.63),(2,51.63),(0,52.96)],(-5.44,-3.02),skip='')
    k.stamp(slit,[(0,0,0,j*45) for j in range(8)])
    if not k.lod:
        k.lathe(S,[(5.92,51.02),(6.26,51.32),(6.26,51.61),(5.87,51.78)],n=16,angle=16)
        k.lathe(S,[(3.03,58.01),(3.84,58.4),(3.84,58.61),(3.39,58.84)],n=16)
        k.ball('gilt',.58,z=66.89,n=10)
        k.lathe('gilt',[(.68,64.95),(.65,65.4),(.26,65.6),(.59,65.94),(.27,66.42)],n=10)


def lantern(k):
    finials(k)
    n=k.pick(32,16,8)
    turned(k,S,[(3.22,83),(3.35,84.32),(4.42,85.38),(4.42,86.1),(3.01,86.1),(3.01,88.8),(0,88.8)],n=n)
    with k.shade(.35): k.lathe(DARK,[(2.39,88.7),(2.39,95.14)],n=8)
    if k.lod<2: pillars(k,orbit(8,2.86,88.7,22.5),.37,6.36)
    k.lathe(S,[(3.61,95),(3.61,95.63),(2.32,95.9),(2.32,99.22),(2.62,99.57)],n=8)
    k.dome(ROOF,2.54,2.82,z=99.51)
    with k.shade(.97):
        k.lathe('gilt',[(.85,101.9),(.64,103.36),(.4,104.08)],n=8)
        k.ball('gilt',1.12,z=104.42,n=k.pick(16,10,6))
        k.box('gilt',(-.24,.24),(-.24,.24),(105,111))
        k.box('gilt',(-.18,.18),(-1.62,1.62),(108.59,109.04))


def dome(k):
    with k.label('peristyle'):
        n=k.pick(96,48,18)
        turned(k,S,[(20.38,31.2),(20.38,39.87),(20.91,40.52),(20.91,41.08),(0,41.08)],n=n)
        with k.shade(.46): k.lathe(S,[(16.82,40.78),(16.82,54.8)],n=n)
        pillars(k,orbit(32,19.6,41.05,5.625),.696,12.48)
        with k.piece() as pier:
            k.box(S,(-1.93,1.93),(-.1,3.35),(41,53.54),skip='bottom top back')
        k.stamp(pier,orbit(8,19.4,0,22.5))
        turned(k,S,[(0,53.4),(20.38,53.4),(20.38,54.93),(21.11,55.32),(21.11,55.8),(0,55.8)],n=n)
    with k.label('dome'):
        k.lathe(S,[(16.71,55.6),(16.71,64.78),(17.13,65.41),(17.13,66.17),(15.94,66.4)],n=n)
        k.dome(ROOF,16.1,18.02,z=66.14,ribs=32,rib=(.31,.178),stop=79.5)
        drum(k)
        lantern(k)


def bell(k,clock):
    belfry(k,clock)
    n=k.pick(16,12,6)
    k.box(S,(-6.63,6.63),(-6.63,6.63),(30.8,40))
    turned(k,S,[(6.59,39.8),(5.38,42.05),(0,42.05)],n=n)
    with k.shade(.43): k.lathe(S,[(3.93,41.84),(3.93,51.28)],n=8)
    pillars(k,orbit(12,4.91,41.98,15),.51,8.92)
    turned(k,S,[(0,50.86),(5.86,50.86),(5.99,52.24),(3.35,52.24),(3.28,58.24),(3.59,59),(2.68,61.1)],n=n)
    k.lathe(ROOF,[(2.82,60.96),(2.15,61.98),(2.11,63.02),(1.49,64.32),(.55,65.12)],n=n)
    k.lathe('gilt',[(.29,65.05),(.34,67.5),(0,68.12)],n=6)


def block(k,x,y,w,d,z=31.68):
    k.box(S,(x-w/2,x+w/2),(y-d/2,y+d/2),(FOOT,z),skip='bottom')


def arm(k,a,b):
    # Radial arm along x. The screen conceals two much lower roofs.
    x=(a+b)*.5
    block(k,x,0,b-a,37.5,21.95)
    for i in BOTH:
        block(k,x,i*17.98,b-a,1.56,31.78)
    block(k,x,0,b-a,16.05,31.38)
    with k.at(x,0,0,90):
        k.extrude(ROOF,[(-8.2,31.31),(0,35.05),(8.2,31.31)],((a-b)*.5,(b-a)*.5),skip='')


def porch(k):
    # Semicircular transept portico below an upper pediment.
    with k.at(0,-37.12):
        k.box(S,(-18.46,18.46),(0,1.22),(FOOT,31.98),skip='bottom')
        turned(k,S,[(7.32,FOOT),(7.32,2.53),(0,2.53)],y=1.07,n=k.pick(40,20,8))
        if k.lod==2:
            k.lathe('stone-granite',[(14.36,FOOT),(14.36,-.43),(7.31,2.51)],n=8,y=1.07,arc=(180,360))
        else:
            stairs=[]
            for j in range(22,0,-1):
                r=7.3+j*.327
                stairs.extend([(r,FOOT if j==22 else 2.53-j*.164),(r,2.53-(j-1)*.164)])
            k.lathe('stone-granite',stairs+[(7.22,2.53)],n=k.pick(32,14,8),y=1.07,arc=(180,360))
        pillars(k,[(6.7*sin(a),1.07-6.7*cos(a),2.51) for a in np.linspace(-1.31,1.31,6)],.645,12.86)
        turned(k,S,[(0,15.31),(7.71,15.31),(7.71,17.8),(8.03,18.33),(7.94,18.7),(0,18.7)],y=1.07,n=k.pick(40,20,8))
        if not k.lod:
            for z in (15.26,17.49,18.47):
                k.lathe(S,[(7.54,z),(8.07,z+.19),(8.07,z+.32),(7.44,z+.38)],y=1.07,n=24,arc=(180,360))
            with k.piece() as tooth:k.box(S,(-.19,.19),(-.36,.23),(17.07,17.57),skip='back top')
            k.stamp(tooth,[(r,1.07+s,0,6*i-87) for i,(r,s) in enumerate(circle(7.82,60,turn=183)[:30])])
        if k.lod<2:
            k.lathe(S,[(7.79,18.61),(6.87,19.05),(5.3,19.52),(2.93,20.38),(0,20.55)],y=1.07,n=24)
            for i in BOTH:
                for x in (3.29,7.55):
                    k.box(S,(x*i-.74,x*i+.74),(-.95,.05),(18.1,29.21),skip='back top bottom')
                    k.box(S,(x*i-.93,x*i+.93),(-1.13,.03),(28.33,29.19),skip='back top')
            k.trim(S,rect(4.73,7.49,0,2.53),[(0,0),(0,.57),(.46,.63),(.59,0)],y=-.19,closed=True)
            k.trim(S,arch(4.24,7.83,'round',2.1,7,z=20.62),[(0,0),(0,.42),(.48,.51),(.7,0)],y=-.21,closed=True)
        k.extrude(S,[(-10,31.2),(10,31.2),(0,36.34)],(-1.4,4.89),skip='')


def west(k):
    # West elevation. Negative local y points to Ludgate Hill.
    with k.at(-86.2,0,0,-90):
        k.extrude(ROOF,[(-9.48,31.6),(0,35.04),(9.48,31.6)],(3.2,33.16),skip='')
        k.box(S,(-27.06,27.06),(6.42,32.49),(FOOT,31.71),skip='bottom')
        for i in BOTH:
            k.box(S,(20.42*i-6.69,20.42*i+6.69),(2.41,9),(FOOT,31.62))
            with k.label('towers'),k.at(20.42*i,8.86): bell(k,i>0)
        k.box(S,(-17.05,17.05),(0,6.6),(FOOT,2.54),skip='bottom')
        k.box(S,(-17.12,17.12),(-.36,6.5),(15.34,18.9))
        k.box(S,(-11.83,11.83),(1.37,7.4),(29.16,31.61))
        k.extrude(S,[(-11.98,31.59),(11.98,31.59),(0,37.42)],(1.25,9.6),skip='')
        for xs,y,z,h,r in (((2.14,3.94,7.85,9.65,13.56,15.36),.81,2.5,12.87,.697),
                           ((2.53,4.38,8.7,10.55),2.36,18.84,10.42,.57)):
            places=[(x*i,y,z) for x in xs for i in BOTH]
            if not k.lod and z<5:
                with k.piece() as order: corinthian(k,r,h)
                k.stamp(order,places)
            else: pillars(k,places,r,h)
        if k.lod<2: k.steps('stone-granite',34.08,19,z=2.53,rise=.159,going=.397)
        else: k.box('stone-granite',(-17,17),(-7.6,.05),(FOOT,1.21))


def band(k,x0,x1,z,h,out,y=0,teeth=False):
    """Entablature on a straight wall, including the soffit."""
    if k.lod==2: return
    prof=[(0,0),(out*.47,h*.21),(out*.47,h*.76),(out,h*.85),(out,h),(0,h)]
    if k.lod==1: prof=[(0,0),(out,.33*h),(out,h),(0,h)]
    k.sweep(S,[(x0,y),(x1,y)],prof,z,closed=False)
    if teeth and not k.lod:
        with k.piece() as tooth: k.box(S,(-.19,.19),(-out*.91,-out*.41),(-.46,0),skip='back top')
        n=round((x1-x0)/.77)
        k.stamp(tooth,[(x0+(x1-x0)*(i+.5)/n,y,z+h*.85) for i in range(n)])


def bay(k,west=False):
    """The lower order has a round-headed window; above, an aedicule
    on the screen wall, mostly blind. Each bay owns the two outer pilasters."""
    if k.lod:
        with k.shade(.36):
            k.plate(S,arch(3.24,7.38,'round',1.59,2,z=5.83),y=-.19)
            if k.lod==1:
                k.plate(S,rect(2.25,4.61,0,20.99),y=-.2)
        if k.lod==1:
            for i in BOTH: k.box(S,(i*4.01-.71,i*4.01+.71),(-.69,.09),(1.8,30.6),skip='back top bottom')
        return
    lower=Window(0,5.89,2.22 if west else 3.32,5.16 if west else 7.63,'round',reveal=.35,
                 bars=(6,9),frame='iron-black',bar=.05,surround=.24,proud=.16,keystone=.58)
    upper=Window(0,21.66,2.37,4.48,reveal=.34,fill='glass-window' if west else S,
                 sooty=1 if west else .73,frame='iron-black' if west else None,bars=(5,7),surround=.23,proud=.24)
    opens=[lower,upper]
    if not west:
        opens += [Window(0,18.89,1.69,1.89,'segment',.33,frame='iron-black',bars=(4,3),reveal=.3)]
    k.wall(S,rect(6.72,28.72,0,2.18),opens,y=-.43)
    # Recessed panels, deep sill, keystone, tabernacle and paired capitals.
    band(k,-2.11,2.11,5.39,.51,.66)
    band(k,-1.86,1.86,20.96,.71,.76)
    band(k,-2.28,2.28,26.28,.54,.75)
    k.pediment(S,4.48,1.14,26.82,.28,.28,y=-.71)
    for i in BOTH:
        k.box(S,(i*1.66-.18,i*1.66+.18),(-.79,-.29),(21.51,26.52),skip='back top bottom')
        for z,h in ((2.16,13.14),(18.01,11.27)):
            with k.at(x=i*4.03,z=z):
                k.box(S,(-.67,.67),(-.79,.04),(0,h),skip='back bottom top')
                for v in (0,h-1.04,h-.52):
                    k.box(S,(-.85,.85),(-.97,0),(v,v+.39),skip='back')
                for u in (-.56,0,.56):
                    k.lathe(S,[(.22,h-1.09),(.32,h-.55),(.22,h-.46)],x=u,y=-.83,n=5)
    if west:
        k.trim(S,arch(4.79,8.23,'round',2.4,10,z=4.36)[1:]+[(-2.395,4.36)],
               [(0,0),(0,.23),(.24,.44),(.56,.08)],y=-.45)
        for n in range(9):
            a=pi*(n+.5)/9
            with k.at(2*cos(a),-.5,10.19+2*sin(a),roll=degrees(pi/2-a)):
                k.extrude(S,[(-.17,-.29),(.17,-.29),(.29,.3),(-.29,.3)],(-.18,.06),bevel=.03)
    else:
        k.plate(DARK,rect(1.62,.92,0,3.19),y=-.49)
        k.trim(S,rect(1.89,1.15,0,3.07),[(0,0),(.09,.21),(.17,0)],y=-.42,closed=True)


def facade(k,w,xs,detail,base=31.7):
    k.stamp(detail,[(x,0) for x in xs])
    if k.lod==2: return
    a,b=-w*.5,w*.5
    k.box(S,(a,b),(-.91,.05),(FOOT,2.3),skip='bottom back')
    band(k,a,b,15.13,3.21,1.35,teeth=True)
    band(k,a,b,29.12,base-29.12,1.4,teeth=True)
    if not k.lod:
        band(k,a,b,2.01,.52,1.15)
        band(k,a,b,14.82,.52,1.09)
        band(k,a,b,28.97,.53,1.15)
        k.box(S,(a,b),(-.96,.02),(base-.03,base+.26),skip='bottom')
        k.box(S,(a,b),(-1.01,-.04),(base+1.25,base+1.54))
        with k.piece() as spindle:
            k.lathe(S,[(.148,.21),(.22,.86),(.104,1.3)],n=4)
        k.stamp(spindle,[(x,-.51,base) for x in np.arange(a+.21,b,.56)])
        for x in np.linspace(a+.51,b-.51,len(xs)+1):
            k.box(S,(x-.51,x+.51),(-.99,.07),(base+.11,base+1.32),skip='bottom top')


def walls(k):
    with k.label('bays'):
        with k.piece() as aisle: bay(k)
        with k.piece() as front: bay(k,True)
        for i in BOTH:
            yaw=180 if i>0 else 0
            for x,y,w,xs in ((-39.45,18.76,29,(-10.2,0,10.2)),(44,18.76,38.36,(-15,-4.56,5.88)),
                             (-69.85,27.06,32.63,(-9.72,0,9.72))):
                with k.at(x,i*y,yaw=yaw): facade(k,w,[-i*u for u in xs],aisle)
            with k.at(0,i*37.12,yaw=yaw):
                facade(k,36.94,(-11.95,11.95),aisle,31.96)
                if k.lod<2:
                    k.plate('glass-window',arch(4.22,7.75,'round',2.11,6,z=20.62),y=-.28,win=-831)
                    k.plate('timber',rect(4.64,7.48,0,2.53),y=-.24)
                    k.pediment(S,19.6,4.88,31.64,.41,.77,y=-1.48)
            with k.at(-83.79,-i*20.42,yaw=-90):
                facade(k,13.41,(0,),front,31.57)
                if k.lod<2:
                    for j in BOTH:
                        k.box(S,(j*5.68-.54,j*5.68+.54),(-.76,.09),(2.18,29.53),skip='back bottom top')
                        if not k.lod:
                            for z in (2.27,14.4,18.56,28.48):
                                k.box(S,(j*5.68-.69,j*5.68+.69),(-.96,.04),(z,z+.61),skip='back')
            # Short returns at the ends of each arm.
            with k.at(63.2,i*13.26,yaw=90): facade(k,10.87,(0,),aisle,31.82)
            with k.at(-53.71,i*22.94,yaw=90): facade(k,8.29,(),aisle)
            for j in BOTH:
                with k.at(18.76*j,i*30.56,yaw=90*j):facade(k,11.05,(0,),aisle)
        if k.lod<2:
            for a in range(0,360,90):
                with k.at(yaw=a),k.at(y=-25.09):
                    # The crossing projects beyond the aisle screens at the corners.
                    for i in BOTH:
                        with k.at(x=21.86*i):
                            k.box(S,(-2.85,2.85),(-.51,1.04),(FOOT,33),skip='bottom back')
                            band(k,-3.21,3.21,15.13,3.21,1.48)
                            band(k,-3.21,3.21,29.12,2.75,1.51)
                            k.plate(DARK,rect(1.12,1.82,0,8.55),y=-.63)
                            k.plate(DARK,rect(1.12,1.82,0,19.64),y=-.63)


def portico(k):
    with k.at(-86.2,0,0,-90),k.label('portico'):
        for z,w,y,h in ((15.34,17.13,-.35,2.74),(29.18,11.91,1.37,2.43)):
            band(k,-w,w,z,h,.84,y,True)
        if k.lod==2:return
        k.pediment(S,23.78,5.83,31.62,.58,.91,y=1.16)
        for i in (0,-1,1):
            x=i*11.83
            w=4.22 if not i else 2.26
            h=8.94 if not i else 4.46
            k.box('timber',(x-w*.5,x+w*.5),(6.18,6.49),(2.49,2.51+h),bevel=.038)
            k.plate('glass-window',arch(w,8.72 if not i else 4.63,'round',w*.48,7,x,19.2 if not i else 20.58),y=6.31,win=-810)
            if k.lod:continue
            k.trim(S,rect(w+.21,h+.17,x,2.54),[(0,0),(0,.47),(.26,.63),(.61,.03)],y=6.39,closed=True)
            band(k,x-w*.5-.84,x+w*.5+.84,2.55+h,.83,.91,6.42)
            for j in BOTH:
                for r in range(4):
                    k.trim('timber',rect(w*.39,h*.21,x+j*w*.25,2.72+r*h/4),
                           [(0,0),(.08,.094),(.14,0)],y=6.16,closed=True)
        if not k.lod:
            for x in (-13.05,-8.8,-2.91,2.91,8.8,13.05):
                k.box(S,(x-.51,x+.51),(5.87,6.53),(2.51,15.4),skip='back top bottom')
                k.box(S,(x-.71,x+.71),(5.61,6.49),(14.59,15.35),skip='back top')
            for x in (-4.22,4.22):
                for z in (4.12,8.67):
                    k.plate(DARK,circle(.65,16,x,z),y=6.24)
                    k.trim(S,circle(.62,16,x,z),[(0,.11),(.12,.46),(.32,.08)],y=6.36,closed=True)
            for u in (-11.83,11.83,0):
                w=4.22 if u==0 else 2.26
                z=19.2 if u==0 else 20.58
                h=8.72 if u==0 else 4.63
                k.trim(S,arch(w,h,'round',w*.48,7,u,z),[(0,0),(0,.44),(.27,.57),(.49,0)],y=6.33,closed=True)
                for j in range(-2,3):
                    v=u+j*w*.166
                    k.box('iron-black',(v-.045,v+.045),(6.17,6.32),(z,z+h-abs(j)*.28),skip='back top bottom')
                for v in np.arange(z+.57,z+h-w*.45,.56):
                    k.box('iron-black',(u-w*.5,u+w*.5),(6.19,6.33),(v,v+.07),skip='back left right')
            k.box(S,(-17.26,17.26),(-1.21,6.57),(18.33,18.7))
            for x in (-6.95,6.95):
                k.box(S,(x-.78,x+.78),(5.61,6.61),(2.4,30.66),skip='back')
            for x in (-16.91,16.91):
                k.box(S,(x-.66,x+.66),(-7.7,.23),(FOOT,2.83),bevel=.12,skip='bottom')
                k.lathe('iron-black',[(.26,2.82),(.25,3.57),(.13,3.84),(.092,6.55),(.27,6.64)],x=x,y=-6.75,n=8)
                k.lathe('clock-face',[(.22,6.59),(.39,7.27),(0,7.36)],x=x,y=-6.75,n=6)
                k.lathe('iron-black',[(.44,7.23),(.45,7.36),(0,7.82)],x=x,y=-6.75,n=6)


def apse(k):
    if k.lod==2:return
    with k.at(x=61):
        for z,h,out in ((.14,2.27,.7),(15.15,3.21,1.24),(29.2,2.71,1.31)):
            k.lathe(S,[(8.88,z),(9.36,z+.28),(9.36,z+h-.51),(9+out,z+h-.26),(9+out,z+h),(8.88,z+h)],
                    arc=(-77,77),n=k.pick(28,12,6))
        for a in (-44,0,44):
            with k.at(yaw=90+a), k.at(y=-9.11):
                for z in (5.8,20.1):
                    k.window(S,Window(0,z,3.01,7.68,'round',bars=(5,7),reveal=.27,surround=.33,proud=.21),y=-.29)
                    if not k.lod:band(k,-2.12,2.12,z-.47,.49,.71)
        for a in (-66,-22,22,66):
            with k.at(yaw=90+a):
                for z,h in ((2.28,13.18),(18.24,11.13)):
                    k.box(S,(-.84,.84),(-9.76,-8.21),(z,z+h),skip='back top bottom')
                    if not k.lod:k.box(S,(-1,1),(-9.94,-8.88),(z+h-.79,z+h),skip='back top')


def sculpture(k):
    # Distant silhouette of the apostles. A plinth, folds, head and bent arms.
    k.box(S,(-.81,.81),(-.64,.64),(0,.72),skip='bottom')
    k.lathe(S,[(.6,.67),(.51,1.5),(.39,2.36),(.51,2.76),(.23,3.07),(.31,3.3),(.22,3.65),(0,3.72)],n=7)
    for i in BOTH:
        k.tube(S,[(i*.35,0,2.78),(i*.68,-.16,2.21),(i*.37,-.56,2.38+i*.32)],.198,n=5)


def pediments(k):
    if k.lod==2:return
    with k.piece() as saint:sculpture(k)
    for x,y,a,w,z in ((-85.19,0,-90,11.88,37.44),(0,-38.57,0,9.78,36.48),(0,38.57,180,9.78,36.48)):
        with k.at(x,y,yaw=a):
            k.stamp(saint,[(0,.42,z-.15)]+[(i*(w-.63),.54,31.98,16*i,.86) for i in BOTH])
            if k.lod:continue
            # Low relief against the shaded field of the pediment.
            with k.soot(.74):
                k.plate(S,[(-w*.81,32.36),(w*.81,32.36),(0,z-.73)],y=-.27)
            k.box(S,(-w*.83,w*.83),(-.94,.31),(32.03,32.47),skip='back')
            for j in range(-7,8):
                u=j*w*.091
                h=(z-32.73)*(1-abs(u/w))*(.68+.19*cos(4*j))
                with k.at(u,-.14,32.34,roll=23*sin(3.92*j)):
                    k.lathe(S,[(.59,0),(.38,h*.49),(.47,h*.76),(.18,h*.81),(.29,h*.89),(.21,h*.972),(0,h)],n=6)
                    k.tube(S,[(0,0,h*.7),(.57,-.14,h*.5),(.82,-.21,h*.83)],.16,n=4)


def lighting(k):
    # Cool architectural lighting on the west facade and lantern, warmer drum.
    for a in range(0,360,45):
        with k.at(yaw=a):
            k.flood(0,-29,35,(0,-18,53),4400,11800)
            k.flood(0,-22.04,57.64,(0,-13,74),5380,6900)
            if a%90==0:k.flood(0,-4.88,87.6,(0,-1,95),4820,1540)
    for i in BOTH:
        for x in (-71,-39,39,54):
            k.flood(x,i*(43 if x==-71 else 34),2,(x,i*19,17),4280,9400)
        k.flood(0,i*57,3,(0,i*37,21),4600,12900)
        k.flood(-105,i*21,3,(-84,i*21,18),5650,14600)
        k.flood(-99,i*24,34,(-78,i*20,51),5590,19700)
        k.flood(-109,i*14,6,(-86,i*12,4),5600,5300)
        k.flood(-103,i*6,5,(-86,i*5,22),5530,14500)
        k.flood(-96,i*5,3,(-81,i*4,9),5790,3310)


def build(k):
    with k.at(yaw=7.6):
        with k.label('crossing'): block(k,0,0,49.91,50.18,32.82)
        with k.label('arms'):
            arm(k,24.8,62.72)
            with k.at(yaw=180): arm(k,24.8,54.04)
            for i in BOTH:
                with k.at(yaw=90*i): arm(k,24.8,36.93)
            turned(k,S,[(9,FOOT),(9,31.89),(0,31.89)],x=61,n=k.pick(48,24,12))
            k.box(S,(61.6,63.2),(-18.95,18.95),(FOOT,31.87),skip='bottom')
        with k.label('transepts'):
            with k.piece() as transept: porch(k)
            k.stamp(transept,[(),(0,0,0,180)])
        with k.label('west'): west(k)
        walls(k)
        portico(k)
        with k.label('apse'): apse(k)
        with k.label('statuary'): pediments(k)
        dome(k)
        lighting(k)


export(site,build,'Cross 111 m above the churchyard. The survey catches the lantern at 102 m but misses the ball and cross.')
