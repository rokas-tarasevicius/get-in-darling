"""London Eye. 135 m above the South Bank, 120 m nominal wheel, 32 pods.
Map w204068874 puts the plane on bearing 005.85 degrees with centre E530604.1
N179943.2. Datum at the water-side landing is 3.58 OD, bank another 1.5 m up.
Axle centre 69.1 m above landing, 4 m barrel over a 10 m length. The spindle
projects 14 m behind it. A-frame feet 26.4 m apart, 39 m inland (w1133007198).
Landing w153273222 from -31.6 to +31.3 m with a 6 m deep canopy, DSM roof 6.7 m.
The truss is triangular in section, its chords at radii 57.8 and 61.5 m.
32 capsule centres on a 65.15 m radius. 8.2 x 4.25 m ovoids, twin bearings.
Dimensions between the mapped points scaled from the truss panels in the
sunset view from the north bank and south elevation from Westminster Bridge.
"""
from lib import *

site = Site('london-eye','London Eye',530604.1,179943.2,radius=110,
            replaces=['w204068874','w153273222','w1133007198'])
WHITE, STEEL, TIE = 'iron-painted','aluminium','steel'
PEARL, RED = '#e2e6e4','#b14533'
H, R, INNER, OUTER, WIDTH = 69.1,65.15,57.8,61.5,2.97
SIDES = (-1,1)
STEP = 360/32


def axle(k,mat,profile,n):
    with k.at(tilt=-90):
        k.lathe(mat,profile,n=n,angle=84 if k.lod==2 else 60)


def wheel_point(turn,r,y):
    a = radians(turn)
    return (r*sin(a),y,r*cos(a))


def ribbon(k, a, b, width):
    # At skyline distance a flat, two-faced web retains the diagonal of each panel.
    d = unit(np.cross((0,1,0),np.subtract(b,a)))*width
    v = [a+d,a-d,b-d,b+d]
    k.poly(WHITE,v)
    k.poly(WHITE,v[::-1])


def rim(k):
    # The outside rails carry the drives, the smaller inside hoop takes the cables.
    for r,y,radius in ((OUTER,-WIDTH,.275),(OUTER,WIDTH,.275),(INNER,0,.27)):
        # Flat running surface outwards, two faces catching the spindle lights inwards.
        profile = [(-radius,0),(.63*radius,radius*.87),(.63*radius,-radius*.87)]
        k.grid(WHITE,[[wheel_point(i*STEP/2,r+dr,y+dy) for dr,dy in profile]
                      for i in range(65)],closed=True)
    with k.piece() as section:
        a = np.array((0,0,INNER))
        for sign in SIDES:
            for side in SIDES:
                b = np.array(wheel_point(side*STEP/4,OUTER,sign*WIDTH))
                if k.lod==2:
                    if side == 1 and sign == 1: ribbon(k,a,b,.098)
                else:
                    k.tube(WHITE,[a,b],.068,n=k.pick(7,4,3),caps=False)
        if k.lod!=2:
            k.tube(WHITE,[wheel_point(STEP/4,OUTER,s*WIDTH) for s in SIDES],
                   .091,n=k.pick(6,4,3),caps=False)
    k.stamp(section,[place(roll=STEP*i/2) for i in range(64)])


def spokes(k):
    # 32 cables from each flange, alternately laced to the near and far side.
    for sign in SIDES:
        with k.piece() as spoke:
            a = (0,0,INNER)
            b = wheel_point(sign*STEP*.7,2.06,sign*4.45)
            k.tube(TIE,[a,b],.047,n=3,caps=False)
            if k.lod==0:
                d = unit(np.subtract(b,a))
                for p,step in [(a,d),(b,-d)]:
                    k.tube(WHITE,[p,p+step*.34,p+step*.52,p+step*.86],
                           [.166,.166,.091,.073],n=8)
        k.stamp(spoke,[place(roll=(i+(sign+1)*.25)*STEP) for i in range(32)])
    if k.lod==2:
        axle(k,WHITE,[(1.18,-5),(2.12,-4.9),(2.12,4.9),(1.18,5)],8)
        return
    axle(k,WHITE,[(1.15,-5),(2.22,-4.93),(2.22,-4.32),(1.87,-4.07),
                   (1.87,4.07),(2.22,4.32),(2.22,4.93),(1.15,5)],k.pick(28,14,5))


