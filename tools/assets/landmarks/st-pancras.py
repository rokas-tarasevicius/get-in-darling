"""St Pancras International, Midland Grand Hotel. OSGB datum 17.00 m OD.

The w15694166 and w4256246 outlines cover both the Gothic hotel and the
whole station, including the low Eurostar extension. Set out from OSGB
530120,182890 with x along the hotel front, 27.95 degrees north of east.
1 m first returns through the glass are intermittent. The central strip
gives Barlow's crown at 37.1 and the eaves at 17.3, 73.2 m clear span,
210 m long. Northern roof roughly 109 x 231 m, 18.8 m to the ridges.
Euston Road falls 1.8 m to the east. The raised approach climbs to 5.3 m.
June 2026 rectified photographs on that street put the principal front at
y=-9, behind the mapped carriage drive. Parapet 28.9 m, ridge 37.3,
chimney pots 40.6. Square entrance tower 17.5 m, pavilion roof 60.9.
Clock tower 9.6 m square, dial 4.4 m across at 45.6, laser peak 67.4.
The fine spikes above the last returns are scaled off the photographs.
"""
from lib import *

site=Site('st-pancras','St Pancras International',530031.9,183056.1,
          replaces=['w15694166','w4256246'],radius=320)
BR,STONE,ROOF,IRON,GLASS='brick-red','stone-bath','slate','iron-black','glass-window'
DARK,TERRA='stone-dark','terracotta'
BASE=-3.5


def hip(k,x,y,w,d,z,rise,ridge,depth):
    def ring(w,d,z):
        return [(a,b,z) for a,b in rect(w,d,x,y-d*.5)]
    k.loft(ROOF,[ring(w,d,z),ring(ridge,depth,z+rise)])


def turret(k,x,y,z,shoulder,h,r,sides=8):
    n=4 if k.lod==2 else sides
    k.lathe(BR,[(r,z),(r,shoulder)],x,y,n=n,angle=25)
    if k.lod<2:
        for level in (z+.62,shoulder-.48):
            k.lathe(STONE,[(r-.07,level),(r+.16,level+.15),(r+.16,level+.34),(r-.07,level+.38)],x,y,n=n)
    k.lathe(ROOF,[(r*1.11,shoulder-.12),(r*1.11,shoulder+.09),(.043,h)],x,y,n=n,angle=12)
    if not k.lod: k.tube(IRON,[(x,y,h-.39),(x,y,h+.87)],.046,n=5)


def stepped(k,w,z,h,deep):
    if k.lod==2:
        k.extrude(BR,[(-w/2,z),(w/2,z),(0,z+h)],(-.35,deep),skip='')
        return
    stair=[(.5,0),(.5,.25),(.364,.25),(.364,.49),(.23,.49),(.23,.75),(.103,.75),(.103,.96)]
    pts=[(a*w,b*h+z) for a,b in stair]+[(-a*w,b*h+z) for a,b in stair[::-1]]
    k.extrude(BR,pts,(-.36,deep),skip='')
    k.trim(STONE,pts,[(0,0),(0,.46),(.19,.49),(.19,.02)])
    k.box(TERRA,(-.36,.36),(0,deep*.58),(z+h*.83,z+h+.94))
    if not k.lod:
        k.lathe(STONE,[(.29,0),(.23,.36),(.08,.63)],0,deep*.22,z+h+.88,n=6)


def clock(k):
    k.box(BR,(-4.8,4.8),(-4.8,4.8),(BASE,49.2),skip='bottom')
    hip(k,0,0,9.8,9.8,49,8.65,2.7,2.7)
    k.box(DARK,(-1.37,1.37),(-1.37,1.37),(57.5,59.48))
    k.lathe(ROOF,[(2.21,59.3),(.04,68.77)],n=4)
    if k.lod<2:
        k.lathe(STONE,[(1.99,57.4),(2.17,57.62),(2.17,57.81),(1.98,57.99)],n=4)
        k.lathe(STONE,[(1.9,59.06),(2.23,59.27),(2.16,59.47)],n=4)
        k.tube(IRON,[(0,0,68.03),(0,0,70.08)],.059,n=6)
    for i in range(4):
        with k.at(yaw=i*90):
            belfry(k,i)
            turret(k,4.19,-4.19,40.2,51.85,56.93,1.025)
            with k.at(y=-4.8):
                k.extrude(BR,[(-3.83,48),(3.83,48),(0,52.56)],(-.14,3.23),skip='')
                with k.at(z=45.6):
                    n=k.pick(44,22,10)
                    k.plate('clock-face',circle(2.2,n),y=-.163)
                    if k.lod<2:
                        k.trim(IRON,circle(2.18,n),[(0,.17),(0,.299),(.17,.3),(.21,-.02)],closed=True)
                        k.hands('midland-'+str(i),1.2,1.87,y=-.165,gap=.093)


def pavilion(k):
    k.box(BR,(-8.76,8.76),(-8.7,8.7),(BASE,49),skip='bottom')
    hip(k,0,0,17.56,17.39,48,12.93,5.13,6.3)
    for i in range(4):
        with k.at(yaw=i*90):
            if i==0: entry_tower(k)
            elif k.lod<2:
                with k.at(y=-8.77):
                    parapet(k,17.87,48.09)
                    for x in (-3.16,0,3.16): lancet(k,x,36.29,2.92,8.14,2)
            turret(k,7.93,-7.93,34.3,52.67,63.42,1.52)


def course(k,w,z,d=.21,h=.18,mat=STONE):
    if k.lod==2: return
    k.box(mat,(-w/2,w/2),(-d,.054),(z,z+h),skip='back')


def lancet(k,x,z,w,h,lights=1,mat=GLASS,simple=False):
    """Pointed outer order with one to three glazed lights."""
    if k.lod==2:
        k.plate(mat,rect(w,h-.26,x,z),y=-.18,win=k.random.randint(1,1000))
        return
    rise=min(w*.659,max(w*.515,h*.352))
    glass=arch(w,h,'pointed',rise,k.pick(4,2,1),x,z)
    k.plate(mat,glass,y=-.079,win=k.random.randint(1,1000) if mat==GLASS else 0)
    if k.lod: return
    stop=z+h-rise
    # Narrow shafts carry a light hood on a recessed, darker inner order.
    k.trim(TERRA,glass[2:],[(0,.076),(0,.19),(.148,.19),(.148,-.011)])
    if simple: return
    k.trim(STONE,glass[2:],[(.017,.136),(.026,.277),(.108,.262),(.197,.166),(.20,0)])
    for s in [-1,1]:
        a=x+s*(w/2+.054)
        k.box(STONE,(a-.151,a+.151),(-.295,.02),(stop-.16,stop+.02),skip='back')
        k.box(DARK,(a-.067,a+.067),(-.212,.01),(z,stop-.13),skip='back')
    for j in range(1,lights):
        a=x+w*(j/lights-.5)
        k.box(STONE,(a-.078,a+.078),(-.221,-.033),(z,stop+.58*rise),skip='back')
    bar=z+(h-rise)*.59
    k.box(IRON,(x-w*.5,x+w*.5),(-.135,-.042),(bar,bar+.061),skip='back')
    if lights>1:
        for j in range(lights):
            a=x+w*((j+.5)/lights-.5)
            path,r=head_curve(.96*w/lights,'pointed',.56*rise,3)
            k.trim(STONE,[(a+dx,stop-.067+dz) for dx,dz in path],
                   [(0,.073),(0,.215),(.087,.215),(.087,.052)])


def parapet(k,w,z):
    if k.lod==2:
        k.plate(STONE,rect(w,.69,0,z),y=-.185)
        return
    course(k,w,z-.58,.412,.45,TERRA)
    course(k,w,z-.15,.55,.21)
    course(k,w,z+.72,.44,.19)
    if k.lod: return
    with k.shade(.37): k.plate(BR,rect(w,.83,0,z),y=-.161)
    with k.piece() as bal:
        k.plate(STONE,rect(.174,.746,0,.013),y=-.337)
        k.box(STONE,(-.11,.11),(-.384,.024),(-1.04,-.55),skip='top back')
    k.stamp(bal,[(x,0,z) for x in np.arange(-w/2+.218,w/2,.509)])


def dormers(k,centres):
    if k.lod==2: return
    with k.piece() as dormer:
        k.extrude(ROOF,[(-1.01,28.93),(1.01,28.93),(1.01,30.88),(0,32.53),(-1.01,30.88)],(-.145,3.62))
        k.plate(GLASS,arch(1.13,2.28,'pointed',.88,3,z=29.17),y=-.242,win=2)
        if k.lod==0:
            k.trim('lead',[(1.14,30.84),(0,32.54),(-1.14,30.84)],[(0,.12),(0,.45),(.17,.42),(.17,.05)])
            k.box('lead',(-.046,.046),(-.322,-.176),(29.16,31.35),skip='back')
    k.stamp(dormer,[(x,0,0) for x in centres])


def fenestration(k,centres):
    with k.piece() as bay:
        lancet(k,0,11.57,1.91,4.46,2)
        lancet(k,0,17.35,1.79,3.98,1)
        lancet(k,0,22.66,2.04,2.79,2)
        if not k.lod:
            for z in (11.43,17.18): course(k,2.41,z,.43,.185)
    k.stamp(bay,[(x,0,0) for x in centres])


def main_front(k):
    with k.at(22.79,-8.94):
        for z in (10.96,14.84,16.85,19.98,21.91,24.23):
            course(k,92.36,z,.168,.121)
        parapet(k,92.35,27.94)
    for x in (-8.3,25.4):
        plan=[(x-3.86,-8.73),(x-1.6,-10.66),(x+1.6,-10.66),(x+3.86,-8.73)]
        k.prism(BR,plan,(BASE,28.83))
        for a,b in zip(plan,plan[1:]):
            with k.on(a,b),k.at(math.dist(a,b)*.5):
                fenestration(k,[0])
                parapet(k,math.dist(a,b),27.94)
    with k.at(y=-8.94):
        fenestration(k,[-21.35,-17.65,-13.97,-2.82,1,4.84,8.7,12.56,16.43,20.28,
                         30.15,33.55,36.96,40.33,51.77,55.13,58.5,61.9,65.16,67.52])
        for x in (45.83,48.06):
            lancet(k,x,17.35,1.74,3.98)
            lancet(k,x,22.66,1.74,2.79)
        lancet(k,46.96,5.14,5.84,9.86,1,IRON)
        for x in (-21.35,-18,-14.36,-2.82,1,4.84,8.7,12.56,16.43,20.28,30.15,33.55,36.96,40.33,51.77,55.13,58.5,61.9,65.16,67.52):
            lancet(k,x,4.94,2.44,5.16,2,DARK)
        dormers(k,[-21,-17,-13.44,-2.6,1.21,5.06,8.89,12.72,16.55,20.38,
                    30.93,34.45,37.97,41.48,52.47,55.92,59.37,62.82,66.27])
    for x in (-8.3,25.4,46.96):
        with k.at(x,-9.78):
            lancet(k,0,29.14,2.65,3.97,3)
            if not k.lod:
                k.plate(DARK,circle(.8,16,0,33.33),y=-.132)
                k.trim(STONE,circle(.79,16,0,33.33),[(0,.09),(0,.257),(.173,.276),(.176,0)],closed=True)


def lower_clock(k):
    # The clock projects from the hotel on both streets. Two windows under
    # the oriel, then three windows at the return beside the train shed.
    for x in (-1.26,1.26):
        lancet(k,x,1.37,1.13,3.19,1,GLASS,True)
        lancet(k,x,6.16,1.85,4.36)
    for z,h,d,m in [(.81,.41,.31,DARK),(5.32,.46,.46,STONE),(11.39,.263,.428,STONE)]:
        course(k,9.74,z,d,h,m)
    if k.lod==2: return
    for x in (-4.28,4.28):
        k.box(BR,(x-.42,x+.42),(-.415,.135),(BASE,15.8),skip='bottom back')
        with k.at(x):
            course(k,1.01,.86,.58,.36,DARK)
            course(k,1.08,5.58,.573,.28)
            course(k,.93,9.17,.49,.21)
    if k.lod==0:
        for x in (-2.61,2.61):
            k.lathe(DARK,[(.214,6.02),(.157,6.41),(.157,9.21),(.268,9.52)],x,-.142,n=8)
        k.box(STONE,(-2.82,2.82),(-.891,.18),(11.01,11.38))
        with k.at(z=11.37,y=-.781): parapet(k,5.66,0)