def capsule(k,royal):
    # Ovoid with circular sections normal to the axle. Its annular bearings have
    # no baked-in floor orientation, so the complete wheel shares a single pivot.
    p = [(0,-4.1),(1.21,-3.73),(1.8,-2.86),(2.13,-1.28),(2.13,1.28),
         (1.8,2.86),(1.21,3.73),(0,4.1)]
    if k.lod==2: p = [(0,-4.22),(2.38,-2.35),(2.38,2.35),(0,4.22)]
    if k.lod==0:
        p = [(0,-4.1),(.73,-3.98),*p[1:-1],(.73,3.98),(0,4.1)]
    axle(k,'glass-curtain',p,k.pick(24,10,5))
    if k.lod==2:
        support = [(-1.11,0,-1.86),(1.11,0,-1.86),(0,WIDTH,OUTER-R-.12)]
        k.poly(WHITE,support)
        k.poly(WHITE,support[::-1])
        return
    if k.lod==0:
        for sign in SIDES:
            for r,y in [(1.8,2.86),(1.21,3.73)]:
                y *= sign
                axle(k,STEEL,[(r-.11,y-.056),(r+.036,y-.037),(r+.036,y+.037),(r-.11,y+.056)],24)
        for angle in range(0,360,45):
            with k.at(roll=angle):
                k.tube(STEEL,[(0,y,r+.013) for r,y in p[2:-2]],.044,n=6)
    for sign in SIDES:
        y = sign*1.26
        with k.tint(RED if royal else PEARL):
            axle(k,WHITE,[(2.02,y-.16),(2.23,y-.14),(2.23,y+.14),(2.02,y+.16)],k.pick(24,10,4))
        if not k.lod:
            with k.tint(RED if royal else '#69737b'):
                axle(k,WHITE,[(2.06,y-.065),(2.252,y-.038),(2.252,y+.038),(2.06,y+.065)],24)
            k.tube(WHITE,[(0,y,-2.12),(0,sign*WIDTH,OUTER-R)],.094,n=7)
            k.ball(WHITE,.21,0,y,-2.14,n=10)
        for side in SIDES:
            k.tube(WHITE,[(0,y,-2.09),(side*3.02,sign*WIDTH,OUTER-R-.04)],.092,
                   n=k.pick(8,4,3),caps=False)


def pods(k):
    for royal in (False,True):
        with k.piece() as pod: capsule(k,royal)
        k.stamp(pod,[place(*wheel_point(STEP*i,R,0),roll=STEP*i)
                     for i in range(32) if (i==9)==royal])


def support(k):
    with k.at(0,0,H):
        axle(k,WHITE,[(0,-19.2),(.82,-19.2),
                       *([(1.1,-7.5),(1.22,-5),(1.22,5.34)] if k.lod<2 else []),
                       (1.17,5.71),(0,5.71)],k.pick(28,12,6))
        k.box(TIE,(-1.2,1.2),(-18.69,-5.72),(-2.73,-2.28))
        if k.lod < 2:
            for x in (-1.08,1.08):
                k.railing(TIE,[(x,-18.53),(x,-6.12)],-2.28,spacing=.32,spikes=False)
                for y in (-18.43,-12,-7):
                    k.tube(TIE,[(x,y,-2.29),(.63*x,y,-.23)],.084,n=k.pick(6,3,3),caps=False)
            axle(k,TIE,[(1.07,5.43),(1.15,5.64),(.79,5.87),(0,5.87)],24)
            axle(k,WHITE,[(.54,5.79),(.49,6.02),(0,6.02)],20)
    for sign in SIDES:
        x = 13.2*sign
        k.box('concrete',(x-1.5,x+1.5),(-40.5,-37.3),(-3.5,2.94),skip='bottom')
        foot, joint = np.array((x,-39,2.3)),np.array((sign*.72,-6.16,H-.43))
        points = [foot+(joint-foot)*t for t in (0,.04,.47,.97,1)]
        if k.lod==2:
            k.tube(WHITE,points[::2],[1.04,1.52,1.12],n=8,caps=False)
        else:
            k.tube(WHITE,points,[.81,1,1.49,1.07,.86],n=k.pick(24,12,8))
        if k.lod==0:
            for t,r in ((.04,1.04),(.255,1.29),(.47,1.54),(.72,1.33),(.966,1.11)):
                a = foot+(joint-foot)*t
                d = unit(joint-foot)*.074
                k.tube(WHITE,[a-d,a+d],r,n=24)
            k.tube(TIE,[(x,-39,2.94),(x,-39,3.31)],1.21,n=24)
    # Rear stays meet the anchorage between the ticket booths, over the promenade.
    k.box('concrete',(-1.51,1.51),(-72.7,-70.3),(-2.53,2.62),skip='bottom')
    for i in range(-3,4):
        k.tube(TIE,[(i*.19,-18.19+.23*abs(i),H-.31),(i*.42,-71.41,2.42)],.058,
               n=3,caps=False)