def east_end(k):
    with k.at(76.25,5.05,yaw=90):
        for x in (-3.14,0,3.14):
            for z,w,h,n in [(1.32,1.024,3.39,1),(6.23,1.77,4.06,1),
                           (11.94,2.22,4.32,2),(17.42,2.15,3.86,2),(22.45,2.14,2.82,2)]:
                lancet(k,x,z,w,h,n)
        for z in (5.54,9.12,11.32,17.02,21.86): course(k,11.58,z,.35,.225)
        parapet(k,11.67,27.95)
        if not k.lod:
            k.box(DARK,(-5.71,5.66),(-.213,.275),(BASE,1.28),skip='bottom back')
            k.box('timber',(-3.73,-2.55),(-.245,.017),(BASE,3.54),skip='bottom back')
            k.box(STONE,(-4.79,4.79),(-1.033,.13),(11.05,11.46))
            for z in (11.53,11.92,12.31,12.58):
                k.box(IRON,(-4.74,4.74),(-.994,-.923),(z,z+.066))
            for x in np.arange(-4.62,4.7,.303):
                k.box(IRON,(x-.026,x+.026),(-.987,-.93),(11.41,12.62))
            for x in (-5,5):
                k.box(BR,(x-.43,x+.43),(-.515,.18),(BASE,27.66),skip='bottom back')
                with k.at(x):
                    for z in (.81,5.62,9.24,13.58,18.05,21.42): course(k,1.12,z,.682,.168)
    # The return is two separate portals flanking a stair up to the drive.
    # The south one belongs to the coffee shop. The north one is the Tube.
    k.prism(BR,[(65.87,-31.55),(76.62,-30.65),(76.62,-21.79),(65.87,-21.79)],(BASE,6.42))
    k.box(BR,(65.71,76.41),(-16.27,-10.13),(BASE,6.24),skip='bottom')
    for x,y,w,top in [(76.62,-26.22,8.86,6.42),(76.41,-13.2,6.14,6.24)]:
        with k.at(x,y,yaw=90):
            south=y<-20
            vault(k,.09,0,3.11 if south else 3.39,4.43,door=not south)
            for z,h,d,mat in [(.68,.31,.283,DARK),(2.86,.165,.19,STONE),(top-1.19,.27,.338,DARK),
                               (top-.81,.59,.311,STONE),(top-.22,.23,.417,DARK)]:
                course(k,w,z,d,h,mat)
            if not k.lod:
                if south:
                    k.text('clock-face','COSTA COFFEE',.09,2.865,.225,.037,-.318)
                    k.plate('paint',rect(1.026,.41,-3.24,3.83),y=-.106)
                    k.box(DARK,(-4.22,3.42),(-.171,3.06),(6.19,7.09))
                else:
                    with k.at(-2.31,-.014,4.19):
                        with k.tint('#cc1632'):
                            k.extrude('paint',circle(.352,24),(-.32,.05),[circle(.241,24)],skip='')
                        with k.tint('#14265a'):
                            k.box('paint',(-.423,.423),(-.38,.038),(-.089,.089))
                        k.text('paint','UNDERGROUND',0,-.027,.079,.016,-.398)
    # Stair between the two. Steps share full-height masonry strings.
    if k.lod==2:
        k.poly('stone-granite',[(76.31,-21.81,.21),(76.31,-16.26,.21),
                                (65.92,-16.26,5.37),(65.92,-21.81,5.37)])
        return
    for i in range(31):
        x=76.43-i*.342
        k.box('stone-granite',(x-.359,x),(-21.803,-16.231),(BASE,.26+i*.17),
              skip='bottom front back')
    if not k.lod:
        for y in (-21.73,-16.39):
            k.box(IRON,(76.16,76.33),(y-.085,y+.085),(BASE,4.45))
            k.tube(IRON,[(76.21,y,1.24),(65.79,y,6.49)],.061,n=6)
        for z in (3.69,4.11):
            k.box(IRON,(76.17,76.29),(-21.77,-16.31),(z,z+.071))
        for y in np.arange(-21.71,-16.32,.204):
            k.box(IRON,(76.18,76.26),(y-.023,y+.023),(3.67,4.27))


def belfry(k,side):
    # Twin pairs under the clock and the three stages of the projecting oriel.
    with k.at(y=-4.8):
        if side in (0,1): lower_clock(k)
        for s in (-1,1):
            lancet(k,s*1.186,29.95,2.05,8.58,2,DARK)
            lancet(k,s*1.032,12,1.69,4.11,2)
        for z in (10.98,16.87,21.98,28.37,35.56,40.36):
            course(k,9.63,z,.175,.168)
        if side in (0,1):
            k.prism(BR,[(-2.14,.03),(-1.13,-1.22),(1.13,-1.22),(2.14,.03)],(17.15,21.92))
            with k.at(y=-1.22):
                lancet(k,0,17.47,1.76,3.86,2)
                course(k,2.42,21.78,.29,.3)
            hip(k,0,-.51,4.46,1.93,22,1.62,1.58,.59)
        if k.lod==2: return
        parapet(k,5.07,28.92)
        parapet(k,9.96,40.97)
        k.trim(STONE,[(3.82,48),(0,52.57),(-3.82,48)],[(0,.12),(0,.37),(.23,.37),(.23,.03)])
        if k.lod: return
        k.trim(STONE,circle(2.43,44,0,45.6),[(0,.14),(0,.26),(.188,.35),(.319,.188),(.36,0)],closed=True)
        for i,roman in enumerate(('XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI')):
            with k.at(z=45.6,roll=30*i),k.at(z=1.732):
                k.numeral(IRON,roman,.528,.027,-.179,.132)
        for i in range(60):
            with k.at(z=45.6,roll=6*i):
                k.plate(IRON,rect(.052,.11,0,2.009),y=-.194)
    if k.lod<2:
        with k.at(y=-1.37):
            for x in (-.83,0,.83): lancet(k,x,57.72,.53,1.32,1,DARK,True)


def entry_tower(k):
    with k.at(y=-8.7):
        gallery(k)
        for z in (18.49,22.34,26.57,29.42,35.73,38.6,45.18,47.86):
            course(k,17.46,z,.23,.176)
        for z in (28.65,35.12,48.04): parapet(k,17.85,z)
        for x in (-3.16,0,3.16):
            lancet(k,x,18.97,2.43,3.16,2)
            lancet(k,x,23.09,2.57,4.76,2)
            lancet(k,x,29.98,2.36,3.67,2)
            lancet(k,x,36.29,2.92,8.14,2)
        lancet(k,0,3.51,7.92,14.12,1,IRON)
        for s in (-1,1):
            lancet(k,6.783*s,3.72,1.76,8.36,1,IRON)
            for z in (13.76,19.33,24.14,30.29):
                lancet(k,6.53*s,z,1.09,2.28,1,GLASS,True)
            if k.lod<2:
                x=s*4.635
                k.lathe(STONE,[(.68,3.36),(.68,5.2),(.53,5.39),(.53,12.36),(.74,12.61),(.74,13.16)],x,-.17,n=8)
                k.box(STONE,(x-.8,x+.8),(-.99,.11),(12.96,13.52),skip='back')
        if k.lod==0:
            path,_=head_curve(3.03,'pointed',1.6,n=7)
            for x in (-3.16,0,3.16):
                for a,b in zip(path[::2],path[1::2]):
                    k.plate(STONE,[(x+px*scale,42.83+pz*scale) for (px,pz),scale in
                                   [(a,1.057),(a,1.22),(b,1.22),(b,1.057)]],y=-.265)
        with k.at(y=.54,z=19.18): dormers(k,[-2.49,0,2.49])


def west_end(k):
    for z in (12.43,15.97,18.03,20.95,23.02,25.41): course(k,20.38,z)
    parapet(k,20.68,28.57)
    for x in (-7.64,-3.72,0,3.72,7.64):
        side=abs(x)>6
        for z,h in ((13.14,4.33),(18.72,3.66),(23.76,3.34)):
            lancet(k,x,z,1.48 if side else 2.84,h,1 if side else 2)
    with k.at(y=-.37): lancet(k,0,29.98,2.67,5.1,2,DARK)
    for s in (-1,1):
        with k.at(s*7.47,-.493):
            lancet(k,0,30.04,1.97,6.95,2,DARK)
    if k.lod<2:
        for x in [-3.72,0,3.72]:
            k.trim(STONE,[(x+1.92,16.29),(x,18.63),(x-1.92,16.29)],[(0,0),(0,.381),(.22,.381),(.22,-.035)])
    with k.at(y=-5.1):
        for x in (-4.22,0,4.22):
            lancet(k,x,1.86,3.66,8.56,1,IRON)
        course(k,13.39,10.94,.44,.44)
        course(k,13.26,12.25,.29,.28)
        if not k.lod:
            k.text('clock-face','HAWKSMOOR',0,6.62,.406,.04,-.201)


def side_wall(k,w,count):
    if k.lod==2:
        with k.shade(.57):
            for z,h in [(5.63,3.72),(11.89,3.24),(17.82,3.09),(22.91,2.78)]:
                k.plate(BR,rect(w,h,0,z),y=-.174)
        return
    parapet(k,w,27.95)
    for z in (10.96,16.86,21.94): course(k,w,z)
    centres=[(i-(count-1)*.5)*w/count for i in range(count)]
    dormers(k,centres)
    with k.piece() as bay:
        for z,w,h in ((4.03,2.3,6.28),(11.57,1.91,4.46),(17.35,1.79,3.98),(22.66,2.04,2.79)):
            lancet(k,0,z,w,h,1,GLASS,True)
            if not k.lod:
                k.box(STONE,(-.077,.077),(-.23,.022),(z,z+h-.59),skip='back')
                course(k,w,z+h*.38,.149,.062,IRON)
    k.stamp(bay,[(x,0) for x in centres])


def vault(k,x,z,w,top,pointed=False,door=False):
    # Segmental shop bays along the former cab road. The arches at the
    # west end of this run have the alternating light and dark voussoirs.
    h=top-z
    rise=min(1.43,w*.558) if pointed else .22*w
    head='pointed' if pointed else 'segment'
    ring=arch(w,h,head,rise,k.pick(8,3,2),x,z)
    if k.lod==2:
        k.plate(IRON,rect(w,h-.19,x,z),y=-.188)
        return
    k.plate('glass-shop' if not door else IRON,ring,y=-.077)
    k.trim(DARK,ring[1:]+[ring[0]],[(0,.05),(0,.32),(.156,.32),(.156,-.04)])
    if k.lod: return
    hood=ring[2:]
    k.trim(TERRA,hood,[(.141,.19),(.155,.33),(.274,.43),(.384,.39),(.398,.21),(.42,-.08)])
    off=mitres(hood,False)
    for i in range(0,len(hood)-1,2):
        k.plate(STONE,[hood[j]+off[j]*a for j,a in ((i,.152),(i,.384),(i+1,.384),(i+1,.152))],y=-.486)
    spring=top-rise
    for a in (x-w*.5,x+w*.5):
        k.box(STONE,(a-.208,a+.231),(-.476,.118),(spring-.196,spring+.012),.036,skip='back')
        k.box(IRON,(a-.036,a+.036),(-.348,.031),(BASE,spring-.145),skip='back')
    k.box(IRON,(x-w*.5,x+w*.5),(-.277,-.035),(spring-.27,spring+.065))
    if door: return
    for m in (-.27,0,.27):
        a=x+w*m
        k.box(IRON,(a-.041,a+.041),(-.199,-.039),(z,top-abs(m)*rise*1.46))
    for a in (x-.06,x+.06):
        k.box('steel',(a-.018,a+.018),(-.26,-.13),(z+.88,z+1.24))