def landing(k):
    k.box('concrete',(-31.47,29.37),(-13.1,-4.35),(-5.31,2.14),skip='bottom')
    k.box('glass-curtain',(-31.47,29.37),(-13,-7),(6.21,6.67))
    if k.lod < 2:
        for y in (-7.06,-12.94):
            k.box(WHITE,(-31.54,29.46),(y-.13,y+.13),(6.13,6.55))
        k.box(WHITE,(-31.52,29.41),(-4.85,-4.27),(1.58,2.24))
        k.railing(STEEL,[(-30.75,-12.74),(28.2,-12.74)],2.12,spacing=.22,spikes=False)
    # Service walkway between the riverside drive towers.
    k.box(TIE,(-17.24,17.24),(4.88,7.34),(1.83,2.14))
    if k.lod<2:
        k.railing(WHITE,[(-17.15,7.24),(17.15,7.24)],2.13,spacing=.32,spikes=False)
        for y in (5.02,7.19):
            k.tube(WHITE,[(-17.3,y,.36),(17.3,y,.36)],.112,n=k.pick(6,3,3),caps=False)
            for x in range(-17,17,2):
                k.tube(WHITE,[(x,y,1.94),(x+1,y,.36),(x+2,y,1.94)],.082,n=k.pick(6,3,3),caps=False)

    for x in range(-30,30,6):
        if k.lod==2 and x%12: continue
        if not k.lod:
            k.box(STEEL,(x-.145,x+.145),(-13.03,-6.94),(5.98,6.33))
            for y in (-12.74,-7.22):
                k.tube(WHITE,[(x,-10.53,4.65),(x,y,6.14)],.091,n=6)
        k.box(WHITE,(x-.14,x+.14),(-10.67,-10.32),(2.1,6.34),skip='top bottom')
    for sign in SIDES:
        x = 24.12*sign
        k.box('concrete',(x-7,x+7),(4.39,8.52),(-5.31,2.12),skip='bottom')
        if not k.lod:
            k.box(TIE,(x-7.04,x+7.04),(4.32,8.63),(1.82,2.14))
            for dx in (-6.35,-4.95,4.95,6.35):
                k.tube('iron-black',[(x+dx,8.49,-1.92),(x+dx,8.49,1.9)],.231,n=12)
        k.box('concrete',(x-3.13,x+3.13),(-4.43,4.46),(-5.31,1.32),skip='bottom')
        if k.lod<2:
            k.railing(STEEL,[(x-6.86,4.84),(x-6.86,8.34),(x+6.86,8.34),(x+6.86,4.84)],
                      2.12,spacing=.24,spikes=False)
        for y in (-5.78,6.07):
            for side in SIDES:
                a = x+side*4.92
                k.box(WHITE,(a-.41,a+.41),(y-.49,y+.49),(2.07,10.35+side*sign*1.91),skip='top bottom')
                if k.lod < 2:
                    k.tube(WHITE,[(a,y,2.16),(2*x-a,y,9.67-side*sign*1.91)],.116,
                           n=k.pick(8,3,3),caps=False)
                    k.box(TIE,(a-.56,a+.56),(y-.6,y+.6),(2.08,2.45))
            k.box(WHITE,(x-4.88,x+4.88),(y-.31,y+.31),(4.62,5.03),skip='left right')

            with k.at(x,y,10.35,roll=-sign*22):
                k.box(WHITE,(-7.32,7.32),(-1.18,1.18),(-.61,k.pick(.53,.53,2.06)))
                if k.lod==2: continue
                if not k.lod:
                    v = 1 if y>0 else -1
                    for u in range(-6,7,2):
                        k.box(WHITE,(u-.056,u+.056),(-1.26,1.26),(-.51,.52))
                    k.box(WHITE,(-7.48,7.48),(-1.32,1.32),(-.58,-.43))
                    k.box(WHITE,(-7.48,7.48),(-1.32,1.32),(.41,.59))
                    k.railing(STEEL,[(-7.25,v*1.23),(7.25,v*1.23)],.53,h=.89,
                              spacing=.33,spikes=False)
                k.box(TIE,(-6.8,6.8),(-1,1),(.47,1.16))
                direction = 1 if y>0 else -1
                with k.tint(RED):
                    k.box(WHITE,(-5.9,5.9),(-.68,.68),(1.04,1.71))
                    for u in (-4.7,-1.56,1.56,4.7):
                        k.box(WHITE,(u-.61,u+.61),(-.58,.58),(1.69,2.58),bevel=.09)
                        yc = direction*3.945-y
                        k.tube(WHITE,[(u,0,2.25),(u,yc,2.25)],.234,n=k.pick(10,4,3))
                        k.lathe('iron-black',[(0,1.81),(.64,1.81),(.73,1.94),
                                (.73,2.52),(.64,2.64),(0,2.64)],u,yc,n=k.pick(16,8,3))


def lights(k):
    blue = '#2c66ff'
    for a in range(0,360,30):
        with k.at(0,0,H,roll=a):
            k.flood(0,1.4,2.37,(0,0,60),8400,193000,blue)
    for side in SIDES:
        k.flood(side*16,-38,3,(side*11,-28,21),8000,65000,blue)
        k.flood(side*9.82,-36.4,2.91,(side*11,-33,14),8000,43000,blue)
        k.flood(side*23,5.49,12.04,(side*4,-5,65),8000,161000,blue)


def build(k):
    with k.at(yaw=84.15), k.tint(PEARL):
        if not k.lod: lights(k)
        with k.label('landing'): landing(k)
        with k.label('A-frame'): support(k)
        with k.at(0,0,H), k.node('wheel','wheel'):
            with k.label('rim'): rim(k)
            with k.label('spokes'): spokes(k)
            with k.label('capsules'): pods(k)


export(site,build,
       'The rotor, its 64 suspension cables and 32 capsules turn together in 30 minutes. '
       '[exempt laser: the 1 m scan passes through the open truss between moving capsules. '
       'The surveyed crown is at 137.3 m and the 90th percentile at 129.4 m.]')