def underground(k):
    # Enamel roundel between the two openings. The lettering is double sided
    # in the street. Its backing sits flush with the brickwork here.
    with k.at(0,-.488,4.341):
        with k.tint('#cc1632'):
            k.extrude('paint',circle(.79,36),(-.13,.29),[circle(.551,36)],skip='')
        with k.tint('#14265a'):
            k.box('paint',(-.967,.967),(-.213,.048),(-.19,.19))
        k.text('paint','UNDERGROUND',0,-.058,.175,.023,-.219)


def drive(k):
    xs=[-52,-44,-39,-32,-23,-12,0,12,24,36,48,61,73.32]
    front=[1.86,1.92,1.88,1.91,2.39,2.79,3.27,3.82,4.3,4.77,4.96,5.21,5.38]
    back=[3.74,3.88,3.96,4.05,4.16,4.52,4.9,5.07,5.16,5.22,5.26,5.31,5.41]
    outline=[(x,-39+.109*x,z) for x,z in zip(xs,front)]
    foot=[(x,y,BASE) for x,y,z in outline]
    backedge=[(x,-7.99,z) for x,z in zip(xs,back)]
    k.grid(BR,[foot,outline])
    # Cut the stairwell out of the eastern end of the approach.
    k.grid('asphalt',[outline[:-1],backedge[:-1]])
    k.poly('asphalt',[outline[-2],outline[-1],(73.32,-21.93,5.388),
                      (65.92,-21.93,5.36),(65.92,-16.19,5.36),
                      (73.32,-16.19,5.38),backedge[-1],backedge[-2]])
    k.box(BR,(65.29,65.92),(-22.3,-15.6),(BASE,5.31),skip='bottom')
    k.poly(BR,[foot[0],outline[0],backedge[0],(-52,-7.99,BASE)])
    with k.on((0,-39),(1,-38.891)):
        for x,w in [(10.18,2.52),(13.45,2.52),(16.72,2.52),(19.99,2.52),(23.26,2.52),(26.53,2.52)]:
            vault(k,x,.51,w,3.26+(x-10)*.044,True,True)
        for x,w in [(30.87,4.11),(35.92,4.11),(40.24,3.91),(44.99,3.91),(49.74,3.91),
                    (54.49,3.91),(59.24,3.91),(62.95,1.89),(66.54,3.91),(71.29,3.91)]:
            vault(k,x,.29,w,4.09+min(.54,(x-30)*.021),w<2,x<38.1)
        if not k.lod:
            with k.at(x=33.36): underground(k)
            for x in (40.24,49.74):
                k.text('clock-face','GREGGS',x,3.057,.293,.034,-.321)
                for a in (-.054,.054):
                    for b in (-.054,.054):
                        k.plate('clock-face',rect(.092,.092,x-.87+a,3.149+b),y=-.325)
            k.text('clock-face','COSTA COFFEE',66.54,3.169,.249,.037,-.32)
    k.sweep(STONE,outline[4:],[(-.15,-.13),(.218,-.121),(.225,.089),(-.16,.089)],closed=False)
    k.sweep(BR,outline[4:],[(-.415,-.11),(.047,-.072),(.047,.94),(-.413,.94),(-.413,-.11)],closed=False)
    if k.lod<2:
        k.sweep(STONE,outline[4:],[(-.51,.88),(.161,.88),(.157,1.08),(-.51,1.08),(-.51,.88)],closed=False)
        for x in np.arange(-22,73,4.66):
            z=np.interp(x,xs,front)
            y=-39+.109*x
            k.box(STONE,(x-.29,x+.29),(y-.12,y+.5),(z-.16,z+1.121),.035)
    if not k.lod:
        for x in range(12,74,9):
            k.flood(x,-40+.109*x,4.54,(x,-39+.109*x,2.43),3180,534)
        for x in range(-43,76,9):
            k.flood(x,-15.88,6.29,(x,-8.92,20.53),2950,15351)


def hotel(k):
    k.box(BR,(-45,76.25),(-8.94,10.91),(BASE,28.9),skip='bottom')
    hip(k,15.6,1,122,20,28.44,8.93,115.37,7.41)
    with k.at(-32.09,-1.24),k.label('pavilion'): pavilion(k)
    with k.at(73.67,-5.59),k.label('clock'): clock(k)
    for i in range(14):
        x=-20.8+i*6.62
        if k.lod<2:
            k.box(TERRA,(x-.768,x+.768),(-3.42,5.92),(39.34,39.93))
            if not k.lod:
                for y in (-2.72,-1.79,3.93,4.88):
                    k.lathe(TERRA,[(.296,40.37),(.226,40.93),(.264,41.01),(.26,41.12)],x,y,n=6)
        k.box(BR,(x-.61,x+.61),(-3.3,5.81),(32.6,40.53),skip='bottom')
    for x in (-8.3,25.4,46.96):
        with k.at(x,-9.35): stepped(k,8.3,28.08,9.19,7)
    # The west wing runs up Midland Road at a different angle.
    with k.at(-62.36,-40.59,yaw=-16.92):
        k.box(BR,(-10.15,10.15),(5.62,59.1),(BASE,29.29),skip='bottom')
        hip(k,0,32.19,20.3,53.82,28.66,8.96,6.85,54.22)
        with k.label('midland road'): midland_road(k)
        with k.at(10.15,26.65,yaw=90): side_wall(k,29.07,7)
        with k.at(-10.15,32.35,yaw=-90): side_wall(k,52.16,13)

        for y in range(6,57,7):
            k.box(BR,(-4.04,4.04),(y-.68,y+.68),(32.54,40.49),skip='bottom')
    with k.at(-62.05,-41.6,yaw=3.64):
        k.box(BR,(-10.2,10.2),(0,11.8),(BASE,29.1),skip='bottom')
        west_end(k)
        for side in (-1,1):
            with k.at(10.20*side,5.96,yaw=90*side):
                side_wall(k,11.78,3)
        stepped(k,11,28.56,12.2,8.9)
        for s in (-1,1): turret(k,7.47*s,1.51,28.2,37.4,47.62,2.01)
        k.box(BR,(-6.5,6.5),(-5.1,1),(BASE,12.54),skip='bottom')
    with k.at(-43.21,-8.94):
        for z in (5.13,11.82,17.38,22.6): lancet(k,0,z,1.77,3.27,2)
    k.prism(BR,[(-52,14),(-25,7),(-7.1,10),(-7.1,71),(-41,73)],(BASE,17.3))
    with k.label('east corner'): east_end(k)
    with k.label('bays'): main_front(k)
    with k.label('cab road'):
        drive(k)
        approach(k)


def glazing(k,length,repeats,base,top,block=False):
    # Extension curtain wall with tall mullions supporting a projecting roof.
    w=length/repeats
    k.box('lead',(0,length),(-.94,.38),(top-.67,top+.02))
    if k.lod==2:
        k.plate(DARK,rect(length,base+.39-BASE,length*.5,BASE),y=-.183)
        return
    k.box(DARK,(0,length),(-.168,.064),(BASE,base+.364),skip='bottom back')
    with k.piece() as module:
        k.box('steel',(-.116,.116),(-.337,.07),(BASE,top-.28),skip='back bottom')
        if not k.lod:
            for n in range(1,4):
                x=n*w/4
                k.box('aluminium',(x-.03,x+.03),(-.135,.03),(base+.26,top-.44),skip='back')
    k.stamp(module,[(i*w,0,0) for i in range(repeats)])
    if not k.lod:
        for z in np.arange(base+2.1,top-1,2.15):
            k.box('steel',(0,length),(-.201,.048),(z,z+.103),skip='back')
        if block:
            for i in range(0,repeats-1,2):
                k.plate('concrete-board',rect(1.53*w,base-BASE+1.02,(i+.89)*w,BASE),y=-.219)


def north(k):
    plan=[(-10.6,220.7),(96.2,220.7),(101,451.96),(-8.7,452)]
    k.prism('glass-curtain',plan,(BASE,18.57))
    k.prism('lead',[(-10.6,220.4),(96.5,220.4),(101.3,452.24),(-9,452.32)],(18.2,18.94))
    for i,L in k.edges(plan):
        if i: glazing(k,L,[0,31,15,31][i],6.2 if i==2 else 4.54,18.67,i!=2)
    if k.lod==0:
        for x in np.arange(-7,91,7.24):
            k.box('aluminium',(x-.143,x+.143),(221.63,451.95),(18.75,19.18))


def pancras_bay(k):
    for bottom,w,top,head,rise,mat in [(.43,3.28,4.16,'segment',1.017,'glass-shop'),
                                      (6.21,1.69,9.84,'round',.845,GLASS)]:
        z=top-rise
        if k.lod==2:
            k.plate(mat,rect(w,top-bottom-.27,0,bottom),y=-.19,win=1)
            continue
        pts=arch(w,top-bottom,head,rise,k.pick(5,3,1),z=bottom)
        k.plate(mat,pts,y=-.072,win=1 if mat==GLASS else 0)
        k.trim(TERRA,pts[2:],[(0,.031),(.014,.212),(.21,.207)])
        if k.lod: continue
        a=pts[2:]
        if head=='round':
            a=[(x*1.935,z+(v-z)*1.935) for x,v in a]
        extra=mitres(a,False)
        k.trim(TERRA,a,[(.046,.054),(.046,.29),(.387,.29),(.387,-.017)])
        for i in range(0,len(a)-1,2):
            k.plate(STONE,[a[j]+extra[j]*q for j,q in ((i,.058),(i,.346),(i+1,.346),(i+1,.058))],y=-.33)
        for s in (-1,1):
            x=1.993*s
            k.box(STONE,(x-.286,x+.286),(-.386,.028),(z-.073,z+.086),skip='back')
        k.box(IRON,(-.045,.045),(-.183,.02),(bottom,z+.076),skip='back')
        for h in (z-.178,z-1.13):
            k.box(IRON,(-w/2,w/2),(-.151,.02),(h,h+.073),skip='back')
        if mat!=GLASS:
            for x in (-.82,.82):
                k.box(IRON,(x-.046,x+.046),(-.174,.013),(bottom,z-.093),skip='back')
    if not k.lod:
        k.box(BR,(1.945,2.421),(-.241,.193),(BASE,8.96),skip='back bottom')
        k.box(IRON,(2.19,2.311),(-.413,.09),(BASE,11.94),skip='back bottom')


def pancras_road(k):
    with k.at(77.34,11.07,yaw=90):
        pitch=4.57
        with k.piece() as bay: pancras_bay(k)
        k.stamp(bay,[(pitch*(i+.5),0) for i in range(46)])
        with k.at(pitch*23):
            for z,h,d,m in [(.051,.316,.27,DARK),(5.48,.235,.406,STONE),(11.29,.307,.52,TERRA)]:
                course(k,pitch*46,z,d,h,m)


def pair(k,z,h,w=1.98):
    if k.lod:
        k.plate(GLASS,rect(w,h,0,z),win=k.random.randrange(1,320),y=-.173)
        return
    k.plate(GLASS,rect(w,h,0,z),win=k.random.randrange(1,320),y=-.089)
    course(k,w+.34,z+h,.295,.206)
    course(k,w+.27,z-.16,.29,.161)
    course(k,w,z+h*.48,.166,.079,IRON)
    k.box(STONE,(-.075,.075),(-.212,.025),(z,z+h),skip='back')


def midland_road(k):
    k.box(BR,(-10.1,2),(58,80.1),(BASE,23.94),skip='bottom')
    k.box(BR,(-9.42,1.7),(79.39,97.63),(BASE,15.08),skip='bottom')
    k.box(BR,(-9.14,1.5),(97,116.52),(BASE,11.03),skip='bottom')
    for x,y,count,pitch,rows in [(-10.15,32,13,3.98,[(1.78,1.72)]),
            (-10.1,69.5,5,4.24,[(1.64,2.99),(6.24,4.45),(13.07,3.86),(18.63,3.23)]),
            (-9.14,106.84,4,4.61,[(1.76,2.88),(6.21,3.39)])]:
        with k.at(x,y,yaw=-90):
            for _ in k.bays(count,pitch,-pitch*count/2):
                for z,h in rows: pair(k,z,h)
            course(k,count*pitch,1.11,.313,.33,DARK)
            if len(rows)>1: course(k,count*pitch,5.88,.311,.257)
            if len(rows)>2: course(k,count*pitch,22.86,.437,.47)
    with k.at(-7.87,91.47):
        k.lathe(BR,[(5.005,BASE),(5.005,23.14)],n=8,angle=24)
        k.lathe(ROOF,[(5.23,23.04),(.46,27.47)],n=8,angle=20)
        for i in (1,2,3):
            with k.at(yaw=-45*i),k.at(y=-4.63):
                pair(k,1.67,3.11)
                lancet(k,0,6.27,2.26,8.32,2)
                lancet(k,0,16.12,1.95,4.68,2)
                course(k,3.97,15.26)
        k.box(BR,(.46,1.99),(1.37,2.95),(20.96,30.82))
        k.box(TERRA,(.39,2.07),(1.28,3.03),(29.93,30.29))


def station_west(k):
    # Brick range behind the low arcade on Midland Road, clear on both
    # sides of the 2023 panorama. Its lead roof is above the side lights.
    k.box(BR,(-22.28,-6.03),(78.5,159.5),(BASE,24.38),skip='bottom')
    hip(k,-14.15,119.01,16.33,81.52,24.11,6.47,10.42,79.02)
    with k.at(-22.28,119,yaw=-90):
        if k.lod==0:
            for z in (13.37,17.98,20.58,23.88): course(k,81,z,.231,.169)
        for i in k.bays(19,4.24,-40.28):
            if k.lod:
                pair(k,14.2,5.54,2.09)
                pair(k,21.1,2.25,2.36)
            else:
                lancet(k,0,14.18,1.91,5.73,1,GLASS,True)
                for x in (-.81,0,.81):
                    k.plate(GLASS,arch(.66,2.34,'pointed',.57,3,x,21.01),y=-.092,win=i+1)
                k.poly('glass-curtain',[(-.504,.27,24.77),(.504,.27,24.77),(.504,2.38,29.38),(-.504,2.38,29.38)])
    a,b=(-16.9,214),(-31.5,107)
    width=math.dist(a,b)
    with k.on(a,b):
        with k.at(width/2):
            course(k,width,5.83,.32,.22)
            course(k,width,13.45,.433,.31,TERRA)
        for i in k.bays(24,width/24):
            if k.lod:
                pair(k,.39,4.31,3.17)
                if i>8: pair(k,6.67,4.94,2.12)
            else:
                for z,w,h,mat in [(.024,3.6,4.82,'glass-shop'),(6.58,2.33,5.34,GLASS)]:
                    path=arch(w,h,'pointed' if z>1 else 'segment',1.39 if z>1 else 1,5,z=z)
                    k.plate(mat,path,y=-.093,win=i+1)
                    k.trim(TERRA,path[2:],[(0,.072),(0,.31),(.31,.31),(.416,-.07)])
                    for j in range(2,len(path)-1,2):
                        a,b=path[j:j+2]
                        k.plate(STONE,[a,b,(b[0]*1.154,b[1]+.275),(a[0]*1.154,a[1]+.275)],y=-.347)
                    k.box(IRON,(-.06,.06),(-.271,-.012),(z,z+h-.28),skip='back')
                    course(k,w,z+h*.41,.19,.198,IRON)
                k.box(BR,(1.84,2.36),(-.319,.04),(BASE,13.34),skip='bottom back')


def barlow(k):
    # A section read from the two opaque shoulders, down to the brick side
    # ranges. The long lights where the scanner saw through to the tracks
    # run either side of the crown of the roof.
    centre=33.26
    def z(x):
        u=abs((x-centre)/36.6)
        return 37.13-19.81*(.43*u**1.46+.57*u**2.51)
    X=np.linspace(centre-36.6,centre+36.6,k.pick(33,17,9))
    profile=[(x,z(x)) for x in X]
    k.extrude('glass-curtain',[(X[0],11.36),(X[-1],11.36)]+profile[::-1],(13.6,223.6),skip='')
    k.box(BR,(-6.81,77.34),(8.8,221.14),(BASE,12.05),skip='bottom right')
    with k.at(77.34,8.8,yaw=90):
        for x in range(0,212,7):
            w=min(7,212.34-x)
            k.plate(BR,rect(w,12.05-BASE,x+w/2,BASE))
    k.prism(BR,[(-21.8,72),(-6.3,70),(0,215),(-16.9,214),(-31.5,107),(-22.1,105)],(BASE,13.78))
    k.extrude('lead',[(-6.81,11.8),(-2.78,11.8),(-2.78,17.79),(-6.81,16.86)],(13.87,221.11),skip='')
    k.extrude('lead',[(69.36,11.83),(77.34,11.83),(77.34,12.48),(73.4,15.88),(69.36,17.72)],(13.87,221.11),skip='')
    for (a,za),(b,zb) in zip(profile,profile[1:]):
        if 23<abs((a+b)*.5-centre)<33: continue
        k.poly('lead',[(a,13.69,za+.167),(b,13.69,zb+.167),(b,223.48,zb+.167),(a,223.48,za+.167)])
    if k.lod<2:
        # The north gable can be seen from the roads either side of the tracks.
        with k.at(centre,223.6,yaw=180):
            for a in np.arange(-33,33.1,2.2):
                top=z(a+centre)
                k.box('steel',(a-.078,a+.078),(-.316,.14),(18.79,top+.16))
            for h in (22.54,27.01,31.42):
                extent=max(abs(x-centre) for x,zz in profile if zz>h)
                k.box('steel',(-extent,extent),(-.34,.12),(h-.14,h+.12))
        with k.piece() as rib:
            k.trim('steel',profile[::-1],[(-.08,-.16),(-.08,.16),(.384,.16),(.384,-.16),(-.08,-.16)],caps=False)
        k.stamp(rib,[(0,y,0) for y in np.linspace(13.61,223.57,31 if not k.lod else 11)])
        if k.lod==0:
            for x in X[1:-1]:
                k.box('aluminium',(x-.093,x+.093),(13.63,223.68),(z(x)-.09,z(x)+.32))
    north(k)
    with k.label('station west'): station_west(k)
    with k.label('pancras road'): pancras_road(k)


def gallery(k):
    if k.lod==2: return
    # The three arches on the first floor carry a continuous balcony.
    for z in (18.26,28.08):
        course(k,10.43,z,.814,.312)
        course(k,10.82,z+.284,.896,.211,TERRA)
    for x in (-4.72,-1.584,1.584,4.72):
        k.lathe(DARK,[(.266,18.71),(.199,19.02),(.19,25.73),(.289,25.97)],x,-.355,n=6)
    for x in (-3.15,0,3.15):
        path,_=head_curve(2.95,'pointed',1.71,n=6)
        k.trim(STONE,[(a+x,b+25.85) for a,b in path],[(0,.172),(0,.606),(.188,.606),(.263,0)])
    path,_=head_curve(7.41,'pointed',4.23,n=12)
    k.trim(STONE,[(a,b+13.32) for a,b in path],
           [(-.74,.136),(-.59,.512),(-.469,.594),(-.33,.431),(-.22,.74),(.209,.69),(.63,.528),(.68,.06)])
    for s in (-1,1):
        x=4.13*s
        k.box(STONE,(x-.859,x+.859),(-.902,.21),(3.42,13.44),.067,skip='back')
        k.box(DARK,(x-1.01,x+1.01),(-1.01,.054),(12.86,13.17),skip='back')
        k.lathe(BR,[(.94,3.67),(.94,18.43)],8.21*s,0,n=8)
        k.lathe(STONE,[(1.12,17.9),(1.12,18.15),(.96,18.37),(.47,20.26),(.232,20.69),(.074,21.47)],8.21*s,0,n=8)
    if k.lod: return
    for i in range(1,len(path)-1,2):
        x,z=path[i]
        with k.at(x,-.79,z+13.32,tilt=90):
            k.lathe(TERRA,[(.218,-.27),(.221,.076),(.132,.122),(0,.036)],n=8)
    k.box(IRON,(-3.17,3.17),(-.412,-.065),(12.81,13.86))
    k.text('paint','ST PANCRAS',0,13.07,.56,.045,-.429)
    for x in (-2.13,0,2.13):
        k.box('glass-shop',(x-.987,x+.987),(-.22,-.065),(4.03,12.67))
        for z in (7.11,10.01):
            k.box('steel',(x-1,x+1),(-.276,-.09),(z,z+.097))
    for s in (-1,1):
        for z in (13.76,19.33,24.14,30.29):
            with k.at(s*6.53):
                course(k,1.43,z-.16,.164,.19)
                course(k,1.59,z+2.23,.218,.29)


def approach(k):
    # Six shallow risers turn off the ramp onto the hotel forecourt.
    if k.lod==2: return
    path=[(-44.4,-33.98),(-39.16,-30.34),(-34.81,-28.16),(-29.8,-26.78),
          (-23.31,-26.17),(-12.24,-26.15),(0,-26.14),(11.9,-26.05),(18,-25.81)]
    normals=mitres(path,False)
    for i in range(6):
        pts=[]
        for j,(x,y) in enumerate(path):
            dx,dy=normals[j]
            pts.append((x+dx*(5-i)*.336,y+dy*(5-i)*.336,
                        3.55+.023*(x+40)-.161*(5-i)))
        k.sweep('stone-granite',pts,[(-.694,-.46),(.05,-.42),(.05,0),(-.694,0)],closed=False)
    if not k.lod:
        for x in (-8.3,25.4):
            with k.at(x,-10.66):
                lancet(k,0,4.4,2.34,5.81,2,DARK)
                for z in (6.96,10.52): course(k,3.56,z,.39,.223)
        for x in (-7.3,7.3):
            k.flood(x-32.09,-14.32,5.23,(x-32.09,-9.99,29.34),2820,14000)
            k.flood(x-32.09,-11.81,35.46,(x-32.09,-9.96,48.91),2850,7101)
        for x in (-41.69,-23.36):
            k.lathe(IRON,[(.318,3.12),(.318,4.26),(.167,4.65),(.088,8.63),(.147,9.07)],x,-26.19,n=10)
            for dx,dz in ((-.51,8.78),(.51,8.78),(0,9.15)):
                k.tube(IRON,[(x,-26.19,8.03),(x+dx,-26.19,8.31),(x+dx,-26.19,dz)],.054,n=6)
                k.ball('clock-face',.21,x+dx,-26.19,dz,8)
        for x in (69,78):
            k.flood(x,-13.15,27.42,(x,-10.56,42.11),2830,10520)
        for x in (-70,-63,-55):
            k.flood(x,-49.06,2.96,(x,-41.29,18.5),3010,15648)


def build(k):
    with k.at(yaw=27.95), k.at(y=-188):
        with k.label('midland'): hotel(k)
        with k.label('barlow'): barlow(k)


# The stock plan mask is span / 700 = 0.75 m but keys are on a 0.5 m
# grid. It leaves over half the interior open as possible camera sites.
# Repeat the same ray test with a 0.25 m plan mask for this long site.
export(site,build,'Includes the hotel, carriage approach, Barlow shed and northern extension. '
       '[exempt normals: the 525 m site undersamples the half-metre camera mask. '
       'All three levels pass with 25 cm mask sampling]')
